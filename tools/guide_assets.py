"""Content-address the CSS, ledger and JavaScript of the published guide."""
import base64
import hashlib
import re

STYLE = re.compile(r"<style>([\s\S]*?)</style>")
SCRIPT = re.compile(r"<script>([\s\S]*?)</script>")
LEDGER = re.compile(r"(?m)^const DATA = (\{.*\});\n")
DIGEST = "[0-9a-f]{64}"
SRI = r"sha256-[A-Za-z0-9+/]{43}="
FILENAMES = {"style": ("guide", "css"), "ledger": ("ledger", "js"), "app": ("guide", "js")}
PATH = {key: rf"assets/{name}\.({DIGEST})\.{ext}" for key, (name, ext) in FILENAMES.items()}
RETAINED_ASSET = re.compile(rf"assets/(?:guide|ledger)\.({DIGEST})\.(?:css|js)")


def only(pattern, text):
    results = list(pattern.finditer(text))
    if len(results) != 1:
        raise ValueError(f"Expected one match for {pattern.pattern}")
    return results[0]


def integrity(payload):
    digest = hashlib.sha256(payload)
    return digest.hexdigest(), "sha256-" + base64.b64encode(digest.digest()).decode("ascii")


def externalize(root):
    index = root / "index.html"
    text = index.read_text(encoding="utf-8")
    style = only(STYLE, text)
    script = only(SCRIPT, text)
    ledger = only(LEDGER, script[1])
    if ledger.start() != 1:
        raise ValueError("Ledger must be the first script declaration")
    assets = {"style": style[1], "ledger": ledger[0],
              "app": script[1][:ledger.start()] + script[1][ledger.end():]}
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
    index.write_text(linked, encoding="utf-8", newline="\n")


def reassemble(root, text):
    """Verify the exact files loaded by the browser; return inline form for shared gates."""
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
    if not LEDGER.fullmatch(data_js) or not app_js.startswith("\n") or "<script" in text[:ledger.start()]:
        raise ValueError("Unexpected external guide script layout")
    inline = text[:style.start()] + "<style>" + style_css + "</style>" + text[style.end():ledger.start()] + (
        "<script>\n" + data_js + app_js[1:] + "</script>") + text[app.end():]
    return inline, files
