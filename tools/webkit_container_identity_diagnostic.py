#!/usr/bin/env python3
"""Isolated same-host WebKit container identity diagnostic, not release qualification."""
from __future__ import annotations
import hashlib,json,os,platform,re,shutil,subprocess,sys,tempfile,time
from pathlib import Path
import urllib.request

INDEX="sha256:2f05f8a734509a7b3f26a912639488ee08f58a7b292d14d62271bcff9038768f"
CHILD="sha256:ee15712262f017b8157421b212b12099146645f44b1bc5c0514cbbe6a229b1d0"
CHILD_BYTES=1644
CONFIG="sha256:a0d7b2b49ffa0e99787a00b7ec2af46eca58020082713f002ca9f0f1cfd1a017"
CONFIG_BYTES=6716
PREFIX="mcr.microsoft.com/playwright@"
IMAGE="mcr.microsoft.com/playwright:v1.64.1-noble@"+INDEX
PRODUCT="9951340adcb10385d5db196132a90ff470776c9a68788805d72e3fcc055dc75d"
SOURCE_TREE="037538d3a574c97970226fb934d446cf17d6f0db"
PINS={"guide_cross_runner.py":"66c20a28165feb235acebd2cfdde228310c2d2632e1bd73865473d0edacbcb40",
"guide_webkit_qualification.py":"0345e54c320a2cf101e0e123c1eb17fe07d5e77fd4af5ec2504c326696e89ebb",
"guide_cross_manifest.py":"d496cb0e5f7cc8aea43653307c99f6c88d99d78c631b21ab9db8542e6f6760e9"}
HEX=re.compile(r"[a-f0-9]{64}\Z")
NODE=re.compile(r"v24\.[0-9]+\.[0-9]+\Z")
def need(ok):
    if not ok: raise ValueError("exact diagnostic guard")
def sha(p):
    h=hashlib.sha256()
    with Path(p).open("rb") as f:
        for b in iter(lambda:f.read(1024*1024),b""):h.update(b)
    return h.hexdigest()
def digest(b):return hashlib.sha256(b).hexdigest()
def compact(x):return json.dumps(x,separators=(",",":"),sort_keys=True,ensure_ascii=True)
def emit(tag,data):
    s=compact(data);need(len(s)<16384 and "\n" not in s and "\r" not in s)
    print(tag+" "+s,flush=True)
def cmd_text(args,timeout=10):
    r=subprocess.run(args,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=timeout,check=True)
    need(len(r.stdout)<=4*1024*1024)
    return r.stdout.decode("utf-8",errors="strict")
def canonical_path(s):
    p=Path(s)
    need(p.is_absolute() and p==p.resolve(strict=True));return p
class DuplicateKey(ValueError):pass
def strict_json(raw):
    def pairs(items):
        result={}
        for k,v in items:
            if k in result:raise DuplicateKey
            result[k]=v
        return result
    return json.loads(raw,object_pairs_hook=pairs)
def check_inspect(raw):
    # Proven chain from the separate authenticated metadata observation:
    # exact index -> exact Linux/amd64 child manifest -> exact image config.
    # Docker may identify a pulled platform image using index or child digest.
    result={"expectedIndex":INDEX,"authenticatedChild":CHILD,"childBytes":CHILD_BYTES,
      "expectedConfig":CONFIG,"configBytes":CONFIG_BYTES,"os":None,"arch":None,
      "imageId":None,"sizeBytes":None,"repoDigestCount":None,"allowedRepoDigests":[],
      "checks":{"linux":False,"amd64":False,"configMatches":False,"repoDigestsExact":False,"sizeInOriginalBound":False},
      "errors":[],"pass":False}
    errors=result["errors"]
    try:obj=strict_json(raw)
    except DuplicateKey:errors.append("duplicate-json-key");return result
    except (ValueError,UnicodeError,RecursionError):errors.append("invalid-json");return result
    if type(obj) is not list or len(obj)!=1 or type(obj[0]) is not dict:errors.append("inspect-shape");return result
    r=obj[0]
    for key,name in (("Os","os"),("Architecture","arch")):
        v=r.get(key)
        if type(v) is str and re.fullmatch(r"[a-z0-9][a-z0-9_-]{0,31}",v):result[name]=v
        else:errors.append("invalid-"+name)
    v=r.get("Id")
    if type(v) is str and re.fullmatch(r"sha256:[a-f0-9]{64}",v):result["imageId"]=v
    else:errors.append("invalid-image-id")
    v=r.get("Size")
    if type(v) is int and 0<=v<2**53:result["sizeBytes"]=v
    else:errors.append("invalid-size")
    v=r.get("RepoDigests")
    if type(v) is list and 1<=len(v)<=64:
        result["repoDigestCount"]=len(v);allowed={PREFIX+INDEX,PREFIX+CHILD}
        for item in v:
            if type(item) is str and item in allowed:result["allowedRepoDigests"].append(item[len(PREFIX):])
            else:errors.append("unrelated-or-invalid-repo-digest")
        if len(set(result["allowedRepoDigests"]))!=len(result["allowedRepoDigests"]):errors.append("duplicate-repo-digest")
    else:errors.append("invalid-repo-digests")
    c=result["checks"];c["linux"]=result["os"]=="linux";c["amd64"]=result["arch"]=="amd64"
    c["configMatches"]=result["imageId"]==CONFIG
    c["repoDigestsExact"]=result["repoDigestCount"] is not None and 1<=result["repoDigestCount"]<=2 and len(set(result["allowedRepoDigests"]))==result["repoDigestCount"]
    c["sizeInOriginalBound"]=result["sizeBytes"] is not None and 0<result["sizeBytes"]<=8*1024**3
    for k,ok in c.items():
        if not ok:errors.append("mismatch-"+k)
    result["pass"]=not errors and all(c.values())
    return result
def node_proof(expected):
    node=canonical_path(shutil.which("node"))
    need(node==expected)
    raw=cmd_text([str(node),"-e","process.stdout.write(JSON.stringify({version:process.version,exe:process.execPath}))"])
    r=strict_json(raw);need(set(r)=={"version","exe"} and NODE.fullmatch(r["version"]) and Path(r["exe"]).resolve()==node)
    return {"version":r["version"],"sha256":sha(node)}
def metadata():
    raw=cmd_text(["dpkg-query","-W","-f","${binary:Package}\t${Version}\n"])
    rows=sorted(raw.splitlines());need(0<len(rows)<10000 and all(re.fullmatch(r"[A-Za-z0-9.+:-]+\t[^\t\r\n ]+",x) for x in rows))
    fonts=cmd_text(["fc-list","--format","%{family}\t%{style}\n"])
    fs=sorted(fonts.splitlines());need(0<len(fs)<10000)
    return {"dpkgCount":len(rows),"dpkgSHA256":digest("\n".join(rows).encode()),"fontCount":len(fs),"fontSHA256":digest("\n".join(fs).encode()),
      "machine":platform.machine(),"kernel":platform.release() if re.fullmatch(r"[A-Za-z0-9.+_-]{1,100}",platform.release()) else "unknown",
      "cpuCount":os.cpu_count(),"affinityCount":len(os.sched_getaffinity(0))}
def ensure_tools(src):
    for n,h in PINS.items():need(sha(src/"tools"/n)==h)
    sys.path.insert(0,str(src/"tools"))
    import guide_cross_runner as c,guide_webkit_qualification as q,guide_cross_manifest as m
    need(c.ENGINE_PINS["webkit"]==("1.64.1","2370","27.2") and c.COMMAND_TIMEOUT_S==300.0)
    return c,q,m
def normalize_proof(p):
    # Exact hashes and relative bundle identities; absolute root legitimately differs.
    result=dict(p);root=result.pop("bundle_root")
    need(Path(root).name=="webkit-2370")
    need(result["revision"]=="2370" and result["browser_version"]=="27.2")
    need(result["package_version"]==result["core_version"]=="1.64.1")
    for k in ("package_sha256","core_sha256","browsers_sha256","package_tree_sha256","core_tree_sha256","executable_sha256"):
        need(HEX.fullmatch(result[k]))
    for k in ("minibrowser_launcher","minibrowser","network_process","libsoup"):
        p=Path(result[k]);need(not p.is_absolute() and ".." not in p.parts and HEX.fullmatch(result["bundle_sha256"][k]))
    need(result["minibrowser_launcher"]=="minibrowser-wpe/MiniBrowser")
    return result
def probe(mode,src,product,module,node):
    need(mode in ("stock","container") and os.geteuid()!=0 and platform.machine()=="x86_64")
    src,product,module,node=map(canonical_path,(src,product,module,node))
    c,q,m=ensure_tools(src)
    need(m.artifact(product)==PRODUCT)
    rows=m.extract(src/"tools/guide_cross_browser_commands.json");q.exact_command(rows)
    node_info=node_proof(node)
    bundled=None
    if mode=="container":
        need(str(node)=="/hostnode/node" and os.environ.get("PLAYWRIGHT_BROWSERS_PATH")=="/ms-playwright")
        need(os.environ.get("HOME")=="/tmp/koc-home" and os.environ.get("XDG_RUNTIME_DIR")=="/tmp/koc-runtime")
        for p in (Path("/tmp/koc-home"),Path("/tmp/koc-runtime")):p.mkdir(mode=0o700,exist_ok=False)
        image_node=Path("/usr/bin/node")
        if image_node.is_file():
            v=cmd_text([str(image_node),"--version"]).strip()
            need(re.fullmatch(r"v[0-9]+\.[0-9]+\.[0-9]+",v));bundled=v
    exe=c.executable_path(module,"webkit")
    if mode=="container":need(Path(exe).is_relative_to("/ms-playwright/webkit-2370"))
    else:need(Path(exe).is_relative_to(Path.home()/".cache/ms-playwright/webkit-2370"))
    proof=c.toolchain_proof(module,"webkit",exe);norm=normalize_proof(proof)
    env=os.environ.copy()
    for k in ["GUIDE_BROWSER_EXECUTABLE","CHROMIUM_EXECUTABLE","GUIDE_REQUIRED_FULL","GUIDE_NATIVE_CHROMIUM_MODE","LD_PRELOAD","LD_LIBRARY_PATH","WK_CHECKOUT_PATH","WEBKIT_INJECTED_BUNDLE_PATH","GIO_EXTRA_MODULES",*c.ALLOWED_OVERRIDES]:
        env.pop(k,None)
    env.update(GUIDE_BROWSER="webkit",PLAYWRIGHT_MODULE=str(module),DEBUG="pw:browser",DEBUG_COLORS="0")
    # Exactly the original bounded mapped PROBE once, not five-repeat qualification.
    with tempfile.TemporaryDirectory(prefix="koc-webkit-probe-") as temp:
        t=Path(temp);log=t/"probe.log";http=t/"http.log"
        with http.open("wb") as f:
            server=subprocess.Popen([sys.executable,"-m","http.server","--bind","127.0.0.1","--directory",str(product),"8765"],stdout=f,stderr=subprocess.STDOUT)
            try:
                opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
                for _ in range(50):
                    need(server.poll() is None)
                    try:
                        with opener.open(c.BASE,timeout=1) as response:
                            if response.status==200:break
                    except OSError:time.sleep(.2)
                else:raise RuntimeError("local preview unavailable")
                start=time.monotonic()
                with log.open("wb",buffering=0) as stream:
                    rc,expired,clean,reason=c.run_bounded([str(node),"-e",q.PROBE,str(module),c.BASE,json.dumps(proof)],src,env,stream,c.COMMAND_TIMEOUT_S)
                elapsed=round(time.monotonic()-start,3)
                need(rc==0 and not expired and clean and reason=="")
                need(log.stat().st_size<2*1024*1024)
                raw=log.read_bytes();text=raw.decode("utf-8",errors="strict")
                launches=c.launches(text,exe);need(len(launches)==1)
                matched=[strict_json(line.split(" ",1)[1]) for line in text.splitlines() if line.startswith("WEBKIT_LOADED_LIBRARY ")]
                need(matched==[{"path":str(Path(proof["bundle_root"])/proof["libsoup"]),"sha256":proof["bundle_sha256"]["libsoup"]}])
                probe_result={"launches":1,"elapsed_s":elapsed,"cleanup":True,"mappedLibsoupSHA256":matched[0]["sha256"],"rawLogSHA256":digest(raw)}
            finally:
                server.terminate()
                try:server.wait(timeout=5)
                except subprocess.TimeoutExpired:server.kill();server.wait(timeout=5)
    need(m.artifact(product)==PRODUCT and node_proof(node)==node_info and normalize_proof(c.toolchain_proof(module,"webkit",exe))==norm)
    ensure_tools(src)
    return {"mode":mode,"productSHA256":PRODUCT,"manifestSHA256":m.digest(rows),"node":node_info,"imageBundledNode":bundled,"toolchain":norm,"probe":probe_result,"environment":metadata()}
PROOF_KEYS={"package_version","core_version","revision","browser_version","package_sha256","core_sha256","browsers_sha256","package_tree_sha256","core_tree_sha256","executable_sha256","minibrowser_launcher","minibrowser","network_process","libsoup","libsoup_version","bundle_sha256"}
def validate_row(r,mode):
    need(type(r) is dict and set(r)=={"mode","productSHA256","manifestSHA256","node","imageBundledNode","toolchain","probe","environment"})
    need(r["mode"]==mode and r["productSHA256"]==PRODUCT and r["manifestSHA256"]=="f81508bfc8383ee22e8e7aa7977fe6b031a28a0254f5285b7596178a5b148134")
    n=r["node"];need(type(n) is dict and set(n)=={"version","sha256"} and NODE.fullmatch(n["version"]) and HEX.fullmatch(n["sha256"]))
    need(r["imageBundledNode"] is None or mode=="container" and re.fullmatch(r"v[0-9]+\.[0-9]+\.[0-9]+",r["imageBundledNode"]))
    p=r["toolchain"];need(type(p) is dict and set(p)==PROOF_KEYS)
    need(p["package_version"]==p["core_version"]=="1.64.1" and p["revision"]=="2370" and p["browser_version"]=="27.2")
    for k in ("package_sha256","core_sha256","browsers_sha256","package_tree_sha256","core_tree_sha256","executable_sha256"):need(HEX.fullmatch(p[k]))
    need(re.fullmatch(r"3\.[0-9]+\.[0-9]+",p["libsoup_version"]) and tuple(map(int,p["libsoup_version"].split(".")))>=(3,6,6))
    names=("minibrowser_launcher","minibrowser","network_process","libsoup")
    need(type(p["bundle_sha256"]) is dict and set(p["bundle_sha256"])==set(names))
    for k in names:
        need(re.fullmatch(r"minibrowser-wpe/[A-Za-z0-9_./+-]{1,200}",p[k]) and ".." not in Path(p[k]).parts and HEX.fullmatch(p["bundle_sha256"][k]))
    need(p["minibrowser_launcher"]=="minibrowser-wpe/MiniBrowser")
    q=r["probe"];need(type(q) is dict and set(q)=={"launches","elapsed_s","cleanup","mappedLibsoupSHA256","rawLogSHA256"})
    need(type(q["launches"]) is int and q["launches"]==1 and q["cleanup"] is True and type(q["elapsed_s"]) in (float,int) and 0<=q["elapsed_s"]<=315 and HEX.fullmatch(q["rawLogSHA256"]) and q["mappedLibsoupSHA256"]==p["bundle_sha256"]["libsoup"])
    e=r["environment"];need(type(e) is dict and set(e)=={"dpkgCount","dpkgSHA256","fontCount","fontSHA256","machine","kernel","cpuCount","affinityCount"})
    need(e["machine"]=="x86_64" and re.fullmatch(r"[A-Za-z0-9.+_-]{1,100}",e["kernel"]))
    for k in ("dpkgCount","fontCount","cpuCount","affinityCount"):need(type(e[k]) is int and 0<e[k]<10000)
    for k in ("dpkgSHA256","fontSHA256"):need(HEX.fullmatch(e[k]))
    return r
def compare(a,b):
    need(a["mode"]=="stock" and b["mode"]=="container")
    need(a["productSHA256"]==b["productSHA256"]==PRODUCT and a["manifestSHA256"]==b["manifestSHA256"])
    need(a["probe"]["launches"]==b["probe"]["launches"]==1 and a["probe"]["cleanup"] is True and b["probe"]["cleanup"] is True)
    keys=sorted(set(a["toolchain"])|set(b["toolchain"]))
    differences=[k for k in keys if a["toolchain"].get(k)!=b["toolchain"].get(k)]
    same_node=a["node"]==b["node"]
    same_map=a["probe"]["mappedLibsoupSHA256"]==b["probe"]["mappedLibsoupSHA256"]
    result={"diagnostic":"matching-pinned-fingerprints-not-equivalence" if same_node and same_map and not differences else "HOLD-fingerprint-mismatch",
      "nodeEqual":same_node,"mappedLibsoupEqual":same_map,"toolchainDifferences":differences,
      "dpkgInventoryEqual":a["environment"]["dpkgSHA256"]==b["environment"]["dpkgSHA256"],
      "fontInventoryEqual":a["environment"]["fontSHA256"]==b["environment"]["fontSHA256"],"releaseCredit":False,
      "stockProbeSeconds":a["probe"]["elapsed_s"],"containerProbeSeconds":b["probe"]["elapsed_s"]}
    return result
def read(path,mode):
    f=Path(path);need(f.is_file() and not f.is_symlink() and f.stat().st_size<16384)
    raw=f.read_text().splitlines();need(len(raw)==1 and raw[0].startswith("WEBKIT_DIAGNOSTIC "))
    return validate_row(strict_json(raw[0].split(" ",1)[1]),mode)
def main():
    try:
        if sys.argv[1]=="inspect" and len(sys.argv)==3:
            p=Path(sys.argv[2]);need(p.is_file() and not p.is_symlink() and p.stat().st_size<=4*1024*1024)
            r=check_inspect(p.read_bytes());emit("IMAGE_IDENTITY",r)
            return 0 if r["pass"] else 1
        elif sys.argv[1]=="probe" and len(sys.argv)==7:
            emit("WEBKIT_DIAGNOSTIC",probe(*sys.argv[2:]))
        elif sys.argv[1]=="report-stock" and len(sys.argv)==3:
            emit("WEBKIT_DIAGNOSTIC_STOCK",read(sys.argv[2],"stock"))
        elif sys.argv[1]=="compare" and len(sys.argv)==4:
            a=read(sys.argv[2],"stock");b=read(sys.argv[3],"container")
            result=compare(a,b);emit("WEBKIT_DIAGNOSTIC_CONTAINER",b);emit("WEBKIT_COMPARISON",result)
            return 0 if result["diagnostic"]=="matching-pinned-fingerprints-not-equivalence" else 1
        else:raise ValueError("unsupported diagnostic mode")
        return 0
    except Exception as e:
        emit("WEBKIT_DIAGNOSTIC_HOLD",{"mode":sys.argv[1] if len(sys.argv)>1 and sys.argv[1] in ("inspect","probe","compare","report-stock") else "unknown","errorType":type(e).__name__ if type(e).__name__ in ("ValueError","AssertionError","RuntimeError","OSError","FileNotFoundError","PermissionError","CalledProcessError","TimeoutExpired","KeyError","JSONDecodeError") else "other"})
        return 2
if __name__=="__main__":sys.exit(main())
