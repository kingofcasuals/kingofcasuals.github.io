#!/usr/bin/env python3
"""Build a normalized, bounded, static GitHub cache in a dedicated data checkout.

The workflow commits the entire update as one Git tree, never writes Pages or
the source branch, never uploads Actions artifacts, and never polls per visitor.
"""
from __future__ import annotations
import argparse
import json
from pathlib import Path
from faction_war_cache import FACTIONS, MAX_HISTORY, MAX_BYTES, encode, normalize, read_upstream, timestamp

CACHE_BRANCH = "faction-cache"
CACHE_ENDPOINT = "https://raw.githubusercontent.com/kingofcasuals/kingofcasuals.github.io/" + CACHE_BRANCH

def snapshot_name(at):
    timestamp(at)
    return at.replace(":", "-") + ".json"

def summary(frame):
    return {"at":frame["meta"]["last_update"],"total":len(frame["data"]),
            "counts":{k:sum(c["faction"]==k for c in frame["data"]) for k in FACTIONS}}

def read_json(path, limit=MAX_BYTES):
    if path.is_symlink() or not path.is_file() or path.stat().st_size>limit:
        raise ValueError("Missing, linked or oversized cache file: "+str(path))
    return json.loads(path.read_bytes())

def load(root):
    allowed={".git","latest.json","history.json","snapshots"}
    if not root.is_dir() or root.is_symlink() or any(p.name not in allowed for p in root.iterdir()):
        raise ValueError("Not a dedicated data checkout")
    paths=[root/"latest.json",root/"history.json",root/"snapshots"]
    if not any(p.exists() or p.is_symlink() for p in paths):return []
    if not paths[2].is_dir() or paths[2].is_symlink():raise ValueError("Missing snapshot directory")
    rows=read_json(paths[1],250_000)
    if not isinstance(rows,list) or not 1<=len(rows)<=MAX_HISTORY:raise ValueError("Invalid history index")
    frames=[]; names=set(); previous=-float("inf")
    for row in rows:
        at=row["at"]; t=timestamp(at); name=snapshot_name(at)
        if t<=previous or name in names:raise ValueError("Out-of-order history")
        raw=read_json(paths[2]/name); frame=normalize(raw)
        if raw!=frame or frame["meta"]["last_update"]!=at or row!=summary(frame):
            raise ValueError("Archive identity or summary mismatch")
        frames.append(frame);names.add(name);previous=t
    if {p.name for p in paths[2].iterdir()}!=names or read_json(paths[0])!=frames[-1]:
        raise ValueError("Archive contains extra files or mismatched latest")
    return frames

def collect(root, incoming, *, seed=None, limit=MAX_HISTORY):
    if not 1<=limit<=MAX_HISTORY:raise ValueError("Invalid retention")
    root=Path(root)
    stored=load(root); frames=stored[:]
    incoming=normalize(incoming)
    if not frames and seed is not None:
        seed=normalize(seed)
        if timestamp(seed["meta"]["last_update"])<=timestamp(incoming["meta"]["last_update"]):
            frames=[seed]
    if frames:
        last=frames[-1]; gap=timestamp(incoming["meta"]["last_update"])-timestamp(last["meta"]["last_update"])
        if gap<0 or (gap==0 and incoming!=last):raise ValueError("Older or conflicting upstream snapshot")
        if gap>0:frames.append(incoming)
    else:frames=[incoming]
    frames=frames[-limit:]
    if frames==stored:return False
    # Everything is validated before any write. The workflow never pushes if
    # any write or post-write validation fails; one commit publishes the tree.
    folder=root/"snapshots";folder.mkdir(exist_ok=True)
    keep={snapshot_name(f["meta"]["last_update"]) for f in frames}
    existing={p.name:p for p in folder.iterdir()}
    for f in frames:
        name=snapshot_name(f["meta"]["last_update"])
        if name not in existing:(folder/name).write_bytes(encode(f))
    for name,path in existing.items():
        if name not in keep:path.unlink()
    (root/"latest.json").write_bytes(encode(frames[-1]))
    (root/"history.json").write_bytes(encode([summary(f) for f in frames]))
    if load(root)!=frames:raise ValueError("Post-write archive verification failed")
    return True

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("checkout",type=Path)
    parser.add_argument("--seed",type=Path)
    args=parser.parse_args()
    seed=read_json(args.seed) if args.seed else None
    changed=collect(args.checkout,read_upstream(),seed=seed)
    frames=load(args.checkout)
    print("GGG observation",frames[-1]["meta"]["last_update"],"updated" if changed else "unchanged",len(frames),"retained")

if __name__=="__main__":main()
