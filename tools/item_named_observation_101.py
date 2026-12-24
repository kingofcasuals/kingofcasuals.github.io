"""Selected 1.0.1 named item facts corroborated by two current community sources.
Not a client-tested tooltip, source record promotion or availability assertion.
"""
from copy import deepcopy
import hashlib,json

SOURCE_101 = 'https://pathofexile2.com/community/post/24252'
OBSERVED_NAMED_101 = {'unique:goldshaper:regular': {'name': 'Goldshaper',
                               'slot': 'One Hand Mace',
                               'base': 'Construct Hammer',
                               'requirements': {'level': 36, 'str': 65},
                               'db': {'url': 'https://poe2db.tw/us/Goldshaper',
                                      'sha256': 'eaa9fd08e1634e0b6a419639b1901b53bb354ee57fd96e7489f8586d9df7197d'},
                               'nexus': {'url': 'https://exilenexus.com/poe2/uniques/goldshaper',
                                         'sha256': 'b4293b130b6dd58fcbc165a297bc2f8e03db889a07758f60a39628ec20a0b4c6'},
                               'lines': ['25% chance for Slam Skills to create Jagged Ground.',
                                         '125–150% increased Physical Damage.',
                                         'Attacks gain 10–20% of Damage as Extra Physical Damage.',
                                         'Attacks gain 10–20% of Damage as Extra Fire Damage.',
                                         '+300 Armour.',
                                         '+30–40% Fire Resistance.',
                                         '40–50% increased Stun Buildup.',
                                         'Inflicts Molten Gold on Hit if you Heavy Stunned a target in the past 10 '
                                         'seconds.',
                                         'Unaffected by Ignite.'],
                               'plain': 'Heavy Stun first, then hit within 10 seconds to apply Molten Gold.',
                               'version': '1.0.1',
                               'kind': 'unique',
                               'variant': 'regular',
                               'observed_date': '2026-12-24'},
 'unique:gatecrasher:regular': {'name': 'Gatecrasher',
                                'slot': 'Crossbow',
                                'base': 'Sturdy Crossbow',
                                'requirements': {'level': 10, 'str': 13, 'dex': 13},
                                'db': {'url': 'https://poe2db.tw/us/Gatecrasher',
                                       'sha256': '1f98c0855d06f44dba6adeb63009adbb0f8ee1f990fe2321d92ba738dedb3be6'},
                                'nexus': {'url': 'https://exilenexus.com/poe2/uniques/gatecrasher',
                                          'sha256': '6dba7e7975da4ee34ae3fd6767d4e3411dab3d5b8d263f38785e1733a50e72d4'},
                                'lines': ['Grants Kinetic Overload.',
                                          'Adds 1 to 41–52 Physical Damage.',
                                          '7–14% increased Reload speed.',
                                          # Vaal Tools v1.0.1 #504 regular and Exile Nexus show 1–3;
                                          # PoE2DB Gatecrasher Unique AdditionalAmmo stat confirms 1–3.
                                          'Loads 1–3 additional bolts.',
                                          '+25% Block chance.',
                                          'Physical Damage from Hits also contributes to Shock Chance.'],
                                'plain': 'Physical hits can contribute to Shock Chance. The granted skill level is '
                                         'unconfirmed.',
                                'raw_identity': {'url': 'https://vaal.tools/uniques/gatecrasher/',
                                                 'sha256': '8081010882bdd4c47b7afce240afcc0b17e0a5f45bb62a5a9dbb983373a1e762',
                                                 'snapshot': '320dfed2fa05',
                                                 'unique_id': 504,
                                                 'base_id': 2234},
                                'version': '1.0.1',
                                'kind': 'unique',
                                'variant': 'regular',
                                'observed_date': '2026-12-24'},
 'unique:zalatl-s-ire:regular': {'name': "Zalatl's Ire",
                                 'slot': 'Talisman',
                                 'base': 'Condemned Talisman',
                                 'requirements': {'level': 61, 'str': 69, 'int': 49},
                                 'db': {'url': 'https://poe2db.tw/us/Zalatls_Ire',
                                        'sha256': '9c3ece6e0a1908c4cc39a2bea011e8ff6dac40b8812f5ebf8cfa183336f8ebff'},
                                 'nexus': {'url': 'https://exilenexus.com/poe2/uniques/zalatls-ire',
                                           'sha256': '122ee7dd736a268fb6463fc20b79a7e2b14b8470a35c552d70bb95fd1fffe8ba'},
                                 'lines': ['Grants Stormhunt.',
                                           '10–20% increased effect of Mark Skills.',
                                           'Adds 1–7 to 931–1117 Lightning Damage.',
                                           '11–18% increased Attack Speed.',
                                           'Lightning damage from Hits contributes to Electrocution Buildup.',
                                           'Skills treat Electrocuted targets as though Frozen.',
                                           'Can consume Electrocution from targets as though it was Freeze.',
                                           '100% of Damage with Werewolf and Ice Fragment Skills converted to '
                                           'Lightning.'],
                                 'plain': 'This lets your skills use Electrocution like Freeze. The conversion affects '
                                          'Werewolf and Ice Fragment skills; the granted skill level is unconfirmed.',
                                 'raw_identity': {'url': 'https://vaal.tools/uniques/zalatl_s_ire/',
                                                  'sha256': '09b5b48af21a6c759a1b12d401e0cbafb682fb26f214f6c5d4a91114396ba6b1',
                                                  'snapshot': '320dfed2fa05',
                                                  'unique_id': 493},
                                 'version': '1.0.1',
                                 'kind': 'unique',
                                 'variant': 'regular',
                                 'observed_date': '2026-12-24'},
 'unique:caged-mammoth:regular': {'name': 'Caged Mammoth',
                                  'slot': 'Gloves',
                                  'base': 'Titan Mitts',
                                  'requirements': {'level': 54, 'str': 67},
                                  'db': {'url': 'https://poe2db.tw/us/Caged_Mammoth',
                                         'sha256': 'b2c48a88a6fcf3664e7e676da0ab93a3f71cb9955060c6c6523cea24b9a9cc06'},
                                  'nexus': {'url': 'https://exilenexus.com/poe2/uniques/caged-mammoth',
                                            'sha256': '4ac0a03db57f16025a44c7d1e57d7bab7a2af5bd382a64a7cd833d227331eb1a'},
                                  'lines': ['80–110% increased Armour.',
                                            'Adds 10 to 15 Physical Damage to Attacks.',
                                            'Slam Aftershocks have a 10–20% chance to create Jagged Ground.',
                                            '20–30% increased Glory generation.',
                                            'Melee Skills have 25–75% reduced Detonation Time.',
                                            '10% Surpassing chance for Slam Skills you use yourself to cause an '
                                            'Aftershock.'],
                                  'plain': 'These are the regular Titan Mitts modifiers.',
                                  'raw_identity': {'url': 'https://vaal.tools/uniques/caged_mammoth_10041/',
                                                   'sha256': '5d86ee88337af641b6a4fbcad30c0de6a7549d28e3f0d6c9d5c151521c996275',
                                                   'snapshot': '320dfed2fa05',
                                                   'unique_id': 10041,
                                                   'base_id': 2449,
                                                   'base_armour': 137,
                                                   'corroborating_raw_url': 'https://vaal.tools/uniques/caged_mammoth_517/',
                                                   'corroborating_raw_sha256': '06d22b505942968af733f65cf560309346fd384760df08da9bdf7ae22a26cea2'},
                                  'transformed': {'condition': 'Martial Artist · Way of the Stonefist',
                                                  'passive_id': 39595,
                                                  'passive_source': 'https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json',
                                                  'lines': ['15–20% more Global Evasion Rating and Energy Shield.',
                                                            'Attacks gain 10–20% of Damage as Extra Physical Damage.',
                                                            'Gain 3–5 Rage on Melee Hit.',
                                                            '50% less Rage effect.',
                                                            'Gain 15–25 Glory on reaching maximum Rage.',
                                                            'Lose all Rage on reaching maximum Rage.']},
                                  'version': '1.0.1',
                                  'kind': 'unique',
                                  'variant': 'regular',
                                  'observed_date': '2026-12-24'}}
BASE_WEAPONS_101 = {'unique:gatecrasher:regular': {'unique_id': 504, 'base_id': 2234, 'metadata': 'Metadata/Items/Weapons/TwoHandWeapons/Crossbows/FourCrossbow3', 'physical': [11, 25], 'attack_time_ms': 690, 'critical_hundredths': 500, 'reload_time_ms': 750, 'raw_sha256': '9d26d365d7caf13ac3d5fd8e6ba7510241eaed84d4a3643d8f3f2eef106f0dad', 'db_sha256': 'f3be0669b5dba33c1bb1c2c1e1f4d94e8aebcb249e3ae00d6d1c1e951ff92edc', 'source': 'https://vaal.tools/uniques/gatecrasher/', 'corroboration': 'https://poe2db.tw/us/Gatecrasher', 'source_scope': '1.0.1 exact named raw weapon_type, regular base only'}, 'unique:zalatl-s-ire:regular': {'unique_id': 493, 'base_id': 2295, 'metadata': 'Metadata/Items/Weapons/TwoHandWeapons/Talismans/Talisman13', 'physical': [63, 106], 'attack_time_ms': 870, 'critical_hundredths': 900, 'weapon_range_dm': 12, 'raw_sha256': 'c13894a1a30396fb7ca39759b4798e45ef153a906b337100c1d0a0e422dc026a', 'db_sha256': 'a412eecf05371bfd0ad6f021b14014ad6586cd3b34158b8577f3c4147a8ac50d', 'source': 'https://vaal.tools/uniques/zalatl_s_ire/', 'corroboration': 'https://poe2db.tw/us/Zalatls_Ire', 'source_scope': '1.0.1 exact named raw weapon_type, regular base only'}}
OBSERVED_NAMED_101['unique:goldshaper:regular']['raw_identity'] = {'unique_id': 10042, 'base_id': 2072, 'version': '1.0.1', 'named_req_level': 36, 'base_req_level': 0, 'base_req_str': 65, 'base_drop_level': 36, 'metadata': 'Metadata/Items/Weapons/OneHandWeapons/OneHandMaces/FourOneHandMace8', 'url': 'https://vaal.tools/uniques/goldshaper/', 'sha256': '6dd35dfb5cb7c0f09a78af66e64f664f1e33d9766c253f43b829b7d6fcf5d847', 'bundle_sha256': '768fe38667c16ec49a4aa3d6903e93f0c67e06abdd77cece69a2e681d973f6d2'}
BASE_WEAPONS_101['unique:goldshaper:regular'] = {'unique_id': 10042, 'base_id': 2072, 'metadata': 'Metadata/Items/Weapons/OneHandWeapons/OneHandMaces/FourOneHandMace8', 'physical': [37, 45], 'attack_time_ms': 769, 'critical_hundredths': 500, 'weapon_range_dm': 13, 'raw_sha256': '6dd35dfb5cb7c0f09a78af66e64f664f1e33d9766c253f43b829b7d6fcf5d847', 'db_sha256': '84daf7c035e84b2225d1aacf496c24fe68da3852ed00b79efce2aa270fce4db4', 'source': 'https://vaal.tools/uniques/goldshaper/', 'corroboration': 'https://poe2db.tw/us/Goldshaper', 'source_scope': '1.0.1 exact named raw weapon_type, regular base only', 'base_corroboration': 'https://poe2db.tw/us/Construct_Hammer', 'base_corroboration_sha256': 'b10b2d78107f1277ae7c8fdb6e404669e6ac51a56416ac48b06b0d7cc182a959', 'nexus_corroboration': 'https://exilenexus.com/poe2/uniques/goldshaper', 'nexus_corroboration_sha256': 'a8d6a2984c8f5658a4d4bfc0def2f765651e9d176dcab40729d20105e2213054'}
# Exact regular named grant and versioned skill identity; no obtainable level claim.
OBSERVED_NAMED_101['unique:zalatl-s-ire:regular']['stormhunt_101'] = {'unique_id': 493, 'base_id': 2295, 'version': '1.0.1', 'skill': 'Stormhunt', 'gem_id': 419, 'skill_base_id': 4044, 'granted_effect_id': 372, 'active_skill_id': 764, 'source': 'https://vaal.tools/skills/stormhunt/', 'corroboration': 'https://poe2db.tw/us/Stormhunt'}
for key, witness in BASE_WEAPONS_101.items():
    OBSERVED_NAMED_101[key]['base_weapon_101'] = deepcopy(witness)
PREDECESSORS = {'unique:caged-mammoth:regular': '5b0275c7ac7081a3441ebebdc2a4a84aaccd91a7b1cce2d4fc755e0fdaf16434',
 'unique:gatecrasher:regular': '50d07468a1815d132163e9854bce27a5b81271abfe87bbdf32663eafdf8b07fe',
 'unique:goldshaper:regular': 'ae28ff2cdfd2883d10184765a601a4f34c275b559fcbf2dee8dcd83172e297e7',
 'unique:zalatl-s-ire:regular': 'f3571133625688ee67ec6295df16c2b0071f9f893d880e605e9fb7ddbe498312'}
DROP_ANCHORS = {'unique:gatecrasher:regular': 'Enabled the Unique Crossbow Gatecrasher to '
                               'drop.',
 'unique:zalatl-s-ire:regular': "Enabled the Unique Talisman Zalatl's Ire to "
                                'drop.'}

def _digest(x):
    return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()

def selected_named_observation_101(key,record,sources,delta=None):
    obs=OBSERVED_NAMED_101.get(key)
    if obs is None:
        return None
    if not (all(record.get(k)==obs[k] for k in ('name','kind','slot','variant'))
            and record.get('item_card_reference')==obs['db']['url']
            and record.get('item_coverage')=='partial'
            and record.get('change_evidence')=='documented_change'
            and not any(record.get(k) for k in ('identity_evidence','aliases','historical_accessory_only','renamed_to','withdrawn_filter_notice'))
            and _digest([record,sources])==PREDECESSORS[key]):
        raise ValueError('Wrong exact 1.0.1 named observation predecessor: '+key)
    if key in DROP_ANCHORS:
        if not (delta and delta.get('version')=='1.0.1' and delta.get('source')==SOURCE_101
                and all(delta.get(k)==record.get(k) for k in ('name','kind','slot','variant'))
                and delta.get('summary')=='Drop enabled in 1.0.1.'
                and delta.get('notes')==[{'anchor':DROP_ANCHORS[key],'text':'Can now drop in 1.0.1. Exact drop location is unconfirmed.'}]):
            raise ValueError('Wrong exact 1.0.1 named drop anchor: '+key)
    elif delta:
        raise ValueError('Unexpected overlay on 1.0.1 named seed: '+key)
    return deepcopy(obs)
