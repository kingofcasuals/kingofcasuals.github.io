"""Exact three 1.0.1 utility observations; run with prior and new site directories."""
import copy,hashlib,json,sys
from pathlib import Path
from item_utility_101 import OBSERVED_UTILITY_101, selected_utility_101
src=Path(__file__).resolve().parents[1]/'docs/poe2/data'
doc=json.loads((src/'item-catalogue-1.0.0.json').read_text())
assert len(OBSERVED_UTILITY_101)==3
for k,o in OBSERVED_UTILITY_101.items():
 r=doc['items'][k];sid=o['official_source']
 assert selected_utility_101(k,r,doc['sources'])==o
 for mutation in ({'variant':'legacy'},{'slot':'Belt'},{'change_source':None},{'historical_socketable_only':True}):
  bad={**r,**mutation}
  try:selected_utility_101(k,bad,doc['sources'])
  except ValueError:pass
  else:raise AssertionError('accepted wrong current utility identity: '+k)
 for mutation in ({'version':'1.0.0'},{'item_keys':[k,'socketable:primate-idol:regular']}):
  bad=copy.deepcopy(doc['sources']);bad[sid].update(mutation)
  try:selected_utility_101(k,r,bad)
  except ValueError:pass
  else:raise AssertionError('accepted wrong official utility source: '+k)
old,new=map(Path,sys.argv[1:])
def index(p):return {x['id']:x for x in json.loads((p/'data/item-catalogue/index.json').read_text())['items']}
def envelope(p,row):
 b=(p/row['detail']['url']).read_bytes();assert hashlib.sha256(b).hexdigest()==row['detail']['sha256'];return json.loads(b)
a,b=index(old),index(new);assert a.keys()==b.keys()
assert {k for k in a if a[k]!=b[k]}==set(OBSERVED_UTILITY_101)
for k in a:
 before,after=envelope(old,a[k]),envelope(new,b[k])
 if k in OBSERVED_UTILITY_101:
  assert after.pop('current_utility_101')==OBSERVED_UTILITY_101[k]
  assert {n:v for n,v in a[k].items() if n!='detail'}=={n:v for n,v in b[k].items() if n!='detail'}
 assert before==after,k
for folder,n in [('data/gem-profile-assets',380),('data/client-numerics',48)]:
 def inventory(p):return {x.relative_to(p):hashlib.sha256(x.read_bytes()).hexdigest() for x in p.rglob('*') if x.is_file()}
 assert inventory(old/folder)==inventory(new/folder) and len(inventory(new/folder))==n
print('PASS exact 3 utility observations, 18 failed closed controls; no previous identity, stats, art, source or 428 immutable asset changes')
