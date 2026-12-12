"""Pinned 1.0.0.2 charge capacity and cost only, not recovery or loot."""
import hashlib
import json
import re

PATH='data/item-consumable-charge-observations-1.0.0.2.json'
BUILD='1.0.0.2'
ANEMIC='flask:anemic-flask:regular'
PIN='3e873f1916ce1ed692aa5cfb1f4fc17c7a233eb2beda8c1b43d4f606b5f10c27'
SLOTS={'Life Flask':('flask','FlaskLife'),'Mana Flask':('flask','FlaskMana'),'Charm':('charm','Charm')}

def compile_charge_observations(items, ranges, doc):
    def need(ok, why):
        if not ok:
            raise ValueError('Current consumable charge observations: '+why)
    need(type(doc) is dict and set(doc)=={'schema_version','build','source','items'}
         and type(doc['schema_version']) is int and doc['schema_version']==1
         and doc['build']==BUILD and isinstance(doc['items'],dict), 'schema/version')
    need(hashlib.sha256(json.dumps(doc,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()).hexdigest()==PIN,
         'unreviewed item, source receipt or charge value')
    out={}
    for key,row in doc['items'].items():
        item=items.get(key,{})
        kind,stem=SLOTS[row['slot']]
        need(item.get('name')==row['name'] and item.get('slot')==row['slot'] and item.get('kind')==kind
             and item.get('variant')==row['variant']=='regular'
             and not item.get('identity_evidence') and item['change_evidence']=='no_documented_change','exact identity '+key)
        cap,cost=row['charges_max'],row['charges_per_use']
        need(type(cap) is int and type(cost) is int and 0<cost<=cap
             and type(row['charge_component_row']) is int and 0<=row['charge_component_row']<32
             and row['base_item_row']==2660+row['charge_component_row'],'charge fields '+key)
        meta=row['metadata_id']
        current='Metadata/Items/Flasks/Four'
        if key==ANEMIC:
            need(meta==current+'FlaskManaUnique1' and row['slot']=='Mana Flask' and row['name']=='Anemic Flask'
                 and key not in ranges and item['filter_notices']==[{
                     'type':'new','source':'ggg-filter-1420:new:flask:anemic-flask:regular','item_class':'Mana Flasks'}]
                 and all(f.get('status')=='unpublished' for f in item.get('fields',{}).values()), 'Anemic identity')
        else:
            historic=ranges.get(key,{}).get('historical_base',{})
            need(not item.get('fields') and not item.get('filter_notices')
                 and bool(re.fullmatch(current+stem+r'[1-9][0-9]*',meta))
                 and historic.get('metadata_id')==meta and historic.get('name')==item['name'], 'separate old identity '+key)
        out[key]={'build':BUILD,'item_id':key,'name':row['name'],'variant':row['variant'],'charges_max':cap,'charges_per_use':cost}
    need(len(out)==32 and ANEMIC in out and {r['charge_component_row'] for r in doc['items'].values()}==set(range(32)),
         'exact current cohort')
    return out
