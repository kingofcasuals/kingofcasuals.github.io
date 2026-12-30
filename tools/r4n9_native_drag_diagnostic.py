"""One-shot R4N9 diagnostic receipts. Not a release-gate verifier."""
import hashlib
import json
import math
import os
from pathlib import Path
import re
import subprocess
import sys

FIXTURE = "tools/check_search_phone_controls_browser.cjs"
FIXTURE_SHA = "f172b587bdda5c8fd0f8ad0b3b46547ddefc3d7f54a8e60a5184c07bca64ae74"
PRODUCT_SHA = "10f9713d0348c09bb67ab0a3e93523a031eb509fdbaed6c8e9116db70e2f7b7e"
BASE_TREE = "7320fc9bfe1634cd1635d45f5d5eddbb2c1db618"
PW = "1.62.1"
# Exact retained original full Chromium install/actual launch identity; byte digests weren't retained.
EXE = "/home/runner/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome"
REVISION = "1234"
BROWSER_VERSION = "151.0.7922.34"
ROW = "p101-hf5-secrets-of-the-ancients-restricted-room"
WIDTHS = [320, 390, 760, 761, 1280]
MAX_LOG = 2 * 1024 * 1024
MAX_ASSERTION = 256 * 1024
MAX_REPORT = 128 * 1024
SHA = re.compile(r"[a-f0-9]{64}\Z")
GIT = re.compile(r"[a-f0-9]{40}\Z")
PASS = "PASS chromium {} touch/desktop sizing, keyboard focus, scope, pagination, Details Back focus, Back to Top and Retry; no overflow"
EVENTS = set("pointerdown mousedown pointermove mousemove selectstart selectionchange pointerup mouseup click dragstart dragend focusin focusout scroll".split())
TAGS = set("#text #document HTML BODY MAIN DIV ARTICLE SECTION P SPAN BUTTON INPUT LABEL A B STRONG EM SELECT OPTION SMALL H1 H2 H3 H4 UL OL LI HEADER FOOTER NAV DETAILS SUMMARY ASIDE".split())
IDS = set("search-global container-global page-search-roadmap search-extras guide-content sidebar mobile-pages-toggle btnPrevPage btnNextPage count-global global-results-jump guide-view-status".split()) | {"entry-details-global-" + ROW}
ENUMS = {
    "phase": {"capture", "bubble"},
    "type": EVENTS,
    "pointerType": {"", "mouse", "pen", "touch"},
    "userSelect": {"auto", "text", "none", "all", "contain", ""},
    "webkitUserSelect": {"auto", "text", "none", "all", "contain", ""},
    "cursor": {"auto", "default", "pointer", "text", "grab", "grabbing", "move", "crosshair", "not-allowed", ""},
    "touchAction": {"auto", "none", "pan-x", "pan-y", "pan-x pan-y", "pinch-zoom", "manipulation", ""},
    "unavailable": {"Passive event snapshot failed", "Passive drag snapshot failed", "No passive drag trace"},
}

def sha(p):
    d=hashlib.sha256()
    with Path(p).open('rb') as f:
        for b in iter(lambda:f.read(1024*1024),b''):
            d.update(b)
    return d.hexdigest()

def validate_package_identity(pkg,core,rows,actual_path,version_text):
    assert actual_path==EXE and pkg['version']==PW and core['version']==PW
    matches=[r for r in rows if r['name']=='chromium']
    assert len(matches)==1 and matches[0]['revision']==REVISION and matches[0]['browserVersion']==BROWSER_VERSION
    assert version_text.strip()=='Google Chrome for Testing '+BROWSER_VERSION

def check_pins(raw, executable):
    assert re.fullmatch(r"[0-9]{4,7}", REVISION)
    assert re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+", BROWSER_VERSION)
    assert EXE.startswith("/home/runner/.cache/ms-playwright/chromium-"+REVISION+"/") and Path(EXE).name == "chrome"
    p = Path(raw)
    core = p.parent / "playwright-core"
    assert p.name == "playwright" and core.is_dir()
    assert Path(executable).resolve() == Path(EXE) and Path(EXE).is_file()
    pkg=json.loads((p/'package.json').read_text()); core_pkg=json.loads((core/'package.json').read_text())
    rows=json.loads((core/'browsers.json').read_text())['browsers']
    v = subprocess.run([EXE,'--version'],check=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=10,text=True)
    validate_package_identity(pkg,core_pkg,rows,str(Path(executable).resolve()),v.stdout)
    exe_sha,pkg_sha,core_sha,browsers_sha=[sha(q) for q in (EXE,p/'package.json',core/'package.json',core/'browsers.json')]
    print("R4N9_PINNED_TOOLCHAIN " + json.dumps({"playwright": PW, "revision": REVISION, "browserVersion": BROWSER_VERSION, "exeSHA256": exe_sha, "packageSHA256": pkg_sha, "coreSHA256": core_sha, "browsersSHA256": browsers_sha, "historicalByteIdentity":False}, separators=(",", ":")))

def obj(x, required, optional=()):
    assert type(x) is dict and set(required) <= set(x) <= set(required) | set(optional)

def boolean(x):
    assert type(x) is bool
    return x

def number(x, integer=False):
    assert type(x) in (int, float) and math.isfinite(x) and abs(x) <= 1e8
    if integer:
        assert type(x) is int
    return x

def enum(x, key, allow_other=False):
    assert type(x) is str and len(x) <= 256
    if x in ENUMS[key]:
        return x
    assert allow_other
    return "<other>"

def safe_id(x):
    if x is None:
        return None
    assert type(x) is str and len(x) <= 256
    return x if x in IDS else "<other>"

def safe_desc(x):
    if x is None:
        return None
    obj(x, ("id", "row", "inText", "originalNode"), ("tag",))
    tag = x.get("tag")
    assert tag is None or (type(tag) is str and len(tag) <= 64)
    row = x["row"]
    assert row is None or (type(row) is str and len(row) <= 256)
    return {"tag": tag if tag in TAGS else "<other>", "id": safe_id(x["id"]), "row": row if row in (None, ROW) else "<other>", "inText": boolean(x["inText"]), "originalNode": boolean(x["originalNode"])}

def safe_selection(s):
    if s is None:
        return None
    obj(s, ("collapsed", "length", "rangeCount", "anchor", "anchorOffset", "focus", "focusOffset", "ranges"))
    a = {k: number(s[k], True) for k in ("length", "rangeCount", "anchorOffset", "focusOffset")}
    assert all(v >= 0 for v in a.values())
    a.update(collapsed=boolean(s["collapsed"]), anchor=safe_desc(s["anchor"]), focus=safe_desc(s["focus"]))
    assert type(s["ranges"]) is list and len(s["ranges"]) == min(a["rangeCount"], 4)
    a["ranges"] = []
    for r in s["ranges"]:
        obj(r, ("start", "startOffset", "end", "endOffset", "intersectsText"))
        a["ranges"].append({"start": safe_desc(r["start"]), "end": safe_desc(r["end"]), "startOffset": number(r["startOffset"], True), "endOffset": number(r["endOffset"], True), "intersectsText": boolean(r["intersectsText"])})
    return a

STATE = ("hash", "history", "y", "active", "originalConnected", "nodeConnected", "nodeStillChild", "sameText", "open", "expanded", "selection")
def safe_state(s):
    obj(s, STATE)
    assert type(s["hash"]) is str and len(s["hash"]) <= 256
    result = {"hash": s["hash"] if s["hash"] in ("#page=search-roadmap", "", "#items", "#filter-records") else "<other>", "history": number(s["history"], True), "y": number(s["y"]), "active": safe_desc(s["active"])}
    for k in ("originalConnected", "nodeConnected", "nodeStillChild", "sameText", "open"):
        result[k] = boolean(s[k])
    assert s["expanded"] in (None, "true", "false")
    result["expanded"] = s["expanded"]
    result["selection"] = safe_selection(s["selection"])
    return result

def numbers(x, n):
    assert type(x) is list and len(x) == n
    return [None if v is None else number(v) for v in x]

def safe_geometry(g):
    obj(g, ("text", "first", "hit", "edge", "viewport", "ancestry"))
    assert type(g["hit"]) is list and len(g["hit"]) == 2
    assert type(g["ancestry"]) is list and 3 <= len(g["ancestry"]) <= 11
    ancestry = []
    for n in g["ancestry"]:
        obj(n, ("tag", "id", "userSelect", "cursor", "touchAction"), ("webkitUserSelect",))
        assert type(n["tag"]) is str and len(n["tag"]) <= 64
        ancestry.append({"tag": n["tag"] if n["tag"] in TAGS else "<other>", "id": safe_id(n["id"]), **{k: enum(v, k, True) for k,v in n.items() if k in ENUMS}})
    return {"text": numbers(g["text"], 6), "first": None if g["first"] is None else numbers(g["first"], 6), "hit": [safe_desc(v) for v in g["hit"]], "edge": number(g["edge"]), "viewport": numbers(g["viewport"], 5), "ancestry": ancestry}

def safe_snap(x):
    obj(x, ("state", "geometry"))
    return {"state": safe_state(x["state"]), "geometry": safe_geometry(x["geometry"])}

def safe_trace(x):
    obj(x, ("initial", "events", "final"))
    assert type(x["events"]) is list and 1 <= len(x["events"]) <= 96
    events = []
    for e in x["events"]:
        if "unavailable" in e:
            obj(e, ("phase", "type", "t", "unavailable"))
            events.append({"phase": enum(e["phase"], "phase"), "type": enum(e["type"], "type"), "t": number(e["t"]), "unavailable": enum(e["unavailable"], "unavailable")})
            continue
        obj(e, (*STATE, "phase", "type", "t", "trusted", "prevented", "target", "xy"), ("button", "buttons", "pointerType", "detail", "atPoint", "geometry"))
        r = safe_state({k:e[k] for k in STATE})
        r.update(phase=enum(e["phase"], "phase"), type=enum(e["type"], "type"), t=number(e["t"]), trusted=boolean(e["trusted"]), prevented=boolean(e["prevented"]), target=safe_desc(e["target"]), xy=None if e["xy"] is None else numbers(e["xy"],2))
        for k in ("button", "buttons", "detail"):
            if k in e:
                r[k] = number(e[k])
        if "pointerType" in e:
            r["pointerType"] = enum(e["pointerType"], "pointerType")
        if "atPoint" in e:
            r["atPoint"] = safe_desc(e["atPoint"])
        if "geometry" in e:
            r["geometry"] = safe_geometry(e["geometry"])
        events.append(r)
    return {"initial": safe_snap(x["initial"]), "events": events, "final": safe_snap(x["final"])}

def verify_launch(log, fixture, exe):
    lines=log.splitlines()
    marks=[json.loads(l[len("GUIDE_FULL_LAUNCH_OK "):]) for l in lines if l.startswith("GUIDE_FULL_LAUNCH_OK ")]
    launches=[l.split("<launching> ",1)[1] for l in lines if "pw:browser" in l and "<launching> " in l]
    assert len(marks)==len(launches)==1 and marks[0]=={"fixture":fixture,"method":"launch","channel":"chromium","executable":exe}
    assert launches[0]==exe or launches[0].startswith(exe+" ")
    return 1

def result(log, rc, verifier_rc, fixture, exe):
    assert type(log) is str and len(log.encode()) <= MAX_LOG
    assert type(rc) is int and type(verifier_rc) is int
    if verifier_rc != 0:
        return {"result":"launch-verifier-failed","rc":rc,"verifierRc":verifier_rc}
    count=verify_launch(log, fixture, exe)
    # No other text from the raw log is emitted.
    completed=[w for l in log.splitlines() for w in WIDTHS if l == PASS.format(w)]
    assert completed==WIDTHS[:len(completed)] and len(completed)==len(set(completed))
    generic={"rc":rc,"verifierRc":verifier_rc,"verifiedFullLaunches":count,"completedWidths":completed}
    if rc == 0:
        assert completed==WIDTHS
        return dict(generic,result="fixture-passed-not-release-go")
    if rc != 1:
        return dict(generic,result="native-process-failed-no-selection-proof")
    # Exact original selection assertion, not any failure with a similar string.
    prefix="AssertionError [ERR_ASSERTION]: "
    matched=[l[len(prefix):] for l in log.splitlines() if l.startswith(prefix)]
    fixture_line=re.escape(fixture)+r":253:10(?:\)?\s*$)"
    if len(matched)!=1 or not any(re.search(fixture_line,l) for l in log.splitlines()):
        return dict(generic,result="other-native-failure-no-selection-proof")
    raw=matched[0]
    assert len(raw.encode())<=MAX_ASSERTION
    v=json.loads(raw)
    obj(v, ("width", "selected"))
    w=number(v["width"],True)
    assert w in (390,1280) and len(completed)<len(WIDTHS) and WIDTHS[len(completed)]==w
    s=v["selected"]
    obj(s,("actual","value","diagnostic"))
    assert type(s["value"]) is str and len(s["value"])<=65536
    actual=boolean(s["actual"])
    assert not(actual and len(s["value"])>=5)
    if type(s["diagnostic"]) is dict and set(s["diagnostic"])=={"unavailable"}:
        return dict(generic,result="selection-failed-trace-unavailable",width=w,actual=actual,selectedLength=len(s["value"]))
    return dict(generic,result="selection-failed-trace",width=w,actual=actual,selectedLength=len(s["value"]),trace=safe_trace(s["diagnostic"]))

def receipt(logpath, rc, verify_rc, exe):
    assert sha(FIXTURE)==FIXTURE_SHA
    raw=Path(logpath)
    assert raw.is_file() and not raw.is_symlink() and raw.stat().st_size <= MAX_LOG
    data=raw.read_bytes()
    out=result(data.decode("utf-8",errors="strict"),int(rc),int(verify_rc),str(Path(FIXTURE).resolve()),exe)
    meta={"runId":os.environ["GITHUB_RUN_ID"],"attempt":os.environ["GITHUB_RUN_ATTEMPT"],"head":os.environ["GITHUB_SHA"],"base":os.environ["FROZEN_SOURCE"],"baseTree":BASE_TREE,"productSHA256":PRODUCT_SHA,"fixtureSHA256":FIXTURE_SHA,"rawLogSHA256":hashlib.sha256(data).hexdigest(),"rawLogBytes":len(data)}
    assert meta["attempt"]=="1" and GIT.fullmatch(meta["head"]) and GIT.fullmatch(meta["base"]) and re.fullmatch(r"[1-9][0-9]{0,19}",meta["runId"])
    for line in frame_lines(meta,out):
        print(line)
    return 0 if out["result"]=="fixture-passed-not-release-go" else 1

def frame_lines(meta,out):
    frame=json.dumps({"meta":meta,"diagnostic":out},separators=(",",":"),sort_keys=True,ensure_ascii=True)
    assert len(frame.encode())<=MAX_REPORT and "\n" not in frame and "\r" not in frame
    digest=hashlib.sha256(frame.encode()).hexdigest()
    chunks=[frame[i:i+768] for i in range(0,len(frame),768)]
    return ["R4N9_RECEIPT_HEADER "+json.dumps({"sha256":digest,"bytes":len(frame.encode()),"chunks":len(chunks)},separators=(",",":"))]+["R4N9_RECEIPT_CHUNK "+str(i)+" "+c for i,c in enumerate(chunks)]+["R4N9_RECEIPT_END "+digest]

def decode_authenticated_log(log,run_id,head,base):
    # Caller must already authenticate exact run/head/job/actor/attempt via official metadata.
    # Raw local log bytes are intentionally NOT transported; digest is an observation only.
    assert type(log) is str and len(log.encode())<=MAX_LOG
    assert re.fullmatch(r'[1-9][0-9]{0,19}',run_id) and GIT.fullmatch(head) and GIT.fullmatch(base)
    lines=[]
    for line in log.splitlines():
        if line.startswith('R4N9_RECEIPT_'):
            lines.append(line)
        else:
            m=re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z (R4N9_RECEIPT_.*)',line)
            if m:lines.append(m.group(1))
    assert 3<=len(lines)<=174 and all(len(l.encode())<=1024 for l in lines)
    assert lines[0].startswith("R4N9_RECEIPT_HEADER ") and lines[-1].startswith("R4N9_RECEIPT_END ")
    hd=json.loads(lines[0][len("R4N9_RECEIPT_HEADER "):]);obj(hd,('sha256','bytes','chunks'))
    assert SHA.fullmatch(hd['sha256']) and type(hd['bytes']) is int and 0<hd['bytes']<=MAX_REPORT
    assert type(hd['chunks']) is int and hd['chunks']==len(lines)-2
    assert lines[-1]=='R4N9_RECEIPT_END '+hd['sha256']
    chunks=[]
    for i,line in enumerate(lines[1:-1]):
        prefix='R4N9_RECEIPT_CHUNK '+str(i)+' '
        assert line.startswith(prefix)
        data=line[len(prefix):]
        assert 0<len(data)<=768 and (i==hd['chunks']-1 or len(data)==768) and data.isascii()
        chunks.append(data)
    data=''.join(chunks).encode()
    assert len(data)==hd['bytes'] and hashlib.sha256(data).hexdigest()==hd['sha256']
    record=json.loads(data);obj(record,('meta','diagnostic'))
    md=record['meta'];obj(md,('runId','attempt','head','base','baseTree','productSHA256','fixtureSHA256','rawLogSHA256','rawLogBytes'))
    assert md['runId']==run_id and md['attempt']=='1' and md['head']==head and md['base']==base and md['baseTree']==BASE_TREE and md['productSHA256']==PRODUCT_SHA and md['fixtureSHA256']==FIXTURE_SHA
    assert SHA.fullmatch(md['rawLogSHA256']) and type(md['rawLogBytes']) is int and 0<md['rawLogBytes']<=MAX_LOG
    # Frame is authenticated by exact job log + reviewed emitter; this is not release proof.
    return record

if __name__ == "__main__":
    try:
        if len(sys.argv)==4 and sys.argv[1]=="pins":
            check_pins(*sys.argv[2:])
        elif len(sys.argv)==6 and sys.argv[1]=="receipt":
            sys.exit(receipt(*sys.argv[2:]))
        else:
            raise AssertionError("unknown mode")
    except (AssertionError,KeyError,TypeError,ValueError,OSError,subprocess.SubprocessError,OverflowError):
        print("R4N9_DIAGNOSTIC_HOLD invalid or unavailable pinned evidence")
        sys.exit(2)
