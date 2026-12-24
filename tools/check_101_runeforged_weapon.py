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
