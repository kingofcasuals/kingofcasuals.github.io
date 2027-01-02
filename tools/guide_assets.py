"""Content-address the CSS, ledger and JavaScript of the published guide."""
import base64
import gzip
import hashlib
import json
import re
import unicodedata
from urllib.parse import urlsplit
from html.parser import HTMLParser

from client_numeric_assets import EMPTY as CLIENT_NUMERIC_EMPTY, DECL as CLIENT_NUMERIC_DECL, assemble_client_numeric, validate_client_numeric_output
from current_gem_assets import (MANIFEST_EMPTY as CURRENT_GEM_MANIFEST_EMPTY, MANIFEST_DECL as CURRENT_GEM_MANIFEST_DECL, BINDINGS_EMPTY as CURRENT_GEM_BINDINGS_EMPTY, BINDINGS_DECL as CURRENT_GEM_BINDINGS_DECL, assemble_current_gems, validate_current_gem_output, verify_reviewed_static_packed_tables)
from render_guide import VIEWS, render_view
from gem_engraving import ASSET as ENGRAVING_ASSET, EMPTY as ENGRAVING_EMPTY, DECL as ENGRAVING_DECL, payload as engraving_payload

STYLE = re.compile(r"<style>([\s\S]*?)</style>")
SCRIPT = re.compile(r"<script>([\s\S]*?)</script>")
COLD_HOME = re.compile(r"<script>window\.guideColdHome=.*?</script>\n")
COLD_HOME_APP_MARKER = "const early=window.guideColdHome;"
LEDGER = re.compile(r"(?m)^const DATA = (\{.*\});\n")
DIGEST = "[0-9a-f]{64}"
SRI = r"sha256-[A-Za-z0-9+/]{43}="
FILENAMES = {"style": ("guide", "css"), "ledger": ("ledger", "js"), "app": ("guide", "js"), "config": ("current-gems", "js")}
PATH = {key: rf"assets/{name}\.({DIGEST})\.{ext}" for key, (name, ext) in FILENAMES.items()}
VIEW_MANIFEST = re.compile(r"(?m)^const GUIDE_VIEW_ASSETS=(\{.*\});$")
RETAINED_VIEW = re.compile(rf"views/(?:{'|'.join(map(re.escape,VIEWS))})\.({DIGEST})\.html")
RETAINED_ASSET = re.compile(rf"assets/(?:(?:guide|ledger|entry-art|item-catalogue)|current-gems(?=\.{DIGEST}\.js$))\.({DIGEST})\.(?:css|js)")
ITEM_INDEX_EMPTY = 'const GUIDE_ITEM_CATALOGUE_INDEX="";'
PATCH_ITEM_PROJECTION_EMPTY = 'const GUIDE_PATCH_ITEM_PROJECTION={};'
PATCH_ITEM_PROJECTION_DECL = re.compile(r'^const GUIDE_PATCH_ITEM_PROJECTION=.*?;$', re.M)
ITEM_INDEX_PATH = re.compile(rf'const GUIDE_ITEM_CATALOGUE_INDEX="\./(data/item-catalogue/index\.({DIGEST})\.json)";')
ITEM_CATALOGUE_EMPTY = 'const GUIDE_ITEM_CATALOGUE_ASSET="";'
ITEM_CATALOGUE_PATH = re.compile(rf'const GUIDE_ITEM_CATALOGUE_ASSET="\./(assets/item-catalogue\.({DIGEST})\.js)";')
LEGACY_ART_EMPTY = 'const GUIDE_ENTRY_ART_ASSET="";'
LEGACY_ART_IDS_EMPTY = 'const GUIDE_ENTRY_ART_IDS=[];'
ENTRY_ART_EMPTY = 'const GUIDE_ENTRY_ART_ASSET={};'
ENTRY_ART_IDS_EMPTY = 'const GUIDE_ENTRY_ART_IDS={};'
ENTRY_ART_SIZES_EMPTY = 'const GUIDE_ENTRY_ART_SIZES={};'
ENTRY_ART_SIZES_DECL = re.compile(r'^const GUIDE_ENTRY_ART_SIZES=.*?;$', re.M)
ENTRY_ART_TOKEN = '/* @ENTRY_ART@ */'
ENTRY_ART_GROUP = re.compile(r"[0-9]+\.[0-9]+\.[0-9]+-(?:skills|supports|uniques|items|weapons)")
ENTRY_ART_FAMILY = {"Skills":"skills", "Support Gems":"supports", "Unique Items":"uniques",
                    "Uniques & Items":"items", "Weapons":"weapons"}
ENTRY_ART_LIMIT = 12 * 1024
ENTRY_ART_IDS_DECL = re.compile(r'^const GUIDE_ENTRY_ART_IDS=.*?;$', re.M)
ENTRY_ART_RECORDS = re.compile(r'^const ENTRY_ART=Object\.freeze\((\{[\s\S]*?^\})\);$', re.M)
ENTRY_ART_DECL = re.compile(r'^const GUIDE_ENTRY_ART_ASSET=.*?;$', re.M)
ENTRY_ART_PATH = re.compile(rf'const GUIDE_ENTRY_ART_ASSET="\./(assets/entry-art\.({DIGEST})\.js)";')
POE2DB_ITEM_ART = re.compile(r"https://cdn\.poe2db\.tw/image/Art/2DItems/(?:Armours|Belts|Weapons)/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_-]+\.webp")
POE2DB_UNIQUE_AMULET_ART = re.compile(r"https://cdn\.poe2db\.tw/image/Art/2DItems/Amulets/Uniques/[A-Za-z0-9_-]+\.webp")
POE2DB_OFFHAND_ART = re.compile(r"https://cdn\.poe2db\.tw/image/Art/2DItems/(?:Offhand/Shields|Quivers/Basetypes)/[A-Za-z0-9_-]+\.webp")
POE2DB_SUPPORT_ART = re.compile(r"https://cdn\.poe2db\.tw/image/Art/2DItems/Gems/New/NewSupport/[A-Za-z0-9_-]+\.webp")
# Exact primary tooltip witnesses, not evidence of game stats or availability.
POE2DB_MODERN_SKILL_ART = {
    'p100-sk-new-duplicity': ('Duplicity',
        'https://cdn.poe2db.tw/image/1.0.0/Duplicity.webp',
        'https://poe2db.tw/us/Duplicity'),
    'p100-sk-new-eclipse': ('Eclipse',
        'https://cdn.poe2db.tw/image/1.0.0/Eclipse.webp',
        'https://poe2db.tw/us/Eclipse'),
    'p100-sk-new-pestilent-volley': ('Pestilent Volley',
        'https://cdn.poe2db.tw/image/1.0.0/Pestilent_Volley.webp',
        'https://poe2db.tw/us/Pestilent_Volley'),
    'p100-sk-new-scrap-collector': ('Scrap Collector',
        'https://cdn.poe2db.tw/image/1.0.0/Scrap_Collector.webp',
        'https://poe2db.tw/us/Scrap_Collector'),
    'p100-sk-new-shadow-assault': ('Shadow Assault',
        'https://cdn.poe2db.tw/image/1.0.0/Shadow_Assault.webp',
        'https://poe2db.tw/us/Shadow_Assault'),
    'p100-sk-new-detonate': ('Detonate',
        'https://cdn.poe2db.tw/image/1.0.0/Detonate.webp',
        'https://poe2db.tw/us/Detonate'),
    'p100-sk-new-contingency-plan': ('Contingency Plan',
        'https://cdn.poe2db.tw/image/1.0.0/Contingency_Plan.webp',
        'https://poe2db.tw/us/Contingency_Plan'),
    'p100-sk-new-grim-bargain': ('Grim Bargain',
        'https://cdn.poe2db.tw/image/1.0.0/Grim_Bargain.webp',
        'https://poe2db.tw/us/Grim_Bargain'),
    'p100-sk-new-echoing-strikes': ('Echoing Strikes',
        'https://cdn.poe2db.tw/image/1.0.0/Echoing_Strikes.webp',
        'https://poe2db.tw/us/Echoing_Strikes'),
    'p100-sk-new-worldcutter': ('Worldcutter',
        'https://cdn.poe2db.tw/image/1.0.0/Worldcutter.webp',
        'https://poe2db.tw/us/Worldcutter'),
    'p100-sk-new-electrocution-trap': ('Electrocution Trap',
        'https://cdn.poe2db.tw/image/1.0.0/Electrocution_Trap.webp',
        'https://poe2db.tw/us/Electrocution_Trap'),
    'p100-sk-new-poison-trap': ('Poison Trap',
        'https://cdn.poe2db.tw/image/1.0.0/Poison_Trap.webp',
        'https://poe2db.tw/us/Poison_Trap'),
    'p100-sk-new-blade-conduit': ('Blade Conduit',
        'https://cdn.poe2db.tw/image/1.0.0/Blade_Conduit.webp',
        'https://poe2db.tw/us/Blade_Conduit'),
    'p100-sk-new-intimidate': ('Intimidate',
        'https://cdn.poe2db.tw/image/1.0.0/Intimidate.webp',
        'https://poe2db.tw/us/Intimidate'),
    'p100-sk-new-earthrend': ('Earthrend',
        'https://cdn.poe2db.tw/image/1.0.0/Earthrend.webp',
        'https://poe2db.tw/us/Earthrend'),
    'p100-sk-new-blade-vortex': ('Blade Vortex',
        'https://cdn.poe2db.tw/image/1.0.0/Blade_Vortex.webp',
        'https://poe2db.tw/us/Blade_Vortex'),
    'p100-sk-new-viper-strike': ('Viper Strike',
        'https://cdn.poe2db.tw/image/1.0.0/Viper_Strike.webp',
        'https://poe2db.tw/us/Viper_Strike'),
    'p100-sk-new-whirling-blades': ('Whirling Blades',
        'https://cdn.poe2db.tw/image/1.0.0/Whirling_Blades.webp',
        'https://poe2db.tw/us/Whirling_Blades'),
    'p100-sk-new-blade-plunge': ('Blade Plunge',
        'https://cdn.poe2db.tw/image/1.0.0/Blade_Plunge.webp',
        'https://poe2db.tw/us/Blade_Plunge'),
    'p100-sk-new-charged-slash': ('Charged Slash',
        'https://cdn.poe2db.tw/image/1.0.0/Charged_Slash.webp',
        'https://poe2db.tw/us/Charged_Slash'),
    'p100-sk-new-engage': ('Engage',
        'https://cdn.poe2db.tw/image/1.0.0/Engage.webp',
        'https://poe2db.tw/us/Engage'),
}
POE2DB_SKILL_ART = re.compile(r"https://cdn\.poe2db\.tw/image/art/2dart/skillicons/4k/[a-z0-9_-]+\.webp")
POE2DB_CARD = re.compile(r"https://poe2db\.tw/us/[A-Za-z0-9_-]+")



def only(pattern, text):
    results = list(pattern.finditer(text))
    if len(results) != 1:
        raise ValueError(f"Expected one match for {pattern.pattern}")
    return results[0]


def integrity(payload):
    digest = hashlib.sha256(payload)
    return digest.hexdigest(), "sha256-" + base64.b64encode(digest.digest()).decode("ascii")


def unique_records(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"Duplicate artwork key: {key}")
        result[key] = value
    return result


def art_json(value):
    return json.dumps(value, separators=(",", ":"), ensure_ascii=True, sort_keys=True)


def patch_item_key(value):
    # Keep identical to normalizeLedgerSearch for these canonical item names.
    value = re.sub(r"[\u0300-\u036f]", "", unicodedata.normalize("NFKD", value or "")).lower()
    value = re.sub(r"['‘’]", "", value)
    value = re.sub(r"\barmor(s)?\b", r"armour\1", value, flags=re.ASCII)
    value = re.sub(r"\bscep(?:tre|ter)s?\b", "sceptre", value, flags=re.ASCII)
    return re.sub(r"[^a-z0-9]+", " ", value).strip()



# Name-only completion. Bits: current item, older item, 1.x skill note,
# support note, playable class/Ascendancy, and another indexed 1.x note.
SEARCH_SUGGESTIONS_EMPTY = 'const GUIDE_SEARCH_SUGGESTIONS_ASSET="";'
SEARCH_SUGGESTIONS_PATH = re.compile(rf'const GUIDE_SEARCH_SUGGESTIONS_ASSET="\./(data/search-suggestions\.({DIGEST})\.json)";')
RETAINED_SUGGESTIONS = re.compile(rf'data/search-suggestions\.({DIGEST})\.json')

def search_suggestions_payload(index, data):
    if index.get("schema_version") != 1 or index.get("version") != "1.0.0":
        raise ValueError("Unexpected catalogue index for name suggestions")
    names = {}
    def add(name, mask):
        if isinstance(name, str) and 1 < len(name) <= 100 and patch_item_key(name):
            names[name] = names.get(name, 0) | mask
    for row in index["items"]:
        name = row["name"]
        if row["variant"] in ("runeforged", "runemastered"):
            name = row["variant"].title() + " " + name
        elif row["variant"] != "regular":
            continue
        if row.get("archive_variant_qualifier"):
            name += " (" + row["archive_variant_qualifier"] + ")"
        if row.get("historical_identity"):
            add(name, 2)
        elif not (row.get("renamed_to") or row.get("withdrawn_filter_notice") or
                  set(row.get("filter_statuses", [])) & {"removed", "renamed", "withdrawn"}):
            add(name, 1)
    for row in data["entries"]:
        if (re.fullmatch(r"1\.\d+\.\d+(?:[a-z]+\d*)?", row["ver"], re.I) and
                row["id"] not in data.get("withdrawn_entries", {}) and row.get("verdict") != "REMOVED" and
                row.get("source_status", "").startswith(("Checked", "Confirmed"))):
            add(row["entity"], {"Skills": 4, "Support Gems": 8}.get(row["cat"], 32))
    for cls in data["classes"]:
        if cls.get("casual"):
            add(cls["name"], 16)
            for asc in cls["ascendancies"]:
                add(asc["name"], 16)
    return (json.dumps({"schema": 1, "rows": [[name, names[name]] for name in sorted(names, key=lambda n: (patch_item_key(n), n))]},
                       ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")


def patch_item_projection(index, data):
    """Exact regular current item navigation, not a new stat/availability assertion."""
    if index.get("schema_version") != 1 or index.get("version") != "1.0.0":
        raise ValueError("Unexpected item index for exact patch shortcuts")
    entries = {e["id"]: e for e in data["entries"]}
    owners = {}
    for row in index["items"]:
        if row["variant"] == "regular":
            for name in [row["name"], *row.get("aliases", [])]:
                owners.setdefault(patch_item_key(name), set()).add(row["id"])
    result = {}
    for row in index["items"]:
        kind, rid = row["kind"], row["id"]
        term = patch_item_key(row["name"])
        if (kind not in ("base", "unique") or row["variant"] != "regular" or
                not re.fullmatch(kind + r":[a-z0-9-]+:regular", rid) or not term or
                row.get("aliases") or
                any(row.get(key) for key in ("historical_identity", "renamed_to",
                    "withdrawn_filter_notice", "named_upgrade_of")) or
                set(row.get("filter_statuses", [])) & {"removed", "renamed", "withdrawn"} or
                not (row.get("reviewed_properties") is True or row.get("current_item_reference") is True) or
                owners.get(term) != {rid}):
            continue
        if not any(entry_id not in data.get("withdrawn_entries", {}) and
                (entry := entries.get(entry_id)) and entry.get("gear_kind") == kind and
                entry["ver"] in ("1.0.0", "1.0.1") and
                entry["cat"] in ("Weapons", "Unique Items", "Other items & crafting", "Uniques & Items") and
                entry["verdict"] != "REMOVED" and patch_item_key(entry["entity"]) == term
                for entry_id in row.get("ledger_ids", [])):
            continue
        if term in result:
            raise ValueError("Duplicate exact item shortcut")
        result[term] = rid
    return result


def patch_item_projection_decl(index, data):
    return "const GUIDE_PATCH_ITEM_PROJECTION=" + art_json(patch_item_projection(index, data)) + ";"


def modern_skill_art_matches(key, item):
    seed = POE2DB_MODERN_SKILL_ART.get(key)
    return bool(seed and item[:3] == [seed[1], 64, 64]
                and item[3] == {"source": "poe2db", "card": seed[2], "patch": "1.0.0"})


def voltfang_weapon_art_matches(key, item):
    # This independently reviewed talisman card uses an Offhand CDN folder.
    # Do not treat that folder as weapon classification or whitelist its siblings.
    return key == "p100-gear-weapon-voltfang-talisman" and item == [
        "https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Talismans/VoltfangTalisman.webp",
        212, 212, {"source": "poe2db", "card": "https://poe2db.tw/us/Voltfang_Talisman", "patch": "1.0.0"}]


# Exact inventory files checked against their individual public cards.
POE2DB_PINNED_UNIQUE_ART = {'p100-uni-3-bloodbarrier': ['https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/BloodBarrier.webp', 212, 212, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Bloodbarrier', 'patch': '1.0.0'}], 'p100-gear-unique-cadiro-s-gambit': ['https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Uniques/PerandusTurnstile.webp', 212, 316, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Cadiros_Gambit', 'patch': '1.0.0'}], 'p100-gear-unique-the-auspex': ['https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/The%20Auspex.webp', 212, 316, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/The_Auspex', 'patch': '1.0.0'}], 'p100-gear-unique-the-belly-of-the-beast': ['https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/BellyOfTheBeast.webp', 212, 316, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Belly_of_the_Beast', 'patch': '1.0.0'}], 'p100-uni-2-ashcaller': ['https://cdn.poe2db.tw/image/1.0.0/Ashwaker.webp', 78, 234, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Ashcaller', 'patch': '1.0.0'}], 'p100-uni-2-hiltless': ['https://cdn.poe2db.tw/image/1.0.0/Hiltless.webp', 80, 162, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Hiltless', 'patch': '1.0.0'}], 'p100-uni-2-siegebreaker': ['https://cdn.poe2db.tw/image/art/2ditems/belts/uniques/siegebreaker.webp', 212, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Siegebreaker', 'patch': '1.0.0'}]}
POE2DB_PINNED_UNIQUE_ART.update({'p100-gear-unique-melting-maelstrom': ['https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Uniques/MeltingMaelstrom.webp', 105, 212, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Melting_Maelstrom', 'patch': '1.0.0'}], 'p100-gear-unique-the-taming': ['https://cdn.poe2db.tw/image/Art/2DItems/Rings/Uniques/TheTaming.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/The_Taming', 'patch': '1.0.0'}], 'p100-gear-unique-the-adorned': ['https://cdn.poe2db.tw/image/Art/2DItems/Jewels/TrialmasterJewel.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/The_Adorned', 'patch': '1.0.0'}], 'p100-gear-unique-venopuncture': ['https://cdn.poe2db.tw/image/Art/2DItems/Rings/Uniques/Venopuncture.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Venopuncture', 'patch': '1.0.0'}], 'p100-gear-unique-fury-of-the-king': ['https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Talismans/Uniques/VesselOfWrath.webp', 212, 212, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Fury_of_the_King', 'patch': '1.0.0'}], 'p100-gear-unique-glowswarm': ['https://cdn.poe2db.tw/image/Art/2DItems/Rings/Uniques/Glowswarm.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Glowswarm', 'patch': '1.0.0'}], 'p100-gear-unique-seed-of-cataclysm': ['https://cdn.poe2db.tw/image/Art/2DItems/Rings/Uniques/SeedOfCataclysm.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Seed_of_Cataclysm', 'patch': '1.0.0'}], 'p100-uni-2-fidelio': ['https://cdn.poe2db.tw/image/1.0.0/Fidelio.webp', 245, 320, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Fidelio', 'patch': '1.0.0'}], 'p100-uni-2-nightwalker': ['https://cdn.poe2db.tw/image/1.0.0/Nightwalker.webp', 214, 320, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Nightwalker', 'patch': '1.0.0'}]})
POE2DB_UNIQUE_CARD_TITLE = {'p100-gear-unique-the-belly-of-the-beast': 'Belly of the Beast'}

# Exact canonical GGG skill artwork on the named card, not separately versioned artwork or stats.
POE2DB_EXACT_CANONICAL_SKILL_ART = {
    'p100-sk-new-cluster-trap': ('Cluster Trap', 'catalog', ['https://cdn.poe2db.tw/image/1.0.0/Cluster_Trap.webp', 64, 64, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Cluster_Trap', 'patch': '1.0.0'}]),
    'p100-sk-new-blood-rage': ('Blood Rage', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DArt/SkillIcons/bloodrage.webp', 64, 64, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Blood_Rage', 'patch': '1.0.0'}]),
    'p100-sk-new-sandblast': ('Sandblast', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DArt/SkillIcons/SorceressSandDjinnCorpseBeetles.webp', 64, 64, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Sandblast', 'patch': '1.0.0'}]),
    'p100-sk-16-cull-the-weak': ('Cull the Weak', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/FrenziedLungeSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Cull_The_Weak', 'patch': '1.0.0'}]),
    'p100-sk-new-cobra-lash': ('Cobra Lash', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DArt/SkillIcons/CobraLash.webp', 64, 64, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Cobra_Lash', 'patch': '1.0.0'}]),
    'p100-checked-living-bomb': ('Living Bomb', 'verified', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/LivingBombSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Living_Bomb', 'patch': '1.0.0'}]),
    'p100-rev1210-bone-offering': ('Bone Offering', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/WitchBoneOfferingSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Bone_Offering', 'patch': '1.0.0'}]),
    'p100-rev1210-ravenous-swarm': ('Ravenous Swarm', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/WitchRavenousSwarmSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Ravenous_Swarm', 'patch': '1.0.0'}]),
}


# Pinned 1.0 showcase icons only. Their display does not verify full gem properties.
POE2DB_EXACT_CANONICAL_SKILL_ART.update({
    'p100-sk-new': ('Arcane Parry', 'catalog', ['https://cdn.poe2db.tw/image/1.0.0/Arcane_Parry.webp', 60, 60, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Arcane_Parry', 'patch': '1.0.0', 'edition': 'preview'}]),
    'p100-sk-new-rain-of-steel': ('Rain of Steel', 'catalog', ['https://cdn.poe2db.tw/image/1.0.0/Rain_of_Steel.webp', 64, 64, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Rain_of_Steel', 'patch': '1.0.0', 'edition': 'preview'}]),
    'p100-sk-new-rending-dash': ('Rending Dash', 'catalog', ['https://cdn.poe2db.tw/image/1.0.0/Rending_Dash.webp', 64, 64, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Rending_Dash', 'patch': '1.0.0', 'edition': 'preview'}]),
    'p100-sk-new-blade-of-night': ('Blade of Night', 'catalog', ['https://cdn.poe2db.tw/image/1.0.0/Blade_of_Night.webp', 64, 64, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Blade_of_Night', 'patch': '1.0.0', 'edition': 'preview'}]),
    'p100-sk-new-cloak-of-darkness': ('Cloak of Darkness', 'catalog', ['https://cdn.poe2db.tw/image/1.0.0/Cloak_of_Darkness.webp', 64, 64, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Cloak_of_Darkness', 'patch': '1.0.0', 'edition': 'preview'}]),
    'p100-sk-new-fire-trap': ('Fire Trap', 'catalog', ['https://cdn.poe2db.tw/image/1.0.0/Fire_Trap.webp', 64, 64, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Fire_Trap', 'patch': '1.0.0', 'edition': 'preview'}]),
    'p100-sk-new-nightmare': ('Nightmare', 'catalog', ['https://cdn.poe2db.tw/image/1.0.0/Nightmare.webp', 88, 89, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Nightmare', 'patch': '1.0.0', 'edition': 'preview'}]),
    'p100-sk-new-shadow-extraction': ('Shadow Extraction', 'catalog', ['https://cdn.poe2db.tw/image/1.0.0/Shadow_Extraction.webp', 64, 64, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Shadow_Extraction', 'patch': '1.0.0', 'edition': 'preview'}]),
    'p100-sk-new-whispers-of-the-damned': ('Whispers of the Damned', 'catalog', ['https://cdn.poe2db.tw/image/1.0.0/Whispers_of_the_Damned.webp', 64, 64, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Whispers_of_the_Damned', 'patch': '1.0.0', 'edition': 'preview'}]),
    'p100-sk-new-molten-forge': ('Molten Forge', 'catalog', ['https://cdn.poe2db.tw/image/1.0.0/Molten_Forge.webp', 64, 64, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Molten_Forge', 'patch': '1.0.0', 'edition': 'preview'}]),
})

# Exact named skill-card icons with explicit 1.0 history, not full client stat evidence.
POE2DB_EXACT_CANONICAL_SKILL_ART.update({
    'p100-sk-twister': ('Twister', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/TwisterSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Twister', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-storm-lance': ('Storm Lance', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/OverchargedSpearSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Storm_Lance', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-siphoning-strike': ('Siphoning Strike', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/SiphoningStrikeSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Siphoning_Strike', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-vaulting-impact': ('Vaulting Impact', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/VaultingImpactSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Vaulting_Impact', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-flicker-strike': ('Flicker Strike', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/FlickerStrikeTeleportSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Flicker_Strike', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-frozen-locus': ('Frozen Locus', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/IceAmbushSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Frozen_Locus', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-whirling-assault': ('Whirling Assault', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/WhirlingAssaultSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Whirling_Assault', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-gathering-storm': ('Gathering Storm', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/GatheringStormSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Gathering_Storm', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-electrocuting-arrow': ('Electrocuting Arrow', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/ElectrocutingRodSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Electrocuting_Arrow', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-escape-shot': ('Escape Shot', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/FrostEscapeSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Escape_Shot', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-lightning-arrow': ('Lightning Arrow', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/LightningArrowSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Lightning_Arrow', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-poisonburst-arrow': ('Poisonburst Arrow', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/RangerPoisonArrowSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Poisonburst_Arrow', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-sniper-s-mark': ("Sniper's Mark", 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/SnipersMarkSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Snipers_Mark', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-spiral-volley': ('Spiral Volley', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/RangerSpiralVolleySkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Spiral_Volley', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-stormcaller-arrow': ('Stormcaller Arrow', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/ShockingArrowSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Stormcaller_Arrow', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-toxic-domain': ('Toxic Domain', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/ToxicDomainSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Toxic_Domain', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-toxic-growth': ('Toxic Growth', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/PoisonBloomSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Toxic_Growth', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-vine-arrow': ('Vine Arrow', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/PoisonVineSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Vine_Arrow', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-leap-slam': ('Leap Slam', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/LeapSlamSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Leap_Slam', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-shield-wall': ('Shield Wall', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/BruteShieldWallSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Shield_Wall', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-sunder': ('Sunder', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/SunderSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Sunder', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-volcanic-fissure': ('Volcanic Fissure', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/VolcanicFissureSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Volcanic_Fissure', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-furious-slam': ('Furious Slam', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/BearSlamlSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Furious_Slam', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-lunar-assault': ('Lunar Assault', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/DruidLunarAssaultSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Lunar_Assault', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-pounce': ('Pounce', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/WolfLeapAttackSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Pounce', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-rampage': ('Rampage', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/BearRampagelSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Rampage', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-rolling-magma': ('Rolling Magma', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/DruidRollingMagmaSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Rolling_Magma', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-lightning-spear': ('Lightning Spear', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/StormSpearSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Lightning_Spear', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-explosive-spear': ('Explosive Spear', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/RemoteMineSpearSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Explosive_Spear', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-whirlwind-lance': ('Whirlwind Lance', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/WindstormLanceSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Whirlwind_Lance', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-blood-hunt': ('Blood Hunt', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/HuntressBloodHuntSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Blood_Hunt', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-disengage': ('Disengage', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/ImpaleSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Disengage', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-thunderous-leap': ('Thunderous Leap', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/ThunderousLeapSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Thunderous_Leap', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-glacial-lance': ('Glacial Lance', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/GlacialLanceSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Glacial_Lance', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-rake': ('Rake', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/BloodHuntSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Rake', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-falling-thunder': ('Falling Thunder', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/LightningStrikeSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Falling_Thunder', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-new-eviscerate': ('Eviscerate', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DArt/SkillIcons/DuelistKillZone.webp', 64, 64, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Eviscerate', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-new-gladiator-s-prowess': ("Gladiator's Prowess", 'catalog', ['https://cdn.poe2db.tw/image/Art/2DArt/SkillIcons/DuelistDualWildReadyStanceGlory.webp', 64, 64, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Gladiators_Prowess', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-new-jagged-edge': ('Jagged Edge', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DArt/SkillIcons/ShadowJaggedEdge.webp', 64, 64, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Jagged_Edge', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-new-shock-and-awe': ('Shock and Awe', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DArt/SkillIcons/DuelistLightningGlorySkill.webp', 64, 64, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Shock_and_Awe', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-new-skewer': ('Skewer', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DArt/SkillIcons/DuelistOpenWound.webp', 64, 64, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Skewer', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-new-slicing-winds': ('Slicing Winds', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DArt/SkillIcons/DuelistSlicingWinds.webp', 64, 64, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Slicing_Winds', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-new-viper-s-bite': ("Viper's Bite", 'catalog', ['https://cdn.poe2db.tw/image/Art/2DArt/SkillIcons/ShadowVipersBite.webp', 64, 64, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Vipers_Bite', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-new-weaver-s-trap': ("Weaver's Trap", 'catalog', ['https://cdn.poe2db.tw/image/Art/2DArt/SkillIcons/ShadowWeaverTrap.webp', 64, 64, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Weavers_Trap', 'patch': '1.0.0', 'edition': 'source-linked'}]),
})

# Exact primary icons from named skill cards with explicit version 1.0.0 history.
POE2DB_EXACT_CANONICAL_SKILL_ART.update({
    'p100-sk-new-seething-metal': ('Seething Metal', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DArt/SkillIcons/SeethingMetal.webp', 64, 64, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Seething_Metal', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-new-spirits-of-solerai': ('Spirits of Solerai', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DArt/SkillIcons/SpiritsofSolerai.webp', 64, 64, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Spirits_of_Solerai', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-new-soul-extraction': ('Soul Extraction', 'catalog', ['https://cdn.poe2db.tw/image/Art/2DArt/SkillIcons/WitchBlight.webp', 64, 64, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Soul_Extraction', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-3': ('Galvanic Rounds', 'catalog', ['https://cdn.poe2db.tw/image/art/2dart/skillicons/4k/rapidshotstormblast.webp', 88, 88, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Galvanic_Rounds', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-sk-4': ('Galvanic Shards → Shockburst Shards', 'catalog', ['https://cdn.poe2db.tw/image/art/2dart/skillicons/4k/burstshotstormblast.webp', 88, 88, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Shockburst_Shards', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-rev1208-supercharged-slam-stages': ('Supercharged Slam — stage gain fix', 'catalog', ['https://cdn.poe2db.tw/image/art/2dart/skillicons/4k/brutesuperchargedslam.webp', 88, 88, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Supercharged_Slam', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-rev1211-siege-cascade': ('Siege Cascade', 'catalog', ['https://cdn.poe2db.tw/image/art/2dart/skillicons/4k/siegecascadephysical.webp', 88, 88, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Siege_Cascade', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-rev1211-armour-piercing-rounds': ('Armour Piercing Rounds', 'catalog', ['https://cdn.poe2db.tw/image/art/2dart/skillicons/4k/rapidshotphysical.webp', 88, 88, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Armour_Piercing_Rounds', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-rev1211-explosive-shot': ('Explosive Shot', 'catalog', ['https://cdn.poe2db.tw/image/art/2dart/skillicons/4k/powershotincendiary.webp', 88, 88, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Explosive_Shot', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-rev1211-glacial-bolt': ('Glacial Bolt', 'catalog', ['https://cdn.poe2db.tw/image/art/2dart/skillicons/4k/powershotpermafrost.webp', 88, 88, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Glacial_Bolt', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-rev1211-permafrost-bolts': ('Permafrost Bolts', 'catalog', ['https://cdn.poe2db.tw/image/art/2dart/skillicons/4k/burstshotpermafrost.webp', 88, 88, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Permafrost_Bolts', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-rev1211-hailstorm-rounds': ('Hailstorm Rounds', 'catalog', ['https://cdn.poe2db.tw/image/art/2dart/skillicons/4k/siegecascadepermafrost.webp', 88, 88, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Hailstorm_Rounds', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-rev1211-ice-shards': ('Ice Shards', 'catalog', ['https://cdn.poe2db.tw/image/art/2dart/skillicons/4k/rapidshotpermafrost.webp', 88, 88, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Ice_Shards', 'patch': '1.0.0', 'edition': 'source-linked'}]),
    'p100-rev1211-hexblast': ('Hexblast', 'catalog', ['https://cdn.poe2db.tw/image/art/2dart/skillicons/4k/witchhexblast.webp', 88, 88, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Hexblast', 'patch': '1.0.0', 'edition': 'source-linked'}]),
})

def exact_canonical_skill_art_matches(key, item):
    pin = POE2DB_EXACT_CANONICAL_SKILL_ART.get(key)
    return pin is not None and pin[2] == item


def exact_vizoma_art_matches(key, item):
    return key == 'p100-gear-item-soul-core-of-vizoma' and item == ['https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/GreaterSoulCoreVision.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Soul_Core_of_Vizoma', 'patch': '1.0.0'}]


def pinned_unique_art_matches(key, item):
    return POE2DB_PINNED_UNIQUE_ART.get(key) == item


POE2DB_PINNED_SKILL_GEM_ART = {'p100-sk-7-siege-ballista': ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/ArtilleryBallistaSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Siege_Ballista', 'patch': '1.0.0'}], 'p100-sk-8': ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/GrenadeBallistaMetaSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Mortar_Cannon', 'patch': '1.0.0'}], 'p100-sk-11': ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/MagmaBarrierSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Magma_Barrier', 'patch': '1.0.0'}], 'p100-sk-15-herald-of-ash': ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/HeraldofAshSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Herald_of_Ash', 'patch': '1.0.0'}], 'p100-sk-16': ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/KillingPalmSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Killing_Palm', 'patch': '1.0.0'}], 'p100-sk-17': ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/ExpeditionLeylinesGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Leylines', 'patch': '1.0.0'}], 'p100-sk-19-ice-shot': ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/RangerShearingBoltsSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Ice-Tipped_Arrows', 'patch': '1.0.0'}], 'p100-sk-19-detonating-arrow': ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/DetonatingArrowSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Detonating_Arrow', 'patch': '1.0.0'}], 'p100-sk-19-mountain-s-fury': ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/DruidFuryoftheMountainSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Fury_of_the_Mountain', 'patch': '1.0.0'}], 'p100-checked-elemental-weakness': ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/ElementalWeaknessSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Elemental_Weakness', 'patch': '1.0.0'}], 'p100-checked-fireball': ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/GreaterFireballSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Fireball', 'patch': '1.0.0'}], 'p100-checked-frost-wall': ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/FrostWallSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Frost_Wall', 'patch': '1.0.0'}], 'p100-checked-incinerate': ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/IncinerateSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Incinerate', 'patch': '1.0.0'}], 'p100-checked-lightning-warp': ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/LightningWarpSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Lightning_Warp', 'patch': '1.0.0'}], 'p100-checked-orb-of-storms': ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/OrbOfStormsSkillGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Orb_of_Storms', 'patch': '1.0.0'}]}

def exact_inventory_skill_art_matches(key, item):
    return POE2DB_PINNED_SKILL_GEM_ART.get(key) == item


# Exact public card links and exact 1.0.0.2 client base identities were reconciled.
# This pins third-party card artwork, not the bytes of artwork bundled with the client.
POE2DB_CLIENT_IDENTIFIED_SUPPORT_ART = {
    'p100-support-review-searing-flame-i': ('Searing Flame I', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/SearingFlameSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Searing_Flame_I', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-support-review-searing-flame-ii': ('Searing Flame II', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/SearingFlameSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Searing_Flame_II', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-support-review-spectral-volley': ('Spectral Volley', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/SpectralArrowsSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Spectral_Volley', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sup-sys1-accelerated-growth-ii': ('Malignant Growth', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ExplosiveGrowthSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Malignant_Growth', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sup-new': ("Darktongue's Reproach", ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/Lineage/DarkTonguesReproach.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Darktongues_Reproach', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-greatwolf-s-bane': ("Greatwolf's Bane", ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/Lineage/SevirasWrath.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Greatwolfs_Bane', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-hyrri-s-draw': ("Hyrri's Draw", ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/Lineage/HyrrisDraw.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Hyrris_Draw', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-innocence-s-ambition': ("Innocence's Ambition", ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/Lineage/InnocencesAmbition.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Innocences_Ambition', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-lundara-s-gale': ("Lundara's Gale", ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/Lineage/LundarasGale.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Lundaras_Gale', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-meginord-s-pride': ("Meginord's Pride", ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/Lineage/MeginordsPride.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Meginords_Pride', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-ngamahu-s-fire': ("Ngamahu's Fire", ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/Lineage/NgamahusFire.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Ngamahus_Fire', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-sevira-s-devotion': ("Sevira's Devotion", ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/Lineage/SevirasDevotion.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Seviras_Devotion', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-sevira-s-malice': ("Sevira's Malice", ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/Lineage/SevirasMalice.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Seviras_Malice', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-silas-hunger': ("Silas' Hunger", ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/Lineage/SevirasHunger.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Silas_Hunger', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-solerai-s-spite': ("Solerai's Spite", ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/Lineage/SoleraisSpite.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Solerais_Spite', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-viridi-s-lead': ("Viridi's Lead", ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/Lineage/ViridisLead.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Viridis_Lead', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-abundant-remnants-i': ('Abundant Remnants I', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/AdditionalRemnantSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Abundant_Remnants_I', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sup-new-abundant-remnants-ii': ('Abundant Remnants II', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/AdditionalRemnantSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Abundant_Remnants_II', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sup-new-amplification': ('Amplification', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/OverchargeSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Amplification', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sup-new-ancestral-advantage': ('Ancestral Advantage', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ConsumeParryEmpowerSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Ancestral_Advantage', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-ancestral-inferno': ('Ancestral Inferno', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/InfernalAncestorsSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Ancestral_Inferno', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-armour-implosion': ('Armour Implosion', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ArmourImplosionSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Armour_Implosion', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-atmospheric-mana': ('Atmospheric Mana', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/AtmosphericManaSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Atmospheric_Mana', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-beguiling-shades': ('Beguiling Shades', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/BeguilingShadesSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Beguiling_Shades', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-blade-eruption': ('Blade Eruption', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/BuriedBladeOnHitSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Blade_Eruption', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-blood-reave': ('Blood Reave', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/BloodCoatingSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Blood_Reave', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-bloodthirst': ('Bloodthirst', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/BloodRageSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Bloodthirst', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-breaking-pin': ('Breaking Pin', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/BreakingPinSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Breaking_Pin', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-cleaving-stance': ('Cleaving Stance', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ReadyforAreaSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Cleaving_Stance', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-cold-inhibitor': ('Cold Inhibitor', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ColdInfusionInhibitorSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Cold_Inhibitor', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-combustion': ('Combustion', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ImmolationSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Combustion', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-conceal': ('Conceal', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/GainDarknessStealthSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Conceal', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-decay': ('Decay', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/DecaySupportSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Decay', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-calculated-traps': ('Calculated Traps', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/PlannedTrapSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Calculated_Traps', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-chain-reaction': ('Chain Reaction', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ChainReactionSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Chain_Reaction', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-cloud-of-vipers': ('Cloud Of Vipers', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/CloudofVipersSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Cloud_Of_Vipers', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-dark-torture': ('Dark Torture', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/DarkTortureSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Dark_Torture', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-deatheater': ('Deatheater', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/DeatheaterSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Deatheater', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-stunforged': ('Stunforged', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/StunforgedSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Stunforged', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-wasting-hex': ('Wasting Hex', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/CorpseConservationSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Wasting_Hex', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sup-renamed-mark-of-siphoning-i': ('Mark of Siphoning I', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/MarkedForDrainSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Mark_of_Siphoning_I', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-defensive-stance': ('Defensive Stance', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/GuardonReadyStanceSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Defensive_Stance', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-dismember-i': ('Dismember I', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/FleshFragmentsSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Dismember_I', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sup-new-dismember-ii': ('Dismember II', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/FleshFragmentsSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Dismember_II', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sup-new-durability-ii': ('Durability II', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/DurabilitySupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Durability_II', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-eroding-sands': ('Eroding Sands', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/SandDisksBreakArmourSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Eroding_Sands', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-escalating-totems': ('Escalating Totems', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/TotemPlacementSpeedSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Escalating_Totems', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-excision': ('Excision', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ExcisionSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Excision', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-explosive-retreat': ('Explosive Retreat', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ExplosiveRetreatSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Explosive_Retreat', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-fire-inhibitor': ('Fire Inhibitor', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/FireInfusionInhibitorSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Fire_Inhibitor', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-font-of-anger': ('Font of Anger', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/FontOfRageSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Font_of_Anger', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-galvanising-blades-i': ('Galvanising Blades I', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/IncreasedDamagePerSwordSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Galvanising_Blades_I', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sup-new-galvanising-blades-ii': ('Galvanising Blades II', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/IncreasedDamagePerSwordSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Galvanising_Blades_II', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sup-new-gouge': ('Gouge', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/GougeSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Gouge', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-grounding-rod': ('Grounding Rod', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/GroundingRodSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Grounding_Rod', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-growing-storm': ('Growing Storm', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/GrowingStormsSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Growing_Storm', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-imminent-doom': ('Imminent Doom', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ImminentDoomSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Imminent_Doom', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-impaling-blade-i': ('Impaling Blade I', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/FowardSwordSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Impaling_Blade_I', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sup-new-impaling-blade-ii': ('Impaling Blade II', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/FowardSwordSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Impaling_Blade_II', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sup-new-impaling-blade-iii': ('Impaling Blade III', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/FowardSwordSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Impaling_Blade_III', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sup-new-infusion-inhibitor': ('Infusion Inhibitor', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/InfusionInhibitorAllSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Infusion_Inhibitor', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-lightning-inhibitor': ('Lightning Inhibitor', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/LightningInfusionInhibitorSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Lightning_Inhibitor', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-lunar-bombardment': ('Lunar Bombardment', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/EmpoweredMoonbeamsSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Lunar_Bombardment', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-multitrap': ('Multitrap', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/MultiTrapSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Multitrap', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-open-wound': ('Open Wound', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/VulnerablewhileBleedingSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Open_Wound', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sup-new-open-wound-ii': ('Open Wound II', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/VulnerablewhileBleedingSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Open_Wound_II', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sup-new-overchannel': ('Overchannel', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ReadierStanceSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Overchannel', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-overpowering-fury': ('Overpowering Fury', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/FurySupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Overpowering_Fury', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-pinned': ('Pinned', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/PinnedSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Pinned', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-planned-fuse': ('Planned Fuse', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/LongFuseSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Planned_Fuse', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-prolonged-electrocution': ('Prolonged Electrocution', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ProlongedElectrocutionSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Prolonged_Electrocution', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-puppet-master-i': ('Puppet Master I', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/UpwellingSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Puppet_Master_I', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sup-new-puppet-master-ii': ('Puppet Master II', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/UpwellingSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Puppet_Master_II', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sup-new-quench': ('Quench', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/QuenchSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Quench', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-reprieve': ('Reprieve', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ReprieveSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Reprieve', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-resilient-shades-i': ('Resilient Shades I', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ResilientShadesSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Resilient_Shades_I', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sup-new-resilient-shades-ii': ('Resilient Shades II', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ResilientShadesSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Resilient_Shades_II', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sup-new-sandstorm': ('Sandstorm', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/SandstormSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Sandstorm', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-searing-flame-iii': ('Searing Flame III', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/SearingFlameSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Searing_Flame_III', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-sharpened-blades': ('Sharpened Blades', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/SharpenedBladesSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Sharpened_Blades', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-shattering-parry': ('Shattering Parry', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ApplyingParriedBreaksArmourSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Shattering_Parry', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-sitting-duck': ('Sitting Duck', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/SittingDuckSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Sitting_Duck', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-skitterbots': ('Skitterbots', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/SkitterbotsSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Skitterbots', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-spectral-staggershot': ('Spectral Staggershot', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/SpectralArrowsSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Spectral_Staggershot', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sup-new-spectral-twinshot': ('Spectral Twinshot', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/SpectralArrowsSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Spectral_Twinshot', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sup-new-splintering-ice': ('Splintering Ice', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/FrozenFragmentsSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Splintering_Ice', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-unstable-ground': ('Unstable Ground', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/UnstableGroundSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Unstable_Ground', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-vampirism': ('Vampirism', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/VampiricStrikeSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Vampirism', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-volatile-shades': ('Volatile Shades', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ExplosiveShadeSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Volatile_Shades', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-inner-rage': ('Inner Rage', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/DeathsFurySupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Inner_Rage', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-elemental-penetration': ('Elemental Penetration', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ColdPenetrationSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Elemental_Penetration', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-wind-blades': ('Wind Blades', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/WindBladesOnHitSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Wind_Blades', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-3-brutality-iii-brute-force': ('Brutality III → Pure Brutality', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/BrutalitySupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Pure_Brutality', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sup-8-infernal-legion-iii': ('Infernal Legion III', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/InfernalLegionSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Infernal_Legion_III', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-11-projectile-acceleration-ii-phasing': ('Phasing', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/FasterProjectilesSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Phasing', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sup-11-heavy-projectiles-i': ('Heavy Projectiles I', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/SlowerProjectilesSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Heavy_Projectiles_I', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sup-11-heavy-projectiles-ii': ('Heavy Projectiles II', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/SlowerProjectilesSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Heavy_Projectiles_II', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sup-11-fresh-clip-ii-rapid-clip': ('Rapid Clip', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/DamagePerBoltReloadedRecentlySupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Rapid_Clip', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-checked-nova-projectiles-ii-burst-nova': ('Nova Projectiles II → Burst Nova', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/NovaProjectilesSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Burst_Nova', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-p1-bounty': ('Bounty', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/LifeFlaskSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Bounty', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-p1-inferno': ('Inferno', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/InfernoSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Inferno', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-p1-fresh-clip': ('Fresh Clip', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/DamagePerBoltReloadedRecentlySupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Fresh_Clip', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-support-review-find-weakness': ('Find Weakness', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/AmbushSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Find_Weakness', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-support-review-measured-ammo-conservation': ('Measured Ammo Conservation', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ChanceToNotConsumeAmmoSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Measured_Ammo_Conservation', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-support-review-overamplification': ('Overamplification', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/OverchargeSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Overamplification', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-rev1210-sin-s-lament': ("Sin's Lament", ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/Lineage/SinsLament.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Sins_Lament', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-rev1210-sand-and-death': ('Sand and Death', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/SandReaveSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Sand_and_Death', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-rev1211-compound-fracture': ('Compound Fracture', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/RuptureSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Compound_Fracture', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-new-glorious-carnage': ('Glorious Carnage', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/GloryonKillSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Glorious_Carnage', 'patch': '1.0.0', 'edition': 'source-linked-support'}]),
    'p100-sup-11-long-fuse': ('Long Fuse', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/LongFuseSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Long_Fuse_I', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sup-12-fan-the-flames': ('Fan the Flames — cooldown charges', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/FantheFlamesSupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Fan_The_Flames_I', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
    'p100-sk-10': ('Corrupting Cry', ['https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/CorruptingCrySupportGem.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Corrupting_Cry_I', 'patch': '1.0.0', 'edition': 'shared-support-card'}]),
}

def client_identified_support_art_matches(key, item):
    pinned = POE2DB_CLIENT_IDENTIFIED_SUPPORT_ART.get(key)
    return pinned is not None and item == pinned[1]


def validated_art_records(records):
    if not isinstance(records, dict) or not records or any(
            not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", key) for key in records):
        raise ValueError("Invalid immutable entry artwork IDs")
    poe2db_paths = (POE2DB_ITEM_ART, POE2DB_UNIQUE_AMULET_ART, POE2DB_OFFHAND_ART,
                    POE2DB_SKILL_ART, POE2DB_SUPPORT_ART)
    for key, item in records.items():
        if (not isinstance(item, list) or len(item) not in (3, 4) or not isinstance(item[0], str)
                or any(type(size) is not int or not 1 <= size <= 1024 for size in item[1:3])):
            raise ValueError("Invalid immutable entry artwork URL or dimensions")
        url = urlsplit(item[0])
        if len(item) == 3:
            if (url.scheme != "https" or url.netloc != "web.poecdn.com" or url.fragment
                    or not url.path.startswith(("/gen/image/", "/protected/image/poe2/"))):
                raise ValueError("Unattributed entry artwork must use an exact official PoE 2 CDN URL")
            continue
        provenance = item[3]
        fields = {"source", "card", "patch"}
        if isinstance(provenance, dict) and provenance.get("edition") in ("preview", "source-linked") and exact_canonical_skill_art_matches(key, item):
            fields.add("edition")
        if isinstance(provenance, dict) and client_identified_support_art_matches(key, item):
            fields.add("edition")
        if (not isinstance(provenance, dict) or set(provenance) != fields
                or provenance["source"] != "poe2db"
                or not isinstance(provenance["card"], str) or not POE2DB_CARD.fullmatch(provenance["card"])
                or not isinstance(provenance["patch"], str) or not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", provenance["patch"])
                or not (modern_skill_art_matches(key, item) or exact_lineage_support_art_matches(key, item)
                        or client_identified_support_art_matches(key, item)
                        or voltfang_weapon_art_matches(key, item)
                        or pinned_unique_art_matches(key, item)
                        or exact_vizoma_art_matches(key, item)
                        or exact_canonical_skill_art_matches(key, item)
                        or exact_inventory_skill_art_matches(key, item)
                        or any(pattern.fullmatch(item[0]) for pattern in poe2db_paths))):
            raise ValueError("PoE2DB art requires a vetted CDN URL, exact card, and indexed patch provenance")
    return records


# Narrow identity witnesses for exact public art, not 1.0 stat assertions.
POE2DB_CAUTIONED_SUPPORT_ART = {
    'p100-sup-7': ('Derange', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/DerangeSupportGem.webp', 'https://poe2db.tw/us/Derange'),
    'p100-sup-7-mysticism-i': ('Mysticism I', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/MysticismSupportGem.webp', 'https://poe2db.tw/us/Mysticism_I'),
    'p100-sup-7-mysticism-ii': ('Mysticism II', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/MysticismSupportGem.webp', 'https://poe2db.tw/us/Mysticism_II'),
    'p100-sup-9': ('Impending Doom', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ImpendingDoomSupportGem.webp', 'https://poe2db.tw/us/Impending_Doom'),
    'p100-sup-9-decaying-hex': ('Decaying Hex', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/CorpseConservationSupportGem.webp', 'https://poe2db.tw/us/Decaying_Hex'),
    'p100-p1-break-endurance': ('Break Endurance', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/BreakEnduranceSupportGem.webp', 'https://poe2db.tw/us/Break_Endurance'),
    'p100-support-review-frenzied-riposte': ('Frenzied Riposte', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/RetortSupportGem.webp', 'https://poe2db.tw/us/Frenzied_Riposte'),
    'p100-sup-10-eonyr-s-thunder': ("Eonyr's Thunder", 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/Lineage/ScaleofEonyr.webp', 'https://poe2db.tw/us/Eonyrs_Thunder'),
    'p100-support-review-fortress-ii': ('Fortress II', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/WallFortressSupportGem.webp', 'https://poe2db.tw/us/Fortress_II'),
    'p100-sup-9-acrimony': ('Acrimony', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/AcrimonySupportGem.webp', 'https://poe2db.tw/us/Acrimony'),
    'p100-sup-2-crater': ('Crater', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/FissureOnLandingSupportGem.webp', 'https://poe2db.tw/us/Crater'),
    'p100-sup-2-bramble-ground': ('Brambleslam', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/BriarpatchSupportGem.webp', 'https://poe2db.tw/us/Brambleslam'),
    'p100-sup-2-caltrops': ('Caltrops', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/CaltropsSupportGem.webp', 'https://poe2db.tw/us/Caltrops'),
    'p100-sup-1': ('Muster Support', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/VariedTroopsSupportGem.webp', 'https://poe2db.tw/us/Muster'),
    'p100-sup-12': ('Electrocute', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ElectrocuteSupportGem.webp', 'https://poe2db.tw/us/Electrocute'),
    'p100-sup-12-crazed-minions': ('Crazed Minions', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/CrazedMinionsSupportGem.webp', 'https://poe2db.tw/us/Crazed_Minions'),
    'p100-support-review-arcane-surge-support': ('Arcane Surge Support', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ArcaneSurgeSupportGem.webp', 'https://poe2db.tw/us/Arcane_Surge'),
    'p100-support-review-expanse': ('Expanse', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ExecrateSupportGem.webp', 'https://poe2db.tw/us/Expanse'),
    'p100-support-review-perfection': ('Perfection', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/PerfectionSupportGem.webp', 'https://poe2db.tw/us/Perfection'),
    'p100-support-review-poison-spores': ('Poison Spores', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/PoisonSporesSupportGem.webp', 'https://poe2db.tw/us/Poison_Spores'),
    'p100-sup-4-practised-combo': ('Practiced Combo',
        'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/PracticedComboSupportGem.webp',
        'https://poe2db.tw/us/Practiced_Combo'),
    'p100-sup-5-potent-exposure': ('Potent Exposure',
        'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/StripAwaySupportGem.webp',
        'https://poe2db.tw/us/Potent_Exposure'),
    'p100-sup-8-eternal-flame': ('Eternal Flame I',
        'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/EternalFlameSupportGem.webp',
        'https://poe2db.tw/us/Eternal_Flame_I'),
    'p100-sup-11': ('Projectile Acceleration I',
        'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/FasterProjectilesSupportGem.webp',
        'https://poe2db.tw/us/Projectile_Acceleration_I'),
    'p100-support-review-mark-for-death': ('Mark for Death',
        'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/SingleOutSupportGem.webp',
        'https://poe2db.tw/us/Mark_for_Death_I'),
    'p100-support-review-mark-for-death-ii': ('Mark for Death II',
        'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/SingleOutSupportGem.webp',
        'https://poe2db.tw/us/Mark_for_Death_II'),
    'p100-support-review-exploit-weakness': ('Exploit Weakness',
        'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ExploitWeaknessSupportGem.webp',
        'https://poe2db.tw/us/Exploit_Weakness'),
    'p100-sup-6-biting-frost-ii': ('Biting Frost II',
        'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/BitingFrostSupportGem.webp',
        'https://poe2db.tw/us/Biting_Frost_II'),
    'p100-support-review-fist-of-war-iii': ('Fist of War III',
        'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/FistofWarSupportGem.webp',
        'https://poe2db.tw/us/Fist_of_War_III'),
    'p100-support-review-adhesive-grenades-i': ('Adhesive Grenades I',
        'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/StickyBombSupportGem.webp',
        'https://poe2db.tw/us/Adhesive_Grenades_I'),
    'p100-support-review-adhesive-grenades-ii': ('Adhesive Grenades II',
        'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/StickyBombSupportGem.webp',
        'https://poe2db.tw/us/Adhesive_Grenades_II'),
    'p100-sup-2': ('Armour Explosion',
        'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ArmourExplosionSupportGem.webp',
        'https://poe2db.tw/us/Armour_Explosion'),
    'p100-support-review-astral-projection': ('Astral Projection',
        'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/AstralProjectionSupportGem.webp',
        'https://poe2db.tw/us/Astral_Projection'),
}


POE2DB_SUPPORT_CARD_TITLE = {'p100-sup-1': 'Muster', 'p100-support-review-arcane-surge-support': 'Arcane Surge', 'p100-support-review-mark-for-death': 'Mark for Death I'}

POE2DB_CAUTIONED_SUPPORT_ART.update({'p100-sup-2-dreamer-s-toll': ("Dreamer's Knell", 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/Lineage/LineageDreamer.webp', 'https://poe2db.tw/us/Dreamers_Knell'), 'p100-final-catharsis': ('Catharsis', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/CleanseSupportGem.webp', 'https://poe2db.tw/us/Catharsis'), 'p100-final-overreach': ('Overreach', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ReachSupportGem.webp', 'https://poe2db.tw/us/Overreach'), 'p100-final-commiserate': ('Commiserate', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/CommiserateSupportGem.webp', 'https://poe2db.tw/us/Commiserate'), 'p100-final-crackling-barrier': ('Crackling Barrier', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/LightningThornsSupportGem.webp', 'https://poe2db.tw/us/Crackling_Barrier'), 'p100-final-catha-brilliance': ("Catha's Brilliance", 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/Lineage/CathasBrilliance.webp', 'https://poe2db.tw/us/Cathas_Brilliance'), 'p100-support-review-admixture': ('Admixture', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/MixedMaladiesSupportGem.webp', 'https://poe2db.tw/us/Admixture'), 'p100-support-review-alignment-i': ('Alignment I', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/AlignmentSupportGem.webp', 'https://poe2db.tw/us/Alignment_I'), 'p100-support-review-alignment-ii': ('Alignment II', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/AlignmentSupportGem.webp', 'https://poe2db.tw/us/Alignment_II'), 'p100-support-review-alignment-iii': ('Alignment III', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/AlignmentSupportGem.webp', 'https://poe2db.tw/us/Alignment_III'), 'p100-support-review-barbs-iii': ('Barbs III', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/BarbsSupportGem.webp', 'https://poe2db.tw/us/Barbs_III'), 'p100-support-review-execrate': ('Execrate', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ExpanseSupportGem.webp', 'https://poe2db.tw/us/Execrate'), 'p100-support-review-fire-penetration-ii': ('Fire Penetration II', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/FirePenetrationSupportGem.webp', 'https://poe2db.tw/us/Fire_Penetration_II')})

def exact_lineage_support_art_matches(key, item):
    if key not in ('p100-final-catha-brilliance', 'p100-sup-10-eonyr-s-thunder', 'p100-sup-2-dreamer-s-toll'):
        return False
    _, artwork, card = POE2DB_CAUTIONED_SUPPORT_ART[key]
    return item == [artwork, 108, 108, {"source": "poe2db", "card": card, "patch": "1.0.0"}]


POE2DB_PINNED_UNIQUE_ART.update({'p100-gear-unique-strugglescream': ['https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Uniques/DeliriumAmulet.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Strugglescream', 'patch': '1.0.0'}], 'p100-gear-unique-splinter-of-lorrata': ['https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandSpears/Uniques/SplinterOfLorrata.webp', 108, 420, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/Splinter_of_Lorrata', 'patch': '1.0.0'}], 'p100-gear-unique-pandemonius': ['https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Uniques/ThePandemonius.webp', 108, 108, {'source': 'poe2db', 'card': 'https://poe2db.tw/us/The_Pandemonius', 'patch': '1.0.0'}]})
POE2DB_UNIQUE_CARD_TITLE.update({'p100-gear-unique-strugglescream': 'Strugglescream', 'p100-gear-unique-splinter-of-lorrata': 'Splinter of Lorrata', 'p100-gear-unique-pandemonius': 'The Pandemonius'})
POE2DB_CAUTIONED_SUPPORT_ART.update({'p100-sup-sys1': ('Accelerated Growth I', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ExplosiveGrowthSupportGem.webp', 'https://poe2db.tw/us/Accelerated_Growth'), 'p100-sup-sys1-fan-the-flames-i': ('Fan the Flames I', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/FantheFlamesSupportGem.webp', 'https://poe2db.tw/us/Fan_The_Flames_I'), 'p100-sup-sys1-living-lightning-i': ('Living Lightning I', 'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/LivingLightningSupportGem.webp', 'https://poe2db.tw/us/Living_Lightning_I')})
POE2DB_SUPPORT_CARD_TITLE.update({'p100-sup-sys1': 'Accelerated Growth', 'p100-sup-sys1-fan-the-flames-i': 'Fan the Flames I', 'p100-sup-sys1-living-lightning-i': 'Living Lightning I'})
# The GGG 1.0 patch renames these uniques, but their exact pinned art cards retain the former labels.
POE2DB_UNIQUE_CARD_TITLE.update({'p100-gear-unique-infernoclasp': 'Infernoclasp', 'p100-gear-unique-kingsguard': 'Kingsguard'})
POE2DB_EXACT_ALIAS_UNIQUE_NAMES = {'p100-gear-unique-strugglescream': 'Strugglescream', 'p100-gear-unique-splinter-of-lorrata': 'The Splinter of Lorrata', 'p100-gear-unique-pandemonius': 'Pandemonius'}


POE2DB_ICON_ONLY_SKILLS = {
    "p100-sk-new-detonate", "p100-sk-new-contingency-plan",
    "p100-sk-new-grim-bargain", "p100-sk-new-echoing-strikes",
}


def validate_art_provenance(key, item, row):
    support = POE2DB_CLIENT_IDENTIFIED_SUPPORT_ART.get(key)
    if support is not None:
        if (not client_identified_support_art_matches(key, item)
                or row.get("id") != key or row.get("entity") != support[0]
                or row.get("cat") != "Support Gems" or row.get("ver") != "1.0.0"):
            raise ValueError(f"Unverified exact support-card artwork identity: {key}")
        return
    if key == 'p100-gear-item-soul-core-of-vizoma':
        if (not exact_vizoma_art_matches(key, item) or row.get("id") != key
                or row.get("entity") != "Soul Core of Vizoma" or row.get("cat") != "Uniques & Items"
                or row.get("gear_kind") != "socketable" or row.get("ver") != "1.0.0"
                or not any(ref.get("kind") == "verified" and ref.get("url") == item[3]["card"]
                           and ref.get("name") == row["entity"] for ref in row.get("references", []))):
            raise ValueError(f"Unverified exact Vizoma artwork identity: {key}")
        return
    canonical = POE2DB_EXACT_CANONICAL_SKILL_ART.get(key)
    if canonical is not None:
        name, kind, _ = canonical
        if (not exact_canonical_skill_art_matches(key, item) or row.get("id") != key
                or row.get("entity") != name or row.get("cat") != "Skills" or row.get("ver") != "1.0.0"
                or not any(ref.get("kind") == kind and ref.get("url") == item[3]["card"]
                           and ref.get("name") == name for ref in row.get("references", []))):
            raise ValueError(f"Unverified exact canonical skill artwork identity: {key}")
        return
    if key in POE2DB_EXACT_ALIAS_UNIQUE_NAMES and (not pinned_unique_art_matches(key, item)
            or row.get('id') != key or row.get('entity') != POE2DB_EXACT_ALIAS_UNIQUE_NAMES[key]
            or row.get('cat') != 'Unique Items' or row.get('ver') != '1.0.0'):
        raise ValueError(f'Unverified exact unique artwork identity: {key}')
    pin = POE2DB_CAUTIONED_SUPPORT_ART.get(key)
    if pin:
        name, artwork, card = pin
        if (item != [artwork, 108, 108, {"source": "poe2db", "card": card, "patch": "1.0.0"}]
                or not (POE2DB_SUPPORT_ART.fullmatch(artwork) or exact_lineage_support_art_matches(key, item))
                or row.get("id") != key or row.get("entity") != name
                or row.get("cat") != "Support Gems" or row.get("ver") != "1.0.0"
                or not any(ref.get("kind") == "verified" and ref.get("url") == card
                           and ref.get("name") == POE2DB_SUPPORT_CARD_TITLE.get(key, name) + " (card may predate 1.0)"
                           for ref in row.get("references", []))):
            raise ValueError(f"Unverified cautioned support artwork identity: {key}")
        return
    if len(item) == 3:
        return
    provenance = item[3]
    # A pinned icon source is not necessarily a player-facing gem-details card.
    # Accept catalog-only witnesses for these exact four 1.0 artwork records.
    if key in POE2DB_ICON_ONLY_SKILLS:
        if (not modern_skill_art_matches(key, item) or row.get("id") != key
                or row.get("entity") != POE2DB_MODERN_SKILL_ART[key][0]
                or row.get("cat") != "Skills" or row.get("ver") != "1.0.0"
                or not any(ref.get("kind") == "catalog" and ref.get("url") == provenance["card"]
                           and ref.get("name") == row["entity"] for ref in row.get("references", []))):
            raise ValueError(f"Unverified pinned skill icon source: {key}")
        return
    family = ENTRY_ART_FAMILY.get(row.get("cat"))
    matches_namespace = (family in ("items", "uniques", "weapons") and POE2DB_ITEM_ART.fullmatch(item[0])
                         or family == "uniques" and (POE2DB_UNIQUE_AMULET_ART.fullmatch(item[0]) or pinned_unique_art_matches(key, item))
                         or family == "weapons" and (POE2DB_OFFHAND_ART.fullmatch(item[0]) or voltfang_weapon_art_matches(key, item))
                         or family == "skills" and (POE2DB_SKILL_ART.fullmatch(item[0])
                             or exact_inventory_skill_art_matches(key, item)
                             or (modern_skill_art_matches(key, item)
                                 and row.get("entity") == POE2DB_MODERN_SKILL_ART[key][0]))
                         or family == "supports" and POE2DB_SUPPORT_ART.fullmatch(item[0]))
    if (row.get("ver") != provenance["patch"] or not matches_namespace
            or not any(ref.get("kind") == "verified" and ref.get("url") == provenance["card"]
                       and ref.get("name") == POE2DB_UNIQUE_CARD_TITLE.get(key, row.get("entity")) for ref in row.get("references", []))):
        raise ValueError(f"PoE2DB art identity, family or patch not verified for entry: {key}")


def entry_art_records(payload):
    return validated_art_records(json.loads(only(ENTRY_ART_RECORDS, payload.decode("utf-8"))[1],
                                            object_pairs_hook=unique_records))


def entry_art_ids(payload):
    return "const GUIDE_ENTRY_ART_IDS=" + json.dumps(list(entry_art_records(payload)), separators=(",", ":")) + ";"


def reveal_caption_reservation(key, record):
    # These existing GGG reveal labels must occupy their final flex footprint
    # before the lazily loaded artwork module arrives. Send no image URL early.
    root = "https://web.poecdn.com/protected/image/poe2/announcements/"
    if record[0].startswith(root + "conquerors/items/") and not key.startswith(("p100-sk-new-", "p100-sup-new-")):
        return [["1.0 announcement artwork", "Open announcement image ↗"]]
    for release, patch in (("the-third-edict", "0.3.0"), ("the-last-druids", "0.4.0")):
        if record[0].startswith(root + release + "/items/"):
            return [[patch + " reveal artwork", "Open original reveal image ↗"]]
    return []


# Only existing exact image records with text mirrored by the lazy caption.
# No URL is carried into the eager page; the tuple supplies text geometry only.
PHONE_CAPTION_WITNESSES = {
    'p100-sk-new-rain-of-steel': ('https://cdn.poe2db.tw/image/1.0.0/Rain_of_Steel.webp', '1.0 preview artwork · Artwork: Grinding Gear Games · ', 'Open preview image ↗'),
    'p100-sk-3': ('https://cdn.poe2db.tw/image/art/2dart/skillicons/4k/rapidshotstormblast.webp', '1.0 skill-card artwork · Artwork: Grinding Gear Games · Image source: ', 'PoE2DB item/skill card ↗'),
    'p100-sup-sys1-accelerated-growth-ii': ('https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/ExplosiveGrowthSupportGem.webp', 'Shared support artwork shown on this exact card · Artwork: Grinding Gear Games · Image source: ', 'PoE2DB item/skill card ↗'),
    'p100-gear-unique-infernoclasp': ('https://cdn.poe2db.tw/image/Art/2DItems/Belts/Uniques/Infernoclasp.webp', '0.5.5 artwork (as Infernoclasp) · Artwork: Grinding Gear Games · ', 'Open credited image ↗'),
}


def reserve_caption_layout(key, record):
    reserved = reveal_caption_reservation(key, record)
    witness = PHONE_CAPTION_WITNESSES.get(key)
    if not reserved and witness and record[0] == witness[0]:
        return [None, list(witness[1:])]
    return reserved


def entry_art_sizes(payloads):
    sizes = {}
    for payload in payloads:
        sizes.update({key:record[1:3] + reserve_caption_layout(key, record)
                      for key, record in entry_art_records(payload).items()})
    return artwork_decl("GUIDE_ENTRY_ART_SIZES",sizes)


def artwork_group(row):
    family = ENTRY_ART_FAMILY.get(row.get("cat"))
    group = f'{row.get("ver")}-{family}'
    if not ENTRY_ART_GROUP.fullmatch(group):
        raise ValueError("Artwork must belong to a supported patch/item family")
    return group


def artwork_decl(name, records):
    return f"const {name}={art_json(records)};"


def entry_art_files(source, data):
    """Generate deterministic first-open artwork shards, never fetch a CDN."""
    template, authored = source / "entry-art.mjs", source / "entry-art.json"
    if any(not p.is_file() or p.is_symlink() for p in (template, authored)):
        raise ValueError("Missing or linked entry artwork source")
    text = template.read_text(encoding="utf-8")
    if text.count(ENTRY_ART_TOKEN) != 1:
        raise ValueError("Entry artwork template must contain one data marker")
    records = validated_art_records(json.loads(authored.read_text(encoding="utf-8"),
                                               object_pairs_hook=unique_records))
    rows = {row["id"]: row for row in data["entries"]}
    groups, ids, files, digests = {}, {}, {}, {}
    for key, value in records.items():
        if key not in rows:
            raise ValueError(f"Unindexed entry artwork ID: {key}")
        group = artwork_group(rows[key])
        validate_art_provenance(key, value, rows[key])
        ids[key] = group
        groups.setdefault(group, {})[key] = value
    for group, entries in groups.items():
        map_literal = "{\n" + art_json(entries)[1:-1] + "\n}"
        payload = text.replace(ENTRY_ART_TOKEN, map_literal).encode("utf-8")
        if len(gzip.compress(payload, mtime=0)) > ENTRY_ART_LIMIT:
            raise ValueError(f"Entry artwork shard exceeds 12 KiB gzip: {group}")
        digest, _ = integrity(payload)
        files[f"assets/entry-art.{digest}.js"] = payload
        digests[group] = digest
    return digests, ids, files


def validated_published_art(root, digests, data):
    if not isinstance(digests, dict) or not digests or len(set(digests.values())) != len(digests):
        raise ValueError("Invalid published artwork shard map")
    rows = {row["id"]: row for row in data["entries"]}
    ids, files = {}, set()
    for group, digest in digests.items():
        if not ENTRY_ART_GROUP.fullmatch(group) or not isinstance(digest,str) or not re.fullmatch(DIGEST,digest):
            raise ValueError("Invalid published artwork shard identity")
        rel = f"assets/entry-art.{digest}.js"
        path = root / rel
        if not path.is_file() or path.is_symlink():
            raise ValueError("Missing or linked entry artwork shard")
        payload = path.read_bytes()
        if integrity(payload)[0] != digest or len(gzip.compress(payload, mtime=0)) > ENTRY_ART_LIMIT:
            raise ValueError("Invalid published artwork shard digest or size")
        files.add(rel)
        for key, value in entry_art_records(payload).items():
            if key in ids or key not in rows or artwork_group(rows[key]) != group:
                raise ValueError("Artwork shard contains an unindexed or misgrouped record")
            validate_art_provenance(key, value, rows[key])
            ids[key] = group
    return ids, files


def view_marker(view):
    return f'<template data-guide-view="{view}"></template>'


def cold_home_boot(digest):
    """Start only the normal Home view; the main loader still verifies/mounts it."""
    path = json.dumps(f"./views/overview.{digest}.html")
    return ('<script>window.guideColdHome=(()=>{if(!location.hash||location.hash==="#page=overview")document.documentElement.setAttribute("data-guide-boot-home","");if(location.hash||!window.isSecureContext||!window.matchMedia("(max-width: 600px)").matches)return null;const path='
            + path + ',controller=new AbortController(),response=fetch(path,{mode:"same-origin",'
            'signal:controller.signal}).catch(()=>null);return {path,controller,response};})();</script>\n')



ROOT_VIEW_SCHEMA = "guide-view-bootstrap"
ROOT_VIEW_MARKER = re.compile(r'<script id="guide-view-bootstrap" data-guide-view-v1=\'([^\']*)\'>[\s\S]*?</script>\n')
ROOT_VIEW_PARSE = r"""(raw=>{
 try{
  const keys=['overview','analytics','classes','p100','tips','archive','search-roadmap','media'];
  const b=JSON.parse(raw);
  if(!b||Object.keys(b).join(',')!=='app,sri,views'||!b.views||
     Object.keys(b.views).join(',')!==keys.join(',')||
     keys.some(k=>typeof b.views[k]!=='string'||!/^[0-9a-f]{64}$/.test(b.views[k]))||
     JSON.stringify(b)!==raw||typeof b.app!=='string'||typeof b.sri!=='string')return null;
  const match=/^\.\/assets\/guide\.([0-9a-f]{64})\.js$/.exec(b.app);
  if(!match||b.sri!=='sha256-'+btoa(String.fromCharCode(...match[1].match(/../g).map(x=>parseInt(x,16)))))return null;
  const home='./views/overview.'+b.views.overview+'.html';
  const safe=path=>{const url=new URL(path,location.href);return url.origin===location.origin&&new URL(path,document.baseURI).href===url.href;};
  if(document.querySelectorAll('base').length||!safe(b.app)||!safe(home))return null;
  return {app:b.app,sri:b.sri,views:b.views,home,appURL:new URL(b.app,location.href).href};
 }catch(_){return null;}
})"""
ROOT_VIEW_READER = """const GUIDE_VIEW_ASSETS=(()=>{
 const parse="""+ROOT_VIEW_PARSE+""";
 try{
  const markers=document.querySelectorAll('[id="guide-view-bootstrap"],[data-guide-view-v1]');
  const node=markers.length===1?markers[0]:null;
  const raw=node?.getAttribute('data-guide-view-v1'),b=parse(raw),receipt=window.guideViewBoot;
  const src=document.currentScript,scripts=[...document.querySelectorAll('script')];
  if(!b||node.tagName!=='SCRIPT'||node.id!=='guide-view-bootstrap'||!receipt||
     receipt.raw!==raw||receipt.home!==b.home||scripts.length!==3||scripts[0]!==node||scripts[2]!==src||
     !/^\\.\\/assets\\/ledger\\.[0-9a-f]{64}\\.js$/.test(scripts[1].getAttribute('src'))||
     src.getAttribute('src')!==b.app||src.getAttribute('integrity')!==b.sri||src.src!==b.appURL)return null;
  const early=window.guideColdHome;
  if(early!==null&&(!early||early.path!==b.home||!(early.controller instanceof AbortController)||!(early.response instanceof Promise)))return null;
  return Object.freeze(Object.assign(Object.create(null),b.views));
 }catch(_){return null;}
})();"""


def root_view_map(value):
    if (not isinstance(value,dict) or list(value)!=list(VIEWS) or
            any(not isinstance(v,str) or not re.fullmatch(DIGEST,v) for v in value.values())):
        raise ValueError("View manifest does not match the eight supported digests")
    return value


def root_view_binding(raw):
    value = json.loads(raw, object_pairs_hook=unique_records)
    if not isinstance(value,dict) or list(value)!=["app","sri","views"]:
        raise ValueError("Incorrect root view binding fields")
    app, sri = value["app"],value["sri"]
    match = re.fullmatch(r"\./"+PATH["app"],app) if isinstance(app,str) else None
    if (not match or sri != "sha256-"+base64.b64encode(bytes.fromhex(match[1])).decode("ascii") or
            raw != json.dumps(value,separators=(",",":"))):
        raise ValueError("Incorrect root app path/SRI binding")
    root_view_map(value["views"])
    return value


def root_view_boot(binding):
    raw = json.dumps(binding,separators=(",",":"))
    root_view_binding(raw)
    return ('<script id="guide-view-bootstrap" data-guide-view-v1=\''+raw+'\'>(()=>{'
            'window.guideViewBoot=null;window.guideColdHome=null;'
            'if(!location.hash||location.hash==="#page=overview")document.documentElement.setAttribute("data-guide-boot-home","");'
            'const parse='+ROOT_VIEW_PARSE+';'
            'const node=document.currentScript,markers=document.querySelectorAll(\'[id="guide-view-bootstrap"],[data-guide-view-v1]\');'
            'if(markers.length!==1||markers[0]!==node||node.id!=="guide-view-bootstrap")return;'
            'const raw=node.getAttribute("data-guide-view-v1"),b=parse(raw);if(!b)return;'
            'window.guideViewBoot=Object.freeze({raw,home:b.home});'
            'if(location.hash||!window.isSecureContext||!window.matchMedia("(max-width: 600px)").matches)return;'
            'const path=b.home,controller=new AbortController(),response=fetch(path,{mode:"same-origin",'
            'signal:controller.signal}).catch(()=>null);window.guideColdHome={path,controller,response};'
            '})();</script>\n')

# Current gem configuration: canonical root-bound v2, classic defer order config/ledger/app.
ROOT_VIEW_CONFIG_BOOT = '(()=>{window.guideViewBoot=null;window.guideGemBoot=null;window.guideColdHome=null;if(!location.hash||location.hash==="#page=overview")document.documentElement.setAttribute("data-guide-boot-home","");const parse=(raw=>{\n try{\n  const keys=[\'overview\',\'analytics\',\'classes\',\'p100\',\'tips\',\'archive\',\'search-roadmap\',\'media\'];\n  const b=JSON.parse(raw);\n  if(!b||Object.keys(b).join(\',\')!==\'app,sri,ledger,ledgerSri,config,configSri,gemManifest,views\'||JSON.stringify(b)!==raw||!b.views||Object.keys(b.views).join(\',\')!==keys.join(\',\')||keys.some(k=>typeof b.views[k]!==\'string\'||!/^[0-9a-f]{64}$/.test(b.views[k])))return null;\n  const specs=[[\'app\',\'sri\',\'guide\'],[\'ledger\',\'ledgerSri\',\'ledger\'],[\'config\',\'configSri\',\'current-gems\']];\n  const safe=p=>{const u=new URL(p,location.href);return u.origin===location.origin&&new URL(p,document.baseURI).href===u.href;};\n  for(const [p,s,n] of specs){const match=new RegExp(\'^\\\\./assets/\'+n+\'\\\\.([0-9a-f]{64})\\\\.js$\').exec(b[p]);if(!match||b[s]!==\'sha256-\'+btoa(String.fromCharCode(...match[1].match(/../g).map(x=>parseInt(x,16))))||!safe(b[p]))return null;}\n  const m=b.gemManifest;if(!m||Object.keys(m).join(\',\')!==\'bytes,sha256\'||!Number.isSafeInteger(m.bytes)||m.bytes<=0||m.bytes>128*1024||typeof m.sha256!==\'string\'||!/^[a-f0-9]{64}$/.test(m.sha256))return null;\n  const home=\'./views/overview.\'+b.views.overview+\'.html\';\n  if(document.querySelectorAll(\'base\').length||!safe(home))return null;\n  return {...b,home};\n }catch(_){return null;}\n});const markers=document.querySelectorAll(\'[id="guide-view-bootstrap"],[data-guide-view-v1],[data-guide-view-v2]\');\nconst node=markers.length===1?markers[0]:null,raw=node?.getAttribute(\'data-guide-view-v2\'),b=parse(raw);\nif(!b||node?.tagName!==\'SCRIPT\'||node.id!==\'guide-view-bootstrap\'||node.hasAttribute(\'data-guide-view-v1\')||document.currentScript!==node)return;window.guideViewBoot=Object.freeze({raw,home:b.home});})();'
ROOT_VIEW_CONFIG_READER = 'const GUIDE_VIEW_ASSETS=(()=>{const parse=(raw=>{\n try{\n  const keys=[\'overview\',\'analytics\',\'classes\',\'p100\',\'tips\',\'archive\',\'search-roadmap\',\'media\'];\n  const b=JSON.parse(raw);\n  if(!b||Object.keys(b).join(\',\')!==\'app,sri,ledger,ledgerSri,config,configSri,gemManifest,views\'||JSON.stringify(b)!==raw||!b.views||Object.keys(b.views).join(\',\')!==keys.join(\',\')||keys.some(k=>typeof b.views[k]!==\'string\'||!/^[0-9a-f]{64}$/.test(b.views[k])))return null;\n  const specs=[[\'app\',\'sri\',\'guide\'],[\'ledger\',\'ledgerSri\',\'ledger\'],[\'config\',\'configSri\',\'current-gems\']];\n  const safe=p=>{const u=new URL(p,location.href);return u.origin===location.origin&&new URL(p,document.baseURI).href===u.href;};\n  for(const [p,s,n] of specs){const match=new RegExp(\'^\\\\./assets/\'+n+\'\\\\.([0-9a-f]{64})\\\\.js$\').exec(b[p]);if(!match||b[s]!==\'sha256-\'+btoa(String.fromCharCode(...match[1].match(/../g).map(x=>parseInt(x,16))))||!safe(b[p]))return null;}\n  const m=b.gemManifest;if(!m||Object.keys(m).join(\',\')!==\'bytes,sha256\'||!Number.isSafeInteger(m.bytes)||m.bytes<=0||m.bytes>128*1024||typeof m.sha256!==\'string\'||!/^[a-f0-9]{64}$/.test(m.sha256))return null;\n  const home=\'./views/overview.\'+b.views.overview+\'.html\';\n  if(document.querySelectorAll(\'base\').length||!safe(home))return null;\n  return {...b,home};\n }catch(_){return null;}\n});try{const markers=document.querySelectorAll(\'[id="guide-view-bootstrap"],[data-guide-view-v1],[data-guide-view-v2]\');\nconst node=markers.length===1?markers[0]:null,raw=node?.getAttribute(\'data-guide-view-v2\'),b=parse(raw);\nconst scripts=[...document.querySelectorAll(\'script\')];\nconst tag=(el,p,s)=>!!el&&el.tagName===\'SCRIPT\'&&el.getAttribute(\'src\')===p&&el.getAttribute(\'integrity\')===s&&el.src===new URL(p,location.href).href&&el.getAttribute(\'defer\')===\'\'&&el.attributes.length===3&&!el.hasAttribute(\'async\')&&!el.hasAttribute(\'type\');\nconst valid=!!b&&node?.tagName===\'SCRIPT\'&&node.id===\'guide-view-bootstrap\'&&node.attributes.length===2&&!node.hasAttribute(\'data-guide-view-v1\')&&scripts.length===4&&scripts[0]===node&&tag(scripts[1],b.config,b.configSri)&&tag(scripts[2],b.ledger,b.ledgerSri)&&tag(scripts[3],b.app,b.sri);\nconst receipt=window.guideViewBoot,cfg=window.guideGemBoot;\n if(!valid||document.currentScript!==scripts[3]||!receipt||receipt.raw!==raw||receipt.home!==b.home||!cfg||cfg.raw!==raw||cfg.config!==b.config||cfg.configSri!==b.configSri||cfg.exports!==guideGemExports||!guideGemExports||Object.keys(guideGemExports).join(\',\')!==\'bindings,manifest,binding,render,load,checkout\'||typeof guideGemExports.binding!==\'function\'||typeof guideGemExports.render!==\'function\'||typeof guideGemExports.load!==\'function\'||typeof guideGemExports.checkout!==\'function\'||typeof GUIDE_CURRENT_GEM_MANIFEST_ASSET===\'undefined\'||JSON.stringify(GUIDE_CURRENT_GEM_MANIFEST_ASSET)!==JSON.stringify(b.gemManifest)||typeof GUIDE_CURRENT_GEM_BINDINGS===\'undefined\'||typeof checkoutCurrentGemNumbers!==\'function\')return null;\n const early=window.guideColdHome;if(early!==null&&(!early||early.path!==b.home||!(early.controller instanceof AbortController)||!(early.response instanceof Promise)))return null;\n return Object.freeze(Object.assign(Object.create(null),b.views));\n }catch(_){return null;}})();'
ROOT_VIEW_CONFIG_SUFFIX = '(()=>{const parse=(raw=>{\n try{\n  const keys=[\'overview\',\'analytics\',\'classes\',\'p100\',\'tips\',\'archive\',\'search-roadmap\',\'media\'];\n  const b=JSON.parse(raw);\n  if(!b||Object.keys(b).join(\',\')!==\'app,sri,ledger,ledgerSri,config,configSri,gemManifest,views\'||JSON.stringify(b)!==raw||!b.views||Object.keys(b.views).join(\',\')!==keys.join(\',\')||keys.some(k=>typeof b.views[k]!==\'string\'||!/^[0-9a-f]{64}$/.test(b.views[k])))return null;\n  const specs=[[\'app\',\'sri\',\'guide\'],[\'ledger\',\'ledgerSri\',\'ledger\'],[\'config\',\'configSri\',\'current-gems\']];\n  const safe=p=>{const u=new URL(p,location.href);return u.origin===location.origin&&new URL(p,document.baseURI).href===u.href;};\n  for(const [p,s,n] of specs){const match=new RegExp(\'^\\\\./assets/\'+n+\'\\\\.([0-9a-f]{64})\\\\.js$\').exec(b[p]);if(!match||b[s]!==\'sha256-\'+btoa(String.fromCharCode(...match[1].match(/../g).map(x=>parseInt(x,16))))||!safe(b[p]))return null;}\n  const m=b.gemManifest;if(!m||Object.keys(m).join(\',\')!==\'bytes,sha256\'||!Number.isSafeInteger(m.bytes)||m.bytes<=0||m.bytes>128*1024||typeof m.sha256!==\'string\'||!/^[a-f0-9]{64}$/.test(m.sha256))return null;\n  const home=\'./views/overview.\'+b.views.overview+\'.html\';\n  if(document.querySelectorAll(\'base\').length||!safe(home))return null;\n  return {...b,home};\n }catch(_){return null;}\n});try{const markers=document.querySelectorAll(\'[id="guide-view-bootstrap"],[data-guide-view-v1],[data-guide-view-v2]\');\nconst node=markers.length===1?markers[0]:null,raw=node?.getAttribute(\'data-guide-view-v2\'),b=parse(raw);\nconst scripts=[...document.querySelectorAll(\'script\')];\nconst tag=(el,p,s)=>!!el&&el.tagName===\'SCRIPT\'&&el.getAttribute(\'src\')===p&&el.getAttribute(\'integrity\')===s&&el.src===new URL(p,location.href).href&&el.getAttribute(\'defer\')===\'\'&&el.attributes.length===3&&!el.hasAttribute(\'async\')&&!el.hasAttribute(\'type\');\nconst valid=!!b&&node?.tagName===\'SCRIPT\'&&node.id===\'guide-view-bootstrap\'&&node.attributes.length===2&&!node.hasAttribute(\'data-guide-view-v1\')&&scripts.length===4&&scripts[0]===node&&tag(scripts[1],b.config,b.configSri)&&tag(scripts[2],b.ledger,b.ledgerSri)&&tag(scripts[3],b.app,b.sri);\nconst receipt=window.guideViewBoot,expected=COMPAT;\n if(!valid||document.currentScript!==scripts[1]||!receipt||receipt.raw!==raw||receipt.home!==b.home||window.guideGemBoot!==null||JSON.stringify({app:b.app,sri:b.sri,ledger:b.ledger,ledgerSri:b.ledgerSri,gemManifest:b.gemManifest})!==JSON.stringify(expected)||JSON.stringify(GUIDE_CURRENT_GEM_MANIFEST_ASSET)!==JSON.stringify(expected.gemManifest))return;\n const exports=Object.freeze({bindings:GUIDE_CURRENT_GEM_BINDINGS,manifest:GUIDE_CURRENT_GEM_MANIFEST_ASSET,binding:currentGemBinding,render:renderCurrentGemNumbers,load:loadCurrentGemNumbers,checkout:checkoutCurrentGemNumbers});window.guideGemBoot=Object.freeze({raw,config:b.config,configSri:b.configSri,exports});if(location.hash||!window.isSecureContext||!window.matchMedia("(max-width: 600px)").matches)return;const path=b.home,controller=new AbortController(),response=fetch(path,{mode:"same-origin",signal:controller.signal}).catch(()=>null);window.guideColdHome={path,controller,response};\n }catch(_){}})();'
CURRENT_GEM_CONFIG_ADAPTER = "const guideGemExports=window.guideGemBoot?.exports||null;\nconst GUIDE_CURRENT_GEM_BINDINGS=guideGemExports?.bindings||Object.freeze({});\nconst GUIDE_CURRENT_GEM_MANIFEST_ASSET=guideGemExports?.manifest;\nfunction currentGemBinding(...args){return typeof guideGemExports?.binding==='function'?guideGemExports.binding(...args):null;}\nfunction renderCurrentGemNumbers(...args){return typeof guideGemExports?.render==='function'?guideGemExports.render(...args):'';}\nasync function loadCurrentGemNumbers(...args){if(typeof guideGemExports?.load==='function')return guideGemExports.load(...args);}\nasync function checkoutCurrentGemNumbers(...args){if(typeof guideGemExports?.checkout==='function')return guideGemExports.checkout(...args);}\n"

ROOT_VIEW_CONFIG_MARKER = re.compile(r'<script id="guide-view-bootstrap" data-guide-view-v2=\'([^\']*)\'>[\s\S]*?</script>\n')
CURRENT_GEM_CONFIG_LIMIT = 512 * 1024
CURRENT_GEM_BLOCK_START = 'const GUIDE_CURRENT_GEM_BINDINGS='
CURRENT_GEM_BLOCK_END = 'const GUIDE_CLIENT_NUMERIC_ASSETS='

def root_config_binding(raw):
    value = json.loads(raw, object_pairs_hook=unique_records)
    if (not isinstance(value,dict) or list(value)!=['app','sri','ledger','ledgerSri','config','configSri','gemManifest','views'] or
            raw!=json.dumps(value,separators=(',',':'))):
        raise ValueError('Incorrect config root canonical binding')
    for kind,pathkey,srikey in (('app','app','sri'),('ledger','ledger','ledgerSri'),('config','config','configSri')):
        path=value[pathkey];match=re.fullmatch(r'\./'+PATH[kind],path) if isinstance(path,str) else None
        if not match or value[srikey]!='sha256-'+base64.b64encode(bytes.fromhex(match[1])).decode('ascii'):
            raise ValueError('Incorrect config root script digest/SRI')
    m=value['gemManifest']
    if (not isinstance(m,dict) or list(m)!=['bytes','sha256'] or type(m['bytes']) is not int or not 0<m['bytes']<=128*1024 or
            not isinstance(m['sha256'],str) or not re.fullmatch(DIGEST,m['sha256'])):
        raise ValueError('Incorrect config root gem manifest pin')
    root_view_map(value['views'])
    return value

def root_config_boot(binding):
    raw=json.dumps(binding,separators=(',',':'));root_config_binding(raw)
    return '<script id="guide-view-bootstrap" data-guide-view-v2=\''+raw+'\'>'+ROOT_VIEW_CONFIG_BOOT+'</script>\n'

def config_compat(binding):
    return {key:binding[key] for key in ('app','sri','ledger','ledgerSri','gemManifest')}

def config_suffix(binding):
    if ROOT_VIEW_CONFIG_SUFFIX.count('COMPAT')!=1:
        raise ValueError('Noncanonical config suffix template')
    return '\n'+ROOT_VIEW_CONFIG_SUFFIX.replace('COMPAT',json.dumps(config_compat(binding),separators=(',',':')))+'\n'

def split_current_gem_config(app,ledger,current_manifest,views):
    if (app.count(CURRENT_GEM_BLOCK_START)!=1 or app.count(CURRENT_GEM_BLOCK_END)!=1 or
            app.count(ROOT_VIEW_READER)!=1 or ROOT_VIEW_CONFIG_READER in app):
        raise ValueError('Unexpected authored current gem block')
    a,z=app.index(CURRENT_GEM_BLOCK_START),app.index(CURRENT_GEM_BLOCK_END)
    if not a<z:
        raise ValueError('Unexpected current gem block order')
    block=app[a:z]
    if (not CURRENT_GEM_BINDINGS_DECL.search(block) or not CURRENT_GEM_MANIFEST_DECL.search(block) or
            CURRENT_GEM_BINDINGS_DECL.search(app[:a]+app[z:]) or CURRENT_GEM_MANIFEST_DECL.search(app[:a]+app[z:])):
        raise ValueError('Current gem block missing exact built declarations')
    outside=app[:a]+app[z:]
    declared=set(re.findall(r'^(?:(?:async )?function|const|let|var) ([A-Za-z_$][\w$]*)',block,re.M))
    referenced={name for name in declared if re.search(r'(?<![\w$])'+re.escape(name)+r'(?![\w$])',outside)}
    if referenced!={'GUIDE_CURRENT_GEM_BINDINGS','currentGemBinding','renderCurrentGemNumbers','loadCurrentGemNumbers'}:
        raise ValueError('Unexpected current gem cross-boundary references '+repr(referenced))
    body=(app[:a]+CURRENT_GEM_CONFIG_ADAPTER+app[z:]).replace(ROOT_VIEW_READER,ROOT_VIEW_CONFIG_READER,1)
    ad,asri=integrity(body.encode('utf-8'));ld,lsri=integrity(ledger.encode('utf-8'))
    binding={'app':f'./assets/guide.{ad}.js','sri':asri,'ledger':f'./assets/ledger.{ld}.js','ledgerSri':lsri,
             'config':'','configSri':'','gemManifest':{'bytes':current_manifest['bytes'],'sha256':current_manifest['sha256']},'views':views}
    config='(()=>{\n'+block+config_suffix(binding)+'})();\n'
    if len(config.encode('utf-8'))>CURRENT_GEM_CONFIG_LIMIT:
        raise ValueError('Current gem config exceeds finite size limit')
    cd,csri=integrity(config.encode('utf-8'))
    binding['config']=f'./assets/current-gems.{cd}.js';binding['configSri']=csri
    root_config_binding(json.dumps(binding,separators=(',',':')))
    return body,config,binding

def rejoin_current_gem_config(body,config,binding):
    prefix='(()=>{\n';suffix=config_suffix(binding)+'})();\n'
    if (len(config.encode('utf-8'))>CURRENT_GEM_CONFIG_LIMIT or not config.startswith(prefix+CURRENT_GEM_BLOCK_START) or
            not config.endswith(suffix) or body.count(ROOT_VIEW_CONFIG_READER)!=1 or ROOT_VIEW_READER in body or
            body.count(CURRENT_GEM_BLOCK_END)!=1 or body.count(CURRENT_GEM_CONFIG_ADAPTER)!=1 or
            CURRENT_GEM_MANIFEST_DECL.search(body.replace(CURRENT_GEM_CONFIG_ADAPTER,'')) or CURRENT_GEM_BINDINGS_DECL.search(body.replace(CURRENT_GEM_CONFIG_ADAPTER,''))):
        raise ValueError('Unexpected application/current gem config layout')
    block=config[len(prefix):-len(suffix)]
    m=only(CURRENT_GEM_MANIFEST_DECL,block)
    if json.loads(m[1],object_pairs_hook=unique_records)!=binding['gemManifest'] or CURRENT_GEM_BLOCK_END in block:
        raise ValueError('Config current gem manifest differs from root')
    only(CURRENT_GEM_BINDINGS_DECL,block)
    return body.replace(CURRENT_GEM_CONFIG_ADAPTER,block,1).replace(ROOT_VIEW_CONFIG_READER,ROOT_VIEW_READER,1)


class GuideScriptLayout(HTMLParser):
    """Whole-root duplicate/mixed marker and script checks before any publication."""
    def __init__(self,text):
        super().__init__()
        self.scripts,self.markers,self.bases=[],[],0
        self.feed(text)
        self.close()
    def handle_starttag(self,tag,attrs):
        if tag=="base":self.bases+=1
        if tag=="script":self.scripts.append(attrs)
        if any((k=="id" and v==ROOT_VIEW_SCHEMA) or k in ("data-guide-view-v1","data-guide-view-v2") for k,v in attrs):
            self.markers.append((tag,attrs))
    def handle_startendtag(self,tag,attrs):
        self.handle_starttag(tag,attrs)


def externalize(root, source):
    index = root / "index.html"
    text = index.read_text(encoding="utf-8")
    manifest = {}
    for view in VIEWS:
        fragment = render_view(source, view)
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
    text = text[:match.start()] + ROOT_VIEW_READER + text[match.end():]
    style = only(STYLE, text)
    script = only(SCRIPT, text)
    ledger = only(LEDGER, script[1])
    if ledger.start() != 1:
        raise ValueError("Ledger must be the first script declaration")
    assets = {"style": style[1], "ledger": ledger[0],
              "app": script[1][:ledger.start()] + script[1][ledger.end():]}
    if ENTRY_ART_DECL.search(assets["app"]):
        marker = only(ENTRY_ART_DECL, assets["app"])
        expected = only(ENTRY_ART_IDS_DECL, assets["app"])[0]
        if marker[0] == LEGACY_ART_EMPTY and expected == LEGACY_ART_IDS_EMPTY:
            source_module = source / "entry-art.mjs"
            if not source_module.is_file() or source_module.is_symlink():
                raise ValueError("Missing or linked entry artwork source module")
            payload = source_module.read_bytes()
            digest, _ = integrity(payload)
            art = {f"assets/entry-art.{digest}.js":payload}
            asset_decl = f'const GUIDE_ENTRY_ART_ASSET="./assets/entry-art.{digest}.js";'
            ids_decl = entry_art_ids(payload)
        elif marker[0] == ENTRY_ART_EMPTY and expected == ENTRY_ART_IDS_EMPTY:
            digests, ids, art = entry_art_files(source, json.loads(ledger[1]))
            asset_decl = artwork_decl("GUIDE_ENTRY_ART_ASSET",digests)
            ids_decl = artwork_decl("GUIDE_ENTRY_ART_IDS",ids)
        else:
            raise ValueError("Entry artwork module path must come from the build")
        for path, payload in art.items():
            target = root / path
            target.parent.mkdir(exist_ok=True)
            target.write_bytes(payload)
        assets["app"] = assets["app"].replace(marker[0], asset_decl, 1)
        assets["app"] = assets["app"].replace(expected, ids_decl, 1)
        if ENTRY_ART_SIZES_DECL.search(assets["app"]):
            if marker[0] != ENTRY_ART_EMPTY or only(ENTRY_ART_SIZES_DECL, assets["app"])[0] != ENTRY_ART_SIZES_EMPTY:
                raise ValueError("Entry artwork sizes must come from the build")
            assets["app"] = assets["app"].replace(ENTRY_ART_SIZES_EMPTY, entry_art_sizes(art.values()), 1)
    if ITEM_CATALOGUE_EMPTY in assets["app"]:
        module = source / "item-catalogue.mjs"
        if module.is_symlink() or not module.is_file():
            raise ValueError("Missing or linked item catalogue module")
        payload = module.read_bytes()
        digest, _ = integrity(payload)
        rel = f"assets/item-catalogue.{digest}.js"
        target = root / rel
        target.parent.mkdir(exist_ok=True)
        target.write_bytes(payload)
        assets["app"] = assets["app"].replace(ITEM_CATALOGUE_EMPTY,
            f'const GUIDE_ITEM_CATALOGUE_ASSET="./{rel}";', 1)
    if ITEM_INDEX_EMPTY in assets["app"]:
        legacy_index = root / "data/item-catalogue/index.json"
        if not legacy_index.is_file() or legacy_index.is_symlink():
            raise ValueError("Missing or linked catalogue legacy_index")
        digest, _ = integrity(legacy_index.read_bytes())
        rel = f"data/item-catalogue/index.{digest}.json"
        target = root / rel
        if not target.is_file() or target.is_symlink() or target.read_bytes() != legacy_index.read_bytes():
            raise ValueError("Missing or invalid immutable catalogue index")
        assets["app"] = assets["app"].replace(ITEM_INDEX_EMPTY,
            f'const GUIDE_ITEM_CATALOGUE_INDEX="./{rel}";', 1)
        if SEARCH_SUGGESTIONS_EMPTY in assets["app"]:
            suggestions = search_suggestions_payload(json.loads(legacy_index.read_bytes()), json.loads(ledger[1]))
            digest, _ = integrity(suggestions)
            suggestion_rel = f"data/search-suggestions.{digest}.json"
            (root / suggestion_rel).write_bytes(suggestions)
            assets["app"] = assets["app"].replace(SEARCH_SUGGESTIONS_EMPTY,
                f'const GUIDE_SEARCH_SUGGESTIONS_ASSET="./{suggestion_rel}";', 1)
        if PATCH_ITEM_PROJECTION_DECL.search(assets["app"]):
            marker = only(PATCH_ITEM_PROJECTION_DECL, assets["app"])
            if marker[0] != PATCH_ITEM_PROJECTION_EMPTY:
                raise ValueError("Exact patch item shortcuts must come from the build")
            decl = patch_item_projection_decl(json.loads(legacy_index.read_bytes()), json.loads(ledger[1]))
            assets["app"] = assets["app"].replace(PATCH_ITEM_PROJECTION_EMPTY, decl, 1)
    if CLIENT_NUMERIC_DECL.search(assets["app"]):
        marker = only(CLIENT_NUMERIC_DECL, assets["app"])
        if marker[0] != CLIENT_NUMERIC_EMPTY:
            raise ValueError("Client numeric manifest must come from the build")
        groups, payloads = assemble_client_numeric(source, json.loads(ledger[1]))
        for build,name in (("1.0.0.2","OBSERVED_CLIENT_1002"), ("0.5.5.10","OBSERVED_CLIENT_05510")):
            inline = re.search(r"const "+name+r"\s*=\s*Object\.freeze\(\{([\s\S]*?)^\}\);",assets["app"],re.M)
            if not inline: continue
            inline_ids = set(re.findall(r"^\s*[\"']([a-z0-9-]+)[\"']\s*:",inline[1],re.M))
            lazy_ids = {i for key,ids in groups.items() if key.startswith(build+"-") for i in ids[1:]}
            if inline_ids & lazy_ids:
                raise ValueError(f"Duplicate client observation {build}: {sorted(inline_ids & lazy_ids)}")
        for rel, payload in payloads.items():
            target = root / rel
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(payload)
        assets["app"] = assets["app"].replace(CLIENT_NUMERIC_EMPTY, artwork_decl("GUIDE_CLIENT_NUMERIC_ASSETS",groups),1)
    current_manifest, current_bindings, current_payloads = assemble_current_gems(source, json.loads(ledger[1]))
    has_current_markers = bool(CURRENT_GEM_MANIFEST_DECL.search(assets["app"]) or CURRENT_GEM_BINDINGS_DECL.search(assets["app"]))
    if bool(current_payloads) != has_current_markers:
        raise ValueError("Current gem assets and application declarations must be present together")
    if has_current_markers:
        verify_reviewed_static_packed_tables(assets["app"],current_manifest)
        if only(CURRENT_GEM_MANIFEST_DECL, assets["app"])[0] != CURRENT_GEM_MANIFEST_EMPTY or only(CURRENT_GEM_BINDINGS_DECL, assets["app"])[0] != CURRENT_GEM_BINDINGS_EMPTY:
            raise ValueError("Current gem declarations must come from the build")
        for rel, payload in current_payloads.items():
            target = root / rel
            target.parent.mkdir(parents=True, exist_ok=True)
            with target.open('xb') as f:
                f.write(payload)
        assets["app"] = assets["app"].replace(CURRENT_GEM_MANIFEST_EMPTY, artwork_decl("GUIDE_CURRENT_GEM_MANIFEST_ASSET", current_manifest), 1)
        assets["app"] = assets["app"].replace(CURRENT_GEM_BINDINGS_EMPTY, artwork_decl("GUIDE_CURRENT_GEM_BINDINGS", current_bindings), 1)
    if ENGRAVING_DECL.search(assets["app"]):
        if only(ENGRAVING_DECL, assets["app"])[0] != ENGRAVING_EMPTY:
            raise ValueError("Engraving path must come from the build")
        rel, data = engraving_payload(source,json.loads(ledger[1]))
        (root / rel).write_bytes(data)
        assets["app"] = assets["app"].replace(ENGRAVING_EMPTY, f'const GUIDE_GEM_ENGRAVING_ASSET="{rel}";', 1)
    config_binding = None
    if has_current_markers:
        assets["app"], assets["config"], config_binding = split_current_gem_config(assets["app"], assets["ledger"], current_manifest, manifest)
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
        (tags["config"] + "\n" if config_binding is not None else "") + tags["ledger"] + "\n" + tags["app"]) + text[script.end():]
    if COLD_HOME_APP_MARKER in assets["app"]:
        if linked.count("</head>") != 1:
            raise ValueError("Guide needs a unique document head")
        app_digest, app_sri = integrity(assets["app"].encode("utf-8"))
        binding = {"app":f"./assets/guide.{app_digest}.js","sri":app_sri,"views":manifest}
        linked = linked.replace("</head>", (root_config_boot(config_binding) if config_binding is not None else root_view_boot(binding)) + "</head>", 1)
    else:
        raise ValueError("Root view manifest requires the existing cold Home loader")
    index.write_text(linked, encoding="utf-8", newline="\n")


def reassemble(root, text):
    """Verify the exact files loaded by the browser; return inline form for shared gates."""
    layout = GuideScriptLayout(text)
    markers_v1 = list(ROOT_VIEW_MARKER.finditer(text))
    markers_v2 = list(ROOT_VIEW_CONFIG_MARKER.finditer(text))
    markers = markers_v1 + markers_v2
    config_profile = bool(markers_v2)
    boots = list(COLD_HOME.finditer(text))
    if layout.bases or len(markers)!=len(layout.markers) or len(markers)>1 or (markers and boots):
        raise ValueError("Duplicate, malformed or mixed root view marker")
    if len(layout.scripts)!=2+len(markers)+len(boots)+int(config_profile):
        raise ValueError("Unexpected duplicate or additional guide script")
    binding = None
    if markers:
        marker = markers[0]
        binding = root_config_binding(marker[1]) if config_profile else root_view_binding(marker[1])
        marker_attr="data-guide-view-v2" if config_profile else "data-guide-view-v1"
        if (layout.markers!=[("script",[("id",ROOT_VIEW_SCHEMA),(marker_attr,marker[1])])] or
                marker[0]!=(root_config_boot(binding) if config_profile else root_view_boot(binding)) or not text.startswith("</head>",marker.end())):
            raise ValueError("Root view bootstrap differs from the canonical head marker")
        text = text[:marker.start()]+text[marker.end():]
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
    config = only(regex("config", r'<script defer src="\./({path})" integrity="({sri})"></script>'), text) if config_profile else None
    if not style.start() < ledger.start() < app.start() or text[ledger.end():app.start()] != "\n":
        raise ValueError("Guide needs stylesheet then ledger then app in document order")
    if config_profile and (not style.start()<config.start()<ledger.start() or text[config.end():ledger.start()]!="\n"):
        raise ValueError("Guide requires config before ledger before app")
    script_start=config.start() if config_profile else ledger.start()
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
    if config_profile:
        for name,tag,srikey in (("app",app,"sri"),("ledger",ledger,"ledgerSri"),("config",config,"configSri")):
            if binding[name]!="./"+tag[1] or binding[srikey]!=tag[3]:
                raise ValueError("Config profile script binding differs")
        app_js=rejoin_current_gem_config(app_js,verified(config),binding)
    if binding is not None:
        if (binding["app"]!="./"+app[1] or binding["sri"]!=app[3] or
                app_js.count(ROOT_VIEW_READER)!=1 or VIEW_MANIFEST.search(app_js)):
            raise ValueError("Root view marker and actual application binding differ")
        app_js = app_js.replace(ROOT_VIEW_READER,
            "const GUIDE_VIEW_ASSETS="+json.dumps(binding["views"],separators=(",",":"))+";",1)
    elif ROOT_VIEW_READER in app_js or ROOT_VIEW_CONFIG_READER in app_js or not VIEW_MANIFEST.search(app_js):
        raise ValueError("Published app requires its own matching root view marker")
    if ENTRY_ART_DECL.search(app_js):
        marker = only(ENTRY_ART_DECL, app_js)
        match = ENTRY_ART_PATH.fullmatch(marker[0])
        if match:  # Read old one-module builds for rollback verification.
            rel, digest = match.groups()
            module = root / rel
            if not module.is_file() or module.is_symlink() or integrity(module.read_bytes())[0] != digest:
                raise ValueError("Missing entry artwork module or invalid digest")
            files.add(rel)
            expected_ids = entry_art_ids(module.read_bytes())
            source_asset, source_ids = LEGACY_ART_EMPTY, LEGACY_ART_IDS_EMPTY
        else:
            digests = json.loads(marker[0].split("=",1)[1][:-1], object_pairs_hook=unique_records)
            if marker[0] != artwork_decl("GUIDE_ENTRY_ART_ASSET",digests):
                raise ValueError("Unexpected published artwork shard map")
            ids, art = validated_published_art(root,digests,json.loads(only(LEDGER,data_js)[1]))
            files.update(art)
            expected_ids = artwork_decl("GUIDE_ENTRY_ART_IDS",ids)
            source_asset, source_ids = ENTRY_ART_EMPTY, ENTRY_ART_IDS_EMPTY
        if only(ENTRY_ART_IDS_DECL, app_js)[0] != expected_ids:
            raise ValueError("Published entry artwork IDs do not match the map")
        app_js = app_js[:marker.start()] + source_asset + app_js[marker.end():]
        app_js = ENTRY_ART_IDS_DECL.sub(lambda _: source_ids, app_js, count=1)
        if ENTRY_ART_SIZES_DECL.search(app_js):
            if match or only(ENTRY_ART_SIZES_DECL, app_js)[0] != entry_art_sizes((root / rel).read_bytes() for rel in art):
                raise ValueError("Published entry artwork sizes do not match the map")
            app_js = ENTRY_ART_SIZES_DECL.sub(lambda _: ENTRY_ART_SIZES_EMPTY, app_js, count=1)
    if CLIENT_NUMERIC_DECL.search(app_js):
        marker = only(CLIENT_NUMERIC_DECL, app_js)
        groups = json.loads(marker[1], object_pairs_hook=unique_records)
        if artwork_decl("GUIDE_CLIENT_NUMERIC_ASSETS", groups)!=marker[0]:
            raise ValueError("Unexpected client numeric manifest serialization")
        files.update(validate_client_numeric_output(root,groups,json.loads(only(LEDGER,data_js)[1])))
        app_js = CLIENT_NUMERIC_DECL.sub(lambda _: CLIENT_NUMERIC_EMPTY, app_js, count=1)
    if CURRENT_GEM_MANIFEST_DECL.search(app_js) or CURRENT_GEM_BINDINGS_DECL.search(app_js):
        manifest_marker = only(CURRENT_GEM_MANIFEST_DECL, app_js)
        bindings_marker = only(CURRENT_GEM_BINDINGS_DECL, app_js)
        current_manifest = json.loads(manifest_marker[1], object_pairs_hook=unique_records)
        current_bindings = json.loads(bindings_marker[1], object_pairs_hook=unique_records)
        if artwork_decl("GUIDE_CURRENT_GEM_MANIFEST_ASSET", current_manifest) != manifest_marker[0] or artwork_decl("GUIDE_CURRENT_GEM_BINDINGS", current_bindings) != bindings_marker[0]:
            raise ValueError("Unexpected current gem declaration serialization")
        verify_reviewed_static_packed_tables(app_js,current_manifest)
        files.update(validate_current_gem_output(root, current_manifest, current_bindings, json.loads(only(LEDGER, data_js)[1])))
        app_js = CURRENT_GEM_MANIFEST_DECL.sub(lambda _: CURRENT_GEM_MANIFEST_EMPTY, app_js, count=1)
        app_js = CURRENT_GEM_BINDINGS_DECL.sub(lambda _: CURRENT_GEM_BINDINGS_EMPTY, app_js, count=1)
    if ENGRAVING_DECL.search(app_js):
        marker = only(ENGRAVING_DECL, app_js)
        asset = ENGRAVING_ASSET.fullmatch(marker[1])
        if not asset:
            raise ValueError("Unexpected engraving path")
        file = root / marker[1]
        if not file.is_file() or file.is_symlink() or integrity(file.read_bytes())[0] != asset[1]:
            raise ValueError("Missing or stale engraving asset")
        files.add(marker[1])
        app_js = app_js[:marker.start()] + ENGRAVING_EMPTY + app_js[marker.end():]
    item_index = ITEM_INDEX_PATH.search(app_js)
    if item_index:
        rel, digest = item_index.groups()
        index = root / rel
        if not index.is_file() or index.is_symlink() or integrity(index.read_bytes())[0] != digest:
            raise ValueError("Missing catalogue index or invalid digest")
        files.add(rel)
        app_js = ITEM_INDEX_PATH.sub(lambda _: ITEM_INDEX_EMPTY, app_js, count=1)
        suggestions = SEARCH_SUGGESTIONS_PATH.search(app_js)
        if suggestions:
            rel, digest = suggestions.groups()
            payload = root / rel
            if (not payload.is_file() or payload.is_symlink() or integrity(payload.read_bytes())[0] != digest or
                    payload.read_bytes() != search_suggestions_payload(json.loads(index.read_bytes()), json.loads(only(LEDGER, data_js)[1]))):
                raise ValueError("Name suggestions differ from exact published index and ledger")
            files.add(rel)
            app_js = SEARCH_SUGGESTIONS_PATH.sub(lambda _: SEARCH_SUGGESTIONS_EMPTY, app_js, count=1)
        if PATCH_ITEM_PROJECTION_DECL.search(app_js):
            marker = only(PATCH_ITEM_PROJECTION_DECL, app_js)
            if marker[0] != patch_item_projection_decl(json.loads(index.read_bytes()), json.loads(only(LEDGER, data_js)[1])):
                raise ValueError("Exact patch item shortcut projection does not match the published index and ledger")
            app_js = app_js.replace(marker[0], PATCH_ITEM_PROJECTION_EMPTY, 1)
    item_module = ITEM_CATALOGUE_PATH.search(app_js)
    if item_module:
        rel, digest = item_module.groups()
        module = root / rel
        if not module.is_file() or module.is_symlink() or integrity(module.read_bytes())[0] != digest:
            raise ValueError("Missing item catalogue module or invalid digest")
        files.add(rel)
        app_js = app_js[:item_module.start()] + ITEM_CATALOGUE_EMPTY + app_js[item_module.end():]
    if (COLD_HOME_APP_MARKER in app_js) != (cold_home is not None or binding is not None):
        raise ValueError("Home request hint doesn’t match the application schema")
    if not LEDGER.fullmatch(data_js) or not app_js.startswith("\n") or "<script" in text[:script_start]:
        raise ValueError("Unexpected external guide script layout")
    inline = text[:style.start()] + "<style>" + style_css + "</style>" + text[style.end():script_start] + (
        "<script>\n" + data_js + app_js[1:] + "</script>") + text[app.end():]
    manifest = only(VIEW_MANIFEST, inline)
    assets = root_view_map(json.loads(manifest[1],object_pairs_hook=unique_records))
    if manifest[1]!=json.dumps(assets,separators=(",",":")):
        raise ValueError("Noncanonical published view manifest")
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
