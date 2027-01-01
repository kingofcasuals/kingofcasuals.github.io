"""Isolated H09 diagnostic, never release qualification. Stdout is bounded safe JSON."""
from pathlib import Path
import hashlib, json, math, os, re, subprocess, sys, tempfile, time, urllib.request
import guide_cross_runner as cross
from guide_cross_manifest import extract, digest, artifact

BRANCH = 'refs/heads/experimental/koc-h09-native-diagnostics-20270101-a03'
REPO = 'kingofcasuals/kingofcasuals.github.io'
ACTOR = 'EMP1241'
ACTOR_ID = '64876321'
PARENT = '2105fee9afa549f0d9b142b3bd010667f406b631'
PARENT_TREE = 'fc1d3abd5f0f6068ced654eefb107fc215ac3992'
COMBINED_TREE = PARENT_TREE
PRODUCT = '41b72ed6c248c28bda8a2e1aea16a2b53b7eab8db309d82065dcf31712c3114b'
MANIFEST = 'f81508bfc8383ee22e8e7aa7977fe6b031a28a0254f5285b7596178a5b148134'
WORKFLOW = '.github/workflows/isolated-h09-native-diagnostics.yml'
HELPER = 'tools/h09_native_diagnostics.py'
FIXTURES = {
    408: 'tools/check_passive_share_undo_browser.cjs',
    174: 'tools/check_exact_rondel_death_and_strugglescream_browser.cjs',
}
SHA = re.compile(r'[0-9a-f]{64}\Z')
GIT = re.compile(r'[0-9a-f]{40}\Z')
MAX_LOG = 8*1024*1024
MAX_REPORT = 64*1024
BASE = 'http://127.0.0.1:8765/'
COMMANDS = {'chromium': (408,), 'firefox': (408,174), 'webkit': (408,)}
PINS = {
 'chromium': ('1.62.1','1234','151.0.7922.34','/home/runner/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome'),
 'firefox': ('1.62.1','1538','153.0','/home/runner/.cache/ms-playwright/firefox-1538/firefox/firefox'),
 'webkit': ('1.64.1','2370','27.2','/home/runner/.cache/ms-playwright/webkit-2370/pw_run.sh'),
}
TREE_PINS = {
 '1.62.1': ('10d31e935ad8b733c457224f0864a464c80da187701a9df0ae39c23b4755617c','e1e5864f59981adbcbeedf3f3c6b0c598bf57c3e7c105fcbc9dc72d374e496ca'),
 '1.64.1': ('8234ebc59c2b4949bcee39e1b47b95937eda6e9aa86fbd4986b0042de2a50a1f','1aee7fc2f91a8d7745fa075bd6896df3bfcde2c00ccdcbbc3249f220382b5fa9'),
}
EXE_SHA = {'firefox':'26e4198abe0dfb93c339239297008b1319711575d8cbae8e2d5122d2017b29a1','webkit':'a85baad3d8c07173ac387a59b41500c382b21ed692afe0964d29aac247ccc63b'}
WK_BUNDLE = {'minibrowser_launcher':'990aafd77eb05fb166c0ab5ae9765d1e6ea728e1643f3d61773cb19be869e277','minibrowser':'cabd927f18f32bc22280fc5f730b84d035dd2bfb71cb53fad3ed1c3e2f3de5ef','network_process':'9a3d142a2b4f9869dc8de529d561db7ce4244c1da8442d9e9a48442c06be05d0','libsoup':'47ac78474975d417b377a68cbbea58794a90c533f8ec93f6d2c6d96312956bd7'}
def check(ok,label):
    if not ok: raise ValueError(label)
def sha(p): return cross.sha_file(Path(p))
def git(src,*args):
    p=subprocess.run(['git',*args],cwd=src,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True,check=True,timeout=20)
    return p.stdout.strip()
def event_check(event, env):
    check(GIT.fullmatch(PARENT) and GIT.fullmatch(PARENT_TREE) and SHA.fullmatch(PRODUCT),'resolved-candidate-pins')
    check(env.get('GITHUB_EVENT_NAME')=='push' and env.get('GITHUB_REF')==BRANCH and env.get('GITHUB_REPOSITORY')==REPO,'event-context')
    check(env.get('GITHUB_RUN_ATTEMPT')=='1' and env.get('GITHUB_ACTOR')==ACTOR and env.get('GITHUB_ACTOR_ID')==ACTOR_ID and env.get('GITHUB_TRIGGERING_ACTOR')==ACTOR,'actor-attempt')
    check(GIT.fullmatch(env.get('GITHUB_SHA','')) and env.get('GITHUB_RUN_ID','').isdigit(),'run-identity')
    check(event.get('before')==PARENT and event.get('after')==env['GITHUB_SHA'] and event.get('ref')==BRANCH,'event-commit')
    check(all(event.get(k) is False for k in ('created','deleted','forced')),'event-kind')
    check(event.get('sender',{}).get('id')==int(ACTOR_ID) and event['sender'].get('type')=='User','event-sender')
    check(event.get('repository',{}).get('full_name')==REPO and event['repository'].get('private') is False,'event-repository')
def check_product(manifest_hash, product_hash):
    check(manifest_hash==MANIFEST and product_hash==PRODUCT,'product-manifest')
def tree_without_diagnostic(src):
    lines=git(src,'ls-tree','-r','HEAD').splitlines()
    root={}
    for line in lines:
        meta,path=line.split('\t',1)
        mode,kind,blob=meta.split(' ')
        if path in (WORKFLOW,HELPER):continue
        check(mode=='100644' and kind=='blob' and GIT.fullmatch(blob),'source-mode')
        cur=root
        parts=path.split('/')
        for name in parts[:-1]:cur=cur.setdefault(name,{})
        cur[parts[-1]]=bytes.fromhex(blob)
    def tree(d):
        payload=b''
        for name,child in sorted(d.items(),key=lambda it:(it[0]+('/' if isinstance(it[1],dict) else '')).encode()):
            isdir=isinstance(child,dict)
            payload+=(b'40000' if isdir else b'100644')+b' '+name.encode()+b'\0'+(tree(child) if isdir else child)
        return hashlib.sha1(b'tree '+str(len(payload)).encode()+b'\0'+payload).digest()
    return tree(root).hex()
def guard(src,env):
    event_check(json.loads(Path(env['GITHUB_EVENT_PATH']).read_text()),env)
    head=env['GITHUB_SHA']
    check(git(src,'rev-parse','HEAD')==head,'checkout')
    check(git(src,'rev-list','--parents','-n1','HEAD')==head+' '+PARENT,'sole-parent')
    check(git(src,'rev-parse','HEAD^^{tree}')==PARENT_TREE,'parent-tree')
    expected={'A\t'+WORKFLOW,'A\t'+HELPER}
    check(set(git(src,'diff-tree','--no-commit-id','--name-status','-r','HEAD').splitlines())==expected,'exact-two-added-paths')
    check(tree_without_diagnostic(src)==COMBINED_TREE,'combined-diagnostic-tree')
    check(not git(src,'status','--porcelain','--untracked-files=all'),'source-clean')
    for key,path in [('FIXTURE408_SHA',FIXTURES[408]),('FIXTURE174_SHA',FIXTURES[174]),('HARNESS_SHA',HELPER)]:
        check(SHA.fullmatch(env.get(key,'')) and sha(src/path)==env[key],'source-pin-'+key)
    return {'checkout':head,'tree':git(src,'rev-parse','HEAD^{tree}'),'parent':PARENT,'parent_tree':PARENT_TREE,'combined_fixture_tree':COMBINED_TREE,'run_id':env['GITHUB_RUN_ID'],'attempt':1,'actor_id':ACTOR_ID,'diagnostic_only':True}
def toolchain(module,engine):
    version,revision,browser,exe=PINS[engine]
    check(module.name=='playwright' and module.is_dir(),'module-path')
    if engine=='chromium':
        pkg=json.loads((module/'package.json').read_text()); core=module.parent/'playwright-core'
        cp=json.loads((core/'package.json').read_text())
        rows=[x for x in json.loads((core/'browsers.json').read_text())['browsers'] if x['name']=='chromium']
        check(pkg['name']=='playwright' and cp['name']=='playwright-core' and pkg['version']==cp['version']==version,'chromium-package')
        check(len(rows)==1 and rows[0]['revision']==revision and rows[0]['browserVersion']==browser,'chromium-browser-pin')
        got=subprocess.check_output(['node','-e','process.stdout.write(require(process.argv[1]).chromium.executablePath())',str(module)],stderr=subprocess.DEVNULL,text=True,timeout=10)
        check(str(Path(got).resolve(strict=True))==exe and os.access(exe,os.X_OK),'chromium-exe')
        version_text=subprocess.check_output([exe,'--version'],stderr=subprocess.DEVNULL,text=True,timeout=10).strip()
        check(version_text=='Google Chrome for Testing '+browser,'chromium-version')
        result=dict(package_version=version,core_version=version,revision=revision,browser_version=browser,package_sha256=sha(module/'package.json'),core_sha256=sha(core/'package.json'),browsers_sha256=sha(core/'browsers.json'),package_tree_sha256=cross.package_tree_sha(module),core_tree_sha256=cross.package_tree_sha(core),executable_sha256=sha(exe))
    else:
        check(cross.executable_path(module,engine)==exe,'cross-exe')
        result=cross.toolchain_proof(module,engine,exe)
    check((result['package_tree_sha256'],result['core_tree_sha256'])==TREE_PINS[version],'package-tree')
    if engine in EXE_SHA: check(result['executable_sha256']==EXE_SHA[engine],'executable-sha')
    if engine=='webkit':
        check(result['bundle_sha256']==WK_BUNDLE and result['libsoup_version']=='3.6.6' and result['libsoup']=='minibrowser-wpe/sys/lib/libsoup-3.0.so.0.7.4','webkit-library')
    return {**result,'executable':exe,'historical_executable_byte_pin':engine in EXE_SHA}
# Safe diagnostics: allow only exact authored case names and structured numeric/
# boolean fields. Unknown strings are replaced, never printed as raw messages.
CASES={'direct-canvas-hit-failure','resize-slot-failure','direct-canvas-transaction','mutation','undo-layout','redo-layout','copy-layout','fallback-layout','layout'}
SAFE_STRINGS=set('near-before near-after wide chromium firefox webkit keyboard touch pointer fallback success pass document region death-hand other-fixture-item root app css ledger search-view catalogue-module catalogue-index exact-item-detail page other-catalogue other-local external unclassified request response failed finished error NS_BINDING_ABORTED NS_ERROR_FAILURE net::ERR_ABORTED net::ERR_FAILED net::ERR_CONNECTION_RESET net::ERR_TIMED_OUT TypeError SyntaxError ReferenceError RangeError Error other absent loading catalogue-error results-status empty none block inline inline-block contents grid flex flow-root table visible hidden collapse DIV ARTICLE SECTION MAIN BODY HTML DETAILS BUTTON INPUT CANVAS LABEL SUMMARY A SPAN toolbar map planner-map-sharing planner-map-route planner-undo-route planner-build-url planner-copy-build planner-map-feedback planner-action-status planner-inspect enable-planner planner-confirm-route planner-map-confirm planner-map-cancel undo attribute refund ascendancy class reload shared allocate'.split())|CASES|{'Undo last edit','Redo last edit','', '0px','7.5px'}
FIXED_PLANNER_IDS=set("app archived-pick-review archived-pick-review-list archived-pick-review-status archived-pick-review-toggle enable-planner fit load map node planner-action-status planner-actions planner-actions-title planner-allocate planner-apply planner-asc-start planner-ascendancy planner-build-fallback planner-build-status planner-build-url planner-cancel-route planner-choice-note planner-choice-status planner-choice-title planner-choose planner-choose-cancel planner-class planner-class-start planner-confirm-route planner-copy-build planner-current-mode planner-draft-status planner-focus planner-focus-stats planner-focus-tools planner-go-tree planner-identity planner-inspect planner-launch-status planner-legend planner-link-status planner-map-attribute planner-map-cancel planner-map-confirm planner-map-confirm-cost planner-map-confirm-verb planner-map-feedback planner-map-feedback-status planner-map-mode planner-map-points planner-map-preview planner-map-route planner-map-route-status planner-map-sharing planner-node-hover planner-passive-details planner-preview-route planner-refund planner-route planner-route-attribute planner-route-attribute-label planner-route-cost planner-route-full planner-route-overview planner-route-steps planner-search-in planner-search-scope planner-search-status planner-summary planner-undo-route query recenter results search status title view zoom-in zoom-level zoom-out".split())  # exact fixed IDs from both pinned planner HTML documents
SAFE_STRINGS.update(FIXED_PLANNER_IDS | {'planner-show-selected-map'})  # exact fixed generated control in pinned map source, used by corrected cmd408
SAFE_KEY = re.compile(r'[A-Za-z][A-Za-z0-9_:-]{0,63}\Z')
SAFE_STAGE=re.compile(r'(?:(?:Undo last edit|Redo last edit):[a-z-]{1,40}(?::[a-z-]{1,40})?|(?:direct-(?:allocate|refund):pre-hit|(?:second-undo|redo|undo):[a-z-]{1,40}))\Z')
STACK=re.compile(r'(?:check_passive_share_undo_browser|check_exact_rondel_death_and_strugglescream_browser)\.cjs:[0-9]{1,5}:[0-9]{1,5}\Z')
def safe_string(s):
    if s in SAFE_STRINGS or SAFE_STAGE.fullmatch(s) or STACK.fullmatch(s) or re.fullmatch(r'[0-9]{1,6}',s): return s
    # Plan strings explicitly omitted from public logs; preserve only exact hash.
    if s.startswith('#build=2.') and len(s)<4096:return {'sha256':hashlib.sha256(s.encode()).hexdigest()}
    return '<redacted>'
def safe_value(x,depth=0):
    check(depth<12,'diagnostic-depth')
    if x is None or type(x) is bool:return x
    if type(x) in (int,float):
        check(math.isfinite(x) and abs(x)<=1e9,'diagnostic-number');return x
    if type(x) is str:
        check(len(x)<=4096,'diagnostic-string');return safe_string(x)
    if type(x) is list:
        check(len(x)<=64,'diagnostic-list');return [safe_value(y,depth+1) for y in x]
    check(type(x) is dict and len(x)<=100,'diagnostic-object')
    out={}
    for k,y in x.items():
        check(type(k) is str and SAFE_KEY.fullmatch(k),'diagnostic-key')
        # Field names themselves are not accepted as free text.
        if k in KEYS or (':' in k and all(t in SAFE_STRINGS for t in k.split(':'))):
            # Do not emit private route, draft or visit values, even if their shape
            # happens to contain a recognized safe token. Equality is still testable.
            if k in {'hash','draft','visit'}:
                out[k]=None if y is None else {'sha256':hashlib.sha256(json.dumps(y,sort_keys=True,separators=(',',':'),allow_nan=False).encode()).hexdigest()}
            else:out[k]=safe_value(y,depth+1)
    return out
KEYS=set(('before after leg exact case engine width startWidth focusMode copyOutcome input change result stage priorFocus actual stack mapRect backing point viewport scroll dpr inViewport inMap selected hit overlap protocolBox x y top left right bottom height id tag parent slot label hidden display rect connected same exactConnected exactFocused focused midpointHit midpoint active near route sharing map exactHash searchActive panelPresent panelHidden listPresent items exactRows exactExpanded status catalogueRetry boxes boxConnected boxHidden roleMatch nameMatch selectedRow boxRect positiveRect checkVisibility ancestry visibility inert ariaHidden open detailLoading detailRetry detailHeading defaultRole hiddenInclusiveRole elapsedMs target counts events eventsTruncated state beforeUndo afterUndo preUndo undone beforeRedo afterRedo preRedo redone beforeCopy afterCopy beforeFallback afterFallback canvasTop canvasLeft canvasWidth canvasHeight canvasDocumentTop share marginStart marginEnd copyTop copyBottom copyLeft copyWidth copyVisible focus feedbackTop feedbackBottom feedbackHeight hash draft visit depth copy placement initial undo total').split())
def safe_report(raw,engine,n):
    check(len(raw)<=MAX_LOG,'raw-log-limit')
    text=raw.decode('utf-8','replace')
    out={'cases':[],'error_kinds':[],'stack':[],'pass_count':0,'diagnostic_unavailable':False}
    generation=None
    generations=[]
    for line in text.splitlines():
        if line in ('Planner version 1.0 archive','Planner version 1.0.1 current'):
            check(n==408,'wrong-generation-command')
            generation='archive-1.0' if line.endswith(' archive') else 'current-1.0.1'
            check(generations==([] if generation=='archive-1.0' else ['archive-1.0']),'generation-order')
            generations.append(generation)
            continue
        prefix='exact-item mount failure evidence '
        if line.startswith(prefix):
            if line==prefix+'unavailable': out['diagnostic_unavailable']=True;continue
            check(n==174,'wrong-diagnostic-command')
            z=json.loads(line[len(prefix):]);check(type(z) is dict,'item-diagnostic-object')
            out['cases'].append(safe_value(z))
        elif line.startswith('{"case":'):
            z=json.loads(line)
            if z.get('case') in {'direct-canvas-hit-failure','resize-slot-failure','direct-canvas-transaction','mutation'} or (z.get('case') in CASES and z.get('width')==320 and z.get('startWidth')==390 and z.get('focusMode') is True):
                check(z.get('engine')==engine and n==408,'wrong-diagnostic-engine')
                check(generation is not None,'missing-generation-marker')
                out['cases'].append({**safe_value(z),'generation':generation})
        elif line.startswith('PASS '):out['pass_count']+=1
        for tag in ('AssertionError [ERR_ASSERTION]','TimeoutError','locator.waitFor: Timeout 9500ms exceeded.','undefined !== \'map\'','false !== true','false == true'):
            if tag in line and tag not in out['error_kinds']:out['error_kinds'].append(tag)
        for item in re.findall(r'(?:check_passive_share_undo_browser|check_exact_rondel_death_and_strugglescream_browser)\.cjs:\d+:\d+',line):
            if item not in out['stack'] and len(out['stack'])<12:out['stack'].append(item)
    if n==408:out['generations']=generations
    check(len(out['cases'])<=48,'diagnostic-case-limit')
    check(len(json.dumps(out,separators=(',',':')).encode())<=MAX_REPORT,'diagnostic-report-limit')
    return out
def emit(tag,obj):
    print(tag+' '+json.dumps(obj,sort_keys=True,separators=(',',':'),allow_nan=False),flush=True)
def command_for(rows,n):
    matches=[x for x in rows if x[0]==n]
    check(matches==[[n,'both','node '+FIXTURES[n]+' "$base_url"']],'fixed-command')
    return cross.parse_command(matches[0][2])[0]
def run(src,preview,module,engine):
    proof=guard(src,os.environ)
    check(engine in COMMANDS,'engine')
    rows=extract(src/'tools/guide_cross_browser_commands.json')
    check_product(digest(rows),artifact(preview))
    pins=toolchain(module,engine)
    emit('H09_DIAGNOSTIC_BEGIN',{**proof,'engine':engine,'product':PRODUCT,'manifest':MANIFEST,'toolchain':pins,'commands':COMMANDS[engine]})
    # Only explicitly nonsecret environment variables inherited by fixture.
    env={k:os.environ[k] for k in ('PATH','HOME','LANG','LC_ALL','TZ','TMPDIR','RUNNER_TEMP','XDG_RUNTIME_DIR') if k in os.environ}
    env.update(GUIDE_BROWSER=engine,PLAYWRIGHT_MODULE=str(module),DEBUG='pw:browser',DEBUG_COLORS='0')
    if engine=='chromium':
        env.update(PLAYWRIGHT_MODULE=str(src/'tools/required_full_chromium.cjs'),GUIDE_REQUIRED_FULL='1',GUIDE_NATIVE_CHROMIUM_MODE='full',GUIDE_NATIVE_POPUP_CONTROLS='1',GUIDE_RAW_PLAYWRIGHT_MODULE=str(module),GUIDE_FULL_EXECUTABLE=pins['executable'],GUIDE_BROWSER_EXECUTABLE=pins['executable'],CHROMIUM_EXECUTABLE=pins['executable'])
    with tempfile.TemporaryDirectory(prefix='h09-diag-',dir=os.environ['RUNNER_TEMP']) as td:
        tmp=Path(td); root=preview
        if engine=='chromium':
            root=tmp/'native-preview'
            subprocess.run([sys.executable,'-B',str(src/'tools/prepare_native_popup_preview.py'),str(preview),str(root)],cwd=src,env=env,check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=60)
        server=subprocess.Popen([sys.executable,'-m','http.server','--bind','127.0.0.1','--directory',str(root),'8765'],cwd=src,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,start_new_session=True)
        results=[];server_clean=False
        try:
            for _ in range(50):
                check(server.poll() is None,'server-exited')
                try:
                    with urllib.request.urlopen(BASE,timeout=1) as response:
                        if response.status==200:break
                except OSError:time.sleep(.2)
            else:raise ValueError('server-unavailable')
            for n in COMMANDS[engine]:
                argv=command_for(rows,n)
                output=tmp/(str(n)+'.log')
                start=time.monotonic()
                with output.open('wb',buffering=0) as stream:
                    rc,timed,clean,reason=cross.run_bounded(argv,src,env,stream,cross.COMMAND_TIMEOUT_S)
                info={'id':n,'fixture':FIXTURES[n],'fixture_sha256':sha(src/FIXTURES[n]),'rc':rc,'timeout':timed,'cleanup':clean,'reason':reason,'elapsed_s':round(time.monotonic()-start,3),'budget_s':cross.COMMAND_TIMEOUT_S,'raw_sha256':sha(output),'raw_bytes':output.stat().st_size}
                try:
                    check(info['raw_bytes']<=MAX_LOG,'raw-log-limit')
                    raw=output.read_bytes(); log=raw.decode('utf-8','replace')
                    launches=cross.launches(log,pins['executable'])
                    info['actual_launch_count']=len(launches)
                    info['launch_ok']=len(launches)==(2 if n==408 else 1)
                    if engine=='chromium':
                        verify=subprocess.run(['node',str(src/'tools/verify_required_full_launch.cjs'),str(output),FIXTURES[n],pins['executable']],cwd=src,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=10)
                        info['launch_ok'] &= verify.returncode==0
                    info['safe']=safe_report(raw,engine,n)
                    if n==408 and rc==0:check(info['safe']['generations']==['archive-1.0','current-1.0.1'],'success-generations')
                except (ValueError,AssertionError,subprocess.SubprocessError,UnicodeError,json.JSONDecodeError):
                    info['proof_error']=True
                    info['launch_ok']=False
                emit('H09_DIAGNOSTIC_COMMAND',info);results.append(info)
                if not clean:break
        finally:
            server_clean=cross.stop_group(server,5.0)
            complete=[x['id'] for x in results]==list(COMMANDS[engine])
            clean_source=not git(src,'status','--porcelain','--untracked-files=all')
            product_same=artifact(preview)==PRODUCT
            good=complete and clean_source and product_same and server_clean and all(x['rc']==0 and x.get('launch_ok') and not x['timeout'] and x['cleanup'] for x in results)
            emit('H09_DIAGNOSTIC_END',{**proof,'engine':engine,'product_after':PRODUCT if product_same else None,'source_clean':clean_source,'server_cleanup':server_clean,'complete':complete,'commands':[x['id'] for x in results],'status':'PASS' if good else 'HOLD','release_credit':False})
        return 0 if good else 1
def model():
    env=dict(GITHUB_EVENT_NAME='push',GITHUB_REF=BRANCH,GITHUB_REPOSITORY=REPO,GITHUB_RUN_ATTEMPT='1',GITHUB_ACTOR=ACTOR,GITHUB_ACTOR_ID=ACTOR_ID,GITHUB_TRIGGERING_ACTOR=ACTOR,GITHUB_SHA='1'*40,GITHUB_RUN_ID='1')
    ev=dict(before=PARENT,after=env['GITHUB_SHA'],ref=BRANCH,created=False,deleted=False,forced=False,sender={'id':int(ACTOR_ID),'type':'User'},repository={'full_name':REPO,'private':False})
    event_check(ev,env)
    import copy
    tests=0
    for key,value in [('before','0'*40),('before','e83bd16b5d286a6c0d7d0b94d96e649a59142f26'),('before','0f722f8c43adcb61f4abc9e2a919e732740dd27e'),('after','2'*40),('forced',True),('created',True),('deleted',True),('sender',{'id':0,'type':'User'}),('repository',{'full_name':REPO,'private':True})]:
        x=copy.deepcopy(ev);x[key]=value
        try:event_check(x,env)
        except ValueError:tests+=1
        else:raise AssertionError('accepted wrong event')
    for key,value in [('GITHUB_RUN_ATTEMPT','2'),('GITHUB_ACTOR','other'),('GITHUB_ACTOR_ID','0'),('GITHUB_TRIGGERING_ACTOR','other'),('GITHUB_EVENT_NAME','pull_request'),('GITHUB_REF','refs/heads/main'),('GITHUB_REF','refs/heads/experimental/koc-h09-native-diagnostics-20270101-a01'),('GITHUB_REF','refs/heads/experimental/koc-h09-native-diagnostics-20270101-a02')]:
        x=dict(env);x[key]=value
        try:event_check(ev,x)
        except ValueError:tests+=1
        else:raise AssertionError('accepted wrong context')
    z=safe_report(b'Planner version 1.0 archive\nPlanner version 1.0.1 current\n{"case":"resize-slot-failure","engine":"webkit","width":320,"actual":{"slot":{"label":"Undo last edit","rect":[1,2,3,4],"id":"secret-url-https://bad"}}}\n', 'webkit',408)
    check(z['cases'][0]['actual']['slot']['id']=='<redacted>' and z['cases'][0]['actual']['slot']['rect']==[1,2,3,4],'sanitization')
    check('secret-url' not in json.dumps(z),'private-output')
    check_product(MANIFEST,PRODUCT)
    for wrong_manifest,wrong_product in [('0'*64,PRODUCT),(MANIFEST,'0'*64),(MANIFEST,'337a213bea4a0e943addd4cb74c51e0a9cc38cd04fffc09702d575d9ffa5c565'),(MANIFEST,'79190fa8b5c7f69d850cd5769e74afb04f74a6e447dfad8eb1a677d8bf997670')]:
        try:check_product(wrong_manifest,wrong_product)
        except ValueError:tests+=1
        else:raise AssertionError('accepted stale product or manifest')
    # Prior actual FF afterRedo rail shape, plus synthetic diagnostic occluder
    # built from the exact direct-canvas fixture's emitted DOM schema.
    geometry={'case':'redo-layout','engine':'firefox','width':320,'startWidth':390,'focusMode':True,'afterRedo':{'share':{'top':5.41667175,'left':10,'width':300,'height':44,'right':310,'bottom':49.41667175},'focus':'map','copyBottom':49.41667},'redone':{'draft':'private-draft-123','visit':{'id':'planner-map-points'},'hash':'https://private.example/a'}}
    v=safe_report((('Planner version 1.0 archive\nPlanner version 1.0.1 current\n'+json.dumps(geometry,separators=(',',':')))).encode(),'firefox',408)['cases'][0]
    check(v['generation']=='current-1.0.1' and v['afterRedo']==geometry['afterRedo'],'preserve-rail-geometry-generation')
    check(all(set(v['redone'][k])=={'sha256'} for k in ('draft','visit','hash')) and 'private' not in json.dumps(v),'state-values-never-raw')
    hit={'case':'direct-canvas-hit-failure','engine':'chromium','width':320,'startWidth':320,'focusMode':False,'stage':'direct-allocate:pre-hit','protocolBox':{'x':10,'y':20,'width':300,'height':400},'actual':{'mapRect':[10,20,300,400],'hit':{'id':'planner-map-attribute','tag':'BUTTON','parent':'planner-focus-tools'},'overlap':[{'id':'planner-map-points','tag':'DIV','parent':'view'},{'id':'planner-map-preview','tag':'BUTTON','parent':'planner-build-status'},{'id':'planner-map-confirm-cost','tag':'SPAN','parent':'planner-build-fallback'},{'id':'planner-node-hover','tag':'DIV','parent':'node'},{'id':'query','tag':'INPUT','parent':'planner-map-injected-private-123'}]}}
    v=safe_report(('Planner version 1.0 archive\nPlanner version 1.0.1 current\n'+json.dumps(hit,separators=(',',':'))).encode(),'chromium',408)['cases'][0]
    check(v['actual']['hit']==hit['actual']['hit'] and v['actual']['overlap'][:-1]==hit['actual']['overlap'][:-1] and v['actual']['overlap'][-1]['parent']=='<redacted>','fixed-dom-occluder-identity')
    check(safe_string('planner-map-arbitrary-private')=='<redacted>' and safe_string('https://private.example')=='<redacted>','no-prefix-or-url-allow')
    for raw,engine,n in [(b'Planner version 1.0.1 current','webkit',408),(b'Planner version 1.0 archive\nPlanner version 1.0 archive','webkit',408),(b'{"case":"direct-canvas-hit-failure","engine":"webkit"}','webkit',408),(b'x'*(MAX_LOG+1),'webkit',408),(b'{"case":"resize-slot-failure","engine":"firefox"}','webkit',408),(b'exact-item mount failure evidence {}','webkit',408),(b'{"case":"resize-slot-failure","engine":"webkit","width":1e999}','webkit',408)]:
        try:safe_report(raw,engine,n)
        except ValueError:tests+=1
        else:raise AssertionError('accepted corrupt diagnostic')
    rows=extract(Path(__file__).resolve().parent/'guide_cross_browser_commands.json') if '__file__' in globals() else [[174,'both','node '+FIXTURES[174]+' "$base_url"'],[408,'both','node '+FIXTURES[408]+' "$base_url"']]
    check(command_for(rows,408)==['node',FIXTURES[408],BASE],'original-command')
    for bad in ([[408,'both','node '+FIXTURES[408]+' "$base_url" 320']], [[408,'webkit','node '+FIXTURES[408]+' "$base_url"']], []):
        try:command_for(bad,408)
        except ValueError:tests+=1
        else:raise AssertionError('accepted wrong command')
    check(len(cross.launches('pw:browser <launching> '+PINS['webkit'][3]+' --headless',PINS['webkit'][3]))==1,'launch-positive')
    for raw in ('no launch','pw:browser <launching> /tmp/not-browser --headless'):
        try:cross.launches(raw,PINS['webkit'][3])
        except AssertionError:tests+=1
        else:raise AssertionError('accepted wrong launch')
    emit('H09_DIAGNOSTIC_MODEL',{'positive':True,'negative_rejected':tests,'native':False,'release_credit':False})
if __name__=='__main__':
    try:
        if not __debug__:raise ValueError('assertions-disabled')
        if sys.argv[1:]==['model']:model()
        elif len(sys.argv)==6 and sys.argv[1]=='run':sys.exit(run(*(Path(x).resolve() for x in sys.argv[2:5]),sys.argv[5]))
        elif len(sys.argv)==3 and sys.argv[1]=='guard':emit('H09_DIAGNOSTIC_GUARD',guard(Path(sys.argv[2]).resolve(),os.environ))
        else:raise ValueError('usage')
    except Exception as e:
        # Never echo source, paths, raw error details or exception message.
        emit('H09_DIAGNOSTIC_INFRA_HOLD',{'error_type':type(e).__name__,'release_credit':False})
        sys.exit(2)
