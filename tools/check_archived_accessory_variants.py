"""Check that exact archived accessory variants cannot borrow or overwrite other items."""
from collections import Counter
from copy import deepcopy
from pathlib import PurePosixPath
from archive_accessory_variants import VARIANTS, display_title
from build_item_catalogue import INPUT, build, decode
from item_range_observations import PATH, compile_ranges
cat=decode(INPUT.read_text(encoding="utf-8"));raw=decode((INPUT.parents[1]/PATH).read_text(encoding="utf-8"))
publication=build(cat,range_observations=raw)
key=next(p for p in publication if p.name=='index.json')
rows={x['id']:x for x in decode(publication[key].decode())['items']}
assert len(rows)==1831 and sum(not x.get('historical_identity',False) for x in rows.values())==1264
assert Counter(rows[k]['slot'] for k in VARIANTS)=={'Ring':3,'Amulet':3,'Belt':4}
ob={}
for k in VARIANTS:
    row=rows[k]; d=decode(publication[PurePosixPath(row['detail']['url'])].decode())
    rr=d['range_observations']
    assert row['historical_identity'] is True and 'aliases' not in row and 'ledger_ids' not in row
    assert row['archive_variant_qualifier']==d['record']['archive_variant_qualifier']
    assert len(d['sources'])==0 and set(d)=={'schema_version','version','id','record','sources','range_observations'}
    assert set(rr)=={'name','variant','current_build','historical_build','historical_accessory_variant'} and rr['historical_build']=='0.5.5.10'
    v=rr['historical_accessory_variant'];assert v['item_id']==k and v['qualifier']==row['archive_variant_qualifier']
    ob[k]=v['lines']
assert sum(len(x) for x in ob.values())==16
assert ob['base:veridical-chain-increased-maximum-runic-ward:runemastered']==['15–20% increased maximum Runic Ward']
assert ob['base:heavy-belt-runic-ward-overflow:runemastered'][-1]=='Runic Ward recovery can Overflow maximum Runic Ward'
assert ob['base:heavy-belt-flask-charge-generation:runemastered'][-1]=='Flasks gain 0.5–1 charges per Second'
h='base:heavy-belt:regular'; v='base:veridical-chain:regular'
assert rows[v]['historical_identity'] is True and not rows[h].get('historical_identity')
assert all('archive_variant_qualifier' not in rows[k] for k in (h,v))
assert not {'base:two-stone-ring:regular','base:veridical-chain:runemastered','base:heavy-belt:runemastered'}&rows.keys()
k='base:two-stone-ring-fire-and-cold-resistance:regular'
same='base:two-stone-ring-fire-and-lightning-resistance:regular'
def reject(fn):
    try:fn()
    except ValueError:return
    raise AssertionError('Accepted variant drift')
for mutate in (
    lambda d:d['items'].pop(k),lambda d:d['items'][k].update(current_implicit={}),
    lambda d:d['items'][k].update(historical_accessory_variant=d['items'][same]['historical_accessory_variant']),
    lambda d:d['items'][h].update(historical_accessory_variant=d['items'][k]['historical_accessory_variant']),
    lambda d:d['items'][k]['historical_accessory_variant'].update(native_name='Two-Stone Ring (Cold)'),
    lambda d:d['historical_sources']['mods'].update(sha256='a'*64),
):
    changed=deepcopy(raw);mutate(changed);reject(lambda:compile_ranges(cat['items'],changed))
for mutate in (
    lambda d:d['items'][k].update(archive_variant_qualifier='Fire and Lightning Resistance'),
    lambda d:d['items'][k].update(aliases=['Two-Stone Ring']),
    lambda d:d.setdefault('index_aliases',{}).update({k:['Two-Stone Ring']}),
    lambda d:d['items'][k].update(required_level=35),
    lambda d:d['items'][k].update(variant='runemastered'),
    lambda d:d['items'][h].update(aliases=['TWÓ-STONE RING FIRE AND COLD RESISTANCE']),
    lambda d:d['items'][k].update(art_id='other-card'),
    lambda d:next(iter(d['sources'].values()))['item_keys'].append(k),
):
    changed=deepcopy(cat);mutate(changed);reject(lambda:build(changed,range_observations=raw))
reject(lambda:build(cat,range_observations=raw,entries=[{'id':'fake','entity':display_title(k)}]))
print('PASS: 10 exact archived variants with 15 numeric lines and one qualitative effect; 15 negative identity, alias, scope and evidence checks.')
