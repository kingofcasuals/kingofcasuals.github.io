import argparse, hashlib, json, math, re, unicodedata
from functools import lru_cache
from pathlib import Path, PurePosixPath
from urllib.parse import urlsplit, unquote, quote
from item_base_observations import compile_observations
from item_patch_101 import compile_patch_101
from item_named_upgrade_101 import materialize_named_upgrades
from item_named_lookup_101 import heroic_101, materialize_older_named_lookup
from item_native_101 import selected_native_101
from item_named_observation_101 import selected_named_observation_101
from item_same_name_sceptre_101 import same_name_sceptre_101
from item_utility_101 import selected_utility_101
from item_crafting_101 import selected_crafting_101
from item_new_regular_uniques15 import NEW_REGULAR_UNIQUES15
from item_range_observations import compile_ranges
from item_consumable_charge_observations import compile_charge_observations
from item_before_comparisons import compile_before_comparisons
from archive_accessory_variants import VARIANTS, archive_record, display_title

HOSTS={'pathofexile2.com','www.pathofexile2.com','pathofexile.com','www.pathofexile.com'}
DIR=PurePosixPath('data/item-catalogue')
INPUT=Path(__file__).resolve().parents[1]/'docs/poe2/data/item-catalogue-1.0.0.json'
ID=re.compile(r'(?:base|unique|currency|crafting|socketable|fragment|flask|charm|coin|limb|unclassified):[a-z0-9]+(?:-[a-z0-9]+)*:(?:regular|runeforged|runemastered|legacy)')
ITEM_KIND_VARIANTS = {
    'base': {'regular', 'runeforged', 'runemastered', 'legacy'},
    'unique': {'regular', 'runeforged', 'runemastered', 'legacy'},
    **{kind: {'regular'} for kind in ('currency', 'crafting', 'socketable', 'fragment', 'flask', 'charm', 'coin', 'limb', 'unclassified')},
}
SUMMARY=('name','kind','slot','variant','item_coverage','change_evidence')

# Later first-party clauses may supplement a checked historical item's exact
# current patch source. Keep the field/source/URL bindings specific to each item.
SCOPED_UNIQUE_FOLLOWUPS = {
    'unique:igniferis:regular': {'day2_launch_hotfix': (
        'ggg-100-catalogue-igniferis-day2-hotfix',
        'https://pathofexile2.com/community/post/2941#:~:text=Igniferis%20now%20once%20again')},
    'unique:against-the-darkness:regular': {'jewel_effect_radius': (
        'ggg-100-unique-against-the-darkness-effect-radius',
        'https://pathofexile2.com/community/post/683/comment/1831#:~:text=The%20effect%20Radius%20of%20all%20Jewels%20that%20modify%20Passives%20in%20a%20radius')},
    'unique:fairgraves-curse:regular': {'spectral_fire_hotfix': (
        'ggg-100-unique-fairgraves-curse-hotfix-4',
        'https://pathofexile2.com/community/post/2895#:~:text=Fixed%20a%20bug%20where%20Spectral%20Fire%20from%20Fairgraves%27%20Curse%20Artillery%20Bow%20could%20Ignite')},
}

REGULAR_FLASK_LEVELS = dict(medium=4, greater=10, grand=16, giant=23,
                            colossal=30, gargantuan=40, transcendent=50, ultimate=60)
REGULAR_FLASK_REQUIREMENTS = {
    f'flask:{tier}-{kind.lower()}-flask:regular': (
        f'{tier.title()} {kind} Flask', f'{kind} Flask', level,
        f'https://poe2db.tw/us/{kind}_Flasks#:~:text={quote(f"{tier.title()} {kind} Flask")}',
    )
    for tier, level in REGULAR_FLASK_LEVELS.items() for kind in ('Life', 'Mana')
}
REGULAR_FLASK_REQUIREMENTS['flask:anemic-flask:regular'] = (
    'Anemic Flask', 'Mana Flask', 60,
    'https://poe2db.tw/us/Mana_Flasks#:~:text=Anemic%20Flask,Recovers%20333%20Mana',
)
REGULAR_CHARM_LEVELS = {
    'charm:amethyst-charm:regular': 40,
    'charm:antidote-charm:regular': 24,
    'charm:cleansing-charm:regular': 40,
    'charm:dousing-charm:regular': 32,
    'charm:golden-charm:regular': 50,
    'charm:grounding-charm:regular': 32,
    'charm:ruby-charm:regular': 5,
    'charm:sapphire-charm:regular': 5,
    'charm:silver-charm:regular': 10,
    'charm:staunching-charm:regular': 18,
    'charm:stone-charm:regular': 8,
    'charm:thawing-charm:regular': 12,
    'charm:topaz-charm:regular': 5,
}

BOSS_ACQUISITION_SLOTS = {
    'unique:forgotten-warden:regular': 'Body armour',
    'unique:liminal-coil:regular': 'Wand',
    'unique:periphery:regular': 'Bow',
    'unique:sylvan-s-effigy:regular': 'Sceptre',
    'unique:vestige-of-darkness:regular': 'Helmet',
    'unique:grip-of-kulemak:regular': 'Ring',
    'unique:the-unborn-lich:regular': 'Staff',
    'unique:darkness-enthroned:regular': 'Belt',
    'unique:undying-hate:regular': 'Jewel',
    'unique:twisted-empyrean:regular': 'Two Hand Mace',
    'unique:eyes-of-the-runefather:regular': 'Shield',
    'unique:the-unleashed:regular': 'Body armour',
    'unique:against-the-darkness:regular': 'Jewel',
    'unique:sandstorm-visage:regular': 'Helmet',
    'unique:temporalis:regular': 'Body armour',
    'unique:safrin-s-resolve:regular': 'Ring',
    'unique:zaida-s-longevity:regular': 'Ring',
    'unique:eshtera-s-path:regular': 'Ring',
    'unique:ab-aeterno:regular': 'Boots',
    'unique:morior-invictus:regular': 'Body armour',
    'unique:prism-of-belief:regular': 'Jewel',
    'unique:sacred-flame:regular': 'Sceptre',
    'unique:sine-aequo:regular': 'Gloves',
    'unique:solus-ipse:regular': 'Helmet',
    'unique:decree-of-acuity:regular': 'Helmet',
    'unique:decree-of-flight:regular': 'Boots',
    'unique:decree-of-loyalty:regular': 'Body armour',
    'unique:opportunity:regular': 'Flask',
    'unique:the-ordained:regular': 'Spear',
    'unique:assailum:regular': 'Helmet',
    'unique:collapsing-horizon:regular': 'Warstaff',
    'unique:megalomaniac:regular': 'Jewel',
    'unique:melting-maelstrom:regular': 'Flask',
    'unique:perfidy:regular': 'Body armour',
    'unique:strugglescream:regular': 'Amulet',
    'unique:svalinn:regular': 'Shield',
    'unique:keeper-of-the-arc:regular': 'Helmet',
    'unique:olroth-s-resolve:regular': 'Flask',
    'unique:olrovasara:regular': 'Mace',
    'unique:skin-of-the-loyal:regular': 'Body armour',
    'unique:xoph-s-blood:regular': 'Amulet',
    'unique:choir-of-the-storm:regular': 'Amulet',
    'unique:the-pandemonius:regular': 'Amulet',
    'unique:hand-of-wisdom-and-action:regular': 'Gloves',
    'unique:beyond-reach:regular': 'Quiver',
    'unique:controlled-metamorphosis:regular': 'Jewel',
    'unique:pragmatism:regular': 'Body armour',
    'unique:the-burden-of-shadows:regular': 'Staff',
    'unique:from-nothing:regular': 'Jewel',
    'unique:ingenuity:regular': 'Belt',
    'unique:glimpse-of-chaos:regular': 'Helmet',
    'unique:hateforge:regular': 'Gloves',
    'unique:mahuxotl-s-machination:regular': 'Shield',
    'unique:the-adorned:regular': 'Jewel',
    'unique:zerphi-s-genesis:regular': 'Belt',
}

# Items with an exact stable identity even when they have no current reviewed stats.
# Keep the evidence scoped to these names; their stats are checked separately.
BOSS_ACQUISITION_NO_STATS = {
    'unique:sylvan-s-effigy:regular': ("Sylvan's Effigy", 443, 'Stoic Sceptre', None),
    'unique:eyes-of-the-runefather:regular': ('Eyes of the Runefather', 420, 'Venerable Defender', None),
    'unique:grip-of-kulemak:regular': ('Grip of Kulemak', None, None, 'https://pathofmuffins.com/uniques/grip-of-kulemak'),
    'unique:undying-hate:regular': ('Undying Hate', None, None, 'https://pathofmuffins.com/uniques/undying-hate'),
}


def exact_boss_acquisition_identity(target, item):
    if target not in BOSS_ACQUISITION_NO_STATS:
        return False
    name, item_id, base, corroboration = BOSS_ACQUISITION_NO_STATS[target]
    if item_id is not None:
        ref = item.get('current_item_reference', {})
        return item['name'] == name and ref.get('item_id') == item_id and ref.get('base') == base
    identity = item.get('identity_evidence', {})
    return (item['name'] == name and identity.get('archive_name') == name
            and identity.get('status') == 'historical' and identity.get('corroboration') == corroboration)


# These Starlit Ore recipes are not drop routes for the finished item.
STARLIT_RECIPE_ACQUISITION = {
    'unique:eventide-petals:regular': ('Eventide Petals', 'Amulet'),
    'unique:duality:regular': ('Duality', 'Warstaff'),
    'unique:serle-s-grit:regular': ("Serle's Grit", 'Mace'),
}


# The current exact raw inherent-skill tables list alternative outcomes.
# Do not present a pool as simultaneous grants or infer its roll/level rules.
PERSISTENT_BUFF_ACCESSORIES = {
    'base:lament-amulet:regular': ('Lament Amulet', 'FourAmuletB1a', ['Granted skill', 'Grants one random Persistent Buff skill; the skill varies by copy.', 'https://vaal.tools/items/amulet_lament_amulet/']),
    'base:portent-amulet:regular': ('Portent Amulet', 'FourAmuletB1b', ['Granted skill', 'Grants one random Persistent Buff skill; the skill varies by copy.', 'https://vaal.tools/items/amulet_portent_amulet/']),
    'base:absent-amulet:regular': ('Absent Amulet', 'FourAmuletB1c', ['Granted skill', 'Grants one random Persistent Buff skill; the skill varies by copy.', 'https://vaal.tools/items/amulet_absent_amulet/']),
}

REVIEWED_ITEM_REFERENCE_SOURCES = {
    'socketable:fox-idol:regular': ('https://vaal.tools/currency/fox_idol/',),
    'unique:controlled-metamorphosis:regular': ('https://poe2db.tw/us/Controlled_Metamorphosis#:~:text=to%20all%20Elemental%20Resistances',),
    'unique:hysseg-s-claw:regular': ('https://poe2db.tw/us/Hyssegs_Claw',),
    'unique:spiteful-floret:regular': ('https://poe2db.tw/us/Spiteful_Floret',),
    'unique:flesh-crucible:regular': ('https://poe2db.tw/us/Flesh_Crucible',),
    'unique:prism-of-belief:regular': ('https://poe2db.tw/us/Prism_of_Belief',),
    'base:grasping-ring:regular': ('https://poe2db.tw/us/Grasping_Ring',),
    'base:montante:regular': {
        'https://poe2db.tw/us/Montante#:~:text=FourTwoHandSword13',
        'https://poe2db.tw/us/Two_Hand_Swords#:~:text=increased%20Area%20of%20Effect%20for%20Attacks',
        'https://vaal.tools/items/two_hand_sword_montante_2007/',
    },
    'base:tournament-mail:regular': {
        'https://vaal.tools/items/body_armour_tournament_mail_2349/',
        'https://vaal.tools/items/body_armour_tournament_mail_2350/',
        'https://vaal.tools/items/body_armour_tournament_mail_2351/',
    },
    'base:ornate-buckler:regular': {
        'https://vaal.tools/items/buckler_ornate_buckler_2572/',
        'https://vaal.tools/items/buckler_ornate_buckler_3074/',
    },
}

# Regular entries absent from the previous catalogue. Source: RePoE 1.0.0.4
# (70f3cab9de23ffec9f1f514741074f02380405ab) base_items/Talisman.json,
# exact current PoE2DB rows and the GGG #1420 removals. Level/drop data is not imported.
REGULAR_TALISMAN_STATS = {
    'base:'+name+'-talisman:regular'
    for name in 'changeling nettle cinderbark familial frenzied primal rabid vicious lumbering spiny ashbark fang fungal alpha maji wildwood thunder jade'.split()
}
REGULAR_TALISMAN_STATS_PIN = '99b3a93c034a8371ee29ecc81d02b26c64c868cf95aa272515ac3108251e09e5'


# The 17 missing ordinary Foci (23 indexed minus three current and three GGG removals).
# Pinned RePoE 1.0.0.4 Focus.json plus the exact PoE2DB pages and Foci roster.
# No forged variants, drop or acquisition claim; Twig has no displayed requirements.
REGULAR_FOCUS_STATS = {
    'base:'+name+'-focus:regular'
    for name in 'antler crystal druidic engraved jingling leyline plumed runed sacred staghorn tasalian tonal twig voodoo whorl woven wreath'.split()
}
REGULAR_FOCUS_STATS_PIN = '76619962b662f6bbf9b8eeae914ac077299e9db8ba1583a8746ff31be53e3740'

# Exact ordinary 1.0 Bow profiles: paired PoE2DB inventory and RePoE 1.0.0.4.
# GGG #1420 removals, forged entries and the Periphery-linked Heartwood stay separate.
REGULAR_BOW_STATS_PIN = '41013f781d2865f82544f9adab94e77fc7ca78eba94e2abfa9c2c74dca362e9f'
# Exact starter Crossbow. Three fields match both sources; reload is from PoE2DB's class inventory.
REGULAR_CROSSBOW_STATS_PIN = '8a7d6314d4a43924469af0c9642cf24903e359e8abed1a9550e6800f82c744dc'
# Exact completed regular melee and caster groups: pinned RePoE 1.0.0.4
# matched to the six current PoE2DB family listings, without acquisition claims.
REGULAR_WEAPON_STATS_SLOTS = {'Spear','One Hand Mace','Two Hand Mace','Quarterstaff','Wand','Staff'}
REGULAR_WEAPON_STATS_PIN = '6b2adffd9787742ac977b9c52cc5dd249b4c97a3ae8642f428abf7a3076eebe7'
# Source-tagged calculation, not a client or official tooltip value.
OTHER_SHIELD_EQUIP = {
    'base:painted-crest-shield:regular': ('Crest Shield', [['Required level', '45'], ['Strength required', '36'], ['Intelligence required', '36']]),
    'base:engraved-crest-shield:regular': ('Crest Shield', [['Required level', '48'], ['Strength required', '38'], ['Intelligence required', '38']]),
    'base:descry-crest-shield:regular': ('Crest Shield', [['Required level', '51'], ['Strength required', '40'], ['Intelligence required', '40']]),
    'base:ironwood-targe:regular': ('Targe', [['Required level', '45'], ['Strength required', '36'], ['Dexterity required', '36']]),
    'base:fur-lined-targe:regular': ('Targe', [['Required level', '48'], ['Strength required', '38'], ['Dexterity required', '38']]),
    'base:mercenary-targe:regular': ('Targe', [['Required level', '51'], ['Strength required', '40'], ['Dexterity required', '40']]),
    'base:aged-tower-shield:regular': ('Tower Shield', [['Required level', '45'], ['Strength required', '64']]),
    'base:metalworked-tower-shield:regular': ('Tower Shield', [['Required level', '48'], ['Strength required', '69']]),
    'base:cultist-tower-shield:regular': ('Tower Shield', [['Required level', '51'], ['Strength required', '73']]),
}
INFERNAL_POE2DB_SPLIT = ['PoE2DB calculated damage split', '18.85–106.6 Physical; 10.15–57.4 Fire. Some 1.0 sources round the split or leave it unsplit.', 'https://poe2db.tw/us/Crossbows#:~:text=Physical%20Damage%3A%2018.85%2D106.6']

# Ordinary 1.0 body-armour defences, exact pinned RePoE 1.0.0.4 and PoE2DB item rows.
# GGG #1420 removals and forged variants are excluded. The two Ascetic bases remain paired.
BODY_DEFENCE_LABELS = {'Armour','Evasion','Energy Shield','Base variant'}
BODY_DEFENCE_PIN = '696f6bb31044bc88f9f10d3efd4e708355f2d4d8062e01c7c5b30bbc450f9b8e'
# Same matching rules for the 86 exact current helmets, with no paired-name variant.
HELMET_DEFENCE_PIN = 'df758e0d10d13966fc7cc3756e3f7f98111c3e0ca6eaf30c56af551d2f2c645a'
# Same matching rules for the 68 exact current gloves, with no paired-name variant.
GLOVE_DEFENCE_PIN = 'b85787f86ef0edc90b8774242e7339d2c1d5c90a047050817538c45985f2779c'
# Exact pin for the 66 ordinary Boots defence profiles; no withdrawn names.
BOOT_DEFENCE_PIN = '3b0ab43a02c5d099a778b055c62706ae98d5e470c21d3843937603d10dd7b383'
# Whole standard shields: exact PoE2DB inventory tuples matched to RePoE 1.0.0.4.
# Special/Unique bases, GGG #1420 removals and forging stay out.
# Exact PoE2DB equip requirements, independent of the preserved defence projection.
BUCKLER_REQUIREMENTS = {
    'base:'+name+'-buckler:regular': pair
    for name,pair in {
        'wooden': (5, 10),
        'plated': (11, 18),
        'iron': (16, 25),
        'ridged': (22, 33),
        'spiked': (26, 38),
        'ringed': (33, 48),
        'edged': (39, 56),
        'laminate': (45, 64),
        'pearl': (50, 71),
        'oak': (45, 64),
        'painted': (48, 69),
        'coiled': (51, 73),
        'gutspike': (70, 99),
        'ancient': (75, 107),
        'desert': (80, 115),
    }.items()
}
SHIELD_DEFENCE_PROFILES = (
    ('Buckler', {'Evasion','Base block chance'}, '7f0e620eeef97389256d5601ee9f52d71ea1396ae9e8a651ef1a4818007bccc4'),
    ('Crest Shield', {'Armour','Energy Shield','Base block chance'}, 'f0a0be14ac8cc837281e86139dfe072f7b75ff95314d4d3994882f5696a419d2'),
    ('Targe', {'Armour','Evasion','Base block chance'}, '3726b456a10b40840908e160412f1337e786772c7ac321aac35e9cf323acd44c'),
    ('Tower Shield', {'Armour','Base block chance'}, '46ccb0ae6f4e004ae844ed38590579542a09558c89ec24800c005e2aee5df875'),
)

# Ordinary Body Armours at poe2db.tw/us/Body_Armours, checked against
# repoe-fork/poe2@70f3cab9de23ffec9f1f514741074f02380405ab (1.0.0.4),
# data/base_items/Body Armour.json, properties.movement_speed / -100.
# Base penalties only. Tournament Mail has separate variant receipts above.
BODY_PENALTY = {
    'base:'+slug+':regular': percent
    for percent, slugs in (
        (5, 'colosseum-plate champion-cuirass glorious-plate conqueror-plate abyssal-cuirass'),
        (4, 'knight-armour lamellar-mail gladiator-armour heroic-armour overclad-armour '
            'gilded-vestments venerated-mantle revered-vestments corvus-mantle zenith-vestments maji-platemail'),
        (3, 'strider-vest hardleather-coat exquisite-vest belted-coat adorned-coat imperial-robe '
            'scholar-s-raiment havoc-raiment arcane-raiment enlightened-robe clandestine-jacket '
            'monastic-garb reckoner-jacket umbral-garb assassin-garb'),
    )
    for slug in slugs.split()
}

# Regular Rings and Gloves, not legacy names or acquisition evidence. Display names checked
# against RePoE 1.0.0.4 data/uniques.json (70f3cab9de23ffec9f1f514741074f02380405ab).
# Selected PoE2DB rolls cross-checked with PoB v0.26.0 ring.lua and gloves.lua Current variants.
# Three UI-complete current Berek profiles, with exact named page and Vaal cross-checks.
REVIEWED_BEREK_FIXED = {'unique:berek-s-grip:regular': [('Required level', '42', 'https://poe2db.tw/us/Bereks_Grip'),
                                 ('Eligible Wind Skills',
                                  'Count as boosted by Shocked Ground if they can be boosted by Elemental '
                                  'Ground Surfaces.',
                                  'https://poe2db.tw/us/Bereks_Grip')],
 'unique:berek-s-pass:regular': [('Required level', '42', 'https://poe2db.tw/us/Bereks_Pass'),
                                 ('Eligible Wind Skills',
                                  'Count as boosted by Chilled Ground if they can be boosted by Elemental '
                                  'Ground Surfaces.',
                                  'https://poe2db.tw/us/Bereks_Pass')],
 'unique:berek-s-respite:regular': [('Required level', '42', 'https://poe2db.tw/us/Bereks_Respite'),
                                    ('Eligible Wind Skills',
                                     'Count as boosted by Ignited Ground if they can be boosted by '
                                     'Elemental Ground Surfaces.',
                                     'https://poe2db.tw/us/Bereks_Respite')]}

REVIEWED_RING_NAMES = {
    'unique:andvarius:regular': 'Andvarius',
    'unique:berek-s-grip:regular': "Berek's Grip",
    'unique:berek-s-pass:regular': "Berek's Pass",
    'unique:berek-s-respite:regular': "Berek's Respite",
    'unique:blackheart:regular': 'Blackheart',
    'unique:blistering-bond:regular': 'Blistering Bond',
    'unique:bursting-decay:regular': 'Bursting Decay',
    'unique:call-of-the-brotherhood:regular': 'Call of the Brotherhood',
    'unique:cracklecreep:regular': 'Cracklecreep',
    'unique:death-rush:regular': 'Death Rush',
    'unique:doedre-s-damning:regular': "Doedre's Damning",
    'unique:dream-fragments:regular': 'Dream Fragments',
    'unique:eshtera-s-path:regular': "Eshtera's Path",
    'unique:evergrasping-ring:regular': 'Evergrasping Ring',
    'unique:gifts-from-above:regular': 'Gifts from Above',
    'unique:heartbound-loop:regular': 'Heartbound Loop',
    'unique:levinstone:regular': 'Levinstone',
    'unique:ming-s-heart:regular': "Ming's Heart",
    'unique:perandus-seal:regular': 'Perandus Seal',
    'unique:polcirkeln:regular': 'Polcirkeln',
    'unique:prized-pain:regular': 'Prized Pain',
    'unique:safrin-s-resolve:regular': "Safrin's Resolve",
    'unique:snakepit:regular': 'Snakepit',
    'unique:the-burrower:regular': 'The Burrower',
    'unique:thief-s-torment:regular': "Thief's Torment",
    'unique:veilpiercer:regular': 'Veilpiercer',
    'unique:ventor-s-gamble:regular': "Ventor's Gamble",
    'unique:vigilant-view:regular': 'Vigilant View',
    'unique:whisper-of-the-brotherhood:regular': 'Whisper of the Brotherhood',
    'unique:zaida-s-longevity:regular': "Zaida's Longevity",
}

# Shared variable lines only for the two Horror's Flight records. Exclude the
# Maximum Rage range on Hateforge, missing from both PoB and 9SKY 1.0.0.2.4.
REVIEWED_GLOVE_NAMES = {
    'unique:aurseize:regular': 'Aurseize',
    'unique:death-articulated:regular': 'Death Articulated',
    'unique:demon-stitcher:regular': 'Demon Stitcher',
    'unique:essentia-sanguis:regular': 'Essentia Sanguis',
    'unique:facebreaker:regular': 'Facebreaker',
    'unique:gravebind:regular': 'Gravebind',
    'unique:grip-of-winter:regular': 'Grip of Winter',
    'unique:hand-of-wisdom-and-action:regular': 'Hand of Wisdom and Action',
    'unique:hateforge:regular': 'Hateforge',
    'unique:horror-s-flight:regular': "Horror's Flight",
    'unique:jarngreipr:regular': 'Jarngreipr',
    'unique:kitoko-s-current:regular': "Kitoko's Current",
    'unique:leopold-s-applause:regular': "Leopold's Applause",
    'unique:lochtonial-caress:regular': 'Lochtonial Caress',
    'unique:maligaro-s-virtuosity:regular': "Maligaro's Virtuosity",
    'unique:northpaw:regular': 'Northpaw',
    'unique:painter-s-servant:regular': "Painter's Servant",
    'unique:plaguefinger:regular': 'Plaguefinger',
    'unique:shackles-of-the-wretched:regular': 'Shackles of the Wretched',
    'unique:sine-aequo:regular': 'Sine Aequo',
    'unique:snakebite:regular': 'Snakebite',
    'unique:the-prisoner-s-manacles:regular': "The Prisoner's Manacles",
    'unique:thunderfist:regular': 'Thunderfist',
    'unique:valako-s-vice:regular': "Valako's Vice",
}
# Additional shared PoE2DB ranges for regular 1.0 identities: 9SKY
# 1.0.0.2.4 (name/base), RePoE 70f3cab9 (regular name/class),
# PoB PoE2 v0.26.0 (3d6df1a6) src/Data/Uniques by class
# (Current/shared lines). No drop status, changed-base values or old copies.
# Text-only effects: RePoE 1.0.0.4 #179 / #46; PoB PoE2 v0.26.0
# ring.lua:230–233 / helmet.lua:65–67. No numeric rolls or buff values.
REVIEWED_UNIQUE_FIXED = {
    'unique:kalandra-s-touch:regular': ('Ring', "Kalandra's Touch"),
    'unique:thrillsteel:regular': ('Helmet', 'Thrillsteel'),
    'unique:kaom-s-heart:regular': ('Body armour', "Kaom's Heart"),
    'unique:pillar-of-the-caged-god:regular': ('Warstaff', 'Pillar of the Caged God'),
    'unique:tabula-rasa:regular': ('Body armour', 'Tabula Rasa'),
}
# RePoE aafea576 → 70f3cab9 data/uniques.json #42 (FourUniqueHelmetStr1a).
# PoB v0.26.0 helmet.lua:55–63 uses the archive spelling on the same Rusted Greathelm.
HORNS = 'unique:horns-of-bynden:regular'
# Separately reviewed current weapon rolls, never used as an obtainable-item list.
CURRENT_WEAPON_ROLLS = {
    'unique:murkshaft:regular': ('Murkshaft', 'Quiver', 'https://poe2db.tw/us/Murkshaft', 5),
    'unique:double-vision:regular': ('Double Vision', 'Crossbow', 'https://poe2db.tw/us/Double_Vision', 3),
    'unique:tidebreaker:regular': ('Tidebreaker', 'Two Hand Mace', 'https://poe2db.tw/us/Tidebreaker', 3),
    'unique:seske-s-spoon:regular': ("Seske's Spoon", 'Dagger', 'https://poe2db.tw/us/Seskes_Spoon', 1),
    'unique:viper-s-pledge:regular': ("Viper's Pledge", 'Dagger', 'https://poe2db.tw/us/Vipers_Pledge', 4),
    'unique:tyranny-s-grip:regular': ("Tyranny's Grip", 'Spear', 'https://poe2db.tw/us/Tyrannys_Grip', 3),
    'unique:chainsting:regular': ('Chainsting', 'Spear', 'https://poe2db.tw/us/Chainsting', 4),
    'unique:skysliver:regular': ('Skysliver', 'Spear', 'https://poe2db.tw/us/Skysliver', 3),
    'unique:daevata-s-wind:regular': ("Daevata's Wind", 'Spear', 'https://poe2db.tw/us/Daevatas_Wind', 4),
    'unique:tangletongue:regular': ('Tangletongue', 'Spear', 'https://poe2db.tw/us/Tangletongue', 2),
    'unique:saitha-s-spear:regular': ("Saitha's Spear", 'Spear', 'https://poe2db.tw/us/Saithas_Spear', 4),
    'unique:spire-of-ire:regular': ('Spire of Ire', 'Spear', 'https://poe2db.tw/us/Spire_of_Ire', 3),
    'unique:the-ordained:regular': ('The Ordained', 'Spear', 'https://poe2db.tw/us/The_Ordained', 1),
    'unique:brutus-lead-sprinkler:regular': ("Brutus' Lead Sprinkler", 'Mace', 'https://poe2db.tw/us/Brutus_Lead_Sprinkler', 4),
    'unique:nebuloch:regular': ('Nebuloch', 'One-Hand Mace', 'https://poe2db.tw/us/Nebuloch', 3),
    'unique:mj-lner:regular': ('Mjölner', 'Mace', 'https://poe2db.tw/us/Mj%C3%B6lner', 2),
    'unique:serle-s-grit:regular': ("Serle's Grit", 'Mace', 'https://poe2db.tw/us/Serles_Grit', 3),
    'unique:sadist-s-mercy:regular': ("Sadist's Mercy", 'Mace', 'https://poe2db.tw/us/Sadists_Mercy', 4),
    'unique:liminal-coil:regular': ('Liminal Coil', 'Wand', 'https://poe2db.tw/us/Wands#:~:text=Liminal%20Coil', 1),
    'unique:dusk-vigil:regular': ('Dusk Vigil', 'Staff', 'https://poe2db.tw/us/Staves#:~:text=Dusk%20Vigil', 3),
    'unique:taryn-s-shiver:regular': ("Taryn's Shiver", 'Staff', "https://poe2db.tw/us/Staves#:~:text=Taryn's%20Shiver", 2),
    'unique:earthbound:regular': ('Earthbound', 'Staff', 'https://poe2db.tw/us/Staves#:~:text=Earthbound', 4),
    'unique:the-searing-touch:regular': ('The Searing Touch', 'Staff', 'https://poe2db.tw/us/Staves#:~:text=The%20Searing%20Touch', 2),
    'unique:sire-of-shards:regular': ('Sire of Shards', 'Staff', 'https://poe2db.tw/us/Staves#:~:text=Sire%20of%20Shards', 3),
    'unique:the-burden-of-shadows:regular': ('The Burden of Shadows', 'Staff', 'https://poe2db.tw/us/Staves#:~:text=The%20Burden%20of%20Shadows', 1),
    'unique:the-unborn-lich:regular': ('The Unborn Lich', 'Staff', 'https://poe2db.tw/us/Staves#:~:text=The%20Unborn%20Lich', 1),
    'unique:fairgraves-curse:regular': ("Fairgraves' Curse", 'Bow', "https://poe2db.tw/us/Bows#:~:text=Fairgraves'%20Curse", 1),
    'unique:periphery:regular': ('Periphery', 'Bow', 'https://poe2db.tw/us/Bows#:~:text=Periphery', 4),
    'unique:redemption:regular': ('Redemption', 'Crossbow', 'https://poe2db.tw/us/Crossbows#:~:text=Redemption', 3),
    'unique:the-sentry:regular': ('The Sentry', 'Quarterstaff', 'https://poe2db.tw/us/Quarterstaves#:~:text=The%20Sentry', 1),
}
REVIEWED_UNIQUE_STATS = {
    HORNS: ('Helmet', 'Horns of Brynden'),
    **REVIEWED_UNIQUE_FIXED,
    'unique:amor-mandragora:regular': ('Talisman', 'Amor Mandragora'),
    'unique:apep-s-supremacy:regular': ('Focus', "Apep's Supremacy"),
    'unique:asphyxia-s-wrath:regular': ('Quiver', "Asphyxia's Wrath"),
    'unique:beyond-reach:regular': ('Quiver', 'Beyond Reach'),
    'unique:blackgleam:regular': ('Quiver', 'Blackgleam'),
    'unique:blood-of-the-warrior:regular': ('Flask', 'Blood of the Warrior'),
    'unique:brain-rattler:regular': ('Mace', 'Brain Rattler'),
    'unique:brynhand-s-mark:regular': ('Mace', "Brynhand's Mark"),
    'unique:carrion-call:regular': ('Focus', 'Carrion Call'),
    'unique:chober-chaber:regular': ('Mace', 'Chober Chaber'),
    'unique:collapsing-horizon:regular': ('Warstaff', 'Collapsing Horizon'),
    'unique:death-s-harp:regular': ('Bow', "Death's Harp"),
    'unique:deathrattle:regular': ('Focus', 'Deathrattle'),
    'unique:doomfletch:regular': ('Bow', 'Doomfletch'),
    'unique:drillneck:regular': ('Quiver', 'Drillneck'),
    'unique:duality:regular': ('Warstaff', 'Duality'),
    'unique:effigy-of-cruelty:regular': ('Focus', 'Effigy of Cruelty'),
    'unique:frostbreath:regular': ('Mace', 'Frostbreath'),
    'unique:hoghunt:regular': ('Mace', 'Hoghunt'),
    'unique:ironbound:regular': ('Bow', 'Ironbound'),
    'unique:lavianga-s-spirits:regular': ('Flask', "Lavianga's Spirits"),
    'unique:lioneye-s-glare:regular': ('Bow', "Lioneye's Glare"),
    'unique:matsya:regular': ('Warstaff', 'Matsya'),
    'unique:mist-whisper:regular': ('Crossbow', 'Mist Whisper'),
    'unique:nazir-s-judgement:regular': ('Warstaff', "Nazir's Judgement"),
    'unique:olrovasara:regular': ('Mace', 'Olrovasara'),
    'unique:opportunity:regular': ('Flask', 'Opportunity'),
    'unique:quecholli:regular': ('Mace', 'Quecholli'),
    'unique:quill-rain:regular': ('Bow', 'Quill Rain'),
    'unique:rampart-raptor:regular': ('Crossbow', 'Rampart Raptor'),
    'unique:rearguard:regular': ('Quiver', 'Rearguard'),
    'unique:sculpted-suffering:regular': ('Mace', 'Sculpted Suffering'),
    'unique:seeing-stars:regular': ('Mace', 'Seeing Stars'),
    'unique:serpent-s-lesson:regular': ('Focus', "Serpent's Lesson"),
    'unique:shyaba:regular': ('Mace', 'Shyaba'),
    'unique:slivertongue:regular': ('Bow', 'Slivertongue'),
    'unique:splinterheart:regular': ('Bow', 'Splinterheart'),
    'unique:surge-of-the-tide:regular': ('Talisman', 'Surge of the Tide'),
    'unique:the-blood-thorn:regular': ('Warstaff', 'The Blood Thorn'),
    'unique:the-empty-roar:regular': ('Mace', 'The Empty Roar'),
    'unique:the-eternal-spark:regular': ('Focus', 'The Eternal Spark'),
    'unique:the-flesh-poppet:regular': ('Talisman', 'The Flesh Poppet'),
    'unique:the-hammer-of-faith:regular': ('Mace', 'The Hammer of Faith'),
    'unique:the-lethal-draw:regular': ('Quiver', 'The Lethal Draw'),
    'unique:the-whispering-ice:regular': ('Staff', 'The Whispering Ice'),
    'unique:threaded-light:regular': ('Focus', 'Threaded Light'),
    'unique:trenchtimbre:regular': ('Mace', 'Trenchtimbre'),
    'unique:trephina:regular': ('Mace', 'Trephina'),
    'unique:uhtred-s-chalice:regular': ('Flask', "Uhtred's Chalice"),
    'unique:voltaxic-rift:regular': ('Bow', 'Voltaxic Rift'),
    'unique:widowhail:regular': ('Bow', 'Widowhail'),

    'unique:assailum:regular': ('Helmet', 'Assailum'),
    'unique:astramentis:regular': ('Amulet', 'Astramentis'),
    'unique:atsak-s-sight:regular': ('Helmet', "Atsak's Sight"),
    'unique:atziri-s-disdain:regular': ('Helmet', "Atziri's Disdain"),
    'unique:atziri-s-splendour:regular': ('Body armour', "Atziri's Splendour"),
    'unique:atziri-s-step:regular': ('Boots', "Atziri's Step"),
    'unique:beacon-of-azis:regular': ('Amulet', 'Beacon of Azis'),
    'unique:bijouborne:regular': ('Belt', 'Bijouborne'),
    'unique:birthright-buckle:regular': ('Belt', 'Birthright Buckle'),
    'unique:bitterbloom:regular': ('Body armour', 'Bitterbloom'),
    'unique:black-sun-crest:regular': ('Helmet', 'Black Sun Crest'),
    'unique:blackbraid:regular': ('Body armour', 'Blackbraid'),
    'unique:bones-of-ullr:regular': ('Boots', 'Bones of Ullr'),
    'unique:bramblejack:regular': ('Body armour', 'Bramblejack'),
    'unique:briarpatch:regular': ('Boots', 'Briarpatch'),
    'unique:bronzebeard:regular': ('Helmet', 'Bronzebeard'),
    'unique:bushwhack:regular': ('Boots', 'Bushwhack'),
    'unique:cat-o-nine-tails:regular': ('Belt', "Cat O' Nine Tails"),
    'unique:choir-of-the-storm:regular': ('Amulet', 'Choir of the Storm'),
    'unique:cloak-of-defiance:regular': ('Body armour', 'Cloak of Defiance'),
    'unique:cloak-of-flame:regular': ('Body armour', 'Cloak of Flame'),
    'unique:coat-of-red:regular': ('Body armour', 'Coat of Red'),
    'unique:constricting-command:regular': ('Helmet', 'Constricting Command'),
    'unique:cornathaum:regular': ('Helmet', 'Cornathaum'),
    'unique:corpsewade:regular': ('Boots', 'Corpsewade'),
    'unique:cospri-s-will:regular': ('Body armour', "Cospri's Will"),
    'unique:couture-of-crimson:regular': ('Body armour', 'Couture of Crimson'),
    'unique:crown-of-eyes:regular': ('Helmet', 'Crown of Eyes'),
    'unique:crown-of-the-pale-king:regular': ('Helmet', 'Crown of the Pale King'),
    'unique:crown-of-the-victor:regular': ('Helmet', 'Crown of the Victor'),
    'unique:crown-of-thorns:regular': ('Helmet', 'Crown of Thorns'),
    'unique:darkness-enthroned:regular': ('Belt', 'Darkness Enthroned'),
    'unique:darkray-vectors:regular': ('Boots', 'Darkray Vectors'),
    'unique:decree-of-acuity:regular': ('Helmet', 'Decree of Acuity'),
    'unique:decree-of-flight:regular': ('Boots', 'Decree of Flight'),
    'unique:defiance-of-destiny:regular': ('Amulet', 'Defiance of Destiny'),
    'unique:deidbell:regular': ('Helmet', 'Deidbell'),
    'unique:elevore:regular': ('Helmet', 'Elevore'),
    'unique:erian-s-cobble:regular': ('Helmet', "Erian's Cobble"),
    'unique:eventide-petals:regular': ('Amulet', 'Eventide Petals'),
    'unique:eye-of-chayula:regular': ('Amulet', 'Eye of Chayula'),
    'unique:fireflower:regular': ('Amulet', 'Fireflower'),
    'unique:fixation-of-yix:regular': ('Amulet', 'Fixation of Yix'),
    'unique:gamblesprint:regular': ('Boots', 'Gamblesprint'),
    'unique:geofri-s-sanctuary:regular': ('Body armour', "Geofri's Sanctuary"),
    'unique:ghostmarch:regular': ('Boots', 'Ghostmarch'),
    'unique:ghostwrithe:regular': ('Body armour', 'Ghostwrithe'),
    'unique:glimpse-of-chaos:regular': ('Helmet', 'Glimpse of Chaos'),
    'unique:gloamgown:regular': ('Body armour', 'Gloamgown'),
    'unique:goldrim:regular': ('Helmet', 'Goldrim'),
    'unique:goregirdle:regular': ('Belt', 'Goregirdle'),
    'unique:greed-s-embrace:regular': ('Body armour', "Greed's Embrace"),
    'unique:greymake:regular': ('Helmet', 'Greymake'),
    'unique:heatshiver:regular': ('Helmet', 'Heatshiver'),
    'unique:hyrri-s-ire:regular': ('Body armour', "Hyrri's Ire"),
    'unique:idol-of-uldurn:regular': ('Amulet', 'Idol of Uldurn'),
    'unique:indigon:regular': ('Helmet', 'Indigon'),
    'unique:ingenuity:regular': ('Belt', 'Ingenuity'),
    'unique:innsmouth:regular': ('Helmet', 'Innsmouth'),
    'unique:ironride:regular': ('Helmet', 'Ironride'),
    'unique:leer-cast:regular': ('Helmet', 'Leer Cast'),
    'unique:lightning-coil:regular': ('Body armour', 'Lightning Coil'),
    'unique:luminous-pace:regular': ('Boots', 'Luminous Pace'),
    'unique:mageblood:regular': ('Belt', 'Mageblood'),
    'unique:mask-of-the-sanguimancer:regular': ('Helmet', 'Mask of the Sanguimancer'),
    'unique:mask-of-the-stitched-demon:regular': ('Helmet', 'Mask of the Stitched Demon'),
    'unique:mind-of-the-council:regular': ('Helmet', 'Mind of the Council'),
    'unique:morior-invictus:regular': ('Body armour', 'Morior Invictus'),
    'unique:necromantle:regular': ('Body armour', 'Necromantle'),
    'unique:pariah-s-embrace:regular': ('Body armour', "Pariah's Embrace"),
    'unique:perfidy:regular': ('Body armour', 'Perfidy'),
    'unique:prayers-for-rain:regular': ('Body armour', 'Prayers for Rain'),
    'unique:queen-of-the-forest:regular': ('Body armour', 'Queen of the Forest'),
    'unique:sacrosanctum:regular': ('Body armour', 'Sacrosanctum'),
    'unique:sands-of-silk:regular': ('Body armour', 'Sands of Silk'),
    'unique:sandstorm-visage:regular': ('Helmet', 'Sandstorm Visage'),
    'unique:scold-s-bridle:regular': ('Helmet', "Scold's Bridle"),
    'unique:shankgonne:regular': ('Boots', 'Shankgonne'),
    'unique:shavronne-s-satchel:regular': ('Belt', "Shavronne's Satchel"),
    'unique:sierran-inheritance:regular': ('Body armour', 'Sierran Inheritance'),
    'unique:skin-of-the-loyal:regular': ('Body armour', 'Skin of the Loyal'),
    'unique:solus-ipse:regular': ('Helmet', 'Solus Ipse'),
    'unique:soul-mantle:regular': ('Body armour', 'Soul Mantle'),
    'unique:soul-tether:regular': ('Belt', 'Soul Tether'),
    'unique:starkonja-s-head:regular': ('Helmet', "Starkonja's Head"),
    'unique:temporalis:regular': ('Body armour', 'Temporalis'),
    'unique:tetzlapokal-s-desire:regular': ('Body armour', "Tetzlapokal's Desire"),
    'unique:the-anvil:regular': ('Amulet', 'The Anvil'),
    'unique:the-barrow-dweller:regular': ('Body armour', 'The Barrow Dweller'),
    'unique:the-black-doubt:regular': ('Body armour', 'The Black Doubt'),
    'unique:the-bringer-of-rain:regular': ('Helmet', 'The Bringer of Rain'),
    'unique:the-coming-calamity:regular': ('Body armour', 'The Coming Calamity'),
    'unique:the-covenant:regular': ('Body armour', 'The Covenant'),
    'unique:the-devouring-diadem:regular': ('Helmet', 'The Devouring Diadem'),
    'unique:the-gnashing-sash:regular': ('Belt', 'The Gnashing Sash'),
    'unique:the-hollow-mask:regular': ('Helmet', 'The Hollow Mask'),
    'unique:the-rat-cage:regular': ('Body armour', 'The Rat Cage'),
    'unique:the-smiling-knight:regular': ('Helmet', 'The Smiling Knight'),
    'unique:the-sunken-vessel:regular': ('Body armour', 'The Sunken Vessel'),
    'unique:the-three-dragons:regular': ('Helmet', 'The Three Dragons'),
    'unique:the-unleashed:regular': ('Body armour', 'The Unleashed'),
    'unique:the-vertex:regular': ('Helmet', 'The Vertex'),
    'unique:the-vile-knight:regular': ('Helmet', 'The Vile Knight'),
    'unique:ungil-s-harmony:regular': ('Amulet', "Ungil's Harmony"),
    'unique:veil-of-the-night:regular': ('Helmet', 'Veil of the Night'),
    'unique:vestige-of-darkness:regular': ('Helmet', 'Vestige of Darkness'),
    'unique:vis-mortis:regular': ('Body armour', 'Vis Mortis'),
    'unique:visage-of-ayah:regular': ('Helmet', 'Visage of Ayah'),
    'unique:waistgate:regular': ('Belt', 'Waistgate'),
    'unique:wake-of-destruction:regular': ('Boots', 'Wake of Destruction'),
    'unique:wandering-reliquary:regular': ('Body armour', 'Wandering Reliquary'),
    'unique:wanderlust:regular': ('Boots', 'Wanderlust'),
    'unique:waveshaper:regular': ('Body armour', 'Waveshaper'),
    'unique:widow-s-reign:regular': ('Body armour', "Widow's Reign"),
    'unique:wings-of-caelyn:regular': ('Helmet', 'Wings of Caelyn'),
    'unique:wondertrap:regular': ('Boots', 'Wondertrap'),
    'unique:yoke-of-suffering:regular': ('Amulet', 'Yoke of Suffering'),
    'unique:yriel-s-fostering:regular': ('Body armour', "Yriel's Fostering"),
    'unique:zerphi-s-genesis:regular': ('Belt', "Zerphi's Genesis"),
    **{k: ('Ring', n) for k, n in REVIEWED_RING_NAMES.items()},
    **{k: ('Gloves', n) for k, n in REVIEWED_GLOVE_NAMES.items()},
}

CASTER_GRANT_COHORTS = (
    ('exact-ordinary-staff-grants-1.0.0c.json',
     '698693aa8ab339f4f89c74d9af5a654bf6b55bfaab2e90ffab0d4f302aee752d',
     'Staff', ('gelid','voltaic','pyrophyte')),
    ('additional-ordinary-staff-grants-1.0.0c.json',
     '6d8a35d474ba11742c7f5290e02af8539857e30ed6c805784bc7d7e423fbbd04',
     'Staff', ('dark','roaring')),
    ('rending-staff-grant-1.0.0c.json',
     'bc731abae756e6ca973866b04442c325ec4c3524a382db6309ed385bbe4d62ad',
     'Staff', ('rending',)),
    ('stoic-sceptre-grant-1.0.0c.json',
     'f69ea8c3aaa6e127497f1417a76f8be30e1f544e9ee40a287994b678f10cf1ea',
     'Sceptre', ('stoic',)),
    ('galvanic-wand-grant-1.0.0c.json',
     'f57cd80fd6fe97fff7c8af3a044cf6c47e53146e5f9d8f7347d5a3ccf91e0995',
     'Wand', ('galvanic',)),
    ('additional-wand-grants-1.0.0c.json',
     '4b2ced2d8a122a0ee274bc48c3bb9ba6585abb168657a77f990b8b3a949520d3',
     'Wand', ('attuned','siphoning')),
    ('acrid-wand-grant-1.0.0c.json',
     'df5842f7e540eb4475856c2273f7c46a7a451267afd194985ad682f5fa9c31b1',
     'Wand', ('acrid',)),
    ('chaos-bolt-wand-grants-1.0.0c.json',
     'bac5f6f98603bf9d9fee25b3abade35888cb6ccc5209ba4c2ff303719de4501a',
     'Wand', ('critical','torture','withered')),
    ('eligible-ordinary-sceptre-grants-1.0.0c.json',
     '79f237c873bec7dc76e4668a61699bbc1e1637240c555ae572f653ad45c5cdae',
     'Sceptre', ('aromatic', 'chronal', 'clasped', 'devotional', 'devouring', 'hallowed', 'lupine', 'ochre', 'omen', 'rattling', 'wrath')),
    ('eligible-ordinary-staff-grants-1.0.0c.json',
     'bbda56a3fa89177471b1ae33511421e946806bc0b7ed20d847ac416a5323aabd',
     'Staff', ('ashen', 'chiming', 'druidic', 'icicle', 'paralysing', 'ravenous', 'reaping', 'sanctified')),
    ('eligible-ordinary-wand-grants-1.0.0c.json',
     '7fb9759c51b22978b8d73dac7fd81bcd36fdbb30a5aad63b8fdb6480e11a5d76',
     'Wand', ('bone', 'dueling', 'frigid', 'offering', 'primordial', 'searing', 'volatile')),
)
CASTER_GRANT_SLOTS = {'base:'+slug+'-'+slot.lower()+':regular':slot for _,_,slot,slugs in CASTER_GRANT_COHORTS for slug in slugs}

CASTER_LEGACY_REVIEW_IDS = frozenset({
    'base:stoic-sceptre:regular',
    'base:aromatic-sceptre:regular',
    'base:chronal-sceptre:regular',
    'base:clasped-sceptre:regular',
    'base:devotional-sceptre:regular',
    'base:devouring-sceptre:regular',
    'base:hallowed-sceptre:regular',
    'base:lupine-sceptre:regular',
    'base:ochre-sceptre:regular',
    'base:omen-sceptre:regular',
    'base:rattling-sceptre:regular',
    'base:wrath-sceptre:regular',
    'base:druidic-staff:regular',
    'base:paralysing-staff:regular',
    'base:sanctified-staff:regular',
    'base:dueling-wand:regular',
    'base:frigid-wand:regular',
    'base:searing-wand:regular',
})

@lru_cache(maxsize=1)
def caster_grant_authority():
    records={}
    for filename,sha,slot,slugs in CASTER_GRANT_COHORTS:
        raw=INPUT.with_name(filename).read_bytes()
        require(hashlib.sha256(raw).hexdigest()==sha, 'Caster grant authority digest mismatch: '+filename)
        doc=json.loads(raw)
        expected={'base:'+slug+'-'+slot.lower()+':regular' for slug in slugs}
        require(doc['schema_version']==1 and set(doc['records'])==expected and not (expected & records.keys()),
                'Caster grant authority roster mismatch: '+filename)
        records.update(doc['records'])
    return records

def regular_caster_grant_baseline(id_, record, reviewed):
    if id_ not in CASTER_GRANT_SLOTS:
        return None
    slot=CASTER_GRANT_SLOTS[id_]
    proof=caster_grant_authority()[id_]
    base, grant=proof['item_base'],proof['item_base_inherent_skill']
    slug=id_.split(':')[1]
    label=grant['granted_skill_name']
    review_source='steam-27351993' if id_ in CASTER_LEGACY_REVIEW_IDS else 'https://poe2db.tw/us/'+base['name'].replace(' ','_')
    exact_review=['Granted skill',label,review_source]
    if id_=='base:rending-staff:regular':
        official=record.get('fields',{}).get('granted_skill',{})
        official_source='ggg-1-0-rending-staff-soul-rend'
        reviewed_grant_ok=(not any(ln[0]=='Granted skill' for ln in reviewed)
                           and label=='Soulrend' and record.get('change_source')==official_source
                           and official==dict(status='official',source=official_source,value='Soul Rend'))
        label='Soul Rend'
    else:
        reviewed_grant_ok=[ln for ln in reviewed if ln[0]=='Granted skill']==[exact_review]
    require((record.get('kind'),record.get('slot'),record.get('variant'),record.get('name'))==
            ('base',slot,'regular',base['name']) and not any(record.get(k) for k in ('historical_identity','renamed_to'))
            and reviewed_grant_ok
            and proof['game_version']=='1.0.0c' and base['item_class_name']==slot
            and grant['item_base_id']==base['id'] and grant['grant_condition'] is None
            and type(grant['granted_skill_level']) is int and 1<=grant['granted_skill_level']<=20
            and proof['source_url']=='https://vaal.tools/items/'+slot.lower()+'_'+slug.replace('-','_')+'/',
            'Caster grant exact identity/review/source mismatch: '+id_)
    return dict(build=proof['game_version'],source=proof['source_url'],base_id=base['id'],
                metadata_id=base['internal_id'],skill_id=grant['granted_skill_base_id'],
                skill=label,level=grant['granted_skill_level'])

SHRINE_SCEPTRE_ID='base:shrine-sceptre:regular'
SHRINE_SCEPTRE_SKILLS=('Purity of Fire','Purity of Ice','Purity of Lightning')
SHRINE_SCEPTRE_REVIEW=['Granted skill','Purity of Fire, Purity of Ice or Purity of Lightning (one per variant)','steam-27351993']

@lru_cache(maxsize=1)
def shrine_sceptre_authority():
    raw=INPUT.with_name('shrine-sceptre-ordinary-alternatives-1.0.0c.json').read_bytes()
    require(hashlib.sha256(raw).hexdigest()=='1a15eaf0a479aed76abe4ca6571a920725c3b873223639d7496568fe7d9af7d2',
            'Shrine Sceptre ordinary alternatives authority digest mismatch')
    doc=json.loads(raw)
    require(doc['schema_version']==1 and len(doc['records'])==3,'Invalid Shrine Sceptre ordinary roster')
    projected=[]
    for index,r in enumerate(doc['records']):
        id_=2247+index
        md='Metadata/Items/Weapons/OneHandWeapons/Sceptres/FourSceptre6'+'abc'[index]
        require(r['game_version']=='1.0.0c' and r['base_id']==id_ and r['metadata_id']==md and
                r['skill']==SHRINE_SCEPTRE_SKILLS[index] and r['skill_id']==538+index and r['level']==7 and
                r['source']==f'https://vaal.tools/items/sceptre_shrine_sceptre_{id_}/' and re.fullmatch(r'[0-9a-f]{64}',r['page_sha256']),
                'Invalid Shrine Sceptre ordinary variant evidence')
        projected.append({k:r[k] for k in ('game_version','base_id','metadata_id','skill','skill_id','level','source')})
    return projected

def ordinary_shrine_grant_alternatives(id_,record,reviewed):
    if id_!=SHRINE_SCEPTRE_ID:
        return None
    require((record.get('name'),record.get('slot'),record.get('kind'),record.get('variant'))==
            ('Shrine Sceptre','Sceptre','base','regular') and not any(record.get(k) for k in ('historical_identity','renamed_to'))
            and tuple(record.get('aliases',()))==SHRINE_SCEPTRE_SKILLS and
            [row for row in reviewed if row[0]=='Granted skill']==[SHRINE_SCEPTRE_REVIEW] and
            [r['metadata_leaf'] for r in record.get('equip_requirement',{}).get('variants',[])]==
            ['FourSceptre6a','FourSceptre6b','FourSceptre6c'],
            'Shrine Sceptre grouped identity or reviewed scope mismatch')
    return shrine_sceptre_authority()

def require(ok,msg):
    if not ok: raise ValueError(msg)

def decode(raw):
    def pairs(rows):
        result={}
        for k,v in rows:
            require(k not in result,'Duplicate JSON key: '+k)
            result[k]=v
        return result
    def invalid(x): raise ValueError('Invalid JSON number: '+x)
    return json.loads(raw,object_pairs_hook=pairs,parse_constant=invalid)

def json_bytes(doc):
    return (json.dumps(doc,sort_keys=True,separators=(',',':'),ensure_ascii=False,allow_nan=False)+'\n').encode('utf-8')

def number(x): return type(x) is int or (type(x) is float and math.isfinite(x))

def bounds(v):
    require(type(v) is dict and set(v)=={'min','max'},'Invalid roll endpoints')
    lo,hi=v['min'],v['max']
    require(number(lo) and number(hi) and 0<=lo<=hi,'Invalid roll range')
    return lo,hi

def validate_sceptre_equip_requirement(item, key, slug, version):
    proof=item['equip_requirement']
    require(type(proof) is dict and set(proof)=={'level','version','mirror_build','variants'} |
            ({'witch_starter_source'} if slug=='rattling-sceptre' else set()), 'Invalid equip evidence: '+key)
    require(item['kind']=='base' and item['slot']=='Sceptre' and item['variant']=='regular'
            and proof['version']==version and type(proof['level']) is int and proof['level']>0
            and item['fields'].get('required_level',{}).get('status') in {None,'unpublished'}
            and not any(item.get(flag) for flag in ('identity_evidence','historical_accessory_only',
                         'historical_socketable_only','renamed_to','withdrawn_filter_notice'))
            and not any(note.get('type')=='removed' for note in item.get('filter_notices',[])),
            'Equip evidence must describe the current regular base: '+key)
    variants=proof['variants']
    require(type(variants) is list and len(variants)==(3 if slug=='shrine-sceptre' else 1)
            and all(type(v) is dict and set(v)=={'metadata_leaf','url'} and type(v['metadata_leaf']) is str
                    and type(v['url']) is str for v in variants), 'Inexact equip evidence variants: '+key)
    base_url='https://pathofmuffins.com/items/'+slug
    if slug=='shrine-sceptre':
        require(variants==[{'metadata_leaf':'FourSceptre6'+suffix,'url':base_url+route}
                           for suffix,route in [('a',''),('b','-2'),('c','-3')]],
                'Shrine requires the three regular sources, not the Impurity variant')
    elif slug=='rattling-sceptre':
        require(variants==[{'metadata_leaf':'FourSceptre1','url':'https://www.poe2way.com/db/item/rattling-sceptre/en'}]
                and proof['mirror_build'] is None and proof['witch_starter_source']==
                'https://allthings.how/path-of-exile-2-witch-minion-leveling-build/',
                'Rattling needs its exact current item and Witch starter sources')
        return
    else:
        require(re.fullmatch(r'FourSceptre(?:[2-57-9]|1[0-3])',variants[0]['metadata_leaf'])
                and variants[0]['url']==base_url, 'Wrong exact equip requirement source: '+key)
    require(proof['mirror_build']=='27353744', 'Wrong equip mirror build: '+key)

def validate_current_item_reference(item, key):
    """Named regular item evidence, not a loot claim or a first-party patch change."""
    ref=item['current_item_reference']
    require(type(ref) is dict and set(ref)=={'item_id','vaal_name','base','item_url','skills'}
            and item['kind']=='unique' and item['variant']=='regular'
            and item.get('identity_evidence',{}).get('status')!='discontinued_historical',
            'Invalid current Unique reference scope: '+key)
    require(type(ref['item_id']) is int and ref['item_id']>0
            and all(type(ref[n]) is str and ref[n].strip() for n in ('vaal_name','base')),
            'Invalid exact Unique reference: '+key)
    def normalized(s): return re.sub(r'[^a-z0-9]+','',s.casefold())
    names={normalized(item['name']),*(normalized(x) for x in item.get('aliases',[]))}
    # Vaal omits the article on this exact Spear, not on the in-site title/URL.
    if key=='unique:the-splinter-of-lorrata:regular': names.add('splinteroflorrata')
    source=re.fullmatch(r'https://vaal\.tools/uniques/([a-z0-9]+(?:_[a-z0-9]+)*)/', ref['item_url'] or '')
    require(source is not None and normalized(source.group(1))==normalized(ref['vaal_name'])
            and normalized(ref['vaal_name']) in names, 'Wrong exact Vaal item link: '+key)
    require(type(ref['skills']) is list and (ref['skills'] or key=='unique:seske-s-spoon:regular'),
            'Verified skill reference is missing: '+key)
    skills=set()
    for skill in ref['skills']:
        require(type(skill) is dict and {'slug','name','base_item_id','skill_gem_id','granted_effect_id','role'} <= set(skill)
                <= {'slug','name','base_item_id','skill_gem_id','granted_effect_id','role','note','components'},
                'Malformed skill reference: '+key)
        require(type(skill['slug']) is str and re.fullmatch(r'[a-z0-9]+(?:_[a-z0-9]+)*',skill['slug'])
                and type(skill['name']) is str and normalized(skill['name']) in
                  {normalized(skill['slug']),normalized(re.sub(r'_\d+$','',skill['slug']))}
                and skill['granted_effect_id'] not in skills
                and all(type(skill[n]) is int and skill[n]>0
                        for n in ('base_item_id','skill_gem_id','granted_effect_id'))
                and skill['role'] in {'base_skill','item_cast','persistent_grant','trigger','conditional'}
                and ('note' not in skill or type(skill['note']) is str and skill['note'].strip())
                and (skill['role']!='conditional' or skill.get('note')),
                'Inexact or duplicate current skill: '+key)
        skills.add(skill['granted_effect_id'])
        if 'components' in skill:
            require(key=='unique:the-raven-s-flock:regular' and skill['slug']=='spiralling_conspiracy'
                    and skill['components']==[{'name':'Mad Flight','granted_effect_id':332,'stat_set_id':405}],
                    'Wrong secondary skill component: '+key)

RESIDUAL_101_SOURCES = {'ggg-101-exquisite-vest-evasion': {'kind': 'official', 'version': '1.0.1', 'url': 'https://pathofexile2.com/community/post/24252', 'section': 'Item Changes', 'passage': 'Runeforged Exquisite Vest now grants 340 Evasion (from 187).', 'item_keys': ['base:exquisite-vest:runeforged'], 'change_assertion': 'documented_change'}, 'ggg-101-exquisite-vest-es': {'kind': 'official', 'version': '1.0.1', 'url': 'https://pathofexile2.com/community/post/24252', 'section': 'Bug Fixes', 'passage': 'Fixed a bug where Exquisite Vest was gaining Energy Shield when Runeforging.', 'item_keys': ['base:exquisite-vest:runeforged'], 'change_assertion': 'documented_change'}, 'ggg-101-enriched-crimson': {'kind': 'official', 'version': '1.0.1', 'url': 'https://pathofexile2.com/community/post/24252', 'section': 'Conquerors of Wraeclast Improvements', 'passage': 'New Amulet: Enriched Crimson Amulet.', 'item_keys': ['base:enriched-crimson-amulet:regular'], 'change_assertion': 'documented_change'}, 'ggg-101-enriched-bloodstone': {'kind': 'official', 'version': '1.0.1', 'url': 'https://pathofexile2.com/community/post/24252', 'section': 'Conquerors of Wraeclast Improvements', 'passage': 'New Amulet: Enriched Bloodstone Amulet.', 'item_keys': ['base:enriched-bloodstone-amulet:regular'], 'change_assertion': 'documented_change'}, 'ggg-101-bat-idol': {'kind': 'official', 'version': '1.0.1', 'url': 'https://pathofexile2.com/community/post/24252', 'section': 'Conquerors of Wraeclast Improvements', 'passage': 'Added the Bat Idol, a new Hunting Grounds reward.', 'item_keys': ['socketable:bat-idol:regular'], 'change_assertion': 'documented_change'}, 'ggg-101-essence-sanguar': {'kind': 'official', 'version': '1.0.1', 'url': 'https://pathofexile2.com/community/post/24252', 'section': 'Conquerors of Wraeclast Improvements', 'passage': 'New Essence: Essence of the Sanguar.', 'item_keys': ['crafting:essence-of-the-sanguar:regular'], 'change_assertion': 'documented_change'}, 'ggg-101-bloodbound-essence': {'kind': 'official', 'version': '1.0.1', 'url': 'https://pathofexile2.com/community/post/24252', 'section': 'Conquerors of Wraeclast Improvements', 'passage': 'New Essence: Bloodbound Essence.', 'item_keys': ['crafting:bloodbound-essence:regular'], 'change_assertion': 'documented_change'}}
RESIDUAL_101_ITEMS = {'base:exquisite-vest:runeforged': {'name': 'Exquisite Vest', 'kind': 'base', 'slot': 'Body armour', 'variant': 'runeforged', 'item_coverage': 'partial', 'change_evidence': 'documented_change', 'change_source': 'ggg-101-exquisite-vest-evasion', 'fields': {'evasion': {'status': 'official', 'value': 340, 'source': 'ggg-101-exquisite-vest-evasion'}, 'documented_update': {'status': 'official', 'value': 'Runeforging no longer incorrectly adds Energy Shield.', 'source': 'ggg-101-exquisite-vest-es'}}}, 'base:enriched-crimson-amulet:regular': {'name': 'Enriched Crimson Amulet', 'kind': 'base', 'slot': 'Amulet', 'variant': 'regular', 'item_coverage': 'partial', 'change_evidence': 'documented_change', 'change_source': 'ggg-101-enriched-crimson', 'fields': {'documented_update': {'status': 'official', 'value': 'New amulet in 1.0.1.', 'source': 'ggg-101-enriched-crimson'}}}, 'base:enriched-bloodstone-amulet:regular': {'name': 'Enriched Bloodstone Amulet', 'kind': 'base', 'slot': 'Amulet', 'variant': 'regular', 'item_coverage': 'partial', 'change_evidence': 'documented_change', 'change_source': 'ggg-101-enriched-bloodstone', 'fields': {'documented_update': {'status': 'official', 'value': 'New amulet in 1.0.1.', 'source': 'ggg-101-enriched-bloodstone'}}}, 'socketable:bat-idol:regular': {'name': 'Bat Idol', 'kind': 'socketable', 'slot': 'Idol', 'variant': 'regular', 'item_coverage': 'partial', 'change_evidence': 'documented_change', 'change_source': 'ggg-101-bat-idol', 'fields': {'documented_update': {'status': 'official', 'value': 'New Hunting Grounds reward.', 'source': 'ggg-101-bat-idol'}}}, 'crafting:essence-of-the-sanguar:regular': {'name': 'Essence of the Sanguar', 'kind': 'crafting', 'slot': 'Essence', 'variant': 'regular', 'item_coverage': 'partial', 'change_evidence': 'documented_change', 'change_source': 'ggg-101-essence-sanguar', 'fields': {'documented_update': {'status': 'official', 'value': 'New Sanguar-exclusive Essence.', 'source': 'ggg-101-essence-sanguar'}}}, 'crafting:bloodbound-essence:regular': {'name': 'Bloodbound Essence', 'kind': 'crafting', 'slot': 'Essence', 'variant': 'regular', 'item_coverage': 'partial', 'change_evidence': 'documented_change', 'change_source': 'ggg-101-bloodbound-essence', 'fields': {'documented_update': {'status': 'official', 'value': 'New Sanguar-exclusive Essence.', 'source': 'ggg-101-bloodbound-essence'}}}}

def validate(doc):
    require(doc.get('schema_version')==1 and doc.get('game')=='poe2' and doc.get('version')=='1.0.0','Wrong catalogue/version')
    source_map, items=doc['sources'],doc['items']
    present=set(items)&set(NEW_REGULAR_UNIQUES15)
    if present:
        require(present==set(NEW_REGULAR_UNIQUES15) and all(items[k]==NEW_REGULAR_UNIQUES15[k]['seed'] for k in present), 'Wrong exact new regular Unique identities')
    require(set(RESIDUAL_101_SOURCES) <= set(source_map) and set(RESIDUAL_101_ITEMS) <= set(items), 'Incomplete exact 1.0.1 residual records')
    for sid,s in source_map.items():
        u=urlsplit(s['url'])
        # Keep 1.0.1 identities separate from the pinned 1.0.0 source transport.
        named_101 = {
            'ggg-101-goldshaper': ('unique:goldshaper:regular', 'New Items', 'Enabled the Unique Mace Goldshaper to drop.'),
            'ggg-101-caged-mammoth': ('unique:caged-mammoth:regular', 'Unique Item Changes', 'Added Way of the Stonefist modifiers to the Unique gloves Caged Mammoth.'),
        }.get(sid)
        official_101 = (named_101 and s['version']=='1.0.1'
                        and s['url']=='https://pathofexile2.com/community/post/24252'
                        and s['item_keys']==[named_101[0]] and s['section']==named_101[1]
                        and s['passage']==named_101[2] and s['change_assertion']=='documented_change')
        if sid=='ggg-101-hotfix3-mastered-domain':
            require(s=={'kind': 'official', 'version': '1.0.1', 'url': 'https://pathofexile2.com/community/post/25208', 'section': '1.0.1 Hotfix 3', 'passage': 'Fixed Mastered Domain Tablets dropping identified.', 'item_keys': ['unique:mastered-domain:regular'], 'change_assertion': 'documented_change'} and items.get('unique:mastered-domain:regular')==NEW_REGULAR_UNIQUES15['unique:mastered-domain:regular']['seed'], 'Wrong exact Mastered Domain identification hotfix')
            official_101=True
        residual_101 = sid in RESIDUAL_101_SOURCES
        if residual_101:
            require(s == RESIDUAL_101_SOURCES[sid] and items.get(s['item_keys'][0]) == RESIDUAL_101_ITEMS[s['item_keys'][0]], 'Wrong exact 1.0.1 residual source/record: '+sid)
        require(s['kind']=='official' and (s['version']==doc['version'] or official_101 or residual_101) and u.scheme=='https' and u.netloc in HOSTS and u.path not in {'','/'} and s['section'] and s['passage'],'Invalid official source: '+sid)
        if official_101 and named_101:
            own=items[named_101[0]]
            require(set(own['fields'])=={'documented_update'} and own['change_source']==sid
                    and own['fields']['documented_update']['source']==sid
                    and own['variant']=='regular' and own['kind']=='unique'
                    and own['change_evidence']=='documented_change',
                    'Unverified current numeric field on 1.0.1 identity: '+sid)
        keys=s['item_keys']
        require(type(keys) is list and keys and set(keys)<=set(items),'Invalid source scope: '+sid)
    def cite(sid,key): require(sid in source_map and key in source_map[sid]['item_keys'],'Source scope/variant mismatch: '+key)
    for key,item in items.items():
        slug=re.sub(r'[^a-z0-9]+','-',item['name'].casefold()).strip('-')
        # Keep existing shared links when the display spelling changes.
        if key==HORNS:
            require(item['name']=='Horns of Brynden' and item.get('identity_evidence',{}).get('archive_name')=='Horns of Bynden',
                    'Unexpected Horns identity: '+key)
            slug='horns-of-bynden'
        if key in VARIANTS or 'archive_variant_qualifier' in item:
            require(key in VARIANTS and item==archive_record(key) and key not in doc.get('index_aliases',{})
                    and not any(key in source['item_keys'] for source in source_map.values()),
                    'Inexact historical accessory variant: '+key)
        else:
            require(ID.fullmatch(key) and key==f"{item['kind']}:{slug}:{item['variant']}" and item['slot'] and item['variant'] in ITEM_KIND_VARIANTS.get(item['kind'],()),'Invalid item key: '+key)
        if 'historical_accessory_only' in item:
            require(item['historical_accessory_only'] is True and item['kind']=='base'
                    and item['variant']=='regular' and item['slot'] in {'Ring','Amulet','Belt'}
                    and item['fields']=={} and item['item_coverage']=='unpublished'
                    and item['change_evidence']=='no_documented_change' and item['change_source'] is None
                    and set(item)=={'name','kind','slot','variant','item_coverage','change_evidence','change_source',
                                    'fields','historical_accessory_only'}
                    and key not in doc.get('index_aliases',{}), 'Inexact historical-only accessory: '+key)
        if 'historical_socketable_only' in item:
            require(item['historical_socketable_only'] is True and item['kind']=='socketable'
                    and item['slot'] in ('Rune','Idol','Soul Core') and item['variant']=='regular'
                    and item['fields']=={} and item['item_coverage']=='unpublished'
                    and item['change_evidence']=='no_documented_change' and item['change_source'] is None
                    and set(item)=={'name','kind','slot','variant','item_coverage','change_evidence','change_source',
                                    'fields','historical_socketable_only'}
                    and key not in doc.get('index_aliases',{}), 'Inexact historical-only socketable: '+key)
        if 'equip_requirement' in item:
            validate_sceptre_equip_requirement(item,key,slug,doc['version'])
        if 'item_card_reference' in item:
            card=item['item_card_reference']
            exact='https://poe2db.tw/us/'+item['name'].replace("'",'').replace('’','').replace(' ','_')
            # Current links remain separate from older identity evidence and image captions.
            observed_jewel=key in ('unique:megalomaniac:regular','unique:prism-of-belief:regular') and item['slot']=='Jewel'
            # Requiem's route combines a Unique announcement with The Last Lament's skill.
            current_unique=(item['kind']=='unique' and key!='unique:requiem:regular'
                            and (item['change_evidence']=='documented_change' or observed_jewel))
            # Keep the already published ID for this verified current ordinary sword.
            chieftain_sword=(key=='unclassified:chieftain-sword:regular' and item['slot']=='Two Hand Sword'
                             and any(n.get('type')=='renamed' and n.get('former')=='Ancient Greatblade'
                                     for n in item.get('filter_notices', [])))
            runefather_rune=(key=='unclassified:legacy-of-eyes-of-the-runefather:regular'
                             and any(n.get('type')=='renamed' and n.get('former')=='Legacy of A Worthy Foe'
                                     for n in item.get('filter_notices', [])))
            current_kind=item['kind'] in {'base','currency','flask','socketable'}
            current_charm=(item['kind']=='charm' and item['slot']=='Charm' and not item['fields']
                           and item['change_evidence']=='no_documented_change' and not item.get('filter_notices'))
            require((current_kind or current_charm or current_unique or chieftain_sword or runefather_rune) and item['variant']=='regular'
                    and (current_unique or not any(item.get(flag) for flag in ('identity_evidence','historical_accessory_only',
                                                                                'historical_socketable_only','renamed_to','withdrawn_filter_notice')))
                    and not any(n['type']=='removed' for n in item.get('filter_notices',[]))
                    and isinstance(card,str) and card==exact
                    and (re.fullmatch(r'https://poe2db\.tw/us/[A-Za-z0-9_]+',card)
                         or key=='unique:seven-league-step:regular' and card=='https://poe2db.tw/us/Seven-League_Step'
                         or key=='base:two-point-quiver:regular' and item['slot']=='Quiver'
                         and card=='https://poe2db.tw/us/Two-Point_Quiver'),
                    'Wrong exact links-only item reference: '+key)
        if 'current_item_reference' in item:
            validate_current_item_reference(item, key)
        slot_proof=item.get('slot_evidence')
        if slot_proof is not None:
            require(type(slot_proof) is dict and set(slot_proof) in (
                {'version','provider','name','slot','base','url'},
                {'version','provider','name','slot','base','url','base_reference'}),
                'Invalid separate slot evidence: '+key)
            require(item['kind']=='unique' and item['variant']=='regular' and not item.get('identity_evidence')
                    and slot_proof['version']==doc['version'] and slot_proof['name']==item['name']
                    and slot_proof['slot']==item['slot'] and item['slot']!='Unverified slot',
                    'Slot proof entity, variant or version mismatch: '+key)
            u=urlsplit(slot_proof['url']); rawbase=slot_proof['base']
            require(u.scheme=='https' and not u.query and isinstance(slot_proof['provider'],str),
                    'Invalid slot evidence link: '+key)
            provider=slot_proof['provider']
            fragment=unquote(u.fragment)
            if provider=='official_notes':
                require(u.netloc=='pathofexile2.com' and u.path=='/community/post/683/comment/1831'
                        and fragment==':~:text='+slot_proof['name']+' Unique Body Armour'
                        and slot_proof['slot']=='Body armour' and rawbase is None,
                        'Invalid official slot witness: '+key)
            else:
                require(u.netloc=='poe2db.tw' and type(rawbase) is str and rawbase.strip(),
                        'Invalid versioned database slot witness: '+key)
                if provider=='versioned_showcase':
                    require(u.path=='/us/Conquerors_of_Wraeclast_uniques' and fragment==':~:text='+slot_proof['name'],
                            'Wrong exact showcase row: '+key)
                elif provider=='versioned_item':
                    require(unquote(u.path)=='/us/'+slot_proof['name'].replace("'",'').replace(' ','_') and not u.fragment,
                            'Wrong exact database item witness: '+key)
                else:
                    require(False,'Unknown slot evidence provider: '+key)
            if key=="unique:winter-s-bite:regular":
                require(provider=='versioned_item' and rawbase=='Glass Shank' and slot_proof['slot']=='Dagger'
                        and slot_proof.get('base_reference')=='https://pathofexile2.com/news/1420#:~:text=Glass%20Shank',
                        'Winter’s Bite needs exact item link plus official dagger-base witness')
            else:
                require('base_reference' not in slot_proof,'Unexpected second slot witness: '+key)
        change,sid=item['change_evidence'],item['change_source']
        if change=='no_documented_change': require(sid is None,'Absence is not evidence of unchanged')
        else:
            require(change in {'documented_change','documented_unchanged'},'Invalid change evidence')
            cite(sid,key)
            require(source_map[sid]['change_assertion']==change,'Missing explicit change assertion')
        evidence=item.get('identity_evidence')
        if evidence is not None:
            require(type(evidence) is dict and set(evidence) in ({'origin','version','build','status','archive_name'},{'origin','version','build','status','archive_name','corroboration'}),'Invalid historical identity evidence: '+key)
            allowed=SCOPED_UNIQUE_FOLLOWUPS.get(key,{})
            extra=set(allowed)
            for field, (source_id, url) in allowed.items():
                if field in item['fields']:
                    proof=source_map.get(source_id,{})
                    require(item['fields'][field].get('source')==source_id and proof.get('item_keys')==[key]
                            and proof.get('url')==url, 'Unscoped Unique follow-up: '+key)
            require(item['kind']=='unique' and (
                        (change=='no_documented_change' and not item['fields']) or
                        (change=='documented_change' and item['variant']=='regular' and
                         {'documented_update'} <= item['fields'].keys() <= ({'documented_update','re_enablement','existing_copy_policy'} | extra) and
                         all(f.get('status')=='official' and (f.get('source')==sid or n in extra) and isinstance(f.get('value'),str) and f['value'].strip() for n,f in item['fields'].items()) and
                         source_map[sid]['item_keys']==[key] and source_map[sid]['section']==('Item Changes' if key=='unique:against-the-darkness:regular' else 'Unique Items')))
                    and evidence['version']=='0.5.5' and evidence['build']=='0.5.5.5'
                    and evidence['status'] in {'historical','discontinued_historical'}
                    and isinstance(evidence['archive_name'],str) and evidence['archive_name'].strip(),'Historical identity cannot assert current item fields: '+key)
            links=[(evidence['origin'],'exiledb.com')]
            if 'corroboration' in evidence: links.append((evidence['corroboration'],'pathofmuffins.com'))
            for url,host in links:
                u=urlsplit(url)
                require(u.scheme=='https' and u.netloc==host and re.fullmatch(r'/uniques/[a-z0-9-]+',u.path) and not (u.query or u.fragment),
                        'Invalid exact historical item source: '+key)
        notices=item.get('filter_notices', [])
        require(type(notices) is list and (not notices or (not evidence and item['variant']=='regular' and item['kind']!='unique')),
                'Invalid exact filter notice item: '+key)
        types=set()
        for note in notices:
            require(type(note) is dict and note.get('type') in {'new','class','removed','renamed'}, 'Invalid filter notice: '+key)
            kind=note['type']
            extras={'item_class'} if kind in {'new','class'} else {'former'} if kind=='renamed' else set()
            require(kind not in types and set(note)=={'type','source'}|extras and
                    all(type(note[x]) is str and note[x].strip() for x in extras), 'Invalid or duplicate filter notice fields: '+key)
            types.add(kind)
            cite(note['source'],key)
            scope=source_map[note['source']]
            require(scope.get('change_assertion')=='filter_notice' and scope['item_keys']==[key]
                    and re.fullmatch(r'https://pathofexile2\.com/news/1420(?:#:~:text=.+)?',scope['url']),
                    'Only exact first-party filter notice can support an item lifecycle badge: '+key)
            require(kind != 'removed' or item['name'] != 'Runeforged Marching Mace',
                    'Unverified Runeforged removal: '+key)
            if kind=='renamed':
                require(note['former'].casefold() in {v.casefold() for v in item.get('aliases',[])+doc.get('index_aliases',{}).get(key,[])},
                        'Rename must keep its exact former-name alias: '+key)
        withdrawn='withdrawn_filter_notice' in item
        if withdrawn:
            # Preserve only the existing URL; absence from GGG's list says nothing about drops.
            require(key=='unclassified:studded-boots:regular' and item=={
                'name':'Studded Boots','kind':'unclassified','slot':'Class not stated','variant':'regular',
                'item_coverage':'unpublished','change_evidence':'no_documented_change','change_source':None,
                'aliases':[],'ledger_ids':[],'fields':{},'withdrawn_filter_notice':True
            } and key not in doc.get('index_aliases',{})
              and not any(key in source['item_keys'] for source in source_map.values()),
                'Invalid withdrawn filter record: '+key)
        require(item['kind']!='unclassified' or withdrawn or bool(types&{'removed','renamed'}),
                'Unclassified items need an explicit unresolved lifecycle record: '+key)
        if 'renamed_to' in item:
            target_id=item['renamed_to']
            target=items.get(target_id,{}) if isinstance(target_id,str) else {}
            require(target_id!=key and not notices and 'renamed_to' not in target
                    and all(item[k]==target.get(k) for k in ('kind','variant','slot'))
                    and any(n.get('type')=='renamed' and n.get('former')==item['name']
                            for n in target.get('filter_notices',[])),
                    'Former item record must point to its exact GGG rename: '+key)
        known=0
        for name,f in item['fields'].items():
            value,sid=f['value'],f['source']
            if f['status']=='unpublished':
                require(value is None and sid is None,'Unknown fields must be null')
                continue
            require(f['status']=='official' and value is not None,'Unsupported field evidence')
            cite(sid,key);known+=1
            require(source_map[sid].get('change_assertion')!='filter_notice','Filter data cannot prove stats: '+key)
            if name=='required_level': require(type(value) is int and value>0,'Invalid level')
            elif name=='added_physical_attack_damage':
                require(type(value) is dict and set(value)=={'minimum_roll','maximum_roll'},'Damage needs both endpoint roll ranges')
                lo,hi=bounds(value['minimum_roll']),bounds(value['maximum_roll'])
                require(lo[0]<=hi[0] and lo[1]<=hi[1],'Invalid cross-endpoint bounds')
            elif type(value) is dict and set(value)=={'min','max'}: bounds(value)
        require(item['item_coverage']==('partial' if known else 'unpublished'),'Do not claim full item coverage')
    current_ids=[item['current_item_reference']['item_id'] for item in items.values() if 'current_item_reference' in item]
    require(len(current_ids)==len(set(current_ids)),'Current references reuse an exact Unique ID')
    equip_leaves=[v['metadata_leaf'] for item in items.values() for v in item.get('equip_requirement',{}).get('variants',[])]
    require(len(equip_leaves)==len(set(equip_leaves)),'Equip evidence reuses an exact base variant')

# These exact regular Uniques have current official rows and retained old identity
# evidence. Only permit their already-approved, exact current ledger artwork.
PROMOTED_LEDGER_ART = {
    'unique:blackflame:regular': 'p100-gear-unique-blackflame',
    'unique:reverie:regular': 'p100-gear-unique-reverie',
}

def catalogue_art_ids(doc, entries, artwork):
    """Use a reviewed exact ledger art ID only; a shared image remains unassigned."""
    if entries is None or artwork is None:
        return {}
    by_id={e["id"]:e for e in entries}
    targets=patch_targets(entries,doc["version"])
    def image_address(value):
        if not isinstance(value,list) or not value or not isinstance(value[0],str):
            return None
        u=urlsplit(value[0])
        return (u.scheme,u.netloc,u.path)
    owners={}
    for id_,mapped in artwork.items():
        address=image_address(mapped)
        if address is not None:
            owners.setdefault(address,set()).add(id_)
    result={}
    for key,item in doc["items"].items():
        if item["variant"]=="legacy":
            continue
        promoted_id=None
        if "identity_evidence" in item:
            promoted_id=PROMOTED_LEDGER_ART.get(key)
            if (not promoted_id or item["kind"]!="unique" or item["variant"]!="regular"
                or item["change_evidence"]!="documented_change"):
                continue
        prefix={"runeforged":"Runeforged ","runemastered":"Runemastered "}.get(item["variant"],"")
        name=prefix+item["name"]
        eligible=[]
        ledger_ids=item.get("ledger_ids",[])
        if promoted_id and not ledger_ids and item_patch_target(key,item,targets)==promoted_id:
            ledger_ids=[promoted_id]
        for id_ in ledger_ids:
            if promoted_id and id_!=promoted_id:
                continue
            e,mapped=by_id.get(id_),artwork.get(id_)
            address=image_address(mapped)
            if not e or e["ver"]!=doc["version"] or e["entity"]!=name or e.get("gear_kind")!=item["kind"]:
                continue
            if address is None or owners[address]!={id_}:
                continue
            proof=mapped[3] if len(mapped)>3 else None
            if isinstance(proof,dict) and proof.get("source")=="poe2db":
                card=urlsplit(proof.get("card",""))
                slug=unquote(card.path.removeprefix("/us/")).replace("_"," ")
                if proof.get("patch")!=doc["version"] or slug.casefold()!=name.casefold():
                    continue
            eligible.append(id_)
        if len(eligible)==1:
            result[key]=eligible[0]
    return result

# Two exact 1.0.1 named-card artwork matches; raw source only corroborates icon identity, not stats or first artwork origin.
CURRENT_101_DUAL_SOURCE_ART = {'unique:gatecrasher:regular': {'name': 'Gatecrasher', 'slot': 'Crossbow', 'unique_id': 504, 'vaal_source': 'https://vaal.tools/uniques/gatecrasher/', 'vaal_icon': 'https://vaal.tools/icons/edce8412ab3eee65.webp', 'vaal_pixels_sha256': '9a49b2ff51f3717b8ff392e87880f5dc2aff12ae9cd48732ad129df4cf38334b', 'vaal_page_sha256': '8081010882bdd4c47b7afce240afcc0b17e0a5f45bb62a5a9dbb983373a1e762', 'alpha_sha256': 'd5add21ebe8a5d9ca6160401f76058974863f1537d9c0cddcc08b1eeaf16c762', 'anchor': 'Enabled the Unique Crossbow Gatecrasher to drop.', 'art': {'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Crossbows/Uniques/ImpactCrossbow.webp', 'source': 'https://poe2db.tw/us/Gatecrasher', 'version': '1.0.1', 'width': 212, 'height': 420, 'pixels_sha256': '8f1ca109a15654d507e555af775e775f01880b6a8d274df0151072291731a5f2', 'historical_source': None}}, 'unique:zalatl-s-ire:regular': {'name': "Zalatl's Ire", 'slot': 'Talisman', 'unique_id': 493, 'vaal_source': 'https://vaal.tools/uniques/zalatl_s_ire/', 'vaal_icon': 'https://vaal.tools/icons/1c51aca33d2e632c.webp', 'vaal_pixels_sha256': 'e831448e52d11f3c1a1a5245cc4f13ba3872044abb77e923cd66bed79ec4eb79', 'vaal_page_sha256': '09b5b48af21a6c759a1b12d401e0cbafb682fb26f214f6c5d4a91114396ba6b1', 'alpha_sha256': 'ca4364b28b1fb5dadb93370b32fd6925ccfa77148ceddc6ea37b48f1a0afe4a7', 'anchor': "Enabled the Unique Talisman Zalatl's Ire to drop.", 'art': {'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Talismans/Uniques/VaalWolfTalisman.webp', 'source': 'https://poe2db.tw/us/Zalatls_Ire', 'version': '1.0.1', 'width': 212, 'height': 212, 'pixels_sha256': 'bfc59b2219905756db1bc41dc476c58492a77f149aedf5c61ff4259c0ad9dbbe', 'historical_source': None}}}

# Current exact named 1.0.1 standalone icons. Source SHA covers the named export bundle, not page HTML.
CURRENT_REGULAR_101_STANDALONE_ART = {'unique:wraeclast-besieged:regular': {'name': 'Wraeclast Besieged', 'slot': 'Tablet', 'identity_kind': 'reviewed_utility', 'unique_id': 10001, 'base': 'Breach Tablet', 'witness': 'reviewed', 'source': 'https://vaal.tools/uniques/wraeclast_besieged/', 'source_sha256': 'e5dfa4b7f761fdc4ba8a3e69d07671e01c8379ec5b2ebcf66cc0688662a27474', 'source_sha256_scope': '1.0.1 uniques bundle', 'vaal_source': 'https://vaal.tools/uniques/wraeclast_besieged/', 'vaal_icon': 'https://vaal.tools/icons/2f1cffba3a533003.webp', 'vaal_pixels_sha256': '1c9b88ad87845f8ce177fa247dea1db4b7468c0d2219479e8384ef15b1d40cb0', 'alpha_sha256': '9d30d0394c4be59b7e3887b9043aeac2fa9a0e3ae1327b316d66fd22d262d274', 'art': {'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/PrecursorTablets/PrecursorTabletBreachUnique1.webp', 'source': 'https://poe2db.tw/us/Wraeclast_Besieged', 'version': '1.0.1', 'width': 108, 'height': 108, 'pixels_sha256': '842be55f9ff2e67b9da62b488e88cd73b56103d1abcb979cc47c093b91121df7', 'historical_source': None}}, 'unique:clear-skies:regular': {'name': 'Clear Skies', 'slot': 'Tablet', 'identity_kind': 'reviewed_utility', 'unique_id': 10004, 'base': 'Delirium Tablet', 'witness': 'reviewed', 'source': 'https://vaal.tools/uniques/clear_skies/', 'source_sha256': 'e5dfa4b7f761fdc4ba8a3e69d07671e01c8379ec5b2ebcf66cc0688662a27474', 'source_sha256_scope': '1.0.1 uniques bundle', 'vaal_source': 'https://vaal.tools/uniques/clear_skies/', 'vaal_icon': 'https://vaal.tools/icons/92106d75519027ca.webp', 'vaal_pixels_sha256': 'b122781fd7cba0484cd122e725a2a1585966796b0ef84b1617cf56ea5805e21d', 'alpha_sha256': '97bd6d2a38fb3fcb84d2ae9dc1c211a70b0b65899c21918a563d216671109448', 'art': {'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/PrecursorTablets/PrecursorTabletDeliriumUnique1.webp', 'source': 'https://poe2db.tw/us/Clear_Skies', 'version': '1.0.1', 'width': 108, 'height': 108, 'pixels_sha256': '880f5399b7271fc99c0d96276b3cfff29cc62643cab65089cc080f897153ff76', 'historical_source': None}}, 'unique:freedom-of-faith:regular': {'name': 'Freedom of Faith', 'slot': 'Tablet', 'identity_kind': 'reviewed_utility', 'unique_id': 10003, 'base': 'Ritual Tablet', 'witness': 'reviewed', 'source': 'https://vaal.tools/uniques/freedom_of_faith/', 'source_sha256': 'e5dfa4b7f761fdc4ba8a3e69d07671e01c8379ec5b2ebcf66cc0688662a27474', 'source_sha256_scope': '1.0.1 uniques bundle', 'vaal_source': 'https://vaal.tools/uniques/freedom_of_faith/', 'vaal_icon': 'https://vaal.tools/icons/af22d015e28db284.webp', 'vaal_pixels_sha256': '42cff59e311e8d84fdf2730dae57727a6d7d9c743045aaaecd9661bbda5a9e64', 'alpha_sha256': 'f7f2baab51df1ec87646e5c38fa2c2801d750fe82a09ea4814bb6556bee725b4', 'art': {'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/PrecursorTablets/PrecursorTabletRitualUnique1.webp', 'source': 'https://poe2db.tw/us/Freedom_of_Faith', 'version': '1.0.1', 'width': 108, 'height': 108, 'pixels_sha256': '403b20633f67e61b160d2eaea6eedd67b720fadd43b501bbe191950ec590ef21', 'historical_source': None}}, 'unique:cruel-hegemony:regular': {'name': 'Cruel Hegemony', 'slot': 'Tablet', 'identity_kind': 'reviewed_utility', 'unique_id': 10002, 'base': 'Overseer Tablet', 'witness': 'reviewed', 'source': 'https://vaal.tools/uniques/cruel_hegemony/', 'source_sha256': 'e5dfa4b7f761fdc4ba8a3e69d07671e01c8379ec5b2ebcf66cc0688662a27474', 'source_sha256_scope': '1.0.1 uniques bundle', 'vaal_source': 'https://vaal.tools/uniques/cruel_hegemony/', 'vaal_icon': 'https://vaal.tools/icons/1fb5613abdb838a2.webp', 'vaal_pixels_sha256': '361df0cdac80b7be065645788ad578858a7be96c022f8f4eee1b80b8cb7f391c', 'alpha_sha256': 'f92a02b50acb63fd9ace93889118fb1f1a7f514f1bfdea22725a3461811f3170', 'art': {'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/PrecursorTablets/PrecursorTabletOverseerUnique2.webp', 'source': 'https://poe2db.tw/us/Cruel_Hegemony', 'version': '1.0.1', 'width': 108, 'height': 108, 'pixels_sha256': 'cfec61b4bb3b1fdfe4633570b956067f74cd3631ec15e08b9832c88b04e6c072', 'historical_source': None}}, 'unique:mastered-domain:regular': {'name': 'Mastered Domain', 'slot': 'Tablet', 'identity_kind': 'reviewed_utility', 'unique_id': 10006, 'base': 'Irradiated Tablet', 'witness': 'reviewed', 'source': 'https://vaal.tools/uniques/mastered_domain/', 'source_sha256': 'e5dfa4b7f761fdc4ba8a3e69d07671e01c8379ec5b2ebcf66cc0688662a27474', 'source_sha256_scope': '1.0.1 uniques bundle', 'vaal_source': 'https://vaal.tools/uniques/mastered_domain/', 'vaal_icon': 'https://vaal.tools/icons/a324252a65343617.webp', 'vaal_pixels_sha256': 'd97748dd5fea571df81960020181d28ad82b62472fbce1964b9aab8fed0ece39', 'alpha_sha256': '285e86b13b22e2a62bc596d71b2387ecf36aa8acc47a50b8c49506831856d9c8', 'art': {'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/PrecursorTablets/PrecursorTabletMasteredDomain.webp', 'source': 'https://poe2db.tw/us/Mastered_Domain', 'version': '1.0.1', 'width': 108, 'height': 108, 'pixels_sha256': 'bea193479a53606c11c958016a337545bcc5e2239db1021704ae5a2ff841f608', 'historical_source': None}}, 'unique:season-of-the-hunt:regular': {'name': 'Season of the Hunt', 'slot': 'Tablet', 'identity_kind': 'reviewed_utility', 'unique_id': 10005, 'base': 'Overseer Tablet', 'witness': 'reviewed', 'source': 'https://vaal.tools/uniques/season_of_the_hunt/', 'source_sha256': 'e5dfa4b7f761fdc4ba8a3e69d07671e01c8379ec5b2ebcf66cc0688662a27474', 'source_sha256_scope': '1.0.1 uniques bundle', 'vaal_source': 'https://vaal.tools/uniques/season_of_the_hunt/', 'vaal_icon': 'https://vaal.tools/icons/f6bdcff48408f147.webp', 'vaal_pixels_sha256': '436200358118034cf34da61c81248d1389a3658418aa380a54f804f817d5e93a', 'alpha_sha256': '15ea7b336a5f1ddbf6765637612b694a9ed4b1ae9e33a77cf0689d4639e9f1d6', 'art': {'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/PrecursorTablets/PrecursorTabletOverseerUnique1.webp', 'source': 'https://poe2db.tw/us/Season_of_the_Hunt', 'version': '1.0.1', 'width': 108, 'height': 108, 'pixels_sha256': '722d9d56232d84e0934407919606d05200554adaaac70f55516371d95a36bd6b', 'historical_source': None}}, 'unique:the-grand-project:regular': {'name': 'The Grand Project', 'slot': 'Tablet', 'identity_kind': 'reviewed_utility', 'unique_id': 10007, 'base': 'Irradiated Tablet', 'witness': 'reviewed', 'source': 'https://vaal.tools/uniques/the_grand_project/', 'source_sha256': 'e5dfa4b7f761fdc4ba8a3e69d07671e01c8379ec5b2ebcf66cc0688662a27474', 'source_sha256_scope': '1.0.1 uniques bundle', 'vaal_source': 'https://vaal.tools/uniques/the_grand_project/', 'vaal_icon': 'https://vaal.tools/icons/86ebadffe1bc0611.webp', 'vaal_pixels_sha256': '8dee49840649d9e1d60e4a2e9eff07ef6129f923253caa774d88a30015102110', 'alpha_sha256': '72da0f72f0a71f64bbd31767479c5f2bcb31be242d434a2ca4354c6871df0152', 'art': {'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/PrecursorTablets/PrecursorTabletGenericUnique1.webp', 'source': 'https://poe2db.tw/us/The_Grand_Project', 'version': '1.0.1', 'width': 108, 'height': 108, 'pixels_sha256': '7336d16c1fbd73a5a762760564873649d7c3ad2f2790fa8bed05e00f32d6b840', 'historical_source': None}}, 'unique:unforeseen-consequences:regular': {'name': 'Unforeseen Consequences', 'slot': 'Tablet', 'identity_kind': 'reviewed_utility', 'unique_id': 10010, 'base': 'Abyss Tablet', 'witness': 'reviewed', 'source': 'https://vaal.tools/uniques/unforeseen_consequences/', 'source_sha256': 'e5dfa4b7f761fdc4ba8a3e69d07671e01c8379ec5b2ebcf66cc0688662a27474', 'source_sha256_scope': '1.0.1 uniques bundle', 'vaal_source': 'https://vaal.tools/uniques/unforeseen_consequences/', 'vaal_icon': 'https://vaal.tools/icons/137384279ea9f554.webp', 'vaal_pixels_sha256': '470b7d02f222e5ce1e448a0d9922fdb07aef61e1dded9abed81b8cc19a1d5af5', 'alpha_sha256': '4e5247700d6215421b447f1f3baa0eca9bb41bedbe781594fb0e7d7673a55243', 'art': {'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/PrecursorTablets/PrecursorTabletAbyssUnique1.webp', 'source': 'https://poe2db.tw/us/Unforeseen_Consequences', 'version': '1.0.1', 'width': 108, 'height': 108, 'pixels_sha256': 'a56080a3399acddbfe78c6a4e4fefd4bdc481543bc354a592bd793aa1a428a32', 'historical_source': None}}, 'unique:visions-of-paradise:regular': {'name': 'Visions of Paradise', 'slot': 'Tablet', 'identity_kind': 'reviewed_utility', 'unique_id': 10008, 'base': 'Irradiated Tablet', 'witness': 'reviewed', 'source': 'https://vaal.tools/uniques/visions_of_paradise/', 'source_sha256': 'e5dfa4b7f761fdc4ba8a3e69d07671e01c8379ec5b2ebcf66cc0688662a27474', 'source_sha256_scope': '1.0.1 uniques bundle', 'vaal_source': 'https://vaal.tools/uniques/visions_of_paradise/', 'vaal_icon': 'https://vaal.tools/icons/0cb97010fef02ab7.webp', 'vaal_pixels_sha256': 'ba1553ceba1a767beaac65586ea82b9d094f2ad323e2eebf57d14b4e40c7da44', 'alpha_sha256': '6012d0bb241a265763f5fedabcf605247afb064805202b547e74033e8fb52568', 'art': {'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/PrecursorTablets/PrecursorTabletGenericUnique3.webp', 'source': 'https://poe2db.tw/us/Visions_of_Paradise', 'version': '1.0.1', 'width': 108, 'height': 108, 'pixels_sha256': '271429a69b19a354d05f188b01bde7bd4d7539a3a000ab1207c04323f26a7aa7', 'historical_source': None}}, 'unique:the-burden-of-leadership:regular': {'name': 'The Burden of Leadership', 'slot': 'Sanctum Relic', 'identity_kind': 'reviewed_utility', 'unique_id': 10011, 'base': 'Tapestry Relic', 'witness': 'reviewed', 'source': 'https://vaal.tools/uniques/the_burden_of_leadership/', 'source_sha256': 'e5dfa4b7f761fdc4ba8a3e69d07671e01c8379ec5b2ebcf66cc0688662a27474', 'source_sha256_scope': '1.0.1 uniques bundle', 'vaal_source': 'https://vaal.tools/uniques/the_burden_of_leadership/', 'vaal_icon': 'https://vaal.tools/icons/674649dd73434334.webp', 'vaal_pixels_sha256': '306764c62b2a752958fd03af3cd1fdfa6b69fd8df47efcaf1add2dc9cfbdc51e', 'alpha_sha256': 'd59a7c20f8a0454f61c96b4080b3c4b021a5db89037a1cab4d8e18f8cc0452dd', 'art': {'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Relics/RelicUnique3x1.webp', 'source': 'https://poe2db.tw/us/The_Burden_of_Leadership', 'version': '1.0.1', 'width': 236, 'height': 80, 'pixels_sha256': '46dd8fed0e24c470bd7fa9728ed6bc30cb846b9799fd87ddea7ba7ef468d17bc', 'historical_source': None}}, 'unique:the-changing-seasons:regular': {'name': 'The Changing Seasons', 'slot': 'Sanctum Relic', 'identity_kind': 'reviewed_utility', 'unique_id': 10012, 'base': 'Seal Relic', 'witness': 'reviewed', 'source': 'https://vaal.tools/uniques/the_changing_seasons/', 'source_sha256': 'e5dfa4b7f761fdc4ba8a3e69d07671e01c8379ec5b2ebcf66cc0688662a27474', 'source_sha256_scope': '1.0.1 uniques bundle', 'vaal_source': 'https://vaal.tools/uniques/the_changing_seasons/', 'vaal_icon': 'https://vaal.tools/icons/5e87f097578cc25c.webp', 'vaal_pixels_sha256': '526b133ef1bece71c871326f89455825a9194d4fc4deae7a87918eda9b235653', 'alpha_sha256': '3f6276c0168f03d4c22fb5a38611ae4f9c0a06c4d9f67e6e8637130681d08b84', 'art': {'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Relics/RelicUnique2x1.webp', 'source': 'https://poe2db.tw/us/The_Changing_Seasons', 'version': '1.0.1', 'width': 156, 'height': 80, 'pixels_sha256': '9884b445bbec2483f583847f1ff9c91400f30fa968efdcf6a377009b99e5a5d8', 'historical_source': None}}, 'unique:the-desperate-alliance:regular': {'name': 'The Desperate Alliance', 'slot': 'Sanctum Relic', 'identity_kind': 'reviewed_utility', 'unique_id': 10013, 'base': 'Vase Relic', 'witness': 'reviewed', 'source': 'https://vaal.tools/uniques/the_desperate_alliance/', 'source_sha256': 'e5dfa4b7f761fdc4ba8a3e69d07671e01c8379ec5b2ebcf66cc0688662a27474', 'source_sha256_scope': '1.0.1 uniques bundle', 'vaal_source': 'https://vaal.tools/uniques/the_desperate_alliance/', 'vaal_icon': 'https://vaal.tools/icons/da3e52a33deec3cb.webp', 'vaal_pixels_sha256': '845b94abb6172e2c9b6472e770d1482c498924861a7646d244b12df159c44303', 'alpha_sha256': '0d46ad4c3ca748dfa0e450aa86334ad73e0ffe4b1e6f0fa12e82acef69062af3', 'art': {'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Relics/RelicUnique1x4.webp', 'source': 'https://poe2db.tw/us/The_Desperate_Alliance', 'version': '1.0.1', 'width': 80, 'height': 312, 'pixels_sha256': '0af0f2eb09088b640ab0305c7fe9c7c1b968fee62111a312ef7dc4c90f209c46', 'historical_source': None}}, 'unique:the-last-flame:regular': {'name': 'The Last Flame', 'slot': 'Sanctum Relic', 'identity_kind': 'reviewed_utility', 'unique_id': 10014, 'base': 'Incense Relic', 'witness': 'reviewed', 'source': 'https://vaal.tools/uniques/the_last_flame/', 'source_sha256': 'e5dfa4b7f761fdc4ba8a3e69d07671e01c8379ec5b2ebcf66cc0688662a27474', 'source_sha256_scope': '1.0.1 uniques bundle', 'vaal_source': 'https://vaal.tools/uniques/the_last_flame/', 'vaal_icon': 'https://vaal.tools/icons/215533c5ba090924.webp', 'vaal_pixels_sha256': '8e216717c1e482f81b77d4ed95a2913d485b4058a443d80442b0fd94f0404945', 'alpha_sha256': '4aefad291f2757a4cb8b022b8ed1dc43ff4d95ad7653fddd7d1449c980e991ac', 'art': {'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Relics/RelicUnique4x1.webp', 'source': 'https://poe2db.tw/us/The_Last_Flame', 'version': '1.0.1', 'width': 312, 'height': 80, 'pixels_sha256': '1f2cc6a6cf63debbb8df2b271cefe1ad83d66ad6b40f8c465e5422c016ee9518', 'historical_source': None}}, 'unique:the-peacemaker-s-draught:regular': {'name': "The Peacemaker's Draught", 'slot': 'Sanctum Relic', 'identity_kind': 'reviewed_utility', 'unique_id': 10015, 'base': 'Amphora Relic', 'witness': 'reviewed', 'source': 'https://vaal.tools/uniques/the_peacemaker_s_draught/', 'source_sha256': 'e5dfa4b7f761fdc4ba8a3e69d07671e01c8379ec5b2ebcf66cc0688662a27474', 'source_sha256_scope': '1.0.1 uniques bundle', 'vaal_source': 'https://vaal.tools/uniques/the_peacemaker_s_draught/', 'vaal_icon': 'https://vaal.tools/icons/bbde5137db03ff23.webp', 'vaal_pixels_sha256': 'f2240840ce299dcd47365464749dc781926fed09f2a7f7202f3daaa0fde89bb9', 'alpha_sha256': 'c09c6085b19bfba02520f0f1bac39720b196bac8bb18d179c80e0c0533e7907d', 'art': {'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Relics/RelicUnique1x3.webp', 'source': 'https://poe2db.tw/us/The_Peacemakers_Draught', 'version': '1.0.1', 'width': 80, 'height': 236, 'pixels_sha256': '79c04cbee0c95a35a569f8ac2975db5f12940f27073c2c9b54c5e7af7f7ba55c', 'historical_source': None}}, 'unique:dreamer-s-benediction:regular': {'name': "Dreamer's Benediction", 'slot': 'Gloves', 'identity_kind': 'named_reference', 'unique_id': 507, 'base': 'Spiral Wraps', 'witness': 'current_item_reference', 'source': 'https://vaal.tools/uniques/dreamer_s_benediction/', 'source_sha256': 'e5dfa4b7f761fdc4ba8a3e69d07671e01c8379ec5b2ebcf66cc0688662a27474', 'source_sha256_scope': '1.0.1 uniques bundle', 'vaal_source': 'https://vaal.tools/uniques/dreamer_s_benediction/', 'vaal_icon': 'https://vaal.tools/icons/02e77cdda7e128a2.webp', 'vaal_pixels_sha256': '6fd800c5f6d335d6a33830ae6575709768213ee797c744ca504e1ce507d553f7', 'alpha_sha256': '734c87813d538e20796fd0ddec7361eace03a9a83ddbab5fbf483fa296537a09', 'art': {'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/HandOfTheLords.webp', 'source': 'https://poe2db.tw/us/Dreamers_Benediction', 'version': '1.0.1', 'width': 212, 'height': 212, 'pixels_sha256': '31d0bf9ad60beb684f2519fc85ebac260fc6b92ad0b54b2826fdda045398974e', 'historical_source': None}}}

# Four exact 1.0.1 regular named art witnesses; never upgrade artwork.
CURRENT_REGULAR_101_STANDALONE_ART.update({'unique:goldshaper:regular': {'alpha_sha256': '1b6b110f5625ad55b4aee5bcdcabcabab343500b86fc0f9d07169143f8824f4f',
                               'art': {'height': 316,
                                       'historical_source': None,
                                       'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandMaces/Uniques/Goldshaper.webp',
                                       'pixels_sha256': '1c049e508aa91b89ee0362579defde3e7a774525fdb42b6cf4812eb4c27f4176',
                                       'source': 'https://poe2db.tw/us/Goldshaper',
                                       'version': '1.0.1',
                                       'width': 212},
                               'base': 'Construct Hammer',
                               'identity_kind': 'official_reenabled',
                               'image_sha256': '7b2301faa6d3732e3fa382f02829f9ceebc6b82ee41a26419bc088f29e759bdf',
                               'name': 'Goldshaper',
                               'nexus': 'https://exilenexus.com/poe2/uniques/goldshaper',
                               'official_anchor': 'Enabled the Unique Mace Goldshaper to drop.',
                               'official_source': 'https://pathofexile2.com/community/post/24252',
                               'slot': 'One Hand Mace',
                               'source_sha256': '40f6ba7d2641aa3199443fb2134c1f3b001051cb9851bf3885f0be54116a2bf1',
                               'unique_id': None,
                               'witness': None},
 'unique:rise-of-the-phoenix:regular': {'alpha_sha256': '0dde592153f74f06ad174a557134c9c33543968ca2b1d22b8077313facbc8a85',
                                        'art': {'height': 316,
                                                'historical_source': None,
                                                'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/RisenPhoenix.webp',
                                                'pixels_sha256': 'ac7a7d441a4b89a2093c4ef570e4eda22e9032ede7ae95921593ae07332599d2',
                                                'source': 'https://poe2db.tw/us/Rise_of_the_Phoenix',
                                                'version': '1.0.1',
                                                'width': 212},
                                        'base': 'Omen Crest Shield',
                                        'db_icon_metadata': 'Art/2DItems/Offhand/Shields/Uniques/RisenPhoenix',
                                        'identity_kind': 'retained_historical_current_reference',
                                        'image_sha256': '46829549ae3e998c9d9d035cdf3b9909f6f71d30400e6f5439700dbdce9b573a',
                                        'name': 'Rise of the Phoenix',
                                        'slot': 'Shield',
                                        'source_sha256': 'd0de1074eb1b3884111a6c4e2dd8d9f256b74aca2baa31947af8b62b00c83584',
                                        'unique_id': 132,
                                        'vaal_icon': 'https://vaal.tools/icons/e82a678cacb74877.webp',
                                        'vaal_page_sha256': '8b94efedb8c52c2ca8fd32a3b19f6dd51183fe1b48644975658cf8a013f58ec3',
                                        'vaal_pixels_sha256': '2fbdabbea484f6b0dafec68502d0c26d97fad5f6af9d3d7c5d0a9acfd794b5ee',
                                        'vaal_source': 'https://vaal.tools/uniques/rise_of_the_phoenix/'},
 'unique:sable-edge:regular': {'alpha_sha256': '641024005141fe6a30d7bd7a26cf04ee585bab1de20b52a30a2656d09db83b20',
                               'art': {'height': 420,
                                       'historical_source': None,
                                       'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/TwoHandSwords/Unique/ReachOfNight.webp',
                                       'pixels_sha256': 'b33b671aea5420fd73d606eb6dd9da7b68cc61e1469fe18330530d40a24b0f56',
                                       'source': 'https://poe2db.tw/us/Sable_Edge',
                                       'version': '1.0.1',
                                       'width': 212},
                               'base': 'Covetous Blade',
                               'identity_kind': 'native_weapon_profile',
                               'image_sha256': '10503f353a2b1921715a75bef197dbdef07bbabe80ffba567adb2fb347160ba5',
                               'name': 'Sable Edge',
                               'slot': 'Two Hand Sword',
                               'source_sha256': '1b7033967372964ea31f979e38c1593926787fc0c26f0e6a4aa39c13baa26625',
                               'unique_id': 455,
                               'vaal_icon': 'https://vaal.tools/icons/e9f06e5ad394125e.webp',
                               'vaal_page_sha256': '0142736a06a61c9becba9e972eb07b5519a9c996ed0163d04fd7becbbf594f06',
                               'vaal_pixels_sha256': 'e2f40d1b34eada8e156d774ee4e6b473ec79252e4b4b5bd3794d1ba5a7578c13',
                               'vaal_source': 'https://vaal.tools/uniques/sable_edge/',
                               'witness': 'current_projected_tooltip'},
 'unique:viper-s-pledge:regular': {'alpha_sha256': 'b00cd925b92aa21760918cb550af611aeaa102b3a57ebf28aa8c3053a43fba7d',
                                   'art': {'height': 316,
                                           'historical_source': None,
                                           'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Daggers/Uniques/TheRiver.webp',
                                           'pixels_sha256': '5d08cc4333457190c76efc74cdd840a450f716c369f1db0495c3a573085d4877',
                                           'source': 'https://poe2db.tw/us/Vipers_Pledge',
                                           'version': '1.0.1',
                                           'width': 108},
                                   'base': 'Bloodletting Dagger',
                                   'identity_kind': 'native_weapon_profile',
                                   'image_sha256': '434cd53ef54ee55e903aff2ebe9fde1b91adefcdebb82f95ab6e8718a1ddf6c7',
                                   'name': "Viper's Pledge",
                                   'slot': 'Dagger',
                                   'source_sha256': 'db2fd521f9e7c42c7e0f1aea03f85c8f1c027465318a8575a17fc1c9b3e80b0a',
                                   'unique_id': 472,
                                   'vaal_icon': 'https://vaal.tools/icons/f2f98a778de80b2d.webp',
                                   'vaal_page_sha256': '3c7f41118b810a5cfaa85784fa53129c7196dfa8e6d724d08019e54c86f227dd',
                                   'vaal_pixels_sha256': '00c9be5862a4abc63f07f2cc9399abd3f5d1d40d96d289aa5c707f861844df63',
                                   'vaal_source': 'https://vaal.tools/uniques/viper_s_pledge/',
                                   'witness': 'current_weapon_tooltip'}})

# Exact current named Diamond icon; retain existing archive identity without claiming historical artwork.
CURRENT_REGULAR_101_STANDALONE_ART['unique:prism-of-belief:regular'] = {'name': 'Prism of Belief', 'slot': 'Jewel', 'identity_kind': 'retained_current_accessory', 'unique_id': 265, 'base': 'Diamond', 'witness': 'current_accessory_base', 'source': 'https://vaal.tools/uniques/prism_of_belief/', 'source_sha256': 'e5dfa4b7f761fdc4ba8a3e69d07671e01c8379ec5b2ebcf66cc0688662a27474', 'source_sha256_scope': '1.0.1 uniques bundle', 'vaal_source': 'https://vaal.tools/uniques/prism_of_belief/', 'vaal_icon': 'https://vaal.tools/icons/6800138dde041b82.webp', 'vaal_pixels_sha256': '45d51d0f15c836d18608a21ba6f061af4b946a51457d929bcc5dad1a30ac72ae', 'alpha_sha256': '6d00ccf4b00733c609c810be3c839dacd05f50d1d2e2efb64c0d4f737df57313', 'retained_history': {'archive_name': 'Prism of Belief', 'build': '0.5.5.5', 'corroboration': 'https://pathofmuffins.com/uniques/prism-of-belief', 'origin': 'https://exiledb.com/uniques/prism-of-belief', 'status': 'historical', 'version': '0.5.5'}, 'art': {'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Jewels/Uniques/PrismOfBelief.webp', 'source': 'https://poe2db.tw/us/Prism_of_Belief', 'version': '1.0.1', 'width': 108, 'height': 108, 'pixels_sha256': '6dcaea0a08e10810631f9addbfa3559166b1c970eba492b290f803107666edd0', 'historical_source': None}}

# Presentation-only additions: keep artwork out of the exact native predecessor proofs.
LATE_NAMED_CARD_ART = frozenset((
    'unique:gatecrasher:regular', 'unique:zalatl-s-ire:regular',
    'unique:ancestral-commander:regular',
    'unique:conqueror-s-demand:regular',
    'unique:grasp-of-undeath:regular',
    'unique:seske-s-spoon:regular',
    'unique:kalandra-s-touch:regular',
    'unique:megalomaniac:regular',
    'unique:penance:regular',

    'unique:eshtera-s-path:regular',
    'unique:safrin-s-resolve:regular',
    'unique:zaida-s-longevity:regular',

    'unique:blue-tongue:regular',
    'unique:ervig-s-ruin:regular',

    'unique:seven-league-step:regular',
    'unique:the-honoured-dead:regular',
    'unique:stalwart-ode:regular',
    'unique:hinekora-s-will:regular',
)) | frozenset(CURRENT_REGULAR_101_STANDALONE_ART)

# Exact body-image + 1.0 PoE2DB history, cross-checked against the named GGG announcement.
# The current named PoE2DB cards show these exact standalone Ring images.
# Their matching source-file PNGs were independently decoded from the pinned
# 1.0.0.4 data commit 70f3cab9de23ffec9f1f514741074f02380405ab. WebP and
# PNG pixel digests are different, but dimensions and full alpha channels agree.
# This verifies current artwork evidence, not the first appearance of artwork.
# The exact named PoE2DB card icons match the independently decoded icons
# on the same named, current 1.0.0c Vaal cards (dimensions and each alpha pixel).
# Each data row pins both decoded RGBA hashes. Vaal is evidence, never an embed host.
# Artwork provenance does not imply first art appearance or item obtainability.
CURRENT_DUAL_SOURCE_ART = {
    'unique:ancestral-commander:regular': ('Ancestral Commander', 'Ancestral Arbalest', 'Ancestral_Arbalest', 'ancestral_arbalest', 'Piercing Crossbow', 'Crossbow', 'current_projected_tooltip', 476, 'https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Crossbows/Uniques/IronCommander.webp', 212, 420, '5fcf801e086b789fcd259499dcea4cdab22a83a52c907a40d04e4ce49b51902f', 'https://vaal.tools/icons/365e0d8e78fe9a6b.webp', 'bff4c445a01196385792078e820dba6f65994ae6b4dc239dcca8c52dee610848'),
    'unique:conqueror-s-demand:regular': ("Conqueror's Demand", "Pale Sovereign's Demand", 'Pale_Sovereigns_Demand', 'pale_sovereign_s_demand', 'Diamond', 'Jewel', 'current_projected_tooltip', 460, 'https://cdn.poe2db.tw/image/Art/2DItems/Jewels/Uniques/ConquerorsDemand.webp', 108, 108, 'c1d18c33856ca9c23a4d575c8b741798fc0c99404fdd2b040c8cb39c07086eb7', 'https://vaal.tools/icons/92ca9af2dd0268ca.webp', '678b833c1879e518525db2a039e8004dd52ba1cd539b71d0c6fca77b92333b0f'),
    'unique:grasp-of-undeath:regular': ('Grasp of Undeath', 'Grasp of Undeath', 'Grasp_of_Undeath', 'grasp_of_undeath', 'Galvanic Wand', 'Wand', 'current_weapon_tooltip', 503, 'https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Wands/Uniques/RodOfEnervation.webp', 108, 316, 'aab6e0de78dbf19ed0bbae534217c4f128f8861d6407c175550427002b2b73db', 'https://vaal.tools/icons/69593d176ec0bb92.webp', 'c3dadbf06886cbcf5580a944f1e9d8b04c031416cb0a44c08aa5d8870076b6ce'),
    'unique:seske-s-spoon:regular': ("Seske's Spoon", "Seske's Spoon", 'Seskes_Spoon', 'seske_s_spoon', 'Crone Knife', 'Dagger', 'current_weapon_tooltip', 513, 'https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Daggers/Uniques/Headscrambler.webp', 108, 316, '6524d994917ee9c320c0199edfc74475ad48e9929d624299390b16951308a190', 'https://vaal.tools/icons/8c4224969ac2253b.webp', 'ceec641047eeda8411d37f8a319c1bef6bd6bef92232821fcc81a7acd80a93ad'),
    'unique:kalandra-s-touch:regular': ("Kalandra's Touch", "Kalandra's Touch", 'Kalandras_Touch', 'kalandra_s_touch', 'Ring', 'Ring', 'current_named_ring_copies', 179, 'https://cdn.poe2db.tw/image/Art/2DItems/Rings/MirrorRing.webp', 84, 84, 'd69887512cf5543c3d60a3cfefa37a134fbbef108c841d1941994832e43dbbc5', 'https://vaal.tools/icons/7064e436e51e5d9f.webp', '695ee36e78f0aee608fbf3ed3e3ae44a759f900471cbd363a18b274dad8ff5ba'),
    'unique:megalomaniac:regular': ('Megalomaniac', 'Megalomaniac', 'Megalomaniac', 'megalomaniac', 'Diamond', 'Jewel', 'current_accessory_base', None, 'https://cdn.poe2db.tw/image/Art/2DItems/Jewels/DeliriumJewel.webp', 108, 108, 'ddbc130d37aff690b55ec79da10a8ee090673e444031f85c707c9714c2a38f7a', 'https://vaal.tools/icons/19a41353fb37e256.webp', '57d5920307c6ed02d8f95b59dcc63702adfa16d17e61adf953c0cf239395ff78'),
    'unique:penance:regular': ('Penance', 'Penance', 'Penance', 'penance', 'Conscripted Instrument', 'Crossbow', 'current_projected_tooltip', 454, 'https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Crossbows/Uniques/VampiricCrossbow.webp', 212, 420, '758987c6ff7b15b148a5205eb0d9e6cd58843853a2dd4b7cc86c01c84f6c954f', 'https://vaal.tools/icons/18b64f4ac19c4884.webp', '71365e690a7c7b1c438b7baae71da9bb4fb061825ac1ac2b4fe44d36c5a60087'),
}
CURRENT_NAMED_RING_ART = {
    'unique:eshtera-s-path:regular': ("Eshtera's Path", 'Eshteras_Path', 'RimeveilSeal', 'afab4b7ccf8f295f4739b18bf0889692de01b4512a1cfa121146cdca33ac159a', '4fec7e8de64e32e472d96ce913d85f80877f1461ff55a1a6a9227fef721f1438', 'eshtera_s_path', 'Sapphire', 'cold'),
    'unique:safrin-s-resolve:regular': ("Safrin's Resolve", 'Safrins_Resolve', 'EmberheartSeal', 'fc457c73611fe806cce08fbe36ba854a76e1fdc0d2c2a44fb5c2646554fc5f3e', '33636e65742ed76da35fc4b2d6043cfe2eeb4664bf7701f020cb66dfab7a1bad', 'safrin_s_resolve', 'Ruby', 'fire'),
    'unique:zaida-s-longevity:regular': ("Zaida's Longevity", 'Zaidas_Longevity', 'StormforgedSeal', '813c24b4668039afbc743ac9f721624e51b001275a936af48bdaf0ba2dba92b6', 'b6462b64ca8df0405a6038540d30a925d437ef7d8abb920bc747e1c3ae7f3a78', 'zaida_s_longevity', 'Emerald', 'lightning'),
}
EXACT_ALIAS_ART_IDENTITY = {
    'unique:blue-tongue:regular': ('Blue Tongue', 'Bluetongue', 465, 'Shortsword'),
    'unique:ervig-s-ruin:regular': ("Ervig's Ruin", "Ervig's Cane", 461, 'Druidic Staff'),
}
DIRECT_1_0_UNIQUE_ART = {
    'unique:blue-tongue:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandSwords/Uniques/Bluetongue.webp', 'https://poe2db.tw/us/Bluetongue', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Blue%20Tongue'),
    'unique:ervig-s-ruin:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Staves/Uniques/ErvigsRuin.webp', 'https://poe2db.tw/us/Ervigs_Cane', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Ervig%27s%20Ruin'),

    'unique:seven-league-step:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/SevenLeagueStep.webp', 'https://poe2db.tw/us/Seven-League_Step', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Seven-League%20Step'),
    'unique:the-honoured-dead:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/DevotionHelm.webp', 'https://poe2db.tw/us/The_Honoured_Dead', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20The%20Honoured%20Dead'),
    'unique:stalwart-ode:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/Mageguard.webp', 'https://poe2db.tw/us/Stalwart_Ode', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Stalwart%20Ode'),
    'unique:hinekora-s-will:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Uniques/HinekorasFarsight.webp', 'https://poe2db.tw/us/Hinekoras_Will', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Hinekora%27s%20Will'),

    'unique:aegis-aurora:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/AegisAurora.webp', 'https://poe2db.tw/us/Aegis_Aurora', 'https://pathofexile2.com/community/post/683/comment/1831#:~:text=New%20Unique%20item%3A%20Aegis%20Aurora'),
    'unique:belmund-s-bandolier:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Belts/Uniques/BelmundsBandolier.webp', 'https://poe2db.tw/us/Belmunds_Bandolier', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Belmund%27s%20Bandolier'),
    'unique:belmund-s-bane:regular': ('https://cdn.poe2db.tw/image/1.0.0/Belmunds_Bane.webp', 'https://poe2db.tw/us/Belmunds_Bane', 'https://pathofexile2.com/community/post/683/comment/1831#:~:text=New%20Unique%20item%3A%20Belmund%27s%20Bane'),
    'unique:bonemeld:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Uniques/Bonemeld.webp', 'https://poe2db.tw/us/Bonemeld', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Bonemeld'),
    'unique:cradle-of-blood:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Flasks/Uniques/CradleOfBlood.webp', 'https://poe2db.tw/us/Cradle_of_Blood', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Cradle%20of%20Blood'),
    'unique:daresso-s-defiance:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/DaressosDefiance.webp', 'https://poe2db.tw/us/Daressos_Defiance', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Daresso%27s%20Defiance'),
    'unique:death-s-hand:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Scepters/Uniques/DeathsHand.webp', "https://poe2db.tw/us/Deaths_Hand", 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Death%27s%20Hand'),
    'unique:dreadroar:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Uniques/Dreadroar.webp', 'https://poe2db.tw/us/Dreadroar', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Dreadroar'),
    'unique:duskblight:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/Duskblight.webp', 'https://poe2db.tw/us/Duskblight', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Duskblight'),
    'unique:edge-of-confluence:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/TwoHandSwords/Unique/EdgeOfConfluence.webp', 'https://poe2db.tw/us/Edge_of_Confluence', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Edge%20of%20Confluence'),
    'unique:fellflight:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Uniques/Fellflight.webp', 'https://poe2db.tw/us/Fellflight', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Fellflight'),
    'unique:greentusk:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandSwords/Uniques/Greentusk.webp', 'https://poe2db.tw/us/Greentusk', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Greentusk'),
    'unique:makoto:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/TwoHandSwords/Unique/Makoto.webp', 'https://poe2db.tw/us/Makoto', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Makoto'),
    'unique:nighthowl:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Uniques/Nighthowl.webp', 'https://poe2db.tw/us/Nighthowl', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Nighthowl'),
    'unique:reins-of-the-lord:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Uniques/ReinsOfTheLord.webp', 'https://poe2db.tw/us/Reins_of_the_Lord', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Reins%20of%20the%20Lord'),
    'unique:screamcatcher:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Staves/Uniques/Screamcatcher.webp', 'https://poe2db.tw/us/Screamcatcher', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Screamcatcher'),
    'unique:shattered-moon:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Wands/Uniques/ShatteredMoon.webp', 'https://poe2db.tw/us/Shattered_Moon', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Shattered%20Moon'),
    'unique:shiversting:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/TwoHandSwords/Unique/Shiversting.webp', 'https://poe2db.tw/us/Shiversting', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Shiversting'),
    'unique:solerai-s-radiance:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Belts/Uniques/SoleraisRadiance.webp', 'https://poe2db.tw/us/Solerais_Radiance', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Solerai%27s%20Radiance'),
    'unique:sorrowshroud:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/Sorrowshroud.webp', 'https://poe2db.tw/us/Sorrowshroud', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Sorrowshroud'),
    'unique:spinehail:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Uniques/Spinehail.webp', 'https://poe2db.tw/us/Spinehail', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Spinehail'),
    'unique:the-celestial-brace:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/TheCelestialBrace.webp', 'https://poe2db.tw/us/The_Celestial_Brace', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20The%20Celestial%20Brace'),
    'unique:the-flame-of-hope:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Bows/Uniques/TheFlameOfHope.webp', 'https://poe2db.tw/us/The_Flame_of_Hope', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20The%20Flame%20of%20Hope'),
    'unique:the-hallowed-monarch:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/TheHallowedMonarch.webp', 'https://poe2db.tw/us/The_Hallowed_Monarch', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20The%20Hallowed%20Monarch'),
    'unique:the-thaumic-draw:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Quivers/Uniques/TheThaumicDraw.webp', 'https://poe2db.tw/us/The_Thaumic_Draw', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20The%20Thaumic%20Draw'),
    'unique:torchoak-step:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/TorchoakStep.webp', 'https://poe2db.tw/us/Torchoak_Step', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Torchoak%20Step'),
    'unique:vile-communion:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Uniques/VileCommunion.webp', 'https://poe2db.tw/us/Vile_Communion', 'https://pathofexile2.com/community/post/683/comment/1831#:~:text=New%20Unique%20item%3A%20Vile%20Communion.%20%28previously%20Feast%20of%20Entropy%29'),
    'unique:ashcaller:regular': ('https://cdn.poe2db.tw/image/1.0.0/Ashwaker.webp', 'https://poe2db.tw/us/Ashcaller', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Ashcaller'),
    'unique:redbeak:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandSwords/Uniques/Redbeak.webp', 'https://poe2db.tw/us/Redbeak', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Redbeak'),
    'unique:siegebreaker:regular': ('https://cdn.poe2db.tw/image/art/2ditems/belts/uniques/siegebreaker.webp', 'https://poe2db.tw/us/Siegebreaker', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Siegebreaker'),
    'unique:winter-s-bite:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Daggers/Uniques/Nevermelt.webp', 'https://poe2db.tw/us/Winters_Bite', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Winter%27s%20Bite'),
}

# These separately reviewed exact GGG CDN PNGs are standalone announcement artwork, not previews or client data.
OFFICIAL_ANNOUNCEMENT_ICONS = {
    'unique:abyssus:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/Abyssus.png?key=LJxWdwgizvwpJix9XFPjug', 'https://poe2db.tw/us/Abyssus', '270d208ea5909b00cff509b09a04363b454f31a71d6b95511c212b3ab759c4e9'),
    'unique:ako-s-answer:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/AkosAnswer.png?key=rFy52vz6nq3x5mYdwTwI3Q', 'https://poe2db.tw/us/Akos_Answer', '99551b4ce100aec9a9b1c6762146f391547f901b95fb73ce80ca0b26e09fd4d3'),
    'unique:benevolence:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/Benevolence.png?key=lKCdPAvh5-zO6DwDGMRKzw', 'https://poe2db.tw/us/Benevolence', 'b9d5bd5eefb5cb1ef77b68469ba59d4318eb473367b8b4ab142f5bb31292d73c'),
    'unique:elysium:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/Elysium.png?key=j7NlC18R9guNOc1HIr_pYw', 'https://poe2db.tw/us/Elysium', '0e3a8f88ff0c3c2b1e881940818b89c45628ebbc421cf99c657a203438891e2d'),
    'unique:kaom-s-roots:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/KaomsRoots.png?key=gPb8rdF0t0SZLtfMzx5lvw&scale=1', 'https://poe2db.tw/us/Kaoms_Roots', 'd704f244a62722f3122710df2f813e7e603e03aad15e4657baef401cec6d1153'),
    'unique:oro-s-sacrifice:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/OrosSacrifice.png?key=X-r5jHXRnbKaV7zRkmFlMQ', 'https://poe2db.tw/us/Oros_Sacrifice', '550c560c8271b9ee8e3113bb3974eacb2ca7f43ad07558d8e7f72d16848af331'),
    'unique:riptide:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/Riptide.png?key=lZDVopeu9bEuX4RaSWFfBQ', 'https://poe2db.tw/us/Riptide', 'a1c18f64fc652c1aa961743aff4148784801e3ecf191ac66720cc528429e92c9'),
    'unique:the-leviathan:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/TheLeviathan.png?key=IooE_3tPT8xroL-czFf03Q', 'https://poe2db.tw/us/The_Leviathan', '8469d25bbece661202492eb8ef367364423bfb8adc783afaa7cffb9b663d6a99'),
    'unique:the-wanderer:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/TheWanderer.png?key=XwCEr3CCQSAtFJ8utVJBYg', 'https://poe2db.tw/us/The_Wanderer', '255bf0df13eaeecd8719b220617c97569c35407b9c52bb4292a73d49c359b166'),
    'unique:the-watcher-in-the-dark:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/TheWatcherintheDark.png?key=WeFKsc1hTPqPH4HxPqkKkA', 'https://poe2db.tw/us/The_Watcher_in_the_Dark', '1b996c72864907fa64750714f1356c6c31982b0b78249db2a91f5c6ad7c4ade7'),
    'unique:alpha-s-howl:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/AlphasHowl.png?key=BZdz8uSuv2cSLcx9Aljo6A&scale=1', 'https://poe2db.tw/us/Alphas_Howl', 'd8bd1ae046b24926d7d27d6985441ad07076fbe3ce546fff9ea1f376a9739b04'),
    'unique:blueflame-bracers:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/BlueflameBracers.png?key=QbbRWkFbLlrPCgDZh74Q7Q&scale=1', 'https://poe2db.tw/us/Blueflame_Bracers', '1b64e197173fe590e37a48a6e2551b00778ede8a282b0950a2e6ed15e5a7bff4'),
    'unique:redblade-banner:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/RedbladeBanner.png?key=-3h9PrnLefNY7X1IZLVc8w&scale=1', 'https://poe2db.tw/us/Redblade_Banner', 'e07e38a579136064a07773b6cd226d5b45769756899e1261f4a25c2ad583d173'),
    'unique:the-everlasting-gaze:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/TheEverlastingGaze.png?key=2yUJV6Zb4vu6HocWLW_liQ&scale=1', 'https://poe2db.tw/us/The_Everlasting_Gaze', '26f97a18b1dc439b557faeed6f55415474bbaa02fa78bf939cb1d06fc5550729'),
    'unique:the-fallen-formation:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/TheFallenFormation.png?key=uTBfVumpJjPKuU0CIPzL_w&scale=1', 'https://poe2db.tw/us/The_Fallen_Formation', '07d684ad9a6990783e50436503edfe6e0e3b58ceff1f57cb405262526f6ec129'),
}

# Exact named PoE2DB icons decoded against pinned 0.5.5 game-art witnesses.
HISTORICAL_PICTURE_WITNESSES = {
    'unique:dusk-vigil:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Staves/Uniques/DuskVigil.webp', 'https://poe2db.tw/us/Dusk_Vigil', 'b49382a7d6d741b9521ffc40e8600c8e7a0e964ea92e3a71da985e41aec7b57f', 'https://exiledb.com/uniques/dusk-vigil', 'Dusk Vigil'),
    'unique:original-sin:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Rings/Uniques/OriginalSin.webp', 'https://poe2db.tw/us/Original_Sin', 'e2e6a00ab0a603807efbe8b9794cf69dd35e5cefcb4cbf1cf5f604331a6b639d', 'https://exiledb.com/uniques/original-sin', 'Original Sin'),
    'unique:sunsplinter:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Shields/Uniques/Sunsplinter.webp', 'https://poe2db.tw/us/Sunsplinter', '278b2b12b8063ac77300f651dd52641bc2d4ff2344cc0be6294c07c16d1efead', 'https://exiledb.com/uniques/sunsplinter', 'Sunsplinter'),
    'unique:icefang-s-orbit:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Rings/Uniques/IcefangOrbit.webp', 'https://poe2db.tw/us/Icefang_Orbit', 'dc1dfe3f324c4336d4bc489523e66d1fa54434d2fd63c5b9d81dc546b17a9ccb', 'https://exiledb.com/uniques/icefang-orbit', 'Icefang Orbit'),
    'unique:forbidden-gaze:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/ForbiddenGaze.webp', 'https://poe2db.tw/us/Forbidden_Gaze', '109ffaa292643062008584884401505d21e89de2a7220755d92b62f4d62020b5', 'https://exiledb.com/uniques/forbidden-gaze', 'Forbidden Gaze'),
    'unique:against-the-darkness:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Jewels/SanctumJewel.webp', 'https://poe2db.tw/us/Against_the_Darkness', '7ed6cd42b7534a13efc428d079fa3b3d53f27d713de65870feb49145c45a3956', 'https://exiledb.com/uniques/against-the-darkness', 'Against the Darkness'),
    'unique:byrnabas:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Belts/Uniques/Byrnabas.webp', 'https://poe2db.tw/us/Byrnabas', 'b27eabb31bb876fed9b387a97235a18c68c69ba15385960a457c0e085095224c', 'https://exiledb.com/uniques/brynabas', 'Brynabas'),
    'unique:controlled-metamorphosis:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Jewels/BreachJewel.webp', 'https://poe2db.tw/us/Controlled_Metamorphosis', '994d88d5a97fb57f7ba37cd14d57ea40eabbd70551d81903c6077020cf3e3862', 'https://exiledb.com/uniques/controlled-metamorphosis', 'Controlled Metamorphosis'),
    'unique:from-nothing:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Jewels/RitualJewel.webp', 'https://poe2db.tw/us/From_Nothing', 'f97d42c595eb95aa30aa294da8e1f7aa8b9c6e2d50cd512ce6e778a2ce3ef1f5', 'https://exiledb.com/uniques/from-nothing', 'From Nothing'),
    'unique:heroic-tragedy:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Jewels/ExpeditionJewel.webp', 'https://poe2db.tw/us/Heroic_Tragedy', '629d7c2278dec8bc8c387f3615b9758f02c22e5dbc2574baa5e77ec33828384d', 'https://exiledb.com/uniques/heroic-tragedy', 'Heroic Tragedy'),
    'unique:marohi-erqi:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/TwoHandMaces/Uniques/MarohiErqi.webp', 'https://poe2db.tw/us/Marohi_Erqi', 'b0651861039a31321026aa019f253ebf2c06a3ca4aaffa0bbdd18de84178cd78', 'https://exiledb.com/uniques/marohi-erqi', 'Marohi Erqi'),
    'unique:molten-tenet:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Belts/Uniques/Infernoclasp.webp', 'https://poe2db.tw/us/Infernoclasp', 'dbad7041a0f3a78165461cc1ddd5a39c9a8e4582ab5d0fc577f144e79eb4b88d', 'https://exiledb.com/uniques/infernoclasp', 'Infernoclasp'),
    'unique:pledge-of-absolution:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/AerisvanesWings.webp', 'https://poe2db.tw/us/Aerisvanes_Wings', 'df3f124b360b1325305827753c62f357dd7409526addf5dbfdff98602622e34f', 'https://exiledb.com/uniques/aerisvanes-wings', "Aerisvane's Wings"),
    'unique:skysliver:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandSpears/Skysliver.webp', 'https://poe2db.tw/us/Skysliver', '80deace0c5e4489e395436371ef776b254c5ed84104eefd5f9de3bbeb9b5a6a3', 'https://exiledb.com/uniques/skysliver', 'Skysliver'),
    'unique:the-adorned:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Jewels/TrialmasterJewel.webp', 'https://poe2db.tw/us/The_Adorned', '7a43480bd4ed92d24166266b1cdf056d0d040e0673c5bf69c8aa44b77466eff5', 'https://exiledb.com/uniques/the-adorned', 'The Adorned'),
    'unique:the-biting-gale:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/Kingsguard.webp', 'https://poe2db.tw/us/Kingsguard', '1fe17414f79e190b3d6a8ddc6c612bf1fa23aff62b6e9ed01d98f9db93dba801', 'https://exiledb.com/uniques/kingsguard', 'Kingsguard'),
    'unique:the-raven-s-flock:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/Staves/Uniques/RoostOfTheRavenKing.webp', 'https://poe2db.tw/us/The_Ravens_Flock', 'e0ec0ccacd302ce881afcf606222a460f32d2e257c554c2492f54210caa40466', 'https://exiledb.com/uniques/the-ravens-flock', "The Raven's Flock"),
    'unique:vow-of-noama:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/TheDancingMirage.webp', 'https://poe2db.tw/us/The_Dancing_Mirage', '9063d1d752209f066d82a933000e04589bfd9303b5016e13ccd35112ff8bacd8', 'https://exiledb.com/uniques/the-dancing-mirage', 'The Dancing Mirage'),
}

# Named 1.0 teaser cutouts; approved host matches the credited teaser-derived cutout bytes.
TEASER_ICON_WITNESSES = {
    'unique:nightwalker:regular': ('https://cdn.poe2db.tw/image/1.0.0/Nightwalker.webp', 'https://poe2db.tw/us/Nightwalker', '6d9bea14e44d7215cbee9bd7cf10e9f2bf34cf3662fa9f89f0866325ec3af6a2', 'https://www.youtube.com/watch?v=EbDVFY13mvw&t=23s', 'https://vaal.tools/uniques/nightwalker/'),
    'unique:fidelio:regular': ('https://cdn.poe2db.tw/image/1.0.0/Fidelio.webp', 'https://poe2db.tw/us/Fidelio', '41ebc87252b0eeb1ec7e825673739df5945a12f895542f9e0d33ccd958554532', 'https://www.youtube.com/watch?v=EbDVFY13mvw&t=60s', 'https://vaal.tools/uniques/fidelio/'),
}

# Named 1.0 showcase artwork from the artwork-bearing exact item tab.
SHOWCASE_ICON_WITNESSES = {
    'unique:hiltless:regular': ('https://cdn.poe2db.tw/image/1.0.0/Hiltless.webp', 'https://poe2db.tw/Hiltless#Deferred', '042615f08f924b7ce4b867b48cf2d401d5865df9635b00ab34db65ade090e6e6', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Hiltless'),
}

def exact_unique_art(doc, mappings, ledger_artwork=None):
    """Validate reviewed catalogue-only icon records, never ledger or availability evidence."""
    require(type(mappings) is dict, 'Invalid Unique artwork mapping')
    seen_addresses, seen_digests = set(), set()
    expected = {'image','source','version','pixels_sha256','width','height','historical_source'}
    normal = lambda t: re.sub(r'[^a-z0-9]', '', t.casefold())
    for key, art in mappings.items():
        require(key!='unique:the-sands-of-time:regular', 'Official Sands of Time armour has no exact armour artwork')
        r=doc['items'].get(key)
        require(r is not None and r['kind']=='unique' and r['variant']=='regular',
                'Unique artwork requires exact regular item ID: '+key)
        require(type(art) is dict, 'Invalid Unique artwork shape: '+key)
        official=art.get('edition')=='announcement'
        archive_picture=art.get('edition')=='historical'
        teaser_picture=art.get('edition')=='teaser'
        showcase_picture=art.get('edition')=='showcase'
        archive_name=art.get('historical_name',r['name']) if archive_picture else r['name']
        extras={'edition','announcement_source'} if showcase_picture else {'edition','teaser_source','cutout_source'} if teaser_picture else {'edition'} if official else ({'edition','historical_name'} if archive_picture and archive_name!=r['name']
                                            else {'edition'} if archive_picture else set())
        require(set(art)==expected|extras, 'Invalid Unique artwork fields: '+key)
        img, src=map(urlsplit,(art['image'],art['source']))
        direct=DIRECT_1_0_UNIQUE_ART.get(key)
        direct_match=bool(direct and direct[:2]==(art['image'],art['source']))
        if official:
            require((art['image'],art['source'],art['pixels_sha256'])==OFFICIAL_ANNOUNCEMENT_ICONS.get(key),
                    'Official artwork is not pinned to this exact named item: '+key)
        elif showcase_picture:
            require((art['image'],art['source'],art['pixels_sha256'],art['announcement_source'])
                    ==SHOWCASE_ICON_WITNESSES.get(key), 'Unpinned 1.0 showcase artwork: '+key)
        elif teaser_picture:
            require((art['image'],art['source'],art['pixels_sha256'],art['teaser_source'],art['cutout_source'])
                    ==TEASER_ICON_WITNESSES.get(key), 'Unpinned 1.0 teaser artwork: '+key)
        elif archive_picture:
            require((art['image'],art['source'],art['pixels_sha256'],art['historical_source'],archive_name)
                    ==HISTORICAL_PICTURE_WITNESSES.get(key), 'Unpinned historical named artwork: '+key)
        else:
            require(img.scheme=='https' and img.netloc=='cdn.poe2db.tw' and not img.query and not img.fragment
                    and (key in CURRENT_REGULAR_101_STANDALONE_ART or key in CURRENT_DUAL_SOURCE_ART or direct_match or re.fullmatch(r'/image/Art/2DItems/(?:[A-Za-z0-9_]+/)*Uniques/(?:[A-Za-z0-9_]|%20)+\.(?:webp|png)',img.path,re.I)),
                    'Not standalone PoE2DB Unique artwork: '+key)
        source_name='Splinter of Lorrata' if key=='unique:the-splinter-of-lorrata:regular' else r['name']
        dual_art=CURRENT_DUAL_SOURCE_ART.get(key)
        current_101_art=CURRENT_101_DUAL_SOURCE_ART.get(key)
        regular101_art=CURRENT_REGULAR_101_STANDALONE_ART.get(key)
        if regular101_art:
            history=r.get('identity_evidence')
            rise_current=(key=='unique:rise-of-the-phoenix:regular'
                and regular101_art['identity_kind']=='retained_historical_current_reference'
                and history=={'archive_name':'Rise of the Phoenix','build':'0.5.5.5',
                    'corroboration':'https://pathofmuffins.com/uniques/rise-of-the-phoenix',
                    'origin':'https://exiledb.com/uniques/rise-of-the-phoenix',
                    'status':'historical','version':'0.5.5'}
                and r['change_evidence']=='no_documented_change')
            prism_current=(key=='unique:prism-of-belief:regular'
                and regular101_art['identity_kind']=='retained_current_accessory'
                and history==regular101_art['retained_history']
                and r['change_evidence']=='no_documented_change')
            require(r['name']==regular101_art['name'] and r['slot'] in (regular101_art['slot'],'Unverified slot')
                    and (not history or rise_current or prism_current) and art==regular101_art['art'],
                    'Wrong exact current regular named art: '+key)
        if current_101_art:
            require(r['name']==current_101_art['name'] and r['slot'] in (current_101_art['slot'],'Unverified slot')
                    and not r.get('identity_evidence') and r.get('item_card_reference')==art['source']
                    and art==current_101_art['art'], 'Wrong exact 1.0.1 named artwork: '+key)
        if dual_art:
            name,alias,db,vaal,base,slot,witness,raw,url,width,height,sha,vaal_icon,vaal_sha=dual_art
            require(r['name']==name and r.get('aliases',[])==([alias] if alias!=name else [])
                    and r['slot'] in (slot,'Unverified slot')
                    and art=={'image':url,'source':'https://poe2db.tw/us/'+db,'version':'1.0.0',
                              'width':width,'height':height,'pixels_sha256':sha,'historical_source':None},
                    'Wrong independently corroborated current named art: '+key)
            source_name=alias
        exact_alias=EXACT_ALIAS_ART_IDENTITY.get(key)
        if exact_alias:
            name,alias,item_id,base=exact_alias
            ref=r.get('current_item_reference',{})
            require(direct_match and r['name']==name and r.get('aliases')==[alias]
                    and (ref.get('vaal_name'),ref.get('item_id'),ref.get('base'))==(alias,item_id,base)
                    and ref.get('item_url')=='https://vaal.tools/uniques/'+alias.lower().replace("'",'_').replace(' ','_')+'/',
                    'Exact alias artwork identity changed: '+key)
            source_name=alias
        if not showcase_picture:
            require(src.scheme=='https' and src.netloc=='poe2db.tw' and not src.query and not src.fragment
                    and re.fullmatch(r'/us/[^/]+',src.path)
                    and (archive_picture or normal(unquote(src.path[4:]))==normal(source_name)), 'Wrong exact art source: '+key)
        require(re.fullmatch(r'[a-f0-9]{64}',art['pixels_sha256'])
                and all(type(art[k]) is int and 16<=art[k]<=512 for k in ('width','height')),
                'Invalid decoded artwork metadata: '+key)
        hist=r.get('identity_evidence')
        ring_art=CURRENT_NAMED_RING_ART.get(key)
        if current_101_art or regular101_art:
            require((not hist or (regular101_art and (rise_current or prism_current))) and art['version']=='1.0.1',
                    'Wrong current named artwork version: '+key)
        elif dual_art:
            if hist:
                require(hist['status']=='historical' and hist['archive_name']==r['name'] and hist['version']=='0.5.5'
                        and hist['build']=='0.5.5.5' and r['change_evidence']=='no_documented_change',
                        'Current art cannot alter archived identity: '+key)
        elif ring_art:
            name,slug,file,webp_sha,png_sha,vaal,jewel,ancestor=ring_art
            require(not art.get('edition') and r['name']==name and r['slot']=='Ring'
                    and hist and hist['status']=='historical' and hist['archive_name']==name
                    and hist['version']=='0.5.5' and hist['build']=='0.5.5.5'
                    and r['change_evidence']=='no_documented_change'
                    and art=={'image':'https://cdn.poe2db.tw/image/Art/2DItems/Rings/Uniques/'+file+'.webp',
                              'source':'https://poe2db.tw/us/'+slug,'version':'1.0.0',
                              'width':108,'height':108,'pixels_sha256':webp_sha,'historical_source':None},
                    'Wrong current named Ring artwork witness: '+key)
        elif archive_picture:
            require(art['version']=='0.5.5' and (not hist or
                    (art['historical_source']==hist['origin'] and archive_name==hist['archive_name'])),
                    'Historical image cannot assert another identity or version: '+key)
        else:
            require(art['version']==('0.5.5' if hist and not official else '1.0.0')
                    and art['historical_source']==(hist['corroboration'] if hist and not official else None),
                    'Artwork does not match its evidence version: '+key)
        if (official or teaser_picture or showcase_picture) and not hist:
            ann=doc['sources'].get(r.get('change_source'),{})
            require(ann.get('passage')==f"GGG lists {r['name']} as a new Unique item in 1.0."
                    and (not showcase_picture or art['announcement_source']==ann.get('url')),
                    'Missing GGG named 1.0 announcement: '+key)
        if not dual_art and not current_101_art and not regular101_art and not hist and not official and not archive_picture and not teaser_picture and not showcase_picture:
            exact_provenance = {'source':'poe2db','card':art['source'],'patch':'1.0.0'}
            refs = [(ledger_artwork or {}).get(id_, ()) for id_ in r.get('ledger_ids', ())]
            ann=doc['sources'].get(r.get('change_source'),{})
            named_amendment=((key in ('unique:aegis-aurora:regular','unique:belmund-s-bane:regular') or bool(exact_alias))
                             and ann.get('passage')=='GGG announced this Unique in 1.0. The patch note does not give its item stats or where to get it.')
            named_announcement=(direct_match and ann.get('url')==direct[2] and
                                (named_amendment or ann.get('passage')==f"GGG lists {r['name']} as a new Unique item in 1.0."))
            require(named_announcement or any(len(mapped)==4 and mapped[0]==art['image'] and mapped[3]==exact_provenance
                        for mapped in refs), 'Missing reviewed 1.0 art witness: '+key)
        require(img.path.casefold() not in seen_addresses and art['pixels_sha256'] not in seen_digests,
                'Ambiguous shared Unique artwork: '+key)
        seen_addresses.add(img.path.casefold()); seen_digests.add(art['pixels_sha256'])
    return mappings

# Three exact GGG announcement artwork pins; never allow the domain or path generically.
GGG_OFFICIAL_NONUNIQUE_ART = {'currency:bloodvial-of-eldra:regular': {'image': 'https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/BloodvialofEldra.png?key=lQk5LLiQVc7vFDJYyy7Beg', 'source': 'https://poe2db.tw/us/Bloodvial_of_Eldra', 'version': '1.0.0', 'width': 47, 'height': 47, 'shared_with': []}, 'currency:bloodvial-of-komaki:regular': {'image': 'https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/BloodvialofKomaki.png?key=KVehPC653iBkuczXCh624g', 'source': 'https://poe2db.tw/us/Bloodvial_of_Komaki', 'version': '1.0.0', 'width': 47, 'height': 47, 'shared_with': []}, 'currency:bloodvial-of-rithva:regular': {'image': 'https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/BloodvialofRithva.png?key=-rMKHGBYC0QOqxZw1IWC2A', 'source': 'https://poe2db.tw/us/Bloodvial_of_Rithva', 'version': '1.0.0', 'width': 47, 'height': 47, 'shared_with': []}}

# These version-bound currency icon mappings are a separate credited announcement cohort.
GGG_CURRENCY_ANNOUNCEMENT_ART = {'currency:crimson-iron:regular': {'image': 'https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/CrimsonIron.png?key=XN9j0pw1ATE-sYxPLA9izg&scale=1', 'source': 'https://poe2db.tw/us/Crimson_Iron', 'version': '1.0.0', 'width': 47, 'height': 47, 'shared_with': [], 'edition': 'announcement', 'announcement_source': 'https://pathofexile2.com/news/1420#new-items'}, 'currency:scarlet-hide:regular': {'image': 'https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/ScarletHide.png?key=cfvoV6n4KgC7zSJhCkfjzQ&scale=1', 'source': 'https://poe2db.tw/us/Scarlet_Hide', 'version': '1.0.0', 'width': 47, 'height': 47, 'shared_with': [], 'edition': 'announcement', 'announcement_source': 'https://pathofexile2.com/news/1420#new-items'}, 'currency:vermilion-gold:regular': {'image': 'https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/VermilionGold.png?key=wV9wgekK0nbfTSd2MY8yyQ&scale=1', 'source': 'https://poe2db.tw/us/Vermilion_Gold', 'version': '1.0.0', 'width': 47, 'height': 47, 'shared_with': [], 'edition': 'announcement', 'announcement_source': 'https://pathofexile2.com/news/1420#new-items'}}


NONUNIQUE_101_ART = {'base:enriched-bloodstone-amulet:regular': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Amulets/RogueExileAmulet2.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Enriched_Bloodstone_Amulet', 'version': '1.0.1', 'width': 108}, 'base:enriched-crimson-amulet:regular': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Amulets/RogueExileAmulet1.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Enriched_Crimson_Amulet', 'version': '1.0.1', 'width': 108}, 'crafting:bloodbound-essence:regular': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/Essence/BloodboundEssence.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Bloodbound_Essence', 'version': '1.0.1', 'width': 108}, 'crafting:essence-of-the-sanguar:regular': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/Essence/SanguarEssence.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Essence_of_the_Sanguar', 'version': '1.0.1', 'width': 108}, 'socketable:bat-idol:regular': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/IdolofBat.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Bat_Idol', 'version': '1.0.1', 'width': 108}}


CURRENT_SOCKETABLE_101_ART = {'socketable:adept-rune:regular': {'art': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/DexRune.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Adept_Rune', 'version': '1.0.1', 'width': 108}, 'currency_id': 1115, 'metadata': 'Metadata/Items/SoulCores/RuneDexterity', 'name': 'Adept Rune', 'predecessor_sha256': '1dd4190b65c79f6537bfaf1fac3cb19275979b6c91d57539f5ec811c8ed54a68', 'slot': 'Rune', 'source': 'https://vaal.tools/currency/adept_rune/', 'vaal_icon': 'https://vaal.tools/icons/9b8e145e6df6b4ec.webp', 'db_image_sha256': 'f2887304ca64b5be0e87bc96245275c1b604b79af73ea9ee5ea85ca0e15a0d0d', 'vaal_image_sha256': '9b8e145e6df6b4ecfa2064c1d9d5f8468d8820d929ec901b177994f543ea18c9', 'full_alpha_equal': True, 'source_version': '1.0.1', 'db_page_sha256': 'd5802df4bc713adbc5d6d5a0f39a81d1b1ed4ae90dc9d0219359cf8efb0d924a', 'vaal_page_sha256': '6608aa520047a81ac4efd70fa90f9cea104a4335ee93898bbb223698ed240f43'}, 'socketable:bear-idol:regular': {'art': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableBear.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Bear_Idol', 'version': '1.0.1', 'width': 108}, 'currency_id': 1201, 'metadata': 'Metadata/Items/SoulCores/TalismanBear', 'name': 'Bear Idol', 'predecessor_sha256': '96761eaa663d55cc399876b07af9045b87519ecfb83c2ac94e6044d80440ba1e', 'slot': 'Idol', 'source': 'https://vaal.tools/currency/bear_idol/', 'vaal_icon': 'https://vaal.tools/icons/c42d7f29784fc646.webp', 'db_image_sha256': 'd56e8b024cc47e38bb281184bf8a5895d38acf9f6b88d7a565ac7179f29ad27e', 'vaal_image_sha256': 'c42d7f29784fc646896f00a0816b494fea42d123974026efd6b97f27a55b5adf', 'full_alpha_equal': True, 'source_version': '1.0.1', 'db_page_sha256': 'ee1c75386f53a03bfff33992a944d0dd08d2e2a955756c7dbbefe3a984c26522', 'vaal_page_sha256': 'ed5da99dde25f5505b727424cff45d05425d8ed5997ac45a0c25582730b9d5a0'}, 'socketable:boar-idol:regular': {'art': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableBoar.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Boar_Idol', 'version': '1.0.1', 'width': 108}, 'currency_id': 1200, 'metadata': 'Metadata/Items/SoulCores/TalismanBoar', 'name': 'Boar Idol', 'predecessor_sha256': '1c09bdbfdd456db278d51163112b5a89f5dbe40d4bfa82a8b568a921981fa8c8', 'slot': 'Idol', 'source': 'https://vaal.tools/currency/boar_idol/', 'vaal_icon': 'https://vaal.tools/icons/6cc14f33f7eb41b4.webp', 'db_image_sha256': 'be3064fcbaabd005f2d7fee54e5080070a14416c48e60654fa0782ca9348bd09', 'vaal_image_sha256': '6cc14f33f7eb41b4888ee7fb2785642e739ca05bee0bb8aed39ce4887fdff582', 'full_alpha_equal': True, 'source_version': '1.0.1', 'db_page_sha256': '7840d91b55da884eb0598a22288566b46a031d0447d431adff6ec2610e1153b1', 'vaal_page_sha256': '371348b26f41a0d6cf8e15ae7a577cdc093b73ca0a65583ec103286f703f3cd5'}, 'socketable:cat-idol:regular': {'art': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableCat.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Cat_Idol', 'version': '1.0.1', 'width': 108}, 'currency_id': 1197, 'metadata': 'Metadata/Items/SoulCores/TalismanCat', 'name': 'Cat Idol', 'predecessor_sha256': '8fcea50c527f0e3d685d370bc0e583cfa7fd4171cf535438dc9f6f7ec69f97dc', 'slot': 'Idol', 'source': 'https://vaal.tools/currency/cat_idol/', 'vaal_icon': 'https://vaal.tools/icons/4ced9116b75b3340.webp', 'db_image_sha256': '6196273c423594e4db6e5fa4d076911f518eac76796aa2bcf5e56367bc8574ed', 'vaal_image_sha256': '4ced9116b75b33408a7ea6bcabb3bbe361e3547f39b1d7897f865b2b34b3d8be', 'full_alpha_equal': True, 'source_version': '1.0.1', 'db_page_sha256': '6402eff2047ecab9d925162cad6c1c1d35e780a31cc8d2965da545e0396e8768', 'vaal_page_sha256': '70ec849487e22a3705323e765f2ac8b8c8ed384e290bc57660b6b17c996337e3'}, 'socketable:hawk-idol:regular': {'art': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableHawk.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Hawk_Idol', 'version': '1.0.1', 'width': 108}, 'currency_id': 1223, 'metadata': 'Metadata/Items/SoulCores/IdolHawk', 'name': 'Hawk Idol', 'predecessor_sha256': '42ccaab3061202f481b2fd83eb8a7e87098c4b36f5760a531772b4d8afa4cb17', 'slot': 'Idol', 'source': 'https://vaal.tools/currency/hawk_idol/', 'vaal_icon': 'https://vaal.tools/icons/693a65aff74af43c.webp', 'db_image_sha256': '883672772399917d5327da34153a70382e56746dab60d67dcfd4969f3151d17b', 'vaal_image_sha256': '693a65aff74af43c84003dd284c508094a027c3ee02c3f775813b22192fbcab3', 'full_alpha_equal': True, 'source_version': '1.0.1', 'db_page_sha256': 'fa3472c97eb4bda5d11659d02be980d7873a822f8c41bfa622a9759e2a3b0dd9', 'vaal_page_sha256': '08a4a005f9c1bf0b69683e520324bbe725c006d3b39bbf121b950976fd93b3f8'}, 'socketable:idol-of-alira:regular': {'art': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/IdoloAlira.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Idol_of_Alira', 'version': '1.0.1', 'width': 108}, 'currency_id': 1216, 'metadata': 'Metadata/Items/SoulCores/IdolSpecial5', 'name': 'Idol of Alira', 'predecessor_sha256': '0575b117001e5c686ee2950a299b6df2181d3ea87a5fdd23a23138dfe1bfe39f', 'slot': 'Idol', 'source': 'https://vaal.tools/currency/idol_of_alira/', 'vaal_icon': 'https://vaal.tools/icons/6ec9b68874156c66.webp', 'db_image_sha256': '78eb0568e1af27a12733c43da5e5feb5defea2bb0f9d6a46dca5bf246dce1c70', 'vaal_image_sha256': '6ec9b68874156c66955e5b40d71149573a7c055c62a717b30d9a18010176133b', 'full_alpha_equal': True, 'source_version': '1.0.1', 'db_page_sha256': '8528cd0c012723c56cf61e813a0d71f39d30651df5b7536cda6dc3805d73e5c7', 'vaal_page_sha256': '2a9aa222f3b90b6cf6a388deba2fb4768bafa826dca283578d732217e3083d4b'}, 'socketable:idol-of-eeshta:regular': {'art': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableOwlSpecial.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Idol_of_Eeshta', 'version': '1.0.1', 'width': 108}, 'currency_id': 1208, 'metadata': 'Metadata/Items/SoulCores/TalismanSpecial4', 'name': 'Idol of Eeshta', 'predecessor_sha256': 'cc75af210446ac32c7f09a852a05c884eaaf92009cb311e641395cffb08c4f3d', 'slot': 'Idol', 'source': 'https://vaal.tools/currency/idol_of_eeshta/', 'vaal_icon': 'https://vaal.tools/icons/5687f1b54528e9ed.webp', 'db_image_sha256': 'a1b724d25216c889da0b701d4537e9372c93224aa5ee0ca2b1c3f42302871be6', 'vaal_image_sha256': '5687f1b54528e9eda9504198750976fc57f1157267d8da13defa101e0ded1af4', 'full_alpha_equal': True, 'source_version': '1.0.1', 'db_page_sha256': 'e5c1c1f21ae61b9817a1553e1fdcf3a4ee8629603e2e21a4837872c23999dec4', 'vaal_page_sha256': '7107814f870666e6602bea6d823f9a50a6906859c3a396609c4a48d13bdcf78d'}, 'socketable:idol-of-egrin:regular': {'art': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableCatSpecial.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Idol_of_Egrin', 'version': '1.0.1', 'width': 108}, 'currency_id': 1209, 'metadata': 'Metadata/Items/SoulCores/TalismanSpecial5', 'name': 'Idol of Egrin', 'predecessor_sha256': 'b716de81f7f6fa622c64f5bdd1ae66fe6c22472b4d123608a9942bce0f040d3f', 'slot': 'Idol', 'source': 'https://vaal.tools/currency/idol_of_egrin/', 'vaal_icon': 'https://vaal.tools/icons/fb1c20c494175c23.webp', 'db_image_sha256': '87cd7d59db6308953a5d62cf31a93aada312048cfb8fb1458ab1d02a7019fd93', 'vaal_image_sha256': 'fb1c20c494175c2375eb859793e24b2142e8ca76b60d9e648001390e6f7ef88d', 'full_alpha_equal': True, 'source_version': '1.0.1', 'db_page_sha256': '204fc6afe8a06e5070bd6662bcf00028e90b6c170f0e3ab2314093b151aeb6cc', 'vaal_page_sha256': '71d5eb1999eb0563e3ae8fdd8de5009aade00537c231d26937a507ccf752c3af'}, 'socketable:idol-of-eramir:regular': {'art': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/IdolofEramir.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Idol_of_Eramir', 'version': '1.0.1', 'width': 108}, 'currency_id': 1214, 'metadata': 'Metadata/Items/SoulCores/IdolSpecial3', 'name': 'Idol of Eramir', 'predecessor_sha256': '4529a01f24747959fde1d61a10c4383fe23bd44c4bad7be3d0c10978582d3d35', 'slot': 'Idol', 'source': 'https://vaal.tools/currency/idol_of_eramir/', 'vaal_icon': 'https://vaal.tools/icons/bde4bfc1b14c7138.webp', 'db_image_sha256': '2b1eeb94b8bd1b6ac785dbd116b0c2bbfb893750f8971c92c765bb76fc709dd7', 'vaal_image_sha256': 'bde4bfc1b14c71384c076370eda3746bc398eecb823e341b927719fc38b5805e', 'full_alpha_equal': True, 'source_version': '1.0.1', 'db_page_sha256': '67181a060900e1f692064589d441fddc23888ed1554b8b004649b02dc3218eee', 'vaal_page_sha256': '5bba518945f611cedea05ed97db3e29f36a83ca37e75f89a318c183f7d25a8d2'}, 'socketable:idol-of-greust:regular': {'art': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/IdolofGreust.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Idol_of_Greust', 'version': '1.0.1', 'width': 108}, 'currency_id': 1212, 'metadata': 'Metadata/Items/SoulCores/IdolSpecial1', 'name': 'Idol of Greust', 'predecessor_sha256': '5ecb3a318a6136fc378f9c7668a18fb502e2f8214cf817c0c1d50f218d91a4e7', 'slot': 'Idol', 'source': 'https://vaal.tools/currency/idol_of_greust/', 'vaal_icon': 'https://vaal.tools/icons/aab4fcb05ef8941d.webp', 'db_image_sha256': 'fff91a6464d07862c271bcf8ac49c9204c6eda3aa0199831811cab5471928377', 'vaal_image_sha256': 'aab4fcb05ef8941dc604d0d47ee5054358658148ce72d7a7464ed2c831c7fb96', 'full_alpha_equal': True, 'source_version': '1.0.1', 'db_page_sha256': '1b0830567b172442d679823b76e292f06a9f2e264a7337b28562cdca6fd83488', 'vaal_page_sha256': '580a0b52953151ad56571a0f33c549fe783e1a44d8ba9524f9a830fa2d1b7d75'}, 'socketable:idol-of-grold:regular': {'art': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableBearSpecial.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Idol_of_Grold', 'version': '1.0.1', 'width': 108}, 'currency_id': 1207, 'metadata': 'Metadata/Items/SoulCores/TalismanSpecial3', 'name': 'Idol of Grold', 'predecessor_sha256': '9f324f1f8e76d96248e9efaad6f70dac736d4c1853fe2a499e3340d7e3e7c1cf', 'slot': 'Idol', 'source': 'https://vaal.tools/currency/idol_of_grold/', 'vaal_icon': 'https://vaal.tools/icons/0a8e8fc6202bf78d.webp', 'db_image_sha256': '31bdf5afff1afbeb084b1c5a972641ab62fb329502a71d6cd9cd7c8736462e7e', 'vaal_image_sha256': '0a8e8fc6202bf78dc58ccc9e8066fc064982ebd47fc355f24c30cb8c0af5b226', 'full_alpha_equal': True, 'source_version': '1.0.1', 'db_page_sha256': 'a823d673bfad3985338cdae6392d43a4bc08c2ba5695dfff6218e7ee778e99a5', 'vaal_page_sha256': '79870a00fb23ca79be458356d577f86791ce08c2297a3e05ddf960c582edb2de'}, 'socketable:idol-of-kraityn:regular': {'art': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/IdoloKraityn.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Idol_of_Kraityn', 'version': '1.0.1', 'width': 108}, 'currency_id': 1217, 'metadata': 'Metadata/Items/SoulCores/IdolSpecial6', 'name': 'Idol of Kraityn', 'predecessor_sha256': 'b71d3babc257ac1fa2ba3996fc3d5146e2bbd9ce3d74ab17895ce9a2caf80a12', 'slot': 'Idol', 'source': 'https://vaal.tools/currency/idol_of_kraityn/', 'vaal_icon': 'https://vaal.tools/icons/7a7658de32ee4ebc.webp', 'db_image_sha256': '0cbb806f4f55f342e81299487287d13dd52b9601e41fa13a6b4c0f69e6466d93', 'vaal_image_sha256': '7a7658de32ee4ebcb1b5db7649865ec366e2842ac35c9f2306b4f365a9f46627', 'full_alpha_equal': True, 'source_version': '1.0.1', 'db_page_sha256': 'ca7e38c94f1d9b45244737f633a552799fd52494d8e0d1bd7c0b492a51d1183e', 'vaal_page_sha256': '63397170b13d1578b8820c90f7494b6e7ff0b1f6c7f8720d8ba95f1921afdc3c'}, 'socketable:idol-of-oak:regular': {'art': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/IdolofOak.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Idol_of_Oak', 'version': '1.0.1', 'width': 108}, 'currency_id': 1215, 'metadata': 'Metadata/Items/SoulCores/IdolSpecial4', 'name': 'Idol of Oak', 'predecessor_sha256': 'c9326b84d9909f8b3c49c885c2c943cf4c67fcccee6210707a6dba9c75c4e1bf', 'slot': 'Idol', 'source': 'https://vaal.tools/currency/idol_of_oak/', 'vaal_icon': 'https://vaal.tools/icons/eb8e72cb0b70e518.webp', 'db_image_sha256': 'f0baabebe78fc327ef42b914b7d21b093e7327d4a982c89e773fcf5a3ad94fb3', 'vaal_image_sha256': 'eb8e72cb0b70e5180df20458c78aa5045ae6dbd3c8a8dc42f23e4f627a2d24e4', 'full_alpha_equal': True, 'source_version': '1.0.1', 'db_page_sha256': '18981341e04030c45e903393bcb1e55f8e7e27d73117e5e8b0b0c0f9179b26bc', 'vaal_page_sha256': '74b770af26452a6c8784aca0c4c4dcc507bf72921ffe2d3899ac55280b2869e5'}, 'socketable:idol-of-ralakesh:regular': {'art': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableMonkeySpecial.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Idol_of_Ralakesh', 'version': '1.0.1', 'width': 108}, 'currency_id': 1211, 'metadata': 'Metadata/Items/SoulCores/TalismanSpecial7', 'name': 'Idol of Ralakesh', 'predecessor_sha256': 'd2378a95eb705351fd39b1908e2fe761a6c605588a6830c23b4bd2bc78e13e3a', 'slot': 'Idol', 'source': 'https://vaal.tools/currency/idol_of_ralakesh/', 'vaal_icon': 'https://vaal.tools/icons/46989d7600fa05a4.webp', 'db_image_sha256': '20d16501a8c3bc43aeca14b98284881b847602181a2b5586fe0123ff5319033a', 'vaal_image_sha256': '46989d7600fa05a44db2d3c295c153bb368480ff8486e045fbfe79f24929c952', 'full_alpha_equal': True, 'source_version': '1.0.1', 'db_page_sha256': '75f9012889777599e97c9488f57959c883d61ed8c50b93b20bc4ca5fba4ca248', 'vaal_page_sha256': '0513ae66156a05eb51c33b6ad3b0d786c5c105ab4a794ff3b2a2c248840fac15'}, 'socketable:idol-of-silk:regular': {'art': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/IdolofSilk.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Idol_of_Silk', 'version': '1.0.1', 'width': 108}, 'currency_id': 1218, 'metadata': 'Metadata/Items/SoulCores/IdolSpecial7', 'name': 'Idol of Silk', 'predecessor_sha256': '666de11cea8ff78b4ee0f0a060790b19200761bb2c5ade3e943f465469f969f4', 'slot': 'Idol', 'source': 'https://vaal.tools/currency/idol_of_silk/', 'vaal_icon': 'https://vaal.tools/icons/047264fdd8256abd.webp', 'db_image_sha256': 'e41e84d3a5f702c2cc92d1575bbc53856d150792984ebebc7c09fa56de37f519', 'vaal_image_sha256': '047264fdd8256abdf6503198d5efff60e57db794c758944d0da6620b180d96da', 'full_alpha_equal': True, 'source_version': '1.0.1', 'db_page_sha256': '64f19cec231c00d8fdc78ea3d8ee4d74de49162bc4b7237ef98b30b13d3cafd2', 'vaal_page_sha256': '2f56eac87d3b17601c07ad8da7107f8646db5a901153893e096575062571d9f1'}, 'socketable:idol-of-sirrius:regular': {'art': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableWolfSpecial.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Idol_of_Sirrius', 'version': '1.0.1', 'width': 108}, 'currency_id': 1205, 'metadata': 'Metadata/Items/SoulCores/TalismanSpecial1', 'name': 'Idol of Sirrius', 'predecessor_sha256': '794395c63e18263566dbf7f703bb70e3027f69a87c0bd618a7deddb714753d52', 'slot': 'Idol', 'source': 'https://vaal.tools/currency/idol_of_sirrius/', 'vaal_icon': 'https://vaal.tools/icons/93e629f2245faea0.webp', 'db_image_sha256': '7154c61c1f81b69c4d9b923c6dde2c1a4089f1f4f9956da4a8be529de59bdfa1', 'vaal_image_sha256': '93e629f2245faea0f8ba4681698dc97d4d49e5ded3d6b1b9447fd1144dcd3ca5', 'full_alpha_equal': True, 'source_version': '1.0.1', 'db_page_sha256': '482b7ebb9f0286b82d67a648f71373c4ae87a77b142fa3d7813905850acaa4b0', 'vaal_page_sha256': 'dff9d95ddeaa611d3923cbc34e784a0d5cf64c42b419ecf7b5331b0fa34ba2fe'}, 'socketable:idol-of-the-martyr:regular': {'art': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/RitualCorruptedIdol2.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Idol_of_the_Martyr', 'version': '1.0.1', 'width': 108}, 'currency_id': 1220, 'metadata': 'Metadata/Items/SoulCores/IdolCorrupted2', 'name': 'Idol of the Martyr', 'predecessor_sha256': '830d93cf133cd5e6986473e65010ce189510dc070b2ec8f2d77918e86bf01ed0', 'slot': 'Idol', 'source': 'https://vaal.tools/currency/idol_of_the_martyr/', 'vaal_icon': 'https://vaal.tools/icons/01b6a414c654948a.webp', 'db_image_sha256': '547e5fafe401a504a29b5e7d0e77ad1c440083a715616a09c9a4c6e98df15be8', 'vaal_image_sha256': '01b6a414c654948a1f7f34bcf723e66a0527fafd31aaaf28f479d1f3cc23886c', 'full_alpha_equal': True, 'source_version': '1.0.1', 'db_page_sha256': '89fb5130455633439fe5f12ee1206d423aa2356516c43576d7a4fee3736b83f8', 'vaal_page_sha256': '7557a550397219196970640ec56ab653998c8b906fb52cb2e55f7afff5326ccf'}, 'socketable:idol-of-the-pharisee:regular': {'art': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/RitualCorruptedIdol3.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Idol_of_the_Pharisee', 'version': '1.0.1', 'width': 108}, 'currency_id': 1221, 'metadata': 'Metadata/Items/SoulCores/IdolCorrupted3', 'name': 'Idol of the Pharisee', 'predecessor_sha256': 'd1f08c46f5e66cd19cb982a43967679816b688eaffb00de04a100ab26765e3d9', 'slot': 'Idol', 'source': 'https://vaal.tools/currency/idol_of_the_pharisee/', 'vaal_icon': 'https://vaal.tools/icons/bbfe36ecca99ca08.webp', 'db_image_sha256': '9b87be93e0e7faa074df82584d5d9733f1ee0e6dd3843efebf264e99d0b4a8bb', 'vaal_image_sha256': 'bbfe36ecca99ca08d68a05d841bcc1516b77c6211be7cd48569301d961b21c4d', 'full_alpha_equal': True, 'source_version': '1.0.1', 'db_page_sha256': '70315d7dcc6027c58f1a0df34927a91e9c9292a8c214b41f56a748a6dac0ae15', 'vaal_page_sha256': '950286ee78b4828c014176de46c6d2c295b92a310970b2d3826697da672ecee0'}, 'socketable:idol-of-the-sycophant:regular': {'art': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/RitualCorruptedIdol1.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Idol_of_the_Sycophant', 'version': '1.0.1', 'width': 108}, 'currency_id': 1219, 'metadata': 'Metadata/Items/SoulCores/IdolCorrupted1', 'name': 'Idol of the Sycophant', 'predecessor_sha256': '1ff72ff99e76dbd5af32820711f5f42e91b80fc96f7af0a19f5febaa18dd7c85', 'slot': 'Idol', 'source': 'https://vaal.tools/currency/idol_of_the_sycophant/', 'vaal_icon': 'https://vaal.tools/icons/532c755e91e327db.webp', 'db_image_sha256': '48e07ba162bf480289c3d0f1bced2ce6ab00bceaa74016405c8a1bd17114a088', 'vaal_image_sha256': '532c755e91e327dbe5ca10465c847be13c57c04aec0f35bd058850e4176c41fd', 'full_alpha_equal': True, 'source_version': '1.0.1', 'db_page_sha256': '4a34afcabe9e83d0bdb32bff43233e35905108d0a8987fa5a743e79f5c6e666e', 'vaal_page_sha256': 'a751c032f4d82dc38f8ebd82a8344de39716685673387c30b0a78ee5f7800961'}, 'socketable:owl-idol:regular': {'art': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableOwl.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Owl_Idol', 'version': '1.0.1', 'width': 108}, 'currency_id': 1196, 'metadata': 'Metadata/Items/SoulCores/TalismanOwl', 'name': 'Owl Idol', 'predecessor_sha256': '09881350356717d73f15566daa3a73f1dbbda03555a97cf76606c4800d60b566', 'slot': 'Idol', 'source': 'https://vaal.tools/currency/owl_idol/', 'vaal_icon': 'https://vaal.tools/icons/d79935e8d7fa436a.webp', 'db_image_sha256': 'e4b21320dde8865153ba80d94dd36cd48203d37cfa67d290cef2ee21cb3ba504', 'vaal_image_sha256': 'd79935e8d7fa436a740218bea2ada5c44de29022edd6017d47720af5b11e5a83', 'full_alpha_equal': True, 'source_version': '1.0.1', 'db_page_sha256': 'af14a3a36baabbbdc69b57c93336518e42f281305a6eb1b3e990c6332c912528', 'vaal_page_sha256': '9b40de20102b8283bcca71c92ac69c8625305e4dda1393822303922a3f35ba09'}, 'socketable:ox-idol:regular': {'art': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableOx.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Ox_Idol', 'version': '1.0.1', 'width': 108}, 'currency_id': 1202, 'metadata': 'Metadata/Items/SoulCores/TalismanOx', 'name': 'Ox Idol', 'predecessor_sha256': '0b12fd2a1ad4d65dbf6ac5a9b91115689a3ff9a5dc39b073dea1c5d74abf4514', 'slot': 'Idol', 'source': 'https://vaal.tools/currency/ox_idol/', 'vaal_icon': 'https://vaal.tools/icons/d7e7c02db6975bbb.webp', 'db_image_sha256': '82a4f6beb03bee14da30941cb21594a836f9e903e85169515155c5675045e374', 'vaal_image_sha256': 'd7e7c02db6975bbbf0d26d646b853ed711896220f0cf7dabc5aabc07f39d1cc9', 'full_alpha_equal': True, 'source_version': '1.0.1', 'db_page_sha256': 'ac2da88d240eb9db9495aeb3e0e5a131f5f70c3e2701455b4ee6e830cf4da6fc', 'vaal_page_sha256': '40d9158435f146fa5119f9c18a7521bb0f0fa673f7bbbff09c98fd14efe81d8b'}, 'socketable:panther-idol:regular': {'art': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketablePanther.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Panther_Idol', 'version': '1.0.1', 'width': 108}, 'currency_id': 1222, 'metadata': 'Metadata/Items/SoulCores/IdolPanther', 'name': 'Panther Idol', 'predecessor_sha256': 'bb9033d0cf10ea1a73fa0b204f855fe31284ce35077c67d36027206e17a8c872', 'slot': 'Idol', 'source': 'https://vaal.tools/currency/panther_idol/', 'vaal_icon': 'https://vaal.tools/icons/85f772b445409fab.webp', 'db_image_sha256': '140788811cda4d170c07c09fa60f4796ef706af16957a8d14c54aec7d301b8b4', 'vaal_image_sha256': '85f772b445409fabd5ec8740f5e302c1f85c7b8efdd9d725333429a624b8ce87', 'full_alpha_equal': True, 'source_version': '1.0.1', 'db_page_sha256': '7e59db40cb4fbbf38962294b18c58520a5723f96360f2f3290afb6e5b030421b', 'vaal_page_sha256': 'ddf81f919d235d5fbb9dbd0fb78156893b08d746fb13db16853ed4a001aa588f'}, 'socketable:primate-idol:regular': {'art': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableMonkey.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Primate_Idol', 'version': '1.0.1', 'width': 108}, 'currency_id': 1195, 'metadata': 'Metadata/Items/SoulCores/TalismanMonkey', 'name': 'Primate Idol', 'predecessor_sha256': '6286c2f19d62a296b540792991eb19bb7041e3907238cbc5234f256e5eb9ba43', 'slot': 'Idol', 'source': 'https://vaal.tools/currency/primate_idol/', 'vaal_icon': 'https://vaal.tools/icons/abc3c417829d9bd8.webp', 'db_image_sha256': '3e5b110ad285628c9f859f2528d768734135062f60dc6bb0e51af509f91cc7ee', 'vaal_image_sha256': 'abc3c417829d9bd8ade7e418e2ce64a2d044ebff6bcc815e21639c0c4d8b9015', 'full_alpha_equal': True, 'source_version': '1.0.1', 'db_page_sha256': 'c9d812189db2c366faffea335a23104915dfd2007d8eae68857d35da9d0b503c', 'vaal_page_sha256': '2428c27f3d8281206792e6c20ea83df0231385323dcf0b7d0cce43dc9f368f3b'}, 'socketable:snake-idol:regular': {'art': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableSnake.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Snake_Idol', 'version': '1.0.1', 'width': 108}, 'currency_id': 1194, 'metadata': 'Metadata/Items/SoulCores/TalismanSnake', 'name': 'Snake Idol', 'predecessor_sha256': 'f1bd961131dfad88fa6948b8893ee19cde3251a5ff4d23221028797740b87167', 'slot': 'Idol', 'source': 'https://vaal.tools/currency/snake_idol/', 'vaal_icon': 'https://vaal.tools/icons/6a630e47f309a172.webp', 'db_image_sha256': '400061ff43ef1b479f4a15f0f78f75f8183d9d4244321d4be59e6a659bfe09d4', 'vaal_image_sha256': '6a630e47f309a172cd54b1f12b86b276759100eb08e8fe98586956d9b1c07428', 'full_alpha_equal': True, 'source_version': '1.0.1', 'db_page_sha256': '3fc77a9ff63584c21d1626dbdff1f13ce6cb3207bfe0925ef9223b64b2d8e57a', 'vaal_page_sha256': '20a0c7f32741fbf86b4cecaa7908212b52955dfa285eb1dda37cda7e234529ec'}, 'socketable:stoat-idol:regular': {'art': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableStoat.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Stoat_Idol', 'version': '1.0.1', 'width': 108}, 'currency_id': 1224, 'metadata': 'Metadata/Items/SoulCores/IdolStoat', 'name': 'Stoat Idol', 'predecessor_sha256': '8c298f3d16373a1533b738aaa159f0453a8692af644ab04456c3f20e054c6d59', 'slot': 'Idol', 'source': 'https://vaal.tools/currency/stoat_idol/', 'vaal_icon': 'https://vaal.tools/icons/db6a3d6692aa76aa.webp', 'db_image_sha256': '85789a7f9878470a056387b5d87a3f9fc20c1cd2fbd72c055cfe5f0c16bc31b4', 'vaal_image_sha256': 'db6a3d6692aa76aa3f2ec6cd68896b762f5db9357044551530c8a42ccba9940c', 'full_alpha_equal': True, 'source_version': '1.0.1', 'db_page_sha256': '8526e429f9a846f703315fa04aa43371782cb76cde31f70e0be24497fa00e19e', 'vaal_page_sha256': '6a31813684fcccab1341b695743986dc39a9fa37d4fcb37a001ebb1ecb9e18ff'}, 'socketable:wolf-idol:regular': {'art': {'height': 108, 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableWolf.webp', 'shared_with': [], 'source': 'https://poe2db.tw/us/Wolf_Idol', 'version': '1.0.1', 'width': 108}, 'currency_id': 1198, 'metadata': 'Metadata/Items/SoulCores/TalismanWolf', 'name': 'Wolf Idol', 'predecessor_sha256': 'f40d589b152fbd04502cbda5a2d605f2bc4b0454b810d0799d23bc8e9b917d5c', 'slot': 'Idol', 'source': 'https://vaal.tools/currency/wolf_idol/', 'vaal_icon': 'https://vaal.tools/icons/a0bdd72d9ad85f31.webp', 'db_image_sha256': '6bdee6fef542eb4a3b2fac0e9645c7867dd431444e6cafc86b545a5610f3a6b0', 'vaal_image_sha256': 'a0bdd72d9ad85f31eb333255bdf8e9d945854baf32879bf965a44b285dd46ef5', 'full_alpha_equal': True, 'source_version': '1.0.1', 'db_page_sha256': 'c955f0aac4f0959cccb6f3fb7ebb28c73f85e8e2cf7d7ba9d031fdb01ad5b65d', 'vaal_page_sha256': 'a83f0950d5fa275139c71d76dcd42a5f494bb122f3008bb30897d3ed6f3794a9'}}


def exact_nonunique_art(doc, mappings):
    """Attach exact sourced art to an ID, never infer an image from a base name."""
    require(type(mappings) is dict, 'Invalid catalogue artwork mapping')
    groups = {}
    for key, art in mappings.items():
        item = doc['items'].get(key)
        require(item is not None and item['kind'] != 'unique' and item['variant'] != 'legacy'
                and not item.get('identity_evidence'), 'Not a current non-Unique item: '+key)
        announcement = key in GGG_CURRENCY_ANNOUNCEMENT_ART and art == GGG_CURRENCY_ANNOUNCEMENT_ART[key]
        fields = {'image','source','version','width','height','shared_with'}
        require(type(art) is dict and set(art) == fields | ({'edition','announcement_source'} if announcement else set()),
                'Invalid catalogue artwork fields: '+key)
        require(all(type(art[k]) is str for k in ('image','source','version')), 'Invalid artwork URL or version: '+key)
        img, src = map(urlsplit, (art['image'],art['source']))
        require(((announcement or (key in GGG_OFFICIAL_NONUNIQUE_ART and art == GGG_OFFICIAL_NONUNIQUE_ART[key]))
                 and item['kind'] == 'currency' and item['variant'] == 'regular')
                or (img.scheme == 'https' and img.netloc == 'cdn.poe2db.tw' and not img.query and not img.fragment
                and re.fullmatch(r'/image/Art/2DItems/(?:[A-Za-z0-9_]+/)+[A-Za-z0-9_]+\.webp',img.path,re.I)
                and '/uniques/' not in img.path.casefold()), 'Not approved non-Unique artwork CDN path: '+key)
        normal = lambda name: re.sub(r'[^a-z0-9]', '', name.casefold())
        prefix = {'runeforged':'Runeforged ', 'runemastered':'Runemastered '}.get(item['variant'], '')
        require(src.scheme == 'https' and src.netloc == 'poe2db.tw' and not src.query and not src.fragment
                and re.fullmatch(r'/us/[^/]+',src.path)
                and normal(unquote(src.path[4:])) == normal(prefix+item['name']), 'Wrong exact source or variant: '+key)
        if key in CURRENT_SOCKETABLE_101_ART:
            pin = CURRENT_SOCKETABLE_101_ART[key]
            require(doc['version']=='1.0.0' and item['kind']=='socketable' and item['variant']=='regular'
                    and item['name']==pin['name'] and item['slot']==pin['slot']
                    and item.get('historical_socketable_only') is True
                    and item.get('change_evidence')=='no_documented_change' and item.get('change_source') is None
                    and not item.get('renamed_to') and not item.get('withdrawn_filter_notice')
                    and art==pin['art'], 'Wrong exact current socketable artwork: '+key)
        elif key in NONUNIQUE_101_ART:
            pin = RESIDUAL_101_ITEMS[key]
            sid = pin['change_source']
            require(doc['version'] == '1.0.0' and item == pin
                    and doc['sources'].get(sid) == RESIDUAL_101_SOURCES[sid]
                    and art == NONUNIQUE_101_ART[key], 'Wrong exact 1.0.1 artwork: '+key)
        else:
            require(art['version'] == doc['version'], 'Invalid artwork version: '+key)
        require(all(type(art[k]) is int and 16 <= art[k] <= 512
                for k in ('width','height')), 'Invalid artwork dimensions: '+key)
        require(type(art['shared_with']) is list and all(type(k) is str for k in art['shared_with']),
                'Invalid explicit shared-art IDs: '+key)
        groups.setdefault(art['image'], set()).add(key)
    for key, art in mappings.items():
        require(art['shared_with'] == sorted(groups[art['image']] - {key}),
                'Artwork sharing must name every exact verified peer: '+key)
    return {key: {**{k: v for k, v in art.items() if k != 'shared_with'},
                  **({'edition': 'announcement'} if GGG_OFFICIAL_NONUNIQUE_ART.get(key) == art else {}),
                  **({'shared_art': True} if art['shared_with'] else {})}
            for key, art in mappings.items()}

# These links are navigation only: never pass them into detail/art/property joins.
# Item aliases include granted skills and former names, so they are NOT join keys.
# Explicitly pin category exceptions and named groups to the exact 1.0 ledger ID.
PATCH_TARGETS = {
    'base:rending-staff:regular': ('p100-gear-weapon-rending-staff', 'Rending Staff', 'Weapons', 'new bases'),
    'crafting:ancient-liquid-despair:regular': ('p100-gear-item-ancient-liquid-despair', 'Ancient Liquid Despair', 'Uniques & Items', None),
    'crafting:celestial-alloy:regular': ('p100-gear-weapon-celestial-alloy', 'Celestial Alloy', 'Weapons', 'socketable'),
    'crafting:essence-of-the-breach:regular': ('p100-checked-essence-of-the-breach', 'Essence of the Breach', 'Uniques & Items', None),
    'base:aeonic-quarterstaff:regular': ('p100-gear-weapon-wyrm-quarterstaff', 'Wyrm Quarterstaff', 'Weapons', 'base'),
    'base:bladed-spear:regular': ('p100-checked-bladed-spear', 'Sword Spear → Bladed Spear', 'Weapons', 'base'),
    'crafting:ancient-potent-liquid-melancholy:regular': ('p100-p0-ancient-potent-liquid-melancholy', 'Ancient Potent Liquid Melancholy Emotion', 'Uniques & Items', 'crafting'),
    'currency:fracturing-orb:regular': ('p100-checked-fracturing-orbs', 'Fracturing Orbs', 'Uniques & Items', None),
    'fragment:simulacrum-splinter:regular': ('p100-checked-simulacrum-splinters', 'Simulacrum Splinters', 'Endgame & League', None),
    'unique:the-everlasting-gaze:regular': ('p100-gear-unique-everlasting-gaze', 'Everlasting Gaze', 'Unique Items', 'unique'),
    'unique:the-pandemonius:regular': ('p100-gear-unique-pandemonius', 'Pandemonius', 'Unique Items', 'unique'),
    **{'base:'+slug+'-amulet:regular': ('p100-gear-base-genesis-tree-amulets', 'Genesis Tree amulets', 'Uniques & Items', 'base')
       for slug in ('absent','corona','lament','portent')},
    **{'fragment:'+slug+':regular': ('p100-end-3', 'Boss Fragment Tablet Drop Scaling', 'Endgame & League', None)
       for slug in ('ancient-crisis-fragment','faded-crisis-fragment','weathered-crisis-fragment','origin-cradle','origin-spark')},
}

def patch_targets(entries, version):
    targets={}
    for row in entries or ():
        if row['ver'] != version: continue
        title=row['entity']
        # A second candidate is ambiguous even if one category seems more likely.
        targets[title]=None if title in targets else row
    return targets

def item_patch_target(key, item, targets):
    prefix={'regular':'','runeforged':'Runeforged ','runemastered':'Runemastered '}.get(item['variant'])
    if prefix is None or item['change_evidence']!='documented_change' or not item['change_source']: return None
    pin=PATCH_TARGETS.get(key)
    row=targets.get(pin[1] if pin else prefix+item['name'])
    if not row or not row['id'].startswith('p100-'): return None
    if not row['source_status'].startswith(('Checked','Confirmed')) and not (
            row['source_status'].startswith('Verified') and row.get('notes_revision',{}).get('primary_verified') is True):
        return None
    if pin:
        if (row['id'],row['entity'],row['cat'],row.get('gear_kind'))!=pin: return None
        if row['id']=='p100-gear-base-genesis-tree-amulets' and item['name'] not in row.get('aliases',[]): return None
        if row['id']=='p100-end-3' and 'Ancient, Faded and Weathered Crisis Fragments, Origin Cradle and Origin Spark' not in row['detail']: return None
    else:
        category={'base':'Weapons','socketable':'Weapons','unique':'Unique Items'}.get(item['kind'])
        if not category or row['cat']!=category or row.get('gear_kind')!=item['kind']: return None
    return row['id']

# Database references, not client stats or acquisition evidence. Every level is
# an explicit "Requires" field (never a drop level). Item identities, ranges and
# damage endpoints checked against repoe-fork/poe2 1.0.0.4, data/base_items.json
# at 70f3cab9de23ffec9f1f514741074f02380405ab. Keep GGG's own values separate.
def base_references(items, reviewed, observations, ranges):
    path=INPUT.with_name('item-base-references-1.0.json')
    require(not path.is_symlink(), 'Linked base references')
    raw=path.read_text(encoding='utf-8')
    require(hashlib.sha256(raw.encode()).hexdigest()=='2c93777d58b28bcd03b64d5b0e6dd60110819fea652cf5be483c302de0f65fdb',
            'Unreviewed 1.0 base references')
    refs=decode(raw)
    equip_families={'Gloves':('Gloves',65,98),'Helmet':('Helmets',84,127),
                   'Boots':('Boots',63,95),'Bow':('Bows',15,15)}
    for slot,(_,card_count,attribute_count) in equip_families.items():
        scope=[ref for ref in refs.values() if 'equip_attributes' in ref and ref.get('slot')==slot]
        require(len(scope)==card_count and sum(len(ref['equip_attributes']) for ref in scope)==attribute_count,
                'Unexpected current equip coverage: '+slot)
    talisman_equips=[ref for ref in refs.values() if ref.get('slot')=='Talisman' and 'level' in ref and 'range' not in ref and ref.get('url','').startswith('https://poe2db.tw/us/Talismans#:~:text=')]
    require(len(talisman_equips)==17 and all(set(ref)=={'name','slot','level','url'} for ref in talisman_equips),
            'Unexpected current Talisman equip coverage')
    for key, ref in refs.items():
        item=items.get(key,{})
        if ref in talisman_equips:
            require(type(ref['level']) is int and 1<ref['level']<=100 and item['variant']=='regular'
                    and ref['url']=='https://poe2db.tw/us/Talismans#:~:text='+quote(ref['name'])
                    and not set(observations.get(key,{}).get('fields',{}))&{'required_level','level'},
                    'Invalid or duplicate Talisman equip reference: '+key)
        # Keep the existing public ID, while allowing the verified ordinary item's exact current equip/range reference.
        chieftain=(key=='unclassified:chieftain-sword:regular' and item.get('kind')=='unclassified'
                   and ref=={'name':'Chieftain Sword','slot':'Two Hand Sword','level':47,'range':1.6,
                             'url':'https://poe2db.tw/us/Two_Hand_Swords#:~:text=Chieftain%20Sword'}
                   and observations.get(key,{}).get('name')=='Chieftain Sword'
                   and any(n.get('type')=='renamed' and n.get('former')=='Ancient Greatblade'
                           for n in item.get('filter_notices',[])))
        require(key in reviewed and (item.get('kind')=='base' or chieftain) and key.split(':')[-1]==item['variant']
                and (item['name'],item['slot'])==(ref['name'],ref['slot'])
                and not any(note['type']=='removed' for note in item.get('filter_notices',[]))
                and not any(item.get(field) for field in ('renamed_to','withdrawn_filter_notice'))
                and (not item.get('historical_accessory_only') or any(line[0]=='Implicit' and line[2]=='steam-27351993' for line in reviewed[key])),
                'Mismatched 1.0 base reference: '+key)
        if 'upgrade' in ref:
            # PoE2DB Unique Runeforging recipes, not ordinary drops or GGG stats.
            require(item['variant'] in ('runeforged','runemastered')
                    and item['slot'] in ('One Hand Mace','One-handed Mace','Two Hand Mace','Quarterstaff','Spear','Crossbow')
                    and ref['url'].endswith('#:~:text='+quote(item['variant'].title()+' '+item['name'])),
                    'Wrong weapon upgrade variant: '+key)
        if 'level' in ref or 'level_by_evasion' in ref:
            require(not item.get('equip_requirement') and item['fields'].get('required_level',{}).get('status')!='official'
                    and not any(line[0]=='Required level' for line in reviewed[key]),'Duplicate equip level: '+key)
        if 'no_listed_base_defence' in ref or 'defence_url' in ref:
            require(key=='base:featherweight-boots:regular' and item['kind']=='base' and item['variant']=='regular'
                    and ref=={'name':'Featherweight Boots','slot':'Boots','level':1,
                              'level_url':'https://www.poe2way.com/db/item/featherweight-boots/en',
                              'no_listed_base_defence':True,'defence_url':'https://vaal.tools/items/boots_featherweight_boots/'}
                    and reviewed[key]==[['Inventory size','2 × 2 cells','steam-27351993']]
                    and not observations.get(key),'Wrong Featherweight base-defence scope: '+key)
        if 'equip_attributes' in ref:
            attr=ref['equip_attributes']
            require(item['slot'] in equip_families and item['variant']=='regular'
                    and set(ref)=={'name','slot','level','equip_attributes','url'}
                    and ref['url']=='https://poe2db.tw/us/'+equip_families[item['slot']][0]+'#:~:text='+quote(item['name'])
                    and type(ref['level']) is int and 1<=ref['level']<=100
                    and type(attr) is dict and 1<=len(attr)<=3
                    and set(attr)<={'Strength','Dexterity','Intelligence'}
                    and all(type(v) is int and 1<=v<=200 for v in attr.values())
                    and not set(observations.get(key,{}).get('fields',{}))&{'str','dex','int','required_level','level'}
                    and not any(item['fields'].get(k,{}).get('status')=='official' for k in ('str','dex','int'))
                    and all(line[0] not in {'Strength required','Dexterity required','Intelligence required'} for line in reviewed[key]),
                    'Invalid or duplicate equip attributes: '+key)
        if 'split' in ref:
            require('physical_damage_range' not in observations.get(key,{}).get('fields',{})
                    and not ranges.get(key,{}).get('current_elemental')
                    and not any(line[0]=='Base Physical Damage' for line in reviewed[key])
                    and not any(f['status']=='official' and name.endswith('_damage') for name,f in item['fields'].items()),
                    'Duplicate base damage: '+key)
    return refs

def index_search_slots(doc):
    """Sourced current Unique class tags for lookup, not card properties or name claims."""
    slots, records = doc.get('index_slots', {}), doc['items']
    known = {item['slot'] for item in records.values()} - {'Unverified slot'}
    export_ids = set()
    require(type(slots) is dict and set(slots) <= set(records), 'Unknown index-only slot ID')
    for key, spec in slots.items():
        row = records[key]
        require(type(spec) is dict and {'name','slot','url'} <= set(spec) <=
                {'name','slot','url','via','export_id','export_url'}
                and all(type(spec[k]) is str for k in ('name','slot','url'))
                and row['kind']=='unique' and row['variant']=='regular'
                and row['slot']=='Unverified slot' and not row.get('identity_evidence')
                and not row.get('renamed_to') and row['change_evidence']=='documented_change'
                and spec['slot'] in known, 'Inexact index-only slot: '+key)
        slug = spec['name'].replace("'", "").replace(" ", "_")
        require(re.fullmatch(r'[A-Za-z0-9_-]+',slug) and spec['url']=='https://poe2db.tw/us/'+slug,
                'Wrong direct index-only slot source: '+key)
        if 'via' in spec:
            require(type(spec['via']) is str and re.fullmatch(
                r'https://(?:poe2db\.tw/us/[A-Za-z0-9_-]+|vaal\.tools/uniques/[a-z0-9_]+/)',spec['via']),
                'Invalid corroborating index-only slot source: '+key)
        if spec['name']!=row['name']:
            ref=row.get('current_item_reference')
            require(row.get('aliases')==[spec['name']]
                    and type(spec.get('export_id')) is int and spec['export_id']>0 and spec['export_id'] not in export_ids
                    and type(spec.get('export_url')) is str and re.fullmatch(
                        r'https://github\.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/uniques\.html#L[1-9][0-9]*',spec['export_url'])
                    and (ref is None or (ref['item_id'],ref['vaal_name'])==(spec['export_id'],spec['name'])),
                    'Index-only slot alias missing exact existing lineage: '+key)
            export_ids.add(spec['export_id'])
        else:
            require(not {'export_id','export_url'} & spec.keys(), 'Unexpected alias proof: '+key)
    return {key: spec['slot'] for key,spec in slots.items()}

def compile_unique_profiles(items, profiles, reviewed):
    require(isinstance(profiles, dict), 'Invalid current Unique profiles')
    expected = {
        'unique:crown-of-the-victor:regular': ('Iron Crown', 66, 2423,
            ('Strength required', 'Intelligence required', 'Armour', 'Energy Shield',
             'Item rarity', 'All skills', 'Life per kill', 'Mana per kill')),
        'unique:headhunter:regular': ('Heavy Belt', 189, 2648,
            ('Required level', 'Charm slots', 'Stun Threshold', 'Maximum Life', 'Strength', 'Dexterity', 'Rare monster kills')),
    }
    reference = {k:v for k,v in profiles.items() if k not in expected}
    require(not profiles or expected.keys()<=profiles.keys(), 'Missing exact official-context Unique profile')
    require(not profiles or (len(reference)==93 and hashlib.sha256(json_bytes(reference).rstrip(b'\n')).hexdigest()=='43d9d15e18af77eb615ae2e8babd4d51c3eb8672feb29f5ec5de64146891937f'),
            'Unreviewed current Unique reference manifest')
    unique_ids=set()
    for key, profile in profiles.items():
        if key in reference:
            record=items.get(key,{})
            require(record.get('kind')=='unique' and record.get('variant')=='regular'
                    and record['name']==profile['name'] and record['slot']==profile['slot']
                    and record['change_evidence']=='no_documented_change' and not record.get('change_source')
                    and not any(note['type']=='removed' for note in record.get('filter_notices',[]))
                    and not any(record.get(k) for k in ('renamed_to','withdrawn_filter_notice'))
                    and record.get('identity_evidence',{}).get('status')!='discontinued_historical'
                    and not any(f['status']=='official' and f['value'] is not None for f in record['fields'].values())
                    and not record.get('current_item_reference',{}).get('skills'),
                    'Reference conflicts with exact current Unique context: '+key)
            require(profile['evidence']=='pob_repoe' and type(profile['unique_id']) is int
                    and profile['unique_id'] not in unique_ids
                    and profile['base_metadata'].startswith('Metadata/Items/')
                    and re.fullmatch(r'[a-z]+\.lua',profile['pob_file'])
                    and re.fullmatch(r'[A-Za-z ]+\.json',profile['base_file']),
                    'Wrong current Unique reference identity: '+key)
            unique_ids.add(profile['unique_id'])
            start,end=profile['source_lines']
            matched=profile['retain_reviewed_except']
            require(all(line in reviewed.get(key,[]) for line in matched)
                    and len({tuple(line) for line in matched})==len(matched),
                    'Current Unique reference reviewed overlaps no longer exact: '+key)
            stats=profile['stats']
            require(type(stats) is list and stats
                    and len({line[1] for line in stats})==len(stats)
                    and all(len(line) in (3,4) and line[0] in ('range','fixed_numeric','fixed_effect')
                            and line[1] and not re.match(r'^(Variant|Version|Quality|League|Source|Limited to):',line[1],re.I)
                            and start<line[2]<=end
                            and (len(line)==3 or len(line[3])==2 and type(line[3][1]) is int and line[3][1]>0)
                            for line in stats), 'Invalid current Unique reference stats: '+key)
            if 'implicit_roles' in profile:
                roles=profile['implicit_roles']
                require(type(roles) is list and roles and len(roles)<=len(stats)
                        and all(type(r) is list and len(r)==2 and r[0]==stat[2]
                                and r[1]==('granted_skill' if stat[1].startswith('Grants Skill: ')
                                           else 'built_in_modifier')
                                for r,stat in zip(roles,stats)),
                        'Invalid exact current Unique implicit role: '+key)
            continue
        base, unique_id, base_id, labels=expected[key]
        record = items.get(key, {})
        name = profile.get('name', '')
        require(record.get('kind')=='unique' and record.get('variant')=='regular'
                and record.get('name')==name and record.get('slot')==profile.get('slot')
                and record.get('identity_evidence', {}).get('status')!='discontinued_historical'
                and not record.get('renamed_to') and not record.get('filter_notices')
                and profile.get('source')=='https://vaal.tools/uniques/'+name.lower().replace(' ', '_')+'/'
                and (profile.get('build'),profile.get('base'),profile.get('unique_id'),profile.get('base_id'))
                    ==('1.0.0b',base,unique_id,base_id),
                'Wrong current Unique identity: '+key)
        stats=profile.get('stats')
        require(isinstance(stats,list) and stats and all(isinstance(line,list) and len(line)==2
                and all(isinstance(p,str) and p.strip() for p in line) for line in stats)
                and tuple(line[0] for line in stats)==labels, 'Invalid or incomplete current Unique stats: '+key)
        if key=='unique:crown-of-the-victor:regular':
            require(profile.get('equip_level_hold')=={
                'named_req_level':0,'base_req_level':0,'base_drop_level':5,
                'source':'https://vaal.tools/uniques/crown_of_the_victor/#:~:text=Raw%20Data',
            },'Wrong exact Crown equip-level hold')
        else:
            require('equip_level_hold' not in profile,'Unexpected equip-level hold: '+key)
        if 'older_patch' in profile:
            require(key=='unique:crown-of-the-victor:regular'
                    and record['change_evidence']=='no_documented_change'
                    and profile['older_patch']=='https://www.pathofexile.com/forum/view-thread/3740562#:~:text=The%20Crown%20of%20the%20Victor',
                    'Wrong historical comparison: '+key)
    return profiles

def compile_unique_facts(items, facts, profiles):
    """Reviewed native observations are current facts, not official patch statements."""
    require(type(facts) is dict, 'Invalid current Unique facts')
    db=r'https://(?:vaal\.tools/uniques/[a-z0-9_]+/|poe2db\.tw/us/[A-Za-z0-9_]+)'
    ref=r'https://github\.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0\.26\.0/src/Data/Uniques/[a-z]+\.lua#L[1-9][0-9]*'
    ids=set()
    for key, entry in facts.items():
        require(type(entry) is dict and set(entry)=={'name','slot','unique_id','facts'}, 'Invalid Unique fact row: '+key)
        record=items.get(key,{})
        require(record.get('kind')=='unique' and record.get('variant')=='regular'
                and entry['name']==record.get('name') and entry['slot']==record.get('slot')
                and not record.get('renamed_to') and not any(n['type']=='removed' for n in record.get('filter_notices',[]))
                and record.get('identity_evidence',{}).get('status')!='discontinued_historical'
                and type(entry['unique_id']) is int and entry['unique_id']>0 and entry['unique_id'] not in ids,
                'Inexact current Unique facts: '+key)
        ids.add(entry['unique_id'])
        require(type(entry['facts']) is list and entry['facts'], 'Missing current Unique facts: '+key)
        seen=set()
        for fact in entry['facts']:
            require(type(fact) is dict and type(fact.get('current_source')) is str
                    and re.fullmatch(db,fact['current_source']), 'Invalid current Unique source: '+key)
            kind=fact.get('kind')
            if kind=='required_level':
                profile=profiles.get(key,{})
                require(set(fact)=={'kind','level','current_source','corroborating_source'}
                        and type(fact['level']) is int and 1<=fact['level']<=100
                        and fact['current_source'].startswith('https://vaal.tools/')
                        and type(fact['corroborating_source']) is str and re.fullmatch(db,fact['corroborating_source'])
                        and fact['corroborating_source'].startswith('https://poe2db.tw/')
                        and profile.get('unique_id')==entry['unique_id'] and not profile.get('unique_equip_level')
                        and not profile.get('base_equip',{}).get('level')
                        and not record.get('fields',{}).get('required_level',{}).get('value'),
                        'Inexact or duplicate current Unique requirement: '+key)
                signature=(kind,)
            else:
                scope=fact.get('scope','native_unique_numeric')
                expected={'fixed_numeric':{'native_unique_numeric'}, 'range':{'native_unique_roll','base_implicit'},
                          'fixed_effect':{'native_unique_effect','base_implicit'}}
                require({'kind','text','current_source','reference_source'}<=set(fact)<={'kind','text','current_source','reference_source','scope'}
                        and scope in expected.get(kind,set()) and type(fact['text']) is str and 1<=len(fact['text'])<=250
                        and '\n' not in fact['text'] and not re.search(r'[<>{}]',fact['text'])
                        and type(fact['reference_source']) is str and re.fullmatch(ref,fact['reference_source']),
                        'Invalid native Unique modifier: '+key)
                signature=(scope,fact['text'].casefold())
            require(signature not in seen, 'Duplicate current Unique fact: '+key)
            seen.add(signature)
    return facts


BASE_TRAIT_PIN = "ce8e944a528ad12de5e6aea5e99d61209acef380b32cc6740822b3b94d21d1ec"

def compile_base_traits(items, traits, reviewed):
    if traits is None:
        return {}
    require(isinstance(traits,dict), 'Unexpected verified current equipment traits')
    movement={k:v for k,v in traits.items() if v.get('role')=='base_movement_penalty'}
    shield_movement={k:v for k,v in traits.items() if v.get('role')=='shield_base_movement_penalty'}
    skills={k:v for k,v in traits.items() if k not in movement and k not in shield_movement}
    def trait_pin(data):
        return hashlib.sha256(json.dumps(data,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode('utf-8')).hexdigest()
    # Preserve the existing frozen grant identities, while checking the separate numeric evidence.
    trap_grant_pin={'amphora':('Release Toxins',16), 'conduit':('Conduit',10),
                    'urn':('Release Toxins',5), 'voltaic':('Conduit',17)}
    trap_grant_stems='amphora arsonist-s basket bladed brazier clamping clay clockwork conduit heavy hook jaw lead lethal masterwork mechanised medallion refined snare spike urn voltaic'.split()
    required_traps={'base:'+stem+'-trap:regular' for stem in trap_grant_stems}
    require({key for key,trait in traits.items() if 'grant_levels' in trait}==required_traps,
            'Unexpected scope for Trap grant level evidence')
    for stem in trap_grant_stems:
        second,level=trap_grant_pin.get(stem,(None,None))
        build='1.0.0c' if level else '1.0.0b' if stem=='arsonist-s' else '1.0'
        key='base:'+stem+'-trap:regular'
        trait=skills[key]
        require(trait['slot']=='Trap' and trait['variant']=='regular' and
                trait['value']=='Shrapnel Trap' and trait['aux']==([second] if second else []) and
                trait['grant_levels']=={'build':build,'levels':([1,level] if level else [1]),
                                        'source':'https://vaal.tools/items/trap_tool_'+stem.replace('-','_')+'_trap/'},
                'Wrong exact Trap grant provenance: '+key)
    frozen={k:{p:v for p,v in t.items() if p!='grant_levels'} for k,t in skills.items()}
    require(len(skills)==123 and trait_pin(frozen)==BASE_TRAIT_PIN and
            len(movement)==99 and trait_pin(movement)=='e53dc2a1f3840d11adeba3e952079dd214d96c7c7e592e0b88b29eeb3ca62e41', 'Unexpected verified current equipment traits')
    exact={}
    for key, trait in (skills|movement).items():
        item=items.get(key)
        require(item is not None and item['kind']=='base'
                and tuple(item[k] for k in ('name','slot','variant'))==tuple(trait[k] for k in ('name','slot','variant'))
                and not any(item.get(k) for k in ('historical_accessory_only','identity_evidence','renamed_to'))
                and all(note['type']!='removed' for note in item.get('filter_notices',[])),
                'Current equipment trait identity: '+key)
        require(item['variant']=='regular' or
                (item['variant']=='runeforged' and key in {'base:war-spear:runeforged','base:winged-spear:runeforged'}),
                'Current equipment trait variant: '+key)
        if key in movement:
            require(item['slot']=='Body armour' and item['variant']=='regular'
                    and trait['value'] in {3,4,5}
                    and not any('movement' in label.lower() for label,_,_ in reviewed.get(key,[])),
                    'Base movement penalty is a duplicate or wrong item: '+key)
            exact[key]=trait
            continue
        sources=trait['sources']; role=trait['role']; skill=trait['value']
        require(role=='granted_skill' and skill in {'Parry','Raise Shield','Spear Throw','Shrapnel Trap'} and
                all(src.startswith('https://poe2db.tw/us/') for src in sources) and
                not item['fields'].get('granted_skill',{}).get('value'),
                'Wrong verified skill on equipment: '+key)
        auxiliary=[value for label,value,_ in reviewed.get(key,[]) if label=='Granted skill']
        require(sorted(auxiliary)==sorted(trait['aux']) and skill not in auxiliary,
                'Equipment skill duplicates a known grant or loses auxiliary grant: '+key)
        exact[key]={k:v for k,v in trait.items() if k!='aux'}
        if key in required_traps:
            exact[key]['grant_levels']={**trait['grant_levels'],'aux':auxiliary[0] if auxiliary else None}
    require(len(shield_movement)==18 and trait_pin(shield_movement)=='77056cd2bf384fe6870fa7872200d4f215b11fdd14aa2b93c038b3a1c13ea37e',
            'Unexpected verified Shield movement penalties')
    for movement_key,trait in shield_movement.items():
        key=movement_key.removeprefix('movement:')
        item=items.get(key); granted=exact.get(key)
        official_parry=bool(item and item['slot']=='Targe' and item['fields'].get('granted_skill')==
                            {'status':'official','value':'Parry','source':'ggg-1-0-targes-grant-parry'})
        require(item and (granted and granted['role']=='granted_skill' or official_parry) and item['kind']=='base'
                and item['variant']=='regular' and item['slot'] in {'Tower Shield','Crest Shield','Targe'}
                and tuple(item[k] for k in ('name','slot','variant'))==tuple(trait[k] for k in ('name','slot','variant'))
                and not any('movement' in label.lower() for label,_,_ in reviewed.get(key,[])),
                'Shield movement penalty is a duplicate or wrong record: '+key)
        if granted:
            granted['movement']=trait
        else:
            # Launch Targes already show the official grant in gear details.
            exact[key]=trait
    return exact


ARMOUR_PROFILE_V2_SHA = '9b20048105ae811fe76e8d0b105c619178695a5438470f1c4d93b16da8d4dbc5'

def attach_frozen_armour_profile(envelope, profile, id_):
    """Add verified player-facing armour data without replacing prior evidence."""
    record=envelope['record']; identity=profile['identity']
    require(record['kind']=='unique' and record['variant']=='regular'
            and record['name']==identity['name'] and record['slot']==identity['slot']
            and record['change_evidence']=='no_documented_change' and not record.get('change_source')
            and not envelope.get('current_unique_profile') and not envelope.get('current_unique_facts'),
            'Frozen armour profile identity or existing evidence collision: '+id_)
    expected=profile['prior_detail_sha256']
    require(hashlib.sha256(json_bytes(envelope)).hexdigest()==expected,
            'Frozen armour baseline drift: '+id_)
    lines=profile['implicits']+profile['explicit_modifiers']
    originals=[d['original'] for d in profile['replace_reviewed']]
    require(len(lines)==len(set(lines)) and lines and all(isinstance(x,str) and x.strip() for x in lines)
            and all(z['original'] in envelope.get('reviewed',[]) and z['replacement'] in lines
                    for z in profile['replace_reviewed'])
            and len(originals)==len({tuple(x) for x in originals}),
            'Frozen armour modifier replacement failure: '+id_)
    require(profile['requirements'] is None or str(profile['requirements']).startswith('Requires: '),
            'Frozen armour invalid requirement display: '+id_)
    return profile


ARMOUR_COEXIST_SHA = '2c1f2f1693bca90e7cb87d2cd1d890064a4078ef387968ae9580f33712140b97'

def attach_armour_patch_coexist(envelope, entry, id_):
    """Keep the official item record; add only the frozen current tooltip profile."""
    record=envelope['record']; profile=entry['profile']
    require(record['kind']=='unique' and record['variant']=='regular'
            and record['name']==profile['name'] and record['slot']==profile['slot']
            and record['change_evidence']=='documented_change'
            and record['change_source']==entry['patch_source_id']
            and not envelope.get('current_unique_profile')
            and not envelope.get('current_unique_facts') and not envelope.get('reviewed'),
            'Frozen armour coexistence identity/duplicate collision: '+id_)
    require(hashlib.sha256(json_bytes(envelope)).hexdigest()==entry['prior_detail_sha256'],
            'Frozen armour coexistence prior detail drift: '+id_)
    proof=envelope['sources'][entry['patch_source_id']]
    require(proof['kind']=='official' and proof['version']=='1.0.0' and id_ in proof['item_keys'],
            'Frozen armour coexistence is missing exact official patch evidence: '+id_)
    routed=entry['official_fields_to_patch_presentation']; protected=entry['protected_official_fields']
    official={k for k,v in record['fields'].items() if v.get('status')=='official'}
    require(not set(routed)&set(protected) and set(routed)|set(protected)==official,
            'Frozen armour coexistence official-fields mismatch: '+id_)
    require(all(record['fields'][k]['source']==record['change_source'] for k in routed),
            'Frozen armour coexistence patch value has wrong source: '+id_)
    lines=profile['implicits']+profile['explicit_modifiers']
    require(lines and len(lines)==len(set(lines)) and entry['requirements'].startswith('Requires: '),
            'Frozen armour coexistence tooltip malformed: '+id_)
    return entry


ARMOUR_BRIDGE_PIN='6af457480be2ab42e5092c794ac1a3704c22b6c16ddf56b2d76e23667c6f5a4f'
def digest(value):
    return hashlib.sha256(json_bytes(value)).hexdigest()
def validate_bridges(bridges):
    if type(bridges) is not dict or len(bridges)!=4 or digest(bridges)!=ARMOUR_BRIDGE_PIN:
        raise ValueError('Unreviewed four armour/native fact bridges')
def bridge_exact_profile(envelope, profile, bridge, attach_frozen_armour_profile):
    """Run unchanged exact armour gate on reconstructed predecessor."""
    key=envelope['id']
    target=bridge['approved_projection']
    if digest(envelope)!=bridge['new_prior_detail_sha256'] or envelope.get('current_unique_facts')!=[target]:
        raise ValueError('Armour/native fact bridge drift: '+key)
    if profile['explicit_modifiers'].count(bridge['display_replaces'])!=1 or bridge['display_replaces'] in profile['implicits']:
        raise ValueError('Armour/native fact display bridge is not exact: '+key)
    predecessor=dict(envelope); del predecessor['current_unique_facts']
    vetted=attach_frozen_armour_profile(predecessor,profile,key)
    return {**vetted,'native_fact_display_bridge':bridge}


def load_accessory_observations(authored):
    path=authored / "data/item-current-accessory-observations.json"
    require(not path.is_symlink() and path.is_file(), 'Missing or linked current accessory observations')
    raw=path.read_bytes()
    require(hashlib.sha256(raw).hexdigest()=='2135436aa7b6571e04027eed33074c8eacc24635ac58d6300fd41e0f02ce6beb', 'Unreviewed current accessory observations')
    return decode(raw.decode('utf-8'))


def exact_grand_spectrum_variants(id_, entry):
    if id_!='unique:grand-spectrum:regular':
        return False
    expect=[('Ruby',258,'FourUniqueJewel1'),('Emerald',259,'FourUniqueJewel2'),('Sapphire',260,'FourUniqueJewel3_')]
    variants=entry.get('variants',[])
    require([(v['name'],v['repoe_id'],v['visual_id']) for v in variants]==expect
            and entry['rows']==[[v['name']+' variant',v['effect'],v['source']] for v in variants]
            and all(v['source']=='https://vaal.tools/uniques/grand_spectrum_'+v['name'].lower()+'/'
                    and v['corroboration']=='https://poe2db.tw/us/Grand_Spectrum' for v in variants),
            'Invalid Grand Spectrum variant crosswalk')
    return True


def exact_accessory_equip_scope(id_, entry, prior):
    scope = entry.get('equip_scope')
    if scope is None:
        require(id_ not in ('unique:waistgate:regular', 'unique:eshtera-s-path:regular'),
                'Missing exact accessory equip scope: '+id_)
        return False
    if scope == 'standard_heavy_belt':
        require(id_ == 'unique:waistgate:regular'
                and entry['rows'] == [['Required level (standard Heavy Belt)', '50', 'https://poe2db.tw/us/Waistgate']]
                and entry['corroboration'] == 'https://vaal.tools/uniques/waistgate/',
                'Invalid named standard Waistgate requirement')
    elif scope == 'sapphire_lightning_resistance':
        require(id_ == 'unique:eshtera-s-path:regular'
                and entry['rows'] == [['Required level (current Sapphire-jewel variant)', '40', 'https://vaal.tools/uniques/eshtera_s_path/']]
                and entry['corroboration'] == 'https://vaal.tools/uniques/eshtera_s_path/'
                and ['Fire and Cold Resistance per equipped item with a Lightning Resistance modifier', '+5–10%',
                     'https://poe2db.tw/us/Eshteras_Path'] in prior,
                'Invalid exact current Eshtera requirement')
    else:
        raise ValueError('Unknown exact accessory equip scope: '+id_)
    return True


def compile_accessory_observations(items, compiled_facts, reviewed, package):
    """Validate the frozen exact two-source additions without relaxing older checks."""
    if package is None:
        return {}
    require(type(package) is dict and set(package)=={'schema','items'} and package['schema']==1
            and type(package['items']) is dict, 'Invalid current accessory observations')
    result={}
    for id_, entry in package['items'].items():
        record=items.get(id_,{})
        require(id_==entry['id'] and (record.get('name'),record.get('slot'),record.get('kind'),record.get('variant'),record.get('change_source'))
                ==(entry['name'],entry['slot'],'unique','regular',entry['change_source'])
                and entry['slot'] in ('Ring','Amulet','Belt','Charm','Jewel')
                and not any(record.get(k) for k in ('historical_accessory_only','renamed_to','filter_notices','withdrawn_filter_notice'))
                and record.get('identity_evidence',{}).get('status')!='discontinued_historical',
                'Invalid observed current accessory identity: '+id_)
        prior=reviewed.get(id_,[])
        require(prior==entry['prior'] and compiled_facts.get(id_,{}).get('facts',[])==entry['prior_facts'],
                'Observed accessory overlap changed: '+id_)
        props=[[entry['labels'].get(label,label),value,source] for label,value,source in prior]+entry['rows']
        require(all(type(row) is list and len(row)==3 and all(type(x) is str and x.strip() for x in row)
                    for row in props)
                and len({tuple(row) for row in props})==len(props)
                and re.fullmatch(r'https://vaal\.tools/uniques/[a-z0-9_]+/',entry['corroboration'])
                and (exact_accessory_equip_scope(id_,entry,prior) or exact_grand_spectrum_variants(id_,entry) or all(re.fullmatch(r'https://poe2db\.tw/us/[A-Za-z0-9_]+',row[2])
                        and ('current_source' not in entry or row[2]==entry['current_source']) for row in entry['rows'])),
                'Invalid observed accessory rows: '+id_)
        result[id_]=props
    return result


ARMOUR_RECONSTRUCTION_PIN = '3eec824b100a352e969ffa734ea4528d8ebb2e2af81435c04271939888d4316f'

def attach_reconstructed_armour(envelope, profile, id_):
    record=envelope['record']
    require(record['kind']=='unique' and record['variant']=='regular'
            and record['name']==profile['name'] and record['slot']==profile['slot']
            and record.get('change_source')==profile['patch_source_id']
            and not any(envelope.get(k) for k in ('current_unique_profile','current_armour_profile_v2','current_armour_coexist_v2')),
            'Exact reconstructed armour row conflicts: '+id_)
    require(hashlib.sha256(json_bytes(envelope)).hexdigest()==profile['prior_detail_sha256'],
            'Exact reconstructed armour predecessor drift: '+id_)
    if profile['patch_source_id']:
        proof=envelope['sources'][profile['patch_source_id']]
        require(proof['kind']=='official' and proof['version']=='1.0.0' and id_ in proof['item_keys'],
                'Missing exact armour official patch source: '+id_)
    official={key for key,field in record['fields'].items() if field.get('status')=='official'
              and field.get('source')==profile['patch_source_id']}
    require(official==set(profile['exact_official_patch_fields']), 'Armour official field scope: '+id_)
    require(profile['requirements'].startswith('Requires: ') and profile['source_build']=='1.0.0b',
            'Exact armour requirements not verified: '+id_)
    mods=profile['explicit_modifiers']+profile['implicits']
    require(mods and len(mods)==len(set(mods)), 'Duplicate armour native modifier: '+id_)
    hide=profile['facts_display_once']; facts=envelope.get('current_unique_facts',[])
    require(len(hide)==len(facts) and all(x['fact'] in facts and x['native_text'] in profile['explicit_modifiers'] for x in hide)
            and len({x['native_text'] for x in hide})==len(hide),
            'Armour approved duplicate scope mismatch: '+id_)
    reviewed=profile['reviewed_display']
    require(all((x['replacement'] in profile['explicit_modifiers'] or
                 id_=='unique:the-coming-calamity:regular' and x['original'][0]=='Banner aura magnitudes'
                 and x['replacement']=='Banner Skills have (12-20)% increased Aura Magnitudes'
                 and x['replacement'] in profile['implicits'])
                and x['original'] in envelope.get('reviewed',[]) for x in reviewed)
            and len({tuple(x['original']) for x in reviewed})==len(reviewed),
            'Armour reviewed duplicate scope mismatch: '+id_)
    return profile


WEAPON_TOOLTIP_PIN = 'd3383290708f39a84b46bcdc72e74ca64d9b49d3939a8bc69cc459b6088ecb01'
WEAPON_STAT_KEYS = frozenset(('attackRate','critical','physical','physicalBeforeConversion','rangeMeters',
    'spirit','reloadSeconds','armour','block','energyShield','movementPercent','fire','cold'))

def load_weapon_tooltips(authored):
    file=authored/'data/item-current-weapon-tooltips.json'
    require(file.is_file() and not file.is_symlink(),'Missing reviewed current weapon tooltips')
    raw=file.read_bytes()
    require(hashlib.sha256(raw).hexdigest()==WEAPON_TOOLTIP_PIN,'Unreviewed named weapon tooltip pack')
    return decode(raw.decode('utf-8'))

def compile_weapon_tooltips(items,current_profiles,package):
    if package is None:return {}
    require(type(package) is dict and set(package)=={'schema','input_sha256','profiles','holds'}
        and package['schema']=='koc-verified-tooltip-1.0.0b'
        and package['input_sha256']=='af690a089c4830785e78bad4ff1d9d92c5730b33ef3ec09f5f1c52ec3821bee1'
        and type(package['profiles']) is dict and len(package['profiles'])==35
        and type(package['holds']) is dict and len(package['holds'])==5
        and set(package['holds']).isdisjoint(package['profiles']) and set(package['profiles']).isdisjoint(current_profiles),
        'Invalid weapon pack or exact profile overlap')
    expected={'name','slot','kind','variant','build','predecessor_sha256','preserved_change_source','unique_id','base_id',
              'base','primary_source','secondary_source','equip','equip_confidence','base_before_modifiers',
              'effective_current','implicits','grants','native','existing_grant_names','has_existing_native_facts'}
    ids=set()
    def scalar(v):return type(v) in (int,float) and float('-inf')<v<float('inf')
    def stat(v):
        return scalar(v) or (type(v) is list and len(v)==2 and all(scalar(q) or
            (type(q) is list and len(q)==2 and all(scalar(z) for z in q)) for q in v))
    def lines(x):
        return type(x) is list and all(type(v) is str and v.strip() and '<' not in v and '>' not in v and len(v)<=400 for v in x) and len(x)==len(set(x))
    for key,row in package['profiles'].items():
        old=items.get(key,{})
        require(type(row) is dict and set(row)==expected and key.startswith('unique:') and key.endswith(':regular')
            and (row['kind'],row['variant'],row['build'])==('unique','regular','1.0.0b')
            and row['slot'] in {'Bow','Crossbow','Dagger','Quarterstaff','Warstaff','Sceptre','Shield'}
            and isinstance(row['base'],str) and row['base'].strip()
            and (old.get('name'),old.get('slot'),old.get('kind'),old.get('variant'),old.get('change_source'))
              ==(row['name'],row['slot'],'unique','regular',row['preserved_change_source'])
            and not any(old.get(k) for k in ('renamed_to','historical_accessory_only','withdrawn_filter_notice'))
            and not any(n.get('type')=='removed' for n in old.get('filter_notices',[]))
            and old.get('identity_evidence',{}).get('status')!='discontinued_historical',
            'Invalid exact current named weapon context: '+key)
        require(type(row['unique_id']) is int and row['unique_id']>0 and row['unique_id'] not in ids
            and type(row['base_id']) is int and row['base_id']>0 and re.fullmatch(r'[0-9a-f]{64}',row['predecessor_sha256'])
            and re.fullmatch(r'https://vaal\.tools/uniques/[a-z0-9_]+/',row['primary_source'])
            and (row['secondary_source'] is None or re.fullmatch(r'https://poe2db\.tw/us/[A-Za-z0-9_]+',row['secondary_source'])),
            'Invalid exact named item source: '+key)
        ids.add(row['unique_id'])
        ref=old.get('current_item_reference')
        require(not ref or (ref['item_id'],ref['base'],ref['item_url'])==(row['unique_id'],row['base'],row['primary_source']),
            'Named weapon clashes with verified reference: '+key)
        require(row['existing_grant_names']==[g['name'] for g in (ref or {}).get('skills',[])],
            'Existing named weapon grants changed: '+key)
        equip=row['equip']
        require(type(equip) is dict and set(equip)=={'level','strength','dexterity','intelligence'}
            and type(equip['level']) is int and 1<=equip['level']<=100
            and all(type(equip[g]) is int and 0<=equip[g]<=500 for g in ('strength','dexterity','intelligence')),
            'Invalid named weapon equip stats: '+key)
        for table in (row['base_before_modifiers'],row['effective_current'] or {}):
            require(type(table) is dict and table.keys()<=WEAPON_STAT_KEYS and all(stat(n) for n in table.values()),
                'Invalid named weapon base/current stats: '+key)
        require(all(lines(row[k]) for k in ('native','grants','implicits','existing_grant_names')) and row['native'],
            'Invalid reviewed weapon modifier or grant: '+key)
    return package['profiles']


# Exact v1.0 weapon-table totals and matching implicit rows, cross-checked
# against the four typed splits on https://poe2db.tw/us/Traps.
# The source percentage splits the raw base total; it is not extra damage.
_TRAP_BASE_DAMAGE_SPLITS={
    "base:brazier-trap:regular": ("Brazier Trap", "FourTrap5", 2262, "fire", 35, (22,37), "brazier_trap"),
    "base:arsonist-s-trap:regular": ("Arsonist's Trap", "FourTrap5Endgame", 2273, "fire", 35, (59,98), "arsonist_s_trap"),
    "base:conduit-trap:regular": ("Conduit Trap", "FourTrap8", 2265, "lightning", 25, (20,59), "conduit_trap"),
    "base:voltaic-trap:regular": ("Voltaic Trap", "FourTrap8Endgame", 2275, "lightning", 25, (34,102), "voltaic_trap"),
}

# Raw versioned Spear rows 2106 and 3691 share implicit 1893 (50%
# Lightning). The observed raw base totals match PoE2DB's typed split.
_SPEAR_BASE_DAMAGE_SPLITS={
    "base:striking-spear:regular": ("Striking Spear", "FourSpear12", 2106, "lightning", 50, (27,106), "striking_spear"),
    "base:temple-spear:regular": ("Temple Spear", "FourSpear12Endgame", 3691, "lightning", 50, (34,135), "temple_spear"),
}

def attach_calculated_base_damage_splits(records, authored, observations, ranges, *, rows, slot, prefix, asset, key_name):
    # Non-production callers can omit the entire base-observations input.
    for key,(name,leaf,row,element,percent,total,slug) in rows.items():
        if key not in observations:
            continue
        item=records[key]
        raw=authored['items'][key]
        sample=observations[key]
        require((item.get('name'),item.get('kind'),item.get('slot'),item.get('variant'))==(name,'base',slot,'regular')
                and raw.get('metadata_id')==prefix+leaf
                and raw.get('base_row')==row and 'physical_damage_range' not in sample['fields']
                and not ranges.get(key,{}).get('current_elemental')
                and not item.get('renamed_to') and not item.get('identity_evidence')
                and not any(n.get('type')=='removed' for n in item.get('filter_notices',[])),
                'Inexact current '+slot+' split: '+key)
        observations[key]={**sample,key_name:{
            'physical':[n*(100-percent)/100 for n in total],
            'elemental':[n*percent/100 for n in total],
            'element':element, 'share':percent,
            'source':'https://vaal.tools/items/'+asset+slug+'/',
        }}


CANONICAL_SLOT_CONFIRMATIONS_PIN = 'e92926fc44df6f5062800927d9755f834cecf9f77d89515b8bb41c8c94afbf6d'

def load_canonical_slot_confirmations(authored):
    file=authored/'data/item-canonical-slot-confirmations.json'
    require(file.is_file() and not file.is_symlink(),'Missing exact named slot confirmations')
    data=file.read_bytes()
    require(hashlib.sha256(data).hexdigest()==CANONICAL_SLOT_CONFIRMATIONS_PIN,'Unreviewed named slot confirmations')
    return decode(data.decode('utf-8'))

def compile_canonical_slot_confirmations(doc,index_slots,package):
    if package is None:return {}
    require(type(package) is dict and set(package)=={'schema','scope','verifiedBaseIndex','capsulePins','slots','holds'}
            and package['schema']==1 and len(package['slots'])==40 and len(package['capsulePins'])==4
            and set(package['holds'])=={'unique:hand-of-the-lords:regular','unique:reach-of-night:regular','unique:the-river:regular'}
            and not set(package['holds']) & set(package['slots']), 'Invalid canonical slot confirmation scope')
    out={}
    for key,p in package['slots'].items():
        row=doc['items'].get(key,{})
        require(row.get('kind')=='unique' and row.get('variant')=='regular' and p['variant']=='regular'
                and p['previousCanonical']==row.get('slot')=='Unverified slot'
                and row.get('name')==p['name'] and row.get('change_source')==p['preservedOfficialChangeSource']
                and row.get('change_evidence')=='documented_change' and not row.get('renamed_to')
                and not row.get('identity_evidence') and not any(n['type']=='removed' for n in row.get('filter_notices',[]))
                and index_slots.get(key)==p['verifiedCanonical'] and p['verifiedCanonical']!='Unverified slot'
                and doc['index_slots'].get(key)==p['indexHint'],
                'Confirmed canonical slot no longer matches exact record/index identity: '+key)
        primary=p['namedSource'];second=p['secondNamedSource']
        require(re.fullmatch(r'https://vaal\.tools/uniques/[a-z0-9_]+/',primary)
                and (not second or re.fullmatch(r'https://poe2db\.tw/us/[A-Za-z0-9_-]+',second)
                or (key=='unique:silver-wolves-heirloom:regular' and second=='https://mobalytics.gg/poe-2/database/weapons/silver-wolves-heirloom'))
                and re.fullmatch(r'[0-9a-f]{64}',p['publicPredecessorSha256']),
                'Invalid exact slot confirmation source: '+key)
        out[key]={'id':key,'name':p['name'],'former':p['previousCanonical'],'current':p['verifiedCanonical'],
                  'source':primary}
    return out


WEAPON_FAMILIES_PIN = 'ecb49e166c12f8e9d5f8afd063350f3b5dc8122b1add4ee6d23b694e7c04036e'

def load_weapon_families(authored):
    file=authored/'data/item-current-weapon-families.json'
    require(file.is_file() and not file.is_symlink(),'Missing exact expanded named weapons')
    payload=file.read_bytes()
    require(hashlib.sha256(payload).hexdigest()==WEAPON_FAMILIES_PIN,'Unreviewed named weapon families')
    return decode(payload.decode('utf-8'))

def compile_weapon_families(items, profiles, primary, package):
    if package is None:return {}
    require(set(package)=={'version','familyPins','rows','notMigrated'} and package['version']=='1.0.0b'
            and len(package['familyPins'])==7 and len(package['rows'])==101
            and set(package['notMigrated'])=={'unique:shattered-moon:regular'}
            and not (set(package['rows']) & (set(package['notMigrated'])|set(profiles)|set(primary))),
            'Expanded weapon pack has an invalid population or overlap')
    typed={}
    for key,r in package['rows'].items():
        old=items[key]; ref=old.get('current_item_reference',{})
        require(r['origin'] in package['familyPins'] and old['kind']=='unique' and old['variant']=='regular'
                and (r['name'],r['slot'],r['officialChangeSource'],r['sourceBuild'])==
                (old['name'],old['slot'],old['change_source'],'1.0.0b')
                and r['slot']!='Unverified slot' and not old.get('renamed_to')
                and not any(n['type']=='removed' for n in old.get('filter_notices',[]))
                and old.get('identity_evidence',{}).get('status')!='discontinued_historical',
                'Invalid expanded current weapon scope: '+key)
        require(re.fullmatch(r'[0-9a-f]{64}',r['previousPublishedDetail'])
                and re.fullmatch(r'https://vaal\.tools/uniques/[a-z0-9_]+/',r['primary'])
                and (not r['secondary'] or re.fullmatch(r'https://poe2db\.tw/us/[A-Za-z0-9_]+',r['secondary']))
                and (not ref or (ref['item_id'],ref['base'],ref['item_url'])==(r['id'],r['base'],r['primary']))
                and r['existingGrantNames']==[g['name'] for g in ref.get('skills',[])],
                'Invalid exact expanded current item links: '+key)
        eq=r['equip']
        require(set(eq)=={'level','strength','dexterity','intelligence'}
                and (type(eq['level']) is int and 1<=eq['level']<=100 or key=='unique:riptide:regular' and eq['level'] is None)
                and all(type(eq[k]) is int and 0<=eq[k]<=500 for k in ('strength','dexterity','intelligence'))
                and set(r['rawBase'])<=WEAPON_STAT_KEYS|{'evasion'},'Invalid equip or base role: '+key)
        for a in ['native','implicits','grants','conditionalGrants','roleHeld','byCopy']:
            v=r[a]
            require(type(v) is list and len(set(v))==len(v) and all(isinstance(x,str) and x.strip() and '<' not in x and '>' not in x for x in v),
                    'Invalid exact weapon fact in '+key)
        require(not r['roleHeld'] or key=='unique:rearguard:regular','Unreviewed ambiguous modifier role')
        require(not r['byCopy'] or key in ('unique:cursecarver:regular','unique:sunsplinter:regular','unique:the-unborn-lich:regular'),
                'Unexpected weapon choice scope')
        typed[key]={'name':r['name'],'slot':r['slot'],'kind':'unique','variant':'regular','base':r['base'],
                    'build':r['sourceBuild'],'primary_source':r['primary'],'secondary_source':r['secondary'],
                    'preserved_change_source':r['officialChangeSource'],'equip':r['equip'],
                    'base_before_modifiers':r['rawBase'],'effective_current':None,'native':r['native'],'implicits':r['implicits'],
                    'grants':r['grants'],'existing_grant_names':r['existingGrantNames'],'conditional_grants':r['conditionalGrants'],
                    'by_copy':r['byCopy'],'role_held':r['roleHeld']}
    return typed


PROJECTED_NAMED_PROFILES_PIN='8c4ea9e0da4ba2e0271bce38325c3041bb0ed002408416d085730e6a16d2c40d'

def load_projected_named_profiles(authored):
    file=authored/'data/item-newly-slotted-current-profiles.json'
    require(file.is_file() and not file.is_symlink(),'Missing newly slotted named profiles')
    data=file.read_bytes()
    require(hashlib.sha256(data).hexdigest()==PROJECTED_NAMED_PROFILES_PIN,'Unreviewed newly slotted named profiles')
    return decode(data.decode('utf-8'))

def compile_projected_named_profiles(doc,profile_slots,already_full,already_current,package):
    if package is None:return {}
    require(type(package) is dict and set(package)=={'schema','pins','rows','blocked'} and package['schema']==1
            and len(package['rows'])==34 and len(package['pins'])==3 and len(package['blocked'])==9
            and not set(package['rows'])&(set(package['blocked'])|set(already_full)|set(already_current)),
            'Projected named profile conflicts with known exact profile/hold')
    valid={'weapon','armour','accessory'}
    result={}
    for id_,data in package['rows'].items():
        raw=doc['items'][id_];pro=profile_slots[id_]
        require(data['profile_kind'] in valid
          and (data['name'],data['slot'],data['kind'],data['variant'],data['build'],data['preserved_change_source'])==
              (raw['name'],pro['current'],'unique','regular','1.0.0b',raw['change_source'])
          and data['primary_source']==pro['source']
          and re.fullmatch(r'[a-f0-9]{64}',data['predecessor'])
          and re.fullmatch(r'https://vaal\.tools/uniques/[a-z0-9_]+/',data['primary_source'])
          and (not data['secondary_source'] or re.fullmatch(r'https://poe2db\.tw/us/[A-Za-z0-9_-]+',data['secondary_source']))
          and set(data['equip'])<={'level','strength','dexterity','intelligence'}
          and all(type(x) is int and 0<=x<=500 for x in data['equip'].values())
          and ('level' not in data['equip'] or 1<=data['equip']['level']<=100),
          'Invalid exact newly slotted Unique identity or equip evidence: '+id_)
        require(all(type(data[k]) is list and len(data[k])==len(set(data[k]))
                and all(type(x) is str and x.strip() and '<' not in x and '>' not in x for x in data[k])
                for k in ('native','implicits','grants','conditional_grants')) and data['native'],
                'Invalid exact newly slotted Unique modifiers: '+id_)
        result[id_]=data
    return result


RING_NATIVE21_PIN = 'fc65ee8d23d391e2595bc77bdc2b15f6e3811ada2aa34220b468d7f6a822355a'


def load_ring_native21(authored):
    path=authored/'data/item-current-ring-native21.json'
    require(path.is_file() and not path.is_symlink(), 'Missing or linked named Ring observations')
    raw=path.read_bytes()
    require(hashlib.sha256(raw).hexdigest()==RING_NATIVE21_PIN, 'Unreviewed named Ring observations')
    package=decode(raw.decode('utf-8'))
    require(set(package)=={'schema','rows'} and package['schema']==1
            and len(package['rows'])==11
            and sum(len(r['rows']) for r in package['rows'].values())==21,
            'Wrong named Ring observation scope')
    return package['rows']


def attach_named_accessory_native(envelope, proof, slot):
    record=envelope['record']
    key=envelope['id']
    require((record['name'],record['kind'],record['slot'],record['variant'],proof['version'])==
            (proof['name'],'unique',slot,'regular','1.0.0b')
            and record['fields']==proof['officialFields'] and envelope['sources']==proof['officialSources']
            and 'current_unique_profile' not in envelope
            and not record.get('historical_accessory_only'),
            'Wrong named accessory identity or official channel: '+key)
    require(hashlib.sha256(json_bytes(envelope)).hexdigest()==proof['prior'],
            'Named accessory predecessor changed: '+key)
    require(re.fullmatch(r'https://vaal\.tools/uniques/[a-z0-9_]+/',proof['source'])
            and re.fullmatch(r'https://poe2db\.tw/us/[A-Za-z0-9_]+',proof['corroboration'])
            and all(re.fullmatch(r'[0-9a-f]{64}',proof[s]) for s in ('sourceSHA','corroborationSHA')),
            'Wrong named accessory receipt source: '+key)
    prior=envelope.get('reviewed',[])
    seen={line[0].casefold() for line in prior}
    additions=[]
    for observation in proof['rows']:
        label,value,url=observation['row']
        if slot=='Jewel':
            require(observation['role']=='property' and url==proof['source']
                    and not label.startswith('Required level') and label.casefold() not in seen
                    and value.strip() and observation['evidence'].strip(),
                    'Duplicate or wrongly scoped named Jewel property: '+key)
        else:
            require(observation['role'] in ('implicit','explicit')
                    and ('(built-in)' in label)==(observation['role']=='implicit')
                    and not label.startswith('Required level') and label.casefold() not in seen
                    and url==proof['corroboration'] and value.strip() and observation['native'].strip()
                    and observation['native'] not in [m['text'] for m in envelope.get('current_unique_facts',[])],
                    'Duplicate or wrongly scoped named accessory line: '+key)
        seen.add(label.casefold())
        additions.append(observation['row'])
    return {**envelope,'reviewed':prior+additions}


def valid_named_level_hold(envelope, proof, slug, base_id, drop_level=1):
    return (envelope['id']==f'unique:{slug}:regular'
            and proof.get('equipHold')=={'reason':'display_fallback_matches_drop_level_only',
                                       'namedReqLevel':0,'regularBaseReqLevel':0,
                                       'regularBaseDropLevel':drop_level,'regularBaseId':base_id})

def load_named_ring_socket3(authored):
    path=authored/'data/item-named-ring-jewel-sockets3.json'
    require(path.is_file() and not path.is_symlink(), 'Missing or linked jewel-socket Ring evidence')
    raw=path.read_bytes()
    require(hashlib.sha256(raw).hexdigest()=='fc59c4e276f0211540281e5f4f1a82410583de3342840ab1e8b65caf5c15e5d1', 'Unreviewed jewel-socket Ring evidence')
    rows=decode(raw.decode('utf-8'))['rows']
    require(set(rows)=={'unique:eshtera-s-path:regular','unique:safrin-s-resolve:regular','unique:zaida-s-longevity:regular'}, 'Wrong jewel-socket Ring scope')
    return rows

def attach_named_ring_socket3(envelope, proof):
    rec=envelope['record']
    require(hashlib.sha256(json_bytes(envelope)).hexdigest()==proof['prior'] and
            (rec['name'],rec['kind'],rec['slot'],rec['variant'])==(proof['name'],'unique','Ring','regular') and
            proof['build']=='1.0.0b' and proof['socketCount']==1 and
            any(row[0]=='Compatible Jewels' and row[1]==proof['jewel']+' Jewels only' for row in envelope.get('reviewed',[])),
            'Named jewel-socket Ring predecessor changed: '+envelope['id'])
    identity={
        'unique:eshtera-s-path:regular':('Sapphire','Fire and Cold','Lightning','cold','eshteras-path','Eshteras_Path',False),
        'unique:safrin-s-resolve:regular':('Ruby','Cold and Lightning','Fire','fire','safrins-resolve','Safrins_Resolve',True),
        'unique:zaida-s-longevity:regular':('Emerald','Fire and Lightning','Cold','lightning','zaidas-longevity','Zaidas_Longevity',True),
    }[envelope['id']]
    jewel,pair,trigger,ancestor,slug,db,effective=identity
    stats=proof['namedProfile']
    require(proof['jewel']==jewel and stats['base']=='Ring' and
            stats['replaceReviewed']==[r for r in envelope['reviewed'] if r[0]!='How to get it'] and
            stats['explicit']==[
                '+5–10% to '+pair+' Resistances per equipped item with a '+trigger+' Resistance modifier',
                '10–20% increased Rarity of Items found','+10–20 to all Attributes',
            ] and (stats['rawBaseLevel'],stats['rawNamedLevel'],stats['dropLevel'],stats['displayLevel'])==(0,0,1,40) and
            stats['level']==(40 if effective else None) and
            stats['rollSource']=='https://poe2k.com/db/uniques/'+slug and
            stats['equipSource']==('https://poe2db.tw/us/'+db+'#:~:text=ItemFoundRarityIncrease' if effective else None) and
            stats['effectiveRequirement']==({'raw':50,'effective':40,'family':'ItemFoundRarityIncrease'} if effective else None) and
            stats['archiveId']=='unique:sekhema-s-resolve-'+ancestor+':regular' and
            stats['historySource']=='https://www.pathofexile.com/forum/view-thread/3932540#:~:text=The%20Sekhema%27s%20Resolve%20Unique%20Rings',
            'Named jewel-socket Ring exact stats, displayed/effective equip or archive identity changed: '+envelope['id'])
    return {k:v for k,v in proof.items() if k not in ('prior','name')}

def load_named_jewel_examples2(authored):
    path=authored/'data/item-named-jewel-roll-examples2.json'
    require(path.is_file() and not path.is_symlink(), 'Missing or linked named Jewel example evidence')
    raw=path.read_bytes()
    require(hashlib.sha256(raw).hexdigest()=='9795aae1a2752cae7e6c30174eb84103f4471fe906079ec18f6a6c8d9d052c11', 'Unreviewed named Jewel example evidence')
    rows=decode(raw.decode('utf-8'))['rows']
    require(set(rows)=={'unique:against-the-darkness:regular','unique:heart-of-the-well:regular'}, 'Wrong Jewel example scope')
    return rows

def attach_named_jewel_examples2(envelope, proof):
    rec=envelope['record']
    require(hashlib.sha256(json_bytes(envelope)).hexdigest()==proof['prior'] and
            (rec['name'],rec['kind'],rec['slot'],rec['variant'])==(proof['name'],'unique','Jewel','regular') and
            proof['version']=='1.0' and envelope.get('current_accessory_base',{}).get('base')==proof['base'] and
            len(proof['examples'])==3, 'Named Jewel example predecessor changed: '+envelope['id'])
    return {k:v for k,v in proof.items() if k not in ('prior','name')}

def load_named_ring_full4(authored):
    path=authored/'data/item-named-ring-native-full4.json'
    require(path.is_file() and not path.is_symlink(), 'Missing or linked named Ring profiles')
    raw=path.read_bytes()
    require(hashlib.sha256(raw).hexdigest()=='d40da329c04daee3c830ee2b36cae2574912cbd8c0abf5ad9443278efa513cb5', 'Unreviewed named Ring profiles')
    rows=decode(raw.decode('utf-8'))['rows']
    require(set(rows)=={'unique:andvarius:regular','unique:blackheart:regular','unique:death-rush:regular','unique:ming-s-heart:regular','unique:original-sin:regular','unique:seed-of-cataclysm:regular','unique:the-taming:regular','unique:berek-s-grip:regular','unique:berek-s-pass:regular','unique:berek-s-respite:regular','unique:perandus-seal:regular','unique:vigilant-view:regular','unique:snakepit:regular','unique:venopuncture:regular','unique:icefang-s-orbit:regular'}, 'Wrong named Ring scope')
    return rows

def attach_named_ring_full4(envelope, proof):
    rec=envelope['record']
    old_source=(envelope.get('before_comparisons') or {}).get('source')
    ailment={
        'unique:venopuncture:regular':('venopuncture','venopuncture','Venopuncture','ChilledWhileBleeding',271),
        'unique:icefang-s-orbit:regular':('icefang_orbit','icefang-orbit','Icefang_Orbit','ChilledWhilePoisoned',272),
    }.get(envelope['id'])
    require(old_source==({
        'unique:seed-of-cataclysm:regular':'https://pathofexile2.com/community/post/683#:~:text=Seed%20of%20Cataclysm',
        'unique:venopuncture:regular':'https://pathofexile2.com/community/post/683#:~:text=Venopuncture',
        'unique:icefang-s-orbit:regular':'https://pathofexile2.com/community/post/683#:~:text=Icefang%27s%20Orbit',
    }.get(envelope['id'])),
            'Named Ring old-copy comparison changed: '+envelope['id'])
    require(hashlib.sha256(json_bytes(envelope)).hexdigest()==proof['prior'] and
            (rec['name'],rec['kind'],rec['slot'],rec['variant'])==(proof['name'],'unique','Ring','regular') and
            proof['build']=='1.0.0b' and not any(k in envelope for k in (
                'current_unique_profile','current_projected_tooltip','current_named_ring_copies')) and
            ('current_accessory_base' not in envelope or ailment and envelope['current_accessory_base']['source']==proof['source']
             and not envelope['current_accessory_base']['replaceReviewed']) and
            len(proof['implicit'])==1 and (len(proof['explicit'])==6 if envelope['id'] in ('unique:vigilant-view:regular','unique:venopuncture:regular')
                else len(proof['explicit'])==7 if envelope['id']=='unique:snakepit:regular'
                else len(proof['explicit']) in (3,4,5)) and
            ((proof['level'] is None and (valid_named_level_hold(envelope, proof, 'blackheart', 2619) or
              valid_named_level_hold(envelope, proof, 'seed-of-cataclysm', 2620))) or
             (type(proof['level']) is int and proof['level']>0 and not proof.get('equipHold') and
              any(r[0]=='Required level' and r[1]==str(proof['level']) for r in envelope.get('reviewed',[])))),
            'Named Ring profile predecessor changed: '+envelope['id'])
    berek={
        'unique:berek-s-grip:regular':('grip','Cold and Lightning','Shocked',423),
        'unique:berek-s-pass:regular':('pass','Fire and Cold','Chilled',424),
        'unique:berek-s-respite:regular':('respite','Fire and Lightning','Ignited',425),
    }.get(envelope['id'])
    if berek:
        slug,pair,ground,uid=berek
        require((proof['uniqueId'],proof['base'],proof['level'],proof['implicit'])==
                  (uid,'Two-Stone Ring',42,['+12–16% to '+pair+' Resistances'])
                and proof['baseVariant']=='base:two-stone-ring-'+pair.lower().replace(' ','-')+'-resistance:regular'
                and proof['source']=='https://vaal.tools/uniques/berek_s_'+slug+'/'
                and proof['corroboration']=='https://poe2k.com/db/uniques/bereks-'+slug
                and proof['explicit'][-1]=='Wind Skills that can be boosted by Elemental Ground Surfaces count as boosted by '+ground+' Ground.'
                and proof['equipProof']=={
                    'source':'https://poe2db.tw/us/Bereks_'+slug.title()+'#:~:text='+ground+'GroundOnWindSkills',
                    'modifierFamily':ground+'GroundOnWindSkills','modRequirement':53,'effectiveLevel':42,
                    'rawNamedRequirement':0,'rawBaseRequirement':0,'baseDropLevel':35,
                    'primaryDisplay':42,'independentDisplay':42,
                },'Wrong current Berek ground, base variant or effective equip witness: '+envelope['id'])
    elif ailment:
        v,k,db,family,uid=ailment
        require((proof['uniqueId'],proof['base'],proof['level'],proof['implicit'])==
                  (uid,'Iron Ring',36,['Adds 1 to 4 Physical Damage to Attacks'])
                and proof['source']=='https://vaal.tools/uniques/'+v+'/'
                and proof['corroboration']=='https://poe2k.com/db/uniques/'+k
                and proof['equipProof']=={
                    'source':'https://poe2db.tw/us/'+db+'#:~:text='+family,
                    'modifierFamily':family,'modRequirement':45,'effectiveLevel':36,
                    'rawNamedRequirement':0,'rawBaseRequirement':0,'baseDropLevel':1,
                    'primaryDisplay':36,'independentDisplay':36,'baseId':2619,
                } and (v!='venopuncture' or proof['explicit'][3:5]==[f['text'] for f in envelope['current_unique_facts']]),
                'Wrong current ailment Ring effective requirement or native Chill: '+envelope['id'])
    elif envelope['id'] in ('unique:perandus-seal:regular','unique:vigilant-view:regular','unique:snakepit:regular','unique:original-sin:regular'):
        slug,base,db,level,mod,uid,bid,family,implicit={
            'unique:perandus-seal:regular':('perandus-seal','Gold Ring','Perandus_Seal',40,50,176,2628,
                                         'ItemFoundRarityIncrease','6–15% increased Rarity of Items found'),
            'unique:vigilant-view:regular':('vigilant-view','Emerald Ring','Vigilant_View',26,33,274,2625,
                                         'IncreasedAccuracy','+120–160 to Accuracy Rating'),
            'unique:snakepit:regular':('snakepit','Pearl Ring','Snakepit',32,40,175,2626,
                                       'IncreasedCastSpeed','7–10% increased Cast Speed'),
            'unique:original-sin:regular':('original-sin','Amethyst Ring','Original_Sin',20,25,171,2624,
                                           'ChaosResistance','+7–13% to Chaos Resistance'),
        }[envelope['id']]
        require((proof['uniqueId'],proof['base'],proof['level'],proof['implicit'])==(uid,base,level,[implicit])
                and proof['source']=='https://vaal.tools/uniques/'+slug.replace('-','_')+'/'
                and proof['corroboration']==('https://poe2k.com/db/uniques/snakepit' if slug=='snakepit'
                     else 'https://poe2k.com/db/uniques/original-sin' if slug=='original-sin'
                     else 'https://mobalytics.gg/poe-2/database/rings/'+slug)
                and (slug!='snakepit' or proof['explicit'][2:]==[
                     f['text'] for f in envelope['current_unique_facts'] if f['current_source']=='https://poe2db.tw/us/Snakepit'
                     and f['reference_source'].startswith('https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.26.0/')
                ])
                and proof['equipProof']=={
                    'source':'https://poe2db.tw/us/'+db+'#:~:text='+family,
                    'modifierFamily':family,'modRequirement':mod,'effectiveLevel':level,
                    'rawNamedRequirement':0,'rawBaseRequirement':0,'baseDropLevel':level,
                    'primaryDisplay':level,'independentDisplay':level,'baseId':bid,
                },'Wrong current named Ring effective modifier requirement: '+envelope['id'])
    else:
        require('equipProof' not in proof and 'baseVariant' not in proof,'Unexpected named Ring equip or base witness')
    return {k:v for k,v in proof.items() if k not in ('prior','name')}

def load_serpent_hatch(authored):
    path=authored/'data/item-serpents-egg-hatch.json'
    require(path.is_file() and not path.is_symlink(), 'Missing or linked Serpent’s Egg hatch evidence')
    raw=path.read_bytes()
    require(hashlib.sha256(raw).hexdigest()=='58178b6469ab5490e350e903cf312a9d61405a5b8df253c035589b5ce574680d', 'Unreviewed Serpent’s Egg hatch evidence')
    return decode(raw.decode('utf-8'))

def attach_serpent_hatch(envelope, proof):
    rec=envelope['record']
    require(hashlib.sha256(json_bytes(envelope)).hexdigest()==proof['prior'] and
            envelope['id']==proof['id']=='unique:serpent-s-egg:regular' and
            (rec['name'],rec['kind'],rec['slot'],rec['variant'])==(proof['name'],'unique','Amulet','regular') and
            proof['build']=='1.0.0' and proof['range']==[1,2] and
            proof['types']==['Chaos','Cold','Fire','Lightning','Physical'] and
            rec['fields']['incubation_kills']['value']=='Kill 1,000 monsters while wearing the amulet to hatch the new modifier.' and
            rec['fields']['new_copy_policy']['value']=='Existing copies cannot hatch.' and
            any(r[:3]==['Required level','35','https://poe2db.tw/us/Serpents_Egg'] for r in envelope.get('reviewed',[])) and
            proof['equipWitness']=={
                'rawSource':'https://vaal.tools/uniques/serpent_s_egg/','namedReqLevel':0,
                'regularBaseReqLevel':0,'regularBaseDropLevel':35,'regularBaseId':2608,
                'primaryDisplay':35,'independentDisplay':35,'version':'1.0.0b','uniqueId':156,
                'modifierFamily':'ItemFoundRarityIncrease','modifierRequirement':44,'effectiveRequirement':35,
                'source':'https://poe2db.tw/us/Serpents_Egg#:~:text=ItemFoundRarityIncrease',
            },
            'Serpent’s Egg hatch predecessor or exact effective requirement changed')
    return {k:v for k,v in proof.items() if k not in ('id','prior','name')}

def load_named_amulet_full3(authored):
    path=authored/'data/item-named-amulet-native-full3.json'
    require(path.is_file() and not path.is_symlink(), 'Missing or linked named Amulet profiles')
    raw=path.read_bytes()
    require(hashlib.sha256(raw).hexdigest()=='799f7621ea5f12eba67656435ad2e3d77224ed88108825e834940fe078f33ab8', 'Unreviewed named Amulet profiles')
    rows=decode(raw.decode('utf-8'))['rows']
    require(set(rows)=={'unique:astramentis:regular','unique:defiance-of-destiny:regular','unique:eye-of-chayula:regular','unique:the-everlasting-gaze:regular','unique:the-pandemonius:regular','unique:yoke-of-suffering:regular','unique:revered-resin:regular','unique:rondel-of-fragility:regular','unique:xoph-s-blood:regular','unique:carnage-heart:regular','unique:hinekora-s-sight:regular','unique:surefooted-sigil:regular','unique:ligurium-talisman:regular','unique:fixation-of-yix:regular','unique:idol-of-uldurn:regular','unique:strugglescream:regular'}, 'Wrong named Amulet scope')
    return rows

def attach_named_amulet_full3(envelope, proof):
    rec=envelope['record']
    exact_old_sources={
        'unique:revered-resin:regular':'https://pathofexile2.com/community/post/683#:~:text=Revered%20Resin',
        'unique:rondel-of-fragility:regular':'https://pathofexile2.com/community/post/683#:~:text=Rondel%20of%20Fragility',
    }
    old=envelope.get('before_comparisons')
    requirements={
        'unique:carnage-heart:regular':('Amber Amulet','Carnage_Heart','Strength',10,8),
        'unique:hinekora-s-sight:regular':('Stellar Amulet','Hinekoras_Sight','AllAttributes',31,24),
        'unique:surefooted-sigil:regular':('Jade Amulet','Surefooted_Sigil','Dexterity',10,8),
        'unique:ligurium-talisman:regular':('Lapis Amulet','Ligurium_Talisman','LifeRegeneration',44,35),
        'unique:fixation-of-yix:regular':('Stellar Amulet','Fixation_of_Yix','AllAttributes',31,24),
        'unique:idol-of-uldurn:regular':('Crimson Amulet','Idol_of_Uldurn','Limit',30,24),
        'unique:strugglescream:regular':('Stellar Amulet','Strugglescream','MultipleEnchantmentsAllowed',66,52),
        'unique:revered-resin:regular':('Amber Amulet','Revered_Resin','Strength',10,8),
        'unique:rondel-of-fragility:regular':('Lunar Amulet','Rondel_of_Fragility','IncreasedEnergyShield',18,14),

    }.get(envelope['id'])
    if requirements:
        base,db,family,raw,level=requirements
        source_ids={
            'unique:revered-resin:regular':(144,2601),
            'unique:rondel-of-fragility:regular':(149,2604),
        }.get(envelope['id'])
        require((not source_ids and 'heldDisplayWitness' not in proof or source_ids and
                proof['heldDisplayWitness']=={'namedId':source_ids[0],'baseId':source_ids[1],
                    'namedReqLevel':0,'baseReqLevel':0,'dropLevel':level,'primaryDisplay':level,'independentDisplay':level})
                and proof['base']==base and proof['level']==level and
                (rec['change_evidence']=='documented_change' or envelope['id'] in
                 ('unique:fixation-of-yix:regular','unique:idol-of-uldurn:regular') and rec['change_source'] is None)
                and rec['change_source']==proof['officialChange'] and (old or {}).get('source')==proof['preserveHistorical']
                and proof['equipWitness']=={'source':'https://poe2db.tw/us/'+db+'#:~:text='+family,
                  'rawModifierRequirement':raw,'effectiveRequirement':level,'modifierFamily':family}
                and all(f['text'] in proof['explicit'] or f['text'] in proof['implicit']
                        for f in envelope.get('current_unique_facts',[])),
                'Wrong explicit Amulet equip/official predecessor: '+envelope['id'])
    require((old or {}).get('source')==(proof['preserveHistorical'] if requirements else exact_old_sources.get(envelope['id'])) and
            (old is None or old['kind']=='ggg_patch_comparison' and old['name']==rec['name'] and old['variant']=='regular'),
            'Named Amulet old-copy comparison changed: '+envelope['id'])

    require(hashlib.sha256(json_bytes(envelope)).hexdigest()==proof['prior'] and
            (rec['name'],rec['kind'],rec['slot'],rec['variant'])==(proof['name'],'unique','Amulet','regular') and
            proof['build']=='1.0.0b' and not any(k in envelope for k in (
                'current_unique_profile','current_projected_tooltip','current_named_ring_copies')) and
            ('current_accessory_base' not in envelope or envelope['id'] in ('unique:surefooted-sigil:regular','unique:ligurium-talisman:regular',
                'unique:fixation-of-yix:regular','unique:idol-of-uldurn:regular')
             and envelope['current_accessory_base']['source']==proof['source']
             and not envelope['current_accessory_base']['replaceReviewed']) and
            len(proof['implicit'])==1 and
            (len(proof['explicit'])==6 if envelope['id']=='unique:fixation-of-yix:regular'
             else len(proof['explicit'])==1 if envelope['id']=='unique:strugglescream:regular' else len(proof['explicit']) in (2,3,4,5)) and
            (proof.get('instillHistory')=={'version':'0.4.0','previousAdditional':2,'currentAdditional':3,
             'source':'https://www.pathofexile.com/forum/view-thread/3883495#:~:text=Strugglescream%20now%20has'}
             if envelope['id']=='unique:strugglescream:regular' else 'instillHistory' not in proof) and
            proof.get('grants',[])=={'unique:ligurium-talisman:regular':['Self Sacrifice'],'unique:the-everlasting-gaze:regular':['Blessing of Lunaris'],'unique:the-pandemonius:regular':['Heart of Ice'],'unique:rondel-of-fragility:regular':['Empower Medallion']}.get(envelope['id'],[]) and
            ((proof['level'] is None and (valid_named_level_hold(envelope, proof, 'the-everlasting-gaze', 2600))) or
             (type(proof['level']) is int and proof['level']>0 and not proof.get('equipHold') and
              any(r[0]=='Required level' and r[1]==str(proof['level']) for r in envelope.get('reviewed',[])))),
            'Named Amulet profile predecessor changed: '+envelope['id'])
    return {k:v for k,v in proof.items() if k not in ('prior','name')}

def load_current_armour_variants(authored):
    path=authored/'data/item-current-armour-variants.json'
    payload=path.read_bytes()
    require(hashlib.sha256(payload).hexdigest()=='6c8a083d93d067857b3327fa1336c9c46ebd2f00d0545bdea5ad1ae94ff0797a', 'Unexpected current Unique armour variant evidence')
    return decode(payload.decode('utf-8'))['rows']

def attach_current_armour_variant(envelope, proof):
    record=envelope['record']
    require(hashlib.sha256(json_bytes(envelope)).hexdigest()==proof['prior_shard_sha256'] and
            all(record[key]==proof[key] for key in ('name','slot','kind','variant')) and
            record.get('change_source')==proof['expected_change_source'] and
            record.get('identity_evidence',{}).get('status')==proof['expected_archive_status'],
            'Current named armour evidence refuses a different predecessor: '+envelope['id'])
    gear=proof['equipment']
    held=gear.get('equipLevelHold')
    if held:
        expected={'unique:the-vertex:regular':(2436,33),'unique:atziri-s-splendour:regular':(2705,65),
                  'unique:the-auspex:regular':(2320,61),'unique:vow-of-noama:regular':(2371,28),'unique:morior-invictus:regular':(2704,65),'unique:loreweave:regular':(2366,43),
                  'unique:voll-s-protector:regular':(2847,59)}.get(envelope['id'])
        require(expected and held=={'reason':'display_fallback_matches_drop_level_only','namedReqLevel':0,
                                   'regularBaseReqLevel':0,'regularBaseDropLevel':expected[1],'regularBaseId':expected[0]}
                and gear['requires']['level']==expected[1] and
                (gear['requires'].get('no_attributes') is True or
                 envelope['id']=='unique:the-auspex:regular' and gear['requires'].get('dex')==226 or
                 envelope['id']=='unique:vow-of-noama:regular' and (gear['requires'].get('dex'),gear['requires'].get('int'))==(26,26) or
                 envelope['id']=='unique:morior-invictus:regular' and gear['base']=='Grand Regalia' and all(gear['requires'].get(k)==41 for k in ('str','dex','int')) or
                 envelope['id']=='unique:loreweave:regular' and gear['base']=='Ornate Ringmail' and (gear['requires'].get('str'),gear['requires'].get('int'))==(45,45) or
                 envelope['id']=='unique:voll-s-protector:regular' and gear['base']=='Plated Vestments' and (gear['requires'].get('str'),gear['requires'].get('int'))==(52,52)),
                'Named armour requirement hold scope changed')
    if 'built_in_augment_sockets' in gear:
        require((envelope['id']=='unique:atziri-s-splendour:regular' and gear['built_in_augment_sockets']==6 and
                 'Only Soul Cores can be socketed in this item' in proof['native']['explicit']) or
                (envelope['id']=='unique:morior-invictus:regular' and gear['base']=='Grand Regalia' and
                 gear['built_in_augment_sockets']==4 and proof['native']['explicit']==['Rolls three random socket modifiers.'] and
                 'https://poe2db.tw/Augment#:~:text=Morior%20Invictus%20Grand%20Regalia' in proof['sources']), 'Named armour socket scope changed')
    profile={key:proof[key] for key in ('name','slot','kind','variant','source_build','sources','mode','variant_key','section_label','equipment','native')}
    if 'context_note' in proof:
        profile['context_note']=proof['context_note']
    if 'alternative_variants' in proof:
        profile['alternative_variants']=proof['alternative_variants']
    if 'ring_example' in proof:
        require(envelope['id']=='unique:loreweave:regular' and gear['base']=='Ornate Ringmail' and proof['native'] is None and
                proof['ring_example']=={'ring':'Glowswarm','guard_seconds':4,'source':'https://poe2db.tw/us/Loreweave#:~:text=Using%20a%20Mana%20Flask%20grants%20Guard',
                                       'historical_patch':'0.5.3','historical_source':'https://www.pathofexile.com/forum/view-thread/3968601#:~:text=is%20possible%20when%20found%20on%20the%20Loreweave'},
                'Wrong Loreweave named ring example')
        profile['ring_example']=proof['ring_example']
    if proof['mode']=='current_exact_variant':
        # Do not promote a grant level shown by only one secondary source.
        profile['native']={**profile['native'],'grant':{'name':profile['native']['grant']['name']}}
    return profile

def load_amulet_native17(authored):
    path=authored/'data/item-current-amulet-native17.json'
    require(path.is_file() and not path.is_symlink(), 'Missing or linked named Amulet observations')
    raw=path.read_bytes()
    require(hashlib.sha256(raw).hexdigest()=='d1b9aecd28c8f6721842eabb90e48997670e053172c0362de6ef9812cb7925a2', 'Unreviewed named Amulet observations')
    package=decode(raw.decode('utf-8'))
    require(set(package)=={'schema','rows'} and package['schema']==1
            and len(package['rows'])==7 and sum(len(r['rows']) for r in package['rows'].values())==17,
            'Wrong named Amulet observation scope')
    return package['rows']

def load_named_body_equip20(authored):
    p=authored/'data/item-named-body-armour-equip20.json'
    require(p.is_file() and not p.is_symlink(), 'Missing or linked confirmed named armour gates')
    raw=p.read_bytes()
    require(hashlib.sha256(raw).hexdigest()=='3b2603113c17faf6b8e4cdaf8d760890423749d2d78bc78ee7de748d5c1ac6a7',
            'Unreviewed named armour gates')
    rows=decode(raw.decode('utf-8'))['rows']
    require(len(rows)==20, 'Unexpected named armour gate scope')
    return rows

def attach_named_body_equip20(envelope, proof):
    rec=envelope['record']
    ref=envelope.get('current_unique_profile',{})
    require(hashlib.sha256(json_bytes(envelope)).hexdigest()==proof['prior'] and
            (rec['name'],rec['kind'],rec['slot'],rec['variant'])==(proof['name'],'unique','Body armour','regular') and
            ref.get('evidence')=='pob_repoe' and ref.get('base')==proof['base'] and
            ref.get('base_equip')==proof['baseEquip'] and
            re.fullmatch(r'https://vaal\.tools/uniques/[a-z0-9_]+/',proof['source']) and
            proof['corroboration']=='https://poe2db.tw/Body_Armours', 'Named armour gate predecessor changed: '+envelope['id'])
    return {'base':proof['base'],'equip':proof['namedEquip'],'source':proof['source'],'corroboration':proof['corroboration']}

NAMED_ARMOUR_CATEGORY_SOURCES={
    'Helmet':'https://poe2db.tw/us/Helmets',
    'Gloves':'https://poe2db.tw/us/Gloves',
    'Boots':'https://poe2db.tw/us/Boots',
}

def load_named_armour_equip42(authored):
    path=authored/'data/item-named-armour-equip42.json'
    require(path.is_file() and not path.is_symlink(), 'Missing or linked current named armour equip evidence')
    data=path.read_bytes()
    require(hashlib.sha256(data).hexdigest()=='67bed95d65532ee9eec8888df883f005e6bc5d515cca784d7b0c541f57f50f23','Unreviewed named armour equip evidence')
    rows=decode(data.decode('utf-8'))['rows']
    require(len(rows)==42 and all(sum(row['slot']==slot for row in rows.values())==count for slot,count in
            {'Helmet':22,'Gloves':12,'Boots':8}.items()),'Unexpected named armour equip scope')
    return rows

def attach_named_armour_equip42(envelope, proof):
    rec=envelope['record']
    ref=envelope.get('current_unique_profile',{})
    require(hashlib.sha256(json_bytes(envelope)).hexdigest()==proof['prior'] and
            (rec['name'],rec['kind'],rec['slot'],rec['variant'])==(proof['name'],'unique',proof['slot'],'regular') and
            ref.get('evidence')=='pob_repoe' and ref.get('base')==proof['base'] and
            ref.get('base_equip')==proof['baseEquip']==proof['namedEquip'] and
            re.fullmatch(r'https://vaal\.tools/uniques/[a-z0-9_]+/',proof['source']) and
            NAMED_ARMOUR_CATEGORY_SOURCES.get(proof['slot'])==proof['corroboration'],
            'Named armour equip predecessor changed: '+envelope['id'])
    return {'base':proof['base'],'equip':proof['namedEquip'],'source':proof['source'],'corroboration':proof['corroboration']}

def load_named_ranged_equip3(authored):
    path=authored/'data/item-named-ranged-equip3.json'
    require(path.is_file() and not path.is_symlink(), 'Missing or linked named ranged weapon equip evidence')
    raw=path.read_bytes()
    require(hashlib.sha256(raw).hexdigest()=='c654a400e62b45bea0f5b392a0995f1b7c983a374027a5bbacd528a4ae3c5bd0', 'Unreviewed named ranged weapon equip evidence')
    rows=decode(raw.decode('utf-8'))['rows']
    require(set(rows)=={'unique:lioneye-s-glare:regular','unique:quill-rain:regular','unique:splinterheart:regular','unique:rampart-raptor:regular'}, 'Wrong named ranged weapon scope')
    return rows

def attach_named_ranged_equip3(envelope, proof):
    rec=envelope['record']
    profile=envelope.get('current_unique_profile',{})
    require(hashlib.sha256(json_bytes(envelope)).hexdigest()==proof['prior'] and
            (rec['name'],rec['kind'],rec['slot'],rec['variant'])==(proof['name'],'unique',proof['slot'],'regular') and
            profile.get('evidence')=='pob_repoe' and profile.get('base')==proof['base'] and
            profile.get('base_equip')==proof['equip'], 'Named ranged weapon gate predecessor changed: '+envelope['id'])
    return {key:value for key,value in proof.items() if key in ('base','equip','source','corroboration') and value}

def load_named_held_armour_equip3(authored):
    path=authored/'data/item-named-held-armour-equip3.json'
    require(path.is_file() and not path.is_symlink(), 'Missing or linked named held armour equip evidence')
    raw=path.read_bytes()
    require(hashlib.sha256(raw).hexdigest()=='c9fe48bccc0cf857aa1d4e9ef27db11c1128833b58cdccb989263b7c1b2b49ec', 'Unreviewed named held armour equip evidence')
    rows=decode(raw.decode('utf-8'))['rows']
    require(set(rows)=={'unique:corpsewade:regular','unique:the-rat-cage:regular','unique:vis-mortis:regular'}, 'Wrong named held armour scope')
    return rows

def attach_named_held_armour_equip3(envelope, proof):
    rec=envelope['record']
    profile=envelope.get('current_unique_profile',{})
    require(hashlib.sha256(json_bytes(envelope)).hexdigest()==proof['prior'] and
            (rec['name'],rec['kind'],rec['slot'],rec['variant'])==(proof['name'],'unique',proof['slot'],'regular') and
            profile.get('evidence')=='pob_repoe' and profile.get('base')==proof['base'] and
            profile.get('base_equip')==proof['baseEquip'], 'Named held armour gate predecessor changed: '+envelope['id'])
    return {key:value for key,value in proof.items() if key in ('base','equip','source','corroboration') and value}


def load_named_talisman_shyaba_equip3(authored):
    path=authored/'data/item-named-talisman-shyaba-equip3.json'
    require(path.is_file() and not path.is_symlink(), 'Missing or linked named Talisman/Shyaba equip evidence')
    raw=path.read_bytes()
    require(hashlib.sha256(raw).hexdigest()=='d7fe974847c8b773ec42d07c711818b544b8dad1c488d1226e07a85fec214cf4', 'Unreviewed named Talisman/Shyaba equip evidence')
    rows=decode(raw.decode('utf-8'))['rows']
    require(set(rows)=={'unique:surge-of-the-tide:regular','unique:the-flesh-poppet:regular','unique:shyaba:regular'}, 'Wrong named Talisman/Shyaba scope')
    return rows

def attach_named_talisman_shyaba_equip3(envelope, proof):
    rec=envelope['record']
    profile=envelope.get('current_unique_profile',{})
    require(hashlib.sha256(json_bytes(envelope)).hexdigest()==proof['prior'] and
            (rec['name'],rec['kind'],rec['slot'],rec['variant'])==(proof['name'],'unique',proof['slot'],'regular') and
            profile.get('evidence')=='pob_repoe' and profile.get('base')==proof['base'] and
            profile.get('base_equip')==proof['baseEquip'], 'Named Talisman/Shyaba gate predecessor changed: '+envelope['id'])
    return {key:value for key,value in proof.items() if key in ('base','equip','source','corroboration') and value}


def load_named_focus_equip4(authored):
    path=authored/'data/item-named-focus-equip4.json'
    require(path.is_file() and not path.is_symlink(), 'Missing or linked named Focus equip evidence')
    raw=path.read_bytes()
    require(hashlib.sha256(raw).hexdigest()=='632e8363a0ddc1211be6249a09b3cece6942af2cc62193befa90c52efb5a6847', 'Unreviewed named Focus equip evidence')
    rows=decode(raw.decode('utf-8'))['rows']
    require(set(rows)=={'unique:apep-s-supremacy:regular','unique:deathrattle:regular','unique:serpent-s-lesson:regular','unique:the-eternal-spark:regular'}, 'Wrong named Focus scope')
    return rows

def attach_named_focus_equip4(envelope, proof):
    rec=envelope['record']
    profile=envelope.get('current_unique_profile',{})
    require(hashlib.sha256(json_bytes(envelope)).hexdigest()==proof['prior'] and
            (rec['name'],rec['kind'],rec['slot'],rec['variant'])==(proof['name'],'unique','Focus','regular') and
            profile.get('evidence')=='pob_repoe' and profile.get('base')==proof['base'] and
            ((profile.get('base_equip')==proof['equip'] and not proof.get('equipHold')) or
             (proof['equip']=={} and profile.get('base_equip')=={'level':1} and
              valid_named_level_hold(envelope,proof,'deathrattle',2575))), 'Named Focus gate predecessor changed: '+envelope['id'])
    return {key:value for key,value in proof.items() if key in ('base','equip','source','corroboration','equipHold') and value}

def load_item_launch_status11223(authored):
    f=authored/'data/item-launch-availability-11223.json'
    require(f.is_file() and not f.is_symlink(), 'Missing or linked official launch-status evidence')
    v=f.read_bytes()
    require(hashlib.sha256(v).hexdigest()=='dc46724c72c27f92f1746ef00d61c57266df22f59ce07f24c3141b9009322ef6','Unreviewed launch-status evidence')
    rows=decode(v.decode('utf-8'))
    require(sum(x['state']=='disabled_at_launch_reenable_planned' for x in rows.values())==5
            and sum(x['state']=='held_out_no_date' for x in rows.values())==1 and len(rows)==6,'Wrong launch-status coverage')
    return rows

def official_launch_status11223(envelope, proof):
    record=envelope['record']
    require(record['kind']=='unique' and record['variant']=='regular' and record['name']==proof['name'] and
            record.get('change_source')==proof['source'],'Wrong item identity for its official launch status: '+envelope['id'])
    return {'name':proof['name'],'source':'https://pathofexile2.com/news/11223',
            'announced':'2026-12-16T04:45:35Z','state':proof['state']}

def load_named_jewels_belts9(authored):
    path=authored/'data/item-current-jewels-belts9.json'
    require(path.is_file() and not path.is_symlink(),'Missing or linked named Belt/Jewel evidence')
    data=path.read_bytes()
    require(hashlib.sha256(data).hexdigest()=='5bdcef0559fb4d4dd9a3839d9c96f0ed47322485b7a429ed1e30df2925dfc40d','Unreviewed named Belt/Jewel evidence')
    rows=decode(data.decode('utf-8'))['rows']
    require(len(rows)==10 and sum(len(v['rows']) for v in rows.values())==21 and
            sum(v['slot']=='Jewel' for v in rows.values())==6 and sum(v['slot']=='Belt' for v in rows.values())==4,
            'Wrong Belt/Jewel evidence scope')
    return rows


def load_named_flasks4(authored):
    path=authored/'data/item-current-flasks4.json'
    require(path.is_file() and not path.is_symlink(),'Missing or linked named Flask evidence')
    data=path.read_bytes()
    require(hashlib.sha256(data).hexdigest()=='ac637c9595f6894725f1a7f25aac5526ad86bead32f043514f16653c1fe19f33','Unreviewed named Flask evidence')
    package=decode(data.decode('utf-8'))
    rows=package['rows']
    require(package['schema']==1 and set(rows)=={
        'unique:blood-of-the-warrior:regular','unique:melting-maelstrom:regular',
        'unique:olroth-s-resolve:regular','unique:opportunity:regular',
    } and sum(len(v['rows']) for v in rows.values())==17,'Wrong named Flask evidence scope')
    return rows

def attach_named_flask_facts(envelope, proof):
    record=envelope['record']
    id_=envelope['id']
    require((record['name'], record['kind'], record['slot'], record['variant'], proof['slot'], proof['version'])==
            (proof['name'],'unique','Flask','regular','Flask','1.0.0b') and
            record['fields']==proof['officialFields'] and envelope['sources']==proof['officialSources'] and
            not record.get('historical_accessory_only') and not record.get('renamed_to') and
            'current_unique_profile' not in envelope and 'current_unique_facts' not in envelope and
            not any(r[0].casefold()=='required level' for r in envelope.get('reviewed',[])) and
            hashlib.sha256(json_bytes(envelope)).hexdigest()==proof['prior'],
            'Named Flask identity or predecessor changed: '+id_)
    require(re.fullmatch(r'https://vaal\.tools/uniques/[a-z0-9_]+/',proof['source']) and
            re.fullmatch(r'https://poe2db\.tw/us/[A-Za-z0-9_-]+',proof['corroboration']) and
            all(re.fullmatch(r'[a-f0-9]{64}',proof[x]) for x in ('sourceSHA','corroborationSHA')),
            'Invalid named Flask sources: '+id_)
    facts=[]
    seen=set()
    for i,obs in enumerate(proof['rows']):
        label,value,url=obs['row']
        native=obs['native']
        require(url==proof['corroboration'] and label.casefold() not in seen and
                1<=len(native)<=250 and not re.search(r'[<>{}\r\n]',native),
                'Invalid or duplicate named Flask fact: '+id_)
        seen.add(label.casefold())
        if i==0:
            level=40 if id_=='unique:blood-of-the-warrior:regular' else 60
            slug=id_.split(':')[1].replace('olroth-s','olroths')
            require(obs['role']=='requirement_display' and label=='Required level' and
                    value==str(level) and native=='Requires: Level '+value and
                    proof['equipEvidence']=={
                        'rawNamedRequirement':0,'rawBaseRequirement':0,'baseDropLevel':level,
                        'displayedLevel':level,'secondDisplay':'https://poe2k.com/db/uniques/'+slug,
                        'effectiveRequirement':None,
                    },'Wrong named Flask displayed versus effective requirement: '+id_)
            facts.append({'kind':'required_level','level':int(value),'current_source':proof['source'],
                          'corroborating_source':url})
        elif obs['role']=='official_limit':
            update=record['fields'].get('documented_update',{})
            official=envelope['sources'].get(update.get('source'),{})
            require(id_=='unique:melting-maelstrom:regular' and
                    label=='Simultaneous flask effects' and value=='Only one active at a time' and
                    update.get('status')=='official' and official.get('kind')=='official' and
                    official.get('version')=='1.0.0' and
                    official.get('url','').startswith('https://pathofexile2.com/community/post/683#unique-items') and
                    native=='Only one instance of this flask’s effect can be active at a time.' and
                    update.get('value','').startswith(native+' '),
                    'Wrong official Flask limit: '+id_)
            facts.append({'kind':'fixed_effect','text':native,'current_source':official['url'],
                          'reference_source':proof['source']})
        else:
            require(obs['role']=='explicit' and label!='Required level',
                    'Wrong named Flask modifier scope: '+id_)
            # Render named tooltip mechanics, not provider base recovery/cost headers.
            text=re.sub(r'\(([0-9]+)-([0-9]+)\)%',r'\1–\2%',native)
            kind=('range' if '–' in text else ('fixed_numeric' if re.search(r'[0-9]',text) else 'fixed_effect'))
            facts.append({'kind':kind,'text':text,'current_source':url,'reference_source':proof['source']})
    return facts


def load_current_named_closeout6(authored):
    path=authored/'data/item-current-native-closeout6.json'
    require(path.is_file() and not path.is_symlink(),'Missing reviewed named closeout evidence')
    data=path.read_bytes()
    require(hashlib.sha256(data).hexdigest()=='66050f76a6620d2b7e8f37bfb2df2a242e7635591946d92e7d3511f0646e2f5e','Changed named closeout evidence')
    proofs=decode(data.decode('utf-8'))
    require(proofs['schema']==1 and set(proofs['charms'])=={
        'unique:breath-of-the-mountains:regular','unique:forsaken-bangle:regular',
        'unique:rite-of-passage:regular','unique:the-black-cat:regular','unique:the-fall-of-the-axe:regular',
    } and set(proofs['armour'])=={'unique:horror-s-flight:regular'},'Wrong named closeout scope')
    return {**proofs['charms'],**proofs['armour']}

def attach_current_named_closeout6(envelope, proof):
    r=envelope['record']
    key=envelope['id']
    require((r['name'],r['kind'],r['slot'],r['variant'])==(proof['name'],'unique',proof['slot'],'regular')
            and not r.get('renamed_to') and not r.get('historical_accessory_only')
            and hashlib.sha256(json_bytes(envelope)).hexdigest()==(proof.get('prior') or proof['prior_detail_sha256']),
            'Wrong named closeout predecessor: '+key)
    if key=='unique:horror-s-flight:regular':
        profile=envelope['current_armour_variant']
        require(proof['source_build']=='1.0.0b' and
                [ref['url'] for ref in proof['sources']]==profile['sources'][:2] and
                profile['equipment']=={'base':proof['base'],'requires':{'dex':76}} and
                profile['native'] is None and r.get('change_source')==proof['official_change_source'] and
                hashlib.sha256(json_bytes(envelope['sources'])).hexdigest()==proof['official_sources_sha256'],
                'Horror’s Flight native evidence is keyed to exact named reference')
        fear=proof['fear_incarnate']
        require(proof['observed_named_v1_0_0b_subtype']==fear['subtype']=='Raven-Touched' and
                proof['added_native_effect']=='Gain 1 Fear Incarnate when you Cull a target' and
                fear=={'subtype':'Raven-Touched','threshold_increase_per_stack':10,'duration_seconds':10,
                       'maximum_stacks':20,'refreshes_on_gain':True,'source':'https://vaal.tools/mechanics/fear_incarnate/',
                       'corroboration':'https://poe2k.com/db/uniques/horrors-flight#reference'},
                'Wrong named Raven-Touched Fear Incarnate scope')
        return {**envelope,'current_armour_variant':{**profile,
            'native':{'grant':proof['added_granted_skill'],'explicit':[proof['added_native_effect']]},
            'fear_incarnate':fear,
            'context_note':'Skill and Cull effect verified on the Raven-Touched variant.'}}
    require(proof['version']=='1.0.0b' and r['fields']==proof['officialFields'] and
            envelope['sources']==proof['officialSources'] and len(proof['rows'])==1 and
            re.fullmatch(r'https://vaal\.tools/uniques/[a-z0-9_]+/',proof['source']) and
            re.fullmatch(r'https://poe2db\.tw/us/[A-Za-z0-9_-]+',proof['corroboration']),
            'Wrong named Charm sources or official channel: '+key)
    prior=list(envelope['reviewed'])
    require(sum(label=='Required level' and value==str(proof['requiredLevel']) for label,value,_ in prior)==1,
            'Preserve exact named Charm equip: '+key)
    observation=proof['rows'][0]
    label,value,source=observation['row']
    if key=='unique:breath-of-the-mountains:regular':
        old=['Charges per use','10–15% reduced',proof['corroboration']]
        require(prior.count(old)==1 and observation['role']=='effective_local_charge_cost' and
                source==proof['source'] and value=='17–18','Wrong Breath absolute/base split')
        index=prior.index(old)
        prior[index:index+1]=[['Charge cost modifier',*old[1:]],[label,value,source]]
    elif key=='unique:rite-of-passage:regular':
        require(observation['role']=='variant_roster' and source==proof['corroboration'] and
                [(x['sourceBranch'],x['name'],x['seconds']) for x in observation['branches']]==
                [(i,name,[10,20]) for i,name in enumerate(('Owl','Serpent','Primate','Bear','Boar','Ox','Wolf','Stag','Cat'),1)],
                'Wrong named Rite of Passage variants')
        prior.append([label,value,source])
    elif key=='unique:the-fall-of-the-axe:regular':
        require(observation['role']=='built_in' and source=='https://mobalytics.gg/poe-2/database/flasks/the-fall-of-the-axe',
                'Wrong Fall of the Axe source')
        index=next(i for i,x in enumerate(prior) if x[0]=='During effect')
        prior.insert(index,[label,value,source])
    else:
        require(observation['role']=='effective_local_duration' and source==proof['source']
                and value in ('4.6–5 seconds','3.3–3.6 seconds'),'Wrong local Charm duration')
        index=next(i for i,x in enumerate(prior) if x[0]=='Duration modifier')+1
        prior.insert(index,[label,value,source])
    require(sum(x[0]==label for x in prior)==1,'Duplicate named Charm material: '+key)
    return {**envelope,'reviewed':prior}


def load_current_named_belt_variants3(authored):
    p=authored/'data/item-current-belt-variants3.json'
    require(p.is_file() and not p.is_symlink(),'Missing exact named Belt branches')
    data=p.read_bytes()
    require(hashlib.sha256(data).hexdigest()=='9882cfd835b63c3496c623818cd34ceb277eb42d027d3e25f7517e628aeab694','Changed exact named Belt branches')
    proof=decode(data.decode('utf-8'))
    require(proof['schema']==1 and set(proof['rows'])=={
        'unique:mageblood:regular','unique:darkness-enthroned:regular','unique:byrnabas:regular',
    },'Wrong named Belt variant scope')
    return proof['rows']

def attach_current_named_belt_variants3(envelope, proof):
    r=envelope['record']
    key=envelope['id']
    require(key==proof['id'] and (r['name'],r['kind'],r['slot'],r['variant'],proof['version'])==
            (proof['name'],'unique','Belt','regular','1.0.0b') and not r.get('renamed_to') and
            r['fields']==proof['officialFields'] and envelope['sources']==proof['officialSources'] and
            proof['requirement']['add'] is None and
            hashlib.sha256(json_bytes(envelope)).hexdigest()==proof['prior'],
            'Wrong named Belt branch predecessor: '+key)
    source=proof['corroboration']
    require(re.fullmatch(r'https://poe2db\.tw/us/[A-Za-z0-9_-]+',source) and
            re.fullmatch(r'https://vaal\.tools/uniques/[a-z0-9_]+/',proof['source']),
            'Unverified named Belt branch source')
    branch=proof['branches']
    shape={'name':r['name'],'source':source,'base':proof['base'],'version':'1.0.0b'}
    if key=='unique:mageblood:regular':
        require([x['selector'] for x in branch]==list(range(1,15)) and
                all(x['dbGlossaryURL'].startswith(source+'#:~:text=Legacy%20of%20') for x in branch)
                and len({x['name'] for x in branch})==14 and len(proof['fixedAdd'])==1,
                'Invalid Mageblood base Legacy dictionary')
        return {**shape,'scope':'base_legacies','rule':proof['fixedAdd'][0]['value'],
                'rawSource':proof['keywordProof']['url'],
                'variants':[[x['name'],x['unscaledBaseEffect'],x['dbGlossaryURL']] for x in branch]}
    if key=='unique:darkness-enthroned:regular':
        require([x['name'] for x in branch]==['Helmet','Body Armour','Gloves','Boots','Shield']
                and [x['selector'] for x in branch]==list(range(1,6)) and
                all(x['rawValue']==1 for x in branch) and proof['socketProof']=={
                    'count':2,'kind':'Augment','named':'https://vaal.tools/uniques/darkness_enthroned/#:~:text=Has%202',
                    'pob':'https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.26.0/src/Data/Uniques/belt.lua#L899-L917',
                    'raw':'Sockets: S S',
                },'Invalid Darkness Enthroned equipment branch or socket evidence')
        return {**shape,'scope':'augment_types','rawSource':proof['modProof']['url'],
                'variants':[[x['name'],x['effect']] for x in branch]}
    require([(x['modifierID'],x['newEffect']) for x in branch]==
            [('UniqueByrnabasColdVariation1','Cannot be Chilled'),
             ('UniqueByrnabasLightningVariation1','Cannot be Shocked')],
            'Invalid Byrnabas Cold/Lightning pairing')
    return {**shape,'scope':'elemental_immunity','rawSource':proof['modProof']['url'],
            'variants':[[x['name'],x['newEffect']] for x in branch]}


def load_current_ring_copies2(authored):
    p=authored/'data/item-current-ring-copies2.json'
    require(p.is_file() and not p.is_symlink(),'Missing named Ring copy evidence')
    data=p.read_bytes()
    require(hashlib.sha256(data).hexdigest()=='81aae83e981b1c335e62c4bb3e13153862bcd9a717229b35c6ff8741242a5356','Changed named Ring copy evidence')
    payload=decode(data.decode('utf-8'))
    require(payload['schema']==1 and set(payload['rows'])=={
        'unique:grip-of-kulemak:regular','unique:kalandra-s-touch:regular',
    },'Wrong current Ring copy scope')
    return payload['rows']

def attach_current_ring_copies2(envelope, proof):
    r=envelope['record']
    key=envelope['id']
    require(key==proof['id'] and (r['name'],r['kind'],r['slot'],r['variant'],proof['source']['build'])==
            (proof['name'],'unique','Ring','regular','1.0.0b') and not r.get('renamed_to') and
            r['fields']==proof['officialFields'] and envelope['sources']==proof['officialSources'] and
            envelope.get('reviewed',[])==proof['priorReviewed'] and
            envelope.get('current_unique_facts',[])==proof['priorNative'] and
            hashlib.sha256(json_bytes(envelope)).hexdigest()==proof['prior'],
            'Wrong exact named Ring copy predecessor: '+key)
    rows=proof['additive']
    source=proof['source']['url']
    if key=='unique:grip-of-kulemak:regular':
        require(source=='https://vaal.tools/uniques/grip_of_kulemak/' and
                [x['count'] for x in proof['variantControl']['branches']]==list(range(5)) and
                [(x['role'],x['row'][2]) for x in rows]==[
                    ('keyword_definition','https://vaal.tools/mechanics/abyssal_wasting/'),
                    ('by-copy_range','https://mobalytics.gg/poe-2/database/rings/grip-of-kulemak-3')],
                'Incorrect Grip of Kulemak keyword/variant evidence')
    else:
        require(source=='https://vaal.tools/uniques/kalandra_s_touch/' and len(rows)==1 and
                rows[0]['role']=='observed_item_state' and rows[0]['row'][1]=='Mirrored' and
                rows[0]['row'][2]==proof['corroboration']['url'] and
                re.fullmatch(r'https://www\.poebuilds\.cc/poe2/build/[A-Za-z0-9_-]+',rows[0]['row'][2]),
                'Incorrect Kalandra documented copy state evidence')
    return {'name':r['name'],'source':source,'observations':rows}


def load_current_named_amulet_keywords4(authored):
    p=authored/'data/item-current-amulet-keywords4.json'
    require(p.is_file() and not p.is_symlink(),'Missing verified Amulet keyword evidence')
    data=p.read_bytes()
    require(hashlib.sha256(data).hexdigest()=='796dc2c658c62567daf61fd6f518cef2310566fccb27e6c8014a85dd6578239c','Changed verified Amulet keyword evidence')
    payload=decode(data.decode('utf-8'))
    require(payload['schema']==1 and set(payload['rows'])=={
        'unique:hinekora-s-sight:regular','unique:nighthowl:regular',
        'unique:dreadroar:regular','unique:fellflight:regular',
    },'Wrong Amulet keyword scope')
    return payload['rows']

def attach_current_named_amulet_keyword(envelope, proof):
    r=envelope['record']
    key=envelope['id']
    require(key==proof['id'] and (r['kind'],r['slot'],r['variant'])==('unique','Amulet','regular')
            and not r.get('renamed_to') and hashlib.sha256(json_bytes(envelope)).hexdigest()==proof['expected_sha256'],
            'Wrong exact named Amulet keyword predecessor: '+key)
    if key=='unique:hinekora-s-sight:regular':
        require(proof['label']=='Inevitable Attack Critical Hits (new copies)' and
                proof['sources']==['https://poe2db.tw/us/Hinekoras_Sight',
                                   'https://vaal.tools/mechanics/inevitable_critical_hits/',
                                   'https://vaal.tools/uniques/hinekora_s_sight/'] and
                r['change_evidence']=='documented_change','Wrong Hinekora new-copy scope')
        role='inevitable_attack_crits'
    else:
        require(proof['label']=='Feral (what it does)' and
                proof['sources']==['https://poe2db.tw/us/Feral','https://vaal.tools/mechanics/feral/'],
                'Wrong source for the named Feral item')
        role='feral'
    return {'name':r['name'],'role':role,'label':proof['label'],'summary':proof['value'],'sources':proof['sources']}

def load_current_accessory_base13(authored):
    p=authored/'data/item-current-accessory-base13.json'
    require(p.is_file() and not p.is_symlink(),'Missing exact accessory base evidence')
    raw=p.read_bytes()
    require(hashlib.sha256(raw).hexdigest()=='a0afbe0a81a353c4e5c145c48378aa5ce2254aab2753a965843613f4e8889a79','Changed exact accessory base evidence')
    data=decode(raw.decode('utf-8'))
    require(data['schema']==1 and data['build']=='1.0.0b' and set(data['rows'])=={'unique:from-nothing:regular', 'unique:heart-of-the-well:regular', 'unique:prism-of-belief:regular', 'unique:controlled-metamorphosis:regular', 'unique:eventide-petals:regular', 'unique:against-the-darkness:regular', 'unique:split-personality:regular', 'unique:voices:regular', 'unique:megalomaniac:regular', 'unique:flesh-crucible:regular', 'unique:the-adorned:regular', 'unique:nighthowl:regular', 'unique:blistering-bond:regular','unique:siegebreaker:regular','unique:keelhaul:regular','unique:undying-hate:regular','unique:grand-spectrum:regular','unique:ryslatha-s-coil:regular','unique:coward-s-legacy:regular','unique:umbilicus-immortalis:regular','unique:midnight-braid:regular','unique:the-gnashing-sash:regular','unique:zerphi-s-genesis:regular','unique:bijouborne:regular','unique:glowswarm:regular','unique:stone-of-lazhwar:regular','unique:ngamahu-s-chosen:regular','unique:opportunity:regular','unique:blackflame:regular','unique:ventor-s-gamble:regular','unique:evergrasping-ring:regular','unique:ligurium-talisman:regular','unique:heartbound-loop:regular','unique:prized-pain:regular','unique:cracklecreep:regular','unique:cat-o-nine-tails:regular','unique:rite-of-passage:regular','unique:heroic-tragedy:regular','unique:veilpiercer:regular','unique:the-burrower:regular','unique:idol-of-uldurn:regular','unique:gifts-from-above:regular','unique:waistgate:regular','unique:goregirdle:regular','unique:shavronne-s-satchel:regular','unique:uhtred-s-chalice:regular','unique:olroth-s-resolve:regular','unique:melting-maelstrom:regular','unique:birthright-buckle:regular','unique:venopuncture:regular','unique:fixation-of-yix:regular','unique:surefooted-sigil:regular','unique:immaculate-adherence:regular','unique:icefang-s-orbit:regular','unique:beira-s-anguish:regular','unique:for-utopia:regular','unique:nascent-hope:regular','unique:valako-s-roar:regular','unique:sanguis-heroum:regular','unique:breath-of-the-mountains:regular','unique:forsaken-bangle:regular','unique:the-black-cat:regular','unique:the-fall-of-the-axe:regular','unique:arakaali-s-gift:regular','unique:molten-tenet:regular','unique:darkness-enthroned:regular','unique:ingenuity:regular','unique:mageblood:regular','unique:soul-tether:regular','unique:blood-of-the-warrior:regular'},
            'Wrong accessory base scope')
    return data['rows']


def attach_current_accessory_base13(envelope, proof):
    r=envelope['record']
    key=envelope['id']
    require((key,r['name'],r['slot'],r['kind'],r['variant'])==(proof['id'],proof['name'],proof['slot'],'unique','regular')
            and hashlib.sha256(json_bytes(envelope)).hexdigest()==proof['oldDetailSha']
            and not r.get('renamed_to')
            and re.fullmatch(r'https://vaal[.]tools/uniques/[a-z0-9_]+/',proof['currentSource'])
            and re.fullmatch(r'https://poe2db[.]tw/us/[A-Za-z0-9_]+',proof['corroboration'])
            and all(x in envelope.get('reviewed',[]) for x in proof.get('replaceReviewed',[])),
            'Wrong exact accessory predecessor: '+key)
    require(proof['base'] or (key=='unique:grand-spectrum:regular' and proof['before'] and not proof['observations']
            and proof['currentSource']=='https://vaal.tools/uniques/grand_spectrum_sapphire/'),
            'Current accessory has no exact base or exact historical-only note: '+key)
    typed=proof.get('typed')
    result={'name':r['name'],'slot':r['slot'],'base':proof['base'],'source':proof['currentSource'],
            'history':proof['before'],'observations':proof['observations'],
            'replaceReviewed':proof.get('replaceReviewed',[])}
    slot_identity={
        'unique:bijouborne:regular':('Double Belt',2647,'+2 Charm Slots'),
        'unique:cat-o-nine-tails:regular':('Utility Belt',2653,None),
        'unique:darkness-enthroned:regular':('Fine Belt',2654,None),
        'unique:ingenuity:regular':('Utility Belt',2653,None),
        'unique:mageblood:regular':('Utility Belt',2653,None),
        'unique:soul-tether:regular':('Long Belt',2643,None),
        'unique:the-gnashing-sash:regular':('Wide Belt',2642,None),
        'unique:waistgate:regular':('Heavy Belt',2648,None),
        'unique:zerphi-s-genesis:regular':('Heavy Belt',2648,None),
    }.get(key)
    if slot_identity:
        base,base_id,addition=slot_identity
        old=['Base Charm Slots','1–3',proof['corroboration']]
        require(r['slot']=='Belt' and proof['base']==base and envelope['reviewed'].count(old)==1
                and proof['replaceReviewed'].count(old)==1
                and proof['slotRule']=={
                    'current':[1,2],'baseId':base_id,'modId':1756,'rawRole':'item_base_implicit',
                    'staleRole':'unique_mod_cultivation_slot','source':proof['currentSource'],
                    'patch':'https://pathofexile2.com/community/post/683/comment/1453#:~:text=Implicit%20Modifiers%20on%20Belts',
                    'addOn':addition,'staleReviewed':old,
                }
                and (not addition or typed['native'].count(addition)==1),
                'Wrong exact Belt inherited slot vs unique addition or cultivation scope: '+key)
        result['slotRule']={k:v for k,v in proof['slotRule'].items() if k not in ('staleReviewed','staleRole','rawRole')}
    else:
        require('slotRule' not in proof,'Unreviewed named Belt slot rule: '+key)
    if proof.get('reuseCurrentNamedReference'):
        require(key in ('unique:fixation-of-yix:regular','unique:surefooted-sigil:regular','unique:immaculate-adherence:regular')
                and not typed and not proof['before'] and not proof['replaceReviewed'] and len(proof['observations'])==1
                and any(fact.get('current_source')==proof['currentSource'] for fact in envelope['current_unique_facts']),
                'Current named reference must already render on this exact amulet: '+key)
        result['reuseCurrentNamedReference']=True
    charm_keys={'unique:beira-s-anguish:regular','unique:for-utopia:regular','unique:nascent-hope:regular','unique:valako-s-roar:regular','unique:sanguis-heroum:regular','unique:breath-of-the-mountains:regular','unique:forsaken-bangle:regular','unique:the-black-cat:regular','unique:the-fall-of-the-axe:regular','unique:arakaali-s-gift:regular','unique:ngamahu-s-chosen:regular','unique:rite-of-passage:regular'}
    if key in charm_keys:
        use=typed['charm_use']
        pragmatic=[line for line in envelope['reviewed'] if line[0]=='Wildwood Empowerment with Pragmatism']
        require(r['slot']=='Charm' and not typed['equip'] and not typed['grants'] and len(typed['implicits'])==1 and len(pragmatic)==1
                and pragmatic[0][2]=='steam-27351993' and
                (proof['observations']==[['Verified 1.0 Cat variant example',
                   'On use, the Cat variant gives Spirit of the Cat possession for 10–20 seconds. Other copies can differ.',
                   'https://pathofmuffins.com/uniques/rite-of-passage','Exact Cat variant ↗']]
                 if key=='unique:rite-of-passage:regular' else not proof['observations'])
                and proof['replaceReviewed']==[line for line in envelope['reviewed'] if line not in pragmatic]
                and use['raw_named_req_level']==use['raw_base_req_level']==0 and use['displayed_level']==use['raw_base_drop_level']
                and (use['capacity']==[52,56] and use.get('base_capacity')==40 and use['cost']==20 and use['seconds']==4
                     if key=='unique:ngamahu-s-chosen:regular' else
                     use['capacity']==use['cost']==80 and use['seconds']==1 and
                       use.get('variants')==['Owl','Serpent','Primate','Bear','Boar','Ox','Wolf','Stag','Cat'] and
                       use.get('variant_source')=='https://poe2k.com/db/uniques/rite-of-passage'
                     if key=='unique:rite-of-passage:regular' else
                     use['capacity']==40 and use['cost'] in (20,30,40,[17,18]) and use['seconds'] in (3,4,[4.6,5],[3.3,3.6]))
                and (not any(k in use for k in ('variants','variant_source')) or key=='unique:rite-of-passage:regular')
                and ((key=='unique:breath-of-the-mountains:regular' and use['cost']==[17,18] and use.get('base_cost')==20 and use.get('base_seconds') is None)
                     or (key=='unique:forsaken-bangle:regular' and use['seconds']==[4.6,5] and use.get('base_seconds')==4 and use.get('base_cost') is None)
                     or (key=='unique:the-black-cat:regular' and use['seconds']==[3.3,3.6] and use.get('base_seconds')==3 and use.get('base_cost') is None)
                     or (key=='unique:ngamahu-s-chosen:regular' and use.get('adjusted_source')=='https://poe2k.com/db/uniques/ngamahus-chosen')
                     or (type(use['seconds']) is int and type(use['cost']) is int and not any(field in use for field in ('base_seconds','base_cost','base_capacity','adjusted_source'))))
                and (not any(field in use for field in ('base_seconds','base_cost')) or
                     use.get('adjusted_source')=='https://poe2k.com/db/uniques/'+key.split(':')[1])
                and use['source']==proof['namedCorroboration'] and re.fullmatch(r'https://mobalytics[.]gg/poe-2/database/flasks/[a-z0-9-]+',use['source'])
                and use['base_source']=='https://poe2db.tw/us/'+proof['base'].replace(' ','_'),
                'Wrong exact named Charm profile scope: '+key)
        envelope['current_projected_tooltip']={
            **typed,'build':'1.0.0b','name':r['name'],'base':proof['base'],'slot':r['slot'],'kind':'unique',
            'variant':'regular','profile_kind':'charm','preserved_change_source':r['change_source'],
            'primary_source':proof['currentSource'],'secondary_source':proof['corroboration'],
        }
        return result
    belt_witness={
        'unique:molten-tenet:regular':('Plate Belt',24,31,25,24,'IncreasedPhysicalDamageReductionRating','molten-tenet'),
        'unique:birthright-buckle:regular':('Wide Belt',14,18,14,14,'BeltFlaskChargesGained','birthright-buckle'),
        'unique:goregirdle:regular':('Plate Belt',24,31,25,24,'IncreasedPhysicalDamageReductionRating','goregirdle'),
        'unique:shavronne-s-satchel:regular':('Fine Belt',None,78,61,62,'FlaskChargeGeneration','shavronnes-satchel'),
    }.get(key)
    if belt_witness:
        base,gate,raw,drop,effective,family,slug=belt_witness
        b=typed['belt_current']
        require(r['slot']=='Belt' and proof['base']==base and typed['equip']==({'level':gate} if gate else {})
                and typed['implicits'][0]=='Has 1–2 Charm Slots' and len(typed['implicits'])==2 and not typed['grants']
                and (b['raw_mod_req'],b['raw_base_drop_level'],b['effective_mod_req'],b['independent_display'],
                     b['source_equipped_display'])==(raw,drop,effective,effective,gate or 61)
                and b['equip_source']==proof['corroboration']+'#:~:text='+family
                and b['slot_patch_source']==proof['before'][0]['source']==
                    'https://pathofexile2.com/community/post/683/comment/1453#:~:text=Implicit%20Modifiers%20on%20Belts'
                and b['secondary_named_source']=='https://poe2k.com/db/uniques/'+slug
                and b['ordinary_base_source']=='https://poe2db.tw/us/'+base.replace(' ','_')
                and proof['replaceReviewed']==envelope['reviewed']
                and b['duplicate_facts']==envelope.get('current_unique_facts',[])
                and all(f['text'] in typed['native'] and f['current_source']==proof['corroboration'] for f in b['duplicate_facts'])
                and (not gate or gate==effective)
                and (key!='unique:molten-tenet:regular' or
                     r['change_source']=='ggg-100-catalogue-documented-molten-tenet' and
                     r['fields']['existing_copy_policy']['value']=='Existing Infernoclasp copies do not receive the rework.'),
                'Wrong exact Belt profile or effective equip scope: '+key)
        envelope['current_projected_tooltip']={
            **typed,'build':'1.0.0b','name':r['name'],'base':base,'slot':'Belt','kind':'unique',
            'variant':'regular','profile_kind':'belt','preserved_change_source':r['change_source'],
            'primary_source':proof['currentSource'],'secondary_source':proof['corroboration'],
        }
        return result
    if typed:
        replace=envelope.get('reviewed',[])
        if key=='unique:umbilicus-immortalis:regular':
            require([r[0] for r in replace[:2]]==['Base of the reworked belt','Minion protection'],
                    'Umbilicus historical copy notes must be preserved')
            replace=replace[2:]
        if key=='unique:zerphi-s-genesis:regular':
            acquire=[r for r in replace if r[0]=='How to get it']
            require(acquire==[['How to get it','Trial of Chaos: Can drop from The Trialmaster.',
                               'https://poe2db.tw/us/Zerphis_Genesis#:~:text=Dropped%20by']],
                    'Zerphi exact reviewed acquisition line must be preserved')
            replace=[r for r in replace if r not in acquire]
        require(key in ('unique:nighthowl:regular','unique:blistering-bond:regular','unique:siegebreaker:regular','unique:keelhaul:regular',
                        'unique:ryslatha-s-coil:regular','unique:coward-s-legacy:regular','unique:umbilicus-immortalis:regular','unique:midnight-braid:regular',
                        'unique:the-gnashing-sash:regular','unique:zerphi-s-genesis:regular','unique:bijouborne:regular')
                and proof.get('replaceReviewed')==replace
                and len(typed['implicits'])==1,
                'Wrong typed accessory overlay: '+key)
        envelope['current_projected_tooltip']={
            **typed,'build':'1.0.0b','name':r['name'],'base':proof['base'],'slot':r['slot'],'kind':'unique',
            'variant':'regular','profile_kind':'accessory','preserved_change_source':r['change_source'],
            'primary_source':proof['currentSource'],'secondary_source':proof['corroboration'],
        }
    return result


# Summary only: compiled, digest-pinned *named* equip proofs. Never fall
# back to raw BaseItemTypes, drop levels, historic copies or guessed base stats.
NAMED_SUMMARY_EQUIP_SLOTS={
    'named_armour_equip': {'Helmet','Gloves','Boots'},
    'named_body_equip': {'Body armour'},
    'named_ranged_equip': {'Bow','Crossbow'},
    'named_held_armour_equip': {'Body armour','Boots'},
    'named_focus_equip': {'Focus'},
    'named_mace_equip': {'Mace'},
    'named_talisman_shyaba_equip': {'Talisman','Mace'},
}
def confirmed_named_equip_hint(envelope,historical,labels):
    rec=envelope['record']
    if rec.get('kind')!='unique' or rec.get('variant')!='regular' or historical or labels.get('renamed_to') or labels.get('withdrawn_filter_notice') or 'removed' in labels.get('filter_statuses',[]):
        return {}
    if not envelope['id'].startswith('unique:') or not envelope['id'].endswith(':regular'):
        return {}
    proofs=[(key,envelope[key]) for key in NAMED_SUMMARY_EQUIP_SLOTS if key in envelope]
    if len(proofs)!=1:
        return {}
    key,proof=proofs[0]
    if rec.get('slot') not in NAMED_SUMMARY_EQUIP_SLOTS[key] or (key=='named_talisman_shyaba_equip' and rec['slot']=='Mace' and envelope['id']!='unique:shyaba:regular'):
        return {}
    profile=envelope.get('current_unique_profile',{})
    if (profile.get('evidence')!='pob_repoe' or profile.get('name')!=rec.get('name') or profile.get('slot')!=rec.get('slot')
            or not proof.get('base') or proof['base']!=profile.get('base') or proof.get('equipHold') or not proof.get('source')):
        return {}
    gates=proof.get('equip')
    if not isinstance(gates,dict) or not set(gates)<= {'level','strength','dexterity','intelligence'} or type(gates.get('level')) is not int or gates['level']<=1:
        return {}
    if any(type(v) is not int or v<=0 for v in gates.values()):
        return {}
    return {'equip_hint':dict(gates)}

def build(doc, *, entries=None, artwork=None, unique_artwork=None, nonunique_artwork=None, base_observations=None, range_observations=None, before_comparisons=None, charge_observations=None, reviewed=None, unique_profiles=None, unique_facts=None, base_traits=None, armour_profiles=None,armour_coexist=None,armour_bridges=None,armour_recovered=None,accessory_observations=None,weapon_tooltips=None,weapon_families=None,canonical_slot_confirmations=None,projected_named_profiles=None,ring_native21=None,named_amulet_full3=None,named_jewel_examples2=None,serpent_hatch=None,named_ring_full4=None,named_ring_socket3=None,current_armour_variants=None,amulet_native17=None,named_body_equip20=None,named_armour_equip42=None,named_ranged_equip3=None,named_held_armour_equip3=None,named_talisman_shyaba_equip3=None,named_focus_equip4=None,item_launch_status11223=None,named_jewels_belts9=None,named_flasks4=None,named_closeout6=None,named_belt_variants3=None,ring_copies2=None,amulet_keywords4=None,accessory_base13=None,patch_101=None,exact_recovery_witnesses=False,named_upgrades=None):
    validate(doc)
    if armour_profiles is not None:
        require(type(armour_profiles) is dict and len(armour_profiles)==37
                and armour_profiles.keys()<=doc["items"].keys()
                and hashlib.sha256(json_bytes(armour_profiles)).hexdigest()==ARMOUR_PROFILE_V2_SHA,
                "Unreviewed frozen armour profiles")
    if armour_coexist is not None:
        require(type(armour_coexist) is dict and len(armour_coexist)==6
                and armour_coexist.keys()<=doc["items"].keys()
                and hashlib.sha256(json_bytes(armour_coexist)).hexdigest()==ARMOUR_COEXIST_SHA,
                "Unreviewed frozen armour coexistence profiles")
    if armour_bridges is not None:
        validate_bridges(armour_bridges)
        require(armour_profiles is not None and armour_bridges.keys()<=armour_profiles.keys(),
                'Armour bridges must point to exact profiles')
    require(not armour_profiles or not armour_coexist or not armour_profiles.keys()&armour_coexist.keys(),
            'Overlapping armour profile lanes')
    if armour_recovered is not None:
        require(type(armour_recovered) is dict and len(armour_recovered)==64 and armour_recovered.keys()<=doc['items'].keys()
                and hashlib.sha256(json_bytes(armour_recovered)).hexdigest()==ARMOUR_RECONSTRUCTION_PIN,
                'Unreviewed reconstructed armour batch')
        require(not armour_recovered.keys() & (set(armour_profiles or {}) | set(armour_coexist or {})),
                'Reconstructed armour batch overlaps previously expanded profiles')
    index_slots=index_search_slots(doc)
    slot_confirmations=compile_canonical_slot_confirmations(doc,index_slots,canonical_slot_confirmations)
    index_aliases=doc.get('index_aliases',{})
    require(type(index_aliases) is dict and set(index_aliases)<=set(doc['items']),'Unknown index-only alias ID')
    for key, aliases in index_aliases.items():
        require(type(aliases) is list and aliases and all(isinstance(a,str) and a.strip() for a in aliases)
                and len(set(aliases))==len(aliases),'Invalid index-only aliases: '+key)
    def archive_key(name):
        return ''.join(x for x in unicodedata.normalize('NFKD',name).casefold() if x.isalnum())
    archive_ids={key for key,record in doc['items'].items() if record.get('historical_accessory_only')}
    archive_names={archive_key(doc['items'][key]['name']) for key in archive_ids}
    require(len(archive_names)==len(archive_ids),'Conflicting historical accessory identities')
    variant_titles={archive_key(display_title(k)) for k in VARIANTS}
    require(len(variant_titles)==len(VARIANTS) and not variant_titles&archive_names,
            'Historical accessory variants conflict with each other or an ordinary archived name')
    if archive_names or variant_titles:
        for key,record in doc['items'].items():
            if key in VARIANTS or key in archive_ids:continue
            prefix={'runeforged':'Runeforged ','runemastered':'Runemastered '}.get(record['variant'],'')
            prior=[record['name'],prefix+record['name'],*record.get('aliases',[]),*index_aliases.get(key,[])]
            require(not any(archive_key(n) in archive_names|variant_titles for n in prior),
                    'Historical accessory conflicts with catalogue identity/alias: '+key)
        for row in entries or []:
            require(not any(archive_key(n) in archive_names|variant_titles for n in [row['entity'],*row.get('aliases',[])]),
                    'Historical accessory conflicts with ledger identity/alias: '+row['id'])
    patch_deltas=compile_patch_101(doc,patch_101 if patch_101 is not None else {},slot_confirmations)
    art_ids=catalogue_art_ids(doc,entries,artwork)
    unique_art=exact_unique_art(doc,unique_artwork if unique_artwork is not None else {},artwork)
    nonunique_art=exact_nonunique_art(doc, nonunique_artwork if nonunique_artwork is not None else {})
    # The same current v1.0.1 icon is independently linked by both exact named
    # base records, Voltfang #2291 / Thunder #3712. Preserve the reviewed patch
    # ledger art; only the catalogue representation moves to reciprocal peers.
    voltfang='base:voltfang-talisman:regular'
    thunder='base:thunder-talisman:regular'
    if {voltfang, thunder} & set(nonunique_art):
        ledger_id='p100-gear-weapon-voltfang-talisman'
        image='https://cdn.poe2db.tw/image/Art/2DItems/Offhand/Talismans/VoltfangTalisman.webp'
        for key, name, peer in ((voltfang,'Voltfang Talisman',thunder),(thunder,'Thunder Talisman',voltfang)):
            record=doc['items'].get(key,{})
            require((record.get('name'),record.get('slot'),record.get('kind'),record.get('variant'))==
                    (name,'Talisman','base','regular'), 'Wrong verified shared Talisman identity: '+key)
            require((nonunique_artwork or {}).get(key)=={
                'image':image,'source':'https://poe2db.tw/us/'+name.replace(' ','_'),
                'version':doc['version'],'width':212,'height':212,'shared_with':[peer]},
                'Wrong exact reciprocal Talisman artwork: '+key)
        require(art_ids.get(voltfang)==ledger_id and thunder not in art_ids and
                (artwork or {}).get(ledger_id)==[image,212,212,{'source':'poe2db',
                    'card':'https://poe2db.tw/us/Voltfang_Talisman','patch':doc['version']}],
                'Do not replace or broaden verified Voltfang ledger art')
        del art_ids[voltfang]
    require(not (set(art_ids) & set(nonunique_art)), 'New artwork must not replace existing exact ledger art')
    observations=compile_observations(doc['items'],base_observations) if base_observations is not None else {}
    ranges=compile_ranges(doc['items'],range_observations,reviewed=reviewed) if range_observations is not None else {}
    if base_observations is not None:
        for rows,slot,prefix,asset,key_name in (
            (_TRAP_BASE_DAMAGE_SPLITS,'Trap','TwoHandWeapons/Traps/','trap_tool_','calculated_trap_damage'),
            (_SPEAR_BASE_DAMAGE_SPLITS,'Spear','OneHandWeapons/OneHandSpears/','spear_','calculated_spear_damage'),
        ):
            attach_calculated_base_damage_splits(doc['items'],base_observations,observations,ranges,
                rows=rows,slot=slot,prefix='Metadata/Items/Weapons/'+prefix,asset=asset,key_name=key_name)
    charges=compile_charge_observations(doc['items'],(range_observations or {}).get('items',{}),charge_observations) if charge_observations is not None else {}
    profiles=compile_unique_profiles(doc['items'], unique_profiles or {}, reviewed or {})
    verified_unique_facts=compile_unique_facts(doc['items'],unique_facts or {},profiles)
    before=compile_before_comparisons(doc['items'],before_comparisons) if before_comparisons is not None else {}
    refs_by_base=base_references(doc['items'],reviewed,observations,ranges) if reviewed else {}
    if reviewed is None: reviewed={}
    require(isinstance(reviewed,dict) and reviewed.keys() <= doc['items'].keys(), 'Unknown reviewed item')
    # Preserve all 18 if the production build supplies reviewed item properties.
    if reviewed:
        talisman_stats={k:reviewed[k] for k in REGULAR_TALISMAN_STATS if k in reviewed}
        require(hashlib.sha256(json_bytes(talisman_stats).rstrip(b'\n')).hexdigest()==REGULAR_TALISMAN_STATS_PIN,
                'Unexpected current Talisman fields, values or sources')
        for key, lines in talisman_stats.items():
            row=doc['items'][key]
            source='https://poe2db.tw/us/'+row['name'].replace(' ','_')
            require(row['kind']=='base' and row['slot']=='Talisman' and row['variant']=='regular'
                    and row['change_evidence']=='no_documented_change' and not row['fields']
                    and not any(row.get(k) for k in ('identity_evidence','historical_accessory_only','filter_notices','renamed_to'))
                    and all(len(line)==3 and line[2]==source for line in lines), 'Inexact current regular Talisman: '+key)
    if reviewed:
        focus_stats={k:reviewed[k] for k in REGULAR_FOCUS_STATS if k in reviewed}
        require(hashlib.sha256(json_bytes(focus_stats).rstrip(b'\n')).hexdigest()==REGULAR_FOCUS_STATS_PIN,
                'Unexpected current Focus fields, values or sources')
        for key, lines in focus_stats.items():
            row=doc['items'][key]
            source='https://poe2db.tw/us/'+row['name'].replace(' ','_')
            require(row['kind']=='base' and row['slot']=='Focus' and row['variant']=='regular'
                    and row['change_evidence']=='no_documented_change' and not row['fields']
                    and not any(row.get(k) for k in ('identity_evidence','historical_accessory_only','filter_notices','renamed_to','equip_requirement'))
                    and [line[0] for line in lines]==(['Energy Shield'] if key=='base:twig-focus:regular'
                                                       else ['Energy Shield','Required level','Intelligence required'])
                    and all(len(line)==3 and line[2]==source for line in lines),
                    'Inexact current regular Focus: '+key)
    ranged_base_stats={}
    if reviewed:
        for slot,pin in (('Bow',REGULAR_BOW_STATS_PIN),('Crossbow',REGULAR_CROSSBOW_STATS_PIN)):
            ranged={k:lines for k,lines in reviewed.items() if doc['items'][k]['slot']==slot and isinstance(lines,list) and lines
                    and isinstance(lines[0],list) and lines[0][:1]==['Base physical damage']}
            require(hashlib.sha256(json_bytes(ranged).rstrip(b'\n')).hexdigest()==pin,
                    'Unexpected regular '+slot+' stats, modifiers or exact sources')
            for key, lines in ranged.items():
                row=doc['items'][key]
                source='https://poe2db.tw/us/'+row['name'].replace(' ','_')
                require(row['kind']=='base' and row['variant']=='regular' and not row['fields']
                        and row['change_evidence']=='no_documented_change'
                        and not any(row.get(k) for k in ('identity_evidence','historical_accessory_only','filter_notices','renamed_to','equip_requirement'))
                        and all(line[2]==source for line in lines), 'Inexact regular '+slot+': '+key)
            ranged_base_stats.update(ranged)
    weapon_base_stats={}
    if reviewed:
        weapon_base_stats={k:lines for k,lines in reviewed.items()
            if doc['items'][k]['slot'] in REGULAR_WEAPON_STATS_SLOTS and doc['items'][k]['kind']=='base'
            and lines and all(isinstance(line,list) and len(line)==3 and isinstance(line[2],str)
                and line[2].startswith('https://poe2db.tw/us/') for line in lines)}
        require(hashlib.sha256(json_bytes(weapon_base_stats).rstrip(b'\n')).hexdigest()==REGULAR_WEAPON_STATS_PIN,
                'Unexpected regular weapon stats, modifiers or exact sources')
        for key,lines in weapon_base_stats.items():
            row=doc['items'][key]
            name=row['name']
            url='https://poe2db.tw/us/'+name.replace("'",'').replace(' ','_')
            labels=[line[0] for line in lines]
            allowed={'Required level','Strength required','Dexterity required','Intelligence required'}
            caster=row['slot'] in {'Wand','Staff'}
            core=['Base physical damage','Base critical hit chance','Attacks per second','Weapon range']
            require(row['variant']=='regular' and not row['fields'] and row['change_evidence']=='no_documented_change'
                    and not any(row.get(k) for k in ('identity_evidence','historical_accessory_only','filter_notices','renamed_to','equip_requirement'))
                    and all(line[2]==url for line in lines) and len(labels)==len(set(labels))
                    and (('Granted skill' in labels and set(labels)<=allowed|{'Granted skill'}) if caster
                        else (labels[:4]==core and set(labels[4:])<=allowed|{'Sockets','Granted skill'})),
                    'Inexact reviewed regular weapon: '+key)
    body_equip={}
    if reviewed:
        for key,lines in reviewed.items():
            item=doc['items'][key]
            if item['slot']!='Body armour' or item['kind']!='base' or item['variant']!='regular':
                continue
            source='https://poe2db.tw/us/Body_Armours#:~:text='+quote(item['name'])
            facts=[line for line in lines if len(line)==3 and line[2]==source and
                   (line[0] in ('Required level','Strength required','Dexterity required','Intelligence required')
                    or key=='base:ascetic-garb:regular' and line[0].startswith('Requires ('))]
            if facts:
                require(not any(item.get(k) for k in ('identity_evidence','historical_accessory_only','filter_notices','renamed_to','equip_requirement')),
                        'Invalid current Body Armour equip identity: '+key)
                require(key not in refs_by_base and key not in observations, 'Duplicate Body Armour equip evidence: '+key)
                body_equip[key]=facts
        require(hashlib.sha256(json_bytes(body_equip).rstrip(b'\n')).hexdigest()=='eff62c40a3bfa5e4629874e52ffb72b15ce6de969859b486eaffcbb717b4b584',
                'Unexpected current Body Armour equip facts, variants or exact sources')
    base_defences={}
    if reviewed:
        for slot,labels,pin in (
            ('Body armour',BODY_DEFENCE_LABELS,BODY_DEFENCE_PIN),
            ('Helmet',BODY_DEFENCE_LABELS-{'Base variant'},HELMET_DEFENCE_PIN),
            ('Gloves',BODY_DEFENCE_LABELS-{'Base variant'},GLOVE_DEFENCE_PIN),
            ('Boots',BODY_DEFENCE_LABELS-{'Base variant'},BOOT_DEFENCE_PIN),
            *SHIELD_DEFENCE_PROFILES,
        ):
            defences={}
            for key,lines in reviewed.items():
                if doc['items'][key]['slot']!=slot or not isinstance(lines,list) or not lines:
                    continue
                projected=lines[:2] if slot=='Buckler' and key in BUCKLER_REQUIREMENTS else lines
                if key in body_equip:
                    projected=[line for line in projected if line not in body_equip[key]]
                if key in OTHER_SHIELD_EQUIP:
                    expected_slot,facts=OTHER_SHIELD_EQUIP[key]
                    source='https://poe2db.tw/us/'+doc['items'][key]['name'].replace(' ','_')
                    require(slot==expected_slot and key not in refs_by_base and key not in observations
                            and lines[len(labels):]==[[label,value,source] for label,value in facts],
                            'Unexpected regular Shield equip requirements: '+key)
                    projected=lines[:len(labels)]
                if all(isinstance(line,list) and len(line)==3 and line[0] in labels for line in projected):
                    defences[key]=projected
            require(all(k in defences for k,(expected,_) in OTHER_SHIELD_EQUIP.items() if slot==expected),
                    'Missing current Shield equip requirements: '+slot)
            if slot=='Buckler':
                require(BUCKLER_REQUIREMENTS.keys() <= defences.keys(), 'Missing current Buckler equip requirements')
                for key,(level,dex) in BUCKLER_REQUIREMENTS.items():
                    source='https://poe2db.tw/us/'+doc['items'][key]['name'].replace(' ','_')
                    require(reviewed[key][2:]==[['Required level',str(level),source],['Dexterity required',str(dex),source]],
                            'Unexpected regular Buckler equip requirements: '+key)
            require(hashlib.sha256(json_bytes(defences).rstrip(b'\n')).hexdigest()==pin,
                    'Unexpected current '+slot+' defences, profiles or exact sources')
            for key, lines in defences.items():
                row=doc['items'][key]
                source='https://poe2db.tw/us/'+row['name'].replace("'",'').replace(' ','_')
                require(row['kind']=='base' and row['variant']=='regular' and not row['fields']
                        and row['change_evidence']=='no_documented_change'
                        and not any(row.get(k) for k in ('identity_evidence','historical_accessory_only','filter_notices','renamed_to','equip_requirement'))
                        and all(line[2]==source for line in lines), 'Inexact current regular '+slot+': '+key)
            base_defences.update(defences)
    infernal='base:infernal-crossbow:regular'
    if reviewed:
        inf=doc['items'].get(infernal,{})
        require(inf.get('name')=='Infernal Crossbow' and inf.get('kind')=='base'
                and inf.get('slot')=='Crossbow' and inf.get('variant')=='regular'
                and all(f['status']=='unpublished' and f['value'] is None for f in inf.get('fields',{}).values())
                and [l for l in reviewed.get(infernal,[]) if isinstance(l,list) and l[:1]==INFERNAL_POE2DB_SPLIT[:1]]==[INFERNAL_POE2DB_SPLIT],
                'Invalid sourced Infernal Crossbow split')
    if reviewed:
        # Existing evidence keeps the current Jewel limits and Talisman grants separate.
        for id_, slot, guard in (
            ('unique:hysseg-s-claw:regular', 'Talisman', 400),
            ('unique:spiteful-floret:regular', 'Talisman', 444),
            ('unique:flesh-crucible:regular', 'Jewel', 402),
            ('unique:prism-of-belief:regular', 'Jewel', 265),
        ):
            item=doc['items'][id_]
            properties=reviewed.get(id_,[])
            require(item['kind']=='unique' and item['slot']==slot and item['variant']=='regular'
                    and item.get('identity_evidence',{}).get('status')!='discontinued_historical'
                    and not any(item.get(k) for k in ('filter_notices','renamed_to','withdrawn_filter_notice'))
                    and (item.get('current_item_reference',{}).get('item_id')==guard if slot=='Talisman'
                         else properties[:1]==[['Jewel limit','1','steam-27351993']]),
                    'Current Unique roll identity or context changed: '+id_)
        require(CURRENT_WEAPON_ROLLS.keys() <= reviewed.keys(), 'Missing current Unique weapon roll rows')
    # Exact named routes, not world-drop, level or exclusivity evidence.
    acquisition_profiles = {
        key: [line for line in lines if isinstance(line,list) and line[:1]==['How to get it']]
        for key, lines in reviewed.items() if isinstance(lines,list)
        and any(isinstance(line,list) and line[:1]==['How to get it'] for line in lines)
    }
    if reviewed:
        require(hashlib.sha256(json_bytes({k:v for k,v in acquisition_profiles.items() if k not in NEW_REGULAR_UNIQUES15}).rstrip(b'\n')).hexdigest()=='a9b6d0915a88208fa83bb9c2a0dcbabcfed253183bb6e15f2c961e879e7848f9',
                'Unexpected current item acquisition evidence')
    if reviewed and set(doc['items'])&set(NEW_REGULAR_UNIQUES15):
        require(all(reviewed.get(k)==v['reviewed'] for k,v in NEW_REGULAR_UNIQUES15.items()), 'Wrong exact new regular Unique properties')
    for target, lines in reviewed.items():
        flask_requirement=None
        if target in REGULAR_FLASK_REQUIREMENTS and any(
                isinstance(line,list) and line[:1]==['Required level'] for line in lines):
            name,slot,level,ref=REGULAR_FLASK_REQUIREMENTS[target]
            item=doc['items'][target]
            flask_requirement=['Required level',str(level),ref]
            require(target in charges and (item['name'],item['slot'],item['kind'],item['variant'])==
                    (name,slot,'flask','regular')
                    and not any(item.get(k) for k in ('identity_evidence','renamed_to','withdrawn_filter_notice'))
                    and [line for line in lines if line[:1]==['Required level']]==[flask_requirement],
                    'Wrong regular Flask equip level or source: '+target)
        charm_requirement=None
        if target in REGULAR_CHARM_LEVELS:
            item=doc['items'][target]
            source='https://poe2db.tw/us/'+item['name'].replace(' ','_')
            charm_requirement=['Required level',str(REGULAR_CHARM_LEVELS[target]),source]
            require(target in charges and item['kind']=='charm' and item['slot']=='Charm' and item['variant']=='regular'
                    and item.get('item_card_reference')==source
                    and not any(item.get(k) for k in ('identity_evidence','renamed_to','filter_notices','withdrawn_filter_notice'))
                    and isinstance(lines,list) and len(lines)==5 and lines[-1]==charm_requirement
                    and all(line[2]=='steam-27351993' for line in lines[:4]),
                    'Wrong regular Charm equip level or source: '+target)
        if target in acquisition_profiles:
            item=doc['items'][target]
            if target in NEW_REGULAR_UNIQUES15:
                require(item==NEW_REGULAR_UNIQUES15[target]['seed'] and lines==NEW_REGULAR_UNIQUES15[target]['reviewed'], 'Wrong exact new regular Unique acquisition')
            elif target in BOSS_ACQUISITION_SLOTS:
                require(item['kind']=='unique' and item['slot']==BOSS_ACQUISITION_SLOTS[target]
                        and item['variant']=='regular'
                        and item.get('identity_evidence',{}).get('status')!='discontinued_historical'
                        and not any(item.get(k) for k in ('filter_notices','renamed_to','withdrawn_filter_notice'))
                        and (item['change_evidence']=='documented_change' or any(line[0]!='How to get it' for line in lines)
                             or exact_boss_acquisition_identity(target, item)
                             or (target=='unique:mahuxotl-s-machination:regular'
                                 and item.get('current_item_reference',{}).get('item_id')==238
                                 and item['current_item_reference']['base']=='Omen Crest Shield')
                             or (target=='unique:svalinn:regular'
                                 and item.get('current_item_reference',{}).get('item_id')==240
                                 and item['current_item_reference']['base']=='Crucible Tower Shield')),
                        'Invalid current boss acquisition identity: '+target)
            elif target in STARLIT_RECIPE_ACQUISITION:
                name, slot = STARLIT_RECIPE_ACQUISITION[target]
                require(item['kind']=='unique' and item['name']==name and item['slot']==slot
                        and item['variant']=='regular'
                        and item.get('identity_evidence',{}).get('status')!='discontinued_historical'
                        and not any(item.get(k) for k in ('filter_notices','renamed_to','withdrawn_filter_notice'))
                        and any(line[0]!='How to get it' for line in lines),
                        'Invalid Starlit Ore recipe identity: '+target)
            else:
                require(item['kind']=='base' and item['slot'] in ('Ring','Amulet') and item['variant']=='regular'
                        and not any(item.get(k) for k in ('identity_evidence','filter_notices','renamed_to'))
                        and (not item.get('historical_accessory_only')
                             or any(line[0]=='Implicit' and line[2]=='steam-27351993' for line in lines)),
                        'Invalid current jewelry acquisition identity: '+target)
        weapon_rolls = CURRENT_WEAPON_ROLLS.get(target)
        if weapon_rolls:
            roll_lines=[line for line in lines if line not in acquisition_profiles.get(target, ())]
            item = doc['items'][target]
            name, slot, url, count = weapon_rolls
            require(item['name']==name and item['slot']==slot and item['kind']=='unique'
                    and item['variant']=='regular' and not item.get('renamed_to')
                    and not item.get('withdrawn_filter_notice')
                    and not any(n['type']=='removed' for n in item.get('filter_notices', []))
                    and (item.get('current_item_reference') or item['change_evidence']=='documented_change')
                    and item.get('identity_evidence',{}).get('status')!='discontinued_historical'
                    and isinstance(lines,list) and len(roll_lines)==count
                    and all(isinstance(line,list) and len(line)==3 and line[0] in ('Roll','Implicit roll')
                            and line[2]==url and isinstance(line[1],str)
                            and re.search(r'\d+[–]\d+', line[1]) for line in roll_lines),
                    'Invalid current Unique weapon roll or source: '+target)
        movement=None
        if target in BODY_PENALTY:
            body=doc['items'][target]
            value=f'{BODY_PENALTY[target]}%'
            if target=='base:exquisite-vest:regular':
                value+=' (ignored by this vest)'
            movement=['Base movement penalty',value,'https://poe2db.tw/us/Body_Armours#:~:text='+quote(body['name'])]
            require(body['kind']=='base' and body['slot']=='Body armour' and body['variant']=='regular'
                    and isinstance(lines,list) and [line for line in lines if isinstance(line,list)
                        and line[:1]==['Base movement penalty']]==[movement], 'Invalid body movement penalty: '+target)
        if target in REVIEWED_UNIQUE_STATS:
            stat_lines=[line for line in lines if line not in acquisition_profiles.get(target, ())]
            item=doc['items'][target]
            fixed_berek=REVIEWED_BEREK_FIXED.get(target,())
            if fixed_berek:
                require([tuple(line) for line in stat_lines if isinstance(line,list) and line[:1] in (['Required level'],['Eligible Wind Skills'])]==fixed_berek, 'Unreviewed current Berek fixed properties: '+target)
            slot,name=REVIEWED_UNIQUE_STATS[target]
            old=item.get('identity_evidence',{})
            url='https://poe2db.tw/us/'+name.replace("'","").replace(' ','_')
            require(item['name']==name and item['slot']==slot and item['kind']=='unique' and item['variant']=='regular'
                    and old.get('status')=='historical' and old.get('archive_name')==('Horns of Bynden' if target==HORNS else name) and old.get('version')=='0.5.5'
                    and item['change_evidence']=='no_documented_change' and not item['change_source']
                    and not item.get('filter_notices') and not item.get('renamed_to')
                    and stat_lines and all(isinstance(line,list) and len(line)==3
                        and line[2]==url and isinstance(line[1],str) and
                        (target==HORNS or target in REVIEWED_UNIQUE_FIXED or '–' in line[1] or ' to ' in line[1] or tuple(line) in fixed_berek) for line in stat_lines),
                    'Invalid regular Unique stat or source: '+target)
            if target==HORNS:
                require([line[:2] for line in lines]==[['Item rarity', '5–15% increased Rarity of Items found'], ['Strength', '+20–30'], ['Armour', '+20'], ['Melee hits', 'Gain 1 Rage on Melee Hit'], ['Rage', '1% increased Armour per Rage']]
                        and index_aliases.get(target)==['Horns of Bynden'], 'Wrong Rusted Greathelm stats or spelling')
            if target in REVIEWED_UNIQUE_FIXED:
                require(all('–' not in line[1] for line in lines), 'Unexpected roll on fixed Unique: '+target)
        persistent=PERSISTENT_BUFF_ACCESSORIES.get(target)
        if persistent and any(isinstance(line,list) and line[:1]==['Granted skill'] for line in lines):
            name,leaf,expected=persistent
            item=doc['items'][target]
            raw=(range_observations or {}).get('items',{}).get(target,{})
            require((item.get('name'),item.get('kind'),item.get('slot'),item.get('variant'))==(name,'base','Amulet','regular')
                    and raw.get('current_implicit',{}).get('metadata_id')=='Metadata/Items/Amulets/'+leaf
                    and [line for line in lines if line[:1]==['Granted skill']]==[expected],
                    'Inexact accessory Persistent Buff evidence: '+target)
        item=doc['items'][target]
        time_lost={f'base:time-lost-{gem.lower()}:regular':('Time-Lost '+gem,'https://poe2db.tw/us/Time-Lost_'+gem)
                   for gem in ('Ruby','Emerald','Sapphire','Diamond')}.get(target)
        radius_reference=None
        if time_lost:
            name, href=time_lost
            radius_reference=['Radius mechanic','Its rolled modifiers can affect Passive Skills near the allocated Jewel Socket.',href]
            require((item['name'],item['kind'],item['slot'],item['variant'])==(name,'base','Jewel','regular')
                    and item['change_evidence']=='no_documented_change' and not item['fields']
                    and not any(item.get(k) for k in ('identity_evidence','filter_notices','renamed_to','equip_requirement'))
                    and lines==[radius_reference], 'Inexact Time-Lost Jewel identity or mechanic: '+target)
        tablet_prefix=item['name'].removesuffix(' Tablet') if item['slot']=='Tablet' else None
        tablet_fact={
            'Breach':'Adds an Otherworldly Breach to a Map.',
            'Expedition':'Adds a Kalguuran Expedition to a Map.',
            'Delirium':'Adds a Mirror of Delirium to a Map.',
            'Ritual':'Adds Ritual Altars to a Map.',
            'Irradiated':'Adds Irradiated to a Map.',
            'Overseer':'Empowers the Map Boss of a Map.',
            'Abyss':'Adds Abysses to a Map.',
            'Temple':'Adds Vaal Beacons to a Map.',
        }.get(tablet_prefix)
        tablet_reference=[]
        if tablet_fact is not None and target==f'base:{tablet_prefix.lower()}-tablet:regular':
            href='https://poe2db.tw/us/'+tablet_prefix+'_Tablet'
            tablet_reference=[['Built-in map effect',tablet_fact,href],['Base uses','10',href]]
            require((item['name'],item['kind'],item['variant'])==(tablet_prefix+' Tablet','base','regular')
                    and item['change_evidence']=='no_documented_change' and not item['fields']
                    and not any(item.get(k) for k in ('identity_evidence','filter_notices','renamed_to','equip_requirement'))
                    and lines==tablet_reference,'Inexact regular Tablet effect or base uses: '+target)
        exact_added_augment_use={
            'socketable:ancient-rune-of-extraction:regular':'abaa044740075a79c72369a72b2e149fa6afb1a952d6ca89fb7ee536500a8372',
            'socketable:ancient-rune-of-blades:regular':'4b40b696c4ca45285e09f72990c1906ab0b486ffb6b5cebe6b1ddd8900551a74',
            'socketable:ancient-rune-of-mechanism:regular':'0e974c82b4c9a37db705db90bf2c0082d5f3bb4361ab724d451b51bbfa465441',
            'socketable:warding-rune-of-bodyguards:regular':'e3b323c19ac8f9ab0171ddfc750b5a3abc5f945df5daac3d158e78a6964a3bc0',
            'currency:masterwork-rune:regular':'d4011cf7c971fe4a931d9a9159775abac2927f2b6d3fa40ad9604dd8c3d31627',
        }.get(target)
        augment_case=False
        if exact_added_augment_use:
            require(item['variant']=='regular' and item['change_evidence']=='no_documented_change'
                    and not item['fields'] and not item.get('filter_notices') and not item.get('identity_evidence')
                    and (item['kind'],item['slot'])==(('currency','Currency') if target.startswith('currency:') else ('socketable','Rune'))
                    and hashlib.sha256(json_bytes(lines)).hexdigest()==exact_added_augment_use
                    and all(line[2]==item.get('item_card_reference') for line in lines),
                    'Inexact reviewed augment use or target: '+target)
            augment_case=True
        vault_key_pin={
            'currency:twilight-reliquary-key:regular':'191746233ed74ac6ff2e62e4b0c36236838f4aa30a714f587985d59e87b9e722',
            'currency:xesht-s-reliquary-key:regular':'cfc9102b1a210f22d6f83172e6cc8c6244141331e2bfe95b1b76f184e77aef43',
            'currency:the-trialmaster-s-reliquary-key:regular':'97d2bb2e122a6bbdc24fafa9b324d0fcbaa209c72e8f55aacf7af9df77d74946',
            'currency:ritualistic-reliquary-key:regular':'2cc48f5503c3309981219b65d36949c866b9d962246665d0b50621a418475661',
            'currency:tangmazu-s-reliquary-key:regular':'f7701b2f1e51bfa5934529f132fb53bd737c96c77b338d52f67f22b9a0f1473e',
            'currency:olroth-s-reliquary-key:regular':'f33aac92d9b0b4869cf31c0bdb7ed58d58cd3e9d2a67b8563a661a218d9cf917',
            'currency:the-arbiter-s-reliquary-key:regular':'20ce1964e71692617486b2ff0d86a309f470a37d19725bf95255a9bebb8c727f',
            'currency:zarokh-s-reliquary-key:regular':'ae9ed1d33893d72a8e1fa67113c02687c54b87f8a5713f6bc68a390c1b09e708',
            'currency:zarokh-s-reliquary-key-against-the-darkness:regular':'f795dc2db2bafafd2ad105aa1099c34669afc33e56a208c649f4abf392125f54',
            'currency:zarokh-s-reliquary-key-sandstorm-visage:regular':'32961eb8498134e36ceccd9d9d8ae73028df994d83ea98da96b3ac04397547f1',
            'currency:zarokh-s-reliquary-key-blessed-bonds:regular':'ac935eaf8dfa21d90bbccdb75f01e2c9094039ed03e04eec4d4e193068ad3a19',
            'currency:zarokh-s-reliquary-key-sekhema-s-resolve:regular':'1aa14345b6f9a0daa2fdf2e4dc8aed782e269042cbc86700a8a2e3a53bff6472',
            'currency:zarokh-s-reliquary-key-temporalis:regular':'0c0f698032d7fda2eff962bfd9583148159aa3833248e788775811d9d43bfaea',
            'currency:azmeri-reliquary-key:regular':'760cf7b6275aaedb8755af257b9f342e2b426ff68718974c18ffbf0ee2dc6166',
        }.get(target)
        vault_key_case=False
        if vault_key_pin:
            require((item['kind'],item['slot'],item['variant'])==('currency','Vault Key','regular')
                    and not item['fields'] and item['change_evidence']=='no_documented_change'
                    and not any(item.get(key) for key in ('filter_notices','renamed_to','identity_evidence'))
                    and hashlib.sha256(json_bytes(lines)).hexdigest()==vault_key_pin,
                    'Wrong exact Reliquary Key use or source: '+target)
            vault_key_case=True
        limb_roll_pin={
            'limb:guarding-arm:regular':'887bc599215b3b176d734081d933ce5e786426b7b9b6cea81c6da3930601abf4',
            'limb:combat-arm:regular':'f4602e888f2ef7f9c6b48122a5db3ee766ea73672a8e853fec22bd04755aff90',
            'limb:caster-arm:regular':'7f542ddee54a113ef6047af9b0cf6345c4cab030c233cd77b4cd9e7a5db816f9',
            'limb:decrepifying-arm:regular':'36aa817a5329e712a7783a6802328fa8b4dc6c9a6a4e7b899857049e6a44d938',
            'limb:deflective-arm:regular':'159aed7f55db8f85ca60c30dc3e99078fba47da42772e10f326a17cf5f0f5d2e',
            'limb:commanding-arm:regular':'aa3e056fb84ac5c047cb546a5476bae7e46b5fec0de3d5203df9c9dec2a2479a',
            'limb:evasive-leg:regular':'d6b62d4326cbbc4db858ed80772d5d4ba421818a588cc7a3d449ec0e0ddc5e37',
            'limb:sprinters-leg:regular':'dbbed3c3055f5c1144874dcd143d3506f79bd5619d9d4fb69cf4274da34e7b6e',
            'limb:sturdy-leg:regular':'c89b619056cf06a818ad12841b0b764346623b563ae7164a55a3e158376c800b',
            'limb:surefooted-leg:regular':'03bc6e9c138de52cb826215afaf6a382cae50839be6984b98e6f403d778e7c7d',
            'limb:calm-leg:regular':'0baedc39362f37334ca0ecec59930e404ffe18eaa01a4f58bd38e03b4dfe8049',
            'limb:restorative-leg:regular':'31e4846b389d1490d7a023284a14582f696bbe1a3e4d205aea7404b78205a630',
        }.get(target)
        limb_case=False
        if limb_roll_pin:
            require(item['kind']=='limb' and item['variant']=='regular'
                    and item['slot'] in {'Transcendent Arm','Transcendent Leg'}
                    and item['name'].endswith(' '+item['slot'].removeprefix('Transcendent '))
                    and not item['fields'] and item['change_evidence']=='no_documented_change'
                    and not any(item.get(key) for key in ('filter_notices','renamed_to','identity_evidence'))
                    and hashlib.sha256(json_bytes(lines)).hexdigest()==limb_roll_pin,
                    'Wrong exact Transcendent limb roll or use: '+target)
            limb_case=True
        jiquani_pin={
            'socketable:jiquani-s-soul-core-of-automation:regular':'ac24464879418a291ab41f315888d590e0a2bcd728813eabd7d6d6167ecff146',
            'socketable:jiquani-s-soul-core-of-malediction:regular':'4a4ecc865df87c3c9a0bc6974f77e6e886eaa943ca01eaa4279d032d7be97455',
            'socketable:jiquani-s-soul-core-of-targeting:regular':'434f1afe3b9f8f4844b32276adb57564637da06f06542314a6db7c192b2a56d4',
            'socketable:jiquani-s-soul-core-of-rallying:regular':'d81d7fdac668494903babd65a13ef751f276fa18ceec4d517f5c8e42d0a30396',
            'socketable:jiquani-s-soul-core-of-radiance:regular':'0d15a7fa94060ad42b23f556865a40b328b8af132e54292ddf7b9d4d8ea2136f',
            'socketable:jiquani-s-soul-core-of-severing:regular':'a556a636a5bf82bd5eb347c09adff3fc3591a0da9d749977be7f5eeba968d6eb',
            'socketable:jiquani-s-soul-core-of-rippling:regular':'f000048344f02083b06934aa900ac8114f65b58d307ba55be5d4fcb91d34d4dc',
            'socketable:jiquani-s-soul-core-of-quaking:regular':'3694fc7130a36d1e0cbb97904922aeb65290e3c013279b23d69cfa629613913e',
            'socketable:jiquani-s-soul-core-of-munitions:regular':'1ea76c92da3abe027e0f24b99ee4edf13bc2531358f48dbe4edb6a5f163e7b60',
            'socketable:jiquani-s-soul-core-of-snares:regular':'b17fd1074e6ffa31394aa55b3bfb7b70670aee94e1ad22a61980eccd60957b8f',
            'socketable:jiquani-s-soul-core-of-abundance:regular':'6e08e9a5ecc3a583e85c05664fad8461b7889dee81627bf223cdbc9c0b138147',
            'socketable:jiquani-s-soul-core-of-squalls:regular':'a891056fb699d1eed0a0d51a63a8c3fff52b0bff78d413da2b7356388042fb70',
            'socketable:jiquani-s-soul-core-of-thundering:regular':'7df60f5424c65f54464e1e175e2dcf95c402365472fc3e1e9e5ec84b30b24669',
        }.get(target)
        jiquani_case=False
        if jiquani_pin:
            require((item['kind'],item['slot'],item['variant'])==('socketable','Soul Core','regular')
                    and item['name'].startswith("Jiquani's Soul Core of ") and item['change_evidence']=='no_documented_change'
                    and not item['fields'] and not any(item.get(k) for k in ('filter_notices','renamed_to','identity_evidence'))
                    and hashlib.sha256(json_bytes(lines)).hexdigest()==jiquani_pin and lines[0][2]==item['item_card_reference'],
                    'Wrong exact Jiquani Soul Core effect or current source: '+target)
            jiquani_case=True
        require(isinstance(lines,list) and lines and all(
            isinstance(line,list) and len(line)==3 and all(isinstance(v,str) and v.strip() for v in line)
            and (target in NEW_REGULAR_UNIQUES15 and lines==NEW_REGULAR_UNIQUES15[target]['reviewed'] or jiquani_case or limb_case or vault_key_case or augment_case or line[2]=='steam-27351993' or line[2].startswith('https://pathofexile2.com/community/post/683')
                 or line==movement or line[2] in REVIEWED_ITEM_REFERENCE_SOURCES.get(target, ())
                 or line==radius_reference or line in tablet_reference
                 or (persistent and line==persistent[2])
                 or (weapon_rolls and line[2]==weapon_rolls[2])
                 or line in acquisition_profiles.get(target, ())
                 or line==charm_requirement or line==flask_requirement or line in body_equip.get(target,())
                 or target in REVIEWED_UNIQUE_STATS or target in REGULAR_TALISMAN_STATS or target in REGULAR_FOCUS_STATS or target in ranged_base_stats or target in weapon_base_stats or target in base_defences
                 or (target==infernal and line==INFERNAL_POE2DB_SPLIT))
            for line in lines), 'Invalid property or source for '+target)
        require(len(set(map(tuple,lines)))==len(lines), 'Duplicate property for '+target)
    verified_base_traits=compile_base_traits(doc['items'],base_traits,reviewed)
    accessory=compile_accessory_observations(doc['items'],verified_unique_facts,reviewed,accessory_observations)
    reviewed={**reviewed,**accessory}
    current_weapon_tooltips=compile_weapon_tooltips(doc['items'],profiles,weapon_tooltips)
    current_weapon_tooltips.update(compile_weapon_families(doc['items'],profiles,current_weapon_tooltips,weapon_families))
    announced_profiles=compile_projected_named_profiles(doc,slot_confirmations,profiles,current_weapon_tooltips,projected_named_profiles)
    version=doc['version']; items=[]; files={}
    targets=patch_targets(entries,version)
    for id_,record in sorted(doc['items'].items()):
        refs={}
        for k in ('aliases','ledger_ids'):
            if k in record:
                values=record[k]
                require(isinstance(values,list) and all(isinstance(x,str) and x.strip() for x in values) and len(values)==len(set(values)),'Invalid '+k)
                refs[k]=values
        if id_ in index_aliases: refs['aliases']=list(dict.fromkeys(refs.get('aliases',[])+index_aliases[id_]))
        source_ids={f['source'] for f in record['fields'].values() if f['status']=='official'}
        if record['change_source'] is not None: source_ids.add(record['change_source'])
        source_ids.update(note['source'] for note in record.get('filter_notices', []))
        sources={k:doc['sources'][k] for k in source_ids}
        envelope=dict(schema_version=1,version=version,id=id_,record=record,sources=sources)
        if id_ in art_ids and id_ not in PROMOTED_LEDGER_ART: envelope["art_id"]=art_ids[id_]
        if id_ in unique_art and id_ not in LATE_NAMED_CARD_ART: envelope["unique_art"]=unique_art[id_]
        if id_ in nonunique_art: envelope["nonunique_art"]=nonunique_art[id_]
        if id_ in observations: envelope['base_observations']=observations[id_]
        if id_ in ranges: envelope['range_observations']=ranges[id_]
        if id_ in charges: envelope['charge_observations']=charges[id_]
        if charge_observations is not None and record['kind']=='charm' and record.get('item_card_reference'):
            require(id_ in charges, 'Current Charm link requires the pinned exact charge item: '+id_)
        if id_ in before: envelope['before_comparisons']=before[id_]
        if reviewed and record['kind']=='unique' and record.get('item_card_reference') and record['change_evidence']!='documented_change':
            require(any(line[2]=='steam-27351993' for line in reviewed.get(id_,[])),
                    'Historical identity alone cannot support a current item link: '+id_)
        if id_ in reviewed: envelope['reviewed']=reviewed[id_]
        if reviewed:
            baseline=regular_caster_grant_baseline(id_,record,reviewed.get(id_,[]))
            if baseline: envelope['current_caster_grant_baseline']=baseline
            shrine=ordinary_shrine_grant_alternatives(id_,record,reviewed.get(id_,[]))
            if shrine: envelope['current_shrine_grant_alternatives']=shrine
        if id_ in profiles: envelope['current_unique_profile']=profiles[id_]
        if id_ in current_weapon_tooltips: envelope['current_weapon_tooltip']=current_weapon_tooltips[id_]
        if id_ in announced_profiles: envelope['current_projected_tooltip']=announced_profiles[id_]
        if id_ in verified_unique_facts: envelope['current_unique_facts']=verified_unique_facts[id_]['facts']
        if id_ in refs_by_base: envelope['base_reference']=refs_by_base[id_]
        if id_ in verified_base_traits: envelope['current_base_trait']=verified_base_traits[id_]
        if id_ in (armour_profiles or {}):
            if id_ in (armour_bridges or {}):
                envelope["current_armour_profile_v2"]=bridge_exact_profile(
                    envelope,armour_profiles[id_],armour_bridges[id_],attach_frozen_armour_profile)
            else:
                envelope["current_armour_profile_v2"]=attach_frozen_armour_profile(envelope,armour_profiles[id_],id_)
        if id_ in (armour_coexist or {}):
            envelope["current_armour_coexist_v2"]=attach_armour_patch_coexist(envelope,armour_coexist[id_],id_)
        if id_ in (armour_recovered or {}):
            envelope['current_armour_next_v2']=attach_reconstructed_armour(envelope,armour_recovered[id_],id_)
        slot_confirmation=slot_confirmations.get(id_)
        if slot_confirmation:
            envelope['record']={**record,'slot':slot_confirmation['current'],'slot_resolution':slot_confirmation}
        if id_ in (ring_native21 or {}):
            envelope=attach_named_accessory_native(envelope,ring_native21[id_],'Ring')
        if id_ in (amulet_native17 or {}):
            envelope=attach_named_accessory_native(envelope,amulet_native17[id_],'Amulet')
        if id_ in (current_armour_variants or {}):
            envelope['current_armour_variant']=attach_current_armour_variant(envelope,current_armour_variants[id_])
        if id_ in (named_body_equip20 or {}):
            envelope['named_body_equip']=attach_named_body_equip20(envelope,named_body_equip20[id_])
        # Exact filter removals with an existing, separately authored base
        # route. Keep both record IDs and sources; do not take a database
        # listing as an official reinstatement.
        retired_quarterstaff=id_ in {
            'base:bladed-quarterstaff:regular','base:guardian-quarterstaff:regular','base:waxing-quarterstaff:regular',
            'unclassified:bladed-quarterstaff:regular','unclassified:guardian-quarterstaff:regular','unclassified:waxing-quarterstaff:regular',
        }
        if retired_quarterstaff:
            _,slug,variant=id_.split(':')
            base_id='base:'+slug+':regular';removed_id='unclassified:'+slug+':regular'
            base=doc['items'].get(base_id,{})
            removal=doc['items'].get(removed_id,{})
            key='ggg-filter-1420:removed:'+removed_id
            proof=doc['sources'].get(key,{})
            require(variant=='regular' and base.get('name')==record.get('name')==removal.get('name')
                    and base.get('slot')=='Quarterstaff' and base.get('kind')=='base'
                    and removal.get('kind')=='unclassified' and removal.get('variant')=='regular'
                    and [n for n in removal.get('filter_notices',[]) if n.get('type')=='removed']==[{'type':'removed','source':key}]
                    and proof.get('kind')=='official' and proof.get('section')=='Removed Items'
                    and proof.get('version')=='1.0.0' and proof.get('item_keys')==[removed_id]
                    and proof.get('url','').startswith('https://pathofexile2.com/news/1420#:~:text='),
                    'Unverified retired Quarterstaff pair: '+id_)
            if id_==base_id:
                envelope['retired_quarterstaff_filter_source']=proof['url']
        if id_=='base:crescent-quarterstaff:runeforged' and id_ in observations:
            raw=base_observations['items'][id_]
            sample=envelope['base_observations']
            require(record['name']=='Crescent Quarterstaff' and record['kind']=='base'
                    and record['slot']=='Quarterstaff' and record['variant']=='runeforged'
                    and raw['metadata_id']=='Metadata/Items/Weapons/TwoHandWeapons/Staves/FourQuarterstaffVerisium5'
                    and raw['base_row']==3605 and 'physical_damage_range' not in sample['fields']
                    and not ranges.get(id_,{}).get('current_elemental'),
                    'Inexact Runeforged Crescent base conversion')
            # Vaal 1.0.0b item row 3605 / mods 1941, 1942; PoE2DB corroborates
            # the identical typed split. Do not publish the unsplit raw total.
            envelope['runeforged_crescent_split']={
                'source':'https://vaal.tools/items/warstaff_runeforged_crescent_quarterstaff/',
                'cold':[38,79.5], 'lightning':[38,79.5],
            }
        if id_ in (named_ranged_equip3 or {}):
            envelope['named_ranged_equip']=attach_named_ranged_equip3(envelope,named_ranged_equip3[id_])
        if id_ in (named_held_armour_equip3 or {}):
            envelope['named_held_armour_equip']=attach_named_held_armour_equip3(envelope,named_held_armour_equip3[id_])
        if id_ in (named_talisman_shyaba_equip3 or {}):
            envelope['named_talisman_shyaba_equip']=attach_named_talisman_shyaba_equip3(envelope,named_talisman_shyaba_equip3[id_])
        if id_ in (named_focus_equip4 or {}):
            envelope['named_focus_equip']=attach_named_focus_equip4(envelope,named_focus_equip4[id_])
        if id_ in (named_armour_equip42 or {}):
            envelope['named_armour_equip']=attach_named_armour_equip42(envelope,named_armour_equip42[id_])
        if id_ in (item_launch_status11223 or {}):
            envelope['official_launch_status']=official_launch_status11223(envelope,item_launch_status11223[id_])
        if id_ in (named_jewels_belts9 or {}):
            proof=named_jewels_belts9[id_]
            envelope=attach_named_accessory_native(envelope,proof,proof['slot'])
        if id_ in (named_flasks4 or {}):
            envelope['current_unique_facts']=attach_named_flask_facts(envelope,named_flasks4[id_])
        if id_ in (named_closeout6 or {}):
            envelope=attach_current_named_closeout6(envelope,named_closeout6[id_])
        if id_ in (named_belt_variants3 or {}):
            envelope['current_named_belt_variants']=attach_current_named_belt_variants3(envelope,named_belt_variants3[id_])
        if id_ in (ring_copies2 or {}):
            envelope['current_named_ring_copies']=attach_current_ring_copies2(envelope,ring_copies2[id_])
        if id_ in (amulet_keywords4 or {}):
            envelope['current_named_amulet_keyword']=attach_current_named_amulet_keyword(envelope,amulet_keywords4[id_])
        # Exact named Mobalytics item-page requirements, independently agreeing
        # with the pinned PoB/RePoE base and a profile with no requirement modifier.
        mace_gate={
            'unique:quecholli:regular':('Quecholli','Crumbling Maul',201,38,68,'2a7e30adf83958f2618b30e91b6b986fafee7df9075a2f4e43d10fa7c8c2e75a'),
            'unique:the-hammer-of-faith:regular':('The Hammer of Faith','Giant Maul',335,61,108,'8b071411b8920ed018281147c49e251235ac7dad3433b0f8f2270062a9c05960'),
        }.get(id_)
        if mace_gate and 'current_unique_profile' in envelope:
            name,base,uid,level,strength,prior=mace_gate
            ref=envelope['current_unique_profile']
            equip={'level':level,'strength':strength}
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()==prior and
                    (record['name'],record['slot'],record['variant'],record['kind'])==(name,'Mace','regular','unique') and
                    (ref['base'],ref['unique_id'],ref['evidence'],ref['base_equip'])==(base,uid,'pob_repoe',equip),
                    'Named Mace gate predecessor changed: '+id_)
            envelope['named_mace_equip']={'base':base,'equip':equip,
                'source':'https://mobalytics.gg/poe-2/database/weapons/'+id_.split(':')[1]}
        sword_grant={
            'unique:makoto:regular':('Makoto','Cursed Blade','Perfect Draw','Makoto',15,'Two Hand Sword','current_projected_tooltip','a9e7905da944503624f220e23e06390bc519e8171964661d98287eecb295d483'),
            'unique:elysium:regular':('Elysium','Sickle Sword','Siege of Sands','Elysium',8,'One Hand Sword','current_weapon_tooltip','67e584d1b9531ef47ee3025e067ddc23b52e0360b8a70573007759b9573f643a'),
        }.get(id_)
        if sword_grant and sword_grant[6] in envelope:
            name,base,skill,slug,level,slot,role,prior=sword_grant
            ref=envelope[role]
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()==prior and
                    tuple(envelope["record"][k] for k in ("name","slot","variant","kind"))==(name,slot,'regular','unique') and
                    ref['base']==base and ref['build']=='1.0.0b' and ref['grants']==[skill],
                    'Named sword grant predecessor changed: '+id_)
            envelope['current_named_sword_grant']={'skill':skill,'level':level,
                'source':'https://mobalytics.gg/poe-2/database/weapons/'+id_.split(':')[1],
                'corroboration':'https://poe2db.tw/us/'+slug}
        if exact_recovery_witnesses and id_=='unique:elysium:regular':
            reference=envelope['record']['current_item_reference']
            require(reference['item_id']==458 and reference['base']=='Sickle Sword' and reference['item_url']=='https://vaal.tools/uniques/elysium/'
                    and envelope['current_named_sword_grant']['level']==8,'Exact Elysium observed grant predecessor changed')
            envelope['current_named_sword_grant']['other_example']={'level':16,'source':'https://poe2k.com/db/uniques/elysium'}
        if id_ in (accessory_base13 or {}):
            envelope['current_accessory_base']=attach_current_accessory_base13(envelope,accessory_base13[id_])
        if id_=='unique:cat-o-nine-tails:regular' and accessory_base13 is not None:
            # Exact named Unique #428, Utility Belt #2653: named display 55
            # and InstantFlaskRecovery raw 69/effective 55; base drop 54 is separate.
            named=envelope.get('current_accessory_base',{})
            source='https://vaal.tools/uniques/cat_o_nine_tails/'
            require((record['name'],record['kind'],record['slot'],record['variant'])==
                    ("Cat O' Nine Tails",'unique','Belt','regular') and
                    named.get('base')=='Utility Belt' and named.get('source')==source and
                    named.get('slotRule',{}).get('baseId')==2653 and
                    not any(row[0].startswith('Required level') for row in envelope.get('reviewed',[])) and
                    not any(f['kind']=='required_level' for f in envelope.get('current_unique_facts',[])),
                    'Wrong exact Cat O Nine Tails equip predecessor')
            envelope.setdefault('current_unique_facts',[]).append({
                'kind':'required_level','level':55,'current_source':source,
                'corroborating_source':'https://poe2db.tw/us/Cat_O_Nine_Tails#:~:text=InstantFlaskRecovery',
            })
        if id_=='unique:ingenuity:regular' and accessory_base13 is not None:
            # Exact named Unique #250, current variant: both named tooltips
            # show Requires Level 55. Utility Belt #2653 drop level 54 is distinct.
            named=envelope.get('current_accessory_base',{})
            source='https://vaal.tools/uniques/ingenuity/'
            require((record['name'],record['kind'],record['slot'],record['variant'])==
                    ('Ingenuity','unique','Belt','regular') and
                    named.get('base')=='Utility Belt' and named.get('source')==source and
                    named.get('slotRule',{}).get('baseId')==2653 and
                    not record.get('fields',{}).get('required_level',{}).get('value') and
                    not any(row[0].startswith('Required level') for row in envelope.get('reviewed',[])) and
                    not any(f['kind']=='required_level' for f in envelope.get('current_unique_facts',[])),
                    'Wrong exact Ingenuity equip predecessor')
            envelope.setdefault('current_unique_facts',[]).append({
                'kind':'required_level','level':55,'current_source':source,
                'corroborating_source':'https://poe2db.tw/us/Ingenuity',
            })
        if id_=='unique:doedre-s-damning:regular' and id_ in (reviewed or {}):
            # Both named tooltips display Level 1, but raw Vaal 1.0.0b
            # unique #159 and Lazuli base #2620 each have req_level=0.
            # Base drop_level=1 is not proof of an equip requirement.
            held=['Required level','1','https://poe2db.tw/us/Doedres_Damning']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='f0cab96425dc72111496e5633c826a5e47ae6ddb9e51e04c24cc35cc1f10902a'
                    and (record['name'],record['kind'],record['slot'],record['variant'])==("Doedre's Damning",'unique','Ring','regular')
                    and envelope['reviewed'].count(held)==1,
                    'Wrong exact Doedre equip hold predecessor')
            envelope['reviewed']=[row for row in envelope['reviewed'] if row!=held]
        if id_=='unique:shattered-moon:regular' and 'current_projected_tooltip' in envelope:
            r=envelope['record']
            ref=r.get('current_item_reference',{})
            profile=envelope['current_projected_tooltip']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='dafa2118df3c4c856b82702baf4666f3bfc433d067309bcb21d490a99f52ef50'
                    and (r['name'],r['slot'],r['kind'],r['variant'])==('Shattered Moon','Wand','unique','regular')
                    and ref.get('item_id')==467 and ref.get('base')==profile['base']=='Frigid Wand'
                    and profile['build']=='1.0.0b' and any(skill['skill_gem_id']==1350 and skill['role']=='trigger' for skill in ref.get('skills',[])),
                    'Named Shattered Moon grant predecessor changed')
            envelope['current_shattered_moon_grants']={
                'base':'Frigid Wand','inherited':'Shard of Winter','trigger':'Bloodmoon Crystals','trigger_level':11,
                'base_source':'https://vaal.tools/items/wand_frigid_wand/',
                'trigger_source':'https://poe2db.tw/us/Shattered_Moon',
                'named_source':'https://mobalytics.gg/poe-2/database/weapons/shattered-moon',
            }
        if id_=='unique:grasp-of-undeath:regular' and 'current_weapon_tooltip' in envelope:
            r=envelope['record']
            profile=envelope['current_weapon_tooltip']
            named=r.get('current_item_reference',{})
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='5364e25668cc5f40ff1cba11f40386f865fb1e73e8145b6a481099ac6778b807'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==('Grasp of Undeath','Wand','unique','regular')
                    and named.get('item_id')==503 and named.get('base')==profile['base']=='Galvanic Wand'
                    and profile['build']=='1.0.0b' and profile['grants']==['Raise Husk'],
                    'Named Grasp of Undeath grant predecessor changed')
            envelope['current_grasp_named_grant']={'skill':'Mana Drain','source':'https://vaal.tools/uniques/grasp_of_undeath/',
                'corroboration':'https://mobalytics.gg/poe-2/database/weapons/grasp-of-undeath'}
        if id_ in (named_ring_full4 or {}):
            envelope['current_named_ring_native']=attach_named_ring_full4(envelope,named_ring_full4[id_])
        if id_ in (named_amulet_full3 or {}):
            envelope['current_named_amulet_native']=attach_named_amulet_full3(envelope,named_amulet_full3[id_])
        palm_effect={
            'unique:guiding-palm-of-the-heart:regular':('Heart',222,'Meteoric','a5a9283f87ee0e070123c5a6d047c0687d453868267e595e58dff554d423bcdc'),
            'unique:guiding-palm-of-the-eye:regular':('Eye',223,'Freezing','28d96af2032c9f7d024d02d576c3c7a8b2f238f0e86331e9d165951165059a1c'),
            'unique:guiding-palm-of-the-mind:regular':('Mind',224,'Tempest','806b7447a6d3dff291129f772ce35a23d2e79d58948a41b24d8f8adbd1e195d4'),
        }.get(id_)
        if palm_effect and 'current_weapon_tooltip' in envelope:
            ending,item_id,shrine,prior=palm_effect
            r=envelope['record']; profile=envelope['current_weapon_tooltip']
            old='Guided '+shrine+' Shrine'
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()==prior and
                    tuple(r[k] for k in ('name','slot','kind','variant'))==('Guiding Palm of the '+ending,'Sceptre','unique','regular') and
                    r.get('current_item_reference',{}).get('item_id')==item_id and
                    profile['base']=='Shrine Sceptre' and profile['build']=='1.0.0b' and profile['native'].count(old)==1,
                    'Named Guiding Palm effect predecessor changed: '+id_)
            envelope['current_palm_shrine_effect']={'replace':old,'line':'Grants effect of '+old,
                'source':'https://poe2db.tw/us/Guiding_Palm_of_the_'+ending,
                'corroboration':'https://mobalytics.gg/poe-2/database/weapons/guiding-palm-of-the-'+ending.lower()}
        if id_=='unique:ashcaller:regular' and 'current_weapon_tooltip' in envelope:
            r=envelope['record']
            ref=r.get('current_item_reference',{})
            profile=envelope['current_weapon_tooltip']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='5d35eaf96debf8eb376f376e5a7a4be068e1472b6c89429b555059bc9dc56ee3'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==('Ashcaller','Wand','unique','regular')
                    and ref.get('item_id')==468 and ref.get('base')==profile['base']=='Searing Wand'
                    and profile['build']=='1.0.0b' and profile['grants']==['Burning Effigy','Spirits of Ngamahu'] and
                    any(skill['name']=='Spirit of Ngamahu' and skill['role']=='trigger' and skill['skill_gem_id']==1384 for skill in ref.get('skills',[])),
                    'Named Ashcaller grant predecessor changed')
            envelope['current_ashcaller_inherited_grant']={'skill':'Burning Effigy','trigger_alias':'Spirits of Ngamahu',
                'source':'https://vaal.tools/items/wand_searing_wand/',
                'corroboration':'https://mobalytics.gg/poe-2/database/weapons/ashcaller'}
        if id_=='unique:adonia-s-ego:regular' and 'current_weapon_tooltip' in envelope:
            r=envelope['record']; profile=envelope['current_weapon_tooltip']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='5f51750e6147ef540a2cd886fe7b6def40558f7e731bd81e7fc4b1573afc3441'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==("Adonia's Ego",'Wand','unique','regular')
                    and profile['base']=='Siphoning Wand' and profile['build']=='1.0.0b'
                    and profile['primary_source']=='https://vaal.tools/uniques/adonia_s_ego/'
                    and profile['grants']==['Power Siphon','Pinnacle of Power'],
                    'Named Adonia inherited grant predecessor changed')
            envelope['current_adonia_inherited_grant']={'skill':'Power Siphon',
                'source':'https://vaal.tools/items/wand_siphoning_wand/',
                'corroboration':'https://mobalytics.gg/poe-2/database/weapons/adonias-ego'}
        if id_=='unique:stalwart-ode:regular' and 'current_projected_tooltip' in envelope:
            r=envelope['record']; profile=envelope['current_projected_tooltip']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='8255363113471176758ac9fac4638474426ef6f8cdaeb3b82c71bed45950bfef'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==('Stalwart Ode','Buckler','unique','regular')
                    and r.get('current_item_reference',{}).get('item_id')==480
                    and profile['base']=='Laminate Buckler' and profile['build']=='1.0.0b'
                    and 'Gain 1 Magic Barrier when you inflict Parried' in profile['native'],
                    'Named Stalwart Ode Magic Barrier predecessor changed')
            envelope['current_stalwart_barrier_context']={'term':'Magic Barrier','maximum':5,'loss_on_damaging_deflected_hit':1,
                'source':'https://vaal.tools/mechanics/magic_barrier/',
                'corroboration':'https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/keywords.json'}
        if id_ in (named_ring_socket3 or {}):
            envelope['current_named_ring_socket']=attach_named_ring_socket3(envelope,named_ring_socket3[id_])
        if id_=='unique:effigy-of-cruelty:regular' and 'current_weapon_tooltip' in envelope:
            r=envelope['record']; profile=envelope['current_weapon_tooltip']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='0dd2a5d8a0e83642c4e8c48e1ef188ff651e839608338672bef98e7a2cb0826a'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==('Effigy of Cruelty','Focus','unique','regular')
                    and profile['base']=='Antler Focus' and profile['build']=='1.0.0b'
                    and profile['primary_source']=='https://vaal.tools/uniques/effigy_of_cruelty/'
                    and 'Critical Hits with Spells apply (1–3) Stack of Critical Weakness' in profile['native'],
                    'Named Effigy current condition predecessor changed')
            envelope['current_effigy_critical_weakness']={'per_stack':1,'stack_limit':10,'default_seconds':8,
                'source':'https://vaal.tools/mechanics/critical_weakness/',
                'corroboration':'https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/keywords.json#L946-L948'}
        if serpent_hatch and id_=='unique:serpent-s-egg:regular':
            envelope['current_serpent_hatch']=attach_serpent_hatch(envelope,serpent_hatch)
        if id_=='unique:cadiro-s-gambit:regular' and 'current_weapon_tooltip' in envelope:
            r=envelope['record']; profile=envelope['current_weapon_tooltip']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='68a48598e1e64c0a5f06625b54bd5dda9c048e9e96417323dc8d6f71cc4d51ee'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==("Cadiro's Gambit",'Quiver','unique','regular')
                    and r['change_source']=='ggg-100-unique-cadiro-s-gambit'
                    and profile['base']=='Primed Quiver' and profile['build']=='1.0.0b'
                    and profile['primary_source']=='https://vaal.tools/uniques/cadiro_s_gambit/',
                    'Named Cadiro arrow mode predecessor changed')
            envelope['current_cadiro_arrow_modes']={'keyword_source':'https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/keywords.json#L4504-L4518',
                'modes':{'Splinter':'splinter','Reversing':'reversing','Covetous':'covetous','Blunt':'blunt'}}
        if id_=='unique:the-unborn-lich:regular' and 'current_weapon_tooltip' in envelope:
            r=envelope['record']; profile=envelope['current_weapon_tooltip']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='734a7a12edd77abf2356128dcde6576e1d94e9dda447c986a5ed3b579775323d'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==('The Unborn Lich','Staff','unique','regular')
                    and r['change_source']=='ggg-100-unique-the-unborn-lich'
                    and profile['base']=='Ravenous Staff' and profile['build']=='1.0.0b'
                    and profile['grants']==['Feast of Flesh']
                    and profile['by_copy']==['One of six His skills can be granted. The exact skill and additional modifiers vary by copy.'],
                    'Named Unborn Lich grant branches predecessor changed')
            envelope['current_unborn_grant_branches']={
                'skills':['His Dark Horizon','His Foul Emergence','His Grave Command','His Scattering Calamity','His Vile Intrusion','His Winnowing Flame'],
                'source':'https://vaal.tools/uniques/the_unborn_lich/',
                'corroboration':'https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.26.0/src/Data/Uniques/staff.lua#L204-L234'}
        if id_ in (named_jewel_examples2 or {}):
            envelope['current_named_jewel_examples']=attach_named_jewel_examples2(envelope,named_jewel_examples2[id_])
        if id_=='unique:benevolence:regular' and 'current_weapon_tooltip' in envelope:
            r=envelope['record']; profile=envelope['current_weapon_tooltip']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='be4148c810d44ccfd1b583741b46d5e4edbded9e1bec8d9858bb5c54b09e3235'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==('Benevolence','One Hand Sword','unique','regular')
                    and r.get('current_item_reference',{}).get('item_id')==514
                    and profile['base']=='Commander Sword' and profile['build']=='1.0.0b'
                    and 'Chaos Incarnate' in profile['native'],
                    'Named Benevolence keyword predecessor changed')
            envelope['current_benevolence_chaos_incarnate']={'scope':'attacks',
                'source':'https://vaal.tools/mechanics/chaos_incarnate/',
                'corroboration':'https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/keywords.json#L2403-L2405'}
        if id_=='unique:liminal-coil:regular' and 'current_weapon_tooltip' in envelope:
            r=envelope['record']; profile=envelope['current_weapon_tooltip']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='3583fb0905691d02d515667ef132d56f2241ddf307c8ffdbbc8c5478e7d9ed9c'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==('Liminal Coil','Wand','unique','regular')
                    and r['change_source']=='ggg-100-unique-liminal-coil'
                    and profile['base']=='Twisted Wand' and profile['build']=='1.0.0b'
                    and profile['primary_source']=='https://vaal.tools/uniques/liminal_coil/'
                    and profile['grants']==['Coiling Bolts'],
                    'Named Liminal Coil granted skill predecessor changed')
            envelope['current_liminal_coiling_bolts']={'skill':'Coiling Bolts','projectiles':['Physical','Chaos'],'chain_scope':'Cursed targets',
                'source':'https://vaal.tools/skills/coiling_bolts/','corroboration':'https://poe2db.tw/us/Coiling_Bolts'}
        if id_=='unique:runeseeker-s-call:regular' and 'current_weapon_tooltip' in envelope:
            r=envelope['record']; profile=envelope['current_weapon_tooltip']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='c0c5f5889e4a48a525585e39d47ba8554cb5585d9b4bcab6eccc68a16a633eda'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==("Runeseeker's Call",'Wand','unique','regular')
                    and r['change_source']=='ggg-100-unique-runeseeker-s-call'
                    and profile['base']=='Runic Fork' and profile['build']=='1.0.0b'
                    and profile['primary_source']=='https://vaal.tools/uniques/runeseeker_s_call/'
                    and profile['grants']==['The Stars Answer'],
                    'Named Runeseeker current granted skill predecessor changed')
            envelope['current_runeseeker_starfall']={'skill':'The Stars Answer','large_star_increment':15,'same_target_seconds':2,
                'source':'https://vaal.tools/skills/the_stars_answer/','corroboration':'https://poe2db.tw/us/The_Stars_Answer'}
            if exact_recovery_witnesses:
                require(not r.get('historical_identity') and profile['native']==[
                    'Only Runes can be Socketed in this item','100% increased effect of Socketed Runes'],
                    'Runeseeker current named rune lines do not match the versioned grant record')
                envelope['current_runeseeker_grant_range']={
                    'build':'1.0.0c','unique_id':438,'base_id':2193,
                    'skill':'The Stars Answer','min':1,'max':20,
                    'source':'https://vaal.tools/uniques/runeseeker_s_call/'}
        if id_=='unique:tidebreaker:regular' and 'current_weapon_tooltip' in envelope:
            r=envelope['record']; profile=envelope['current_weapon_tooltip']
            linked=r.get('current_item_reference',{})
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='0df04afc3560ba6c5ba91a7146892ebc4fd1e238f9a1bf272c14c3fca3b282f5'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==('Tidebreaker','Two Hand Mace','unique','regular')
                    and r['change_source']=='ggg-100-unique-tidebreaker' and linked.get('item_id')==334
                    and profile['base']=='Pointed Maul' and profile['build']=='1.0.0b'
                    and any(x['name']=='Anchor Drop' and x['skill_gem_id']==514 and x['role']=='trigger' for x in linked.get('skills',[])),
                    'Named Tidebreaker Anchor Drop predecessor changed')
            envelope['current_tidebreaker_anchor_cooldown']={'seconds':2,'skill_id':514,
                'source':'https://vaal.tools/skills/anchor_drop/','corroboration':'https://poe2db.tw/us/Anchor_Drop'}
        if id_=='unique:death-s-hand:regular' and 'current_projected_tooltip' in envelope:
            r=envelope['record']; profile=envelope['current_projected_tooltip']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='4c4fdc63bbbd8f6e4e5c17768a414b8e33e31ed4d5d5c880f97139f3389cf6a3'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==("Death's Hand",'Sceptre','unique','regular')
                    and r.get('current_item_reference',{}).get('item_id')==483 and r['change_source']=='ggg-100-unique-name-only-death-s-hand'
                    and profile['base']=='Clasped Sceptre' and profile['build']=='1.0.0b'
                    and all(x in profile['native'] for x in ['Gain Unholy Might for 10 seconds when your Minions Revive','Your Minions Gain Unholy Might for 10 seconds when they Revive']),
                    "Named Death's Hand Unholy Might predecessor changed")
            envelope['current_deaths_hand_unholy_might']={'extra_chaos_percent':30,
                'source':'https://vaal.tools/mechanics/unholy_might/',
                'corroboration':'https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/keywords.json#L4484-L4486'}
        if id_=='unique:redblade-banner:regular' and 'current_weapon_tooltip' in envelope:
            r=envelope['record']; profile=envelope['current_weapon_tooltip']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='105cea158243df98eea16aceb85887acbfed3856fc80860053d195847ae422c1'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==('Redblade Banner','Shield','unique','regular')
                    and r.get('current_item_reference',{}).get('item_id')==317 and r['change_source']=='ggg-100-catalogue-documented-redblade-banner'
                    and profile['base']=='Heraldric Tower Shield' and profile['build']=='1.0.0b'
                    and 'Gain Redblade Ferocity for 8 seconds when your Warcry counts at least 20 Power' in profile['native'],
                    'Named Redblade Ferocity predecessor changed')
            envelope['current_redblade_ferocity']={'scope':'Shield Skills','duration_seconds':8,
                'source':'https://vaal.tools/mechanics/redblade_ferocity/',
                'corroboration':'https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/keywords.json#L3721-L3723'}
        if id_=='unique:eyes-of-the-runefather:regular' and 'current_weapon_tooltip' in envelope:
            r=envelope['record']; profile=envelope['current_weapon_tooltip']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='59e91fe44cc0e0134becc591b538a59c1cdc66183a5d92fb1ae083879bbccb93'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==('Eyes of the Runefather','Shield','unique','regular')
                    and r.get('current_item_reference',{}).get('item_id')==420 and r['change_source'] is None
                    and profile['base']=='Venerable Defender' and profile['build']=='1.0.0b'
                    and "Gain 1 Runefather's Boast per Power of targets affected by Runefather's Challenge you kill" in profile['native'],
                    'Named Eyes of the Runefather condition predecessor changed')
            envelope['current_runefather_context']={'challenge_power':5,'boast_maximum':10000,'boast_per_stat':1,
                'challenge_source':'https://vaal.tools/mechanics/runefather_s_challenge/',
                'boast_source':'https://vaal.tools/mechanics/runefather_s_boast/',
                'corroboration':'https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/keywords.json#L3861-L3867'}
        if id_=='unique:duality:regular' and 'current_weapon_tooltip' in envelope:
            r=envelope['record']; profile=envelope['current_weapon_tooltip']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='29923bb071d1bb7b0549afac0ae6953f6d764010f83421a6a33614a199031a6e'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==('Duality','Warstaff','unique','regular')
                    and r['change_source'] is None and profile['base']=='Warding Quarterstaff' and profile['build']=='1.0.0b'
                    and profile['primary_source']=='https://vaal.tools/uniques/duality/'
                    and 'Gain Finality for 0.5 seconds per Combo expended when using Skills' in profile['native'],
                    'Named Duality Finality predecessor changed')
            envelope['current_duality_finality']={'final_strike_increased_crit':100,
                'source':'https://vaal.tools/mechanics/finality/',
                'corroboration':'https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/keywords.json#L1516-L1518'}
        if id_=='unique:palm-of-the-dreamer:regular' and 'current_weapon_tooltip' in envelope:
            r=envelope['record']; profile=envelope['current_weapon_tooltip']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='44d00d6d398a4ed612e0138dc0b53decdd8dfe359dd0bf2b081ee4783e0affc7'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==('Palm of the Dreamer','Sceptre','unique','regular')
                    and r.get('current_item_reference',{}).get('item_id')==374 and r['change_source']=='ggg-100-sceptre-palm-of-the-dreamer'
                    and profile['base']=='Shrine Sceptre' and profile['build']=='1.0.0b'
                    and 'Dreaming Gloom Shrine' in profile['native'],
                    'Named Palm of the Dreamer shrine effect predecessor changed')
            envelope['current_dreamer_gloom_shrine']={'slain_enemy_max_life_percent':25,
                'source':'https://vaal.tools/mechanics/dreaming_gloom_shrine/',
                'corroboration':'https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/keywords.json#L4556-L4558'}
        if id_=='unique:sadist-s-mercy:regular' and 'current_weapon_tooltip' in envelope:
            r=envelope['record']; profile=envelope['current_weapon_tooltip']; ref=r.get('current_item_reference',{})
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='47c364d1496b8a251b6fa9f3fbd1c6f7cf119ee05c9fa1f3046d23b96cda201e'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==("Sadist's Mercy",'Mace','unique','regular')
                    and ref.get('item_id')==432 and r['change_source'] is None
                    and profile['base']=='Flanged Mace' and profile['build']=='1.0.0b'
                    and any(x['name']=='Harbinger of Madness' and x['skill_gem_id']==1181 and x['role']=='persistent_grant' for x in ref.get('skills',[])),
                    "Named Sadist's Mercy skill condition predecessor changed")
            envelope['current_sadists_harbinger']={'kill_interval_seconds':0.05,'kill_enemy_life_percent':8,
                'more_per_enemy_power_percent':5,'radius_metres':2,
                'source':'https://vaal.tools/skills/harbinger_of_madness/','corroboration':'https://poe2db.tw/us/Harbinger_of_Madness'}
        if id_ in (named_flasks4 or {}):
            proof=named_flasks4[id_]
            hold=proof['equipEvidence']
            old={'kind':'required_level','level':hold['displayedLevel'],'current_source':proof['source'],
                 'corroborating_source':proof['corroboration']}
            require(envelope['current_unique_facts'].count(old)==1 and
                    sum(f['kind']=='required_level' for f in envelope['current_unique_facts'])==1,
                    'Named Flask equip projection changed: '+id_)
            envelope['current_unique_facts']=[f for f in envelope['current_unique_facts'] if f!=old]
            envelope['current_flask_equip_hold']={**hold,'source':proof['source'],
                                                  'effectiveReference':proof['corroboration']}
        if id_=='unique:darkness-enthroned:regular' and id_ in (named_belt_variants3 or {}):
            envelope['current_named_belt_variants']['sockets']=named_belt_variants3[id_]['socketProof']
        if id_=='unique:the-eternal-spark:regular' and 'current_unique_profile' in envelope:
            r=envelope['record']
            legacy=envelope['current_unique_profile']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='2099bca196ca67ea11ec92664c39967d9b28de3dbb624e9ef5534d81e189d162'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==('The Eternal Spark','Focus','unique','regular')
                    and legacy['unique_id']==137 and legacy['base']=='Crystal Focus' and legacy['pob_file']=='focus.lua'
                    and sum(line[:2]==['fixed_numeric','40% increased Mana Regeneration Rate'] for line in legacy['stats'])==1
                    and legacy['stats'].count(['fixed_numeric','40% increased Mana Regeneration Rate while stationary',58])==1,
                    'Named Eternal Spark current tooltip predecessor changed')
            envelope['current_eternal_spark_recovery']={'build':'1.0.0c','unique_id':137,'base_id':2580,
                'replaces':['fixed_numeric','40% increased Mana Regeneration Rate while stationary',58],
                'retains':'40% increased Mana Regeneration Rate','current':'100% more Mana Recovery from Flasks',
                'source':'https://vaal.tools/uniques/the_eternal_spark/','corroboration':'https://poe2db.tw/us/The_Eternal_Spark'}
        if exact_recovery_witnesses and id_=='unique:viper-s-pledge:regular':
            r=envelope['record']
            profile=envelope['current_weapon_tooltip']
            proof=r['current_item_reference']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='4b8a3f84036e89e25cf939bb893bba094057e99d6a51908091f77d14e87d9ce7'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==("Viper's Pledge",'Dagger','unique','regular')
                    and profile['unique_id']==472 and profile['base_id']==2128 and profile['grants']==['Blood Sacrifice (level 10)']
                    and proof['item_id']==472 and proof['skills']==[{'base_item_id':5860,'granted_effect_id':794,'name':'Blood Sacrifice',
                        'note':'Level 10. Sacrifices 25% of maximum Life to grant Blood Sacrament.','role':'item_cast',
                        'skill_gem_id':1435,'slug':'blood_sacrifice'}],
                    'Named Viper Blood Sacrifice range predecessor changed')
            envelope['current_viper_blood_sacrifice_range']={'build':'1.0.0c','unique_id':472,'base_id':2128,
                'skill_base_id':5860,'effect_id':794,'skill_gem_id':1435,'skill':'Blood Sacrifice','min':1,'max':20,
                'source':'https://vaal.tools/uniques/viper_s_pledge/','example_source':'https://poe2db.tw/us/Vipers_Pledge',
                'second_example_source':'https://poe2k.com/db/uniques/vipers-pledge'}
        if exact_recovery_witnesses and id_=='unique:sanguis-heroum:regular':
            r=envelope['record']
            p=envelope['current_projected_tooltip']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='18a4a3a424ada26612b93a14ec881b102380a49bc5c6fc426e3f87654e870a36'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==('Sanguis Heroum','Charm','unique','regular')
                    and p['base']=='Staunching Charm' and p['primary_source']=='https://vaal.tools/uniques/sanguis_heroum/'
                    and 'Creates Consecrated Ground for 4 seconds on use' in p['native']
                    and p['charm_use']['seconds']==3 and p['charm_use']['trigger']=='Used when you start Bleeding',
                    'Exact Sanguis Heroum radius predecessor changed')
            envelope['current_sanguis_ground_radius']={'build':'1.0.0c','unique_id':355,'base_id':2680,'effect':'Consecrated Ground',
                'radius_m':1.4,'source':p['primary_source']}
        if exact_recovery_witnesses and id_=='unique:igniferis:regular':
            r=envelope['record']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='b8da391b1a9b71e7d71a345a9dc311d025a198846c8428524101683cf512fe4c'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==('Igniferis','Amulet','unique','regular')
                    and r['change_source']=='ggg-100-catalogue-documented-igniferis'
                    and sum(tuple(line)==('Granted skill (built-in)','Warmth','https://poe2db.tw/us/Igniferis') for line in envelope['reviewed'])==1,
                    'Named Igniferis Warmth range predecessor changed')
            envelope['current_igniferis_warmth_range']={'build':'1.0.0c','unique_id':140,'base_id':2599,'skill':'Warmth',
                'min':1,'max':20,'source':'https://vaal.tools/uniques/igniferis/'}
        if exact_recovery_witnesses and id_=='unique:nightfall:regular':
            r=envelope['record']
            p=envelope['current_weapon_tooltip']
            proof=r['current_item_reference']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='86219ef335ff531ef3aea9631f4eff4fc8f5ea587ef18f9b35db1603951e7e85'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==('Nightfall','Shield','unique','regular')
                    and proof['item_id']==419 and proof['base']==p['base']=='Glacial Fortress Tower Shield'
                    and p['grants']==['Raise Shield','Soaring Midnight']
                    and proof['item_url']==p['primary_source']=='https://vaal.tools/uniques/nightfall/',
                    'Exact Nightfall Soaring Midnight range predecessor changed')
            envelope['current_nightfall_soaring_midnight_range']={'build':'1.0.0c','unique_id':419,'base_id':3064,'skill':'Soaring Midnight',
                'skill_base_id':5178,'skill_gem_id':1183,'effect_id':584,'active_skill_id':1176,'min':1,'max':20,
                'source':p['primary_source'],'example_level':16,'example_source':'https://poe2db.tw/us/Nightfall'}
        if exact_recovery_witnesses and id_=='unique:keelhaul:regular':
            r=envelope['record']
            p=envelope['current_projected_tooltip']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='ceca89a5e7fcf3b7d550f3db296810e6317de2fa88b72fc76726e4a69a24a772'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==('Keelhaul','Belt','unique','regular')
                    and p['base']=='Linen Belt' and p['grants']==['Geyser'] and p['primary_source']=='https://vaal.tools/uniques/keelhaul/'
                    and 'Trigger Geyser Skill when you use a Flask' in p['native'],
                    'Exact Keelhaul Geyser range predecessor changed')
            envelope['current_keelhaul_geyser_range']={'build':'1.0.0c','unique_id':182,'base_id':2641,'skill':'Geyser','min':1,'max':20,'source':p['primary_source']}
        if exact_recovery_witnesses and id_=='unique:rondel-of-fragility:regular':
            r=envelope['record']
            p=envelope['current_named_amulet_native']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='3d82c2335d75d6748fa59bf02f593a3872e5c79b6fe4d51a5ca1abc641f0c0a6'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==('Rondel of Fragility','Amulet','unique','regular')
                    and p['base']=='Lunar Amulet' and p['heldDisplayWitness']['namedId']==149
                    and p['grants']==['Empower Medallion'] and p['level']==14
                    and p['source']=='https://vaal.tools/uniques/rondel_of_fragility/',
                    'Exact Rondel Empower Medallion range predecessor changed')
            envelope['current_rondel_empower_range']={'build':'1.0.0c','unique_id':149,'base_id':2604,
                'skill':'Empower Medallion','line_index':0,'min':1,'max':20,'source':p['source']}
        if exact_recovery_witnesses and id_=='unique:ashcaller:regular':
            r=envelope['record']
            p=envelope['current_weapon_tooltip']
            ref=r['current_item_reference']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='28e0bc11c4ec2947a6e3c05e60869d6464e21e9b532777f569be0102bb061274'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==('Ashcaller','Wand','unique','regular')
                    and ref['item_id']==468 and ref['base']==p['base']=='Searing Wand'
                    and p['grants']==['Burning Effigy','Spirits of Ngamahu']
                    and ref['item_url']==p['primary_source']=='https://vaal.tools/uniques/ashcaller/'
                    and any(x['skill_gem_id']==1384 and x['base_item_id']==5758 and x['granted_effect_id']==736 and x['role']=='trigger' for x in ref['skills']),
                    'Exact Ashcaller named trigger predecessor changed')
            envelope['current_ashcaller_spirit_rank_witness']={'build':'1.0.0c','unique_id':468,'base_id':2187,
                'raw_skill':'Spirits of Ngamahu','skill':'Spirit of Ngamahu','line_index':1,'min':1,'max':20,
                'source':p['primary_source'],'skill_base_id':5758,'skill_gem_id':1384,'effect_id':736,
                'example_level':11,'example_sources':['https://mobalytics.gg/poe-2/database/weapons/ashcaller','https://exilenexus.com/poe2/uniques/ashcaller']}
        if exact_recovery_witnesses and id_=='unique:ligurium-talisman:regular':
            r=envelope['record']
            p=envelope['current_named_amulet_native']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='4d20dfb731f3702d6e762e6629f2ac8910136cc4e379fdd8656048700a10db32'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==('Ligurium Talisman','Amulet','unique','regular')
                    and p['base']=='Lapis Amulet' and p['grants']==['Self Sacrifice'] and p['level']==35
                    and p['officialChange']=='ggg-100-unique-ligurium-talisman'
                    and p['source']=='https://vaal.tools/uniques/ligurium_talisman/',
                    'Exact Ligurium Self Sacrifice predecessor changed')
            envelope['current_ligurium_self_sacrifice_range']={'build':'1.0.0c','unique_id':148,'base_id':2603,
                'skill':'Self Sacrifice','line_index':0,'min':1,'max':20,'source':p['source']}
        if exact_recovery_witnesses and id_=='unique:the-everlasting-gaze:regular':
            r=envelope['record']
            p=envelope['current_named_amulet_native']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='b803129000b1c60d5d9dc695feba89c7f9decd841173815e563c2c0175d5c58e'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==('The Everlasting Gaze','Amulet','unique','regular')
                    and p['base']=='Azure Amulet' and p['grants']==['Blessing of Lunaris'] and p['level'] is None
                    and p['equipHold']['regularBaseId']==2600 and 'Zealot’s Oath' in p['explicit']
                    and p['source']=='https://vaal.tools/uniques/the_everlasting_gaze/',
                    'Exact Everlasting Gaze Blessing range predecessor changed')
            envelope['current_gaze_lunaris_range']={'build':'1.0.0c','unique_id':142,'base_id':2600,
                'skill':'Blessing of Lunaris','line_index':0,'min':1,'max':20,'source':p['source']}
        if exact_recovery_witnesses and id_=='unique:siegebreaker:regular':
            r=envelope['record']; p=envelope['current_projected_tooltip']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='6d5188a294b1ce280b4c761d1705ae75c7687cf1a5689b8423a58692ad39bc49'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==('Siegebreaker','Belt','unique','regular')
                    and p['base']=='Ornate Belt' and p['grants']==['Bunkerbuster'] and p['equip']['level']==50
                    and p['primary_source']=='https://vaal.tools/uniques/siegebreaker/'
                    and '-1.5 seconds to Minion Revival timer when you cast Bunkerbuster' in p['native'],
                    'Exact Siegebreaker rank predecessor changed')
            envelope['current_siegebreaker_bunkerbuster_range']={'build':'1.0.0c','unique_id':500,'base_id':2645,
                'skill':'Bunkerbuster','line_index':0,'min':1,'max':20,'source':p['primary_source']}
        projected_grants={
            'unique:penance:regular':('Penance','Crossbow','Conscripted Instrument',454,3681,'penance','Load Graven Stakes',
                '153b9cca547b177fc32d038ef97b977db35e32e50bca27b4d1868a7464e06801'),
            'unique:shiversting:regular':('Shiversting','Two Hand Sword','Bastard Sword',516,1992,'shiversting','Arctic Cyclone',
                '9219d627665cba95c6c78f178a1dd2d60b9cf57c442742d2ad5ef5e0bc2fa2de')
        }
        if exact_recovery_witnesses and id_ in projected_grants:
            name,slot,base,unique_id,base_id,slug,skill,digest=projected_grants[id_]
            r=envelope['record']
            p=envelope['current_projected_tooltip']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()==digest
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==(name,slot,'unique','regular')
                    and 'current_item_reference' not in r and p['name']==name and p['base']==base
                    and p['grants']==[skill] and p['grant_source_scope']==[]
                    and p['primary_source']=='https://vaal.tools/uniques/'+slug+'/',
                    'Exact named projected grant predecessor changed: '+id_)
            envelope['current_projected_grant_range']={'build':'1.0.0c','unique_id':unique_id,'base_id':base_id,'skill':skill,
                'min':1,'max':20,'source':p['primary_source']}
        if exact_recovery_witnesses and id_=='unique:the-burden-of-shadows:regular':
            r=envelope['record']; p=envelope['current_weapon_tooltip']; ref=r['current_item_reference']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='26c652708342e0ed7bb7f2007b29b658c39aee1bfff1f2cd0a4325379408ce37'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==('The Burden of Shadows','Staff','unique','regular')
                    and ref['item_id']==248 and ref['base']==p['base']=='Chiming Staff'
                    and p['grants']==p['existing_grant_names']==['Sigil of Power']
                    and p['build']=='1.0.0b' and p['equip']['level']==56 and p['equip']['intelligence']==46
                    and p['native']==['Skills Gain 1% of Damage as Chaos Damage per 3 Life Cost','(20–30)% increased Cast Speed','Skill Mana Costs Converted to Life Costs']
                    and ref['item_url']==p['primary_source']=='https://vaal.tools/uniques/the_burden_of_shadows/'
                    and ref['skills']==[{'base_item_id':574,'granted_effect_id':119,'name':'Sigil of Power','role':'base_skill','skill_gem_id':178,'slug':'sigil_of_power'}],
                    'Exact Burden of Shadows named Sigil grant predecessor changed')
            envelope['current_burden_sigil_range']={'build':'1.0.0c','unique_id':248,'base_id':2202,'line_index':0,'skill':'Sigil of Power',
                'skill_base_id':574,'skill_gem_id':178,'effect_id':119,'min':1,'max':20,'source':p['primary_source']}
        if exact_recovery_witnesses and id_=='unique:silks-of-veneration:regular':
            r=envelope['record']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='749828f7736561981a9582df7760921c9abffa37cb01710f9519ee17083cf35c'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==('Silks of Veneration','Body armour','unique','regular')
                    and r['identity_evidence']['status']=='historical' and r['identity_evidence']['version']=='0.5.5'
                    and r['identity_evidence']['build']=='0.5.5.5' and r['fields']=={} and not r['change_source'],
                    'Exact Silks of Veneration predecessor changed')
            envelope['current_silks_regular_profile']={'build':'1.0.0c','unique_id':294,'base_id':2336,'base':'Arcane Raiment',
                'base_metadata':'FourBodyInt14','named_req_level':0,'base_req_level':0,'base_drop_level':67,
                'tooltip_level':67,'intelligence':121,'excluded_forged_base_id':5440,
                'sources':['https://vaal.tools/uniques/silks_of_veneration/','https://mobalytics.gg/poe-2/database/armours/silks-of-veneration'],
                'implicits':['+1 to maximum Elemental Infusions'],
                'explicit':['150–200% increased Energy Shield','+30–50 to Spirit','+20–30 to Intelligence',
                            '30–50% increased Energy Shield Recharge Rate','Current Energy Shield also grants Elemental Damage reduction']}
        if exact_recovery_witnesses and id_=='unique:atsak-s-sight:regular':
            r=envelope['record']; p=envelope['current_unique_profile']; e=envelope['named_armour_equip']
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='7cc90c6b5a7a69408bdb908dccf58f74efdacae0423338ed1494cb9d0fa6dcb5'
                    and tuple(r[k] for k in ('name','slot','kind','variant'))==("Atsak's Sight",'Helmet','unique','regular')
                    and p['unique_id']==74 and p['base']=='Veiled Mask' and p['pob_file']=='helmet.lua'
                    and p['base_metadata']=='Metadata/Items/Armours/Helmets/FourHelmetDexInt4'
                    and p['stats']==[['range','(100-150)% increased Evasion and Energy Shield',480,['UniqueLocalIncreasedEvasionAndEnergyShield14',1089]],
                                     ['range','(30-40)% increased Critical Hit Chance',482,['UniqueCriticalStrikeChance3',1576]],
                                     ['range','+(10-20) to Dexterity',483,['UniqueDexterity13',413]],
                                     ['range','+(10-20) to Intelligence',484,['UniqueIntelligence14',465]],
                                     ['fixed_effect','Critical Hits Poison the enemy',485]]
                    and e['source']=='https://vaal.tools/uniques/atsak_s_sight/' and e['base']==p['base']
                    and e['equip']=={'dexterity':23,'intelligence':23,'level':28},
                    'Exact Atsak current Poison prerequisite changed')
            envelope['current_atsak_poison']={'build':'1.0.0c','unique_id':74,'base_id':2435,'source':e['source'],
                'official':'https://pathofexile2.com/community/post/12865','replaces':['fixed_effect','Critical Hits Poison the enemy',485],
                'current':'Ambushing Hits inflict Poison'}
        if id_ in PROMOTED_LEDGER_ART and id_ in art_ids:
            # Artwork does not participate in the native profile predecessor proof.
            art_id=art_ids[id_]
            envelope['art_id']=art_id
            if not envelope['record'].get('ledger_ids'):
                envelope['record']={**envelope['record'],'ledger_ids':[art_id]}
        if id_ in LATE_NAMED_CARD_ART and id_ in unique_art:
            regular101_art=CURRENT_REGULAR_101_STANDALONE_ART.get(id_)
            if regular101_art:
                r=envelope['record']; witness=regular101_art
                require((r['name'],r['slot'],r['kind'],r['variant'])==(witness['name'],witness['slot'],'unique','regular')
                        and (not r.get('identity_evidence') or (id_=='unique:rise-of-the-phoenix:regular'
                             and witness['identity_kind']=='retained_historical_current_reference')
                             or (id_=='unique:prism-of-belief:regular' and witness['identity_kind']=='retained_current_accessory'
                                 and r.get('identity_evidence')==witness['retained_history'])),
                        'Wrong current regular named artwork route: '+id_)
                if witness['identity_kind']=='reviewed_utility':
                    require(envelope.get('reviewed',[])[0]==['Base',witness['base'],witness['art']['source']],
                            'Missing exact current utility artwork reference: '+id_)
                elif witness['identity_kind']=='named_reference':
                    ref=r.get('current_item_reference',{})
                    require((ref.get('item_id'),ref.get('vaal_name'),ref.get('base'),ref.get('item_url'))==
                            (witness['unique_id'],witness['name'],witness['base'],witness['vaal_source']),
                            'Missing exact current named artwork identity: '+id_)
                elif witness['identity_kind']=='official_reenabled':
                    official=envelope['sources'].get(r.get('change_source'),{})
                    require(id_=='unique:goldshaper:regular' and r.get('item_card_reference')==witness['art']['source']
                            and official.get('url')==witness['official_source'] and official.get('version')=='1.0.1'
                            and official.get('passage')==witness['official_anchor'] and official.get('item_keys')==[id_],
                            'Wrong exact Goldshaper 1.0.1 enablement: '+id_)
                elif witness['identity_kind']=='native_weapon_profile':
                    p=envelope.get(witness['witness'],{})
                    require(id_ in ('unique:sable-edge:regular','unique:viper-s-pledge:regular')
                            and p.get('name')==r['name'] and p.get('base')==witness['base'] and p.get('slot')==r['slot']
                            and p.get('kind')=='unique' and p.get('variant')=='regular' and p.get('build')=='1.0.0b'
                            and p.get('primary_source')==witness['vaal_source'] and p.get('secondary_source')==witness['art']['source'],
                            'Missing exact native named regular weapon art identity: '+id_)
                elif witness['identity_kind']=='retained_historical_current_reference':
                    ref=r.get('current_item_reference',{}); p=envelope.get('current_weapon_tooltip',{})
                    require(id_=='unique:rise-of-the-phoenix:regular'
                            and (ref.get('item_id'),ref.get('vaal_name'),ref.get('base'),ref.get('item_url'))==
                                (witness['unique_id'],witness['name'],witness['base'],witness['vaal_source'])
                            and p.get('name')==r['name'] and p.get('base')==witness['base'] and p.get('slot')==r['slot']
                            and p.get('variant')=='regular' and p.get('build')=='1.0.0b'
                            and p.get('primary_source')==witness['vaal_source'],
                            'Missing exact current Rise identity; retain archive provenance: '+id_)
                elif witness['identity_kind']=='retained_current_accessory':
                    profile=envelope.get('current_accessory_base',{})
                    require(id_=='unique:prism-of-belief:regular' and r.get('item_card_reference')==witness['art']['source']
                            and (profile.get('name'),profile.get('base'),profile.get('slot'),profile.get('source'))==
                            (witness['name'],witness['base'],witness['slot'],witness['vaal_source'])
                            and ['Jewel limit','1','steam-27351993'] in envelope.get('reviewed',[])
                            and ['One eligible skill','+1–3 levels to the skill named on the jewel',witness['art']['source']] in envelope['reviewed'],
                            'Missing exact retained current accessory artwork witness: '+id_)
                else:
                    require(False, 'Unrecognized current regular artwork witness: '+id_)
            current_art=CURRENT_101_DUAL_SOURCE_ART.get(id_)
            if current_art:
                r=envelope['record']; delta=patch_deltas.get(id_,{})
                require(r['name']==current_art['name'] and r['slot']==current_art['slot'] and r['kind']=='unique'
                        and r['variant']=='regular' and delta.get('version')=='1.0.1'
                        and delta.get('source')=='https://pathofexile2.com/community/post/24252'
                        and any(n['anchor']==current_art['anchor'] for n in delta.get('notes',[])),
                        'Wrong exact current named artwork identity or drop enablement: '+id_)
            dual_art=CURRENT_DUAL_SOURCE_ART.get(id_)
            if dual_art:
                name,alias,db,vaal,base,slot,witness,raw,url,width,height,sha,vaal_icon,vaal_sha=dual_art
                p=envelope.get(witness,{})
                r=envelope['record']
                source='https://vaal.tools/uniques/'+vaal+'/'
                require(r['name']==name and r['slot']==slot and r['kind']=='unique' and r['variant']=='regular',
                        'Wrong emitted current named art identity: '+id_)
                if witness in ('current_projected_tooltip','current_weapon_tooltip'):
                    require(p.get('primary_source')==source and p.get('secondary_source')=='https://poe2db.tw/us/'+db
                            and p.get('base')==base and p.get('slot')==slot
                            and p.get('source_name',name)==alias
                            and p.get('build')=='1.0.0b',
                            'Missing current exact item tooltip for artwork: '+id_)
                    ref=r.get('current_item_reference')
                    if ref:
                        require(ref['item_id']==raw and ref['vaal_name']==alias and ref['base']==base and ref['item_url']==source,
                                'Wrong exact named art item ID: '+id_)
                elif witness=='current_accessory_base':
                    require(p.get('source')==source and p.get('base')==base and p.get('slot')==slot,
                            'Missing current exact Jewel witness: '+id_)
                else:
                    require(witness=='current_named_ring_copies' and p.get('source')==source and p.get('observations'),
                            'Missing current exact Ring witness: '+id_)
            ring_art=CURRENT_NAMED_RING_ART.get(id_)
            if ring_art:
                name,slug,file,webp_sha,png_sha,vaal,jewel,ancestor=ring_art
                witness=envelope.get('current_named_ring_socket',{})
                profile=witness.get('namedProfile',{})
                require(witness.get('build')=='1.0.0b' and witness.get('jewel')==jewel
                        and witness.get('socketCount')==1 and witness.get('source')=='https://vaal.tools/uniques/'+vaal+'/'
                        and profile.get('base')=='Ring' and profile.get('archiveId')=='unique:sekhema-s-resolve-'+ancestor+':regular',
                        'Missing current exact named Ring witness: '+id_)
            envelope["unique_art"]=unique_art[id_]
        # Official 1.0.1 notes are not part of any pinned older-profile predecessor digest.
        if id_ in patch_deltas: envelope['patch_delta_101']=patch_deltas[id_]
        # These exact 1.0.1 observations do not change earlier item records or predecessor digests.
        native101=selected_native_101(id_, record, sources)
        if native101: envelope['current_native_101']=native101
        # Range/charge-only fixture builds intentionally omit the current patch and
        # canonical slot packs. Full publication or an explicitly requested patch
        # overlay must retain the exact named predecessor and source guards.
        if exact_recovery_witnesses or patch_101 is not None:
            named101=selected_named_observation_101(id_, envelope['record'], envelope['sources'], envelope.get('patch_delta_101'))
            if named101: envelope['current_named_observation_101']=named101
        same_name_sceptre=same_name_sceptre_101(id_,envelope)
        if same_name_sceptre: envelope['current_sands_sceptre_reference']=same_name_sceptre
        utility101=selected_utility_101(id_, record, sources)
        if utility101: envelope['current_utility_101']=utility101
        crafting101=selected_crafting_101(id_, record, sources)
        if crafting101: envelope['current_crafting_101']=crafting101
        if exact_recovery_witnesses and id_=='unique:snakebite:regular':
            # This late artwork witness deliberately leaves the frozen native
            # profile's historical source payload and bridge predecessor intact.
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='fa5370dcecc30acd395497990e3da8b0d061220926e782e3ecc662812d088cb6'
                    and envelope.get('unique_art')=={'height': 212, 'historical_source': 'https://pathofmuffins.com/uniques/snakebite', 'image': 'https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/Snakebite.webp', 'pixels_sha256': 'dbf74a428915c2c752e0256084aab545a92bc9b26cb3c55a31dca35019e1b205', 'source': 'https://poe2db.tw/us/Snakebite', 'version': '0.5.5', 'width': 212}
                    and envelope['record']['name']=='Snakebite' and envelope['record']['slot']=='Gloves'
                    and envelope['record']['kind']=='unique' and envelope['record']['variant']=='regular',
                    'Exact Snakebite current-art predecessor changed')
            envelope['current_snakebite_art_101']={'version': '1.0.1', 'name': 'Snakebite', 'unique_id': 83, 'base_id': 2455, 'base_metadata': 'Metadata/Items/Armours/Gloves/FourGlovesDex5', 'source': 'https://vaal.tools/uniques/snakebite/', 'source_sha256': '0e7c4665dff4a32cdf585f99f9e62f5ac0ed4a97175b4b863bbbfdc21c431f74', 'poe2db_sha256': 'bf4efae3a4af04b24682cbf88df26c91e160bccc168e3f8967a826c05b0e1d3a', 'vaal_icon': 'https://vaal.tools/icons/0e025ecf520277c4.webp', 'vaal_icon_sha256': '3ac39ac0b4046830f22b01ca9a5fd5cfc6aab38df93820f39d80d8ed60954dd9', 'shared_alpha_sha256': '44188f668ebc432ffec592046ad78804bada71f1c6e0f9e66b3d67d3ffb5be75'}
            envelope['unique_art']={**envelope['unique_art'],'version':'1.0.1','historical_source':None}
        if exact_recovery_witnesses: heroic_101(envelope,id_,json_bytes)
        if exact_recovery_witnesses and id_=='unique:zerphi-s-serape:regular':
            # Preserve the official 1.0 rework and contested base/equip wording.
            require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='f5a605029dc6a860f3a0d1925501e6226c42ce8519a3d4d972eea49f14266ed0'
                    and (record['name'],record['kind'],record['slot'],record['variant'])==("Zerphi's Serape",'unique','Body armour','regular'),
                    'Wrong exact Zerphi current ordinary predecessor')
            envelope['current_zerphi_101']={'version': '1.0.1', 'name': "Zerphi's Serape", 'kind': 'unique', 'slot': 'Body armour', 'variant': 'regular', 'unique_id': 282, 'base_id': 2381, 'base_metadata': 'Metadata/Items/Armours/BodyArmours/FourBodyDexInt11', 'implicit_mod_id': 1790, 'implicit': 'Gain 1 Tailwind when you enter Stealth.', 'explicit': 'Lose 1% of maximum Life per second while you have a Soul.', 'source': 'https://vaal.tools/uniques/zerphi_s_serape/', 'source_sha256': '50828adb33bae0def01f0c8fae2b2ec153512edf12fec2ba2f914b35c3bfad5e', 'corroboration': 'https://poe2db.tw/us/Zerphis_Serape', 'corroboration_sha256': 'f50fcfd63ee199b67c63e1058c1ef1f366e759a2f9d35a3547210d2d15b35b19', 'snapshot': '320dfed2fa05'}
        if id_ in CURRENT_SOCKETABLE_101_ART and id_ in nonunique_art:
            pin=CURRENT_SOCKETABLE_101_ART[id_]
            predecessor={k:v for k,v in envelope.items() if k!='nonunique_art'}
            require(hashlib.sha256(json_bytes(predecessor)).hexdigest()==pin['predecessor_sha256'],
                    'Exact current socketable artwork predecessor changed: '+id_)
            require(id_ in reviewed and envelope['range_observations']['historical_only_socketable'] is True
                    and envelope['range_observations']['historical_build']=='0.5.5.10',
                    'Exact archived socketable scope changed: '+id_)
            envelope['current_socketable_art_101']={k:v for k,v in pin.items() if k!='art'}
        payload=json_bytes(envelope)
        digest=hashlib.sha256(payload).hexdigest()
        path=DIR/f"{id_.replace(':','--')}.{digest}.json"
        require(path not in files,'Artifact path collision')
        files[path]=payload
        former_consumable=ranges.get(id_,{}).get('historical_only_consumable',False)
        if record['kind']=='charm':
            require(former_consumable,'Charm catalogue entry lacks exact historical-only base evidence: '+id_)
        former_socketable=ranges.get(id_,{}).get('historical_only_socketable',False)
        require(former_socketable==record.get('historical_socketable_only',False),
                'Archive-only socketable lacks exact historical observation: '+id_)
        former_accessory=ranges.get(id_,{}).get('historical_only_accessory',False)
        require(former_accessory==record.get('historical_accessory_only',False),
                'Archive-only accessory lacks exact historical observation: '+id_)
        former_variant=bool(ranges.get(id_,{}).get('historical_accessory_variant'))
        require(former_variant==(id_ in VARIANTS),'Archive accessory variant lacks exact observation: '+id_)
        if former_variant:
            refs['archive_variant_qualifier']=record['archive_variant_qualifier']
        if former_accessory or former_variant:
            require(not any(field in envelope for field in ('base_observations','before_comparisons','art_id','unique_art','nonunique_art')),
                    'Historical accessory cannot claim current profile, comparison, or artwork: '+id_)
        historical={'historical_identity':True} if (former_consumable and id_ not in charges) or former_socketable or former_accessory or former_variant or ('identity_evidence' in record and record['change_evidence']=='no_documented_change') else {}
        labels={'filter_statuses':[n['type'] for n in record['filter_notices']]} if 'filter_notices' in record else {}
        labels.update({k:record[k] for k in ('renamed_to','withdrawn_filter_notice') if k in record})
        if 'current_item_reference' in record:
            historical={}
            labels['current_item_reference']=True
        if id_ in reviewed:
            historical={}
            labels['reviewed_properties']=True
            if all(line[0]=='How to get it' for line in envelope['reviewed']):
                labels['acquisition_only']=True
            if id_==HORNS: labels['fixed_effect_count']=3
            if id_ in REVIEWED_UNIQUE_FIXED: labels['fixed_unique_effects']=True
            # Classify the compiled record, not its unpublished placeholder fields.
            if (record['kind'] in ('base','currency') and record['variant']=='regular'
                    and record['change_evidence']=='no_documented_change' and record['change_source'] is None
                    and id_ not in refs_by_base
                    and all(line[0]=='Inventory size' for line in envelope['reviewed'])
                    and not any(f['status']=='official' for f in record['fields'].values())
                    and not any(k in envelope for k in ('base_observations','range_observations','charge_observations','before_comparisons'))):
                labels['inventory_size_only']=True
        if id_ in profiles:
            historical={}
        if id_=='unique:loreweave:regular' and 'current_armour_variant' in envelope:
            v=envelope['current_armour_variant']
            require(historical=={'historical_identity':True} and record['name']=='Loreweave' and
                    record['identity_evidence']['status']=='historical' and not record.get('filter_notices') and
                    v['mode']=='current_equip_only' and v['variant_key']=='ornate-ringmail-equip' and
                    v['equipment']=={'base':'Ornate Ringmail','requires':{'level':43,'str':45,'int':45},
                                     'equipLevelHold':{'reason':'display_fallback_matches_drop_level_only','namedReqLevel':0,
                                                       'regularBaseReqLevel':0,'regularBaseDropLevel':43,'regularBaseId':2366}},
                    'Loreweave current named requirement must not broaden to archive or acquisition')
            # The same exact-name card has a supported current named equip reference.
            # Keep the original archive identity in the detail; no current recipe/drop claim.
            historical={}
        if id_=='unique:voll-s-protector:regular' and 'current_armour_variant' in envelope:
            v=envelope['current_armour_variant']
            require(historical=={'historical_identity':True} and record['name']=="Voll's Protector" and
                    record['identity_evidence']['status']=='historical' and not record.get('filter_notices') and
                    v['mode']=='current_named_armour_partial' and v['variant_key']=='plated-vestments-current-observation' and
                    v['equipment']=={'base':'Plated Vestments','requires':{'level':59,'str':52,'int':52},
                                     'equipLevelHold':{'reason':'display_fallback_matches_drop_level_only','namedReqLevel':0,
                                                       'regularBaseReqLevel':0,'regularBaseDropLevel':59,'regularBaseId':2847}} and
                    v['native']=={'explicit':['150–200% increased Armour and Energy Shield','25% reduced maximum Mana',
                                               '+13–17% to Chaos Resistance','25% chance to gain a Power Charge on Critical Hit'],
                                  'implicits':[]},
                    'Voll current named armour must not broaden to older copies or other variants')
            # This exact-name item has a supported current base, source and statistics.
            # Preserve older provenance within the independently sourced item detail.
            historical={}
        if id_=='unique:silks-of-veneration:regular' and 'current_silks_regular_profile' in envelope:
            v=envelope['current_silks_regular_profile']
            require(historical=={'historical_identity':True} and record['name']=='Silks of Veneration' and
                    record['identity_evidence']['status']=='historical' and not record.get('filter_notices') and
                    v['build']=='1.0.0c' and v['unique_id']==294 and v['base_id']==2336 and v['base']=='Arcane Raiment' and
                    v['excluded_forged_base_id']==5440 and v['named_req_level']==v['base_req_level']==0,
                    'Silks current regular observation must not broaden to historical copies or forged variant')
            # Current regular named tooltip, not a drop/availability claim; keep original archive record.
            historical={}
        if id_=='unique:heroic-tragedy:regular' and envelope.get('current_heroic_101'):
            require(historical=={'historical_identity':True},'Heroic prior scope changed')
            historical={}
        if retired_quarterstaff:
            historical={'historical_identity':True}
            labels['filter_statuses']=['removed']
        if id_ in charges: labels['current_charge_observed']=True
        if not refs.get('ledger_ids') and not historical and not labels.get('renamed_to') and not labels.get('withdrawn_filter_notice') and 'removed' not in labels.get('filter_statuses',[]):
            target=item_patch_target(id_,record,targets)
            if target: refs['ledger_ids']=[target]
        if id_ in index_slots:
            require(not historical, 'An archive item cannot receive a current search slot: '+id_)
            if not slot_confirmation: labels['search_slot']=index_slots[id_]
        # A compact summary pointer reuses only the exact artwork already shown in
        # Details. Never resolve a missing mapping by name, base or neighbouring variant.
        thumbnail={}
        art=envelope.get('nonunique_art') or envelope.get('unique_art')
        if art:
            edition=art.get('edition')
            badge=('Preview' if edition in ('announcement','teaser','showcase') else
                   '0.5.5 art' if art['version']=='0.5.5' else
                   'Gallery art' if id_ in ('unique:ashcaller:regular','unique:belmund-s-bane:regular') else
                   'Shared art' if art.get('shared_art') or art.get('shared_with') else '')
            thumbnail={'thumbnail':{'image':art['image'],'width':art['width'],'height':art['height'],'badge':badge}}
        elif envelope.get('art_id'):
            thumbnail={'thumbnail':{'entry_id':envelope['art_id']}}
        if id_ in patch_deltas:
            require(not historical and not labels.get('renamed_to') and not labels.get('withdrawn_filter_notice')
                    and 'removed' not in labels.get('filter_statuses',[]), 'Noncurrent compiled item cannot receive a 1.0.1 note: '+id_)
            labels['patch101']=True
        equip_hint=confirmed_named_equip_hint(envelope,historical,labels)
        items.append({'id':id_,**{k:envelope['record'][k] for k in SUMMARY},**refs,**historical,**labels,**thumbnail,**equip_hint,'detail':{'url':path.as_posix(),'sha256':digest}})
    materialize_named_upgrades(items,files,version,named_upgrades,DIR,json_bytes,SUMMARY)
    if exact_recovery_witnesses: materialize_older_named_lookup(items,files,version,DIR,json_bytes,SUMMARY)
    index=json_bytes(dict(schema_version=1,version=version,items=items))
    files[DIR/'index.json']=index  # Compatibility for guides loaded before index pinning.
    files[DIR/f'index.{hashlib.sha256(index).hexdigest()}.json']=index
    return files

def emit(doc,output, *, entries=None, artwork=None,unique_artwork=None,nonunique_artwork=None,base_observations=None, range_observations=None, before_comparisons=None, charge_observations=None, reviewed=None, unique_profiles=None, unique_facts=None,base_traits=None,armour_profiles=None,armour_coexist=None,armour_bridges=None,armour_recovered=None,accessory_observations=None,weapon_tooltips=None,weapon_families=None,canonical_slot_confirmations=None,projected_named_profiles=None,ring_native21=None,named_amulet_full3=None,named_jewel_examples2=None,serpent_hatch=None,named_ring_full4=None,named_ring_socket3=None,current_armour_variants=None,amulet_native17=None,named_body_equip20=None,named_armour_equip42=None,named_ranged_equip3=None,named_held_armour_equip3=None,named_talisman_shyaba_equip3=None,named_focus_equip4=None,item_launch_status11223=None,named_jewels_belts9=None,named_flasks4=None,named_closeout6=None,named_belt_variants3=None,ring_copies2=None,amulet_keywords4=None,accessory_base13=None,patch_101=None,exact_recovery_witnesses=False,named_upgrades=None):
    files=build(doc,entries=entries,artwork=artwork,unique_artwork=unique_artwork,nonunique_artwork=nonunique_artwork,base_observations=base_observations,range_observations=range_observations,before_comparisons=before_comparisons,charge_observations=charge_observations,reviewed=reviewed,unique_profiles=unique_profiles,unique_facts=unique_facts,base_traits=base_traits,armour_profiles=armour_profiles,armour_coexist=armour_coexist,armour_bridges=armour_bridges,armour_recovered=armour_recovered,accessory_observations=accessory_observations,weapon_tooltips=weapon_tooltips,weapon_families=weapon_families,canonical_slot_confirmations=canonical_slot_confirmations,projected_named_profiles=projected_named_profiles,ring_native21=ring_native21,named_amulet_full3=named_amulet_full3,named_jewel_examples2=named_jewel_examples2,serpent_hatch=serpent_hatch,named_ring_full4=named_ring_full4,named_ring_socket3=named_ring_socket3,current_armour_variants=current_armour_variants,amulet_native17=amulet_native17,named_body_equip20=named_body_equip20,named_armour_equip42=named_armour_equip42,named_ranged_equip3=named_ranged_equip3,named_held_armour_equip3=named_held_armour_equip3,named_talisman_shyaba_equip3=named_talisman_shyaba_equip3,named_focus_equip4=named_focus_equip4,item_launch_status11223=item_launch_status11223,named_jewels_belts9=named_jewels_belts9,named_flasks4=named_flasks4,named_closeout6=named_closeout6,named_belt_variants3=named_belt_variants3,ring_copies2=ring_copies2,amulet_keywords4=amulet_keywords4,accessory_base13=accessory_base13,patch_101=patch_101,exact_recovery_witnesses=exact_recovery_witnesses,named_upgrades=named_upgrades); output=Path(output).resolve()
    for path,payload in files.items():
        target=output.joinpath(*path.parts)
        for check in (output/'data',target.parent,target): require(not check.is_symlink(),'Catalogue output cannot use symlinks')
        require(target.resolve().is_relative_to(output),'Catalogue output escapes root')
        if path.name!='index.json' and target.exists(): require(target.read_bytes()==payload,'Immutable catalogue artifact mismatch')
    for path,payload in files.items():
        target=output.joinpath(*path.parts)
        target.parent.mkdir(parents=True,exist_ok=True)
        if path.name=='index.json' or not target.exists(): target.write_bytes(payload)
    return files

if __name__=='__main__':
    cli=argparse.ArgumentParser(); cli.add_argument('--input',type=Path,default=INPUT); cli.add_argument('--output',type=Path,required=True)
    args=cli.parse_args(); emit(decode(args.input.read_text(encoding='utf-8')),args.output)
