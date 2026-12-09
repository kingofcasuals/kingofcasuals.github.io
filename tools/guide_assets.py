"""Content-address the CSS, ledger and JavaScript of the published guide."""
import base64
import hashlib
import json
import re
from urllib.parse import urlsplit

from render_guide import VIEWS

STYLE = re.compile(r"<style>([\s\S]*?)</style>")
SCRIPT = re.compile(r"<script>([\s\S]*?)</script>")
COLD_HOME = re.compile(r"<script>window\.guideColdHome=.*?</script>\n")
COLD_HOME_APP_MARKER = "const early=window.guideColdHome;"
LEDGER = re.compile(r"(?m)^const DATA = (\{.*\});\n")
DIGEST = "[0-9a-f]{64}"
SRI = r"sha256-[A-Za-z0-9+/]{43}="
FILENAMES = {"style": ("guide", "css"), "ledger": ("ledger", "js"), "app": ("guide", "js")}
PATH = {key: rf"assets/{name}\.({DIGEST})\.{ext}" for key, (name, ext) in FILENAMES.items()}
VIEW_MANIFEST = re.compile(r"(?m)^const GUIDE_VIEW_ASSETS=(\{.*\});$")
RETAINED_VIEW = re.compile(rf"views/(?:{'|'.join(map(re.escape,VIEWS))})\.({DIGEST})\.html")
RETAINED_ASSET = re.compile(rf"assets/(?:guide|ledger|entry-art)\.({DIGEST})\.(?:css|js)")
ENTRY_ART_EMPTY = 'const GUIDE_ENTRY_ART_ASSET="";'
ENTRY_ART_IDS_EMPTY = 'const GUIDE_ENTRY_ART_IDS=[];'
ENTRY_ART_IDS_DECL = re.compile(r'^const GUIDE_ENTRY_ART_IDS=.*?;$', re.M)
ENTRY_ART_RECORDS = re.compile(r'^const ENTRY_ART=Object\.freeze\((\{[\s\S]*?^\})\);$', re.M)
ENTRY_ART_DECL = re.compile(r'^const GUIDE_ENTRY_ART_ASSET=.*?;$', re.M)
ENTRY_ART_PATH = re.compile(rf'const GUIDE_ENTRY_ART_ASSET="\./(assets/entry-art\.({DIGEST})\.js)";')


def only(pattern, text):
    results = list(pattern.finditer(text))
    if len(results) != 1:
        raise ValueError(f"Expected one match for {pattern.pattern}")
    return results[0]


def integrity(payload):
    digest = hashlib.sha256(payload)
    return digest.hexdigest(), "sha256-" + base64.b64encode(digest.digest()).decode("ascii")


def entry_art_ids(payload):
    records = json.loads(only(ENTRY_ART_RECORDS, payload.decode("utf-8"))[1])
    if not isinstance(records, dict) or not records or any(
            not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", key) for key in records):
        raise ValueError("Invalid immutable entry artwork IDs")
    for item in records.values():
        if (not isinstance(item, list) or len(item) != 3 or not isinstance(item[0], str)
                or any(type(size) is not int or not 1 <= size <= 1024 for size in item[1:])):
            raise ValueError("Invalid immutable entry artwork URL or dimensions")
        url = urlsplit(item[0])
        if (url.scheme != "https" or url.netloc != "web.poecdn.com" or url.fragment
                or not url.path.startswith(("/gen/image/", "/protected/image/poe2/"))):
            raise ValueError("Entry artwork must use an exact official PoE 2 CDN URL")
    return "const GUIDE_ENTRY_ART_IDS=" + json.dumps(list(records), separators=(",", ":")) + ";"


def view_marker(view):
    return f'<template data-guide-view="{view}"></template>'


def cold_home_boot(digest):
    """Start only the normal Home view; the main loader still verifies/mounts it."""
    path = json.dumps(f"./views/overview.{digest}.html")
    return ('<script>window.guideColdHome=(()=>{if(location.hash||!window.isSecureContext||!window.matchMedia("(max-width: 600px)").matches)return null;const path='
            + path + ',controller=new AbortController(),response=fetch(path,{mode:"same-origin",'
            'signal:controller.signal}).catch(()=>null);return {path,controller,response};})();</script>\n')


def externalize(root, source):
    index = root / "index.html"
    text = index.read_text(encoding="utf-8")
    manifest = {}
    for view in VIEWS:
        fragment = (source / "views" / f"{view}.html").read_text(encoding="utf-8")
        if not fragment or text.count(fragment) != 1:
            raise ValueError(f"Expected one exact {view} source fragment")
        payload = fragment.encode("utf-8")
        digest, _ = integrity(payload)
        target = root / "views" / f"{view}.{digest}.html"
        target.parent.mkdir(exist_ok=True)
        target.write_bytes(payload)
        manifest[view] = digest
        text = text.replace(fragment, view_marker(view), 1)
    match = only(VIEW_MANIFEST, text)
    if match[1] != "{}":
        raise ValueError("View manifest must be generated from this build")
    text = text[:match.start(1)] + json.dumps(manifest, separators=(",",":")) + text[match.end(1):]
    style = only(STYLE, text)
    script = only(SCRIPT, text)
    ledger = only(LEDGER, script[1])
    if ledger.start() != 1:
        raise ValueError("Ledger must be the first script declaration")
    assets = {"style": style[1], "ledger": ledger[0],
              "app": script[1][:ledger.start()] + script[1][ledger.end():]}
    if ENTRY_ART_DECL.search(assets["app"]):
        marker = only(ENTRY_ART_DECL, assets["app"])
        if marker[0] != ENTRY_ART_EMPTY or only(ENTRY_ART_IDS_DECL, assets["app"])[0] != ENTRY_ART_IDS_EMPTY:
            raise ValueError("Entry artwork module path must come from the build")
        module = source / "entry-art.mjs"
        if not module.is_file() or module.is_symlink():
            raise ValueError("Missing or linked entry artwork source module")
        payload = module.read_bytes()
        digest, _ = integrity(payload)
        path = f"assets/entry-art.{digest}.js"
        target = root / path
        target.parent.mkdir(exist_ok=True)
        target.write_bytes(payload)
        assets["app"] = assets["app"].replace(ENTRY_ART_EMPTY, f'const GUIDE_ENTRY_ART_ASSET="./{path}";', 1)
        assets["app"] = assets["app"].replace(ENTRY_ART_IDS_EMPTY, entry_art_ids(payload), 1)
    tags = {}
    for k, value in assets.items():
        payload = value.encode("utf-8")
        hexdigest, sri = integrity(payload)
        name, ext = FILENAMES[k]
        path = f"assets/{name}.{hexdigest}.{ext}"
        target = root / path
        target.parent.mkdir(exist_ok=True)
        target.write_bytes(payload)
        tags[k] = (f'<link rel="stylesheet" href="./{path}" integrity="{sri}">' if k=="style"
                   else f'<script defer src="./{path}" integrity="{sri}"></script>')
    linked = text[:style.start()] + tags["style"] + text[style.end():script.start()] + (
        tags["ledger"] + "\n" + tags["app"]) + text[script.end():]
    if COLD_HOME_APP_MARKER in assets["app"]:
        if linked.count("</head>") != 1:
            raise ValueError("Guide needs a unique document head")
        linked = linked.replace("</head>", cold_home_boot(manifest["overview"]) + "</head>", 1)
    index.write_text(linked, encoding="utf-8", newline="\n")


def reassemble(root, text):
    """Verify the exact files loaded by the browser; return inline form for shared gates."""
    boots = list(COLD_HOME.finditer(text))
    if len(boots) > 1:
        raise ValueError("Duplicate Home request hints")
    cold_home = boots[0] if boots else None
    if cold_home is not None:
        if not text.startswith("</head>", cold_home.end()):
            raise ValueError("Home request hint must end in the document head")
        text = text[:cold_home.start()] + text[cold_home.end():]
    def regex(key, tag):
        path = PATH[key]
        return re.compile(tag.format(path=path, sri=SRI))
    style = only(regex("style", r'<link rel="stylesheet" href="\./({path})" integrity="({sri})">'), text)
    ledger = only(regex("ledger", r'<script defer src="\./({path})" integrity="({sri})"></script>'), text)
    app = only(regex("app", r'<script defer src="\./({path})" integrity="({sri})"></script>'), text)
    if not style.start() < ledger.start() < app.start() or text[ledger.end():app.start()] != "\n":
        raise ValueError("Guide needs stylesheet then ledger then app in document order")
    files = set()
    def verified(tag):
        rel, sha, sri = tag.groups()
        file = root / rel
        if not file.is_file() or file.is_symlink():
            raise ValueError(f"Missing or linked browser asset: {rel}")
        payload = file.read_bytes()
        if integrity(payload) != (sha, sri):
            raise ValueError(f"Bad browser asset integrity: {rel}")
        files.add(rel)
        return payload.decode("utf-8")
    style_css, data_js, app_js = map(verified, (style, ledger, app))
    if ENTRY_ART_DECL.search(app_js):
        marker = only(ENTRY_ART_DECL, app_js)
        match = ENTRY_ART_PATH.fullmatch(marker[0])
        if not match:
            raise ValueError("Invalid published entry artwork module path")
        rel, digest = match.groups()
        module = root / rel
        if not module.is_file() or module.is_symlink() or integrity(module.read_bytes())[0] != digest:
            raise ValueError("Missing entry artwork module or invalid digest")
        files.add(rel)
        if only(ENTRY_ART_IDS_DECL, app_js)[0] != entry_art_ids(module.read_bytes()):
            raise ValueError("Published entry artwork IDs do not match the module")
        app_js = app_js[:marker.start()] + ENTRY_ART_EMPTY + app_js[marker.end():]
        app_js = ENTRY_ART_IDS_DECL.sub(lambda _: ENTRY_ART_IDS_EMPTY, app_js, count=1)
    if (COLD_HOME_APP_MARKER in app_js) != (cold_home is not None):
        raise ValueError("Home request hint doesn’t match the application schema")
    if not LEDGER.fullmatch(data_js) or not app_js.startswith("\n") or "<script" in text[:ledger.start()]:
        raise ValueError("Unexpected external guide script layout")
    inline = text[:style.start()] + "<style>" + style_css + "</style>" + text[style.end():ledger.start()] + (
        "<script>\n" + data_js + app_js[1:] + "</script>") + text[app.end():]
    manifest = only(VIEW_MANIFEST, inline)
    assets = json.loads(manifest[1])
    if set(assets) != set(VIEWS) or len(assets) != len(VIEWS):
        raise ValueError("View manifest does not name the seven supported views")
    if cold_home is not None and cold_home[0] != cold_home_boot(assets["overview"]):
        raise ValueError("Home request hint doesn’t match the verified overview")
    inline = inline[:manifest.start(1)] + "{}" + inline[manifest.end(1):]
    for view in VIEWS:
        digest = assets[view]
        if not isinstance(digest, str) or not re.fullmatch(DIGEST, digest):
            raise ValueError(f"Invalid digest: {view}")
        rel = f"views/{view}.{digest}.html"
        target = root / rel
        if not target.is_file() or target.is_symlink():
            raise ValueError(f"Missing or linked guide view: {view}")
        payload = target.read_bytes()
        if integrity(payload)[0] != digest or inline.count(view_marker(view)) != 1:
            raise ValueError(f"Unexpected guide fragment digest or mount: {view}")
        inline = inline.replace(view_marker(view), payload.decode("utf-8"), 1)
        files.add(rel)
    return inline, files
