"""Optional dependency-aware setup pilot; never a production gate."""
import argparse, hashlib, json, os, platform, re, subprocess, sys, time
from pathlib import Path
from guide_cross_manifest import artifact, digest, extract, assigned
from guide_cross_runner import executable_path, launches, COMMAND_TIMEOUT_S

GENERATED = {'INSTALLATION_COMPLETE', 'DEPENDENCIES_VALIDATED'}
if not __debug__:
    raise RuntimeError('Pilot requires assertions enabled')

def file_sha(path):
    sha = hashlib.sha256()
    with path.open('rb') as f:
        for block in iter(lambda: f.read(1024 * 1024), b''):
            sha.update(block)
    return sha.hexdigest()

def tree_records(root):
    records = []
    for path in sorted(root.rglob('*')):
        rel = path.relative_to(root).as_posix()
        if rel in GENERATED:
            assert path.is_file() and not path.is_symlink(), rel
            continue
        if path.is_symlink():
            records.append([rel, 'symlink', os.readlink(path)])
        elif path.is_file():
            records.append([rel, 'file', file_sha(path), path.stat().st_mode & 0o111])
        elif not path.is_dir():
            raise AssertionError(('unexpected distribution object', rel))
    assert records
    return records

def attest(module, engine, output):
    executable = Path(executable_path(module.resolve(), engine))
    root = next(p for p in executable.parents if re.fullmatch(engine + r'-\d+', p.name))
    records = tree_records(root)
    release = dict(line.split('=', 1) for line in Path('/etc/os-release').read_text().splitlines() if '=' in line)
    assert release['ID'].strip('"') == 'ubuntu' and release['VERSION_ID'].strip('"') == '24.04'
    assert platform.machine() == 'x86_64'
    relative = executable.relative_to(root).as_posix()
    assert [relative, 'file', file_sha(executable), executable.stat().st_mode & 0o111] in records
    receipt = {'engine': engine, 'revision_dir': root.name, 'executable': str(executable),
               'relative_executable': relative, 'executable_sha256': file_sha(executable),
               'distribution_sha256': digest(records), 'distribution_files': len(records),
               'distribution_records': records,
               'playwright_version': '1.62.1',
               'node_version': subprocess.check_output(['node', '--version'], text=True).strip(),
               'python_version': platform.python_version(), 'platform': 'ubuntu-24.04-x86_64'}
    with output.open('x') as f:
        json.dump(receipt, f, indent=2, sort_keys=True)
        f.write('\n')
    print('Native executable and distribution attestation', engine, receipt['revision_dir'],
          receipt['executable_sha256'], receipt['distribution_sha256'], receipt['distribution_files'])


def classify(code, output):
    # Exact v1.62.1 Linux install-deps --dry-run output, no shell parsing.
    output = output.strip()
    if code == 0 and output == 'All system dependencies are installed.':
        return 'ready', []
    match = re.fullmatch(r'Missing system dependencies \(([1-9][0-9]*)\):\n((?:  [a-z0-9][a-z0-9+.:~-]*\n?)+)', output)
    if code == 1 and match:
        packages = [s.strip() for s in match[2].splitlines()]
        if len(packages) == int(match[1]) == len(set(packages)):
            return 'missing', packages
    raise RuntimeError(('unknown dependency-check outcome', code, output))

def run(argv, path, env, timeout=1800):
    started = time.monotonic()
    with path.open('x') as f:
        subprocess_result = subprocess.run(argv, stdout=f, stderr=subprocess.STDOUT, env=env, timeout=timeout)
    result = {'rc': subprocess_result.returncode, 'elapsed_s': round(time.monotonic()-started,3), 'log':path.name}
    print(result, flush=True)
    return result, path.read_text(errors='replace')

def prepare(module, engine, lane, out):
    assert engine in ('firefox','webkit') and lane in ('apt','aware')
    env = dict(os.environ, LC_ALL='C', LANG='C')
    assert not env.get('PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS')
    browser_dir = Path(env['PLAYWRIGHT_BROWSERS_PATH'])
    assert browser_dir.is_dir() and not any(browser_dir.iterdir()), 'must start cold'
    cli = ['node', str(module/'cli.js')]
    events = {}
    if lane == 'aware':
        r, output = run(cli+['install-deps','--dry-run',engine],out/'dry-run.log',env,120)
        events['dry_run'] = r
        state, packages = classify(r['rc'], output)
    else:
        state, packages = 'baseline', []
    cmd = cli+['install']
    if state != 'ready':
        cmd += ['--with-deps']
    r, output = run(cmd+[engine],out/'install.log',env)
    events['install'] = r
    if r['rc'] or 'Playwright Host validation warning' in output or 'Skipping host requirements validation logic' in output:
        raise RuntimeError('Install or native host validation did not pass; see raw log')
    # Recheck both lanes after setup. The existing baseline may have installed
    # dependencies even when already present; no third repair attempt.
    r, output = run(cli+['install-deps','--dry-run',engine],out/'final-dry-run.log',env,120)
    events['final_dry_run'] = r
    assert classify(r['rc'],output) == ('ready',[])
    with (out/'setup.json').open('x') as f:
        json.dump({'lane':lane,'engine':engine,'branch':state,'packages':packages,
                   'cold_path':str(browser_dir),'events':events},f,indent=2)
    attest(module,engine,out/'engine-before.json')

def smoke(module, engine, preview, out):
    import http.server, threading
    from functools import partial
    handler=partial(http.server.SimpleHTTPRequestHandler,directory=str(preview))
    with http.server.ThreadingHTTPServer(('127.0.0.1',0),handler) as server:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        base='http://127.0.0.1:'+str(server.server_port)+'/'
        exe=executable_path(module,engine)
        env=dict(os.environ, DEBUG='pw:browser')
        js="""const assert=require('node:assert/strict');
const [mod,engine,exe,base]=process.argv.slice(1);
(async()=>{const b=await require(mod)[engine].launch({executablePath:exe});try{
 const p=await b.newPage({viewport:{width:390,height:844}});
 await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 let response=await p.goto(base,{waitUntil:'domcontentloaded',timeout:15000});
 assert.equal(response.status(),200);
 await p.locator('#page-overview.active #home-build-query').waitFor({timeout:15000});
 assert.equal(p.url(),base);
 console.log('PILOT_NATIVE_PREVIEW_OK',engine,b.version());
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});"""
        r, output = run(['node','-e',js,str(module),engine,exe,base],out/'smoke.log',env,60)
        server.shutdown()
        assert r['rc'] == 0 and 'PILOT_NATIVE_PREVIEW_OK '+engine+' ' in output
        assert launches(output,exe)
        with (out/'smoke.json').open('x') as f:
            json.dump(dict(r,artifact=artifact(preview),executable=exe),f,indent=2)

def git(src,*args):
    return subprocess.check_output(['git', '-C', str(src), *args], text=True).strip()

def valid_attestation(value, engine):
    assert value['engine'] == engine and value['platform'] == 'ubuntu-24.04-x86_64'
    assert value['playwright_version'] == '1.62.1'
    assert re.fullmatch(engine+r'-\d+', value['revision_dir'])
    assert value['node_version'].startswith('v24.') and value['python_version'].startswith('3.12.')
    records = value['distribution_records']
    paths = [r[0] for r in records]
    assert len(records) == value['distribution_files'] == len(set(paths)) and records
    assert digest(records) == value['distribution_sha256']
    for rec in records:
        assert not Path(rec[0]).is_absolute() and '..' not in Path(rec[0]).parts
        if rec[1] == 'file':
            assert len(rec) == 4 and re.fullmatch(r'[a-f0-9]{64}', rec[2]) and isinstance(rec[3], int) and rec[3] & ~0o111 == 0
        else:
            assert len(rec) == 3 and rec[1] == 'symlink'
    binary = next(r for r in records if r[0] == value['relative_executable'])
    assert binary[1] == 'file' and binary[2] == value['executable_sha256'] and binary[3]
    path = Path(value['executable'])
    assert path.is_absolute() and value['revision_dir'] in path.parts

def compare_attestations(before, after, engine):
    valid_attestation(before, engine)
    valid_attestation(after, engine)
    if before == after:
        return
    # Firefox creates a zero-byte runtime parent lock during actual execution.
    # Keep the raw receipt; accept only that single exact nonexecutable addition.
    lock = ['firefox/.parentlock', 'file', hashlib.sha256(b'').hexdigest(), 0]
    assert engine == 'firefox' and lock not in before['distribution_records']
    assert after['distribution_records'].count(lock) == 1
    retained = [r for r in after['distribution_records'] if r != lock]
    assert retained == before['distribution_records']
    comparable = dict(after, distribution_records=retained,
                      distribution_files=len(retained), distribution_sha256=digest(retained))
    assert comparable == before, 'native engine distribution mutated'
    print('Observed only empty Firefox runtime lock added; all installed distribution records unchanged')

def verify_one(directory, rows, engine, shard, expected, lane):
    before = json.loads((directory/'engine-before.json').read_text())
    after = json.loads((directory/'engine-after.json').read_text())
    compare_attestations(before, after, engine)
    prefix = Path(before['executable'])
    setup=json.loads((directory/'setup.json').read_text())
    assert setup['lane']==lane and setup['engine']==engine
    assert prefix.is_relative_to(Path(setup['cold_path']))
    assert Path(setup['cold_path']).name.startswith('ms-playwright.')
    assert setup['branch']=='baseline' if lane=='apt' else setup['branch'] in ('ready','missing')
    if lane=='aware':
        state, packages=classify(setup['events']['dry_run']['rc'], (directory/'dry-run.log').read_text())
        assert (state,packages)==(setup['branch'],setup['packages'])
    assert setup['events']['install']['rc']==0
    assert classify(setup['events']['final_dry_run']['rc'], (directory/'final-dry-run.log').read_text())==('ready',[])
    smoke_receipt=json.loads((directory/'smoke.json').read_text())
    assert smoke_receipt['rc']==0 and smoke_receipt['artifact']==expected['artifact_sha']
    assert smoke_receipt['executable']==before['executable']
    smoke_log=(directory/'smoke.log').read_text()
    assert 'PILOT_NATIVE_PREVIEW_OK '+engine+' ' in smoke_log and launches(smoke_log,before['executable'])
    root = directory/'cross'
    receipt = json.loads((root/'receipt.json').read_text())
    assert all(receipt.get(k) == val for k,val in expected.items()), 'wrong input or artifact receipt'
    assert receipt['engine'] == engine and receipt['shard'] == shard
    assert receipt['executable'] == before['executable'] and receipt['executable_sha256'] == before['executable_sha256']
    commands = receipt['commands']
    exact = assigned(rows, engine)[shard]
    assert len(commands) == len(exact)
    assert [(o['line'],o['command']) for o in commands] == [(n,c) for n,_,c in exact]
    assert {f.name for f in root.glob('*.log') if f.name!='http.log'} == {f'{n}.log' for n,_,_ in exact}
    for row in commands:
        assert row['exit_code']==0 and row['launch_ok'] is True and row['timed_out'] is False and row['cleanup_ok'] is True
        assert 0 < row['budget_s'] <= COMMAND_TIMEOUT_S and row['failure_reason']==''
        raw=(root/f"{row['line']}.log").read_bytes()
        assert hashlib.sha256(raw).hexdigest()==row['log_sha256']
        assert launches(raw.decode('utf-8', errors='replace'), before['executable'])==row['actual_launches']
    return before, sum(r['elapsed_s'] for r in commands)


def verify(source, preview, receipts, jobs, run_id, attempt, checkout, base):
    assert git(source,'rev-parse','HEAD')==checkout and git(source,'rev-parse','HEAD^')==base
    rows=extract(source/'tools/guide_cross_browser_commands.json')
    art=artifact(preview)
    expected={'run_id':run_id,'attempt':attempt,'checkout':checkout,'authored_head':checkout,'base_sha':base,
              'tree':git(source,'rev-parse','HEAD^{tree}'),'artifact_sha':art,'artifact_after':art,
              'source_clean_after':True,'manifest_sha':digest(rows)}
    jobs=json.loads(jobs.read_text())
    if isinstance(jobs,dict): jobs=jobs['jobs']
    from datetime import datetime
    def duration(a,b):
        return (datetime.fromisoformat(b.replace('Z','+00:00'))-datetime.fromisoformat(a.replace('Z','+00:00'))).total_seconds()
    results={}
    for engine,shard in [('firefox',2),('webkit',3)]:
        for lane in ['apt','aware']:
            directory=receipts/f'dependency-{lane}-{run_id}-{attempt}-{engine}-{shard}'
            attestation,fixture_sum=verify_one(directory,rows,engine,shard,expected,lane)
            match=[j for j in jobs if j['name']==f'Dependency pilot {lane} ({engine}, shard {shard})']
            assert len(match)==1
            j=match[0]
            assert str(j['run_id'])==run_id and str(j['run_attempt'])==attempt and j['head_sha']==checkout
            assert j['status']=='completed' and j['conclusion']=='success'
            steps={s['name']:s for s in j['steps']}
            native=steps['Run exact commands and record real executable, timing, result and artifact']
            setup=steps['Install exact engine by assigned setup method and attest']
            assert native['conclusion']==setup['conclusion']=='success'
            receipt=json.loads((directory/'setup.json').read_text())
            t={'branch':receipt['branch'],'pre_native_s':duration(j['started_at'],native['started_at']),
               'setup_s':duration(setup['started_at'],setup['completed_at']),
               'native_s':duration(native['started_at'],native['completed_at']),
               'total_s':duration(j['started_at'],j['completed_at']),'fixture_sum_s':fixture_sum,
               'selected_commands':len(assigned(rows,engine)[shard])}
            results[engine,lane]=(attestation,t)
        a,at=results[engine,'apt']; b,bt=results[engine,'aware']
        for k in ['revision_dir','relative_executable','executable_sha256','distribution_sha256','distribution_records','distribution_files','playwright_version','node_version','python_version','platform']:
            assert a[k]==b[k],(engine,k)
        saving=at['pre_native_s']-bt['pre_native_s']
        promising=(bt['branch']=='ready' and saving>=120 and saving>=.30*at['pre_native_s'] and at['total_s']-bt['total_s']>=120 and bt['native_s']<=at['native_s']+max(60,.10*at['native_s']))
        print(engine,json.dumps({'apt':at,'aware':bt,'promising':promising},sort_keys=True))
    print('Paired native selected-shard parity verified; not a full release gate.')

def main():
    p=argparse.ArgumentParser()
    s=p.add_subparsers(dest='action',required=True)
    for name in ('prepare','smoke','attest'):
        c=s.add_parser(name)
        c.add_argument('module',type=Path)
        c.add_argument('engine',choices=('firefox','webkit'))
        if name=='prepare':c.add_argument('lane',choices=('apt','aware'))
        if name=='smoke':c.add_argument('preview',type=Path)
        c.add_argument('out',type=Path)
    v=s.add_parser('verify')
    for key in ('source','preview','receipts','jobs'):v.add_argument(key,type=Path)
    for key in ('run_id','attempt','checkout','base'):v.add_argument(key)
    args=p.parse_args()
    if args.action=='prepare':prepare(args.module,args.engine,args.lane,args.out)
    elif args.action=='smoke':smoke(args.module,args.engine,args.preview,args.out)
    elif args.action=='attest':attest(args.module,args.engine,args.out)
    else:verify(args.source,args.preview,args.receipts,args.jobs,args.run_id,args.attempt,args.checkout,args.base)

if __name__=='__main__':main()
