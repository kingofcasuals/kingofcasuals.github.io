"""Official 1.0.1 item-note overlay. Never changes a pinned client statistic."""
from pathlib import Path
import json

SOURCE_URL = 'https://pathofexile2.com/community/post/24252'
IDENTITY = ('name', 'kind', 'slot', 'variant')
PACKAGES = ('ordinary', 'named')

# Exact observed Runemastered bases, distinct from official text and final tooltip rolls.
OBSERVED_UPGRADE_BASE_101 = {'unique:irongrasp:regular': {'build': '1.0.1', 'source': 'https://vaal.tools/uniques/irongrasp/', 'snapshot': '320dfed2fa05', 'source_sha256': '69649cb6c9cfd6af81bbccf46dd4e38c29b34054d846d1fa37d67548ebbde4ba', 'unique_id': 28, 'craft_id': 580, 'variant': 'runemastered', 'plain_base_id': 2347, 'plain_metadata_id': 'Metadata/Items/Armours/BodyArmours/FourBodyStrDex7', 'base_id': 5460, 'base_name': 'Runemastered Knight Armour', 'metadata_id': 'Metadata/Items/Armours/BodyArmours/FourBodyStrDex7VerisiumUnique1', 'defences': {'armour': 175, 'evasion': 159, 'runic_ward': 130}}, 'unique:pragmatism:regular': {'build': '1.0.1', 'source': 'https://vaal.tools/uniques/pragmatism/', 'snapshot': '320dfed2fa05', 'source_sha256': '2c441f0ba9d0c8c2809dd1eb5e2d99653892f9fbd1e2805032ac7d91568e405c', 'unique_id': 251, 'craft_id': 589, 'variant': 'runemastered', 'plain_base_id': 2980, 'plain_metadata_id': 'Metadata/Items/Armours/BodyArmours/FourBodyStrDexUnique1', 'base_id': 5463, 'base_name': 'Runemastered Maji Platemail', 'metadata_id': 'Metadata/Items/Armours/BodyArmours/FourBodyStrDexVerisium1Unique1', 'defences': {'armour': 232, 'evasion': 211, 'runic_ward': 193}}}


# Exact 1.0.1 raw Runeforged named weapon crafts and independently resolved ingredients.
OBSERVED_RUNEFORGED_WEAPON_101 = {'unique:redbeak:regular': {'build': '1.0.1',
                            'source': 'https://vaal.tools/uniques/redbeak/',
                            'source_sha256': 'c81713938967a8ecf44775c6c19df9b8bdaf83f6c05c79f6f6b2cc988645adb5',
                            'source_name': 'Redbeak',
                            'unique_id': 464,
                            'craft_id': 539,
                            'variant': 'runeforged',
                            'plain_base_id': 1970,
                            'plain_base_name': 'Shortsword',
                            'plain_metadata_id': 'Metadata/Items/Weapons/OneHandWeapons/OneHandSwords/FourOneHandSword1',
                            'base_id': 3667,
                            'base_name': 'Runeforged Shortsword',
                            'metadata_id': 'Metadata/Items/Weapons/OneHandWeapons/OneHandSwords/FourOneHandSwordVerisium1a',
                            'plain_weapon': {'damage_min': 6, 'damage_max': 9, 'crit_chance_raw': 500},
                            'weapon': {'damage_min': 74, 'damage_max': 110, 'crit_chance_raw': 500},
                            'ingredients': [{'id': 5193,
                                             'qty': 340,
                                             'name': 'Verisium',
                                             'sha256': '412837bac37f4525f07631a9dc92ea2400af146dd16808bd4fd65a534aa0e44e',
                                             'metadata_id': 'Metadata/Items/Currency/CurrencyVerisiumMetal1',
                                             'source': 'https://vaal.tools/items/stackable_currency_verisium/',
                                             'build': '1.0.1'},
                                            {'id': 5198,
                                             'qty': 1,
                                             'name': "Medved's Crest of the Circle",
                                             'sha256': '60d7e70d0c8cf26b60f3537c77035f90131743b5219e843bb16d418c515111d4',
                                             'metadata_id': 'Metadata/Items/Currency/CurrencyVerisiumMetalUnique1',
                                             'source': 'https://vaal.tools/items/stackable_currency_medved_s_crest_of_the_circle/',
                                             'build': '1.0.1'}]},
 'unique:blue-tongue:regular': {'build': '1.0.1',
                                'source': 'https://vaal.tools/uniques/bluetongue/',
                                'source_sha256': 'fb21889512022220e0bc48e78dd26d5db559a2ac5a37381f8bcc253bb201ab93',
                                'source_name': 'Bluetongue',
                                'unique_id': 465,
                                'craft_id': 540,
                                'variant': 'runeforged',
                                'plain_base_id': 1970,
                                'plain_base_name': 'Shortsword',
                                'plain_metadata_id': 'Metadata/Items/Weapons/OneHandWeapons/OneHandSwords/FourOneHandSword1',
                                'base_id': 3668,
                                'base_name': 'Runeforged Shortsword',
                                'metadata_id': 'Metadata/Items/Weapons/OneHandWeapons/OneHandSwords/FourOneHandSwordVerisium1b',
                                'plain_weapon': {'damage_min': 6, 'damage_max': 9, 'crit_chance_raw': 500},
                                'weapon': {'damage_min': 47, 'damage_max': 71, 'crit_chance_raw': 800},
                                'ingredients': [{'id': 5193,
                                                 'qty': 310,
                                                 'name': 'Verisium',
                                                 'sha256': '412837bac37f4525f07631a9dc92ea2400af146dd16808bd4fd65a534aa0e44e',
                                                 'metadata_id': 'Metadata/Items/Currency/CurrencyVerisiumMetal1',
                                                 'source': 'https://vaal.tools/items/stackable_currency_verisium/',
                                                 'build': '1.0.1'},
                                                {'id': 5198,
                                                 'qty': 1,
                                                 'name': "Medved's Crest of the Circle",
                                                 'sha256': '60d7e70d0c8cf26b60f3537c77035f90131743b5219e843bb16d418c515111d4',
                                                 'metadata_id': 'Metadata/Items/Currency/CurrencyVerisiumMetalUnique1',
                                                 'source': 'https://vaal.tools/items/stackable_currency_medved_s_crest_of_the_circle/',
                                                 'build': '1.0.1'}]},
 'unique:greentusk:regular': {'build': '1.0.1',
                              'source': 'https://vaal.tools/uniques/greentusk/',
                              'source_sha256': '0b89aec0a9c6febf99dc3d78765fedb2e6fe4de494660f5439a0b1c9db0b7412',
                              'source_name': 'Greentusk',
                              'unique_id': 466,
                              'craft_id': 541,
                              'variant': 'runeforged',
                              'plain_base_id': 1972,
                              'plain_base_name': 'Sanctuary Sword',
                              'plain_metadata_id': 'Metadata/Items/Weapons/OneHandWeapons/OneHandSwords/FourOneHandSword3',
                              'base_id': 3669,
                              'base_name': 'Runeforged Sanctuary Sword',
                              'metadata_id': 'Metadata/Items/Weapons/OneHandWeapons/OneHandSwords/FourOneHandSwordVerisium3',
                              'plain_weapon': {'damage_min': 10, 'damage_max': 17, 'crit_chance_raw': 500},
                              'weapon': {'damage_min': 57, 'damage_max': 95, 'crit_chance_raw': 500},
                              'ingredients': [{'id': 5193,
                                               'qty': 1720,
                                               'name': 'Verisium',
                                               'sha256': '412837bac37f4525f07631a9dc92ea2400af146dd16808bd4fd65a534aa0e44e',
                                               'metadata_id': 'Metadata/Items/Currency/CurrencyVerisiumMetal1',
                                               'source': 'https://vaal.tools/items/stackable_currency_verisium/',
                                               'build': '1.0.1'},
                                              {'id': 5200,
                                               'qty': 1,
                                               'name': "Uhtred's Crest of the Chalice",
                                               'sha256': '1bf24009e7a856606933662849bd88957dfcf1eb786700161ad90562c96ac8ea',
                                               'metadata_id': 'Metadata/Items/Currency/CurrencyVerisiumMetalUnique3',
                                               'source': 'https://vaal.tools/items/stackable_currency_uhtred_s_crest_of_the_chalice/',
                                               'build': '1.0.1'}]},
 'unique:edge-of-confluence:regular': {'build': '1.0.1',
                                       'source': 'https://vaal.tools/uniques/edge_of_confluence/',
                                       'source_sha256': '2c0d6f2b1da94c0b0051d4f0c8f362f592988fc1599d4927d4c92a3a79213a06',
                                       'source_name': 'Edge of Confluence',
                                       'unique_id': 502,
                                       'craft_id': 479,
                                       'variant': 'runeforged',
                                       'plain_base_id': 1999,
                                       'plain_base_name': 'Arced Blade',
                                       'plain_metadata_id': 'Metadata/Items/Weapons/TwoHandWeapons/TwoHandSwords/FourTwoHandSword6',
                                       'base_id': 3575,
                                       'base_name': 'Runeforged Arced Blade',
                                       'metadata_id': 'Metadata/Items/Weapons/TwoHandWeapons/TwoHandSwords/FourTwoHandSwordVerisium6b',
                                       'plain_weapon': {'damage_min': 30, 'damage_max': 55, 'crit_chance_raw': 500},
                                       'weapon': {'damage_min': 46, 'damage_max': 85, 'crit_chance_raw': 1000},
                                       'ingredients': [{'id': 5193,
                                                        'qty': 2500,
                                                        'name': 'Verisium',
                                                        'sha256': '412837bac37f4525f07631a9dc92ea2400af146dd16808bd4fd65a534aa0e44e',
                                                        'metadata_id': 'Metadata/Items/Currency/CurrencyVerisiumMetal1',
                                                        'source': 'https://vaal.tools/items/stackable_currency_verisium/',
                                                        'build': '1.0.1'},
                                                       {'id': 5200,
                                                        'qty': 1,
                                                        'name': "Uhtred's Crest of the Chalice",
                                                        'sha256': '1bf24009e7a856606933662849bd88957dfcf1eb786700161ad90562c96ac8ea',
                                                        'metadata_id': 'Metadata/Items/Currency/CurrencyVerisiumMetalUnique3',
                                                        'source': 'https://vaal.tools/items/stackable_currency_uhtred_s_crest_of_the_chalice/',
                                                        'build': '1.0.1'}]},
 'unique:seske-s-spoon:regular': {'build': '1.0.1',
                                  'source': 'https://vaal.tools/uniques/seske_s_spoon/',
                                  'source_sha256': '619258b605728c2f7ed4558fafaf3bea75d27220508e1d7bf7a59d1b85768d41',
                                  'source_name': "Seske's Spoon",
                                  'unique_id': 513,
                                  'craft_id': 543,
                                  'variant': 'runeforged',
                                  'plain_base_id': 2125,
                                  'plain_base_name': 'Crone Knife',
                                  'plain_metadata_id': 'Metadata/Items/Weapons/OneHandWeapons/Daggers/FourDagger2',
                                  'base_id': 3671,
                                  'base_name': 'Runeforged Crone Knife',
                                  'metadata_id': 'Metadata/Items/Weapons/OneHandWeapons/Daggers/FourDaggerVerisium2',
                                  'plain_weapon': {'damage_min': 6, 'damage_max': 13, 'crit_chance_raw': 1700},
                                  'weapon': {'damage_min': 27, 'damage_max': 55, 'crit_chance_raw': 1700},
                                  'ingredients': [{'id': 5193,
                                                   'qty': 450,
                                                   'name': 'Verisium',
                                                   'sha256': '412837bac37f4525f07631a9dc92ea2400af146dd16808bd4fd65a534aa0e44e',
                                                   'metadata_id': 'Metadata/Items/Currency/CurrencyVerisiumMetal1',
                                                   'source': 'https://vaal.tools/items/stackable_currency_verisium/',
                                                   'build': '1.0.1'},
                                                  {'id': 5199,
                                                   'qty': 1,
                                                   'name': "Vorana's Crest of the Scythe",
                                                   'sha256': '6b47847224ec5a89bfdd67ac4831edaa0e50d2cfb8b07b81d4fd93aaf8fd637a',
                                                   'metadata_id': 'Metadata/Items/Currency/CurrencyVerisiumMetalUnique2',
                                                   'source': 'https://vaal.tools/items/stackable_currency_vorana_s_crest_of_the_scythe/',
                                                   'build': '1.0.1'}]},
 'unique:viper-s-pledge:regular': {'build': '1.0.1',
                                   'source': 'https://vaal.tools/uniques/viper_s_pledge/',
                                   'source_sha256': '3c7f41118b810a5cfaa85784fa53129c7196dfa8e6d724d08019e54c86f227dd',
                                   'source_name': "Viper's Pledge",
                                   'unique_id': 472,
                                   'craft_id': 544,
                                   'variant': 'runeforged',
                                   'plain_base_id': 2131,
                                   'plain_base_name': 'Bloodletting Dagger',
                                   'plain_metadata_id': 'Metadata/Items/Weapons/OneHandWeapons/Daggers/FourDagger8',
                                   'base_id': 3672,
                                   'base_name': 'Runeforged Bloodletting Dagger',
                                   'metadata_id': 'Metadata/Items/Weapons/OneHandWeapons/Daggers/FourDaggerVerisium8',
                                   'plain_weapon': {'damage_min': 13, 'damage_max': 34, 'crit_chance_raw': 1500},
                                   'weapon': {'damage_min': 20, 'damage_max': 53, 'crit_chance_raw': 1600},
                                   'ingredients': [{'id': 5193,
                                                    'qty': 820,
                                                    'name': 'Verisium',
                                                    'sha256': '412837bac37f4525f07631a9dc92ea2400af146dd16808bd4fd65a534aa0e44e',
                                                    'metadata_id': 'Metadata/Items/Currency/CurrencyVerisiumMetal1',
                                                    'source': 'https://vaal.tools/items/stackable_currency_verisium/',
                                                    'build': '1.0.1'},
                                                   {'id': 5199,
                                                    'qty': 1,
                                                    'name': "Vorana's Crest of the Scythe",
                                                    'sha256': '6b47847224ec5a89bfdd67ac4831edaa0e50d2cfb8b07b81d4fd93aaf8fd637a',
                                                    'metadata_id': 'Metadata/Items/Currency/CurrencyVerisiumMetalUnique2',
                                                    'source': 'https://vaal.tools/items/stackable_currency_vorana_s_crest_of_the_scythe/',
                                                    'build': '1.0.1'}]},
 'unique:winter-s-bite:regular': {'build': '1.0.1',
                                  'source': 'https://vaal.tools/uniques/winter_s_bite/',
                                  'source_sha256': '237422c847e360b08676a7debebf93cd66e3781ba23630cf48442d0d36a11efc',
                                  'source_name': "Winter's Bite",
                                  'unique_id': 471,
                                  'craft_id': 542,
                                  'variant': 'runeforged',
                                  'plain_base_id': 2124,
                                  'plain_base_name': 'Glass Shank',
                                  'plain_metadata_id': 'Metadata/Items/Weapons/OneHandWeapons/Daggers/FourDagger1',
                                  'base_id': 3670,
                                  'base_name': 'Runeforged Glass Shank',
                                  'metadata_id': 'Metadata/Items/Weapons/OneHandWeapons/Daggers/FourDaggerVerisium1',
                                  'plain_weapon': {'damage_min': 4, 'damage_max': 7, 'crit_chance_raw': 1500},
                                  'weapon': {'damage_min': 30, 'damage_max': 56, 'crit_chance_raw': 1500},
                                  'ingredients': [{'id': 5193,
                                                   'qty': 3000,
                                                   'name': 'Verisium',
                                                   'sha256': '412837bac37f4525f07631a9dc92ea2400af146dd16808bd4fd65a534aa0e44e',
                                                   'metadata_id': 'Metadata/Items/Currency/CurrencyVerisiumMetal1',
                                                   'source': 'https://vaal.tools/items/stackable_currency_verisium/',
                                                   'build': '1.0.1'},
                                                  {'id': 5201,
                                                   'qty': 1,
                                                   'name': "Olroth's Crest of the Sun",
                                                   'sha256': 'b538ae9288be2c559cd2226dc5f646755a3cf5318f6cb0287722276f25fa337c',
                                                   'metadata_id': 'Metadata/Items/Currency/CurrencyVerisiumMetalUnique4',
                                                   'source': 'https://vaal.tools/items/stackable_currency_olroth_s_crest_of_the_sun/',
                                                   'build': '1.0.1'}]},
 'unique:ancestral-commander:regular': {'build': '1.0.1',
                                        'source': 'https://vaal.tools/uniques/ancestral_arbalest/',
                                        'source_sha256': 'f56e4246943f0162086b180fedb585e259b04de9c6297fa1803c46c9476aed9c',
                                        'source_name': 'Ancestral Arbalest',
                                        'unique_id': 476,
                                        'craft_id': 532,
                                        'variant': 'runeforged',
                                        'plain_base_id': 2241,
                                        'plain_base_name': 'Piercing Crossbow',
                                        'plain_metadata_id': 'Metadata/Items/Weapons/TwoHandWeapons/Crossbows/FourCrossbow10',
                                        'base_id': 3628,
                                        'base_name': 'Runeforged Piercing Crossbow',
                                        'metadata_id': 'Metadata/Items/Weapons/TwoHandWeapons/Crossbows/FourCrossbowVerisium10',
                                        'plain_weapon': {'damage_min': 17, 'damage_max': 78, 'crit_chance_raw': 850},
                                        'weapon': {'damage_min': 27, 'damage_max': 129, 'crit_chance_raw': 1200},
                                        'ingredients': [{'id': 5194,
                                                         'qty': 15,
                                                         'name': 'Exceptional Verisium',
                                                         'sha256': '74dfdf7e9a6d17e4ca341331b3269aa114f98a93aff8ebec539ae5ae8d35d0b2',
                                                         'metadata_id': 'Metadata/Items/Currency/CurrencyVerisiumMetal2',
                                                         'source': 'https://vaal.tools/items/stackable_currency_exceptional_verisium/',
                                                         'build': '1.0.1'},
                                                        {'id': 5200,
                                                         'qty': 1,
                                                         'name': "Uhtred's Crest of the Chalice",
                                                         'sha256': '1bf24009e7a856606933662849bd88957dfcf1eb786700161ad90562c96ac8ea',
                                                         'metadata_id': 'Metadata/Items/Currency/CurrencyVerisiumMetalUnique3',
                                                         'source': 'https://vaal.tools/items/stackable_currency_uhtred_s_crest_of_the_chalice/',
                                                         'build': '1.0.1'}]}}

def require(ok, message):
    if not ok:
        raise ValueError(message)


def _unique_pairs(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, 'Duplicate 1.0.1 item-note key: ' + key)
        result[key] = value
    return result


def load_patch_101(source):
    packages = {}
    for category in PACKAGES:
        path = Path(source) / 'data' / f'item-patch-101-{category}.json'
        require(not path.is_symlink(), 'Linked 1.0.1 item notes: ' + category)
        if path.is_file():
            packages[category] = json.loads(path.read_text(encoding='utf-8'), object_pairs_hook=_unique_pairs)
    return packages


def _text(value, limit):
    return type(value) is str and bool(value.strip()) and len(value) <= limit and not any(c in value for c in '\r\n\x00')


def compile_patch_101(doc, packages, slot_confirmations=None):
    require(type(packages) is dict and set(packages) <= set(PACKAGES), 'Invalid 1.0.1 item-note packages')
    result = {}
    for category, package in packages.items():
        require(type(package) is dict and set(package) == {'schema', 'version', 'source', 'items'}
                and type(package['schema']) is int and package['schema'] == 1
                and package['version'] == '1.0.1' and package['source'] == SOURCE_URL
                and type(package['items']) is dict and package['items'], 'Invalid official 1.0.1 item-note package: ' + category)
        for key, row in package['items'].items():
            item = doc['items'].get(key)
            confirmed = (slot_confirmations or {}).get(key)
            # Use the existing validated canonical slot projection, never a slot from the new note.
            if item and confirmed:
                item = {**item, 'slot': confirmed['current']}
            require(item and key not in result and type(row) is dict
                    and set(row) in (set(IDENTITY) | {'summary', 'notes'}, set(IDENTITY) | {'summary', 'notes', 'scope'},
                                 set(IDENTITY) | {'summary', 'notes', 'scope', 'observed_upgrade_base'},
                                 set(IDENTITY) | {'summary', 'notes', 'scope', 'observed_runeforged_weapon'})
                    and all(row[k] == item.get(k) for k in IDENTITY), 'Wrong exact 1.0.1 item-note identity: ' + key)
            require((category == 'named' and item['kind'] in ('unique', 'coin') or
                     category == 'ordinary' and item['kind'] in ('base', 'currency', 'crafting', 'socketable'))
                    and item['variant'] != 'legacy'
                    and not item.get('renamed_to') and not item.get('withdrawn_filter_notice')
                    and not item.get('historical_accessory_only') and not item.get('historical_socketable_only')
                    and not item.get('historical_consumable_only')
                    and not any(n.get('type') == 'removed' for n in item.get('filter_notices', [])),
                    'Non-current or wrong-category 1.0.1 item-note identity: ' + key)
            require(_text(row['summary'], 400) and ('scope' not in row or _text(row['scope'], 800))
                    and type(row['notes']) is list and 1 <= len(row['notes']) <= 80,
                    'Invalid 1.0.1 item-note copy: ' + key)
            if 'observed_upgrade_base' in row:
                require(category=='named' and key in OBSERVED_UPGRADE_BASE_101
                        and row['observed_upgrade_base']==OBSERVED_UPGRADE_BASE_101[key],
                        'Wrong exact 1.0.1 Runemastered base observation: '+key)
            if 'observed_runeforged_weapon' in row:
                require(category=='named' and item['kind']=='unique' and item['variant']=='regular'
                        and key in OBSERVED_RUNEFORGED_WEAPON_101
                        and json.dumps(row['observed_runeforged_weapon'],sort_keys=True)==json.dumps(OBSERVED_RUNEFORGED_WEAPON_101[key],sort_keys=True),
                        'Wrong exact 1.0.1 Runeforged named weapon observation: '+key)
            for note in row['notes']:
                require(type(note) is dict and set(note) == {'text', 'anchor'}
                        and _text(note['text'], 1200) and _text(note['anchor'], 300),
                        'Invalid 1.0.1 item-note line: ' + key)
            result[key] = {'version': '1.0.1', 'source': SOURCE_URL, **row}
    return result
