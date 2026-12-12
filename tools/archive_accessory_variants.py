"""Exact 0.5.5.10 base-item variants with a shared client display name."""
import hashlib
import json
import re

EXACT = (
    ('Ring', 'Two-Stone Ring', 'regular', 'Fire and Cold Resistance', 'FourRing13a', ('RingImplicitFireColdResistance',)),
    ('Ring', 'Two-Stone Ring', 'regular', 'Fire and Lightning Resistance', 'FourRing13b', ('RingImplicitFireLightningResistance',)),
    ('Ring', 'Two-Stone Ring', 'regular', 'Cold and Lightning Resistance', 'FourRing13c', ('RingImplicitColdLightningResistance',)),
    ('Amulet', 'Veridical Chain', 'runemastered', 'Maximum Cold Resistance', 'FourAmuletUnique1VerisiumUnique1', ('AmuletImplicitRunicWard1', 'EventidePetalsVerisiumImplicitMaxColdRes1')),
    ('Amulet', 'Veridical Chain', 'runemastered', 'Cold Skill Levels', 'FourAmuletUnique1VerisiumUnique2', ('AmuletImplicitRunicWard1', 'EventidePetalsVerisiumImplicitColdSkills1')),
    ('Amulet', 'Veridical Chain', 'runemastered', 'Increased Maximum Runic Ward', 'FourAmuletUnique1VerisiumUnique3', ('EventidePetalsVerisiumImplicitRunicWardPercent1',)),
    ('Belt', 'Heavy Belt', 'runemastered', 'Life Flask Recovery to Runic Ward', 'FourBelt9VerisiumUnique1', ('BeltImplicitIncreasedStunThreshold1', 'WaistgateVerisiumImplicitLifeFlaskToRunicWard1')),
    ('Belt', 'Heavy Belt', 'runemastered', 'Runic Ward Regeneration', 'FourBelt9VerisiumUnique2', ('BeltImplicitIncreasedStunThreshold1', 'WaistgateVerisiumImplicitRunicWardRegeneration1')),
    ('Belt', 'Heavy Belt', 'runemastered', 'Runic Ward Overflow', 'FourBelt9VerisiumUnique3', ('BeltImplicitIncreasedStunThreshold1', 'WaistgateVerisiumImplicitRunicWardCanOverflow1')),
    ('Belt', 'Heavy Belt', 'runemastered', 'Flask Charge Generation', 'FourBelt9VerisiumUnique4', ('BeltImplicitIncreasedStunThreshold1', 'WaistgateVerisiumImplicitFlaskChargeGeneration1')),
)

def slug(text):
    return re.sub(r'[^a-z0-9]+', '-', text.casefold()).strip('-')

def native_name(name, variant):
    return ('Runemastered ' if variant == 'runemastered' else '') + name

VARIANTS = {
    f'base:{slug(name)}-{slug(qualifier)}:{variant}':
        (slot, name, variant, qualifier, f'Metadata/Items/{slot}s/{leaf}', mods)
    for slot, name, variant, qualifier, leaf, mods in EXACT
}
REVIEWED = '5a02b7d48b4020f7be17ece81f41842e47d00e3d1bbfb226d48a85f9afb41649'
BASE_SHA = 'da8c113624dde7c494e853a8d538a09aab4daa343434829b39f907e14f0d83a8'
MODS_SHA = '6e720d269d0ca64907400422f0a352795a03def7c1f90838c5d7a1c8a6a8748b'

def archive_record(item_id):
    slot, name, variant, qualifier, _, _ = VARIANTS[item_id]
    return dict(name=name, kind='base', slot=slot, variant=variant, item_coverage='unpublished',
                change_evidence='no_documented_change', change_source=None, fields={},
                archive_variant_qualifier=qualifier)

def display_title(item_id):
    _, name, variant, qualifier, _, _ = VARIANTS[item_id]
    return f'{native_name(name, variant)} ({qualifier})'

def compile_archive_variants(items, evidence, historical_sources):
    marked = {k for k, r in items.items() if 'archive_variant_qualifier' in r}
    cohort = {k: e for k, e in evidence.items() if isinstance(e, dict) and 'historical_accessory_variant' in e}
    def need(ok, detail):
        if not ok:
            raise ValueError('Archive accessory variant: '+detail)
    need(set(VARIANTS)==marked==set(cohort), 'incomplete or extra exact record')
    need(historical_sources['base_items']['sha256']==BASE_SHA and historical_sources['mods']['sha256']==MODS_SHA,
         'wrong pinned archive bytes')
    digest=hashlib.sha256(json.dumps(cohort,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()).hexdigest()
    need(digest==REVIEWED, 'changed exact metadata, modifiers, ranges, wording or scope')
    out={}
    for k,e in cohort.items():
        slot,name,variant,qualifier,meta,mods = VARIANTS[k]
        need(items[k]==archive_record(k) and set(e)=={'name','slot','variant','historical_accessory_variant'}
             and (e['slot'],e['name'],e['variant'])==(slot,name,variant), 'different exact item '+k)
        record=e['historical_accessory_variant']
        need(set(record)=={'native_name','metadata_id','mods'} and record['metadata_id']==meta
             and record['native_name']==native_name(name,variant) and tuple(x['mod'] for x in record['mods'])==mods,
             'wrong native name, metadata ID or ordered modifiers '+k)
        out[k]={'item_id':k,'name':name,'qualifier':qualifier,'lines':[m['line'] for m in record['mods']]}
    return out
