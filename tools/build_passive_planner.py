"""Generate or verify only the immutable passive-planner release assets."""
import argparse
import hashlib
import json
import math
import re
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.parse import urlsplit

TOOLS = Path(__file__).resolve().parent
SOURCE = TOOLS / "passive_planner"
PUBLIC = TOOLS.parent / "docs" / "poe2" / "passive-map"
GRAPH_SOURCE = "765bcfa6f95d7361d8f0dbd820a38b32fe0a02ecf616bfbac75eba4b8e0f5966"
GRAPH_DIGEST = "367fdb33de88dbc23712f27d787c1f716a5d7813d4e86d26bcfc126e880587d5"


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
            raise SystemExit("Input is not the exact pinned GGG preview data.json")
        with tempfile.TemporaryDirectory() as temp:
            subprocess.run([sys.executable, str(SOURCE / "build_graph.py"), str(raw), temp], check=True)
            manifest = json.loads((Path(temp) / "manifest.json").read_bytes())
            content = (Path(temp) / manifest["filename"]).read_bytes()
    if digest(content) != GRAPH_DIGEST:
        raise SystemExit("Planner graph does not reproduce its audited SHA-256")
    return content


def point_caps():
    """Inline pinned release rules. Null means no evidence-backed max configured."""
    caps = json.loads((SOURCE / "point-caps.json").read_text())
    if set(caps) != {"version", "graphCommit", "regular", "ascendancy"} or (
        caps["version"], caps["graphCommit"]
    ) != ("1.0.0", "73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18"):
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
                raise SystemExit("Preview Ascendancy cap must match both pinned witnesses and the reviewed eight-point limit")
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
    html = (package / "index.html").read_text()
    match = re.search(r'<template id="release-streamer-promo-template"[^>]*>.*?</template>', html, re.S)
    if match is None:
        return "", "", ""
    template = re.sub(r'(data-(?:poster|video)=")\./assets/', r'\1../assets/', match[0])
    js = (package / "guide.js").read_text()
    start = js.index("function initReleaseStreamerPromo(){")
    call = "\ninitReleaseStreamerPromo();"
    script = js[start:js.index(call, start) + len(call)].replace(
        ".pager-bar button:not([disabled])", "header a[href]")
    css = (package / "guide.css").read_text()
    start = css.index(".release-streamer-promo {")
    stop = css.index("\n/* Official base-class scenes", start)
    style = (":root{--text-secondary:#b6c1d3;--bg-panel:var(--card);--border-dim:var(--line)}\n" + css[start:stop])
    return template, script, style


def jewel_radius_metadata(graph):
    records = json.loads((SOURCE / "jewel-radii.json").read_text())
    if set(records) != {"version", "tiers"} or records["version"] != "1.0.0":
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


def portrait_metadata(graph_bytes, map_bytes):
    manifest = json.loads((SOURCE / "portraits.json").read_text())
    graph = json.loads(graph_bytes)
    visual = json.loads(map_bytes)["nodes"]
    rows = manifest["rows"]
    sha = manifest["asset_sha256"]
    if manifest["commit"] != graph["source"]["commit"] or not re.fullmatch(r"[a-f0-9]{64}", sha):
        raise SystemExit("Portrait manifest is not pinned to the planner export")
    asset = f"portraits.{sha}.webp"
    path = PUBLIC / asset
    if path.is_symlink() or not path.is_file():
        raise SystemExit("Missing pinned portrait atlas")
    art = path.read_bytes()
    if digest(art) != sha or len(art) > 600_000 or art[:4] != b"RIFF" or art[8:12] != b"WEBP":
        raise SystemExit("Invalid portrait atlas bytes")
    w, h = manifest["image_size"]
    used = set()
    def sprite(row):
        rect = row["packed_rect"]
        x, y, a, b = rect
        if (not all(type(n) is int for n in rect) or x < 0 or y < 0 or a != 320 or b != 320
            or x % a or y % b or x + a > w or y + b > h or (x, y) in used):
            raise SystemExit("Portrait atlas has an unsafe or duplicate cell")
        used.add((x, y))
        return rect
    classes, asc = {}, {}
    for c in graph["classes"].values():
        if c["previewStatus"] != "normal":
            continue
        row = rows[c["name"].lower()]
        if row["type"] != "class" or row["name"] != c["name"]:
            raise SystemExit("Class portrait identity changed")
        classes[c["id"]] = sprite(row)
    for a in graph["ascendancies"].values():
        if a["previewStatus"] not in {"normal", "override-lineage"}:
            continue
        row = rows[a["id"]]
        if row["name"] != a["name"] or row["class"] != graph["classes"][a["classId"]]["name"]:
            raise SystemExit("Ascendancy portrait identity changed")
        anchor = None
        if a["previewStatus"] == "normal":
            ((node, x, y),) = row["start"]
            ox, oy = row["ggg_offset"]
            coord = visual.get(str(node))
            if (str(node) != a["startId"] or not coord or row["type"] != "ascendancy"
                or not all(math.isfinite(v) for v in (x, y, ox, oy))
                or not (math.isclose(coord[0], x, abs_tol=.015) and math.isclose(coord[1], y, abs_tol=.015))):
                raise SystemExit("Ascendancy portrait anchor does not match the exact tree")
            anchor = [x + ox, y + oy]
        elif row["type"] != "variant" or row["start"]:
            raise SystemExit("Unexpected separate variant portrait anchor")
        asc[a["id"]] = {"rect": sprite(row), "anchor": anchor}
    if (len(classes), len(asc), len(used), len(rows)) != (10, 27, 37, 37):
        raise SystemExit("The exact portrait roster changed")
    return asset, json.dumps({"classes": classes, "asc": asc}, separators=(",", ":"))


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
    map_source = (SOURCE / "map.js").read_bytes()
    map_file = re.search(rb"const treeFile='\./(tree\.[a-f0-9]{64}\.json)';", map_source).group(1).decode()
    portrait_asset, portraits = portrait_metadata(graph_bytes, (PUBLIC / map_file).read_bytes())
    script = generated("map", "js", interpolate((SOURCE / "map.js").read_bytes(), graph=graph, engine=engine, summary=summary, loader=loader, point_caps=point_caps(), jewel_radius=jewel_radius_metadata(graph_bytes), portrait_atlas=portrait_asset, portraits=portraits) + (("\n" + promo_script + "\n").encode() if promo_script else b""))
    style = generated("map", "css", (SOURCE / "map.css").read_bytes() + (("\n" + promo_style + "\n").encode() if promo_style else b""))
    outputs["index.html"] = interpolate((SOURCE / "index.html").read_bytes(), map_js=script, map_css=style, promo_template=promo_template)
    for name, content in outputs.items():
        path = PUBLIC / name
        if args.write:
            path.write_bytes(content)
        elif not path.is_file() or path.read_bytes() != content:
            raise SystemExit(f"Planner bundle drift: {path.relative_to(TOOLS.parent)} (run {Path(__file__).name} --write)")
    print(f"PASS {len(outputs)} exact generated planner assets")


if __name__ == "__main__":
    main()
