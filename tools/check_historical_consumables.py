"""Offline exact-edition scope and deliberately unsupported values."""
from copy import deepcopy
from pathlib import Path
from build_item_catalogue import build, decode
from item_range_observations import PATH, compile_ranges

def data(name):
    return decode((Path('docs/poe2')/name).read_text())
cat=data('data/item-catalogue-1.0.0.json')
raw=data(PATH)
selected={k:v for k,v in raw['items'].items() if k.startswith(('flask:','charm:'))}
assert len(selected)==31 and sum(len(r['historical_base']['fields']) for r in selected.values())==80
assert sum(k.startswith('flask:') for k in selected)==18
assert sum(k.startswith('charm:') for k in selected)==13
assert 'flask:anemic-flask:regular' not in selected
built=build(cat,range_observations=raw)
idx=decode(built[next(r for r in built if r.name=='index.json')].decode())['items']
for item in idx:
    if item['id'] not in selected:
        continue
    payload=decode(built[Path(item['detail']['url'])].decode())
    assert item['historical_identity'] and payload['record']['variant']=='regular'
    assert not payload['record']['fields'] and not payload['record'].get('filter_notices')
    section=payload['range_observations']
    assert section['historical_only_consumable'] and section['historical_build']=='0.5.5.10'
    assert not section.get('current_implicit') and not payload.get('base_observations')
hold='charm:golden-charm:regular'
for mutate in (
    lambda rows: rows[hold]['historical_base']['fields'].update({'charges_max':90}),
    lambda rows: rows[hold]['historical_base']['fields'].update({'duration':1}),
    lambda rows: rows[hold]['historical_base'].update({'metadata_id':'Metadata/Items/Flasks/FourCharm1'}),
    lambda rows: rows.update({'flask:anemic-flask:regular':rows['flask:lesser-mana-flask:regular']}),
):
    changed=deepcopy(raw)
    mutate(changed['items'])
    try:
        compile_ranges(cat['items'],changed)
    except ValueError as e:
        assert 'unreviewed historical consumable values' in str(e)
    else:
        raise AssertionError('Guessed historical flask or charm evidence accepted')
print('PASS 31 exact historical cards, 80 archived numbers, four bad-scope mutations rejected.')
