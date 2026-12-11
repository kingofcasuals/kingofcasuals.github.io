"""Generate or verify only the immutable passive-planner release assets."""
import argparse
import hashlib
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
SOURCE = TOOLS / "passive_planner"
PUBLIC = TOOLS.parent / "docs" / "poe2" / "passive-map"
GRAPH_SOURCE = "765bcfa6f95d7361d8f0dbd820a38b32fe0a02ecf616bfbac75eba4b8e0f5966"
GRAPH_DIGEST = "c08ded446b7a26c413000de310dd2493e3c6c154939b88711da6a5848a4c63e0"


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

    graph = generated("planner-graph", "json", graph_data(args.raw))
    engine = generated("planner-engine", "mjs", (SOURCE / "engine.mjs").read_bytes())
    summary = generated("planner-summary", "mjs", (SOURCE / "summary.mjs").read_bytes())
    loader = generated("planner-loader", "mjs", interpolate((SOURCE / "loader.mjs").read_bytes(), graph_digest=GRAPH_DIGEST))
    script = generated("map", "js", interpolate((SOURCE / "map.js").read_bytes(), graph=graph, engine=engine, summary=summary, loader=loader))
    style = generated("map", "css", (SOURCE / "map.css").read_bytes())
    outputs["index.html"] = interpolate((SOURCE / "index.html").read_bytes(), map_js=script, map_css=style)
    for name, content in outputs.items():
        path = PUBLIC / name
        if args.write:
            path.write_bytes(content)
        elif not path.is_file() or path.read_bytes() != content:
            raise SystemExit(f"Planner bundle drift: {path.relative_to(TOOLS.parent)} (run {Path(__file__).name} --write)")
    print(f"PASS {len(outputs)} exact generated planner assets")


if __name__ == "__main__":
    main()
