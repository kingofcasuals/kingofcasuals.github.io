# Exact named player lookup corrections; only full production builds call this module.
import hashlib
HEROIC={"build":"1.0.1","unique_id":262,"base_id":625,"base":"Timeless Jewel","metadata":"Metadata/Items/Jewels/JewelTimeless","source":"https://vaal.tools/uniques/heroic_tragedy/","source_sha256":"c09e61e4a089ab388005f7909825736b4b9649d4b1e33ed5445870336892d87b","corroboration":"https://poe2db.tw/us/Heroic_Tragedy","league":"Conquerors of Wraeclast","market_source":"https://www.poestash.com/poe2/market/item/heroic-tragedy","market_corroboration":"https://www.poeoverlay.com/market-history/poe2/conquerors-of-wraeclast/jewels/heroic-tragedy","observed":"2026-12-23","scope":"Observed current league listings; no acquisition route inferred."}
DISABLED={"unique:forgotten-by-time:regular":{"name":"Forgotten By Time","slot":"Tablet","base":"Expedition Tablet","raw_id":10009,"base_id":4501,"metadata":"Metadata/Items/TowerAugment/ExpeditionAugment","version":"1.0.1","raw_source":"https://vaal.tools/uniques/forgotten_by_time/","raw_sha256":"a84fe25d36fa1be8695ca063a5cf79641eee9afeffd168de3a4c9ca3d4066936","patch_version":"0.5.0","official":"https://www.pathofexile.com/forum/view-thread/3932540#:~:text=The%20Forgotten%20By%20Time%20Expedition%20Precursor%20Tablet","db":"https://poe2db.tw/us/Forgotten_By_Time","note":"GGG disabled drops in 0.5.0. Older copies are listed in Standard.","older_effects":["Expedition monsters start with half of their Life missing.","Runic monsters are duplicated."]},"unique:the-remembered-tales:regular":{"name":"The Remembered Tales","slot":"Sanctum Relic","base":"Coffer Relic","raw_id":10016,"base_id":1943,"metadata":"Metadata/Items/Relics/SanctumRelic2x2","version":"1.0.1","raw_source":"https://vaal.tools/uniques/the_remembered_tales/","raw_sha256":"9fc0516e08ed265aa7526935c0ac62094fd7f841e9ef4bee9114455c9077bea2","patch_version":"0.3.0","official":"https://www.pathofexile.com/forum/view-thread/3826682#:~:text=The%20following%20Uniques%20can%20no%20longer%20drop","db":"https://poe2db.tw/us/The_Remembered_Tales","note":"GGG disabled drops in 0.3.0. Older copies are listed in Standard.","older_effects":["Zarokh, the Temporal drops Blessed Bonds.","You cannot have Boons.","The relic is destroyed when applied to a Trial."]}}
SPECIAL={'unique:demigod-s-virtue:regular': {'name': "Demigod's Virtue", 'slot': 'Helmet', 'base': 'Golden Visage', 'type': 'race_prize', 'note': 'Awarded to top finishers in past races, not a normal drop.', 'details': ['The 2025 race series awarded this helmet to the top finisher of each class.', 'Winners could equip the prize or trade it from their reward stash.', 'Database lists 25% increased item rarity and Virtuous.'], 'primary': 'https://www.pathofexile.com/forum/view-thread/3782632', 'primary_label': 'GGG race announcement ↗', 'db': 'https://poe2db.tw/us/Demigods_Virtue', 'secondary': 'https://poe2db.tw/us/Unrevealed'}, 'unique:the-dancing-dervish:regular': {'name': 'The Dancing Dervish', 'slot': 'One Hand Sword', 'base': 'Scimitar', 'type': 'drop_disabled_report', 'note': 'The database lists drops as disabled. Older accidental copies were reported.', 'details': ['Older item records describe manifested Dervishes that persist while Rampage is active.', 'The sword cannot be used while they are manifested.'], 'primary': 'https://poe2db.tw/us/Unrevealed', 'primary_label': 'Drop-disabled item list ↗', 'db': 'https://poe2db.tw/us/The_Dancing_Dervish', 'secondary': 'https://www.poe2wiki.net/wiki/The_Dancing_Dervish', 'secondary_label': 'Older community report ↗'}}
ALIASES={
 'unique:the-splinter-of-lorrata:regular':('The Splinter of Lorrata','Spear','68c30235e461d910cdd4cfa300b25eba874517df8a56a31d83c4dae1033a393a','Splinter of Lorrata','unique:the-splinter-of-lorrata:runeforged'),
 'unique:vow-of-noama:regular':('Vow of Noama','Body armour','d776bd2c7a509f5656f60849f45315dc276b3296aa79a0ae8195c609aa0a4ff2','Vow of Naoma','unique:vow-of-noama:runemastered')
}
def require(ok,why):
    if not ok:raise ValueError('Exact named lookup: '+str(why))
def heroic_101(envelope,id_,json_bytes):
    if id_!='unique:heroic-tragedy:regular':return
    require(hashlib.sha256(json_bytes(envelope)).hexdigest()=='8932a5c11f823fc6c9a9e3e3f0ad3e46477a173d42088670beda8ed050db8079','Heroic exact predecessor changed')
    r=envelope['record']
    require((r['name'],r['slot'],r['kind'],r['variant'])==('Heroic Tragedy','Jewel','unique','regular') and r['identity_evidence']['status']=='historical','Heroic scope')
    envelope['current_heroic_101']=HEROIC
def materialize_older_named_lookup(items,files,version,DIR,json_bytes,SUMMARY):
    index={r['id']:r for r in items}
    for rid,(name,slot,old_sha,alias,gid) in ALIASES.items():
        r=index.get(rid);g=index.get(gid)
        require(r and g and r['name']==name and r['slot']==slot and r['kind']=='unique' and r['variant']=='regular' and r['detail']['sha256']==old_sha and not r.get('historical_identity') and g['named_upgrade_of']==rid and g['variant'] in ('runeforged','runemastered') and g['name']==name and g['slot']==slot,'exact alternate spelling '+rid)
        r['aliases']=list(dict.fromkeys(r.get('aliases',[])+[alias]))
        g['aliases']=[g['variant'].title()+' '+alias]
    for id_,proof in DISABLED.items():
        require(id_ not in index,'duplicate older exact named record '+id_)
        record={'name':proof['name'],'kind':'unique','slot':proof['slot'],'variant':'regular','item_coverage':'unpublished','change_evidence':'no_documented_change','change_source':None,'fields':{}}
        envelope={'schema_version':1,'version':version,'id':id_,'record':record,'sources':{},'historical_disabled_101':proof}
        data=json_bytes(envelope);digest=hashlib.sha256(data).hexdigest();path=DIR/(id_.replace(':','--')+'.'+digest+'.json')
        require(path not in files,'path collision '+id_);files[path]=data
        items.append({'id':id_,**{k:record[k] for k in SUMMARY},'historical_identity':True,'historical_disabled_101':True,'detail':{'url':path.as_posix(),'sha256':digest}})
    for id_,proof in SPECIAL.items():
        require(id_ not in index,'duplicate older special named record '+id_)
        record={'name':proof['name'],'kind':'unique','slot':proof['slot'],'variant':'regular','item_coverage':'unpublished','change_evidence':'no_documented_change','change_source':None,'fields':{}}
        envelope={'schema_version':1,'version':version,'id':id_,'record':record,'sources':{},'historical_special_lookup':proof}
        data=json_bytes(envelope);digest=hashlib.sha256(data).hexdigest();path=DIR/(id_.replace(':','--')+'.'+digest+'.json')
        require(path not in files,'path collision '+id_);files[path]=data
        items.append({'id':id_,**{k:record[k] for k in SUMMARY},'historical_identity':True,'historical_special_lookup':proof['type'],'detail':{'url':path.as_posix(),'sha256':digest}})
    items.sort(key=lambda r:r['id'])
