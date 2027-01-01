"""Exact derived current-only numeric gem assets; never raw source or historical aliases."""
from collections import Counter
import hashlib
import json
import math
import re

from steam_gems import load_steam_gems
from client_numeric_assets import steam_records

VERSION = '1.0.1.2.3'
COMMIT = '2f27d8a1646f35eb5160a4469fecce9e4214fd35'
DIRECTORY = 'data/current-gems'
MANIFEST_SHA = '0cbee73e4249bd2d7510505000bdf31f2021248f7629217383e1dc5e8662edf3'
MANIFEST_BYTES = 102446
MANIFEST_NAME = f'manifest.{MANIFEST_SHA}.json'
BINDING_SHA = '5d673b9700ca598aabdbb8adb1da797584d50919c3d06998672938869ae76c88'
BINDING_BYTES = 80321
BINDING_NAME = 'bindings.json'
SOURCE = {'repository':'repoe-fork/poe2','commit':COMMIT,'version':VERSION,'exported_version':VERSION,
          'files':{'skills.json':{'bytes':37002721,'sha256':'241f31502ad6dafe0ad89af1466228b24402d18e359e5dbbbcd2b9d62ecd3024','git_blob':'e96725e7466afb645f40d1eb4d4871f863585cc5'},
                   'skill_gems.json':{'bytes':1760924,'sha256':'7b4cc439dc5a1fe19165ce18343fbd349bca0fdab1734f264adb3c7d59b1da23','git_blob':'b60c47207689f7e2c6ffa1ef618bf5c92b7a0247'}}}
SHARDS = {
  "0.4fbb1cac3757a63f2d803efed6040258cf00dc264b4fe97babfee2f667a3ef4f.json": [
    23047,
    "4fbb1cac3757a63f2d803efed6040258cf00dc264b4fe97babfee2f667a3ef4f"
  ],
  "1.4948d40b46934407f8ce7e1b2739bed8a4030007d90d1ad985c43214e1122d4d.json": [
    29825,
    "4948d40b46934407f8ce7e1b2739bed8a4030007d90d1ad985c43214e1122d4d"
  ],
  "2.59561e0828bc3695d449cd63d94f3c404ef7adc7d85d6e46ad6d4b134f3722f7.json": [
    25442,
    "59561e0828bc3695d449cd63d94f3c404ef7adc7d85d6e46ad6d4b134f3722f7"
  ],
  "3.e75a15424a5bc1ae16b21636720a661a5165b74cfdd7ae3399c81046ae4067dc.json": [
    22411,
    "e75a15424a5bc1ae16b21636720a661a5165b74cfdd7ae3399c81046ae4067dc"
  ],
  "4.9e0092ed5ba1847ed3f2c5845d66bae9cd1c1434905d0aba74f1975a366f81f0.json": [
    32546,
    "9e0092ed5ba1847ed3f2c5845d66bae9cd1c1434905d0aba74f1975a366f81f0"
  ],
  "5.a84e69b068ed137f45d22757d60b0d467121bf6139f64a1a8fa87695a9598406.json": [
    28729,
    "a84e69b068ed137f45d22757d60b0d467121bf6139f64a1a8fa87695a9598406"
  ],
  "6.00ae01938b6fb7eb04c703b27823298bb34a7918c49769f27f2eb64828f12123.json": [
    19404,
    "00ae01938b6fb7eb04c703b27823298bb34a7918c49769f27f2eb64828f12123"
  ],
  "7.92df17a25dff58cac203d1b01f07dfb879207ac682a6dbe1a6807ae928e37ff2.json": [
    26520,
    "92df17a25dff58cac203d1b01f07dfb879207ac682a6dbe1a6807ae928e37ff2"
  ],
  "8.46371085f28fd67f4f6f1fd534c2f8d6b121d080b0ce5d69438f3a2d15440e60.json": [
    28479,
    "46371085f28fd67f4f6f1fd534c2f8d6b121d080b0ce5d69438f3a2d15440e60"
  ],
  "9.9db93e9b7c8dc169a5548c344d2a5b747f2c4fbfa237a4cf1a84de61f20af913.json": [
    30929,
    "9db93e9b7c8dc169a5548c344d2a5b747f2c4fbfa237a4cf1a84de61f20af913"
  ],
  "a.2358bd97d35a303335a6d97b427136551cf908a87dab96a1704b0533c6d3a8a4.json": [
    18636,
    "2358bd97d35a303335a6d97b427136551cf908a87dab96a1704b0533c6d3a8a4"
  ],
  "b.bba6678b634996ca58fed2fc369220c2f92121678a4d34e1aa0433307b466338.json": [
    25280,
    "bba6678b634996ca58fed2fc369220c2f92121678a4d34e1aa0433307b466338"
  ],
  "c.a8cef35434580991cfd467b979b91ee634bcf6c865c17e73a4f9148784a95498.json": [
    22361,
    "a8cef35434580991cfd467b979b91ee634bcf6c865c17e73a4f9148784a95498"
  ],
  "d.8ae14308e77ff962ec55717a3a4cbdf2c25f7d522fa59865bd78cd6cc2130984.json": [
    20231,
    "8ae14308e77ff962ec55717a3a4cbdf2c25f7d522fa59865bd78cd6cc2130984"
  ],
  "e.48586981ec94658244da816c53c2d221add44cfd215189f48479de626fc6cdfa.json": [
    25802,
    "48586981ec94658244da816c53c2d221add44cfd215189f48479de626fc6cdfa"
  ],
  "f.3008915bec4ff196d20564e654564b82fc64251f0aeed13a6e63c776dd50205f.json": [
    20113,
    "3008915bec4ff196d20564e654564b82fc64251f0aeed13a6e63c776dd50205f"
  ]
}
PUBLIC_PINS = {f'{DIRECTORY}/{name}':pin for name,pin in SHARDS.items()}
PUBLIC_PINS[f'{DIRECTORY}/{MANIFEST_NAME}'] = [MANIFEST_BYTES, MANIFEST_SHA]
SOURCE_NAMES = set(SHARDS) | {'manifest.json', BINDING_NAME}
MANIFEST_EMPTY = 'const GUIDE_CURRENT_GEM_MANIFEST_ASSET={};'
BINDINGS_EMPTY = 'const GUIDE_CURRENT_GEM_BINDINGS={};'
MANIFEST_DECL = re.compile(r'^const GUIDE_CURRENT_GEM_MANIFEST_ASSET=(\{.*\});$', re.M)
BINDINGS_DECL = re.compile(r'^const GUIDE_CURRENT_GEM_BINDINGS=(\{.*\});$', re.M)
ASSET = re.compile(r'data/current-gems/(?:manifest|[a-f0-9])\.([a-f0-9]{64})\.json')
ID = re.compile(r'rg101-[a-f0-9]{24}')
METADATA = re.compile(r'Metadata/Items/Gems?/(?:SkillGem|SupportGem)[A-Za-z0-9_]+')
GRANT = re.compile(r'[A-Za-z0-9_]+')
KINDS = {'active','spirit','support'}
LABELS = {'Projectile','Beam','Strike','Impact','Explosion','Shot','Arrow','Shockwave','Pulse','Hit'}
FIELDS = {'mana_cost':'Mana','life_cost':'Life','spirit_reservation':'Spirit',
          'support_cost_multiplier':'percent','attack_damage_multiplier':'percent',
          'base_lightning_damage_min':'Lightning damage','base_lightning_damage_max':'Lightning damage'}
HOLDS = {'additional-grant-not-projected','ambiguous-primary-grant','conditional-or-hidden-component-held',
         'galvanic-damage-conflict','no-projected-numeric-field','null-resource-field-held',
         'support-other-resource-held','unsupported-resource-unit','nonordinary-damage-held'}
COLUMNS = ['rg101','metadata','name','kind','primary_grant','has_numbers']
ARC = 'Metadata/Items/Gems/SkillGemArc'
GALVANIC = 'Metadata/Items/Gem/SkillGemShockburstRounds'
def require(ok, msg):
    if not ok: raise ValueError(msg)
def sha(data): return hashlib.sha256(data).hexdigest()
def canonical(obj): return (json.dumps(obj,sort_keys=True,separators=(',',':'),ensure_ascii=False,allow_nan=False)+'\n').encode()
def unique(pairs):
    result={}
    for k,v in pairs:
        require(k not in result,'Duplicate current gem JSON key')
        result[k]=v
    return result
def decode(data):
    obj=json.loads(data,object_pairs_hook=unique,parse_constant=lambda x:require(False,'Nonfinite current gem'))
    require(canonical(obj)==data,'Noncanonical current gem file')
    return obj
def shape(obj,keys):
    return type(obj) is dict and set(obj)==set(keys)
def number(v):
    return type(v) in (int,float) and math.isfinite(v) and 0<=v<=10**9
def bounded_text(v):
    return type(v) is str and 0<len(v.strip())<=200 and all(ord(c)>=32 for c in v)
def key(metadata): return 'rg101-'+sha(metadata.encode())[:24]
def bucket(rid): return sha(rid.encode())[0]
def check_pin(data,pin,limit):
    require(type(data) is bytes and len(data)==pin[0] and len(data)<=limit and sha(data)==pin[1],'Current gem exact byte/digest pin mismatch')
def read_exact(root,rel,pin,limit):
    path=root/rel
    require(path.is_file() and not path.is_symlink() and not path.parent.is_symlink(),'Missing or linked current gem file')
    require(path.stat().st_size==pin[0],'Current gem size mismatch')
    data=path.read_bytes();check_pin(data,pin,limit)
    return data
def validate_record(rid,r):
    require(shape(r,('id','metadata','name','kind','uncut_level','grants','primary_grant','fields','holds')) and
            ID.fullmatch(rid) and rid==r['id'] and METADATA.fullmatch(r['metadata']) and rid==key(r['metadata']) and
            bounded_text(r['name']) and r['name']!='Coming Soon' and r['kind'] in KINDS and
            type(r['uncut_level']) is int and 1<=r['uncut_level']<=20,'Current gem record identity')
    grants=r['grants']
    require(type(grants) is list and 1<=len(grants)<=8 and all(shape(g,('id','kind')) and GRANT.fullmatch(g['id']) and g['kind'] in ('active','support') for g in grants),'Current gem exact grant shape')
    gm={g['id']:g['kind'] for g in grants}
    require(len(gm)==len(grants),'Duplicate current gem grant')
    primary=r['primary_grant']
    require(primary is None or gm.get(primary)==('support' if r['kind']=='support' else 'active'),'Current gem primary identity')
    holds=r['holds'];fields=r['fields']
    require(type(holds) is list and holds==sorted(set(holds)) and set(holds)<=HOLDS and
            ('ambiguous-primary-grant' in holds)==(primary is None) and
            ('additional-grant-not-projected' in holds)==(len(grants)>1) and
            type(fields) is list and len(fields)<=10 and ('no-projected-numeric-field' in holds)==(not fields) and
            (primary is not None or not fields),'Current gem held scope')
    seen=set()
    for f in fields:
        require(type(f) is dict and f.get('field') in FIELDS and f['unit']==FIELDS[f['field']] and f.get('grant')==primary,'Current gem field unit or grant')
        field=f['field'];scope=f['scope'];component=field in ('attack_damage_multiplier','base_lightning_damage_min','base_lightning_damage_max')
        require(scope in (('statset-static','statset-level') if component else ('grant-static','grant-level')),'Current gem explicit scope')
        level=scope.endswith('-level')
        require(set(f)=={'grant','field','unit','scope', 'levels' if level else 'fixed'}|({'component','component_label'} if component else set()),'Current gem exact field shape')
        if component:
            require(r['kind']!='support' and f['component']==primary and (f['component_label'] is None or f['component_label'] in LABELS),'Conditional gem component')
        if field.startswith('base_lightning_damage'):
            require(r['metadata']==ARC and primary=='ArcPlayer' and scope=='statset-level' and f['component_label'] is None,'Arc-only exact base')
        require((field=='support_cost_multiplier')==(r['kind']=='support') and not(field=='attack_damage_multiplier' and r['metadata']==GALVANIC),'Current gem field family/conflict')
        signature=(field,scope)
        require(signature not in seen,'Duplicate current gem field');seen.add(signature)
        if level:
            rows=f['levels']
            require(type(rows) is list and 1<=len(rows)<=20 and all(type(x) is list and len(x)==2 and type(x[0]) is int and 1<=x[0]<=20 and number(x[1]) for x in rows) and all(x[0]<y[0] for x,y in zip(rows,rows[1:])),'Current gem explicit level sequence')
        else: require(number(f['fixed']),'Current gem fixed field')
    if r['metadata']==ARC:
        pair={f['field']:f['levels'] for f in fields if f['field'].startswith('base_lightning_damage_')}
        require(set(pair)=={'base_lightning_damage_min','base_lightning_damage_max'} and len(pair['base_lightning_damage_min'])==20 and len(pair['base_lightning_damage_max'])==20 and all(a[0]==b[0] and a[1]<=b[1] for a,b in zip(pair['base_lightning_damage_min'],pair['base_lightning_damage_max'])),'Arc paired range')

def validate_bundle(payloads):
    require(set(payloads)==set(PUBLIC_PINS),'Exact current gem public inventory')
    for name,pin in PUBLIC_PINS.items():check_pin(payloads[name],pin,128*1024 if name.endswith(MANIFEST_NAME) else 48*1024)
    m=decode(payloads[f'{DIRECTORY}/{MANIFEST_NAME}'])
    require(shape(m,('schema','source','version','ordinary_engraving_candidates','roster','groups','limits')) and type(m['schema']) is int and m['schema']==1 and m['version']==VERSION and m['source']==SOURCE and m['ordinary_engraving_candidates'] is True and set(m['groups'])==set('0123456789abcdef'),'Current gem manifest identity')
    require(type(m['limits']) is list and len(m['limits'])==5 and all(bounded_text(x) for x in m['limits']),'Current gem scope limits')
    records={}
    for b,ref in m['groups'].items():
        require(shape(ref,('sha256','bytes','count')) and type(ref['count']) is int and ref['count']>0 and type(ref['bytes']) is int,'Current gem bucket metadata')
        path=f'{DIRECTORY}/{b}.{ref["sha256"]}.json'
        require(path in payloads and [ref['bytes'],ref['sha256']]==PUBLIC_PINS[path],'Current gem manifest shard pin')
        d=decode(payloads[path])
        require(shape(d,('schema','version','bucket','records')) and type(d['schema']) is int and d['schema']==1 and d['version']==VERSION and d['bucket']==b and type(d['records']) is dict and len(d['records'])==ref['count'],'Current gem shard identity')
        for rid,r in d['records'].items():
            require(rid not in records and bucket(rid)==b,'Duplicate or wrong-bucket current gem')
            validate_record(rid,r);records[rid]=r
    require(len(records)==779 and Counter(r['kind'] for r in records.values())=={'active':274,'spirit':17,'support':488} and
            len({r['name'] for r in records.values()})==len({r['metadata'] for r in records.values()})==779 and
            Counter(r['kind'] for r in records.values() if r['fields'])=={'active':241,'spirit':13,'support':488},'Current gem roster count')
    expected=[{k:r[k] for k in ('id','name','kind','uncut_level')}|{'has_numbers':bool(r['fields']),'bucket':bucket(r['id'])} for rid,r in sorted(records.items())]
    require(canonical(m['roster'])==canonical(expected),'Current gem complete exact roster')
    counts=Counter()
    for r in records.values():
        for f in r['fields']:counts[f['field']]+=len(f['levels']) if 'levels' in f else 1
    require(counts=={'attack_damage_multiplier':1345,'base_lightning_damage_max':20,'base_lightning_damage_min':20,'life_cost':20,'mana_cost':3862,'spirit_reservation':68,'support_cost_multiplier':528},'Current gem exact numeric count')
    return records

def binding_document(bindings):
    return {'schema':1,'version':VERSION,'projection_manifest_sha256':MANIFEST_SHA,'source':SOURCE,
            'columns':COLUMNS,'bindings':bindings}
def validate_bindings(bindings,records,ledger):
    # The exact six-tuple owner association is source-reviewed; public reassembly
    # authenticates its canonical document against that immutable receipt.
    require(type(bindings) is dict and len(bindings)==504,'Current gem exact binding count')
    check_pin(canonical(binding_document(bindings)),[BINDING_BYTES,BINDING_SHA],96*1024)
    old={r['id']:r for r in ledger['entries']}
    reserved=set(old)|set(ledger.get('entry_aliases',{}))|set(ledger.get('withdrawn_entries',{}))
    blocked=set(ledger.get('entry_aliases',{}))|set(ledger.get('withdrawn_entries',{}))
    seen=set();meta=set();ledger_count=0;sg_count=0;numeric=0
    for owner,v in bindings.items():
        require(type(v) is list and len(v)==6 and type(v[-1]) is bool and owner not in blocked,'Current gem exact owner tuple')
        rid,metadata,name,kind,primary,has=v;r=records.get(rid)
        require(r is not None and v==[r['id'],r['metadata'],r['name'],r['kind'],r['primary_grant'],bool(r['fields'])] and primary is not None and rid not in seen and metadata not in meta,'Current gem exact unique owner identity')
        seen.add(rid);meta.add(metadata);numeric+=has
        if owner in old:
            e=old[owner]
            require(e['ver']=='1.0.0' and e['cat']==('Support Gems' if kind=='support' else 'Skills') and e['entity']==name and e['verdict']!='REMOVED','Current gem ledger anchor')
            ledger_count+=1
        else:
            require(owner=='sg-'+sha(metadata.encode())[:16] and owner not in reserved,'Current gem exact existing Steam key')
            sg_count+=1
    require((ledger_count,sg_count,numeric)==(188,316,494),'Current gem bound-owner counts')
    return bindings
def validate_source_owners(source,bindings,records,ledger):
    steam=load_steam_gems(source,ledger['entries']);public=steam_records(source,ledger)
    for owner,v in bindings.items():
        rid,metadata,name,kind,primary,_=v;r=records[rid];s=steam.get(metadata)
        require(s is not None and s['name']==name and {'Skill':'active','Spirit':'spirit','Support':'support'}.get(s.get('section',s.get('kind')))==kind,'Current gem exact Steam metadata and kind')
        if kind=='support':
            require(s.get('grantedEffectId')==primary and type(s.get('tier')) is int and s['tier'] in (0,1,2,3) and s.get('craftingLevel')==r['uncut_level'],'Current gem exact support rank and effect')
        if s['ledgerId']:require(s['ledgerId']==owner,'Current gem exact Steam ledger anchor')
        else:require(owner in public and owner=='sg-'+sha(metadata.encode())[:16] and public[owner]['name']==name and public[owner].get('kind')==('Support' if kind=='support' else None),'Current gem existing Steam route')

def assemble_current_gems(source,ledger):
    folder=source/DIRECTORY
    if not folder.exists():
        require(not folder.is_symlink(),'Linked current gem directory')
        return {},{},{}
    require(folder.is_dir() and not folder.is_symlink() and {p.name for p in folder.iterdir()}==SOURCE_NAMES,'Exact authored current gem directory')
    payloads={path:read_exact(source,f'{DIRECTORY}/manifest.json' if path.endswith(MANIFEST_NAME) else path,pin,128*1024 if path.endswith(MANIFEST_NAME) else 48*1024) for path,pin in PUBLIC_PINS.items()}
    records=validate_bundle(payloads)
    b=decode(read_exact(source,f'{DIRECTORY}/{BINDING_NAME}',[BINDING_BYTES,BINDING_SHA],96*1024))
    require(b==binding_document(b['bindings']),'Current gem binding metadata')
    bindings=validate_bindings(b['bindings'],records,ledger)
    validate_source_owners(source,bindings,records,ledger)
    return {'sha256':MANIFEST_SHA,'bytes':MANIFEST_BYTES},bindings,payloads
def validate_current_gem_output(root,manifest,bindings,ledger):
    require(manifest=={'sha256':MANIFEST_SHA,'bytes':MANIFEST_BYTES},'Current gem exact app manifest pin')
    payloads={path:read_exact(root,path,pin,128*1024 if path.endswith(MANIFEST_NAME) else 48*1024) for path,pin in PUBLIC_PINS.items()}
    records=validate_bundle(payloads);validate_bindings(bindings,records,ledger)
    return set(payloads)

def selftest(payloads,bindings,ledger):
    """Small mandatory in-memory negative proof with the exact derived bundle."""
    import copy
    records=validate_bundle(payloads)
    rejected=0
    def reject(action):
        nonlocal rejected
        try:action()
        except (ValueError,KeyError,TypeError):rejected+=1
        else:raise ValueError('Current gem negative model accepted')
    first=next(iter(payloads))
    reject(lambda:validate_bundle({k:v for k,v in payloads.items() if k!=first}))
    reject(lambda:validate_bundle({**payloads,first:payloads[first]+b' '}))
    reject(lambda:validate_bundle({**payloads,f'{DIRECTORY}/unexpected.json':b'{}'}))
    reject(lambda:decode(b'{"x":1,"x":2}\n'))
    reject(lambda:decode(b'{"x":NaN}\n'))
    arc=bindings['p100-checked-arc'][0]
    for mode in ('owner','missing','numeric','metadata','primary','duplicate'):
        bad=copy.deepcopy(bindings)
        a=bad['p100-checked-arc']
        if mode=='owner':bad['cs101-arc']=bad.pop('p100-checked-arc')
        elif mode=='missing':bad.pop('p100-checked-arc')
        elif mode=='numeric':a[-1]=False
        elif mode=='metadata':a[1]='Metadata/Items/Gems/SkillGemOther'
        elif mode=='primary':a[4]='WrongPlayer'
        elif mode=='duplicate':bad['p100-checked-arc']=next(v for k,v in bad.items() if k!='p100-checked-arc')
        reject(lambda:validate_bindings(bad,records,ledger))
    for mode in ('wrong-owner','removed-owner','wrong-category','old-alias'):
        bad=copy.deepcopy(ledger);e=next(r for r in bad['entries'] if r['id']=='p100-checked-arc')
        if mode=='wrong-owner':e['entity']='Another Arc'
        elif mode=='removed-owner':e['verdict']='REMOVED'
        elif mode=='wrong-category':e['cat']='Support Gems'
        elif mode=='old-alias':bad.setdefault('entry_aliases',{})['p100-checked-arc']='other'
        reject(lambda:validate_bindings(bindings,records,bad))
    for mode in ('wrong-id','grant-name','wrong-scope','conditional','nan','duplicate','level21','out-of-order','omit-pair'):
        bad=copy.deepcopy(records[arc]);f=bad['fields'][0]
        damage=next(x for x in bad['fields'] if x['field']=='base_lightning_damage_min')
        if mode=='wrong-id':bad['id']='rg101-'+'0'*24
        elif mode=='grant-name':bad['grants'][0]['name']='placeholder'
        elif mode=='wrong-scope':f['scope']='unknown'
        elif mode=='conditional':damage['component']='ArcAlternate'
        elif mode=='nan':f['levels'][0][1]=float('nan')
        elif mode=='duplicate':bad['fields'].append(f)
        elif mode=='level21':f['levels'][-1][0]=21
        elif mode=='out-of-order':f['levels'].reverse()
        elif mode=='omit-pair':bad['fields'].remove(damage)
        reject(lambda:validate_record(arc,bad))
    require(rejected==24,'Current gem negative model count')
