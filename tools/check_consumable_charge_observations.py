"""Prove only the exact current charge coverage and intended version membership."""
from copy import deepcopy
from pathlib import PurePosixPath
from build_item_catalogue import INPUT,build,decode
from item_range_observations import PATH as RANGE
from item_consumable_charge_observations import ANEMIC,PATH,compile_charge_observations
from current101_identity_expectations import assert_current8

cat=decode(INPUT.read_text(encoding="utf-8"))
old=decode((INPUT.parents[1]/RANGE).read_text(encoding="utf-8"))
raw=decode((INPUT.parents[1]/PATH).read_text(encoding="utf-8"))
a=build(cat,range_observations=old)
b=build(cat,range_observations=old,charge_observations=raw)
by_id=lambda bundle:{r['id']:r for r in decode(bundle[next(k for k in bundle if k.name=='index.json')].decode())['items']}
prior,now=by_id(a),by_id(b)
scope=set(raw['items'])
assert len(scope)==32 and ANEMIC in scope and set(prior)==set(now)
assert {k for k in prior if prior[k]!=now[k]}==scope
assert {k for k in prior if prior[k].get('historical_identity') and not now[k].get('historical_identity')}==scope-{ANEMIC}
assert_current8(cat, prior, 1914, 573)
assert_current8(cat, now, 1914, 542)
for k,v in now.items():
    if k not in scope:
        assert a[PurePosixPath(prior[k]['detail']['url'])]==b[PurePosixPath(v['detail']['url'])]
        continue
    d0=decode(a[PurePosixPath(prior[k]['detail']['url'])].decode())
    d1=decode(b[PurePosixPath(v['detail']['url'])].decode())
    obs=d1.pop('charge_observations')
    assert d0==d1 and v['current_charge_observed'] is True and not v.get('historical_identity')
    assert set(obs)=={'build','item_id','name','variant','charges_max','charges_per_use'}
    assert obs['build']=='1.0.0.2' and obs['item_id']==k and obs['name']==v['name']
    assert (obs['charges_max'],obs['charges_per_use'])==tuple(raw['items'][k][x] for x in ('charges_max','charges_per_use'))
    if k==ANEMIC: assert 'range_observations' not in d1
    else: assert d1['range_observations']['historical_build']=='0.5.5.10'
gold='charm:golden-charm:regular'
def reject(check):
    try:check()
    except ValueError:return
    raise AssertionError('Accepted unreviewed charge evidence')
for mutate in (
    lambda r:r['items'].pop(gold),
    lambda r:r['items'][gold].update(charges_max=40),
    lambda r:r['items'][gold].update(charges_per_use=20),
    lambda r:r['items'][gold].update(required_level=40),
    lambda r:r['items'][gold].update(duration=2),
    lambda r:r['items'][gold].update(mana_per_use=99),
    lambda r:r['items'][gold].update(availability='obtainable'),
    lambda r:r['items'][gold].update(base_item_row=2678),
    lambda r:r['items'][ANEMIC].update(metadata_id='Metadata/Items/Flasks/FourFlaskMana9'),
    lambda r:r['items'][ANEMIC].update(variant='legacy'),
    lambda r:r.update(build='1.0.0.3'),
    lambda r:r['source'].update(tableSha256='0'*64),
):
    changed=deepcopy(raw);mutate(changed)
    reject(lambda:compile_charge_observations(cat['items'],old['items'],changed))
bad=deepcopy(old['items']);bad[gold]['historical_base']['metadata_id']='Metadata/Items/Flasks/FourCharm11'
reject(lambda:compile_charge_observations(cat['items'],bad,raw))
bad=deepcopy(cat['items']);bad[ANEMIC]['filter_notices'][0]['type']='removed'
reject(lambda:compile_charge_observations(bad,old['items'],raw))
print('PASS 32 exact current client charge observations, 31 exact scope promotions, unchanged old fields and 14 negative checks.')
