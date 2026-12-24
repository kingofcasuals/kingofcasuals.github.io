"""Static 1.0.1 overlay scope and unchanged-predecessor proof.
Usage: python -B tools/check_item_patch_101.py OLD_ARTIFACT NEW_ARTIFACT
"""
import copy
import json
import sys
from collections import Counter
from pathlib import Path
from item_patch_101 import compile_patch_101, load_patch_101
from build_item_catalogue import (
    compile_canonical_slot_confirmations, index_search_slots, load_canonical_slot_confirmations,
)

source = Path(__file__).resolve().parents[1] / 'docs/poe2'
doc = json.loads((source / 'data/item-catalogue-1.0.0.json').read_text())
package = load_patch_101(source)
confirmed = compile_canonical_slot_confirmations(doc, index_search_slots(doc), load_canonical_slot_confirmations(source))
compiled = compile_patch_101(doc, package, confirmed)
ordinary = package['ordinary']['items']
assert Counter(row['slot'] for row in ordinary.values()) == {
    'Ring':14, 'Amulet':16, 'Sceptre':13, 'Body armour':7, 'Stackable Currency':1, 'Trap':4, 'Tablet':8,
}
assert len(ordinary) == 63
for slug in ('lead-trap','heavy-trap','refined-trap','masterwork-trap'):
    key = 'base:' + slug + ':regular'
    assert ordinary[key]['slot'] == 'Trap'
    assert ordinary[key]['variant'] == 'regular'
    assert len(ordinary[key]['notes']) == 1
for slug in ('clockwork-trap','mechanised-trap'):
    assert 'base:' + slug + ':regular' not in ordinary

for k in ('base:refined-breach-ring:regular','base:exquisite-vest:regular',
          'base:veridical-chain-cold-skill-levels:runemastered','base:enriched-crimson-amulet:regular',
          'base:enriched-bloodstone-amulet:regular'):
    assert k not in ordinary, k


def reject(change):
    bad = copy.deepcopy(package)
    change(bad['ordinary'])
    try:
        compile_patch_101(doc, bad, confirmed)
    except ValueError:
        return
    raise AssertionError('Invalid 1.0.1 overlay accepted')


key = 'base:ruby-ring:regular'
reject(lambda p: p.update(version='1.0.0c'))
reject(lambda p: p.update(source='https://poe2db.tw/us/Ruby_Ring'))
reject(lambda p: p['items'][key].update(name='Ruby Charm'))
reject(lambda p: p['items'][key].update(slot='Amulet'))
reject(lambda p: p['items'][key].update(variant='runemastered'))
reject(lambda p: p['items'][key].update(notes=[{'text':'Example', 'anchor':''}]))
reject(lambda p: p['items'][key].update(notes=[{'text':'Example', 'anchor':'Example','href':'https://example.com'}]))
reject(lambda p: p['items'].update({'base:refined-breach-ring:regular':{
    **p['items'][key], 'name':'Refined Breach Ring'}}))
reject(lambda p: p['items'].update({'base:enriched-crimson-amulet:regular':{
    **p['items'][key], 'name':'Crimson Amulet','slot':'Amulet'}}))

old, new = map(Path, sys.argv[1:3])
def index(p):
    return {row['id']:row for row in json.loads((p/'data/item-catalogue/index.json').read_text())['items']}
before, after = index(old), index(new)
# Compare the current residual batch against the exact preceding four-card artifact.
new_keys=set(after)-set(before)
expected_new={'base:exquisite-vest:runeforged','base:enriched-crimson-amulet:regular',
 'base:enriched-bloodstone-amulet:regular','socketable:bat-idol:regular',
 'crafting:essence-of-the-sanguar:regular','crafting:bloodbound-essence:regular'}
assert len(before)==1916 and len(after)==1922 and new_keys==expected_new and not set(before)-set(after)
expected_delta={k for k in compiled if k in before and not before[k].get('patch101')}
assert len(expected_delta)==12
assert {k for k in before if before[k]!=after[k]}==expected_delta
for k in before:
    a, b = before[k], after[k]
    a_bytes, b_bytes = (old/a['detail']['url']).read_bytes(), (new/b['detail']['url']).read_bytes()
    if k not in expected_delta:
        assert a_bytes == b_bytes, k
        continue
    assert b['patch101'] is True and 'patch101' not in a
    assert {x:v for x,v in a.items() if x != 'detail'} == {x:v for x,v in b.items() if x not in {'detail','patch101'}},k
    baseline, revised = json.loads(a_bytes), json.loads(b_bytes)
    assert revised.pop('patch_delta_101') == compiled[k],k
    assert revised == baseline and revised['version'] == '1.0.0',k
for directory, n in (('data/gem-profile-assets',380),('data/client-numerics',48)):
    a={p.relative_to(old/directory):p.read_bytes() for p in (old/directory).rglob('*') if p.is_file()}
    b={p.relative_to(new/directory):p.read_bytes() for p in (new/directory).rglob('*') if p.is_file()}
    assert a == b and len(a) == n
print(f'PASS {len(compiled)} exact 1.0.1 overlay notes, 1916 preserved IDs plus 6 exact additions, 9 fail-closed controls, old item stats and 428 immutable numeric/gem assets unchanged')
