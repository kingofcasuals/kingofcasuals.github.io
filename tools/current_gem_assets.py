"""Exact derived current-only numeric gem assets; never raw source or historical aliases."""
from collections import Counter
import hashlib
import json
import math
import re

from steam_gems import load_steam_gems
from client_numeric_assets import steam_records

VERSION = '1.0.1.2.3'
COMMIT = '2f27d8a1646f35eb5160a4469fecce9e4214fd35'
DIRECTORY = 'data/current-gems'
V2_MANIFEST_SHA = '0cbee73e4249bd2d7510505000bdf31f2021248f7629217383e1dc5e8662edf3'
V2_MANIFEST_BYTES = 102446
MANIFEST_SHA = 'a4b4440290ace4b7ce611784837dfdf07d5f9a579c678d8c04cd6e3fd125ef6a'
MANIFEST_BYTES = 102589
MANIFEST_NAME = f'manifest.{MANIFEST_SHA}.json'
V2_PHASE_B_PIN = [89560,'503eac8cbabc7ae3a3340bbbd8a2d8d07747c7b207325162b2411335a67db533']
V2_PHASE_A_PIN = [80321,'5d673b9700ca598aabdbb8adb1da797584d50919c3d06998672938869ae76c88']
BINDING_SHA = '7eadaffe382262e8eb34a8d9f739d5af75e1fd859b72c2f3761e430ec2911ada'
BINDING_BYTES = 89560
PHASE_A_BINDING_PIN = [80321,'79b30862cf89e0d998f52af9d51b88f39a995fde99e79b2b37e1fa8ad7775959']
PHASE_B_DELTA_PIN = [9241,'40f5e8054289479759e4b7e8cef9224931878cf3769d7b309e43e13de9eb07e9']
# Source-only reviewed finite owner witnesses. No name-only or broad section exceptions.
PHASE_B_PRIORITY = {
    'cs101-advancing-storm': ('73b7bd704550eb39e1795d423f387717edb16dad7c6e2905813d3b7a3521d77b', 4, 100),
    'cs101-chaotic-freeze': ('71d0d33a11916b0205072221c1d72150aace8d2a9fdd2a5d2fcd6c53243f95df', 3, 100),
    'cs101-concussive-spells': ('8290799468357eda97e0795a03c237bd0224d1b40582536d1e746bef6db35abc', 4, 100),
    'cs101-culling-strike-i': ('667af0253964cca64091a925daf40bf9f1469e02074dd4b6477499ddf62046dd', 4, 100),
    'cs101-defy-i': ('9914ac3e6f3ed62906ee5876db4cd5ed38f343a13c3966e7fdea67885a3d812c', 2, 100),
    'cs101-defy-ii': ('4e5c7a25d1d0e5174383a214051bef110b1748bf26e0fe830cf2633b5de70d3f', 5, 100),
    'cs101-elemental-confluence': ('cd8bc777a7f6f69729dd6091e5588adf638ba19b28839baeb8a64f6c4a5e23f5', 5, 120),
    'cs101-lifetap': ('a6c03e1e50b1fc188f3e7f94a3440eeee0636c999a4d90faeb4dcecb84af7930', 2, 100),
    'cs101-long-fuse-i': ('89f79680e3711cb9df129a952bb93bec2a901b2a2fc4da9f985dc31f7cf1b744', 4, 100),
    'cs101-long-fuse-ii': ('8b5304afede1be10380748ab0129cb424719259fa0d32deaa232af35a3ea0213', 5, 100),
    'cs101-maim': ('c6bee766afeb9c3754d8d32e2b0441083655c7f175bb8fb6e5f3e7037b24633a', 2, 100),
    'cs101-neural-overload': ('b7994ad8d5e1677c862b0fee4a7c95f72e572c43548cc88e28d4c4311fa2bbc2', 3, 100),
    'cs101-nova-projectiles': ('adad9663e8e6e7e8bbd92654d8abd3b4a9e300d7457095fe4bb21843527572ec', 2, 100),
    'cs101-opening-move': ('434bb7ef3626e262006373c7090599a272a44dd27b5df949ffb1b677deb68efa', 1, 100),
    'cs101-pin': ('20987658d49c800a56a630b0d57b4a73d7fa40abceed56e5b9eb35c3a23ef7e2', 1, 100),
    'p101-index-sup-multitrap': ('2b83ac883a35959e4d44273654ead75106917f6aa88376e64fa1eb85381df236', 4, 150),
    'p101-sup-new-scattered-fragments': ('18ab520bfe70bbd79b617c5ca5d7a4c105592b358aee895b62207bed6cfe3e3d', 5, 100),
    'p101-sup-new-toxic-residue': ('7757400903a7c48788638315640416febe67ccbb4cff5d7c16b268ccf13b16b5', 3, 120),
}
PHASE_B_COMPAT = {
    'p100-rev1210-ravenous-swarm': ('Spirit', 450),
    'p100-sk-11': ('Spirit', 375),
    'p100-sk-12': ('Spirit', 430),
    'p100-sk-17-overwhelming-presence': ('Spirit', 432),
    'p100-sk-alchemist-s-boon': ('Spirit', 433),
    'p100-sk-arctic-armour': ('Spirit', 62),
    'p100-sk-barkskin': ('Spirit', 559),
    'p100-sk-hand-of-chayula': ('Skill', 409),
    'p100-sk-new': ('Spirit', 377),
    'p100-sk-new-cloak-of-darkness': ('Spirit', 776),
    'p100-sk-new-grim-bargain': ('Spirit', 775),
    'p100-sk-new-jagged-edge': ('Spirit', 783),
    'p100-sk-new-scrap-collector': ('Spirit', 774),
    'p100-sk-new-seething-metal': ('Spirit', 671),
    'p100-sk-new-spirits-of-solerai': ('Spirit', 848),
    'p100-sk-pounce': ('Skill', 267),
    'p100-sk-trail-of-caltrops': ('Spirit', 9210),
    'sg-03786c57c9749315': ('Spirit', 381),
    'sg-15a522fc3f313b63': ('Spirit', 8912),
    'sg-1e03347cf7f7b5d4': ('Spirit', 457),
    'sg-20981ca08dc213bc': ('Spirit', 436),
    'sg-3ac3fa243d120c26': ('Spirit', 247),
    'sg-4101f63e15f02313': ('Spirit', 449),
    'sg-4b67b65fce13061c': ('Spirit', 536),
    'sg-4f581206453e88dd': ('Spirit', 519),
    'sg-5a45db264b0e9df0': ('Spirit', 445),
    'sg-71818c45b7ae734d': ('Spirit', 444),
    'sg-71fba5b21d76ac2e': ('Spirit', 314),
    'sg-7efe8662a80f2fc6': ('Spirit', 389),
    'sg-917b46be8f9b3936': ('Spirit', 437),
    'sg-972fa6bb432b1b81': ('Spirit', 418),
    'sg-97324b99d210d709': ('Spirit', 312),
    'sg-9bf0be640ca4f3ca': ('Spirit', 9190),
    'sg-a771fcd7659a3c84': ('Spirit', 8992),
    'sg-b8a653810b5b2fac': ('Spirit', 81),
    'sg-bbaf3d25a13b6822': ('Spirit', 431),
    'sg-d7c4bf4ddf71e7c6': ('Spirit', 526),
    'sg-dd45cf8df5590b80': ('Spirit', 382),
    'sg-e1d4333fab57ecaf': ('Spirit', 537),
    'sg-e35fcf4961ef6e13': ('Spirit', 80),
    'sg-f2d85d71f3c4e813': ('Spirit', 419),
    'sg-f53374d67ffd0a56': ('Spirit', 417),
}
PHASE_B_OWNERS = set(PHASE_B_PRIORITY) | set(PHASE_B_COMPAT)
BINDING_NAME = 'bindings.json'
SOURCE = {'repository':'repoe-fork/poe2','commit':COMMIT,'version':VERSION,'exported_version':VERSION,
          'files':{'skills.json':{'bytes':37002721,'sha256':'241f31502ad6dafe0ad89af1466228b24402d18e359e5dbbbcd2b9d62ecd3024','git_blob':'e96725e7466afb645f40d1eb4d4871f863585cc5'},
                   'skill_gems.json':{'bytes':1760924,'sha256':'7b4cc439dc5a1fe19165ce18343fbd349bca0fdab1734f264adb3c7d59b1da23','git_blob':'b60c47207689f7e2c6ffa1ef618bf5c92b7a0247'}}}
V2_SHARDS = {
  "0.4fbb1cac3757a63f2d803efed6040258cf00dc264b4fe97babfee2f667a3ef4f.json": [
    23047,
    "4fbb1cac3757a63f2d803efed6040258cf00dc264b4fe97babfee2f667a3ef4f"
  ],
  "1.4948d40b46934407f8ce7e1b2739bed8a4030007d90d1ad985c43214e1122d4d.json": [
    29825,
    "4948d40b46934407f8ce7e1b2739bed8a4030007d90d1ad985c43214e1122d4d"
  ],
  "2.59561e0828bc3695d449cd63d94f3c404ef7adc7d85d6e46ad6d4b134f3722f7.json": [
    25442,
    "59561e0828bc3695d449cd63d94f3c404ef7adc7d85d6e46ad6d4b134f3722f7"
  ],
  "3.e75a15424a5bc1ae16b21636720a661a5165b74cfdd7ae3399c81046ae4067dc.json": [
    22411,
    "e75a15424a5bc1ae16b21636720a661a5165b74cfdd7ae3399c81046ae4067dc"
  ],
  "4.9e0092ed5ba1847ed3f2c5845d66bae9cd1c1434905d0aba74f1975a366f81f0.json": [
    32546,
    "9e0092ed5ba1847ed3f2c5845d66bae9cd1c1434905d0aba74f1975a366f81f0"
  ],
  "5.a84e69b068ed137f45d22757d60b0d467121bf6139f64a1a8fa87695a9598406.json": [
    28729,
    "a84e69b068ed137f45d22757d60b0d467121bf6139f64a1a8fa87695a9598406"
  ],
  "6.00ae01938b6fb7eb04c703b27823298bb34a7918c49769f27f2eb64828f12123.json": [
    19404,
    "00ae01938b6fb7eb04c703b27823298bb34a7918c49769f27f2eb64828f12123"
  ],
  "7.92df17a25dff58cac203d1b01f07dfb879207ac682a6dbe1a6807ae928e37ff2.json": [
    26520,
    "92df17a25dff58cac203d1b01f07dfb879207ac682a6dbe1a6807ae928e37ff2"
  ],
  "8.46371085f28fd67f4f6f1fd534c2f8d6b121d080b0ce5d69438f3a2d15440e60.json": [
    28479,
    "46371085f28fd67f4f6f1fd534c2f8d6b121d080b0ce5d69438f3a2d15440e60"
  ],
  "9.9db93e9b7c8dc169a5548c344d2a5b747f2c4fbfa237a4cf1a84de61f20af913.json": [
    30929,
    "9db93e9b7c8dc169a5548c344d2a5b747f2c4fbfa237a4cf1a84de61f20af913"
  ],
  "a.2358bd97d35a303335a6d97b427136551cf908a87dab96a1704b0533c6d3a8a4.json": [
    18636,
    "2358bd97d35a303335a6d97b427136551cf908a87dab96a1704b0533c6d3a8a4"
  ],
  "b.bba6678b634996ca58fed2fc369220c2f92121678a4d34e1aa0433307b466338.json": [
    25280,
    "bba6678b634996ca58fed2fc369220c2f92121678a4d34e1aa0433307b466338"
  ],
  "c.a8cef35434580991cfd467b979b91ee634bcf6c865c17e73a4f9148784a95498.json": [
    22361,
    "a8cef35434580991cfd467b979b91ee634bcf6c865c17e73a4f9148784a95498"
  ],
  "d.8ae14308e77ff962ec55717a3a4cbdf2c25f7d522fa59865bd78cd6cc2130984.json": [
    20231,
    "8ae14308e77ff962ec55717a3a4cbdf2c25f7d522fa59865bd78cd6cc2130984"
  ],
  "e.48586981ec94658244da816c53c2d221add44cfd215189f48479de626fc6cdfa.json": [
    25802,
    "48586981ec94658244da816c53c2d221add44cfd215189f48479de626fc6cdfa"
  ],
  "f.3008915bec4ff196d20564e654564b82fc64251f0aeed13a6e63c776dd50205f.json": [
    20113,
    "3008915bec4ff196d20564e654564b82fc64251f0aeed13a6e63c776dd50205f"
  ]
}
SHARDS = {
  "0.4fbb1cac3757a63f2d803efed6040258cf00dc264b4fe97babfee2f667a3ef4f.json": [
    23047,
    "4fbb1cac3757a63f2d803efed6040258cf00dc264b4fe97babfee2f667a3ef4f"
  ],
  "3.e75a15424a5bc1ae16b21636720a661a5165b74cfdd7ae3399c81046ae4067dc.json": [
    22411,
    "e75a15424a5bc1ae16b21636720a661a5165b74cfdd7ae3399c81046ae4067dc"
  ],
  "5.a84e69b068ed137f45d22757d60b0d467121bf6139f64a1a8fa87695a9598406.json": [
    28729,
    "a84e69b068ed137f45d22757d60b0d467121bf6139f64a1a8fa87695a9598406"
  ],
  "6.00ae01938b6fb7eb04c703b27823298bb34a7918c49769f27f2eb64828f12123.json": [
    19404,
    "00ae01938b6fb7eb04c703b27823298bb34a7918c49769f27f2eb64828f12123"
  ],
  "7.92df17a25dff58cac203d1b01f07dfb879207ac682a6dbe1a6807ae928e37ff2.json": [
    26520,
    "92df17a25dff58cac203d1b01f07dfb879207ac682a6dbe1a6807ae928e37ff2"
  ],
  "a.2358bd97d35a303335a6d97b427136551cf908a87dab96a1704b0533c6d3a8a4.json": [
    18636,
    "2358bd97d35a303335a6d97b427136551cf908a87dab96a1704b0533c6d3a8a4"
  ],
  "d.8ae14308e77ff962ec55717a3a4cbdf2c25f7d522fa59865bd78cd6cc2130984.json": [
    20231,
    "8ae14308e77ff962ec55717a3a4cbdf2c25f7d522fa59865bd78cd6cc2130984"
  ],
  "f.3008915bec4ff196d20564e654564b82fc64251f0aeed13a6e63c776dd50205f.json": [
    20113,
    "3008915bec4ff196d20564e654564b82fc64251f0aeed13a6e63c776dd50205f"
  ],
  "1.0d51b794ea35b1d90803184cd68faa2e031fe6b8d0f32791878e3791dee68d3a.json": [
    31416,
    "0d51b794ea35b1d90803184cd68faa2e031fe6b8d0f32791878e3791dee68d3a"
  ],
  "2.7e45d4f39837730ea00434ef00d4f745b1439bc7c368217f169f5f76d2debeba.json": [
    25724,
    "7e45d4f39837730ea00434ef00d4f745b1439bc7c368217f169f5f76d2debeba"
  ],
  "4.2c4d56249d6438ea952362850a2006b06367964fffb9b6390e325ff3cb8c5d4c.json": [
    34521,
    "2c4d56249d6438ea952362850a2006b06367964fffb9b6390e325ff3cb8c5d4c"
  ],
  "8.22b827e677e3301eb58fa0cb8f0fad803e3facfb80190051dac65a077b89fc2e.json": [
    29174,
    "22b827e677e3301eb58fa0cb8f0fad803e3facfb80190051dac65a077b89fc2e"
  ],
  "9.1c37b57bcd992716700f141fbbbca4f4c2d8fd180c0b557f06bb35f4e93f7782.json": [
    32205,
    "1c37b57bcd992716700f141fbbbca4f4c2d8fd180c0b557f06bb35f4e93f7782"
  ],
  "b.42db70e1cc817a690f09438792acedcafcd86f41c0e0f97ae6448cf59fd7835d.json": [
    25814,
    "42db70e1cc817a690f09438792acedcafcd86f41c0e0f97ae6448cf59fd7835d"
  ],
  "c.05f406ba2d7322b662e4c1bd1b32907357c05e7b62289a12f9cf99bb20a374fd.json": [
    22638,
    "05f406ba2d7322b662e4c1bd1b32907357c05e7b62289a12f9cf99bb20a374fd"
  ],
  "e.01363328e394be4e3ea5cd2e6f8e8c3ed21a2c9ffdcb6c385919c45be08d3573.json": [
    27207,
    "01363328e394be4e3ea5cd2e6f8e8c3ed21a2c9ffdcb6c385919c45be08d3573"
  ]
}
PUBLIC_PINS = {f'{DIRECTORY}/{name}':pin for name,pin in SHARDS.items()}
PUBLIC_PINS[f'{DIRECTORY}/{MANIFEST_NAME}'] = [MANIFEST_BYTES, MANIFEST_SHA]
V2_MANIFEST_NAME = f'manifest.{V2_MANIFEST_SHA}.json'
V2_PUBLIC_PINS = {f'{DIRECTORY}/{name}':pin for name,pin in V2_SHARDS.items()}
V2_PUBLIC_PINS[f'{DIRECTORY}/{V2_MANIFEST_NAME}'] = [V2_MANIFEST_BYTES, V2_MANIFEST_SHA]
RETAINED_PUBLIC_PINS = V2_PUBLIC_PINS | PUBLIC_PINS
EXTENSION_LIMIT = 'Exact finite reviewed static effects use their stated recipient, timing, and condition; separate from level rows and effective player stats.'
# Exact approved static field lists and ordinary primary pairs only.
EFFECTS = {
  "rg101-b8f5b742bd8b615a3d5d0353": [
    {
      "grant": "SupportRapidAttacksPlayer",
      "component": "SupportRapidAttacksPlayer",
      "component_label": None,
      "field": "supported_attack_speed_increased",
      "unit": "% increased",
      "scope": "effect-static",
      "fixed": 15,
      "label": "Supported attack speed",
      "condition": None,
      "raw_stat_id": "attack_speed_+%"
    }
  ],
  "rg101-d860a3098a9173141fe7edde": [
    {
      "grant": "SupportFeedingFrenzyPlayer",
      "component": "SupportFeedingFrenzyPlayer",
      "component_label": None,
      "field": "supported_minion_damage_more",
      "unit": "% more",
      "scope": "effect-static",
      "fixed": 30,
      "label": "Damage dealt by minions from supported skills",
      "condition": None,
      "raw_stat_id": "feeding_frenzy_minion_damage_+%_final"
    },
    {
      "grant": "SupportFeedingFrenzyPlayer",
      "component": "SupportFeedingFrenzyPlayer",
      "component_label": None,
      "field": "supported_minion_damage_taken_more",
      "unit": "% more",
      "scope": "effect-static",
      "fixed": 20,
      "label": "Damage taken by minions from supported skills",
      "condition": None,
      "raw_stat_id": "feeding_frenzy_minion_damage_taken_+%_final"
    }
  ],
  "rg101-4c91b594599598a143c76dd3": [
    {
      "grant": "SupportMultishotPlayer",
      "component": "SupportMultishotPlayer",
      "component_label": None,
      "field": "supported_damage_less",
      "unit": "% less",
      "scope": "effect-static",
      "fixed": 35,
      "label": "Supported skill damage",
      "condition": None,
      "raw_stat_id": "support_multiple_damage_+%_final"
    },
    {
      "grant": "SupportMultishotPlayer",
      "component": "SupportMultishotPlayer",
      "component_label": None,
      "field": "supported_skill_speed_less",
      "unit": "% less",
      "scope": "effect-static",
      "fixed": 20,
      "label": "Supported skill speed",
      "condition": None,
      "raw_stat_id": "support_scattershot_skill_speed_+%_final"
    }
  ],
  "rg101-9b8a6ca1443f28eff0df7b30": [
    {
      "grant": "SupportMultishotPlayerTwo",
      "component": "SupportMultishotPlayerTwo",
      "component_label": None,
      "field": "supported_damage_less",
      "unit": "% less",
      "scope": "effect-static",
      "fixed": 25,
      "label": "Supported skill damage",
      "condition": None,
      "raw_stat_id": "support_multiple_damage_+%_final"
    },
    {
      "grant": "SupportMultishotPlayerTwo",
      "component": "SupportMultishotPlayerTwo",
      "component_label": None,
      "field": "supported_skill_speed_less",
      "unit": "% less",
      "scope": "effect-static",
      "fixed": 20,
      "label": "Supported skill speed",
      "condition": None,
      "raw_stat_id": "support_scattershot_skill_speed_+%_final"
    }
  ],
  "rg101-421dc76b5a5903f03b8205e4": [
    {
      "grant": "SupportIncreasedCriticalDamagePlayer",
      "component": "SupportIncreasedCriticalDamagePlayer",
      "component_label": None,
      "field": "supported_critical_damage_bonus_increased",
      "unit": "% increased",
      "scope": "effect-static",
      "fixed": 75,
      "label": "Supported critical damage bonus",
      "condition": None,
      "raw_stat_id": "base_critical_strike_multiplier_+"
    },
    {
      "grant": "SupportIncreasedCriticalDamagePlayer",
      "component": "SupportIncreasedCriticalDamagePlayer",
      "component_label": None,
      "field": "supported_critical_hit_chance_less",
      "unit": "% less",
      "scope": "effect-static",
      "fixed": 20,
      "label": "Supported critical hit chance",
      "condition": None,
      "raw_stat_id": "support_critical_damage_critical_strike_chance_+%_final"
    }
  ],
  "rg101-327d347429c3133c0ac57e95": [
    {
      "grant": "ArcPlayer",
      "component": "ArcPlayer",
      "component_label": None,
      "field": "lightning_infused_damage_more",
      "unit": "% more",
      "scope": "effect-static",
      "fixed": 100,
      "label": "Damage",
      "condition": "When Lightning Infused",
      "raw_stat_id": "arc_damage_+%_final_from_infusion_consumption"
    }
  ],
  "rg101-43c4533b5cf593078c3179d9": [
    {
      "grant": "SparkPlayer",
      "component": "SparkPlayer",
      "component_label": "Base",
      "field": "same_wave_same_target_hit_interval",
      "unit": "seconds",
      "scope": "effect-static",
      "fixed": 1,
      "label": "Minimum interval between hits on the same target",
      "condition": "Projectiles fired at the same time",
      "raw_stat_id": "spark_min_time_between_target_clearing_ms"
    }
  ],
  "rg101-fc8a48d2beda8d0594f12f45": [
    {
      "grant": "LightningRodPlayer",
      "component": "LightningRodPlayer",
      "component_label": None,
      "field": "maximum_arrow_duration",
      "unit": "seconds",
      "scope": "effect-static",
      "fixed": 20,
      "label": "Maximum arrow duration",
      "condition": None,
      "raw_stat_id": "base_skill_effect_duration"
    },
    {
      "grant": "LightningRodPlayer",
      "component": "LightningRodPlayer",
      "component_label": None,
      "field": "maximum_active_arrows",
      "unit": "count",
      "scope": "effect-static",
      "fixed": 10,
      "label": "Maximum active arrows",
      "condition": None,
      "raw_stat_id": "number_of_lightning_rods_allowed"
    },
    {
      "grant": "LightningRodPlayer",
      "component": "LightningRodPlayer",
      "component_label": None,
      "field": "arrow_disappears_after_chains",
      "unit": "count",
      "scope": "effect-static",
      "fixed": 8,
      "label": "Chains to arrow before it disappears",
      "condition": None,
      "raw_stat_id": "lightning_rod_number_of_chains_allowed"
    }
  ],
  "rg101-d8d10e56e43e7c38cc9914f9": [
    {
      "grant": "FrozenLocusPlayer",
      "component": "FrozenLocusPlayer",
      "component_label": "Crystal",
      "field": "ice_crystal_duration",
      "unit": "seconds",
      "scope": "effect-static",
      "fixed": 10,
      "label": "Ice Crystal duration",
      "condition": None,
      "raw_stat_id": "base_skill_effect_duration"
    },
    {
      "grant": "FrozenLocusPlayer",
      "component": "FrozenLocusPlayer",
      "component_label": "Crystal",
      "field": "maximum_ice_crystals",
      "unit": "count",
      "scope": "effect-static",
      "fixed": 1,
      "label": "Maximum Ice Crystals",
      "condition": None,
      "raw_stat_id": "base_number_of_frozen_locus_allowed"
    }
  ]
}
SPELL_PAIRS = {
  "rg101-3f07efcf04099d6f9c2ae35e": [
    "Metadata/Items/Gems/SkillGemBallLightning",
    "BallLightningPlayer",
    "lightning",
    None
  ],
  "rg101-e5bc99958e6aba37a38ae6be": [
    "Metadata/Items/Gems/SkillGemEyeOfWinter",
    "EyeOfWinterPlayer",
    "cold",
    None
  ],
  "rg101-952ce201a2e0697e78f10c69": [
    "Metadata/Items/Gem/SkillGemFireball",
    "FireballPlayer",
    "fire",
    "Projectile"
  ],
  "rg101-090adcfaaddf0c75ab9d7187": [
    "Metadata/Items/Gems/SkillGemLightningConduit",
    "LightningConduitPlayer",
    "lightning",
    None
  ],
  "rg101-c69db2172c0dc2dcbe352b78": [
    "Metadata/Items/Gems/SkillGemFirestorm",
    "FirestormPlayer",
    "fire",
    "Firestorm"
  ]
}
SOURCE_NAMES = set(SHARDS) | {'manifest.json', BINDING_NAME}
MANIFEST_EMPTY = 'const GUIDE_CURRENT_GEM_MANIFEST_ASSET={};'
BINDINGS_EMPTY = 'const GUIDE_CURRENT_GEM_BINDINGS={};'
MANIFEST_DECL = re.compile(r'^const GUIDE_CURRENT_GEM_MANIFEST_ASSET=(\{.*\});$', re.M)
BINDINGS_DECL = re.compile(r'^const GUIDE_CURRENT_GEM_BINDINGS=(\{.*\});$', re.M)
ASSET = re.compile(r'data/current-gems/(?:manifest|[a-f0-9])\.([a-f0-9]{64})\.json')
ID = re.compile(r'rg101-[a-f0-9]{24}')
METADATA = re.compile(r'Metadata/Items/Gems?/(?:SkillGem|SupportGem)[A-Za-z0-9_]+')
GRANT = re.compile(r'[A-Za-z0-9_]+')
KINDS = {'active','spirit','support'}
LABELS = {'Projectile','Beam','Strike','Impact','Explosion','Shot','Arrow','Shockwave','Pulse','Hit'}
FIELDS = {'mana_cost':'Mana','life_cost':'Life','spirit_reservation':'Spirit',
          'support_cost_multiplier':'percent','attack_damage_multiplier':'percent',
          'base_lightning_damage_min':'Lightning damage','base_lightning_damage_max':'Lightning damage'}
HOLDS = {'additional-grant-not-projected','ambiguous-primary-grant','conditional-or-hidden-component-held',
         'galvanic-damage-conflict','no-projected-numeric-field','null-resource-field-held',
         'support-other-resource-held','unsupported-resource-unit','nonordinary-damage-held'}
COLUMNS = ['rg101','metadata','name','kind','primary_grant','has_numbers']
ARC = 'Metadata/Items/Gems/SkillGemArc'
GALVANIC = 'Metadata/Items/Gem/SkillGemShockburstRounds'
def require(ok, msg):
    if not ok: raise ValueError(msg)
def sha(data): return hashlib.sha256(data).hexdigest()
def canonical(obj): return (json.dumps(obj,sort_keys=True,separators=(',',':'),ensure_ascii=False,allow_nan=False)+'\n').encode()
def unique(pairs):
    result={}
    for k,v in pairs:
        require(k not in result,'Duplicate current gem JSON key')
        result[k]=v
    return result
def decode(data):
    obj=json.loads(data,object_pairs_hook=unique,parse_constant=lambda x:require(False,'Nonfinite current gem'))
    require(canonical(obj)==data,'Noncanonical current gem file')
    return obj
def shape(obj,keys):
    return type(obj) is dict and set(obj)==set(keys)
def number(v):
    return type(v) in (int,float) and math.isfinite(v) and 0<=v<=10**9
def bounded_text(v):
    return type(v) is str and 0<len(v.strip())<=200 and all(ord(c)>=32 for c in v)
def key(metadata): return 'rg101-'+sha(metadata.encode())[:24]
def bucket(rid): return sha(rid.encode())[0]
def check_pin(data,pin,limit):
    require(type(data) is bytes and len(data)==pin[0] and len(data)<=limit and sha(data)==pin[1],'Current gem exact byte/digest pin mismatch')
def read_exact(root,rel,pin,limit):
    path=root/rel
    require(path.is_file() and not path.is_symlink() and not path.parent.is_symlink(),'Missing or linked current gem file')
    require(path.stat().st_size==pin[0],'Current gem size mismatch')
    data=path.read_bytes();check_pin(data,pin,limit)
    return data
def validate_v2_record(rid,r):
    require(shape(r,('id','metadata','name','kind','uncut_level','grants','primary_grant','fields','holds')) and
            ID.fullmatch(rid) and rid==r['id'] and METADATA.fullmatch(r['metadata']) and rid==key(r['metadata']) and
            bounded_text(r['name']) and r['name']!='Coming Soon' and r['kind'] in KINDS and
            type(r['uncut_level']) is int and 1<=r['uncut_level']<=20,'Current gem record identity')
    grants=r['grants']
    require(type(grants) is list and 1<=len(grants)<=8 and all(shape(g,('id','kind')) and GRANT.fullmatch(g['id']) and g['kind'] in ('active','support') for g in grants),'Current gem exact grant shape')
    gm={g['id']:g['kind'] for g in grants}
    require(len(gm)==len(grants),'Duplicate current gem grant')
    primary=r['primary_grant']
    require(primary is None or gm.get(primary)==('support' if r['kind']=='support' else 'active'),'Current gem primary identity')
    holds=r['holds'];fields=r['fields']
    require(type(holds) is list and holds==sorted(set(holds)) and set(holds)<=HOLDS and
            ('ambiguous-primary-grant' in holds)==(primary is None) and
            ('additional-grant-not-projected' in holds)==(len(grants)>1) and
            type(fields) is list and len(fields)<=10 and ('no-projected-numeric-field' in holds)==(not fields) and
            (primary is not None or not fields),'Current gem held scope')
    seen=set()
    for f in fields:
        require(type(f) is dict and f.get('field') in FIELDS and f['unit']==FIELDS[f['field']] and f.get('grant')==primary,'Current gem field unit or grant')
        field=f['field'];scope=f['scope'];component=field in ('attack_damage_multiplier','base_lightning_damage_min','base_lightning_damage_max')
        require(scope in (('statset-static','statset-level') if component else ('grant-static','grant-level')),'Current gem explicit scope')
        level=scope.endswith('-level')
        require(set(f)=={'grant','field','unit','scope', 'levels' if level else 'fixed'}|({'component','component_label'} if component else set()),'Current gem exact field shape')
        if component:
            require(r['kind']!='support' and f['component']==primary and (f['component_label'] is None or f['component_label'] in LABELS),'Conditional gem component')
        if field.startswith('base_lightning_damage'):
            require(r['metadata']==ARC and primary=='ArcPlayer' and scope=='statset-level' and f['component_label'] is None,'Arc-only exact base')
        require((field=='support_cost_multiplier')==(r['kind']=='support') and not(field=='attack_damage_multiplier' and r['metadata']==GALVANIC),'Current gem field family/conflict')
        signature=(field,scope)
        require(signature not in seen,'Duplicate current gem field');seen.add(signature)
        if level:
            rows=f['levels']
            require(type(rows) is list and 1<=len(rows)<=20 and all(type(x) is list and len(x)==2 and type(x[0]) is int and 1<=x[0]<=20 and number(x[1]) for x in rows) and all(x[0]<y[0] for x,y in zip(rows,rows[1:])),'Current gem explicit level sequence')
        else: require(number(f['fixed']),'Current gem fixed field')
    if r['metadata']==ARC:
        pair={f['field']:f['levels'] for f in fields if f['field'].startswith('base_lightning_damage_')}
        require(set(pair)=={'base_lightning_damage_min','base_lightning_damage_max'} and len(pair['base_lightning_damage_min'])==20 and len(pair['base_lightning_damage_max'])==20 and all(a[0]==b[0] and a[1]<=b[1] for a,b in zip(pair['base_lightning_damage_min'],pair['base_lightning_damage_max'])),'Arc paired range')

def validate_record(rid,r,legacy=False):
    if legacy:
        return validate_v2_record(rid,r)
    require(type(r) is dict and type(r.get('fields')) is list,'Current gem record fields')
    fields=r['fields']
    expected=EFFECTS.get(rid,[])
    spell=SPELL_PAIRS.get(rid)
    n=len(expected)+(2 if spell else 0)
    require(len(fields)>=n,'Missing finite current gem effects')
    core=fields[:-n] if n else fields
    extras=fields[-n:] if n else []
    # The old V2 validator still checks every original field and hold,
    # even for a record with new static or spell fields.
    validate_v2_record(rid,{**r,'fields':core})
    require(canonical(extras[:len(expected)])==canonical(expected),'Exact reviewed static effects')
    for f in expected:
        require(f['grant']==r['primary_grant']==f['component'],'Exact static effect primary')
    if spell:
        metadata,grant,element,label=spell
        require(r['metadata']==metadata and r['primary_grant']==grant and r['kind']=='active','Exact finite spell identity')
        pairs=extras[len(expected):]
        for f,which in zip(pairs,('min','max')):
            require(shape(f,('grant','component','component_label','field','unit','scope','levels')) and f['grant']==f['component']==grant and f['component_label']==label and f['field']==f'base_{element}_damage_{which}' and f['unit']==f'{element.title()} damage' and f['scope']=='statset-level','Exact finite spell field')
            rows=f['levels'];require(type(rows) is list and len(rows)==20 and all(type(x) is list and len(x)==2 and type(x[0]) is int and type(x[1]) is int and number(x[1]) for x in rows) and [x[0] for x in rows]==list(range(1,21)),'Exact explicit spell levels')
        require(all(a[1]<=b[1] for a,b in zip(pairs[0]['levels'],pairs[1]['levels'])),'Exact spell paired range')

def validate_bundle(payloads,legacy=False):
    pins=V2_PUBLIC_PINS if legacy else PUBLIC_PINS
    manifest_name=V2_MANIFEST_NAME if legacy else MANIFEST_NAME
    require(set(payloads)==set(pins),'Exact current gem public inventory')
    for name,pin in pins.items():check_pin(payloads[name],pin,128*1024 if name.endswith(manifest_name) else 48*1024)
    m=decode(payloads[f'{DIRECTORY}/{manifest_name}'])
    require(shape(m,('schema','source','version','ordinary_engraving_candidates','roster','groups','limits')) and type(m['schema']) is int and m['schema']==1 and m['version']==VERSION and m['source']==SOURCE and m['ordinary_engraving_candidates'] is True and set(m['groups'])==set('0123456789abcdef'),'Current gem manifest identity')
    require(type(m['limits']) is list and len(m['limits'])==(5 if legacy else 6) and all(bounded_text(x) for x in m['limits']) and (legacy or m['limits'][-1]==EXTENSION_LIMIT),'Current gem scope limits')
    records={}
    for b,ref in m['groups'].items():
        require(shape(ref,('sha256','bytes','count')) and type(ref['count']) is int and ref['count']>0 and type(ref['bytes']) is int,'Current gem bucket metadata')
        path=f'{DIRECTORY}/{b}.{ref["sha256"]}.json'
        require(path in payloads and [ref['bytes'],ref['sha256']]==pins[path],'Current gem manifest shard pin')
        d=decode(payloads[path])
        require(shape(d,('schema','version','bucket','records')) and type(d['schema']) is int and d['schema']==1 and d['version']==VERSION and d['bucket']==b and type(d['records']) is dict and len(d['records'])==ref['count'],'Current gem shard identity')
        for rid,r in d['records'].items():
            require(rid not in records and bucket(rid)==b,'Duplicate or wrong-bucket current gem')
            validate_record(rid,r,legacy);records[rid]=r
    require(len(records)==779 and Counter(r['kind'] for r in records.values())=={'active':274,'spirit':17,'support':488} and
            len({r['name'] for r in records.values()})==len({r['metadata'] for r in records.values()})==779 and
            Counter(r['kind'] for r in records.values() if r['fields'])=={'active':241,'spirit':13,'support':488},'Current gem roster count')
    expected=[{k:r[k] for k in ('id','name','kind','uncut_level')}|{'has_numbers':bool(r['fields']),'bucket':bucket(r['id'])} for rid,r in sorted(records.items())]
    require(canonical(m['roster'])==canonical(expected),'Current gem complete exact roster')
    counts=Counter()
    for r in records.values():
        for f in r['fields']:counts[f['field']]+=len(f['levels']) if 'levels' in f else 1
    expected_counts=Counter({'attack_damage_multiplier':1345,'base_lightning_damage_max':20,'base_lightning_damage_min':20,'life_cost':20,'mana_cost':3862,'spirit_reservation':68,'support_cost_multiplier':528})
    if not legacy:
        expected_counts.update(f['field'] for fields in EFFECTS.values() for f in fields)
        for _,_,element,_ in SPELL_PAIRS.values():
            for which in ('min','max'):expected_counts[f'base_{element}_damage_{which}']+=20
        require(sum(expected_counts.values())==6079,'Current gem extended numeric count')
    require(counts==expected_counts,'Current gem exact numeric count')
    return records

def binding_document(bindings,manifest_sha=MANIFEST_SHA):
    return {'schema':1,'version':VERSION,'projection_manifest_sha256':manifest_sha,'source':SOURCE,
            'columns':COLUMNS,'bindings':bindings}
def validate_bindings(bindings,records,ledger,legacy=False):
    # The exact six-tuple owner association is source-reviewed; public reassembly
    # authenticates its canonical document against that immutable receipt.
    require(type(bindings) is dict and (len(bindings)==564 or legacy and len(bindings)==504),'Current gem exact binding count')
    old_only=legacy and len(bindings)==504
    manifest_sha=V2_MANIFEST_SHA if legacy else MANIFEST_SHA
    pin0=V2_PHASE_A_PIN if old_only else V2_PHASE_B_PIN if legacy else [BINDING_BYTES,BINDING_SHA]
    check_pin(canonical(binding_document(bindings,manifest_sha)),pin0,96*1024)
    require(len(PHASE_B_PRIORITY)==18 and len(PHASE_B_COMPAT)==42 and len(PHASE_B_OWNERS)==60,'Current gem finite owner witness count')
    if not old_only:
        check_pin(canonical(binding_document({k:v for k,v in bindings.items() if k not in PHASE_B_OWNERS},manifest_sha)),V2_PHASE_A_PIN if legacy else PHASE_A_BINDING_PIN,96*1024)
        check_pin(canonical({k:bindings[k] for k in PHASE_B_OWNERS}),PHASE_B_DELTA_PIN,16*1024)
    old={r['id']:r for r in ledger['entries']}
    reserved=set(old)|set(ledger.get('entry_aliases',{}))|set(ledger.get('withdrawn_entries',{}))
    blocked=set(ledger.get('entry_aliases',{}))|set(ledger.get('withdrawn_entries',{}))
    seen=set();meta=set();ledger_count=0;sg_count=0;cs_count=0;numeric=0
    for owner,v in bindings.items():
        require(type(v) is list and len(v)==6 and type(v[-1]) is bool and owner not in blocked,'Current gem exact owner tuple')
        rid,metadata,name,kind,primary,has=v;r=records.get(rid)
        require(r is not None and v==[r['id'],r['metadata'],r['name'],r['kind'],r['primary_grant'],bool(r['fields'])] and primary is not None and rid not in seen and metadata not in meta,'Current gem exact unique owner identity')
        seen.add(rid);meta.add(metadata);numeric+=has
        if owner in PHASE_B_PRIORITY:
            require(kind=='support' and has is True,'Current gem finite ordinary support')
            if owner.startswith('cs101-'):
                require(owner not in reserved,'Current support roster collision')
                cs_count+=1
            else:
                e=old[owner]
                require(e['ver']=='1.0.1' and e['cat']=='Support Gems' and e['entity']==name and e['verdict']!='REMOVED' and sha(canonical(e))==PHASE_B_PRIORITY[owner][0],'Current support exact 1.0.1 ledger anchor')
                ledger_count+=1
        elif owner in old:
            e=old[owner]
            require(e['ver']=='1.0.0' and e['cat']==('Support Gems' if kind=='support' else 'Skills') and e['entity']==name and e['verdict']!='REMOVED','Current gem ledger anchor')
            ledger_count+=1
        else:
            require(owner=='sg-'+sha(metadata.encode())[:16] and owner not in reserved,'Current gem exact existing Steam key')
            sg_count+=1
    require((ledger_count,sg_count,cs_count,numeric)==((188,316,0,494) if old_only else (208,341,15,554)),'Current gem bound-owner counts')
    return bindings
def phase_b_priority_source(owner,v,r,ledger,roster_lines,steam):
    # New current-only support identities were independently reviewed against
    # the exact existing authored owner and the pinned current primary grant.
    witness=PHASE_B_PRIORITY[owner]
    require(v[3]=='support' and v[-1] is True and r['uncut_level']==witness[1] and r['fields']==[
        {'grant':v[4],'field':'support_cost_multiplier','unit':'percent','scope':'grant-static','fixed':witness[2]}
    ],'Current support exact projected cost')
    require(v[1] not in steam and not any(s['name']==v[2] for s in steam.values()),'Current support duplicate old Steam identity')
    if owner.startswith('cs101-'):
        require(sum(sha(line.encode())==witness[0] for line in roster_lines)==1,'Current support exact authored roster tuple')
    else:
        e=ledger[owner]
        require(sha(canonical(e))==witness[0],'Current support exact authored patch row')

def phase_b_compat_steam(owner,v,r,s):
    # The older Steam display sections classify persistent and meta skills
    # differently from current raw gem_type. Only these 42 exact identities
    # have independently matched resources. Never equate the old numeric
    # grantedEffect to the current textual primary grant.
    section,old_grant=PHASE_B_COMPAT[owner]
    require(s is not None and s['section']==section and s['grantedEffect']==old_grant and s['name']==v[2],'Current gem exact old section witness')
    expected_kind='active' if section=='Spirit' else 'spirit'
    mapping={'spirit_reservation':'spirit'} if section=='Spirit' else {'mana_cost':'mana','attack_damage_multiplier':'attack'}
    require(v[3]==expected_kind and set(f['field'] for f in r['fields'])==set(mapping) and len(r['fields'])==len(mapping),'Current gem exact primary resource scope')
    for f in r['fields']:
        key=mapping[f['field']]
        prior=[p for p in s['fields'] if p['key']==key]
        require(len(prior)==1,'Current gem old resource must be distinct')
        p=prior[0]
        if 'fixed' in f:
            require(p['axis']=='uniform' and p['value']==f['fixed'],'Current gem old fixed resource mismatch')
        else:
            require(p['axis']=='levels' and all(0<lv<=len(p['values']) and p['values'][lv-1]==val for lv,val in f['levels']),'Current gem old supplied level resource mismatch')

def validate_source_owners(source,bindings,records,ledger):
    steam=load_steam_gems(source,ledger['entries']);public=steam_records(source,ledger)
    by_id={e['id']:e for e in ledger['entries']}
    roster_lines=(source/'guide.js').read_text(encoding='utf-8').split('const CURRENT_SUPPORT_ROSTER_101=Object.freeze([',1)[1].split(']);',1)[0].splitlines()
    for owner,v in bindings.items():
        rid,metadata,name,kind,primary,_=v;r=records[rid];s=steam.get(metadata)
        if owner in PHASE_B_PRIORITY:
            phase_b_priority_source(owner,v,r,by_id,roster_lines,steam)
            continue
        if owner in PHASE_B_COMPAT:
            phase_b_compat_steam(owner,v,r,s)
        else:
            require(s is not None and s['name']==name and {'Skill':'active','Spirit':'spirit','Support':'support'}.get(s.get('section',s.get('kind')))==kind,'Current gem exact Steam metadata and kind')
        if kind=='support':
            require(s.get('grantedEffectId')==primary and type(s.get('tier')) is int and s['tier'] in (0,1,2,3) and s.get('craftingLevel')==r['uncut_level'],'Current gem exact support rank and effect')
        if s['ledgerId']:require(s['ledgerId']==owner,'Current gem exact Steam ledger anchor')
        else:require(owner in public and owner=='sg-'+sha(metadata.encode())[:16] and public[owner]['name']==name and public[owner].get('kind')==('Support' if kind=='support' else None),'Current gem existing Steam route')

def assemble_current_gems(source,ledger):
    folder=source/DIRECTORY
    if not folder.exists():
        require(not folder.is_symlink(),'Linked current gem directory')
        return {},{},{}
    require(folder.is_dir() and not folder.is_symlink() and {p.name for p in folder.iterdir()}==SOURCE_NAMES,'Exact authored current gem directory')
    payloads={path:read_exact(source,f'{DIRECTORY}/manifest.json' if path.endswith(MANIFEST_NAME) else path,pin,128*1024 if path.endswith(MANIFEST_NAME) else 48*1024) for path,pin in PUBLIC_PINS.items()}
    records=validate_bundle(payloads)
    b=decode(read_exact(source,f'{DIRECTORY}/{BINDING_NAME}',[BINDING_BYTES,BINDING_SHA],96*1024))
    require(b==binding_document(b['bindings']),'Current gem binding metadata')
    bindings=validate_bindings(b['bindings'],records,ledger)
    validate_source_owners(source,bindings,records,ledger)
    return {'sha256':MANIFEST_SHA,'bytes':MANIFEST_BYTES},bindings,payloads
def validate_current_gem_output(root,manifest,bindings,ledger):
    legacy=manifest=={'sha256':V2_MANIFEST_SHA,'bytes':V2_MANIFEST_BYTES}
    require(legacy or manifest=={'sha256':MANIFEST_SHA,'bytes':MANIFEST_BYTES},'Current gem exact app manifest pin')
    pins=V2_PUBLIC_PINS if legacy else PUBLIC_PINS
    manifest_name=V2_MANIFEST_NAME if legacy else MANIFEST_NAME
    payloads={path:read_exact(root,path,pin,128*1024 if path.endswith(manifest_name) else 48*1024) for path,pin in pins.items()}
    records=validate_bundle(payloads,legacy);validate_bindings(bindings,records,ledger,legacy)
    return set(payloads)

def selftest(payloads,bindings,ledger):
    """Small mandatory in-memory negative proof with the exact derived bundle."""
    import copy
    records=validate_bundle(payloads)
    rejected=0
    def reject(action):
        nonlocal rejected
        try:action()
        except (ValueError,KeyError,TypeError):rejected+=1
        else:raise ValueError('Current gem negative model accepted')
    first=next(iter(payloads))
    reject(lambda:validate_bundle({k:v for k,v in payloads.items() if k!=first}))
    reject(lambda:validate_bundle({**payloads,first:payloads[first]+b' '}))
    reject(lambda:validate_bundle({**payloads,f'{DIRECTORY}/unexpected.json':b'{}'}))
    reject(lambda:decode(b'{"x":1,"x":2}\n'))
    reject(lambda:decode(b'{"x":NaN}\n'))
    arc=bindings['p100-checked-arc'][0]
    for mode in ('owner','missing','numeric','metadata','primary','duplicate'):
        bad=copy.deepcopy(bindings)
        a=bad['p100-checked-arc']
        if mode=='owner':bad['cs101-arc']=bad.pop('p100-checked-arc')
        elif mode=='missing':bad.pop('p100-checked-arc')
        elif mode=='numeric':a[-1]=False
        elif mode=='metadata':a[1]='Metadata/Items/Gems/SkillGemOther'
        elif mode=='primary':a[4]='WrongPlayer'
        elif mode=='duplicate':bad['p100-checked-arc']=next(v for k,v in bad.items() if k!='p100-checked-arc')
        reject(lambda:validate_bindings(bad,records,ledger))
    for mode in ('wrong-owner','removed-owner','wrong-category','old-alias'):
        bad=copy.deepcopy(ledger);e=next(r for r in bad['entries'] if r['id']=='p100-checked-arc')
        if mode=='wrong-owner':e['entity']='Another Arc'
        elif mode=='removed-owner':e['verdict']='REMOVED'
        elif mode=='wrong-category':e['cat']='Support Gems'
        elif mode=='old-alias':bad.setdefault('entry_aliases',{})['p100-checked-arc']='other'
        reject(lambda:validate_bindings(bindings,records,bad))
    for mode in ('wrong-id','grant-name','wrong-scope','conditional','nan','duplicate','level21','out-of-order','omit-pair'):
        bad=copy.deepcopy(records[arc]);f=bad['fields'][0]
        damage=next(x for x in bad['fields'] if x['field']=='base_lightning_damage_min')
        if mode=='wrong-id':bad['id']='rg101-'+'0'*24
        elif mode=='grant-name':bad['grants'][0]['name']='placeholder'
        elif mode=='wrong-scope':f['scope']='unknown'
        elif mode=='conditional':damage['component']='ArcAlternate'
        elif mode=='nan':f['levels'][0][1]=float('nan')
        elif mode=='duplicate':bad['fields'].append(f)
        elif mode=='level21':f['levels'][-1][0]=21
        elif mode=='out-of-order':f['levels'].reverse()
        elif mode=='omit-pair':bad['fields'].remove(damage)
        reject(lambda:validate_record(arc,bad))
    require(rejected==24,'Current gem original negative model count')
    for mode in ('unbound-cs','wrong-rank','held-meta','duplicate-id','drop-priority','replace-old'):
        bad=copy.deepcopy(bindings)
        if mode=='unbound-cs':bad['cs101-ois-n-s-oath']=bad.pop('cs101-lifetap')
        elif mode=='wrong-rank':bad['cs101-defy-i'],bad['cs101-defy-ii']=bad['cs101-defy-ii'],bad['cs101-defy-i']
        elif mode=='held-meta':bad['p100-sk-8']=bad.pop('p100-sk-pounce')
        elif mode=='duplicate-id':bad['cs101-pin']=bad['cs101-maim']
        elif mode=='drop-priority':bad.pop('p101-sup-new-toxic-residue')
        elif mode=='replace-old':bad['p100-checked-arc']=bad['p100-sk-pounce']
        reject(lambda:validate_bindings(bad,records,ledger))
    for changed in ('delta','ver','cat'):
        bad=copy.deepcopy(ledger);e=next(r for r in bad['entries'] if r['id']=='p101-sup-new-toxic-residue')
        e[changed]='wrong'
        reject(lambda:validate_bindings(bindings,records,bad))
    require(rejected==33,'Current gem expanded negative model count')
    # Exact effect and primary pair shape, not generic signed or secondary stats.
    effect_id=bindings['sg-b8f5b742bd8b615a'][0]
    spell_id=bindings['p100-checked-ball-lightning'][0]
    for mode in ('effect-omit','effect-wrong-sign','effect-wrong-unit','effect-wrong-label','effect-wrong-condition','effect-wrong-grant','effect-extra','spell-omit','spell-wrong-element','spell-secondary','spell-level21','spell-reverse-range','spell-fake-level','spell-unknown-field'):
        rid=effect_id if mode.startswith('effect-') else spell_id
        bad=copy.deepcopy(records[rid]);f=bad['fields'][-1]
        if mode.endswith('omit'):bad['fields'].pop()
        elif mode=='effect-wrong-sign':f['fixed']=-15
        elif mode=='effect-wrong-unit':f['unit']='% more'
        elif mode=='effect-wrong-label':f['label']='Total damage'
        elif mode=='effect-wrong-condition':f['condition']='Infused'
        elif mode=='effect-wrong-grant':f['grant']='SupportRapidAttacksPlayerTwo'
        elif mode=='effect-extra':bad['fields'].append(f.copy())
        elif mode=='spell-wrong-element':f['unit']='Fire damage'
        elif mode=='spell-secondary':f['component']='BallLightningInfusedExplosionPlayer'
        elif mode=='spell-level21':f['levels'].append([21,1])
        elif mode=='spell-reverse-range':f['levels'][0][1]=0
        elif mode=='spell-fake-level':f['levels'][0][0]=True
        elif mode=='spell-unknown-field':f['field']='base_fire_damage_max'
        reject(lambda:validate_record(rid,bad))
    require(rejected==47,'Current gem finite-effect negative model count')
