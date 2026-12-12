"""Run with python tools/check_item_base_observations.py."""
from copy import deepcopy
from pathlib import Path
import hashlib
import json

from build_item_catalogue import INPUT, build, decode
from item_base_observations import PATH, compile_observations

catalogue=decode(INPUT.read_text())
items=catalogue['items']
data=decode((INPUT.parents[1]/PATH).read_text())
output=compile_observations(items,data)
assert len(output)==351
assert sum(len(x['fields']) for x in output.values())==1361
assert output['base:bladed-spear:regular']['fields']['physical_damage_range']==[33,62]
renamed='unclassified:chieftain-sword:regular'
assert output[renamed]['fields']==dict(physical_damage_range=[39,72],critical_hit_chance_percent=5,attacks_per_second=1.25,str=54,dex=39)
assert all(r.get('kind')!='unclassified' or k==renamed for k,r in items.items() if k in output)
assert output['base:dreaming-quarterstaff:regular']['fields']['critical_hit_chance_percent']==0
assert 'physical_damage_range' not in output['base:winged-spear:runeforged']['fields']
assert 'reload_time_seconds' not in output['base:gemini-crossbow:regular']['fields']
assert 'attacks_per_second' not in output['base:dyad-crossbow:runemastered']['fields']
for slug in ('bandit-mace','bleak-crossbow','featherweight-boots','marching-mace','montante','ornate-buckler','stout-crossbow','structured-hammer','tournament-mail','wyrm-quarterstaff'):
    assert 'base:'+slug+':regular' not in output

def reject(change):
    bad=deepcopy(data)
    change(bad,bad['items']['base:bladed-spear:regular'])
    try:
        compile_observations(items,bad)
    except ValueError:
        return
    raise AssertionError('Accepted invalid client observations')

reject(lambda d,r:d.update(build='0.5.5.10'))
reject(lambda d,r:r.update(variant='runemastered'))
reject(lambda d,r:r.update(name='Winged Spear'))
reject(lambda d,r:r['fields'].update(rolls=[8,1,10]))
reject(lambda d,r:r['fields'].update(str=[900000,10]))
reject(lambda d,r:r['fields'].update(physical_damage_range=[125,70,12]))
reject(lambda d,r:r['fields'].update(critical_hit_chance_percent=[10,500]))
reject(lambda d,r:d['tables']['WeaponTypes'].update(url='https://example.com/table'))
reject(lambda d,r:d['items'].update({'base:invented-base:regular':r}))
reject(lambda d,r:d['items'][renamed]['fields'].update(physical_damage_range=[40,55,103]))
reject(lambda d,r:d['items'].update({'unclassified:guardian-quarterstaff:regular':d['items'][renamed]}))

ranges=decode((INPUT.parents[1]/'data/item-range-observations.json').read_text())
old=build(catalogue,range_observations=ranges)
new=build(catalogue,base_observations=data,range_observations=ranges)
assert len(old)==len(new)
def by_id(store):
    return {doc['id']:(rel,doc) for rel,payload in store.items()
            if not rel.name.startswith('index') for doc in (json.loads(payload),)}
a,b=by_id(old),by_id(new)
assert a.keys()==b.keys()
for key,(rel,record) in b.items():
    assert rel.name.endswith('.'+hashlib.sha256(new[rel]).hexdigest()+'.json')
    if key in output:
        assert 'base_observations' in record and rel!=a[key][0]
        assert {k:v for k,v in record.items() if k!='base_observations'}==a[key][1]
    else:
        assert (rel,record)==a[key]
assert len(old.keys()-new.keys())==352  # 351 exact shards plus the immutable index
assert len(new.keys()-old.keys())==352
print('PASS: exact source contract, rejected invalid data, immutable paths, 351 changed detail shards only')
