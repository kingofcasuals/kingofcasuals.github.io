"""Independent five-repeat WebKit qualification; no substitute for mandatory coverage."""
import copy, hashlib, json, os, subprocess, sys, time, urllib.request
from pathlib import Path
from guide_cross_manifest import extract, assigned, artifact, digest
from guide_cross_runner import (BASE, COMMAND_TIMEOUT_S, executable_path, toolchain_proof,
    run_context, parse_command, run_bounded, launches, ALLOWED_OVERRIDES, bundled_soup_version)

N=5
PASS_MARKERS=[f'PASS {w} {h} two exact native returns; state, focus, scroll; pointer, reload and same-length detour unchanged' for w,h in ((320,568),(568,320),(1920,900))]
PASS_MARKERS.append('PASS webkit no Navigation API: native exact link and Back without a return receipt')
COMMAND='node tools/check_class_bookmark_planner_back_browser.cjs "$base_url"'
NAMES={'receipt.json','http.log','probe.log',*(f'{i}.log' for i in range(1,N+1))}
PROBE=r"""
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const modulePath=process.argv[1], base=process.argv[2], proof=JSON.parse(process.argv[3]);
(async()=> {
 const browser=await require(modulePath).webkit.launch();
 try {
  assert.equal(browser.version(),proof.browser_version);
  const page=await browser.newPage();
  await page.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
  await page.goto(base,{waitUntil:'load'});
  assert.equal(await page.evaluate(async()=> (await fetch(location.href)).status),200);
  const children=new Map();
  for(const x of fs.readdirSync('/proc').filter(x=>/^\d+$/.test(x))){
   try {const stat=fs.readFileSync('/proc/'+x+'/stat','utf8'); children.set(+x,+stat.slice(stat.lastIndexOf(')')+2).split(' ')[1]);}catch{}
  }
  const descendant=pid=>{const seen=new Set();while(pid&&!seen.has(pid)){if(pid===process.pid)return true;seen.add(pid);pid=children.get(pid);}return false;};
  const matches=[];
  for(const pid of children.keys()){
   if(!descendant(pid))continue;
   try {
    const exe=fs.realpathSync('/proc/'+pid+'/exe');
    if(exe!==path.join(proof.bundle_root,proof.network_process))continue;
    const mapped=fs.readFileSync('/proc/'+pid+'/maps','utf8').split('\n').map(l=>l.match(/(\/.*libsoup[^ ]*\.so[^ ]*)$/)?.[1]).filter(Boolean);
    const distinct=[...new Set(mapped.map(p=>fs.realpathSync(p)))];
    assert.deepEqual(distinct,[path.join(proof.bundle_root,proof.libsoup)]);
    const contents=fs.readFileSync(distinct[0]);
    const sha=require('node:crypto').createHash('sha256').update(contents).digest('hex');
    assert.equal(sha,proof.bundle_sha256.libsoup);
    matches.push({path:distinct[0],sha256:sha});
   }catch(e){if(e.code==='ENOENT')continue;throw e;}
  }
  assert(matches.length>0,'No controlled WebKit descendant with verified mapped bundled libsoup');
  assert(matches.every(x=>JSON.stringify(x)===JSON.stringify(matches[0])));
  console.log('WEBKIT_LOADED_LIBRARY '+JSON.stringify(matches[0]));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
"""
def sha(raw):return hashlib.sha256(raw).hexdigest()
def clean(src):return subprocess.run(['git','status','--porcelain','--untracked-files=all'],cwd=src,check=True,capture_output=True,text=True).stdout==''
def exact_command(rows):
    found=[(n,c) for n,_,c in assigned(rows,'webkit')[3] if c==COMMAND]
    assert found==[(410,COMMAND)],found
def verify_receipt(rec,files,context,checkout,art,rows,exe,proof,fixture_sha):
    assert set(files)==NAMES
    assert all(rec.get(k)==v for k,v in {**context,'engine':'webkit','shard':3,'checkout':checkout,
        'artifact_sha':art,'artifact_after':art,'manifest_sha':digest(rows),'source_clean_after':True,
        'executable':exe,'toolchain':proof,'command':COMMAND,'command_id':410,'fixture_sha256':fixture_sha}.items())
    exact_command(rows)
    def check(o,raw):
        assert o['exit_code']==0 and o['timed_out'] is False and o['cleanup_ok'] is True and o['failure_reason']==''
        assert 0<o['budget_s']<=COMMAND_TIMEOUT_S and o['log_sha256']==sha(raw)
        assert launches(raw.decode('utf8',errors='replace'),exe)==o['actual_launches']
    check(rec['probe'],files['probe.log'])
    assert len(rec['probe']['actual_launches'])==1
    matched=[json.loads(line.split(' ',1)[1]) for line in files['probe.log'].decode().splitlines() if line.startswith('WEBKIT_LOADED_LIBRARY ')]
    assert matched==[{'path':str(Path(proof['bundle_root'])/proof['libsoup']),'sha256':proof['bundle_sha256']['libsoup']}]
    assert [x['repeat'] for x in rec['repeats']]==list(range(1,N+1))
    assert len({o['log_sha256'] for o in rec['repeats']})==N,'repeated identical execution log'
    for o in rec['repeats']:
        raw=files[f"{o['repeat']}.log"]
        check(o,raw)
        assert len(o['actual_launches'])==4
        assert [line for line in raw.decode('utf8',errors='replace').splitlines() if line.startswith('PASS ')]==PASS_MARKERS
    assert rec['http_sha256']==sha(files['http.log'])
def run(src,preview,module,checkout,art,out):
    rows=extract(src/'tools/guide_cross_browser_commands.json');exact_command(rows)
    assert clean(src) and artifact(preview)==art
    exe=executable_path(module,'webkit');proof=toolchain_proof(module,'webkit',exe)
    fixture_sha=sha((src/'tools/check_class_bookmark_planner_back_browser.cjs').read_bytes())
    rec={**run_context(src,checkout),'checkout':checkout,'engine':'webkit','shard':3,'artifact_sha':art,
         'manifest_sha':digest(rows),'executable':exe,'toolchain':proof,'command':COMMAND,'command_id':410,'fixture_sha256':fixture_sha,'repeats':[]}
    env=os.environ.copy()
    for key in ['GUIDE_BROWSER_EXECUTABLE','CHROMIUM_EXECUTABLE','GUIDE_REQUIRED_FULL','GUIDE_NATIVE_CHROMIUM_MODE','LD_PRELOAD','LD_LIBRARY_PATH','WK_CHECKOUT_PATH','WEBKIT_INJECTED_BUNDLE_PATH','GIO_EXTRA_MODULES',*ALLOWED_OVERRIDES]:
        env.pop(key,None)
    env.update(GUIDE_BROWSER='webkit',PLAYWRIGHT_MODULE=str(module),DEBUG='pw:browser',DEBUG_COLORS='0')
    out.mkdir(parents=True,exist_ok=False)
    deadline=time.monotonic()+10*60
    def execute(argv,path):
        budget=min(COMMAND_TIMEOUT_S,deadline-time.monotonic());assert budget>0
        started=time.monotonic()
        with path.open('wb',buffering=0) as f:rc,expired,cleanup,reason=run_bounded(argv,src,env,f,budget)
        raw=path.read_bytes()
        try:actual=launches(raw.decode('utf8',errors='replace'),exe)
        except AssertionError:actual=[]
        result={'exit_code':rc,'timed_out':expired,'cleanup_ok':cleanup,'failure_reason':reason,'budget_s':round(budget,3),
                'elapsed_s':round(time.monotonic()-started,3),'log_sha256':sha(raw),'actual_launches':actual}
        print(path.name,result,flush=True)
        return result
    with (out/'http.log').open('wb') as f:
        server=subprocess.Popen([sys.executable,'-m','http.server','--bind','127.0.0.1','--directory',str(preview),'8765'],stdout=f,stderr=subprocess.STDOUT)
        try:
            for _ in range(50):
                assert server.poll() is None
                try:
                    with urllib.request.urlopen(BASE,timeout=1) as response:
                        if response.status==200:break
                except OSError:time.sleep(.2)
            else:raise RuntimeError('preview unavailable')
            rec['probe']=execute(['node','-e',PROBE,str(module),BASE,json.dumps(proof)],out/'probe.log')
            assert rec['probe']['exit_code']==0 and rec['probe']['cleanup_ok']
            argv,overrides=parse_command(COMMAND);assert not overrides
            for i in range(1,N+1):
                result=execute(argv,out/f'{i}.log');rec['repeats'].append({'repeat':i,**result})
                assert result['cleanup_ok']
        finally:
            server.terminate()
            try:server.wait(timeout=5)
            except subprocess.TimeoutExpired:server.kill();server.wait()
            rec['artifact_after']=artifact(preview);rec['source_clean_after']=clean(src)
            f.flush()
            rec['http_sha256']=sha((out/'http.log').read_bytes())
            (out/'receipt.json').write_text(json.dumps(rec,indent=2)+'\n')
    verify_receipt(rec,{p.name:p.read_bytes() for p in out.iterdir()},run_context(src,checkout),checkout,art,rows,exe,proof,fixture_sha)
    print('PASS separate exact WebKit load witness and five complete native repetitions')
def proof():
    def rejected(fn):
        try:fn()
        except (AssertionError,KeyError,ValueError):return
        raise AssertionError('unsafe proof accepted')
    assert bundled_soup_version(b'libsoup/3.6.6')=='3.6.6'
    for raw in (b'',b'libsoup/3.6.5',b'libsoup/3.6.6 libsoup/3.6.7'):
        rejected(lambda:bundled_soup_version(raw))
    rows=extract(Path(__file__).resolve().parent/'guide_cross_browser_commands.json')
    exact_command(rows)
    ctx={'run_id':'8','attempt':'2','tree':'a'*40,'authored_head':'b'*40,'base_sha':'c'*40}
    art='d'*64;checkout='e'*40;exe='/opt/webkit-2370/pw_run.sh'
    witness={'bundle_root':'/opt/webkit-2370','libsoup':'minibrowser-wpe/sys/lib/libsoup-3.0.so.0','bundle_sha256':{'libsoup':'f'*64}}
    raw=f'pw:browser <launching> {exe} --test\n'.encode()
    repeat_raw=raw*4+('\n'.join(PASS_MARKERS)+'\n').encode()
    def entry(log):
        return {'exit_code':0,'timed_out':False,'cleanup_ok':True,'failure_reason':'','budget_s':300.0,
                'log_sha256':sha(log),'actual_launches':launches(log.decode(),exe)}
    probe_raw=raw+('WEBKIT_LOADED_LIBRARY '+json.dumps({'path':witness['bundle_root']+'/'+witness['libsoup'],'sha256':'f'*64})+'\n').encode()
    files={'receipt.json':b'', 'http.log':b'http', 'probe.log':probe_raw, **{f'{i}.log':repeat_raw+str(i).encode() for i in range(1,N+1)}}
    receipt={**ctx,'engine':'webkit','shard':3,'checkout':checkout,'artifact_sha':art,'artifact_after':art,
        'manifest_sha':digest(rows),'source_clean_after':True,'executable':exe,'toolchain':witness,'command':COMMAND,'command_id':410,
        'fixture_sha256':'1'*64,'http_sha256':sha(files['http.log']),'probe':entry(probe_raw),'repeats':[{'repeat':i,**entry(files[f'{i}.log'])} for i in range(1,N+1)]}
    def verify(r=receipt,f=files):verify_receipt(r,f,ctx,checkout,art,rows,exe,witness,'1'*64)
    verify()
    for key,value in [('attempt','1'),('command_id',411),('artifact_after','0'*64),('toolchain',{}),('source_clean_after',False)]:
        rejected(lambda:verify({**receipt,key:value}))
    rejected(lambda:verify({**receipt,'repeats':receipt['repeats'][:-1]}))
    for key,val in [('exit_code',1),('cleanup_ok',False),('timed_out',True),('actual_launches',[]),('budget_s',301.0)]:
        bad=copy.deepcopy(receipt);bad['repeats'][2][key]=val;rejected(lambda:verify(bad))
    bad=copy.deepcopy(receipt);bad['probe']=entry(raw);rejected(lambda:verify(bad,{**files,'probe.log':raw}))
    rejected(lambda:verify(f={**files,'3.log':raw+b'altered'}))
    for wrong in [probe_raw.replace(witness['libsoup'].encode(),b'wrong.so'),probe_raw.replace(b'f'*64,b'0'*64),raw]:
        bad=copy.deepcopy(receipt);bad['probe']=entry(wrong);rejected(lambda:verify(bad,{**files,'probe.log':wrong}))
    wrong=raw*4+b'PASS incorrect\n';bad=copy.deepcopy(receipt);bad['repeats'][0]={'repeat':1,**entry(wrong)};rejected(lambda:verify(bad,{**files,'1.log':wrong}))
    rejected(lambda:verify(f={**files,'unexpected.log':b''}))
    print('PASS exact synthetic 5-repeat and runtime-witness receipts; reject stale, corrupt, missing, red, cleanup and unverified library controls (no native execution)')
if __name__=='__main__':
    if sys.argv[1:] == ['proof']:proof()
    else:
        assert len(sys.argv)==7
        src,preview,module,checkout,art,out=sys.argv[1:]
        run(Path(src).resolve(),Path(preview).resolve(),Path(module).resolve(),checkout,art,Path(out).resolve())
