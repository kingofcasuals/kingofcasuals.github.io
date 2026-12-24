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
    'Ring':14, 'Amulet':16, 'Sceptre':13, 'Body armour':6, 'Stackable Currency':1,
}
assert len(ordinary) == 50
for k in ('base:refined-breach-ring:regular','base:exquisite-vest:regular',
          'base:veridical-chain-cold-skill-levels:runemastered','base:enriched-crimson-amulet:regular',
          'base:enriched-bloodstone-amulet:regular','base:exquisite-vest:runeforged'):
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
    **p['items'][key], 'name':'Enriched Crimson Amulet','slot':'Amulet'}}))

old, new = map(Path, sys.argv[1:3])
def index(p):
    return {row['id']:row for row in json.loads((p/'data/item-catalogue/index.json').read_text())['items']}
before, after = index(old), index(new)
assert before.keys() == after.keys() and len(before) == 1914
assert {k for k in before if before[k] != after[k]} == set(compiled)
for k in before:
    a, b = before[k], after[k]
    a_bytes, b_bytes = (old/a['detail']['url']).read_bytes(), (new/b['detail']['url']).read_bytes()
    if k not in compiled:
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
print(f'PASS {len(compiled)} exact 1.0.1 overlay notes, 1914 stable IDs, 9 fail-closed controls, old item stats and 428 immutable numeric/gem assets unchanged')
