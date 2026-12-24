import copy,hashlib,json,sys
from pathlib import Path
from item_native_101 import OBSERVED_NATIVE_101,selected_native_101
src=Path(__file__).resolve().parents[1]/'docs/poe2'
doc=json.loads((src/'data/item-catalogue-1.0.0.json').read_text())
for k,o in OBSERVED_NATIVE_101.items():
 r=doc['items'][k]
 assert selected_native_101(k,r,doc['sources'])==o
 for mutate in (lambda x:x.update(variant='legacy'),lambda x:x.update(slot='Ring'),lambda x:x.update(change_source='ggg-101-enriched-crimson' if k!='base:enriched-crimson-amulet:regular' else 'ggg-101-enriched-bloodstone')):
  bad=copy.deepcopy(r);mutate(bad)
  try:selected_native_101(k,bad,doc['sources'])
  except ValueError:pass
  else:raise AssertionError('accepted wrong native predecessor: '+k)
old,new=map(Path,sys.argv[1:])
def index(p):return {r['id']:r for r in json.loads((p/'data/item-catalogue/index.json').read_text())['items']}
def envelope(p,row):
 b=(p/row['detail']['url']).read_bytes()
 assert hashlib.sha256(b).hexdigest()==row['detail']['sha256']
 return json.loads(b)
a,b=index(old),index(new)
assert a.keys()==b.keys()
assert {k for k in a if a[k]!=b[k]}==set(OBSERVED_NATIVE_101)
for k in a:
 before,after=envelope(old,a[k]),envelope(new,b[k])
 if k in OBSERVED_NATIVE_101:
  assert after.pop('current_native_101')==OBSERVED_NATIVE_101[k]
  assert {n:v for n,v in a[k].items() if n!='detail'}=={n:v for n,v in b[k].items() if n!='detail'}
 assert before==after,k
for k in ('base:crimson-amulet:regular','base:bloodstone-amulet:regular','base:exquisite-vest:regular'):
 assert 'current_native_101' not in envelope(new,b[k]),k
for dir_,n in [('data/gem-profile-assets',380),('data/client-numerics',48)]:
 def inventory(p):return {x.relative_to(p):hashlib.sha256(x.read_bytes()).hexdigest() for x in p.rglob('*') if x.is_file()}
 assert inventory(old/dir_)==inventory(new/dir_) and len(inventory(new/dir_))==n
print('PASS exact three 1.0.1 observations; no identity, prior field/source or 428 immutable asset change; 9 rejected variant/scope mutations')
