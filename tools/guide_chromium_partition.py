#!/usr/bin/env python3
"""Fail-closed assignment of every discovered native Chromium fixture."""
import json
import re
import sys
from pathlib import Path

def partition(doc, discovered, shard, shards):
    if type(shards) is not int or shards != 4 or type(shard) is not int or not 0 <= shard < shards:
        raise ValueError("expected four shards and a valid shard index")
    if set(doc) != {"source", "run", "algorithm", "fixtures"} or not re.fullmatch(r"[0-9a-f]{7,40}", doc["source"]) or type(doc["run"]) is not int:
        raise ValueError("invalid manifest provenance")
    rows = doc["fixtures"]
    if not isinstance(rows, list) or not rows:
        raise ValueError("empty fixture manifest")
    paths = []
    for row in rows:
        if set(row) != {"path", "ms", "launches", "shard"}:
            raise ValueError("invalid fixture receipt fields")
        path = row["path"]
        if not isinstance(path, str) or not re.fullmatch(r"tools/check_[a-zA-Z0-9_]+_browser\.cjs", path):
            raise ValueError("invalid fixture path")
        if type(row["shard"]) is not int or not 0 <= row["shard"] < shards:
            raise ValueError("invalid assigned shard")
        if row["ms"] is None:
            if row["launches"] is not None:
                raise ValueError("unmeasured fixture has launch count")
        elif type(row["ms"]) is not int or row["ms"] < 0 or type(row["launches"]) is not int or row["launches"] <= 0:
            raise ValueError("invalid measured fixture receipt")
        paths.append(path)
    if paths != sorted(set(paths)) or paths != sorted(discovered):
        raise ValueError(f"manifest/glob mismatch (missing={sorted(set(discovered)-set(paths))}, stale={sorted(set(paths)-set(discovered))}, duplicate={len(paths)-len(set(paths))})")
    totals = [0] * shards
    counts = [0] * shards
    ordered = sorted(rows, key=lambda row: (row["ms"] is None, -(row["ms"] or 0), row["path"]))
    for row in ordered:
        expected = min(range(shards), key=lambda i: (totals[i], i))
        if row["ms"] is None:
            # Explicitly new, not measured: distribute by count across the
            # currently lightest-count measured bins, then measured load.
            expected = min(range(shards), key=lambda i: (counts[i], totals[i], i))
        if row["shard"] != expected:
            raise ValueError(f"assignment mismatch for {row['path']}: expected {expected}, got {row['shard']}")
        totals[expected] += row["ms"] or 0
        counts[expected] += 1
    result = [row["path"] for row in rows if row["shard"] == shard]
    if not result:
        raise ValueError("empty shard")
    return result

if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    doc = json.loads((root / "tools/guide_chromium_partition.json").read_text())
    paths = [p.relative_to(root).as_posix() for p in (root / "tools").glob("check_*_browser.cjs") if p.is_file()]
    print("\n".join(partition(doc, paths, int(sys.argv[1]), int(sys.argv[2]))))
