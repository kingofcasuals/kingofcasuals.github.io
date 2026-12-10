"""Assemble the static guide without adding browser requests or a frontend toolchain."""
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
        **{f"<!-- @VIEW:{view}@ -->": (source / f"views/{view}.html").read_text(encoding="utf-8")
           for view in VIEWS},
    })


if __name__ == "__main__":
    sys.stdout.buffer.write(render().encode("utf-8"))
