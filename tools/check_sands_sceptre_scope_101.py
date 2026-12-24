"""Compare the two exact source-scope corrections with their immediate predecessor artifact."""
import copy,hashlib,json,sys
from pathlib import Path
from item_same_name_sceptre_101 import SANDS_ID,SANDS_SCEPTRE_101,same_name_sceptre_101
ZERPHI='unique:zerphi-s-serape:regular'
old,new=map(Path,sys.argv[1:])
def index(p):return {r['id']:r for r in json.loads((p/'data/item-catalogue/index.json').read_text())['items']}
def envelope(p,row):
 b=(p/row['detail']['url']).read_bytes()
 assert hashlib.sha256(b).hexdigest()==row['detail']['sha256']
 return json.loads(b)
a,b=index(old),index(new)
assert a.keys()==b.keys()
assert {k for k in a if a[k]!=b[k]}=={SANDS_ID,ZERPHI}
for k in a:
 prior,after=envelope(old,a[k]),envelope(new,b[k])
 oldrow={x:v for x,v in a[k].items() if x!='detail'}
 newrow={x:v for x,v in b[k].items() if x!='detail'}
 if k==SANDS_ID:
  assert after.pop('current_sands_sceptre_reference')==SANDS_SCEPTRE_101
  assert prior.pop('unique_art')['image'].endswith('/Scepters/Uniques/TheSandsOfTime.webp')
  assert oldrow.pop('thumbnail')['image'].endswith('/TheSandsOfTime.webp')
  prior['record']['fields']=after['record']['fields']
  current=envelope(new,b[k])
  assert same_name_sceptre_101(k,current)==SANDS_SCEPTRE_101
  for field,value in [('variant','runeforged'),('slot','Sceptre'),('name','Sands of Silk'),('aliases',['Sands of Silk'])]:
   bad=copy.deepcopy(current);bad['record'][field]=value
   try:same_name_sceptre_101(k,bad)
   except ValueError:pass
   else:raise AssertionError('Accepted wrong identity '+field)
  bad=copy.deepcopy(current);bad['unique_art']={'image':'unverified'}
  try:same_name_sceptre_101(k,bad)
  except ValueError:pass
  else:raise AssertionError('Accepted unverified armour art')
 elif k==ZERPHI:
  field=after['record']['fields'].pop('existing_copy_policy')
  assert field=={'status':'official','value':'Existing copies are unaffected by the 1.0 rework.','source':'ggg-100-unique-quantified-zerphi-s-serape'}
  sid=field['source']
  assert after['sources'][sid]['passage']==prior['sources'][sid]['passage']+' Existing copies are unaffected by the rework.'
  after['sources'][sid]['passage']=prior['sources'][sid]['passage']
 assert oldrow==newrow,k
 assert prior==after,k
for d,n in [('data/gem-profile-assets',380),('data/client-numerics',48)]:
 def inv(p):return {x.relative_to(p):hashlib.sha256(x.read_bytes()).hexdigest() for x in p.rglob('*') if x.is_file()}
 assert inv(old/d)==inv(new/d) and len(inv(new/d))==n
print('PASS exact two changes, no slot transfer, no remaining Sands armour thumbnail, unchanged unrelated detail and numeric assets')
