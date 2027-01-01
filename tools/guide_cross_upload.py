"""Freeze and recheck complete cross-shard evidence; no network or upload."""
import hashlib,json,os,re,stat,sys
from pathlib import Path
from guide_cross_manifest import extract,assigned,digest
from guide_cross_runner import run_context,launches

if not __debug__: raise RuntimeError("Assertions required")
LIMIT=64*1024*1024
FILE_LIMIT=16*1024*1024

def names_and_digest(files):
    assert type(files) is dict and {'receipt.json','http.log'}<=set(files)
    assert all(re.fullmatch(r'(?:receipt\.json|http\.log|[0-9]+\.log)',n) and isinstance(b,bytes) and len(b)<=FILE_LIMIT for n,b in files.items())
    assert sum(map(len,files.values()))<=LIMIT
    rows=[[n,len(b),hashlib.sha256(b).hexdigest()] for n,b in sorted(files.items())]
    return hashlib.sha256(json.dumps(rows,separators=(',',':')).encode()).hexdigest()

def read_regular(root):
    assert root.is_dir() and not root.is_symlink()
    entries=sorted(root.iterdir());assert 2<=len(entries)<=362
    files={};modes={};total=0
    for p in entries:
        fd=os.open(p,os.O_RDONLY|os.O_NOFOLLOW|os.O_NONBLOCK)
        with os.fdopen(fd,'rb') as f:
            s=os.fstat(f.fileno())
            assert stat.S_ISREG(s.st_mode) and s.st_size<=FILE_LIMIT
            b=f.read(FILE_LIMIT+1)
            end=os.fstat(f.fileno())
            assert len(b)==s.st_size and (s.st_dev,s.st_ino,s.st_mode,s.st_size,s.st_mtime_ns,s.st_ctime_ns)==(end.st_dev,end.st_ino,end.st_mode,end.st_size,end.st_mtime_ns,end.st_ctime_ns)
        assert p.lstat().st_ino==s.st_ino and p.lstat().st_dev==s.st_dev and stat.S_ISREG(p.lstat().st_mode)
        total+=len(b);assert total<=LIMIT
        files[p.name]=b;modes[p.name]=s.st_mode
    assert sorted(p.name for p in root.iterdir())==sorted(files)
    return files,modes

def complete_snapshot(source,folder):
    files,modes=read_regular(folder)
    def pairs(items):
        d={}
        for k,v in items:
            assert k not in d
            d[k]=v
        return d
    rec=json.loads(files['receipt.json'],object_pairs_hook=pairs)
    checkout=os.environ['GITHUB_SHA'];engine=os.environ['GUIDE_BROWSER'];shard=int(os.environ['GUIDE_CROSS_SHARD'])
    expected=os.environ['GUIDE_EXPECTED_ARTIFACT']
    rows=extract(source/'tools/guide_cross_browser_commands.json')
    work=assigned(rows,engine)[shard]
    assert all(rec.get(k)==v for k,v in {**run_context(source,checkout),'checkout':checkout,'artifact_sha':expected,'artifact_after':expected,'source_clean_after':True,'manifest_sha':digest(rows),'engine':engine,'shard':shard}.items())
    assert set(files)=={'receipt.json','http.log',*(f'{n}.log' for n,_,_ in work)}
    commands=rec['commands']
    assert [(o['line'],o['command']) for o in commands]==[(n,c) for n,_,c in work]
    for o in commands:
        assert o['exit_code']==0 and o['launch_ok'] is True and o['cleanup_ok'] is True and o['timed_out'] is False and o['failure_reason']==''
        raw=files[f"{o['line']}.log"]
        assert hashlib.sha256(raw).hexdigest()==o['log_sha256']
        assert launches(raw.decode('utf-8',errors='replace'),rec['executable'])==o['actual_launches']
    return {'digest':names_and_digest(files),'modes':modes,'count':len(files)}

def classify(first,aid,dig,native='success',freeze='success',cancelled=False):
    assert native=='success' and freeze=='success' and cancelled is False
    if first=='success' and re.fullmatch(r'[1-9][0-9]*',aid) and re.fullmatch(r'[a-f0-9]{64}',dig):
        return ('initial','success')
    if first=='failure' and aid==dig=='':
        return ('recovered','failure-empty')
    raise AssertionError('ambiguous first upload')

def main():
    if sys.argv[1:]==['choose']:
        print(*classify(os.environ['FIRST_OUTCOME'],os.environ['FIRST_ID'],os.environ['FIRST_DIGEST'],native=os.environ['NATIVE_OUTCOME'],freeze=os.environ['FREEZE_OUTCOME']))
        return
    mode,src,folder,freeze=sys.argv[1:]
    snapshot=complete_snapshot(Path(src).resolve(),Path(folder))
    p=Path(freeze)
    if mode=='freeze':
        with p.open('x') as f:json.dump(snapshot,f,sort_keys=True,separators=(',',':'))
    else:
        assert mode=='check' and not p.is_symlink() and p.is_file()
        assert json.loads(p.read_bytes())==snapshot,'immutable evidence bytes or file modes changed'
    print('frozen='+snapshot['digest'])
if __name__=='__main__':main()
