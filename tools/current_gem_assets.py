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

# Final finite next generation. Prior exact readers above remain unmodified.
NEXT_MANIFEST_SHA = 'a97107b88203d3cd44f4c58a8b58a19ec4b70b1759fb9b440bd477cc71d18780'
NEXT_MANIFEST_BYTES = 102690
NEXT_MANIFEST_NAME = f'manifest.{NEXT_MANIFEST_SHA}.json'
NEXT_BINDING_PIN = json.loads('[91211,"6415df308b76cbb418ceca28a7d6d7784ffbaebc66028a915416ccb0c166b232"]')
NEXT_SHARDS = json.loads('{"0.1fba298fa242bc76cb97b7aee3b8981b40773ffc62956512d0d02b583658c994.json":[23149,"1fba298fa242bc76cb97b7aee3b8981b40773ffc62956512d0d02b583658c994"],"1.03fe6c4903076bea5340cc6be4e1e133861129308335a518d316668209f8cd16.json":[32350,"03fe6c4903076bea5340cc6be4e1e133861129308335a518d316668209f8cd16"],"2.90dac5173a0d80f91e1c5186e83f6b032bd7a2b5898c0dc8a7f8043db3206db5.json":[26100,"90dac5173a0d80f91e1c5186e83f6b032bd7a2b5898c0dc8a7f8043db3206db5"],"3.d045ef23be4dd99c87fdb9b22f968dcea82cd45d8fe087e4fe72f3c25f45ac84.json":[22782,"d045ef23be4dd99c87fdb9b22f968dcea82cd45d8fe087e4fe72f3c25f45ac84"],"4.6b05a36697a8027d5e057f1c0b859096832deb7b3eb2fbf782235df558e72f10.json":[35418,"6b05a36697a8027d5e057f1c0b859096832deb7b3eb2fbf782235df558e72f10"],"5.b98b5fc49a64c73bcdd820a068189403bd485c0d17fb07c472f3410072853b92.json":[29467,"b98b5fc49a64c73bcdd820a068189403bd485c0d17fb07c472f3410072853b92"],"6.5fd9c15d3bf9540645067478fd0dff38193e6a2c5a5618150fc3dd1e5296e06c.json":[19850,"5fd9c15d3bf9540645067478fd0dff38193e6a2c5a5618150fc3dd1e5296e06c"],"7.0c15a73000a2a75dc50e58140047388c1a5b13ed9704df5b4d2984abbf6c3c5d.json":[27166,"0c15a73000a2a75dc50e58140047388c1a5b13ed9704df5b4d2984abbf6c3c5d"],"8.fd5507e285abf0135e76d64a2d5863da007f8e45556dfa9d1d55ae23960bf42f.json":[30339,"fd5507e285abf0135e76d64a2d5863da007f8e45556dfa9d1d55ae23960bf42f"],"9.96534e5e564e893e05bb2242660d7a6aec6275a4b404c6300e728f1fe22b52db.json":[32851,"96534e5e564e893e05bb2242660d7a6aec6275a4b404c6300e728f1fe22b52db"],"a.9ecb14b818308da157c7517b1b216cf70dec3bef7567c954fc474e528500949f.json":[18740,"9ecb14b818308da157c7517b1b216cf70dec3bef7567c954fc474e528500949f"],"b.efb06fad335efa3821079b722964cf02f9b94161504c291db9e1d2d9643a9c9f.json":[25919,"efb06fad335efa3821079b722964cf02f9b94161504c291db9e1d2d9643a9c9f"],"c.e726b76acd7bbfc90b1d48eebe0040164c628cdfb31fd2c7ad5448591212fe21.json":[23673,"e726b76acd7bbfc90b1d48eebe0040164c628cdfb31fd2c7ad5448591212fe21"],"d.dbf644bd62b92749ebf51ed2819d09ba5cc99f7403b7f7a2ead72de89b701256.json":[20539,"dbf644bd62b92749ebf51ed2819d09ba5cc99f7403b7f7a2ead72de89b701256"],"e.8614cbfda51d54e7857c2028bb0be269dc45f95b24d1e37352e459cee61b16bf.json":[27613,"8614cbfda51d54e7857c2028bb0be269dc45f95b24d1e37352e459cee61b16bf"],"f.3e7f9033a01f818303cdf57accfe66b26b851b117d92f210dd008a241c30804c.json":[21013,"3e7f9033a01f818303cdf57accfe66b26b851b117d92f210dd008a241c30804c"]}')
NEXT_FIELDS = json.loads('{"rg101-0284b5c1b0b48b8d556f0191":[{"component":"FlameblastPlayer","component_label":null,"condition":"Listed per minute of channelling, not per use.","field":"base_mana_channel_rate","grant":"FlameblastPlayer","label":"Base Mana while channelling","levels":[[1,337],[2,398],[3,467],[4,542],[5,625],[6,716],[7,817],[8,928],[9,1050],[10,1183],[11,1330],[12,1491],[13,1667],[14,1859],[15,2070],[16,2300],[17,2551],[18,2825],[19,3124],[20,3450]],"raw_stat_id":"ManaPerMinute","scope":"effect-level","unit":"Mana/min"}],"rg101-090adcfaaddf0c75ab9d7187":[{"field":"base_cast_time","fixed":2.4,"grant":"LightningConduitPlayer","scope":"grant-static","unit":"seconds"}],"rg101-0dbb849083abc2894dd4f9a1":[{"component":"ManaTempestPlayer","component_label":null,"condition":"While in the storm.","field":"mana_life_spent_rate_addition","fixed":30,"grant":"ManaTempestPlayer","label":"Mana and Life spent added to Mana cost per second","raw_stat_id":"mana_tempest_mana_cost_%_to_add_to_cost_per_second","scope":"effect-static","unit":"percent"}],"rg101-1327f100118d6236a81c31c4":[{"component":"PerfectStrikePlayer","component_label":null,"condition":"Listed per minute of channelling, not per use.","field":"base_mana_channel_rate","grant":"PerfectStrikePlayer","label":"Base Mana while channelling","levels":[[1,372],[2,430],[3,493],[4,560],[5,632],[6,709],[7,791],[8,879],[9,973],[10,1073],[11,1180],[12,1294],[13,1416],[14,1545],[15,1683],[16,1830],[17,1986],[18,2151],[19,2328],[20,2515]],"raw_stat_id":"ManaPerMinute","scope":"effect-level","unit":"Mana/min"}],"rg101-183f6ae9f95178243e557844":[{"field":"base_cast_time","fixed":0.95,"grant":"UnearthPlayer","scope":"grant-static","unit":"seconds"}],"rg101-3402913fa41c54736226a7a8":[{"component":"BlasphemyPlayer","component_label":null,"condition":"Each socketed Curse reserves Spirit separately.","field":"base_spirit_per_socketed_curse","fixed":60,"grant":"BlasphemyPlayer","label":"Base Spirit per socketed Curse","raw_stat_id":"blasphemy_base_spirit_reservation_per_socketed_curse","scope":"effect-static","unit":"Spirit"}],"rg101-3a1794f925c7adb5215ed7e0":[{"component":"SupportRicochetPlayerTwo","component_label":null,"condition":"Supported projectiles chaining from terrain","field":"terrain_extra_chain_chance","fixed":100,"grant":"SupportRicochetPlayerTwo","label":"One extra chain","raw_stat_id":"projectile_chance_to_chain_1_extra_time_from_terrain_%","scope":"effect-static","unit":"% chance"}],"rg101-3c30bc848ed1f3e1ac87dc7c":[{"component":"SupportRicochetPlayer","component_label":null,"condition":"Supported projectiles chaining from terrain","field":"terrain_extra_chain_chance","fixed":75,"grant":"SupportRicochetPlayer","label":"One extra chain","raw_stat_id":"projectile_chance_to_chain_1_extra_time_from_terrain_%","scope":"effect-static","unit":"% chance"}],"rg101-4a06eaacf4d2445baef47f6a":[{"component":"SupportComboFinisherPlayer","component_label":null,"condition":"Supported skills","field":"combo_required","fixed":6,"grant":"SupportComboFinisherPlayer","label":"Combo required to use skill","raw_stat_id":"support_combo_finisher_required_number_of_combo_stacks","scope":"effect-static","unit":"count"},{"component":"SupportComboFinisherPlayer","component_label":null,"condition":null,"field":"supported_combo_damage_more","fixed":40,"grant":"SupportComboFinisherPlayer","label":"Supported skill damage","raw_stat_id":"support_combo_finisher_damage_+%_final","scope":"effect-static","unit":"% more"}],"rg101-504428b12bf3ba1a8314fc7e":[{"field":"base_cast_time","fixed":1,"grant":"IceNovaPlayer","scope":"grant-static","unit":"seconds"}],"rg101-50cc8fd0654b8642a235ae2c":[{"component":"IncineratePlayer","component_label":null,"condition":"Primary burning effect only.","field":"primary_burning_fire_rate","grant":"IncineratePlayer","label":"Base Fire damage per second","levels":[[1,5.9],[2,8],[3,10.9],[4,14.2],[5,18],[6,22.3],[7,27.2],[8,32.7],[9,39],[10,46.1],[11,54.2],[12,63.4],[13,73.9],[14,85.8],[15,99.3],[16,114.7],[17,132.2],[18,152.3],[19,175.2],[20,201.4]],"raw_stat_id":"base_fire_damage_to_deal_per_minute","scope":"effect-level","unit":"Fire damage/s"}],"rg101-51cad5526207dfc8bd0056d3":[{"field":"base_cast_time","fixed":0.8,"grant":"FrostboltPlayer","scope":"grant-static","unit":"seconds"}],"rg101-5fa0dc811a4fffc281913fa9":[{"component":"BonestormPlayer","component_label":null,"condition":"Listed per minute of channelling, not per use.","field":"base_mana_channel_rate","grant":"BonestormPlayer","label":"Base Mana while channelling","levels":[[1,355],[2,420],[3,491],[4,571],[5,658],[6,754],[7,861],[8,977],[9,1106],[10,1246],[11,1401],[12,1570],[13,1755],[14,1958],[15,2180],[16,2422],[17,2687],[18,2976],[19,3291],[20,3634]],"raw_stat_id":"ManaPerMinute","scope":"effect-level","unit":"Mana/min"}],"rg101-667fd7fcc583cd85ac8928a0":[{"component":"BoneCagePlayer","component_label":null,"field":"base_critical_hit_chance","fixed":15,"grant":"BoneCagePlayer","scope":"statset-static","unit":"percent"}],"rg101-6a04a2acc7c4ba04bda1d968":[{"field":"base_cast_time","fixed":0.6,"grant":"LivingBombPlayer","scope":"grant-static","unit":"seconds"}],"rg101-6e828320ce97387b2cf1817a":[{"component":"SupportRefractionPlayerThree","component_label":null,"condition":"Enemies within the radius of supported Banners you place","field":"elemental_exposure_per_1000_player_armour","fixed":2,"grant":"SupportRefractionPlayerThree","label":"Elemental Exposure per 1,000 player Armour","raw_stat_id":"support_tempered_valour_banner_applies_%_elemental_exposure_per_1000_armour","scope":"effect-static","unit":"% Exposure"},{"component":"SupportRefractionPlayerThree","component_label":null,"condition":"Enemies within the radius of supported Banners you place","field":"maximum_elemental_exposure","fixed":50,"grant":"SupportRefractionPlayerThree","label":"Maximum Elemental Exposure","raw_stat_id":"support_tempered_valour_banner_applies_%_elemental_exposure_per_1000_armour","scope":"effect-static","unit":"% Exposure"}],"rg101-7d610e07d00e3b7931868707":[{"component":"SupportComboFinisherPlayerTwo","component_label":null,"condition":"Supported skills","field":"combo_required","fixed":8,"grant":"SupportComboFinisherPlayerTwo","label":"Combo required to use skill","raw_stat_id":"support_combo_finisher_required_number_of_combo_stacks","scope":"effect-static","unit":"count"},{"component":"SupportComboFinisherPlayerTwo","component_label":null,"condition":null,"field":"supported_combo_damage_more","fixed":50,"grant":"SupportComboFinisherPlayerTwo","label":"Supported skill damage","raw_stat_id":"support_combo_finisher_damage_+%_final","scope":"effect-static","unit":"% more"}],"rg101-7dc1a60d4d32f1429d394942":[{"field":"base_cooldown","fixed":3,"grant":"FrostWallPlayer","scope":"grant-static","unit":"seconds"}],"rg101-952ce201a2e0697e78f10c69":[{"field":"base_cast_time","fixed":1.2,"grant":"FireballPlayer","scope":"grant-static","unit":"seconds"}],"rg101-965b6435af6b86f21a012693":[{"component":"SupportControlledDestructionPlayer","component_label":null,"condition":"Supported skills cannot critically hit","field":"supported_spell_hit_damage_more","fixed":30,"grant":"SupportControlledDestructionPlayer","label":"Supported spell hit damage","raw_stat_id":"support_controlled_destruction_spell_damage_+%_final","scope":"effect-static","unit":"% more"}],"rg101-b8fa82332288f11a307905e5":[{"component":"GatheringStormPlayer","component_label":null,"condition":"Listed per minute of channelling, not per use.","field":"base_mana_channel_rate","grant":"GatheringStormPlayer","label":"Base Mana while channelling","levels":[[1,474],[2,548],[3,628],[4,713],[5,805],[6,903],[7,1008],[8,1120],[9,1239],[10,1367],[11,1503],[12,1648],[13,1803],[14,1968],[15,2143],[16,2330],[17,2529],[18,2740],[19,2964],[20,3203]],"raw_stat_id":"ManaPerMinute","scope":"effect-level","unit":"Mana/min"}],"rg101-bc0ec36fedea05c2583334f6":[{"component":"SupportBeheadPlayer","component_label":null,"condition":"Killing blow from a supported Strike against a Rare monster","field":"rare_modifier_duration","fixed":30,"grant":"SupportBeheadPlayer","label":"Time you gain one monster modifier","raw_stat_id":"support_executioner_gain_one_rare_monster_mod_on_kill_ms","scope":"effect-static","unit":"seconds"}],"rg101-c0d290f680e1de93ad8651be":[{"component":"SupportStormfirePlayer","component_label":null,"condition":"Targets Shocked by supported skills","field":"ignite_additional_lightning_damage","fixed":25,"grant":"SupportStormfirePlayer","label":"Ignite as additional Lightning damage","raw_stat_id":"support_stormfire_targets_shocked_by_this_take_%_of_damage_from_ignite_as_lightning_damage","scope":"effect-static","unit":"% of Fire damage"}],"rg101-cdc9b6b9d3aee5ca9117d429":[{"component":"ShieldChargePlayer","component_label":null,"condition":"Listed per minute of channelling, not per use.","field":"base_mana_channel_rate","grant":"ShieldChargePlayer","label":"Base Mana while channelling","levels":[[1,432],[2,500],[3,573],[4,651],[5,734],[6,823],[7,919],[8,1021],[9,1130],[10,1246],[11,1371],[12,1503],[13,1644],[14,1795],[15,1955],[16,2125],[17,2306],[18,2499],[19,2704],[20,2921]],"raw_stat_id":"ManaPerMinute","scope":"effect-level","unit":"Mana/min"}],"rg101-d7917505964187cd808db38a":[{"component":"SupportCrazedMinionsPlayer","component_label":null,"condition":"Only minions that revived recently","field":"revived_supported_minion_damage_more","fixed":40,"grant":"SupportCrazedMinionsPlayer","label":"Damage dealt by supported minions","raw_stat_id":"support_crazed_minions_minion_damage_+%_final_if_revived_recently","scope":"effect-static","unit":"% more"}],"rg101-d8608e7549a2f1811697f94f":[{"field":"base_cast_time","fixed":0.8,"grant":"FrostBombPlayer","scope":"grant-static","unit":"seconds"},{"field":"base_cooldown","fixed":6,"grant":"FrostBombPlayer","scope":"grant-static","unit":"seconds"}],"rg101-dc211766903613d00c6f8594":[{"component":"SupportDelayedReactionPlayer","component_label":null,"condition":"Only Hazards made by supported skills that have no duration","field":"hazard_base_duration_override","fixed":2,"grant":"SupportDelayedReactionPlayer","label":"Base Hazard duration","raw_stat_id":"support_delayed_reaction_base_hazard_duration_override","scope":"effect-static","unit":"seconds"}],"rg101-e5bc99958e6aba37a38ae6be":[{"field":"base_cast_time","fixed":2,"grant":"EyeOfWinterPlayer","scope":"grant-static","unit":"seconds"}],"rg101-e7310d362707bd5863d07154":[{"field":"base_cast_time","fixed":2.4,"grant":"CometPlayer","scope":"grant-static","unit":"seconds"}]}')
NEXT_IDENTITIES = json.loads('{"rg101-0284b5c1b0b48b8d556f0191":["Metadata/Items/Gems/SkillGemFlameblast","FlameblastPlayer"],"rg101-090adcfaaddf0c75ab9d7187":["Metadata/Items/Gems/SkillGemLightningConduit","LightningConduitPlayer"],"rg101-0dbb849083abc2894dd4f9a1":["Metadata/Items/Gems/SkillGemManaTempest","ManaTempestPlayer"],"rg101-1327f100118d6236a81c31c4":["Metadata/Items/Gem/SkillGemPerfectStrike","PerfectStrikePlayer"],"rg101-183f6ae9f95178243e557844":["Metadata/Items/Gem/SkillGemUnearth","UnearthPlayer"],"rg101-3402913fa41c54736226a7a8":["Metadata/Items/Gems/SkillGemBlasphemy","BlasphemyPlayer"],"rg101-3a1794f925c7adb5215ed7e0":["Metadata/Items/Gem/SupportGemRicochetTwo","SupportRicochetPlayerTwo"],"rg101-3c30bc848ed1f3e1ac87dc7c":["Metadata/Items/Gem/SupportGemRicochet","SupportRicochetPlayer"],"rg101-4a06eaacf4d2445baef47f6a":["Metadata/Items/Gems/SupportGemComboFinisher","SupportComboFinisherPlayer"],"rg101-504428b12bf3ba1a8314fc7e":["Metadata/Items/Gems/SkillGemIceNova","IceNovaPlayer"],"rg101-50cc8fd0654b8642a235ae2c":["Metadata/Items/Gems/SkillGemIncinerate","IncineratePlayer"],"rg101-51cad5526207dfc8bd0056d3":["Metadata/Items/Gems/SkillGemFrostbolt","FrostboltPlayer"],"rg101-5fa0dc811a4fffc281913fa9":["Metadata/Items/Gem/SkillGemBonestorm","BonestormPlayer"],"rg101-667fd7fcc583cd85ac8928a0":["Metadata/Items/Gem/SkillGemBoneCage","BoneCagePlayer"],"rg101-6a04a2acc7c4ba04bda1d968":["Metadata/Items/Gem/SkillGemLivingBombPlayer","LivingBombPlayer"],"rg101-6e828320ce97387b2cf1817a":["Metadata/Items/Gem/SupportGemRefractionThree","SupportRefractionPlayerThree"],"rg101-7d610e07d00e3b7931868707":["Metadata/Items/Gems/SupportGemComboFinisherTwo","SupportComboFinisherPlayerTwo"],"rg101-7dc1a60d4d32f1429d394942":["Metadata/Items/Gems/SkillGemFrostWall","FrostWallPlayer"],"rg101-952ce201a2e0697e78f10c69":["Metadata/Items/Gem/SkillGemFireball","FireballPlayer"],"rg101-965b6435af6b86f21a012693":["Metadata/Items/Gems/SupportGemControlledDestruction","SupportControlledDestructionPlayer"],"rg101-b8fa82332288f11a307905e5":["Metadata/Items/Gem/SkillGemGatheringStorm","GatheringStormPlayer"],"rg101-bc0ec36fedea05c2583334f6":["Metadata/Items/Gems/SupportGemBehead","SupportBeheadPlayer"],"rg101-c0d290f680e1de93ad8651be":["Metadata/Items/Gems/SupportGemStormfire","SupportStormfirePlayer"],"rg101-cdc9b6b9d3aee5ca9117d429":["Metadata/Items/Gems/SkillGemShieldCharge","ShieldChargePlayer"],"rg101-d7917505964187cd808db38a":["Metadata/Items/Gem/SupportGemCrazedMinions","SupportCrazedMinionsPlayer"],"rg101-d8608e7549a2f1811697f94f":["Metadata/Items/Gems/SkillGemFrostBomb","FrostBombPlayer"],"rg101-dc211766903613d00c6f8594":["Metadata/Items/Gem/SupportGemDelayedReaction","SupportDelayedReactionPlayer"],"rg101-e5bc99958e6aba37a38ae6be":["Metadata/Items/Gems/SkillGemEyeOfWinter","EyeOfWinterPlayer"],"rg101-e7310d362707bd5863d07154":["Metadata/Items/Gems/SkillGemComet","CometPlayer"]}')
NEXT_RESIDUAL_HOLDS = json.loads('{"rg101-0284b5c1b0b48b8d556f0191":[["no-projected-numeric-field","unsupported-resource-unit"],[]],"rg101-0dbb849083abc2894dd4f9a1":[["no-projected-numeric-field","unsupported-resource-unit"],["unsupported-resource-unit"]],"rg101-1327f100118d6236a81c31c4":[["conditional-or-hidden-component-held","no-projected-numeric-field","unsupported-resource-unit"],["conditional-or-hidden-component-held"]],"rg101-3402913fa41c54736226a7a8":[["additional-grant-not-projected","no-projected-numeric-field"],["additional-grant-not-projected"]],"rg101-50cc8fd0654b8642a235ae2c":[["no-projected-numeric-field"],[]],"rg101-5fa0dc811a4fffc281913fa9":[["no-projected-numeric-field","unsupported-resource-unit"],[]],"rg101-b8fa82332288f11a307905e5":[["conditional-or-hidden-component-held","no-projected-numeric-field","unsupported-resource-unit"],["conditional-or-hidden-component-held"]],"rg101-cdc9b6b9d3aee5ca9117d429":[["conditional-or-hidden-component-held","no-projected-numeric-field","unsupported-resource-unit"],["conditional-or-hidden-component-held"]]}')
NEXT_RESIDUAL_OWNERS = json.loads('{"p100-checked-flameblast":"rg101-0284b5c1b0b48b8d556f0191","p100-checked-incinerate":"rg101-50cc8fd0654b8642a235ae2c","p100-sk-gathering-storm":"rg101-b8fa82332288f11a307905e5","sg-0dbb849083abc289":"rg101-0dbb849083abc2894dd4f9a1","sg-1327f100118d6236":"rg101-1327f100118d6236a81c31c4","sg-3402913fa41c5473":"rg101-3402913fa41c54736226a7a8","sg-5fa0dc811a4fffc2":"rg101-5fa0dc811a4fffc281913fa9","sg-cdc9b6b9d3aee5ca":"rg101-cdc9b6b9d3aee5ca9117d429"}')
NEXT_SUPPORT_OWNERS = json.loads('{"p100-sup-12-crazed-minions":["rg101-d7917505964187cd808db38a","Metadata/Items/Gem/SupportGemCrazedMinions","Crazed Minions","support","SupportCrazedMinionsPlayer",true],"p100-sup-4":["rg101-4a06eaacf4d2445baef47f6a","Metadata/Items/Gems/SupportGemComboFinisher","Combo Finisher I","support","SupportComboFinisherPlayer",true],"p100-sup-4-combo-finisher-ii":["rg101-7d610e07d00e3b7931868707","Metadata/Items/Gems/SupportGemComboFinisherTwo","Combo Finisher II","support","SupportComboFinisherPlayerTwo",true],"p100-sup-5":["rg101-965b6435af6b86f21a012693","Metadata/Items/Gems/SupportGemControlledDestruction","Controlled Destruction","support","SupportControlledDestructionPlayer",true],"p100-sup-delayed-reaction":["rg101-dc211766903613d00c6f8594","Metadata/Items/Gem/SupportGemDelayedReaction","Delayed Reaction","support","SupportDelayedReactionPlayer",true],"p100-sup-ricochet-i":["rg101-3c30bc848ed1f3e1ac87dc7c","Metadata/Items/Gem/SupportGemRicochet","Ricochet I","support","SupportRicochetPlayer",true],"p100-sup-ricochet-ii":["rg101-3a1794f925c7adb5215ed7e0","Metadata/Items/Gem/SupportGemRicochetTwo","Ricochet II","support","SupportRicochetPlayerTwo",true],"p100-support-review-behead-i":["rg101-bc0ec36fedea05c2583334f6","Metadata/Items/Gems/SupportGemBehead","Behead I","support","SupportBeheadPlayer",true],"p100-support-review-stormfire":["rg101-c0d290f680e1de93ad8651be","Metadata/Items/Gems/SupportGemStormfire","Stormfire","support","SupportStormfirePlayer",true],"p100-support-review-subjugation":["rg101-6e828320ce97387b2cf1817a","Metadata/Items/Gem/SupportGemRefractionThree","Subjugation","support","SupportRefractionPlayerThree",true]}')
NEXT_SUPPORT_CORE = json.loads('{"rg101-3a1794f925c7adb5215ed7e0":"760942c9740078b658b7c197500f829b3dced50764b5065d4316d3e665dd6e0f","rg101-3c30bc848ed1f3e1ac87dc7c":"dc6ef7dbc1d0faf96ee050855c7e8fb71acb115aa3a773f4b1ba56720728ca6b","rg101-4a06eaacf4d2445baef47f6a":"37758bc7e71b702a2cd648877d63180a86fb90d27d8596d51120d397e1752103","rg101-6e828320ce97387b2cf1817a":"d38eeb501bd6d90eb46ea83a1e28d89d623008184d316810746d6cb3699470fe","rg101-7d610e07d00e3b7931868707":"96e352b2e1b66bbfc496e0464c9fd676616cc6a5bd40532021436315585f93e7","rg101-965b6435af6b86f21a012693":"b56fa4bce0042383f9c317a4bca80de693c386c5bc21b01d99e69c06ad7b3ef4","rg101-bc0ec36fedea05c2583334f6":"96799d8ad4e8ed35e0254e31732f4af80b7b562532f4cd0f0e68a6233868278a","rg101-c0d290f680e1de93ad8651be":"53dc7f98ec522c45fdd49c5af1b9b35065dd6d2864e23e16be4e202bbee419fc","rg101-d7917505964187cd808db38a":"9e2bc64cf01ac974b0899319ff8edb6fcf0360dc8c357f4f789bbed7a88050ad","rg101-dc211766903613d00c6f8594":"8c8d0a22f78ac63e63a07719029843df8c42d105ba39f35512fa0476fda1eadc"}')
NEXT_SUPPORT_WITNESS = json.loads('{"p100-sup-12-crazed-minions":{"cost":100,"official_profile_sha256":"1c21fc35868987b9ea2b1b3e962a221dbd99319657501152731d8fbe8ebd4e67","official_source":"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Crazed%20Minions%3A","old_owner_sha256":"615afbb3d44658eba938ed44ada8ace3d1dcfad557379be1f22cc1c780d7438a","old_stat_pins":{"cost-multiplier":"5e4be6bfa50d8da561e2f489b058e1b12bbe83e2142f1154384ed8e50c72814d","damage-after-revival":"0afce333d3276aa23b18a901a32327fac0f5289e3014ae7ae66ae1eda0a93d24"},"raw_stat_pins":{"support_crazed_minions_minion_damage_+%_final_if_revived_recently":"7f418c857e7a4f397fbe92e4fef042913b12d9947a2b0690f2cccc01461f888b","support_crazed_minions_revived_recently_visual":null},"uncut":4},"p100-sup-4":{"cost":100,"official_profile_sha256":"3cce95ce68831f82b81237158b3cf988adf063c6209bf4a7ae6fd38d0860e744","official_source":"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Combo%20Finisher%20I%3A","old_owner_sha256":"d90023104acd15702089a447f63b3436dcde23a191a0ddf3b38aea5f730ea4b1","old_stat_pins":{"combo-loss-timeout":"8114f49a73028b24e688a392dc972a84b84bd585cf17282d8f65b5f3cc41c372","combo-required":"62f2954fc38a95e1f6f246cd8f6281e82e76333680d0dd05a1a73d0f352bc605","damage":"3bb7e20aa43472721add1caf45b394d883f96a3b33d0a55fcccd19ec435ba036"},"raw_stat_pins":{"support_combo_finisher_damage_+%_final":"231cdc0f967b52069fa8f8ba9db3dc1f6aa8936570238b449b2c92f454465d28","support_combo_finisher_required_number_of_combo_stacks":"91d34881908e741955d55049768f097b19449f8789ac922596041c2cf2654c80"},"uncut":1},"p100-sup-4-combo-finisher-ii":{"cost":100,"official_profile_sha256":"cefe08f4101a838db046d1f03b16b0ead6ccc7d499aa42cb4024dc439e6bb28d","official_source":"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Combo%20Finisher%20II%3A","old_owner_sha256":"0b68ff68f31c8058a2b0f7792962bfa4ad00b12a2425e293edae600e767bcc1c","old_stat_pins":{"combo-required":"b0641d0e69af0b5d22fd5eecbfbb483470abbca67b4f36d1aa8b26f7c989e6f8","damage":"4ec92cd5af82584e93e203a2a1c57abd9adc3b9306441cf85b6cc18a31d1fbe7"},"raw_stat_pins":{"support_combo_finisher_damage_+%_final":"073a082261a3f84869a356a91f8eb1dbc96619f71378f868c22abc7de718284f","support_combo_finisher_required_number_of_combo_stacks":"33e03865dc31d04517ff5ca0f58888cfa5768030468c1b74803b2bc8ea835a96"},"uncut":3},"p100-sup-5":{"cost":100,"official_profile_sha256":"157acfc014b1dfbff222e77ad4912e811945263b70d1226ffbcdd0c3c318660c","official_source":"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Controlled%20Destruction%3A","old_owner_sha256":"8fe8ffa75e608bdf7275f2fb77f9eef23db623a2ed0fb52b1685f2e1248e0465","old_stat_pins":{"spell-hit-damage":"18098ef0ae0cd9ef7c05765bf6890f82a7be5bdf31b4d18953809722f767d060"},"raw_stat_pins":{"global_cannot_crit":"9bbdc38f6eb32351caba9ea7ed2c1705b87c233d0bda168dbeee127073be157a","support_controlled_destruction_spell_damage_+%_final":"145e5dfe877753333308cb894a8dfdf2e69252d43708d890931c4e960c8e76c2"},"uncut":1},"p100-sup-delayed-reaction":{"cost":100,"official_profile_sha256":"036d5be0cf83d212d02291af067608c7dfcd05dba61bef3cfe53aeb36ea26617","official_source":"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Delayed%20Reaction%3A%20Now%20grants","old_owner_sha256":"5d9a19617e8c737d484e3f86936f0880c6969e6969bd0373cccc22efacfbbb17","old_stat_pins":{"hazard-base-duration":"6274d917eef076a4512f9052354edf453f45b2955b5846a1042a50ba604a7533"},"raw_stat_pins":{"hazards_trigger_at_end_of_duration_instead":"db46e8a654dbd52b4dc8a4e801ff38fe2b16b0f4e06170e21e9ef567ccf6b208","support_delayed_reaction_base_hazard_duration_override":"f99f4c5e028fc9f96ec1e8b9e531348f7a17212464c7be8a653452d6e8f1b32b","support_sunblast_hazard_hazard_damage_+%_final":"6792bae79baabb01ec4dd3a2f0e88bc0c5a91fc29f4f02e22ef7f55de50803ad"},"uncut":4},"p100-sup-ricochet-i":{"cost":120,"official_profile_sha256":"62c3098bb2cd00abc35697d951de8b7ec3349cf1f499cb53d75a615cb3528310","official_source":"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Ricochet%20I%3A%20Now%20grants","old_owner_sha256":"c40a751c346bff2b0aac159248c0f27687160e157913e3ba691b98b1523217fb","old_stat_pins":{"cost-multiplier":"a7b72cbf5e29605a2882925c17289d1f23190b86c005f2aa05c1b1377ae83677","terrain-chain-chance":"a593e7c328b125f2147006fd2fc56cb9406dbfd0e21cfe015acb82cb2d46b01a"},"raw_stat_pins":{"projectile_chance_to_chain_1_extra_time_from_terrain_%":"eb063ba61ec365968c9ccc59e61f60b05370ffa9f27e1c98398fc291e973a281"},"uncut":2},"p100-sup-ricochet-ii":{"cost":120,"official_profile_sha256":"6326064022a30fddc976493d3cb7be707399556a1533e57373812acfabfd1130","official_source":"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Ricochet%20II%3A%20Now%20grants","old_owner_sha256":"fbefb63cc4321aa4b0956c74d07be1457597e45ac9380b8afbe6e58f8f0f681c","old_stat_pins":{"cost-multiplier":"a7b72cbf5e29605a2882925c17289d1f23190b86c005f2aa05c1b1377ae83677","terrain-chain-chance":"eaaefd9dbbddcf190fb63b1f72ffb5a1e152794732d239075d217d2560ac8a58"},"raw_stat_pins":{"projectile_chance_to_chain_1_extra_time_from_terrain_%":"391e05143591b4d78ca128b052bcdd3e4fc7d4798128da7d72121e74fa86b72b"},"uncut":4},"p100-support-review-behead-i":{"cost":100,"official_profile_sha256":"93c7349aee88d7cb079d75914977a933d10c4d5a94cffb856645860fa6a7a540","official_source":"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Behead%20I%3A","old_owner_sha256":"7ef9944d0fdd4206a050d4670a4dcc3e5ba427f63c7765cac686ed96e098d7ca","old_stat_pins":{"modifier-duration":"b6e7cb3b8becdeffbdee5213e27103e40ef5f18de7072ab3ab025bb552ca125c"},"raw_stat_pins":{"support_executioner_gain_one_rare_monster_mod_on_kill_ms":"07070f03ee58b53062752301ef2253394f355e75a38ec00b72ebe8ac0eaf1111"},"uncut":2},"p100-support-review-stormfire":{"cost":100,"official_profile_sha256":"9e52820f7a306714f9d144d9ebc41f573c129abb3ee497687e7a4d68293c47dd","official_source":"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Stormfire%3A","old_owner_sha256":"4da22ce3b2cbe3335d20119d7c6d0d96cdafce7ad799847cc631c4f9a9e51fc3","old_stat_pins":{"ignite-fire-damage-as-additional-lightning-damage":"da8d3e5fa1cb5591bfe986f6d59e92c0b9a60c6e7ec8ef0bcae393a2d4868278"},"raw_stat_pins":{"support_stormfire_targets_shocked_by_this_take_%_of_damage_from_ignite_as_lightning_damage":"b8100660d4cb8079c5898eb80a545eac74ca505cf76e25434491b26a4cbe58d9"},"uncut":3},"p100-support-review-subjugation":{"cost":100,"official_profile_sha256":"84c5d0a8e0b77c66887cbce927e194366b8bc0f119c05b70a05aa6c76e22b7e9","official_source":"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Refraction%20III%3A","old_owner_sha256":"ea93c3da12d2ec7fb3dc226496bef9f02ceed75289881b33532057e17877a451","old_stat_pins":{"elemental-exposure-per-1000-player-armour":"90fe35002570c1efca55fd2fd19f1afebe70ee494f81fc6ca8aafeeb08d565c9","maximum-elemental-exposure":"fcdb4af8ea02aa390375c4ee75e5732bf2dbc7a855b49c281167b8d1911793a0"},"raw_stat_pins":{"support_tempered_valour_banner_applies_%_elemental_exposure_per_1000_armour":"f5c6fd10c5a4d07acac1a78e44f16f2a7fcfb62fd5a188843f87bb10aa7b56a8"},"uncut":5}}')
NEXT_SOURCE_NAMES = set(NEXT_SHARDS) | {'manifest.json', BINDING_NAME}
NEXT_PUBLIC_PINS = {f'{DIRECTORY}/{name}':pin for name,pin in NEXT_SHARDS.items()}
NEXT_PUBLIC_PINS[f'{DIRECTORY}/{NEXT_MANIFEST_NAME}'] = [NEXT_MANIFEST_BYTES, NEXT_MANIFEST_SHA]
RETAINED_PUBLIC_PINS = RETAINED_PUBLIC_PINS | NEXT_PUBLIC_PINS

NEXT_LIMIT = 'Finite reviewed primary action values and conditional effects are separate from effective character stats.'
def _next_strip_records(new_records):
    """Reconstruct the exact published prior bundle; no field-family inference."""
    import copy
    records=copy.deepcopy(new_records)
    for rid,extra in NEXT_FIELDS.items():
        r=records[rid]
        require(r['metadata']==NEXT_IDENTITIES[rid][0] and r['primary_grant']==NEXT_IDENTITIES[rid][1], 'Exact finite next identity')
        require(len(r['fields'])>=len(extra) and canonical(r['fields'][-len(extra):])==canonical(extra),'Exact finite next fields')
        r['fields']=r['fields'][:-len(extra)]
        if rid in NEXT_RESIDUAL_HOLDS:
            old,new=NEXT_RESIDUAL_HOLDS[rid]
            require(not r['fields'] and r['holds']==new,'Exact finite formerly empty scope')
            r['holds']=old
    return records
def _next_reconstruct(payloads):
    """Require exact new byte pins AND exact old byte reconstruction."""
    import copy
    require(set(payloads)==set(NEXT_PUBLIC_PINS),'Exact next gem inventory')
    for name,pin in NEXT_PUBLIC_PINS.items():check_pin(payloads[name],pin,128*1024 if name.endswith(NEXT_MANIFEST_NAME) else 48*1024)
    m=decode(payloads[f'{DIRECTORY}/{NEXT_MANIFEST_NAME}'])
    require(m['limits'][-1]==NEXT_LIMIT and len(m['limits'])==7,'Exact next scope')
    records={}
    prior_payloads={};prior=copy.deepcopy(m);prior['limits'].pop()
    for b,ref in m['groups'].items():
        path=f'{DIRECTORY}/{b}.{ref["sha256"]}.json'
        require(path in payloads and [ref['bytes'],ref['sha256']]==NEXT_PUBLIC_PINS[path],'Exact next bucket pin')
        doc=decode(payloads[path])
        require(doc['bucket']==b and len(doc['records'])==ref['count'],'Exact next bucket')
        subset=doc['records'];require(not set(subset)&set(records),'Duplicate next record');records.update(subset)
        ids={rid for rid in NEXT_FIELDS if bucket(rid)==b}
        require(ids<=set(subset),'Missing next finite row')
        # _next_strip_records requires all finite rows; use per-bucket copy.
    old=_next_strip_records(records)
    for b,ref in m['groups'].items():
        path=f'{DIRECTORY}/{b}.{ref["sha256"]}.json';doc=decode(payloads[path])
        doc['records']={rid:old[rid] for rid in doc['records']}
        raw=canonical(doc);h=sha(raw);prior['groups'][b]={'bytes':len(raw),'sha256':h,'count':len(doc['records'])}
        prior_payloads[f'{DIRECTORY}/{b}.{h}.json']=raw
    prior['roster']=[{**r,'has_numbers':bool(old[r['id']]['fields'])} for r in m['roster']]
    prior_payloads[f'{DIRECTORY}/{MANIFEST_NAME}']=canonical(prior)
    old_verified=validate_bundle(prior_payloads)
    require(old_verified==old,'Exact reconstructed published prior bundle')
    require(canonical(m['roster'])==canonical([{k:r[k] for k in ('id','name','kind','uncut_level')}|{'has_numbers':bool(r['fields']),'bucket':bucket(r['id'])} for rid,r in sorted(records.items())]),'Exact complete next roster')
    require(Counter(r['kind'] for r in records.values() if r['fields'])=={'active':248,'spirit':14,'support':488},'Exact next numeric identities')
    require(sum(len(f['levels']) if 'levels' in f else 1 for r in records.values() for f in r['fields'])==6226,'Exact next numeric values')
    return records,old,prior_payloads

def _next_old_bindings(bindings,records,old,ledger):
    import copy
    require(type(bindings) is dict and len(bindings)==574,'Exact next owner count')
    check_pin(canonical(binding_document(bindings,NEXT_MANIFEST_SHA)),NEXT_BINDING_PIN,96*1024)
    prior=copy.deepcopy(bindings)
    require(len(NEXT_SUPPORT_OWNERS)==10 and len(NEXT_RESIDUAL_OWNERS)==8 and not set(NEXT_SUPPORT_OWNERS)&set(NEXT_RESIDUAL_OWNERS),'Exact next disjoint owner delta')
    for owner,v in NEXT_SUPPORT_OWNERS.items():
        require(prior.pop(owner)==v,'Exact new support binding')
        rid=v[0];require(sha(canonical(old[rid]))==NEXT_SUPPORT_CORE[rid],'Exact old unbound support core')
        e=next((x for x in ledger['entries'] if x['id']==owner),None)
        require(e is not None and e['ver']=='1.0.0' and e['cat']=='Support Gems' and e['entity']==v[2] and e['verdict']!='REMOVED' and sha(canonical(e))==NEXT_SUPPORT_WITNESS[owner]['old_owner_sha256'],'Exact original support ledger anchor')
        require(owner not in ledger.get('entry_aliases',{}) and owner not in ledger.get('withdrawn_entries',{}),'No alias/withdrawn support')
    for owner,rid in NEXT_RESIDUAL_OWNERS.items():
        require(prior[owner][0]==rid and prior[owner][-1] is True,'Exact former empty owner')
        prior[owner][-1]=False
    validate_bindings(prior,old,ledger)
    seen=set()
    for owner,v in bindings.items():
        r=records[v[0]]
        require(v==[r['id'],r['metadata'],r['name'],r['kind'],r['primary_grant'],bool(r['fields'])] and v[0] not in seen,'Exact next unique binding')
        seen.add(v[0])
    require(sum(x[-1] for x in bindings.values())==572,'Exact next bound numeric owners')
    return prior
def _next_support_source(source,ledger,old):
    # New finite existing ledger owners independently tied to their official
    # historical profiles; no name-only exception to the old Steam join.
    p=source/'data/gem-details-1.0.0.json'
    require(p.is_file() and not p.is_symlink(),'Missing official support witness')
    raw=p.read_bytes();require(sha(raw)=='3e40ec37d954477e729c8a7509ef4f104885e46a1d1b34134b6a223e4d99388e','Exact retained support profile source')
    profiles=json.loads(raw)['records']
    for owner,v in NEXT_SUPPORT_OWNERS.items():
        w=NEXT_SUPPORT_WITNESS[owner];profile=profiles[owner];r=old[v[0]]
        require(sha(canonical(profile))==w['official_profile_sha256'] and profile['entity']==v[2] and r['uncut_level']==w['uncut'],'Exact support profile/grant')
        require(any(s['url']==w['official_source'] for s in profile['sources']),'Exact official source URL')
        for k,h in w['old_stat_pins'].items():
            a=[x for x in profile['stats'] if x['key']==k]
            require(len(a)==1 and sha(canonical(a[0]))==h,'Exact historical typed support field')
        cost=[f for f in r['fields'] if f['field']=='support_cost_multiplier']
        require(len(cost)==1 and cost[0].get('fixed')==w['cost'],'Exact old current support cost')
def assemble_next_current_gems(source,ledger):
    folder=source/DIRECTORY
    if not folder.exists():
        require(not folder.is_symlink(),'Linked current gem directory')
        return {},{},{}
    require(folder.is_dir() and not folder.is_symlink() and {p.name for p in folder.iterdir()}==NEXT_SOURCE_NAMES,'Exact next authored directory')
    payloads={path:read_exact(source,f'{DIRECTORY}/manifest.json' if path.endswith(NEXT_MANIFEST_NAME) else path,pin,128*1024 if path.endswith(NEXT_MANIFEST_NAME) else 48*1024) for path,pin in NEXT_PUBLIC_PINS.items()}
    records,old,_=_next_reconstruct(payloads)
    b=decode(read_exact(source,f'{DIRECTORY}/{BINDING_NAME}',NEXT_BINDING_PIN,96*1024))
    require(b==binding_document(b['bindings'],NEXT_MANIFEST_SHA),'Exact next binding metadata')
    bindings=b['bindings'];prior=_next_old_bindings(bindings,records,old,ledger)
    validate_source_owners(source,prior,old,ledger);_next_support_source(source,ledger,old)
    return {'sha256':NEXT_MANIFEST_SHA,'bytes':NEXT_MANIFEST_BYTES},bindings,payloads
def validate_next_current_gem_output(root,manifest,bindings,ledger):
    require(manifest=={'sha256':NEXT_MANIFEST_SHA,'bytes':NEXT_MANIFEST_BYTES},'Exact next app manifest pin')
    payloads={path:read_exact(root,path,pin,128*1024 if path.endswith(NEXT_MANIFEST_NAME) else 48*1024) for path,pin in NEXT_PUBLIC_PINS.items()}
    records,old,_=_next_reconstruct(payloads);_next_old_bindings(bindings,records,old,ledger)
    return set(payloads)
def next_selftest(payloads,bindings,ledger):
    import copy
    records,old,prior_payloads=_next_reconstruct(payloads)
    prior=_next_old_bindings(bindings,records,old,ledger)
    prior_selftest(prior_payloads,prior,ledger)
    count=0
    def reject(fn):
        nonlocal count
        try:fn()
        except (ValueError,KeyError,TypeError):count+=1
        else:raise ValueError('Next finite negative accepted')
    for rid,extra in NEXT_FIELDS.items():
        for mode in ('missing','wrong-value','wrong-unit','wrong-grant','wrong-field','old-core-change'):
            bad=copy.deepcopy(records);r=bad[rid];f=r['fields'][-1]
            if mode=='missing':r['fields'].pop()
            elif mode=='wrong-value':
                if 'levels' in f:f['levels'][0][1]+=1
                else:f['fixed']+=1
            elif mode=='wrong-unit':f['unit']='other'
            elif mode=='wrong-grant':f['grant']='OtherPlayer'
            elif mode=='wrong-field':f['field']='unreviewed'
            else:r['metadata']='Metadata/Items/Gem/SkillGemOther'
            reject(lambda:_next_strip_records(bad))
    for owner in set(NEXT_SUPPORT_OWNERS)|set(NEXT_RESIDUAL_OWNERS):
        bad=copy.deepcopy(bindings);bad[owner][-1]=False
        reject(lambda:_next_old_bindings(bad,records,old,ledger))
    require(count==192,'Exact next finite negative count')

prior_assemble_current_gems = assemble_current_gems
prior_validate_current_gem_output = validate_current_gem_output
prior_selftest = selftest
def assemble_current_gems(source,ledger):
    return assemble_next_current_gems(source,ledger)
def validate_current_gem_output(root,manifest,bindings,ledger):
    if manifest=={'sha256':NEXT_MANIFEST_SHA,'bytes':NEXT_MANIFEST_BYTES}:
        return validate_next_current_gem_output(root,manifest,bindings,ledger)
    return prior_validate_current_gem_output(root,manifest,bindings,ledger)
def selftest(payloads,bindings,ledger):
    return next_selftest(payloads,bindings,ledger)

# Exact fourth finite current generation. All published prior readers remain unchanged.
FOURTH_MANIFEST_SHA = '0545041c4e3e761a8234ec9525e8e8716a39ade4dfd4dcc0efb811e72054b1ea'
FOURTH_MANIFEST_BYTES = 102783
FOURTH_MANIFEST_NAME = f"manifest.{FOURTH_MANIFEST_SHA}.json"
FOURTH_BINDING_PIN = json.loads('[91211,"5ab44fd2fe08dda7c19ab08e1b8b6591bbd066af0cdb12eeffd82a88c6ff8683"]')
FOURTH_FIELDS = json.loads('{"rg101-080fce97139a8d2c851aebf1":[{"component":"ToxicGrenadePlayer","component_label":null,"condition":"Each projectile fired spends one cooldown use","field":"base_cooldown_seconds","fixed":3,"grant":"ToxicGrenadePlayer","label":"Base cooldown","raw_stat_id":"grant.static.cooldown","scope":"effect-static","unit":"seconds"}],"rg101-0dac0bc5440a4194a32260bb":[{"component":"FrostDartsPlayer","component_label":"Projectile","field":"base_cold_damage_min","grant":"FrostDartsPlayer","levels":[[1,2],[2,2],[3,3],[4,4],[5,5],[6,6],[7,7],[8,9],[9,10],[10,12],[11,14],[12,16],[13,19],[14,21],[15,24],[16,28],[17,31],[18,35],[19,40],[20,45]],"scope":"statset-level","unit":"Cold damage"},{"component":"FrostDartsPlayer","component_label":"Projectile","field":"base_cold_damage_max","grant":"FrostDartsPlayer","levels":[[1,3],[2,3],[3,5],[4,6],[5,8],[6,9],[7,11],[8,13],[9,16],[10,18],[11,21],[12,24],[13,28],[14,32],[15,36],[16,41],[17,47],[18,53],[19,60],[20,68]],"scope":"statset-level","unit":"Cold damage"}],"rg101-182c1e518ae4862886121d67":[{"component":"ThunderstormPlayer","component_label":null,"field":"base_lightning_damage_min","grant":"ThunderstormPlayer","levels":[[1,1],[2,1],[3,1],[4,1],[5,1],[6,1],[7,1],[8,1],[9,1],[10,1],[11,1],[12,1],[13,2],[14,2],[15,2],[16,3],[17,3],[18,3],[19,4],[20,5]],"scope":"statset-level","unit":"Lightning damage"},{"component":"ThunderstormPlayer","component_label":null,"field":"base_lightning_damage_max","grant":"ThunderstormPlayer","levels":[[1,5],[2,7],[3,10],[4,13],[5,16],[6,20],[7,24],[8,29],[9,35],[10,41],[11,48],[12,56],[13,65],[14,76],[15,88],[16,102],[17,117],[18,135],[19,155],[20,179]],"scope":"statset-level","unit":"Lightning damage"}],"rg101-28d872fdd6921885fe9fec3b":[{"component":"WolfArcticHowlPlayer","component_label":null,"condition":null,"field":"base_warcry_time","fixed":0.8,"grant":"WolfArcticHowlPlayer","label":"Base Warcry time","raw_stat_id":"grant.cast_time","scope":"effect-static","unit":"seconds"},{"component":"WolfArcticHowlPlayer","component_label":null,"condition":"Spend one Endurance Charge to bypass the cooldown.","field":"base_cooldown","fixed":8,"grant":"WolfArcticHowlPlayer","label":"Base cooldown","raw_stat_id":"grant.static.cooldown","scope":"effect-static","unit":"seconds"}],"rg101-28fe63ed53e623dd494036f6":[{"component":"SupportExecutePlayerThree","component_label":null,"condition":"Supported Skills; while you are on Low Life","field":"execute_more_hit_damage_self_low_life","fixed":30,"grant":"SupportExecutePlayerThree","label":"More Damage with Hits","raw_stat_id":"support_executioner_damage_+%_final_while_on_low_life","scope":"effect-static","unit":"percent"},{"component":"SupportExecutePlayerThree","component_label":null,"condition":"Supported Skills; against enemies on Low Life","field":"execute_more_hit_damage_enemy_low_life","fixed":30,"grant":"SupportExecutePlayerThree","label":"More Damage with Hits","raw_stat_id":"support_executioner_damage_vs_enemies_on_low_life_+%_final","scope":"effect-static","unit":"percent"}],"rg101-2bb7a31ee2d654121b632031":[{"component":"ElementalWeaknessPlayer","component_label":null,"condition":null,"field":"base_cast_time","fixed":0.7,"grant":"ElementalWeaknessPlayer","label":"Base cast time","raw_stat_id":"grant.cast_time","scope":"effect-static","unit":"seconds"}],"rg101-2d2d7ae9a75556db1165bdc1":[{"component":"SupportIncreaseLimitPlayerTwo","component_label":null,"condition":"Supported Skills","field":"overabundance_limit","fixed":1,"grant":"SupportIncreaseLimitPlayerTwo","label":"Additional Limit","raw_stat_id":"base_limit_+","scope":"effect-static","unit":"count"},{"component":"SupportIncreaseLimitPlayerTwo","component_label":null,"condition":"Supported Skills","field":"overabundance_less_skill_effect_duration","fixed":40,"grant":"SupportIncreaseLimitPlayerTwo","label":"Less Skill Effect Duration","raw_stat_id":"support_limit_skill_effect_duration_+%_final","scope":"effect-static","unit":"percent"}],"rg101-3c998d9634edebe9d6b46f03":[{"component":"DespairPlayer","component_label":null,"condition":null,"field":"base_cast_time","fixed":0.7,"grant":"DespairPlayer","label":"Base cast time","raw_stat_id":"grant.cast_time","scope":"effect-static","unit":"seconds"}],"rg101-430699b1e71b3aec08199fa4":[{"component":"OilGrenadePlayer","component_label":null,"condition":"Each projectile fired spends one cooldown use","field":"base_cooldown_seconds","fixed":4,"grant":"OilGrenadePlayer","label":"Base cooldown","raw_stat_id":"grant.static.cooldown","scope":"effect-static","unit":"seconds"}],"rg101-693035a829e09a98d90012dd":[{"component":"DisengagePlayer","component_label":null,"condition":null,"field":"base_cooldown_seconds","fixed":1.5,"grant":"DisengagePlayer","label":"Base cooldown","raw_stat_id":"grant.static.cooldown","scope":"effect-static","unit":"seconds"}],"rg101-6b8073b9131c27c654cd2f66":[{"component":"ThrashingVinesPlayer","component_label":null,"field":"base_physical_damage_min","grant":"ThrashingVinesPlayer","levels":[[1,5],[2,7],[3,10],[4,13],[5,16],[6,20],[7,24],[8,29],[9,34],[10,39],[11,46],[12,53],[13,61],[14,70],[15,80],[16,91],[17,103],[18,117],[19,133],[20,151]],"scope":"statset-level","unit":"Physical damage"},{"component":"ThrashingVinesPlayer","component_label":null,"field":"base_physical_damage_max","grant":"ThrashingVinesPlayer","levels":[[1,8],[2,11],[3,15],[4,19],[5,24],[6,30],[7,36],[8,43],[9,51],[10,59],[11,69],[12,79],[13,91],[14,105],[15,120],[16,136],[17,155],[18,176],[19,200],[20,226]],"scope":"statset-level","unit":"Physical damage"}],"rg101-7856e1a78ea8d3fa9e0fa202":[{"component":"SnipersMarkPlayer","component_label":null,"condition":null,"field":"base_cooldown_seconds","fixed":6,"grant":"SnipersMarkPlayer","label":"Base cooldown","raw_stat_id":"grant.static.cooldown","scope":"effect-static","unit":"seconds"}],"rg101-806535c0f2d66487f7eec9c0":[{"component":"SupportExecutePlayerTwo","component_label":null,"condition":"Supported Skills; against enemies on Low Life","field":"execute_more_hit_damage_enemy_low_life","fixed":50,"grant":"SupportExecutePlayerTwo","label":"More Damage with Hits","raw_stat_id":"support_executioner_damage_vs_enemies_on_low_life_+%_final","scope":"effect-static","unit":"percent"}],"rg101-9080f969fae408679c77da5d":[{"component":"SupportMeleePhysicalDamagePlayer","component_label":null,"condition":"Supported Skills","field":"heavy_swing_more_melee_physical_damage","fixed":35,"grant":"SupportMeleePhysicalDamagePlayer","label":"More Melee Physical Damage","raw_stat_id":"support_melee_physical_damage_+%_final","scope":"effect-static","unit":"percent"},{"component":"SupportMeleePhysicalDamagePlayer","component_label":null,"condition":"Supported Skills","field":"heavy_swing_less_attack_speed","fixed":10,"grant":"SupportMeleePhysicalDamagePlayer","label":"Less Attack Speed","raw_stat_id":"support_melee_physical_damage_attack_speed_+%_final","scope":"effect-static","unit":"percent"}],"rg101-917b46be8f9b393627338527":[{"component":"ArchmagePlayer","component_label":null,"condition":"Non-Channelling Spells","field":"archmage_additional_mana_cost","grant":"ArchmagePlayer","label":"Additional Mana cost as % of maximum Mana","levels":[[1,8],[2,7.9],[3,7.8],[4,7.7],[5,7.6],[6,7.5],[7,7.4],[8,7.3],[9,7.2],[10,7.1],[11,7],[12,6.9],[13,6.8],[14,6.7],[15,6.6],[16,6.5],[17,6.4],[18,6.3],[19,6.2],[20,6.1]],"raw_stat_id":"archmage_max_mana_permyriad_to_add_to_non_channelled_spell_mana_cost","scope":"effect-level","unit":"percent"},{"component":"ArchmagePlayer","component_label":null,"condition":"Non-Channelling Spells; for each 100 maximum Mana you have","field":"archmage_extra_lightning_damage","fixed":4,"grant":"ArchmagePlayer","label":"Damage gained as extra Lightning damage","raw_stat_id":"archmage_all_damage_%_to_gain_as_lightning_to_grant_to_non_channelling_spells_per_100_max_mana","scope":"effect-static","unit":"percent"}],"rg101-92e170385e2da5afde0d0197":[{"component":"EmergencyReloadPlayer","component_label":null,"condition":null,"field":"base_cooldown_seconds","fixed":45,"grant":"EmergencyReloadPlayer","label":"Base cooldown","raw_stat_id":"grant.static.cooldown","scope":"effect-static","unit":"seconds"}],"rg101-96e78a165c3c7cb7dfba2536":[{"component":"FlashGrenadePlayer","component_label":null,"condition":"Each projectile fired spends one cooldown use.","field":"base_cooldown","fixed":5,"grant":"FlashGrenadePlayer","label":"Base cooldown","raw_stat_id":"grant.static.cooldown","scope":"effect-static","unit":"seconds"}],"rg101-9ad228821be86619bc47d781":[{"component":"FortifyingCryPlayer","component_label":null,"condition":null,"field":"base_warcry_time","fixed":0.8,"grant":"FortifyingCryPlayer","label":"Base Warcry time","raw_stat_id":"grant.cast_time","scope":"effect-static","unit":"seconds"},{"component":"FortifyingCryPlayer","component_label":null,"condition":"Spend one Endurance Charge to bypass the cooldown.","field":"base_cooldown","fixed":8,"grant":"FortifyingCryPlayer","label":"Base cooldown","raw_stat_id":"grant.static.cooldown","scope":"effect-static","unit":"seconds"}],"rg101-a8054380aa4fca13782cad06":[{"component":"FlameWallPlayer","component_label":null,"condition":null,"field":"base_cast_time","fixed":1,"grant":"FlameWallPlayer","label":"Base cast time","raw_stat_id":"grant.cast_time","scope":"effect-static","unit":"seconds"}],"rg101-ac27d57bd3b6f21d578d7214":[{"component":"WolfPouncePlayer","component_label":null,"condition":"Primary action only","field":"base_cooldown","grant":"WolfPouncePlayer","label":"Base cooldown","levels":[[1,6],[2,6],[3,6],[4,5.9],[5,5.9],[6,5.8],[7,5.8],[8,5.7],[9,5.7],[10,5.6],[11,5.6],[12,5.5],[13,5.5],[14,5.4],[15,5.4],[16,5.3],[17,5.3],[18,5.2],[19,5.2],[20,5.1]],"raw_stat_id":"grant.per_level.cooldown","scope":"grant-level","unit":"seconds"},{"component":"WolfPouncePlayer","component_label":null,"condition":"Pounce primary action","field":"minimum_use_time","fixed":0.5,"grant":"WolfPouncePlayer","label":"Minimum use time","raw_stat_id":"skill_minimum_use_time_ms","scope":"effect-static","unit":"seconds"},{"component":"WolfPouncePlayer","component_label":null,"condition":"Pounce primary action","field":"impact_radius","fixed":2,"grant":"WolfPouncePlayer","label":"Impact radius","raw_stat_id":"active_skill_base_area_of_effect_radius","scope":"effect-static","unit":"metres"}],"rg101-aca81492d75f34e5123b5d71":[{"component":"SupportHeftPlayer","component_label":null,"condition":"Supported Skills","field":"heft_more_maximum_physical_hit_damage","fixed":30,"grant":"SupportHeftPlayer","label":"More Maximum Physical Hit Damage","raw_stat_id":"support_heft_maximum_physical_damage_+%_final","scope":"effect-static","unit":"percent"}],"rg101-ae3647a0b5f49d483eb8564e":[{"component":"SupportIncreaseLimitPlayer","component_label":null,"condition":"Supported Skills","field":"overabundance_limit","fixed":1,"grant":"SupportIncreaseLimitPlayer","label":"Additional Limit","raw_stat_id":"base_limit_+","scope":"effect-static","unit":"count"},{"component":"SupportIncreaseLimitPlayer","component_label":null,"condition":"Supported Skills","field":"overabundance_less_skill_effect_duration","fixed":50,"grant":"SupportIncreaseLimitPlayer","label":"Less Skill Effect Duration","raw_stat_id":"support_limit_skill_effect_duration_+%_final","scope":"effect-static","unit":"percent"}],"rg101-aeefba7cacb0f1686ba9d582":[{"component":"SupportDeliberationPlayer","component_label":null,"condition":"Supported Skills","field":"deliberation_more_damage","fixed":20,"grant":"SupportDeliberationPlayer","label":"More Damage","raw_stat_id":"support_deliberation_damage_+%_final","scope":"effect-static","unit":"percent"},{"component":"SupportDeliberationPlayer","component_label":null,"condition":"While using Supported Skills","field":"deliberation_more_movement_speed_penalty","fixed":30,"grant":"SupportDeliberationPlayer","label":"More Movement Speed penalty","raw_stat_id":"support_deliberation_movement_speed_penalty_+%_final_while_performing_action","scope":"effect-static","unit":"percent"}],"rg101-b01c9f594e61ef75d17a38e3":[{"component":"SupportExecutePlayer","component_label":null,"condition":"Supported Skills; against enemies on Low Life","field":"execute_more_hit_damage_enemy_low_life","fixed":40,"grant":"SupportExecutePlayer","label":"More Damage with Hits","raw_stat_id":"support_executioner_damage_vs_enemies_on_low_life_+%_final","scope":"effect-static","unit":"percent"}],"rg101-b8da3ae623163f75c2b5ae64":[{"component":"FreezingMarkPlayer","component_label":null,"condition":null,"field":"base_use_time","fixed":0.5,"grant":"FreezingMarkPlayer","label":"Base use time","raw_stat_id":"grant.cast_time","scope":"effect-static","unit":"seconds"},{"component":"FreezingMarkPlayer","component_label":null,"condition":null,"field":"base_cooldown","fixed":0.5,"grant":"FreezingMarkPlayer","label":"Base cooldown","raw_stat_id":"grant.static.cooldown","scope":"effect-static","unit":"seconds"}],"rg101-c62fcf259b50432845b4fef3":[{"component":"BloodhoundsMarkPlayer","component_label":null,"condition":null,"field":"base_use_time","fixed":0.5,"grant":"BloodhoundsMarkPlayer","label":"Base use time","raw_stat_id":"grant.cast_time","scope":"effect-static","unit":"seconds"},{"component":"BloodhoundsMarkPlayer","component_label":null,"condition":null,"field":"base_cooldown","fixed":0.5,"grant":"BloodhoundsMarkPlayer","label":"Base cooldown","raw_stat_id":"grant.static.cooldown","scope":"effect-static","unit":"seconds"}],"rg101-db2966ef9f9ec08d4df84203":[{"component":"SeismicCryPlayer","component_label":null,"condition":null,"field":"base_warcry_time","fixed":0.8,"grant":"SeismicCryPlayer","label":"Base Warcry time","raw_stat_id":"grant.cast_time","scope":"effect-static","unit":"seconds"},{"component":"SeismicCryPlayer","component_label":null,"condition":"Spend one Endurance Charge to bypass the cooldown.","field":"base_cooldown","fixed":8,"grant":"SeismicCryPlayer","label":"Base cooldown","raw_stat_id":"grant.static.cooldown","scope":"effect-static","unit":"seconds"}],"rg101-e0cf3d46e52449872734969b":[{"component":"SupportElementalFocusPlayer","component_label":null,"condition":"Supported Skills cannot inflict Elemental Ailments","field":"elemental_focus_more_elemental_damage","fixed":25,"grant":"SupportElementalFocusPlayer","label":"More Elemental Damage","raw_stat_id":"support_gem_elemental_damage_+%_final","scope":"effect-static","unit":"percent"}],"rg101-e757ca5bca975a634bd5f87f":[{"component":"VoltaicMarkPlayer","component_label":null,"condition":null,"field":"base_use_time","fixed":0.5,"grant":"VoltaicMarkPlayer","label":"Base use time","raw_stat_id":"grant.cast_time","scope":"effect-static","unit":"seconds"},{"component":"VoltaicMarkPlayer","component_label":null,"condition":null,"field":"base_cooldown","fixed":0.5,"grant":"VoltaicMarkPlayer","label":"Base cooldown","raw_stat_id":"grant.static.cooldown","scope":"effect-static","unit":"seconds"}],"rg101-f1c1d0a27c7f0be1b38fdafd":[{"component":"DetonateDeadPlayer","component_label":null,"field":"base_fire_damage_min","grant":"DetonateDeadPlayer","levels":[[1,19],[2,21],[3,24],[4,28],[5,32],[6,36],[7,41],[8,46],[9,51],[10,57],[11,64],[12,70],[13,78],[14,85],[15,94],[16,103],[17,112],[18,123],[19,134],[20,145]],"scope":"statset-level","unit":"Fire damage"},{"component":"DetonateDeadPlayer","component_label":null,"field":"base_fire_damage_max","grant":"DetonateDeadPlayer","levels":[[1,28],[2,32],[3,37],[4,42],[5,48],[6,55],[7,62],[8,69],[9,77],[10,86],[11,95],[12,106],[13,116],[14,128],[15,141],[16,154],[17,168],[18,184],[19,200],[20,218]],"scope":"statset-level","unit":"Fire damage"}],"rg101-f1e6e16e2ed2f0a78f7e6046":[{"component":"ShockGrenadePlayer","component_label":null,"condition":"Each projectile fired spends one cooldown use.","field":"base_cooldown","fixed":4,"grant":"ShockGrenadePlayer","label":"Base cooldown","raw_stat_id":"grant.static.cooldown","scope":"effect-static","unit":"seconds"}],"rg101-fd81a803e550cce7c6bdadc4":[{"component":"EntanglePlayer","component_label":"Fissures","field":"base_physical_damage_min","grant":"EntanglePlayer","levels":[[1,4],[2,5],[3,7],[4,9],[5,11],[6,14],[7,17],[8,20],[9,24],[10,28],[11,32],[12,38],[13,44],[14,50],[15,58],[16,66],[17,75],[18,86],[19,98],[20,111]],"scope":"statset-level","unit":"Physical damage"},{"component":"EntanglePlayer","component_label":"Fissures","field":"base_physical_damage_max","grant":"EntanglePlayer","levels":[[1,6],[2,8],[3,10],[4,13],[5,17],[6,21],[7,25],[8,30],[9,36],[10,42],[11,49],[12,57],[13,65],[14,75],[15,86],[16,99],[17,113],[18,129],[19,147],[20,167]],"scope":"statset-level","unit":"Physical damage"}]}')
FOURTH_IDENTITIES = json.loads('{"rg101-080fce97139a8d2c851aebf1":["Metadata/Items/Gem/SkillGemGasGrenade","ToxicGrenadePlayer"],"rg101-0dac0bc5440a4194a32260bb":["Metadata/Items/Gem/SkillGemFrostDarts","FrostDartsPlayer"],"rg101-182c1e518ae4862886121d67":["Metadata/Items/Gems/SkillGemThunderstorm","ThunderstormPlayer"],"rg101-28d872fdd6921885fe9fec3b":["Metadata/Items/Gem/SkillGemWolfArcticHowl","WolfArcticHowlPlayer"],"rg101-28fe63ed53e623dd494036f6":["Metadata/Items/Gems/SupportGemExecuteThree","SupportExecutePlayerThree"],"rg101-2bb7a31ee2d654121b632031":["Metadata/Items/Gem/SkillGemElementalWeakness","ElementalWeaknessPlayer"],"rg101-2d2d7ae9a75556db1165bdc1":["Metadata/Items/Gems/SupportGemOverabundanceTwo","SupportIncreaseLimitPlayerTwo"],"rg101-3c998d9634edebe9d6b46f03":["Metadata/Items/Gems/SkillGemDespair","DespairPlayer"],"rg101-430699b1e71b3aec08199fa4":["Metadata/Items/Gem/SkillGemOilGrenade","OilGrenadePlayer"],"rg101-693035a829e09a98d90012dd":["Metadata/Items/Gems/SkillGemDisengage","DisengagePlayer"],"rg101-6b8073b9131c27c654cd2f66":["Metadata/Items/Gem/SkillGemThrashingVines","ThrashingVinesPlayer"],"rg101-7856e1a78ea8d3fa9e0fa202":["Metadata/Items/Gems/SkillGemSnipersMark","SnipersMarkPlayer"],"rg101-806535c0f2d66487f7eec9c0":["Metadata/Items/Gems/SupportGemExecuteTwo","SupportExecutePlayerTwo"],"rg101-9080f969fae408679c77da5d":["Metadata/Items/Gems/SupportGemHeavySwing","SupportMeleePhysicalDamagePlayer"],"rg101-917b46be8f9b393627338527":["Metadata/Items/Gem/SkillGemArchmage","ArchmagePlayer"],"rg101-92e170385e2da5afde0d0197":["Metadata/Items/Gem/SkillGemEmergencyReload","EmergencyReloadPlayer"],"rg101-96e78a165c3c7cb7dfba2536":["Metadata/Items/Gem/SkillGemFlashGrenade","FlashGrenadePlayer"],"rg101-9ad228821be86619bc47d781":["Metadata/Items/Gem/SkillGemFortifyingCry","FortifyingCryPlayer"],"rg101-a8054380aa4fca13782cad06":["Metadata/Items/Gems/SkillGemFlameWall","FlameWallPlayer"],"rg101-ac27d57bd3b6f21d578d7214":["Metadata/Items/Gems/SkillGemWolfPounce","WolfPouncePlayer"],"rg101-aca81492d75f34e5123b5d71":["Metadata/Items/Gem/SupportGemHeft","SupportHeftPlayer"],"rg101-ae3647a0b5f49d483eb8564e":["Metadata/Items/Gems/SupportGemOverabundance","SupportIncreaseLimitPlayer"],"rg101-aeefba7cacb0f1686ba9d582":["Metadata/Items/Gem/SupportGemDeliberation","SupportDeliberationPlayer"],"rg101-b01c9f594e61ef75d17a38e3":["Metadata/Items/Gems/SupportGemExecute","SupportExecutePlayer"],"rg101-b8da3ae623163f75c2b5ae64":["Metadata/Items/Gem/SkillGemFreezingMark","FreezingMarkPlayer"],"rg101-c62fcf259b50432845b4fef3":["Metadata/Items/Gem/SkillGemBloodhoundsMark","BloodhoundsMarkPlayer"],"rg101-db2966ef9f9ec08d4df84203":["Metadata/Items/Gems/SkillGemSeismicCry","SeismicCryPlayer"],"rg101-e0cf3d46e52449872734969b":["Metadata/Items/Gems/SupportGemElementalFocus","SupportElementalFocusPlayer"],"rg101-e757ca5bca975a634bd5f87f":["Metadata/Items/Gem/SkillGemVoltaicMark","VoltaicMarkPlayer"],"rg101-f1c1d0a27c7f0be1b38fdafd":["Metadata/Items/Gems/SkillGemDetonateDead","DetonateDeadPlayer"],"rg101-f1e6e16e2ed2f0a78f7e6046":["Metadata/Items/Gems/SkillGemVoltaicGrenade","ShockGrenadePlayer"],"rg101-fd81a803e550cce7c6bdadc4":["Metadata/Items/Gem/SkillGemEntangle","EntanglePlayer"]}')
FOURTH_PREIMAGE = json.loads('{"rg101-080fce97139a8d2c851aebf1":"16bc657bdbf3b5a3a6aaad42fb529af4506b70af2aebadc9f81ba8e1a81379d1","rg101-0dac0bc5440a4194a32260bb":"9a472d57a9dfc260ad76617a68b545426dd4413c27bd3b4cbc85cd3c74a98b95","rg101-182c1e518ae4862886121d67":"01d86a343c2de48cdb6911abda6c002375a3a9107ba3583359ae4241b33f1ddd","rg101-28d872fdd6921885fe9fec3b":"bb869c8d0b8b4b040b8c6b3117c411e13f52e96bd88017e07549cf455a5cf862","rg101-28fe63ed53e623dd494036f6":"22a7b57c26f39ed77a3ffac8a02818f1df2f14c0252fb3ba81ec6a726365bfeb","rg101-2bb7a31ee2d654121b632031":"c3e3d83aaf854b99441020f711303a983622bdb6da7bea31f8ec76788a996c55","rg101-2d2d7ae9a75556db1165bdc1":"cb8ecf11442c52b1f0ecfb00f1c403a5cfd71fbb23114aaba4b5de138d9972de","rg101-3c998d9634edebe9d6b46f03":"65012869b3883f9963fc263dbc0cc2f46d01676eff387f178fc70b75265fe914","rg101-430699b1e71b3aec08199fa4":"afec7efe4d9eb56d2e211cd4112de3c7ea65dd5318d6113f12f99b420d4d24ba","rg101-693035a829e09a98d90012dd":"be26cea2621d76b48c0ef92550c9b8e1bb9a2e41f0452360ca9474ee46708a8b","rg101-6b8073b9131c27c654cd2f66":"6d8aa37e2aaaf0bbbd8f2de391726374347a76ee891da0acaf57f57c841658e2","rg101-7856e1a78ea8d3fa9e0fa202":"0092991f6172060206ddb7c97bd4460e829ee8fd50920e606d93a0d0558a63a6","rg101-806535c0f2d66487f7eec9c0":"128fa9e126b4a8405ec07ed69c12dfd2a3c0a2175645f2d14898727c8f6aa915","rg101-9080f969fae408679c77da5d":"3afcdc07351e8d27a0a5d93a1b14cc12445b5258184dbe158388c0e80219f603","rg101-917b46be8f9b393627338527":"36dacf64306f293c1b30c32cd3061a4ff7986f5075abe5e7649243499749a7c9","rg101-92e170385e2da5afde0d0197":"88ab444df63e61dc4ccf3779a9e5ea754cbd2aca549f2d9b533a75c3b2a2a14b","rg101-96e78a165c3c7cb7dfba2536":"4bd8c551817d13fddd63565ca36527ebb1d660da6bfc9fe549f7e3181ccaebff","rg101-9ad228821be86619bc47d781":"b4ed5085842391d56eaf7f19af0dc4fca2a963fe1b659f9dea8279f702265e12","rg101-a8054380aa4fca13782cad06":"60c807ddc41e7c8b53d68582fa31e9658cba2e3faa1910be5f4311d9a48f39c7","rg101-ac27d57bd3b6f21d578d7214":"2c01a0f2ad3a9b7681cd0e0935294d7cd9f17586361b2419bcc17bde3d03ca16","rg101-aca81492d75f34e5123b5d71":"d22db936bd84f7a5ed24880a7e883cd6c3643a5ca706567d669de5d6fb3b637b","rg101-ae3647a0b5f49d483eb8564e":"1cdcd03275beab52cad6e73c3c8c3dfbc2f486384b45c4eaf4ce46dcfa5cf6ee","rg101-aeefba7cacb0f1686ba9d582":"3a9c769c68fdadb1b077085559908526884c7f55b08a65cff5fedc811dabca9d","rg101-b01c9f594e61ef75d17a38e3":"ee3c4bcf46bb41c65702e7552364c19b9477b77c8af66ec78fe51751ee05ad91","rg101-b8da3ae623163f75c2b5ae64":"6512d5abb962a0f9507797ac09a8837fa0723f9988e2dee05d139861113a714a","rg101-c62fcf259b50432845b4fef3":"d65605fda818c9b6c2ba13bdfeab37650bb315b2af79854ee2bc1ae14b365fd8","rg101-db2966ef9f9ec08d4df84203":"d9f257b636a9e962349883a5bc363236af0045641ea5a9dd5b783b869c6e132b","rg101-e0cf3d46e52449872734969b":"b72bfb6ce9013ef7e5febf719d677a40f4662182097f1fb635f616a773f0cff1","rg101-e757ca5bca975a634bd5f87f":"fd623abc444d950344262b7c2431af58d74e02cb4b2ebddf0b247e446a723f4f","rg101-f1c1d0a27c7f0be1b38fdafd":"4105a7afc82912d632df5ca49b4dea4a4950e2416483b07bf9622fcf4f71473d","rg101-f1e6e16e2ed2f0a78f7e6046":"52ab23396e0ed1b746bb8b3e19847763a9fc8ec1c7acc5a04d86e4e51753952e","rg101-fd81a803e550cce7c6bdadc4":"525d4e113a651c35314420e350077c744cec0646384d880cbb3ab475c732406c"}')
FOURTH_SHARDS = json.loads('{"0.73a37062faf74b42d1ac6930ce2319a8e25ffc79cef7268cc568cd77a07097a1.json":[24066,"73a37062faf74b42d1ac6930ce2319a8e25ffc79cef7268cc568cd77a07097a1"],"1.8b24722ef97b6bd16ff0a131377b6c768fb68faa4fa2c1bed15441ec44f26f49.json":[32958,"8b24722ef97b6bd16ff0a131377b6c768fb68faa4fa2c1bed15441ec44f26f49"],"2.90dac5173a0d80f91e1c5186e83f6b032bd7a2b5898c0dc8a7f8043db3206db5.json":[26100,"90dac5173a0d80f91e1c5186e83f6b032bd7a2b5898c0dc8a7f8043db3206db5"],"3.9039cdad68fb4b67a46e418093246bd9c868eff166780e71af1037b7095031e0.json":[25385,"9039cdad68fb4b67a46e418093246bd9c868eff166780e71af1037b7095031e0"],"4.1e75a4649102f59d9029fe509d4252cb9f6521acc77e226efbf383f2a38f763d.json":[37485,"1e75a4649102f59d9029fe509d4252cb9f6521acc77e226efbf383f2a38f763d"],"5.08180cd44fea02b270bd43a7103c10f0c874a7b506fd17e0313558f1049a9482.json":[30079,"08180cd44fea02b270bd43a7103c10f0c874a7b506fd17e0313558f1049a9482"],"6.5fd9c15d3bf9540645067478fd0dff38193e6a2c5a5618150fc3dd1e5296e06c.json":[19850,"5fd9c15d3bf9540645067478fd0dff38193e6a2c5a5618150fc3dd1e5296e06c"],"7.fb69281d421dc85f2b1b5a05bde1718451480c1bbed48ae5ff84ecbe336bc0a8.json":[27487,"fb69281d421dc85f2b1b5a05bde1718451480c1bbed48ae5ff84ecbe336bc0a8"],"8.db484329b8bda6c9150de986e55baa50d5edc838a0d0356e3e67c7f87eb828f5.json":[31012,"db484329b8bda6c9150de986e55baa50d5edc838a0d0356e3e67c7f87eb828f5"],"9.943386ec1cb73e2cd10d16b0ca20f4319de26a1882ce675408bf7e911f7c0824.json":[35610,"943386ec1cb73e2cd10d16b0ca20f4319de26a1882ce675408bf7e911f7c0824"],"a.8250683c9a3a986103bcace23d1cdd87c3c82d31a03f7d460271386a37b25976.json":[19216,"8250683c9a3a986103bcace23d1cdd87c3c82d31a03f7d460271386a37b25976"],"b.4fac7151d7d0037e85499a0ed5dfc17e00babb164e65249408f43477dded8917.json":[27832,"4fac7151d7d0037e85499a0ed5dfc17e00babb164e65249408f43477dded8917"],"c.ab6239120e16c968267f128da776b5c4ebcc636982f791fac08cf382e1a67dd8.json":[24444,"ab6239120e16c968267f128da776b5c4ebcc636982f791fac08cf382e1a67dd8"],"d.78c21e5aafcb0ba2e9727a52a7987509f6af9c2f4a1f05c52983ccacced799fb.json":[20768,"78c21e5aafcb0ba2e9727a52a7987509f6af9c2f4a1f05c52983ccacced799fb"],"e.9548349938df054699538e160c64c3b43b5b3b46818f94cc1f7f19860b41f8a6.json":[28662,"9548349938df054699538e160c64c3b43b5b3b46818f94cc1f7f19860b41f8a6"],"f.06a1759185f398b59bdf6155bc4ac93f8d8e0b29b7b819c59f91c48e95adbace.json":[21549,"06a1759185f398b59bdf6155bc4ac93f8d8e0b29b7b819c59f91c48e95adbace"]}')
FOURTH_SOURCE_NAMES = set(FOURTH_SHARDS) | {'manifest.json', BINDING_NAME}
FOURTH_PUBLIC_PINS = {f'{DIRECTORY}/{name}':pin for name,pin in FOURTH_SHARDS.items()}
FOURTH_PUBLIC_PINS[f'{DIRECTORY}/{FOURTH_MANIFEST_NAME}'] = [FOURTH_MANIFEST_BYTES, FOURTH_MANIFEST_SHA]
RETAINED_PUBLIC_PINS = RETAINED_PUBLIC_PINS | FOURTH_PUBLIC_PINS

FOURTH_LIMIT = 'Finite reviewed primary and support values retain their stated scope, level and condition.'
def _fourth_strip_one(rid,record):
    import copy
    r=copy.deepcopy(record);fields=FOURTH_FIELDS[rid]
    require(r['metadata']==FOURTH_IDENTITIES[rid][0] and r['primary_grant']==FOURTH_IDENTITIES[rid][1],'Exact fourth primary identity')
    require(len(r['fields'])>=len(fields) and canonical(r['fields'][-len(fields):])==canonical(fields),'Exact fourth finite fields')
    r['fields']=r['fields'][:-len(fields)]
    require(sha(canonical(r))==FOURTH_PREIMAGE[rid],'Exact fourth old record preimage')
    return r
def _fourth_strip(records):
    prior=dict(records)
    for rid in FOURTH_FIELDS:prior[rid]=_fourth_strip_one(rid,records[rid])
    return prior
def _fourth_reconstruct(payloads):
    import copy
    require(set(payloads)==set(FOURTH_PUBLIC_PINS),'Exact fourth public inventory')
    for name,pin in FOURTH_PUBLIC_PINS.items():check_pin(payloads[name],pin,128*1024 if name.endswith(FOURTH_MANIFEST_NAME) else 48*1024)
    m=decode(payloads[f'{DIRECTORY}/{FOURTH_MANIFEST_NAME}'])
    require(len(m['limits'])==8 and m['limits'][-1]==FOURTH_LIMIT,'Exact fourth scope')
    records={};docs={};previous=copy.deepcopy(m);previous['limits'].pop();old_payloads={}
    for b,ref in m['groups'].items():
        path=f'{DIRECTORY}/{b}.{ref["sha256"]}.json';require(path in payloads and [ref['bytes'],ref['sha256']]==FOURTH_PUBLIC_PINS[path],'Exact fourth group')
        d=decode(payloads[path]);require(d['bucket']==b and len(d['records'])==ref['count'] and not set(d['records'])&set(records),'Exact fourth shard')
        docs[b]=d;records.update(d['records'])
    old=_fourth_strip(records)
    for b,doc in docs.items():
        doc['records']={rid:old[rid] for rid in doc['records']}
        raw=canonical(doc);h=sha(raw);previous['groups'][b]={'bytes':len(raw),'sha256':h,'count':len(doc['records'])}
        old_payloads[f'{DIRECTORY}/{b}.{h}.json']=raw
    old_payloads[f'{DIRECTORY}/{NEXT_MANIFEST_NAME}']=canonical(previous)
    verified,old_core,older_payloads=_next_reconstruct(old_payloads)
    require(verified==old and len(records)==779 and sum(bool(r['fields']) for r in records.values())==750 and sum(len(f['levels']) if 'levels' in f else 1 for r in records.values() for f in r['fields'])==6505,'Exact fourth current roster/count')
    return records,old,old_payloads,old_core
def _fourth_bindings(bindings,records,old,old_core,ledger):
    check_pin(canonical(binding_document(bindings,FOURTH_MANIFEST_SHA)),FOURTH_BINDING_PIN,96*1024)
    # Exact third-generation owner tuples are unchanged (only manifest binding digest).
    prior=_next_old_bindings(bindings,old,old_core,ledger)
    require(len(bindings)==574 and sum(v[-1] for v in bindings.values())==572 and all(v[-1]==bool(records[v[0]]['fields']) for v in bindings.values()),'Exact fourth owner identity')
    return prior
def assemble_fourth_current_gems(source,ledger):
    folder=source/DIRECTORY
    if not folder.exists():
        require(not folder.is_symlink(),'Linked current gem directory')
        return {},{},{}
    require(folder.is_dir() and not folder.is_symlink() and {p.name for p in folder.iterdir()}==FOURTH_SOURCE_NAMES,'Exact fourth authored directory')
    payloads={path:read_exact(source,f'{DIRECTORY}/manifest.json' if path.endswith(FOURTH_MANIFEST_NAME) else path,pin,128*1024 if path.endswith(FOURTH_MANIFEST_NAME) else 48*1024) for path,pin in FOURTH_PUBLIC_PINS.items()}
    records,old,oldpayloads,old_core=_fourth_reconstruct(payloads)
    b=decode(read_exact(source,f'{DIRECTORY}/{BINDING_NAME}',FOURTH_BINDING_PIN,96*1024))
    require(b==binding_document(b['bindings'],FOURTH_MANIFEST_SHA),'Exact fourth binding manifest')
    bindings=b['bindings'];prior=_fourth_bindings(bindings,records,old,old_core,ledger)
    validate_source_owners(source,prior,old_core,ledger);_next_support_source(source,ledger,old_core)
    return {'sha256':FOURTH_MANIFEST_SHA,'bytes':FOURTH_MANIFEST_BYTES},bindings,payloads
def validate_fourth_output(root,manifest,bindings,ledger):
    require(manifest=={'sha256':FOURTH_MANIFEST_SHA,'bytes':FOURTH_MANIFEST_BYTES},'Exact fourth manifest pin')
    payloads={path:read_exact(root,path,pin,128*1024 if path.endswith(FOURTH_MANIFEST_NAME) else 48*1024) for path,pin in FOURTH_PUBLIC_PINS.items()}
    records,old,_,old_core=_fourth_reconstruct(payloads);_fourth_bindings(bindings,records,old,old_core,ledger)
    return set(payloads)
def fourth_selftest(payloads,bindings,ledger):
    import copy
    records,old,prior_payloads,old_core=_fourth_reconstruct(payloads)
    _fourth_bindings(bindings,records,old,old_core,ledger)
    next_selftest(prior_payloads,bindings,ledger)
    n=0
    def reject(fn):
        nonlocal n
        try:fn()
        except (ValueError,KeyError,TypeError):n+=1
        else:raise ValueError('Fourth finite negative accepted')
    for rid in FOURTH_FIELDS:
        for mode in ('omit','value','unit','grant','component','label','condition','level','old-core','extra'):
            r=copy.deepcopy(records[rid]);f=r['fields'][-1]
            if mode=='omit':r['fields'].pop()
            elif mode=='value':
                if 'levels' in f:f['levels'][0][1]+=1
                else:f['fixed']+=1
            elif mode=='unit':f['unit']='other'
            elif mode=='grant':f['grant']='OtherPlayer'
            elif mode=='component':f['component']='OtherPlayer'
            elif mode=='label':f['component_label']='Other'
            elif mode=='condition':f['condition']='Unsupported'
            elif mode=='level':f['levels']=[[21,1]]
            elif mode=='old-core':r['fields'][0]['unit']='Other'
            elif mode=='extra':r['fields'].append(f.copy())
            reject(lambda:_fourth_strip_one(rid,r))
    require(n==10*len(FOURTH_FIELDS),'Exact fourth negative count')
third_assemble_current_gems=assemble_current_gems
third_validate_current_gem_output=validate_current_gem_output
third_selftest=selftest
def assemble_current_gems(source,ledger):
    return assemble_fourth_current_gems(source,ledger)
def validate_current_gem_output(root,manifest,bindings,ledger):
    if manifest=={'sha256':FOURTH_MANIFEST_SHA,'bytes':FOURTH_MANIFEST_BYTES}:
        return validate_fourth_output(root,manifest,bindings,ledger)
    return third_validate_current_gem_output(root,manifest,bindings,ledger)
def selftest(payloads,bindings,ledger):
    return fourth_selftest(payloads,bindings,ledger)

# Exact fifth finite current generation. All published prior readers remain unchanged.
FIFTH_MANIFEST_SHA = '734961a59dabddbcf52199b51644e93b8636a27fdda36367cf7f6d2f0091eef2'
FIFTH_MANIFEST_BYTES = 102871
FIFTH_MANIFEST_NAME = f"manifest.{FIFTH_MANIFEST_SHA}.json"
FIFTH_BINDING_PIN = json.loads('[91211,"e444babcaea470dda4848daf7d2085cf589a2a4c44d96acf7f9ca3d552e790a8"]')
FIFTH_FIELDS = json.loads('{"rg101-053fdc43df7dee4500087144":[{"component":"SupportHardyTotemsPlayerTwo","component_label":null,"condition":"Totems created by supported skills","field":"support_totem_life_+%_final","fixed":50,"grant":"SupportHardyTotemsPlayerTwo","label":"More maximum Life","raw_stat_id":"support_totem_life_+%_final","scope":"effect-static","unit":"percent"}],"rg101-05f31f3f856d32320c09971a":[{"component":"SupportUrgentTotemsPlayer","component_label":null,"condition":"Supported skills","field":"summon_totem_cast_speed_+%","fixed":80,"grant":"SupportUrgentTotemsPlayer","label":"Increased Totem placement speed","raw_stat_id":"summon_totem_cast_speed_+%","scope":"effect-static","unit":"percent"}],"rg101-075b343daec010217a7635f4":[{"component":"SupportIgniteDurationPlayerTwo","component_label":null,"condition":"Supported skills","field":"ignite_duration_+%","fixed":100,"grant":"SupportIgniteDurationPlayerTwo","label":"Increased Ignite duration on enemies","raw_stat_id":"ignite_duration_+%","scope":"effect-static","unit":"percent"}],"rg101-0bc5e3b2c5acb4336812cea5":[{"component":"SupportMagnifiedAreaPlayer","component_label":null,"condition":"Supported skills","field":"base_skill_area_of_effect_+%","fixed":35,"grant":"SupportMagnifiedAreaPlayer","label":"Increased Area of Effect","raw_stat_id":"base_skill_area_of_effect_+%","scope":"effect-static","unit":"percent"}],"rg101-0d5af85b1831650edaeb5d3a":[{"component":"SupportHardyTotemsPlayer","component_label":null,"condition":"Totems created by supported skills","field":"support_totem_life_+%_final","fixed":40,"grant":"SupportHardyTotemsPlayer","label":"More maximum Life","raw_stat_id":"support_totem_life_+%_final","scope":"effect-static","unit":"percent"}],"rg101-1665e302bc14e570a71ba062":[{"component":"SupportLoyaltyPlayer","component_label":null,"condition":"Damage you take from hits; supported Companions","field":"support_loyalty_parent_damage_takes_%_from_companion_life","fixed":10,"grant":"SupportLoyaltyPlayer","label":"Hit damage taken from Companion Life before yours","raw_stat_id":"support_loyalty_parent_damage_takes_%_from_companion_life","scope":"effect-static","unit":"percent"},{"component":"SupportLoyaltyPlayer","component_label":null,"condition":"Minions from supported skills","field":"support_trusty_companion_minion_life_+%_final","fixed":30,"grant":"SupportLoyaltyPlayer","label":"Less maximum Life","raw_stat_id":"support_trusty_companion_minion_life_+%_final","scope":"effect-static","unit":"percent"}],"rg101-1803662c3d8dc705df90f791":[{"component":"SupportAmmoConservationPlayer","component_label":null,"condition":"Bolts fired by supported crossbow attacks","field":"crossbow_attack_%_chance_to_not_consume_ammo","fixed":20,"grant":"SupportAmmoConservationPlayer","label":"Chance not to expend ammunition","raw_stat_id":"crossbow_attack_%_chance_to_not_consume_ammo","scope":"effect-static","unit":"percent"}],"rg101-1a3832abaf225e0090e0f9d3":[{"component":"SupportStunPlayerTwo","component_label":null,"condition":"Hits with supported skills","field":"support_overpower_hit_damage_stun_multiplier_+%_final","fixed":70,"grant":"SupportStunPlayerTwo","label":"More Stun buildup","raw_stat_id":"support_overpower_hit_damage_stun_multiplier_+%_final","scope":"effect-static","unit":"percent"}],"rg101-28561ce52c56676d29f2333c":[{"component":"SupportStunPlayer","component_label":null,"condition":"Hits with supported skills","field":"support_overpower_hit_damage_stun_multiplier_+%_final","fixed":50,"grant":"SupportStunPlayer","label":"More Stun buildup","raw_stat_id":"support_overpower_hit_damage_stun_multiplier_+%_final","scope":"effect-static","unit":"percent"}],"rg101-29c42b2868b4276a4186268b":[{"component":"SupportDeadlyPoisonPlayerTwo","component_label":null,"condition":"Supported skills","field":"support_deadly_poison_hit_damage_+%_final","fixed":30,"grant":"SupportDeadlyPoisonPlayerTwo","label":"Less Damage with Hits","raw_stat_id":"support_deadly_poison_hit_damage_+%_final","scope":"effect-static","unit":"percent"},{"component":"SupportDeadlyPoisonPlayerTwo","component_label":null,"condition":"Poison inflicted with supported skills","field":"support_deadly_poison_poison_effect_+%_final","fixed":100,"grant":"SupportDeadlyPoisonPlayerTwo","label":"More Poison magnitude","raw_stat_id":"support_deadly_poison_poison_effect_+%_final","scope":"effect-static","unit":"percent"}],"rg101-2e45b1774b0b894137c589fc":[{"component":"SupportAftershockChancePlayerTwo","component_label":null,"condition":"Supported skills","field":"slam_aftershock_chance_%","fixed":35,"grant":"SupportAftershockChancePlayerTwo","label":"Surpassing chance to cause an Aftershock","raw_stat_id":"slam_aftershock_chance_%","scope":"effect-static","unit":"percent"}],"rg101-353e2ba94ce6780089c1007c":[{"component":"SupportMagnifiedAreaPlayerTwo","component_label":null,"condition":"Supported skills","field":"base_skill_area_of_effect_+%","fixed":45,"grant":"SupportMagnifiedAreaPlayerTwo","label":"Increased Area of Effect","raw_stat_id":"base_skill_area_of_effect_+%","scope":"effect-static","unit":"percent"}],"rg101-3cc60900478765529f3c892b":[{"component":"SupportBiddingPlayer","component_label":null,"condition":"Command Skills of supported Minions","field":"minion_command_skill_cooldown_speed_+%","fixed":20,"grant":"SupportBiddingPlayer","label":"Increased cooldown recovery rate","raw_stat_id":"minion_command_skill_cooldown_speed_+%","scope":"effect-static","unit":"percent"},{"component":"SupportBiddingPlayer","component_label":null,"condition":"Command Skills of supported Minions","field":"support_command_skill_damage_+%_final","fixed":20,"grant":"SupportBiddingPlayer","label":"More damage","raw_stat_id":"support_command_skill_damage_+%_final","scope":"effect-static","unit":"percent"}],"rg101-56ae9d7cac06a4450b3a645b":[{"component":"SupportDeepCutsPlayerTwo","component_label":null,"condition":"Supported skills","field":"support_deep_cuts_hit_damage_+%_final","fixed":30,"grant":"SupportDeepCutsPlayerTwo","label":"Less Damage with Hits","raw_stat_id":"support_deep_cuts_hit_damage_+%_final","scope":"effect-static","unit":"percent"},{"component":"SupportDeepCutsPlayerTwo","component_label":null,"condition":"Bleeding inflicted with supported skills","field":"support_deep_cuts_bleeding_effect_+%_final","fixed":100,"grant":"SupportDeepCutsPlayerTwo","label":"More Bleeding magnitude","raw_stat_id":"support_deep_cuts_bleeding_effect_+%_final","scope":"effect-static","unit":"percent"}],"rg101-693f22b0781a309a101cf466":[{"component":"SupportRapidCastingPlayerTwo","component_label":null,"condition":"Supported skills","field":"base_cast_speed_+%","fixed":20,"grant":"SupportRapidCastingPlayerTwo","label":"Increased cast speed","raw_stat_id":"base_cast_speed_+%","scope":"effect-static","unit":"percent"}],"rg101-92d6f5d31cdee8c0b1148dba":[{"component":"SupportFreezePlayer","component_label":null,"condition":"Supported skills","field":"support_hypothermia_hit_damage_freeze_multiplier_+%_final","fixed":50,"grant":"SupportFreezePlayer","label":"More Freeze buildup","raw_stat_id":"support_hypothermia_hit_damage_freeze_multiplier_+%_final","scope":"effect-static","unit":"percent"}],"rg101-9a9b78fe3105762f9da46189":[{"component":"SupportDrainedAilmentPlayer","component_label":null,"condition":"Consumes all Ailments of a random type on target when inflicting a damage-over-time Debuff; bonus only if any Ailments consumed","field":"support_drained_ailment_damage_over_time_+%_final_if_ailment_consumed","fixed":35,"grant":"SupportDrainedAilmentPlayer","label":"More Damage of inflicted damage-over-time Debuff","raw_stat_id":"support_drained_ailment_damage_over_time_+%_final_if_ailment_consumed","scope":"effect-static","unit":"percent"}],"rg101-9b06df34d3c3276a7012e934":[{"component":"SupportAftershockChancePlayer","component_label":null,"condition":"Supported skills","field":"slam_aftershock_chance_%","fixed":25,"grant":"SupportAftershockChancePlayer","label":"Surpassing chance to cause an Aftershock","raw_stat_id":"slam_aftershock_chance_%","scope":"effect-static","unit":"percent"}],"rg101-a20dfde9f487542cc1cb3023":[{"component":"SupportRapidCastingPlayer","component_label":null,"condition":"Supported skills","field":"base_cast_speed_+%","fixed":15,"grant":"SupportRapidCastingPlayer","label":"Increased cast speed","raw_stat_id":"base_cast_speed_+%","scope":"effect-static","unit":"percent"}],"rg101-a94b90190e9570444d90efe5":[{"component":"SupportAmmoConservationPlayerTwo","component_label":null,"condition":"Bolts fired by supported crossbow attacks","field":"crossbow_attack_%_chance_to_not_consume_ammo","fixed":25,"grant":"SupportAmmoConservationPlayerTwo","label":"Chance not to expend ammunition","raw_stat_id":"crossbow_attack_%_chance_to_not_consume_ammo","scope":"effect-static","unit":"percent"}],"rg101-aefcad002a0a9d632f841e98":[{"component":"SupportShockConductionPlayer","component_label":null,"condition":"Supported Shocking Hits; additional enemies in a 2.5 metre radius","field":"support_%_chance_to_shock_nearby_enemy_on_shock","fixed":50,"grant":"SupportShockConductionPlayer","label":"Chance to also Shock nearby enemies","raw_stat_id":"support_%_chance_to_shock_nearby_enemy_on_shock","scope":"effect-static","unit":"percent"},{"component":"SupportShockConductionPlayer","component_label":null,"condition":"Supported Shocking Hits have a 50% chance to also Shock enemies in this radius","field":"shock_nearby_enemy_base_area_of_effect_radius","fixed":2.5,"grant":"SupportShockConductionPlayer","label":"Radius for additional Shock","raw_stat_id":"shock_nearby_enemy_base_area_of_effect_radius","scope":"effect-static","unit":"metres"}],"rg101-b2ea72050493488a4cdba265":[{"component":"SupportLastingShockPlayer","component_label":null,"condition":"Supported skills","field":"shock_duration_+%","fixed":100,"grant":"SupportLastingShockPlayer","label":"Increased Shock duration","raw_stat_id":"shock_duration_+%","scope":"effect-static","unit":"percent"},{"component":"SupportLastingShockPlayer","component_label":null,"condition":"Supported skills","field":"support_lasting_shock_chance_to_shock_+%_final","fixed":30,"grant":"SupportLastingShockPlayer","label":"Less Chance to Shock","raw_stat_id":"support_lasting_shock_chance_to_shock_+%_final","scope":"effect-static","unit":"percent"}],"rg101-b6077f21b26beaad401082a1":[{"component":"SupportBoundlessEnergyPlayer","component_label":null,"condition":"Supported skills","field":"energy_generated_+%","fixed":35,"grant":"SupportBoundlessEnergyPlayer","label":"Increased Energy gained","raw_stat_id":"energy_generated_+%","scope":"effect-static","unit":"percent"}],"rg101-b8a3ac0fe3d705b392270543":[{"component":"SupportConcentratedAreaPlayer","component_label":null,"condition":"Supported skills","field":"support_area_concentrate_area_damage_+%_final","fixed":30,"grant":"SupportConcentratedAreaPlayer","label":"More area damage","raw_stat_id":"support_area_concentrate_area_damage_+%_final","scope":"effect-static","unit":"percent"},{"component":"SupportConcentratedAreaPlayer","component_label":null,"condition":"Supported skills","field":"support_concentrated_effect_skill_area_of_effect_+%_final","fixed":50,"grant":"SupportConcentratedAreaPlayer","label":"Less Area of Effect","raw_stat_id":"support_concentrated_effect_skill_area_of_effect_+%_final","scope":"effect-static","unit":"percent"}],"rg101-b8f713d5f5a5c9737b30a221":[{"component":"SupportBoundlessEnergyPlayerTwo","component_label":null,"condition":"Supported skills","field":"energy_generated_+%","fixed":45,"grant":"SupportBoundlessEnergyPlayerTwo","label":"Increased Energy gained","raw_stat_id":"energy_generated_+%","scope":"effect-static","unit":"percent"}],"rg101-b93c4b11ee3a812df013e267":[{"component":"SupportMinionInstabilityPlayer","component_label":null,"condition":"Minions from supported skills explode when reduced to Low Life; damage to surrounding enemies","field":"explode_on_low_life_%_maximum_life_to_deal","fixed":15,"grant":"SupportMinionInstabilityPlayer","label":"Fire damage as a percentage of Minion maximum Life","raw_stat_id":"explode_on_low_life_%_maximum_life_to_deal","scope":"effect-static","unit":"percent"}],"rg101-b95774b061acceeabaf490f7":[{"component":"SupportHeightenedAccuracyPlayer","component_label":null,"condition":"Supported skills","field":"support_additional_accurary_rating_+%_final","fixed":50,"grant":"SupportHeightenedAccuracyPlayer","label":"More Accuracy Rating","raw_stat_id":"support_additional_accurary_rating_+%_final","scope":"effect-static","unit":"percent"}],"rg101-bbaf0d76cec801242ee60f00":[{"component":"SupportNimbleReloadPlayer","component_label":null,"condition":"Supported skills","field":"reload_speed_+%","fixed":60,"grant":"SupportNimbleReloadPlayer","label":"Increased crossbow reload speed","raw_stat_id":"reload_speed_+%","scope":"effect-static","unit":"percent"}],"rg101-bd25abc708afb0374c9bc299":[{"component":"SupportElementalArmamentPlayerTwo","component_label":null,"condition":"Supported skills","field":"support_attack_skills_elemental_damage_+%_final","fixed":25,"grant":"SupportElementalArmamentPlayerTwo","label":"More Elemental attack damage","raw_stat_id":"support_attack_skills_elemental_damage_+%_final","scope":"effect-static","unit":"percent"}],"rg101-c04debbd214fee7a9db207a7":[{"component":"SupportShockPlayer","component_label":null,"condition":"Supported skills","field":"support_conduction_chance_to_shock_+%_final","fixed":100,"grant":"SupportShockPlayer","label":"More Chance to Shock","raw_stat_id":"support_conduction_chance_to_shock_+%_final","scope":"effect-static","unit":"percent"}],"rg101-c085a6a1202ca8ba8b83377d":[{"component":"SupportHourglassPlayer","component_label":null,"condition":"Damaging skills you use yourself that do not already have a cooldown","field":"support_hourglass_damage_+%_final","fixed":30,"grant":"SupportHourglassPlayer","label":"More damage","raw_stat_id":"support_hourglass_damage_+%_final","scope":"effect-static","unit":"percent"},{"component":"SupportHourglassPlayer","component_label":null,"condition":"Damaging skills you use yourself that do not already have a cooldown","field":"support_hourglass_display_cooldown_time_ms","fixed":10.0,"grant":"SupportHourglassPlayer","label":"Cooldown gained","raw_stat_id":"support_hourglass_display_cooldown_time_ms","scope":"effect-static","unit":"seconds"}],"rg101-d3bb459a9729b0a8fdce0cfd":[{"component":"SupportDeepCutsPlayer","component_label":null,"condition":"Supported skills","field":"support_deep_cuts_hit_damage_+%_final","fixed":25,"grant":"SupportDeepCutsPlayer","label":"Less Damage with Hits","raw_stat_id":"support_deep_cuts_hit_damage_+%_final","scope":"effect-static","unit":"percent"},{"component":"SupportDeepCutsPlayer","component_label":null,"condition":"Bleeding inflicted with supported skills","field":"support_deep_cuts_bleeding_effect_+%_final","fixed":75,"grant":"SupportDeepCutsPlayer","label":"More Bleeding magnitude","raw_stat_id":"support_deep_cuts_bleeding_effect_+%_final","scope":"effect-static","unit":"percent"}],"rg101-d4bb658ac7c594173d7321c5":[{"component":"SupportEscalatingPoisonPlayer","component_label":null,"condition":"Supported skills","field":"number_of_additional_poison_stacks","fixed":1,"grant":"SupportEscalatingPoisonPlayer","label":"Additional simultaneous Poisons on targets","raw_stat_id":"number_of_additional_poison_stacks","scope":"effect-static","unit":"count"},{"component":"SupportEscalatingPoisonPlayer","component_label":null,"condition":"Supported skills","field":"support_multi_poison_poison_duration_+%_final","fixed":20,"grant":"SupportEscalatingPoisonPlayer","label":"Less Poison duration","raw_stat_id":"support_multi_poison_poison_duration_+%_final","scope":"effect-static","unit":"percent"}],"rg101-d5145a4460506ccf84ef8b32":[{"component":"SupportBiddingPlayerTwo","component_label":null,"condition":"Command Skills of supported Minions","field":"minion_command_skill_cooldown_speed_+%","fixed":30,"grant":"SupportBiddingPlayerTwo","label":"Increased cooldown recovery rate","raw_stat_id":"minion_command_skill_cooldown_speed_+%","scope":"effect-static","unit":"percent"},{"component":"SupportBiddingPlayerTwo","component_label":null,"condition":"Command Skills of supported Minions","field":"support_command_skill_damage_+%_final","fixed":30,"grant":"SupportBiddingPlayerTwo","label":"More damage","raw_stat_id":"support_command_skill_damage_+%_final","scope":"effect-static","unit":"percent"}],"rg101-d67f483853de8dad05a07a2c":[{"component":"SupportDeadlyPoisonPlayer","component_label":null,"condition":"Supported skills","field":"support_deadly_poison_hit_damage_+%_final","fixed":25,"grant":"SupportDeadlyPoisonPlayer","label":"Less Damage with Hits","raw_stat_id":"support_deadly_poison_hit_damage_+%_final","scope":"effect-static","unit":"percent"},{"component":"SupportDeadlyPoisonPlayer","component_label":null,"condition":"Poison inflicted with supported skills","field":"support_deadly_poison_poison_effect_+%_final","fixed":75,"grant":"SupportDeadlyPoisonPlayer","label":"More Poison magnitude","raw_stat_id":"support_deadly_poison_poison_effect_+%_final","scope":"effect-static","unit":"percent"}],"rg101-e8863172308feaa9e3db86ff":[{"component":"SupportIntenseAgonyPlayer","component_label":null,"condition":"Inflicted on full-life enemies by supported skills","field":"support_chaotic_assassination_damage_over_time_+%_final_against_full_life_enemies","fixed":50,"grant":"SupportIntenseAgonyPlayer","label":"More Non-Ailment damage-over-time Debuff damage","raw_stat_id":"support_chaotic_assassination_damage_over_time_+%_final_against_full_life_enemies","scope":"effect-static","unit":"percent"},{"component":"SupportIntenseAgonyPlayer","component_label":null,"condition":"Supported skills","field":"support_chaotic_assassination_skill_effect_duration_+%_final","fixed":25,"grant":"SupportIntenseAgonyPlayer","label":"Less Skill Effect Duration","raw_stat_id":"support_chaotic_assassination_skill_effect_duration_+%_final","scope":"effect-static","unit":"percent"}],"rg101-ea2c3172320211c9ae0cbec7":[{"component":"SupportElementalArmamentPlayer","component_label":null,"condition":"Supported skills","field":"support_attack_skills_elemental_damage_+%_final","fixed":20,"grant":"SupportElementalArmamentPlayer","label":"More Elemental attack damage","raw_stat_id":"support_attack_skills_elemental_damage_+%_final","scope":"effect-static","unit":"percent"}],"rg101-eee5a6176bb0cf10fbb3b6a2":[{"component":"SupportUrgentTotemsPlayerTwo","component_label":null,"condition":"Supported skills","field":"summon_totem_cast_speed_+%","fixed":100,"grant":"SupportUrgentTotemsPlayerTwo","label":"Increased Totem placement speed","raw_stat_id":"summon_totem_cast_speed_+%","scope":"effect-static","unit":"percent"}],"rg101-f60ae2a34a8254370843838a":[{"component":"SupportLastingFrostPlayer","component_label":null,"condition":"Supported skills","field":"freeze_duration_+%","fixed":50,"grant":"SupportLastingFrostPlayer","label":"Increased Freeze duration on enemies","raw_stat_id":"freeze_duration_+%","scope":"effect-static","unit":"percent"}],"rg101-fb1dfe6ad5d44a92d131e227":[{"component":"SupportStunPlayerThree","component_label":null,"condition":"Hits with supported skills","field":"support_overpower_hit_damage_stun_multiplier_+%_final","fixed":300,"grant":"SupportStunPlayerThree","label":"More Stun buildup","raw_stat_id":"support_overpower_hit_damage_stun_multiplier_+%_final","scope":"effect-static","unit":"percent"},{"component":"SupportStunPlayerThree","component_label":null,"condition":"Supported skills","field":"support_overpower_damage_+%_final","fixed":50,"grant":"SupportStunPlayerThree","label":"Less Damage","raw_stat_id":"support_overpower_damage_+%_final","scope":"effect-static","unit":"percent"}]}')
FIFTH_IDENTITIES = json.loads('{"rg101-053fdc43df7dee4500087144":["Metadata/Items/Gem/SupportGemHardyTotemsTwo","SupportHardyTotemsPlayerTwo"],"rg101-05f31f3f856d32320c09971a":["Metadata/Items/Gem/SupportGemAncestralUrgency","SupportUrgentTotemsPlayer"],"rg101-075b343daec010217a7635f4":["Metadata/Items/Gems/SupportGemEternalFlameTwo","SupportIgniteDurationPlayerTwo"],"rg101-0bc5e3b2c5acb4336812cea5":["Metadata/Items/Gems/SupportGemMagnifiedEffect","SupportMagnifiedAreaPlayer"],"rg101-0d5af85b1831650edaeb5d3a":["Metadata/Items/Gem/SupportGemHardyTotems","SupportHardyTotemsPlayer"],"rg101-1665e302bc14e570a71ba062":["Metadata/Items/Gem/SupportGemLoyalty","SupportLoyaltyPlayer"],"rg101-1803662c3d8dc705df90f791":["Metadata/Items/Gem/SupportGemAmmoConservation","SupportAmmoConservationPlayer"],"rg101-1a3832abaf225e0090e0f9d3":["Metadata/Items/Gems/SupportGemOverpowerTwo","SupportStunPlayerTwo"],"rg101-28561ce52c56676d29f2333c":["Metadata/Items/Gems/SupportGemOverpower","SupportStunPlayer"],"rg101-29c42b2868b4276a4186268b":["Metadata/Items/Gems/SupportGemDeadlyPoisonTwo","SupportDeadlyPoisonPlayerTwo"],"rg101-2e45b1774b0b894137c589fc":["Metadata/Items/Gems/SupportGemAftershockTwo","SupportAftershockChancePlayerTwo"],"rg101-353e2ba94ce6780089c1007c":["Metadata/Items/Gems/SupportGemMagnifiedEffectTwo","SupportMagnifiedAreaPlayerTwo"],"rg101-3cc60900478765529f3c892b":["Metadata/Items/Gem/SupportGemBidding","SupportBiddingPlayer"],"rg101-56ae9d7cac06a4450b3a645b":["Metadata/Items/Gems/SupportGemDeepCutsTwo","SupportDeepCutsPlayerTwo"],"rg101-693f22b0781a309a101cf466":["Metadata/Items/Gems/SupportGemArcaneTempoTwo","SupportRapidCastingPlayerTwo"],"rg101-92d6f5d31cdee8c0b1148dba":["Metadata/Items/Gems/SupportGemGlaciation","SupportFreezePlayer"],"rg101-9a9b78fe3105762f9da46189":["Metadata/Items/Gems/SupportGemDrainAilments","SupportDrainedAilmentPlayer"],"rg101-9b06df34d3c3276a7012e934":["Metadata/Items/Gems/SupportGemAftershock","SupportAftershockChancePlayer"],"rg101-a20dfde9f487542cc1cb3023":["Metadata/Items/Gems/SupportGemArcaneTempo","SupportRapidCastingPlayer"],"rg101-a94b90190e9570444d90efe5":["Metadata/Items/Gem/SupportGemAmmoConservationTwo","SupportAmmoConservationPlayerTwo"],"rg101-aefcad002a0a9d632f841e98":["Metadata/Items/Gems/SupportGemCoursingCurrent","SupportShockConductionPlayer"],"rg101-b2ea72050493488a4cdba265":["Metadata/Items/Gems/SupportGemLastingShock","SupportLastingShockPlayer"],"rg101-b6077f21b26beaad401082a1":["Metadata/Items/Gem/SupportGemImpetus","SupportBoundlessEnergyPlayer"],"rg101-b8a3ac0fe3d705b392270543":["Metadata/Items/Gems/SupportGemConcentratedEffect","SupportConcentratedAreaPlayer"],"rg101-b8f713d5f5a5c9737b30a221":["Metadata/Items/Gem/SupportGemImpetusTwo","SupportBoundlessEnergyPlayerTwo"],"rg101-b93c4b11ee3a812df013e267":["Metadata/Items/Gem/SupportGemMinionInstability","SupportMinionInstabilityPlayer"],"rg101-b95774b061acceeabaf490f7":["Metadata/Items/Gems/SupportGemBullseye","SupportHeightenedAccuracyPlayer"],"rg101-bbaf0d76cec801242ee60f00":["Metadata/Items/Gem/SupportGemNimbleReload","SupportNimbleReloadPlayer"],"rg101-bd25abc708afb0374c9bc299":["Metadata/Items/Gems/SupportGemPrimalArmamentTwo","SupportElementalArmamentPlayerTwo"],"rg101-c04debbd214fee7a9db207a7":["Metadata/Items/Gems/SupportGemConduction","SupportShockPlayer"],"rg101-c085a6a1202ca8ba8b83377d":["Metadata/Items/Gems/SupportGemHourglass","SupportHourglassPlayer"],"rg101-d3bb459a9729b0a8fdce0cfd":["Metadata/Items/Gems/SupportGemDeepCuts","SupportDeepCutsPlayer"],"rg101-d4bb658ac7c594173d7321c5":["Metadata/Items/Gems/SupportGemComorbidity","SupportEscalatingPoisonPlayer"],"rg101-d5145a4460506ccf84ef8b32":["Metadata/Items/Gem/SupportGemBiddingTwo","SupportBiddingPlayerTwo"],"rg101-d67f483853de8dad05a07a2c":["Metadata/Items/Gems/SupportGemDeadlyPoison","SupportDeadlyPoisonPlayer"],"rg101-e8863172308feaa9e3db86ff":["Metadata/Items/Gem/SupportGemIntenseAgony","SupportIntenseAgonyPlayer"],"rg101-ea2c3172320211c9ae0cbec7":["Metadata/Items/Gems/SupportGemPrimalArmament","SupportElementalArmamentPlayer"],"rg101-eee5a6176bb0cf10fbb3b6a2":["Metadata/Items/Gem/SupportGemAncestralUrgencyTwo","SupportUrgentTotemsPlayerTwo"],"rg101-f60ae2a34a8254370843838a":["Metadata/Items/Gems/SupportGemDeepFreeze","SupportLastingFrostPlayer"],"rg101-fb1dfe6ad5d44a92d131e227":["Metadata/Items/Gems/SupportGemOverpowerThree","SupportStunPlayerThree"]}')
FIFTH_PREIMAGE = json.loads('{"rg101-053fdc43df7dee4500087144":"0ac7fbbe24f30ee258a1e279f2072d3dc17242d99aab1c4ee569cecb75a69533","rg101-05f31f3f856d32320c09971a":"8f1323454fef6a44eeeff852d9a2723c9012a44392dbefb1ba6a3782f5bcb978","rg101-075b343daec010217a7635f4":"60cab2ff42cd449bcda9e86f3fbe002d993a718aa53bf674d68ed55e4f2c3de3","rg101-0bc5e3b2c5acb4336812cea5":"2364ffd5503dfd3a8899f0e15e9594afbeaa677ef68fd5abdeaf9dfb1083dab8","rg101-0d5af85b1831650edaeb5d3a":"7b3a2297579d9d5e126d7338585d51cf7266e8e025ae1c1fda565a95eac099a9","rg101-1665e302bc14e570a71ba062":"4a263392d404edec1767a772500ffbc865bd1ae9033944c52edd7de94d0e3a66","rg101-1803662c3d8dc705df90f791":"2d0286910c744242487dcde5e287b552f1779ab12e306a4c24c77de9ea159073","rg101-1a3832abaf225e0090e0f9d3":"702d9e3a5a672df7d4ab0e6a856bd7ee764646bbc86f8be80bead032a99a4919","rg101-28561ce52c56676d29f2333c":"9d0c3a686f7d2e10d23bbbff2de7c40caf52be0b9862a819d468b1cdc654e799","rg101-29c42b2868b4276a4186268b":"3fd5f6eebfb540568579ced156da1fa035dd85694dfdcf6719932175980400ce","rg101-2e45b1774b0b894137c589fc":"f85c772f7edcd73c270594f4407074c3e4934ff56deb23a8f02c1ece967abaff","rg101-353e2ba94ce6780089c1007c":"fca76bc5ea400179813f68ef4d55284467df61800e18e74c5f0772786f329a1c","rg101-3cc60900478765529f3c892b":"09285d408a2e9802117c4f99bf539287e469133f62bd35a27ce3c8ac24156a41","rg101-56ae9d7cac06a4450b3a645b":"38349853af34d0e6dc4f7ffdfe80ab97c8e34bf514bb3cf7c204dfc53133a46d","rg101-693f22b0781a309a101cf466":"cd4669df9eaeadea4e42b10159780ce66cff549a328ec6a386900840ec489bcb","rg101-92d6f5d31cdee8c0b1148dba":"68f3e797c8d2d5d45a79c1a4ba2d78f6d9e61c99122a542d5a1ea7e7f445cefc","rg101-9a9b78fe3105762f9da46189":"5f5f95417ff2976a69644371894f0d98cde4c847a4a5362f02bdcee3b89d5b8f","rg101-9b06df34d3c3276a7012e934":"b60c1862b4c0f92dd20052ec95fd660ca2fd986598e916230b2efdd58daf9501","rg101-a20dfde9f487542cc1cb3023":"0477784b65ea6b2f1895dcb0260884f35c3cf5108a70e342e01981d6a3807ddc","rg101-a94b90190e9570444d90efe5":"d173d16d7fd4c30c5519d459381a704219e8e2b4f21f673febf3312bb36ed040","rg101-aefcad002a0a9d632f841e98":"e343926f3ea90d0ca32a7563ed39d45fe784fb728e68b4c7cecceea1ce7769c8","rg101-b2ea72050493488a4cdba265":"ae95ef983d939b3c27ca46c64b42c9f29202080ee4bc495eb2ea19e845a721f7","rg101-b6077f21b26beaad401082a1":"279259be715d880b8b09216cea7bb3142957578f1a90fbcc6087e118d65e55b7","rg101-b8a3ac0fe3d705b392270543":"7f56344300a7fa0ba91c8bd13f290bcf59d482fd1352a3878cbedcec50bbd1a0","rg101-b8f713d5f5a5c9737b30a221":"505130c66ac3ba4a7bc3eaae992fd5e599aace9d31e31b08ddf8ed4c2b2b177b","rg101-b93c4b11ee3a812df013e267":"109db9ae2932b2af5aea452ab1dfe851d932384e0293132010e2261445a81fe7","rg101-b95774b061acceeabaf490f7":"ea1a0734d0dab9bda24757abfb64a7cbbc2da9f95b5326214e603057797879b3","rg101-bbaf0d76cec801242ee60f00":"653a7fa54a19bc416d561ef1bc620ffabe49079a1a5258ad1006d27c4f07f896","rg101-bd25abc708afb0374c9bc299":"eba19fd6b764b7fa76370bd322361607b32fd62eb2a34f74c6b028474265ce18","rg101-c04debbd214fee7a9db207a7":"32551745618549dafc86c3bd6688c60fd263374e6ca164093be7a471e61b3db5","rg101-c085a6a1202ca8ba8b83377d":"ded5f270d898676c09f48cbcb5b848674a13b903473798ed0b4a6b85ffc31bc9","rg101-d3bb459a9729b0a8fdce0cfd":"edc89add7f81f9c4b655f6bf375068d66dd151837705421635ec2f54df81a4d6","rg101-d4bb658ac7c594173d7321c5":"39e08b510c64d307b293f96c265bea0483442f60b34be5c05be6abac34311f03","rg101-d5145a4460506ccf84ef8b32":"cfe249e0478e592cb9fd244f117b882d4cf70e4240debfecd1133c72cfdaf386","rg101-d67f483853de8dad05a07a2c":"78cdf9d9815876ce7fc70501ae3f99f39393b81510e463cbc95a9baf75ca73f4","rg101-e8863172308feaa9e3db86ff":"61174c0a29ba4be93038e6a1925fb50cc8c94e0e6bb0c2ea1b275d2a83b1916f","rg101-ea2c3172320211c9ae0cbec7":"e8655b525f4ff64d2ad86aa78b2aee4f111e0bcb509d25816bd5a943cf2a065d","rg101-eee5a6176bb0cf10fbb3b6a2":"dfbefa910c60d3abd05b30106344ed10b6fb9aa75321b4e8974147ec8fc046a9","rg101-f60ae2a34a8254370843838a":"aaaadeb760c3af549c5af78422f1cd89f36b71564587a81c99ebf6a1883f647d","rg101-fb1dfe6ad5d44a92d131e227":"740b59c276ea7f0b341b5baf654040ce86d8302615454c33ed6620543334d387"}')
FIFTH_SHARDS = json.loads('{"0.d00269266743f18b0afb5939ef98bf4e1206e7716548fb353d5eb88e985f52bc.json":[25380,"d00269266743f18b0afb5939ef98bf4e1206e7716548fb353d5eb88e985f52bc"],"1.fb48d776eba73caf127f71b28bbf201fc3324d72eccb4c27c22cb94534f7f245.json":[34597,"fb48d776eba73caf127f71b28bbf201fc3324d72eccb4c27c22cb94534f7f245"],"2.e846375ffbd684a7ca419ca921fa5fda9ab6a0e0b70bb760b3d08e3762f43991.json":[26702,"e846375ffbd684a7ca419ca921fa5fda9ab6a0e0b70bb760b3d08e3762f43991"],"3.6eb59496f15db0cae26a147bebb6f13380038d00284d82f7f9acd44b61bce815.json":[28007,"6eb59496f15db0cae26a147bebb6f13380038d00284d82f7f9acd44b61bce815"],"4.a6351b2be2f144499bed98558e2af58f4046c36963ae62f28275b1c9e083dbce.json":[39072,"a6351b2be2f144499bed98558e2af58f4046c36963ae62f28275b1c9e083dbce"],"5.5b205df7584266d997722ea8f90594e6c5eb581a22f55f0e46b6ba20e07b188f.json":[32065,"5b205df7584266d997722ea8f90594e6c5eb581a22f55f0e46b6ba20e07b188f"],"6.032b41fb73844db516c53a357a009bb4340984e3b306ce03f0e34458873175c8.json":[20685,"032b41fb73844db516c53a357a009bb4340984e3b306ce03f0e34458873175c8"],"7.63f9f55aaec0152176087c8ac761743d261b2c0d4cdb658b3d33e533044c1cf3.json":[29237,"63f9f55aaec0152176087c8ac761743d261b2c0d4cdb658b3d33e533044c1cf3"],"8.3fa6c5f4b1cba29a661957fda04b6a4410d7a85fd6262cc2389be0e10a48d905.json":[32819,"3fa6c5f4b1cba29a661957fda04b6a4410d7a85fd6262cc2389be0e10a48d905"],"9.d356e95801ef48a23b35342fec137094ea01329d5c237b1e574bc9c6dd1708d1.json":[36227,"d356e95801ef48a23b35342fec137094ea01329d5c237b1e574bc9c6dd1708d1"],"a.cf23dff333295de55d4d7bea2c5424ee58e88d412bcca910167db7a65fbca1f5.json":[20190,"cf23dff333295de55d4d7bea2c5424ee58e88d412bcca910167db7a65fbca1f5"],"b.be575bfa81337d39659f42e9cb46b36cfb81d5b8f682bf7edfea6abf19a94448.json":[28207,"be575bfa81337d39659f42e9cb46b36cfb81d5b8f682bf7edfea6abf19a94448"],"c.d4fb8079d4e807a181037f97dafab6fbc7eacff3b24c0beb3c850db7ad714b2c.json":[24805,"d4fb8079d4e807a181037f97dafab6fbc7eacff3b24c0beb3c850db7ad714b2c"],"d.78c21e5aafcb0ba2e9727a52a7987509f6af9c2f4a1f05c52983ccacced799fb.json":[20768,"78c21e5aafcb0ba2e9727a52a7987509f6af9c2f4a1f05c52983ccacced799fb"],"e.1ee1bd66486a71c87c4771908116fadc13bbbe0241986d418c26d789447e77be.json":[28973,"1ee1bd66486a71c87c4771908116fadc13bbbe0241986d418c26d789447e77be"],"f.5a3e1d4fb19752695e724951467d89f09ee5ba186d4579b0d9c697e95e6318ef.json":[23208,"5a3e1d4fb19752695e724951467d89f09ee5ba186d4579b0d9c697e95e6318ef"]}')
FIFTH_SOURCE_NAMES = set(FIFTH_SHARDS) | {'manifest.json', BINDING_NAME}
FIFTH_PUBLIC_PINS = {f'{DIRECTORY}/{name}':pin for name,pin in FIFTH_SHARDS.items()}
FIFTH_PUBLIC_PINS[f'{DIRECTORY}/{FIFTH_MANIFEST_NAME}'] = [FIFTH_MANIFEST_BYTES, FIFTH_MANIFEST_SHA]
RETAINED_PUBLIC_PINS = RETAINED_PUBLIC_PINS | FIFTH_PUBLIC_PINS

FIFTH_LIMIT = 'Finite reviewed support effects retain their exact recipient, condition and tradeoff.'
def _fifth_strip_one(rid,record):
    import copy
    r=copy.deepcopy(record);fields=FIFTH_FIELDS[rid]
    require(r['metadata']==FIFTH_IDENTITIES[rid][0] and r['primary_grant']==FIFTH_IDENTITIES[rid][1],'Exact fifth primary identity')
    require(len(r['fields'])>=len(fields) and canonical(r['fields'][-len(fields):])==canonical(fields),'Exact fifth finite fields')
    r['fields']=r['fields'][:-len(fields)]
    require(sha(canonical(r))==FIFTH_PREIMAGE[rid],'Exact fifth old record preimage')
    return r
def _fifth_strip(records):
    prior=dict(records)
    for rid in FIFTH_FIELDS:prior[rid]=_fifth_strip_one(rid,records[rid])
    return prior
def _fifth_reconstruct(payloads):
    import copy
    require(set(payloads)==set(FIFTH_PUBLIC_PINS),'Exact fifth public inventory')
    for name,pin in FIFTH_PUBLIC_PINS.items():check_pin(payloads[name],pin,128*1024 if name.endswith(FIFTH_MANIFEST_NAME) else 48*1024)
    m=decode(payloads[f'{DIRECTORY}/{FIFTH_MANIFEST_NAME}'])
    require(len(m['limits'])==9 and m['limits'][-1]==FIFTH_LIMIT,'Exact fifth scope')
    records={};docs={};previous=copy.deepcopy(m);previous['limits'].pop();old_payloads={}
    for b,ref in m['groups'].items():
        path=f'{DIRECTORY}/{b}.{ref["sha256"]}.json';require(path in payloads and [ref['bytes'],ref['sha256']]==FIFTH_PUBLIC_PINS[path],'Exact fifth group')
        d=decode(payloads[path]);require(d['bucket']==b and len(d['records'])==ref['count'] and not set(d['records'])&set(records),'Exact fifth shard')
        docs[b]=d;records.update(d['records'])
    old=_fifth_strip(records)
    for b,doc in docs.items():
        doc['records']={rid:old[rid] for rid in doc['records']}
        raw=canonical(doc);h=sha(raw);previous['groups'][b]={'bytes':len(raw),'sha256':h,'count':len(doc['records'])}
        old_payloads[f'{DIRECTORY}/{b}.{h}.json']=raw
    old_payloads[f'{DIRECTORY}/{FOURTH_MANIFEST_NAME}']=canonical(previous)
    verified,third_records,older_payloads,old_core=_fourth_reconstruct(old_payloads)
    require(verified==old and len(records)==779 and sum(bool(r['fields']) for r in records.values())==750 and sum(len(f['levels']) if 'levels' in f else 1 for r in records.values() for f in r['fields'])==6559,'Exact fifth current roster/count')
    return records,old,old_payloads,old_core
def _fifth_bindings(bindings,records,old,old_core,ledger):
    check_pin(canonical(binding_document(bindings,FIFTH_MANIFEST_SHA)),FIFTH_BINDING_PIN,96*1024)
    # Exact fourth-generation owner tuples are unchanged (only manifest binding digest).
    prior=_fourth_bindings(bindings,old,_fourth_strip(old),old_core,ledger)
    require(len(bindings)==574 and sum(v[-1] for v in bindings.values())==572 and all(v[-1]==bool(records[v[0]]['fields']) for v in bindings.values()),'Exact fifth owner identity')
    return prior
def assemble_fifth_current_gems(source,ledger):
    folder=source/DIRECTORY
    if not folder.exists():
        require(not folder.is_symlink(),'Linked current gem directory')
        return {},{},{}
    require(folder.is_dir() and not folder.is_symlink() and {p.name for p in folder.iterdir()}==FIFTH_SOURCE_NAMES,'Exact fifth authored directory')
    payloads={path:read_exact(source,f'{DIRECTORY}/manifest.json' if path.endswith(FIFTH_MANIFEST_NAME) else path,pin,128*1024 if path.endswith(FIFTH_MANIFEST_NAME) else 48*1024) for path,pin in FIFTH_PUBLIC_PINS.items()}
    records,old,oldpayloads,old_core=_fifth_reconstruct(payloads)
    b=decode(read_exact(source,f'{DIRECTORY}/{BINDING_NAME}',FIFTH_BINDING_PIN,96*1024))
    require(b==binding_document(b['bindings'],FIFTH_MANIFEST_SHA),'Exact fifth binding manifest')
    bindings=b['bindings'];prior=_fifth_bindings(bindings,records,old,old_core,ledger)
    validate_source_owners(source,prior,old_core,ledger);_next_support_source(source,ledger,old_core)
    return {'sha256':FIFTH_MANIFEST_SHA,'bytes':FIFTH_MANIFEST_BYTES},bindings,payloads
def validate_fifth_output(root,manifest,bindings,ledger):
    require(manifest=={'sha256':FIFTH_MANIFEST_SHA,'bytes':FIFTH_MANIFEST_BYTES},'Exact fifth manifest pin')
    payloads={path:read_exact(root,path,pin,128*1024 if path.endswith(FIFTH_MANIFEST_NAME) else 48*1024) for path,pin in FIFTH_PUBLIC_PINS.items()}
    records,old,_,old_core=_fifth_reconstruct(payloads);_fifth_bindings(bindings,records,old,old_core,ledger)
    return set(payloads)
def fifth_selftest(payloads,bindings,ledger):
    import copy
    records,old,prior_payloads,old_core=_fifth_reconstruct(payloads)
    _fifth_bindings(bindings,records,old,old_core,ledger)
    fourth_selftest(prior_payloads,bindings,ledger)
    n=0
    def reject(fn):
        nonlocal n
        try:fn()
        except (ValueError,KeyError,TypeError):n+=1
        else:raise ValueError('Fourth finite negative accepted')
    for rid in FIFTH_FIELDS:
        for mode in ('omit','value','unit','grant','component','label','condition','level','old-core','extra'):
            r=copy.deepcopy(records[rid]);f=r['fields'][-1]
            if mode=='omit':r['fields'].pop()
            elif mode=='value':
                if 'levels' in f:f['levels'][0][1]+=1
                else:f['fixed']+=1
            elif mode=='unit':f['unit']='other'
            elif mode=='grant':f['grant']='OtherPlayer'
            elif mode=='component':f['component']='OtherPlayer'
            elif mode=='label':f['component_label']='Other'
            elif mode=='condition':f['condition']='Unsupported'
            elif mode=='level':f['levels']=[[21,1]]
            elif mode=='old-core':r['fields'][0]['unit']='Other'
            elif mode=='extra':r['fields'].append(f.copy())
            reject(lambda:_fifth_strip_one(rid,r))
    require(n==10*len(FIFTH_FIELDS),'Exact fifth negative count')
fourth_assemble_current_gems=assemble_current_gems
fourth_validate_current_gem_output=validate_current_gem_output
def assemble_current_gems(source,ledger):
    return assemble_fifth_current_gems(source,ledger)
def validate_current_gem_output(root,manifest,bindings,ledger):
    if manifest=={'sha256':FIFTH_MANIFEST_SHA,'bytes':FIFTH_MANIFEST_BYTES}:
        return validate_fifth_output(root,manifest,bindings,ledger)
    return fourth_validate_current_gem_output(root,manifest,bindings,ledger)
def selftest(payloads,bindings,ledger):
    return fifth_selftest(payloads,bindings,ledger)

# Exact sixth finite current generation. All published prior readers remain unchanged.
SIXTH_MANIFEST_SHA = '98b89952549984cd7f2aba37ca612b224038ad8daa8d8ccc1fe5195ade215c80'
SIXTH_MANIFEST_BYTES = 102966
SIXTH_MANIFEST_NAME = f"manifest.{SIXTH_MANIFEST_SHA}.json"
SIXTH_BINDING_PIN = json.loads('[91211,"89556b45dac726b4704b825eeb514ea20f972dfaa6757cbc9792a54655e5e3b4"]')
SIXTH_FIELDS = json.loads('{"rg101-012f8c86e70eb887bda3120f":[{"component":"SupportManaOnCullPlayer","component_label":null,"condition":"When supported skills Cull an enemy; recovered over four seconds","field":"recover_%_maximum_mana_on_cull","fixed":12,"grant":"SupportManaOnCullPlayer","label":"Maximum Mana recovered","raw_stat_id":"recover_%_maximum_mana_on_cull","scope":"effect-static","unit":"percent"}],"rg101-03460f59c2c05a7cc78a8abb":[{"component":"SupportDeathmarchPlayer","component_label":null,"condition":"On death of a Reviving Minion created by a supported skill; heals allied Minions for 25% of the supported Minion\'s Life and removes all Ailments","field":"minion_on_death_heal_radius","fixed":3,"grant":"SupportDeathmarchPlayer","label":"Allied Minion healing radius","raw_stat_id":"minion_on_death_heal_radius","scope":"effect-static","unit":"metres"},{"component":"SupportDeathmarchPlayer","component_label":null,"condition":"On death of a Reviving Minion created by a supported skill; allied Minions within 3 metres, also removes all Ailments from those Minions","field":"minion_on_death_heal_nearby_minions_for_%_of_life_and_remove_ailments","fixed":25,"grant":"SupportDeathmarchPlayer","label":"Healing as percentage of supported Minion Life","raw_stat_id":"minion_on_death_heal_nearby_minions_for_%_of_life_and_remove_ailments","scope":"effect-static","unit":"percent"}],"rg101-051303e17adf95a851876e3b":[{"component":"SupportLifeOnCullPlayer","component_label":null,"condition":"When supported skills Cull an enemy; recovered over four seconds","field":"recover_%_maximum_life_on_cull","fixed":12,"grant":"SupportLifeOnCullPlayer","label":"Maximum Life recovered","raw_stat_id":"recover_%_maximum_life_on_cull","scope":"effect-static","unit":"percent"}],"rg101-0ad337382f74297fc0daefdf":[{"component":"SupportLightningMasteryPlayer","component_label":null,"condition":"Supported Lightning skills that have levels","field":"supported_lightning_skill_gem_level_+","fixed":1,"grant":"SupportLightningMasteryPlayer","label":"Additional skill levels","raw_stat_id":"supported_lightning_skill_gem_level_+","scope":"effect-static","unit":"count"}],"rg101-0e8cefdb2fa211bd0ac355e3":[{"component":"SupportPiercePlayerTwo","component_label":null,"condition":"Projectiles from supported skills","field":"base_chance_to_pierce_%","fixed":100,"grant":"SupportPiercePlayerTwo","label":"Additional Surpassing chance to Pierce","raw_stat_id":"base_chance_to_pierce_%","scope":"effect-static","unit":"percent"}],"rg101-0e915764e06ef4ef028a2ba2":[{"component":"SupportFireMasteryPlayer","component_label":null,"condition":"Supported Fire skills that have levels","field":"supported_fire_skill_gem_level_+","fixed":1,"grant":"SupportFireMasteryPlayer","label":"Additional skill levels","raw_stat_id":"supported_fire_skill_gem_level_+","scope":"effect-static","unit":"count"}],"rg101-0ea17e3ffb765cb7e3355a5c":[{"component":"SupportChargeProfusionPlayerTwo","component_label":null,"condition":"Supported skills that can generate Charges","field":"chance_to_gain_1_more_charge_%","fixed":30,"grant":"SupportChargeProfusionPlayerTwo","label":"Chance to grant an additional Charge","raw_stat_id":"chance_to_gain_1_more_charge_%","scope":"effect-static","unit":"percent"},{"component":"SupportChargeProfusionPlayerTwo","component_label":null,"condition":"Supported skills that can generate Charges","field":"chance_to_gain_1_more_random_charge_%","fixed":15,"grant":"SupportChargeProfusionPlayerTwo","label":"Chance to grant an additional random Charge","raw_stat_id":"chance_to_gain_1_more_random_charge_%","scope":"effect-static","unit":"percent"}],"rg101-20cac35812cc2e59852e6392":[{"component":"SupportDurabilityPlayer","component_label":null,"condition":"Objects created by supported skills that are destroyed after a set number of Hits; cannot support skills used by Minions","field":"support_number_of_additional_uses_before_expiry","fixed":2,"grant":"SupportDurabilityPlayer","label":"Additional Hits before object expiry","raw_stat_id":"support_number_of_additional_uses_before_expiry","scope":"effect-static","unit":"count"}],"rg101-21135360551d460200ad7ace":[{"component":"SupportTirelessPlayer","component_label":null,"condition":"Attacks Empowered by supported skills; do not lower their Empowerment count","field":"chance_for_exerted_attacks_to_not_reduce_count_%","fixed":25,"grant":"SupportTirelessPlayer","label":"Chance not to count Empowered Attacks","raw_stat_id":"chance_for_exerted_attacks_to_not_reduce_count_%","scope":"effect-static","unit":"percent"}],"rg101-264c950a7fe1b23869a8f43f":[{"component":"SupportShortFusePlayer","component_label":null,"condition":"Supported skills that detonate after a delay","field":"support_fast_forward_detonation_time_+%_final","fixed":40,"grant":"SupportShortFusePlayer","label":"Less detonation time","raw_stat_id":"support_fast_forward_detonation_time_+%_final","scope":"effect-static","unit":"percent"}],"rg101-28c8bd91e9780d1b85b0566c":[{"component":"SupportVerglasPlayer","component_label":null,"condition":"For each 2,000 maximum Life of an Ice Crystal you destroy; supported skills you use yourself that Hit; lasts 6 seconds","field":"support_crystalshatter_buff_damage_%_gained_as_extra_cold_per_2000_crystal_life","fixed":1,"grant":"SupportVerglasPlayer","label":"Damage gained as extra Cold damage","raw_stat_id":"support_crystalshatter_buff_damage_%_gained_as_extra_cold_per_2000_crystal_life","scope":"effect-static","unit":"percent"},{"component":"SupportVerglasPlayer","component_label":null,"condition":"When you destroy an Ice Crystal; supported skills you use yourself that Hit gain 1% of damage as extra Cold per 2,000 maximum Life of that crystal","field":"support_crystalshatter_buff_duration","fixed":6,"grant":"SupportVerglasPlayer","label":"Duration of Cold damage gain","raw_stat_id":"support_crystalshatter_buff_duration","scope":"effect-static","unit":"seconds"}],"rg101-334fd960f93ff72a9949793f":[{"component":"SupportEssenceHarvestPlayer","component_label":null,"condition":"When a Persistent Reviving Minion created by a supported skill dies","field":"recoup_mana_%_on_minion_death","fixed":8,"grant":"SupportEssenceHarvestPlayer","label":"Maximum Mana recouped","raw_stat_id":"recoup_mana_%_on_minion_death","scope":"effect-static","unit":"percent"}],"rg101-365b11d15a1cd343d878e498":[{"component":"SupportMinionMasteryPlayer","component_label":null,"condition":"Supported Minion skills that have levels","field":"supported_minion_skill_gem_level_+","fixed":1,"grant":"SupportMinionMasteryPlayer","label":"Additional skill levels","raw_stat_id":"supported_minion_skill_gem_level_+","scope":"effect-static","unit":"count"}],"rg101-3760419e65b3ef0dcff683b3":[{"component":"SupportChargeProfusionPlayer","component_label":null,"condition":"Supported skills that can generate Charges","field":"chance_to_gain_1_more_charge_%","fixed":30,"grant":"SupportChargeProfusionPlayer","label":"Chance to grant an additional Charge","raw_stat_id":"chance_to_gain_1_more_charge_%","scope":"effect-static","unit":"percent"}],"rg101-38c3b4dc0b006ce018ffaa25":[{"component":"SupportEnragedWarcryPlayerTwo","component_label":null,"condition":"Supported Warcries; instead of an Endurance Charge","field":"warcry_bypass_cooldown_spending_X_rage_instead_of_endurance_charge","fixed":15,"grant":"SupportEnragedWarcryPlayerTwo","label":"Rage spent to bypass cooldown","raw_stat_id":"warcry_bypass_cooldown_spending_X_rage_instead_of_endurance_charge","scope":"effect-static","unit":"Rage"}],"rg101-3917d451ae90b70d5d01a673":[{"component":"SupportRageforgedPlayer","component_label":null,"condition":"Damaging supported skill you use or trigger yourself; no bonus if insufficient Rage","field":"support_rageforged_consumes_X_rage_to_enrage_skill_use","fixed":10,"grant":"SupportRageforgedPlayer","label":"Rage spent","raw_stat_id":"support_rageforged_consumes_X_rage_to_enrage_skill_use","scope":"effect-static","unit":"Rage"},{"component":"SupportRageforgedPlayer","component_label":null,"condition":"Damaging supported skill you use or trigger yourself; if 10 Rage can be spent","field":"support_rageforged_enraged_damage_+%_final","fixed":35,"grant":"SupportRageforgedPlayer","label":"More damage","raw_stat_id":"support_rageforged_enraged_damage_+%_final","scope":"effect-static","unit":"percent"}],"rg101-3d441084212059800345c2d3":[{"component":"SupportFireExposurePlayer","component_label":null,"condition":"Supported skills inflict Exposure when they Ignite a target","field":"inflict_exposure_for_x_ms_on_ignite","fixed":8,"grant":"SupportFireExposurePlayer","label":"Exposure duration","raw_stat_id":"inflict_exposure_for_x_ms_on_ignite","scope":"effect-static","unit":"seconds"}],"rg101-42be8653e46f812ce5451763":[{"component":"SupportBarbsPlayerTwo","component_label":null,"condition":"Next enemies Hit by supported Strikes after you Retaliate with Thorns","field":"deal_thorns_damage_on_hit_for_X_hits_after_thorns_trigger","fixed":6,"grant":"SupportBarbsPlayerTwo","label":"Enemies Hit for your Thorns damage","raw_stat_id":"deal_thorns_damage_on_hit_for_X_hits_after_thorns_trigger","scope":"effect-static","unit":"count"}],"rg101-42fa95daa6f28001011fe278":[{"component":"SupportEnergyRetentionPlayer","component_label":null,"condition":"Skills triggered by supported Meta skills","field":"trigger_skills_refund_half_energy_spent_chance_%","fixed":35,"grant":"SupportEnergyRetentionPlayer","label":"Chance to refund half the Energy cost","raw_stat_id":"trigger_skills_refund_half_energy_spent_chance_%","scope":"effect-static","unit":"percent"}],"rg101-4667c57bc8fe731a0a3ca1d2":[{"component":"ProlongedDurationSupportPlayerTwo","component_label":null,"condition":"Supported skills","field":"support_more_duration_skill_effect_duration_+%_final","fixed":35,"grant":"ProlongedDurationSupportPlayerTwo","label":"More Skill Effect Duration","raw_stat_id":"support_more_duration_skill_effect_duration_+%_final","scope":"effect-static","unit":"percent"}],"rg101-4b1e13b6394be4a8c59ac2e7":[{"component":"SupportLifeLeechPlayerTwo","component_label":null,"condition":"Physical Attack Damage from supported skills leeched as Life","field":"base_life_leech_from_physical_attack_damage_permyriad","fixed":16,"grant":"SupportLifeLeechPlayerTwo","label":"Life leech","raw_stat_id":"base_life_leech_from_physical_attack_damage_permyriad","scope":"effect-static","unit":"percent"}],"rg101-4fabf39f16b88092bf4ba4b7":[{"component":"SupportChargedShotsPlayerTwo","component_label":null,"condition":"Every third shot with supported Bow Attacks that Hit","field":"support_charged_shots_applies_every_X_shots","fixed":3,"grant":"SupportChargedShotsPlayerTwo","label":"Shots per Charged Shot","raw_stat_id":"support_charged_shots_applies_every_X_shots","scope":"effect-static","unit":"count"},{"component":"SupportChargedShotsPlayerTwo","component_label":null,"condition":"Charged Shots with supported Bow Attacks that Hit","field":"support_charged_shots_%_damage_to_gain_as_lightning","fixed":60,"grant":"SupportChargedShotsPlayerTwo","label":"Damage gained as extra Lightning damage","raw_stat_id":"support_charged_shots_%_damage_to_gain_as_lightning","scope":"effect-static","unit":"percent"}],"rg101-50fb8b287aa3c9d3ec61e1d3":[{"component":"SupportAddedFireDamagePlayer","component_label":null,"condition":"Supported skills that Hit","field":"non_skill_base_all_damage_%_to_gain_as_fire","fixed":25,"grant":"SupportAddedFireDamagePlayer","label":"Damage gained as extra Fire damage","raw_stat_id":"non_skill_base_all_damage_%_to_gain_as_fire","scope":"effect-static","unit":"percent"},{"component":"SupportAddedFireDamagePlayer","component_label":null,"condition":"Supported skills that Hit","field":"support_cold_and_lightning_damage_+%_final","fixed":50,"grant":"SupportAddedFireDamagePlayer","label":"Less Cold and Lightning damage","raw_stat_id":"support_cold_and_lightning_damage_+%_final","scope":"effect-static","unit":"percent"}],"rg101-5240584fbc12e0208853ec0c":[{"component":"SupportEnergyCapacitorPlayer","component_label":null,"condition":"Supported Invocation Meta gems that trigger other skills","field":"skill_maximum_energy_+%","fixed":80,"grant":"SupportEnergyCapacitorPlayer","label":"Increased maximum Energy","raw_stat_id":"skill_maximum_energy_+%","scope":"effect-static","unit":"percent"}],"rg101-55fe59052358dfb0be009ec1":[{"component":"SupportWildshardsPlayer","component_label":null,"condition":"Supported Projectile Spells","field":"spell_skill_%_chance_to_fire_8_additional_projectiles_in_nova","fixed":20,"grant":"SupportWildshardsPlayer","label":"Chance to fire 8 additional projectiles in a circle","raw_stat_id":"spell_skill_%_chance_to_fire_8_additional_projectiles_in_nova","scope":"effect-static","unit":"percent"}],"rg101-563ef3781ec800f42dc2340f":[{"component":"SupportCurseEffectPlayer","component_label":null,"condition":"Supported Curses","field":"curse_effect_+%","fixed":25,"grant":"SupportCurseEffectPlayer","label":"Increased Curse magnitude","raw_stat_id":"curse_effect_+%","scope":"effect-static","unit":"percent"}],"rg101-56a5a15d3b6780ccf7430777":[{"component":"SupportEfficiencyPlayer","component_label":null,"condition":"Supported skills with a cost; cannot support skills that reserve Spirit","field":"support_inspiration_cost_+%_final","fixed":30,"grant":"SupportEfficiencyPlayer","label":"Less cost","raw_stat_id":"support_inspiration_cost_+%_final","scope":"effect-static","unit":"percent"}],"rg101-57e9bd8fbdf57c8413d470cb":[{"component":"SupportBeheadPlayerTwo","component_label":null,"condition":"Killing blows from supported Strikes against Rare monsters grant two of their modifiers","field":"support_executioner_gain_two_rare_monster_mod_on_kill_ms","fixed":20,"grant":"SupportBeheadPlayerTwo","label":"Duration of stolen monster modifiers","raw_stat_id":"support_executioner_gain_two_rare_monster_mod_on_kill_ms","scope":"effect-static","unit":"seconds"}],"rg101-5822f923d12e8b52c5e28ddd":[{"component":"SupportZenithPlayer","component_label":null,"condition":"Supported Spells while above 90% of your maximum Mana; not skills used by Minions","field":"support_spell_damage_+%_final_while_above_90%_maximum_mana","fixed":30,"grant":"SupportZenithPlayer","label":"More damage","raw_stat_id":"support_spell_damage_+%_final_while_above_90%_maximum_mana","scope":"effect-static","unit":"percent"}],"rg101-58742523f62c3c476e637306":[{"component":"SupportMeatShieldPlayer","component_label":null,"condition":"Damageable Minions created by supported skills","field":"support_meat_shield_minion_damage_+%_final","fixed":35,"grant":"SupportMeatShieldPlayer","label":"Less damage dealt","raw_stat_id":"support_meat_shield_minion_damage_+%_final","scope":"effect-static","unit":"percent"},{"component":"SupportMeatShieldPlayer","component_label":null,"condition":"Damageable Minions created by supported skills","field":"support_minion_defensive_stance_minion_damage_taken_+%_final","fixed":35,"grant":"SupportMeatShieldPlayer","label":"Less damage taken","raw_stat_id":"support_minion_defensive_stance_minion_damage_taken_+%_final","scope":"effect-static","unit":"percent"}],"rg101-5b06f1479dc086e89d1c1a36":[{"component":"SupportCloseCombatPlayer","component_label":null,"condition":"Supported Attacks that Hit; Against enemies within 1 metre of you, scales down to no bonus at 3.5 metres or further","field":"support_close_combat_attack_damage_+%_final_from_distance","fixed":20,"grant":"SupportCloseCombatPlayer","label":"More Attack damage","raw_stat_id":"support_close_combat_attack_damage_+%_final_from_distance","scope":"effect-static","unit":"percent"}],"rg101-5b810f519f65b104d876c2f5":[{"component":"SupportPhysicalMasteryPlayer","component_label":null,"condition":"Supported Physical skills that have levels","field":"supported_physical_skill_gem_level_+","fixed":1,"grant":"SupportPhysicalMasteryPlayer","label":"Additional skill levels","raw_stat_id":"supported_physical_skill_gem_level_+","scope":"effect-static","unit":"count"}],"rg101-645d52d27d16a6907939cdba":[{"component":"SupportRapidCastingPlayerThree","component_label":null,"condition":"Supported Spells; for each different Spell you cast in the last eight seconds","field":"support_cast_speed_+%_per_num_unique_spells_cast_in_last_8_seconds","fixed":10,"grant":"SupportRapidCastingPlayerThree","label":"Increased cast speed per different Spell","raw_stat_id":"support_cast_speed_+%_per_num_unique_spells_cast_in_last_8_seconds","scope":"effect-static","unit":"percent"}],"rg101-64e3a38639e9565e9e248210":[{"component":"SupportWildfirePlayer","component_label":null,"condition":"Enemies that stay within this distance for 0.5 seconds; Ignites inflicted by supported skills spread to them","field":"support_ignite_proliferation_radius","fixed":1.5,"grant":"SupportWildfirePlayer","label":"Ignite spread radius","raw_stat_id":"support_ignite_proliferation_radius","scope":"effect-static","unit":"metres"}],"rg101-6536babf54bf10e5e3463f78":[{"component":"CompressedDurationSupportPlayer","component_label":null,"condition":"Supported skills","field":"support_reduced_duration_skill_effect_duration_+%_final","fixed":30,"grant":"CompressedDurationSupportPlayer","label":"Less Skill Effect Duration","raw_stat_id":"support_reduced_duration_skill_effect_duration_+%_final","scope":"effect-static","unit":"percent"}],"rg101-66200a1f3c2ff714e6f1b3ba":[{"component":"SupportElementalArmyPlayer","component_label":null,"condition":"Damageable Minions created by supported skills","field":"minion_elemental_resistance_%","fixed":30,"grant":"SupportElementalArmyPlayer","label":"Additional all Elemental Resistances","raw_stat_id":"minion_elemental_resistance_%","scope":"effect-static","unit":"percent"}],"rg101-66de2cf77f35304fcbc5a478":[{"component":"SupportSpellEchoPlayer","component_label":null,"condition":"Supported Cascadable Spells you use yourself","field":"support_multicast_cast_speed_+%_final","fixed":30,"grant":"SupportSpellEchoPlayer","label":"Less cast speed","raw_stat_id":"support_multicast_cast_speed_+%_final","scope":"effect-static","unit":"percent"},{"component":"SupportSpellEchoPlayer","component_label":null,"condition":"Supported Cascadable Spells you use yourself","field":"support_spell_echo_number_of_echo_cascades","fixed":1,"grant":"SupportSpellEchoPlayer","label":"Echoes","raw_stat_id":"support_spell_echo_number_of_echo_cascades","scope":"effect-static","unit":"count"},{"component":"SupportSpellEchoPlayer","component_label":null,"condition":"Echoes from supported Cascadable Spells you use yourself","field":"echoed_spell_area_of_effect_+%","fixed":40,"grant":"SupportSpellEchoPlayer","label":"Increased Area of Effect","raw_stat_id":"echoed_spell_area_of_effect_+%","scope":"effect-static","unit":"percent"}],"rg101-7079771bbef57b60e7667b31":[{"component":"SupportBurgeonPlayer","component_label":null,"condition":"Supported skills you channel yourself; up to 40% more","field":"support_chanelling_damage_+%_final_per_second_channelling","fixed":10,"grant":"SupportBurgeonPlayer","label":"More Damage per second spent Channelling","raw_stat_id":"support_chanelling_damage_+%_final_per_second_channelling","scope":"effect-static","unit":"percent"},{"component":"SupportBurgeonPlayer","component_label":null,"condition":"Supported skills you channel yourself","field":"support_channelling_damage_cap","fixed":40,"grant":"SupportBurgeonPlayer","label":"More Maximum channelling damage bonus","raw_stat_id":"support_channelling_damage_cap","scope":"effect-static","unit":"percent"}],"rg101-785b3de2d68e63c63b343967":[{"component":"SupportCorpseConservationPlayer","component_label":null,"condition":"Corpses consumed by supported skills","field":"base_chance_to_not_consume_corpse_%","fixed":25,"grant":"SupportCorpseConservationPlayer","label":"Chance not to destroy consumed Corpse","raw_stat_id":"base_chance_to_not_consume_corpse_%","scope":"effect-static","unit":"percent"}],"rg101-7a39df68e486944363b6b699":[{"component":"SupportShortFusePlayerTwo","component_label":null,"condition":"Supported skills that detonate after a delay","field":"support_fast_forward_detonation_time_+%_final","fixed":80,"grant":"SupportShortFusePlayerTwo","label":"Less detonation time","raw_stat_id":"support_fast_forward_detonation_time_+%_final","scope":"effect-static","unit":"percent"},{"component":"SupportShortFusePlayerTwo","component_label":null,"condition":"Supported skills","field":"support_short_fuse_damage_+%_final","fixed":30,"grant":"SupportShortFusePlayerTwo","label":"Less damage","raw_stat_id":"support_short_fuse_damage_+%_final","scope":"effect-static","unit":"percent"}],"rg101-7ac4c47cadf5ff19dc7ca999":[{"component":"SupportAddedColdDamagePlayer","component_label":null,"condition":"Supported skills that Hit","field":"non_skill_base_all_damage_%_to_gain_as_cold","fixed":25,"grant":"SupportAddedColdDamagePlayer","label":"Damage gained as extra Cold damage","raw_stat_id":"non_skill_base_all_damage_%_to_gain_as_cold","scope":"effect-static","unit":"percent"},{"component":"SupportAddedColdDamagePlayer","component_label":null,"condition":"Supported skills that Hit","field":"support_fire_and_lightning_damage_+%_final","fixed":50,"grant":"SupportAddedColdDamagePlayer","label":"Less Fire and Lightning damage","raw_stat_id":"support_fire_and_lightning_damage_+%_final","scope":"effect-static","unit":"percent"}],"rg101-7fe87ae1119842bbec25d3ec":[{"component":"SupportAddedLightningDamagePlayer","component_label":null,"condition":"Supported skills that Hit","field":"non_skill_base_all_damage_%_to_gain_as_lightning","fixed":25,"grant":"SupportAddedLightningDamagePlayer","label":"Damage gained as extra Lightning damage","raw_stat_id":"non_skill_base_all_damage_%_to_gain_as_lightning","scope":"effect-static","unit":"percent"},{"component":"SupportAddedLightningDamagePlayer","component_label":null,"condition":"Supported skills that Hit","field":"support_cold_and_fire_damage_+%_final","fixed":50,"grant":"SupportAddedLightningDamagePlayer","label":"Less Cold and Fire damage","raw_stat_id":"support_cold_and_fire_damage_+%_final","scope":"effect-static","unit":"percent"}],"rg101-806212943e97bc06cbd1377d":[{"component":"SupportWildshardsPlayerTwo","component_label":null,"condition":"Supported Projectile Spells","field":"spell_skill_%_chance_to_fire_8_additional_projectiles_in_nova","fixed":25,"grant":"SupportWildshardsPlayerTwo","label":"Chance to fire 8 additional projectiles in a circle","raw_stat_id":"spell_skill_%_chance_to_fire_8_additional_projectiles_in_nova","scope":"effect-static","unit":"percent"}],"rg101-86b558f757d02623700f1d06":[{"component":"SupportSlowPotencyPlayer","component_label":null,"condition":"Debuffs inflicted with supported skills","field":"base_debuff_slow_magnitude_+%","fixed":15,"grant":"SupportSlowPotencyPlayer","label":"Increased Slow magnitude","raw_stat_id":"base_debuff_slow_magnitude_+%","scope":"effect-static","unit":"percent"}],"rg101-886d5e7fde268fbd6a683acb":[{"component":"SupportBiddingPlayerThree","component_label":null,"condition":"Command Skills of supported Minions","field":"minion_command_skill_cooldown_speed_+%","fixed":80,"grant":"SupportBiddingPlayerThree","label":"Increased cooldown recovery rate","raw_stat_id":"minion_command_skill_cooldown_speed_+%","scope":"effect-static","unit":"percent"}],"rg101-88c2c849046350be482372a4":[{"component":"SupportZenithPlayerTwo","component_label":null,"condition":"Supported Spells while above 90% of your maximum Mana; not skills used by Minions","field":"support_spell_damage_+%_final_while_above_90%_maximum_mana","fixed":30,"grant":"SupportZenithPlayerTwo","label":"More damage","raw_stat_id":"support_spell_damage_+%_final_while_above_90%_maximum_mana","scope":"effect-static","unit":"percent"},{"component":"SupportZenithPlayerTwo","component_label":null,"condition":"Supported Spells; not skills used by Minions","field":"base_mana_cost_efficiency_+%","fixed":25,"grant":"SupportZenithPlayerTwo","label":"Increased Mana cost efficiency","raw_stat_id":"base_mana_cost_efficiency_+%","scope":"effect-static","unit":"percent"}],"rg101-89b68b4c5810d288555d6b34":[{"component":"SupportMeatShieldPlayerTwo","component_label":null,"condition":"Damageable Minions created by supported skills","field":"support_meat_shield_minion_damage_+%_final","fixed":40,"grant":"SupportMeatShieldPlayerTwo","label":"Less damage dealt","raw_stat_id":"support_meat_shield_minion_damage_+%_final","scope":"effect-static","unit":"percent"},{"component":"SupportMeatShieldPlayerTwo","component_label":null,"condition":"Damageable Minions created by supported skills","field":"support_minion_defensive_stance_minion_damage_taken_+%_final","fixed":40,"grant":"SupportMeatShieldPlayerTwo","label":"Less damage taken","raw_stat_id":"support_minion_defensive_stance_minion_damage_taken_+%_final","scope":"effect-static","unit":"percent"}],"rg101-8b3729b615679d33c6fbf0b0":[{"component":"SupportGlacierPlayer","component_label":null,"condition":"Ice Crystals created by supported skills","field":"support_glacier_ice_crystal_maximum_life_+%_final","fixed":100,"grant":"SupportGlacierPlayer","label":"More Ice Crystal Life","raw_stat_id":"support_glacier_ice_crystal_maximum_life_+%_final","scope":"effect-static","unit":"percent"}],"rg101-8efa9a04eff36ccdc3bc744b":[{"component":"SupportExposingCryPlayer","component_label":null,"condition":"Supported Warcries apply Exposure on Hit","field":"all_exposure_on_hit_for_duration_ms","fixed":5,"grant":"SupportExposingCryPlayer","label":"Exposure duration","raw_stat_id":"all_exposure_on_hit_for_duration_ms","scope":"effect-static","unit":"seconds"}],"rg101-96a6bfb4b125ee3b35480154":[{"component":"SupportEfficiencyPlayerTwo","component_label":null,"condition":"Supported skills with a cost; cannot support skills that reserve Spirit","field":"support_inspiration_cost_+%_final","fixed":40,"grant":"SupportEfficiencyPlayerTwo","label":"Less cost","raw_stat_id":"support_inspiration_cost_+%_final","scope":"effect-static","unit":"percent"}],"rg101-976088f8724cc25938b590df":[{"component":"SupportMomentumPlayer","component_label":null,"condition":"Damaging supported skills you use yourself; teleportation does not count","field":"support_momentum_distance_travelled_to_gain_momentum","fixed":2,"grant":"SupportMomentumPlayer","label":"Distance travelled during one use","raw_stat_id":"support_momentum_distance_travelled_to_gain_momentum","scope":"effect-static","unit":"metres"},{"component":"SupportMomentumPlayer","component_label":null,"condition":"Rest of the same supported skill use after moving at least 2 metres; teleportation does not count","field":"support_momnetum_damage_+%_final_with_momentum","fixed":40,"grant":"SupportMomentumPlayer","label":"More damage","raw_stat_id":"support_momnetum_damage_+%_final_with_momentum","scope":"effect-static","unit":"percent"}],"rg101-97c2f889c62e73044d673051":[{"component":"SupportLastGaspPlayer","component_label":null,"condition":"Reviving Minions created by supported skills after their Life is reduced to 0","field":"support_last_gasp_duration_ms","fixed":4,"grant":"SupportLastGaspPlayer","label":"Delay before death","raw_stat_id":"support_last_gasp_duration_ms","scope":"effect-static","unit":"seconds"}],"rg101-9b337a8c0ab3d28c63f1582f":[{"component":"SupportBurgeonPlayerTwo","component_label":null,"condition":"Supported skills you channel yourself; up to 40% more","field":"support_chanelling_damage_+%_final_per_second_channelling","fixed":20,"grant":"SupportBurgeonPlayerTwo","label":"More Damage per second spent Channelling","raw_stat_id":"support_chanelling_damage_+%_final_per_second_channelling","scope":"effect-static","unit":"percent"},{"component":"SupportBurgeonPlayerTwo","component_label":null,"condition":"Supported skills you channel yourself","field":"support_channelling_damage_cap","fixed":40,"grant":"SupportBurgeonPlayerTwo","label":"More Maximum channelling damage bonus","raw_stat_id":"support_channelling_damage_cap","scope":"effect-static","unit":"percent"}],"rg101-9df3937227e5f2bf2b12320c":[{"component":"SupportFarCombatPlayerTwo","component_label":null,"condition":"Supported Attacks that Hit; Against enemies further than 7 metres from you, scales down to no bonus at 3.5 metres or closer","field":"support_far_combat_attack_damage_+%_final_from_distance","fixed":35,"grant":"SupportFarCombatPlayerTwo","label":"More Attack damage","raw_stat_id":"support_far_combat_attack_damage_+%_final_from_distance","scope":"effect-static","unit":"percent"}],"rg101-9e5559ea58d89e6985ec0e9c":[{"component":"SupportManaLeechPlayer","component_label":null,"condition":"Physical Attack Damage from supported skills leeched as Mana","field":"base_mana_leech_from_physical_attack_damage_permyriad","fixed":8,"grant":"SupportManaLeechPlayer","label":"Mana leech","raw_stat_id":"base_mana_leech_from_physical_attack_damage_permyriad","scope":"effect-static","unit":"percent"}],"rg101-a01593c2ddba03131db2fab3":[{"component":"SupportColdMasteryPlayer","component_label":null,"condition":"Supported Cold skills that have levels","field":"supported_cold_skill_gem_level_+","fixed":1,"grant":"SupportColdMasteryPlayer","label":"Additional skill levels","raw_stat_id":"supported_cold_skill_gem_level_+","scope":"effect-static","unit":"count"}],"rg101-a11886d8dddb334431e12329":[{"component":"SupportRageforgedPlayerTwo","component_label":null,"condition":"Damaging supported skill you use or trigger yourself; no bonus if insufficient Rage","field":"support_rageforged_consumes_X_rage_to_enrage_skill_use","fixed":10,"grant":"SupportRageforgedPlayerTwo","label":"Rage spent","raw_stat_id":"support_rageforged_consumes_X_rage_to_enrage_skill_use","scope":"effect-static","unit":"Rage"},{"component":"SupportRageforgedPlayerTwo","component_label":null,"condition":"Damaging supported skill you use or trigger yourself; if 10 Rage can be spent, including when the spending is skipped","field":"support_rageforged_enraged_damage_+%_final","fixed":35,"grant":"SupportRageforgedPlayerTwo","label":"More damage","raw_stat_id":"support_rageforged_enraged_damage_+%_final","scope":"effect-static","unit":"percent"},{"component":"SupportRageforgedPlayerTwo","component_label":null,"condition":"Damaging supported skill you use or trigger yourself; no bonus if insufficient Rage","field":"rage_skip_consume_chance_%","fixed":30,"grant":"SupportRageforgedPlayerTwo","label":"Chance to gain bonus without additional Rage spent","raw_stat_id":"rage_skip_consume_chance_%","scope":"effect-static","unit":"percent"}],"rg101-a296c1063c38ba2543f599b2":[{"component":"SupportFarCombatPlayer","component_label":null,"condition":"Supported Attacks that Hit; Against enemies further than 7 metres from you, scales down to no bonus at 3.5 metres or closer","field":"support_far_combat_attack_damage_+%_final_from_distance","fixed":25,"grant":"SupportFarCombatPlayer","label":"More Attack damage","raw_stat_id":"support_far_combat_attack_damage_+%_final_from_distance","scope":"effect-static","unit":"percent"}],"rg101-a33a65653dd966992d747419":[{"component":"ProlongedDurationSupportPlayer","component_label":null,"condition":"Supported skills","field":"support_more_duration_skill_effect_duration_+%_final","fixed":30,"grant":"ProlongedDurationSupportPlayer","label":"More Skill Effect Duration","raw_stat_id":"support_more_duration_skill_effect_duration_+%_final","scope":"effect-static","unit":"percent"}],"rg101-a3882df36f150c57d4ba5925":[{"component":"CompressedDurationSupportPlayerTwo","component_label":null,"condition":"Supported skills","field":"support_reduced_duration_skill_effect_duration_+%_final","fixed":35,"grant":"CompressedDurationSupportPlayerTwo","label":"Less Skill Effect Duration","raw_stat_id":"support_reduced_duration_skill_effect_duration_+%_final","scope":"effect-static","unit":"percent"}],"rg101-a548cf09ff80f9e5feb131dd":[{"component":"SupportSteadfastPlayerTwo","component_label":null,"condition":"While you channel supported skills yourself","field":"support_steadfast_ailment_threshold_+%_final_while_channelling","fixed":100,"grant":"SupportSteadfastPlayerTwo","label":"More Your Ailment Threshold","raw_stat_id":"support_steadfast_ailment_threshold_+%_final_while_channelling","scope":"effect-static","unit":"percent"},{"component":"SupportSteadfastPlayerTwo","component_label":null,"condition":"While you channel supported skills yourself","field":"support_steadfast_stun_threshold_+%_final_while_channelling","fixed":50,"grant":"SupportSteadfastPlayerTwo","label":"More Your Stun Threshold","raw_stat_id":"support_steadfast_stun_threshold_+%_final_while_channelling","scope":"effect-static","unit":"percent"}],"rg101-a61916c1611c8d1cf7f840b9":[{"component":"SupportGorgePlayer","component_label":null,"condition":"For each Corpse consumed by supported skills","field":"gain_X_life_flask_charges_on_using_corpse","fixed":10,"grant":"SupportGorgePlayer","label":"Life Flask Charges granted","raw_stat_id":"gain_X_life_flask_charges_on_using_corpse","scope":"effect-static","unit":"count"},{"component":"SupportGorgePlayer","component_label":null,"condition":"For each Corpse consumed by supported skills","field":"gain_X_mana_flask_charges_on_using_corpse","fixed":10,"grant":"SupportGorgePlayer","label":"Mana Flask Charges granted","raw_stat_id":"gain_X_mana_flask_charges_on_using_corpse","scope":"effect-static","unit":"count"}],"rg101-a6eadb5b9fe42dbeed3abbd4":[{"component":"SupportPerpetualChargePlayer","component_label":null,"condition":"Supported skills consuming Power, Frenzy or Endurance Charges on use still count as consuming them","field":"charge_skip_consume_chance_%","fixed":25,"grant":"SupportPerpetualChargePlayer","label":"Chance not to remove Charges","raw_stat_id":"charge_skip_consume_chance_%","scope":"effect-static","unit":"percent"}],"rg101-af88ec8db4329c5f9c9bc73b":[{"component":"SupportBarbsPlayer","component_label":null,"condition":"Next enemies Hit by supported Strikes after you Retaliate with Thorns","field":"deal_thorns_damage_on_hit_for_X_hits_after_thorns_trigger","fixed":4,"grant":"SupportBarbsPlayer","label":"Enemies Hit for your Thorns damage","raw_stat_id":"deal_thorns_damage_on_hit_for_X_hits_after_thorns_trigger","scope":"effect-static","unit":"count"}],"rg101-b1a49c897dc5d70f87b9e93c":[{"component":"SupportLifeLeechPlayer","component_label":null,"condition":"Physical Attack Damage from supported skills leeched as Life","field":"base_life_leech_from_physical_attack_damage_permyriad","fixed":12,"grant":"SupportLifeLeechPlayer","label":"Life leech","raw_stat_id":"base_life_leech_from_physical_attack_damage_permyriad","scope":"effect-static","unit":"percent"}],"rg101-b4f614ebe60e265c74c93e96":[{"component":"SupportFocusedCursePlayer","component_label":null,"condition":"Curse zones from supported skills","field":"support_focus_curse_curse_delay_+%_final","fixed":50,"grant":"SupportFocusedCursePlayer","label":"Less delay before Curse zone erupts","raw_stat_id":"support_focus_curse_curse_delay_+%_final","scope":"effect-static","unit":"percent"}],"rg101-ba00ab50ec4bcb521c4ac6c8":[{"component":"SupportBlazingCriticalPlayer","component_label":null,"condition":"When you critically hit with a supported skill you use yourself; lasts 5 seconds","field":"support_blazing_crits_gain_%_fire_damage_with_attacks_on_critical_hit","fixed":15,"grant":"SupportBlazingCriticalPlayer","label":"Damage gained as Fire damage by your Attacks","raw_stat_id":"support_blazing_crits_gain_%_fire_damage_with_attacks_on_critical_hit","scope":"effect-static","unit":"percent"},{"component":"SupportBlazingCriticalPlayer","component_label":null,"condition":"Your Attacks gain 15% of damage as Fire damage when you critically hit with a supported skill you use yourself","field":"support_blazing_crits_base_duration_ms","fixed":5,"grant":"SupportBlazingCriticalPlayer","label":"Fire damage gain duration","raw_stat_id":"support_blazing_crits_base_duration_ms","scope":"effect-static","unit":"seconds"}],"rg101-c2ab897c89bd91d871107ca3":[{"component":"SupportClashPlayer","component_label":null,"condition":"Supported Melee Attacks that Hit; Against enemies with higher percentage of Life remaining than you","field":"support_melee_damage_+%_final_vs_higher_percent_life_target","fixed":40,"grant":"SupportClashPlayer","label":"More Melee damage","raw_stat_id":"support_melee_damage_+%_final_vs_higher_percent_life_target","scope":"effect-static","unit":"percent"},{"component":"SupportClashPlayer","component_label":null,"condition":"Supported Melee Attacks that Hit; Against enemies with lower percentage of Life remaining than you","field":"support_melee_damage_+%_final_vs_lower_percent_life_target","fixed":20,"grant":"SupportClashPlayer","label":"Less Melee damage","raw_stat_id":"support_melee_damage_+%_final_vs_lower_percent_life_target","scope":"effect-static","unit":"percent"}],"rg101-c5a1a98ab5064c17be17539c":[{"component":"SupportLightningExposurePlayer","component_label":null,"condition":"Supported skills inflict Exposure when they Shock a target","field":"inflict_exposure_for_x_ms_on_shock","fixed":8,"grant":"SupportLightningExposurePlayer","label":"Exposure duration","raw_stat_id":"inflict_exposure_for_x_ms_on_shock","scope":"effect-static","unit":"seconds"}],"rg101-c658add314b62e7514972ade":[{"component":"SupportInfernalLegionPlayerTwo","component_label":null,"condition":"Damageable Minions created by supported skills take this damage","field":"minion_fire_damage_%_of_maximum_life_taken_per_minute","fixed":10,"grant":"SupportInfernalLegionPlayerTwo","label":"Maximum Life taken as Fire damage per second","raw_stat_id":"minion_fire_damage_%_of_maximum_life_taken_per_minute","scope":"effect-static","unit":"percent"},{"component":"SupportInfernalLegionPlayerTwo","component_label":null,"condition":"Damageable Minions created by supported skills Ignite enemies within 2 metres as though dealing this base Fire damage","field":"support_minions_ignite_for_%_max_life","fixed":10,"grant":"SupportInfernalLegionPlayerTwo","label":"Base Fire damage for Ignite as percentage of Minion maximum Life","raw_stat_id":"support_minions_ignite_for_%_max_life","scope":"effect-static","unit":"percent"},{"component":"SupportInfernalLegionPlayerTwo","component_label":null,"condition":"Damageable Minions created by supported skills Ignite enemies as though dealing base Fire damage equal to 10% of their maximum Life","field":"infernal_legion_minion_burning_effect_radius","fixed":2,"grant":"SupportInfernalLegionPlayerTwo","label":"Enemy Ignite radius","raw_stat_id":"infernal_legion_minion_burning_effect_radius","scope":"effect-static","unit":"metres"},{"component":"SupportInfernalLegionPlayerTwo","component_label":null,"condition":"Damageable Minions created by supported skills","field":"minion_fire_damage_resistance_%","fixed":20,"grant":"SupportInfernalLegionPlayerTwo","label":"Additional Fire Resistance","raw_stat_id":"minion_fire_damage_resistance_%","scope":"effect-static","unit":"percent"}],"rg101-c904de9a1795be7e7119cdf4":[{"component":"SupportChargedShotsPlayer","component_label":null,"condition":"Every third shot with supported Bow Attacks that Hit","field":"support_charged_shots_applies_every_X_shots","fixed":3,"grant":"SupportChargedShotsPlayer","label":"Shots per Charged Shot","raw_stat_id":"support_charged_shots_applies_every_X_shots","scope":"effect-static","unit":"count"},{"component":"SupportChargedShotsPlayer","component_label":null,"condition":"Charged Shots with supported Bow Attacks that Hit when used","field":"support_charged_shots_recover_%_mana_cost_on_use","fixed":100,"grant":"SupportChargedShotsPlayer","label":"Mana cost recovered","raw_stat_id":"support_charged_shots_recover_%_mana_cost_on_use","scope":"effect-static","unit":"percent"},{"component":"SupportChargedShotsPlayer","component_label":null,"condition":"Charged Shots with supported Bow Attacks that Hit","field":"support_charged_shots_%_damage_to_gain_as_lightning","fixed":30,"grant":"SupportChargedShotsPlayer","label":"Damage gained as extra Lightning damage","raw_stat_id":"support_charged_shots_%_damage_to_gain_as_lightning","scope":"effect-static","unit":"percent"}],"rg101-cd96f8bfd663247bfc0b15d5":[{"component":"SupportChaosMasteryPlayer","component_label":null,"condition":"Supported Chaos skills that have levels","field":"supported_chaos_skill_gem_level_+","fixed":1,"grant":"SupportChaosMasteryPlayer","label":"Additional skill levels","raw_stat_id":"supported_chaos_skill_gem_level_+","scope":"effect-static","unit":"count"}],"rg101-ce1b943f5a03c20270096439":[{"component":"SupportCloseCombatPlayerTwo","component_label":null,"condition":"Supported Attacks that Hit; Against enemies within 1 metre of you, scales down to no bonus at 3.5 metres or further","field":"support_close_combat_attack_damage_+%_final_from_distance","fixed":30,"grant":"SupportCloseCombatPlayerTwo","label":"More Attack damage","raw_stat_id":"support_close_combat_attack_damage_+%_final_from_distance","scope":"effect-static","unit":"percent"}],"rg101-d67c8f30f7cff2dfd08b035e":[{"component":"SupportInfernalLegionPlayer","component_label":null,"condition":"Damageable Minions created by supported skills take this damage","field":"minion_fire_damage_%_of_maximum_life_taken_per_minute","fixed":10,"grant":"SupportInfernalLegionPlayer","label":"Maximum Life taken as Fire damage per second","raw_stat_id":"minion_fire_damage_%_of_maximum_life_taken_per_minute","scope":"effect-static","unit":"percent"},{"component":"SupportInfernalLegionPlayer","component_label":null,"condition":"Damageable Minions created by supported skills Ignite enemies within 1.5 metres as though dealing this base Fire damage","field":"support_minions_ignite_for_%_max_life","fixed":10,"grant":"SupportInfernalLegionPlayer","label":"Base Fire damage for Ignite as percentage of Minion maximum Life","raw_stat_id":"support_minions_ignite_for_%_max_life","scope":"effect-static","unit":"percent"},{"component":"SupportInfernalLegionPlayer","component_label":null,"condition":"Damageable Minions created by supported skills Ignite enemies as though dealing base Fire damage equal to 10% of their maximum Life","field":"infernal_legion_minion_burning_effect_radius","fixed":1.5,"grant":"SupportInfernalLegionPlayer","label":"Enemy Ignite radius","raw_stat_id":"infernal_legion_minion_burning_effect_radius","scope":"effect-static","unit":"metres"}],"rg101-d7247b94507fe1269d7e5b59":[{"component":"SupportPiercePlayer","component_label":null,"condition":"Projectiles from supported skills","field":"base_chance_to_pierce_%","fixed":100,"grant":"SupportPiercePlayer","label":"Additional Surpassing chance to Pierce","raw_stat_id":"base_chance_to_pierce_%","scope":"effect-static","unit":"percent"},{"component":"SupportPiercePlayer","component_label":null,"condition":"After a projectile from supported skills has Pierced an enemy","field":"support_pierce_projectile_damage_+%_final_if_pierced_enemy","fixed":20,"grant":"SupportPiercePlayer","label":"Less Projectile damage","raw_stat_id":"support_pierce_projectile_damage_+%_final_if_pierced_enemy","scope":"effect-static","unit":"percent"}],"rg101-d78c38a3ee84a40f8e85d815":[{"component":"SupportControlledHazardPlayer","component_label":null,"condition":"Hazards cannot trigger during this time after creation","field":"hazards_cant_trigger_x_seconds_after_creation","fixed":3,"grant":"SupportControlledHazardPlayer","label":"Time before Hazards can trigger","raw_stat_id":"hazards_cant_trigger_x_seconds_after_creation","scope":"effect-static","unit":"seconds"}],"rg101-dc505b228aecd065f7b7911b":[{"component":"SupportRitualisticCursePlayer","component_label":null,"condition":"Supported skills","field":"curse_area_of_effect_+%","fixed":50,"grant":"SupportRitualisticCursePlayer","label":"Increased Area of Effect","raw_stat_id":"curse_area_of_effect_+%","scope":"effect-static","unit":"percent"},{"component":"SupportRitualisticCursePlayer","component_label":null,"condition":"Curse zones from supported skills","field":"support_ritual_curse_curse_delay_+%_final","fixed":30,"grant":"SupportRitualisticCursePlayer","label":"More delay before Curse zone erupts","raw_stat_id":"support_ritual_curse_curse_delay_+%_final","scope":"effect-static","unit":"percent"}],"rg101-e63c7938379cbe5559350e76":[{"component":"SupportIciclePlayer","component_label":null,"condition":"Ice Crystals created by supported skills","field":"support_icicle_ice_crystal_maximum_life_+%_final","fixed":50,"grant":"SupportIciclePlayer","label":"Less Ice Crystal Life","raw_stat_id":"support_icicle_ice_crystal_maximum_life_+%_final","scope":"effect-static","unit":"percent"}],"rg101-e9c3dd715b8e54240424fcbe":[{"component":"SupportUpheavalPlayerTwo","component_label":null,"condition":"Supported skills that create fissures in the ground","field":"base_number_of_additional_fissures","fixed":2,"grant":"SupportUpheavalPlayerTwo","label":"Additional fissures","raw_stat_id":"base_number_of_additional_fissures","scope":"effect-static","unit":"count"},{"component":"SupportUpheavalPlayerTwo","component_label":null,"condition":"Supported skills that create fissures in the ground","field":"support_additional_fissures_damage_+%_final","fixed":40,"grant":"SupportUpheavalPlayerTwo","label":"Less damage","raw_stat_id":"support_additional_fissures_damage_+%_final","scope":"effect-static","unit":"percent"},{"component":"SupportUpheavalPlayerTwo","component_label":null,"condition":"Supported skills that create fissures in the ground","field":"support_additional_fissures_skill_speed_+%_final","fixed":20,"grant":"SupportUpheavalPlayerTwo","label":"Less Skill Speed","raw_stat_id":"support_additional_fissures_skill_speed_+%_final","scope":"effect-static","unit":"percent"}],"rg101-f5d0bef0bbaeea98c4592610":[{"component":"SupportPayloadPlayer","component_label":null,"condition":"Supported skills that fire Grenades","field":"base_cooldown_speed_+%","fixed":70,"grant":"SupportPayloadPlayer","label":"Reduced cooldown recovery rate","raw_stat_id":"base_cooldown_speed_+%","scope":"effect-static","unit":"percent"},{"component":"SupportPayloadPlayer","component_label":null,"condition":"Grenades fired by supported skills","field":"grenade_skill_%_chance_to_explode_twice","fixed":50,"grant":"SupportPayloadPlayer","label":"Chance to activate a second time","raw_stat_id":"grenade_skill_%_chance_to_explode_twice","scope":"effect-static","unit":"percent"}],"rg101-f95ac92a8b2f4b3ca5131167":[{"component":"SupportEnragedWarcryPlayer","component_label":null,"condition":"Supported Warcries; instead of an Endurance Charge","field":"warcry_bypass_cooldown_spending_X_rage_instead_of_endurance_charge","fixed":20,"grant":"SupportEnragedWarcryPlayer","label":"Rage spent to bypass cooldown","raw_stat_id":"warcry_bypass_cooldown_spending_X_rage_instead_of_endurance_charge","scope":"effect-static","unit":"Rage"}],"rg101-f9c6794fe6b39135b7f39801":[{"component":"SupportExtractionPlayer","component_label":null,"condition":"Supported Spells you cast yourself that cause damaging Hits","field":"sacrifice_%_life_on_skill_use","fixed":10,"grant":"SupportExtractionPlayer","label":"Life sacrificed on use","raw_stat_id":"sacrifice_%_life_on_skill_use","scope":"effect-static","unit":"percent"},{"component":"SupportExtractionPlayer","component_label":null,"condition":"Supported Spells you cast yourself that cause damaging Hits","field":"non_skill_base_all_damage_%_to_gain_as_chaos","fixed":35,"grant":"SupportExtractionPlayer","label":"Damage gained as extra Chaos damage","raw_stat_id":"non_skill_base_all_damage_%_to_gain_as_chaos","scope":"effect-static","unit":"percent"}],"rg101-fce46f3423237df8286155b3":[{"component":"SupportTearPlayer","component_label":null,"condition":"Killing blows against Bleeding enemies from supported Melee Attacks you use or trigger yourself that Hit","field":"on_kill_effect_occur_twice_chance_%_vs_bleeding_enemies","fixed":50,"grant":"SupportTearPlayer","label":"Chance for On-Kill effects to occur twice","raw_stat_id":"on_kill_effect_occur_twice_chance_%_vs_bleeding_enemies","scope":"effect-static","unit":"percent"}],"rg101-ffdc293cea4d360ad656d968":[{"component":"SupportSteadfastPlayer","component_label":null,"condition":"While you channel supported skills yourself","field":"support_steadfast_stun_threshold_+%_final_while_channelling","fixed":50,"grant":"SupportSteadfastPlayer","label":"More Your Stun Threshold","raw_stat_id":"support_steadfast_stun_threshold_+%_final_while_channelling","scope":"effect-static","unit":"percent"}]}')
SIXTH_IDENTITIES = json.loads('{"rg101-012f8c86e70eb887bda3120f":["Metadata/Items/Gems/SupportGemSoulDrain","SupportManaOnCullPlayer"],"rg101-03460f59c2c05a7cc78a8abb":["Metadata/Items/Gem/SupportGemDeathmarch","SupportDeathmarchPlayer"],"rg101-051303e17adf95a851876e3b":["Metadata/Items/Gems/SupportGemLifeDrain","SupportLifeOnCullPlayer"],"rg101-0ad337382f74297fc0daefdf":["Metadata/Items/Gems/SupportGemLightningMastery","SupportLightningMasteryPlayer"],"rg101-0e8cefdb2fa211bd0ac355e3":["Metadata/Items/Gems/SupportGemPierceTwo","SupportPiercePlayerTwo"],"rg101-0e915764e06ef4ef028a2ba2":["Metadata/Items/Gems/SupportGemFireMastery","SupportFireMasteryPlayer"],"rg101-0ea17e3ffb765cb7e3355a5c":["Metadata/Items/Gems/SupportGemProfusionTwo","SupportChargeProfusionPlayerTwo"],"rg101-20cac35812cc2e59852e6392":["Metadata/Items/Gem/SupportGemDurability","SupportDurabilityPlayer"],"rg101-21135360551d460200ad7ace":["Metadata/Items/Gem/SupportGemTireless","SupportTirelessPlayer"],"rg101-264c950a7fe1b23869a8f43f":["Metadata/Items/Gem/SupportGemExpedite","SupportShortFusePlayer"],"rg101-28c8bd91e9780d1b85b0566c":["Metadata/Items/Gem/SupportGemVerglas","SupportVerglasPlayer"],"rg101-334fd960f93ff72a9949793f":["Metadata/Items/Gems/SupportGemEssenceHarvest","SupportEssenceHarvestPlayer"],"rg101-365b11d15a1cd343d878e498":["Metadata/Items/Gems/SupportGemMinionMastery","SupportMinionMasteryPlayer"],"rg101-3760419e65b3ef0dcff683b3":["Metadata/Items/Gems/SupportGemProfusion","SupportChargeProfusionPlayer"],"rg101-38c3b4dc0b006ce018ffaa25":["Metadata/Items/Gems/SupportGemEnragedWarcryTwo","SupportEnragedWarcryPlayerTwo"],"rg101-3917d451ae90b70d5d01a673":["Metadata/Items/Gem/SupportGemRageforged","SupportRageforgedPlayer"],"rg101-3d441084212059800345c2d3":["Metadata/Items/Gems/SupportGemFireExposure","SupportFireExposurePlayer"],"rg101-42be8653e46f812ce5451763":["Metadata/Items/Gem/SupportGemBarbsTwo","SupportBarbsPlayerTwo"],"rg101-42fa95daa6f28001011fe278":["Metadata/Items/Gem/SupportGemEnergyRetention","SupportEnergyRetentionPlayer"],"rg101-4667c57bc8fe731a0a3ca1d2":["Metadata/Items/Gems/SupportGemPersistenceTwo","ProlongedDurationSupportPlayerTwo"],"rg101-4b1e13b6394be4a8c59ac2e7":["Metadata/Items/Gems/SupportGemLifeThiefTwo","SupportLifeLeechPlayerTwo"],"rg101-4fabf39f16b88092bf4ba4b7":["Metadata/Items/Gem/SupportGemChargedShotsTwo","SupportChargedShotsPlayerTwo"],"rg101-50fb8b287aa3c9d3ec61e1d3":["Metadata/Items/Gems/SupportGemFireInfusion","SupportAddedFireDamagePlayer"],"rg101-5240584fbc12e0208853ec0c":["Metadata/Items/Gem/SupportGemCapacitor","SupportEnergyCapacitorPlayer"],"rg101-55fe59052358dfb0be009ec1":["Metadata/Items/Gem/SupportGemWildshards","SupportWildshardsPlayer"],"rg101-563ef3781ec800f42dc2340f":["Metadata/Items/Gems/SupportGemHeightenedCurse","SupportCurseEffectPlayer"],"rg101-56a5a15d3b6780ccf7430777":["Metadata/Items/Gems/SupportGemInspiration","SupportEfficiencyPlayer"],"rg101-57e9bd8fbdf57c8413d470cb":["Metadata/Items/Gems/SupportGemBeheadTwo","SupportBeheadPlayerTwo"],"rg101-5822f923d12e8b52c5e28ddd":["Metadata/Items/Gem/SupportGemZenith","SupportZenithPlayer"],"rg101-58742523f62c3c476e637306":["Metadata/Items/Gems/SupportGemMeatShield","SupportMeatShieldPlayer"],"rg101-5b06f1479dc086e89d1c1a36":["Metadata/Items/Gems/SupportGemCloseCombat","SupportCloseCombatPlayer"],"rg101-5b810f519f65b104d876c2f5":["Metadata/Items/Gems/SupportGemPhysicalMastery","SupportPhysicalMasteryPlayer"],"rg101-645d52d27d16a6907939cdba":["Metadata/Items/Gems/SupportGemArcaneTempoThree","SupportRapidCastingPlayerThree"],"rg101-64e3a38639e9565e9e248210":["Metadata/Items/Gems/SupportGemWildfire","SupportWildfirePlayer"],"rg101-6536babf54bf10e5e3463f78":["Metadata/Items/Gems/SupportGemFastForward","CompressedDurationSupportPlayer"],"rg101-66200a1f3c2ff714e6f1b3ba":["Metadata/Items/Gems/SupportGemElementalArmy","SupportElementalArmyPlayer"],"rg101-66de2cf77f35304fcbc5a478":["Metadata/Items/Gems/SupportGemSpellEcho","SupportSpellEchoPlayer"],"rg101-7079771bbef57b60e7667b31":["Metadata/Items/Gem/SupportGemBurgeon","SupportBurgeonPlayer"],"rg101-785b3de2d68e63c63b343967":["Metadata/Items/Gem/SupportGemCorpseConservation","SupportCorpseConservationPlayer"],"rg101-7a39df68e486944363b6b699":["Metadata/Items/Gem/SupportGemExpediteTwo","SupportShortFusePlayerTwo"],"rg101-7ac4c47cadf5ff19dc7ca999":["Metadata/Items/Gems/SupportGemColdInfusion","SupportAddedColdDamagePlayer"],"rg101-7fe87ae1119842bbec25d3ec":["Metadata/Items/Gems/SupportGemLightningInfusion","SupportAddedLightningDamagePlayer"],"rg101-806212943e97bc06cbd1377d":["Metadata/Items/Gem/SupportGemWildshardsTwo","SupportWildshardsPlayerTwo"],"rg101-86b558f757d02623700f1d06":["Metadata/Items/Gems/SupportGemEncumbrance","SupportSlowPotencyPlayer"],"rg101-886d5e7fde268fbd6a683acb":["Metadata/Items/Gem/SupportGemBiddingThree","SupportBiddingPlayerThree"],"rg101-88c2c849046350be482372a4":["Metadata/Items/Gem/SupportGemZenithTwo","SupportZenithPlayerTwo"],"rg101-89b68b4c5810d288555d6b34":["Metadata/Items/Gems/SupportGemMeatShieldTwo","SupportMeatShieldPlayerTwo"],"rg101-8b3729b615679d33c6fbf0b0":["Metadata/Items/Gem/SupportGemGlacier","SupportGlacierPlayer"],"rg101-8efa9a04eff36ccdc3bc744b":["Metadata/Items/Gems/SupportGemExposingCry","SupportExposingCryPlayer"],"rg101-96a6bfb4b125ee3b35480154":["Metadata/Items/Gems/SupportGemInspirationTwo","SupportEfficiencyPlayerTwo"],"rg101-976088f8724cc25938b590df":["Metadata/Items/Gems/SupportGemMomentum","SupportMomentumPlayer"],"rg101-97c2f889c62e73044d673051":["Metadata/Items/Gem/SupportGemLastGasp","SupportLastGaspPlayer"],"rg101-9b337a8c0ab3d28c63f1582f":["Metadata/Items/Gem/SupportGemBurgeonTwo","SupportBurgeonPlayerTwo"],"rg101-9df3937227e5f2bf2b12320c":["Metadata/Items/Gems/SupportGemLongshotTwo","SupportFarCombatPlayerTwo"],"rg101-9e5559ea58d89e6985ec0e9c":["Metadata/Items/Gems/SupportGemSoulThief","SupportManaLeechPlayer"],"rg101-a01593c2ddba03131db2fab3":["Metadata/Items/Gems/SupportGemColdMastery","SupportColdMasteryPlayer"],"rg101-a11886d8dddb334431e12329":["Metadata/Items/Gem/SupportGemRageforgedTwo","SupportRageforgedPlayerTwo"],"rg101-a296c1063c38ba2543f599b2":["Metadata/Items/Gems/SupportGemLongshot","SupportFarCombatPlayer"],"rg101-a33a65653dd966992d747419":["Metadata/Items/Gems/SupportGemPersistence","ProlongedDurationSupportPlayer"],"rg101-a3882df36f150c57d4ba5925":["Metadata/Items/Gems/SupportGemFastForwardTwo","CompressedDurationSupportPlayerTwo"],"rg101-a548cf09ff80f9e5feb131dd":["Metadata/Items/Gem/SupportGemSteadfastTwo","SupportSteadfastPlayerTwo"],"rg101-a61916c1611c8d1cf7f840b9":["Metadata/Items/Gems/SupportGemGorge","SupportGorgePlayer"],"rg101-a6eadb5b9fe42dbeed3abbd4":["Metadata/Items/Gems/SupportGemPerpetualCharge","SupportPerpetualChargePlayer"],"rg101-af88ec8db4329c5f9c9bc73b":["Metadata/Items/Gem/SupportGemBarbs","SupportBarbsPlayer"],"rg101-b1a49c897dc5d70f87b9e93c":["Metadata/Items/Gems/SupportGemLifeThief","SupportLifeLeechPlayer"],"rg101-b4f614ebe60e265c74c93e96":["Metadata/Items/Gem/SupportGemFocusedCurse","SupportFocusedCursePlayer"],"rg101-ba00ab50ec4bcb521c4ac6c8":["Metadata/Items/Gems/SupportGemBlazingCritical","SupportBlazingCriticalPlayer"],"rg101-c2ab897c89bd91d871107ca3":["Metadata/Items/Gem/SupportGemClash","SupportClashPlayer"],"rg101-c5a1a98ab5064c17be17539c":["Metadata/Items/Gems/SupportGemLightningExposure","SupportLightningExposurePlayer"],"rg101-c658add314b62e7514972ade":["Metadata/Items/Gems/SupportGemInfernalLegionTwo","SupportInfernalLegionPlayerTwo"],"rg101-c904de9a1795be7e7119cdf4":["Metadata/Items/Gem/SupportGemChargedShots","SupportChargedShotsPlayer"],"rg101-cd96f8bfd663247bfc0b15d5":["Metadata/Items/Gems/SupportGemChaosMastery","SupportChaosMasteryPlayer"],"rg101-ce1b943f5a03c20270096439":["Metadata/Items/Gems/SupportGemCloseCombatTwo","SupportCloseCombatPlayerTwo"],"rg101-d67c8f30f7cff2dfd08b035e":["Metadata/Items/Gems/SupportGemInfernalLegion","SupportInfernalLegionPlayer"],"rg101-d7247b94507fe1269d7e5b59":["Metadata/Items/Gems/SupportGemPierce","SupportPiercePlayer"],"rg101-d78c38a3ee84a40f8e85d815":["Metadata/Items/Gems/SupportGemControlledHazard","SupportControlledHazardPlayer"],"rg101-dc505b228aecd065f7b7911b":["Metadata/Items/Gem/SupportGemRitualisticCurse","SupportRitualisticCursePlayer"],"rg101-e63c7938379cbe5559350e76":["Metadata/Items/Gem/SupportGemIcicle","SupportIciclePlayer"],"rg101-e9c3dd715b8e54240424fcbe":["Metadata/Items/Gem/SupportGemUpheavalTwo","SupportUpheavalPlayerTwo"],"rg101-f5d0bef0bbaeea98c4592610":["Metadata/Items/Gem/SupportGemPayload","SupportPayloadPlayer"],"rg101-f95ac92a8b2f4b3ca5131167":["Metadata/Items/Gems/SupportGemEnragedWarcry","SupportEnragedWarcryPlayer"],"rg101-f9c6794fe6b39135b7f39801":["Metadata/Items/Gem/SupportGemExtraction","SupportExtractionPlayer"],"rg101-fce46f3423237df8286155b3":["Metadata/Items/Gem/SupportGemTear","SupportTearPlayer"],"rg101-ffdc293cea4d360ad656d968":["Metadata/Items/Gem/SupportGemSteadfast","SupportSteadfastPlayer"]}')
SIXTH_PREIMAGE = json.loads('{"rg101-012f8c86e70eb887bda3120f":"91ba88837b20d70f73878865eee8965e651b6fa695650ca818a709658a426d91","rg101-03460f59c2c05a7cc78a8abb":"0c0ee8454d9a1cc973efaf0d5313d6ff75420fffec479d302c9fa5ccb4dd7111","rg101-051303e17adf95a851876e3b":"6753f3b44acabda169e2c7f5097e0cd9e8cb17599a2e90667b7716b9080cfa50","rg101-0ad337382f74297fc0daefdf":"7b6056ee3944588fafc9d08adef2a12c58656ed0656f6625a8f4fc87a9f51efe","rg101-0e8cefdb2fa211bd0ac355e3":"551ce9e77a47450f76c34411ddb855db37f8b9bc28d700215cc26840ca8348b9","rg101-0e915764e06ef4ef028a2ba2":"336124a223330c945d1237aa13460b480d2f7ef4d677afb99b877b6d22c91fe6","rg101-0ea17e3ffb765cb7e3355a5c":"f91ea48a0b8a6f709ce140c7d705d6e860fc296b11bbf375e2018bf736933a23","rg101-20cac35812cc2e59852e6392":"2031035dc00a26f1b8a7c651d285b7899fb5474b5008bd4419b0823d966204c1","rg101-21135360551d460200ad7ace":"b866ece626b803fe4891980d50f5961b3762aa89e4870b26c7686b880ce87d70","rg101-264c950a7fe1b23869a8f43f":"3f70cb621af908d268dfe718a9bba2585859b2f2e7441657265c3ce37655468f","rg101-28c8bd91e9780d1b85b0566c":"422130b9392f678191e79040d2cc249fcd23a055f0c4eeae8692d7b2316f7385","rg101-334fd960f93ff72a9949793f":"e334ce5811504659cfab1a3144a3440441d99b1ab9df2125c26e6087d35f73bd","rg101-365b11d15a1cd343d878e498":"23dc1b6d1ea4b34c88421696f93d99edc3df6241b81668b745af887f8b7cb55e","rg101-3760419e65b3ef0dcff683b3":"7837fbe980b0ccda02d58cc0763bd9109f02eef14e7916cb88f069af54931a0c","rg101-38c3b4dc0b006ce018ffaa25":"b854018b17cecab45717c28000572e4d8afa3b27a232bb698917aecb65d9a1c1","rg101-3917d451ae90b70d5d01a673":"c44a12a4d64b33bffb76ec6b9afc33a8dc4e4fa5cd9a933477554a68c53c3d13","rg101-3d441084212059800345c2d3":"4e3ff575d7e351ab5194bfcc4a77d0e8482777768e0928913b63aca87156f44c","rg101-42be8653e46f812ce5451763":"4881ba67fcae1b059e8841e0be341ad0256899bed220ad08feece120c0511f4f","rg101-42fa95daa6f28001011fe278":"cb91d0c77eeee5712d12fffc2c48829a50bb6e9f32a175ffe18f03de349a4b5e","rg101-4667c57bc8fe731a0a3ca1d2":"47c166aea3a78c407d5026827735a8dc6e46f24d7363cc5a6c5c206430b5c240","rg101-4b1e13b6394be4a8c59ac2e7":"68ea963e81e9d860c27f1750e76652dcad9eb93b94a6967108543afb4dfcd4b3","rg101-4fabf39f16b88092bf4ba4b7":"12160ae16f2deafa45fb1ab5e28239aca65897f354ae8e35816bc2d890d8b4b1","rg101-50fb8b287aa3c9d3ec61e1d3":"f53b7c2adeec4f40750256f2bb2afaeed84b20cff0b1c87d5b5153c7f419927d","rg101-5240584fbc12e0208853ec0c":"241d5282d868a7e1c4e0da13a5e6140b453d317bbb5222dac39314ed57c0eb44","rg101-55fe59052358dfb0be009ec1":"24dfd4139beed009a16eed318658539407bf5c5dbcc398342adb7947197dc7cf","rg101-563ef3781ec800f42dc2340f":"9ee1365f3c55355fffca2c6ec36a16f397a0b4cf9831375b46dcd8c59106d21f","rg101-56a5a15d3b6780ccf7430777":"47e3b7682963294258dd601dedf8dfab01337e8cfad21a917ce4d9f184334c2f","rg101-57e9bd8fbdf57c8413d470cb":"fd40079abd7f63159d473a5c0f77719d7664f74c3b534484658e8b00131c34f0","rg101-5822f923d12e8b52c5e28ddd":"9f2416536bd29a0eb969b261793f94a5f0f75f6e217733c298be2d09005aeb7f","rg101-58742523f62c3c476e637306":"8f3d308f0ebbb254f457d1860056e383d8ef4c4d280d6ee8d9a260e09dcf0ed3","rg101-5b06f1479dc086e89d1c1a36":"39425ccd2a40b8eec034a6de45d9de433583b0a70991996882c300f422db2cc2","rg101-5b810f519f65b104d876c2f5":"b184501e77fe24456a35677f78904bef1db534b7ac1c6941bc2724a14feb0a96","rg101-645d52d27d16a6907939cdba":"f0de0407bfd9df619aa1cd4d1d5c13dbe3d0766c92b107a1730f410c7611c346","rg101-64e3a38639e9565e9e248210":"bbea55de54ae473fdcde7731c13953e25f21e1ebba9fc6d51854d3a0e7ecdecd","rg101-6536babf54bf10e5e3463f78":"a625997bb7d7aa80f3bdd94736ce896ff8bd83f154b9f0d966994369106759b0","rg101-66200a1f3c2ff714e6f1b3ba":"d7a3dcf4570182d55a928cf833259ed176caba4c3683365881f1830d4c28ed4d","rg101-66de2cf77f35304fcbc5a478":"97c760725951e32102ee61e480d703e19052e89f594156e8fad0106422fbe6a7","rg101-7079771bbef57b60e7667b31":"66a36e0dbd2d929335c98cb4204ab0178d357ceb709b9d183c027ac8bf3a1976","rg101-785b3de2d68e63c63b343967":"61d399cec055a2ca1ec0c50d326899033cafca6472b25e8a3cb4690bb9d92aac","rg101-7a39df68e486944363b6b699":"b964a55ad1ffbeeb0f32d32aef2dfcb080eb37f1495232b54cb82c9bb9a40879","rg101-7ac4c47cadf5ff19dc7ca999":"5467e2525f30fd2f1bc97dc43563f925547330834f17569755bf7e3f86d2adf8","rg101-7fe87ae1119842bbec25d3ec":"0bd45f854b42f837c483192498d94b6f7c68c241494b264ebbe889b49f399d1c","rg101-806212943e97bc06cbd1377d":"b022698f7889b3d9337045b309cc56f974532e22d00112151d0df0a621d93dab","rg101-86b558f757d02623700f1d06":"a1a122fa546e778700c5adf5afeae94a6b0fc56d7f1b3ba1234ab02360468734","rg101-886d5e7fde268fbd6a683acb":"9d009a0c91a4c7086c66d51ba52a2167358c81e3e5db0c02d160dc81a3916b2a","rg101-88c2c849046350be482372a4":"813500d268698b97e9812cf85df193bbe71c5e3f4858e66d5779403dd4c33268","rg101-89b68b4c5810d288555d6b34":"8cb01a3e0575f54296f3ddf0dfcfb86861466ea75575a8961cedb149ca4cfabd","rg101-8b3729b615679d33c6fbf0b0":"923970a24d3d9be53bb154da1e45cbc54d355d49dc549b25d3b1a341b8e2f9c4","rg101-8efa9a04eff36ccdc3bc744b":"2fa6280f367220f305e23b9b21c94a90a50576109293e667763834a4118716d5","rg101-96a6bfb4b125ee3b35480154":"7cd33b8a0fdc4616811ab5dde9dd30bd960ed72aa4111d9dca99c057c48ddbc5","rg101-976088f8724cc25938b590df":"9da90ac14eb988e5670cc08902af1dae6e9635001492b5a6a1aae5c6b7f7cf6a","rg101-97c2f889c62e73044d673051":"e503e4424c18136ec162ff52309599a2993d314134466ec22376bc8f2b09f8b4","rg101-9b337a8c0ab3d28c63f1582f":"a0b86a061ca3bf99c167f85f47565005bacc9f4bbfffeee662e0f5b2ddbe3514","rg101-9df3937227e5f2bf2b12320c":"07bbdf11485f4197f85c59fdb7ef5139eb5ccf360408515c362611bbd3428e08","rg101-9e5559ea58d89e6985ec0e9c":"8a8dcfce643cf19043b2dc97794c5c47684b78186e5555da35cbe866a63f9869","rg101-a01593c2ddba03131db2fab3":"2cb914815283d4ec35b28d5ac1ee2b085e18a6ba634c83641eca20b0022b8952","rg101-a11886d8dddb334431e12329":"5753ef658d73281901afbf04fe96c288c58aaca8fc87545912852f58f10d3f38","rg101-a296c1063c38ba2543f599b2":"9e154e08378677ff36287df61277a023a986a9805da26b5b1bc6d7fb54db6ddd","rg101-a33a65653dd966992d747419":"7d292ea3aeb2583a50e9b23ede0b84bda7b48da8b2c1689d45dc0100e9f48d89","rg101-a3882df36f150c57d4ba5925":"c9293d474ba39844289a4a248d5f5125c6eb9ef1faaa8f14d4e1261903e5b045","rg101-a548cf09ff80f9e5feb131dd":"870a119e661c6d61f7a78975a40af411cbfcc2ee21fdb167bdba95866b60005f","rg101-a61916c1611c8d1cf7f840b9":"e378719a0f9cf0ae0c2f1d9e979f3a830027834a65e998a49481e16ba6ea9d86","rg101-a6eadb5b9fe42dbeed3abbd4":"2bb0a73592c7373481b6e62053801a974c0e4720f3a81e4050f01c895a989183","rg101-af88ec8db4329c5f9c9bc73b":"be4aa8a4ba06ff128bc75d5b85025011315fc9030039ef0cb3a78eeee30d6759","rg101-b1a49c897dc5d70f87b9e93c":"d7bddec20af48c1fc7da33c9d546c0d30cb3de8bddc853f5f512f3322525f00b","rg101-b4f614ebe60e265c74c93e96":"4c793a7bd69f32c0a071ff3ae7b479eb5809f27c62dfba78658a2debbe22f0a4","rg101-ba00ab50ec4bcb521c4ac6c8":"23019ba0c6e5a14d775944aa1ac127dcfc6c4f9fb886282d6b0bba80c371b0b1","rg101-c2ab897c89bd91d871107ca3":"9716353d696ef8038ae8768966a590385363238d495c459f180c10070a8e92b5","rg101-c5a1a98ab5064c17be17539c":"b35805e159f705504e2892002285e3cb019c70f2c17b42fef61780ac5d818c54","rg101-c658add314b62e7514972ade":"86eff62090cadcd5e918b1660fb1f96618b0de2950730979093bb8da80e81aaa","rg101-c904de9a1795be7e7119cdf4":"aba73b8512d1c91ff86b93fd53385802281f909becc16f19ee1e5e114f666372","rg101-cd96f8bfd663247bfc0b15d5":"8727a4be7e3058bab992b3a95c1f92659749787c0fa5c3752c30150d291f3f1c","rg101-ce1b943f5a03c20270096439":"abe7dc28a7da688d18005f5d5a2471f53b21b40372437de819d725b23d8d0952","rg101-d67c8f30f7cff2dfd08b035e":"2fc5aa4a3bed5a50012c0cad518a2337e495198c87761be924f7b6ab05a3761f","rg101-d7247b94507fe1269d7e5b59":"1cbef11f09b30fba9a73f0b7b84aa15b3835b7545320a5cef5e37a0c430a21ae","rg101-d78c38a3ee84a40f8e85d815":"ddd9c29e0c84faf4e4d7d50bdb6a06f9d7b8a7847540cf5d7c31b416faa703ad","rg101-dc505b228aecd065f7b7911b":"94025f1c8efb6608a5a196d41374ecaa8875558542966840f468c8698bf14f7c","rg101-e63c7938379cbe5559350e76":"c8cf763e8f5a05afb429f82f6c5990417cc7fb63edcafc7c6226e4b424dcbc4a","rg101-e9c3dd715b8e54240424fcbe":"50ebeb889278ab6bb732b823e22509760660ed51d222c7a8c0287d72466c878f","rg101-f5d0bef0bbaeea98c4592610":"968ee9c9dbed7c8d7ec94b1a3600f7ff8e4072b12cab687491d6a6dcba5708f6","rg101-f95ac92a8b2f4b3ca5131167":"6c6c0f6eed71114dc7f03ee69f95c44416f7aa2caa61b196bde8fa60e33a637e","rg101-f9c6794fe6b39135b7f39801":"9584a90ad66da0cb7fba3ea1c3efa1eebcbd080b89045dcb343786ff7ac6567d","rg101-fce46f3423237df8286155b3":"a3acbbba85ffbfe775c1c694dfec18064fbdcaf3f5e67aee0921dde0e68426a3","rg101-ffdc293cea4d360ad656d968":"ad1185f5c078a20134827bc6c36a882ff823aca4e182498a4015b07eec609703"}')
SIXTH_SHARDS = json.loads('{"0.7521288aa90d921ce2bfbd3cab9b79b0f90b95b5f306feabaae266480e66fe20.json":[27152,"7521288aa90d921ce2bfbd3cab9b79b0f90b95b5f306feabaae266480e66fe20"],"1.8cc45a5f6e7d41dd815a1668be29d67298ba5ffc42b55ef90fc85be4ae48ece2.json":[37548,"8cc45a5f6e7d41dd815a1668be29d67298ba5ffc42b55ef90fc85be4ae48ece2"],"2.e7e0baed8f8e780cfb00acf513199ad490f2e855138d0a208ff3a73d05ef4ef8.json":[29059,"e7e0baed8f8e780cfb00acf513199ad490f2e855138d0a208ff3a73d05ef4ef8"],"3.b5cdc2bb6982d739cddc3acdc351dd707126e8ce926a3806afa1e55e9a15101e.json":[31762,"b5cdc2bb6982d739cddc3acdc351dd707126e8ce926a3806afa1e55e9a15101e"],"4.22bf7a53ff2f9391a79a4a69d5e24dc57c5b1102dc8cecfbac516e4a4803d460.json":[42912,"22bf7a53ff2f9391a79a4a69d5e24dc57c5b1102dc8cecfbac516e4a4803d460"],"5.aaca5e4f4962ceb6c1b2675b91e0b0a24e454dcfdded6f95f87ec669f8bab18f.json":[38766,"aaca5e4f4962ceb6c1b2675b91e0b0a24e454dcfdded6f95f87ec669f8bab18f"],"6.1f5505f3ca928251110d5d87b718745ea9b0702ccac59134dbfce412c41743af.json":[22309,"1f5505f3ca928251110d5d87b718745ea9b0702ccac59134dbfce412c41743af"],"7.1d05066c77b58502865565a04f5bc888f122078ec5daf1a6e2fe63a4c1c4c463.json":[31593,"1d05066c77b58502865565a04f5bc888f122078ec5daf1a6e2fe63a4c1c4c463"],"8.efbef89882b55b3c293dfca6edc4dcfdb338795c5af49466912f368aa737b588.json":[37825,"efbef89882b55b3c293dfca6edc4dcfdb338795c5af49466912f368aa737b588"],"9.35a64ad25c094b8bdeee5ce78edaf37bb7db04787f3c5c21423f5369b5a57a0b.json":[38829,"35a64ad25c094b8bdeee5ce78edaf37bb7db04787f3c5c21423f5369b5a57a0b"],"a.207c362a6191370ee67a2263ce17e29f3873767efe6de0d585da8978e76cf517.json":[21818,"207c362a6191370ee67a2263ce17e29f3873767efe6de0d585da8978e76cf517"],"b.b63ec24c797bb342289a65926030fe585123b2243443e0c95ae72f8500fcd605.json":[31331,"b63ec24c797bb342289a65926030fe585123b2243443e0c95ae72f8500fcd605"],"c.d819716998905ce59152da446b0e7131f4a968ebc40547a1924005b0f372f181.json":[27105,"d819716998905ce59152da446b0e7131f4a968ebc40547a1924005b0f372f181"],"d.c745deaecb2ed92a278bcafd042bb518c6a6494c1a0f18f628eab477da7fb102.json":[22256,"c745deaecb2ed92a278bcafd042bb518c6a6494c1a0f18f628eab477da7fb102"],"e.ad19c7756f548c12b4dd9bc4f91bcf87ab2d93a953256e710b3dd547e9f7c27f.json":[32033,"ad19c7756f548c12b4dd9bc4f91bcf87ab2d93a953256e710b3dd547e9f7c27f"],"f.f29e1621997228e4e57cce0364be24c4a8d0dd15cb33fcd14c2463e18d32e681.json":[24340,"f29e1621997228e4e57cce0364be24c4a8d0dd15cb33fcd14c2463e18d32e681"]}')
SIXTH_SOURCE_NAMES = set(SIXTH_SHARDS) | {'manifest.json', BINDING_NAME}
SIXTH_PUBLIC_PINS = {f'{DIRECTORY}/{name}':pin for name,pin in SIXTH_SHARDS.items()}
SIXTH_PUBLIC_PINS[f'{DIRECTORY}/{SIXTH_MANIFEST_NAME}'] = [SIXTH_MANIFEST_BYTES, SIXTH_MANIFEST_SHA]
RETAINED_PUBLIC_PINS = RETAINED_PUBLIC_PINS | SIXTH_PUBLIC_PINS

SIXTH_LIMIT = 'Additional finite reviewed support effects preserve exact restrictions and paired tradeoffs.'
def _sixth_strip_one(rid,record):
    import copy
    r=copy.deepcopy(record);fields=SIXTH_FIELDS[rid]
    require(r['metadata']==SIXTH_IDENTITIES[rid][0] and r['primary_grant']==SIXTH_IDENTITIES[rid][1],'Exact sixth primary identity')
    require(len(r['fields'])>=len(fields) and canonical(r['fields'][-len(fields):])==canonical(fields),'Exact sixth finite fields')
    r['fields']=r['fields'][:-len(fields)]
    require(sha(canonical(r))==SIXTH_PREIMAGE[rid],'Exact sixth old record preimage')
    return r
def _sixth_strip(records):
    prior=dict(records)
    for rid in SIXTH_FIELDS:prior[rid]=_sixth_strip_one(rid,records[rid])
    return prior
def _sixth_reconstruct(payloads):
    import copy
    require(set(payloads)==set(SIXTH_PUBLIC_PINS),'Exact sixth public inventory')
    for name,pin in SIXTH_PUBLIC_PINS.items():check_pin(payloads[name],pin,128*1024 if name.endswith(SIXTH_MANIFEST_NAME) else 48*1024)
    m=decode(payloads[f'{DIRECTORY}/{SIXTH_MANIFEST_NAME}'])
    require(len(m['limits'])==10 and m['limits'][-1]==SIXTH_LIMIT,'Exact sixth scope')
    records={};docs={};previous=copy.deepcopy(m);previous['limits'].pop();old_payloads={}
    for b,ref in m['groups'].items():
        path=f'{DIRECTORY}/{b}.{ref["sha256"]}.json';require(path in payloads and [ref['bytes'],ref['sha256']]==SIXTH_PUBLIC_PINS[path],'Exact sixth group')
        d=decode(payloads[path]);require(d['bucket']==b and len(d['records'])==ref['count'] and not set(d['records'])&set(records),'Exact sixth shard')
        docs[b]=d;records.update(d['records'])
    old=_sixth_strip(records)
    for b,doc in docs.items():
        doc['records']={rid:old[rid] for rid in doc['records']}
        raw=canonical(doc);h=sha(raw);previous['groups'][b]={'bytes':len(raw),'sha256':h,'count':len(doc['records'])}
        old_payloads[f'{DIRECTORY}/{b}.{h}.json']=raw
    old_payloads[f'{DIRECTORY}/{FIFTH_MANIFEST_NAME}']=canonical(previous)
    verified,fourth_records,older_payloads,old_core=_fifth_reconstruct(old_payloads)
    require(verified==old and len(records)==779 and sum(bool(r['fields']) for r in records.values())==750 and sum(len(f['levels']) if 'levels' in f else 1 for r in records.values() for f in r['fields'])==6679,'Exact sixth current roster/count')
    return records,old,old_payloads,old_core
def _sixth_bindings(bindings,records,old,old_core,ledger):
    check_pin(canonical(binding_document(bindings,SIXTH_MANIFEST_SHA)),SIXTH_BINDING_PIN,96*1024)
    # Exact fifth-generation owner tuples are unchanged (only manifest binding digest).
    prior=_fifth_bindings(bindings,old,_fifth_strip(old),old_core,ledger)
    require(len(bindings)==574 and sum(v[-1] for v in bindings.values())==572 and all(v[-1]==bool(records[v[0]]['fields']) for v in bindings.values()),'Exact sixth owner identity')
    return prior
def assemble_sixth_current_gems(source,ledger):
    folder=source/DIRECTORY
    if not folder.exists():
        require(not folder.is_symlink(),'Linked current gem directory')
        return {},{},{}
    require(folder.is_dir() and not folder.is_symlink() and {p.name for p in folder.iterdir()}==SIXTH_SOURCE_NAMES,'Exact sixth authored directory')
    payloads={path:read_exact(source,f'{DIRECTORY}/manifest.json' if path.endswith(SIXTH_MANIFEST_NAME) else path,pin,128*1024 if path.endswith(SIXTH_MANIFEST_NAME) else 48*1024) for path,pin in SIXTH_PUBLIC_PINS.items()}
    records,old,oldpayloads,old_core=_sixth_reconstruct(payloads)
    b=decode(read_exact(source,f'{DIRECTORY}/{BINDING_NAME}',SIXTH_BINDING_PIN,96*1024))
    require(b==binding_document(b['bindings'],SIXTH_MANIFEST_SHA),'Exact sixth binding manifest')
    bindings=b['bindings'];prior=_sixth_bindings(bindings,records,old,old_core,ledger)
    validate_source_owners(source,prior,old_core,ledger);_next_support_source(source,ledger,old_core)
    return {'sha256':SIXTH_MANIFEST_SHA,'bytes':SIXTH_MANIFEST_BYTES},bindings,payloads
def validate_sixth_output(root,manifest,bindings,ledger):
    require(manifest=={'sha256':SIXTH_MANIFEST_SHA,'bytes':SIXTH_MANIFEST_BYTES},'Exact sixth manifest pin')
    payloads={path:read_exact(root,path,pin,128*1024 if path.endswith(SIXTH_MANIFEST_NAME) else 48*1024) for path,pin in SIXTH_PUBLIC_PINS.items()}
    records,old,_,old_core=_sixth_reconstruct(payloads);_sixth_bindings(bindings,records,old,old_core,ledger)
    return set(payloads)
def sixth_selftest(payloads,bindings,ledger):
    import copy
    records,old,prior_payloads,old_core=_sixth_reconstruct(payloads)
    _sixth_bindings(bindings,records,old,old_core,ledger)
    fifth_selftest(prior_payloads,bindings,ledger)
    n=0
    def reject(fn):
        nonlocal n
        try:fn()
        except (ValueError,KeyError,TypeError):n+=1
        else:raise ValueError('Fourth finite negative accepted')
    for rid in SIXTH_FIELDS:
        for mode in ('omit','value','unit','grant','component','label','condition','level','old-core','extra'):
            r=copy.deepcopy(records[rid]);f=r['fields'][-1]
            if mode=='omit':r['fields'].pop()
            elif mode=='value':
                if 'levels' in f:f['levels'][0][1]+=1
                else:f['fixed']+=1
            elif mode=='unit':f['unit']='other'
            elif mode=='grant':f['grant']='OtherPlayer'
            elif mode=='component':f['component']='OtherPlayer'
            elif mode=='label':f['component_label']='Other'
            elif mode=='condition':f['condition']='Unsupported'
            elif mode=='level':f['levels']=[[21,1]]
            elif mode=='old-core':r['fields'][0]['unit']='Other'
            elif mode=='extra':r['fields'].append(f.copy())
            reject(lambda:_sixth_strip_one(rid,r))
    require(n==10*len(SIXTH_FIELDS),'Exact sixth negative count')
fifth_assemble_current_gems=assemble_current_gems
fifth_validate_current_gem_output=validate_current_gem_output
def assemble_current_gems(source,ledger):
    return assemble_sixth_current_gems(source,ledger)
def validate_current_gem_output(root,manifest,bindings,ledger):
    if manifest=={'sha256':SIXTH_MANIFEST_SHA,'bytes':SIXTH_MANIFEST_BYTES}:
        return validate_sixth_output(root,manifest,bindings,ledger)
    return fifth_validate_current_gem_output(root,manifest,bindings,ledger)
def selftest(payloads,bindings,ledger):
    return sixth_selftest(payloads,bindings,ledger)

# Exact seventh finite current generation. All published prior readers remain unchanged.
SEVENTH_MANIFEST_SHA = '11ec539c38d44eaee7849c9fa08a97685c8da55cdb4fbd647186eb3b27e7a28b'
SEVENTH_MANIFEST_BYTES = 103079
SEVENTH_MANIFEST_NAME = f"manifest.{SEVENTH_MANIFEST_SHA}.json"
SEVENTH_BINDING_PIN = json.loads('[91211,"bcfbb88ffeba8811b2ded9f0a0ffe9bba936c9880e705ed21a69b2d1888e2325"]')
SEVENTH_FIELDS = json.loads('{"rg101-06a21d5cbee070ecca851589":[{"component":"SupportBloodFountainPlayer","component_label":null,"condition":"Totems created by supported skills; excludes the combination of Minion and Persistent skills","field":"font_of_blood_radius","fixed":4,"grant":"SupportBloodFountainPlayer","label":"Blood Font radius","raw_stat_id":"font_of_blood_radius","scope":"effect-static","unit":"metres"},{"component":"SupportBloodFountainPlayer","component_label":null,"condition":"Allies inside Blood Fonts created by supported Totems; Physical damage dealt by supported Totem. Totems created by supported skills; excludes the combination of Minion and Persistent skills","field":"allies_in_font_of_blood_radius_leech_%_of_my_physical_damage_as_life","fixed":12,"grant":"SupportBloodFountainPlayer","label":"Life leech as % of Totem Physical damage","raw_stat_id":"allies_in_font_of_blood_radius_leech_%_of_my_physical_damage_as_life","scope":"effect-static","unit":"percent"}],"rg101-105aaab12bb2f6b8ee21fc94":[{"component":"SupportAncestralCallPlayerTwo","component_label":null,"condition":"Supported Strikes you use yourself; excludes Minion skills and Skills with a Usage Condition","field":"ancestral_call_spirit_strike_interval_ms","fixed":3,"grant":"SupportAncestralCallPlayerTwo","label":"Ancestral Boost interval","raw_stat_id":"ancestral_call_spirit_strike_interval_ms","scope":"effect-static","unit":"seconds"}],"rg101-1099f35c105ae18433f50e3b":[{"component":"SupportChargeInhibitionPlayer","component_label":null,"condition":"If you have a Charge; supported skills you use or trigger yourself cannot consume Charges and cannot require Charges to be used","field":"support_charge_inhibitor_damage_+%_final_if_you_have_charge","fixed":15,"grant":"SupportChargeInhibitionPlayer","label":"More damage","raw_stat_id":"support_charge_inhibitor_damage_+%_final_if_you_have_charge","scope":"effect-static","unit":"percent"}],"rg101-1404da3b8ed8a1b4fb779024":[{"component":"SupportForkPlayer","component_label":null,"condition":"Projectiles from supported skills after Forking","field":"support_fork_forked_projectile_damage_+%_final","fixed":30,"grant":"SupportForkPlayer","label":"Less projectile damage","raw_stat_id":"support_fork_forked_projectile_damage_+%_final","scope":"effect-static","unit":"percent"}],"rg101-16bb9a7271f643df29669b2f":[{"component":"SupportRetreatPlayerTwo","component_label":null,"condition":"Damaged an enemy with a Melee Hit within past 8 seconds; supported skills cannot deal Melee damage","field":"support_retreating_assault_projectile_damage_+%_final_if_melee_hit_in_past_8_seconds","fixed":25,"grant":"SupportRetreatPlayerTwo","label":"More Projectile damage","raw_stat_id":"support_retreating_assault_projectile_damage_+%_final_if_melee_hit_in_past_8_seconds","scope":"effect-static","unit":"percent"}],"rg101-17aee8865d578309212b0f1d":[{"component":"SupportShockingLeapPlayer","component_label":null,"condition":"First Critical Hit during each use of supported leap skills you use yourself; creates Shocked Ground","field":"support_shocking_leap_shocked_ground_duration_ms","fixed":4,"grant":"SupportShockingLeapPlayer","label":"Shocked Ground duration","raw_stat_id":"support_shocking_leap_shocked_ground_duration_ms","scope":"effect-static","unit":"seconds"},{"component":"SupportShockingLeapPlayer","component_label":null,"condition":"Ground created by first Critical Hit during each use of supported leap skills you use yourself","field":"support_shocking_leap_shocked_ground_radius","fixed":2,"grant":"SupportShockingLeapPlayer","label":"Shocked Ground radius","raw_stat_id":"support_shocking_leap_shocked_ground_radius","scope":"effect-static","unit":"metres"}],"rg101-1d46786ac4c2fd0e87a8ce40":[{"component":"SupportCulminationPlayerTwo","component_label":null,"condition":"Supported Melee Attacks you use yourself that Hit; all Combo expended on use","field":"support_culmination_damage_+%_final_per_combo_stack","fixed":4,"grant":"SupportCulminationPlayerTwo","label":"More damage per Combo expended","raw_stat_id":"support_culmination_damage_+%_final_per_combo_stack","scope":"effect-static","unit":"percent"},{"component":"SupportCulminationPlayerTwo","component_label":null,"condition":"Supported Melee Attacks you use yourself that Hit gain Combo when you successfully Strike targets with other Melee Attacks; expend all Combo on use; cannot support skills already gaining Combo","field":"skill_maximum_number_of_combo_stacks","fixed":10,"grant":"SupportCulminationPlayerTwo","label":"Maximum Combo","raw_stat_id":"skill_maximum_number_of_combo_stacks","scope":"effect-static","unit":"Combo"}],"rg101-2e3af67be95d44c0ddc83f15":[{"component":"SupportRagePlayer","component_label":null,"condition":"On Melee Hit with supported skills","field":"gain_x_rage_on_melee_hit","fixed":3,"grant":"SupportRagePlayer","label":"Rage granted","raw_stat_id":"gain_x_rage_on_melee_hit","scope":"effect-static","unit":"Rage"}],"rg101-3770301d43d0eaa218d8c7a3":[{"component":"SupportCulminationPlayer","component_label":null,"condition":"Supported Melee Attacks you use yourself that Hit; all Combo expended on use","field":"support_culmination_damage_+%_final_per_combo_stack","fixed":3,"grant":"SupportCulminationPlayer","label":"More damage per Combo expended","raw_stat_id":"support_culmination_damage_+%_final_per_combo_stack","scope":"effect-static","unit":"percent"},{"component":"SupportCulminationPlayer","component_label":null,"condition":"Supported Melee Attacks you use yourself that Hit gain Combo when you successfully Strike targets with other Melee Attacks; expend all Combo on use; cannot support skills already gaining Combo","field":"skill_maximum_number_of_combo_stacks","fixed":10,"grant":"SupportCulminationPlayer","label":"Maximum Combo","raw_stat_id":"skill_maximum_number_of_combo_stacks","scope":"effect-static","unit":"Combo"}],"rg101-3a48d4ee6f9da2c245e7e724":[{"component":"SupportExpandPlayer","component_label":null,"condition":"Supported Area Spells you cast yourself; excludes Channelling, cooldown or skills already gaining Seals","field":"support_%_of_total_cast_time_as_base_skill_seal_gain_interval","fixed":200,"grant":"SupportExpandPlayer","label":"Seal gain interval as % of cast time","raw_stat_id":"support_%_of_total_cast_time_as_base_skill_seal_gain_interval","scope":"effect-static","unit":"percent"},{"component":"SupportExpandPlayer","component_label":null,"condition":"Supported Area Spells you cast yourself; excludes Channelling, cooldown or skills already gaining Seals; Seals break when cast","field":"skill_area_of_effect_+%_per_broken_seal","fixed":30,"grant":"SupportExpandPlayer","label":"Increased Area of Effect per Seal broken","raw_stat_id":"skill_area_of_effect_+%_per_broken_seal","scope":"effect-static","unit":"percent"},{"component":"SupportExpandPlayer","component_label":null,"condition":"Supported Area Spells you cast yourself; excludes Channelling, cooldown or skills already gaining Seals","field":"base_maximum_seals_for_skill","fixed":3,"grant":"SupportExpandPlayer","label":"Maximum Seals","raw_stat_id":"base_maximum_seals_for_skill","scope":"effect-static","unit":"Seals"}],"rg101-40b510378d51f9f63a359867":[{"component":"SupportPiercePlayerThree","component_label":null,"condition":"Projectiles from supported skills Pierce all Targets","field":"support_pierce_damage_+%_final_per_pierced_target","fixed":20,"grant":"SupportPiercePlayerThree","label":"Less projectile damage for each enemy Pierced","raw_stat_id":"support_pierce_damage_+%_final_per_pierced_target","scope":"effect-static","unit":"percent"}],"rg101-4186527c924030a0900e558c":[{"component":"SupportRagePlayerTwo","component_label":null,"condition":"On Melee Hit with supported skills","field":"gain_x_rage_on_melee_hit","fixed":5,"grant":"SupportRagePlayerTwo","label":"Rage granted","raw_stat_id":"gain_x_rage_on_melee_hit","scope":"effect-static","unit":"Rage"}],"rg101-430800b2734f8caf20cae55d":[{"component":"SupportUnleashPlayer","component_label":null,"condition":"Repeatable Spells you cast yourself; excludes cooldown or skills already gaining Seals","field":"support_%_of_total_cast_time_as_base_skill_seal_gain_interval","fixed":200,"grant":"SupportUnleashPlayer","label":"Seal gain interval as % of cast time","raw_stat_id":"support_%_of_total_cast_time_as_base_skill_seal_gain_interval","scope":"effect-static","unit":"percent"},{"component":"SupportUnleashPlayer","component_label":null,"condition":"Supported Spells; Seals break when cast","field":"skill_rapid_fire_repeats_per_broken_seal","fixed":1,"grant":"SupportUnleashPlayer","label":"Repeats per Seal broken","raw_stat_id":"skill_rapid_fire_repeats_per_broken_seal","scope":"effect-static","unit":"count"},{"component":"SupportUnleashPlayer","component_label":null,"condition":"Supported Skills","field":"base_maximum_seals_for_skill","fixed":2,"grant":"SupportUnleashPlayer","label":"Maximum Seals","raw_stat_id":"base_maximum_seals_for_skill","scope":"effect-static","unit":"Seals"},{"component":"SupportUnleashPlayer","component_label":null,"condition":"Supported Skills when Repeating","field":"support_spell_rapid_fire_repeat_use_damage_+%_final","fixed":50,"grant":"SupportUnleashPlayer","label":"Less damage","raw_stat_id":"support_spell_rapid_fire_repeat_use_damage_+%_final","scope":"effect-static","unit":"percent"}],"rg101-50deef46d403a8cee2c039db":[{"component":"SupportSalvoPlayer","component_label":null,"condition":"Self-used Projectile Attacks; excludes Combo requirements, cooldown or skills already gaining Seals","field":"base_skill_seal_gain_interval_ms","fixed":1,"grant":"SupportSalvoPlayer","label":"Seal gain interval","raw_stat_id":"base_skill_seal_gain_interval_ms","scope":"effect-static","unit":"seconds"},{"component":"SupportSalvoPlayer","component_label":null,"condition":"Supported Skills; Seals broken on use","field":"base_maximum_seals_for_skill","fixed":6,"grant":"SupportSalvoPlayer","label":"Maximum Seals","raw_stat_id":"base_maximum_seals_for_skill","scope":"effect-static","unit":"Seals"},{"component":"SupportSalvoPlayer","component_label":null,"condition":"Projectiles from supported skills fired in random directions","field":"skill_additional_projectiles_per_seal_broken","fixed":1,"grant":"SupportSalvoPlayer","label":"Additional Projectiles per Seal broken","raw_stat_id":"skill_additional_projectiles_per_seal_broken","scope":"effect-static","unit":"count"}],"rg101-5732a0e425e360e7b2472b2a":[{"component":"SupportPersistentGroundPlayerTwo","component_label":null,"condition":"Ground Surfaces created by supported skills; they only end when their duration expires","field":"ground_effect_duration_+%","fixed":50,"grant":"SupportPersistentGroundPlayerTwo","label":"Increased Ground Surface duration","raw_stat_id":"ground_effect_duration_+%","scope":"effect-static","unit":"percent"}],"rg101-60513358505018943d118943":[{"component":"SupportVanguardPlayerTwo","component_label":null,"condition":"When supported shield attack Stuns an enemy; scales with supported skill gem level","field":"gain_X_guard_on_stun","grant":"SupportVanguardPlayerTwo","label":"Guard on Stun","levels":[[1,10],[2,12],[3,14],[4,16],[5,18],[6,20],[7,22],[8,24],[9,26],[10,28],[11,30],[12,34],[13,38],[14,42],[15,46],[16,50],[17,54],[18,58],[19,62],[20,66]],"raw_stat_id":"gain_X_guard_on_stun","scope":"effect-level","unit":"count"},{"component":"SupportVanguardPlayerTwo","component_label":null,"condition":"Additional Guard if the supported shield attack Heavy Stuns; scales with supported skill gem level","field":"gain_X_guard_on_heavy_stun","grant":"SupportVanguardPlayerTwo","label":"Additional Guard on Heavy Stun","levels":[[1,15],[2,30],[3,45],[4,60],[5,75],[6,90],[7,105],[8,120],[9,135],[10,150],[11,165],[12,180],[13,195],[14,210],[15,225],[16,240],[17,255],[18,270],[19,285],[20,300]],"raw_stat_id":"gain_X_guard_on_heavy_stun","scope":"effect-level","unit":"count"},{"component":"SupportVanguardPlayerTwo","component_label":null,"condition":"Guard from supported shield attack Stuns","field":"guard_on_stun_guard_duration_ms","fixed":4,"grant":"SupportVanguardPlayerTwo","label":"Guard duration","raw_stat_id":"guard_on_stun_guard_duration_ms","scope":"effect-static","unit":"seconds"}],"rg101-685a83709397df1f7b5ffbb5":[{"component":"SupportPersistentGroundPlayer","component_label":null,"condition":"Ground Surfaces created by supported skills","field":"ground_effect_duration_+%","fixed":50,"grant":"SupportPersistentGroundPlayer","label":"Increased Ground Surface duration","raw_stat_id":"ground_effect_duration_+%","scope":"effect-static","unit":"percent"}],"rg101-6a8e915c7d39967aa3c8e962":[{"component":"SupportVanguardPlayer","component_label":null,"condition":"When supported shield attack Stuns an enemy; scales with supported skill gem level","field":"gain_X_guard_on_stun","grant":"SupportVanguardPlayer","label":"Guard on Stun","levels":[[1,10],[2,12],[3,14],[4,16],[5,18],[6,20],[7,22],[8,24],[9,26],[10,28],[11,30],[12,34],[13,38],[14,42],[15,46],[16,50],[17,54],[18,58],[19,62],[20,66]],"raw_stat_id":"gain_X_guard_on_stun","scope":"effect-level","unit":"count"},{"component":"SupportVanguardPlayer","component_label":null,"condition":"Additional Guard if the supported shield attack Heavy Stuns; scales with supported skill gem level","field":"gain_X_guard_on_heavy_stun","grant":"SupportVanguardPlayer","label":"Additional Guard on Heavy Stun","levels":[[1,10],[2,20],[3,30],[4,40],[5,50],[6,60],[7,70],[8,80],[9,90],[10,100],[11,110],[12,120],[13,130],[14,140],[15,150],[16,160],[17,170],[18,180],[19,190],[20,200]],"raw_stat_id":"gain_X_guard_on_heavy_stun","scope":"effect-level","unit":"count"},{"component":"SupportVanguardPlayer","component_label":null,"condition":"Guard from supported shield attack Stuns","field":"guard_on_stun_guard_duration_ms","fixed":4,"grant":"SupportVanguardPlayer","label":"Guard duration","raw_stat_id":"guard_on_stun_guard_duration_ms","scope":"effect-static","unit":"seconds"}],"rg101-7efe3519accef46bf1724790":[{"component":"FistOfWarSupportPlayerTwo","component_label":null,"condition":"Supported Slams you use yourself","field":"ancestral_slam_interval_duration","fixed":4,"grant":"FistOfWarSupportPlayerTwo","label":"Minimum interval between Ancestrally Boosted Attacks","raw_stat_id":"ancestral_slam_interval_duration","scope":"effect-static","unit":"seconds"}],"rg101-8570bda1d4b83ade0bc0824d":[{"component":"SupportPursuitPlayerTwo","component_label":null,"condition":"Damaged an enemy with a Projectile Attack Hit within past 8 seconds; supported skills cannot deal Projectile damage","field":"support_advancing_assault_melee_damage_+%_final_if_projectile_attack_damage_hit_in_past_8_seconds","fixed":25,"grant":"SupportPursuitPlayerTwo","label":"More Melee damage","raw_stat_id":"support_advancing_assault_melee_damage_+%_final_if_projectile_attack_damage_hit_in_past_8_seconds","scope":"effect-static","unit":"percent"}],"rg101-87b9b99221a08bb25e62223a":[{"component":"SupportSacrificialLambPlayer","component_label":null,"condition":"Your skills that can target Minions prioritise Minions created by supported skills within this distance, before your other Minions if possible","field":"support_sacrificial_lamb_base_radius","fixed":6,"grant":"SupportSacrificialLambPlayer","label":"Prioritised Minion targeting radius","raw_stat_id":"support_sacrificial_lamb_base_radius","scope":"effect-static","unit":"metres"}],"rg101-8f71b4dd6e3b07fe4095c715":[{"component":"SupportChillingIcePlayer","component_label":null,"condition":"When supported skills that Hit Freeze an enemy, creating Chilled Ground","field":"chilling_ice_create_chilled_ground_on_freeze_base_duration_ms","fixed":8,"grant":"SupportChillingIcePlayer","label":"Chilled Ground duration","raw_stat_id":"chilling_ice_create_chilled_ground_on_freeze_base_duration_ms","scope":"effect-static","unit":"seconds"}],"rg101-91a2e7a6d92a87ef5e704429":[{"component":"FistOfWarSupportPlayer","component_label":null,"condition":"Supported Slams you use yourself","field":"ancestral_slam_interval_duration","fixed":6,"grant":"FistOfWarSupportPlayer","label":"Minimum interval between Ancestrally Boosted Attacks","raw_stat_id":"ancestral_slam_interval_duration","scope":"effect-static","unit":"seconds"}],"rg101-9dc54af9101ea9b6b4666d0a":[{"component":"SupportFlukePlayer","component_label":null,"condition":"Skills triggered by supported skills; randomly recover between 0% and 20% of cost","field":"support_randomise_lower_recover_%_cost_on_use","fixed":0,"grant":"SupportFlukePlayer","label":"Minimum cost recovered on use","raw_stat_id":"support_randomise_lower_recover_%_cost_on_use","scope":"effect-static","unit":"percent"},{"component":"SupportFlukePlayer","component_label":null,"condition":"Skills triggered by supported skills; randomly recover between 0% and 20% of cost","field":"support_randomise_higher_recover_%_cost_on_use","fixed":20,"grant":"SupportFlukePlayer","label":"Maximum cost recovered on use","raw_stat_id":"support_randomise_higher_recover_%_cost_on_use","scope":"effect-static","unit":"percent"},{"component":"SupportFlukePlayer","component_label":null,"condition":"Skills triggered by supported skills; random range from 40% less to 60% more Damage","field":"support_randomise_lower_damage_+%_final","fixed":40,"grant":"SupportFlukePlayer","label":"Random damage range: less endpoint","raw_stat_id":"support_randomise_lower_damage_+%_final","scope":"effect-static","unit":"percent"},{"component":"SupportFlukePlayer","component_label":null,"condition":"Skills triggered by supported skills; random range from 40% less to 60% more Damage","field":"support_randomise_higher_damage_+%_final","fixed":60,"grant":"SupportFlukePlayer","label":"Random damage range: more endpoint","raw_stat_id":"support_randomise_higher_damage_+%_final","scope":"effect-static","unit":"percent"}],"rg101-a32193946f1617db9a9a7f02":[{"component":"SupportRetreatPlayer","component_label":null,"condition":"Damaged an enemy with a Melee Hit within past 8 seconds; supported skills cannot deal Melee damage","field":"support_retreating_assault_projectile_damage_+%_final_if_melee_hit_in_past_8_seconds","fixed":20,"grant":"SupportRetreatPlayer","label":"More Projectile damage","raw_stat_id":"support_retreating_assault_projectile_damage_+%_final_if_melee_hit_in_past_8_seconds","scope":"effect-static","unit":"percent"}],"rg101-a5ad8fd930dfd9b18081020d":[{"component":"SupportWindowOfOpportunityPlayer","component_label":null,"condition":"Supported channelling skills with special effects on Perfect Timing","field":"perfect_timing_window_ms_+%","fixed":35,"grant":"SupportWindowOfOpportunityPlayer","label":"Shorter Perfect Timing window","raw_stat_id":"perfect_timing_window_ms_+%","scope":"effect-static","unit":"percent"},{"component":"SupportWindowOfOpportunityPlayer","component_label":null,"condition":"Supported Skills released with Perfect Timing","field":"support_window_of_opportunity_perfect_timing_damage_+%_final","fixed":35,"grant":"SupportWindowOfOpportunityPlayer","label":"More damage","raw_stat_id":"support_window_of_opportunity_perfect_timing_damage_+%_final","scope":"effect-static","unit":"percent"}],"rg101-af9566137478fa82e2130177":[{"component":"SupportHitAndRunPlayer","component_label":null,"condition":"Supported Attacks you use yourself become usable after you have moved 10 metres and become unusable again after use; cannot support skills with a cooldown or existing Usage Condition","field":"support_mobile_assault_skill_speed_+%_final","fixed":40,"grant":"SupportHitAndRunPlayer","label":"More Skill Speed","raw_stat_id":"support_mobile_assault_skill_speed_+%_final","scope":"effect-static","unit":"percent"},{"component":"SupportHitAndRunPlayer","component_label":null,"condition":"Supported Attacks you use yourself become usable after you have moved 10 metres and become unusable again after use; cannot support skills with a cooldown or existing Usage Condition","field":"skill_unusable_until_moved_X_distance","fixed":10,"grant":"SupportHitAndRunPlayer","label":"Movement needed to make skill usable","raw_stat_id":"skill_unusable_until_moved_X_distance","scope":"effect-static","unit":"metres"}],"rg101-b5d2cde138edf6d7ef498b31":[{"component":"SupportMarkOfSiphoningPlayerTwo","component_label":null,"condition":"Enemies marked by supported skills; 8% of Physical Attack damage taken from your Hits leeched to you as Life","field":"marked_enemies_leech_physical_attack_damage_taken_as_life_to_you_permyriad","fixed":8,"grant":"SupportMarkOfSiphoningPlayerTwo","label":"Life leech","raw_stat_id":"marked_enemies_leech_physical_attack_damage_taken_as_life_to_you_permyriad","scope":"effect-static","unit":"percent"},{"component":"SupportMarkOfSiphoningPlayerTwo","component_label":null,"condition":"Enemies marked by supported skills; 8% of Physical Attack damage taken from your Hits leeched to you as Mana","field":"marked_enemies_leech_physical_attack_damage_taken_as_mana_to_you_permyriad","fixed":8,"grant":"SupportMarkOfSiphoningPlayerTwo","label":"Mana leech","raw_stat_id":"marked_enemies_leech_physical_attack_damage_taken_as_mana_to_you_permyriad","scope":"effect-static","unit":"percent"}],"rg101-be7fe9b6de4231380b7957d2":[{"component":"SupportRagingCryPlayer","component_label":null,"condition":"Supported Warcries; counted enemies in range","field":"warcry_grant_X_rage_per_5_power","fixed":4,"grant":"SupportRagingCryPlayer","label":"Rage granted per 5 Power","raw_stat_id":"warcry_grant_X_rage_per_5_power","scope":"effect-static","unit":"Rage"}],"rg101-beb611b1e1129ba49e0019fc":[{"component":"SupportPursuitPlayer","component_label":null,"condition":"Damaged an enemy with a Projectile Attack Hit within past 8 seconds; supported skills cannot deal Projectile damage","field":"support_advancing_assault_melee_damage_+%_final_if_projectile_attack_damage_hit_in_past_8_seconds","fixed":20,"grant":"SupportPursuitPlayer","label":"More Melee damage","raw_stat_id":"support_advancing_assault_melee_damage_+%_final_if_projectile_attack_damage_hit_in_past_8_seconds","scope":"effect-static","unit":"percent"}],"rg101-c0010bc043dad9a71682366e":[{"component":"SupportRagePlayerThree","component_label":null,"condition":"On Melee Hit with supported skills","field":"gain_x_rage_on_melee_hit","fixed":5,"grant":"SupportRagePlayerThree","label":"Rage granted","raw_stat_id":"gain_x_rage_on_melee_hit","scope":"effect-static","unit":"Rage"},{"component":"SupportRagePlayerThree","component_label":null,"condition":"Supported skills while you are not at maximum Rage","field":"support_rage_attack_speed_+%_while_not_at_maximum_rage","fixed":10,"grant":"SupportRagePlayerThree","label":"Increased Attack speed","raw_stat_id":"support_rage_attack_speed_+%_while_not_at_maximum_rage","scope":"effect-static","unit":"percent"}],"rg101-c15479a5726de6f92c138e3c":[{"component":"SupportEchoingCryPlayer","component_label":null,"condition":"Supported Warcries Echo 2 times with a 1.3 second delay","field":"base_warcry_echo_X_times","fixed":2,"grant":"SupportEchoingCryPlayer","label":"Echoes","raw_stat_id":"base_warcry_echo_X_times","scope":"effect-static","unit":"count"},{"component":"SupportEchoingCryPlayer","component_label":null,"condition":"Supported Warcries Echo 2 times with a 1.3 second delay","field":"warcry_echo_delay_ms_from_support","fixed":1.3,"grant":"SupportEchoingCryPlayer","label":"Echo delay","raw_stat_id":"warcry_echo_delay_ms_from_support","scope":"effect-static","unit":"seconds"},{"component":"SupportEchoingCryPlayer","component_label":null,"condition":"Supported Warcries become usable after you have moved this distance, and become unusable again after use","field":"skill_unusable_until_moved_X_distance","fixed":10,"grant":"SupportEchoingCryPlayer","label":"Movement needed to make skill usable","raw_stat_id":"skill_unusable_until_moved_X_distance","scope":"effect-static","unit":"metres"},{"component":"SupportEchoingCryPlayer","component_label":null,"condition":"Supported Warcries","field":"support_echoing_cry_area_of_effect_+%_final","fixed":50,"grant":"SupportEchoingCryPlayer","label":"Less Area of Effect","raw_stat_id":"support_echoing_cry_area_of_effect_+%_final","scope":"effect-static","unit":"percent"},{"component":"SupportEchoingCryPlayer","component_label":null,"condition":"Supported Warcries per time they have Echoed","field":"warcry_echo_area_of_effect_+%_final_per_repeat","fixed":100,"grant":"SupportEchoingCryPlayer","label":"More Area of Effect per Echo","raw_stat_id":"warcry_echo_area_of_effect_+%_final_per_repeat","scope":"effect-static","unit":"percent"},{"component":"SupportEchoingCryPlayer","component_label":null,"condition":"Supported Warcries count enemies as having 50% less Power","field":"support_echoing_cry_warcry_monster_power_+%_final","fixed":50,"grant":"SupportEchoingCryPlayer","label":"Less counted enemy Power","raw_stat_id":"support_echoing_cry_warcry_monster_power_+%_final","scope":"effect-static","unit":"percent"},{"component":"SupportEchoingCryPlayer","component_label":null,"condition":"Supported Warcries","field":"support_echoing_cry_damage_+%_final","fixed":40,"grant":"SupportEchoingCryPlayer","label":"Less damage","raw_stat_id":"support_echoing_cry_damage_+%_final","scope":"effect-static","unit":"percent"}],"rg101-d754212d56d421312e4c0117":[{"component":"SupportHeightenedAccuracyPlayerTwo","component_label":null,"condition":"Supported Attacks that hit; cannot miss full-life targets","field":"support_additional_accurary_rating_+%_final","fixed":50,"grant":"SupportHeightenedAccuracyPlayerTwo","label":"More Accuracy Rating","raw_stat_id":"support_additional_accurary_rating_+%_final","scope":"effect-static","unit":"percent"}],"rg101-dc7b048f3b7b2babeec9835a":[{"component":"SupportSpellCascadePlayer","component_label":null,"condition":"Supported Cascadable Spells","field":"support_spell_cascade_area_of_effect_+%_final","fixed":20,"grant":"SupportSpellCascadePlayer","label":"Less Area of Effect","raw_stat_id":"support_spell_cascade_area_of_effect_+%_final","scope":"effect-static","unit":"percent"},{"component":"SupportSpellCascadePlayer","component_label":null,"condition":"Cascades to either side of targeted area along a random axis","field":"support_spell_cascade_area_of_effect_+%_for_cascade","fixed":20,"grant":"SupportSpellCascadePlayer","label":"Less Area of Effect of Cascades","raw_stat_id":"support_spell_cascade_area_of_effect_+%_for_cascade","scope":"effect-static","unit":"percent"},{"component":"SupportSpellCascadePlayer","component_label":null,"condition":"Supported Cascadable Spells","field":"support_spell_cascade_damage_+%_final","fixed":30,"grant":"SupportSpellCascadePlayer","label":"Less damage","raw_stat_id":"support_spell_cascade_damage_+%_final","scope":"effect-static","unit":"percent"}],"rg101-dd2d3253e22883fcf3e985b2":[{"component":"SupportAncestralCallPlayer","component_label":null,"condition":"Supported Strikes you use yourself; excludes Minion skills and Skills with a Usage Condition","field":"ancestral_call_spirit_strike_interval_ms","fixed":5,"grant":"SupportAncestralCallPlayer","label":"Ancestral Boost interval","raw_stat_id":"ancestral_call_spirit_strike_interval_ms","scope":"effect-static","unit":"seconds"}],"rg101-e06ba6833bc0a57186011205":[{"component":"SupportManaFountainPlayer","component_label":null,"condition":"Totems created by supported skills; excludes the combination of Minion and Persistent skills","field":"font_of_mana_radius","fixed":4,"grant":"SupportManaFountainPlayer","label":"Mana Font radius","raw_stat_id":"font_of_mana_radius","scope":"effect-static","unit":"metres"},{"component":"SupportManaFountainPlayer","component_label":null,"condition":"Allies inside Mana Fonts created by supported Totems; Physical damage dealt by supported Totem; excludes the combination of Minion and Persistent skills","field":"allies_in_font_of_mana_radius_leech_%_of_my_physical_damage_as_mana","fixed":12,"grant":"SupportManaFountainPlayer","label":"Mana Leech as % of Totem Physical damage","raw_stat_id":"allies_in_font_of_mana_radius_leech_%_of_my_physical_damage_as_mana","scope":"effect-static","unit":"percent"}],"rg101-f85c2c842f82876924f70c76":[{"component":"SupportAbidingHexPlayer","component_label":null,"condition":"Self-cast Curse skills consume a Power Charge on use; bonus when consumed. Cannot support skills already consuming Power Charges","field":"support_consume_power_charge_to_gain_curse_duration_+%_final","fixed":80,"grant":"SupportAbidingHexPlayer","label":"More duration","raw_stat_id":"support_consume_power_charge_to_gain_curse_duration_+%_final","scope":"effect-static","unit":"percent"}]}')
SEVENTH_IDENTITIES = json.loads('{"rg101-06a21d5cbee070ecca851589":["Metadata/Items/Gems/SupportGemFontofBlood","SupportBloodFountainPlayer"],"rg101-105aaab12bb2f6b8ee21fc94":["Metadata/Items/Gem/SupportGemAncestralCallTwo","SupportAncestralCallPlayerTwo"],"rg101-1099f35c105ae18433f50e3b":["Metadata/Items/Gem/SupportGemInhibitor","SupportChargeInhibitionPlayer"],"rg101-1404da3b8ed8a1b4fb779024":["Metadata/Items/Gems/SupportGemFork","SupportForkPlayer"],"rg101-16bb9a7271f643df29669b2f":["Metadata/Items/Gem/SupportGemRetreatTwo","SupportRetreatPlayerTwo"],"rg101-17aee8865d578309212b0f1d":["Metadata/Items/Gem/SupportGemShockingLeap","SupportShockingLeapPlayer"],"rg101-1d46786ac4c2fd0e87a8ce40":["Metadata/Items/Gem/SupportGemCulminationTwo","SupportCulminationPlayerTwo"],"rg101-2e3af67be95d44c0ddc83f15":["Metadata/Items/Gems/SupportGemRage","SupportRagePlayer"],"rg101-3770301d43d0eaa218d8c7a3":["Metadata/Items/Gem/SupportGemCulmination","SupportCulminationPlayer"],"rg101-3a48d4ee6f9da2c245e7e724":["Metadata/Items/Gems/SupportGemExpand","SupportExpandPlayer"],"rg101-40b510378d51f9f63a359867":["Metadata/Items/Gems/SupportGemPierceThree","SupportPiercePlayerThree"],"rg101-4186527c924030a0900e558c":["Metadata/Items/Gems/SupportGemRageTwo","SupportRagePlayerTwo"],"rg101-430800b2734f8caf20cae55d":["Metadata/Items/Gems/SupportGemUnleash","SupportUnleashPlayer"],"rg101-50deef46d403a8cee2c039db":["Metadata/Items/Gem/SupportGemSalvo","SupportSalvoPlayer"],"rg101-5732a0e425e360e7b2472b2a":["Metadata/Items/Gem/SupportGemDomainTwo","SupportPersistentGroundPlayerTwo"],"rg101-60513358505018943d118943":["Metadata/Items/Gem/SupportGemVanguardTwo","SupportVanguardPlayerTwo"],"rg101-685a83709397df1f7b5ffbb5":["Metadata/Items/Gem/SupportGemDomain","SupportPersistentGroundPlayer"],"rg101-6a8e915c7d39967aa3c8e962":["Metadata/Items/Gem/SupportGemVanguard","SupportVanguardPlayer"],"rg101-7efe3519accef46bf1724790":["Metadata/Items/Gems/SupportGemFistOfWarTwo","FistOfWarSupportPlayerTwo"],"rg101-8570bda1d4b83ade0bc0824d":["Metadata/Items/Gem/SupportGemPursuitTwo","SupportPursuitPlayerTwo"],"rg101-87b9b99221a08bb25e62223a":["Metadata/Items/Gem/SupportGemSacrificialLamb","SupportSacrificialLambPlayer"],"rg101-8f71b4dd6e3b07fe4095c715":["Metadata/Items/Gems/SupportGemFrostNexus","SupportChillingIcePlayer"],"rg101-91a2e7a6d92a87ef5e704429":["Metadata/Items/Gems/SupportGemFistOfWar","FistOfWarSupportPlayer"],"rg101-9dc54af9101ea9b6b4666d0a":["Metadata/Items/Gem/SupportGemFluke","SupportFlukePlayer"],"rg101-a32193946f1617db9a9a7f02":["Metadata/Items/Gem/SupportGemRetreat","SupportRetreatPlayer"],"rg101-a5ad8fd930dfd9b18081020d":["Metadata/Items/Gems/SupportGemWindowOfOpportunity","SupportWindowOfOpportunityPlayer"],"rg101-af9566137478fa82e2130177":["Metadata/Items/Gem/SupportGemHitAndRun","SupportHitAndRunPlayer"],"rg101-b5d2cde138edf6d7ef498b31":["Metadata/Items/Gems/SupportGemMarkOfSiphoningTwo","SupportMarkOfSiphoningPlayerTwo"],"rg101-be7fe9b6de4231380b7957d2":["Metadata/Items/Gem/SupportGemRagingCry","SupportRagingCryPlayer"],"rg101-beb611b1e1129ba49e0019fc":["Metadata/Items/Gem/SupportGemPursuit","SupportPursuitPlayer"],"rg101-c0010bc043dad9a71682366e":["Metadata/Items/Gems/SupportGemRageThree","SupportRagePlayerThree"],"rg101-c15479a5726de6f92c138e3c":["Metadata/Items/Gems/SupportGemEchoingCry","SupportEchoingCryPlayer"],"rg101-d754212d56d421312e4c0117":["Metadata/Items/Gems/SupportGemBullseyeTwo","SupportHeightenedAccuracyPlayerTwo"],"rg101-dc7b048f3b7b2babeec9835a":["Metadata/Items/Gem/SupportGemSpellCascade","SupportSpellCascadePlayer"],"rg101-dd2d3253e22883fcf3e985b2":["Metadata/Items/Gem/SupportGemAncestralCall","SupportAncestralCallPlayer"],"rg101-e06ba6833bc0a57186011205":["Metadata/Items/Gems/SupportGemFontofMana","SupportManaFountainPlayer"],"rg101-f85c2c842f82876924f70c76":["Metadata/Items/Gem/SupportGemAbidingHex","SupportAbidingHexPlayer"]}')
SEVENTH_PREIMAGE = json.loads('{"rg101-06a21d5cbee070ecca851589":"cf5ed9d954e31ec745280fab59c51f8ae78da2bb14812502dc63680d44aaf370","rg101-105aaab12bb2f6b8ee21fc94":"ae15cf267340fbe50b9fe090ba88b9b3c8e2ed58d11c6b10c4342ac13d047215","rg101-1099f35c105ae18433f50e3b":"e771642733de89c315c9933950cbf8da4df2aa8471eebc421d8efcafcb79d9da","rg101-1404da3b8ed8a1b4fb779024":"e060847b97ef70935d049913617d839c9b17a3a7332a7401a882026d614a971d","rg101-16bb9a7271f643df29669b2f":"e76b8af7a00f85668ae411344b7310621de1efe16499343bac283311962e464f","rg101-17aee8865d578309212b0f1d":"d681be5a727cbc5e69f73f9f028ae3047d437578b4966060db43c9e949012fc6","rg101-1d46786ac4c2fd0e87a8ce40":"ccc8c5c5f4ad891536dd8cb1f4e98ea0240900c18d1faf41a77aea6b531beb2b","rg101-2e3af67be95d44c0ddc83f15":"eeb175b20b32a780cbda6cea116581525cb17fde368a1e1c4834ed4978572a05","rg101-3770301d43d0eaa218d8c7a3":"71d15b725445b96be30b7e118dbb0c796aaf9703c4a871821e254608d93ed53b","rg101-3a48d4ee6f9da2c245e7e724":"a38b19cd7cb4ea9fd6b67707007dd7847d48385c776fe2bde706bd37b0b256ef","rg101-40b510378d51f9f63a359867":"2b7fd9a80fcc87b9b07d6c4701c9c0763abe5de9a94262146f0e11d7418018c3","rg101-4186527c924030a0900e558c":"8feed26b282f39b25bb2d77a89c0e430565efe5a67f3b259caec2a932d997c30","rg101-430800b2734f8caf20cae55d":"d355e831af4b2107b6a8ad4d20145e03b9bb9dbb175832a09a898cea916dad45","rg101-50deef46d403a8cee2c039db":"308c5cbb83479aacd133893944f9601ba14d01f2176a6d728ee326290e445ee3","rg101-5732a0e425e360e7b2472b2a":"620f6532160f3b6357aa5cc3c24478e8a0879562acd5cdc585b82ee95c7ef443","rg101-60513358505018943d118943":"64af99a99b36970be630571a35db759076ecd420d80d8ff55290d933711085a1","rg101-685a83709397df1f7b5ffbb5":"80e1282e97b8162ea63c1e0ceb3f2981f1dc18e22a15b79b1d031e83fbbd635e","rg101-6a8e915c7d39967aa3c8e962":"df58f8ea806c35fb34790e8f4d22b297f24d870552649222e60cc8281207b724","rg101-7efe3519accef46bf1724790":"23eaffd23c98f28ca06278034860294b063a2362b895de048938e9b1abc384c9","rg101-8570bda1d4b83ade0bc0824d":"fa9458aa9f37e964f3704927432707a5ef8a2dd611686c566c8f99fdd60dbbba","rg101-87b9b99221a08bb25e62223a":"d54e5fb0d08c310375f07d50c9eb8e4ee8eb45cfd44f6093d2e7c20d64714855","rg101-8f71b4dd6e3b07fe4095c715":"03c4882f7bd8ff3f44305c826aaf39aade9a150feb014bc73677acef48383b23","rg101-91a2e7a6d92a87ef5e704429":"c3e01e58c76d87a3bb3c1d0ce139aac820240a81bafcc00a42d18303e87ab142","rg101-9dc54af9101ea9b6b4666d0a":"30026b847735bdc60bd33a8c57a94817f1a4187deeda9fba5f065477b9898d6e","rg101-a32193946f1617db9a9a7f02":"7d434b6fb00ca690443e09a5eb45c0604e796e30f4374a1176581f4cd34cc4b3","rg101-a5ad8fd930dfd9b18081020d":"a219459220a86f8cbb1910d11347b9b3eb7bd055f285aa001092b39db8086f85","rg101-af9566137478fa82e2130177":"d71000d756e5c96cd8e529c5aa7b51f9ac2d33550a28903f0017d1eff5314d85","rg101-b5d2cde138edf6d7ef498b31":"8d987cd456d6ea468fdc3bf3522a5b1899daa3a896a33e9bf01260e4b61db45a","rg101-be7fe9b6de4231380b7957d2":"73a26088bed68c26be06bd3874ed65250c9acf57d62fad0aded0b819ca71a1c4","rg101-beb611b1e1129ba49e0019fc":"0fabe3cec4479c22a6888213f71cd8f420907eecd86df32627a9d5d692c1907a","rg101-c0010bc043dad9a71682366e":"8be43ad77a3206e448fd4b5bd855df4310573e3a6c293b435e4408bb41cd10db","rg101-c15479a5726de6f92c138e3c":"5c87d325cd18db66523607724bc880b8dcfde2e8bb512d2df068118a03151cfb","rg101-d754212d56d421312e4c0117":"b8c57925dc9070ee8a54c28d3e4ed5ec06571cf583cf09b39ac781cead92379d","rg101-dc7b048f3b7b2babeec9835a":"8c8710aa5c945caf07ebabf2e18a663c40ab2510f3e1a00419f76b9f8034c8ab","rg101-dd2d3253e22883fcf3e985b2":"ea6b7f9fcc306954dc9e42aebfad515d9063fa00a3bd6472b1ec984637abbf94","rg101-e06ba6833bc0a57186011205":"988f76d4f5fa19a66e8d259447859962196dd28301f9f7373e3f7d2b036aee37","rg101-f85c2c842f82876924f70c76":"8de40ac80f3e525051ead9b5a488583c9155409618282359d03669047a0d112f"}')
SEVENTH_SHARDS = json.loads('{"0.2a6806da8882db3fb640f6c4be0002b5933b0ef327ffe65753f2186e658e8e29.json":[27910,"2a6806da8882db3fb640f6c4be0002b5933b0ef327ffe65753f2186e658e8e29"],"1.4f0966e59ef79079336ac03615d7a82166d962639c94df06055d98dcf0697618.json":[38071,"4f0966e59ef79079336ac03615d7a82166d962639c94df06055d98dcf0697618"],"2.c52c6a2b21e995adbd335e6a57ea0edb4dcc2f7e71a7ca99eaa1569a9e5126df.json":[31686,"c52c6a2b21e995adbd335e6a57ea0edb4dcc2f7e71a7ca99eaa1569a9e5126df"],"3.2b51d0dd09ec589b1bdcdd5dafab97e42d0625d16ca6fc2e2a4c022d7810ab9e.json":[35565,"2b51d0dd09ec589b1bdcdd5dafab97e42d0625d16ca6fc2e2a4c022d7810ab9e"],"4.93308fc575b761a90809c6d9f91bb79f54a619f59da7e808435546263a4109b7.json":[47068,"93308fc575b761a90809c6d9f91bb79f54a619f59da7e808435546263a4109b7"],"5.c5e745829553c3974eeae67977ea85289a338b59ab0c8e0a5389135cfa6ba2b8.json":[40911,"c5e745829553c3974eeae67977ea85289a338b59ab0c8e0a5389135cfa6ba2b8"],"6.9f9196957c3bcfcfdfe2bcd22ef1d91d309252d53ce7e00316fa78f6924cf5e5.json":[25103,"9f9196957c3bcfcfdfe2bcd22ef1d91d309252d53ce7e00316fa78f6924cf5e5"],"7.11414e4fefac38b4a97923f6f780e8a492e1d24fa9eda5336b0ee14957ebb53c.json":[33322,"11414e4fefac38b4a97923f6f780e8a492e1d24fa9eda5336b0ee14957ebb53c"],"8.e7a2775b19db64d3a59b09389df729f76362772d7e6a28bfbb2ca9ab5fe035b1.json":[39189,"e7a2775b19db64d3a59b09389df729f76362772d7e6a28bfbb2ca9ab5fe035b1"],"9.1cd8e2c46a704a2cdea5c81a5fc9e7cac63735879b37a99cec9323711b6cb544.json":[41611,"1cd8e2c46a704a2cdea5c81a5fc9e7cac63735879b37a99cec9323711b6cb544"],"a.4b18be17336cd8aeab8d3027ebb59bb98b706d13c07b2cc60e860b7b7e809ac5.json":[22737,"4b18be17336cd8aeab8d3027ebb59bb98b706d13c07b2cc60e860b7b7e809ac5"],"b.499154cfc5484d51a1d8fc931629592e02b43539715a1d2e6bdc4463593f4514.json":[32003,"499154cfc5484d51a1d8fc931629592e02b43539715a1d2e6bdc4463593f4514"],"c.756d0c550350aec8b7089045c9e014599a9f885d779c799913d8f9e6c5a86843.json":[28439,"756d0c550350aec8b7089045c9e014599a9f885d779c799913d8f9e6c5a86843"],"d.c745deaecb2ed92a278bcafd042bb518c6a6494c1a0f18f628eab477da7fb102.json":[22256,"c745deaecb2ed92a278bcafd042bb518c6a6494c1a0f18f628eab477da7fb102"],"e.f54d9aa1fddc2efb0fd9dfd72e92eb347e379a960aeafb914e4792286bf9b731.json":[33835,"f54d9aa1fddc2efb0fd9dfd72e92eb347e379a960aeafb914e4792286bf9b731"],"f.f29e1621997228e4e57cce0364be24c4a8d0dd15cb33fcd14c2463e18d32e681.json":[24340,"f29e1621997228e4e57cce0364be24c4a8d0dd15cb33fcd14c2463e18d32e681"]}')
SEVENTH_SOURCE_NAMES = set(SEVENTH_SHARDS) | {'manifest.json', BINDING_NAME}
SEVENTH_PUBLIC_PINS = {f'{DIRECTORY}/{name}':pin for name,pin in SEVENTH_SHARDS.items()}
SEVENTH_PUBLIC_PINS[f'{DIRECTORY}/{SEVENTH_MANIFEST_NAME}'] = [SEVENTH_MANIFEST_BYTES, SEVENTH_MANIFEST_SHA]
RETAINED_PUBLIC_PINS = RETAINED_PUBLIC_PINS | SEVENTH_PUBLIC_PINS

SEVENTH_LIMIT = 'Finite reviewed support effects include explicit parent gem Guard levels only where independently established.'
def _seventh_strip_one(rid,record):
    import copy
    r=copy.deepcopy(record);fields=SEVENTH_FIELDS[rid]
    require(r['metadata']==SEVENTH_IDENTITIES[rid][0] and r['primary_grant']==SEVENTH_IDENTITIES[rid][1],'Exact seventh primary identity')
    require(len(r['fields'])>=len(fields) and canonical(r['fields'][-len(fields):])==canonical(fields),'Exact seventh finite fields')
    r['fields']=r['fields'][:-len(fields)]
    require(sha(canonical(r))==SEVENTH_PREIMAGE[rid],'Exact seventh old record preimage')
    return r
def _seventh_strip(records):
    prior=dict(records)
    for rid in SEVENTH_FIELDS:prior[rid]=_seventh_strip_one(rid,records[rid])
    return prior
def _seventh_reconstruct(payloads):
    import copy
    require(set(payloads)==set(SEVENTH_PUBLIC_PINS),'Exact seventh public inventory')
    for name,pin in SEVENTH_PUBLIC_PINS.items():check_pin(payloads[name],pin,128*1024 if name.endswith(SEVENTH_MANIFEST_NAME) else 48*1024)
    m=decode(payloads[f'{DIRECTORY}/{SEVENTH_MANIFEST_NAME}'])
    require(len(m['limits'])==11 and m['limits'][-1]==SEVENTH_LIMIT,'Exact seventh scope')
    records={};docs={};previous=copy.deepcopy(m);previous['limits'].pop();old_payloads={}
    for b,ref in m['groups'].items():
        path=f'{DIRECTORY}/{b}.{ref["sha256"]}.json';require(path in payloads and [ref['bytes'],ref['sha256']]==SEVENTH_PUBLIC_PINS[path],'Exact seventh group')
        d=decode(payloads[path]);require(d['bucket']==b and len(d['records'])==ref['count'] and not set(d['records'])&set(records),'Exact seventh shard')
        docs[b]=d;records.update(d['records'])
    old=_seventh_strip(records)
    for b,doc in docs.items():
        doc['records']={rid:old[rid] for rid in doc['records']}
        raw=canonical(doc);h=sha(raw);previous['groups'][b]={'bytes':len(raw),'sha256':h,'count':len(doc['records'])}
        old_payloads[f'{DIRECTORY}/{b}.{h}.json']=raw
    old_payloads[f'{DIRECTORY}/{SIXTH_MANIFEST_NAME}']=canonical(previous)
    verified,fourth_records,older_payloads,old_core=_sixth_reconstruct(old_payloads)
    require(verified==old and len(records)==779 and sum(bool(r['fields']) for r in records.values())==750 and sum(len(f['levels']) if 'levels' in f else 1 for r in records.values() for f in r['fields'])==6823,'Exact seventh current roster/count')
    return records,old,old_payloads,old_core
def _seventh_bindings(bindings,records,old,old_core,ledger):
    check_pin(canonical(binding_document(bindings,SEVENTH_MANIFEST_SHA)),SEVENTH_BINDING_PIN,96*1024)
    # Exact sixth-generation owner tuples are unchanged (only manifest binding digest).
    prior=_sixth_bindings(bindings,old,_sixth_strip(old),old_core,ledger)
    require(len(bindings)==574 and sum(v[-1] for v in bindings.values())==572 and all(v[-1]==bool(records[v[0]]['fields']) for v in bindings.values()),'Exact seventh owner identity')
    return prior
def assemble_seventh_current_gems(source,ledger):
    folder=source/DIRECTORY
    if not folder.exists():
        require(not folder.is_symlink(),'Linked current gem directory')
        return {},{},{}
    require(folder.is_dir() and not folder.is_symlink() and {p.name for p in folder.iterdir()}==SEVENTH_SOURCE_NAMES,'Exact seventh authored directory')
    payloads={path:read_exact(source,f'{DIRECTORY}/manifest.json' if path.endswith(SEVENTH_MANIFEST_NAME) else path,pin,128*1024 if path.endswith(SEVENTH_MANIFEST_NAME) else 48*1024) for path,pin in SEVENTH_PUBLIC_PINS.items()}
    records,old,oldpayloads,old_core=_seventh_reconstruct(payloads)
    b=decode(read_exact(source,f'{DIRECTORY}/{BINDING_NAME}',SEVENTH_BINDING_PIN,96*1024))
    require(b==binding_document(b['bindings'],SEVENTH_MANIFEST_SHA),'Exact seventh binding manifest')
    bindings=b['bindings'];prior=_seventh_bindings(bindings,records,old,old_core,ledger)
    validate_source_owners(source,prior,old_core,ledger);_next_support_source(source,ledger,old_core)
    return {'sha256':SEVENTH_MANIFEST_SHA,'bytes':SEVENTH_MANIFEST_BYTES},bindings,payloads
def validate_seventh_output(root,manifest,bindings,ledger):
    require(manifest=={'sha256':SEVENTH_MANIFEST_SHA,'bytes':SEVENTH_MANIFEST_BYTES},'Exact seventh manifest pin')
    payloads={path:read_exact(root,path,pin,128*1024 if path.endswith(SEVENTH_MANIFEST_NAME) else 48*1024) for path,pin in SEVENTH_PUBLIC_PINS.items()}
    records,old,_,old_core=_seventh_reconstruct(payloads);_seventh_bindings(bindings,records,old,old_core,ledger)
    return set(payloads)
def seventh_selftest(payloads,bindings,ledger):
    import copy
    records,old,prior_payloads,old_core=_seventh_reconstruct(payloads)
    _seventh_bindings(bindings,records,old,old_core,ledger)
    sixth_selftest(prior_payloads,bindings,ledger)
    n=0
    def reject(fn):
        nonlocal n
        try:fn()
        except (ValueError,KeyError,TypeError):n+=1
        else:raise ValueError('Seventh finite negative accepted')
    for rid in SEVENTH_FIELDS:
        for mode in ('omit','value','unit','grant','component','label','condition','level','old-core','extra'):
            r=copy.deepcopy(records[rid]);f=r['fields'][-1]
            if mode=='omit':r['fields'].pop()
            elif mode=='value':
                if 'levels' in f:f['levels'][0][1]+=1
                else:f['fixed']+=1
            elif mode=='unit':f['unit']='other'
            elif mode=='grant':f['grant']='OtherPlayer'
            elif mode=='component':f['component']='OtherPlayer'
            elif mode=='label':f['component_label']='Other'
            elif mode=='condition':f['condition']='Unsupported'
            elif mode=='level':f['levels']=[[21,1]]
            elif mode=='old-core':r['fields'][0]['unit']='Other'
            elif mode=='extra':r['fields'].append(f.copy())
            reject(lambda:_seventh_strip_one(rid,r))
    require(n==10*len(SEVENTH_FIELDS),'Exact seventh negative count')
sixth_assemble_current_gems=assemble_current_gems
sixth_validate_current_gem_output=validate_current_gem_output
def assemble_current_gems(source,ledger):
    return assemble_seventh_current_gems(source,ledger)
def validate_current_gem_output(root,manifest,bindings,ledger):
    if manifest=={'sha256':SEVENTH_MANIFEST_SHA,'bytes':SEVENTH_MANIFEST_BYTES}:
        return validate_seventh_output(root,manifest,bindings,ledger)
    return sixth_validate_current_gem_output(root,manifest,bindings,ledger)
def selftest(payloads,bindings,ledger):
    return seventh_selftest(payloads,bindings,ledger)
