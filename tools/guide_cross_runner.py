"""Cross-browser runner: exact commands and actual launch receipts.

Native execution is permitted only on an
isolated checkout with the pinned Playwright engine, serving an immutable
local preview. This script never publishes, retries, or selects another engine.
"""
from __future__ import annotations
import argparse, copy, hashlib, json, os, re, shlex, signal, subprocess, sys, time
from pathlib import Path
from guide_cross_manifest import extract, assigned, artifact, digest, ENGINES

if not __debug__:raise RuntimeError('Receipt verification requires assertions enabled')

ALLOWED_OVERRIDES = {'GUIDE_WIDTHS':'320,390,1920', 'GUIDE_FILTER_TRUSTED_ONLY':'1'}
BASE = 'http://127.0.0.1:8765/'
LAUNCH = '<launching> '
def executable_path(module: Path, engine: str) -> str:
    assert engine in ENGINES
    package=json.loads((module/'package.json').read_text())
    core=module.parent/'playwright-core'
    assert package['name']=='playwright' and package['version']=='1.62.1'
    assert json.loads((core/'package.json').read_text())['version']=='1.62.1'
    spec=[r for r in json.loads((core/'browsers.json').read_text())['browsers'] if r['name']==engine]
    assert len(spec)==1
    revisions={str(spec[0]['revision']),*(str(v) for v in spec[0].get('revisionOverrides',{}).values())}
    result=subprocess.run(['node','-e','process.stdout.write(require(process.argv[1])[process.argv[2]].executablePath())',str(module),engine],check=True,capture_output=True,text=True)
    raw=Path(result.stdout)
    assert any(f'{engine}-{rev}' in raw.parts for rev in revisions),(raw,revisions)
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
def execute(src: Path,preview: Path,module: Path,engine: str,shard: int,checkout: str,expected_artifact: str,out: Path):
    assert shard in (0,1,2) and engine in ENGINES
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
    receipt={**run_context(src,checkout),'engine':engine,'shard':shard,'checkout':checkout,'artifact_sha':original,'manifest_sha':digest(rows),'executable':expected,'executable_sha256':hashlib.sha256(Path(expected).read_bytes()).hexdigest(),'commands':[]}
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
                for key in ['GUIDE_BROWSER_EXECUTABLE','CHROMIUM_EXECUTABLE','GUIDE_REQUIRED_FULL','GUIDE_NATIVE_CHROMIUM_MODE',*ALLOWED_OVERRIDES]:
                    env.pop(key,None)
                env.update({'GUIDE_BROWSER':engine,'PLAYWRIGHT_MODULE':str(module),'DEBUG':'pw:browser','DEBUG_COLORS':'0'})
                env.update(overrides)
                started=time.monotonic()
                remaining=deadline-time.monotonic()
                if remaining<=0:raise RuntimeError('shard deadline exceeded; aggregate must reject incomplete receipt')
                process=subprocess.Popen(argv,cwd=src,env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8',errors='replace',start_new_session=True)
                try:
                    output,_=process.communicate(timeout=remaining);rc=process.returncode
                except subprocess.TimeoutExpired:
                    try:os.killpg(process.pid,signal.SIGTERM)
                    except ProcessLookupError:pass
                    try:output,_=process.communicate(timeout=5)
                    except subprocess.TimeoutExpired:
                        try:os.killpg(process.pid,signal.SIGKILL)
                        except ProcessLookupError:pass
                        output,_=process.communicate()
                    rc=124
                path=out/f'{n}.log';path.write_text(output)
                try:
                    commands=launches(output,expected)
                    receipt_ok=True
                except AssertionError:
                    commands=[];receipt_ok=False
                receipt['commands'].append({'line':n,'command':command,'exit_code':rc,'actual_launches':commands,
                    'launch_ok':receipt_ok,'log_sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'elapsed_s':round(time.monotonic()-started,3)})
                print(f'{engine} shard={shard} {n}: {command} rc={rc} launch_ok={receipt_ok} elapsed_s={receipt["commands"][-1]["elapsed_s"]}',flush=True)
        finally:
            server.terminate()
            try:server.wait(timeout=5)
            except subprocess.TimeoutExpired:server.kill();server.wait()
            receipt['artifact_after']=artifact(preview)
            receipt['source_clean_after']=subprocess.run(['git','status','--porcelain','--untracked-files=all'],cwd=src,check=True,capture_output=True,text=True).stdout==''
            (out/'receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
    assert receipt['artifact_after']==original and receipt['source_clean_after'] is True
    assert all(x['exit_code']==0 and x['launch_ok'] for x in receipt['commands'])

def verify(actual,rows,engine,checkout,artifact_sha,expected_executable,log_roots,expected_executable_sha=None,expected_context=None):
    assert engine in ENGINES and sorted(v['shard'] for v in actual)==[0,1,2] and len(actual)==3
    for v in actual:
        i=v['shard']
        if expected_context is not None:assert all(v.get(k)==val for k,val in expected_context.items()),'wrong run, attempt, tree or authored head/base'
        assert all(v.get(k)==val for k,val in {'engine':engine,'checkout':checkout,'artifact_sha':artifact_sha,
            'artifact_after':artifact_sha,'source_clean_after':True,'manifest_sha':digest(rows),'executable':expected_executable}.items())
        if expected_executable_sha is not None:assert v.get('executable_sha256')==expected_executable_sha,'wrong executable digest'
        expected=assigned(rows,engine)[i]; observed=v['commands']
        assert [(o['line'],o['command']) for o in observed]==[(n,c) for n,_,c in expected]
        for o in observed:
            assert o['exit_code']==0 and o['launch_ok'] is True
            log=(log_roots[i]/f"{o['line']}.log").read_bytes()
            assert hashlib.sha256(log).hexdigest()==o['log_sha256']
            assert launches(log.decode('utf-8'),expected_executable)==o['actual_launches']
    return sum(len(v['commands']) for v in actual)

def proof(src):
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
            paths=[Path(temp)/engine/str(i) for i in (0,1,2)]
            checkout='a'*40; art='b'*64; exe='/opt/pinned/'+engine+('/firefox' if engine=='firefox' else '/pw_run.sh')
            actual=[]
            for i,work in enumerate(assigned(rows,engine)):
                paths[i].mkdir(parents=True)
                rec={**context,'engine':engine,'shard':i,'checkout':checkout,'artifact_sha':art,'artifact_after':art,'source_clean_after':True,'manifest_sha':digest(rows),'executable':exe,'executable_sha256':'c'*64,'commands':[]}
                for n,_,cmd in work:
                    log=f'pw:browser <launching> {exe} --test\n'.encode()
                    (paths[i]/f'{n}.log').write_bytes(log)
                    rec['commands'].append({'line':n,'command':cmd,'exit_code':0,'launch_ok':True,'actual_launches':[exe+' --test'],'log_sha256':hashlib.sha256(log).hexdigest()})
                actual.append(rec)
            assert verify(actual,rows,engine,checkout,art,exe,paths,'c'*64,context)==ENGINES[engine]
            bads=[actual[:2],[actual[0],actual[0],actual[2]]]
            for key,wrong in [('run_id','0'),('attempt','0'),('tree','0'*40),('authored_head','0'*40),('base_sha','0'*40),('engine','other'),('artifact_after','0'*64),('source_clean_after',False),('checkout','0'*40),('executable','/wrong'),('executable_sha256','0'*64),('manifest_sha','0'*64)]:
                b=copy.deepcopy(actual);b[0][key]=wrong;bads.append(b)
            for key,wrong in [('exit_code',1),('command','wrong'),('line',-1),('launch_ok',False),('actual_launches',[]),('log_sha256','0'*64)]:
                b=copy.deepcopy(actual);b[0]['commands'][0][key]=wrong;bads.append(b)
            for b in bads:
                try:verify(b,rows,engine,checkout,art,exe,paths,'c'*64,context)
                except AssertionError:continue
                raise AssertionError('accepted corrupt aggregate')
    print('STATIC ONLY: parsed exact 349 ordered commands; rejected unsafe command variants, missing/wrong browser traces and 40 corrupt aggregate receipts. No native execution.')
if __name__=='__main__':
    ap=argparse.ArgumentParser();sub=ap.add_subparsers(dest='mode',required=True)
    a=sub.add_parser('proof');a.add_argument('source',type=Path)
    a=sub.add_parser('run');a.add_argument('source',type=Path);a.add_argument('preview',type=Path);a.add_argument('module',type=Path);a.add_argument('engine',choices=ENGINES);a.add_argument('shard',type=int);a.add_argument('checkout');a.add_argument('artifact_sha');a.add_argument('output',type=Path)
    a=sub.add_parser('verify');a.add_argument('source',type=Path);a.add_argument('engine',choices=ENGINES);a.add_argument('checkout');a.add_argument('artifact_sha');a.add_argument('module',type=Path);a.add_argument('receipt0',type=Path);a.add_argument('receipt1',type=Path);a.add_argument('receipt2',type=Path)
    z=ap.parse_args()
    if z.mode=='proof':proof(z.source)
    elif z.mode=='run':execute(z.source.resolve(),z.preview.resolve(),z.module.resolve(),z.engine,z.shard,z.checkout,z.artifact_sha,z.output.resolve())
    else:
        dirs=[z.receipt0,z.receipt1,z.receipt2];receipts=[json.loads((i/'receipt.json').read_text()) for i in dirs];rows=extract(z.source/'tools/guide_cross_browser_commands.json')
        exe=executable_path(z.module.resolve(),z.engine)
        print('Verified exact native command union',verify(receipts,rows,z.engine,z.checkout,z.artifact_sha,exe,dirs,hashlib.sha256(Path(exe).read_bytes()).hexdigest(),run_context(z.source.resolve(),z.checkout)))
