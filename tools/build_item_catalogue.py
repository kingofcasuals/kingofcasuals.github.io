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


REVIEWED_ITEM_REFERENCE_SOURCES = {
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
    require(hashlib.sha256(raw.encode()).hexdigest()=='cd1b637c4706d4135627db70d3ebeeb3d89f053a3d5b009ef724751cf05102b5',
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
        require(key in reviewed and item.get('kind')=='base' and key.split(':')[-1]==item['variant']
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
    require(hashlib.sha256(raw).hexdigest()=='23959eb19c91ca5bff1b740660a4c287eed716d532f3b8895e263f49518a3c27', 'Unreviewed current accessory observations')
    return decode(raw.decode('utf-8'))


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
                and entry['slot'] in ('Ring','Amulet','Belt')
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
                and all(re.fullmatch(r'https://poe2db\.tw/us/[A-Za-z0-9_]+',row[2]) for row in entry['rows']),
                'Invalid observed accessory rows: '+id_)
        result[id_]=props
    return result


def build(doc, *, entries=None, artwork=None, unique_artwork=None, nonunique_artwork=None, base_observations=None, range_observations=None, before_comparisons=None, charge_observations=None, reviewed=None, unique_profiles=None, unique_facts=None, base_traits=None, armour_profiles=None,armour_coexist=None,armour_bridges=None,accessory_observations=None):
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
    index_slots=index_search_slots(doc)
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
        require(isinstance(lines,list) and lines and all(
            isinstance(line,list) and len(line)==3 and all(isinstance(v,str) and v.strip() for v in line)
            and (line[2]=='steam-27351993' or line[2].startswith('https://pathofexile2.com/community/post/683')
                 or line==movement or line[2] in REVIEWED_ITEM_REFERENCE_SOURCES.get(target, ())
                 or (weapon_rolls and line[2]==weapon_rolls[2])
                 or line in acquisition_profiles.get(target, ())
                 or line==charm_requirement or line in body_equip.get(target,())
                 or target in REVIEWED_UNIQUE_STATS or target in REGULAR_TALISMAN_STATS or target in REGULAR_FOCUS_STATS or target in ranged_base_stats or target in weapon_base_stats or target in base_defences
                 or (target==infernal and line==INFERNAL_POE2DB_SPLIT))
            for line in lines), 'Invalid property or source for '+target)
        require(len(set(map(tuple,lines)))==len(lines), 'Duplicate property for '+target)
    verified_base_traits=compile_base_traits(doc['items'],base_traits,reviewed)
    accessory=compile_accessory_observations(doc['items'],verified_unique_facts,reviewed,accessory_observations)
    reviewed={**reviewed,**accessory}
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
        if id_ in charges: labels['current_charge_observed']=True
        if not refs.get('ledger_ids') and not historical and not labels.get('renamed_to') and not labels.get('withdrawn_filter_notice') and 'removed' not in labels.get('filter_statuses',[]):
            target=item_patch_target(id_,record,targets)
            if target: refs['ledger_ids']=[target]
        if id_ in index_slots:
            require(not historical, 'An archive item cannot receive a current search slot: '+id_)
            labels['search_slot']=index_slots[id_]
        items.append({'id':id_,**{k:record[k] for k in SUMMARY},**refs,**historical,**labels,'detail':{'url':path.as_posix(),'sha256':digest}})
    index=json_bytes(dict(schema_version=1,version=version,items=items))
    files[DIR/'index.json']=index  # Compatibility for guides loaded before index pinning.
    files[DIR/f'index.{hashlib.sha256(index).hexdigest()}.json']=index
    return files

def emit(doc,output, *, entries=None, artwork=None,unique_artwork=None,nonunique_artwork=None,base_observations=None, range_observations=None, before_comparisons=None, charge_observations=None, reviewed=None, unique_profiles=None, unique_facts=None,base_traits=None,armour_profiles=None,armour_coexist=None,armour_bridges=None,accessory_observations=None):
    files=build(doc,entries=entries,artwork=artwork,unique_artwork=unique_artwork,nonunique_artwork=nonunique_artwork,base_observations=base_observations,range_observations=range_observations,before_comparisons=before_comparisons,charge_observations=charge_observations,reviewed=reviewed,unique_profiles=unique_profiles,unique_facts=unique_facts,base_traits=base_traits,armour_profiles=armour_profiles,armour_coexist=armour_coexist,armour_bridges=armour_bridges,accessory_observations=accessory_observations); output=Path(output).resolve()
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
