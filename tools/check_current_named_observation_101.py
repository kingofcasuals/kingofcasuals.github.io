"""Compare exact current named observations against the immediate predecessor artifact."""
import copy,hashlib,json,sys
from pathlib import Path
from item_named_observation_101 import OBSERVED_NAMED_101,selected_named_observation_101,DROP_ANCHORS
old,new=map(Path,sys.argv[1:])
def index(p):return {r['id']:r for r in json.loads((p/'data/item-catalogue/index.json').read_text())['items']}
def envelope(p,row):
 b=(p/row['detail']['url']).read_bytes()
 assert hashlib.sha256(b).hexdigest()==row['detail']['sha256']
 return json.loads(b)
a,b=index(old),index(new)
assert a.keys()==b.keys()
assert {k for k in a if a[k]!=b[k]}==set(OBSERVED_NAMED_101)
for k in a:
 prior,after=envelope(old,a[k]),envelope(new,b[k])
 if k in OBSERVED_NAMED_101:
  assert after.pop('current_named_observation_101')==OBSERVED_NAMED_101[k]
  assert {x:v for x,v in a[k].items() if x!='detail'}=={x:v for x,v in b[k].items() if x!='detail'}
  r,s,d=after['record'],after['sources'],after.get('patch_delta_101')
  assert selected_named_observation_101(k,r,s,d)==OBSERVED_NAMED_101[k]
  for field,value in [('variant','runemastered'),('name','Other'),('slot','Ring'),('aliases',['Other']),('item_card_reference','https://example.com')]:
   bad=copy.deepcopy(r);bad[field]=value
   try:selected_named_observation_101(k,bad,s,d)
   except ValueError:pass
   else:raise AssertionError('Accepted invalid named predecessor '+k+': '+field)
  if k in DROP_ANCHORS:
   bad=copy.deepcopy(d);bad['notes'][0]['anchor']='Wrong'
   try:selected_named_observation_101(k,r,s,bad)
   except ValueError:pass
   else:raise AssertionError('Accepted wrong source anchor '+k)
   prior['patch_delta_101']['notes'][0]['text']='Can now drop in 1.0.1. Exact drop location is unconfirmed.'
  else:
   bad=copy.deepcopy(s);bad[r['change_source']]['passage']='Wrong'
   try:selected_named_observation_101(k,r,bad,d)
   except ValueError:pass
   else:raise AssertionError('Accepted wrong official singleton '+k)
 assert prior==after,k
for dir_,n in [('data/gem-profile-assets',380),('data/client-numerics',48)]:
 def inventory(p):return {x.relative_to(p):hashlib.sha256(x.read_bytes()).hexdigest() for x in p.rglob('*') if x.is_file()}
 assert inventory(old/dir_)==inventory(new/dir_) and len(inventory(new/dir_))==n
print('PASS four exact named observations, 24 rejected mutations, exact unchanged unrelated item fields and 428 immutable numerical assets')
