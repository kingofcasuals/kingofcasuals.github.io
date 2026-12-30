#!/usr/bin/env python3
"""Read only safe primitive metadata from an already pulled immutable MCR image."""
import hashlib,json,re,sys
from pathlib import Path

INDEX="sha256:2f05f8a734509a7b3f26a912639488ee08f58a7b292d14d62271bcff9038768f"
CONFIG="sha256:ee15712262f017b8157421b212b12099146645f44b1bc5c0514cbbe6a229b1d0"
PREFIX="mcr.microsoft.com/playwright@"
HEX=re.compile(r"sha256:[a-f0-9]{64}\Z")
SAFE_NAMES=re.compile(r"[a-z0-9][a-z0-9_-]{0,31}\Z")
LIMIT=8*1024**3
METADATA_LIMIT=4*1024*1024
class DuplicateKey(ValueError):pass

def strict_json(raw):
    def pairs(items):
        result={}
        for k,v in items:
            if k in result:raise DuplicateKey
            result[k]=v
        return result
    return json.loads(raw,object_pairs_hook=pairs)

def positive_size(v):return type(v) is int and 0<v<=METADATA_LIMIT

def observe(raw):
    # Never print arbitrary inspect JSON or field values.
    result={"expectedIndex":INDEX,"expectedConfig":CONFIG,"os":None,"arch":None,
        "imageId":None,"sizeBytes":None,"repoDigestCount":None,
        "mcrPlaywrightDigests":[],"checks":{"linux":False,"amd64":False,
        "configMatches":False,"indexMatches":False,"sizeInOriginalBound":False},
        "errors":[],"originalGuardPass":False}
    errors=result["errors"]
    try:
        obj=strict_json(raw)
    except DuplicateKey:
        errors.append("duplicate-json-key");return result
    except (ValueError,UnicodeError,RecursionError):
        errors.append("invalid-json");return result
    if type(obj) is not list or len(obj)!=1 or type(obj[0]) is not dict:
        errors.append("inspect-shape");return result
    d=obj[0]
    for key,name in (("Os","os"),("Architecture","arch")):
        v=d.get(key)
        if type(v) is str and SAFE_NAMES.fullmatch(v):result[name]=v
        else:errors.append("invalid-"+name)
    v=d.get("Id")
    if type(v) is str and HEX.fullmatch(v):result["imageId"]=v
    else:errors.append("invalid-image-id")
    v=d.get("Size")
    if type(v) is int and 0<=v<2**53:result["sizeBytes"]=v
    else:errors.append("invalid-size")
    v=d.get("RepoDigests")
    if type(v) is list and len(v)<=64:
        result["repoDigestCount"]=len(v)
        for item in v:
            if type(item) is not str or len(item)>1024:
                errors.append("invalid-repo-digest");break
            if item.startswith(PREFIX):
                digest=item[len(PREFIX):]
                if HEX.fullmatch(digest):
                    result["mcrPlaywrightDigests"].append(digest)
                else:
                    errors.append("invalid-mcr-digest")
    else:errors.append("invalid-repo-digests")
    c=result["checks"]
    c["linux"]=result["os"]=="linux"
    c["amd64"]=result["arch"]=="amd64"
    c["configMatches"]=result["imageId"]==CONFIG
    c["indexMatches"]=INDEX in result["mcrPlaywrightDigests"]
    c["sizeInOriginalBound"]=result["sizeBytes"] is not None and 0<result["sizeBytes"]<=LIMIT
    for k,ok in c.items():
        if not ok:errors.append("mismatch-"+k)
    result["originalGuardPass"]=not errors and all(c.values())
    return result

def raw_file(s):
    p=Path(s)
    if not p.is_file() or p.is_symlink() or p.stat().st_size>METADATA_LIMIT:raise ValueError
    return p.read_bytes()

def verified_bytes(raw,expected):
    actual="sha256:"+hashlib.sha256(raw).hexdigest()
    # CLI may append one terminal line break. Only accept an exact
    # cryptographic match after removing that single transport delimiter.
    candidate=raw[:-2] if raw.endswith(b"\r\n") else raw[:-1] if raw.endswith(b"\n") else raw
    candidate_sha="sha256:"+hashlib.sha256(candidate).hexdigest()
    if actual==expected:return raw,actual,actual,"none"
    if candidate!=raw and candidate_sha==expected:return candidate,actual,candidate_sha,"one-terminal-linebreak"
    return raw,actual,actual,"unverified"

def index_observe(raw):
    raw,actual,payload,framing=verified_bytes(raw,INDEX)
    r={"expected":INDEX,"rawSHA256":actual,"payloadSHA256":payload,"framing":framing,"rawMatches":actual==INDEX,"payloadMatches":payload==INDEX,"childDigest":None,"childSizeBytes":None,
       "linuxAmd64Count":None,"error":None,"pass":False}
    try:
        d=strict_json(raw)
        if type(d) is not dict or d.get("schemaVersion")!=2 or d.get("mediaType") not in ("application/vnd.oci.image.index.v1+json","application/vnd.docker.distribution.manifest.list.v2+json"):raise ValueError
        rows=d.get("manifests")
        if type(rows) is not list or not 1<=len(rows)<=64 or any(type(x) is not dict for x in rows):raise ValueError
        chosen=[x for x in rows if type(x.get("platform")) is dict and x["platform"].get("os")=="linux" and x["platform"].get("architecture")=="amd64"]
        r["linuxAmd64Count"]=len(chosen)
        if len(chosen)!=1:raise ValueError
        x=chosen[0];v=x.get("digest")
        if type(v) is not str or not HEX.fullmatch(v) or x.get("mediaType") not in ("application/vnd.oci.image.manifest.v1+json","application/vnd.docker.distribution.manifest.v2+json"):raise ValueError
        r["childDigest"]=v
        if not positive_size(x.get("size")):
            r["error"]="invalid-child-descriptor-size";return r
        r["childSizeBytes"]=x["size"]
        if not r["payloadMatches"]:r["error"]="index-raw-digest-mismatch"
        else:r["pass"]=True
    except DuplicateKey:r["error"]="duplicate-json-key"
    except (ValueError,UnicodeError,RecursionError):r["error"]="invalid-or-ambiguous-index"
    return r

def child_observe(raw,expected,expected_size):
    if type(expected) is not str or not HEX.fullmatch(expected) or not positive_size(expected_size):raise ValueError
    raw,actual,payload,framing=verified_bytes(raw,expected)
    r={"expectedChild":expected,"rawSHA256":actual,"payloadSHA256":payload,"framing":framing,"rawMatches":actual==expected,"payloadMatches":payload==expected,
       "declaredChildSizeBytes":expected_size,"observedChildSizeBytes":len(raw),"childSizeMatches":len(raw)==expected_size,
       "expectedConfig":CONFIG,"actualConfig":None,"configSizeBytes":None,"configMatches":False,"error":None,"pass":False}
    try:
        d=strict_json(raw)
        if type(d) is not dict or d.get("schemaVersion")!=2 or d.get("mediaType") not in ("application/vnd.oci.image.manifest.v1+json","application/vnd.docker.distribution.manifest.v2+json"):raise ValueError
        c=d.get("config")
        if type(c) is not dict or c.get("mediaType") not in ("application/vnd.oci.image.config.v1+json","application/vnd.docker.container.image.v1+json"):raise ValueError
        v=c.get("digest")
        if type(v) is not str or not HEX.fullmatch(v):raise ValueError
        r["actualConfig"]=v;r["configMatches"]=v==CONFIG
        if not positive_size(c.get("size")):
            r["error"]="invalid-config-descriptor-size";return r
        r["configSizeBytes"]=c["size"]
        if not r["payloadMatches"]:r["error"]="child-raw-digest-mismatch"
        elif not r["childSizeMatches"]:r["error"]="child-size-mismatch"
        elif not r["configMatches"]:r["error"]="child-config-mismatch"
        else:r["pass"]=True
    except DuplicateKey:r["error"]="duplicate-json-key"
    except (ValueError,UnicodeError,RecursionError):r["error"]="invalid-child-manifest"
    return r

def main():
    try:
        if len(sys.argv)<3:raise ValueError
        mode=sys.argv[1];raw=raw_file(sys.argv[2])
        if mode in ("index","descriptor","descriptor-size") and len(sys.argv)==3:
            r=index_observe(raw)
            if mode in ("descriptor","descriptor-size"):
                if not r["pass"]:return 1
                print(r["childDigest"] if mode=="descriptor" else r["childSizeBytes"],flush=True);return 0
            tag="OCI_INDEX";ok=r["pass"]
        elif mode=="child" and len(sys.argv)==5:
            if not re.fullmatch(r"[1-9][0-9]{0,6}",sys.argv[4]):raise ValueError
            r=child_observe(raw,sys.argv[3],int(sys.argv[4]));tag="OCI_CHILD";ok=r["pass"]
        elif mode=="inspect" and len(sys.argv)==3:
            r=observe(raw);tag="IMAGE_METADATA";ok=r["originalGuardPass"]
        else:raise ValueError
        print(tag+" "+json.dumps(r,separators=(",",":"),sort_keys=True),flush=True)
        return 0 if ok else 1
    except (OSError,ValueError,RecursionError):
        print('IMAGE_METADATA_HOLD {"error":"unavailable-or-oversize-inspect"}',flush=True);return 2
if __name__=="__main__":sys.exit(main())
