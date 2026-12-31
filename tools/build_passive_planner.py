"""Generate or verify only the immutable passive-planner release assets."""
import argparse
import hashlib
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.parse import urlsplit
from archived_pick_review import archived_review_outputs

TOOLS = Path(__file__).resolve().parent
SOURCE = TOOLS / "passive_planner"
PUBLIC = TOOLS.parent / "docs" / "poe2" / "passive-map"
GRAPH_SOURCE = "568b170cc9eccdefd9a83aef051d8e047eafca1badd6016e0e77e22a839e4e9b"
GRAPH_DIGEST = "e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a"


def digest(content):
    return hashlib.sha256(content).hexdigest()


def interpolate(source, **values):
    for key, value in values.items():
        token = f"@{key.upper()}@".encode()
        if token not in source:
            raise SystemExit(f"Planner source does not contain {token.decode()}")
        source = source.replace(token, value.encode())
    if re.search(rb"@[A-Z_]+@", source):
        raise SystemExit("Planner source contains unresolved tokens")
    return source


def graph_data(raw):
    name = f"planner-graph.{GRAPH_DIGEST}.json"
    if raw is None:
        content = (PUBLIC / name).read_bytes()
    else:
        if digest(raw.read_bytes()) != GRAPH_SOURCE:
            raise SystemExit("Input is not the exact pinned GGG 1.0.1 data.json")
        with tempfile.TemporaryDirectory() as temp:
            subprocess.run([sys.executable, str(SOURCE / "build_graph.py"), str(raw), temp], check=True)
            manifest = json.loads((Path(temp) / "manifest.json").read_bytes())
            content = (Path(temp) / manifest["filename"]).read_bytes()
    if digest(content) != GRAPH_DIGEST:
        raise SystemExit("Planner graph does not reproduce its audited SHA-256")
    return content


def point_caps():
    """Inline pinned release rules. Null means no evidence-backed max configured."""
    caps = json.loads((SOURCE / "point-caps.json").read_text(encoding="utf-8"))
    if set(caps) != {"version", "graphCommit", "regular", "ascendancy"} or (
        caps["version"], caps["graphCommit"]
    ) != ("1.0.1", "1a72b08b75823aae3110523a81f164a99511e7e7"):
        raise SystemExit("Point caps need the exact guide version and graph commit")
    for pool in ("regular", "ascendancy"):
        rule = caps[pool]
        if rule is None:
            continue
        if isinstance(rule, dict) and rule.get("status") == "preview_standard":
            if (pool != "ascendancy" or set(rule) != {"limit", "status", "source", "corroboration", "evidence"}
                or type(rule["limit"]) is not int or rule["limit"] != 8
                or rule["source"] != "https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/45fa34211c8f920adbe704b239be1159bfb96861/src/Modules/Build.lua#L1026-L1063"
                or rule["corroboration"] != "https://poe2db.tw/us/Ascendancy_Points"
                or not isinstance(rule["evidence"], str) or not rule["evidence"].strip()):
                raise SystemExit("Earlier 1.0 planning budget must match both pinned witnesses and the reviewed eight-point limit")
            continue
        if not isinstance(rule, dict) or set(rule) != {"limit", "source", "evidence"}:
            raise SystemExit(f"Point cap {pool} needs limit, official source and exact evidence")
        if type(rule["limit"]) is not int or not 0 <= rule["limit"] <= 2**53-1:
            raise SystemExit(f"Invalid point cap for {pool}")
        if not all(isinstance(rule[k], str) and rule[k].strip() for k in ("source", "evidence")):
            raise SystemExit(f"Missing point cap evidence for {pool}")
        url = urlsplit(rule["source"])
        if url.scheme != "https" or url.netloc not in {"pathofexile2.com", "www.pathofexile2.com", "pathofexile.com", "www.pathofexile.com"} or url.path in {"", "/"}:
            raise SystemExit(f"Point cap {pool} requires the exact GGG source page")
    return json.dumps(caps, ensure_ascii=True, separators=(",", ":"))

def release_promo():
    """Keep the guide and planner on the same promo, assets and cutoff."""
    package = PUBLIC.parent
    html = (package / "index.html").read_text(encoding="utf-8")
    match = re.search(r'<template id="release-streamer-promo-template"[^>]*>.*?</template>', html, re.S)
    if match is None:
        return "", "", ""
    template = re.sub(r'(data-(?:poster|video)=")\./assets/', r'\1../assets/', match[0])
    js = (package / "guide.js").read_text(encoding="utf-8")
    start = js.index("function initReleaseStreamerPromo(){")
    call = "\ninitReleaseStreamerPromo();"
    script = js[start:js.index(call, start) + len(call)].replace(
        ".pager-bar button:not([disabled])", "header a[href]")
    css = (package / "guide.css").read_text(encoding="utf-8")
    start = css.index(".release-streamer-promo {")
    stop = css.index("\n/* Official base-class scenes", start)
    style = (":root{--text-secondary:#b6c1d3;--bg-panel:var(--card);--border-dim:var(--line)}\n" + css[start:stop])
    return template, script, style


def jewel_radius_metadata(graph):
    records = json.loads((SOURCE / "jewel-radii.json").read_text(encoding="utf-8"))
    if set(records) != {"version", "tiers"} or records["version"] != "1.0.1":
        raise SystemExit("Jewel radius entries must match the planner game version")
    tiers = records["tiers"]
    if not isinstance(tiers, list):
        raise SystemExit("Missing jewel radius tier list")
    labels = set()
    for record in tiers:
        if (set(record) != {"name", "treeUnits", "source"} or
            record["name"] not in {"Small", "Medium", "Large", "Very Large"} or
            record["name"] in labels or
            type(record["treeUnits"]) not in {float, int} or not 0 < record["treeUnits"] < 10000 or
            urlsplit(record["source"]).scheme != "https" or not urlsplit(record["source"]).netloc):
            raise SystemExit("Jewel radius tiers need distinct names, exact tree units, and versioned evidence")
        labels.add(record["name"])
    nodes = json.loads(graph)["nodes"]
    sockets = [i for i, n in nodes.items() if n["kind"] == "jewel-socket" and
               n["allocatable"] and n["name"] == "[Jewel] Socket" and
               not n["constraint"] and n["flags"] == {"isJewelSocket": True}]
    return json.dumps({"sockets": sockets, "tiers": tiers}, separators=(",", ":"))


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--write", action="store_true", help="Update the authored immutable bundle")
    cli.add_argument("--raw", type=Path, help="Rebuild graph from exact pinned GGG data.json; default verifies checked-in graph")
    args = cli.parse_args()
    outputs = {}

    def generated(stem, extension, content):
        name = f"{stem}.{digest(content)}.{extension}"
        outputs[name] = content
        return name

    promo_template, promo_script, promo_style = release_promo()
    graph_bytes = graph_data(args.raw)
    graph = generated("planner-graph", "json", graph_bytes)
    engine = generated("planner-engine", "mjs", (SOURCE / "engine.mjs").read_bytes())
    summary = generated("planner-summary", "mjs", (SOURCE / "summary.mjs").read_bytes())
    loader = generated("planner-loader", "mjs", interpolate((SOURCE / "loader.mjs").read_bytes(), graph_digest=GRAPH_DIGEST))
    script = generated("map", "js", interpolate((SOURCE / "map.js").read_bytes(), graph=graph, engine=engine, summary=summary, loader=loader, point_caps=point_caps(), jewel_radius=jewel_radius_metadata(graph_bytes)) + (("\n" + promo_script + "\n").encode() if promo_script else b""))
    style = generated("map", "css", (SOURCE / "map.css").read_bytes() + (("\n" + promo_style + "\n").encode() if promo_style else b""))
    outputs["index.html"] = interpolate((SOURCE / "index.html").read_bytes(), map_js=script, map_css=style, promo_template=promo_template)
    for name, content in outputs.items():
        path = PUBLIC / name
        if args.write:
            path.write_bytes(content)
        elif not path.is_file() or path.read_bytes() != content:
            raise SystemExit(f"Planner bundle drift: {path.relative_to(TOOLS.parent)} (run {Path(__file__).name} --write)")
    print(f"PASS {len(outputs)} exact generated planner assets")
    archived_outputs = archived_review_outputs(PUBLIC, SOURCE)
    for name, content in archived_outputs.items():
        path = PUBLIC / name
        if args.write:
            if name != "preview-1.0.0.html" and path.exists() and path.read_bytes() != content:
                raise SystemExit(f"Refusing to replace immutable archive asset: {name}")
            path.write_bytes(content)
        elif not path.is_file() or path.read_bytes() != content:
            raise SystemExit(f"Archived planner bundle drift: {path.relative_to(TOOLS.parent)} (run {Path(__file__).name} --write)")
    print(f"PASS {len(archived_outputs)} exact generated archived comparison assets")


if __name__ == "__main__":
    main()
