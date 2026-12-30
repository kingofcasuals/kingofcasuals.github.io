#!/usr/bin/env python3
"""Isolated V9 cache quota and exact-entry proof. GET only; no writes or retries."""
import argparse, datetime, json, os, re, urllib.error, urllib.parse, urllib.request
REPO="kingofcasuals/kingofcasuals.github.io"
REF="refs/heads/experimental/koc-webkit-apt-no-write"
API="https://api.github.com/repos/"+REPO+"/actions/"
HEADROOM=9_000_000_000
RESERVE=512*1024*1024
LIMIT_GB=10
KEY_RE=re.compile(r"koc-webkit-apt-v9-[1-9][0-9]{0,19}-1-[0-9a-f]{64}\Z")
VERSION_RE=re.compile(r"[0-9a-f]{32,128}\Z")
class Hold(RuntimeError):pass
def require(ok,msg):
    if not ok:raise Hold(msg)
def number(v,lo=0,hi=10**12):return type(v) is int and lo<=v<=hi
def unique_json(raw):
    def hook(pairs):
        out={}
        for k,v in pairs:
            require(k not in out,"duplicate JSON field");out[k]=v
        return out
    return json.loads(raw,object_pairs_hook=hook,parse_constant=lambda _:(_ for _ in ()).throw(Hold("JSON constant")))
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):return None
def get(suffix,query=None):
    require(suffix in ("cache/storage-limit","cache/usage","caches"),"unapproved API GET")
    tok=os.environ.get("GH_TOKEN","")
    require(tok and len(tok)<=4096 and "\n" not in tok and "\r" not in tok,"missing minimal read token")
    url=API+suffix+("?" + urllib.parse.urlencode(query) if query else "")
    req=urllib.request.Request(url,headers={"Authorization":"Bearer "+tok,"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2026-03-10","User-Agent":"koc-isolated-cache-quota-v9"},method="GET")
    try:
        with urllib.request.build_opener(NoRedirect()).open(req,timeout=30) as response:
            require(response.status==200 and response.geturl()==url,"unknown quota API response")
            raw=response.read(4*1024*1024+1);require(len(raw)<=4*1024*1024,"oversized quota API response")
            return unique_json(raw)
    except urllib.error.HTTPError as e:raise Hold("official read API unavailable HTTP "+str(e.code))
    except urllib.error.URLError:raise Hold("official read API unavailable")
def cache_listing(pages):
    require(pages and len(pages)<=20,"unsupported cache listing count")
    count=pages[0].get("total_count");require(number(count,0,2000),"invalid cache listing count")
    rows=[]
    for p in pages:
        data=p.get("actions_caches");require(p.get("total_count")==count and type(data) is list and len(data)<=100,"inconsistent cache listing")
        rows+=data
    require(len(rows)==count,"incomplete cache listing")
    ids=set();total=0
    for r in rows:
        require(type(r) is dict and number(r.get("id"),1,10**20) and r["id"] not in ids and number(r.get("size_in_bytes"),1,10**12) and isinstance(r.get("key"),str) and 0<len(r["key"])<=512 and isinstance(r.get("ref"),str),"invalid/in-progress listed cache")
        ids.add(r["id"]);total+=r["size_in_bytes"]
    return rows,total
def all_pages():
    pages=[]
    for page in range(1,21):
        d=get("caches",{"per_page":100,"page":page,"sort":"created_at","direction":"asc"});pages.append(d)
        count=d.get("total_count");require(number(count,0,2000),"unknown/beyond-bound cache count")
        if page*100>=count:break
    return pages
def quota_proof(limit,usage,pages,key=None):
    require(type(limit) is dict and type(limit.get("max_cache_size_gb")) is int and limit["max_cache_size_gb"]==LIMIT_GB,"cache storage default 10GB not established")
    require(type(usage) is dict and usage.get("full_name")==REPO and number(usage.get("active_caches_size_in_bytes")) and number(usage.get("active_caches_count"),0,2000),"invalid cache usage receipt")
    rows,total=cache_listing(pages)
    # Official usage aggregation can lag. Consistency with actual complete
    # listing is required, not an assumption that stale aggregate is current.
    require(total==usage["active_caches_size_in_bytes"] and len(rows)==usage["active_caches_count"],"cache usage/list disagree (possibly stale); no save")
    require(total+RESERVE<HEADROOM,"insufficient reserved headroom; no save")
    if key is not None:
        require(KEY_RE.fullmatch(key),"unapproved experiment cache key")
        require(not any(r["key"].startswith(key) or key.startswith(r["key"]) for r in rows),"existing exact/prefix cache namespace; no save")
    return {"quota_gb":LIMIT_GB,"current_bytes":total,"current_count":len(rows),"reserved_archive_bytes":RESERVE,"projected_upper_bytes":total+RESERVE,"quota_changed":False,"read_only":True}
def entry_proof(pages,key,expected=None,now=None):
    require(KEY_RE.fullmatch(key),"unapproved exact cache key")
    rows,_=cache_listing(pages)
    require(len(rows)==1,"exact key/ref cache entry not uniquely present")
    r=rows[0];v=r.get("version")
    require(r["key"]==key and r["ref"]==REF and r["size_in_bytes"]<=RESERVE and isinstance(v,str) and VERSION_RE.fullmatch(v),"cache exact reference/key/version/size mismatch")
    try:
        created=datetime.datetime.fromisoformat(r.get("created_at","").replace("Z","+00:00"))
        current=datetime.datetime.now(datetime.timezone.utc) if now is None else now
        require(created.tzinfo is not None and -60<=(current-created).total_seconds()<=7200,"cache entry not fresh experiment")
    except (ValueError,TypeError,AttributeError):raise Hold("unproved cache entry creation time")
    actual={"key":key,"ref":REF,"id":r["id"],"version":v,"bytes":r["size_in_bytes"]}
    if expected is not None:require(actual==expected,"fresh restore entry differs from exact seed receipt")
    return actual
def self_test():
    pos=neg=0
    def yes(f):
        nonlocal pos
        f();pos+=1
    def no(f):
        nonlocal neg
        try:f()
        except (Hold,ValueError,TypeError,KeyError,AttributeError):neg+=1;return
        raise AssertionError("unsafe quota/entry accepted")
    key="koc-webkit-apt-v9-123456-1-"+"a"*64
    limit={"max_cache_size_gb":10};usage={"full_name":REPO,"active_caches_size_in_bytes":0,"active_caches_count":0};empty=[{"total_count":0,"actions_caches":[]}]
    yes(lambda:quota_proof(limit,usage,empty,key))
    for bad in ({},{"max_cache_size_gb":11},{"max_cache_size_gb":9},{"max_cache_size_gb":"10"},{"max_cache_size_gb":True}):no(lambda bad=bad:quota_proof(bad,usage,empty,key))
    for bad in ({},dict(usage,full_name="other"),dict(usage,active_caches_count=1),dict(usage,active_caches_size_in_bytes=1),dict(usage,active_caches_size_in_bytes=-1)):no(lambda bad=bad:quota_proof(limit,bad,empty,key))
    row={"id":1,"ref":REF,"key":key,"size_in_bytes":221161870,"version":"b"*64,"created_at":"2026-12-30T02:00:00Z"}
    pages=[{"total_count":1,"actions_caches":[row]}];u=dict(usage,active_caches_count=1,active_caches_size_in_bytes=row["size_in_bytes"])
    yes(lambda:quota_proof(limit,u,pages,None))
    no(lambda:quota_proof(limit,u,pages,key))
    for k in (key+"-prefix",key[:-2]):no(lambda k=k:quota_proof(limit,u,[{"total_count":1,"actions_caches":[dict(row,key=k)]}],key))
    big=HEADROOM-RESERVE
    no(lambda:quota_proof(limit,dict(u,active_caches_size_in_bytes=big),[{"total_count":1,"actions_caches":[dict(row,size_in_bytes=big)]}]))
    no(lambda:cache_listing([{"total_count":2,"actions_caches":[row]}]))
    no(lambda:cache_listing([{"total_count":2,"actions_caches":[row,row]}]))
    no(lambda:cache_listing([{"total_count":1,"actions_caches":[dict(row,size_in_bytes=0)]}]))
    now=datetime.datetime.fromisoformat("2026-12-30T02:01:00+00:00")
    got=entry_proof(pages,key,now=now)
    yes(lambda:require(entry_proof(pages,key,got,now)==got,"exact cache ref/ID/version/size"))
    for changed in ({"ref":"refs/heads/main"},{"key":key+"-prefix"},{"version":"x"},{"size_in_bytes":RESERVE+1},{"created_at":"2026-12-29T00:00:00Z"},{"created_at":"bad"},{"created_at":"2026-12-30T04:00:00Z"}):
        no(lambda changed=changed:entry_proof([{"total_count":1,"actions_caches":[dict(row,**changed)]}],key,now=now))
    for changed in ({"id":2},{"version":"c"*64},{"bytes":1},{"ref":"refs/heads/main"}):
        no(lambda changed=changed:entry_proof(pages,key,dict(got,**changed),now))
    no(lambda:entry_proof(empty,key,now=now))
    no(lambda:entry_proof([{"total_count":2,"actions_caches":[row,dict(row,id=2)]}],key,now=now))
    print(json.dumps({"kind":"QUOTA_MODEL_PASS","positive":pos,"negative":neg},sort_keys=True))
def main():
    ap=argparse.ArgumentParser();ap.add_argument("--self-test",action="store_true");ap.add_argument("--quota",action="store_true");ap.add_argument("--entry",action="store_true");ap.add_argument("--key");ap.add_argument("--expected-id",type=int);ap.add_argument("--expected-version");ap.add_argument("--expected-bytes",type=int)
    o=ap.parse_args()
    require(sum((o.self_test,o.quota,o.entry))==1,"choose exactly one read-only mode")
    if o.self_test:self_test();return
    require(os.environ.get("GITHUB_REPOSITORY")==REPO and os.environ.get("GITHUB_REF")==REF and os.environ.get("GITHUB_EVENT_NAME")=="push" and os.environ.get("GITHUB_RUN_ATTEMPT")=="1","unapproved trusted experiment context")
    if o.quota:
        require(not any(x is not None for x in (o.expected_id,o.expected_version,o.expected_bytes)),"unexpected expected entry")
        result=quota_proof(get("cache/storage-limit"),get("cache/usage"),all_pages(),o.key)
    else:
        require(o.key and KEY_RE.fullmatch(o.key),"missing exact key")
        fields=(o.expected_id,o.expected_version,o.expected_bytes)
        require(all(x is None for x in fields) or all(x is not None for x in fields),"partial seed entry receipt")
        expected=None if all(x is None for x in fields) else {"key":o.key,"ref":REF,"id":o.expected_id,"version":o.expected_version,"bytes":o.expected_bytes}
        result=entry_proof([get("caches",{"key":o.key,"ref":REF,"per_page":100})],o.key,expected)
    print(json.dumps(result,sort_keys=True,separators=(",",":")))
if __name__=="__main__":
    try:main()
    except (Hold,ValueError,TypeError,KeyError,AttributeError,OSError) as e:
        print(json.dumps({"kind":"CACHE_READ_HOLD","reason":str(e) if isinstance(e,Hold) else type(e).__name__},sort_keys=True));raise SystemExit(1)
