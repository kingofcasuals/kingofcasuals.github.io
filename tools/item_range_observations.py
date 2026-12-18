"""Curated intrinsic and historical item observations; not a patch or loot table."""
import hashlib
import json
import re
from item_base_observations import permits_current_item_observation
from archive_accessory_variants import compile_archive_variants

PATH='data/item-range-observations.json'
CURRENT='1.0.0.2'
HISTORY='0.5.5.10'
PIN='1905f2adc28e07848cb925605c24e2c8bbf82197'
HISTORY_URL=f'https://github.com/repoe-fork/poe2/commit/{PIN}'
CURRENT_QUIVER_IDS={
    'base:blunt-quiver:regular',
    'base:broadhead-quiver:regular',
    'base:fire-quiver:regular',
    'base:penetrating-quiver:regular',
    'base:primed-quiver:regular',
    'base:sacral-quiver:regular',
    'base:two-point-quiver:regular',
    'base:visceral-quiver:regular',
    'base:volant-quiver:regular',
}
REVIEWED_CURRENT_WEAPON_IMPLICITS='4b5ab96a6e9e56554d525b32baa6380441e116fb914086697528aa5602cad94f'
REVIEWED_CURRENT_QUIVERS='00a2cda4f65cbca3d3b8c378bc89816a5e261988312ac5cf20d2177d876cbd57'
REVIEWED_HISTORICAL_CONSUMABLES='ac6e2d0e2715c4b9421fdcce987a4fa05938fbf8c49cf308fda364df0a503f15'
REVIEWED_HISTORICAL_SOCKETABLES='b7804730244a8b582759605c51b4eaa17d19040e2208320ec9a76a0cfabc2e8b'
REVIEWED_HISTORICAL_ACCESSORY_IMPLICITS='2fb5b3a9f0cb8a74eb2bb191ccbed1eb1efeb394bc377443027403a2e96aad7d'
REVIEWED_ARCHIVE_ONLY_ACCESSORIES='808b8bef17377603e6c93847de637fdb4ece7c3a2994628e9877ee1372584b6f'
HISTORICAL_ACCESSORY_MODS_SHA='6e720d269d0ca64907400422f0a352795a03def7c1f90838c5d7a1c8a6a8748b'
HISTORICAL_SOCKETABLE_DIGESTS={
    'base_items':'da8c113624dde7c494e853a8d538a09aab4daa343434829b39f907e14f0d83a8',
    'augments':'0084135db4971e7cca28e52530b60aef5b8f4eb7c87900dcd269092309c41fc0',
}
HISTORICAL_SOCKETABLE_IDS={
    'socketable:legacy-of-mj-lner:regular':'Metadata/Items/SoulCores/RuneOlrothsLegacyMjölner',
    'socketable:legacy-of-the-knight-errant:regular':'Metadata/Items/SoulCores/RuneOlrothsLegacyTheKnight-errant',
}
HISTORICAL_SOCKETABLE_METADATA=re.compile(r'Metadata/Items/SoulCores/[A-Za-z0-9_]+')
SHA=re.compile(r'[0-9a-f]{64}')
METADATA=re.compile(r'Metadata/Items/[A-Za-z0-9_/]+')
FIELDS=('base_physical_damage','base_critical_hit_chance_percent','attacks_per_second','armour','evasion',
  'energy_shield','runic_ward','block_chance_percent','str','dex','int','charges_max','charges_per_use','life_per_use','mana_per_use')
SUBSECTIONS={'current_weapon_implicit','current_quiver_implicit','current_elemental','current_implicit','historical_base','historical_socket','historical_implicit','historical_accessory','historical_accessory_variant'}

def valid(ok,message):
    if not ok:
        raise ValueError('Item range observations: '+message)

def shape(obj,keys):
    return type(obj) is dict and set(obj)==set(keys)

def text(s,limit=260):
    return isinstance(s,str) and s==s.strip() and 0<len(s)<=limit and not any(c in s for c in '<>\n\r\t')

def bounded(n,minimum=0,maximum=10000):
    return type(n) is int and minimum<=n<=maximum

def interval(v):
    return type(v) is list and len(v)==2 and bounded(v[0],-10000) and bounded(v[1],v[0])

def metadata(key,raw):
    valid(isinstance(raw,str) and METADATA.fullmatch(raw),'client metadata for '+key)

def translate(field,v):
    if field=='base_physical_damage':
        valid(interval(v) and 0<=v[0]<=v[1] and v[1]>0,'historical damage interval')
    elif field in {'armour','evasion','energy_shield','runic_ward'} and isinstance(v,dict):
        valid(shape(v,('min','max')) and bounded(v['min']) and bounded(v['max'],v['min']),'historical defence interval')
        return v['min'] if v['min']==v['max'] else [v['min'],v['max']]
    elif field=='block_chance_percent':
        valid(bounded(v,1,100),'historical block chance')
    elif field=='base_critical_hit_chance_percent':
        valid(bounded(v),'historical critical chance')
        return v/100
    elif field=='attacks_per_second':
        valid(bounded(v,100),'historical attack time')
        return round(1000/v,2)
    else:
        valid(bounded(v,1),'historical value '+field)
    return v

def elemental(e, key, current=False):
    fields={'stat','mod','interval','element','bounds'} | ({'metadata_id','base_row','weapon_row'} if current else set())
    valid(shape(e,fields) and isinstance(e['element'],str) and e['element'] in ('fire','cold','lightning','chaos')
          and e['stat']=='local_weapon_implicit_hidden_%_base_damage_is_'+e['element']
          and e['interval']==[100,100] and all(type(v) is int for v in e['interval'])
          and text(e['mod']) and interval(e['bounds']) and 0<=e['bounds'][0]<e['bounds'][1], 'invalid single-element conversion: '+key)
    if current:
        metadata(key,e['metadata_id'])
        valid(bounded(e['base_row'],0,5920) and bounded(e['weapon_row'],0,455),'invalid conversion source row: '+key)
    return {'element':e['element'],'bounds':e['bounds']}

CURRENT_SOCKET_EFFECTS_RECEIPT='8b011887c15d6fc140684dc448f6a97e561a356a4612012336692a9a77d4c390'
CURRENT_SOCKET_EFFECTS_SOURCE='https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/augments.json'


def _compile_current_socket_effects(items, historical, evidence, reviewed):
    if evidence is None:
        return {}
    digest=hashlib.sha256(json.dumps(evidence,sort_keys=True,separators=(',',':'),
                                    ensure_ascii=False).encode()).hexdigest()
    valid(digest==CURRENT_SOCKET_EFFECTS_RECEIPT,'unreviewed current socket effect cohort')
    valid(len(evidence['items'])==28 and sum(len(e['effects']) for e in evidence['items'].values())==40,
          'incorrect current socket effect scope')
    out={}
    for key, entry in evidence['items'].items():
        item=items.get(key,{})
        old=historical.get(key,{})
        valid(item.get('kind')=='socketable' and item.get('slot')=='Rune'
              and item.get('variant')=='regular' and old.get('name')==item.get('name')
              and old.get('historical_socket',{}).get('metadata_id')==entry['metadata_id']
              and not any(item.get(flag) for flag in ('filter_notices','renamed_to','identity_evidence'))
              and not any(field.get('status')=='official' for field in item.get('fields',{}).values()),
              'inexact current Rune socket identity: '+key)
        # Historical-only compiler fixtures do not supply reviewed current facts.
        if reviewed is None:
            continue
        prior=reviewed.get(key,[])
        valid(any(row[2]=='steam-27351993' for row in prior),
              'current socket evidence would promote an unreviewed identity: '+key)
        labels={row[0].casefold() for row in prior}
        roles=set()
        for effect in entry['effects']:
            target,mode=effect['target'],effect['mode']
            label=target+(' · Bonded' if mode=='bonded' else '')
            valid(label.casefold() not in labels and (target,mode) not in roles,
                  'duplicated current Rune socket role: '+key)
            roles.add((target,mode))
        out[key]={'build':evidence['build'],'source':CURRENT_SOCKET_EFFECTS_SOURCE,
                   'effects':[[effect['target'],effect['mode'],effect['text']] for effect in entry['effects']]}
    return out


def compile_ranges(items,doc,*,reviewed=None):
    keys=('schema_version','current_build','historical_build','current_sources','historical_sources','items')
    valid((set(keys)<=doc.keys()<=set(keys)|{'current_socket_effects','current_native_base_implicits','current_base_implicit_variants','current_forged_equipment'})
          and type(doc['schema_version']) is int and doc['schema_version']==1
          and doc['current_build']==CURRENT and doc['historical_build']==HISTORY,'version')
    valid(shape(doc['current_sources'],('client_stat_descriptions',)), 'current source')
    csd=doc['current_sources']['client_stat_descriptions']
    valid(shape(csd,('build','path','tableSha256','bundleSha256','indexSha256','url'))
          and csd['build']==CURRENT and csd['path']=='data/statdescriptions/stat_descriptions.csd'
          and csd['url']=='https://patch-poe2.poecdn.com/1.0.0.2/Bundles2/Folders/data/F5/statdescriptions.bundle.bin'
          and all(isinstance(csd[k],str) and SHA.fullmatch(csd[k]) for k in ('tableSha256','bundleSha256','indexSha256')), 'current source receipt')
    hist=doc['historical_sources']
    valid(shape(hist,('base_items','mods','augments')), 'historical sources')
    for name,s in hist.items():
        valid(shape(s,('url','sha256')) and isinstance(s['sha256'],str) and SHA.fullmatch(s['sha256'])
              and s['url']==f'https://raw.githubusercontent.com/repoe-fork/poe2/{PIN}/data/{name}.json','historical receipt '+name)
    valid(type(doc['items']) is dict,'item map')
    if 'current_socket_effects' in doc:
        valid(type(doc['current_socket_effects']) is dict,'current socket effect evidence')
    current_sockets=_compile_current_socket_effects(items,doc['items'],doc.get('current_socket_effects'),reviewed)
    # Client-only quiver effects are an exact independently witnessed cohort, never an availability table.
    quiver_cards=CURRENT_QUIVER_IDS & items.keys()
    quiver_rows={k:e for k,e in doc['items'].items() if isinstance(e,dict) and 'current_quiver_implicit' in e}
    if quiver_cards or quiver_rows:
        valid(set(quiver_rows)==quiver_cards==CURRENT_QUIVER_IDS and
              hashlib.sha256(json.dumps(quiver_rows,sort_keys=True,separators=(',',':'),
                                        ensure_ascii=False).encode()).hexdigest()==REVIEWED_CURRENT_QUIVERS,
              'unreviewed 1.0.0.2 quiver implicit cohort')
        valid(all(items[k]=={'name':quiver_rows[k]['name'],'kind':'base','slot':'Quiver','variant':'regular',
                            'item_coverage':'unpublished','change_evidence':'no_documented_change','change_source':None,
                            'fields':{},'item_card_reference':'https://poe2db.tw/us/'+quiver_rows[k]['name'].replace(' ','_')}
                  for k in quiver_cards), 'inexact client-only quiver identity or coverage')
    weapon_rows={k:e['current_weapon_implicit'] for k,e in doc['items'].items()
                 if isinstance(e,dict) and 'current_weapon_implicit' in e}
    valid(len(weapon_rows)==38 and
          hashlib.sha256(json.dumps(weapon_rows,sort_keys=True,separators=(',',':'),
                                    ensure_ascii=False).encode()).hexdigest()==REVIEWED_CURRENT_WEAPON_IMPLICITS and
          csd['tableSha256']=='4fc5f442e56a9a9686e0e33589e383e8ec52860a22798ab279d7bfa82f2350c7' and
          csd['bundleSha256']=='6072989f6d09400d3944c7d5912536e9310248b800b724399aa2674732c7c29a' and
          csd['indexSha256']=='d159a1e75b5dfd444ad7412b71c1e061110c70af0bbaa4b702044a9271511deb',
          'unreviewed 1.0.0.2 weapon implicit cohort')
    socketables={k:doc['items'].get(k) for k,r in items.items() if 'historical_socketable_only' in r}
    valid(len(socketables)==233 and all(items[k]['historical_socketable_only'] is True and r is not None for k,r in socketables.items())
          and hashlib.sha256(json.dumps(socketables,sort_keys=True,separators=(',', ':'),
                                       ensure_ascii=False).encode()).hexdigest()==REVIEWED_HISTORICAL_SOCKETABLES,
          'unreviewed historical socketable cohort')
    valid(all(hist[k]['sha256']==digest for k,digest in HISTORICAL_SOCKETABLE_DIGESTS.items()),
          'historical socketable source digest')
    accessories={k:e['historical_implicit'] for k,e in doc['items'].items() if isinstance(e,dict) and 'historical_implicit' in e}
    valid(len(accessories)==35 and hist['mods']['sha256']==HISTORICAL_ACCESSORY_MODS_SHA
          and hashlib.sha256(json.dumps(accessories,sort_keys=True,separators=(',', ':'),
                                       ensure_ascii=False).encode()).hexdigest()==REVIEWED_HISTORICAL_ACCESSORY_IMPLICITS,
          'unreviewed 0.5.5.10 accessory implicit evidence')
    archive_accessories={k:e for k,e in doc['items'].items() if isinstance(e,dict) and 'historical_accessory' in e}
    marked={k for k,r in items.items() if 'historical_accessory_only' in r}
    valid(len(archive_accessories)==23 and set(archive_accessories)==marked
          and all(items[k]['historical_accessory_only'] is True for k in marked)
          and hashlib.sha256(json.dumps(archive_accessories,sort_keys=True,separators=(',', ':'),
                                       ensure_ascii=False).encode()).hexdigest()==REVIEWED_ARCHIVE_ONLY_ACCESSORIES,
          'unreviewed 0.5.5.10 archive-only accessory cohort')
    consumables={k:v for k,v in doc['items'].items() if k.startswith(('flask:','charm:'))}
    if consumables:
        pin=hashlib.sha256(json.dumps(consumables,sort_keys=True,separators=(',', ':'),
                                    ensure_ascii=False).encode()).hexdigest()
        valid(pin==REVIEWED_HISTORICAL_CONSUMABLES,'unreviewed historical consumable values')
    unclassified={k:e for k,e in doc['items'].items() if k.startswith('unclassified:')}
    valid(len(unclassified)==32 and hist['base_items']['sha256']=='da8c113624dde7c494e853a8d538a09aab4daa343434829b39f907e14f0d83a8'
          and hashlib.sha256(json.dumps(unclassified,sort_keys=True,separators=(',', ':'),
                                        ensure_ascii=False).encode()).hexdigest()=='11c310622feb2b29b5193e17085f76338e25b9f9de018ee0abaedb795f4e89fd',
          'unreviewed archived weapon/offhand cohort')
    variants=compile_archive_variants(items,doc['items'],hist)
    out={}
    for key,e in doc['items'].items():
        original=items.get(key,{})
        valid(type(e) is dict and {'name','slot','variant'}<=e.keys()
              and (set(e)-{'name','slot','variant'}) and set(e)<={'name','slot','variant'}|SUBSECTIONS
              and all(original.get(k)==e[k] for k in ('name','variant'))
              and (original.get('slot')==e['slot'] and key!='socketable:idol-of-yeena:regular' or
                   key=='socketable:idol-of-yeena:regular'
                   and original.get('kind')=='socketable' and original.get('slot') in ('Idol','Soul Core')
                   and e['slot']=='Soul Core' and e['name']=='Idol of Yeena' and e['variant']=='regular'
                   and set(e)=={'name','slot','variant','historical_socket'}
                   and e['historical_socket'].get('metadata_id')=='Metadata/Items/SoulCores/IdolSpecial2'),
              'wrong item '+key)
        display={'historical_accessory_variant':variants[key]} if key in variants else {}
        if 'current_quiver_implicit' in e:
            display['current_implicit']=[e['current_quiver_implicit']['text']]
        if 'current_implicit' in e:
            d=e['current_implicit']
            valid(original['kind']=='base' and permits_current_item_observation(original)
                  and shape(d,('metadata_id','base_row','lines')) and bounded(d['base_row'])
                  and type(d['lines']) is list and 1<=len(d['lines'])<=8,'current range '+key)
            metadata(key,d['metadata_id'])
            for x in d['lines']:
                valid(shape(x,('text','mod','stat','interval','csd_line'))
                      and all(text(x[k]) for k in ('text','mod','stat')) and interval(x['interval'])
                      and bounded(x['csd_line'],1,1_000_000),'implicit field '+key)
            if not any(v['status']=='official' and ('implicit' in f or f=='rolls') for f,v in original['fields'].items()):
                display['current_implicit']=[x['text'] for x in d['lines']]
        if key in weapon_rows:
            d=weapon_rows[key]
            weapon_slots={'Bow','Crossbow','Dagger','One Hand Mace','One Hand Sword','Quarterstaff',
                          'Spear','Talisman','Trap','Two Hand Sword'}
            valid(original['kind']=='base' and original['variant']=='regular' and original['slot'] in weapon_slots
                  and permits_current_item_observation(original) and key.startswith('base:') and key.endswith(':regular')
                  and not any(v['status']=='official' and ('implicit' in f or f=='rolls') for f,v in original['fields'].items())
                  and shape(d,('metadata_id','base_row','lines')) and bounded(d['base_row'],0,5920)
                  and type(d['lines']) is list and 1<=len(d['lines'])<=2
                  and ('current_implicit' not in e or
                       (e['current_implicit']['metadata_id'],e['current_implicit']['base_row'])==(d['metadata_id'],d['base_row'])),
                  'inexact current weapon implicit identity: '+key)
            metadata(key,d['metadata_id'])
            for line in d['lines']:
                valid(shape(line,('text','mods_row','mod','stats','csd_line')) and text(line['text'])
                      and re.search(r'\d|\bone\b',line['text']) and text(line['mod']) and bounded(line['mods_row'],0,18696)
                      and bounded(line['csd_line'],1,1_000_000)
                      and type(line['stats']) is list and 1<=len(line['stats'])<=2,
                      'invalid current weapon implicit: '+key)
                for stat in line['stats']:
                    valid(shape(stat,('id','row','interval')) and text(stat['id'])
                          and bounded(stat['row'],0,30148) and interval(stat['interval'])
                          and not stat['id'].startswith('local_weapon_implicit_hidden_'),
                          'invalid current weapon stat: '+key)
            display.setdefault('current_implicit',[]).extend(line['text'] for line in d['lines'])
        if 'current_elemental' in e:
            valid(original['kind']=='base' and permits_current_item_observation(original), 'current conversion '+key)
            display['current_elemental']=elemental(e['current_elemental'],key,current=True)
        if key in archive_accessories:
            d=e['historical_accessory']; slot=original['slot']
            valid(original['kind']=='base' and original['variant']=='regular' and slot in {'Amulet','Ring','Belt'}
                  and original.get('historical_accessory_only') is True and not original.get('filter_notices')
                  and original['fields']=={} and set(e)=={'name','slot','variant','historical_accessory'}
                  and shape(d,('name','metadata_id','mods')) and d['name']==original['name']
                  and isinstance(d['metadata_id'],str) and re.fullmatch(fr'Metadata/Items/{slot}s/Four{slot}[A-Za-z0-9]+',d['metadata_id'])
                  and type(d['mods']) is list and 1<=len(d['mods'])<=2,
                  'inexact archived accessory identity: '+key)
            lines=[]
            for m in d['mods']:
                valid(shape(m,('mod','stats','numeric_lines')) and isinstance(m['mod'],str)
                      and m['mod'].startswith(slot+'Implicit')
                      and type(m['stats']) is list and 1<=len(m['stats'])<=2
                      and all(shape(x,('id','interval')) and text(x['id']) and interval(x['interval']) for x in m['stats'])
                      and type(m['numeric_lines']) is list and 1<=len(m['numeric_lines'])<=2
                      and all(text(s) and re.search(r'\d',s) for s in m['numeric_lines']),
                      'inexact archived accessory implicit: '+key)
                lines.extend(m['numeric_lines'])
            display.update(historical_only_accessory=True,historical_implicit={'name':d['name'],'lines':lines})
        if 'historical_implicit' in e:
            d=e['historical_implicit']
            slot=original['slot']
            valid(original['kind']=='base' and original['variant']=='regular' and slot in {'Belt','Ring','Amulet'}
                  and not original.get('filter_notices')
                  and set(e)<={'name','slot','variant','current_implicit','historical_implicit'}
                  and shape(d,('name','metadata_id','mod','stats','lines')) and d['name']==original['name']
                  and isinstance(d['metadata_id'],str) and re.fullmatch(fr'Metadata/Items/{slot}s/Four{slot}[A-Za-z0-9]+',d['metadata_id'])
                  and isinstance(d['mod'],str) and d['mod'].startswith(slot+'Implicit')
                  and type(d['stats']) is list and 1<=len(d['stats'])<=2
                  and all(shape(x,('id','interval')) and text(x['id']) and interval(x['interval']) for x in d['stats'])
                  and type(d['lines']) is list and 1<=len(d['lines'])<=2
                  and all(text(s) and re.search(r'\d',s) for s in d['lines']),
                  'inexact archived accessory implicit: '+key)
            display['historical_implicit']={'name':d['name'],'lines':d['lines']}
        if 'historical_base' in e:
            d=e['historical_base']
            old_filter_weapon = (key in unclassified and original['kind']=='unclassified'
                and original['variant']=='regular' and set(e)=={'name','slot','variant','historical_base'}
                and (any(n.get('type')=='removed' for n in original.get('filter_notices', []))
                     and d['name']==original['name']
                     or key=='unclassified:chieftain-sword:regular' and d['name']=='Ancient Greatblade'
                     and any(n.get('type')=='renamed' and n.get('former')==d['name']
                             for n in original.get('filter_notices', []))))
            valid((original['kind'] in ('base','flask','charm') or old_filter_weapon) and (shape(d,('metadata_id','name','fields')) or shape(d,('metadata_id','name','fields','elemental'))) and text(d['name'])
                  and type(d['fields']) is dict and d['fields'] and d['fields'].keys()<=set(FIELDS),'historical base '+key)
            metadata(key,d['metadata_id'])
            if original['kind'] in ('flask','charm'):
                allowed={'Life Flask':('flask','FlaskLife','life_per_use'),
                         'Mana Flask':('flask','FlaskMana','mana_per_use'),
                         'Charm':('charm','Charm',None)}
                kind,part,recovery=allowed.get(original['slot'],(None,None,None))
                exact_fields={'charges_max','charges_per_use'} | ({recovery} if recovery else set())
                valid(original['kind']==kind and original['variant']=='regular' and d['name']==original['name']
                      and not original.get('fields') and not original.get('filter_notices')
                      and original.get('change_evidence')=='no_documented_change'
                      and set(e)=={'name','slot','variant','historical_base'} and 'elemental' not in d
                      and re.fullmatch(r'Metadata/Items/Flasks/Four'+str(part)+r'[1-9][0-9]*',d['metadata_id'])
                      and set(d['fields'])==exact_fields and bounded(d['fields']['charges_max'],1)
                      and bounded(d['fields']['charges_per_use'],1,d['fields']['charges_max']),
                      'inexact historical consumable: '+key)
                display['historical_only_consumable']=True
            display['historical_base']={'name':d['name'],'fields':{k:translate(k,d['fields'][k]) for k in FIELDS if k in d['fields']}}
            if 'elemental' in d:
                valid('base_physical_damage' not in d['fields'],'converted historical item cannot also show fully physical range: '+key)
                display['historical_base']['elemental']=elemental(d['elemental'],key)
        if 'historical_socket' in e:
            d=e['historical_socket']
            valid(original['kind']=='socketable' and shape(d,('metadata_id','name','categories')) and text(d['name'])
                  and type(d['categories']) is list and 1<=len(d['categories'])<=8,'historical socket '+key)
            if key in socketables:
                meta=d['metadata_id']
                valid(original['variant']=='regular' and original['slot'] in ('Rune','Idol','Soul Core')
                      and d['name']==original['name'] and set(e)=={'name','slot','variant','historical_socket'}
                      and isinstance(meta,str) and (meta==HISTORICAL_SOCKETABLE_IDS[key] if key in HISTORICAL_SOCKETABLE_IDS
                          else bool(HISTORICAL_SOCKETABLE_METADATA.fullmatch(meta))), 'inexact archived socketable: '+key)
                display['historical_only_socketable']=True
            else:
                metadata(key,d['metadata_id'])
            for group in d['categories']:
                valid(shape(group,('target','normal','bonded')) and text(group['target'])
                      and all(type(group[n]) is list and len(group[n])<=8 and all(text(t) for t in group[n]) for n in ('normal','bonded'))
                      and bool(group['normal'] or group['bonded']),'socket effect '+key)
            display['historical_socket']={'name':d['name'],'categories':d['categories']}
        if key in current_sockets:
            display['current_socket_effects']=current_sockets[key]
        if display:out[key]={'name':e['name'],'variant':e['variant'],'current_build':CURRENT,'historical_build':HISTORY,**display}
    if 'current_native_base_implicits' in doc:
        receipt=doc['current_native_base_implicits']
        valid(hashlib.sha256(json.dumps(receipt,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()).hexdigest()=='9a0788f230c0123b6da06b7c0d0e1640bd00c2a6ecb563c0c7c60705d7e2b36b',
              'unreviewed 1.0.0.4 current native ordinary implicits')
        for key,v in receipt['items'].items():
            item=items.get(key,{})
            valid(item.get('kind')=='base' and permits_current_item_observation(item)
                  and all(item.get(k)==v[k] for k in ('name','slot','variant')) and v['variant']=='regular',
                  'wrong current native ordinary implicit identity: '+key)
            prev=out.setdefault(key,dict(name=v['name'],variant=v['variant'],current_build=CURRENT,historical_build=HISTORY))
            # These two exact fire traps already show the distinct Ignite spread line.
            fire_trap_split = (key in {'base:arsonist-s-trap:regular','base:brazier-trap:regular'}
                and item.get('slot')=='Trap'
                and prev.get('current_implicit')==['Ignites you inflict spread to other enemies that stay within 1.5 metres for 0.5 seconds.']
                and v['modifiers']==[{'text':'35% of this weapon’s base damage is Fire',
                    'mod_id':'TrapImplicitFireDamageAndSpread1','raw':'local_weapon_implicit_hidden_%_base_damage_is_fire = 35'}])
            temple_spear_split = (key=='base:temple-spear:regular' and item.get('slot')=='Spear'
                and v['metadata_id']=='Metadata/Items/Weapons/OneHandWeapons/Spears/FourSpear12Endgame'
                and prev.get('current_implicit')==['+20 to Spirit.']
                and v['modifiers']==[{'text':'50% of this weapon’s base damage is Lightning',
                    'mod_id':'SpearImplicitLightningDamage1','raw':'local_weapon_implicit_hidden_%_base_damage_is_lightning = 50'}])
            valid('current_implicit' not in prev or fire_trap_split or temple_spear_split,
                  'native ordinary implicit duplicates another source: '+key)
            prev['native_base_implicit']={'build':receipt['build'],'source':receipt['source'],'lines':[r['text'] for r in v['modifiers']]}
    if 'current_base_implicit_variants' in doc:
        receipt=doc['current_base_implicit_variants']
        valid(hashlib.sha256(json.dumps(receipt,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()).hexdigest()=='c530d7a5d0d69a3371de78aa6dc0d569ce7eecd8ba3eb7b50b2c4037632011f6',
              'unreviewed 1.0.0.4 ordinary item implicit variants')
        for key,v in receipt['items'].items():
            item=items.get(key,{})
            valid(item.get('kind')=='base' and permits_current_item_observation(item)
                  and all(item.get(k)==v[k] for k in ('name','variant')) and v['variant']=='regular',
                  'wrong ordinary implicit variant identity: '+key)
            prev=out.setdefault(key,dict(name=v['name'],variant=v['variant'],current_build=CURRENT,historical_build=HISTORY))
            valid('current_implicit' not in prev,'native ordinary implicit duplicates another source: '+key)
            prev['base_implicit_variants']={'build':receipt['build'],'source':v['source'],'options':[[r['label'],r['text']] for r in v['variants']]}
    if 'current_forged_equipment' in doc:
        receipt=doc['current_forged_equipment']
        valid(hashlib.sha256(json.dumps(receipt,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()).hexdigest()=='13998546f7bd00e65948ef8d1e32b1d493c4465fa12364f0a47052e3ca58a291',
              'unreviewed 1.0.0.4 forged equipment profile')
        for key,v in receipt['items'].items():
            item=items.get(key,{})
            family=items.get(v['regular_identity'],{})
            preceding=v.get('preceding_forged_identity')
            exact='https://poe2db.tw/us/'+v['display_name'].replace(' ','_')
            valid(item==dict(name=v['name'],kind='base',slot=v['slot'],variant=v['variant'],
                             item_coverage='unpublished',change_evidence='no_documented_change',change_source=None,fields={})
                  and v['variant'] in ('runeforged','runemastered') and key.endswith(':'+v['variant'])
                  and v['display_name']==v['variant'].title()+' '+v['name'] and v['source']==exact
                  and family.get('kind')=='base' and family.get('variant')=='regular'
                  and all(family[k]==v[k] for k in ('name','slot')) and permits_current_item_observation(family)
                  and (not preceding or (items.get(preceding,{}).get('name')==v['name']
                                         and items[preceding].get('variant')=='runeforged'))
                  and key not in out and key not in (reviewed or {}),
                  'wrong forged equipment identity or overlapping profile: '+key)
            shield=v['equipment'].get('shield_defences')
            if shield is not None:
                valid(key=='base:soaring-targe:runeforged' and v['slot']=='Targe' and
                      v['metadata_id']=='Metadata/Items/Armours/Shields/FourShieldStrDex6EndgameVerisium' and
                      shield=={'armour':113,'evasion':103,'runic_ward':53,'block_percent':25,'move_percent':-1.5} and
                      v['equipment']['requires']=={'str':59,'dex':59,'int':0} and
                      v['built_in_modifiers']==['Maintain Ready Stance when you Parry'] and v['granted_skill']=='Parry' and
                      v['pinned_mod_ids']==['BucklerImplicitDisplayParry1','TargeImplicitRemainReadiedVerisium1'] and
                      v['corroboration']=='https://vaal.tools/items/targe_runeforged_soaring_targe/',
                      'wrong exact forged Targe profile')
            out[key]={'name':v['name'],'variant':v['variant'],'current_build':CURRENT,'historical_build':HISTORY,
                      'forged_equipment':{'build':receipt['build'],'source':v['source'],'equipment':v['equipment'],
                                           **({'corroboration':v['corroboration']} if shield is not None else {}),
                                           'built_in_modifiers':v['built_in_modifiers'],'granted_skill':v['granted_skill'],
                                           **({'native_damage_components':v['native_damage_components']} if v.get('native_damage_components') else {})}}
    return out
