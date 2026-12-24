"""Exact current client quiver coverage: all previous cards and source scopes stay unchanged."""
from copy import deepcopy
from pathlib import PurePosixPath
from build_item_catalogue import INPUT,build,decode
from item_consumable_charge_observations import PATH as CHARGES
from item_range_observations import PATH as RANGE,compile_ranges
from current101_identity_expectations import assert_current8

cat=decode(INPUT.read_text(encoding="utf-8"))
rg=decode((INPUT.parents[1]/RANGE).read_text(encoding="utf-8"))
charges=decode((INPUT.parents[1]/CHARGES).read_text(encoding="utf-8"))
V='1.0.0.2'
expected={
 'broadhead':(1,1676,'fixed_damage_span',[[1,1],[3,3]],'Adds 1 to 3 Physical Damage to Attacks'),
 'fire':(2,1677,'fixed_damage_span',[[3,3],[5,5]],'Adds 3 to 5 Fire Damage to Attacks'),
 'sacral':(3,1678,'roll',[[2,3]],'Gain 2–3 Life per Enemy Hit with Attacks'),
 'two-point':(4,1679,'roll',[[20,30]],'20–30% increased Accuracy Rating'),
 'blunt':(5,1680,'roll',[[25,40]],'25–40% increased Stun Buildup'),
 'primed':(8,1684,'roll',[[7,10]],'7–10% increased Attack Speed'),
 'penetrating':(9,1685,'fixed',[[100,100]],'+100% Surpassing chance to Pierce a target'),
 'volant':(10,1686,'roll',[[20,30]],'20–30% increased Arrow Speed'),
 'visceral':(11,1687,'roll',[[20,30]],'20–30% increased Critical Hit Chance for Attacks'),
}
item_keys={f'base:{s}-quiver:regular' for s in expected}
baseline=deepcopy(cat)
old=deepcopy(rg)
for k in item_keys:
    del baseline['items'][k]
    del old['items'][k]
orig=build(baseline,range_observations=old,charge_observations=charges)
new=build(cat,range_observations=rg,charge_observations=charges)
read=lambda b,p:decode(b[PurePosixPath(p)].decode())
def rows(b):return {r['id']:r for r in read(b,'data/item-catalogue/index.json')['items']}
prev,now=rows(orig),rows(new)
assert_current8(baseline, prev, 1905, 542)
assert_current8(cat, now, 1914, 542)
assert sum(bool(r.get('historical_identity')) for r in now.values())==542
assert set(now)-set(prev)==item_keys and set(prev)<=set(now)
for k,row in prev.items():
    assert row==now[k] and orig[PurePosixPath(row['detail']['url'])]==new[PurePosixPath(row['detail']['url'])],k
for slug,(n,mod,mode,intervals,text) in expected.items():
    k=f'base:{slug}-quiver:regular'; row=now[k]
    assert cat['items'][k]['item_card_reference']=='https://poe2db.tw/us/'+slug.title()+'_Quiver'
    raw=rg['items'][k]['current_quiver_implicit']
    assert raw['base_row']==2587+n and raw['metadata_id']==f'Metadata/Items/Quivers/FourQuiver{n}'
    assert raw['mods_row']==mod and raw['mode']==mode and [x['interval'] for x in raw['stats']]==intervals
    d=read(new,row['detail']['url'])
    assert d['record']['fields']==d['sources']=={} and d['record']['change_source'] is None
    assert d['range_observations']=={'name':row['name'],'variant':'regular','current_build':V,
                                     'historical_build':'0.5.5.10','current_implicit':[text]},k
    assert row['kind']=='base' and row['slot']=='Quiver' and row['variant']=='regular'
    assert not ({'historical_identity','filter_statuses','aliases'} & row.keys())
    assert not ({'art_id','nonunique_art','unique_art','base_observations','charge_observations','before_comparisons'} & d.keys())
for existing,exact_note in [('serrated','15–20% chance to Maim on Hit'),('toxic','15–25% increased Magnitude')]:
    k=f'base:{existing}-quiver:regular'; d=read(new,now[k]['detail']['url'])
    official=d['record']['fields']['implicits']
    assert official['status']=='official' and exact_note in official['value'][0]
    assert not d.get('range_observations',{}).get('current_implicit')
    if existing=='serrated':assert 'Existing copies do not get this new implicit' in d['record']['fields']['existing_copy_policy']['value']
assert not any(r['name']=='Random Quiver' for r in now.values())

p='base:penetrating-quiver:regular'
f='base:fire-quiver:regular'
s='base:serrated-quiver:regular'
def bad(change):
    d,o=deepcopy(cat),deepcopy(rg)
    change(d['items'],o['items'])
    try:compile_ranges(d['items'],o)
    except ValueError:return
    raise AssertionError('Accepted changed quiver proof')
bad(lambda c,o:o.pop(p))
bad(lambda c,o:c.pop(p))
bad(lambda c,o:o[s].update(current_quiver_implicit=o[p]['current_quiver_implicit']) if s in o else o.update({s:o[p]}))
bad(lambda c,o:o[p]['current_quiver_implicit'].update(metadata_id='Metadata/Items/Quivers/FourQuiverGamble'))
bad(lambda c,o:o[p]['current_quiver_implicit'].update(mods_row=1686))
bad(lambda c,o:o[p]['current_quiver_implicit'].update(text='100% chance to Pierce all enemies'))
bad(lambda c,o:o[f]['current_quiver_implicit'].update(mode='roll'))
bad(lambda c,o:o[f]['current_quiver_implicit']['stats'][1].update(interval=[3,5]))
bad(lambda c,o:o[f].update(historical_implicit={'name':'Fire Quiver','lines':[]}))
bad(lambda c,o:c[f]['fields'].update(required_level={'status':'unpublished','source':None,'value':8}))
bad(lambda c,o:c[f].update(item_card_reference='https://poe2db.tw/us/Blunt_Quiver'))
bad(lambda c,o:c[f].update(filter_notices=[{'type':'new'}]))
print(f'PASS nine exact regular quiver identities, fixed vs rolled values, {len(prev):,} unchanged existing cards, and 12 negative cases.')
