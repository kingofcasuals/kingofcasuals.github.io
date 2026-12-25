"""Disposable exact-head War Atlas native diagnostic only; never a release gate."""
from __future__ import annotations
import hashlib, json, os, re, subprocess, sys, time
from pathlib import Path
from guide_cross_manifest import artifact, digest, extract
from guide_cross_runner import executable_path, launches, run_bounded
WIDTHS=(320,390,1920)
NEGATIVES=('partial','digest','latest-owner','history-owner','stale','raw-digest','held-raw')
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def main():
    assert len(sys.argv)==6
    src,preview,module=map(lambda p:Path(p).resolve(),sys.argv[1:4])
    engine,out=sys.argv[4],Path(sys.argv[5]).resolve()
    assert engine in ('chromium','firefox','webkit')
    assert os.environ['GITHUB_REF']=='refs/heads/ci/war-atlas-native-diagnostic'
    checkout=subprocess.check_output(['git','rev-parse','HEAD'],cwd=src,text=True).strip()
    tree=subprocess.check_output(['git','rev-parse','HEAD^{tree}'],cwd=src,text=True).strip()
    assert checkout==os.environ['GITHUB_SHA'] and re.fullmatch('[a-f0-9]{40}',tree)
    assert subprocess.check_output(['git','status','--porcelain','--untracked-files=all'],cwd=src,text=True)==''
    product=artifact(preview);manifest=digest(extract(src/'tools/guide_cross_browser_commands.json'))
    assert product==os.environ['EXPECTED_MAP_PRODUCT'] and manifest==os.environ['EXPECTED_MAP_MANIFEST']
    assert not (preview/'war-atlas/cache').exists()
    core=module.parent/'playwright-core'; assert json.loads((module/'package.json').read_text())['version']=='1.62.1'
    assert json.loads((core/'package.json').read_text())['version']=='1.62.1'
    env=os.environ.copy();env.update(DEBUG='pw:browser',DEBUG_COLORS='0',GUIDE_BROWSER=engine,PLAYWRIGHT_MODULE=str(module))
    for k in ('GUIDE_BROWSER_EXECUTABLE','CHROMIUM_EXECUTABLE','GUIDE_REQUIRED_FULL','GUIDE_NATIVE_CHROMIUM_MODE','GUIDE_FULL_EXECUTABLE'):
        env.pop(k,None)
    if engine=='chromium':
        expected=Path(subprocess.check_output(['node','-e','process.stdout.write(require(process.argv[1]).chromium.executablePath())',str(module)],text=True)).resolve(strict=True)
        rev=next(b['revision'] for b in json.loads((core/'browsers.json').read_text())['browsers'] if b['name']=='chromium')
        assert expected.name=='chrome' and ('chromium-'+str(rev)) in expected.parts and os.access(expected,os.X_OK)
        env.update(GUIDE_REQUIRED_FULL='1',GUIDE_NATIVE_CHROMIUM_MODE='full',GUIDE_RAW_PLAYWRIGHT_MODULE=str(module),
                   GUIDE_FULL_EXECUTABLE=str(expected),GUIDE_BROWSER_EXECUTABLE=str(expected),CHROMIUM_EXECUTABLE=str(expected),
                   PLAYWRIGHT_MODULE=str(src/'tools/required_full_chromium.cjs'))
    else:expected=Path(executable_path(module,engine))
    receipt={'diagnostic_only':True,'checkout':checkout,'tree':tree,'run_id':os.environ['GITHUB_RUN_ID'],'attempt':os.environ['GITHUB_RUN_ATTEMPT'],
             'engine':engine,'manifest_sha':manifest,'artifact_sha_before':product,'executable':str(expected),'executable_sha256':sha(expected),'commands':[]}
    for width in WIDTHS:
        args=['node','tools/check_war_atlas_cache_browser.cjs','http://127.0.0.1:8765/',str(width)]
        log=out/f'{width}.log'; start=time.monotonic(); issues=[]
        with log.open('wb') as stream:
            rc,timeout,cleanup,reason=run_bounded(args,src,env,stream,300.0)
        text=log.read_text(errors='replace')
        try:
            actual_launches=launches(text,str(expected))
            assert len(actual_launches)==1,'expected one native launch for the exact width'
            if engine=='chromium':assert text.count('GUIDE_FULL_LAUNCH_OK ')==1,'missing exact full Chromium launch witness'
        except AssertionError as e:
            actual_launches=[];issues.append(str(e))
        if rc==0 and not timeout and cleanup:
            if f'PASS {engine} {width} synthetic cache, owner opt-in/history privacy, local overlay, geometry and text scaling' not in text:issues.append('missing exact map positive')
            if f'Home Back focus {engine} {width} ' not in text:issues.append('missing exact Home Back journey')
            for negative in NEGATIVES:
                count=len(re.findall(r'^PASS '+engine+' '+re.escape(negative)+r'$',text,re.M))
                if count!=(1 if width==390 else 0):issues.append('wrong negative coverage: '+negative)
        else:issues.append('nonzero/timeout/orphan process')
        record={'width':width,'argv':args,'rc':rc,'timeout':timeout,'cleanup':cleanup,'reason':reason,
                'seconds':round(time.monotonic()-start,3),'raw_log':log.name,'raw_sha256':sha(log),
                'launch_count':len(actual_launches),'issues':issues,'passed':not issues}
        receipt['commands'].append(record);print(json.dumps(record),flush=True)
        if issues:print('\n'.join(text.splitlines()[-30:]),flush=True)
        # Intentionally continue to the other exact width, each a new process;
        # never retry or treat a prior receipt as native success.
    receipt['artifact_sha_after']=artifact(preview)
    receipt['passed']=receipt['artifact_sha_after']==product and not (preview/'war-atlas/cache').exists() and all(r['passed'] for r in receipt['commands'])
    (out/'receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
    assert receipt['passed'],'War Atlas diagnostic failed (raw evidence retained)'
if __name__=='__main__':main()
