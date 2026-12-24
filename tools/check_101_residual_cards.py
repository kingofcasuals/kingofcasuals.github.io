import copy,json,hashlib,sys
from pathlib import Path
from build_item_catalogue import validate,RESIDUAL_101_ITEMS,RESIDUAL_101_SOURCES
source=Path(__file__).resolve().parents[1]/'docs/poe2'
doc=json.loads((source/'data/item-catalogue-1.0.0.json').read_text())
validate(doc)
for mutate in (
 lambda d:d['sources']['ggg-101-exquisite-vest-evasion'].update(version='1.0.0'),
 lambda d:d['items']['base:exquisite-vest:runeforged']['fields']['evasion'].update(value=341),
 lambda d:d['items']['base:enriched-crimson-amulet:regular']['fields'].update(required_level={'status':'official','source':'ggg-101-enriched-crimson','value':50}),
 lambda d:d['items']['base:exquisite-vest:runeforged'].update(variant='regular'),
 lambda d:d['sources']['ggg-101-bat-idol'].update(item_keys=['socketable:primate-idol:regular'])
):
 bad=copy.deepcopy(doc);mutate(bad)
 try: validate(bad)
 except ValueError: pass
 else: raise AssertionError('Wrong residual source/field/variant accepted')
old,new=map(Path,sys.argv[1:])
def rows(p):return {x['id']:x for x in json.loads((p/'data/item-catalogue/index.json').read_text())['items']}
a,b=rows(old),rows(new)
added=set(RESIDUAL_101_ITEMS)
assert set(b)-set(a)==added and not set(a)-set(b)
tabletids={f'base:{x}-tablet:regular' for x in ('abyss','breach','delirium','expedition','irradiated','overseer','ritual','temple')}
trapids={f"base:{x}-trap:regular" for x in ("lead","heavy","refined","masterwork")}
assert {k for k in a if a[k]!=b[k]}==tabletids|trapids
def envelope(p,x):
 raw=(p/x['detail']['url']).read_bytes()
 assert hashlib.sha256(raw).hexdigest()==x['detail']['sha256']
 return json.loads(raw)
for k in a:
 before,after=envelope(old,a[k]),envelope(new,b[k])
 if k in tabletids|trapids:
  assert b[k]['patch101'] and not a[k].get('patch101')
  summary=after.pop('patch_delta_101')['summary']
  if k in tabletids: assert summary=='Reductions to Tablet explicit-modifier effect now round up.'
  elif k in ('base:lead-trap:regular','base:heavy-trap:regular'): assert summary=='Rearmed traps now detonate immediately when triggered.'
  else: assert summary=='Default active trap limit rises from 5 to 7.'
 assert before==after,k
for k in added:
 row=b[k]; e=envelope(new,row);r=e['record']
 assert r==RESIDUAL_101_ITEMS[k] and row['item_coverage']=='partial' and not row.get('thumbnail')
 assert e['sources'][r['change_source']]==RESIDUAL_101_SOURCES[r['change_source']]
 if k=='base:exquisite-vest:runeforged':
  assert row['patch101'] and e['patch_delta_101']['summary'].startswith('340 Evasion (was 187)')
 else:
  assert not row.get('patch101') and set(r['fields'])=={'documented_update'}
for k in ('base:exquisite-vest:regular','base:crimson-amulet:regular','base:bloodstone-amulet:regular'):
 assert not any(s.startswith('ggg-101-') for s in envelope(new,b[k])['sources'])
for folder,n in [('data/gem-profile-assets',380),('data/client-numerics',48)]:
 def inventory(path):return {x.relative_to(path):hashlib.sha256(x.read_bytes()).hexdigest() for x in path.rglob('*') if x.is_file()}
 assert inventory(old/folder)==inventory(new/folder) and len(inventory(new/folder))==n
ledger=json.loads((source/'ledger.json').read_text())
entry=next(x for x in ledger['entries'] if x['id']=='p101-mech-runeforging-granted-skills')
assert (entry['entity'],entry['ver'],entry['cat'],entry['delta'])==('Runeforging item-granted skills','1.0.1','Monsters & QoL','Runeforging now keeps skills granted by an item modifier')
assert next(x for x in ledger['entries'] if x['id']=='p100-rev1211-runeforging-item-skill-modifiers')['ver']=='1.0.0'
print('PASS 6 added exact identities, 8 unchanged tablet and 4 unchanged trap baselines, 5 fail-closed controls, separate Runeforging patch and 428 immutable assets')
