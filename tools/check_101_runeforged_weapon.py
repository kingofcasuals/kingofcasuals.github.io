"""Exact current 1.0.1 named Runeforged base and ingredient observation guard."""
import copy, json, sys, hashlib
from pathlib import Path
from item_patch_101 import load_patch_101, compile_patch_101, OBSERVED_RUNEFORGED_WEAPON_101
from build_item_catalogue import compile_canonical_slot_confirmations, index_search_slots, load_canonical_slot_confirmations
source=Path(__file__).resolve().parents[1]/'docs/poe2'
doc=json.loads((source/'data/item-catalogue-1.0.0.json').read_text())
packages=load_patch_101(source)
confirmed=compile_canonical_slot_confirmations(doc,index_search_slots(doc),load_canonical_slot_confirmations(source))
compiled=compile_patch_101(doc,packages,confirmed)
# Exact ordinary player-facing 1.0.1 copy, with prior source/variant/summary retained.
ordinary=packages['ordinary']['items']
copy_groups=[(['aromatic-sceptre', 'chronal-sceptre', 'clasped-sceptre', 'devotional-sceptre', 'devouring-sceptre', 'hallowed-sceptre', 'lupine-sceptre', 'ochre-sceptre', 'omen-sceptre', 'rattling-sceptre', 'shrine-sceptre', 'stoic-sceptre', 'wrath-sceptre'], 'Sceptre', 'Crafting mods only, not built-in skills or Spirit.', 'Enabled two Puppet Master mods', 'Two new Puppet Master modifiers can roll on Sceptres. Roll values aren’t listed.', 'Sceptre crafting: two Puppet Master modifiers added.'), (['clandestine-jacket', 'colosseum-plate', 'gilded-vestments', 'imperial-robe', 'lamellar-mail', 'strider-vest'], 'Body armour', 'Older stats below. Check the requirement on your item.', 'Lowered the attribute requirements of level 54 Body Armours', 'About 8% lower attribute requirements on level 54 body armour; exact new values weren’t listed.', 'Level 54 body armour: roughly 8% lower attribute requirements.'), (['heavy-trap', 'lead-trap'], 'Trap', 'Earlier data (1.0.0.2): 4 seconds to rearm. This fix changes detonation, not initial arming or rearm time.', 'Traps that have rearmed now always explode immediately when triggered', 'Once triggered again, a rearmed trap explodes immediately. Izaro’s Prototype rearm is excluded.', 'Rearmed traps now detonate immediately when triggered.'), (['masterwork-trap', 'refined-trap'], 'Trap', 'This base adds one active trap, not an extra stored use. Other limit modifiers still apply.', 'The base limit for active traps is now 7', 'Default active trap limit rises from 5 to 7.', 'Default active trap limit rises from 5 to 7.')]
copy_ids=set()
for slugs,slot,scope,anchor,note,summary in copy_groups:
 for slug in slugs:
  key='base:'+slug+':regular'
  assert key not in copy_ids
  copy_ids.add(key)
  row=ordinary[key]
  assert (row['kind'],row['slot'],row['variant'],row['scope'],row['summary'])==('base',slot,'regular',scope,summary)
  assert row['notes'][0]=={'anchor':anchor,'text':note}
  assert compiled[key]=={'version':'1.0.1','source':'https://pathofexile2.com/community/post/24252',**row}
  if slot=='Sceptre':
   assert row['notes'][1:]==[{'anchor':'Sceptres with the','text':'Fixed a Reforging bug for Sceptres that have the Bloodmarked by Komaki Forgemark.'}]
  else:assert len(row['notes'])==1
assert len(copy_ids)==23
for key in ('base:clockwork-trap:regular','base:mechanised-trap:regular'):
 assert key not in ordinary
assert len(ordinary)==63
assert len(OBSERVED_RUNEFORGED_WEAPON_101)==8
rejected=0
for key,obs in OBSERVED_RUNEFORGED_WEAPON_101.items():
 assert compiled[key]['observed_runeforged_weapon']==obs
 for path,value in [
  (('build',),'1.0.0c'),(('variant',),'regular'),(('source',),'https://example.com/'),
  (('source_name',),'wrong alias'),(('unique_id',),0),(('craft_id',),0),
  (('plain_base_id',),obs['base_id']),(('base_id',),obs['plain_base_id']),
  (('weapon','damage_max'),0),(('ingredients',0,'qty'),0),
  (('ingredients',1,'qty'),True),(('ingredients',1,'id'),0),
  (('ingredients',1,'source'),'https://example.com/'),(('source_sha256',),'0'*64)]:
  bad=copy.deepcopy(packages);target=bad['named']['items'][key]['observed_runeforged_weapon']
  for part in path[:-1]:target=target[part]
  target[path[-1]]=value
  try:compile_patch_101(doc,bad,confirmed)
  except ValueError:rejected+=1
  else:raise AssertionError((key,path))
for key in ('base:shortsword:regular','base:glass-shank:regular','base:piercing-crossbow:regular','base:long-quarterstaff:runeforged','unique:shiversting:regular'):
 assert key in doc['items'],key
 assert 'observed_runeforged_weapon' not in compiled.get(key,{})
assert rejected==112
if len(sys.argv)==3:
 old,new=map(Path,sys.argv[1:])
 def index(path):return {r['id']:r for r in json.loads((path/'data/item-catalogue/index.json').read_text())['items']}
 a,b=index(old),index(new)
 assert a.keys()==b.keys()
 assert {k for k in a if a[k]!=b[k]}==set(OBSERVED_RUNEFORGED_WEAPON_101)
 for k in a:
  prior=(old/a[k]['detail']['url']).read_bytes();now=(new/b[k]['detail']['url']).read_bytes()
  if k not in OBSERVED_RUNEFORGED_WEAPON_101:assert prior==now,k;continue
  assert hashlib.sha256(now).hexdigest()==b[k]['detail']['sha256']
  x,y=json.loads(prior),json.loads(now)
  assert y['patch_delta_101'].pop('observed_runeforged_weapon')==OBSERVED_RUNEFORGED_WEAPON_101[k]
  for note in x['patch_delta_101']['notes']:
   if note['anchor']=='Added Verisium Upgrades to the following Unique Weapons:' and 'recipe and upgraded stats aren’t known yet.' in note['text']:
    note['text']='GGG added a Verisium upgrade for this weapon.'
  assert x==y,k
  assert {n:v for n,v in a[k].items() if n!='detail'}=={n:v for n,v in b[k].items() if n!='detail'}
print('PASS eight exact named Runeforged 1.0.1 base and recipe observations, 112 fail-closed controls; no ordinary or forged transfer')
