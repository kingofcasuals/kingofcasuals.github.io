"""Archive-only item identities and exact ordinary/Bonded scope; no current carry-forward."""
from collections import Counter
from copy import deepcopy
import json, re
from pathlib import PurePosixPath
from build_item_catalogue import INPUT, build, decode
from item_range_observations import HISTORICAL_SOCKETABLE_IDS, PATH, compile_ranges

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

out=build(cat,range_observations=raw)
entries=decode(out[next(p for p in out if p.name=='index.json')].decode())['items']
assert (len(entries),sum(bool(r.get('historical_identity')) for r in entries))==(1735,567)
assert len(entries)-sum(bool(r.get('historical_identity')) for r in entries)==1168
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
