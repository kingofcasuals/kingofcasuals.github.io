"""Check the built gaming site before any Pages update. Standard library only."""
from __future__ import annotations
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys
from render_guide import render
from archived_pick_review import REVIEW_DIGEST, OLD_GRAPH, CURRENT_GRAPH, SHARED_AFFECTED
from campaign_rewards_page import OUTPUT as CAMPAIGN_REWARDS_OUTPUT, CANONICAL as CAMPAIGN_REWARDS_CANONICAL, render_campaign_rewards
from crafting_basics_page import OUTPUT as CRAFTING_BASICS_OUTPUT, CANONICAL as CRAFTING_BASICS_CANONICAL, render_crafting_basics
from war_atlas_static import payloads as war_atlas_payloads, retained as war_atlas_retained
from item_patch_101 import load_patch_101
from item_named_upgrade_101 import load_named_upgrades
from build_item_catalogue import load_current_accessory_base13, load_current_named_amulet_keywords4, load_current_ring_copies2, load_current_named_belt_variants3, load_current_named_closeout6, load_named_flasks4, load_named_jewels_belts9, load_item_launch_status11223, load_named_ranged_equip3, load_named_held_armour_equip3, load_named_talisman_shyaba_equip3, load_named_focus_equip4, load_named_armour_equip42, load_named_body_equip20, load_amulet_native17, load_current_armour_variants, load_named_ring_socket3, load_named_ring_full4, load_named_jewel_examples2, load_serpent_hatch, load_named_amulet_full3, load_ring_native21, load_accessory_observations, load_weapon_tooltips, load_weapon_families, load_canonical_slot_confirmations, load_projected_named_profiles, decode as decode_item_catalogue, build as compiled_item_catalogue
from item_base_observations import PATH as BASE_OBSERVATIONS
from item_range_observations import PATH as RANGE_OBSERVATIONS
from item_consumable_charge_observations import PATH as CHARGE_OBSERVATIONS
from item_before_comparisons import PATH as BEFORE_COMPARISONS
from client_numeric_assets import ASSET as CLIENT_NUMERIC_ASSET, assemble_client_numeric
from current_gem_assets import ASSET as CURRENT_GEM_ASSET, RETAINED_PUBLIC_PINS as CURRENT_GEM_PINS, assemble_current_gems, selftest as current_gem_selftest
from guide_assets import RETAINED_ASSET, RETAINED_VIEW, RETAINED_SUGGESTIONS, entry_art_files, reassemble
from gem_engraving import ASSET as ENGRAVING_ASSET, INPUT as ENGRAVING_INPUT, payload as engraving_payload

HOST = "https://kingofcasuals.github.io/"
FIXED = {"index.html", "README.md", ".nojekyll", "docs/poe2/index.html", "robots.txt", "sitemap.xml", CAMPAIGN_REWARDS_OUTPUT, CRAFTING_BASICS_OUTPUT,
         "emp1241-face.webp", "poe2-launch-countdown.webp", "gem-reshaping-emp1241.webp", "emp1241-channel.webp", "data/README.md"}
# Site-authored illustrations, separate from GGG and third-party game art.
HOME_EVENT_ART = {
    "assets/home-illustrations/weapons-of-mass-corruption.162ccfbf10f318d277237daece230fb20589f88234be1f11928de8ca246eb088.svg",
    "assets/home-illustrations/war-atlas.4be6f5d7c25dcf30e57ed5b83eb7e9dc368d0a6cc7fa095df541ab865c8d53b6.svg",
}
HOME_EVENT_ART_PATH = re.compile(r"assets/home-illustrations/(?:weapons-of-mass-corruption|war-atlas)\.([0-9a-f]{64})\.svg")

def home_event_art_files(source):
    for rel in HOME_EVENT_ART:
        path=source/rel
        require(path.is_file() and not path.is_symlink() and
                hashlib.sha256(path.read_bytes()).hexdigest()==HOME_EVENT_ART_PATH.fullmatch(rel)[1],
                "Unexpected authored Home illustration: "+rel)
    return set(HOME_EVENT_ART)

# Original King of Casuals explanatory symbols, separate from remote game art.
CURRENCY_GUIDE_ART = {
    "assets/currency-guide/sanguar-oil.26c1bf363da5ee85eaa176d00241122971445a815bcbf70e1192caad386bb038.svg",
    "assets/currency-guide/sanguar-resin.64bde5c2be77cb7c0652cafbf56e3bca5e3c17687e78e33b77a8fa3cc28edf24.svg",
    "assets/currency-guide/sanguar-thread.a2db4621acb0a5a6ab21f60b565408ca200e5c3f98ab190ee50dd53685f7a034.svg",
    "assets/currency-guide/arcanist-s-etcher.b0a2e3269f7bf89c389ea337c912a08689f58bb729894c7d025a87d6947e3ef1.svg",
    "assets/currency-guide/armourer-s-scrap.151ac81c5ecb7e2bd5ee53409e18bb9368e5d9530b3389bdfee9ab599101ef0a.svg",
    "assets/currency-guide/glassblower-s-bauble.0571001b52d0cbbb1cccd13bb679711fcb7368aa5fe2b5b43b1ba88b4f7da7ea.svg",
    "assets/currency-guide/artificer-s-orb.8418bac48efb09125d621d0c102b1f1688aa296b411972102f0f00a7f6077d67.svg",
    "assets/currency-guide/gemcutter-s-prism.2cbb4a5ad9e37db0d0b337fad374c80feffb77bfdb1c13a920a501d7fd3f1019.svg",
    "assets/currency-guide/blacksmith-s-whetstone.c86687751a8e3bc866648e2b4a6d4c1be9fb9a73daf47bfbbb5943bb08879acc.svg",
    "assets/currency-guide/chaos-orb.d4a923f97e97cc9a3a9bdc54d91816a1475985051abde10cffdc4ded4205bd28.svg",
    "assets/currency-guide/divine-orb.920788f3dd342bdf1e198027e172ac4e9ae893f61b3b1051d528a1e25d33fe3e.svg",
    "assets/currency-guide/exalted-orb.b01cf2ed1ff78bf092d957250d2b0fda8b3bbbb5f1c1276c05d682faad92c8e3.svg",
    "assets/currency-guide/greater-jeweller-s-orb.f4f7e49dc31112f87cd3c9deca4e4423daf780929509d29e03c04717c40d9d1e.svg",
    "assets/currency-guide/lesser-jeweller-s-orb.a9fc15a30b1636c0247f6eead4aaf3b6f994f77aca65a2b74051191c9164e24d.svg",
    "assets/currency-guide/orb-of-alchemy.d217db6c76cdb8d50c8647f6c172fc28c9be6e011485b7f64cef75ee68da8739.svg",
    "assets/currency-guide/orb-of-augmentation.4b2f945ea0fd0e0fe527fba2a244d7466ed9501e92e92fbe7bd164deec66fcd4.svg",
    "assets/currency-guide/orb-of-transmutation.15cab1157a91153f0fda88411e91ca7fe96de0bf7ada94c67c843ba8ac1195f9.svg",
    "assets/currency-guide/perfect-jeweller-s-orb.13077552da2ba1acb9f9da91753e616c9f943ca69815283bc2fc987f49e4a4f5.svg",
    "assets/currency-guide/regal-orb.6adc1e2ff03283a0e6ff9bf5feaee15c0bad548665ea5ff2d454f87b47aa8530.svg",
    "assets/currency-guide/vaal-orb.652f08e85b1e60693f20bde9365a9c4fe305688bc6c3dde5eb3321350c1cde84.svg",
}
CURRENCY_GUIDE_ART_PATH = re.compile(r"assets/currency-guide/(?:sanguar-oil|sanguar-resin|sanguar-thread|arcanist-s-etcher|armourer-s-scrap|glassblower-s-bauble|artificer-s-orb|gemcutter-s-prism|blacksmith-s-whetstone|chaos-orb|divine-orb|exalted-orb|greater-jeweller-s-orb|lesser-jeweller-s-orb|orb-of-alchemy|orb-of-augmentation|orb-of-transmutation|perfect-jeweller-s-orb|regal-orb|vaal-orb)\.([0-9a-f]{64})\.svg")

def currency_guide_art_files(source):
    for rel in CURRENCY_GUIDE_ART:
        path=source/rel
        require(path.is_file() and not path.is_symlink() and
                hashlib.sha256(path.read_bytes()).hexdigest()==CURRENCY_GUIDE_ART_PATH.fullmatch(rel)[1],
                "Unexpected authored currency illustration: "+rel)
    return set(CURRENCY_GUIDE_ART)

IDENTITY = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
VERSION = re.compile(r"[0-9]+\.[0-9]+\.[0-9]+[a-z0-9]*")
SHA256 = re.compile(r"[0-9a-f]{64}")
BACKDROP = re.compile(r"assets/backdrops/ggg-[a-z0-9-]+\.([0-9a-f]{64})\.webp")

ASCENDANCY_ASSET = re.compile(r"data/ascendancy-trees-0\.5\.5\.([0-9a-f]{64})\.json")

ASCENDANCY_PICTURE = re.compile(r"assets/ascendancy-0\.5\.5/[a-z0-9-]+\.([0-9a-f]{64})\.webp")

PASSIVE_MAP_ASSET = re.compile(r"passive-map/(?:map|tree|planner-(?:summary|engine|graph|loader))\.([a-f0-9]{64})\.(?:json|js|css|mjs)")

# GGG's 1.0 spellings differ from the historical catalogue titles for these two exact rows.
UNIQUE_LEDGER_SPELLINGS = {
    'unique:belly-of-the-beast:regular': ('Belly of the Beast', 'p100-gear-unique-the-belly-of-the-beast', 'The Belly of the Beast'),
    'unique:blueflame-bracers:regular': ('Blueflame Bracers', 'p100-gear-unique-blue-flame-bracers', 'Blue Flame Bracers'),
}

def matches_ledger_identity(key, item, entry):
    pair = UNIQUE_LEDGER_SPELLINGS.get(key)
    if pair:
        return (item['kind'] == entry.get('gear_kind') == 'unique' and item['variant'] == 'regular'
                and entry['cat'] == 'Unique Items' and entry['ver'] == '1.0.0'
                and (item['name'], entry['id'], entry['entity']) == pair
                and entry['entity'] in item.get('aliases', []))
    prefix = {'runeforged': 'Runeforged ', 'runemastered': 'Runemastered '}.get(item['variant'], '')
    return entry['entity'] == prefix + item['name']

def passive_map_files(authored):
    root = authored / "passive-map"
    if not root.exists():
        return set()
    require(not root.is_symlink(), "Unexpected passive map root link")
    versions = {
        "index.html": ("1a72b08b75823aae3110523a81f164a99511e7e7", "568b170cc9eccdefd9a83aef051d8e047eafca1badd6016e0e77e22a839e4e9b", 5629, 6630, 1999),
        "preview-1.0.0.html": ("73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18", "765bcfa6f95d7361d8f0dbd820a38b32fe0a02ecf616bfbac75eba4b8e0f5966", 5592, 6604, 1995),
    }
    files = set()
    def immutable(name):
        path = root / name
        require(path.is_file() and not path.is_symlink() and hashlib.sha256(path.read_bytes()).hexdigest() == name.split(".")[1], "Unexpected visual map asset bytes: " + name)
        files.add("passive-map/" + name)
        return path
    def closure(source_js):
        data = re.findall(r"const treeFile='\./(tree\.[a-f0-9]{64}\.json)';", source_js)
        deps = re.findall(r"const planner(?:Summary|Engine|Graph|Loader)File='\./(planner-(?:summary|engine|graph|loader)\.[a-f0-9]{64}\.(?:mjs|json))';", source_js)
        atlas = re.findall(r"new URL\('\.\./assets/(passive-icons-normal\.[a-f0-9]{64}\.webp)',import\.meta\.url\)", source_js)
        require(len(data) == 1 and len(deps) == 4 and len({n.split(".")[0] for n in deps}) == 4, "Incomplete immutable planner module closure")
        require(len(atlas) == 1 and (authored / "assets" / atlas[0]).is_file(), "Visual map must reuse exact atlas")
        for name in (*data, *deps):
            immutable(name)
        return data, deps, atlas
    archived = None
    for shell_name, (commit, raw_sha, nodes, edges, arcs) in versions.items():
        shell = root / shell_name
        require(shell.is_file() and not shell.is_symlink(), "Missing planner shell: " + shell_name)
        files.add("passive-map/" + shell_name)
        html = shell.read_text(encoding="utf-8")
        script = re.findall(r'<script type="module" src="(map\.[a-f0-9]{64}\.js)">', html)
        style = re.findall(r'<link rel="stylesheet" href="(map\.[a-f0-9]{64}\.css)">', html)
        require(len(script) == len(style) == 1 and 'href="../#page=classes"' in html, "Visual map assets or return link missing")
        source_js = immutable(script[0]).read_text(encoding="utf-8")
        immutable(style[0])
        data, deps, atlas = closure(source_js)
        graph = json.loads((root / data[0]).read_bytes())
        require(graph.get("commit") == commit and graph.get("sourceSha256") == raw_sha, "Visual map source changed")
        require(len(graph.get("nodes", {})) == nodes and len(graph.get("edges", [])) == edges, "Visual map coordinates/edges changed")
        require(sum(len(edge) == 7 for edge in graph["edges"]) == arcs, "Visual map supplied orbit edges changed")
        planner_graph = next(n for n in deps if n.startswith("planner-graph."))
        planner_loader = next(n for n in deps if n.startswith("planner-loader."))
        planned = json.loads((root / planner_graph).read_bytes())
        require(planned.get("schemaVersion") == 1 and planned.get("source", {}).get("commit") == commit and planned.get("source", {}).get("sha256") == raw_sha, "Visual planner graph source changed")
        require(planner_graph.split(".")[1] in (root / planner_loader).read_text(encoding="utf-8"), "Planner loader and graph differ")
        review_asset = re.findall(r"const archivedReviewFile='\./(archived-pick-review\.[a-f0-9]{64}\.json)';", source_js)
        if shell_name != "index.html":
            require(review_asset == [f"archived-pick-review.{REVIEW_DIGEST}.json"]
                    and html.count('id="archived-pick-review"') == 1, "Missing exact archived selected-pick comparison")
            review_bytes = immutable(review_asset[0]).read_bytes()
            require(0 < len(review_bytes) <= 25 * 1024, "Archived comparison exceeds its size ceiling")
            review = json.loads(review_bytes)
            require(review.get("schema") == 1 and review.get("old") == OLD_GRAPH and review.get("current") == CURRENT_GRAPH
                    and [r["id"] for r in review.get("records", [])] == sorted(SHARED_AFFECTED | {"18849"}, key=int)
                    and [r["id"] for r in review["records"] if r["removed"]] == ["18849"], "Archived comparison identity or coverage differs")
        else:
            require(not review_asset and 'id="archived-pick-review"' not in html, "Current planner must not load archived comparison")
        if shell_name != "index.html":
            archived = (data, set(deps), atlas)
    require('href="./passive-map/"' in (authored / "views/classes.html").read_text(encoding="utf-8"), "Visual map Classes link missing")
    for legacy_name in ("map.d37560479afc2973853556d08e3ff118d9baf7d42c098ca28b3c5e7c0e63eb6d.js", "map.e2e33689b033beaed1c786edd7084d45ea13837c6b60ff14f3a53eb95f82c8d7.js", "map.672fd35402c2211d4de8069d51ae3a27d55ee917d86609db734a074d2b5e513b.js"):
        legacy_data, legacy_deps, legacy_atlas = closure(immutable(legacy_name).read_text(encoding="utf-8"))
        require(archived == (legacy_data, set(legacy_deps), legacy_atlas), "Deployed planner has distinct historical dependency closure")
    closure(immutable("map.648b36fd18c0718a76f3ce12a2c1e9740203e14fdf9f51d5aa014e19fc7495c9.js").read_text(encoding="utf-8"))
    closure(immutable("map.f93d6ef9b272f4270d189a214fa3c211b2c94578773fa7c36ca6ae9af725e6c1.js").read_text(encoding="utf-8"))
    immutable("map.1c0dcf032e692c62080f6de251ccea1e621e2cb9b8b3a6515192a7393f8d9532.css")
    return files

def release_promo_files(authored):
    view = (authored / "index.html").read_text(encoding="utf-8")
    marker = re.search(r'<template id="release-streamer-promo-template" data-poster="\./([^"]+)" data-video="\./([^"]+)">', view)
    if marker is None:
        require("release-streamer-promo-template" not in view, "Unexpected promo template")
        return set()
    files = set()
    for rel, ext, signature, cap in zip(marker.groups(), ("png", "webm"), (b"\x89PNG\r\n\x1a\n", b"\x1a\x45\xdf\xa3"), (256 * 1024, 2 * 1024 * 1024)):
        match = re.fullmatch(r"assets/promos/support-a-streamer\.([0-9a-f]{64})\." + ext, rel)
        require(match is not None, "Invalid release promo path")
        asset = authored / rel
        require(asset.is_file() and not asset.is_symlink(), "Missing release promo image/video")
        payload = asset.read_bytes()
        require(payload.startswith(signature) and len(payload) <= cap and hashlib.sha256(payload).hexdigest() == match[1],
                "Invalid release promo image/video bytes")
        files.add(rel)
    return files

def media_preview_files(authored):
    view = authored / "views" / "media.html"
    if not view.is_file():
        return set()
    paths = set(re.findall(r'src="\./(assets/media/[^"]+)"', view.read_text(encoding="utf-8")))
    for rel in paths:
        match = re.fullmatch(r"assets/media/[a-z0-9-]+\.([0-9a-f]{64})\.jpg", rel)
        require(match is not None, "Invalid Media preview path")
        asset = authored / rel
        require(asset.is_file() and not asset.is_symlink(), "Missing Media preview")
        payload = asset.read_bytes()
        require(payload.startswith(b"\xff\xd8\xff") and len(payload) <= 256 * 1024 and
                hashlib.sha256(payload).hexdigest() == match[1], "Media preview must be a small verified JPEG")
    return paths

def campaign_clip_files(authored):
    tips = (authored / "views" / "tips.html").read_text(encoding="utf-8")
    matches = re.findall(r'src="\./(assets/video/[^"]+)"', tips)
    require(len(matches) <= 1, "More than one campaign demo video")
    for rel in matches:
        match = re.fullmatch(r"assets/video/ggg-campaign-bonus-respec-2026-12-11\.([0-9a-f]{64})\.mp4", rel)
        require(match is not None, "Invalid reviewed GGG campaign demo path")
        asset = authored / rel
        require(asset.is_file() and not asset.is_symlink(), "Missing reviewed GGG campaign demo")
        payload = asset.read_bytes()
        require(8 <= len(payload) <= 2 * 1024 * 1024 and payload[4:8] == b"ftyp"
                and hashlib.sha256(payload).hexdigest() == match[1], "Reviewed GGG clip bytes changed")
    return set(matches)

def item_filter_files(authored):
    guide = (authored / "guide.js").read_text(encoding="utf-8")
    if "const GUIDE_FILTER_RECORDS = " not in guide:
        return set()
    rel = extract(guide, "GUIDE_FILTER_RECORDS")
    match = re.fullmatch(r'data/item-filter-source\.1\.0\.0\.([a-f0-9]{64})\.json', rel)
    require(match is not None, "Invalid official filter bundle path")
    path = authored / rel
    require(path.is_file() and not path.is_symlink(), "Missing exact official filter bundle")
    payload = path.read_bytes()
    require(hashlib.sha256(payload).hexdigest() == match[1], "Official filter bundle digest mismatch")
    doc = json.loads(payload)
    require(set(doc) == {"version","source","records"} and doc["version"] == "1.0.0"
            and doc["source"] == "https://pathofexile2.com/news/1420", "Incorrect filter source or version")
    counts = {"new":394,"renamed":59,"removed":91,"class":47}
    totals = dict.fromkeys(counts,0)
    items = decode_item_catalogue((authored / "data/item-catalogue-1.0.0.json").read_text(encoding="utf-8"))["items"]
    seen = set()
    for row in doc["records"]:
        require(type(row) is dict and {"type","name"} <= set(row) <= {"type","name","itemClass","former","catalogueId"}
                and all(type(x) is str and x.strip() for x in row.values()), "Filter data can only contain exact name and class strings")
        kind = row["type"]
        require(kind in totals and (kind == "renamed") == ("former" in row) and (kind in ("new","class")) == ("itemClass" in row),
                "Bad filter record type")
        ident = (kind,row["name"],row.get("former"),row.get("itemClass"))
        require(ident not in seen and not (kind == "removed" and row["name"] == "Runeforged Marching Mace"), "Unsupported filter identity")
        seen.add(ident); totals[kind] += 1
        if "catalogueId" in row:
            item = items.get(row["catalogueId"])
            prefixes = {"runeforged":"Runeforged ", "runemastered":"Runemastered "}
            require(item is not None and item["variant"] != "legacy" and not item.get("identity_evidence")
                    and (prefixes.get(item["variant"],"")+item["name"]).casefold() == row["name"].casefold(), "Wrong exact filter-to-catalogue link")
    require(totals == counts, "Incomplete official filter reference")
    # Reviewed rendered GGG #1420 rows: type | published name | former name or item class.
    rows = sorted("|".join((r["type"],r["name"],r.get("former",r.get("itemClass","")))) for r in doc["records"])
    require(hashlib.sha256("\n".join(rows).encode()).hexdigest()
            == "b6ce79f17caf2cdd7149b88db3eae5a9ccab019c97f937c43ea0d4dad21bb294",
            "Official filter identities differ from reviewed GGG #1420")
    manifest = {(r["catalogueId"],r["type"],r["name"],r.get("itemClass"),r.get("former"))
                for r in doc["records"] if "catalogueId" in r}
    for key, item in items.items():
        for n in item.get("filter_notices",[]):
            require((key,n["type"],item["name"],n.get("item_class"),n.get("former")) in manifest,
                    "Catalogue filter notice lacks an exact match in GGG source data: "+key)
            official_class = n.get("item_class")
            if official_class in {"Mana Flasks","Coin","Traps"}:
                require((item["kind"],item["slot"])=={
                        "Mana Flasks":("flask","Mana Flask"),"Coin":("coin","Coin"),"Traps":("base","Trap")
                        }[official_class], "Wrong exact catalogue class or kind: "+key)
    return {rel}

def ascendancy_picture_files(authored):
    raw = (authored / "guide.js").read_text(encoding="utf-8")
    if "const ASCENDANCY_HISTORICAL_ART = " not in raw:
        return set()
    pictures = extract(raw, "ASCENDANCY_HISTORICAL_ART")
    tree_files = ascendancy_tree_files(authored)
    require(len(tree_files) == 1, "Missing historical picture tree data")
    trees = json.loads((authored / next(iter(tree_files))).read_bytes())
    require(isinstance(pictures, dict) and len(pictures) == 22 and set(pictures) == set(trees["trees"]),
            "Historical tree pictures must match all 22 exact export names")
    for name, rel in pictures.items():
        slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
        match = ASCENDANCY_PICTURE.fullmatch(rel)
        require(match and Path(rel).name.startswith(slug + "."), "Invalid historical tree picture path")
        asset = authored / rel
        require(asset.is_file() and not asset.is_symlink(), "Missing historical tree picture")
        payload = asset.read_bytes()
        require(payload.startswith(b"RIFF") and payload[8:12] == b"WEBP" and
                hashlib.sha256(payload).hexdigest() == match[1], "Historical tree picture bytes changed")
    return set(pictures.values())

def ascendancy_reveal_files(authored):
    raw = (authored / "guide.js").read_text(encoding="utf-8")
    if "const ASCENDANCY_ORIGINAL_REVEALS = " not in raw:
        return set()
    reveals = extract(raw, "ASCENDANCY_ORIGINAL_REVEALS")
    tree_paths = ascendancy_tree_files(authored)
    require(len(tree_paths) == 1, "Missing versioned data for reveal comparisons")
    names = json.loads((authored / next(iter(tree_paths))).read_bytes())["trees"]
    require(set(reveals) <= set(names), "Unexpected historical Ascendancy reveal name")
    local = set()
    for name, record in reveals.items():
        path = record["image"]
        require(isinstance(record["changes"], list) and all(len(row) == 3 and all(isinstance(s,str) and s.strip() for s in row) for row in record["changes"]), "A reveal change lacks a before-and-after")
        if path.startswith("./assets/ascendancy-reveals/"):
            slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
            match = re.fullmatch(r"\./assets/ascendancy-reveals/" + re.escape(slug) + r"\.([a-f0-9]{64})\.webp", path)
            require(match is not None, "Malformed original reveal image")
            payload = (authored / path[2:]).read_bytes()
            require(payload.startswith(b"RIFF") and payload[8:12] == b"WEBP" and hashlib.sha256(payload).hexdigest() == match[1], "Original reveal image digest mismatch")
            local.add(path[2:])
        else:
            require(path.startswith(("https://web.poecdn.com/public/news/2024-12-04/", "https://i.redd.it/")), "Unexpected original reveal origin")
    return local

def ascendancy_tree_files(authored):
    raw = (authored / "guide.js").read_text(encoding="utf-8")
    match = re.search(r'^const ASCENDANCY_TREE_FILE = "([^"]+)";$', raw, re.M)
    if not match:
        return set()
    rel = match[1]
    pattern = ASCENDANCY_ASSET.fullmatch(rel)
    require(pattern is not None, "Unexpected Ascendancy tree asset")
    source = authored / rel
    require(source.is_file() and not source.is_symlink(), "Missing Ascendancy tree asset")
    payload = source.read_bytes()
    require(hashlib.sha256(payload).hexdigest() == pattern[1], "Ascendancy tree bytes changed")
    return {rel}

def backdrop_files(authored):
    scene_js = (authored / "guide-backdrop.js").read_text(encoding="utf-8")
    paths = set(m[1] for m in re.finditer(r'["\']([^"\']+\.webp)["\']',scene_js) if BACKDROP.fullmatch(m[1]))
    for rel in paths:
        asset = authored / rel
        require(asset.is_file() and not asset.is_symlink(), "Missing reviewed backdrop: " + rel)
        require(hashlib.sha256(asset.read_bytes()).hexdigest() == BACKDROP.fullmatch(rel)[1], "Backdrop bytes changed: " + rel)
    return paths

def require(ok, message):
    if not ok:
        raise ValueError(message)

def extract(html, name):
    m = re.search(r"^const " + re.escape(name) + r" = (.+);$", html, re.M)
    require(m is not None, f"Missing {name}")
    return json.loads(m.group(1))

def check_standard_upgrade_art_pins(artifact, authored, compiled_index):
    """Reject stale approved art references before installing or launching browsers."""
    tooling = authored.parents[1] / "tools"
    legacy = decode_item_catalogue((tooling / "standard_upgrade_art_reference_101.json").read_text(encoding="utf-8"))
    proof = decode_item_catalogue((tooling / "standard_upgrade_art_reference_101_current.json").read_text(encoding="utf-8"))
    module = (authored / "item-catalogue.mjs").read_text(encoding="utf-8")

    def literal(name):
        prefix = " const " + name + "=Object.freeze("
        require(module.count(prefix) == 1, "Missing or duplicate standard art table: " + name)
        tail = module.split(prefix, 1)[1]
        # Decode only the authored JSON literal, not JavaScript; strict decode rejects duplicate keys.
        _, end = json.JSONDecoder().raw_decode(tail)
        require(tail[end:].startswith(");"), "Malformed standard art table: " + name)
        value = decode_item_catalogue(tail[:end])
        require(isinstance(value, dict), "Invalid standard art table: " + name)
        return value

    parents, refs = {}, {}
    parent_fields = ("height", "image", "ledger_entry", "mode", "name", "parent_sha",
                     "slot", "source", "unique_id", "vaal_source", "version", "width")
    for parent in proof:
        parent_id = parent["parent"]
        require(parent_id not in parents, "Duplicate standard art proof parent: " + parent_id)
        parents[parent_id] = {key: parent[key] for key in parent_fields}
        for ref in parent["references"]:
            id_ = ref["id"]
            require(id_ not in refs and id_ not in legacy, "Duplicate standard art proof reference: " + id_)
            refs[id_] = {**{key: value for key, value in ref.items() if key != "id"}, "parent": parent_id}
    require((len(legacy), len(parents), len(refs)) == (29, 249, 259),
            "Reviewed standard art reference scope changed")
    for name, expected in (("standardUpgradeArtPins", legacy),
                           ("currentStandardUpgradeArtParents", parents),
                           ("currentStandardUpgradeArtRefs", refs)):
        actual = literal(name)
        changed = sorted(key for key in actual.keys() | expected.keys()
                         if key not in actual or key not in expected or actual[key] != expected[key])
        require(not changed, "Standard art runtime/witness mismatch: " + name + " " + ", ".join(changed))

    items = compiled_index["items"]
    by_id = {row["id"]: row for row in items}
    named = {row["id"] for row in items if row.get("named_upgrade_of")}
    pins = {**legacy, **{id_: {**parents[ref["parent"]], **ref} for id_, ref in refs.items()}}
    require(len(by_id) == len(items) and len(named) == 305 and set(pins) <= named and len(named - pins.keys()) == 17,
            "Reviewed standard art upgrade/hold scope changed")
    require(all(not by_id[id_].get("thumbnail") for id_ in named),
            "Unexpected exact named-upgrade thumbnail")
    ledger_art = decode_item_catalogue((authored / "entry-art.json").read_text(encoding="utf-8"))
    def detail_matches(row, sha):
        detail = row["detail"]
        path = artifact / detail["url"]
        return (detail["sha256"] == sha and not path.is_symlink() and path.is_file()
                and hashlib.sha256(path.read_bytes()).hexdigest() == sha)

    for id_, pin in pins.items():
        row, parent = by_id[id_], by_id[pin["parent"]]
        require(row["named_upgrade_of"] == parent["id"] and parent["variant"] == "regular" and
                row["variant"] == pin["variant"] and
                all(r["kind"] == "unique" and r["name"] == pin["name"] and r["slot"] == pin["slot"] for r in (row, parent)),
                "Standard art identity changed: " + id_)
        require(detail_matches(row, pin["upgrade_sha"]), "Stale standard art upgrade detail pin: " + id_)
        require(detail_matches(parent, pin["parent_sha"]), "Stale standard art parent detail pin: " + id_)
        art = parent["thumbnail"]
        if pin.get("mode") in ("approved_ledger_standalone", "approved_ggg_ledger_standalone"):
            require(art == {"entry_id": pin["ledger_entry"]} and pin["ledger_entry"] in parent.get("ledger_ids", []) and
                    ledger_art[pin["ledger_entry"]][:3] == [pin["image"], pin["width"], pin["height"]],
                    "Standard art ledger reference changed: " + id_)
        else:
            require(art == {"image": pin["image"], "width": pin["width"], "height": pin["height"],
                            "badge": "0.5.5 art" if id_ in refs else ""},
                    "Standard art thumbnail changed: " + id_)

# A deliberately small discovery set: only stable, current, public
# HTML landing URLs. The archived planner remains accessible and self-canonical,
# but it is not promoted ahead of the current planner in this sitemap.
DISCOVERY_PAGES = (
    ("index.html", HOST),
    ("passive-map/index.html", HOST + "passive-map/"),
    ("war-atlas/index.html", HOST + "war-atlas/"),
    (CAMPAIGN_REWARDS_OUTPUT, CAMPAIGN_REWARDS_CANONICAL),
    (CRAFTING_BASICS_OUTPUT, CRAFTING_BASICS_CANONICAL),
)

class DiscoveryHead(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonicals = []
        self.robot_meta = []

    def handle_starttag(self, tag, attrs):
        attr = dict(attrs)
        if tag == "link" and "canonical" in (attr.get("rel") or "").lower().split():
            self.canonicals.append(attr.get("href"))
        if tag == "meta" and (attr.get("name") or "").strip().lower() in ("robots", "googlebot"):
            self.robot_meta.append(attr.get("content"))

def check_crawl_discovery(artifact, authored):
    robots = ("User-agent: *\nAllow: /\nSitemap: " + HOST + "sitemap.xml\n").encode("utf-8")
    sitemap = ('<?xml version="1.0" encoding="UTF-8"?>\n'
               '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
               + "".join("  <url><loc>" + url + "</loc></url>\n" for _, url in DISCOVERY_PAGES)
               + "</urlset>\n").encode("utf-8")
    for rel, expected_bytes in (("robots.txt", robots), ("sitemap.xml", sitemap)):
        for root in (authored, artifact):
            file = root / rel
            require(file.is_file() and not file.is_symlink() and file.read_bytes() == expected_bytes,
                    "Incorrect public discovery file: " + rel)
    for rel, url in DISCOVERY_PAGES:
        file = artifact / rel
        require(file.is_file() and not file.is_symlink(), "Missing discovery landing page: " + rel)
        head = DiscoveryHead()
        head.feed(file.read_text(encoding="utf-8"))
        require(head.canonicals == [url] and not head.robot_meta,
                "Discovery page canonical or robots directive changed: " + rel)
    # Retain the existing canonical and legacy fragment redirect without
    # listing either compatibility or archived routes in the sitemap.
    for rel, url in (("docs/poe2/index.html", HOST),
                     ("passive-map/preview-1.0.0.html", HOST + "passive-map/preview-1.0.0.html")):
        file = artifact / rel
        require(file.is_file() and not file.is_symlink(), "Missing existing alternate route: " + rel)
        head = DiscoveryHead()
        head.feed(file.read_text(encoding="utf-8"))
        require(head.canonicals == [url], "Existing alternate canonical changed: " + rel)

def check(artifact, authored):
    artifact = Path(artifact).resolve(strict=True)
    authored = Path(authored).resolve(strict=True)
    require((artifact / ".nojekyll").is_file(), "Branch Pages needs .nojekyll")
    check_crawl_discovery(artifact, authored)
    require((artifact / CAMPAIGN_REWARDS_OUTPUT).read_bytes() == render_campaign_rewards(authored),
            "Standalone campaign rewards differ from authored Tips")
    require((artifact / CRAFTING_BASICS_OUTPUT).read_bytes() == render_crafting_basics(authored),
            "Standalone crafting basics differ from authored Tips")
    shot = "gem-reshaping-emp1241.webp"
    require((artifact / shot).read_bytes() == (authored / shot).read_bytes(), "Gem reshaping screenshot differs from reviewed source")
    html = (artifact / "index.html").read_text(encoding="utf-8")
    html, assets = reassemble(artifact, html)
    source = render(authored)
    require(f'<link rel="canonical" href="{HOST}">' in html and
            f"const PUBLIC_GUIDE_URL = '{HOST}';" in html, "Incorrect canonical URL")
    require("https://emp1241.github.io/docs/poe2/" not in html, "Retired gaming URL in guide")
    require(extract(html, "NUMERIC_PROFILE_ASSETS") is True, "Not a compiled guide")
    a, b = extract(html, "DATA"), extract(source, "DATA")
    require(a == b, "Published ledger differs from reviewed source")
    entries = {e["id"]:e for e in b["entries"]}
    require(len(entries) == len(b["entries"]), "Duplicate ledger IDs")
    built_manifest, source_manifest = extract(html, "NUMERIC_DETAILS"), extract(source,"NUMERIC_DETAILS")
    require(set(built_manifest) == set(source_manifest), "Some numerical versions changed")
    # Everything outside the generated manifest and profile switch must be exact.
    def authored_bytes(page):
        return re.sub(r"^const NUMERIC_DETAILS = .+;$", "NUMERIC_MANIFEST", page, flags=re.M).replace(
            "const NUMERIC_PROFILE_ASSETS = true;", "const NUMERIC_PROFILE_ASSETS = false;")
    require(authored_bytes(html) == authored_bytes(source), "Published HTML, CSS or JS differs from source")
    # Dec 24 dated cosmetics offer is an addition to the existing exact video card, not a new trailer/patch/drop.
    box = re.search(r'^<div class="media-card" id="media-conquerors-mystery-box">(.*?)^</div>$', html, re.S | re.M)
    require(box is not None, "Missing exact Mystery Box Media card")
    box = box[1]
    require(html.count('id="media-holiday-box-23006"') == 1
            and html.count('href="https://pathofexile2.com/news/23006"') == 1
            and html.count('href="https://steamcommunity.com/games/2694490/announcements/detail/295712334915045370"') == 1
            and box.count('href="https://www.youtube.com/watch?v=DxPKg25nyac"') == 1
            and 'src="https://i.ytimg.com/vi/DxPKg25nyac/hqdefault.jpg"' in box
            and 'Image: Grinding Gear Games · Official YouTube' in box
            and 'These are not Twitch Drops or league challenge rewards.' in box
            and 'Dec 24, 2026 holiday offer' in box
            and 'one free box per account created before Dec 24, 2026' in box
            and 'Redemption during this offer: open the in-game PoE 2 shop (not the website), no purchase needed.' in box
            and 'To be safe, claim by <time datetime="2027-01-07">Jan 7, 2027 (Central)</time>. GGG lists two different cutoff times on Jan 8.' in box
            and '2027-01-08T10:59:00Z' not in box
            and '4:59 a.m. Central' not in box
            and 'PC, Mac, PlayStation and Xbox' in box
            and 'around 30 minutes' in box
            and 'two Midnight Pact Mystery Boxes instead' in box
            and 'href="https://pathofexile2.com/news/23006" target="_blank" rel="noopener noreferrer"' in box
            and 'href="https://steamcommunity.com/games/2694490/announcements/detail/295712334915045370" target="_blank" rel="noopener noreferrer"' in box
            and 'paid cosmetics in the Mystery Box' not in box,
            "Mystery Box dated offer, historical trailer credit, eligibility, or source changed")
    catalogue_modules = [rel for rel in assets if rel.startswith("assets/item-catalogue.")]
    if (authored / "item-catalogue.mjs").exists():
        require(len(catalogue_modules) == 1 and
                (artifact / catalogue_modules[0]).read_bytes() == (authored / "item-catalogue.mjs").read_bytes(),
                "Published item catalogue module differs from reviewed source")
    elif catalogue_modules:
        raise ValueError("Item catalogue module lacks authored source")
    art_modules = [rel for rel in assets if rel.startswith("assets/entry-art.")]
    if (authored / "entry-art.json").exists():
        _, _, reviewed = entry_art_files(authored,b)
        require(set(art_modules) == set(reviewed) and
                all((artifact / path).read_bytes() == payload for path,payload in reviewed.items()),
                "Published entry artwork shards differ from reviewed source")
    elif art_modules:
        source_module = authored / "entry-art.mjs"
        require(len(art_modules) == 1 and source_module.is_file() and not source_module.is_symlink()
                and (artifact / art_modules[0]).read_bytes() == source_module.read_bytes(),
                "Published entry artwork module differs from reviewed source")
    _, client_numeric = assemble_client_numeric(authored,b)
    require(set(client_numeric)=={rel for rel in assets if CLIENT_NUMERIC_ASSET.fullmatch(rel)} and
            all((artifact/rel).read_bytes()==payload for rel,payload in client_numeric.items()),
            "Published client numeric assets differ from reviewed source")
    _, current_bindings, current_gems = assemble_current_gems(authored, b)
    require(set(current_gems)=={rel for rel in assets if CURRENT_GEM_ASSET.fullmatch(rel)} and
            all((artifact/rel).read_bytes()==payload for rel,payload in current_gems.items()),
            "Published current gem assets differ from reviewed source")
    if current_gems:
        current_gem_selftest(current_gems, current_bindings, b)
    engraving = {rel for rel in assets if ENGRAVING_ASSET.fullmatch(rel)}
    if (authored / ENGRAVING_INPUT).exists():
        rel, data = engraving_payload(authored,b)
        require(engraving == {rel} and (artifact/rel).read_bytes()==data,
                "Published engraving metadata differs from reviewed source")
    else:
        require(not engraving, "Engraving metadata lacks reviewed source")
    backdrops = backdrop_files(authored) | ascendancy_tree_files(authored) | ascendancy_picture_files(authored) | ascendancy_reveal_files(authored) | media_preview_files(authored) | campaign_clip_files(authored) | release_promo_files(authored) | home_event_art_files(authored) | currency_guide_art_files(authored)
    for rel in backdrops:
        require((artifact / rel).read_bytes() == (authored / rel).read_bytes(), "Published artwork differs from reviewed source: " + rel)
    expected = set(FIXED) | assets | backdrops
    for rel in item_filter_files(authored):
        require((artifact / rel).read_bytes() == (authored / rel).read_bytes(), "Published filter records differ from source")
        expected.add(rel)
    profiles = 0
    for ver, spec in built_manifest.items():
        require(VERSION.fullmatch(ver) is not None, "Invalid numerical version")
        require({k:v for k,v in spec.items() if k!="assets"} == source_manifest[ver], "Profile manifest changed during publication")
        origin = f"data/gem-details-{ver}.json"
        expected.add(origin)
        data = (artifact / origin).read_bytes()
        require(data == (authored / origin).read_bytes(), "Source bundle changed during build")
        bundle = json.loads(data)
        require(set(spec["assets"]) == set(bundle["records"]), "Missing or unlisted numerical file")
        for key, sha in spec["assets"].items():
            require(IDENTITY.fullmatch(key) and SHA256.fullmatch(sha) and
                    key in entries and entries[key]["ver"] == ver, "Invalid numerical identity")
            rel = f'data/gem-profile-assets/{ver}/r{spec["revision"]}/{key}.{sha}.json'
            expected.add(rel)
            payload = (artifact / rel).read_bytes()
            require(hashlib.sha256(payload).hexdigest() == sha, f"Bad digest: {rel}")
            require(json.loads(payload) == {"schema_version":1,"version":ver,"revision":spec["revision"],
                   "id":key,"record":bundle["records"][key]}, f"Bad numerical payload: {key}")
            profiles += 1
    catalogue_input = authored / "data/item-catalogue-1.0.0.json"
    if catalogue_input.is_file():
        require(not catalogue_input.is_symlink(), "Linked authored item catalogue")
        catalogue = decode_item_catalogue(catalogue_input.read_text(encoding="utf-8"))
        for key, item in catalogue["items"].items():
            for id_ in item.get("ledger_ids", []):
                require(id_ in entries and entries[id_]["ver"] == catalogue["version"]
                        and matches_ledger_identity(key, item, entries[id_]), "Catalogue ledger cross-link mismatch")
        catalogue_art=authored / "entry-art.json"
        artwork=decode_item_catalogue(catalogue_art.read_text(encoding="utf-8")) if catalogue_art.is_file() else None
        unique_art_source=authored / "data/item-catalogue-unique-art.json"
        require(not unique_art_source.is_symlink(), "Linked Unique catalogue artwork")
        unique_art=decode_item_catalogue(unique_art_source.read_text(encoding="utf-8")) if unique_art_source.is_file() else None
        nonunique_art_source=authored / "data/item-catalogue-nonunique-art.json"
        require(not nonunique_art_source.is_symlink(), "Linked non-Unique catalogue artwork")
        nonunique_art=decode_item_catalogue(nonunique_art_source.read_text(encoding="utf-8")) if nonunique_art_source.is_file() else None
        observations_input=authored / BASE_OBSERVATIONS
        require(not observations_input.is_symlink(), "Linked client base observations")
        observations=decode_item_catalogue(observations_input.read_text(encoding="utf-8")) if observations_input.is_file() else None
        range_input=authored / RANGE_OBSERVATIONS
        require(not range_input.is_symlink(), "Linked item range observations")
        ranges=decode_item_catalogue(range_input.read_text(encoding="utf-8")) if range_input.is_file() else None
        before_input=authored / BEFORE_COMPARISONS
        require(not before_input.is_symlink(), "Linked Before 1.0 comparisons")
        before=decode_item_catalogue(before_input.read_text(encoding="utf-8")) if before_input.is_file() else None
        charge_input=authored / CHARGE_OBSERVATIONS
        require(not charge_input.is_symlink() and charge_input.is_file(), "Missing or linked flask and charm charge observations")
        charges=decode_item_catalogue(charge_input.read_text(encoding="utf-8"))
        prop_input=authored / "data/item-properties-1.0.json"
        require(not prop_input.is_symlink() and prop_input.is_file(), "Missing or linked item properties")
        reviewed=decode_item_catalogue(prop_input.read_text(encoding="utf-8"))
        unique_profiles_input=authored / "data/item-current-unique-profiles.json"
        require(not unique_profiles_input.is_symlink() and unique_profiles_input.is_file(), "Missing or linked current Unique profiles")
        unique_profiles=decode_item_catalogue(unique_profiles_input.read_text(encoding="utf-8"))
        unique_facts_input=authored / "data/item-current-unique-facts.json"
        require(not unique_facts_input.is_symlink() and unique_facts_input.is_file(), "Missing or linked current Unique facts")
        unique_facts=decode_item_catalogue(unique_facts_input.read_text(encoding="utf-8"))
        base_traits_input=authored / "data/item-current-base-traits.json"
        require(not base_traits_input.is_symlink() and base_traits_input.is_file(), "Missing or linked verified current equipment traits")
        base_traits=decode_item_catalogue(base_traits_input.read_text(encoding="utf-8"))
        armour_inputs={}
        for key,path in {
            'armour_profiles':'data/item-current-armour-profiles-v2.json',
            'armour_coexist':'data/item-current-armour-coexist-v2.json',
            'armour_bridges':'data/item-current-armour-bridges-v2.json',
            'armour_recovered':'data/item-current-armour-reconstructed.json',
        }.items():
            candidate=authored / path
            require(not candidate.is_symlink() and candidate.is_file(), 'Missing or linked exact armour input')
            armour_inputs[key]=decode_item_catalogue(candidate.read_text(encoding="utf-8"))
        for rel, payload in compiled_item_catalogue(catalogue,entries=b["entries"],artwork=artwork,unique_artwork=unique_art,nonunique_artwork=nonunique_art,base_observations=observations,range_observations=ranges,before_comparisons=before,charge_observations=charges,reviewed=reviewed,unique_profiles=unique_profiles,unique_facts=unique_facts,base_traits=base_traits,accessory_observations=load_accessory_observations(authored),weapon_tooltips=load_weapon_tooltips(authored),weapon_families=load_weapon_families(authored),canonical_slot_confirmations=load_canonical_slot_confirmations(authored),projected_named_profiles=load_projected_named_profiles(authored),ring_native21=load_ring_native21(authored),named_amulet_full3=load_named_amulet_full3(authored),named_jewel_examples2=load_named_jewel_examples2(authored),serpent_hatch=load_serpent_hatch(authored),named_ring_full4=load_named_ring_full4(authored),named_ring_socket3=load_named_ring_socket3(authored),current_armour_variants=load_current_armour_variants(authored),amulet_native17=load_amulet_native17(authored),named_body_equip20=load_named_body_equip20(authored),named_armour_equip42=load_named_armour_equip42(authored),named_ranged_equip3=load_named_ranged_equip3(authored),named_held_armour_equip3=load_named_held_armour_equip3(authored),named_talisman_shyaba_equip3=load_named_talisman_shyaba_equip3(authored),named_focus_equip4=load_named_focus_equip4(authored),item_launch_status11223=load_item_launch_status11223(authored),named_jewels_belts9=load_named_jewels_belts9(authored),named_flasks4=load_named_flasks4(authored),named_closeout6=load_current_named_closeout6(authored),named_belt_variants3=load_current_named_belt_variants3(authored),ring_copies2=load_current_ring_copies2(authored),amulet_keywords4=load_current_named_amulet_keywords4(authored),accessory_base13=load_current_accessory_base13(authored),patch_101=load_patch_101(authored),exact_recovery_witnesses=True,named_upgrades=load_named_upgrades(authored),**armour_inputs).items():
            expected.add(rel.as_posix())
            require((artifact / rel.as_posix()).read_bytes() == payload, f"Wrong catalogue output: {rel}")
        compiled_index=decode_item_catalogue((artifact/'data/item-catalogue/index.json').read_text(encoding='utf-8'))
        check_standard_upgrade_art_pins(artifact, authored, compiled_index)
        crossbow_reload_pins={
            'base:alloy-crossbow:regular': (0.7, '7baabd68445c638522284db791232f52d850e5bab87e6357926e6413be3d6f99'),
            'base:blackfire-crossbow:regular': (0.85, '65373e1759231e019d8fa9336b389c6fb1da13f4688fda15ee7ae8af578b0797'),
            'base:bombard-crossbow:regular': (0.75, '98b93400937f62265a06a18051fc6d7b45fb590a85829f8e94822d1e48ae0dd3'),
            'base:conscripted-instrument:regular': (0.7, '805c5c9501bb72f8eef12161ebb9220ce9e5995c034f52d99535310bb803e2b6'),
            'base:construct-crossbow:regular': (1.0, '4a72391db5b35927b1678fe99f84246b4e1c66e6067aed2cd1df4932e2d827bc'),
            'base:cumbrous-crossbow:regular': (0.9, '8321a69861d4b292ad0400b59cbfbc53ec075f91de97ee139afa85396a3a1117'),
            'base:dedalian-crossbow:regular': (0.85, '2c92d294e36ddc2e79fc021ba86b6726765197faac045f7a1b173f233463650c'),
            'base:elegant-crossbow:regular': (0.85, '18bd56b8c0a0690dc593b913c49f0143ce43cfd23b326c6bf58403e32be92d92'),
            'base:esoteric-crossbow:regular': (0.95, 'fe975e67ef00301f137ac0135450fe7aa69339d7590b6bae6eef7f7cfcdbc660'),
            'base:extravagant-crossbow:regular': (0.95, '36e17644ed11bb5d62d654766e16cd71ec062d787707d8c160373e956b1b5576'),
            'base:flexed-crossbow:regular': (0.85, 'b9ad5ff6f863f5530552abaff10353063dd79e0f94c297d2d1f3de8142a9b2aa'),
            'base:infernal-crossbow:regular': (0.85, '84c6e5b0ece20bd6b5fe42ed23efa6b843b45934f01cae20664529204b6db316'),
            'base:intricate-crossbow:regular': (0.7, 'ef6986cd42634c7b413ec68d2fd868d03f59422259c55f632d78644e17b0bb24'),
            'base:piercing-crossbow:regular': (0.85, '27047125971110e2fe883ca0da6d840e23ce0c24304599f2b8a92701809af371'),
            'base:robust-crossbow:regular': (0.75, '5174f7cc350595b1696984a23797a09e173cc3bedecc1bc9623abee406127078'),
            'base:siege-crossbow:regular': (0.75, 'eda4aa4104009ba6c965e7c0ffea5c1e2e0d819a13d15a48fe76ed15e88c936f'),
            'base:sturdy-crossbow:regular': (0.75, 'cdce6048f6a8c0e53df0d0e2259c7e8afee5997db28a105a67cc543f7760f2f4'),
            'base:tense-crossbow:regular': (0.85, '343035430c39bf459e18a7d53cc82388abbac64ef705cf017a20800598c7405d'),
        }
        typed_crossbows=[row for row in compiled_index['items'] if row['kind']=='base' and row['slot']=='Crossbow' and row['variant']=='regular' and not row.get('historical_identity')]
        require(len(typed_crossbows)==28,'Reviewed crossbow base scope changed')
        reload_rows={row['id']:row for row in compiled_index['items'] if 'crossbow_base_reload' in row}
        require(set(reload_rows)==set(crossbow_reload_pins),'Reviewed base reload evidence scope changed')
        for id_, (seconds, pin) in crossbow_reload_pins.items():
            row=reload_rows[id_]
            payload=(artifact/row['detail']['url']).read_bytes()
            require(row in typed_crossbows and row['detail']['sha256']==pin and hashlib.sha256(payload).hexdigest()==pin and not row.get('renamed_to') and not row.get('withdrawn_filter_notice') and 'removed' not in row.get('filter_statuses',[]),'Crossbow reload detail pin changed: '+id_)
            sample=decode_item_catalogue(payload.decode('utf-8'))['base_observations']
            require((sample['build'],sample['name'],sample['variant'],sample['fields']['reload_time_seconds'])==('1.0.0.2',row['name'],'regular',seconds) and row['crossbow_base_reload']=={'build':'1.0.0.2','seconds':seconds},'Crossbow reload evidence changed: '+id_)
        effect_hints={row['id']:row['card_effect_hint'] for row in compiled_index['items'] if 'card_effect_hint' in row}
        require(effect_hints=={
            'base:enriched-bloodstone-amulet:regular': {'kind': 'current_named_effect', 'operation': 'increased_maximum_life_percent', 'version': '1.0.1'},
            'base:enriched-crimson-amulet:regular': {'kind': 'current_named_effect', 'operation': 'life_regeneration_percent_per_second', 'version': '1.0.1'},
            'unique:gloomform:regular': {'kind': 'current_named_effect', 'operation': 'sprint_hit_shadow_illusion', 'version': '1.0.1'},
            'unique:zerphi-s-serape:regular': {'kind': 'current_named_effect', 'operation': 'current_soul_life_loss', 'version': '1.0.1'},
            'unique:gatecrasher:regular': {'kind': 'current_named_effect', 'operation': 'physical_hits_shock_chance', 'version': '1.0.1'},
            'unique:goldshaper:regular': {'kind': 'current_named_effect', 'operation': 'heavy_stun_molten_gold', 'version': '1.0.1'},
            'unique:winter-s-bite:regular': {'kind': 'current_named_effect', 'operation': 'guaranteed_freeze_once_per_enemy', 'version': '1.0.1'},
            'unique:caged-mammoth:regular': {'kind': 'current_named_effect', 'operation': 'slam_aftershock_jagged_ground', 'version': '1.0.1'},
            'unique:zalatl-s-ire:regular': {'kind': 'current_named_effect', 'operation': 'electrocution_as_freeze', 'version': '1.0.1'},
            'unique:the-last-lament:regular': {'kind': 'current_named_effect', 'operation': 'requiem_last_bolt_life_sacrifice', 'version': '1.0.1'},
            'unique:blueflame-bracers:regular': {'kind': 'current_named_effect', 'operation': 'frostflame_ignite_volatile_ice', 'version': '1.0.1'},
            'unique:keelhaul:regular': {'kind': 'current_named_effect', 'operation': 'flask_triggers_geyser', 'version': '1.0.1'},
            'unique:adonia-s-ego:regular': {'kind': 'current_named_effect', 'operation': 'maximum_power_charge_modifier_roll', 'version': '1.0.1'},
            'unique:candlemaker:regular': {'kind': 'current_named_effect', 'operation': 'candlemaker_incinerate_stage_gain', 'version': '1.0.1'},
            'unique:the-whispering-ice:regular': {'kind': 'current_named_effect', 'operation': 'heart_of_ice_presence_chill_freeze', 'version': '1.0.1'},
            'unique:goldrim:regular': {'kind':'all_elemental_resistance','min':25,'max':35,'version':'1.0.0'},
            'base:iron-ring:regular': {'kind':'physical_attack_damage','min':1,'max':4,'level':1,'version':'1.0.1'},
            'unique:lifesprig:regular': {'kind': 'spell_skill_levels', 'min': 1, 'max': 3, 'version': '1.0.0b'},
            'unique:wanderlust:regular': {'kind': 'movement_speed_unaffected_by_slows', 'speed': 20, 'version': '1.0.0'},
            'unique:quill-rain:regular': {'kind': 'attack_speed_damage_tradeoff', 'speed': 100, 'less_damage': 40, 'version': '1.0.0'},
            'unique:blackheart:regular': {'kind': 'intimidate_on_hit', 'chance': 25, 'seconds': 4, 'version': '1.0.0b'},
            'base:bloodstone-amulet:regular': {'kind': 'maximum_life', 'min': 30, 'max': 40, 'version': '1.0.1'},
            'base:prismatic-ring:regular': {'kind': 'all_elemental_resistance', 'min': 7, 'max': 10, 'version': '1.0.0.2'},
            'base:ruby-ring:regular': {'kind': 'fire_resistance', 'min': 20, 'max': 30, 'version': '1.0.0.2'},
            'base:sapphire-ring:regular': {'kind': 'cold_resistance', 'min': 20, 'max': 30, 'version': '1.0.0.2'},
            'base:topaz-ring:regular': {'kind': 'lightning_resistance', 'min': 20, 'max': 30, 'version': '1.0.0.2'},
            'base:amethyst-ring:regular': {'kind': 'chaos_resistance', 'min': 7, 'max': 13, 'version': '1.0.0.2'},
            'unique:snakebite:regular': {'kind': 'additional_poison_limit', 'additional': 1, 'version': '1.0.0b'},
            'unique:saffell-s-frame:regular': {'kind': 'block_cap_to_resistances', 'cannot_block': True, 'maximum_block_to_maximum_resistances': True, 'version': '1.0.0b'},
            'currency:artificer-s-orb:regular': {'kind': 'currency_use', 'operation': 'add_augment_socket', 'version': '1.0.1'},
            'currency:gemcutter-s-prism:regular': {'kind': 'currency_use', 'operation': 'improve_skill_gem_quality', 'version': '1.0.1'},
            'currency:blacksmith-s-whetstone:regular': {'kind': 'currency_use', 'operation': 'improve_martial_weapon_quality', 'version': '1.0.1'},
            'currency:arcanist-s-etcher:regular': {'kind': 'currency_use', 'operation': 'improve_caster_weapon_quality', 'version': '1.0.1'},
            'currency:armourer-s-scrap:regular': {'kind': 'currency_use', 'operation': 'improve_armour_quality', 'version': '1.0.1'},
            'currency:glassblower-s-bauble:regular': {'kind': 'currency_use', 'operation': 'improve_flask_quality', 'version': '1.0.1'},
            'currency:orb-of-alchemy:regular': {'kind': 'currency_use', 'operation': 'reroll_to_rare', 'version': '1.0.1'},
            'currency:regal-orb:regular': {'kind': 'currency_use', 'operation': 'upgrade_to_rare', 'version': '1.0.1'},
            'currency:orb-of-transmutation:regular': {'kind': 'currency_use', 'operation': 'upgrade_to_magic', 'version': '1.0.1'},
            'currency:orb-of-augmentation:regular': {'kind': 'currency_use', 'operation': 'augment_magic', 'version': '1.0.1'},
            'currency:exalted-orb:regular': {'kind': 'currency_use', 'operation': 'augment_rare', 'version': '1.0.1'},
            'currency:chaos-orb:regular': {'kind': 'currency_use', 'operation': 'replace_random_modifier', 'version': '1.0.1'},
            'currency:divine-orb:regular': {'kind': 'currency_use', 'operation': 'reroll_numeric_values', 'version': '1.0.1'},
            'currency:vaal-orb:regular': {'kind': 'currency_use', 'operation': 'corrupt_unpredictably', 'version': '1.0.1'},
            'currency:lesser-jeweller-s-orb:regular': {'kind': 'currency_use', 'operation': 'set_skill_support_sockets', 'version': '1.0.1'},
            'currency:greater-jeweller-s-orb:regular': {'kind': 'currency_use', 'operation': 'set_skill_support_sockets', 'version': '1.0.1'},
            'currency:perfect-jeweller-s-orb:regular': {'kind': 'currency_use', 'operation': 'set_skill_support_sockets', 'version': '1.0.1'},
        }, 'Exact reviewed closed-card effect hint scope changed')
        for row in compiled_index['items']:
            if row['id'] not in effect_hints:continue
            pin={'unique:goldrim:regular':'4808625e7c68aaead75bf092476ad5b21d487e25e367575fc789aef9b2cd437b',
                 'base:enriched-bloodstone-amulet:regular':'1ca234eea2a43be55626fb4012c941d6c3724f44958eeaf5f714033341e7d3ba',
                 'base:enriched-crimson-amulet:regular':'7dafd3c01a3f28771238ad7d1ff8357675d1b163c22ca398ccc7b71400e769fd',
                 'unique:gloomform:regular':'e275378339d51ec0c99e5bb8b78f8930729c9b187fa80aecff63fee5fcb57838',
                 'unique:zerphi-s-serape:regular':'40bb0562ff6241ec7b75c81d53797d2fd5e7eae17b47ab5e4eb1d2fc9dd51155',
                 'unique:gatecrasher:regular':'60c180923d08ad580fd93b2f97f29ff8affd0a7d34a2056868e3125303bc9ef1',
                 'unique:goldshaper:regular':'cf1b9426014c9b20e578ea017b85caa9228e87797470149a4a80e6a4c28e2fd4',
                 'unique:winter-s-bite:regular':'ac803a0d63597d0a3c9d8f0eea2f6aa3a3d469f870338d2da7f22810ea67fd4e',
                 'unique:caged-mammoth:regular':'ef66ac0c46d21bf7fab21c91460f2d315ff60cd977e931a631052c128aa9d2c6',
                 'unique:zalatl-s-ire:regular':'d13ef43fbdfb8ed6d671b1bf1e05dd0cc867e71339b2f4bf9b77f07c596e25ec',
                 'unique:the-last-lament:regular':'b0a01bedab0282debeafcb62da8297ec35ef4fda3dfba449ef24fe5c00d14338',
                 'unique:blueflame-bracers:regular':'399e95bfc684b04461aef72479127d40af3bba39c42406db8fc60028a954c236',
                 'unique:keelhaul:regular':'07a7df09dde5e9970ff8b88f612ce400efc57518b297dcfde3ac0e95c0e2e64c',
                 'unique:adonia-s-ego:regular':'7be353056d448b6a5b8dd3b40db8fa9382ac2160e815be1f45dcff6e0743781b',
                 'unique:candlemaker:regular':'d69aea7b324cd26abec395f54af0a060d10c8aebeddbe0c3414c9a7012bf0138',
                 'unique:the-whispering-ice:regular':'3ca91b59c8b1ea9b73cfdaa1b94c81919bceaa0836f3cba7ab1adf68a563853d',
                 'base:iron-ring:regular':'dd2a07f875ad9881e74f40e138efcdf627b91b2e1e2e5191e4bd36de2472fe1b',
                 'unique:lifesprig:regular':'b0dda2cd42da2ed1ce2e610f34a0dd9d2d2c4b4352a0aaca36c1dc794f928521',
                 'unique:wanderlust:regular':'360049e7906f5f8f112bdf4b6bdd7085d60b4b1205f32c35847c4171e0b95bd5',
                 'unique:quill-rain:regular':'81920c4c27269e3bc2f553dbf38536c2dcde21a5766fc980be41808ebce9a7a5',
                 'unique:blackheart:regular':'c0fe4359a9d2d28250ee5294d77f9b6cd90289f65aabce0539378d7943c3153e',
                 'base:bloodstone-amulet:regular':'d785e90d2b43ae5d8629e420ace08225a33b2a7a66d45f8e8477d8e89d113951',
                 'base:prismatic-ring:regular':'3ee3d6c2e3e2df184c7f8229c13b154676b85caf07fc380b7d258d98a3f8ae47',
                 'base:ruby-ring:regular':'44a3984f0788b7e0e5485831586023018772dbfe199324fcaef0b4c7abb93770',
                 'base:sapphire-ring:regular':'39943228ed7d1387506f4e00e2c6fffac0b090a5ea5d3c1a9a030c75ff06e6f8',
                 'base:topaz-ring:regular':'f35a9f3f5477070e7273bba2078dbd1b6faf267cd1600192ff690e390b0f3cf1',
                 'base:amethyst-ring:regular':'8807075224fdff528eab4d77ced708ccf5e8c63dec308ffa6570139ca361f94e',
                 'unique:snakebite:regular':'23f79d0bfdad574194ea8143c07864dd97fece52310ccf6492cc1555a9d30982',
                 'unique:saffell-s-frame:regular':'52f545dc1e667b344632892d1a478f65ca2daac4b5538b2b5c9fc722840a8cdb',
                 'currency:artificer-s-orb:regular':'c023ec440c5ff6cb36b2bed625e9f4fc0add30d12f1e7d3de948352f9f7472a0',
                 'currency:gemcutter-s-prism:regular':'69779ea5f15411d077e0b599574f70abf24a57a8db2634b27a8f55e052e87091',
                 'currency:blacksmith-s-whetstone:regular':'a1fd43128a804b4723a1bb30ab3568eca4974b4d9ed45ade8272e5bd2e90600d',
                 'currency:arcanist-s-etcher:regular':'05985603c94bad9e4843b771ce71e4a373fafd2799abaa6315325b3132492e76',
                 'currency:armourer-s-scrap:regular':'960051b9e1fea11708146778abd7b3bb9891e2532ee7c5b7bc36b86ec569621e',
                 'currency:glassblower-s-bauble:regular':'e10275d682c29ff76ead19d6d6e31a2aaaca2ad240ac5642ddea9389934e7f99',
                 'currency:orb-of-alchemy:regular':'ecf55f65626993249a0c430f57f35539126d3e297e39ef75f308d2a202f724dd',
                 'currency:regal-orb:regular':'31c95f13522fb4318bc5f0bf18c855c650b3c96dddbf2b8e86ccaa6b96aadd63',
                 'currency:orb-of-transmutation:regular':'8ff7db6983b2590d22c99c9a27f96444f1fe35d2dd08f7d984e93765f7596154',
                 'currency:orb-of-augmentation:regular':'449aacf9a81c99d41ee8536b959828b6cac0b4958bac7094b71a8244ba4cfc96',
                 'currency:exalted-orb:regular':'58eecb4c45acc128dacf0990d7fa66d069634f29e85150f4e78dd9c7698c3dcd',
                 'currency:chaos-orb:regular':'ccd7202de7dc17ca24c5cc1ee87a95ceb8e3134d511361668555ea612ba24d78',
                 'currency:divine-orb:regular':'87b8e8913165036b7779e85df8fb64b95c3abf49f3c8d45cb6960d8f02e18081',
                 'currency:vaal-orb:regular':'cd45ec2dc9ada0192932c2edde8d72c2cf8c24c05ee8847f74e44ec12ce8028a',
                 'currency:lesser-jeweller-s-orb:regular':'b6fd9e21e2a3e72af9b3eb54905e20b77221bc8eb8256058ee45fffa63d69f45',
                 'currency:greater-jeweller-s-orb:regular':'c83e2d390e545611e0226578c78f73e749415bc7516314ca1c956ca6fa33252d',
                 'currency:perfect-jeweller-s-orb:regular':'a6d489567d42d34c8533a489f7e738e317dea7d04975bafaf6b95ff46afd2041'}[row['id']]
            require(row['detail']['sha256']==pin and hashlib.sha256((artifact/row['detail']['url']).read_bytes()).hexdigest()==pin and
                    row['variant']=='regular' and not row.get('historical_identity') and not row.get('named_upgrade_of') and
                    not row.get('renamed_to') and not row.get('withdrawn_filter_notice') and 'removed' not in row.get('filter_statuses',[]),
                    'Closed-card effect evidence changed: '+row['id'])
        hints={row['id']:row['equip_hint'] for row in compiled_index['items'] if 'equip_hint' in row}
        require(len(hints)==69, 'Reviewed named equip summary scope changed; check exact proof before expanding')
        for row in compiled_index['items']:
            if row['id'] not in hints:continue
            detail=decode_item_catalogue((artifact/row['detail']['url']).read_text(encoding='utf-8'))
            proofs=[v for k,v in detail.items() if k.startswith('named_') and k.endswith('_equip')]
            require(len(proofs)==1 and proofs[0]['equip']==hints[row['id']] and not proofs[0].get('equipHold') and
                    row['variant']=='regular' and row['kind']=='unique' and not row.get('historical_identity') and not row.get('renamed_to') and
                    not row.get('withdrawn_filter_notice') and 'removed' not in row.get('filter_statuses',[]),
                    'Equip summary proof/scope changed: '+row['id'])
        require(hints.get('unique:the-eternal-spark:regular')=={'level':26,'intelligence':38} and
                hints.get('unique:the-rat-cage:regular')=={'level':33,'dexterity':40} and
                hints.get('unique:shyaba:regular')=={'level':28,'strength':37,'dexterity':50} and
                hints.get('unique:quecholli:regular')=={'level':38,'strength':68},'Named adjusted equip summary regression')
        for id_ in ('base:crystal-focus:regular','base:scout-s-vest:regular','base:temple-maul:regular','unique:deathrattle:regular',
                    'unique:facebreaker:regular','unique:mageblood:regular','unique:silks-of-veneration:regular','base:warpick:runeforged'):
            require(id_ not in hints,'Unverified ordinary/held/forged summary: '+id_)
    previews = [*(authored / 'data').glob('ascendancy-preview-1.0-*.json'), *(authored / 'data').glob('passive-tree-1.0.0.*.json'), *(authored / 'data').glob('ascendancy-preview-1.0.1-*.json'), *(authored / 'data').glob('passive-tree-1.0.1.*.json')]
    for original in previews:
        rel = 'data/' + original.name
        digest = hashlib.sha256(original.read_bytes()).hexdigest()
        require(not original.is_symlink() and original.name.endswith('.'+digest+'.json'),
                f'Unexpected Ascendancy preview fingerprint: {rel}')
        require((artifact / rel).read_bytes() == original.read_bytes(), f'Wrong Ascendancy preview output: {rel}')
        expected.add(rel)
    for original in (authored / 'assets').glob('passive-icons-*.webp'):
        rel = 'assets/' + original.name
        digest = hashlib.sha256(original.read_bytes()).hexdigest()
        require(not original.is_symlink() and original.name.endswith('.'+digest+'.webp'),
                f'Unexpected passive atlas fingerprint: {rel}')
        require((artifact / rel).read_bytes() == original.read_bytes(), f'Wrong passive atlas output: {rel}')
        expected.add(rel)
    for rel in passive_map_files(authored):
        require((artifact / rel).read_bytes() == (authored / rel).read_bytes(), "Wrong visual map output: " + rel)
        expected.add(rel)
    war_outputs=war_atlas_payloads(authored)
    for rel,payload in war_outputs.items():
        require((artifact / rel).read_bytes() == payload, "Wrong War Atlas static output: " + rel)
        expected.add(rel)
    # Only complete content-addressed prior map module closures can be retained.
    # Mutable public cache is delivered and validated separately, never by guide build.
    expected.update(war_atlas_retained(artifact,war_outputs))
    actual = set()
    for f in artifact.rglob("*"):
        require(not f.is_symlink(), f"Symlink in artifact: {f}")
        if f.is_file():
            rel=f.relative_to(artifact).as_posix()
            if rel not in expected:
                # Previously published immutable shards may remain for old tabs.
                retained=re.fullmatch(r"data/gem-profile-assets/([0-9.a-z]+)/r([0-9]+)/([a-z0-9-]+)\.([a-f0-9]{64})\.json",rel)
                linked = re.fullmatch(r"assets/passive-icons-(?:normal|muted)\.([a-f0-9]{64})\.webp",rel) or re.fullmatch(r"data/passive-tree-1\.0\.0\.([a-f0-9]{64})\.json",rel) or PASSIVE_MAP_ASSET.fullmatch(rel) or RETAINED_ASSET.fullmatch(rel) or RETAINED_VIEW.fullmatch(rel) or RETAINED_SUGGESTIONS.fullmatch(rel) or BACKDROP.fullmatch(rel) or HOME_EVENT_ART_PATH.fullmatch(rel) or ASCENDANCY_ASSET.fullmatch(rel) or ASCENDANCY_PICTURE.fullmatch(rel) or re.fullmatch(r"data/item-catalogue/[a-z0-9-]+\.([a-f0-9]{64})\.json",rel)
                client_asset = CLIENT_NUMERIC_ASSET.fullmatch(rel)
                engraving_asset = ENGRAVING_ASSET.fullmatch(rel)
                current_pin = CURRENT_GEM_PINS.get(rel)
                if current_pin:
                    require(f.stat().st_size==current_pin[0], f"Unexpected retained current gem size: {rel}")
                digest = retained[4] if retained else linked[1] if linked else client_asset[3] if client_asset else engraving_asset[1] if engraving_asset else current_pin[1] if current_pin else None
                require(digest is not None and hashlib.sha256(f.read_bytes()).hexdigest() == digest,
                        f"Unexpected public file: {rel}")
            actual.add(rel)
    require(expected - {"README.md"} <= actual, "Gaming artifact is incomplete")
    fallback=(artifact / "docs/poe2/index.html").read_text(encoding="utf-8")
    require(f'location.replace("{HOST}"+location.search+location.hash)' in fallback,
            "New-host compatibility alias must preserve the exact fragment")
    print(f"PASS: {len(entries)} stable records, {profiles} current immutable profiles, gaming-only file inventory.")

if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("Usage: python tools/check_gaming_artifact.py ARTIFACT AUTHORED_GUIDE_DIR")
    check(sys.argv[1], sys.argv[2])
