"""Validate the authored observations and immutable detail paths."""
from copy import deepcopy
import hashlib, json
from build_item_catalogue import INPUT, build, decode
from item_base_observations import PATH as BASE, compile_observations
from item_range_observations import CURRENT_QUIVER_IDS, PATH as RANGES, compile_ranges
from archive_accessory_variants import VARIANTS
root=INPUT.parents[1]
doc=decode(INPUT.read_text(encoding="utf-8")); bases=decode((root/BASE).read_text(encoding="utf-8")); ranges=decode((root/RANGES).read_text(encoding="utf-8"))
staged=compile_ranges(doc['items'],ranges)
consumables={k for k,e in staged.items() if e.get('historical_only_consumable')}
assert len(consumables)==31
socketables={k for k,e in staged.items() if e.get('historical_only_socketable')}
assert len(socketables)==233
new_accessories={k for k,e in staged.items() if e.get('historical_only_accessory')}
assert len(new_accessories)==23
variants={k for k,e in staged.items() if 'historical_accessory_variant' in e}
assert variants==set(VARIANTS) and len(variants)==10
accessories={k:e['historical_implicit'] for k,e in staged.items() if 'historical_implicit' in e and k not in new_accessories}
assert len(accessories)==35 and sum(len(x['lines']) for x in accessories.values())==36
archive_only_section={'base:fine-belt:regular','base:rawhide-belt:regular','base:linen-belt:regular'}
assert {k for k in accessories if 'current_implicit' not in staged[k]}==archive_only_section
quivers={k for k,e in ranges['items'].items() if 'current_quiver_implicit' in e}
assert quivers==CURRENT_QUIVER_IDS and len(quivers)==9
assert all(set(staged[k])=={'name','variant','current_build','historical_build','current_implicit'}
           and len(staged[k]['current_implicit'])==1 for k in quivers)
forged={k for k,e in staged.items() if 'forged_equipment' in e}
assert forged=={
    'base:barbed-spear:runeforged',
    'base:bombard-crossbow:runeforged',
    'base:composite-bow:runeforged',
    'base:crude-bow:runeforged',
    'base:dualstring-bow:runeforged',
    'base:gothic-quarterstaff:runeforged',
    'base:gothic-quarterstaff:runemastered',
    'base:long-quarterstaff:runemastered',
    'base:makeshift-crossbow:runeforged',
    'base:recurve-bow:runeforged',
    'base:soaring-targe:runeforged',
    'base:sturdy-crossbow:runeforged',
    'base:tense-crossbow:runeforged',
    'base:tense-crossbow:runemastered',
    'base:warden-bow:runeforged',
    'base:wrapped-quarterstaff:runeforged',
    'base:zealot-bow:runeforged',
    'base:changeling-talisman:runeforged',
    'base:familial-talisman:runeforged',
    'base:familial-talisman:runemastered',
    'base:nettle-talisman:runeforged',
    'base:nettle-talisman:runemastered',
    'base:vicious-talisman:runeforged',
}
assert all(staged[k]['forged_equipment']['build']=='1.0.0.4'
           and not ('current_implicit' in staged[k] or 'historical_base' in staged[k]) for k in forged)
soaring=staged['base:soaring-targe:runeforged']['forged_equipment']
assert soaring['equipment']['shield_defences']=={'armour':113,'evasion':103,'runic_ward':53,'block_percent':25,'move_percent':-1.5}
assert soaring['built_in_modifiers']==['Maintain Ready Stance when you Parry'] and soaring['granted_skill']=='Parry'
assert 'level' not in soaring['equipment']['requires'] and 'base:soaring-targe:runemastered' not in staged
forge_talismans = {'base:changeling-talisman:runeforged': ('TalismanVerisium1', [83, 138], 38, [], []), 'base:nettle-talisman:runeforged': ('TalismanVerisium2a', [47, 78], 38, [], []), 'base:nettle-talisman:runemastered': ('TalismanVerisium2b', [62, 104], 55, [], []), 'base:familial-talisman:runeforged': ('TalismanVerisium4a', [53, 88], 38, ['Minions deal (30–50)% increased Damage'], ['TalismanImplicitMinionDamage1']), 'base:familial-talisman:runemastered': ('TalismanVerisium4b', [71, 118], 55, ['Minions deal (51–100)% increased Damage'], ['HyssegsClawVerisiumImplicitMinionDamageUpgraded1']), 'base:vicious-talisman:runeforged': ('TalismanVerisium8', [112, 187], 65, [], [])}
for k,(metadata,damage,level,mod,pin) in forge_talismans.items():
    exact_forge=ranges['current_forged_equipment']['items'][k]
    profile=staged[k]['forged_equipment']
    assert exact_forge['metadata_id']=='Metadata/Items/Weapons/TwoHandWeapons/Talismans/'+metadata
    assert exact_forge['pinned_mod_ids']==pin and profile['source']=='https://poe2db.tw/us/'+exact_forge['display_name'].replace(' ','_')
    assert profile['equipment']['damage']=={'Physical': damage} and profile['equipment']['requires']['level']==level
    assert profile['built_in_modifiers']==mod and profile['granted_skill'] is None
native={k for k,e in staged.items() if 'native_base_implicit' in e}
alternatives={k for k,e in staged.items() if 'base_implicit_variants' in e}
assert native==set(ranges['current_native_base_implicits']['items']) and len(native)==48
assert alternatives==set(ranges['current_base_implicit_variants']['items'])=={'base:montante:regular','base:tournament-mail:regular'}
assert not(native&alternatives)
split_fire={'base:arsonist-s-trap:regular','base:brazier-trap:regular'}
split_lightning={'base:conduit-trap:regular','base:voltaic-trap:regular'}
assert {k for k in native|alternatives if 'current_implicit' in staged[k]}==split_fire|{'base:temple-spear:regular'}
for k in split_fire | split_lightning:
    assert staged[k]['native_base_implicit']['lines']==[
        '35% of this weapon’s base damage is Fire' if k in split_fire else '25% of this weapon’s base damage is Lightning']
assert not (native & {'base:spike-trap:regular','base:urn-trap:regular','base:voltaic-staff:regular'})
temple=staged['base:temple-spear:regular']
assert temple['current_implicit']==['+20 to Spirit.']
assert temple['native_base_implicit']['lines']==['50% of this weapon’s base damage is Lightning']
striking=staged['base:striking-spear:regular']
assert striking['native_base_implicit']['lines']==temple['native_base_implicit']['lines']
assert 'current_implicit' not in striking
original=doc['items']['base:striking-spear:regular']
assert original['fields']['implicits']['value']==['+20 Spirit.']
assert original['fields']['existing_copy_policy']['source']==original['fields']['implicits']['source']=='ggg-1-0-dec11:base:striking-spear:regular:implicit'
assert original['fields']['existing_copy_policy']['value']=='Existing copies do not gain this new implicit.'

assert not (native & {'base:winged-spear:regular','base:winged-spear:runeforged'})
assert len(staged)==290+29+len(quivers)+len(consumables)+len(socketables)+len(archive_only_section)+len(new_accessories)+len(variants)+32+23+len(native)-4-len(split_fire)-2+len(alternatives)+len(forged)
removed_weapons={k for k in staged if k.startswith('unclassified:')}
assert len(removed_weapons)==32
assert all(set(staged[k])=={'name','variant','current_build','historical_build','historical_base'} for k in removed_weapons)
blade='unclassified:chieftain-sword:regular'
assert staged[blade]['historical_base']['name']=='Ancient Greatblade'
assert staged[blade]['historical_base']['fields']['base_physical_damage']==[55,103]
base_out=compile_observations(doc['items'],bases)
assert len(base_out)==351 and 'base:stout-crossbow:regular' not in base_out
assert 'base:marching-mace:runeforged' in base_out and 'base:marching-mace:regular' not in base_out
assert staged['base:stout-crossbow:regular']['historical_base']['fields']['base_physical_damage']==[30,119]
assert staged['base:stout-crossbow:regular']['historical_base']['fields']['attacks_per_second']==1.55
assert not (staged['base:stout-crossbow:regular'].keys() & {'current_implicit','current_elemental'})
blocked=deepcopy(bases)
blocked['items']['base:stout-crossbow:regular']={'name':'Stout Crossbow','slot':'Crossbow','variant':'regular',
    'metadata_id':'Metadata/Items/Weapons/TwoHandWeapons/Crossbows/FourCrossbow3Endgame','base_row':3670,
    'fields':{'attacks_per_second':[323,690]}}
try:
    compile_observations(doc['items'],blocked)
except ValueError as err:
    assert 'wrong catalogue item: base:stout-crossbow:regular' in str(err),err
else:
    raise AssertionError('Accepted unobtainable Stout Crossbow current data')
assert sum('current_elemental' in x for x in staged.values())==2
assert sum('elemental' in x.get('historical_base',{}) for x in staged.values())==3
assert staged['base:moon-dagger:regular']['historical_base']['elemental']=={'element':'cold','bounds':[11,26]}
assert staged['base:winged-spear:runeforged']['current_elemental']=={'element':'lightning','bounds':[0,133]}
assert staged['base:morning-star:runeforged']['current_elemental']=={'element':'fire','bounds':[98,147]}

assert sum('historical_base' in a for a in staged.values())==255+len(consumables)+len(removed_weapons)
assert sum(len(a['historical_base']['fields']) for a in staged.values() if 'historical_base' in a)==1015+80+133
assert sum('current_implicit' in a for a in staged.values())==64+29+len(quivers)+37
assert sum(len(a['current_implicit']) for a in staged.values() if 'current_implicit' in a)==67+29+len(quivers)+42
assert sum('historical_socket' in a for a in staged.values())==7+len(socketables)
assert staged['base:bladed-spear:regular']['historical_base']['name']=='Sword Spear'
assert staged['base:bladed-spear:regular']['historical_base']['fields']['base_physical_damage']==[30,56]
assert staged['socketable:rune-of-liberation:regular']['historical_socket']['name']=='Rune of Acrobatics'
assert not any('required_level' in x['historical_base']['fields'] for x in staged.values() if 'historical_base' in x)
assert 'socketable:soul-core-of-vizoma:regular' not in staged
assert not {'base:scarlet-pendant:regular','base:loaded-belt:regular','base:corona-amulet:regular'}&accessories.keys()
assert accessories['base:fine-belt:regular']['lines']==['Flasks gain 0.17 charges per Second']
assert accessories['base:rawhide-belt:regular']['lines']==['20–30% increased Life Recovery from Flasks']
assert accessories['base:absent-amulet:regular']['lines']==['-1 Prefix Modifier allowed','-1 Suffix Modifier allowed']
assert accessories['base:ornate-belt:regular']['lines']==['10–15% reduced Charm Charges used']
assert 'base:ornate-buckler:regular' not in staged
assert 'current_implicit' not in staged['base:blackfire-crossbow:regular']
assert 'base_physical_damage' not in staged['base:blackfire-crossbow:regular']['historical_base']['fields']
def reject(fn):
    bad=deepcopy(ranges)
    fn(bad)
    try:
        compile_ranges(doc['items'],bad)
    except ValueError:
        return
    raise AssertionError('Accepted invalid range fixture')
reject(lambda x:x.update(historical_build='1.0.0.2'))
reject(lambda x:x['current_native_base_implicits']['items'].pop(sorted(native)[0]))
reject(lambda x:x['current_base_implicit_variants']['items'].pop('base:montante:regular'))
reject(lambda x:x['current_forged_equipment'].update(build='1.0.0.2'))
reject(lambda x:x['current_forged_equipment']['items'].pop(sorted(forged)[0]))
reject(lambda x:x['items']['base:stout-crossbow:regular'].update(current_implicit=x['items']['base:loaded-belt:regular']['current_implicit']))
reject(lambda x:x['items']['base:stout-crossbow:regular'].update(current_elemental=x['items']['base:winged-spear:runeforged']['current_elemental']))
reject(lambda x:x['items']['base:winged-spear:runeforged']['current_elemental'].update(interval=[50,50]))
reject(lambda x:x['items']['base:winged-spear:runeforged']['current_elemental'].update(element='cold'))
reject(lambda x:x['items']['base:bladed-spear:regular']['historical_base']['fields'].update(required_level=52))
reject(lambda x:x['items']['base:bladed-spear:regular']['historical_base']['fields'].update(base_physical_damage=[56,30]))
reject(lambda x:x['items']['base:bladed-spear:regular'].update(variant='runeforged'))
reject(lambda x:x['historical_sources']['mods'].update(url='https://example.org'))
reject(lambda x:x['historical_sources']['mods'].update(sha256='0'*64))
reject(lambda x:x['items']['base:fine-belt:regular'].pop('historical_implicit'))
reject(lambda x:x['items']['base:loaded-belt:regular'].update(historical_implicit=x['items']['base:fine-belt:regular']['historical_implicit']))
reject(lambda x:x['items']['base:fine-belt:regular']['historical_implicit'].update(lines=['Flasks gain 0.25 charges per second']))
reject(lambda x:x['items']['base:fine-belt:regular']['historical_implicit'].update(required_level=62))
reject(lambda x:x['items']['base:fine-belt:regular'].update(variant='legacy'))
reject(lambda x:x.update(items={k:r for k,r in x['items'].items() if k not in removed_weapons}))
reject(lambda x:x['items'][blade]['historical_base'].update(name='Chieftain Sword'))
reject(lambda x:x['items'][blade]['historical_base']['fields'].update(base_physical_damage=[39,72]))
first=build({**doc,'items':{k:r for k,r in doc['items'].items() if k not in consumables|socketables|new_accessories|variants}},
            base_observations=bases)
next_=build(doc,base_observations=bases,range_observations=ranges)
assert len(next_)-len(first)==len(consumables|socketables|new_accessories|variants)
def shard_map(index):
    return {o['id']:(path,o) for path,payload in index.items() if not path.name.startswith('index')
        for o in [json.loads(payload)]}
before=shard_map(first); after=shard_map(next_)
for k,(p,r) in after.items():
    assert p.name.endswith('.'+hashlib.sha256(next_[p]).hexdigest()+'.json')
    if k in consumables:
        assert k not in before and r['range_observations']['historical_only_consumable']
    elif k in socketables:
        assert k not in before and r['range_observations']['historical_only_socketable']
    elif k in new_accessories:
        assert k not in before and r['range_observations']['historical_only_accessory']
    elif k in variants:
        assert k not in before and r['range_observations']['historical_accessory_variant']['item_id']==k
    elif k in staged:
        assert p!=before[k][0] and {k:v for k,v in r.items() if k!='range_observations'}==before[k][1]
    else:
        assert (p,r)==before[k]
print('PASS: exact version contract, no drop-as-equip, hold checks, 290 original range shards rehashed, 29 exact jewellery implicit shards and 31 archive-only consumables and 233 archive-only socketables')
