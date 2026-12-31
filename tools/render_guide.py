"""Assemble the static guide without adding browser requests or a frontend toolchain."""
import hashlib
import html
import json
import re
import sys
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit

SOURCE = Path(__file__).resolve().parents[1] / "docs" / "poe2"
VIEWS = ("overview", "analytics", "classes", "p100", "tips", "archive", "search-roadmap", "media")
SOURCE_FILES = ("index.html", "guide.css", "guide.js", "twitch-player.css", "twitch-player.js",
                "guide-backdrop.css", "guide-backdrop.js",
                "ledger.json", "numeric-manifest.json", "data/gem-current-observations-1.0.1.json", "data/gem-current-typed-observations-1.0.1.json",
                "data/gem-details-1.0.0.json", "data/client-observations-1.0.0.2.json",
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


def ascendancy_preview_inputs(source, current=False):
    suffix = "_101" if current else ""
    js = (source / "guide.js").read_text(encoding="utf-8")
    files = json.loads(re.search(r"^const OFFICIAL_PREVIEW_STATS_FILES"+suffix+r"=(.*);$", js, re.M)[1])
    options = json.loads(re.search(r"^const OFFICIAL_PREVIEW_OPTIONS"+suffix+r"=(.*);$", js, re.M)[1])
    tree = re.search(r"const PASSIVE_EXPORT_FILE_101=\"([^\"]+)\"", js)[1] if current else re.search(r"const PASSIVE_EXPORT_FILE='([^']+)'", js)[1]
    graph_path = source / "passive-map" / ("planner-graph.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a.json" if current else "planner-graph.367fdb33de88dbc23712f27d787c1f716a5d7813d4e86d26bcfc126e880587d5.json")
    return {
        name: source / "data" / filename for name, filename in files.items()
    }, options, source / "data" / tree, graph_path


def render_source_files(source):
    inputs = [ascendancy_preview_inputs(source,current) for current in (False,True)]
    return (*SOURCE_FILES, *(p.relative_to(source) for files,_,tree,graph in inputs for p in (*files.values(),tree,graph)))


def ascendancy_search_index(source, current=False):
    """Join the preview files to the exact node links used by the text viewer."""
    files, options, tree, graph_path = ascendancy_preview_inputs(source,current)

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
            html.escape(escape_json(ascendancy_search_index(source,True)), quote=False),
            "<!-- @ASCENDANCY_SEARCH_ARCHIVE@ -->":
            html.escape(escape_json(ascendancy_search_index(source,False)), quote=False)})
    return fragment


def current_gem_observations_101(source):
    # Six exact level-20 observations from current named community pages. They
    # do not promote unlisted levels, full properties or a new official table.
    path = source / "data/gem-current-observations-1.0.1.json"
    payload = json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=unique_object)
    expected = {'p100-sk-6-fragmentation-rounds': {'entity': 'Fragmentation Rounds',
                                    'category': 'Skills',
                                    'anchor_version': '1.0.0',
                                    'official_url': 'https://pathofexile2.com/community/post/24252',
                                    'history_id': 'p101-sk-fragmentation-rounds',
                                    'source': {'url': 'https://vaal.tools/skills/fragmentation_rounds/',
                                               'observed_utc': '2026-12-24T00:06:08Z',
                                               'raw_version': '1.0.1',
                                               'page_sha256': 'e6ce07eeb76efd67063fd02c4beef2c0177adfc90e2cf6549e512f99e3f27a38',
                                               'gem_id': 524,
                                               'internal_id': 'Metadata/Items/Gem/SkillGemFragmentationRounds',
                                               'base_item_id': 4408,
                                               'granted_effect_id': 176},
                                    'fact': {'component': 'Projectile',
                                             'field': 'Mana cost',
                                             'unit': 'Mana',
                                             'level': 20,
                                             'value': 42,
                                             'previous': 47,
                                             'source_kind': 'rendered-level-table',
                                             'column': 'Projectile Mana'}},
 'p100-rev1211-ice-shards': {'entity': 'Ice Shards',
                             'category': 'Skills',
                             'anchor_version': '1.0.0',
                             'official_url': 'https://pathofexile2.com/community/post/24252',
                             'history_id': 'p101-sk-ice-shards',
                             'source': {'url': 'https://vaal.tools/skills/ice_shards/',
                                        'observed_utc': '2026-12-24T01:20:23Z',
                                        'raw_version': '1.0.1',
                                        'page_sha256': '7afed1d06b83f050bf871d14c393f637a4b5c970b9e82a920cdca47128c9e532',
                                        'gem_id': 533,
                                        'internal_id': 'Metadata/Items/Gem/SkillGemIceShards',
                                        'base_item_id': 4417,
                                        'granted_effect_id': 221},
                             'fact': {'component': 'Projectile',
                                      'field': 'Mana cost',
                                      'unit': 'Mana',
                                      'level': 20,
                                      'value': 6,
                                      'previous': 9,
                                      'source_kind': 'rendered-level-table',
                                      'column': 'Projectile Mana'}},
 'p100-sk-18-rapid-shot': {'entity': 'Rapid Shot',
                           'category': 'Skills',
                           'anchor_version': '1.0.0',
                           'official_url': 'https://pathofexile2.com/community/post/24252',
                           'history_id': 'p101-sk-rapid-shot',
                           'source': {'url': 'https://vaal.tools/skills/rapid_shot/',
                                      'observed_utc': '2026-12-24T01:20:23Z',
                                      'raw_version': '1.0.1',
                                      'page_sha256': '39bbf7f4520823a2e611d3f38a9b18dfb09332145df817e7d821ab6fa395cac3',
                                      'gem_id': 529,
                                      'internal_id': 'Metadata/Items/Gem/SkillGemRapidShot',
                                      'base_item_id': 4413,
                                      'granted_effect_id': 217},
                           'fact': {'component': 'Projectile',
                                    'field': 'Mana cost',
                                    'unit': 'Mana',
                                    'level': 20,
                                    'value': 5,
                                    'previous': 10,
                                    'source_kind': 'rendered-level-table',
                                    'column': 'Projectile Mana'}},
 'p100-sk-3': {'entity': 'Galvanic Rounds',
               'category': 'Skills',
               'anchor_version': '1.0.0',
               'official_url': 'https://pathofexile2.com/community/post/24252',
               'history_id': 'p101-sk-galvanic-rounds',
               'source': {'url': 'https://vaal.tools/skills/galvanic_rounds/',
                          'observed_utc': '2026-12-24T01:20:23Z',
                          'raw_version': '1.0.1',
                          'page_sha256': 'f32bbe5440ec25061bfdddff3b6f1025c63ffc60687db512d6acaf818fd2659e',
                          'gem_id': 537,
                          'internal_id': 'Metadata/Items/Gem/SkillGemShockburstRounds',
                          'base_item_id': 4421,
                          'granted_effect_id': 223},
               'fact': {'component': 'Projectile',
                        'field': 'Mana cost',
                        'unit': 'Mana',
                        'level': 20,
                        'value': 7,
                        'previous': 18,
                        'source_kind': 'rendered-level-table',
                        'column': 'Projectile Mana'}},
 'p100-rev1211-armour-piercing-rounds': {'entity': 'Armour Piercing Rounds',
                                         'category': 'Skills',
                                         'anchor_version': '1.0.0',
                                         'official_url': 'https://pathofexile2.com/community/post/24252',
                                         'history_id': 'p101-sk-armour-piercing-rounds',
                                         'source': {'url': 'https://vaal.tools/skills/armour_piercing_rounds/',
                                                    'observed_utc': '2026-12-24T01:20:23Z',
                                                    'raw_version': '1.0.1',
                                                    'page_sha256': '085fa2033e68bb1192f6d07e056088732644677e60e65b176adec4a03aa54fc0',
                                                    'gem_id': 526,
                                                    'internal_id': 'Metadata/Items/Gem/SkillGemArmourPiercingRounds',
                                                    'base_item_id': 4410,
                                                    'granted_effect_id': 219},
                                         'fact': {'component': 'Projectile',
                                                  'field': 'Mana cost',
                                                  'unit': 'Mana',
                                                  'level': 20,
                                                  'value': 7,
                                                  'previous': 17,
                                                  'source_kind': 'rendered-level-table',
                                                  'column': 'Projectile Mana'}},
 'p100-sk-4': {'entity': 'Galvanic Shards → Shockburst Shards',
               'category': 'Skills',
               'anchor_version': '1.0.0',
               'official_url': 'https://pathofexile2.com/community/post/24252',
               'history_id': 'p101-sk-shockburst-shards',
               'source': {'url': 'https://vaal.tools/skills/shockburst_shards/',
                          'observed_utc': '2026-12-24T01:20:23Z',
                          'raw_version': '1.0.1',
                          'page_sha256': '77f0402b5aa7d5dbbde373df58d5b11d85d8fb6175c8263215f605093ca3d880',
                          'gem_id': 535,
                          'internal_id': 'Metadata/Items/Gem/SkillGemGalvanicShards',
                          'base_item_id': 4419,
                          'granted_effect_id': 184},
               'fact': {'component': 'Projectile',
                        'field': 'Mana cost',
                        'unit': 'Mana',
                        'level': 20,
                        'value': 35,
                        'previous': 44,
                        'source_kind': 'rendered-level-table',
                        'column': 'Projectile Mana'}}}
    if payload != {"schema_version":1,"version":"1.0.1","records":expected}:
        raise ValueError("Unexpected or unverified current gem observation")
    ledger = json.loads((source/"ledger.json").read_text(encoding="utf-8"), object_pairs_hook=unique_object)
    previous = json.loads((source/"data/gem-details-1.0.0.json").read_text(encoding="utf-8"), object_pairs_hook=unique_object)["records"]
    history = (source/"views/p100.html").read_text(encoding="utf-8")
    expected_approx = {'p100-sk-6-fragmentation-rounds': 10, 'p100-rev1211-ice-shards': 33, 'p100-sk-18-rapid-shot': 50, 'p100-sk-3': 62, 'p100-rev1211-armour-piercing-rounds': 59, 'p100-sk-4': 20}
    for key, record in expected.items():
        rows = [r for r in ledger["entries"] if r["id"] == key]
        if len(rows) != 1 or (rows[0]["entity"],rows[0]["cat"],rows[0]["ver"]) != (record["entity"],"Skills","1.0.0"):
            raise ValueError("Current observation has no exact ledger anchor: "+key)
        anchor = 'id="'+record["history_id"]+'"'
        context = history.split(anchor,1)[1].split("</li>",1)[0] if anchor in history else ""
        if "Mana cost reduced by approximately "+str(expected_approx[key])+"%" not in context:
            raise ValueError("Current observation has no exact official patch context: "+key)
        expected_previous = record["fact"]["previous"]
        old = [r for r in previous[key]["stats"] if r["key"]=="mana-cost" and r["level"]==20]
        if len(old)!=1 or old[0]["current"]!=expected_previous or old[0]["source"]!="ggg-1211" or old[0]["unit"]!="Mana":
            raise ValueError("Original 1.0.0 Mana endpoint changed: "+key)
    return escape_json(payload["records"])


def current_gem_typed_observations_101(source):
    path = source / "data/gem-current-typed-observations-1.0.1.json"
    payload = json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=unique_object)
    expected = {'schema_version': 1, 'version': '1.0.1', 'records': {'p100-sk-new-cobra-lash': {'entity': 'Cobra Lash', 'category': 'Skills', 'anchor_version': '1.0.0', 'official_url': 'https://pathofexile2.com/community/post/24252', 'history_id': 'p101-sk-cobra-lash', 'source': {'url': 'https://vaal.tools/skills/cobra_lash/', 'observed_utc': '2026-12-24T01:38:33Z', 'raw_version': '1.0.1', 'page_sha256': '058a805175aeae25ef90af70c8d0d0655f26de33a094fdfdec6377910dd61e04', 'gem_id': 1415, 'base_item_id': 5821, 'granted_effect_id': 772, 'internal_id': 'Metadata/Items/Gems/SkillGemCobraLash'}, 'facts': [{'component': 'Projectile', 'field': 'additional_chains', 'unit': 'chains', 'level': 20, 'value': 6, 'previous': {'value': 6, 'condition': 'Ambushing', 'source': 'client-observations-1.0.0.2.json'}, 'condition': 'after hitting a Poisoned enemy', 'source_kind': 'rendered-level-table', 'column': 'Chains + times after'}]}, 'p100-sk-new-worldcutter': {'entity': 'Worldcutter', 'category': 'Skills', 'anchor_version': '1.0.0', 'official_url': 'https://pathofexile2.com/community/post/24252', 'history_id': 'p101-sk-worldcutter', 'source': {'url': 'https://vaal.tools/skills/worldcutter/', 'observed_utc': '2026-12-24T01:38:33Z', 'raw_version': '1.0.1', 'page_sha256': '71ba1cf8b111e9281e8229fe9d9b5ca5a8840d452e0a67911cd9a8c318913c17', 'gem_id': 1200, 'base_item_id': 5377, 'granted_effect_id': 597, 'internal_id': 'Metadata/Items/Gems/SkillGemWorldcutter'}, 'facts': [{'component': 'Strike', 'field': 'attack_damage', 'unit': 'percent', 'level': 20, 'value': 333, 'previous': None, 'condition': None, 'source_kind': 'rendered-level-table', 'column': 'Strike Dmg%'}, {'component': 'Blood-enhanced pool', 'field': 'physical_damage_per_second', 'unit': 'physical_damage_per_second', 'level': 20, 'value': 176.9, 'previous': None, 'condition': None, 'source_kind': 'rendered-level-table', 'column': 'Blood-Enhanced Physical Dmg/s'}]}, 'p100-sk-new-cyclone': {'entity': 'Cyclone', 'category': 'Skills', 'anchor_version': '1.0.0', 'official_url': 'https://pathofexile2.com/community/post/24252', 'history_id': 'p101-sk-cyclone', 'source': {'url': 'https://vaal.tools/skills/cyclone/', 'observed_utc': '2026-12-24T01:38:31Z', 'raw_version': '1.0.1', 'page_sha256': 'f1d8ce9449663afb1819785db9c8374daae1fe3a7cbb0fbfa4ef585b1739a8ef', 'gem_id': 1174, 'base_item_id': 5180, 'granted_effect_id': 579, 'internal_id': 'Metadata/Items/Gem/SkillGemCyclone'}, 'facts': [{'component': 'Cyclone', 'field': 'attack_damage', 'unit': 'percent', 'level': 7, 'value': 38, 'previous': None, 'condition': None, 'source_kind': 'rendered-level-table', 'column': 'Cyclone Dmg%'}, {'component': 'Cyclone', 'field': 'attack_damage', 'unit': 'percent', 'level': 20, 'value': 72, 'previous': None, 'condition': None, 'source_kind': 'rendered-level-table', 'column': 'Cyclone Dmg%'}]}, 'p100-rev1208-contagion': {'entity': 'Contagion', 'category': 'Skills', 'anchor_version': '1.0.0', 'official_url': 'https://pathofexile2.com/community/post/24252', 'history_id': 'p101-sk-contagion', 'source': {'url': 'https://vaal.tools/skills/contagion/', 'observed_utc': '2026-12-24T01:38:32Z', 'raw_version': '1.0.1', 'page_sha256': '826cffba04512e2ecda579e85a52d9e38f7a37bf66259eef0b8a6705ac0a7a81', 'gem_id': 114, 'base_item_id': 560, 'granted_effect_id': 89, 'internal_id': 'Metadata/Items/Gems/SkillGemContagion'}, 'facts': [{'component': 'Poison spread', 'field': 'enemy_count', 'unit': 'enemies', 'level': 1, 'value': 3, 'previous': {'value': 1, 'source': 'GGG 1.0 Dec 8 amendment'}, 'condition': None, 'source_kind': 'rendered-level-table', 'column': 'Spreads Poison enemi'}, {'component': 'Poison spread', 'field': 'enemy_count', 'unit': 'enemies', 'level': 20, 'value': 5, 'previous': {'value': 1, 'source': 'GGG 1.0 Dec 8 amendment'}, 'condition': None, 'source_kind': 'rendered-level-table', 'column': 'Spreads Poison enemi'}]}, 'p100-sk-new-detonate': {'entity': 'Detonate', 'category': 'Skills', 'anchor_version': '1.0.0', 'official_url': 'https://pathofexile2.com/community/post/24252', 'history_id': 'p101-sk-detonate', 'source': {'url': 'https://vaal.tools/skills/detonate/', 'observed_utc': '2026-12-24T02:07:48Z', 'raw_version': '1.0.1', 'page_sha256': 'eb9654d971deb3dbe20ebd047fa51fd3811384586e16a3bf0d31f95997e9bb07', 'gem_id': 1381, 'internal_id': 'Metadata/Items/Gems/SkillGemDetonate', 'base_item_id': 5787, 'granted_effect_id': 735}, 'facts': [{'component': 'Trap trigger', 'field': 'base_trigger_radius', 'unit': 'metres', 'level': None, 'value': 5.5, 'previous': None, 'condition': 'around target location', 'source_kind': 'raw-primary-constant', 'column': 'Trigger radius', 'stat_name': 'active_skill_base_area_of_effect_radius', 'stat_value': 55, 'stat_set': 'DetonatePlayer'}]}, 'p100-sk-new-concussive-trap': {'entity': 'Concussive Trap', 'category': 'Skills', 'anchor_version': '1.0.0', 'official_url': 'https://pathofexile2.com/community/post/24252', 'history_id': 'p101-sk-concussive-trap', 'source': {'url': 'https://vaal.tools/skills/concussive_trap/', 'observed_utc': '2026-12-24T02:07:53Z', 'raw_version': '1.0.1', 'page_sha256': '8cbdbe499275570c73edea40e65c7d9f6f90e778c90b5ef4b1d5ed63c2d4f31d', 'gem_id': 1370, 'internal_id': 'Metadata/Items/Gems/SkillGemConcussiveTrap', 'base_item_id': 5776, 'granted_effect_id': 721}, 'facts': [{'component': 'Ignite-triggered projectile', 'field': 'attack_damage', 'unit': 'percent', 'level': 20, 'value': 290, 'previous': {'value': 290, 'condition': 'embers on consuming Ignite', 'source': 'earlier 1.0 community component note'}, 'condition': 'Ignited target', 'source_kind': 'rendered-level-table', 'column': 'Projectiles Dmg%', 'triggered_effect_id': 722, 'stat_set': 'ConcussiveTrapFireProjectilesPlayer'}]}, 'p100-checked-incinerate': {'entity': 'Incinerate', 'category': 'Skills', 'anchor_version': '1.0.0', 'official_url': 'https://pathofexile2.com/community/post/24252', 'history_id': 'p101-fix-incinerate', 'source': {'url': 'https://vaal.tools/skills/incinerate/', 'observed_utc': '2026-12-24T02:07:53Z', 'raw_version': '1.0.1', 'page_sha256': 'cf949ddc18e058f0c8c62aead85d7bbd214e4a188938c9b26043c7ab98f166cc', 'gem_id': 80, 'internal_id': 'Metadata/Items/Gems/SkillGemIncinerate', 'base_item_id': 537, 'granted_effect_id': 107}, 'facts': [{'component': 'Ordinary Incinerate action', 'field': 'movement_speed_penalty', 'unit': 'percent', 'level': None, 'value': 50, 'previous': None, 'condition': 'while performing the action', 'source_kind': 'raw-primary-constant', 'column': 'Movement speed penalty', 'stat_name': 'movement_speed_+%_final_while_performing_action', 'stat_value': -50, 'stat_set': 'IncineratePlayer'}]}}}
    if payload != expected:
        raise ValueError("Unexpected or unverified typed gem observation")
    ledger = json.loads((source/"ledger.json").read_text(encoding="utf-8"), object_pairs_hook=unique_object)
    previous = json.loads((source/"data/client-observations-1.0.0.2.json").read_text(encoding="utf-8"), object_pairs_hook=unique_object)
    history = (source/"views/p100.html").read_text(encoding="utf-8")
    contexts = {
      "p100-sk-new-cobra-lash": "Chains on hitting a poisoned target, not from Stealth.",
      "p100-sk-new-worldcutter": "Blood Enhanced Blood Pools deal 40% more damage all levels.",
      "p100-sk-new-cyclone": "approximately 28% more base damage at all levels.",
      "p100-rev1208-contagion": "Poison spreads to 3–5 enemies at gem levels 1–20 (was 1).",
      "p100-sk-new-detonate": "triggers traps within a large radius of target location instead of every trap.",
      "p100-sk-new-concussive-trap": "Ignited-target cone replaced by explosive projectiles; same damage and Ignited Ground",
      "p100-checked-incinerate": "Movement penalty corrected; exact value not published.",
    }
    for key, record in expected["records"].items():
        rows = [r for r in ledger["entries"] if r["id"] == key]
        if len(rows) != 1 or (rows[0]["entity"], rows[0]["cat"], rows[0]["ver"]) != (record["entity"],"Skills","1.0.0"):
            raise ValueError("Typed observation without exact ledger anchor: "+key)
        anchor = 'id="'+record["history_id"]+'"'
        if history.count(anchor)!=1 or contexts[key] not in history.split(anchor,1)[1].split("</li>",1)[0]:
            raise ValueError("Typed observation without exact official context: "+key)
    cobra=[r for r in previous["p100-sk-new-cobra-lash"]["tables"] if r["title"]=="Extra chains while Ambushing"]
    if len(cobra)!=1 or cobra[0]["columns"]!=["Additional chains"] or [r for r in cobra[0]["rows"] if r[0]==20]!=[[20,6]]:
        raise ValueError("Prior Cobra Lash condition/count changed")
    contagion=[r for r in ledger["entries"] if r["id"]=="p100-rev1208-contagion"][0]
    if "Each poison spreads to one target, not all" not in contagion["delta"]:
        raise ValueError("Prior Contagion spread statement changed")
    old_concussive=(source/"guide.js").read_text(encoding="utf-8")
    if "embers on consuming Ignite 97% → 290%" not in old_concussive:
        raise ValueError("Earlier Concussive Trap community endpoint changed")
    return escape_json(payload["records"])



def tips_print_source_links(fragment):
    """Only the exact authored HTTPS anchors under Tips release-notes."""
    class SourceLinks(HTMLParser):
        void = frozenset(("area", "base", "br", "col", "embed", "hr", "img",
                          "input", "link", "meta", "param", "source", "track", "wbr"))

        def __init__(self):
            super().__init__(convert_charrefs=True)
            self.stack = []
            self.links = []

        def handle_starttag(self, tag, attrs):
            classes = [v for k, v in attrs if k == "class"]
            if len(classes) > 1 or any(v is None for v in classes):
                raise ValueError("Ambiguous Tips class attribute")
            inside = bool(self.stack and self.stack[-1][1])
            if tag == "a" and inside:
                hrefs = [v for k, v in attrs if k == "href"]
                if len(hrefs) != 1 or not hrefs[0]:
                    raise ValueError("Ambiguous Tips source href")
                href = hrefs[0]
                if href != href.strip() or any(ord(c) < 32 or ord(c) == 127 for c in href):
                    raise ValueError("Unsupported Tips print source whitespace")
                if href.lower().startswith(("https:", "http:", "//")):
                    # Keep only printable, directly representable HTTPS literals.
                    # Reject ambiguous characters instead of interpreting HTML/CSS escapes.
                    if (not href.startswith("https://") or
                        not re.fullmatch(r"https://[A-Za-z0-9%&#./:=?_~\-]+", href) or
                        re.search(r"%(?![0-9a-fA-F]{2})", href)):
                        raise ValueError("Unsupported Tips print source href")
                    parts = urlsplit(href)
                    if (parts.scheme != "https" or not parts.hostname or
                        parts.username is not None or parts.password is not None or
                        not re.fullmatch(r"[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?", parts.hostname) or
                        parts.netloc.lower() != parts.hostname.lower()):
                        raise ValueError("Unsupported Tips print source origin")
                    self.links.append(href)
                elif re.match(r"^[A-Za-z][A-Za-z0-9+.-]*:", href):
                    raise ValueError("Unsupported Tips print source scheme")
            release = inside or bool(classes and "release-notes" in classes[0].split())
            if tag not in self.void:
                self.stack.append((tag, release))

        def handle_startendtag(self, tag, attrs):
            if tag not in self.void:
                raise ValueError("Unexpected self-closing Tips markup")
            self.handle_starttag(tag, attrs)

        def handle_endtag(self, tag):
            if not self.stack or self.stack[-1][0] != tag:
                raise ValueError("Unbalanced Tips markup")
            self.stack.pop()

    parser = SourceLinks()
    parser.feed(fragment)
    parser.close()
    if parser.stack or not parser.links:
        raise ValueError("Missing or unbalanced Tips print sources")
    return parser.links


def tips_print_source_css(fragment):
    links = tips_print_source_links(fragment)
    # CSS strings here are printable ASCII; quotes and backslashes were rejected,
    # so JSON's double-quoted literals are also exact CSS literals.
    rules = ["@media print {"]
    for href in dict.fromkeys(links):
        rules.append(" #page-tips.active .release-notes a[href=" + json.dumps(href) +
                     "]::after {content:" + json.dumps(" (" + href + ")") + "}")
    return "\n".join(rules + ["}", ""])

def render(source=SOURCE):
    source = Path(source)
    for filename in SOURCE_FILES:
        path = source / filename
        if path.is_symlink() or not path.is_file():
            raise ValueError(f"Missing or unexpected link: {path}")
    css = (source / "guide.css").read_text(encoding="utf-8")
    css += "\n" + tips_print_source_css(render_view(source, "tips"))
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
        "/* @CURRENT_GEM_OBSERVATIONS_101@ */": current_gem_observations_101(source),
        "/* @CURRENT_GEM_TYPED_OBSERVATIONS_101@ */": current_gem_typed_observations_101(source),
    })
    return substitute((source / "index.html").read_text(encoding="utf-8"), {
        "/* @GUIDE_CSS@ */": css,
        "/* @GUIDE_JS@ */": script,
        **{f"<!-- @VIEW:{view}@ -->": render_view(source, view)
           for view in VIEWS},
    })


if __name__ == "__main__":
    sys.stdout.buffer.write(render().encode("utf-8"))
