"""Read-only proof for exact cross-browser command sharding. Not a release gate."""
from __future__ import annotations
import copy, hashlib, json, re, sys
from pathlib import Path

EXPECTED='9fc49253c32dd39d76a37fc6b9499c581c9eff114c3e28efcc072296dd767cd8'
COMMAND=re.compile(r'(?:[A-Z_][A-Z0-9_]*=[^ ]+ )*node tools/[\w.-]+\.cjs "\$base_url"(?: .+)?')
ENGINES={'firefox':341,'webkit':349}
def digest(value):
    return hashlib.sha256(json.dumps(value,separators=(',',':'),ensure_ascii=False).encode()).hexdigest()
def extract(path):
    rows=[]; mode='both'; in_block=False; blocks=0
    for n,line in enumerate(path.read_text().splitlines(),1):
        if n<74: continue
        t=line.strip()
        if not t or t.startswith('#'):continue
        if t=='if [[ "$GUIDE_BROWSER" == webkit ]]; then':
            assert not in_block, 'nested conditional'
            blocks+=1; in_block=True; mode='webkit';continue
        if t=='fi':
            assert in_block, 'unmatched conditional close'
            in_block=False; mode='both';continue
        assert COMMAND.fullmatch(t), (n,t)
        rows.append([n,mode,t])
    assert not in_block and blocks==1
    assert digest(rows)==EXPECTED
    assert len(rows)==349
    return rows
def assigned(rows,engine):
    assert engine in ENGINES
    commands=[row for row in rows if row[1] in ('both',engine)]
    assert len(commands)==ENGINES[engine]
    size=len(commands)
    return [commands[i*size//3:(i+1)*size//3] for i in range(3)]
def artifact(root):
    files=[]
    for p in sorted(root.rglob('*')):
        assert not p.is_symlink(), str(p)
        if p.is_file():
            files.append([p.relative_to(root).as_posix(),hashlib.sha256(p.read_bytes()).hexdigest()])
    assert files
    return digest(files)
def expectations(rows,engine,artifact_sha,checkout):
    assert re.fullmatch(r'[a-f0-9]{40}',checkout)
    assert re.fullmatch(r'[a-f0-9]{64}',artifact_sha)
    return [{'shard':i,'engine':engine,'manifest_sha':digest(rows),'artifact_sha':artifact_sha,
             'checkout':checkout,'commands':[[n,cmd,0] for n,_,cmd in chunks]}
            for i,chunks in enumerate(assigned(rows,engine))]
def verify(actual,rows,engine,artifact_sha,checkout):
    expected=expectations(rows,engine,artifact_sha,checkout)
    assert len(actual)==3 and sorted(v['shard'] for v in actual)==[0,1,2], 'missing or duplicate shard'
    assert sorted(actual,key=lambda v:v['shard'])==expected,'missing, wrong, failed or reordered command/artifact/checkout'
def tests(rows,artifact_sha,checkout):
    for engine in ENGINES:
        good=expectations(rows,engine,artifact_sha,checkout)
        verify(list(reversed(good)),rows,engine,artifact_sha,checkout)
        wrong=[]
        wrong.extend([good[:2],[good[0],good[0],good[2]]])
        for mutation in ('failed','omitted','reordered','artifact','other_head','other_engine','wrong_id','wrong_command'):
            bad=copy.deepcopy(good)
            if mutation=='failed':bad[0]['commands'][0][2]=1
            elif mutation=='omitted':bad[0]['commands'].pop()
            elif mutation=='reordered':bad[0]['commands'].reverse()
            elif mutation=='artifact':bad[0]['artifact_sha']='0'*64
            elif mutation=='other_head':bad[0]['checkout']='1'*40
            elif mutation=='other_engine':bad[0]['engine']='chromium'
            elif mutation=='wrong_id':bad[0]['commands'][0][0]+=1
            elif mutation=='wrong_command':bad[0]['commands'][0][1]+=' 320'
            wrong.append(bad)
        for bad in wrong:
            try:verify(bad,rows,engine,artifact_sha,checkout)
            except AssertionError:continue
            raise AssertionError('accepted corrupt receipt')
    print('PASS 2 valid exact three-shard partitions; 20 corrupt receipt scenarios rejected')
if __name__=='__main__':
    src,preview=map(Path,sys.argv[1:3]); checkout=sys.argv[3]
    rows=extract(src/'.github/workflows/guide-cross-browser.yml'); sha=artifact(preview)
    print('manifest',digest(rows),'artifact',sha)
    for engine in ENGINES:
        print(engine,[len(s) for s in assigned(rows,engine)])
    tests(rows,sha,checkout)
    print('Static only: no native browser execution in this proof.')
