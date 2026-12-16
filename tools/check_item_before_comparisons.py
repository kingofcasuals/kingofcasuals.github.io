"""Compare the two official data scopes and reject unsupported historical changes."""
from copy import deepcopy
from pathlib import Path, PurePosixPath
import hashlib
from urllib.parse import quote
from build_item_catalogue import build, decode
from item_before_comparisons import PATH, SOURCE, compile_before_comparisons

def read(path):
    return decode((Path('docs/poe2')/path).read_text(encoding='utf-8'))

cat=read('data/item-catalogue-1.0.0.json')
evidence=read(PATH)
rows=compile_before_comparisons(cat['items'],evidence)
assert len(rows)==59 and sum(len(row['rows']) for row in rows.values())==88
assert sum(isinstance(f['value'],list) for row in rows.values() for f in row['rows'])==58
assert rows['unique:sunsplinter:regular']['rows'][0]['value']==[3,2,1]
assert rows['unique:sunsplinter:regular']['rows'][0]['field']=='former_random_elemental_skill_levels'
ranges=read('data/item-range-observations.json')
a=build(cat,range_observations=ranges)
b=build(cat,before_comparisons=evidence,range_observations=ranges)
by_id=lambda bundle:{r['id']:r for r in decode(bundle[next(p for p in bundle if p.name=='index.json')].decode())['items']}
old,new=by_id(a),by_id(b)
assert set(old)==set(new) and {key for key in old if old[key]!=new[key]}==set(rows)
for key in old:
    def envelope(entry,bundle):
        p=PurePosixPath(entry['detail']['url'])
        data=bundle[p]
        assert hashlib.sha256(data).hexdigest()==entry['detail']['sha256']
        return decode(data.decode())
    before=envelope(old[key],a)
    after=envelope(new[key],b)
    section=after.pop('before_comparisons',None)
    assert section==rows.get(key) and before==after
    if section:
        assert section['source']==SOURCE+'#:~:text='+quote(after['record']['name'],safe='')
        assert section['kind']=='ggg_patch_comparison'
assert len(b)==len(a)
# Its documented 1.0 rework puts the card in current scope without moving the old roll there.
empire='unique:empire-s-grasp:regular'
assert not new[empire].get('historical_identity') and new[empire]['change_evidence']=='documented_change'
empire_detail=decode(b[PurePosixPath(new[empire]['detail']['url'])].decode())
assert empire_detail['record']['identity_evidence']['status']=='historical'
current=empire_detail['record']['fields']
assert set(current)=={'documented_update','existing_copy_policy'}
assert 'Sundered Armour' in current['documented_update']['value'] and '10–20' not in current['documented_update']['value']
assert current['existing_copy_policy']['value']=='Existing copies are unaffected by these changes.'
assert empire_detail['before_comparisons']['rows']==[{
    'field':'increased_global_physical_damage','label':'Increased global physical damage',
    'value':[10,20],'unit':'percent increased','scope':'Global Physical Damage.'
}]
# Against the Darkness gets only its old Spirit range here. Current Spirit
# and the effect-radius change stay in separate exact official fields.
darkness='unique:against-the-darkness:regular'
darkness_detail=envelope(new[darkness],b)
assert darkness_detail['before_comparisons']['rows']==[{
    'field':'spirit_per_notable_in_radius','label':'Spirit per Notable in radius',
    'value':[8,12],'unit':'Spirit',
    'scope':'Only the Spirit modifier. The 30% smaller jewel effect radius is a separate change.',
}]
assert darkness_detail['record']['fields']['documented_update']['value'].startswith(
    'The Spirit modifier now grants +6–8 Spirit per Notable Passive Skill in radius')
assert '30% smaller effect radius' in darkness_detail['record']['fields']['jewel_effect_radius']['value']
assert (darkness_detail['record']['fields']['jewel_effect_radius']['source']!=
        darkness_detail['record']['fields']['documented_update']['source'])
probe='unique:headhunter:regular'
for data, change, error in [
    ('evidence',lambda f:f['items'][probe]['rows'][0].update(value=[99,100]), 'Unreviewed'),
    ('evidence',lambda f:f['items'][probe]['rows'].append(f['items'][probe]['rows'][0]), 'Unreviewed'),
    ('evidence',lambda f:f['items'][probe].update(slot='Wand'), 'Unreviewed'),
    ('evidence',lambda f:f['items'].update({'unique:other:regular':f['items'].pop(probe)}), 'Unreviewed'),
    ('evidence',lambda f:f.update(schema=2), 'Unreviewed'),
    ('items',lambda items:items[probe].update(name='Other item', aliases=['Headhunter']), 'identity'),
    ('items',lambda items:items[probe].update(variant='runeforged'), 'identity'),
    ('items',lambda items:items[probe].update(kind='base'), 'identity'),
    ('items',lambda items:items[probe].update(slot='Wand'), 'identity'),
    ('items',lambda items:items[probe].update(ledger_ids=['bogus']), 'identity'),
]:
    clone=deepcopy(evidence if data=='evidence' else cat['items'])
    change(clone)
    try: compile_before_comparisons(cat['items'] if data=='evidence' else clone,clone if data=='evidence' else evidence)
    except ValueError as e: assert error in str(e),e
    else: raise AssertionError('Accepted unreviewed or inexact history')
print('PASS exact IDs, signed values, GGG-only scopes, fail-closed aliases and 59 isolated detail shard rewrites.')
