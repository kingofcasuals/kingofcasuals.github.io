"""One-shot isolated WebKit cmd77 diagnostic; never release qualification."""
from pathlib import Path
import hashlib, json, math, os, re, subprocess, sys, tempfile, time, urllib.request
import guide_cross_runner as cross
from guide_cross_manifest import extract, digest, artifact

BRANCH='refs/heads/experimental/koc-650-wk77-diagnostic-20270101-a01'
REPO='kingofcasuals/kingofcasuals.github.io'
ACTOR='EMP1241'
ACTOR_ID='64876321'
PARENT='b4c9565a62d9045a9b5436b7fc4473fddf2b4fa8'
PARENT_TREE='c7a8077aac8f9bf97d4a500e2d11075b0087fd24'
PRODUCT='ff88f975b6b2391faacec93a0317397625e8a4a73e0eb610133137f2956bc7be'
MANIFEST='f81508bfc8383ee22e8e7aa7977fe6b031a28a0254f5285b7596178a5b148134'
WORKFLOW='.github/workflows/isolated-wk77-native-diagnostic.yml'
HELPER='tools/wk77_native_diagnostic.py'
FIXTURE='tools/check_guide_views_browser.cjs'
ORIGINAL_FIXTURE_SHA='8595af5f29ef68b58dd1baafe3049b7094c8d36ba81b183d3f804367f5c31264'
FIXTURE_SHA='7f8837f9b23135d5d2c444b79b00fd8d18300d348cea9570ca8f5b28d3cd6dae'
FIXTURE_BLOB='30454a9cac9e24364a39c88e416cd9a2a998bd62'
BASE='http://127.0.0.1:8765/'
EXE='/home/runner/.cache/ms-playwright/webkit-2370/pw_run.sh'
TREE_PINS=('8234ebc59c2b4949bcee39e1b47b95937eda6e9aa86fbd4986b0042de2a50a1f','1aee7fc2f91a8d7745fa075bd6896df3bfcde2c00ccdcbbc3249f220382b5fa9')
EXE_SHA='a85baad3d8c07173ac387a59b41500c382b21ed692afe0964d29aac247ccc63b'
WK_BUNDLE={'minibrowser_launcher':'990aafd77eb05fb166c0ab5ae9765d1e6ea728e1643f3d61773cb19be869e277','minibrowser':'cabd927f18f32bc22280fc5f730b84d035dd2bfb71cb53fad3ed1c3e2f3de5ef','network_process':'9a3d142a2b4f9869dc8de529d561db7ce4244c1da8442d9e9a48442c06be05d0','libsoup':'47ac78474975d417b377a68cbbea58794a90c533f8ec93f6d2c6d96312956bd7'}
SHA=re.compile(r'[0-9a-f]{64}\Z')
GIT=re.compile(r'[0-9a-f]{40}\Z')
MAX_LOG=8*1024*1024
MAX_REPORT=64*1024

def check(ok,label):
    if not ok: raise ValueError(label)
def sha(p):return cross.sha_file(Path(p))
def git(src,*args):
    return subprocess.run(['git',*args],cwd=src,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True,check=True,timeout=20).stdout.strip()
def event_check(event,env):
    check(env.get('GITHUB_EVENT_NAME')=='push' and env.get('GITHUB_REF')==BRANCH and env.get('GITHUB_REPOSITORY')==REPO,'event-context')
    check(env.get('GITHUB_RUN_ATTEMPT')=='1' and env.get('GITHUB_ACTOR')==ACTOR and env.get('GITHUB_ACTOR_ID')==ACTOR_ID and env.get('GITHUB_TRIGGERING_ACTOR')==ACTOR,'actor-attempt')
    check(GIT.fullmatch(env.get('GITHUB_SHA','')) and re.fullmatch(r'[0-9]{1,20}',env.get('GITHUB_RUN_ID','')),'run-identity')
    check(event.get('before')==PARENT and event.get('after')==env['GITHUB_SHA'] and event.get('ref')==BRANCH,'event-commit')
    check(all(event.get(k) is False for k in ('created','deleted','forced')),'event-kind')
    check(event.get('sender',{}).get('id')==int(ACTOR_ID) and event['sender'].get('type')=='User','event-sender')
    check(event.get('repository',{}).get('full_name')==REPO and event['repository'].get('private') is False,'event-repository')
def guard(src,env):
    event_check(json.loads(Path(env['GITHUB_EVENT_PATH']).read_text()),env)
    head=env['GITHUB_SHA']
    check(git(src,'rev-parse','HEAD')==head,'checkout')
    check(git(src,'rev-list','--parents','-n1','HEAD')==head+' '+PARENT,'sole-parent')
    check(git(src,'rev-parse','HEAD^^{tree}')==PARENT_TREE,'parent-tree')
    check(set(git(src,'diff-tree','--no-commit-id','--name-status','-r','HEAD').splitlines())=={'A\t'+WORKFLOW,'A\t'+HELPER,'M\t'+FIXTURE},'exact-three-paths')
    check(git(src,'rev-parse','HEAD^:'+FIXTURE)=='b3c50439004209a1d0677ddd06e0680767de9daa','original-fixture-blob')
    check(git(src,'rev-parse','HEAD:'+FIXTURE)==FIXTURE_BLOB and sha(src/FIXTURE)==FIXTURE_SHA,'fixture-pin')
    check(SHA.fullmatch(env.get('HARNESS_SHA','')) and sha(src/HELPER)==env['HARNESS_SHA'],'helper-pin')
    for p in (WORKFLOW,HELPER,FIXTURE):
        check(git(src,'ls-tree','HEAD',p).startswith('100644 blob '),'source-mode')
    check(not git(src,'status','--porcelain','--untracked-files=all'),'source-clean')
    return {'checkout':head,'tree':git(src,'rev-parse','HEAD^{tree}'),'parent':PARENT,'parent_tree':PARENT_TREE,'run_id':env['GITHUB_RUN_ID'],'attempt':1,'actor_id':ACTOR_ID,'diagnostic_only':True,'release_credit':False}
def toolchain(module):
    check(module.name=='playwright' and module.is_dir(),'module-path')
    check(cross.executable_path(module,'webkit')==EXE,'webkit-exe')
    result=cross.toolchain_proof(module,'webkit',EXE)
    check((result['package_tree_sha256'],result['core_tree_sha256'])==TREE_PINS and result['executable_sha256']==EXE_SHA,'package-executable-pins')
    check(result['bundle_sha256']==WK_BUNDLE and result['libsoup_version']=='3.6.6' and result['libsoup']=='minibrowser-wpe/sys/lib/libsoup-3.0.so.0.7.4','webkit-library')
    return {**result,'executable':EXE}
def command_for(rows):
    matches=[x for x in rows if x[0]==77]
    check(matches==[[77,'both','node '+FIXTURE+' "$base_url"']],'fixed-command')
    argv,overrides=cross.parse_command(matches[0][2])
    check(argv==['node',FIXTURE,BASE] and not overrides,'fixed-argv')
    return argv
def check_product(rows,preview):
    check(digest(rows)==MANIFEST and artifact(preview)==PRODUCT,'product-manifest')
def emit(tag,obj):
    print(tag+' '+json.dumps(obj,sort_keys=True,separators=(',',':'),allow_nan=False),flush=True)

PAGES={'overview','analytics','classes','p100','tips','archive','search-roadmap','media'}
STAGES={'resize','hint-visible','hint-label','all-eight-geometry'}
DISPLAYS={'none','block','inline','inline-block','flex','inline-flex','grid','inline-grid','contents','flow-root','table','inline-table','table-row','table-cell','list-item','ruby','ruby-base','ruby-text','block flow','inline flow','inline flow-root','block flex','inline flex','block grid','inline grid'}
def exact_fields(z,fields):
    check(type(z) is dict and set(z)==set(fields.split()),'diagnostic-fields')
def num(x):
    check(type(x) in (float,int) and math.isfinite(x) and abs(x)<=1e9,'diagnostic-number')
    return x
def nums(z,n):
    check(type(z) is list and len(z)==n,'diagnostic-vector')
    return [num(x) for x in z]
def enum(x,valid):
    check(type(x) is str and x in valid,'diagnostic-enum')
    return x
def boolean(z):check(type(z) is bool,'diagnostic-boolean');return z
def box(z):
    if z is None:return
    exact_fields(z,'connected hidden inert display visibility opacity contentVisibility rect hit client scroll')
    for k in ('connected','hidden','inert','hit'):boolean(z[k])
    enum(z['display'],DISPLAYS)
    enum(z['visibility'],{'visible','hidden','collapse'})
    check(type(z['opacity']) is str and re.fullmatch(r'(?:0(?:\.[0-9]{1,16})?|1(?:\.0{1,16})?)',z['opacity']),'diagnostic-opacity')
    if z['contentVisibility'] is not None:enum(z['contentVisibility'],{'visible','hidden','auto'})
    nums(z['rect'],4);nums(z['client'],2);nums(z['scroll'],4)
def dimensions(z):
    exact_fields(z,'width height');num(z['width']);num(z['height'])
def geometry(z):
    exact_fields(z,'requested host stage sample')
    dimensions(z['requested']);check(z['requested']['width'] in (1363,1920) and z['requested']['height']==936,'requested-viewport')
    if z['host'] is not None:dimensions(z['host'])
    enum(z['stage'],STAGES)
    s=z['sample']
    if s is None:return z
    exact_fields(s,'viewport media route focus hint hintIsSlash tab bar top wrap label ancestors tabs')
    v=s['viewport'];exact_fields(v,'inner outer client visual dpr scroll documentScroll visibility')
    for k in ('inner','outer','client','scroll','documentScroll'):nums(v[k],2)
    if v['visual'] is not None:nums(v['visual'],3)
    num(v['dpr']);enum(v['visibility'],{'visible','hidden','prerender'})
    exact_fields(s['media'],'min1081 min1363 max1536')
    for x in s['media'].values():boolean(x)
    if s['route'] is not None:enum(s['route'],PAGES)
    enum(s['focus'],{'body','main','tab','sidebar-search','field','hint','other'})
    for k in ('hint','tab','bar','top','wrap'):box(s[k])
    boolean(s['hintIsSlash'])
    if s['label'] is not None:nums(s['label'],4)
    for key,tag,allowed in (('ancestors','kind',{'tab','bar','top','page-wrap','body','html','other'}),('tabs','page',PAGES)):
        values=s[key];check(type(values) is list and len(values)<=8,'diagnostic-list')
        for row in values:
            check(type(row) is dict and tag in row,'diagnostic-row')
            if tag!='page' or row[tag] is not None:enum(row[tag],allowed)
            box({k:v for k,v in row.items() if k!=tag})
    return z
def safe_report(raw):
    check(len(raw)<=MAX_LOG,'raw-log-limit')
    out={'geometry':None,'diagnostic_unavailable':True,'pass_count':0,'error_kinds':[],'stack':[]}
    for line in raw.decode('utf-8','replace').splitlines():
        if line.startswith('SEARCH_HINT_DIAG '):
            check(out['geometry'] is None,'duplicate-diagnostic')
            payload=line[len('SEARCH_HINT_DIAG '):]
            check(len(payload.encode())<=MAX_REPORT,'diagnostic-size')
            def pairs(p):
                keys=[k for k,v in p]
                check(len(set(keys))==len(keys),'duplicate-diagnostic-field')
                return dict(p)
            out['geometry']=geometry(json.loads(payload,object_pairs_hook=pairs))
            out['diagnostic_unavailable']=out['geometry']['sample'] is None
        elif line.startswith('PASS '):out['pass_count']+=1
        for kind in ('AssertionError [ERR_ASSERTION]','TimeoutError','locator.waitFor:','page.waitForFunction:','page.setViewportSize:'):
            if kind in line and kind not in out['error_kinds']:out['error_kinds'].append(kind)
        for item in re.findall(r'check_guide_views_browser\.cjs:[0-9]{1,5}:[0-9]{1,5}\b',line):
            if item not in out['stack'] and len(out['stack'])<12:out['stack'].append(item)
    check(len(json.dumps(out,separators=(',',':'),allow_nan=False).encode())<=MAX_REPORT,'diagnostic-report-limit')
    return out


def run(src,preview,module):
    proof=guard(src,os.environ)
    rows=extract(src/'tools/guide_cross_browser_commands.json')
    check_product(rows,preview)
    argv=command_for(rows)
    pins=toolchain(module)
    emit('WK77_DIAGNOSTIC_BEGIN',{**proof,'engine':'webkit','product':PRODUCT,'manifest':MANIFEST,'toolchain':pins,'command':77,'expected_launches':4})
    env={k:os.environ[k] for k in ('PATH','HOME','LANG','LC_ALL','TZ','TMPDIR','RUNNER_TEMP','XDG_RUNTIME_DIR') if k in os.environ}
    env.update(GUIDE_BROWSER='webkit',PLAYWRIGHT_MODULE=str(module),DEBUG='pw:browser',DEBUG_COLORS='0')
    with tempfile.TemporaryDirectory(prefix='wk77-diag-',dir=os.environ['RUNNER_TEMP']) as td:
        output=Path(td)/'77.log'
        server=subprocess.Popen([sys.executable,'-m','http.server','--bind','127.0.0.1','--directory',str(preview),'8765'],cwd=src,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,start_new_session=True)
        try:
            for _ in range(50):
                check(server.poll() is None,'server-exited')
                try:
                    with urllib.request.urlopen(BASE,timeout=1) as response:
                        if response.status==200:break
                except OSError:time.sleep(.2)
            else:raise ValueError('server-unavailable')
            start=time.monotonic()
            with output.open('wb',buffering=0) as stream:
                rc,timed,clean,reason=cross.run_bounded(argv,src,env,stream,cross.COMMAND_TIMEOUT_S)
            info={'id':77,'fixture':FIXTURE,'original_fixture_sha256':ORIGINAL_FIXTURE_SHA,'fixture_sha256':sha(src/FIXTURE),'rc':rc,'timeout':timed,'cleanup':clean,'reason':reason,'elapsed_s':round(time.monotonic()-start,3),'budget_s':cross.COMMAND_TIMEOUT_S,'raw_sha256':sha(output),'raw_bytes':output.stat().st_size,'expected_launches':4}
            try:
                check(info['raw_bytes']<=MAX_LOG,'raw-log-limit')
                raw=output.read_bytes()
                launches=cross.launches(raw.decode('utf-8','replace'),EXE)
                info['actual_launch_count']=len(launches)
                info['launch_ok']=len(launches)==4
                info['safe']=safe_report(raw)
            except (ValueError,AssertionError,UnicodeError,json.JSONDecodeError):
                info['proof_error']=True
                info['launch_ok']=False
            emit('WK77_DIAGNOSTIC_COMMAND',info)
        finally:
            server_clean=cross.stop_group(server,5.0)
        clean_source=not git(src,'status','--porcelain','--untracked-files=all')
        product_same=artifact(preview)==PRODUCT
        good=clean_source and product_same and server_clean and rc==0 and info.get('launch_ok') and not timed and clean and not info.get('proof_error')
        emit('WK77_DIAGNOSTIC_END',{**proof,'engine':'webkit','product_after':PRODUCT if product_same else None,'source_clean':clean_source,'server_cleanup':server_clean,'status':'PASS' if good else 'HOLD','release_credit':False})
        return 0 if good else 1

def model():
    env=dict(GITHUB_EVENT_NAME='push',GITHUB_REF=BRANCH,GITHUB_REPOSITORY=REPO,GITHUB_RUN_ATTEMPT='1',GITHUB_ACTOR=ACTOR,GITHUB_ACTOR_ID=ACTOR_ID,GITHUB_TRIGGERING_ACTOR=ACTOR,GITHUB_SHA='1'*40,GITHUB_RUN_ID='1')
    event=dict(before=PARENT,after=env['GITHUB_SHA'],ref=BRANCH,created=False,deleted=False,forced=False,sender={'id':int(ACTOR_ID),'type':'User'},repository={'full_name':REPO,'private':False})
    event_check(event,env)
    import copy
    rejects=0
    def rejected(fn):
        nonlocal rejects
        try:fn()
        except (ValueError,AssertionError):rejects+=1
        else:raise AssertionError('accepted corrupt model')
    for key,val in [('before','0'*40),('after','2'*40),('ref','refs/heads/main'),('created',True),('deleted',True),('forced',True),('sender',{'id':0,'type':'User'}),('repository',{'full_name':REPO,'private':True})]:
        x=copy.deepcopy(event);x[key]=val;rejected(lambda:event_check(x,env))
    for key,val in [('GITHUB_RUN_ATTEMPT','2'),('GITHUB_ACTOR','other'),('GITHUB_ACTOR_ID','0'),('GITHUB_TRIGGERING_ACTOR','other'),('GITHUB_EVENT_NAME','pull_request'),('GITHUB_REF','refs/heads/main'),('GITHUB_REPOSITORY','other')]:
        x=dict(env);x[key]=val;rejected(lambda:event_check(event,x))
    rows=extract(Path(__file__).resolve().parent/'guide_cross_browser_commands.json')
    check(command_for(rows)==['node',FIXTURE,BASE],'original-command')
    for bad in ([],[[77,'webkit','node '+FIXTURE+' "$base_url"']],[[77,'both','node '+FIXTURE+' "$base_url" 320']], [r for r in rows if r[0]==77]*2):
        rejected(lambda:command_for(bad))
    rect=dict(connected=True,hidden=False,inert=False,display='inline',visibility='visible',opacity='1',contentVisibility='visible',rect=[1,2,3,4],hit=True,client=[3,4],scroll=[3,4,0,0])
    sample=dict(viewport=dict(inner=[1363,936],outer=[1363,936],client=[1363,936],visual=[1363,936,1],dpr=1,scroll=[0,0],documentScroll=[1363,936],visibility='visible'),media=dict(min1081=True,min1363=True,max1536=True),route='search-roadmap',focus='field',hint=rect,hintIsSlash=True,tab=rect,bar=rect,top=rect,wrap=rect,label=[1,2,3,4],ancestors=[dict(kind='tab',**rect)],tabs=[dict(page='search-roadmap',**rect)])
    z=dict(requested=dict(width=1363,height=936),host=dict(width=1363,height=936),stage='hint-visible',sample=sample)
    def raw(z):return ('SEARCH_HINT_DIAG '+json.dumps(z)).encode()
    check(safe_report(raw(z))['geometry']==z,'preserve-exact-geometry')
    null=dict(z,sample=None);check(safe_report(raw(null))['diagnostic_unavailable'],'null-safe')
    check(safe_report(b'private example\nPASS 320px\nTimeoutError: private data')['error_kinds']==['TimeoutError'],'fixed-error-label')
    check('private' not in json.dumps(safe_report(b'private example\nTimeoutError: private data')),'never-raw')
    for key,val in [('stage','secret'),('requested',{'width':900,'height':936}),('unknown','secret'),('host',{'width':1363,'height':936,'path':'secret'})]:
        x=copy.deepcopy(z);x[key]=val;rejected(lambda:safe_report(raw(x)))
    for key,val in [('route','secret'),('focus','secret'),('tabs',[{}]),('ancestors',[{'kind':'secret',**rect}]),('hintIsSlash','secret'),('hint',dict(rect,display='secret')),('tab',dict(rect,opacity='secret')),('label',[0,0,1e999,1])]:
        x=copy.deepcopy(z);x['sample'][key]=val;rejected(lambda:safe_report(raw(x)))
    for bad in (raw(z)+b'\n'+raw(z),b'SEARCH_HINT_DIAG {"sample":null,"sample":null}',b'x'*(MAX_LOG+1)):
        rejected(lambda:safe_report(bad))
    for count in (3,4):
        lines='\n'.join('pw:browser <launching> '+EXE+' --headless' for _ in range(count))
        check(len(cross.launches(lines,EXE))==count,'actual-launch-count')
        check((len(cross.launches(lines,EXE))==4)==(count==4),'incomplete-not-pass')
    rejected(lambda:cross.launches('no native launch',EXE))
    rejected(lambda:cross.launches('pw:browser <launching> /tmp/wrong --headless',EXE))
    emit('WK77_DIAGNOSTIC_MODEL',{'positive':True,'negative_rejected':rejects,'native':False,'release_credit':False})


if __name__=='__main__':
    try:
        if not __debug__:raise ValueError('assertions-disabled')
        if sys.argv[1:]==['model']:model()
        elif len(sys.argv)==5 and sys.argv[1]=='run':sys.exit(run(*(Path(x).resolve() for x in sys.argv[2:])))
        elif len(sys.argv)==3 and sys.argv[1]=='guard':emit('WK77_DIAGNOSTIC_GUARD',guard(Path(sys.argv[2]).resolve(),os.environ))
        else:raise ValueError('usage')
    except Exception as e:
        emit('WK77_DIAGNOSTIC_INFRA_HOLD',{'error_type':type(e).__name__,'release_credit':False})
        sys.exit(2)
