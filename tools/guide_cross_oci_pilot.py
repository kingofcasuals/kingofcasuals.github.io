"""Optional paired OCI pilot only. Never a production gate or a full union claim."""
from __future__ import annotations

import argparse, hashlib, json, os, platform, re, subprocess, sys
from datetime import datetime
from pathlib import Path

from guide_cross_manifest import assigned, artifact, digest, extract
from guide_cross_runner import executable_path, launches, COMMAND_TIMEOUT_S

PILOTS = {'firefox': (2, 78), 'webkit': (3, 70)}
LANES = ('apt', 'oci')
IMAGE = 'sha256:c091b21d9fae78c76e85cd4356431e9b018402f172a214fc7d7a5e9a7e29d8ac'
# Playwright writes these installation/validation bookkeeping markers itself.
# Never omit any actual executable, library, resource or symlink from the tree.
GENERATED = {'INSTALLATION_COMPLETE', 'DEPENDENCIES_VALIDATED'}

if not __debug__:
    raise RuntimeError('Pilot verification requires assertions enabled')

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
    if lane == 'oci':
        assert prefix.is_relative_to('/ms-playwright')
    else:
        assert 'ms-playwright' in prefix.parts and not prefix.is_relative_to('/ms-playwright')
    root = directory/'cross'
    receipt = json.loads((root/'receipt.json').read_text())
    assert all(receipt.get(k) == val for k,val in expected.items()), 'wrong input or artifact receipt'
    assert receipt['engine'] == engine and receipt['shard'] == shard
    assert receipt['executable'] == before['executable'] and receipt['executable_sha256'] == before['executable_sha256']
    commands = receipt['commands']
    exact = assigned(rows, engine)[shard]
    assert len(commands) == PILOTS[engine][1]
    assert [(o['line'],o['command']) for o in commands] == [(n,c) for n,_,c in exact]
    assert {f.name for f in root.glob('*.log') if f.name!='http.log'} == {f'{n}.log' for n,_,_ in exact}
    for row in commands:
        assert row['exit_code']==0 and row['launch_ok'] is True and row['timed_out'] is False and row['cleanup_ok'] is True
        assert 0 < row['budget_s'] <= COMMAND_TIMEOUT_S and row['failure_reason']==''
        raw=(root/f"{row['line']}.log").read_bytes()
        assert hashlib.sha256(raw).hexdigest()==row['log_sha256']
        assert launches(raw.decode('utf-8', errors='replace'), before['executable'])==row['actual_launches']
    return before, sum(r['elapsed_s'] for r in commands)

def iso(value):
    return datetime.fromisoformat(value.replace('Z', '+00:00'))
def seconds(start,end):
    result=(iso(end)-iso(start)).total_seconds()
    assert result>=0
    return result

def timings(job, lane, ready):
    assert job['status']=='completed' and job['conclusion']=='success'
    steps={s['name']:s for s in job['steps']}
    def duration(name):
        s=steps[name]
        assert s['conclusion']=='success'
        return seconds(s['started_at'],s['completed_at'])
    selected='Install selected native engine and Linux dependencies'
    native=steps['Run exact selected shard and record native receipt']
    init='Initialize containers'
    # The ready file is emitted before checkout; the API timestamp measures
    # elapsed startup (including OCI pull), not just the npm step.
    assert iso(ready)>=iso(job['started_at'])
    return {'startup_to_first_step_s':seconds(job['started_at'],ready),
            'container_initialization_s':duration(init) if lane=='oci' and init in steps else None,
            'npm_s':duration('Install pinned Playwright npm package'),
            'engine_install_s':duration(selected) if lane=='apt' else 0,
            'pre_native_s':seconds(job['started_at'],native['started_at']),
            'native_s':duration(native['name']),
            'total_s':seconds(job['started_at'],job['completed_at'])}

def verify(source,preview,receipts,jobs_path,logs,run,attempt,checkout,base):
    assert git(source,'rev-parse','HEAD')==checkout and git(source,'rev-parse','HEAD^')==base
    rows=extract(source/'tools/guide_cross_browser_commands.json')
    art=artifact(preview)
    expected={'run_id':run,'attempt':attempt,'checkout':checkout,'authored_head':checkout,'base_sha':base,
              'tree':git(source,'rev-parse','HEAD^{tree}'),'artifact_sha':art,'artifact_after':art,
              'source_clean_after':True,'manifest_sha':digest(rows)}
    jj=json.loads(jobs_path.read_text())
    if isinstance(jj,dict):jj=jj['jobs']
    prefix=f'pilot-'
    expected_names={f'{prefix}{lane}-{run}-{attempt}-{engine}-{shard}' for lane in LANES for engine,(shard,_) in PILOTS.items()}
    assert {d.name for d in receipts.iterdir() if d.is_dir()}==expected_names
    results={}
    for lane in LANES:
        for engine,(shard,_) in PILOTS.items():
            name=f'{prefix}{lane}-{run}-{attempt}-{engine}-{shard}'
            directory=receipts/name
            a,elapsed=verify_one(directory,rows,engine,shard,expected,lane)
            jobname=f'OCI pilot {lane} ({engine}, shard {shard})'
            jobs=[j for j in jj if j['name']==jobname]
            assert len(jobs)==1 and str(jobs[0]['run_id'])==run and jobs[0]['head_sha']==checkout
            assert str(jobs[0]['run_attempt'])==attempt
            t=timings(jobs[0],lane,(directory/'runner-ready.txt').read_text().strip())
            raw=(logs/f'{lane}-{engine}-{shard}.log').read_text(errors='replace')
            # If the hosted log does not prove an actual pull with transferred
            # layers, withhold a cold-image performance conclusion.
            t['cold_pull_observed']=(lane=='oci' and IMAGE in raw and bool(re.search(r'(?i)docker pull',raw))
                and bool(re.search(r'(?i)pulling fs layer|downloading|download complete|pull complete',raw)))
            if lane=='oci' and t['container_initialization_s'] is None:
                t['cold_pull_observed']=False
            t['fixture_elapsed_sum_s']=round(elapsed,3)
            results[lane,engine]=(a,t)
    parity=[]
    for engine in PILOTS:
        a,at=results['apt',engine];o,ot=results['oci',engine]
        for k in ['revision_dir','relative_executable','executable_sha256','distribution_sha256',
                  'distribution_records','distribution_files','playwright_version','node_version','python_version','platform']:
            assert a[k]==o[k], (engine,'different native/runtime distribution',k)
        delta=at['pre_native_s']-ot['pre_native_s']
        parity.append(ot['cold_pull_observed'] and delta>=120 and delta>=.30*at['pre_native_s']
                      and at['total_s']-ot['total_s']>=120
                      and ot['native_s']<=at['native_s']+max(60,.10*at['native_s']))
        print(engine,'selected shard',PILOTS[engine][0], 'exact commands per arm',PILOTS[engine][1],
              'native executable sha',a['executable_sha256'],'distribution sha',a['distribution_sha256'],
              json.dumps({'apt':at,'oci':ot},sort_keys=True))
    print('Verified selected native commands:',sum(v[1] for v in PILOTS.values()),'per arm; not a full suite or release gate')
    print('PILOT PROMISING: proceed to full paired four-shard benchmark' if all(parity) else
          'PILOT HOLD: cold timing or measurable paired reduction not proved for both selected shards')

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    sub=ap.add_subparsers(dest='mode',required=True)
    a=sub.add_parser('attest');a.add_argument('module',type=Path);a.add_argument('engine',choices=PILOTS);a.add_argument('output',type=Path)
    c=sub.add_parser('compare');c.add_argument('engine',choices=PILOTS);c.add_argument('before',type=Path);c.add_argument('after',type=Path)
    v=sub.add_parser('verify')
    for key in ['source','preview','receipts','jobs','logs']:v.add_argument(key,type=Path)
    for key in ['run','attempt','checkout','base']:v.add_argument(key)
    z=ap.parse_args()
    if z.mode=='attest':attest(z.module,z.engine,z.output)
    elif z.mode=='compare':compare_attestations(json.loads(z.before.read_text()),json.loads(z.after.read_text()),z.engine)
    else:verify(z.source,z.preview,z.receipts,z.jobs,z.logs,z.run,z.attempt,z.checkout,z.base)
