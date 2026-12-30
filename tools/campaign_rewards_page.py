"""Render one public answer from the existing authored Tips reward disclosures."""
from pathlib import Path

OUTPUT = "campaign-rewards/index.html"
CANONICAL = "https://kingofcasuals.github.io/campaign-rewards/"
ACT_COUNTS = (5, 4, 5, 6, 4, 2)
TIPS_LINK = '<p class="release-notes"><a id="campaign-rewards-page" class="btn" aria-describedby="campaign-rewards-print-cue" style="min-block-size:48px;white-space:normal" href="./campaign-rewards/">Open the campaign rewards checklist →</a> <span id="campaign-rewards-print-cue">Print or save as PDF.</span></p>'


def render_campaign_rewards(source):
    tips = (Path(source) / "views/tips.html").read_text(encoding="utf-8")
    if tips.count(TIPS_LINK) != 1:
        raise ValueError("Missing or duplicate campaign rewards checklist link")
    sections, links = [], []
    for act, count in enumerate(ACT_COUNTS, 1):
        id_ = f"act{act}-permanent-rewards"
        heading = f"Act {act} permanent rewards"
        start = f'<details class="roll-box" id="{id_}">'
        summary = f'<summary><span>{heading}</span><span class="roll-cue"></span></summary>'
        if tips.count(start) != 1:
            raise ValueError("Missing or duplicate authored reward disclosure: " + id_)
        panel, end, _ = tips.split(start, 1)[1].partition("</details>")
        panel = panel.strip()
        if not end or not panel.startswith(summary) or "<details" in panel:
            raise ValueError("Unexpected authored reward disclosure: " + id_)
        panel = panel[len(summary):].strip()
        opening = '<div class="roll-body">'
        if not panel.startswith(opening) or not panel.endswith("</div>"):
            raise ValueError("Unexpected authored reward body: " + id_)
        body = panel[len(opening):-len("</div>")]
        if body.count("<li>") != count or body.count("</li>") != count or body.count("<ol ") != 1 or body.count("</ol>") != 1:
            raise ValueError("Authored reward list changed: " + id_)
        sections.append(f'<section id="{id_}"><h2>{heading}</h2><div class="reward-body">{body}</div></section>')
        links.append(f'<a href="#{id_}">Act {act}</a>')
    # Render the exact authored body fragments. No second set of game facts,
    # client-side fetch, tracking, third-party asset, or app route is needed.
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>PoE 2 permanent campaign rewards (Acts 1–6) | King of Casuals</title>
<meta name="description" content="Find the permanent campaign rewards by act in Path of Exile 2, including the quest, location, action and bonus.">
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
nav{{display:flex;flex-wrap:wrap;gap:.4rem;margin:1rem 0}}
nav a{{border:1px solid #62533c;padding:.55rem .75rem;border-radius:.35rem;min-height:48px;display:inline-flex;align-items:center}}
section{{border-top:1px solid #62533c;padding:1rem 0;scroll-margin-top:1rem}}
section p{{margin:.25rem 0 .5rem}}
.release-notes{{font-size:.9rem;color:#d2c9b9}}
@media print{{:root{{color-scheme:light;background:#fff;color:#111}}a,h2,.release-notes{{color:#111}}header,nav,footer,.print-cue{{display:none}}main{{max-width:none;padding:0}}section{{border-color:#aaa}}li{{break-inside:avoid}}}}
</style>
</head>
<body>
<header><a href="../">King of Casuals · PoE 2 guide</a></header>
<main>
<h1>PoE 2 permanent campaign rewards</h1>
<p>Choose your act. Check the reward steps and finish the quest hand-ins or use the reward items where listed.</p>
<p class="print-cue">Use your browser’s Print menu to print or save as PDF.</p>
<nav aria-label="Jump to act">{"".join(links)}</nav>
{"".join(sections)}
</main>
<footer><a href="../#page=tips">Back to all Tips</a></footer>
</body>
</html>
'''.encode("utf-8")
