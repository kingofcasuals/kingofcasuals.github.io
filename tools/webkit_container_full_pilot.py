#!/usr/bin/env python3
"""Isolated exact WebKit container four-shard feasibility pilot, not release qualification."""
from __future__ import annotations
import contextlib,hashlib,inspect,json,math,os,re,stat,sys,tempfile,time
from pathlib import Path
import webkit_container_identity_diagnostic as identity

BASE="d8995bfb8a24f8ea76af07c11391484aaab587d8"
SOURCE_TREE="037538d3a574c97970226fb934d446cf17d6f0db"
PRODUCT=identity.PRODUCT
MANIFEST="f81508bfc8383ee22e8e7aa7977fe6b031a28a0254f5285b7596178a5b148134"
PINS={**identity.PINS,"guide_cross_browser_commands.json":"136deb448fa4941748bd70ebe5f1fae2aa5ee598a6bac122e09a4ee83c566590","check_class_bookmark_planner_back_browser.cjs":"0d0b3b5deb0f4ec9f2c5cc7769e384c983c166c21494896f72f54f9f95ae87bf"}
NODE={"version":"v24.22.3","sha256":"a7ec1b37e6ff9d187e4198c5b6df9a4eb1c74dd31804fb3bac55cc4ceca1ac01"}
EXPECTED_PROOF={"package_version":"1.64.1","core_version":"1.64.1","revision":"2370","browser_version":"27.2","package_sha256":"313d23ce667d93962d3a1ab4be80908cefe840e4d9e48f1cd5863b91f65e8e39","core_sha256":"8aa1c9863fa8dea324e674254158cdc79440f4124ef2d84d38053013541cb7d6","browsers_sha256":"2cfd419f71ac6475d81e1301fa86c34cf2a2a6bae2a0da4b5a2b18310216b6bf","package_tree_sha256":"8234ebc59c2b4949bcee39e1b47b95937eda6e9aa86fbd4986b0042de2a50a1f","core_tree_sha256":"1aee7fc2f91a8d7745fa075bd6896df3bfcde2c00ccdcbbc3249f220382b5fa9","executable_sha256":"a85baad3d8c07173ac387a59b41500c382b21ed692afe0964d29aac247ccc63b","bundle_root":"/ms-playwright/webkit-2370","minibrowser_launcher":"minibrowser-wpe/MiniBrowser","minibrowser":"minibrowser-wpe/bin/MiniBrowser","network_process":"minibrowser-wpe/bin/WPENetworkProcess","libsoup":"minibrowser-wpe/sys/lib/libsoup-3.0.so.0.7.4","libsoup_version":"3.6.6","bundle_sha256":{"minibrowser_launcher":"990aafd77eb05fb166c0ab5ae9765d1e6ea728e1643f3d61773cb19be869e277","minibrowser":"cabd927f18f32bc22280fc5f730b84d035dd2bfb71cb53fad3ed1c3e2f3de5ef","network_process":"9a3d142a2b4f9869dc8de529d561db7ce4244c1da8442d9e9a48442c06be05d0","libsoup":"47ac78474975d417b377a68cbbea58794a90c533f8ec93f6d2c6d96312956bd7"}}
IMAGE_SIZE=2542763454
PREFIX="KOC_WK_CONTAINER_PILOT "
MAX_LINES=256
MAX_LINE=16384
MAX_TOTAL=1024*1024
HEX=re.compile(r"[a-f0-9]{64}\Z")
REV=re.compile(r"[a-f0-9]{40}\Z")
need=identity.need
sha=identity.sha
digest=identity.digest
strict_json=identity.strict_json
compact=identity.compact
GUARD="    assert engine in ENGINES and sorted(v['shard'] for v in actual)==list(range(SHARD_COUNT)) and len(actual)==SHARD_COUNT and len(log_roots)==SHARD_COUNT"
LOCAL_GUARD="    assert engine=='webkit' and len(actual)==1 and type(actual[0]['shard']) is int and actual[0]['shard'] in range(SHARD_COUNT) and len(log_roots)==SHARD_COUNT"
EXPECTED_COUNTS=(116,116,78,50)
def tools(src):
    for name,pin in PINS.items():need(sha(src/"tools"/name)==pin)
    c,q,m=identity.ensure_tools(src)
    rows=m.extract(src/"tools/guide_cross_browser_commands.json")
    chunks=m.assigned(rows,"webkit");q.exact_command(rows)
    need(m.digest(rows)==MANIFEST and m.SHARD_COUNT==4 and m.CUTS["webkit"]==(189,305,385))
    need(tuple(map(len,chunks))==EXPECTED_COUNTS and [r for s in chunks for r in s]==rows)
    return c,q,m,rows,chunks
def local_verify(c,receipt,rows,checkout,exe,root,context):
    # Exact original verifier loop, only aggregate cardinality guard specialized.
    original=inspect.getsource(c.verify);need(original.count(GUARD)==1)
    adapted=original.replace(GUARD,LOCAL_GUARD)
    namespace=dict(c.__dict__);exec(compile(adapted,"exact-native-per-shard-verifier","exec"),namespace)
    paths=[None]*4;paths[receipt["shard"]]=root
    return namespace["verify"]([receipt],rows,"webkit",checkout,PRODUCT,exe,paths,EXPECTED_PROOF["executable_sha256"],context,expected_toolchain=EXPECTED_PROOF)
def choose_exe(c,module):
    exe=c.executable_path(module,"webkit")
    root=Path(EXPECTED_PROOF["bundle_root"])
    need(Path(exe).is_relative_to(root) and Path(exe).name in ("pw_run.sh","Playwright","MiniBrowser"))
    need(c.toolchain_proof(module,"webkit",exe)==EXPECTED_PROOF)
    return exe
def inventory(root):
    # No path dereference through links: bind exact relative path, type,
    # permission bits, byte contents or link target text, including directories.
    root=Path(root);need(root==root.resolve(strict=True) and root.is_dir())
    h=hashlib.sha256();counts={"file":0,"directory":1,"symlink":0};total=0
    h.update((compact([".","directory",stat.S_IMODE(root.lstat().st_mode),None])+"\n").encode())
    for p in sorted(root.rglob("*"),key=lambda p:p.relative_to(root).as_posix()):
        s=p.lstat();rel=p.relative_to(root).as_posix()
        if stat.S_ISLNK(s.st_mode):kind="symlink";content=digest(os.fsencode(os.readlink(p)))
        elif stat.S_ISDIR(s.st_mode):kind="directory";content=None
        elif stat.S_ISREG(s.st_mode):kind="file";content=sha(p);total+=s.st_size
        else:raise ValueError("unsupported bundle inventory member")
        counts[kind]+=1
        h.update((compact([rel,kind,stat.S_IMODE(s.st_mode),content])+"\n").encode())
    need(sum(counts.values())>0 and sum(counts.values())<100000 and total>0)
    return {"sha256":h.hexdigest(),"counts":counts,"fileBytes":total}
def host_check(src,module,node):
    c,_,_,_,_=tools(src);module=identity.canonical_path(module);node=identity.canonical_path(node)
    need(identity.node_proof(node)==NODE)
    core=module.parent/"playwright-core"
    actual={"package_sha256":sha(module/"package.json"),"core_sha256":sha(core/"package.json"),
      "browsers_sha256":sha(core/"browsers.json"),"package_tree_sha256":c.package_tree_sha(module),
      "core_tree_sha256":c.package_tree_sha(core)}
    need(all(EXPECTED_PROOF[k]==v for k,v in actual.items()))
    return {"node":NODE,"npm":actual}
def ctx(checkout,tree,run,shard):
    need(REV.fullmatch(checkout) and REV.fullmatch(tree) and re.fullmatch(r"[1-9][0-9]*",run) and type(shard) is int and 0<=shard<4)
    return {"run_id":run,"attempt":"1","tree":tree,"authored_head":checkout,"base_sha":BASE,"checkout":checkout,"shard":shard,"engine":"webkit","artifact_sha":PRODUCT,"manifest_sha":MANIFEST}
def projection_entry(o,kind,identifier):
    need(type(o["exit_code"]) is int and o["exit_code"]==0 and o["timed_out"] is False and o["cleanup_ok"] is True and o["failure_reason"]=="")
    need(type(o["budget_s"]) in (int,float) and math.isfinite(o["budget_s"]) and 0<o["budget_s"]<=300 and type(o["elapsed_s"]) in (int,float) and math.isfinite(o["elapsed_s"]) and o["elapsed_s"]>0)
    need(HEX.fullmatch(o["log_sha256"]) and type(o["actual_launches"]) is list and 0<len(o["actual_launches"])<=200)
    return {"type":kind,"id":identifier,"exit":0,"timeout":False,"cleanup":True,"budget_s":o["budget_s"],"elapsed_s":o["elapsed_s"],
      "rawLogSHA256":o["log_sha256"],"launchCount":len(o["actual_launches"]),"launchHashes":[digest(x.encode()) for x in o["actual_launches"]]}
def canon(records):
    lines=[PREFIX+compact(x) for x in records]
    lines.append(PREFIX+compact({"type":"end","records":len(records),"sha256":digest(("\n".join(lines)+"\n").encode())}))
    need(len(lines)<=MAX_LINES and all(len(x.encode())<=MAX_LINE for x in lines) and sum(len(x.encode())+1 for x in lines)<=MAX_TOTAL)
    return lines
def runtime(src,preview,module,node,checkout,tree,run,shard):
    need(os.geteuid()!=0 and os.environ.get("HOME")=="/tmp/koc-home" and os.environ.get("XDG_RUNTIME_DIR")=="/tmp/koc-runtime" and os.environ.get("PLAYWRIGHT_BROWSERS_PATH")=="/ms-playwright")
    for p in (Path("/tmp/koc-home"),Path("/tmp/koc-runtime")):p.mkdir(mode=0o700,exist_ok=False)
    src,preview,module,node=map(identity.canonical_path,(src,preview,module,node))
    need(str(node)=="/hostnode/node" and str(src)=="/work/src" and str(preview)=="/work/site" and str(module)=="/pw/node_modules/playwright")
    c,q,m,rows,chunks=tools(src);expected=ctx(checkout,tree,run,shard)
    context={k:expected[k] for k in ("run_id","attempt","tree","authored_head","base_sha")}
    need(c.run_context(src,checkout)==context)
    need(m.artifact(preview)==PRODUCT and identity.node_proof(node)==NODE)
    exe=choose_exe(c,module);inventory_started=time.monotonic();before=inventory(EXPECTED_PROOF["bundle_root"])
    inventory_before_s=round(time.monotonic()-inventory_started,3)
    env_before=identity.metadata()
    start=time.monotonic()
    with tempfile.TemporaryDirectory(prefix="koc-full-wk-") as temp:
        d=Path(temp);native=d/"native";mapped=d/"mapped";driver=d/"private-driver.log"
        # Original raw log output and wrapper stdout/stderr never leave this container.
        phase="native"
        try:
            with driver.open("w") as raw,contextlib.redirect_stdout(raw),contextlib.redirect_stderr(raw):
                c.execute(src,preview,module,"webkit",shard,checkout,PRODUCT,native)
                rec=strict_json((native/"receipt.json").read_bytes())
                phase="native-verifier"
                need(local_verify(c,rec,rows,checkout,exe,native,context)==len(chunks[shard]))
                if shard==3:
                    phase="mapped"
                    q.run(src,preview,module,checkout,PRODUCT,mapped)
                    mapped_files={p.name:p.read_bytes() for p in mapped.iterdir()}
                    mr=strict_json(mapped_files["receipt.json"])
                    phase="mapped-verifier"
                    q.verify_receipt(mr,mapped_files,context,checkout,PRODUCT,rows,exe,EXPECTED_PROOF,PINS["check_class_bookmark_planner_back_browser.cjs"])
        except Exception:
            # Safe failure-only summary of original receipt, if present. Never print
            # raw command output, stack, arbitrary reason or private raw member.
            try:identity.emit("PILOT_SAFE_FAILURE",failure_summary(native,mapped,expected,chunks,phase))
            except Exception:pass
            raise
        total=round(time.monotonic()-start,3)
        inventory_started=time.monotonic();after=inventory(EXPECTED_PROOF["bundle_root"]);inventory_after_s=round(time.monotonic()-inventory_started,3)
        need(after==before and choose_exe(c,module)==exe and identity.node_proof(node)==NODE and m.artifact(preview)==PRODUCT and c.run_context(src,checkout)==context)
        # Native wrapper verified raw logs locally; no raw receipt or log bytes exported.
        begin={"type":"begin","context":expected,"node":NODE,"toolchain":EXPECTED_PROOF,"executable":exe,"inventory":before,
          "environment":env_before,"nativeReceiptSHA256":sha(native/"receipt.json"),"nativeHttpSHA256":sha(native/"http.log"),
          "mappedReceiptSHA256":sha(mapped/"receipt.json") if shard==3 else None,
          "mappedHttpSHA256":sha(mapped/"http.log") if shard==3 else None,
          "nativeCount":len(rec["commands"]),"totalSeconds":total,"inventoryBeforeSeconds":inventory_before_s,"inventoryAfterSeconds":inventory_after_s,"localRawVerified":True,"qualificationRawVerified":shard==3}
        records=[begin]
        for o in rec["commands"]:
            x=projection_entry(o,"native",o["line"]);x["command"]=o["command"];records.append(x)
        if shard==3:
            p=projection_entry(mr["probe"],"mapped","probe")
            p["mappedLibsoupSHA256"]=EXPECTED_PROOF["bundle_sha256"]["libsoup"];records.append(p)
            for o in mr["repeats"]:
                x=projection_entry(o,"mapped",o["repeat"]);x["passMarkersSHA256"]=digest(("\n".join(q.PASS_MARKERS)+"\n").encode());records.append(x)
        lines=canon(records);verify_projection(lines,expected,chunks,q.PASS_MARKERS)
        return lines
REASONS={"","command-timeout","surviving-process-group","cleanup-unverified"}
def failure_summary(native,mapped,expected,chunks,phase):
    want=[r[0] for r in chunks[expected["shard"]]]
    def status(o,identifier):
        rc=o.get("exit_code")
        return {"id":identifier,"exit":rc if type(rc) is int and -255<=rc<=255 else None,
          "timeout":o.get("timed_out") if type(o.get("timed_out")) is bool else None,
          "cleanup":o.get("cleanup_ok") if type(o.get("cleanup_ok")) is bool else None,
          "reason":o.get("failure_reason") if o.get("failure_reason") in REASONS else "other"}
    native_rows=[];mapped_rows=[]
    try:
        rec=strict_json((native/"receipt.json").read_bytes())
        for o,n in zip(rec["commands"],want):
            need(o["line"]==n);native_rows.append(status(o,n))
    except (OSError,ValueError,KeyError,TypeError):native_rows=[]
    try:
        mr=strict_json((mapped/"receipt.json").read_bytes())
        mapped_rows=[status(mr["probe"],"probe")]
        for i,o in enumerate(mr["repeats"],1):
            need(o["repeat"]==i and i<=5);mapped_rows.append(status(o,i))
    except (OSError,ValueError,KeyError,TypeError):mapped_rows=[]
    return {"context":expected,"phase":phase,"nativeCompleted":len(native_rows),"nativeFailures":[x for x in native_rows if x["exit"]!=0 or x["timeout"] is not False or x["cleanup"] is not True or x["reason"]!=""],
      "mappedCompleted":len(mapped_rows),"mappedFailures":[x for x in mapped_rows if x["exit"]!=0 or x["timeout"] is not False or x["cleanup"] is not True or x["reason"]!=""]}
def verify_failure(r,expected,chunks):
    need(type(r) is dict and set(r)=={"context","phase","nativeCompleted","nativeFailures","mappedCompleted","mappedFailures"} and r["context"]==expected)
    need(r["phase"] in ("native","native-verifier","mapped","mapped-verifier"))
    want=[x[0] for x in chunks[expected["shard"]]]
    for k,ids in (("native",want),("mapped",["probe",1,2,3,4,5] if expected["shard"]==3 else [])):
        count=r[k+"Completed"];rows=r[k+"Failures"]
        need(type(count) is int and 0<=count<=len(ids) and type(rows) is list and len(rows)<=count)
        seen=[]
        for o in rows:
            need(type(o) is dict and set(o)=={"id","exit","timeout","cleanup","reason"} and o["id"] in ids[:count] and o["id"] not in seen)
            need(o["exit"] is None or type(o["exit"]) is int and -255<=o["exit"]<=255)
            need(o["timeout"] is None or type(o["timeout"]) is bool);need(o["cleanup"] is None or type(o["cleanup"]) is bool)
            need(o["reason"] in REASONS|{"other"});seen.append(o["id"])
    return r
def validate_inventory(i):
    need(type(i) is dict and set(i)=={"sha256","counts","fileBytes"} and HEX.fullmatch(i["sha256"]))
    need(type(i["counts"]) is dict and set(i["counts"])=={"file","directory","symlink"} and all(type(v) is int and v>=0 for v in i["counts"].values()) and 0<sum(i["counts"].values())<100000)
    need(type(i["fileBytes"]) is int and i["fileBytes"]>0)
def validate_env(e):
    need(type(e) is dict and set(e)=={"dpkgCount","dpkgSHA256","fontCount","fontSHA256","machine","kernel","cpuCount","affinityCount"})
    need(e["machine"]=="x86_64" and re.fullmatch(r"[A-Za-z0-9.+_-]{1,100}",e["kernel"]))
    for k in ("dpkgSHA256","fontSHA256"):need(HEX.fullmatch(e[k]))
    for k in ("dpkgCount","fontCount","cpuCount","affinityCount"):need(type(e[k]) is int and 0<e[k]<10000)
def validate_projection_entry(o,kind,identifier,extra):
    need(type(o) is dict and set(o)=={"type","id","exit","timeout","cleanup","budget_s","elapsed_s","rawLogSHA256","launchCount","launchHashes"}|set(extra))
    need(o["type"]==kind and type(o["id"]) is type(identifier) and o["id"]==identifier and o["exit"]==0 and type(o["exit"]) is int and o["timeout"] is False and o["cleanup"] is True)
    need(type(o["budget_s"]) in (int,float) and math.isfinite(o["budget_s"]) and 0<o["budget_s"]<=300 and type(o["elapsed_s"]) in (int,float) and math.isfinite(o["elapsed_s"]) and o["elapsed_s"]>0)
    need(HEX.fullmatch(o["rawLogSHA256"]) and type(o["launchCount"]) is int and 0<o["launchCount"]<=200 and type(o["launchHashes"]) is list and len(o["launchHashes"])==o["launchCount"] and all(HEX.fullmatch(x) for x in o["launchHashes"]))
    need(all(o[k]==v for k,v in extra.items()))
def verify_projection(lines,expected,chunks,pass_markers):
    need(type(lines) is list and 2<=len(lines)<=MAX_LINES and all(type(x) is str and x.startswith(PREFIX) and len(x.encode())<=MAX_LINE for x in lines) and sum(len(x.encode())+1 for x in lines)<=MAX_TOTAL)
    values=[strict_json(x[len(PREFIX):]) for x in lines];records=values[:-1]
    need(canon(records)==lines)
    b=records[0];shard=expected["shard"];mapped=shard==3
    need(type(b) is dict and set(b)=={"type","context","node","toolchain","executable","inventory","environment","nativeReceiptSHA256","nativeHttpSHA256","mappedReceiptSHA256","mappedHttpSHA256","nativeCount","totalSeconds","inventoryBeforeSeconds","inventoryAfterSeconds","localRawVerified","qualificationRawVerified"})
    need(b["type"]=="begin" and b["context"]==expected and b["node"]==NODE and b["toolchain"]==EXPECTED_PROOF and b["localRawVerified"] is True and b["qualificationRawVerified"] is mapped)
    exe=b["executable"];need(type(exe) is str and re.fullmatch(r"/ms-playwright/webkit-2370/[A-Za-z0-9_./+-]{1,200}",exe))
    need(".." not in Path(exe).parts and Path(exe).as_posix()==exe and Path(exe).name in ("pw_run.sh","Playwright","MiniBrowser"))
    validate_inventory(b["inventory"]);validate_env(b["environment"])
    need(HEX.fullmatch(b["nativeReceiptSHA256"]) and HEX.fullmatch(b["nativeHttpSHA256"]))
    need((HEX.fullmatch(b["mappedReceiptSHA256"]) and HEX.fullmatch(b["mappedHttpSHA256"])) if mapped else (b["mappedReceiptSHA256"] is None and b["mappedHttpSHA256"] is None))
    chunk=chunks[shard];need(type(b["nativeCount"]) is int and b["nativeCount"]==len(chunk) and len(records)==1+len(chunk)+(6 if mapped else 0))
    for o,(n,_,command) in zip(records[1:1+len(chunk)],chunk):validate_projection_entry(o,"native",n,{"command":command})
    if mapped:
        q=records[1+len(chunk):];validate_projection_entry(q[0],"mapped","probe",{"mappedLibsoupSHA256":EXPECTED_PROOF["bundle_sha256"]["libsoup"]});need(q[0]["launchCount"]==1)
        mark=digest(("\n".join(pass_markers)+"\n").encode())
        for i,o in enumerate(q[1:],1):validate_projection_entry(o,"mapped",i,{"passMarkersSHA256":mark});need(o["launchCount"]==4)
        need(len({o["rawLogSHA256"] for o in q[1:]})==5)
    need(type(b["totalSeconds"]) in (int,float) and math.isfinite(b["totalSeconds"]) and b["totalSeconds"]>0)
    for k in ("inventoryBeforeSeconds","inventoryAfterSeconds"):need(type(b[k]) in (int,float) and math.isfinite(b[k]) and b[k]>0)
    need(sum(x["elapsed_s"] for x in records[1:])<=b["totalSeconds"]+1)
    return records
def main():
    try:
        mode=sys.argv[1]
        if mode=="host" and len(sys.argv)==5:
            r=host_check(Path(sys.argv[2]),sys.argv[3],sys.argv[4]);identity.emit("PILOT_HOST_TOOLCHAIN",r)
        elif mode=="image" and len(sys.argv)==3:
            p=Path(sys.argv[2]);need(p.is_file() and not p.is_symlink() and p.stat().st_size<=4*1024*1024)
            r=identity.check_inspect(p.read_bytes());identity.emit("PILOT_IMAGE_IDENTITY",r);need(r["pass"] and r["sizeBytes"]==IMAGE_SIZE)
        elif mode=="run" and len(sys.argv)==10:
            args=sys.argv[2:];lines=runtime(*args[:-1],int(args[-1]))
            for line in lines:print(line,flush=True)
        elif mode in ("project","failure") and len(sys.argv)==8:
            src=Path(sys.argv[2]);_,q,_,_,chunks=tools(src);expected=ctx(sys.argv[3],sys.argv[4],sys.argv[5],int(sys.argv[6]))
            p=Path(sys.argv[7]);need(p.is_file() and not p.is_symlink() and p.stat().st_size<=MAX_TOTAL)
            lines=p.read_text().splitlines()
            if mode=="failure":
                candidates=[x for x in lines if x.startswith("PILOT_SAFE_FAILURE ")]
                if len(candidates)==1:
                    r=verify_failure(strict_json(candidates[0].split(" ",1)[1]),expected,chunks);identity.emit("PILOT_SAFE_FAILURE",r)
                else:identity.emit("PILOT_FAILURE_NO_RECEIPT",{"context":expected})
                return 1
            verify_projection(lines,expected,chunks,q.PASS_MARKERS)
            for line in lines:print(line,flush=True)
        else:raise ValueError
        return 0
    except Exception as e:
        identity.emit("PILOT_HOLD",{"mode":sys.argv[1] if len(sys.argv)>1 and sys.argv[1] in ("host","image","run","project","failure") else "unknown","errorType":type(e).__name__ if type(e).__name__ in ("AssertionError","ValueError","RuntimeError","FileNotFoundError","PermissionError","OSError","KeyError","CalledProcessError","TimeoutExpired") else "other"})
        return 2
if __name__=="__main__":sys.exit(main())
