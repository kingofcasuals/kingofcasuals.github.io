"""Build a versioned base-property display without promoting client observations to notes."""
import re

BUILD='1.0.0.2'
INDEX='https://patch-poe2.poecdn.com/'+BUILD+'/Bundles2/_.index.bin'
PATH='data/item-base-observations-'+BUILD+'.json'
SHA=re.compile('[0-9a-f]{64}')
FIELDS={
    'physical_damage_range':('WeaponTypes',2),
    'critical_hit_chance_percent':('WeaponTypes',1), 'attacks_per_second':('WeaponTypes',1),
    'reload_time_seconds':('WeaponTypes',1), 'armour':('ArmourTypes',1),
    'evasion':('ArmourTypes',1), 'energy_shield':('ArmourTypes',1), 'runic_ward':('ArmourTypes',1),
    'str':('AttributeRequirements',1), 'dex':('AttributeRequirements',1), 'int':('AttributeRequirements',1),
    'block_chance_percent':('ShieldTypes',1), 'spirit':('ItemSpirit',1),
}
OFFICIAL_NAMES={'critical_hit_chance_percent': 'base_critical_hit_chance_percent',
                'physical_damage_range': 'base_physical_damage'}

def check(ok, message):
    if not ok:
        raise ValueError('Item base observations: '+message)

def object_with(obj, keys):
    return type(obj) is dict and set(obj)==set(keys)

def permits_current_item_observation(item):
    """A dormant source row does not establish new-drop or legacy-copy stats."""
    availability=item.get('fields',{}).get('availability',{})
    explicitly_unavailable=(availability.get('status')=='official' and bool(re.search(
        r'no longer (?:obtainable|be obtained)|cannot be obtained|removed|disabled',
        str(availability.get('value','')),re.I)))
    return (not item.get('identity_evidence') and not explicitly_unavailable
            and not any(n['type']=='removed' for n in item.get('filter_notices', [])))

def compile_observations(items, doc):
    check(object_with(doc, ('schema_version','build','index_sha256','tables','items'))
          and type(doc['schema_version']) is int and doc['schema_version']==1 and doc['build']==BUILD
          and isinstance(doc['index_sha256'],str) and SHA.fullmatch(doc['index_sha256']), 'version or index receipt')
    tables=doc['tables']
    check(object_with(tables, set(t for t,_ in FIELDS.values())|{'BaseItemTypes'}), 'unexpected source tables')
    for table,info in tables.items():
        check(object_with(info, ('url','path','tableSha256','bundleSha256','rows'))
              and info['path']==f'Data/Balance/{table}.datc64'
              and isinstance(info['url'],str)
              and re.fullmatch(re.escape(INDEX.rsplit('/',1)[0])+r'/(?:Folders/data/[0-9A-F]{2}/(?:balance\.datc64|statdescriptions)\.bundle\.bin|Tiny\.V[0-9A-Z]+\.bundle\.bin)',info['url'])
              and all(isinstance(info[k],str) and SHA.fullmatch(info[k]) for k in ('tableSha256','bundleSha256'))
              and type(info['rows']) is int and 0<info['rows']<=10000, 'invalid source table '+table)
    check(type(doc['items']) is dict, 'invalid item map')
    out={}; identities=set(); base_rows=set()
    for key, obs in doc['items'].items():
        item=items.get(key,{})
        exact_renamed_sword = (key=='unclassified:chieftain-sword:regular'
            and item.get('kind')=='unclassified' and item.get('slot')=='Two Hand Sword'
            and item.get('name')=='Chieftain Sword'
            and any(n.get('type')=='renamed' and n.get('former')=='Ancient Greatblade'
                    for n in item.get('filter_notices', []))
            and obs=={'name': 'Chieftain Sword', 'variant': 'regular', 'slot': 'Two Hand Sword', 'metadata_id': 'Metadata/Items/Weapons/TwoHandWeapons/TwoHandSwords/FourTwoHandSword10', 'base_row': 2000, 'fields': {'physical_damage_range': [40, 39, 72], 'critical_hit_chance_percent': [40, 500], 'attacks_per_second': [40, 800], 'str': [345, 54], 'dex': [345, 39]}})
        check((item.get('kind')=='base' or exact_renamed_sword) and permits_current_item_observation(item)
              and object_with(obs, ('name','variant','slot','metadata_id','base_row','fields'))
              and all(obs[k]==item[k] for k in ('name','variant','slot'))
              and obs['variant'] in ('regular','runeforged','runemastered'), 'wrong catalogue item: '+key)
        mid=obs['metadata_id']; base_row=obs['base_row']
        check(isinstance(mid,str) and re.fullmatch(r'Metadata/Items/[A-Za-z0-9_/]+',mid)
              and mid not in identities and type(base_row) is int and 0<=base_row<tables['BaseItemTypes']['rows']
              and base_row not in base_rows, 'invalid or duplicate client identity: '+key)
        identities.add(mid); base_rows.add(base_row)
        check(type(obs['fields']) is dict and obs['fields'] and set(obs['fields'])<=FIELDS.keys(), 'invalid fields: '+key)
        display={}; raw_rows={}
        for field, raw in obs['fields'].items():
            table,n=FIELDS[field]
            check(type(raw) is list and len(raw)==n+1 and all(type(v) is int for v in raw)
                  and 0<=raw[0]<tables[table]['rows'] and all((0 if field=='critical_hit_chance_percent' else 1)<=v<=10000 for v in raw[1:]),
                  'invalid raw value or source row: '+key+'/'+field)
            check(raw_rows.setdefault(table,raw[0])==raw[0], 'mismatched rows within table: '+key)
            v=raw[1]
            if field=='physical_damage_range':
                check(v<=raw[2], 'reversed damage range: '+key)
                v=raw[1:]
            elif field=='critical_hit_chance_percent': v=v/100
            elif field=='attacks_per_second':
                check(v>=100, 'invalid attack time: '+key)
                v=round(1000/v,2)
            elif field=='reload_time_seconds': v=v/1000
            elif field=='block_chance_percent': check(v<=100, 'invalid block chance: '+key)
            # A patch-note numeric field always wins, including if one is added later.
            official=item['fields']
            if any(official.get(k,{}).get('status')=='official' for k in (field,OFFICIAL_NAMES.get(field))):
                continue
            display[field]=v
        if display:
            out[key]={'build':BUILD,'name':obs['name'],'variant':obs['variant'],'fields':display}
    return out
