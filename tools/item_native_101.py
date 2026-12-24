"""Selected exact base observations independently sourced from Vaal Tools 1.0.1."""
from copy import deepcopy

OBSERVED_NATIVE_101 = {'base:enriched-crimson-amulet:regular': {'version': '1.0.1', 'snapshot': '320dfed2fa05', 'kind': 'base', 'name': 'Enriched Crimson Amulet', 'slot': 'Amulet', 'variant': 'regular', 'base_id': 2622, 'metadata_id': 'Metadata/Items/Amulets/FourAmuletVampire1', 'source': 'https://vaal.tools/items/amulet_enriched_crimson_amulet/', 'source_sha256': '33af957823bf27584b2aedc2c0a40de3e06ff15924ec108e9e1c028d6ad9a81f', 'implicit': {'mod_id': 1713, 'effect': 'life_regeneration_percent_per_second', 'min': 1.5, 'max': 3}}, 'base:enriched-bloodstone-amulet:regular': {'version': '1.0.1', 'snapshot': '320dfed2fa05', 'kind': 'base', 'name': 'Enriched Bloodstone Amulet', 'slot': 'Amulet', 'variant': 'regular', 'base_id': 2623, 'metadata_id': 'Metadata/Items/Amulets/FourAmuletVampire2', 'source': 'https://vaal.tools/items/amulet_enriched_bloodstone_amulet/', 'source_sha256': 'fcff1d548ca6c75a6a6b1280a39e1f2e3bd76cc2508fd09d36b4d241db47fff6', 'implicit': {'mod_id': 1714, 'effect': 'increased_maximum_life_percent', 'min': 5, 'max': 7}}, 'base:exquisite-vest:runeforged': {'version': '1.0.1', 'snapshot': '320dfed2fa05', 'kind': 'base', 'name': 'Exquisite Vest', 'slot': 'Body armour', 'variant': 'runeforged', 'base_id': 3114, 'metadata_id': 'Metadata/Items/Armours/BodyArmours/FourBodyDex13Verisium', 'source': 'https://vaal.tools/items/body_armour_runeforged_exquisite_vest/', 'source_sha256': '9f676d9d65bd89331574274b4a45de9cbe45cfe2ebc75f53166c02a4c974d065', 'implicit': {'mod_id': 1809, 'effect': 'ignore_armour_movement_penalties'}, 'defences': {'runic_ward': 142}}}
OFFICIAL_BINDINGS = {'base:enriched-crimson-amulet:regular': 'ggg-101-enriched-crimson', 'base:enriched-bloodstone-amulet:regular': 'ggg-101-enriched-bloodstone', 'base:exquisite-vest:runeforged': 'ggg-101-exquisite-vest-evasion'}


def selected_native_101(key, record, sources):
    obs = OBSERVED_NATIVE_101.get(key)
    if not obs:
        return None
    sid = OFFICIAL_BINDINGS[key]
    proof = sources.get(sid, {})
    if not (all(obs[x] == record.get(x) for x in ('name','kind','slot','variant'))
            and record.get('change_evidence') == 'documented_change'
            and record.get('change_source') == sid
            and proof.get('kind') == 'official'
            and proof.get('version') == '1.0.1'
            and proof.get('url') == 'https://pathofexile2.com/community/post/24252'
            and proof.get('item_keys') == [key]
            and not any(record.get(flag) for flag in ('identity_evidence','historical_accessory_only','renamed_to','withdrawn_filter_notice'))
            and set(record.get('fields', {})) == ({'evasion','documented_update'} if key == 'base:exquisite-vest:runeforged' else {'documented_update'})):
        raise ValueError('Wrong exact 1.0.1 native base predecessor: ' + key)
    if key == 'base:exquisite-vest:runeforged' and record['fields']['evasion'] != {'status':'official','value':340,'source':sid}:
        raise ValueError('Wrong exact 1.0.1 forged Vest predecessor')
    return deepcopy(obs)
