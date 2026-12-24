"""Verify exact source-bound 1.0.1 Runemastered base observations."""
import copy,json,sys,hashlib
from pathlib import Path
from item_patch_101 import load_patch_101,compile_patch_101,OBSERVED_UPGRADE_BASE_101
from build_item_catalogue import compile_canonical_slot_confirmations,index_search_slots,load_canonical_slot_confirmations
source=Path(__file__).resolve().parents[1]/'docs/poe2'
doc=json.loads((source/'data/item-catalogue-1.0.0.json').read_text())
packages=load_patch_101(source)
confirmed=compile_canonical_slot_confirmations(doc,index_search_slots(doc),load_canonical_slot_confirmations(source))
compiled=compile_patch_101(doc,packages,confirmed)
for key,obs in OBSERVED_UPGRADE_BASE_101.items():
 assert compiled[key]['observed_upgrade_base']==obs
 for field,value in [('build','1.0.0c'),('variant','regular'),('base_id',obs['plain_base_id']),('source','https://example.com/'),('defences',{'armour':1,'evasion':2,'runic_ward':3})]:
  bad=copy.deepcopy(packages);bad['named']['items'][key]['observed_upgrade_base'][field]=value
  try:compile_patch_101(doc,bad,confirmed)
  except ValueError:pass
  else:raise AssertionError((key,field))
old,new=map(Path,sys.argv[1:])
def index(path):return {r['id']:r for r in json.loads((path/'data/item-catalogue/index.json').read_text())['items']}
a,b=index(old),index(new)
assert a.keys()==b.keys()
assert {k for k in a if a[k]!=b[k]}==set(OBSERVED_UPGRADE_BASE_101)
for k in a:
 prior=(old/a[k]['detail']['url']).read_bytes(); now=(new/b[k]['detail']['url']).read_bytes()
 if k not in OBSERVED_UPGRADE_BASE_101:assert prior==now,k;continue
 assert hashlib.sha256(now).hexdigest()==b[k]['detail']['sha256']
 x,y=json.loads(prior),json.loads(now)
 assert y['patch_delta_101'].pop('observed_upgrade_base')==OBSERVED_UPGRADE_BASE_101[k]
 assert x==y,k
 assert {n:v for n,v in a[k].items() if n!='detail'}=={n:v for n,v in b[k].items() if n!='detail'}
print('PASS 2 exact Runemastered 1.0.1 base observations, 10 reject controls, no old/ordinary/artwork transfer')
