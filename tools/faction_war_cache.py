#!/usr/bin/env python3
"""Read-only, bounded cache for GGG's Conquerors castle API.

Run separately from Pages; the browser never writes or chooses an upstream URL.
No third-party Python dependencies. Source timestamps, not requests, define history.
"""
from __future__ import annotations
import argparse
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from urllib.error import HTTPError
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import ssl
import sys
import threading
import time
from urllib.parse import urlsplit, parse_qs
from urllib.request import Request, urlopen

SOURCE = "https://web.poecdn.com/api/endgame-castles/Conquerors%20of%20Wraeclast"
FACTIONS = ("Karui", "Ezomyte", "Maraketh")
POLL_SECONDS = 300
MAX_HISTORY = 576
MAX_BYTES = 1_500_000
STAMP = re.compile(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z\Z")

def timestamp(value):
    if not isinstance(value, str) or not STAMP.fullmatch(value):
        raise ValueError("Invalid timestamp")
    return datetime.fromisoformat(value.replace("Z", "+00:00")).timestamp()

def integer(value, minimum, maximum):
    return type(value) is int and minimum <= value <= maximum

def normalize(raw, now=None):
    now = time.time() if now is None else now
    if not isinstance(raw, dict) or not isinstance(raw.get("meta"), dict) or not isinstance(raw.get("data"), list) or not 1 <= len(raw["data"]) <= 1000:
        raise ValueError("Invalid castle feed")
    at = raw["meta"].get("last_update")
    ms = timestamp(at)
    if ms > now + 300:
        raise ValueError("Future source timestamp")
    ids, coords, rows = set(), set(), []
    for c in raw["data"]:
        if not isinstance(c, dict):
            raise ValueError("Invalid castle row")
        i, x, y = c.get("index"), c.get("block_x"), c.get("block_y")
        if not integer(i,0,1_000_000) or i in ids or not integer(x,-10000,10000) or not integer(y,-10000,10000) or (x,y) in coords:
            raise ValueError("Invalid castle identity")
        ids.add(i); coords.add((x,y))
        faction, captured, strength, commanders = (c.get(k) for k in ("faction","captured","relative_strength","commanders"))
        flags, adjacent = c.get("flags"), c.get("adjacent_castle_indices")
        if faction not in FACTIONS or timestamp(captured) > ms+300 or type(strength) not in (int,float) or not 0 <= strength <= 1 or not integer(commanders,0,1_000_000_000):
            raise ValueError("Invalid castle properties")
        if not isinstance(adjacent,list) or len(adjacent)>1000 or any(not integer(a,0,1_000_000) or a==i for a in adjacent) or len(set(adjacent))!=len(adjacent):
            raise ValueError("Invalid adjacency")
        if not isinstance(flags,dict) or any(not re.fullmatch(r"[A-Za-z][A-Za-z0-9_]{0,63}", k) or type(v) is not bool for k,v in flags.items()):
            raise ValueError("Invalid castle flags")
        row = dict(index=i,block_x=x,block_y=y,captured=captured,faction=faction,relative_strength=strength,commanders=commanders,adjacent_castle_indices=sorted(adjacent),flags=dict(sorted(flags.items())))
        if "weapon_ready_at" in c:
            timestamp(c["weapon_ready_at"])
            row["weapon_ready_at"] = c["weapon_ready_at"]
        rows.append(row)  # Do not retain or redistribute account identifiers.
    if any(a not in ids for c in rows for a in c["adjacent_castle_indices"]):
        raise ValueError("Incomplete castle network")
    return {"meta":{"last_update":at},"data":sorted(rows,key=lambda c:c["index"])}

def encode(value):
    return (json.dumps(value,ensure_ascii=False,allow_nan=False,separators=(",",":"))+"\n").encode("utf-8")

class CollectionIdentityUnavailable(ValueError):
    pass

class UpstreamDeferred(Exception):
    def __init__(self, not_before):
        super().__init__("Upstream requested a later collection time")
        self.not_before=not_before

def collection_agent(value=None):
    if value is None:value=os.environ.get("FACTION_WAR_USER_AGENT","")
    if not isinstance(value,str) or not re.fullmatch(r"OAuth [A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+ \(contact: [^\r\n()]+\)(?: [^\r\n]+)?",value):
        raise CollectionIdentityUnavailable("GGG API identification unavailable; recurring collection disabled")
    return value

def retry_not_before(headers, now=None):
    now=time.time() if now is None else now
    delays=[]
    retry=headers.get("Retry-After","")
    if retry:
        try:
            if re.fullmatch(r"[0-9]+",retry.strip()):delays.append(int(retry.strip()))
            else:
                dt=parsedate_to_datetime(retry)
                if dt.tzinfo is None:dt=dt.replace(tzinfo=timezone.utc)
                delays.append(max(0,dt.timestamp()-now))
        except (ValueError,OverflowError,TypeError):pass
    # Official dynamic rate-limit states: hit count, interval, remaining active restriction.
    for rule in headers.get("X-Rate-Limit-Rules","").split(","):
        rule=rule.strip()
        if not re.fullmatch(r"[A-Za-z0-9_-]+",rule):continue
        for state in headers.get("X-Rate-Limit-"+rule+"-State","").split(","):
            if re.fullmatch(r"[0-9]+:[0-9]+:[0-9]+",state.strip()):
                delays.append(int(state.strip().split(":")[2]))
    import math
    # Never resume before a header; if no trustworthy instruction, conservatively wait 30 min.
    return math.ceil(now+max([POLL_SECONDS]+delays if delays else [1800]))

def read_upstream():
    agent=collection_agent()
    context=ssl.create_default_context(cafile=os.environ.get("SSL_CERT_FILE") or None)
    req=Request(SOURCE,headers={"Accept":"application/json","User-Agent":agent})
    try:
        with urlopen(req,timeout=15,context=context) as response:
            if response.geturl()!=SOURCE or response.headers.get_content_type()!="application/json":
                raise ValueError("Unexpected upstream response")
            chunk=response.read(MAX_BYTES+1)
            if len(chunk)>MAX_BYTES:
                raise ValueError("Oversized upstream response")
            return normalize(json.loads(chunk))
    except HTTPError as err:
        if err.code in (429,503):raise UpstreamDeferred(retry_not_before(err.headers or {})) from None
        raise

class Cache:
    def __init__(self,path,seed=None,limit=MAX_HISTORY):
        self.path=Path(path);self.limit=limit;self.lock=threading.RLock();self.frames=[]
        # Fail closed on a damaged archive, but preserve the on-disk evidence.
        # Do not replace it with a new empty or half-valid file.
        if self.path.exists():
            stored=json.loads(self.path.read_bytes())
            if not isinstance(stored,list) or not 1<=len(stored)<=MAX_HISTORY:
                raise ValueError("Invalid stored history")
            for raw in stored:
                self._append(normalize(raw))
        if seed:
            frame=normalize(json.loads(Path(seed).read_bytes()))
            if not self.frames or timestamp(frame["meta"]["last_update"])>timestamp(self.frames[-1]["meta"]["last_update"]):
                self.accept(frame)
    def _append(self,frame):
        if self.frames:
            previous=self.frames[-1]
            gap=timestamp(frame["meta"]["last_update"])-timestamp(previous["meta"]["last_update"])
            if gap<0 or (gap==0 and frame!=previous):
                raise ValueError("Older or conflicting snapshot")
            if gap==0:return False
        self.frames=(self.frames+[frame])[-self.limit:]
        return True
    def accept(self,frame):
        frame=normalize(frame)
        with self.lock:
            prior=self.frames[:]
            if not self._append(frame):return False
            try:
                self.path.parent.mkdir(parents=True,exist_ok=True)
                temp=self.path.with_name(self.path.name+".tmp")
                with temp.open("wb") as f:
                    f.write(encode(self.frames));f.flush();os.fsync(f.fileno())
                os.replace(temp,self.path)
            except Exception:
                self.frames=prior
                raise
            return True
    def latest(self):
        with self.lock:return self.frames[-1] if self.frames else None
    def index(self):
        with self.lock:
            return [{"at":f["meta"]["last_update"],"total":sum(c["flags"].get("Destroyed") is not True for c in f["data"]),"counts":{k:sum(c["faction"]==k and c["flags"].get("Destroyed") is not True for c in f["data"]) for k in FACTIONS}} for f in self.frames]
    def get(self,at):
        with self.lock:return next((f for f in self.frames if f["meta"]["last_update"]==at),None)

def poll(cache, stop):
    wait=POLL_SECONDS
    while not stop.is_set():
        try:
            changed=cache.accept(read_upstream())
            print("GGG observation",cache.latest()["meta"]["last_update"],"stored" if changed else "unchanged",flush=True)
            wait=POLL_SECONDS
        except CollectionIdentityUnavailable:
            print("GGG collection disabled: identification unavailable",file=sys.stderr,flush=True)
            return
        except UpstreamDeferred as exc:
            wait=max(POLL_SECONDS,exc.not_before-time.time())
            print("GGG requested a collection delay",file=sys.stderr,flush=True)
        except Exception as exc:
            print("GGG poll failed:",type(exc).__name__,file=sys.stderr,flush=True)
            wait=min(1800,max(POLL_SECONDS,wait*2))
        stop.wait(wait)

class BoundedHTTPServer(ThreadingHTTPServer):
    """Bound public connections; a slow visitor never schedules an upstream call."""
    daemon_threads=True
    def __init__(self, *args, **kwargs):
        self.slots=threading.BoundedSemaphore(32)
        super().__init__(*args, **kwargs)
    def get_request(self):
        sock,address=super().get_request()
        sock.settimeout(10)
        return sock,address
    def process_request(self, request, client_address):
        if not self.slots.acquire(blocking=False):
            try:request.sendall(b"HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\nContent-Length: 0\r\n\r\n")
            except OSError:pass
            finally:self.shutdown_request(request)
            return
        try:super().process_request(request,client_address)
        except Exception:
            self.slots.release()
            raise
    def process_request_thread(self,request,client_address):
        try:super().process_request_thread(request,client_address)
        finally:self.slots.release()

def handler_factory(cache,origins):
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            url=urlsplit(self.path); value=None;status=200
            if url.path=="/api/latest" and not url.query:value=cache.latest()
            elif url.path=="/api/history" and not url.query:value=cache.index()
            elif url.path=="/api/snapshot":
                try:
                    query=parse_qs(url.query,strict_parsing=True,max_num_fields=2)
                    if set(query)!={"at"} or len(query["at"])!=1:raise ValueError()
                    at=query["at"][0];timestamp(at);value=cache.get(at)
                except ValueError:status=400;value={"error":"Invalid snapshot identity"}
                if value is None:status=404;value={"error":"Snapshot not retained"}
            elif url.path=="/health" and not url.query:
                latest=cache.latest()
                value={"source_update":latest["meta"]["last_update"] if latest else None}
                status=200 if latest and time.time()-timestamp(latest["meta"]["last_update"])<=900 else 503
            else:status=404;value={"error":"Not found"}
            if value is None:status=503;value={"error":"No verified snapshot"}
            data=encode(value);self.send_response(status)
            self.send_header("Content-Type","application/json; charset=utf-8")
            self.send_header("X-Content-Type-Options","nosniff")
            self.send_header("Cache-Control","public, max-age=60" if status==200 else "no-store")
            self.send_header("Vary","Origin")
            origin=self.headers.get("Origin")
            if origin in origins:self.send_header("Access-Control-Allow-Origin",origin)
            self.send_header("Content-Length",str(len(data)));self.end_headers()
            self.wfile.write(data)
        def log_message(self,fmt,*args):
            # No query strings, visitor IPs or account identifiers in application logs.
            pass
    return Handler

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--state",default=os.environ.get("FACTION_WAR_STATE","faction-war-history.json"))
    ap.add_argument("--seed",default=str(Path(__file__).parents[1]/"docs/poe2/faction-war/snapshot.json"))
    ap.add_argument("--host",default="127.0.0.1");ap.add_argument("--port",type=int,default=int(os.environ.get("PORT","8791")))
    ap.add_argument("--origin",action="append",default=["https://kingofcasuals.github.io"])
    ap.add_argument("--once",action="store_true")
    args=ap.parse_args();cache=Cache(args.state,args.seed)
    if args.once:
        cache.accept(read_upstream());print(cache.latest()["meta"]["last_update"]);return
    stop=threading.Event()
    server=BoundedHTTPServer((args.host,args.port),handler_factory(cache,set(args.origin)))
    worker=threading.Thread(target=poll,args=(cache,stop),daemon=True);worker.start()
    print("Faction War cache listening on",args.port,flush=True)
    try:server.serve_forever()
    except KeyboardInterrupt:pass
    finally:stop.set();server.server_close()
if __name__=="__main__":main()
