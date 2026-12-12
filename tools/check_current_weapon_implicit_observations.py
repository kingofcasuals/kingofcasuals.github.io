"""Verify the exact regular-weapon client implicit cohort in generated details."""
from copy import deepcopy
import hashlib
import json

from build_item_catalogue import INPUT, build, decode
from item_base_observations import PATH as BASE
from item_range_observations import CURRENT, HISTORY, PATH as RANGES, compile_ranges

EXPECTED={
    'base:aeonic-quarterstaff:regular': ['You can apply one additional Curse.'],
    'base:arsonist-s-trap:regular': ['Ignites you inflict spread to other enemies that stay within 1.5 metres for 0.5 seconds.'],
    'base:bombard-crossbow:regular': ['Grenade skills fire one additional projectile.'],
    'base:brazier-trap:regular': ['Ignites you inflict spread to other enemies that stay within 1.5 metres for 0.5 seconds.'],
    'base:charred-shortsword:regular': ['Ignites you inflict deal damage 15–25% faster.'],
    'base:chieftain-bow:regular': ['Targets can be affected by one additional Poison from you at the same time.'],
    'base:cinquedea:regular': ['Extracts one additional Impale on hit.'],
    'base:clockwork-trap:regular': ['Skills that throw Traps have +1 cooldown use.'],
    'base:cumbrous-crossbow:regular': ['+1 to Ballista Totem limit.'],
    'base:cutlass:regular': ['Ready Stance has 25% less movement speed penalty.'],
    'base:dark-blade:regular': ['Grants 2–3 Rage on hit', 'Adds 1 to 2 Chaos damage per Rage.'],
    'base:execratus-hammer:regular': ['Gain 1 Reckoning when hit by an enemy.'],
    'base:gothic-sword:regular': ['Your Strikes are Vampirically Boosted once every 6 seconds.'],
    'base:graceful-quarterstaff:regular': ['Gain 1 Tailwind after expending a total of 10 Combo.'],
    'base:greatbow:regular': ['50% reduced projectile range.', '+20% to maximum Quality.'],
    'base:greatsword:regular': ['25% increased melee Strike range with this weapon.'],
    'base:heavy-trap:regular': ['Traps have 100% Surpassing chance to Rearm.', 'Trap Rearm time is 4 seconds.'],
    'base:infernal-crossbow:regular': ['20% more Ignite duration.'],
    'base:kalguuran-shortsword:regular': ['+1 to maximum sockets.'],
    'base:lead-trap:regular': ['Traps have 100% Surpassing chance to Rearm.', 'Trap Rearm time is 4 seconds.'],
    'base:long-quarterstaff:regular': ['16% increased melee Strike range with this weapon.'],
    'base:lumen-mace:regular': ['Your Strikes are Holyflame Boosted once every 8 seconds.'],
    'base:masterwork-trap:regular': ['+1 to Trap limit.'],
    'base:mechanised-trap:regular': ['Skills that throw Traps have +1 cooldown use.'],
    'base:messer:regular': ['Ready Stance has 25% less movement speed penalty.'],
    'base:molten-shortsword:regular': ['Ignites you inflict deal damage 15–25% faster.'],
    'base:mortuary-sword:regular': ['The Parried debuff lasts 1 second longer.'],
    'base:refined-trap:regular': ['+1 to Trap limit.'],
    'base:runic-shortsword:regular': ['+1 to maximum sockets.'],
    'base:sanctuary-sword:regular': ['The Parried debuff lasts 1 second longer.'],
    'base:sickle-sword:regular': ['25% increased melee Strike range with this weapon.'],
    'base:siege-crossbow:regular': ['Grenade skills fire one additional projectile.'],
    'base:spike-trap:regular': ['Impaling hits with this weapon Impale one additional time.'],
    'base:striking-quarterstaff:regular': ['16% increased melee Strike range with this weapon.'],
    'base:temple-spear:regular': ['+20 to Spirit.'],
    'base:vampiric-sword:regular': ['Your Strikes are Vampirically Boosted once every 6 seconds.'],
    'base:voltfang-talisman:regular': ['20–30% increased magnitude of Shock you inflict.'],
    'base:warbow:regular': ['50% reduced projectile range.', '+20% to maximum Quality.'],
}

root=INPUT.parents[1]
catalogue=decode(INPUT.read_text(encoding='utf-8'))
bases=decode((root/BASE).read_text(encoding='utf-8'))
ranges=decode((root/RANGES).read_text(encoding='utf-8'))
items=catalogue['items']
cohort={k:d['current_weapon_implicit'] for k,d in ranges['items'].items() if 'current_weapon_implicit' in d}
compiled=compile_ranges(items,ranges)
assert cohort.keys()==EXPECTED.keys() and len(cohort)==38
assert sum(len(d['lines']) for d in cohort.values())==42
assert all(ranges['items'][k]['variant']=='regular' and items[k]['kind']=='base' for k in cohort)
assert len({d['metadata_id'] for d in cohort.values()})==len({d['base_row'] for d in cohort.values()})==38
assert all(compiled[k]['current_implicit']==wanted and compiled[k]['current_build']==CURRENT
           and compiled[k]['historical_build']==HISTORY for k,wanted in EXPECTED.items())
assert compiled['base:dark-blade:regular']['current_implicit'][0]=='Grants 2–3 Rage on hit'
assert compiled['base:bladed-spear:regular']['historical_base']['name']=='Sword Spear'
assert 'current_weapon_implicit' not in ranges['items']['base:bladed-spear:regular']
assert items['base:bladed-spear:regular']['fields']['existing_copy_policy']['status']=='official'
for k in ('base:stout-crossbow:regular','base:ornate-buckler:regular','base:montante:regular',
          'base:wyrm-quarterstaff:regular','base:bandit-mace:regular','base:bleak-crossbow:regular',
          'base:marching-mace:regular','base:structured-hammer:regular','base:dyad-crossbow:runeforged',
          'base:dyad-crossbow:runemastered','base:blackfire-crossbow:regular'):
    assert k not in cohort
for k in ('base:warbow:regular','base:greatbow:regular'):
    assert [x['stats'][0]['interval'] for x in cohort[k]['lines']]==[[-50,-50],[20,20]]
for k in ('base:heavy-trap:regular','base:lead-trap:regular'):
    assert [x['stats'][0]['interval'] for x in cohort[k]['lines']]==[[100,100],[4000,4000]]
extra=cohort['base:dark-blade:regular']['lines'][0]
assert [x['interval'] for x in extra['stats']]==[[1,1],[2,2]]
assert extra['csd_line']==342539

def rejects(mutator):
    candidate=deepcopy(ranges)
    mutator(candidate)
    try:
        compile_ranges(items,candidate)
    except ValueError as err:
        assert 'unreviewed 1.0.0.2 weapon implicit cohort' in str(err),err
    else:
        raise AssertionError('Accepted unreviewed current client weapon line')

def obs(d,key):
    return d['items'][key]['current_weapon_implicit']

rejects(lambda d:obs(d,'base:warbow:regular')['lines'][0]['stats'][0].update(interval=[50,50]))
rejects(lambda d:obs(d,'base:heavy-trap:regular')['lines'][1].update(text='Trap Rearm time is 4000 seconds.'))
rejects(lambda d:obs(d,'base:dark-blade:regular')['lines'][0]['stats'].pop())
rejects(lambda d:obs(d,'base:cinquedea:regular').update(base_row=0))
rejects(lambda d:d['items']['base:stout-crossbow:regular'].update(
    current_weapon_implicit=obs(d,'base:heavy-trap:regular')))
rejects(lambda d:d['items']['base:arsonist-s-trap:regular'].pop('current_weapon_implicit'))
rejects(lambda d:d['current_sources']['client_stat_descriptions'].update(tableSha256='0'*64))

emitted=build(catalogue,base_observations=bases,range_observations=ranges)
found={}
for path,payload in emitted.items():
    if path.name.startswith('index'):
        continue
    d=json.loads(payload)
    if d['id'] not in EXPECTED:
        continue
    assert path.name.endswith('.'+hashlib.sha256(payload).hexdigest()+'.json')
    o=d['range_observations']
    assert o['current_build']==CURRENT and o['historical_build']==HISTORY
    assert o['current_implicit']==EXPECTED[d['id']]
    assert 'current_weapon_implicit' not in o and 'availability' not in o
    found[d['id']]=o
assert found.keys()==EXPECTED.keys()
print('PASS: 42 exact client-only ordinary weapon lines on 38 regular cards; exact signed units, joins, prior Dark Blade preserved and generated shard bytes verified')
