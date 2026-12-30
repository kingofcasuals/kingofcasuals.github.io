#!/usr/bin/env python3
"""Observe authenticated immutable OCI layer metadata only. No image pull."""
import hashlib,json,re,sys,urllib.request,urllib.parse
from pathlib import Path
INDEX="sha256:2f05f8a734509a7b3f26a912639488ee08f58a7b292d14d62271bcff9038768f"
CHILD="sha256:ee15712262f017b8157421b212b12099146645f44b1bc5c0514cbbe6a229b1d0"
CONFIG="sha256:a0d7b2b49ffa0e99787a00b7ec2af46eca58020082713f002ca9f0f1cfd1a017"
CHILD_BYTES=1644
CONFIG_BYTES=6716
LIMIT=4*1024*1024
LAYER_LIMIT=8*1024**3
HEX=re.compile(r"sha256:[a-f0-9]{64}\Z")
INDEX_MEDIA={"application/vnd.oci.image.index.v1+json","application/vnd.docker.distribution.manifest.list.v2+json"}
MANIFEST_MEDIA={"application/vnd.oci.image.manifest.v1+json","application/vnd.docker.distribution.manifest.v2+json"}
CONFIG_MEDIA={"application/vnd.oci.image.config.v1+json","application/vnd.docker.container.image.v1+json"}
LAYER_MEDIA={"application/vnd.oci.image.layer.v1.tar","application/vnd.oci.image.layer.v1.tar+gzip","application/vnd.oci.image.layer.v1.tar+zstd","application/vnd.docker.image.rootfs.diff.tar","application/vnd.docker.image.rootfs.diff.tar.gzip"}
def need(ok):
    if not ok:raise ValueError
def digest(raw):return "sha256:"+hashlib.sha256(raw).hexdigest()
def strict_json(raw):
    def pairs(rows):
        d={}
        for k,v in rows:
            need(k not in d);d[k]=v
        return d
    def constant(_):raise ValueError
    return json.loads(raw.decode("utf-8"),object_pairs_hook=pairs,parse_constant=constant)
def raw_file(s):
    p=Path(s);need(p.is_file() and not p.is_symlink() and 0<p.stat().st_size<=LIMIT)
    return p.read_bytes()
def verified(raw,expected,expected_size=None,cli=False):
    need(type(raw) is bytes and 0<len(raw)<=LIMIT)
    original=digest(raw);framing="none"
    if original!=expected and cli:
        candidate=raw[:-2] if raw.endswith(b"\r\n") else raw[:-1] if raw.endswith(b"\n") else raw
        if candidate!=raw and digest(candidate)==expected:raw=candidate;framing="one-terminal-linebreak"
    need(digest(raw)==expected and (expected_size is None or len(raw)==expected_size))
    return strict_json(raw),{"digest":expected,"rawSHA256":original,"payloadBytes":len(raw),"framing":framing}
def descriptor(d,media,limit):
    need(type(d) is dict and type(d.get("mediaType")) is str and d["mediaType"] in media)
    need(type(d.get("digest")) is str and HEX.fullmatch(d["digest"]))
    need(type(d.get("size")) is int and 0<d["size"]<=limit)
    return {"digest":d["digest"],"size":d["size"],"mediaType":d["mediaType"]}
def index_observe(raw):
    d,r=verified(raw,INDEX,cli=True)
    need(type(d) is dict and type(d.get("schemaVersion")) is int and d["schemaVersion"]==2 and d.get("mediaType") in INDEX_MEDIA)
    rows=d.get("manifests");need(type(rows) is list and 1<=len(rows)<=64 and all(type(x) is dict for x in rows))
    targets=[x for x in rows if type(x.get("platform")) is dict and x["platform"].get("os")=="linux" and x["platform"].get("architecture")=="amd64"]
    need(len(targets)==1)
    target=descriptor(targets[0],MANIFEST_MEDIA,LIMIT)
    need(target["digest"]==CHILD and target["size"]==CHILD_BYTES)
    r["child"]=target;r["linuxAmd64Count"]=1
    return r
def child_observe(raw,index):
    need(index["child"]["digest"]==CHILD and index["child"]["size"]==CHILD_BYTES)
    d,r=verified(raw,CHILD,CHILD_BYTES,cli=True)
    need(type(d) is dict and type(d.get("schemaVersion")) is int and d["schemaVersion"]==2 and d.get("mediaType")==index["child"]["mediaType"])
    c=descriptor(d.get("config"),CONFIG_MEDIA,LIMIT);need(c["digest"]==CONFIG and c["size"]==CONFIG_BYTES)
    layers=d.get("layers");need(type(layers) is list and 1<=len(layers)<=64)
    layers=[descriptor(x,LAYER_MEDIA,LAYER_LIMIT) for x in layers]
    need(sum(x["size"] for x in layers)<=LAYER_LIMIT and len({x["digest"] for x in layers})==len(layers))
    r["config"]=c;r["layers"]=layers
    return r
def config_observe(raw,child):
    need(child["config"]["digest"]==CONFIG and child["config"]["size"]==CONFIG_BYTES)
    d,r=verified(raw,CONFIG,CONFIG_BYTES)
    need(type(d) is dict and d.get("os")=="linux" and d.get("architecture")=="amd64")
    f=d.get("rootfs");need(type(f) is dict and f.get("type")=="layers")
    ids=f.get("diff_ids");need(type(ids) is list and len(ids)==len(child["layers"]) and 1<=len(ids)<=64 and all(type(x) is str and HEX.fullmatch(x) for x in ids) and len(set(ids))==len(ids))
    r["platform"]={"os":"linux","architecture":"amd64"}
    r["rootfs"]={"type":"layers","diffIds":ids}
    return r
CONFIG_URL="https://mcr.microsoft.com/v2/playwright/blobs/"+CONFIG
DATA_HOST=re.compile(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.data\.mcr\.microsoft\.com(?::443)?\Z")
PATH_SEG=re.compile(r"[A-Za-z0-9._~:-]+\Z")
class ConfigDeliveryHold(Exception):
    def __init__(self,code):self.code=code
class OfficialRedirect(Exception):
    def __init__(self,location):
        self.location=location
class RedirectPolicy(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):raise ValueError
    def http_error_307(self,req,fp,code,msg,headers):
        try:
            loc=headers.get_all("Location",[])
            need(len(loc)==1 and type(loc[0]) is str)
            raise OfficialRedirect(loc[0])
        finally:fp.close()
    def reject(self,req,fp,code,msg,headers):
        try:raise ValueError
        finally:fp.close()
    http_error_301=reject
    http_error_302=reject
    http_error_303=reject
    http_error_308=reject
def data_url(s):
    # The only authorized redirect is a single absolute official MCR data endpoint.
    # Reject ambiguity before urllib can rewrite, strip or normalize any URL.
    need(type(s) is str and 0<len(s)<=8192 and all(33<=ord(c)<=126 for c in s))
    need(s.startswith("https://") and "#" not in s and "\\" not in s)
    u=urllib.parse.urlsplit(s)
    need(u.scheme=="https" and DATA_HOST.fullmatch(u.netloc) and u.username is None and u.password is None and u.port in (None,443) and not u.fragment)
    need(u.path.startswith("/") and len(u.path)>1 and all(x not in (".","..") and PATH_SEG.fullmatch(x) for x in u.path[1:].split("/")))
    # Preserve signed query verbatim, without parsing, logging, or rewriting it.
    need(not re.search(r"%(?![0-9a-fA-F]{2})",u.query) and not re.search(r"%(?:0[0-9a-f]|1[0-9a-f]|7f)",u.query,re.I))
    return s
def one_header(headers,name):
    values=headers.get_all(name,[])
    need(len(values)<=1)
    return values[0] if values else None
def request_blob(opener,url):
    request=urllib.request.Request(url,method="GET",headers={"Accept-Encoding":"identity","Connection":"close","User-Agent":"KOC-OCI-layer-metadata/2"})
    with opener.open(request,timeout=15) as response:
        need(response.status==200 and response.geturl()==url)
        encoding=one_header(response.headers,"Content-Encoding")
        length=one_header(response.headers,"Content-Length")
        transfer=one_header(response.headers,"Transfer-Encoding")
        claimed=one_header(response.headers,"Docker-Content-Digest")
        need(encoding in (None,"identity") and claimed in (None,CONFIG))
        need(length in (None,str(CONFIG_BYTES)) and transfer in (None,"chunked") and not (length is not None and transfer is not None))
        raw=response.read(CONFIG_BYTES+1)
        need(type(raw) is bytes and len(raw)==CONFIG_BYTES and digest(raw)==CONFIG)
        return raw
def fetch_config(opener=None):
    # Keep standard TLS and environment proxy policy; never log URLs or exceptions.
    if opener is None:opener=urllib.request.build_opener(RedirectPolicy())
    try:return request_blob(opener,CONFIG_URL),"direct-200"
    except OfficialRedirect as r:
        try:target=data_url(r.location)
        except Exception:raise ConfigDeliveryHold("redirect-target-refused") from None
    except Exception:raise ConfigDeliveryHold("origin-unavailable") from None
    try:return request_blob(opener,target),"official-data-307"
    except OfficialRedirect:raise ConfigDeliveryHold("second-redirect-refused") from None
    except Exception:raise ConfigDeliveryHold("official-data-unavailable") from None
def emit(tag,obj):
    s=json.dumps(obj,sort_keys=True,separators=(",",":"),allow_nan=False)
    need(len(s.encode("utf-8"))<=32768)
    print(tag+" "+s,flush=True)
def main():
    mode=sys.argv[1] if len(sys.argv)>1 else ""
    try:
        if mode=="index" and len(sys.argv)==3:
            emit("OCI_LAYER_INDEX",index_observe(raw_file(sys.argv[2])))
        elif mode=="child" and len(sys.argv)==4:
            emit("OCI_LAYER_CHILD",child_observe(raw_file(sys.argv[3]),index_observe(raw_file(sys.argv[2]))))
        elif mode=="config" and len(sys.argv)==4:
            i=index_observe(raw_file(sys.argv[2]));c=child_observe(raw_file(sys.argv[3]),i)
            raw,delivery=fetch_config();f=config_observe(raw,c);f["delivery"]=delivery
            emit("OCI_LAYER_CONFIG",f)
            emit("OCI_LAYER_IDENTITY",{"index":i["digest"],"child":c["digest"],"config":f["digest"],"layers":c["layers"],"rootfs":f["rootfs"],"layerCount":len(c["layers"]),"metadataOnly":True,"releaseCredit":False})
        else:raise ValueError
        return 0
    except ConfigDeliveryHold as e:
        emit("OCI_LAYER_HOLD",{"stage":"config","error":e.code});return 2
    except Exception:
        emit("OCI_LAYER_HOLD",{"stage":mode if mode in ("index","child","config") else "other","error":"unavailable-or-invalid-authenticated-metadata"})
        return 2
if __name__=="__main__":sys.exit(main())
