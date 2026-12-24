"""Assemble the static guide without adding browser requests or a frontend toolchain."""
import hashlib
import html
import json
import re
import sys
from pathlib import Path

SOURCE = Path(__file__).resolve().parents[1] / "docs" / "poe2"
VIEWS = ("overview", "analytics", "classes", "p100", "tips", "archive", "search-roadmap", "media")
SOURCE_FILES = ("index.html", "guide.css", "guide.js", "twitch-player.css", "twitch-player.js",
                "guide-backdrop.css", "guide-backdrop.js",
                "ledger.json", "numeric-manifest.json",
                *(f"views/{view}.html" for view in VIEWS))


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"Duplicate JSON key: {key}")
        result[key] = value
    return result


def inline_json(path):
    data = json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=unique_object)
    return escape_json(data)


def escape_json(value):
    # Prevent a later data record from ending the inline script. Current valid
    # HTML snippets in patch records keep their exact existing representation.
    data = json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    return re.sub(r"<(?=/?script(?:[\s/>]|$)|!--)", lambda _: r"\u003c", data, flags=re.I).replace("\u2028", r"\u2028").replace("\u2029", r"\u2029")


def substitute(text, replacements):
    for token in replacements:
        if text.count(token) != 1:
            raise ValueError(f"Expected exactly one {token} source marker")
    # Single pass: a marker mentioned in the ledger is not a template token.
    return re.sub("|".join(map(re.escape, replacements)), lambda m: replacements[m[0]], text)


def ascendancy_preview_inputs(source):
    js = (source / "guide.js").read_text(encoding="utf-8")
    files = json.loads(re.search(r"^const OFFICIAL_PREVIEW_STATS_FILES=(.*);$", js, re.M)[1])
    options = json.loads(re.search(r"^const OFFICIAL_PREVIEW_OPTIONS=(.*);$", js, re.M)[1])
    tree = re.search(r"const PASSIVE_EXPORT_FILE='([^']+)'", js)[1]
    graph_path = source / "passive-map" / "planner-graph.367fdb33de88dbc23712f27d787c1f716a5d7813d4e86d26bcfc126e880587d5.json"  # The Classes preview shards remain the earlier 1.0 release.
    return {
        name: source / "data" / filename for name, filename in files.items()
    }, options, source / "data" / tree, graph_path


def render_source_files(source):
    files, _, tree, graph = ascendancy_preview_inputs(source)
    return (*SOURCE_FILES, *(p.relative_to(source) for p in (*files.values(), tree, graph)))


def ascendancy_search_index(source):
    """Join the preview files to the exact node links used by the text viewer."""
    files, options, tree, graph_path = ascendancy_preview_inputs(source)

    def verified(path):
        raw = path.read_bytes()
        if path.is_symlink() or path.name.split(".")[-2] != hashlib.sha256(raw).hexdigest():
            raise ValueError(f"Invalid preview input: {path}")
        return json.loads(raw, object_pairs_hook=unique_object)
    viewer = verified(tree)["rows"]
    graph = verified(graph_path)
    lookup = {row["rawMetadataId"]: key for key, row in graph["nodes"].items() if row["ascendancyId"]}
    result, seen = [], set()
    for name, file in files.items():
        shard = verified(file)
        asc = graph["ascendancies"][shard["id"]]
        if name != shard["name"] or name != asc["name"]:
            raise ValueError(f"Wrong Ascendancy for {file}")
        rows = []
        for point in shard["nodes"]:
            if point["start"]:
                continue
            key = lookup[point["id"]]
            if (key in seen or graph["nodes"][key]["ascendancyId"] != shard["id"]
                    or viewer[key][:4] != [point["name"], point["stats"], "ascendancy", name]
                    or not point["stats"] and options[key][0] != point["id"]):
                raise ValueError(f"Inconsistent Ascendancy point {key}")
            seen.add(key)
            rows.append([key, point["name"], point["stats"]])
        result.append([graph["classes"][asc["classId"]]["name"], name, rows])
    return result


def render_view(source, view):
    fragment = (source / f"views/{view}.html").read_text(encoding="utf-8")
    if view == "search-roadmap" and "<!-- @ASCENDANCY_SEARCH@ -->" in fragment:
        # Keep the generated index in the lazy Search fragment, not the Home bundle.
        fragment = substitute(fragment, {"<!-- @ASCENDANCY_SEARCH@ -->":
            html.escape(escape_json(ascendancy_search_index(source)), quote=False)})
    return fragment


def render(source=SOURCE):
    source = Path(source)
    for filename in SOURCE_FILES:
        path = source / filename
        if path.is_symlink() or not path.is_file():
            raise ValueError(f"Missing or unexpected link: {path}")
    css = (source / "guide.css").read_text(encoding="utf-8")
    js = (source / "guide.js").read_text(encoding="utf-8")
    css += "\n" + (source / "twitch-player.css").read_text(encoding="utf-8")
    js += "\n;\n" + (source / "twitch-player.js").read_text(encoding="utf-8")
    css += "\n" + (source / "guide-backdrop.css").read_text(encoding="utf-8")
    js += "\n;\n" + (source / "guide-backdrop.js").read_text(encoding="utf-8")
    if re.search(r"</style[\s/>]", css, re.I) or re.search(r"</script[\s/>]", js, re.I):
        raise ValueError("Inline asset contains an HTML closing tag")
    script = substitute(js, {
        "/* @LEDGER@ */": inline_json(source / "ledger.json"),
        "/* @NUMERIC_MANIFEST@ */": inline_json(source / "numeric-manifest.json"),
    })
    return substitute((source / "index.html").read_text(encoding="utf-8"), {
        "/* @GUIDE_CSS@ */": css,
        "/* @GUIDE_JS@ */": script,
        **{f"<!-- @VIEW:{view}@ -->": render_view(source, view)
           for view in VIEWS},
    })


if __name__ == "__main__":
    sys.stdout.buffer.write(render().encode("utf-8"))
