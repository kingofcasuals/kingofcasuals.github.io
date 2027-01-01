"""Exact cross-browser command sharding and manifest integrity proof."""
from __future__ import annotations
import copy, hashlib, json, re, sys
from pathlib import Path

EXPECTED='87887356aa3e8a6b69dc37d8d09646c63baccecbbbb6da7ffeb8ae8a52d072cf'
COMMAND=re.compile(r'(?:[A-Z_][A-Z0-9_]*=[^ ]+ )*node tools/[\w.-]+\.cjs "\$base_url"(?: .+)?')
ENGINES={'firefox':353,'webkit':361}
SHARD_COUNT=4
CUTS={'firefox':(205,306,382),'webkit':(189,305,385)}
def digest(value):
    return hashlib.sha256(json.dumps(value,separators=(',',':'),ensure_ascii=False).encode()).hexdigest()
def extract(path):
    # Explicitly reviewed command manifest migrated from the original serial job.
    # Keep IDs/order, engine predicate and full command. Adding/removing a
    # fixture deliberately updates the manifest, counts and reviewed digest.
    rows=json.loads(path.read_text())
    assert isinstance(rows,list) and len(rows)==361
    previous=0
    for n,mode,command in rows:
        assert isinstance(n,int) and n>previous, 'command IDs must be unique and ordered'
        previous=n
        assert mode in ('both','webkit') and COMMAND.fullmatch(command),(n,mode,command)
    assert digest(rows)==EXPECTED,'reviewed cross-browser manifest changed'
    # Cartesian coverage of the original main-card fixture: one command per
    # width in EACH cross browser. Chromium invokes its unchanged all-width default.
    main_card = 'node tools/check_main_card_art_browser.cjs "$base_url"'
    assert [r for r in rows if r[2].startswith(main_card)]==[
        [416,'both',main_card+' 320'],[434,'both',main_card+' 390'],[435,'both',main_card+' 1920']
    ],'main-card cross viewport coverage changed'
    war_atlas = 'node tools/check_war_atlas_cache_browser.cjs "$base_url"'
    assert [r for r in rows if r[2].startswith(war_atlas)]==[[436,'both',war_atlas+' 320'],[437,'both',war_atlas+' 390'],[438,'both',war_atlas+' 1920']], 'War Atlas cross viewport coverage changed'
    watchlist = 'node tools/check_watchlist_focus_browser.cjs "$base_url"'
    assert [r for r in rows if r[2].startswith(watchlist)]==[[439,'both',watchlist]], 'Watchlist portable cross-browser coverage changed'
    for engine,count in ENGINES.items():
        assert sum(mode in ('both',engine) for _,mode,_ in rows)==count
    return rows
def assigned(rows,engine):
    assert engine in ENGINES
    commands=[row for row in rows if row[1] in ('both',engine)]
    assert len(commands)==ENGINES[engine]
    ids=[row[0] for row in commands]
    cuts=[0,*[ids.index(n)+1 for n in CUTS[engine]],len(commands)]
    chunks=[commands[i:j] for i,j in zip(cuts,cuts[1:])]
    assert len(chunks)==SHARD_COUNT and all(chunks) and [row for chunk in chunks for row in chunk]==commands
    return chunks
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
    assert len(actual)==SHARD_COUNT and sorted(v['shard'] for v in actual)==list(range(SHARD_COUNT)), 'missing or duplicate shard'
    assert sorted(actual,key=lambda v:v['shard'])==expected,'missing, wrong, failed or reordered command/artifact/checkout'
def tests(rows,artifact_sha,checkout):
    for engine in ENGINES:
        good=expectations(rows,engine,artifact_sha,checkout)
        verify(list(reversed(good)),rows,engine,artifact_sha,checkout)
        wrong=[]
        wrong.extend([good[:-1],[good[0],good[0],*good[2:]],good+[good[-1]]])
        out_of_range=copy.deepcopy(good);out_of_range[-1]['shard']=SHARD_COUNT;wrong.append(out_of_range)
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
        missing_watchlist=copy.deepcopy(good)
        assert missing_watchlist[-1]['commands'][-1][0]==439
        missing_watchlist[-1]['commands'].pop()
        wrong.append(missing_watchlist)
        for bad in wrong:
            try:verify(bad,rows,engine,artifact_sha,checkout)
            except AssertionError:continue
            raise AssertionError('accepted corrupt receipt')
    print('PASS 2 valid exact four-shard partitions; 26 corrupt receipt scenarios rejected')
if __name__=='__main__':
    src,preview=map(Path,sys.argv[1:3]); checkout=sys.argv[3]
    rows=extract(src/'tools/guide_cross_browser_commands.json'); sha=artifact(preview)
    print('manifest',digest(rows),'artifact',sha)
    for engine in ENGINES:
        print(engine,[len(s) for s in assigned(rows,engine)])
    tests(rows,sha,checkout)
    print('Static only: no native browser execution in this proof.')
