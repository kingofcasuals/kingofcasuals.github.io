#!/usr/bin/env python3
"""One corrected command425 container evidence diagnostic, no release qualification."""
from __future__ import annotations
import hashlib,json,math,os,re,subprocess,sys,tempfile,time
from pathlib import Path
import urllib.request
import webkit_container_full_pilot as p
import webkit_container_identity_diagnostic as identity

FIXTURE="tools/check_search_version_return_browser.cjs"
FIXTURE_SHA="b3b127ec190fc5183161764e6e9f72b4d4b1b0b249a0725723af0be685c0d484"
COMMAND='node '+FIXTURE+' "$base_url"'
CASES=((320,"Arc","editing"),(390,"Withering Touch","backFirst"),(430,"Withering Touch","editing"),
 (320,"Arc","reload"),(390,"Withering Touch","backReload"),(390,"Arc","opener"),(390,"Arc","pager"),(390,"Withering Touch","budget"))
CASE_RE=re.compile(r"^webkit (320|390|430) (Arc|Withering Touch) (editing|backFirst|reload|backReload|opener|pager|budget) (.*)$")
FRAME_RE=re.compile(r"check_search_version_return_browser\.cjs:(\d{1,3}):(\d{1,4})")
ERRORS={"assertion","timeout","unsettled","other"}
LABELS={39:"control-not-settled",44:"same-search-entry",46:"visible-focused-field",47:"saved-scroll",50:"viewport-evidence",51:"layout-scroll-slot-transform",55:"chrome-field-offset",69:"tap-visible-hit",76:"archive-target-visible-focus",84:"archive-control-hit",85:"archive-origin-scroll",97:"archive-return-position",126:"trusted-input-count",127:"typing-cadence",128:"typing-no-pushstate",129:"typing-history-write-budget",138:"keyboard-opener-focus",149:"pager-page-two-focus",154:"pager-page-two",185:"reload-query",186:"reload-coverage",187:"reload-category",188:"reload-exact-row",189:"reload-other-row-absent",190:"reload-history-length",191:"reload-field-visible-focus",192:"reload-field-position",253:"number-drawer-history-depth",280:"scope-origin-values",281:"scope-origin-route",282:"scope-origin-history",283:"scope-origin-row",284:"scope-origin-drawer-open",285:"scope-origin-settle",289:"scope-arrangement",290:"scope-ready-settle",291:"scope-visible-hit",292:"scope-ready-history",293:"scope-ready-route",294:"scope-ready-values",296:"scope-selection",297:"scope-selected-values",298:"scope-selected-history",299:"scope-selected-route",301:"scope-query-tap",318:"current-row-absent",319:"edited-query-filters",322:"departure-history-depth",333:"back-query-filters",334:"back-historical-row",335:"back-current-row-absent",336:"back-no-open-row",337:"departure-visible-focus",339:"query-position-back",340:"return-field-visible-focus",349:"historical-opener-visible",350:"historical-return-filters",351:"page-errors",367:"suite-failures"}
REASONS={"","command-timeout","surviving-process-group","cleanup-unverified","other"}
GEOMETRY_NUM={"top","bottom","bar","height","barTop","barHeight","fieldHeight","clientHeight","viewportTop","viewportPageTop","viewportHeight","viewportScale","scrollY","rootScroll","savedY","documentAnchor","anchorMinusTransforms","traceDpr","historyLength"}
GEOMETRY_BOOL={"focus","hit","active"}
SAFE_TARGETS={"search-global","mobile-pages-toggle","mobile-bar","sidebar","container-global","page-search-roadmap"}
need=identity.need
compact=identity.compact
HEX=re.compile(r"[a-f0-9]{64}\Z")
MAX_RAW=8*1024*1024
def number(v):
    return type(v) in (int,float) and math.isfinite(v) and abs(v)<=10**8
def geometry(v):
    if type(v) is not dict:return {}
    r={k:x for k,x in v.items() if k in GEOMETRY_NUM and number(x) or k in GEOMETRY_BOOL and type(x) is bool}
    if "entry" in v:r["entryPresent"]=bool(v["entry"])
    if "hash" in v:r["searchHash"]=v["hash"]=="#page=search-roadmap"
    if "hitTarget" in v:r["hitTarget"]=v["hitTarget"] if type(v["hitTarget"]) is str and v["hitTarget"] in SAFE_TARGETS else ("none" if v["hitTarget"] is None else "other")
    # Never emit raw transform strings or arbitrary selector/route/value data.
    if type(v.get("transform")) is list and len(v["transform"])==4 and all(type(x) is str and len(x)<=200 for x in v["transform"]):
        r["transformSHA256"]=identity.digest(compact(v["transform"]).encode())
    return r
def geometry_pair(v):
    if type(v) is not dict:return {}
    out={k:geometry(v[k]) for k in ("before","after","departure","end") if type(v.get(k)) is dict}
    # archiveReturn records [field top, document scrollY], not a rect object.
    for k in ("before","after"):
        x=v.get(k)
        if type(x) is list and len(x)==2 and all(number(y) for y in x):out[k]={"top":x[0],"scrollY":x[1]}
    if not out:
        r=geometry(v)
        if r:out["sample"]=r
    if "departure" in v and "end" in v and type(v["departure"]) is dict and type(v["end"]) is dict:
        a,b=v["departure"],v["end"]
        if "entry" in a and "entry" in b:out["sameEntry"]=bool(a["entry"]) and a["entry"]==b["entry"]
    return out
SCOPE_STAGES={"before-scope","select-scope","query-tap"}
SCOPE_IDS={"source-global","search-global","cat-global","global-reset","global-results-jump","container-global","guide-content","page-search-roadmap","sidebar","mobile-pages-toggle","global-scope-summary","global-scope-hint","global-coverage-details","other"}
SCOPE_TAGS={"A","BUTTON","INPUT","SELECT","OPTION","SPAN","DIV","LABEL","SUMMARY","DETAILS","NAV","MAIN","HEADER","ASIDE","BODY","HTML","P","H2","H3","other"}
SCOPE_VALUES={"ALL","CHECKED","ALL_NUMBERS","NUMERIC","DRAFT","PENDING","other"}
def scope_safe(v):
    if v is None:return None
    need(type(v) is dict)
    r={}
    for k in ("length","scrollY","rootTop","rootHeight","rootClient","bar"):
        if number(v.get(k)):r[k]=v[k]
    if type(v.get("searchHash")) is bool:r["searchHash"]=v["searchHash"]
    for k,n in (("viewport",2),("visual",3)):
        x=v.get(k)
        if type(x) is list and len(x)==n and all(y is None or number(y) for y in x):r[k]=x
    for k in ("source","query"):
        x=v.get(k)
        if x is None:r[k]=None
        elif type(x) is dict:
            a={j:x[j] for j in ("top","bottom","left","right") if number(x.get(j))}
            for j in ("hit","focus"):
                if type(x.get(j)) is bool:a[j]=x[j]
            for j,allowed in (("hitId",SCOPE_IDS),("hitTag",SCOPE_TAGS)):
                y=x.get(j)
                a[j]=y if y is None or type(y) is str and y in allowed else "other"
            r[k]=a
    for k,allowed in (("scope",SCOPE_VALUES),("activeId",SCOPE_IDS),("activeTag",SCOPE_TAGS)):
        y=v.get(k)
        r[k]=y if y is None or type(y) is str and y in allowed else "other"
    return r
def scope_record(d):
    need(type(d) is dict and d.get("engine")=="webkit")
    case=(d.get("width"),d.get("name"),d.get("variant"))
    need(case in CASES[:3] and d.get("stage") in SCOPE_STAGES)
    return {"case":list(case),"stage":d["stage"],"before":None if d.get("before") is None else geometry(d["before"]),"ready":None if d.get("ready") is None else geometry(d["ready"]),"actual":scope_safe(d.get("actual"))}
def line_stage(n):
    if 11<=n<=41:return "stable-geometry"
    if 43<=n<=56:return "arc-phone-return"
    if 58<=n<=71:return "reader-tap"
    if 73<=n<=98:return "archive-return"
    if 100<=n<=129:return "typing-budget"
    if 131<=n<=157:return "keyboard-opener-or-pager"
    if 158<=n<=193:return "reload-or-back-reload"
    if 195<=n<=231:return "immediate-reload-trace"
    if 239<=n<=258:return "launch-search-details"
    if 259<=n<=311:return "visible-scope-precondition"
    if 312<=n<=322:return "version-edit"
    if 323<=n<=340:return "direct-reload-back"
    if 341<=n<=351:return "historical-details-back"
    if 354<=n<=369:return "suite-aggregate"
    return "other"
def kind(s):
    if s.startswith("AssertionError"):return "assertion"
    if s.startswith("Error: Unsettled control"):return "unsettled"
    if "Timeout" in s and len(s)<=8192:return "timeout"
    return "other"
def parse_object(text):
    try:
        if len(text)>65536:return None
        return identity.strict_json(text)
    except (ValueError,UnicodeError,RecursionError):return None
def blob_after(s):
    # Only used on an exact existing case error prefix; no arbitrary text emitted.
    start=s.find("{")
    if start<0:return {}
    try:
        _,end=json.JSONDecoder().raw_decode(s,start);return geometry_pair(identity.strict_json(s[start:end]))
    except (ValueError,TypeError):return {}
def parse_native(raw):
    text=raw.decode("utf-8",errors="replace");failures=[];editing=[];reload=[];typing=[];scope=[];scopeUnavailable=0
    current=None
    for line in text.splitlines():
        if line.startswith("SEARCH_SCOPE_VISIBLE_FAILURE "):
            need(len(scope)<3)
            r=scope_record(parse_object(line.split(" ",1)[1]))
            need(r["case"] not in [x["case"] for x in scope])
            scope.append(r);current=None;continue
        if line=="SEARCH_SCOPE_VISIBLE_DIAGNOSTIC_UNAVAILABLE":
            scopeUnavailable+=1;need(scopeUnavailable<=3);current=None;continue
        m=CASE_RE.match(line)
        if m:
            case=(int(m[1]),m[2],m[3])
            if case in CASES:
                need(len(failures)<8 and list(case) not in [x["case"] for x in failures])
                current={"case":list(case),"error":kind(m[4]),"frames":[],"geometry":blob_after(m[4])};failures.append(current)
            else:current=None
            continue
        if line.startswith("ARC_RELOAD_GEOMETRY "):
            d=parse_object(line.split(" ",1)[1])
            if type(d) is dict:
                need(len(reload)<4);reload.append({"kind":"geometry","geometry":geometry_pair(d)})
            current=None;continue
        if line.startswith("ARC_RELOAD_DEPARTURE "):
            d=parse_object(line.split(" ",1)[1])
            if type(d) is dict:
                need(len(reload)<4);r={"kind":"departure"}
                i=d.get("input");b=d.get("beforeUnload");v=d.get("payload")
                if type(i) is dict and type(i.get("trusted")) is bool:r["trustedInput"]=i["trusted"]
                if type(b) is dict:
                    for name in ("history","navigation"):
                        x=b.get(name)
                        if type(x) is dict and number(x.get("y")):r[name+"Y"]=x["y"]
                    r["entryPresent"]=bool(b.get("entry"));r["markerPresent"]=bool(b.get("marker"))
                if type(v) is dict:
                    if number(v.get("y")):r["payloadY"]=v["y"]
                    if v.get("phase") in ("beforeunload","before-unload"):r["phase"]=v["phase"]
                reload.append(r)
            current=None;continue
        if line.startswith("{"):
            d=parse_object(line)
            if type(d) is dict and d.get("engine")=="webkit":
                case=(d.get("width"),d.get("name"),d.get("variant"))
                if case in CASES and type(d.get("departure")) is dict and type(d.get("end")) is dict:
                    need(len(editing)<8)
                    editing.append({"case":list(case),"geometry":geometry_pair(d),"errorCount":len(d["errors"]) if type(d.get("errors")) is list else None})
                    current=None;continue
        # Node's console.log engine,{trusted,median,pushState,replaceState}
        # may be one line or several. Extract only exact numeric named values.
        m=re.fullmatch(r"webkit \{ trusted: ([0-9]+), median: ([0-9]+(?:\.[0-9]+)?), pushState: ([0-9]+), replaceState: ([0-9]+) \}",line)
        if m:
            vals=[int(m[1]),float(m[2]),int(m[3]),int(m[4])]
            if all(number(x) for x in vals):typing.append(dict(zip(("trusted","median","pushState","replaceState"),vals)))
            current=None;continue
        if current is not None:
            for f in FRAME_RE.finditer(line):
                n,col=int(f[1]),int(f[2])
                if 1<=n<=369 and 1<=col<=1000 and len(current["frames"])<5:
                    item={"line":n,"column":col,"stage":line_stage(n),"label":LABELS.get(n)}
                    if item not in current["frames"]:current["frames"].append(item)
    # Same console object may be printed on several lines by Node.
    if not typing:
        for m in re.finditer(r"(?m)^webkit \{\s*trusted: ([0-9]+),\s*median: ([0-9]+(?:\.[0-9]+)?),\s*pushState: ([0-9]+),\s*replaceState: ([0-9]+)\s*\}",text):
            vals=[int(m[1]),float(m[2]),int(m[3]),int(m[4])]
            if all(number(x) for x in vals):typing.append(dict(zip(("trusted","median","pushState","replaceState"),vals)))
    need(len(typing)<=4)
    outside=[]
    if not failures:
        for f in FRAME_RE.finditer(text):
            n,col=int(f[1]),int(f[2])
            if 1<=n<=369 and 1<=col<=1000 and len(outside)<5:
                item={"line":n,"column":col,"stage":line_stage(n),"label":LABELS.get(n)}
                if item not in outside:outside.append(item)
    return {"failures":failures,"editing":editing,"reload":reload,"typing":typing,"outsideCaseFrames":outside,"scope":scope,"scopeUnavailable":[{"unavailable":True} for _ in range(scopeUnavailable)]}
def run(src,preview,module,node,checkout,tree,jobrun):
    need(os.geteuid()!=0 and os.environ.get("PLAYWRIGHT_BROWSERS_PATH")=="/ms-playwright" and os.environ.get("HOME")=="/tmp/koc-home" and os.environ.get("XDG_RUNTIME_DIR")=="/tmp/koc-runtime")
    for d in (Path("/tmp/koc-home"),Path("/tmp/koc-runtime")):d.mkdir(mode=0o700,exist_ok=False)
    src,preview,module,node=map(identity.canonical_path,(src,preview,module,node))
    need((str(src),str(preview),str(module),str(node))==("/work/src","/work/site","/pw/node_modules/playwright","/hostnode/node"))
    c,q,m,rows,chunks=p.tools(src);need(sha(src/FIXTURE)==FIXTURE_SHA)
    need([r for r in rows if r[0]==425]==[[425,"webkit",COMMAND]] and [425,"webkit",COMMAND] in chunks[3])
    context=p.ctx(checkout,tree,jobrun,3)
    expected={k:context[k] for k in ("run_id","attempt","tree","authored_head","base_sha")}
    need(c.run_context(src,checkout)==expected and subprocess.run(["git","status","--porcelain","--untracked-files=all"],cwd=src,check=True,capture_output=True,text=True).stdout=="" and m.artifact(preview)==p.PRODUCT)
    need(identity.node_proof(node)==p.NODE);exe=p.choose_exe(c,module);environment=identity.metadata()
    argv,overrides=c.parse_command(COMMAND,c.BASE);need(argv==["node",FIXTURE,c.BASE] and not overrides)
    env=os.environ.copy()
    for key in ["GUIDE_BROWSER_EXECUTABLE","CHROMIUM_EXECUTABLE","GUIDE_REQUIRED_FULL","GUIDE_NATIVE_CHROMIUM_MODE","LD_PRELOAD","LD_LIBRARY_PATH","WK_CHECKOUT_PATH","WEBKIT_INJECTED_BUNDLE_PATH","GIO_EXTRA_MODULES",*c.ALLOWED_OVERRIDES]:env.pop(key,None)
    env.update({"GUIDE_BROWSER":"webkit","PLAYWRIGHT_MODULE":str(module),"DEBUG":"pw:browser","DEBUG_COLORS":"0"})
    with tempfile.TemporaryDirectory(prefix="koc-cmd425-") as tmp:
        d=Path(tmp);log=d/"425.log"
        with (d/"http.log").open("wb") as output:
            server=subprocess.Popen([sys.executable,"-m","http.server","--bind","127.0.0.1","--directory",str(preview),"8765"],stdout=output,stderr=subprocess.STDOUT)
            try:
                for _ in range(50):
                    need(server.poll() is None)
                    try:
                        with urllib.request.urlopen(c.BASE,timeout=1) as response:
                            if response.status==200:break
                    except OSError:time.sleep(.2)
                else:raise RuntimeError("local preview unavailable")
                start=time.monotonic()
                with log.open("wb",buffering=0) as stream:
                    rc,expired,clean,reason=c.run_bounded(argv,src,env,stream,c.COMMAND_TIMEOUT_S)
                elapsed=round(time.monotonic()-start,3)
            finally:
                server.terminate()
                try:server.wait(timeout=5)
                except subprocess.TimeoutExpired:server.kill();server.wait()
        need(log.stat().st_size<=MAX_RAW);raw=log.read_bytes()
        try:launches=c.launches(raw.decode("utf-8",errors="replace"),exe);launch_ok=True
        except AssertionError:launches=[];launch_ok=False
        actual=parse_native(raw)
        need(m.artifact(preview)==p.PRODUCT and p.choose_exe(c,module)==exe and identity.node_proof(node)==p.NODE and c.run_context(src,checkout)==expected and subprocess.run(["git","status","--porcelain","--untracked-files=all"],cwd=src,check=True,capture_output=True,text=True).stdout=="")
        result={"context":context,"fixtureSHA256":FIXTURE_SHA,"commandId":425,"command":COMMAND,"node":p.NODE,"toolchain":p.EXPECTED_PROOF,"executable":exe,"environment":environment,
            "exit":rc,"timeout":expired,"cleanup":clean,"reason":reason if reason in REASONS else "other","budgetSeconds":c.COMMAND_TIMEOUT_S,
            "elapsedSeconds":elapsed,"launchOK":launch_ok,"launchCount":len(launches),"launchHashes":[identity.digest(x.encode()) for x in launches],"rawLogSHA256":identity.digest(raw),"details":actual,"releaseCredit":False}
        validate(result,context)
        return result
def sha(x):return identity.sha(x)
def validate_geom(g):
    need(type(g) is dict and set(g)<=GEOMETRY_NUM|GEOMETRY_BOOL|{"entryPresent","searchHash","hitTarget","transformSHA256"})
    for k,v in g.items():
        if k in GEOMETRY_NUM:need(number(v))
        elif k in GEOMETRY_BOOL|{"entryPresent","searchHash"}:need(type(v) is bool)
        elif k=="hitTarget":need(v in SAFE_TARGETS|{"other","none"})
        else:need(HEX.fullmatch(v))
def validate_pair(g):
    need(type(g) is dict and set(g)<={"before","after","departure","end","sample","sameEntry"})
    for k,v in g.items():
        if k=="sameEntry":need(type(v) is bool)
        else:validate_geom(v)
def validate(r,context):
    need(type(r) is dict and set(r)=={"context","fixtureSHA256","commandId","command","node","toolchain","executable","environment","exit","timeout","cleanup","reason","budgetSeconds","elapsedSeconds","launchOK","launchCount","launchHashes","rawLogSHA256","details","releaseCredit"})
    need(r["context"]==context and r["fixtureSHA256"]==FIXTURE_SHA and r["commandId"]==425 and r["command"]==COMMAND and r["node"]==p.NODE and r["toolchain"]==p.EXPECTED_PROOF and r["releaseCredit"] is False)
    e=r["executable"];need(type(e) is str and re.fullmatch(r"/ms-playwright/webkit-2370/[A-Za-z0-9_./+-]{1,200}",e) and ".." not in Path(e).parts and Path(e).as_posix()==e and Path(e).name in ("pw_run.sh","Playwright","MiniBrowser"))
    p.validate_env(r["environment"]);need(type(r["exit"]) is int and -255<=r["exit"]<=255 and all(type(r[k]) is bool for k in ("timeout","cleanup","launchOK")) and r["reason"] in REASONS)
    need(r["budgetSeconds"]==300.0 and number(r["elapsedSeconds"]) and r["elapsedSeconds"]>0 and HEX.fullmatch(r["rawLogSHA256"]))
    need(type(r["launchCount"]) is int and 0<=r["launchCount"]<=1 and type(r["launchHashes"]) is list and len(r["launchHashes"])==r["launchCount"] and all(HEX.fullmatch(x) for x in r["launchHashes"]) and r["launchOK"]==(r["launchCount"]==1))
    d=r["details"];need(set(d)=={"failures","editing","reload","typing","outsideCaseFrames","scope","scopeUnavailable"} and len(d["failures"])<=8 and len(d["editing"])<=8 and len(d["reload"])<=4 and len(d["typing"])<=4)
    def validate_frame(a):need(set(a)=={"line","column","stage","label"} and type(a["line"]) is int and 1<=a["line"]<=369 and type(a["column"]) is int and 1<=a["column"]<=1000 and a["stage"]==line_stage(a["line"]) and a["label"]==LABELS.get(a["line"]))
    need(type(d["outsideCaseFrames"]) is list and len(d["outsideCaseFrames"])<=5 and (not d["failures"] or not d["outsideCaseFrames"]))
    for a in d["outsideCaseFrames"]:validate_frame(a)
    seen=[]
    for f in d["failures"]:
        need(set(f)=={"case","error","frames","geometry"} and tuple(f["case"]) in CASES and f["case"] not in seen and f["error"] in ERRORS and len(f["frames"])<=5)
        seen.append(f["case"]);validate_pair(f["geometry"])
        for a in f["frames"]:validate_frame(a)
    for x in d["editing"]:
        need(set(x)=={"case","geometry","errorCount"} and tuple(x["case"]) in CASES and (x["errorCount"] is None or type(x["errorCount"]) is int and 0<=x["errorCount"]<=10000));validate_pair(x["geometry"])
    for x in d["reload"]:
        need(x["kind"] in ("geometry","departure"))
        if x["kind"]=="geometry":need(set(x)=={"kind","geometry"});validate_pair(x["geometry"])
        else:
            need(set(x)<={"kind","trustedInput","historyY","navigationY","entryPresent","markerPresent","payloadY","phase"})
            for k,v in x.items():
                if k in ("trustedInput","entryPresent","markerPresent"):need(type(v) is bool)
                elif k in ("historyY","navigationY","payloadY"):need(number(v))
                elif k=="phase":need(v in ("beforeunload","before-unload"))
    need(type(d["scope"]) is list and type(d["scopeUnavailable"]) is list and len(d["scope"])+len(d["scopeUnavailable"])<=3)
    seen_scope=[]
    for x in d["scope"]:
        need(set(x)=={"case","stage","before","ready","actual"} and tuple(x["case"]) in CASES[:3] and x["case"] not in seen_scope and x["case"] in seen and x["stage"] in SCOPE_STAGES)
        seen_scope.append(x["case"])
        for k in ("before","ready"):
            if x[k] is not None:validate_geom(x[k])
        need(scope_safe(x["actual"])==x["actual"])
    for x in d["scopeUnavailable"]:need(x=={"unavailable":True})
    for x in d["typing"]:need(set(x)=={"trusted","median","pushState","replaceState"} and all(number(y) for y in x.values()))
    return r
def passed(r):
    return r["exit"]==0 and r["timeout"] is False and r["cleanup"] is True and r["reason"]=="" and r["launchOK"] and r["launchCount"]==1 and not r["details"]["failures"] and not r["details"]["scope"] and not r["details"]["scopeUnavailable"]
def framed(r):
    header={k:v for k,v in r.items() if k!="details"}
    order=("failures","editing","reload","typing","outsideCaseFrames","scope","scopeUnavailable")
    header["detailCounts"]={k:len(r["details"][k]) for k in order}
    lines=["CMD425_EVIDENCE "+compact(header)]
    for k in order:
        for i,x in enumerate(r["details"][k]):lines.append("CMD425_DETAIL "+compact({"kind":k,"index":i,"value":x}))
    lines.append("CMD425_END "+compact({"records":len(lines),"sha256":identity.digest(("\n".join(lines)+"\n").encode())}))
    need(len(lines)<=32 and all(len(x.encode())<=8192 for x in lines) and sum(len(x.encode())+1 for x in lines)<=65536)
    return lines
def unframe(lines,expected):
    need(2<=len(lines)<=32 and all(len(x.encode())<=8192 for x in lines) and sum(len(x.encode())+1 for x in lines)<=65536)
    need(lines[0].startswith("CMD425_EVIDENCE ") and lines[-1].startswith("CMD425_END "))
    r=identity.strict_json(lines[0].split(" ",1)[1]);counts=r.pop("detailCounts")
    order=("failures","editing","reload","typing","outsideCaseFrames","scope","scopeUnavailable")
    need(type(counts) is dict and set(counts)==set(order))
    r["details"]={};j=1
    for k in order:
        n=counts[k];need(type(n) is int and 0<=n<=8)
        r["details"][k]=[]
        for i in range(n):
            need(j<len(lines)-1 and lines[j].startswith("CMD425_DETAIL "))
            x=identity.strict_json(lines[j].split(" ",1)[1]);need(set(x)=={"kind","index","value"} and x["kind"]==k and type(x["index"]) is int and x["index"]==i)
            r["details"][k].append(x["value"]);j+=1
    need(j==len(lines)-1);validate(r,expected);need(framed(r)==lines)
    return r
def main():
    try:
        if len(sys.argv)==9 and sys.argv[1]=="run":
            r=run(*sys.argv[2:])
            for line in framed(r):print(line,flush=True)
            return 0 if passed(r) else 1
        if len(sys.argv)==7 and sys.argv[1]=="report":
            path=Path(sys.argv[2]);need(path.is_file() and not path.is_symlink() and path.stat().st_size<=65536)
            lines=path.read_text().splitlines();expected=p.ctx(sys.argv[3],sys.argv[4],sys.argv[5],3);rc=int(sys.argv[6]);need(-255<=rc<=255)
            if not lines or not lines[0].startswith("CMD425_EVIDENCE "):
                identity.emit("CMD425_NO_RECEIPT",{"context":expected,"containerExit":rc});return 1
            r=unframe(lines,expected)
            need((rc==0)==passed(r))
            for line in lines:print(line,flush=True)
            return 0 if passed(r) else 1
        raise ValueError
    except Exception as e:
        identity.emit("CMD425_HOLD",{"errorType":type(e).__name__ if type(e).__name__ in ("AssertionError","ValueError","RuntimeError","FileNotFoundError","PermissionError","OSError","KeyError","CalledProcessError","TimeoutExpired","TypeError") else "other"});return 2
if __name__=="__main__":sys.exit(main())
