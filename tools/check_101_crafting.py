"""Exact 6 current crafting observations; compare previous and new built sites."""
import copy,hashlib,json,sys
from pathlib import Path
from item_crafting_101 import OBSERVED_CRAFTING_101,selected_crafting_101
src=Path(__file__).resolve().parents[1]/'docs/poe2/data'
doc=json.loads((src/'item-catalogue-1.0.0.json').read_text())
assert len(OBSERVED_CRAFTING_101)==6
for k,o in OBSERVED_CRAFTING_101.items():
 r=doc['items'][k];sid=r['change_source']
 assert selected_crafting_101(k,r,doc['sources'])==o
 for mutation in ({'variant':'legacy'},{'slot':'Idol'},{'change_source':None},{'historical_socketable_only':True}):
  try:selected_crafting_101(k,{**r,**mutation},doc['sources'])
  except ValueError:pass
  else:raise AssertionError('accepted wrong crafting predecessor: '+k)
 for mutation in ({'version':'1.0.1'},{'item_keys':[k,'crafting:celestial-alloy:regular']}):
  bad=copy.deepcopy(doc['sources']);bad[sid].update(mutation)
  try:selected_crafting_101(k,r,bad)
  except ValueError:pass
  else:raise AssertionError('accepted wrong official source: '+k)
old,new=map(Path,sys.argv[1:])
def ix(p):return {x['id']:x for x in json.loads((p/'data/item-catalogue/index.json').read_text())['items']}
def env(p,row):
 b=(p/row['detail']['url']).read_bytes();assert hashlib.sha256(b).hexdigest()==row['detail']['sha256'];return json.loads(b)
a,b=ix(old),ix(new);assert a.keys()==b.keys()
assert {k for k in a if a[k]!=b[k]}==set(OBSERVED_CRAFTING_101)
for k in a:
 before,after=env(old,a[k]),env(new,b[k])
 if k in OBSERVED_CRAFTING_101:
  assert after.pop('current_crafting_101')==OBSERVED_CRAFTING_101[k]
  assert {n:v for n,v in a[k].items() if n!='detail'}=={n:v for n,v in b[k].items() if n!='detail'}
 assert before==after,k
for folder,n in [('data/gem-profile-assets',380),('data/client-numerics',48)]:
 def inventory(p):return {x.relative_to(p):hashlib.sha256(x.read_bytes()).hexdigest() for x in p.rglob('*') if x.is_file()}
 assert inventory(old/folder)==inventory(new/folder) and len(inventory(new/folder))==n
print('PASS exactly six crafting observations; 36 reject controls; old fields, sources, art, 428 immutable assets unchanged')
