import argparse, hashlib, json, math, re, unicodedata
from pathlib import Path, PurePosixPath
from urllib.parse import urlsplit, unquote, quote
from item_base_observations import compile_observations
from item_range_observations import compile_ranges
from item_consumable_charge_observations import compile_charge_observations
from item_before_comparisons import compile_before_comparisons
from archive_accessory_variants import VARIANTS, archive_record, display_title

HOSTS={'pathofexile2.com','www.pathofexile2.com','pathofexile.com','www.pathofexile.com'}
DIR=PurePosixPath('data/item-catalogue')
INPUT=Path(__file__).resolve().parents[1]/'docs/poe2/data/item-catalogue-1.0.0.json'
ID=re.compile(r'(?:base|unique|currency|crafting|socketable|fragment|flask|charm|coin|unclassified):[a-z0-9]+(?:-[a-z0-9]+)*:(?:regular|runeforged|runemastered|legacy)')
ITEM_KIND_VARIANTS = {
    'base': {'regular', 'runeforged', 'runemastered', 'legacy'},
    'unique': {'regular', 'runeforged', 'runemastered', 'legacy'},
    **{kind: {'regular'} for kind in ('currency', 'crafting', 'socketable', 'fragment', 'flask', 'charm', 'coin', 'unclassified')},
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

def validate(doc):
    require(doc.get('schema_version')==1 and doc.get('game')=='poe2' and doc.get('version')=='1.0.0','Wrong catalogue/version')
    source_map, items=doc['sources'],doc['items']
    for sid,s in source_map.items():
        u=urlsplit(s['url'])
        require(s['kind']=='official' and s['version']==doc['version'] and u.scheme=='https' and u.netloc in HOSTS and u.path not in {'','/'} and s['section'] and s['passage'],'Invalid official source: '+sid)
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

def catalogue_art_ids(doc, entries, artwork):
    """Use a reviewed exact ledger art ID only; a shared image remains unassigned."""
    if entries is None or artwork is None:
        return {}
    by_id={e["id"]:e for e in entries}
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
        if item["variant"]=="legacy" or "identity_evidence" in item:
            continue
        prefix={"runeforged":"Runeforged ","runemastered":"Runemastered "}.get(item["variant"],"")
        name=prefix+item["name"]
        eligible=[]
        for id_ in item.get("ledger_ids",[]):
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

# Exact body-image + 1.0 PoE2DB history, cross-checked against the named GGG announcement.
DIRECT_1_0_UNIQUE_ART = {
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
    'unique:the-sands-of-time:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Scepters/Uniques/TheSandsOfTime.webp', 'https://poe2db.tw/us/The_Sands_of_Time', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20The%20Sands%20of%20Time'),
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
                    and (direct_match or re.fullmatch(r'/image/Art/2DItems/(?:[A-Za-z0-9_]+/)*Uniques/(?:[A-Za-z0-9_]|%20)+\.(?:webp|png)',img.path,re.I)),
                    'Not standalone PoE2DB Unique artwork: '+key)
        source_name='Splinter of Lorrata' if key=='unique:the-splinter-of-lorrata:regular' else r['name']
        if not showcase_picture:
            require(src.scheme=='https' and src.netloc=='poe2db.tw' and not src.query and not src.fragment
                    and re.fullmatch(r'/us/[^/]+',src.path)
                    and (archive_picture or normal(unquote(src.path[4:]))==normal(source_name)), 'Wrong exact art source: '+key)
        require(re.fullmatch(r'[a-f0-9]{64}',art['pixels_sha256'])
                and all(type(art[k]) is int and 16<=art[k]<=512 for k in ('width','height')),
                'Invalid decoded artwork metadata: '+key)
        hist=r.get('identity_evidence')
        if archive_picture:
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
        if not hist and not official and not archive_picture and not teaser_picture and not showcase_picture:
            exact_provenance = {'source':'poe2db','card':art['source'],'patch':'1.0.0'}
            refs = [(ledger_artwork or {}).get(id_, ()) for id_ in r.get('ledger_ids', ())]
            ann=doc['sources'].get(r.get('change_source'),{})
            named_amendment=(key in ('unique:aegis-aurora:regular','unique:belmund-s-bane:regular')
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
        require(art['version'] == doc['version'] and all(type(art[k]) is int and 16 <= art[k] <= 512
                for k in ('width','height')), 'Invalid artwork version or dimensions: '+key)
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
    require(hashlib.sha256(raw.encode()).hexdigest()=='9ae4b4b61af80d20ff4c6904835282e117c6533fee1b90a3d7888e7666b9366a',
            'Unreviewed 1.0 base references')
    refs=decode(raw)
    equip_families={'Gloves':('Gloves',65,98),'Helmet':('Helmets',83,125),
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
            ('Required level', 'Strength required', 'Intelligence required', 'Armour', 'Energy Shield',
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
    payload=json.dumps(traits,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode('utf-8')
    require(isinstance(traits,dict) and len(traits)==123 and
            hashlib.sha256(payload).hexdigest()==BASE_TRAIT_PIN, 'Unexpected verified current equipment traits')
    exact={}
    for key, trait in traits.items():
        item=items.get(key)
        require(item is not None and item['kind']=='base'
                and tuple(item[k] for k in ('name','slot','variant'))==tuple(trait[k] for k in ('name','slot','variant'))
                and not any(item.get(k) for k in ('historical_accessory_only','identity_evidence','renamed_to'))
                and all(note['type']!='removed' for note in item.get('filter_notices',[])),
                'Current equipment trait identity: '+key)
        require(item['variant']=='regular' or
                (item['variant']=='runeforged' and key in {'base:war-spear:runeforged','base:winged-spear:runeforged'}),
                'Current equipment trait variant: '+key)
        sources=trait['sources']; role=trait['role']; skill=trait['value']
        require(role=='granted_skill' and skill in {'Parry','Raise Shield','Spear Throw','Shrapnel Trap'} and
                all(src.startswith('https://poe2db.tw/us/') for src in sources) and
                not item['fields'].get('granted_skill',{}).get('value'),
                'Wrong verified skill on equipment: '+key)
        auxiliary=[value for label,value,_ in reviewed.get(key,[]) if label=='Granted skill']
        require(sorted(auxiliary)==sorted(trait['aux']) and skill not in auxiliary,
                'Equipment skill duplicates a known grant or loses auxiliary grant: '+key)
        exact[key]={k:v for k,v in trait.items() if k!='aux'}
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


ARMOUR_COEXIST_SHA = '8a3cae2e56e9c1b0a27428c267bcb6e466002adaba61cfcfb9f0dfa939919019'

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
    require(hashlib.sha256(raw).hexdigest()=='c07f465e3c9a6936d557bce1ed9b019bb0d08af75deaca43c2a406fb18d44ab2', 'Unreviewed jewel-socket Ring evidence')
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
    require(hashlib.sha256(raw).hexdigest()=='89fc805c692c2fb1999fc19312a2cccb4d8b48b0f1e4c28b4c77daba74f2bd5b', 'Unreviewed named Ring profiles')
    rows=decode(raw.decode('utf-8'))['rows']
    require(set(rows)=={'unique:andvarius:regular','unique:blackheart:regular','unique:death-rush:regular','unique:ming-s-heart:regular','unique:original-sin:regular','unique:seed-of-cataclysm:regular','unique:the-taming:regular'}, 'Wrong named Ring scope')
    return rows

def attach_named_ring_full4(envelope, proof):
    rec=envelope['record']
    old_source=(envelope.get('before_comparisons') or {}).get('source')
    require(old_source==({'unique:seed-of-cataclysm:regular':'https://pathofexile2.com/community/post/683#:~:text=Seed%20of%20Cataclysm'}.get(envelope['id'])),
            'Named Ring old-copy comparison changed: '+envelope['id'])
    require(hashlib.sha256(json_bytes(envelope)).hexdigest()==proof['prior'] and
            (rec['name'],rec['kind'],rec['slot'],rec['variant'])==(proof['name'],'unique','Ring','regular') and
            proof['build']=='1.0.0b' and not any(k in envelope for k in (
                'current_unique_profile','current_projected_tooltip','current_named_ring_copies','current_accessory_base')) and
            len(proof['implicit'])==1 and len(proof['explicit']) in (3,4,5) and
            ((proof['level'] is None and (valid_named_level_hold(envelope, proof, 'blackheart', 2619) or
              valid_named_level_hold(envelope, proof, 'original-sin', 2624, 20) or
              valid_named_level_hold(envelope, proof, 'seed-of-cataclysm', 2620))) or
             (type(proof['level']) is int and proof['level']>0 and not proof.get('equipHold') and
              any(r[0]=='Required level' and r[1]==str(proof['level']) for r in envelope.get('reviewed',[])))),
            'Named Ring profile predecessor changed: '+envelope['id'])
    return {k:v for k,v in proof.items() if k not in ('prior','name')}

def load_serpent_hatch(authored):
    path=authored/'data/item-serpents-egg-hatch.json'
    require(path.is_file() and not path.is_symlink(), 'Missing or linked Serpent’s Egg hatch evidence')
    raw=path.read_bytes()
    require(hashlib.sha256(raw).hexdigest()=='dea15a78516e731c8e3ecf377058f453df37f6e346eb89ac37b11a53a3520463', 'Unreviewed Serpent’s Egg hatch evidence')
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
            any(r[0]=='Required level' and r[1]=='35' for r in envelope.get('reviewed',[])),
            'Serpent’s Egg hatch predecessor changed')
    return {k:v for k,v in proof.items() if k not in ('id','prior','name')}

def load_named_amulet_full3(authored):
    path=authored/'data/item-named-amulet-native-full3.json'
    require(path.is_file() and not path.is_symlink(), 'Missing or linked named Amulet profiles')
    raw=path.read_bytes()
    require(hashlib.sha256(raw).hexdigest()=='bb48b98f1f96d9a177b3957476a075db6968f971aa60b2850bc4f03bd12f7ee5', 'Unreviewed named Amulet profiles')
    rows=decode(raw.decode('utf-8'))['rows']
    require(set(rows)=={'unique:astramentis:regular','unique:defiance-of-destiny:regular','unique:eye-of-chayula:regular','unique:the-everlasting-gaze:regular','unique:the-pandemonius:regular','unique:yoke-of-suffering:regular','unique:revered-resin:regular','unique:rondel-of-fragility:regular','unique:xoph-s-blood:regular'}, 'Wrong named Amulet scope')
    return rows

def attach_named_amulet_full3(envelope, proof):
    rec=envelope['record']
    exact_old_sources={
        'unique:revered-resin:regular':'https://pathofexile2.com/community/post/683#:~:text=Revered%20Resin',
        'unique:rondel-of-fragility:regular':'https://pathofexile2.com/community/post/683#:~:text=Rondel%20of%20Fragility',
    }
    old=envelope.get('before_comparisons')
    require((old or {}).get('source')==exact_old_sources.get(envelope['id']) and
            (old is None or old['kind']=='ggg_patch_comparison' and old['name']==rec['name'] and old['variant']=='regular'),
            'Named Amulet old-copy comparison changed: '+envelope['id'])

    require(hashlib.sha256(json_bytes(envelope)).hexdigest()==proof['prior'] and
            (rec['name'],rec['kind'],rec['slot'],rec['variant'])==(proof['name'],'unique','Amulet','regular') and
            proof['build']=='1.0.0b' and not any(k in envelope for k in (
                'current_unique_profile','current_projected_tooltip','current_named_ring_copies','current_accessory_base')) and
            len(proof['implicit'])==1 and len(proof['explicit']) in (2,3,4,5) and
            proof.get('grants',[])=={'unique:the-everlasting-gaze:regular':['Blessing of Lunaris'],'unique:the-pandemonius:regular':['Heart of Ice'],'unique:rondel-of-fragility:regular':['Empower Medallion']}.get(envelope['id'],[]) and
            ((proof['level'] is None and (valid_named_level_hold(envelope, proof, 'the-everlasting-gaze', 2600) or
              valid_named_level_hold(envelope, proof, 'revered-resin', 2601, 8) or
              valid_named_level_hold(envelope, proof, 'rondel-of-fragility', 2604, 14))) or
             (type(proof['level']) is int and proof['level']>0 and not proof.get('equipHold') and
              any(r[0]=='Required level' and r[1]==str(proof['level']) for r in envelope.get('reviewed',[])))),
            'Named Amulet profile predecessor changed: '+envelope['id'])
    return {k:v for k,v in proof.items() if k not in ('prior','name')}

def load_current_armour_variants(authored):
    path=authored/'data/item-current-armour-variants.json'
    payload=path.read_bytes()
    require(hashlib.sha256(payload).hexdigest()=='10871608e413f068a7d4b3a479638981dbc602ee3557896018bfb521deb2779d', 'Unexpected current Unique armour variant evidence')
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
                  'unique:the-auspex:regular':(2320,61),'unique:vow-of-noama:regular':(2371,28),'unique:morior-invictus:regular':(2704,65),'unique:loreweave:regular':(2366,43)}.get(envelope['id'])
        require(expected and held=={'reason':'display_fallback_matches_drop_level_only','namedReqLevel':0,
                                   'regularBaseReqLevel':0,'regularBaseDropLevel':expected[1],'regularBaseId':expected[0]}
                and gear['requires']['level']==expected[1] and
                (gear['requires'].get('no_attributes') is True or
                 envelope['id']=='unique:the-auspex:regular' and gear['requires'].get('dex')==226 or
                 envelope['id']=='unique:vow-of-noama:regular' and (gear['requires'].get('dex'),gear['requires'].get('int'))==(26,26) or
                 envelope['id']=='unique:morior-invictus:regular' and gear['base']=='Grand Regalia' and all(gear['requires'].get(k)==41 for k in ('str','dex','int')) or
                 envelope['id']=='unique:loreweave:regular' and gear['base']=='Ornate Ringmail' and (gear['requires'].get('str'),gear['requires'].get('int'))==(45,45)),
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
    require(hashlib.sha256(data).hexdigest()=='3b45d4aa4cee5b9039196f0c7bfc5ba0d3527c1bebc283608b3041a093af39ee','Unreviewed named Flask evidence')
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
            require(obs['role']=='requirement' and label=='Required level' and
                    value in ('40','60') and native=='Requires: Level '+value,
                    'Wrong named Flask equip requirement: '+id_)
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
    require(hashlib.sha256(data).hexdigest()=='465b9dc9a36f820788c2645a8d62553f6f99a884c2b0a24714e73c18e1f6794a','Changed named closeout evidence')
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
        return {**envelope,'current_armour_variant':{**profile,
            'native':{'grant':proof['added_granted_skill'],'explicit':[proof['added_native_effect']]},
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
    require(hashlib.sha256(data).hexdigest()=='a5a7d394f0b4caea11325930dfa1f46ab2bab2b5d69861b6bf192193e5aa34c2','Changed exact named Belt branches')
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
                all(x['rawValue']==1 for x in branch),'Invalid Darkness Enthroned equipment branch scope')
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
    require(hashlib.sha256(raw).hexdigest()=='4843a1cafafdc75eddb795a46c57a6cc70fa008fa53cb96facf9cec58cdcf735','Changed exact accessory base evidence')
    data=decode(raw.decode('utf-8'))
    require(data['schema']==1 and data['build']=='1.0.0b' and set(data['rows'])=={'unique:from-nothing:regular', 'unique:heart-of-the-well:regular', 'unique:prism-of-belief:regular', 'unique:controlled-metamorphosis:regular', 'unique:eventide-petals:regular', 'unique:against-the-darkness:regular', 'unique:split-personality:regular', 'unique:voices:regular', 'unique:megalomaniac:regular', 'unique:flesh-crucible:regular', 'unique:the-adorned:regular', 'unique:nighthowl:regular', 'unique:blistering-bond:regular','unique:siegebreaker:regular','unique:keelhaul:regular','unique:undying-hate:regular','unique:grand-spectrum:regular','unique:ryslatha-s-coil:regular','unique:coward-s-legacy:regular','unique:umbilicus-immortalis:regular','unique:midnight-braid:regular','unique:the-gnashing-sash:regular','unique:zerphi-s-genesis:regular','unique:bijouborne:regular','unique:glowswarm:regular','unique:stone-of-lazhwar:regular','unique:ngamahu-s-chosen:regular','unique:opportunity:regular','unique:blackflame:regular','unique:ventor-s-gamble:regular','unique:evergrasping-ring:regular','unique:ligurium-talisman:regular','unique:heartbound-loop:regular','unique:prized-pain:regular','unique:cracklecreep:regular','unique:cat-o-nine-tails:regular','unique:rite-of-passage:regular','unique:heroic-tragedy:regular','unique:veilpiercer:regular','unique:the-burrower:regular','unique:idol-of-uldurn:regular','unique:gifts-from-above:regular'},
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


def build(doc, *, entries=None, artwork=None, unique_artwork=None, nonunique_artwork=None, base_observations=None, range_observations=None, before_comparisons=None, charge_observations=None, reviewed=None, unique_profiles=None, unique_facts=None, base_traits=None, armour_profiles=None,armour_coexist=None,armour_bridges=None,armour_recovered=None,accessory_observations=None,weapon_tooltips=None,weapon_families=None,canonical_slot_confirmations=None,projected_named_profiles=None,ring_native21=None,named_amulet_full3=None,named_jewel_examples2=None,serpent_hatch=None,named_ring_full4=None,named_ring_socket3=None,current_armour_variants=None,amulet_native17=None,named_body_equip20=None,named_armour_equip42=None,named_ranged_equip3=None,named_held_armour_equip3=None,named_talisman_shyaba_equip3=None,named_focus_equip4=None,item_launch_status11223=None,named_jewels_belts9=None,named_flasks4=None,named_closeout6=None,named_belt_variants3=None,ring_copies2=None,amulet_keywords4=None,accessory_base13=None):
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
    art_ids=catalogue_art_ids(doc,entries,artwork)
    unique_art=exact_unique_art(doc,unique_artwork if unique_artwork is not None else {},artwork)
    nonunique_art=exact_nonunique_art(doc, nonunique_artwork if nonunique_artwork is not None else {})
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
        require(hashlib.sha256(json_bytes(acquisition_profiles).rstrip(b'\n')).hexdigest()=='a9b6d0915a88208fa83bb9c2a0dcbabcfed253183bb6e15f2c961e879e7848f9',
                'Unexpected current item acquisition evidence')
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
            if target in BOSS_ACQUISITION_SLOTS:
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
        require(isinstance(lines,list) and lines and all(
            isinstance(line,list) and len(line)==3 and all(isinstance(v,str) and v.strip() for v in line)
            and (line[2]=='steam-27351993' or line[2].startswith('https://pathofexile2.com/community/post/683')
                 or line==movement or line[2] in REVIEWED_ITEM_REFERENCE_SOURCES.get(target, ())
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
        if id_ in art_ids: envelope["art_id"]=art_ids[id_]
        if id_ in unique_art: envelope["unique_art"]=unique_art[id_]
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
        if id_ in (accessory_base13 or {}):
            envelope['current_accessory_base']=attach_current_accessory_base13(envelope,accessory_base13[id_])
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
        items.append({'id':id_,**{k:envelope['record'][k] for k in SUMMARY},**refs,**historical,**labels,'detail':{'url':path.as_posix(),'sha256':digest}})
    index=json_bytes(dict(schema_version=1,version=version,items=items))
    files[DIR/'index.json']=index  # Compatibility for guides loaded before index pinning.
    files[DIR/f'index.{hashlib.sha256(index).hexdigest()}.json']=index
    return files

def emit(doc,output, *, entries=None, artwork=None,unique_artwork=None,nonunique_artwork=None,base_observations=None, range_observations=None, before_comparisons=None, charge_observations=None, reviewed=None, unique_profiles=None, unique_facts=None,base_traits=None,armour_profiles=None,armour_coexist=None,armour_bridges=None,armour_recovered=None,accessory_observations=None,weapon_tooltips=None,weapon_families=None,canonical_slot_confirmations=None,projected_named_profiles=None,ring_native21=None,named_amulet_full3=None,named_jewel_examples2=None,serpent_hatch=None,named_ring_full4=None,named_ring_socket3=None,current_armour_variants=None,amulet_native17=None,named_body_equip20=None,named_armour_equip42=None,named_ranged_equip3=None,named_held_armour_equip3=None,named_talisman_shyaba_equip3=None,named_focus_equip4=None,item_launch_status11223=None,named_jewels_belts9=None,named_flasks4=None,named_closeout6=None,named_belt_variants3=None,ring_copies2=None,amulet_keywords4=None,accessory_base13=None):
    files=build(doc,entries=entries,artwork=artwork,unique_artwork=unique_artwork,nonunique_artwork=nonunique_artwork,base_observations=base_observations,range_observations=range_observations,before_comparisons=before_comparisons,charge_observations=charge_observations,reviewed=reviewed,unique_profiles=unique_profiles,unique_facts=unique_facts,base_traits=base_traits,armour_profiles=armour_profiles,armour_coexist=armour_coexist,armour_bridges=armour_bridges,armour_recovered=armour_recovered,accessory_observations=accessory_observations,weapon_tooltips=weapon_tooltips,weapon_families=weapon_families,canonical_slot_confirmations=canonical_slot_confirmations,projected_named_profiles=projected_named_profiles,ring_native21=ring_native21,named_amulet_full3=named_amulet_full3,named_jewel_examples2=named_jewel_examples2,serpent_hatch=serpent_hatch,named_ring_full4=named_ring_full4,named_ring_socket3=named_ring_socket3,current_armour_variants=current_armour_variants,amulet_native17=amulet_native17,named_body_equip20=named_body_equip20,named_armour_equip42=named_armour_equip42,named_ranged_equip3=named_ranged_equip3,named_held_armour_equip3=named_held_armour_equip3,named_talisman_shyaba_equip3=named_talisman_shyaba_equip3,named_focus_equip4=named_focus_equip4,item_launch_status11223=item_launch_status11223,named_jewels_belts9=named_jewels_belts9,named_flasks4=named_flasks4,named_closeout6=named_closeout6,named_belt_variants3=named_belt_variants3,ring_copies2=ring_copies2,amulet_keywords4=amulet_keywords4,accessory_base13=accessory_base13); output=Path(output).resolve()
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
