"""Require exact old accessory identities and numeric modifiers, including negative scope."""
from collections import Counter
from copy import deepcopy
from pathlib import PurePosixPath
from build_item_catalogue import INPUT,build,decode
from item_range_observations import PATH,compile_ranges
from current101_identity_expectations import assert_current8
raw=decode((INPUT.parents[1]/PATH).read_text(encoding="utf-8")); cat=decode(INPUT.read_text(encoding="utf-8"))
marked={k for k,r in cat['items'].items() if r.get('historical_accessory_only')}
assert Counter(cat['items'][k]['slot'] for k in marked)=={'Ring':12,'Amulet':7,'Belt':4}
out=build(cat,range_observations=raw)
rows={r['id']:r for r in decode(out[next(p for p in out if p.name=='index.json')].decode())['items']}
assert_current8(cat, rows, 1914, 573)
fox=rows["socketable:fox-idol:regular"]
assert fox["name"]=="Fox Idol" and fox["slot"]=="Idol" and not fox.get("historical_identity")
expanded={k:decode(out[PurePosixPath(rows[k]['detail']['url'])].decode()) for k in marked}
assert all(rows[k]['historical_identity'] and not r['record']['fields'] and
    set(r['range_observations'])=={'name','variant','current_build','historical_build','historical_only_accessory','historical_implicit'}
    and r['range_observations']['historical_build']=='0.5.5.10' and r['range_observations']['historical_only_accessory'] is True
    and not r['sources'] and not {'base_observations','before_comparisons','art_id','unique_art','nonunique_art'}&r.keys()
    for k,r in expanded.items())
w={k:r['range_observations']['historical_implicit']['lines'] for k,r in expanded.items()}
assert sum(map(len,w.values()))==34
assert w['base:iron-ring:regular']==['Adds 1 to 4 Physical Damage to Attacks']
assert w['base:dusk-amulet:regular']==['+1 Prefix Modifier allowed','-1 Suffix Modifier allowed']
assert w['base:kinetic-ring:regular']==['Adds 6–9 to 11–15 Physical Damage to Attacks']
assert w['base:forking-belt:regular']==['Has 1 Charm Slot','Adds 1 to 20–30 Lightning damage to Attacks']
assert not {'base:two-stone-ring:regular','base:runemastered-heavy-belt:regular','base:runemastered-veridical-chain:regular'}&rows.keys()
k='base:iron-ring:regular'; ref='base:ruby-ring:regular'
def reject(fn):
    try:fn()
    except ValueError:return
    raise AssertionError('Accepted bad historical accessory evidence')
for mutate in (
    lambda d:d.pop(k),
    lambda d:d[k].update(current_implicit={}),
    lambda d:d[k]['historical_accessory'].update(required_level=1),
    lambda d:d[k]['historical_accessory'].update(metadata_id='Metadata/Items/Rings/FourRing2'),
    lambda d:d[k]['historical_accessory']['mods'][0].update(numeric_lines=['Adds 1 to 40 Physical Damage to Attacks']),
    lambda d:d[k]['historical_accessory']['mods'][0].update(mod='WrongMod'),
    lambda d:d.update({'base:two-stone-ring:regular':d[k]}),
):
    changed=deepcopy(raw);mutate(changed['items']);reject(lambda:compile_ranges(cat['items'],changed))
for mutate in (
    lambda d:d.pop(k),
    lambda d:d[k].update(historical_accessory_only=False),
    lambda d:d[k].update(variant='legacy'),
    lambda d:d[k].update(required_level=1),
    lambda d:d[k].update(availability='1.0'),
    lambda d:d[k].update(aliases=['Two-Stone Ring']),
    lambda d:d[ref].update(aliases=['Iroń-Ring']),
):
    changed=deepcopy(cat);mutate(changed['items']);reject(lambda:build(changed,range_observations=raw))
reject(lambda:build(cat))
reject(lambda:build(cat,range_observations=raw,entries=[{'id':'dummy','entity':'Iron Ring'}]))
print('PASS: 23 new historical-only accessory cards, 34 numeric lines, 16 bad inputs rejected.')
