#!/usr/bin/env python3
"""Isolated WebKit 1.64.1 signed APT archive probe. No persistent cache.
--self-test is offline. --execute-probe is ONLY for a reviewed trusted public runner.
No stock source/keyring/config mutations, package trust bypass, retry, or release gates.
"""
import argparse, datetime, email.utils, hashlib, json, os, pwd, re, resource, stat, subprocess, tempfile, time
from pathlib import Path
from urllib.parse import urlsplit, unquote

VERSION="1.64.1"; REV="2370"; WEBKIT="27.2"
BUNDLE_SHA="829521b67ed7be90c7d6d6098ff39f2241562d47e4ad7ccab13710924a56001d"
BROWSERS_SHA="2cfd419f71ac6475d81e1301fa86c34cf2a2a6bae2a0da4b5a2b18310216b6bf"
REQUEST_SHA="597af9f43055cc2ebc7502a7260e9afbb3d6f3cbfe12df07a2ae609af30dafad"
RESOLVER_SHA="e2f30cd3d7f21fffc3aec6d7252889310e991dde4d39bba1802e4e4ccbab728e"
# Actual pinned installed package source evidence only: observer run52654950565.
GROUP_PINS={
 "webkit":("f5c667137cd0f4f096fe48fea081d3fa0e065b20f851e62814cb6a10922fdd50",52,{"libicu74":[4,30]}),
 "tools":("dc849df29bdcdb8a621a9b86cf301301327fb2233cc6d2e74f0e305b2932154f",12,{})
}
KEYS={"F6ECB3762474EDA9D21B7022871920D1991BC93C","790BC7277767219C42C86F933B4FE6ACC0B21F32"}
POCKETS={"noble","noble-updates","noble-backports","noble-security"}
COMPONENTS={"main","universe","restricted","multiverse"}
# Canonical's cloud-init Ubuntu amd64 package_mirrors template explicitly
# defines http://%(ec2_region)s.ec2.archive.ubuntu.com/ubuntu/.  Only finite
# commercial AWS region codes from AWS's official Regional availability table.
# This validates the runner's existing stock route; it never selects a route.
EC2_REGIONS=frozenset({
 "ap-northeast-1","ap-northeast-2","ap-northeast-3","ap-south-1","ap-southeast-1","ap-southeast-2","ca-central-1",
 "eu-central-1","eu-north-1","eu-west-1","eu-west-2","eu-west-3","sa-east-1","us-east-1","us-east-2","us-west-1","us-west-2",
 "af-south-1","ap-east-1","ap-east-2","ap-south-2","ap-southeast-3","ap-southeast-4","ap-southeast-5","ap-southeast-6","ap-southeast-7",
 "ca-west-1","eu-central-2","eu-south-1","eu-south-2","il-central-1","me-central-1","me-south-1","mx-central-1"
})
HOSTS=frozenset({"azure.archive.ubuntu.com","archive.ubuntu.com","security.ubuntu.com"})|frozenset(f"{r}.ec2.archive.ubuntu.com" for r in EC2_REGIONS)
APT="/usr/bin/apt-get"; DPKG="/usr/bin/dpkg-query"; HELPER="/usr/lib/apt/apt-helper"
LISTS=Path("/var/lib/apt/lists"); STOCK=Path("/etc/apt/sources.list.d/ubuntu.sources")
MIRRORS=Path("/etc/apt/apt-mirrors.txt"); KEY=Path("/usr/share/keyrings/ubuntu-archive-keyring.gpg")
PKG=re.compile(r"[a-z0-9][a-z0-9+.-]*\Z"); VER=re.compile(r"[0-9][A-Za-z0-9.+:~\-]*\Z")
HEX=re.compile(r"[0-9a-f]{64}\Z"); ARCHS={"amd64","all"}
CAP=512*1024*1024; INDEX_CAP=256*1024*1024; META_CAP=16*1024*1024
TOKEN=re.compile(r"[A-Za-z0-9._+~%\-]+\Z"); POOL=re.compile(r"pool/[A-Za-z0-9._+~/-]+\.deb\Z")
class Hold(RuntimeError): pass
def require(ok,msg):
    if not ok: raise Hold(msg)
def sha(b): return hashlib.sha256(b).hexdigest()
def canonical(v): return json.dumps(v,sort_keys=True,separators=(",",":"),ensure_ascii=True).encode()
def emit(kind,**fields): print("KOC_APT_PROBE "+json.dumps(dict(kind=kind,**fields),sort_keys=True,separators=(",",":")),flush=True)
def strict_json(raw):
    def unique(pairs):
        out={}
        for k,v in pairs:
            require(k not in out,"duplicate JSON field");out[k]=v
        return out
    return json.loads(raw,object_pairs_hook=unique,parse_constant=lambda _:(_ for _ in ()).throw(Hold("JSON constant")))
def regular(mode,uid,nlink,size,cap,root=True,allow_empty=False,allow_writable=False,owners=None):
    return stat.S_ISREG(mode) and nlink==1 and (0 if allow_empty else 1)<=size<=cap and (not root or uid==0) and (owners is None or uid in owners) and (allow_writable or not mode&0o022)
def read_regular(p,cap,root=True,hash_only=False,allow_empty=False,allow_writable=False,owners=None):
    fd=os.open(p,os.O_RDONLY|os.O_NOFOLLOW|os.O_CLOEXEC|os.O_NONBLOCK)
    with os.fdopen(fd,"rb") as f:
        s=os.fstat(f.fileno());require(regular(s.st_mode,s.st_uid,s.st_nlink,s.st_size,cap,root,allow_empty,allow_writable,owners),"unsafe input file")
        if hash_only:
            h=hashlib.sha256();n=0
            while c:=f.read(1<<20):n+=len(c);require(n<=cap,"oversized input");h.update(c)
            out=(n,h.hexdigest())
        else:
            out=f.read(cap+1);n=len(out)
        e=os.fstat(f.fileno())
        require(n==s.st_size<=cap and (s.st_dev,s.st_ino,s.st_size,s.st_mtime_ns,s.st_ctime_ns)==(e.st_dev,e.st_ino,e.st_size,e.st_mtime_ns,e.st_ctime_ns),"input changed during read")
        return out
def paragraphs(lines,comments=False):
    rec={};seen=set();key=None;length=0
    for raw in lines:
        line=raw.rstrip("\r\n");require("\x00" not in line and "\r" not in line and len(line)<=1048576,"unsafe control line")
        if comments and line.lstrip().startswith("#"):continue
        if not line.strip():
            if rec:yield rec
            rec={};seen=set();key=None;length=0;continue
        length+=len(line);require(length<=2097152,"oversized control paragraph")
        if line[0].isspace():
            require(key is not None,"orphan continuation");rec[key]+="\n"+line.lstrip();continue
        m=re.fullmatch(r"([A-Za-z0-9-]+):[ \t]*(.*)",line);require(m is not None,"malformed control field")
        key,val=m.groups();require(key.lower() not in seen,"duplicate control field");seen.add(key.lower());rec[key]=val
    if rec:yield rec
def one_control(text):
    r=list(paragraphs(text.splitlines()));require(len(r)==1,"not one control stanza");return r[0]
def pool(s):
    require(POOL.fullmatch(s) and all(x not in ("",".","..") for x in s.split("/")),"unsafe package record filename");return s
def archive_name(pkg,ver,arch):
    require(PKG.fullmatch(pkg) and VER.fullmatch(ver) and arch in ARCHS,"invalid package identity")
    name=f"{pkg}_{ver.replace(':','%3a')}_{arch}.deb"
    require(TOKEN.fullmatch(name) and len(name)<=240,"unsafe archive basename");return name
def words(v):return set(v.split())
def stock_mirror_row(row,i):
    out={"priority":i,"fields":len(row),"host":"<unrecognized>","approved_host":False,"canonical_uri":False,"exact_priority":False}
    if len(row)!=2:return out,None
    uri,attr=row
    try:
        u=urlsplit(uri);host=u.hostname
        if host in HOSTS or (host and len(host)<=100 and re.fullmatch(r"[a-z0-9-]{1,63}\.ec2\.archive\.ubuntu\.com",host)):out["host"]=host
        out["approved_host"]=host in HOSTS
        # Match exactly the actual plain stock URI, no credentials/port/query/
        # fragment, percent encoding, extra domain, or alternate path.
        out["canonical_uri"]=bool(host and u.scheme in ("http","https") and uri==f"{u.scheme}://{host}/ubuntu/")
        out["exact_priority"]=attr==f"priority:{i}"
        return out,host if all(out[x] for x in ("approved_host","canonical_uri","exact_priority")) else None
    except ValueError:return out,None
def check_stock(sources,mirrors,cfg,diagnostic=False):
    rows=list(paragraphs(sources.splitlines(),comments=True));require(len(rows)==2,"unsupported Ubuntu stanza count");suites=set()
    for r in rows:
        require(set(r)=={"Types","URIs","Suites","Components","Signed-By"},"unsupported Ubuntu source fields")
        require(r["Types"]=="deb" and r["URIs"]=="mirror+file:/etc/apt/apt-mirrors.txt" and r["Signed-By"]==str(KEY) and words(r["Components"])==COMPONENTS,"unsupported Ubuntu source")
        s=words(r["Suites"]);require(s in ({"noble","noble-updates","noble-backports"},{"noble-security"}) and not suites&s,"unsupported Ubuntu suites");suites|=s
    require(suites==POCKETS,"Ubuntu pockets incomplete")
    rows=[x.split() for x in mirrors.splitlines() if x.strip() and not x.lstrip().startswith("#")]
    observed=[stock_mirror_row(row,i) for i,row in enumerate(rows[:12],1)]
    if diagnostic:emit("stock_mirror_observation",row_count=len(rows),rows=[x[0] for x in observed],mirror_sha256=sha(mirrors.encode()))
    require(len(rows)==3 and all(len(x)==2 for x in rows),"unsupported mirror layout")
    require(all(x[1] is not None for x in observed),"unknown mirror")
    require(rows[1]==["https://archive.ubuntu.com/ubuntu/","priority:2"] and rows[2]==["https://security.ubuntu.com/ubuntu/","priority:3"],"unknown stock fallback")
    check_policy(cfg)
    return frozenset(x[1] for x in observed)
def check_policy(cfg):
    bad={"acquire::allowinsecurerepositories","acquire::allowweakrepositories","acquire::allowdowngradetoinsecurerepositories","apt::get::allowunauthenticated"}
    good={"acquire::check-date","acquire::check-valid-until"}
    for l in cfg.splitlines():
        m=re.fullmatch(r'([^ ]+) "([^"]*)";',l)
        if not m:continue
        k,v=m.groups();k=k.lower();v=v.lower()
        if k in bad:require(v in ("false","no","0"),"unsafe APT authentication")
        if k in good:require(v in ("true","yes","1"),"unsafe freshness")
        if any(k.startswith(x+"::") for x in bad|good):raise Hold("unsupported scoped trust override")
# Colon record fields follow the documented GnuPG DETAILS format.  The stock
# public file is only a candidate source, never the independent trust anchor.
def primary_records(colon):
    require(isinstance(colon,str) and 0<len(colon)<=META_CAP,"unsupported key listing size")
    lines=colon.splitlines();require(len(lines)<=512,"unsupported key listing count")
    found={};seen=set();pending=None;sub=False
    statuses={"","o","i","d","r","e","-","q","n","m","f","u","w","s"}
    for l in lines:
        require(len(l)<=4096 and "\x00" not in l,"malformed key listing line")
        f=l.split(":");tag=f[0]
        if tag=="pub":
            require(pending is None and not sub and len(f)>11 and f[1] in statuses and re.fullmatch(r"[0-9A-F]{16}",f[4]) and (not f[6] or re.fullmatch(r"[1-9][0-9]{0,15}",f[6])) and re.fullmatch(r"[escartgESCARTG?D]*",f[11]),"malformed primary record")
            require(len(found)<64,"too many primary candidates")
            pending=(f[1],f[4],f[6],f[11]);sub=False
        elif tag=="sub":
            require(pending is None and not sub and found and len(f)>4 and re.fullmatch(r"[0-9A-F]{16}",f[4]),"malformed subkey record")
            sub=f[4]
        elif tag=="fpr":
            require(len(f)>9 and re.fullmatch(r"[0-9A-F]{40}",f[9]) and f[9] not in seen,"malformed/duplicate fingerprint")
            fp=f[9];seen.add(fp)
            if pending is not None:
                validity,kid,expires,caps=pending;require(fp.endswith(kid),"primary fingerprint/key ID mismatch")
                found[fp]=(validity,expires,caps);pending=None
            else:
                require(sub and fp.endswith(sub),"orphan/subkey fingerprint mismatch");sub=False
        else:
            # UID and related public metadata are deliberately not retained/logged.
            require(tag in {"tru","uid","uat","rvk","grp","fp2"} and ((pending is None and not sub) or tag in {"rvk","grp","fp2"}),"unsupported/malformed nonpublic key record")
    require(pending is None and not sub and found,"missing primary/subkey fingerprint")
    return found
def select_keys(records,strict=False,now=None):
    now=time.time() if now is None else now
    require(records and (not strict or set(records)<=KEYS),"unapproved primary key")
    selected=tuple(sorted(set(records)&KEYS));require(selected,"no independently approved archive key")
    for fp in selected:
        validity,expires,caps=records[fp]
        # Local WoT trust is not the trust anchor; exact official fingerprints
        # are. Explicit invalid/disabled/revoked/expired/unsupported states fail.
        require(validity in {"o","-","q","m","f","u"} and (not expires or int(expires)>now) and "D" not in caps and "s" in caps and "S" in caps,"invalid/expired/disabled approved primary key")
    return selected
def key_fprs(colon):
    # FINAL exported verification ring is always strict: unknown keys forbidden.
    return select_keys(primary_records(colon),strict=True)
def sig_status(text):
    bad={"BADSIG","ERRSIG","EXPSIG","EXPKEYSIG","REVKEYSIG","KEYEXPIRED","SIGEXPIRED","KEYREVOKED","NO_PUBKEY","NODATA","FAILURE","ERROR"}
    valid=[]
    for l in text.splitlines():
        if not l.startswith("[GNUPG:] "):continue
        f=l[9:].split();require(f and f[0] not in bad,"bad/expired/revoked signature")
        if f[0]=="VALIDSIG":
            require(len(f) in (10,11) and f[1] in KEYS and re.fullmatch(r"\d{4}-\d{2}-\d{2}",f[2]) and all(v.isdigit() for v in f[3:8]) and int(f[3])>0 and f[8] in ("8","9","10") and f[9]=="01" and (len(f)==10 or f[10]==f[1]),"unapproved/weak/malformed Release signature")
            valid.append(f[1])
    require(valid,"missing valid signature");return tuple(sorted(set(valid)))
def timestamp(v):
    t=email.utils.parsedate_to_datetime(v);require(t.tzinfo is not None,"Release timezone missing");return t.timestamp()
def release_sha256(value,pocket,key,diagnostic=False):
    # Only the exact uncompressed Packages path can authorize an index. Other
    # signed entries are bounded metadata strings only, never used as paths.
    # Ubuntu's official Noble DEP-11 archive lists HiDPI @2.tar.gz files.
    # V6 actual independently authenticated Release also listed the
    # uncompressed main/dep11/icons-128x128@2.tar metadata counterpart.
    hidpi=re.compile(r"(?:main|universe|restricted|multiverse)/dep11/icons-(?:48x48|64x64|128x128)@2\.tar(?:\.gz)?\Z")
    lines=value.splitlines();require(len(lines)<=8192,"too many signed checksums")
    seen=set();selected=None
    for l in lines:
        if not l.strip():continue
        f=l.split();path=f[2] if len(f)>=3 else ""
        safe=bool(path and len(path)<=1024 and all(x not in ("",".","..") for x in path.split("/")))
        digest_ok=len(f)==3 and bool(HEX.fullmatch(f[0]))
        size_ok=len(f)==3 and bool(re.fullmatch(r"[0-9]{1,20}",f[1])) and int(f[1])<=2**64-1
        path_ok=safe and bool(re.fullmatch(r"[A-Za-z0-9+._/-]+",path) or hidpi.fullmatch(path))
        if not (digest_ok and size_ok and path_ok) or path in seen:
            if diagnostic:
                # Already independently signed public metadata only. No raw line,
                # URL, UID, control characters, arbitrary data, or file contents.
                public_path=path if safe and len(path)<=240 and re.fullmatch(r"[A-Za-z0-9+._@~/-]+",path) else "<unsupported>"
                emit("signed_sha256_record_hold",pocket=pocket,target=key,fields=len(f),digest_ok=digest_ok,size_ok=size_ok,path_ok=path_ok,duplicate=path in seen,path=public_path,path_length=len(path),path_sha256=sha(path.encode()),unsupported_chars=sorted({ord(x) for x in path if not re.fullmatch(r"[A-Za-z0-9+._/-]",x)})[:12])
            raise Hold("duplicate signed index" if path in seen else "malformed signed SHA256 record")
        seen.add(path)
        if path==key:selected=(int(f[1]),f[0])
    require(selected is not None and 0<=selected[0]<=INDEX_CAP,"missing/beyond bound signed uncompressed Packages")
    return selected
def release_index(text,pocket,component,arch,now,diagnostic=False):
    r=one_control(text)
    require(pocket in POCKETS and component in COMPONENTS and arch in ARCHS,"unsupported exact signed index target")
    require(r.get("Origin")==r.get("Label")=="Ubuntu" and r.get("Suite")==pocket and r.get("Codename")=="noble","wrong signed Release identity")
    require(component in words(r.get("Components","")) and arch in words(r.get("Architectures","")),"wrong signed component/arch")
    require("Date" in r and timestamp(r["Date"])<=now+10,"future Release date")
    if "Valid-Until" in r:require(now<timestamp(r["Valid-Until"]),"expired Release")
    # Missing Valid-Until is not an invented expiry: require current successful stock update and date policy.
    return release_sha256(r.get("SHA256",""),pocket,f"{component}/binary-{arch}/Packages",diagnostic)
def parse_sim(text):
    plan={}
    for l in text.splitlines():
        if l.startswith(("Remv ","Purg ")):raise Hold("solver removal/purge unsupported")
        if not l.startswith("Inst "):continue
        m=re.fullmatch(r"Inst ([a-z0-9+.-]+(?::[a-z0-9-]+)?)(?: \[([^\]]+)\])? \((\S+) .+ \[([a-z0-9-]+)\]\)(?: \[.*\])?",l)
        require(m is not None,"unsupported APT Inst syntax")
        package,old,ver,arch=m.groups();a=package.split(":")
        require(len(a) in (1,2) and (len(a)==1 or a[1]==arch),"solver arch mismatch")
        name=a[0];dest=archive_name(name,ver,arch);k=(name,arch);require(k not in plan,"duplicate solver item")
        plan[k]={"package":name,"arch":arch,"version":ver,"old_version":old,"filename":dest}
    require(plan,"empty solver");return plan
def parse_uris(text,plan,stock_hosts):
    require(stock_hosts and set(stock_hosts)<=HOSTS,"unapproved stock host set")
    names={x["filename"] for x in plan.values()};require(len(names)==len(plan),"duplicate solver filename")
    rows={}
    for l in text.splitlines():
        if not l.startswith("'"):continue
        m=re.fullmatch(r"'([^']+)' ([^ ]+) ([0-9]+)(?: ([^ ]+))?",l);require(m is not None,"unsupported print-uris")
        uri,name,n,reported=m.groups();require(name in names and name not in rows and 0<int(n)<=CAP,"unexpected/duplicate/oversized acquisition")
        u=urlsplit(uri);require(u.username is None and u.password is None and u.port is None and "?" not in uri and "#" not in uri,"unsafe acquisition URI")
        if u.scheme=="mirror+file":require(not u.netloc and u.path.startswith("/etc/apt/apt-mirrors.txt/"),"unknown mirror list URI")
        else:require(u.scheme in ("http","https") and u.hostname in stock_hosts and u.netloc==u.hostname,"unapproved acquisition host")
        p=unquote(u.path,errors="strict");require(p.count("/pool/")==1,"unknown acquisition pool")
        rows[name]={"filename":name,"path":pool("pool/"+p.split("/pool/",1)[1]),"size":int(n)}
        # Printed APT hash is not trust authority.
    require(set(rows)==names and sum(x["size"] for x in rows.values())<=CAP and len({x["path"] for x in rows.values()})==len(rows),"incomplete/duplicate-path/oversized acquisition")
    return rows
def package_record(r):
    name,ver,arch=(r.get(x,"") for x in ("Package","Version","Architecture"));filename=archive_name(name,ver,arch)
    size=r.get("Size","");h=r.get("SHA256","");require(size.isdigit() and 0<int(size)<=CAP and HEX.fullmatch(h),"invalid strong package integrity")
    return {"package":name,"version":ver,"arch":arch,"filename":filename,"path":pool(r.get("Filename","")),"size":int(size),"sha256":h}
def merge(rows,r):
    n=r["filename"];require(n not in rows or rows[n]==r,"conflicting signed duplicate");rows[n]=r
def public_package_record(r,where):
    # Only already validated public signed record fields; bound path receipt.
    return {"package":r["package"],"version":r["version"],"arch":r["arch"],"Filename":r["path"] if len(r["path"])<=512 else "<oversized>","Filename_sha256":sha(r["path"].encode()),"Size":r["size"],"SHA256":r["sha256"],"pocket":where[0],"component":where[1],"index_arch":where[2]}
def merge_candidate(candidates,r,where,u,audit=None):
    # Debian repository format defines Filename relative to repository base.
    # APT's actual exact planned URI path, not archive basename or pocket
    # order, selects the record. Every candidate is already independently
    # authenticated. Distinct pool paths are never substituted for each other.
    n=r["filename"];require(archive_name(r["package"],r["version"],r["arch"])==n and u and u["filename"]==n and where[0] in POCKETS and where[1] in COMPONENTS and where[2] in ARCHS,"unexpected signed candidate context")
    pool(r["path"]);pool(u["path"])
    require(HEX.fullmatch(r["sha256"]) and 0<r["size"]<=CAP and 0<u["size"]<=CAP,"invalid signed candidate integrity")
    # Same repository path cannot name a different archive identity either.
    for prior_name,prior_bucket in candidates.items():
        if prior_name!=n and r["path"] in prior_bucket:
            if audit is not None:emit("signed_same_path_identity_conflict",prior=public_package_record(*prior_bucket[r["path"]]),incoming=public_package_record(r,where),acquired_path=r["path"]==u["path"])
            raise Hold("conflicting signed path identity")
    bucket=candidates.setdefault(n,{})
    prior=bucket.get(r["path"])
    if prior is not None:
        if prior[0]!=r:
            if audit is not None:emit("signed_same_path_conflict",prior=public_package_record(*prior),incoming=public_package_record(r,where),acquired_path=r["path"]==u["path"])
            raise Hold("conflicting signed duplicate")
        return
    require(len(bucket)<8,"too many distinct signed candidate paths")
    if r["path"]==u["path"] and r["size"]!=u["size"]:
        if audit is not None:emit("signed_acquisition_size_conflict",candidate=public_package_record(r,where),solver_size=u["size"])
        raise Hold("signed record differs from solver/acquisition")
    bucket[r["path"]]=(r,where)
    if r["path"]!=u["path"] and audit is not None and audit[0]<16:
        emit("signed_alternate_path_not_selected",candidate=public_package_record(r,where),acquired_path=u["path"] if len(u["path"])<=512 else "<oversized>",acquired_path_sha256=sha(u["path"].encode()),solver_size=u["size"])
        audit[0]+=1
def select_candidate_records(candidates,uris,diagnostic=False):
    # Missing exact acquired path is HOLD even with other matching identities.
    # Same-path contradictory bytes have already failed above, including
    # records from other signed pockets. The original final bind is unchanged.
    require(set(candidates)<=set(uris),"unexpected signed candidate identity")
    records={}
    for n,u in uris.items():
        bucket=candidates.get(n,{})
        chosen=bucket.get(u["path"])
        if chosen is None:
            if diagnostic:emit("signed_acquisition_path_missing",filename=n,acquired_path=u["path"] if len(u["path"])<=512 else "<oversized>",acquired_path_sha256=sha(u["path"].encode()),solver_size=u["size"],alternates=[public_package_record(*x) for x in bucket.values()])
            raise Hold("missing signed selected record")
        r=chosen[0];require(r["filename"]==n and r["path"]==u["path"] and r["size"]==u["size"],"signed record differs from solver/acquisition");merge(records,r)
    return records
def bind(plan,uris,records):
    out=[]
    for x in plan.values():
        n=x["filename"];r=records.get(n);u=uris.get(n);require(r and u,"missing signed selected record")
        require(all(r[k]==x[k] for k in ("package","arch","version","filename")) and all(r[k]==u[k] for k in ("path","size","filename")),"signed record differs from solver/acquisition")
        out.append(dict(r,old_version=x["old_version"]))
    require(len(out)==len(plan) and sum(x["size"] for x in out)<=CAP,"plan bound");return sorted(out,key=lambda x:x["filename"])
def bytes_ok(row,b):
    require(type(b) is bytes and len(b)==row["size"] and sha(b)==row["sha256"],"archive size/digest mismatch")
def names_ok(names,rows):
    require(len(names)==len(set(names)) and all(TOKEN.fullmatch(n) and n.endswith(".deb") for n in names) and set(names)=={r["filename"] for r in rows},"unsafe/extra/missing/duplicate archives")
def index_ok(actual,expected):
    require(actual==expected,"Packages bytes do not match signed Release")
def inventory(text):
    out={}
    for l in text.splitlines():
        f=l.split("\t");require(len(f)==4,"unexpected dpkg inventory")
        name,ver,status,arch=f
        if status.strip()!="ii":continue
        name=name.split(":")[0];require(PKG.fullmatch(name) and VER.fullmatch(ver) and re.fullmatch(r"[a-z0-9-]+",arch),"invalid installed package")
        k=(name,arch);require(k not in out,"duplicate installed identity");out[k]=ver
    return out
def parity(before,after,rows):
    expected=before.copy()
    for r in rows:expected[(r["package"],r["arch"])]=r["version"]
    require(expected==after,"dpkg delta differs from authenticated plan")

def adapt_groups(raws):
    require(set(raws)==set(GROUP_PINS),"unknown exact dependency groups")
    arrays={}
    for name,(digest,count,duplicates) in GROUP_PINS.items():
        raw=raws[name]
        require(isinstance(raw,str) and sha(raw.encode())==digest,"unexpected pinned raw dependency group")
        v=strict_json(raw)
        require(isinstance(v,list) and len(v)==count and all(isinstance(x,str) and PKG.fullmatch(x) for x in v),"unsupported literal dependency array")
        positions={}
        for i,x in enumerate(v):positions.setdefault(x,[]).append(i)
        require({x:i for x,i in positions.items() if len(i)>1}==duplicates,"unexpected literal dependency duplicate")
        arrays[name]=v
    # Match installed native source exactly: ordered Set over selected webkit + tools.
    # Accept only the proved upstream libicu74 repeated positions plus actual exact
    # cross-group overlap; never permit arbitrary duplicate or unsupported token.
    require(set(arrays["webkit"])&set(arrays["tools"])=={"libfontconfig1","libfreetype6"},"unexpected cross-group overlap")
    request=list(dict.fromkeys(arrays["webkit"]+arrays["tools"]))
    require(len(request)==61 and sha(canonical(request))==REQUEST_SHA,"unexpected exact ordered native request")
    return request
def extract_pw(bundle,browsers,version,proof):
    require(version==VERSION and proof.get("version")==VERSION and proof.get("bundle_sha256")==sha(bundle.encode())==BUNDLE_SHA,"wrong pinned package or source witness")
    require(proof.get("names")==["webkit","ffmpeg"] and proof.get("groups")==["webkit","tools"],"unexpected actual WebKit dependency groups")
    rows=[x for x in browsers.get("browsers",[]) if x.get("name")=="webkit"]
    require(len(rows)==1 and rows[0].get("revision")==REV and rows[0].get("browserVersion")==WEBKIT and "ubuntu24.04-x64" not in rows[0].get("revisionOverrides",{}),"wrong/overridden WebKit descriptor")
    tag='"ubuntu24.04-x64": {'
    require(bundle.count(tag)==1,"unsupported source dependency table")
    block=bundle.split(tag,1)[1].split("lib2package:",1)[0];raws={}
    for name in ("webkit","tools"):
        a=re.findall(r"\b"+name+r":\s*(\[[\s\S]*?\])",block)
        require(len(a)==1,"ambiguous dependency group");raws[name]=a[0]
    request=adapt_groups(raws)
    marker="async function installDependenciesLinux(targets, dryRun) {"
    require(bundle.count(marker)==1,"unsupported native dependency function")
    fn=bundle.split(marker,1)[1].split("async function reportMissingDependenciesLinux",1)[0]
    for exact in ('const libraries = [];','const platform = hostPlatform;','for (const target of targets) {','const info = deps[platform];','libraries.push(...info[target]);','const uniqueLibraries = Array.from(new Set(libraries));','"apt-get update"','"apt-get",','"install",','"-y",','"--no-install-recommends",','...uniqueLibraries','await transformCommandsForRoot('):
        require(fn.count(exact)==1,"unsupported actual dependency install shape")
    reg=proof.get("installDepsSource","")
    for exact in ('this._dedupe(executablesToInstallDeps)','targets.add(executable._dependencyGroup)','targets.add("tools")','installDependenciesLinux(targets, dryRun)'):
        require(reg.count(exact)==1,"unsupported actual registry target selection")
    # Independently read complete known-good native and registry function shapes from
    # installed 1.62.1. Only proceed on exact understood body parity of installed 1.64.1.
    # A new body is an observation/HOLD, never guessed equivalent. Strip indentation
    # but preserve internal string spaces, order, all statements and line boundaries.
    shape=lambda x:sha("\n".join(z.strip() for z in x.strip().splitlines()).encode())
    native_shape=shape(fn);registry_shape=shape(reg)
    rm=re.findall(r"resolveBrowsers\(aliases2, options\) \{[\s\S]*?\n      \}",bundle)
    require(len(rm)==1 and shape(rm[0])==RESOLVER_SHA,"unexpected complete observed resolver source")
    emit("pw_function_shape",native_sha256=native_shape,registry_sha256=registry_shape,resolver_sha256=shape(rm[0]))
    require(native_shape=="4370b7c618ec3650e11fa4e2ad4980b609ab568d382abcffd71d2ad149d34e9d" and registry_shape=="fd5472e7763659ad32604f37080fac7817a1d9af2a242f51713966d404144567","unknown complete native dependency function shape")
    # Proof is observation of actual pinned package; no dry-run-as-command, eval or installer interception.
    return request
def run(argv,timeout=60,output=None,output_cap=None):
    env={"PATH":"/usr/sbin:/usr/bin:/sbin:/bin","LC_ALL":"C","DEBIAN_FRONTEND":"noninteractive","HOME":"/root"}
    t=time.monotonic()
    def bounded_output():resource.setrlimit(resource.RLIMIT_FSIZE,(output_cap,output_cap))
    p=subprocess.run(argv,stdin=subprocess.DEVNULL,stdout=output if output is not None else subprocess.PIPE,stderr=subprocess.PIPE,env=env,timeout=timeout,check=False,preexec_fn=bounded_output if output_cap is not None else None)
    sec=round(time.monotonic()-t,3)
    require(p.returncode==0,"failed tool "+Path(argv[0]).name+" rc="+str(p.returncode))
    return p.stdout.decode("utf-8","strict") if output is None else "",p.stderr.decode("utf-8","strict"),sec
def installed():
    fmt=r"${binary:Package}\t${Version}\t${db:Status-Abbrev}\t${Architecture}\n"
    return inventory(run([DPKG,"-W","-f="+fmt])[0])
def apt_args(request,stage=None,flags=()):
    args=[APT,*flags,"install","-y","--no-install-recommends"]
    if stage is not None:args+=["-o","Dir::Cache::archives="+str(stage)]
    return args+request
def stage_mode_ok(mode,uid,owners=(0,)):
    return stat.S_ISDIR(mode) and uid in owners and not mode&0o022
def lock_mode_ok(mode,uid,nlink):
    return stat.S_ISREG(mode) and uid==0 and nlink==1 and not mode&0o022
def safe_stage(path,owners=(0,)):
    s=path.lstat();require(stage_mode_ok(s.st_mode,s.st_uid,owners) and not path.is_symlink(),"unsafe APT staging directory")
def stage(root,name):
    safe_stage(root);p=root/name;p.mkdir(mode=0o755);safe_stage(p);return p
def solve(request,empty,stock_hosts):
    p=parse_sim(run(apt_args(request,flags=("-s",)))[0])
    return p,parse_uris(run(apt_args(request,empty,flags=("--print-uris","--download-only")))[0],p,stock_hosts)
def verify_files(directory,rows,warm=None):
    safe_stage(directory);apt_uid=pwd.getpwnam("_apt").pw_uid;require(apt_uid>0,"missing ordinary apt sandbox identity")
    if warm is not None:safe_stage(warm)
    known={r["filename"]:r for r in rows};files=[]
    for p in directory.iterdir():
        if p.name=="partial":
            safe_stage(p,(0,apt_uid));require(not any(p.iterdir()),"nonempty APT partial");continue
        if p.name=="lock":
            s=p.lstat();require(lock_mode_ok(s.st_mode,s.st_uid,s.st_nlink),"unsafe APT lock");continue
        files.append(p.name)
    names_ok(files,rows)
    for name in sorted(files):
        r=known[name];p=directory/name
        b=read_regular(p,r["size"],root=warm is None,owners=(0,) if warm is None else (0,apt_uid));bytes_ok(r,b)
        if warm is not None:
            dest=warm/name;fd=os.open(dest,os.O_WRONLY|os.O_CREAT|os.O_EXCL|os.O_NOFOLLOW|os.O_CLOEXEC,0o644)
            with os.fdopen(fd,"wb") as f:f.write(b)
            bytes_ok(r,read_regular(dest,r["size"]));p=dest
        # Hash before parsing archive metadata; never unpack/install preflight bytes.
        out=one_control(run(["/usr/bin/dpkg-deb","-f",str(p),"Package","Version","Architecture"])[0])
        require(tuple(out.get(k) for k in ("Package","Version","Architecture"))==(r["package"],r["version"],r["arch"]),"verified archive internal identity mismatch")
# Experimental cross-job cache: public .deb payload only, never a trust source.
CACHE_NAME="koc-webkit-apt-payload-v9"
CACHE_RECEIPT=CACHE_NAME+".receipt.json"
CACHE_PAYLOAD_CAP=448*1024*1024
CACHE_FILE_CAP=1024
CACHE_SCHEMA="koc-webkit-apt-v9"
def cache_rows_ok(rows,digest):
    require(type(rows) is list and 0<len(rows)<=CACHE_FILE_CAP and sha(canonical(rows))==digest,"cache plan identity/count mismatch")
    seen=set();total=0
    for r in rows:
        require(set(r)=={"package","version","arch","filename","path","size","sha256","old_version"} and archive_name(r["package"],r["version"],r["arch"])==r["filename"] and HEX.fullmatch(r["sha256"]) and type(r["size"]) is int and 0<r["size"]<=CAP and (r["old_version"] is None or VER.fullmatch(r["old_version"])),"invalid cache plan row")
        pool(r["path"]);require(r["filename"] not in seen,"duplicate cache plan name");seen.add(r["filename"]);total+=r["size"]
    require(rows==sorted(rows,key=lambda r:r["filename"]) and len({r["path"] for r in rows})==len(rows) and total<=CACHE_PAYLOAD_CAP,"noncanonical/duplicate-path/oversized cache plan")
    return total
def cache_key(context):
    expected={"schema","run_id","attempt","image","os","arch","apt","dpkg","bundle","browsers","request","revision","engine","verifier","plan"}
    require(set(context)==expected and context["schema"]==CACHE_SCHEMA and re.fullmatch(r"[1-9][0-9]{0,19}",context["run_id"]) and context["attempt"]=="1","unapproved cache run identity")
    require(context["image"]=="20261129.29.1" and context["os"]=="ubuntu-24.04-noble" and context["arch"]=="amd64" and VER.fullmatch(context["apt"]) and VER.fullmatch(context["dpkg"]) and context["bundle"]==BUNDLE_SHA and context["browsers"]==BROWSERS_SHA and context["request"]==REQUEST_SHA and context["revision"]==REV and context["engine"]==WEBKIT and HEX.fullmatch(context["verifier"]) and HEX.fullmatch(context["plan"]),"unapproved cache toolchain")
    return CACHE_SCHEMA+"-"+context["run_id"]+"-"+context["attempt"]+"-"+sha(canonical(context))
def cache_context(rows,digest,image,original,config):
    cache_rows_ok(rows,digest)
    return {"schema":CACHE_SCHEMA,"run_id":config["run_id"],"attempt":config["attempt"],"image":image,"os":"ubuntu-24.04-noble","arch":"amd64","apt":original.get(("apt","amd64"),""),"dpkg":original.get(("dpkg","amd64"),""),"bundle":BUNDLE_SHA,"browsers":BROWSERS_SHA,"request":REQUEST_SHA,"revision":REV,"engine":WEBKIT,"verifier":sha(Path(__file__).read_bytes()),"plan":digest}
def cache_dir_open(config):
    temp=config["runner_temp"];uid=config["uid"]
    require(type(uid) is int and uid>0 and pwd.getpwuid(uid).pw_uid==uid and isinstance(temp,Path) and temp.is_absolute() and temp.resolve(strict=True)==temp,"unsafe cache temp identity")
    s=temp.lstat();require(stage_mode_ok(s.st_mode,s.st_uid,(uid,)),"unsafe cache temp parent")
    path=temp/CACHE_NAME
    fd=os.open(path,os.O_RDONLY|os.O_DIRECTORY|os.O_NOFOLLOW|os.O_CLOEXEC)
    try:
        st=os.fstat(fd);require(stage_mode_ok(st.st_mode,st.st_uid,(uid,)),"unsafe cache payload directory")
        return fd,temp/CACHE_RECEIPT
    except BaseException:os.close(fd);raise
def cache_file_mode(mode,uid,nlink,size,expected_uid,cap):
    return regular(mode,uid,nlink,size,cap,root=False,owners=(expected_uid,)) and stat.S_IMODE(mode) in (0o400,0o440,0o444,0o600,0o640,0o644)
def cache_read_at(fd,r,uid):
    name=r["filename"];require(TOKEN.fullmatch(name) and name.endswith(".deb"),"unsafe cache file name")
    f=os.open(name,os.O_RDONLY|os.O_NOFOLLOW|os.O_CLOEXEC|os.O_NONBLOCK,dir_fd=fd)
    with os.fdopen(f,"rb") as stream:
        s=os.fstat(stream.fileno());require(cache_file_mode(s.st_mode,s.st_uid,s.st_nlink,s.st_size,uid,r["size"]),"unsafe restored cache file")
        data=stream.read(r["size"]+1);e=os.fstat(stream.fileno())
        require((s.st_dev,s.st_ino,s.st_size,s.st_mtime_ns,s.st_ctime_ns,s.st_mode,s.st_uid)==(e.st_dev,e.st_ino,e.st_size,e.st_mtime_ns,e.st_ctime_ns,e.st_mode,e.st_uid),"cache file changed while read")
        bytes_ok(r,data);return data
def cache_payload_verify(fd,rows,uid,warm=None):
    names=os.listdir(fd);names_ok(names,rows)
    if warm is not None:safe_stage(warm);require(not any(warm.iterdir()),"nonempty cache install stage")
    for r in rows:
        data=cache_read_at(fd,r,uid)
        if warm is not None:
            dest=warm/r["filename"];f=os.open(dest,os.O_WRONLY|os.O_CREAT|os.O_EXCL|os.O_NOFOLLOW|os.O_CLOEXEC,0o644)
            with os.fdopen(f,"wb") as stream:stream.write(data)
            bytes_ok(r,read_regular(dest,r["size"]))
    require(set(os.listdir(fd))==set(names),"cache payload layout changed")
    if warm is not None:verify_files(warm,rows)
def seed_payload(rows,context,config,warm):
    key=cache_key(context);size=cache_rows_ok(rows,context["plan"])
    fd,receipt=cache_dir_open(config);uid=config["uid"];gid=pwd.getpwuid(uid).pw_gid
    try:
        require(not os.listdir(fd),"seed payload directory not empty")
        for r in rows:
            data=read_regular(warm/r["filename"],r["size"]);bytes_ok(r,data)
            f=os.open(r["filename"],os.O_WRONLY|os.O_CREAT|os.O_EXCL|os.O_NOFOLLOW|os.O_CLOEXEC,0o644,dir_fd=fd)
            with os.fdopen(f,"wb") as stream:
                stream.write(data);stream.flush();os.fchown(stream.fileno(),uid,gid);os.fchmod(stream.fileno(),0o644)
        cache_payload_verify(fd,rows,uid)
    finally:os.close(fd)
    # Root-owned local receipt outside the cache path, only for final seed
    # byte recheck after install/smoke. Never transported to the fresh runner.
    data=canonical({"context":context,"rows":rows,"key":key})
    f=os.open(receipt,os.O_WRONLY|os.O_CREAT|os.O_EXCL|os.O_NOFOLLOW|os.O_CLOEXEC,0o600)
    with os.fdopen(f,"wb") as stream:stream.write(data)
    emit("cache_seed_payload_prepared",key=key,plan_sha256=context["plan"],bytes=size,count=len(rows),cache_write=False)
def verify_seed(config):
    require(os.geteuid()==0,"cache seed verification requires root")
    fd,receipt=cache_dir_open(config)
    try:
        r=strict_json(read_regular(receipt,META_CAP));require(set(r)=={"context","rows","key"},"unexpected seed receipt")
        c=r["context"];key=cache_key(c);size=cache_rows_ok(r["rows"],c["plan"])
        require(r["key"]==key and c["run_id"]==config["run_id"] and c["attempt"]==config["attempt"] and c["verifier"]==sha(Path(__file__).read_bytes()),"seed receipt context drift")
        cache_payload_verify(fd,r["rows"],config["uid"])
    finally:os.close(fd)
    emit("CACHE_SEED_READY",key=key,plan_sha256=c["plan"],bytes=size,count=len(r["rows"]),cache_write=False)
def tampered_release_rejected(raw,private,home,ring):
    require(raw.count(b"Origin: Ubuntu")==1,"no unique signed Release origin for negative control")
    bad=private/"negative-inrelease";bad.write_bytes(raw.replace(b"Origin: Ubuntu",b"Origin: Xbuntu",1))
    clear=private/"negative-cleartext"
    argv=["/usr/bin/gpgv","--homedir",str(home),"--keyring",str(ring),"--status-fd","1","--output",str(clear),str(bad)]
    p=subprocess.run(argv,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,env={"PATH":"/usr/bin:/bin","LC_ALL":"C","HOME":"/root"},timeout=60,check=False)
    require(p.returncode!=0 and b"[GNUPG:] VALIDSIG " not in p.stdout,"tampered Release unexpectedly authenticated")
    # Neither output nor modified metadata enters the real plan.
    emit("actual_negative_tampered_release_rejected")
def index_binding(r):
    require(r.get("Identifier")=="Packages" and r.get("Origin")==r.get("Label")=="Ubuntu" and r.get("Trusted")=="yes" and r.get("Codename")=="noble","untrusted/unsupported stock index mapping")
    pocket,component,arch=(r.get(x) for x in ("Suite","Component","Architecture"))
    require(pocket in POCKETS and component in COMPONENTS and arch in ARCHS and r.get("MetaKey")==f"{component}/binary-{arch}/Packages","unsupported APT target")
    path=Path(r.get("Filename",""));require(path.parent==LISTS and path.name,"unsupported APT lists path")
    pat=r"(.+)_"+re.escape(component)+r"_binary-"+re.escape(arch)+r"_Packages(?:\.(?:lz4|gz|xz|zst))?"
    m=re.fullmatch(pat,path.name);require(m is not None and m[1].endswith("_dists_"+pocket),"unsupported index/Release pairing")
    inrelease=LISTS/(m[1]+"_InRelease")
    # A detached Release.gpg is intentionally unsupported here, not assumed equivalent.
    return pocket,component,arch,path,inrelease
def actual(pw,proofpath,image,cache=None):
    require(os.geteuid()==0 and re.fullmatch(r"[0-9.]{8,40}",image),"not explicit root Ubuntu image probe")
    osr=Path("/etc/os-release").read_text()
    require(all(x in osr.splitlines() for x in ('ID=ubuntu','VERSION_ID="24.04"','VERSION_CODENAME=noble')),"unsupported runner OS")
    require(run(["/usr/bin/dpkg","--print-architecture"])[0].strip()=="amd64","unsupported architecture")
    pkg=strict_json(read_regular(pw/"package.json",META_CAP,False));bundle=read_regular(pw/"lib/coreBundle.js",32*1024*1024,False)
    browsers=read_regular(pw/"browsers.json",META_CAP,False);proof=strict_json(read_regular(proofpath,META_CAP,False))
    require(set(proof)=={"version","bundle_sha256","names","groups","installDepsSource"},"unsupported registry receipt fields")
    emit("pw_input",version=VERSION if pkg.get("version")==VERSION else "<unsupported>",bundle_sha256=sha(bundle),browsers_sha256=sha(browsers))
    require(sha(bundle)==BUNDLE_SHA and sha(browsers)==BROWSERS_SHA,"actual installed package bytes differ from exact observed source")
    request=extract_pw(bundle.decode(),strict_json(browsers),pkg.get("version"),proof)
    emit("pw_source",version=VERSION,webkit_revision=REV,webkit_version=WEBKIT,image=image,bundle_sha256=sha(bundle),browsers_sha256=sha(browsers),request_sha256=sha(canonical(request)),request=request)
    sr=read_regular(STOCK,META_CAP);mir=read_regular(MIRRORS,META_CAP);rawkey=read_regular(KEY,META_CAP,allow_writable=True)
    cfg=run(["/usr/bin/apt-config","dump"])[0];stock_hosts=check_stock(sr.decode(),mir.decode(),cfg,diagnostic=True)
    status_path=Path("/var/lib/dpkg/status");status_before=read_regular(status_path,META_CAP,hash_only=True);original=installed()
    emit("stock",source_sha256=sha(sr),mirror_sha256=sha(mir),keyring_candidate_sha256=sha(rawkey),keyring_mode=oct(stat.S_IMODE(KEY.lstat().st_mode)),policy_sha256=sha(cfg.encode()),apt_version=run([APT,"--version"])[0].splitlines()[0],dpkg_inventory_sha256=sha(canonical(sorted((k[0],k[1],v) for k,v in original.items()))))
    with tempfile.TemporaryDirectory(prefix="koc-webkit-probe-",dir="/var/tmp") as td:
        root=Path(td);root.chmod(0o711);private=root/"private";private.mkdir(mode=0o700);home=private/"gpg";home.mkdir(mode=0o700)
        # Untrusted candidate import is isolated from the EMPTY gpgv verification
        # home.  No stock keyring/config mutation or trust promotion.
        candidate_home=private/"gpg-candidate";candidate_home.mkdir(mode=0o700)
        candidate=private/"stock-public-key-copy.gpg";candidate.write_bytes(rawkey);candidate.chmod(0o600)
        gpg=["/usr/bin/gpg","--no-options","--batch","--no-tty","--homedir",str(candidate_home)]
        candidates=primary_records(run([*gpg,"--with-colons","--with-fingerprint","--with-fingerprint","--show-keys",str(candidate)])[0])
        emit("public_key_candidates",candidate_count=len(candidates),keys=[{"fingerprint":fp,"validity":v[0],"expires":v[1] or None,"capabilities":v[2],"independently_approved":fp in KEYS} for fp,v in sorted(candidates.items())])
        fprs=select_keys(candidates)
        run([*gpg,"--import",str(candidate)])
        ring=private/"approved-archive-public.gpg"
        # Only complete independently allowlisted fingerprints become arguments,
        # never names, short IDs, stock-supplied pattern values, or empty argv.
        with ring.open("xb") as f:run([*gpg,"--export",*fprs],output=f,output_cap=META_CAP)
        ring.chmod(0o600)
        verify_gpg=["/usr/bin/gpg","--no-options","--batch","--no-tty","--homedir",str(home)]
        require(key_fprs(run([*verify_gpg,"--with-colons","--with-fingerprint","--with-fingerprint","--show-keys",str(ring)])[0])==fprs,"filtered key set mismatch")
        emit("approved_public_ring",selected_fingerprints=fprs,filtered_key_sha256=sha(read_regular(ring,META_CAP)),candidate_only_unknowns=len(candidates)-len(fprs))
        # One stock update, with stricter probe-only error mode. No stale fallback.
        _,_,sec=run([APT,"-o","APT::Update::Error-Mode=any","update"],timeout=1800);emit("metadata_update",seconds=sec,stock_apt_retry_policy_inherited=True,probe_retry=False)
        require(read_regular(status_path,META_CAP,hash_only=True)==status_before,"dpkg changed before plan")
        plan,uris=solve(request,stage(root,"plan-empty"),stock_hosts)
        for k,row in plan.items():
            prev=original.get(k)
            require(prev==row["old_version"],"solver old-version witness differs from installed inventory")
            if prev is not None:run(["/usr/bin/dpkg","--compare-versions",row["version"],"ge",prev])
        targets=list(paragraphs(run([APT,"indextargets"])[0].splitlines()))
        candidates={};audit=[0];snapshots={};releases={};bindings=[];n=0;ids={(x["package"],x["version"],x["arch"]) for x in plan.values()}
        found={r["filename"] for r in plan.values()}
        for r in targets:
            if r.get("Identifier")!="Packages" or r.get("Origin")!="Ubuntu":continue
            pocket,component,arch,fn,release=index_binding(r)
            if release not in releases:
                raw=read_regular(release,META_CAP);signed=private/("inrelease-"+str(len(releases)));signed.write_bytes(raw)
                clear=private/("release-"+str(len(releases)))
                status,_,_=run(["/usr/bin/gpgv","--homedir",str(home),"--keyring",str(ring),"--status-fd","1","--output",str(clear),str(signed)])
                signers=sig_status(status);require(set(signers)<=set(fprs),"signature key not in independently filtered keyring")
                if not releases:tampered_release_rejected(raw,private,home,ring)
                releases[release]=(read_regular(clear,META_CAP).decode(),signers);snapshots[release]=(len(raw),sha(raw))
            text,signers=releases[release];expected=release_index(text,pocket,component,arch,time.time(),diagnostic=True);bindings.append((text,pocket,component,arch,expected))
            snapshots[fn]=read_regular(fn,INDEX_CAP,hash_only=True)
            decoded=private/("packages-"+str(n));n+=1
            # APT's transparent decompressor, writing a private temp file. A signed uncompressed size+SHA is required.
            with decoded.open("xb") as o:run([HELPER,"cat-file",str(fn)],output=o,output_cap=max(1,expected[0]),timeout=180)
            index_ok(read_regular(decoded,INDEX_CAP,hash_only=True,allow_empty=True),expected)
            with decoded.open(encoding="utf-8",errors="strict") as f:
                for row in paragraphs(f):
                    if (row.get("Package"),row.get("Version"),row.get("Architecture")) not in ids:continue
                    selected=package_record(row);require(selected["filename"] in found,"record not in solver");merge_candidate(candidates,selected,(pocket,component,arch),uris.get(selected["filename"]),audit)
            decoded.unlink();emit("verified_index",pocket=pocket,component=component,arch=arch,sha256=expected[1],size=expected[0],signers=signers)
        require(n and releases,"no independently authenticated Ubuntu indices")
        records=select_candidate_records(candidates,uris,diagnostic=True)
        rows=bind(plan,uris,records);digest=sha(canonical(rows))
        emit("signed_acquisition_selection",selected=len(records),distinct_candidate_paths=sum(len(x) for x in candidates.values()),alternate_path_receipts=audit[0])
        # Bind plan only to fresh independently authenticated records. Cache/plan never supplied by untrusted files.
        emit("authenticated_plan",count=len(rows),bytes=sum(r["size"] for r in rows),plan_sha256=digest,metadata_sha256=sha(canonical(sorted((p.name,*s) for p,s in snapshots.items()))),filtered_key_sha256=sha(read_regular(ring,META_CAP)),key_fingerprints=fprs)
        def no_drift():
            require(read_regular(status_path,META_CAP,hash_only=True)==status_before,"dpkg status drift")
            require(read_regular(STOCK,META_CAP)==sr and read_regular(MIRRORS,META_CAP)==mir and read_regular(KEY,META_CAP,allow_writable=True)==rawkey and run(["/usr/bin/apt-config","dump"])[0]==cfg,"APT trust/config drift")
            require(all(read_regular(p,INDEX_CAP,hash_only=True)==s for p,s in snapshots.items()),"signed metadata/index drift")
            require(all(release_index(text,pocket,component,arch,time.time())==expected for text,pocket,component,arch,expected in bindings),"signed metadata expired before installation")
        no_drift();warm=stage(root,"warm")
        context=cache_context(rows,digest,image,original,cache) if cache is not None else None
        if cache is not None and cache["phase"]=="restore":
            key=cache_key(context)
            require(key==cache["expected_key"],"fresh authenticated plan/toolchain differs from saved exact cache key")
            # Restore-only job has no cold acquisition branch or cache write.
            # Quarantined unprivileged bytes remain untrusted until copied and
            # hashed into a fresh root-owned stage with exact dpkg identity.
            fd,_=cache_dir_open(cache);t=time.monotonic()
            try:cache_payload_verify(fd,rows,cache["uid"],warm)
            finally:os.close(fd)
            no_drift();emit("verified_fresh_runner_copy",seconds=round(time.monotonic()-t,3),key=key,plan_sha256=digest,bytes=sum(r["size"] for r in rows),count=len(rows),cold_payload_download=False)
        else:
            cold=stage(root,"cold")
            coldlog,_,sec=run(apt_args(request,cold,flags=("--download-only",)),timeout=3000)
            metrics=[l for l in coldlog.splitlines() if re.fullmatch(r"(?:Need to get|Fetched) [0-9., /KMGTBkmsin()]+(?: of archives\.)?",l)]
            emit("cold_acquisition",seconds=sec,verified_plan_bytes=sum(r["size"] for r in rows),native_transfer_summary=metrics[:4])
            no_drift();t=time.monotonic();verify_files(cold,rows,warm);verify_files(warm,rows)
            emit("verified_copy",seconds=round(time.monotonic()-t,3),plan_sha256=digest)
            if cache is not None:
                require(cache["phase"]=="seed","unsupported cache phase");seed_payload(rows,context,cache,warm)
        no_drift();p,u=solve(request,stage(root,"plan-empty-again"),stock_hosts)
        require(p==plan and u==uris,"native solver changed before install")
        no_drift();verify_files(warm,rows);no_drift()
        # Only actual dpkg transaction; native no-download, no --ignore-missing, no retry.
        log,_,sec=run(apt_args(request,warm,flags=("--no-download",)),timeout=900)
        require(not re.search(r"(?m)^Get:\d+",log),"unexpected package download")
        parity(original,installed(),rows)
        restored=cache is not None and cache["phase"]=="restore"
        emit("PASS_NO_DOWNLOAD_FRESH_RUNNER" if restored else "PASS_NO_DOWNLOAD_SAME_HOST",seconds=sec,plan_sha256=digest,count=len(rows),actual_install=True,apt_no_download=True,package_get_lines=0,fresh_runner_restore=restored,cache_write=False)

def self_test():
    pos=0;neg=0
    def yes(f):
        nonlocal pos
        f();pos+=1
    def no(f):
        nonlocal neg
        try:f()
        except (Hold,ValueError,TypeError,KeyError,AttributeError,UnicodeError,OverflowError):neg+=1;return
        raise AssertionError("invalid synthetic input accepted")
    fpr=sorted(KEYS)[0];sig="[GNUPG:] VALIDSIG "+fpr+" 2026-12-30 1760000000 0 4 0 1 10 01 "+fpr+"\n"
    yes(lambda:sig_status(sig));no(lambda:sig_status(""));no(lambda:sig_status(sig.replace(fpr,"F"*40)));no(lambda:sig_status(sig+"[GNUPG:] REVKEYSIG x\n"));no(lambda:sig_status(sig+"[GNUPG:] BADSIG x\n"));no(lambda:sig_status(sig+"[GNUPG:] EXPKEYSIG x\n"))
    for h in ("8","9"):yes(lambda h=h:sig_status(sig.replace(" 1 10 01 "," 1 "+h+" 01 ")))
    for h in ("1","2","11","99","bogus"):no(lambda h=h:sig_status(sig.replace(" 1 10 01 "," 1 "+h+" 01 ")))
    no(lambda:sig_status("[GNUPG:] VALIDSIG "+fpr+"\n"));no(lambda:sig_status(sig.replace(" 1 10 01 "," 1 10 00 ")));no(lambda:sig_status(sig.rsplit(" ",1)[0]+" "+"F"*40+"\n"))
    def key_listing(fp,status="-",caps="scSC",expires=""):
        return f"pub:{status}:4096:1:{fp[-16:]}:1537170911:{expires}:::::{caps}:\nfpr:::::::::{fp}:\n"
    colon=key_listing(fpr,"u")
    other="F"*40;unknown=key_listing(other)
    alternate=next(x for x in KEYS if x!=fpr)
    yes(lambda:key_fprs(colon));no(lambda:key_fprs(colon.replace("pub:u","pub:r")));no(lambda:key_fprs(unknown));no(lambda:key_fprs(colon+colon))
    yes(lambda:require(select_keys(primary_records(unknown+colon))==(fpr,),"mixed public candidates filter only known key"))
    yes(lambda:require(select_keys(primary_records(colon+key_listing(alternate)+unknown))==tuple(sorted(KEYS)),"both exact official keys only"))
    yes(lambda:require(select_keys(primary_records(key_listing(other,"e")+colon))==(fpr,),"unapproved expired candidate not selected"))
    subfp="E"*40;sub=f"sub:-:4096:1:{subfp[-16:]}:1537170911::::::e:\nfpr:::::::::{subfp}:\n"
    yes(lambda:require(select_keys(primary_records(colon+sub+unknown))==(fpr,),"subkey not primary candidate"))
    no(lambda:select_keys(primary_records(unknown)))
    no(lambda:key_fprs(colon+unknown))
    no(lambda:select_keys(primary_records(colon+unknown+unknown)))
    no(lambda:select_keys(primary_records(key_listing(fpr,"r")+unknown)))
    no(lambda:select_keys(primary_records(key_listing(fpr,"e")+unknown)))
    no(lambda:select_keys(primary_records(key_listing(fpr,"n")+unknown)))
    no(lambda:select_keys(primary_records(key_listing(fpr,"-",caps="scSCD")+unknown)))
    no(lambda:select_keys(primary_records(key_listing(fpr,"-",caps="cC")+unknown)))
    no(lambda:select_keys(primary_records(key_listing(fpr,"-",expires="1")+unknown),now=2))
    no(lambda:select_keys(primary_records(key_listing(fpr,"bogus")+unknown)))
    no(lambda:select_keys(primary_records(colon.replace(fpr,other)+unknown)))
    no(lambda:select_keys(primary_records(colon.replace("pub:","sec:")+unknown)))
    no(lambda:select_keys(primary_records(colon.splitlines()[0]+"\n"+unknown)))
    no(lambda:select_keys(primary_records(colon+f"fpr:::::::::{other}:\n")))
    no(lambda:select_keys(primary_records(colon+sub+sub)))
    sub_only=sub.splitlines()[0]+"\n"
    no(lambda:select_keys(primary_records(colon+sub_only)))
    no(lambda:select_keys(primary_records(colon+sub_only+unknown)))
    no(lambda:select_keys(primary_records(colon+sub_only+sub)))
    no(lambda:select_keys(primary_records(colon+sub_only+"uid:unexpected\n"+sub.splitlines()[1]+"\n")))
    no(lambda:select_keys(primary_records(colon+"x:unsupported\n")))
    sample=b"Package: demo\nVersion: 1.2-1\nArchitecture: amd64\n"
    date="Wed, 30 Dec 2026 00:00:00 +0000";until="Fri, 01 Jan 2027 00:00:00 +0000";now=timestamp(date)+60
    rel=f"Origin: Ubuntu\nLabel: Ubuntu\nSuite: noble-updates\nCodename: noble\nDate: {date}\nValid-Until: {until}\nComponents: main universe\nArchitectures: amd64\nSHA256:\n {sha(sample)} {len(sample)} main/binary-amd64/Packages\n"
    checksum=release_index(rel,"noble-updates","main","amd64",now)
    yes(lambda:index_ok((len(sample),sha(sample)),checksum))
    # Real public Noble DEP-11 basename grammar, synthetic hash/size only.
    extras="".join(f" {sha(sample)} 29 {comp}/dep11/icons-{size}@2.tar.gz\n" for comp in sorted(COMPONENTS) for size in ("48x48","64x64","128x128"))
    yes(lambda:require(release_index(rel+extras,"noble-updates","main","amd64",now)==checksum,"non-target HiDPI rows do not replace target"))
    # Exact V6 actual offending signed path; hash/size here are synthetic only.
    observed_tar=f" {sha(sample)} 29 main/dep11/icons-128x128@2.tar\n"
    tar_family="".join(f" {sha(sample)} 29 {comp}/dep11/icons-{size}@2.tar\n" for comp in sorted(COMPONENTS) for size in ("48x48","64x64","128x128"))
    yes(lambda:require(release_index(rel.replace("Suite: noble-updates","Suite: noble")+observed_tar,"noble","main","amd64",now)==checksum,"exact actual V6 non-target tar path"))
    yes(lambda:require(release_index(rel+extras+tar_family,"noble-updates","main","amd64",now)==checksum,"known compressed/uncompressed HiDPI counterparts coexist"))
    no(lambda:release_index(rel+observed_tar+observed_tar,"noble-updates","main","amd64",now))
    no(lambda:release_index(rel+observed_tar.replace("@2.tar","@2.tar.xz"),"noble-updates","main","amd64",now))
    no(lambda:release_index(rel+observed_tar.replace("@2.tar","@2.tar.bz2"),"noble-updates","main","amd64",now))
    no(lambda:release_index(rel+observed_tar.replace("@2.tar","@3.tar"),"noble-updates","main","amd64",now))
    no(lambda:release_index(rel+observed_tar.replace("dep11/","dep11/../"),"noble-updates","main","amd64",now))
    no(lambda:release_index(rel.replace("main/binary-amd64/Packages","main/dep11/icons-128x128@2.tar"),"noble-updates","main","amd64",now))
    yes(lambda:require(release_index(rel+f" {sha(sample)} 29 main/binary-amd64/Packages.xz\n","noble-updates","main","amd64",now)==checksum,"compressed other checksum not selected"))
    no(lambda:release_index(rel.replace("main/binary-amd64/Packages","main/binary-amd64/Packages.xz")+extras,"noble-updates","main","amd64",now))
    no(lambda:release_index(rel+extras+extras,"noble-updates","main","amd64",now))
    no(lambda:release_index(rel+f" {sha(sample)} 29 main/dep11/../icons-64x64@2.tar.gz\n","noble-updates","main","amd64",now))
    no(lambda:release_index(rel+f" {sha(sample)} 29 main/dep11/icons-64x64@3.tar.gz\n","noble-updates","main","amd64",now))
    no(lambda:release_index(rel+f" {sha(sample)} 29 main/binary-amd64/Packages@2\n","noble-updates","main","amd64",now))
    no(lambda:release_index(rel+f" {sha(sample)} 29 /main/dep11/icons-64x64@2.tar.gz\n","noble-updates","main","amd64",now))
    no(lambda:release_index(rel+f" {sha(sample)} 29 main/dep11/%2e%2e/icons-64x64@2.tar.gz\n","noble-updates","main","amd64",now))
    no(lambda:release_index(rel+f" {'x'*64} 29 main/dep11/icons-64x64@2.tar.gz\n","noble-updates","main","amd64",now))
    no(lambda:release_index(rel+f" {sha(sample)} -1 main/dep11/icons-64x64@2.tar.gz\n","noble-updates","main","amd64",now))
    no(lambda:release_index(rel+f" {sha(sample)} {2**64} main/dep11/icons-64x64@2.tar.gz\n","noble-updates","main","amd64",now))
    no(lambda:release_index(rel.replace(f"{len(sample)} main",f"{INDEX_CAP+1} main")+extras,"noble-updates","main","amd64",now))
    no(lambda:release_index(rel+extras,"noble-updates","../main","amd64",now))
    emptyrel=rel.replace(f"{sha(sample)} {len(sample)} main",f"{sha(b'')} 0 main")
    yes(lambda:index_ok((0,sha(b"")),release_index(emptyrel,"noble-updates","main","amd64",now)))
    yes(lambda:require(regular(stat.S_IFREG|0o644,0,1,0,512,allow_empty=True),"signed empty index"))
    no(lambda:index_ok((len(sample)+1,sha(sample+b"x")),checksum));no(lambda:index_ok((len(sample),sha(b"X"+sample[1:])),checksum))
    for changed,pocket,comp,arch,when in ((rel.replace("Origin: Ubuntu","Origin: Evil"),"noble-updates","main","amd64",now),(rel,"noble","main","amd64",now),(rel,"noble-updates","restricted","amd64",now),(rel,"noble-updates","main","arm64",now),(rel,"noble-updates","main","amd64",now-1000),(rel,"noble-updates","main","amd64",timestamp(until)),(rel.replace("SHA256:","SHA1:"),"noble-updates","main","amd64",now),(rel+f" {sha(sample)} {len(sample)} main/binary-amd64/Packages\n","noble-updates","main","amd64",now),(rel.replace("main/binary-amd64/Packages","../Packages"),"noble-updates","main","amd64",now)):
        no(lambda changed=changed,pocket=pocket,comp=comp,arch=arch,when=when:release_index(changed,pocket,comp,arch,when))
    sampletarget={"Identifier":"Packages","Origin":"Ubuntu","Label":"Ubuntu","Trusted":"yes","Codename":"noble","Suite":"noble-updates","Component":"main","Architecture":"amd64","MetaKey":"main/binary-amd64/Packages","Filename":"/var/lib/apt/lists/example_dists_noble-updates_main_binary-amd64_Packages.lz4"}
    yes(lambda:index_binding(sampletarget))
    for change in ({"Origin":"Evil"},{"Trusted":"no"},{"Filename":"../x"},{"Filename":"/var/lib/apt/lists/some-other-index"},{"Suite":"jammy"},{"MetaKey":"main/source/Sources"}):
        no(lambda change=change:index_binding(dict(sampletarget,**change)))
    raw=b"synthetic deb contents"
    r=package_record({"Package":"demo","Version":"1.2-1","Architecture":"amd64","Filename":"pool/main/d/demo/demo_1.2-1_amd64.deb","Size":str(len(raw)),"SHA256":sha(raw)})
    sim="Inst demo (1.2-1 Ubuntu:24.04/noble-updates [amd64])\nConf demo (1.2-1 Ubuntu:24.04/noble-updates [amd64])\n";plan=parse_sim(sim)
    # Synthetic exact stock schema, no real route lookup or network.
    stanzas="\n\n".join(f"Types: deb\nURIs: mirror+file:/etc/apt/apt-mirrors.txt\nSuites: {suite}\nComponents: main universe restricted multiverse\nSigned-By: {KEY}" for suite in ("noble noble-updates noble-backports","noble-security"))
    fallback="\nhttps://archive.ubuntu.com/ubuntu/\tpriority:2\nhttps://security.ubuntu.com/ubuntu/\tpriority:3\n"
    def mirror(uri):return uri+"\tpriority:1"+fallback
    stock_hosts=check_stock(stanzas,mirror("http://azure.archive.ubuntu.com/ubuntu/"),"")
    yes(lambda:require(stock_hosts=={"azure.archive.ubuntu.com","archive.ubuntu.com","security.ubuntu.com"},"same Azure stock"))
    for region in sorted(EC2_REGIONS):
        host=region+".ec2.archive.ubuntu.com"
        yes(lambda host=host:require(check_stock(stanzas,mirror("http://"+host+"/ubuntu/"),"")=={host,"archive.ubuntu.com","security.ubuntu.com"},"exact official EC2 region"))
    for uri in ("http://us-east-99.ec2.archive.ubuntu.com/ubuntu/","http://us-gov-west-1.ec2.archive.ubuntu.com/ubuntu/","http://cn-north-1.ec2.archive.ubuntu.com/ubuntu/","http://us-east-1.ec2.archive.ubuntu.com.evil.example/ubuntu/","http://foo.us-east-1.ec2.archive.ubuntu.com/ubuntu/","http://user@us-east-1.ec2.archive.ubuntu.com/ubuntu/","http://us-east-1.ec2.archive.ubuntu.com:0/ubuntu/","http://us-east-1.ec2.archive.ubuntu.com:80/ubuntu/","http://us-east-1.ec2.archive.ubuntu.com/ubuntu/?","http://us-east-1.ec2.archive.ubuntu.com/ubuntu/#","http://us-east-1.ec2.archive.ubuntu.com/ubuntu","file:/ubuntu/","https://evil.example/ubuntu/"):
        no(lambda uri=uri:check_stock(stanzas,mirror(uri),""))
    no(lambda:check_stock(stanzas,mirror("http://us-east-1.ec2.archive.ubuntu.com/ubuntu/").replace("priority:1","priority:3"),""))
    no(lambda:check_stock(stanzas,mirror("http://us-east-1.ec2.archive.ubuntu.com/ubuntu/").replace("https://security.ubuntu.com","https://archive.ubuntu.com"),""))
    no(lambda:check_stock(stanzas.replace(str(KEY),"/wrong/keyring.gpg"),mirror("http://us-east-1.ec2.archive.ubuntu.com/ubuntu/"),""))
    yes(lambda:require(stock_mirror_row(["http://us-east-99.ec2.archive.ubuntu.com/ubuntu/","priority:1"],1)[0]["host"]=="us-east-99.ec2.archive.ubuntu.com","bounded unknown official-domain candidate diagnostic"))
    yes(lambda:require(stock_mirror_row(["http://user:secret@evil.example/ubuntu/","priority:1"],1)[0]["host"]=="<unrecognized>","nonpublic host and credentials not emitted"))
    uri=f"'http://azure.archive.ubuntu.com/ubuntu/{r['path']}' {r['filename']} {len(raw)} MD5Sum:00000000000000000000000000000000\n";uris=parse_uris(uri,plan,stock_hosts);rows=bind(plan,uris,{r["filename"]:r})
    yes(lambda:bytes_ok(rows[0],raw));yes(lambda:names_ok([r["filename"]],rows));yes(lambda:parity({}, {("demo","amd64"):"1.2-1"},rows))
    east1=check_stock(stanzas,mirror("http://us-east-1.ec2.archive.ubuntu.com/ubuntu/"),"")
    actual_east1=uri.replace("azure.archive.ubuntu.com","us-east-1.ec2.archive.ubuntu.com")
    yes(lambda:require(parse_uris(actual_east1,plan,east1)==uris,"same exact URI path and size under actual selected official stock host"))
    no(lambda:parse_uris(actual_east1,plan,stock_hosts))
    no(lambda:parse_uris(uri,plan,east1))
    no(lambda:parse_uris(actual_east1,plan,{"us-east-1.ec2.archive.ubuntu.com.evil.example"}))
    mirror_uri=uri.replace("http://azure.archive.ubuntu.com/ubuntu/","mirror+file:/etc/apt/apt-mirrors.txt/")
    yes(lambda:require(parse_uris(mirror_uri,plan,east1)==uris,"original exact stock mirror list URI"))
    no(lambda:parse_uris(mirror_uri.replace("/etc/apt/apt-mirrors.txt/","/etc/apt/other/"),plan,east1))
    no(lambda:parse_uris(mirror_uri.replace("mirror+file:","mirror+file://evil.example"),plan,east1))
    for malformed in (actual_east1.replace("us-east-1.ec2","@us-east-1.ec2"),actual_east1.replace(".com/ubuntu/",".com:0/ubuntu/"),actual_east1.replace("/ubuntu/","/ubuntu/?x="),actual_east1.replace(".deb'",".deb?'")):
        no(lambda malformed=malformed:parse_uris(malformed,plan,east1))
    for bad in ("Remv demo [1.0]\n"+sim,sim+sim,sim.replace("[amd64]","[arm64]"),sim.replace("1.2-1","invalid!")):no(lambda bad=bad:parse_sim(bad))
    for bad in ("",uri+uri,uri.replace("azure.archive.ubuntu.com","evil.example"),uri.replace(r["filename"],"../x.deb"),uri.replace("/pool/","/bad/"),uri.replace(str(len(raw))+" MD5",str(CAP+1)+" MD5")):no(lambda bad=bad:parse_uris(bad,plan,stock_hosts))
    no(lambda:bind(plan,uris,{}));no(lambda:bind(plan,uris,{r["filename"]:dict(r,size=len(raw)+1)}))
    no(lambda:merge({r["filename"]:r},dict(r,sha256="0"*64)))
    # Two independently signed pockets can list the same archive identity at
    # distinct root-relative pool paths. Only actual exact solver path can bind.
    loc=("noble","main","amd64");otherloc=("noble-updates","universe","amd64")
    alt=dict(r,path="pool/universe/d/demo/demo_1.2-1_amd64.deb",size=r["size"]+1,sha256="1"*64)
    def test_candidates(sequence,chosen_uris=uris):
        candidates={}
        for row,where in sequence:merge_candidate(candidates,row,where,chosen_uris[row["filename"]])
        return select_candidate_records(candidates,chosen_uris)
    both=[(r,loc),(alt,otherloc)]
    yes(lambda:require(bind(plan,uris,test_candidates(both))==rows,"exact acquired path despite alternate signed identity"))
    yes(lambda:require(bind(plan,uris,test_candidates(list(reversed(both))))==rows,"no pocket/index order precedence"))
    yes(lambda:require(bind(plan,uris,test_candidates([(r,loc),(r,otherloc)]))==rows,"identical exact signed duplicate"))
    yes(lambda:require(bind(plan,uris,test_candidates([(alt,loc),(r,loc),(alt,otherloc)]))==rows,"identical alternate duplicate still not selected"))
    alt_uri={r["filename"]:dict(uris[r["filename"]],path=alt["path"],size=alt["size"])}
    yes(lambda:require(bind(plan,alt_uri,test_candidates(both,alt_uri))[0]["sha256"]==alt["sha256"],"exact alternative only when actually selected"))
    no(lambda:test_candidates([(alt,loc)]))
    no(lambda:test_candidates([(r,loc),(dict(r,sha256="0"*64),otherloc)]))
    no(lambda:test_candidates([(r,loc),(dict(r,size=r["size"]+1),otherloc)]))
    no(lambda:test_candidates([(dict(r,size=r["size"]+1),loc)]))
    no(lambda:test_candidates([(r,loc),(alt,loc),(dict(alt,sha256="0"*64),otherloc)]))
    no(lambda:test_candidates([(r,loc),(dict(alt,path="pool/../escape.deb"),otherloc)]))
    no(lambda:test_candidates([(r,("wrong-pocket","main","amd64"))]))
    no(lambda:test_candidates([(r,loc)]+[(dict(alt,path=f"pool/main/d/demo{i}/demo_1.2-1_amd64.deb"),loc) for i in range(8)]))
    no(lambda:test_candidates([(r,loc)],alt_uri))
    no(lambda:test_candidates([(dict(r,package="wrong"),loc)]))
    second=dict(r,package="other",filename=archive_name("other",r["version"],r["arch"]),sha256="2"*64)
    second_uri=dict(uris[r["filename"]],filename=second["filename"])
    both_uri={**uris,second["filename"]:second_uri}
    no(lambda:test_candidates([(r,loc),(second,otherloc)],both_uri))
    two_sim=sim+sim.replace(" demo "," other ")
    # APT printed archive basename differs; source path still exact same.
    two_uri=uri+uri.replace("' "+r["filename"]+" ","' "+second["filename"]+" ")
    no(lambda:parse_uris(two_uri,parse_sim(two_sim),stock_hosts))
    no(lambda:package_record({"Package":"demo","Version":"1.2-1","Architecture":"amd64","Filename":"pool/../root.deb","Size":str(len(raw)),"SHA256":sha(raw)}))
    no(lambda:package_record({"Package":"demo","Version":"1.2-1","Architecture":"amd64","Filename":r["path"],"Size":str(len(raw)),"SHA256":"x"*64}))
    no(lambda:bytes_ok(r,raw[:-1]));no(lambda:bytes_ok(r,b"X"+raw[1:]))
    for names in ([],[r["filename"],r["filename"]],[r["filename"],"evil.deb"],["../"+r["filename"]],["x/y.deb"]):no(lambda names=names:names_ok(names,rows))
    yes(lambda:require(regular(stat.S_IFREG|0o644,0,1,100,512),"valid synthetic regular file"))
    for mode,uid,nlink,size in ((stat.S_IFLNK,0,1,100),(stat.S_IFDIR,0,1,100),(stat.S_IFREG,1000,1,100),(stat.S_IFREG,0,2,100),(stat.S_IFREG,0,1,513),(stat.S_IFREG,0,1,0),(stat.S_IFREG|0o666,0,1,100),(stat.S_IFREG|0o664,0,1,100),(stat.S_IFREG|0o777,0,1,100)):
        no(lambda mode=mode,uid=uid,nlink=nlink,size=size:require(regular(mode,uid,nlink,size,512),"invalid archive observation"))
    yes(lambda:require(regular(stat.S_IFREG|0o777,0,1,100,512,allow_writable=True),"explicit stock key observation exception"))
    yes(lambda:require(stage_mode_ok(stat.S_IFDIR|0o755,0),"root staging"))
    yes(lambda:require(lock_mode_ok(stat.S_IFREG|0o644,0,1),"root lock"))
    for mode,uid in ((stat.S_IFDIR|0o777,0),(stat.S_IFDIR|0o775,0),(stat.S_IFDIR|0o755,1000),(stat.S_IFLNK|0o777,0),(stat.S_IFREG|0o644,0)):
        no(lambda mode=mode,uid=uid:require(stage_mode_ok(mode,uid),"unsafe synthetic stage"))
    for mode,uid,links in ((stat.S_IFREG|0o666,0,1),(stat.S_IFREG|0o664,0,1),(stat.S_IFREG|0o644,1000,1),(stat.S_IFREG|0o644,0,2),(stat.S_IFLNK|0o777,0,1)):
        no(lambda mode=mode,uid=uid,links=links:require(lock_mode_ok(mode,uid,links),"unsafe synthetic lock"))
    no(lambda:require(regular(stat.S_IFREG|0o644,1234,1,100,512,root=False,owners=(0,42)),"wrong cold archive owner"))
    no(lambda:parity({}, {("demo","amd64"):"1.3"},rows));no(lambda:parity({}, {("demo","amd64"):"1.2-1",("extra","amd64"):"1"},rows))
    no(lambda:one_control("A: test\nA: duplicate\n"));no(lambda:strict_json('{"a":1,"a":2}'));no(lambda:check_policy('Acquire::AllowInsecureRepositories "true";'));no(lambda:check_policy('Acquire::Check-Valid-Until "false";'))
    yes(lambda:check_policy('Acquire::AllowInsecureRepositories "0";\nAcquire::Check-Valid-Until "1";'))
    # Valid fingerprint / status tests are parser model only, not actual gpgv signature evidence.
    # Exact public observed arrays from source-only job (no APT).
    observed={"webkit":"[\n          \"gstreamer1.0-libav\",\n          \"gstreamer1.0-plugins-bad\",\n          \"gstreamer1.0-plugins-base\",\n          \"gstreamer1.0-plugins-good\",\n          \"libicu74\",\n          \"libatomic1\",\n          \"libatk-bridge2.0-0t64\",\n          \"libatk1.0-0t64\",\n          \"libcairo-gobject2\",\n          \"libcairo2\",\n          \"libdbus-1-3\",\n          \"libdrm2\",\n          \"libenchant-2-2\",\n          \"libepoxy0\",\n          \"libevent-2.1-7t64\",\n          \"libflite1\",\n          \"libfontconfig1\",\n          \"libfreetype6\",\n          \"libgbm1\",\n          \"libgdk-pixbuf-2.0-0\",\n          \"libgles2\",\n          \"libglib2.0-0t64\",\n          \"libgstreamer-gl1.0-0\",\n          \"libgstreamer-plugins-bad1.0-0\",\n          \"libgstreamer-plugins-base1.0-0\",\n          \"libgstreamer1.0-0\",\n          \"libgtk-4-1\",\n          \"libharfbuzz-icu0\",\n          \"libharfbuzz0b\",\n          \"libhyphen0\",\n          \"libicu74\",\n          \"libjpeg-turbo8\",\n          \"liblcms2-2\",\n          \"libmanette-0.2-0\",\n          \"libopus0\",\n          \"libpango-1.0-0\",\n          \"libpangocairo-1.0-0\",\n          \"libpng16-16t64\",\n          \"libsecret-1-0\",\n          \"libvpx9\",\n          \"libwayland-client0\",\n          \"libwayland-egl1\",\n          \"libwayland-server0\",\n          \"libwebp7\",\n          \"libwebpdemux2\",\n          \"libwoff1\",\n          \"libx11-6\",\n          \"libxkbcommon0\",\n          \"libxml2\",\n          \"libxslt1.1\",\n          \"libx264-164\",\n          \"libavif16\"\n        ]","tools":"[\n          \"xvfb\",\n          \"fonts-noto-color-emoji\",\n          \"fonts-unifont\",\n          \"libfontconfig1\",\n          \"libfreetype6\",\n          \"xfonts-cyrillic\",\n          \"xfonts-scalable\",\n          \"fonts-liberation\",\n          \"fonts-ipafont-gothic\",\n          \"fonts-wqy-zenhei\",\n          \"fonts-tlwg-loma-otf\",\n          \"fonts-freefont-ttf\"\n        ]"}
    yes(lambda:require(len(adapt_groups(observed))==61 and sha(canonical(adapt_groups(observed)))==REQUEST_SHA,"exact upstream ordered Set"))
    no(lambda:adapt_groups({**observed,"webkit":observed["webkit"].replace('"libicu74"','"libicu75"',1)}))
    no(lambda:adapt_groups({**observed,"webkit":observed["webkit"].replace('"libicu74",','',1)}))
    no(lambda:adapt_groups({**observed,"webkit":observed["webkit"].replace('"libatomic1"','"libicu74"',1)}))
    no(lambda:adapt_groups({**observed,"tools":observed["tools"].replace('"xvfb"','"xvfb:amd64"',1)}))
    no(lambda:adapt_groups({**observed,"tools":observed["tools"].replace('"fonts-unifont"','"xvfb"',1)}))
    no(lambda:adapt_groups({**observed,"tools":json.dumps(strict_json(observed["tools"]))}))
    no(lambda:adapt_groups({"webkit":observed["webkit"]}))
    no(lambda:adapt_groups({**observed,"firefox":observed["tools"]}))
    d=sha(canonical(rows));v={"schema":CACHE_SCHEMA,"run_id":"123456","attempt":"1","image":"20261129.29.1","os":"ubuntu-24.04-noble","arch":"amd64","apt":"2.8.4ubuntu0.1","dpkg":"1.22.6ubuntu6","bundle":BUNDLE_SHA,"browsers":BROWSERS_SHA,"request":REQUEST_SHA,"revision":REV,"engine":WEBKIT,"verifier":"a"*64,"plan":d}
    yes(lambda:require(cache_rows_ok(rows,d)==len(raw) and re.fullmatch(r"koc-webkit-apt-v9-123456-1-[0-9a-f]{64}",cache_key(v)),"exact bounded cache key/plan"))
    yes(lambda:require(cache_key(dict(v,run_id="123457"))!=cache_key(v),"fresh experimental run namespace"))
    yes(lambda:require(cache_key(dict(v,plan="b"*64))!=cache_key(v),"plan changes key"))
    yes(lambda:require(cache_key(dict(v,apt="2.8.5"))!=cache_key(v),"APT pin changes key"))
    for change in ({"attempt":"2"},{"run_id":"../1"},{"image":"other"},{"arch":"arm64"},{"bundle":"b"*64},{"verifier":"bad"},{"plan":"x"*64},{"mirror":"unapproved"}):
        no(lambda change=change:cache_key(dict(v,**change)))
    no(lambda:cache_rows_ok(rows,"0"*64))
    for bad in ([],rows+rows,[dict(rows[0],path="pool/../x.deb")],[dict(rows[0],size=CACHE_PAYLOAD_CAP+1)],[dict(rows[0],sha256="not-a-hash")],[dict(rows[0],filename="../bad.deb")],[dict(rows[0],metadata="not payload")]):
        no(lambda bad=bad:cache_rows_ok(bad,sha(canonical(bad))))
    yes(lambda:require(cache_file_mode(stat.S_IFREG|0o644,1001,1,len(raw),1001,len(raw)),"runner public cache file"))
    for mode,owner,links in ((stat.S_IFLNK|0o777,1001,1),(stat.S_IFREG|0o666,1001,1),(stat.S_IFREG|0o664,1001,1),(stat.S_IFREG|0o755,1001,1),(stat.S_IFREG|0o4644,1001,1),(stat.S_IFREG|0o644,0,1),(stat.S_IFREG|0o644,1001,2)):
        no(lambda mode=mode,owner=owner,links=links:require(cache_file_mode(mode,owner,links,len(raw),1001,len(raw)),"unsafe cache payload file"))
    emit("SYNTHETIC_PASS",positive=pos,negative=neg,actual_apt=False,actual_gpg=False,cache_write=False)
if __name__=="__main__":
    ap=argparse.ArgumentParser();ap.add_argument("--self-test",action="store_true");ap.add_argument("--execute-probe",action="store_true");ap.add_argument("--verify-seed",action="store_true");ap.add_argument("--pw-core",type=Path);ap.add_argument("--registry-proof",type=Path);ap.add_argument("--image-version")
    ap.add_argument("--cache-phase",choices=("seed","restore"));ap.add_argument("--runner-temp",type=Path);ap.add_argument("--runner-uid",type=int);ap.add_argument("--run-id");ap.add_argument("--run-attempt");ap.add_argument("--expected-key")
    opts=ap.parse_args()
    try:
        require(sum((opts.self_test,opts.execute_probe,opts.verify_seed))==1,"choose exactly one mode")
        cache=None
        if opts.cache_phase or opts.verify_seed:
            require(opts.runner_temp and opts.runner_uid and opts.run_id and opts.run_attempt=="1" and os.geteuid()==0,"explicit cache phase/root inputs required")
            require(bool(opts.expected_key)==(opts.cache_phase=="restore"),"exact restore key required only on restore")
            cache={"phase":opts.cache_phase,"runner_temp":opts.runner_temp,"uid":opts.runner_uid,"run_id":opts.run_id,"attempt":opts.run_attempt,"expected_key":opts.expected_key}
        else:require(not any((opts.runner_temp,opts.runner_uid,opts.run_id,opts.run_attempt,opts.expected_key)),"unexpected cache arguments")
        if opts.self_test:require(cache is None,"unexpected cache self-test inputs");self_test()
        elif opts.verify_seed:require(opts.cache_phase is None,"unexpected verify seed phase");verify_seed(cache)
        else:
            require(opts.pw_core and opts.registry_proof and opts.image_version,"explicit probe inputs required")
            actual(opts.pw_core,opts.registry_proof,opts.image_version,cache)
    except (Hold,OSError,subprocess.SubprocessError,ValueError,TypeError,KeyError,UnicodeError,OverflowError) as e:
        emit("HOLD",reason=str(e) if isinstance(e,Hold) else type(e).__name__)
        raise SystemExit(1)
