"""Cross-browser runner: exact commands and actual launch receipts.

Native execution is permitted only on an
isolated checkout with the pinned Playwright engine, serving an immutable
local preview. This script never publishes, retries, or selects another engine.
"""
from __future__ import annotations
import argparse, copy, hashlib, json, os, re, shlex, signal, subprocess, sys, time
from pathlib import Path
from guide_cross_manifest import extract, assigned, artifact, digest, ENGINES, SHARD_COUNT

if not __debug__:raise RuntimeError('Receipt verification requires assertions enabled')

ALLOWED_OVERRIDES = {'GUIDE_WIDTHS':'320,390,1920', 'GUIDE_FILTER_TRUSTED_ONLY':'1'}
BASE = 'http://127.0.0.1:8765/'
LAUNCH = '<launching> '
COMMAND_TIMEOUT_S = 300.0
ENGINE_PINS={'firefox':('1.62.1','1538','153.0'),'webkit':('1.64.1','2370','27.2')}
def sha_file(p):
    h=hashlib.sha256()
    with p.open('rb') as f:
        for chunk in iter(lambda:f.read(1024*1024),b''):h.update(chunk)
    return h.hexdigest()

def package_tree_sha(root):
    h=hashlib.sha256()
    for path in sorted(root.rglob('*')):
        assert not path.is_symlink(),('unexpected package symlink',path)
        if path.is_file():
            h.update(path.relative_to(root).as_posix().encode()+b'\0'+sha_file(path).encode()+b'\n')
    return h.hexdigest()

def bundled_soup_version(raw):
    versions={x.decode() for x in re.findall(rb'libsoup/(3\.\d+\.\d+)',raw)}
    assert len(versions)==1,('unverified bundled libsoup version',versions)
    version=versions.pop()
    assert tuple(map(int,version.split('.')))>=(3,6,6),('old bundled libsoup',version)
    return version

def toolchain_proof(module,engine,exe):
    version,revision,browser_version=ENGINE_PINS[engine]
    core=module.parent/'playwright-core'
    result={'package_version':version,'core_version':version,'revision':revision,'browser_version':browser_version,
            'package_sha256':sha_file(module/'package.json'),'core_sha256':sha_file(core/'package.json'),
            'browsers_sha256':sha_file(core/'browsers.json'),'package_tree_sha256':package_tree_sha(module),
            'core_tree_sha256':package_tree_sha(core),'executable_sha256':sha_file(Path(exe))}
    if engine=='webkit':
        roots=[p for p in Path(exe).parents if p.name=='webkit-'+revision]
        assert len(roots)==1
        root=roots[0].resolve(strict=True)
        wpe=root/'minibrowser-wpe'
        def exact_file(name):
            paths=set()
            for p in wpe.rglob(name):
                if p.is_file():
                    with p.open('rb') as f:
                        if f.read(4)==b'\x7fELF':paths.add(p.resolve(strict=True))
            assert len(paths)==1,(name,paths)
            path=paths.pop()
            assert path.is_relative_to(wpe),(name,path)
            return path
        soup=(wpe/'sys/lib/libsoup-3.0.so.0').resolve(strict=True)
        assert soup.is_relative_to(wpe) and soup.is_file()
        result['bundle_root']=str(root)
        result['minibrowser_launcher']='minibrowser-wpe/MiniBrowser'
        assert (root/result['minibrowser_launcher']).resolve(strict=True).is_relative_to(wpe)
        result['minibrowser']=str(exact_file('MiniBrowser').relative_to(root))
        result['network_process']=str(exact_file('WPENetworkProcess').relative_to(root))
        result['libsoup']=str(soup.relative_to(root))
        result['libsoup_version']=bundled_soup_version(soup.read_bytes())
        result['bundle_sha256']={k:sha_file(root/result[k]) for k in ('minibrowser_launcher','minibrowser','network_process','libsoup')}
    return result

def executable_path(module: Path, engine: str) -> str:
    assert engine in ENGINES
    package=json.loads((module/'package.json').read_text())
    core=module.parent/'playwright-core'
    version,revision,browser_version=ENGINE_PINS[engine]
    assert package['name']=='playwright' and package['version']==version
    core_package=json.loads((core/'package.json').read_text())
    assert core_package['name']=='playwright-core' and core_package['version']==version
    spec=[r for r in json.loads((core/'browsers.json').read_text())['browsers'] if r['name']==engine]
    assert len(spec)==1
    assert str(spec[0]['revision'])==revision and spec[0]['browserVersion']==browser_version
    result=subprocess.run(['node','-e','process.stdout.write(require(process.argv[1])[process.argv[2]].executablePath())',str(module),engine],check=True,capture_output=True,text=True)
    raw=Path(result.stdout)
    assert f'{engine}-{revision}' in raw.parts,(raw,revision)
    p=raw.resolve(strict=True)
    assert p.is_file() and os.access(p,os.X_OK)
    if engine=='firefox':
        assert p.name in ('firefox','firefox.exe'),str(p)
    elif engine=='webkit':
        assert p.name in ('pw_run.sh','Playwright','MiniBrowser'),str(p)
    return str(p)

def parse_command(line: str, base: str=BASE) -> tuple[list[str],dict[str,str]]:
    tokens=shlex.split(line); overrides={}
    while tokens and '=' in tokens[0]:
        name,value=tokens.pop(0).split('=',1)
        assert ALLOWED_OVERRIDES.get(name)==value and name not in overrides,(name,value)
        overrides[name]=value
    assert len(tokens)>=3 and tokens[0]=='node' and re.fullmatch(r'tools/[\w.-]+\.cjs',tokens[1]) and tokens[2]=='$base_url',tokens
    assert all(re.fullmatch(r'[0-9]+',arg) for arg in tokens[3:]),tokens
    tokens[2]=base
    return tokens,overrides

def launches(log: str,expected: str) -> list[str]:
    commands=[line.split(LAUNCH,1)[1].strip() for line in log.splitlines() if 'pw:browser' in line and LAUNCH in line]
    assert commands,'no actual browser launch trace'
    for cmd in commands:
        raw=cmd.split(' ',1)[0]
        assert str(Path(raw).resolve())==str(Path(expected).resolve()),('wrong actual executable',cmd,expected)
    return commands

def run_context(src: Path,checkout: str):
    checked=subprocess.run(['git','rev-parse','HEAD'],cwd=src,check=True,capture_output=True,text=True).stdout.strip()
    assert checked==checkout,(checked,checkout)
    run=os.environ['GITHUB_RUN_ID']; attempt=os.environ['GITHUB_RUN_ATTEMPT']
    assert run.isdigit() and attempt.isdigit()
    tree=subprocess.run(['git','rev-parse','HEAD^{tree}'],cwd=src,check=True,capture_output=True,text=True).stdout.strip()
    assert re.fullmatch(r'[a-f0-9]{40}',tree)
    return {'run_id':run,'attempt':attempt,'tree':tree,
            'authored_head':os.environ.get('GUIDE_AUTHORED_HEAD',''),
            'base_sha':os.environ.get('GUIDE_BASE_SHA','')}
def live_group(pgid):
    # Linux runner only. Ignore zombies: they can no longer write to logs or
    # interfere with subsequent fixtures. Always bound inspection itself.
    rows=subprocess.run(['ps','-eo','pgid=,stat='],timeout=1,check=True,
                        capture_output=True,text=True).stdout.splitlines()
    return any(g==str(pgid) and stat[:1] not in ('Z','X') for g,stat in
               (row.split(None,1) for row in rows if len(row.split(None,1))==2))

def group_quiet(pgid,seconds):
    end=time.monotonic()+seconds
    while True:
        try:
            if not live_group(pgid):return True
        except (subprocess.SubprocessError,OSError):
            return False
        if time.monotonic()>=end:return False
        time.sleep(min(.05,max(0,end-time.monotonic())))

def stop_group(p,grace):
    # p was started in its own session; never signal the runner's group.
    def send(sig):
        try:os.killpg(p.pid,sig)
        except ProcessLookupError:pass
    send(signal.SIGTERM)
    try:p.wait(timeout=grace)
    except subprocess.TimeoutExpired:pass
    if not group_quiet(p.pid,grace):send(signal.SIGKILL)
    try:p.wait(timeout=grace)
    except subprocess.TimeoutExpired:return False
    return group_quiet(p.pid,grace)

def run_bounded(argv,cwd,env,stream,budget,grace=5.0):
    # Write raw output directly to disk; an inherited pipe can hold communicate
    # open after the original process exits. A nonquiet group is not success.
    p=subprocess.Popen(argv,cwd=cwd,env=env,stdout=stream,stderr=subprocess.STDOUT,start_new_session=True)
    try:rc=p.wait(timeout=budget)
    except subprocess.TimeoutExpired:
        return 124,True,stop_group(p,grace),'command-timeout'
    if group_quiet(p.pid,min(grace,2.0)):return rc,False,True,''
    return 125,False,stop_group(p,grace),'surviving-process-group'

# Best-effort observation only: never involved in native verdicts or receipt ZIPs.
# Child CPU is the runner's reaped children (including cleanup helpers), not a
# precise process-tree meter. Host PSI/steal and cgroup metrics are shared context.
_TELEMETRY_COUNTERS = ('child_user_s','child_system_s','host_cpu_some_us',
    'host_steal_ticks','cgroup_cpu_some_us','cgroup_usage_us',
    'cgroup_nr_throttled','cgroup_throttled_us')
_TELEMETRY_GAUGES = ('host_mem_available_kib','cgroup_memory_current_b',
    'cgroup_memory_lifetime_peak_b')

def telemetry_read(path, limit=8192):
    try:
        with Path(path).open('r',encoding='ascii') as stream:
            return stream.read(limit)
    except (OSError,UnicodeError):
        return ''

def telemetry_integer(text):
    return int(text) if re.fullmatch(r'[0-9]{1,20}',text) else None

def telemetry_field(text,key):
    for line in text.splitlines():
        parts=line.split()
        if len(parts)>=2 and parts[0]==key:
            return telemetry_integer(parts[1])
    return None

def telemetry_psi(text):
    for line in text.splitlines():
        parts=line.split()
        if parts and parts[0]=='some':
            for part in parts[1:]:
                if part.startswith('total='):return telemetry_integer(part[6:])
    return None

def telemetry_cgroup():
    # cgroup v2 only. Never print the path or any identifiers.
    for line in telemetry_read('/proc/self/cgroup').splitlines():
        if line.startswith('0::/'):
            relative=Path(line[4:])
            if not relative.is_absolute() and '..' not in relative.parts:
                return Path('/sys/fs/cgroup')/relative
    return None

def telemetry_snapshot():
    snapshot={}
    try:
        import resource
        usage=resource.getrusage(resource.RUSAGE_CHILDREN)
        snapshot.update(child_user_s=usage.ru_utime,child_system_s=usage.ru_stime)
    except Exception:pass
    try:
        stat=telemetry_read('/proc/stat').splitlines()
        cpu=stat[0].split() if stat else []
        if len(cpu)>=9 and cpu[0]=='cpu':
            snapshot['host_steal_ticks']=telemetry_integer(cpu[8])
        snapshot['host_cpu_some_us']=telemetry_psi(telemetry_read('/proc/pressure/cpu'))
        snapshot['host_mem_available_kib']=telemetry_field(telemetry_read('/proc/meminfo'),'MemAvailable:')
        cg=telemetry_cgroup()
        if cg is not None:
            snapshot['_cgroup']=cg  # compare identity locally; never emitted
            stat=telemetry_read(cg/'cpu.stat')
            snapshot['cgroup_usage_us']=telemetry_field(stat,'usage_usec')
            snapshot['cgroup_nr_throttled']=telemetry_field(stat,'nr_throttled')
            snapshot['cgroup_throttled_us']=telemetry_field(stat,'throttled_usec')
            snapshot['cgroup_cpu_some_us']=telemetry_psi(telemetry_read(cg/'cpu.pressure'))
            snapshot['cgroup_memory_current_b']=telemetry_integer(telemetry_read(cg/'memory.current').strip())
            snapshot['cgroup_memory_lifetime_peak_b']=telemetry_integer(telemetry_read(cg/'memory.peak').strip())
    except Exception:pass
    return snapshot

def telemetry_delta(before,after):
    result={}
    for key in _TELEMETRY_COUNTERS:
        a,b=before.get(key),after.get(key)
        if key.startswith('cgroup_') and (before.get('_cgroup') is None or before.get('_cgroup')!=after.get('_cgroup')):a=b=None
        result[key]=round(b-a,6) if a is not None and b is not None and b>=a else None
    for key in _TELEMETRY_GAUGES:
        result[key]=None if key.startswith('cgroup_') and (before.get('_cgroup') is None or before.get('_cgroup')!=after.get('_cgroup')) else after.get(key)
    return result

def telemetry_emit(engine,shard,n,elapsed,before):
    try:
        row={'engine':engine,'shard':shard,'line':n,'elapsed_s':elapsed,
             **telemetry_delta(before,telemetry_snapshot())}
        print('NATIVE_TELEMETRY '+json.dumps(row,separators=(',',':')),flush=True)
    except Exception:pass

def execute(src: Path,preview: Path,module: Path,engine: str,shard: int,checkout: str,expected_artifact: str,out: Path):
    assert shard in range(SHARD_COUNT) and engine in ENGINES
    assert re.fullmatch(r'[a-f0-9]{40}',checkout)
    checked=subprocess.run(['git','rev-parse','HEAD'],cwd=src,check=True,capture_output=True,text=True).stdout.strip()
    assert checked==checkout,(checked,checkout)
    assert subprocess.run(['git','status','--porcelain','--untracked-files=all'],cwd=src,check=True,capture_output=True,text=True).stdout=='','dirty source checkout'
    base=BASE
    deadline=time.monotonic()+60*60
    rows=extract(src/'tools/guide_cross_browser_commands.json'); original=artifact(preview)
    assert original==expected_artifact
    expected=executable_path(module,engine)
    work=assigned(rows,engine)[shard]
    receipt={**run_context(src,checkout),'engine':engine,'shard':shard,'checkout':checkout,'artifact_sha':original,'manifest_sha':digest(rows),'executable':expected,'executable_sha256':hashlib.sha256(Path(expected).read_bytes()).hexdigest(),'toolchain':toolchain_proof(module,engine,expected),'commands':[]}
    out.mkdir(parents=True,exist_ok=False)
    running=True
    server_log=out/'http.log'
    with server_log.open('w') as stdout:
        server=subprocess.Popen([sys.executable,'-m','http.server','--bind','127.0.0.1','--directory',str(preview), '8765'],stdout=stdout,stderr=subprocess.STDOUT)
        try:
            import urllib.request
            for _ in range(50):
                if server.poll() is not None:raise RuntimeError('preview server exited early')
                try:
                    with urllib.request.urlopen(base,timeout=1) as response:
                        if response.status==200:break
                except OSError:time.sleep(.2)
            else:raise RuntimeError('preview unavailable')
            for n,_,command in work:
                argv,overrides=parse_command(command,base)
                assert (src/argv[1]).is_file()
                env=os.environ.copy()
                # Do not accept an upstream executable or alternate engine override.
                for key in ['GUIDE_BROWSER_EXECUTABLE','CHROMIUM_EXECUTABLE','GUIDE_REQUIRED_FULL','GUIDE_NATIVE_CHROMIUM_MODE','LD_PRELOAD','LD_LIBRARY_PATH','WK_CHECKOUT_PATH','WEBKIT_INJECTED_BUNDLE_PATH','GIO_EXTRA_MODULES',*ALLOWED_OVERRIDES]:
                    env.pop(key,None)
                env.update({'GUIDE_BROWSER':engine,'PLAYWRIGHT_MODULE':str(module),'DEBUG':'pw:browser','DEBUG_COLORS':'0'})
                env.update(overrides)
                before=telemetry_snapshot()
                started=time.monotonic()
                remaining=deadline-time.monotonic()
                if remaining<=0:raise RuntimeError('shard deadline exceeded; aggregate must reject incomplete receipt')
                budget=min(COMMAND_TIMEOUT_S,remaining)
                path=out/f'{n}.log'
                print(f'START {engine} shard={shard} id={n} budget_s={budget:.3f} {command}',flush=True)
                with path.open('wb',buffering=0) as stream:
                    rc,timed_out,cleanup_ok,reason=run_bounded(argv,src,env,stream,budget)
                raw=path.read_bytes();output=raw.decode('utf-8',errors='replace')
                try:
                    commands=launches(output,expected)
                    receipt_ok=True
                except AssertionError:
                    commands=[];receipt_ok=False
                receipt['commands'].append({'line':n,'command':command,'exit_code':rc,'actual_launches':commands,
                    'launch_ok':receipt_ok,'log_sha256':hashlib.sha256(raw).hexdigest(),'elapsed_s':round(time.monotonic()-started,3),
                    'timed_out':timed_out,'cleanup_ok':cleanup_ok,'budget_s':round(budget,3),'failure_reason':reason})
                print(f'{engine} shard={shard} {n}: {command} rc={rc} launch_ok={receipt_ok} elapsed_s={receipt["commands"][-1]["elapsed_s"]} timeout={timed_out} cleanup={cleanup_ok} reason={reason}',flush=True)
                # A timed-out process which was cleaned up must not deprive later
                # fixtures of their evidence. Unknown cleanup stops the shard red.
                if not cleanup_ok:raise RuntimeError('unverified command cleanup; refusing to reuse test process environment')
                telemetry_emit(engine,shard,n,receipt['commands'][-1]['elapsed_s'],before)
        finally:
            server.terminate()
            try:server.wait(timeout=5)
            except subprocess.TimeoutExpired:server.kill();server.wait()
            receipt['artifact_after']=artifact(preview)
            receipt['source_clean_after']=subprocess.run(['git','status','--porcelain','--untracked-files=all'],cwd=src,check=True,capture_output=True,text=True).stdout==''
            (out/'receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
    assert receipt['artifact_after']==original and receipt['source_clean_after'] is True
    assert all(x['exit_code']==0 and x['launch_ok'] and x['timed_out'] is False and x['cleanup_ok'] is True for x in receipt['commands'])

def verify(actual,rows,engine,checkout,artifact_sha,expected_executable,log_roots,expected_executable_sha=None,expected_context=None,expected_attempts=None,expected_toolchain=None):
    assert engine in ENGINES and sorted(v['shard'] for v in actual)==list(range(SHARD_COUNT)) and len(actual)==SHARD_COUNT and len(log_roots)==SHARD_COUNT
    if expected_attempts is not None:
        assert expected_context is not None and set(expected_attempts)==set(range(SHARD_COUNT))
        assert all(isinstance(n,str) and n.isdigit() and 1<=int(n)<=int(expected_context['attempt']) for n in expected_attempts.values())
    for v in actual:
        i=v['shard']
        if expected_context is not None:
            selected=dict(expected_context)
            if expected_attempts is not None:selected['attempt']=expected_attempts[i]
            assert all(v.get(k)==val for k,val in selected.items()),'wrong run, selected attempt, tree or authored head/base'
        assert all(v.get(k)==val for k,val in {'engine':engine,'checkout':checkout,'artifact_sha':artifact_sha,
            'artifact_after':artifact_sha,'source_clean_after':True,'manifest_sha':digest(rows),'executable':expected_executable}.items())
        assert expected_toolchain is not None and v.get('toolchain')==expected_toolchain,'wrong or missing independently reconstructed toolchain'
        if expected_executable_sha is not None:assert v.get('executable_sha256')==expected_executable_sha,'wrong executable digest'
        expected=assigned(rows,engine)[i]; observed=v['commands']
        assert [(o['line'],o['command']) for o in observed]==[(n,c) for n,_,c in expected]
        for o in observed:
            assert o['exit_code']==0 and o['launch_ok'] is True and o.get('timed_out') is False and o.get('cleanup_ok') is True
            assert 0<o['budget_s']<=COMMAND_TIMEOUT_S and o.get('failure_reason')==''
            log=(log_roots[i]/f"{o['line']}.log").read_bytes()
            assert hashlib.sha256(log).hexdigest()==o['log_sha256']
            assert launches(log.decode('utf-8',errors='replace'),expected_executable)==o['actual_launches']
    return sum(len(v['commands']) for v in actual)

def proof_bounded():
    import tempfile
    # Use short isolated process groups; no real guide or browser is contacted.
    child="import signal,time;signal.signal(signal.SIGTERM,signal.SIG_IGN);print('child output',flush=True);time.sleep(10)"
    with tempfile.TemporaryDirectory() as temp:
        for mode in ('normal','timeout','leak'):
            log=Path(temp)/(mode+'.log')
            if mode=='normal':
                code="print('normal output',flush=True)"
            else:
                code=("import subprocess,sys,time;subprocess.Popen([sys.executable,'-c',"+repr(child)+"]);"
                      "print('parent output',flush=True);time.sleep(.1);"+("time.sleep(10)" if mode=='timeout' else ""))
            began=time.monotonic()
            with log.open('wb',buffering=0) as stream:
                rc,expired,clean,reason=run_bounded([sys.executable,'-c',code],temp,os.environ.copy(),stream,.5,grace=.2)
            raw=log.read_bytes()
            assert time.monotonic()-began<5.0
            if mode=='normal':assert (rc,expired,clean,reason,raw)==(0,False,True,'',b'normal output\n')
            else:
                assert b'parent output\n' in raw and b'child output\n' in raw
                assert clean and rc==(124 if mode=='timeout' else 125)
                assert expired==(mode=='timeout') and reason==('command-timeout' if expired else 'surviving-process-group')
    print('PASS bounded isolated commands: ordinary success, raw output on timeout, leftover child rejected and cleaned')

def proof(src):
    proof_bounded()
    rows=extract(src/'tools/guide_cross_browser_commands.json')
    for n,_,c in rows:
        parse_command(c)
    for invalid in ['node tools/a.cjs "$base_url"; ls','BAD=1 node tools/a.cjs "$base_url"','node ../a.cjs "$base_url"','node tools/a.cjs "$base_url" --danger']:
        try:parse_command(invalid)
        except AssertionError:continue
        raise AssertionError(('accepted command',invalid))
    engine='/opt/firefox/firefox'
    assert launches('pw:browser <launching> '+engine+' -headless',engine)==[engine+' -headless']
    for invalid in ['','pw:browser <launching> /wrong/firefox','pw:browser <launching> '+engine+'X']:
        try:launches(invalid,engine)
        except AssertionError:continue
        raise AssertionError(('accepted bad process',invalid))
    # Exercise the aggregate against fabricated witness logs; not native evidence.
    import tempfile
    with tempfile.TemporaryDirectory() as temp:
        context={'run_id':'1','attempt':'2','tree':'d'*40,'authored_head':'e'*40,'base_sha':'f'*40}
        for engine in ENGINES:
            paths=[Path(temp)/engine/str(i) for i in range(SHARD_COUNT)]
            checkout='a'*40; art='b'*64; exe='/opt/pinned/'+engine+('/firefox' if engine=='firefox' else '/pw_run.sh')
            witness={'package_version':ENGINE_PINS[engine][0],'test_only':True}
            actual=[]
            for i,work in enumerate(assigned(rows,engine)):
                paths[i].mkdir(parents=True)
                rec={**context,'engine':engine,'shard':i,'checkout':checkout,'artifact_sha':art,'artifact_after':art,'source_clean_after':True,'manifest_sha':digest(rows),'executable':exe,'executable_sha256':'c'*64,'toolchain':witness,'commands':[]}
                for n,_,cmd in work:
                    log=f'pw:browser <launching> {exe} --test\n'.encode()
                    (paths[i]/f'{n}.log').write_bytes(log)
                    rec['commands'].append({'line':n,'command':cmd,'exit_code':0,'launch_ok':True,'actual_launches':[exe+' --test'],'log_sha256':hashlib.sha256(log).hexdigest(),'timed_out':False,'cleanup_ok':True,'budget_s':300.0,'failure_reason':''})
                actual.append(rec)
            assert verify(actual,rows,engine,checkout,art,exe,paths,'c'*64,context,expected_toolchain=witness)==ENGINES[engine]
            mixed=copy.deepcopy(actual);mixed[0]['attempt']='1'
            selected_attempts={i:('1' if i==0 else '2') for i in range(SHARD_COUNT)}
            assert verify(mixed,rows,engine,checkout,art,exe,paths,'c'*64,context,selected_attempts,expected_toolchain=witness)==ENGINES[engine]
            for invalid,attempts in [(mixed,{**selected_attempts,0:'2'}),(actual,selected_attempts),(mixed,{**selected_attempts,0:'3'}),(mixed,{i:n for i,n in selected_attempts.items() if i!=0})]:
                try:verify(invalid,rows,engine,checkout,art,exe,paths,'c'*64,context,attempts,expected_toolchain=witness)
                except AssertionError:continue
                raise AssertionError('accepted stale or unauthoritative retry receipt')
            bads=[actual[:-1],[actual[0],actual[0],*actual[2:]],actual+[actual[-1]]]
            out_of_range=copy.deepcopy(actual);out_of_range[-1]['shard']=SHARD_COUNT;bads.append(out_of_range)
            for key,wrong in [('toolchain',{'wrong':True}),('run_id','0'),('attempt','0'),('tree','0'*40),('authored_head','0'*40),('base_sha','0'*40),('engine','other'),('artifact_after','0'*64),('source_clean_after',False),('checkout','0'*40),('executable','/wrong'),('executable_sha256','0'*64),('manifest_sha','0'*64)]:
                b=copy.deepcopy(actual);b[0][key]=wrong;bads.append(b)
            for key,wrong in [('exit_code',1),('command','wrong'),('line',-1),('launch_ok',False),('actual_launches',[]),('log_sha256','0'*64),('timed_out',True),('cleanup_ok',False),('budget_s',301.0),('failure_reason','surviving-process-group')]:
                b=copy.deepcopy(actual);b[0]['commands'][0][key]=wrong;bads.append(b)
            for b in bads:
                try:verify(b,rows,engine,checkout,art,exe,paths,'c'*64,context,expected_toolchain=witness)
                except AssertionError:continue
                raise AssertionError('accepted corrupt aggregate')
    print(f'STATIC ONLY: parsed exact {len(rows)} ordered commands; rejected unsafe command variants, missing/wrong browser traces and corrupt aggregate receipts. No native execution.')
if __name__=='__main__':
    ap=argparse.ArgumentParser();sub=ap.add_subparsers(dest='mode',required=True)
    a=sub.add_parser('proof');a.add_argument('source',type=Path)
    a=sub.add_parser('run');a.add_argument('source',type=Path);a.add_argument('preview',type=Path);a.add_argument('module',type=Path);a.add_argument('engine',choices=ENGINES);a.add_argument('shard',type=int);a.add_argument('checkout');a.add_argument('artifact_sha');a.add_argument('output',type=Path)
    a=sub.add_parser('verify');a.add_argument('source',type=Path);a.add_argument('engine',choices=ENGINES);a.add_argument('checkout');a.add_argument('artifact_sha');a.add_argument('module',type=Path);a.add_argument('receipts',type=Path,nargs=SHARD_COUNT)
    z=ap.parse_args()
    if z.mode=='proof':proof(z.source)
    elif z.mode=='run':execute(z.source.resolve(),z.preview.resolve(),z.module.resolve(),z.engine,z.shard,z.checkout,z.artifact_sha,z.output.resolve())
    else:
        dirs=z.receipts;receipts=[json.loads((i/'receipt.json').read_text()) for i in dirs];rows=extract(z.source/'tools/guide_cross_browser_commands.json')
        exe=executable_path(z.module.resolve(),z.engine)
        print('Verified exact native command union',verify(receipts,rows,z.engine,z.checkout,z.artifact_sha,exe,dirs,hashlib.sha256(Path(exe).read_bytes()).hexdigest(),run_context(z.source.resolve(),z.checkout),expected_toolchain=toolchain_proof(z.module.resolve(),z.engine,exe)))
