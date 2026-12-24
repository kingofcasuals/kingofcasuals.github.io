"""Archive-only item identities and exact ordinary/Bonded scope; no current carry-forward."""
from collections import Counter
from copy import deepcopy
import json, re
from pathlib import PurePosixPath
from build_item_catalogue import INPUT, build, decode
from item_range_observations import HISTORICAL_SOCKETABLE_IDS, PATH, compile_ranges
from current101_identity_expectations import assert_current8

cat=decode(INPUT.read_text(encoding="utf-8")); raw=decode((INPUT.parents[1]/PATH).read_text(encoding="utf-8"))
selected={k for k,r in cat['items'].items() if r.get('historical_socketable_only')}
assert len(selected)==233
assert Counter(cat['items'][k]['slot'] for k in selected)=={'Rune':186,'Idol':31,'Soul Core':16}
for k,meta in HISTORICAL_SOCKETABLE_IDS.items():
    assert raw['items'][k]['historical_socket']['metadata_id']==meta
old_sockets={k for k,r in raw['items'].items() if 'historical_socket' in r and k not in selected}
assert old_sockets=={
    'socketable:idol-of-maxarius:regular',
    'socketable:idol-of-thruldana:regular',
    'socketable:idol-of-yeena:regular',
    'socketable:legacy-of-runeseeker-s-call:regular',
    'socketable:rune-of-liberation:regular',
    'socketable:saqawal-s-rune-of-the-sky:regular',
    'socketable:soul-core-of-quipolatl:regular',
},old_sockets

compile_only_old=compile_ranges(cat['items'],raw)
out=build(cat,range_observations=raw)
entries=decode(out[next(p for p in out if p.name=='index.json')].decode())['items']
# This range-only fixture is not the published catalogue: legacy flags may
# be resolved by additional current-profile packs in the full build.
# The eight exact new 1.0.1 identities are current, not archive socketables.
assert_current8(cat, entries, 1914, 573)
# Older range-only builds never attach current named profiles whose exact
# predecessor includes the official patch overlay and canonical slot pack.
from item_named_observation_101 import OBSERVED_NAMED_101
for key in OBSERVED_NAMED_101:
    row=next(r for r in entries if r['id']==key)
    assert 'current_named_observation_101' not in decode(out[PurePosixPath(row['detail']['url'])].decode()),key
try:
    build(cat,range_observations=raw,patch_101={})
except ValueError as exc:
    assert str(exc)=='Wrong exact 1.0.1 named observation predecessor: unique:gatecrasher:regular'
else:
    raise AssertionError('Accepted an explicitly requested but incomplete 1.0.1 named overlay')

assert sum(row['kind']=='socketable' and bool(row.get('historical_identity')) for row in entries)==233
cat_key='unique:cat-o-nine-tails:regular'
cat_row=next(r for r in entries if r['id']==cat_key)
cat_range_only=decode(out[PurePosixPath(cat_row['detail']['url'])].decode())
assert not any(f['kind']=='required_level' for f in cat_range_only.get('current_unique_facts',[]))
try:
    build(cat,range_observations=raw,accessory_base13={})
except ValueError as exc:
    assert str(exc)=='Wrong exact Cat O Nine Tails equip predecessor'
else:
    raise AssertionError('Accepted a supplied accessory pack missing its exact Cat proof')

star=next(r for r in entries if r['id']=='unique:the-mutable-star:regular')
assert not star.get('historical_identity') and star['change_evidence']=='documented_change'
groups=0
counts=Counter()
for row in entries:
    if row['id'] not in selected: continue
    assert row['historical_identity']
    item=decode(out[PurePosixPath(row['detail']['url'])].decode())
    assert item['record']['fields']=={} and item['record']['historical_socketable_only']
    assert 'base_observations' not in item and 'before_comparisons' not in item
    r=item['range_observations']; assert r['historical_build']=='0.5.5.10'
    assert set(r)=={'name','variant','current_build','historical_build','historical_only_socketable','historical_socket'}
    assert r['historical_only_socketable'] is True
    expected=raw['items'][row['id']]['historical_socket']
    assert r['historical_socket']=={'name':expected['name'],'categories':expected['categories']}
    groups+=len(expected['categories'])
    for g in expected['categories']:
        for mode in ['normal','bonded']:
            counts[(mode,'all')]+=len(g[mode])
            counts[(mode,'numeric')]+=sum(bool(re.search(r'\d',s)) for s in g[mode])
assert groups==416
assert counts=={('normal','all'):415,('normal','numeric'):376,('bonded','all'):441,('bonded','numeric'):440}
assert not selected & {'socketable:soul-core-of-vizoma:regular','socketable:legacy-of-horns-of-brynden:regular'}

k='socketable:iron-rune:regular'
m,kn=HISTORICAL_SOCKETABLE_IDS
def rejected(fn,mutation):
    try: fn()
    except ValueError: return
    raise AssertionError('Accepted invalid archived socketable: '+mutation)
mutations={
    'normal number': lambda r:r[k]['historical_socket']['categories'][0]['normal'].__setitem__(0,'99% increased Armour'),
    'target': lambda r:r[k]['historical_socket']['categories'][0].update(target='Weapon'),
    'Bonded swap': lambda r:r[k]['historical_socket']['categories'][0].update(bonded=r[k]['historical_socket']['categories'][0]['normal']),
    'missing entry': lambda r:r.pop(k),
    'requirements': lambda r:r[k]['historical_socket'].update(required_level=15),
    'limit': lambda r:r[k]['historical_socket'].update(limit=1),
    'current effect': lambda r:r[k].update(current_implicit={'value':1}),
    'cross-wire exceptions': lambda r:r[m]['historical_socket'].update(metadata_id=HISTORICAL_SOCKETABLE_IDS[kn]),
    'noncanonical source ID':lambda r:r[m]['historical_socket'].update(metadata_id='Metadata/Items/SoulCores/RuneOlrothsLegacyMjolner'),
}
for name,mutate in mutations.items():
    changed=deepcopy(raw); mutate(changed['items'])
    rejected(lambda:compile_ranges(cat['items'],changed),name)
wrong_hash=deepcopy(raw); wrong_hash['historical_sources']['augments']['sha256']='0'*64
rejected(lambda:compile_ranges(cat['items'],wrong_hash),'archive source hash')
mutations={
    'remove marker':lambda r:r[k].pop('historical_socketable_only'),
    'false marker':lambda r:r[k].update(historical_socketable_only=False),
    'integer marker':lambda r:r[k].update(historical_socketable_only=1),
    'legacy variant':lambda r:r[k].update(variant='legacy'),
    'required level':lambda r:r[k].update(required_level=15),
    'availability claim':lambda r:r[k].update(availability='obtainable in 1.0'),
    'renamed item marker':lambda r:r['socketable:rune-of-liberation:regular'].update(historical_socketable_only=True),
    'new item marker':lambda r:r['socketable:soul-core-of-vizoma:regular'].update(historical_socketable_only=True),
}
for name,mutate in mutations.items():
    changed=deepcopy(cat); mutate(changed['items'])
    rejected(lambda:build(changed,range_observations=raw),name)
rejected(lambda:build(cat),'missing archive evidence file')
print('PASS 233 archived socketables, 416 target groups, 816 numeric + 40 other effect lines, exact scopes and 19 bad inputs rejected.')


# Exact 1.0.0.4 added roles reuse the current reviewed drawer, not the
# built-in equipment or Older ranges; confirm all 28 envelopes in memory.
reviewed=decode((INPUT.parents[1]/'data/item-properties-1.0.json').read_text(encoding='utf-8'))
expected=raw['current_socket_effects']['items']
assert len(expected)==28 and sum(len(x['effects']) for x in expected.values())==40
rendered=compile_ranges(cat['items'],raw,reviewed=reviewed)
assert {k for k,v in rendered.items() if 'current_socket_effects' in v}==expected.keys()
for key,r in rendered.items():
    previous=compile_only_old.get(key)
    assert {k:v for k,v in r.items() if k!='current_socket_effects'}==previous,key
for key,item in expected.items():
    assert rendered[key]['current_socket_effects']['build']=='1.0.0.4'
    assert rendered[key]['current_socket_effects']['effects']==[[v['target'],v['mode'],v['text']] for v in item['effects']]
    assert 'current_implicit' not in rendered[key]
for prefix, amount in [('lesser-',25),('',40),('greater-',50),('perfect-',60)]:
    effects=rendered[f'socketable:{prefix}iron-rune:regular']['current_socket_effects']['effects']
    assert effects==[['Wand or Staff','ordinary',f'{amount}% increased Spell Damage'],
                     ['Wand or Staff','bonded','15% increased Immobilisation Buildup']]
for key in ('socketable:perfect-vision-rune:regular','socketable:soul-core-of-vizoma:regular',
            'socketable:idol-of-maxarius:regular','base:dyad-crossbow:runeforged'):
    assert 'current_socket_effects' not in rendered.get(key,{})
for mutator in (lambda r:r['current_socket_effects']['items']['socketable:iron-rune:regular']['effects'][0].update(text='25% increased Spell Damage'),
                lambda r:r['current_socket_effects']['items']['socketable:perfect-vision-rune:regular'].__setitem__('effects',[])):
    changed=deepcopy(raw)
    try:
        mutator(changed)
    except KeyError:
        changed['current_socket_effects']['items']['socketable:perfect-vision-rune:regular']={}
    rejected(lambda:compile_ranges(cat['items'],changed,reviewed=reviewed),'swapped/unknown current socket scope')
duplicated=deepcopy(reviewed)
duplicated['socketable:iron-rune:regular'].append(['Wand or Staff','Wrong duplicate','steam-27351993'])
rejected(lambda:compile_ranges(cat['items'],raw,reviewed=duplicated),'current socket duplication')
print('PASS: 40 exact current socket effects with archived ranges unchanged')
