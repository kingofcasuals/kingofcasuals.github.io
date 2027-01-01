"""Render one practical crafting answer from four existing authored Tips fragments."""
from html.parser import HTMLParser
from pathlib import Path

OUTPUT = "crafting-basics/index.html"
CANONICAL = "https://kingofcasuals.github.io/crafting-basics/"
TIPS_LINK = '<p class="release-notes"><a id="crafting-basics-page" class="btn" aria-describedby="crafting-basics-print-cue" style="min-block-size:48px;white-space:normal" href="./crafting-basics/">Open the crafting basics guide →</a> <span id="crafting-basics-print-cue">Print or save as PDF.</span></p>'
SECTIONS = (
    ("tip-first-weapon-crafting", "A better weapon without wasting an orb",
     ("orb-of-transmutation", "orb-of-augmentation", "regal-orb", "exalted-orb",
      "orb-of-alchemy", "chaos-orb", "divine-orb"), ()),
    ("tip-sockets-quality-currency", "Adding sockets or quality?",
     ("artificer-s-orb", "gemcutter-s-prism", "blacksmith-s-whetstone"),
     ("https://vaal.tools/crafting/?tab=soulcores",)),
    ("tip-gem-sockets", "Adding support sockets?",
     ("lesser-jeweller-s-orb", "greater-jeweller-s-orb", "perfect-jeweller-s-orb"),
     ("https://www.pathofexile.com/forum/view-thread/3740562#:~:text=Jeweller%27s%20Orbs%20now%20set",)),
    ("tip-unwanted-gear", "What do I do with unwanted gear?", (),
     ("https://poe2explained.com/mechanics/salvage-and-gold/", "https://poe2db.tw/us/Finding_the_Forge", "https://www.pathofexile.com/forum/view-thread/3828185")),
)


class BodyLinks(HTMLParser):
    """Exact link identity and safe, text-only source body shape."""
    def __init__(self, body, decision_lists=False):
        super().__init__()
        self.stack = []
        self.links = []
        self.decision_lists = decision_lists
        self.list_shape = []
        self.feed(body)
        self.close()
        if self.stack:
            raise ValueError("Unclosed authored crafting content")
        if decision_lists and self.list_shape != [["ol", 4], ["ul", 3]]:
            raise ValueError("Unexpected authored crafting decision sequence")

    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        permitted = ("p", "strong", "a", "ol", "ul", "li") if self.decision_lists else ("p", "strong", "a")
        if len(attrs) != len(d) or tag not in permitted:
            raise ValueError("Unexpected authored crafting element: " + tag)
        if tag in ("ol", "ul"):
            if d or self.stack:
                raise ValueError("Unexpected authored crafting list")
            self.list_shape.append([tag, 0])
        elif tag == "li":
            if d or len(self.stack) != 1 or self.stack[-1] not in ("ol", "ul"):
                raise ValueError("Unexpected authored crafting choice")
            self.list_shape[-1][1] += 1
        elif self.stack and self.stack[-1] in ("ol", "ul"):
            raise ValueError("Expected authored crafting choice")
        if tag == "p" and d not in ({}, {"class": "release-notes"}):
            raise ValueError("Unexpected authored crafting paragraph")
        if tag == "strong" and d:
            raise ValueError("Unexpected authored crafting emphasis")
        if tag == "a":
            self.links.append(d)
        self.stack.append(tag)

    def handle_endtag(self, tag):
        if not self.stack or self.stack.pop() != tag:
            raise ValueError("Unexpected authored crafting boundary: " + tag)

    def handle_startendtag(self, tag, attrs):
        raise ValueError("Unexpected empty authored crafting element: " + tag)


def render_crafting_basics(source):
    tips = (Path(source) / "views/tips.html").read_text(encoding="utf-8")
    if tips.count(TIPS_LINK) != 1:
        raise ValueError("Missing or duplicate crafting basics link")
    sections = []
    for id_, heading, slugs, sources in SECTIONS:
        if id_ == "tip-gem-sockets":
            start = f'<p id="{id_}"><strong>{heading}</strong>'
            end_tag = "</p>"
        else:
            start = f'<article class="starter-card" id="{id_}"><h3>{heading}</h3>'
            end_tag = "</article>"
        if tips.count(f'id="{id_}"') != 1 or tips.count(start) != 1:
            raise ValueError("Missing or duplicate authored crafting body: " + id_)
        body, end, _ = tips.split(start, 1)[1].partition(end_tag)
        if not end:
            raise ValueError("Missing authored crafting body end: " + id_)
        if id_ == "tip-gem-sockets":
            body = "<p>" + body.lstrip() + "</p>"
        expected = [{"id": "tip-crafting-" + slug,
                     "href": "#item=currency%3A" + slug + "%3Aregular"} for slug in slugs]
        expected += [{"href": url, "target": "_blank", "rel": "noopener noreferrer"} for url in sources]
        if BodyLinks(body, decision_lists=id_ == "tip-first-weapon-crafting").links != expected:
            raise ValueError("Authored crafting link identity changed: " + id_)
        # These exact item hash links belong to the public root guide, not this standalone page.
        body = body.replace('href="#item=', 'href="../#item=')
        sections.append(f'<section id="{id_}"><h2>{heading}</h2><div class="crafting-body">{body}</div></section>')
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>PoE 2 crafting basics: orbs, sockets and quality | King of Casuals</title>
<meta name="description" content="Learn which Path of Exile 2 crafting currency to use, how to upgrade gear or add sockets, and what to do with unwanted gear.">
<link rel="canonical" href="{CANONICAL}">
<style>
:root{{color-scheme:dark;background:#111316;color:#f4f0e8;font:100%/1.55 system-ui,sans-serif}}
*{{box-sizing:border-box}}
body{{margin:0}}
main,header,footer{{max-width:52rem;margin:auto;padding:1rem;overflow-wrap:anywhere}}
h1{{font-size:clamp(1.55rem,4vw,2.1rem);line-height:1.2;margin-top:0}}
h2{{font-size:1.25rem;margin:0 0 .5rem;color:#e9c478}}
a{{color:#eccb86;text-underline-offset:.15em}}
a:focus-visible{{outline:2px solid #eccb86;outline-offset:3px}}
header a,footer a{{display:inline-flex;align-items:center;min-height:48px}}
section{{border-top:1px solid #62533c;padding:1rem 0}}
section p{{margin:.25rem 0 .75rem}}
#tip-first-weapon-crafting .crafting-body > :is(ol,ul){{padding-inline-start:1.35em;margin:.25rem 0 .75rem}}
#tip-first-weapon-crafting .crafting-body li + li{{margin-top:.3rem}}
.release-notes{{font-size:.9rem;color:#d2c9b9}}
@media print{{:root{{color-scheme:light;background:#fff;color:#111}}a,h2,.release-notes{{color:#111}}header,footer,.print-cue{{display:none}}main{{max-width:none;padding:0}}section{{border-color:#aaa}}}}
</style>
</head>
<body>
<header><a href="../">King of Casuals · PoE 2 Companion</a></header>
<main>
<h1>PoE 2 crafting basics</h1>
<p>Choose the upgrade you need before spending an orb. Here are the basic currency, socket and gear decisions.</p>
<p class="print-cue">Use your browser’s Print menu to print or save as PDF.</p>
{"".join(sections)}
</main>
<footer><a href="../#page=tips">Back to all Tips</a></footer>
</body>
</html>
'''.encode("utf-8")
