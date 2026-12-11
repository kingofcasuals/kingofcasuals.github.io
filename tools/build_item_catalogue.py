import argparse, hashlib, json, math, re
from pathlib import Path, PurePosixPath
from urllib.parse import urlsplit, unquote

HOSTS={'pathofexile2.com','www.pathofexile2.com','pathofexile.com','www.pathofexile.com'}
DIR=PurePosixPath('data/item-catalogue')
INPUT=Path(__file__).resolve().parents[1]/'docs/poe2/data/item-catalogue-1.0.0.json'
ID=re.compile(r'(?:base|unique|currency|crafting|socketable|fragment):[a-z0-9]+(?:-[a-z0-9]+)*:(?:regular|runeforged|runemastered|legacy)')
ITEM_KIND_VARIANTS = {
    'base': {'regular', 'runeforged', 'runemastered', 'legacy'},
    'unique': {'regular', 'runeforged', 'runemastered', 'legacy'},
    **{kind: {'regular'} for kind in ('currency', 'crafting', 'socketable', 'fragment')},
}
SUMMARY=('name','kind','slot','variant','item_coverage','change_evidence')

def require(ok,msg):
    if not ok: raise ValueError(msg)

def decode(raw):
    def pairs(rows):
        result={}
        for k,v in rows:
            require(k not in result,'Duplicate JSON key: '+k)
            result[k]=v
        return result
    def invalid(x): raise ValueError('Invalid JSON number: '+x)
    return json.loads(raw,object_pairs_hook=pairs,parse_constant=invalid)

def json_bytes(doc):
    return (json.dumps(doc,sort_keys=True,separators=(',',':'),ensure_ascii=False,allow_nan=False)+'\n').encode('utf-8')

def number(x): return type(x) is int or (type(x) is float and math.isfinite(x))

def bounds(v):
    require(type(v) is dict and set(v)=={'min','max'},'Invalid roll endpoints')
    lo,hi=v['min'],v['max']
    require(number(lo) and number(hi) and 0<=lo<=hi,'Invalid roll range')
    return lo,hi

def validate(doc):
    require(doc.get('schema_version')==1 and doc.get('game')=='poe2' and doc.get('version')=='1.0.0','Wrong catalogue/version')
    source_map, items=doc['sources'],doc['items']
    for sid,s in source_map.items():
        u=urlsplit(s['url'])
        require(s['kind']=='official' and s['version']==doc['version'] and u.scheme=='https' and u.netloc in HOSTS and u.path not in {'','/'} and s['section'] and s['passage'],'Invalid official source: '+sid)
        keys=s['item_keys']
        require(type(keys) is list and keys and set(keys)<=set(items),'Invalid source scope: '+sid)
    def cite(sid,key): require(sid in source_map and key in source_map[sid]['item_keys'],'Source scope/variant mismatch: '+key)
    for key,item in items.items():
        slug=re.sub(r'[^a-z0-9]+','-',item['name'].casefold()).strip('-')
        require(ID.fullmatch(key) and key==f"{item['kind']}:{slug}:{item['variant']}" and item['slot'] and item['variant'] in ITEM_KIND_VARIANTS.get(item['kind'],()),'Invalid item key: '+key)
        change,sid=item['change_evidence'],item['change_source']
        if change=='no_documented_change': require(sid is None,'Absence is not evidence of unchanged')
        else:
            require(change in {'documented_change','documented_unchanged'},'Invalid change evidence')
            cite(sid,key)
            require(source_map[sid]['change_assertion']==change,'Missing explicit change assertion')
        evidence=item.get('identity_evidence')
        if evidence is not None:
            require(type(evidence) is dict and set(evidence) in ({'origin','version','build','status','archive_name'},{'origin','version','build','status','archive_name','corroboration'}),'Invalid historical identity evidence: '+key)
            require(item['kind']=='unique' and change=='no_documented_change' and not item['fields']
                    and evidence['version']=='0.5.5' and evidence['build']=='0.5.5.5'
                    and evidence['status'] in {'historical','discontinued_historical'}
                    and isinstance(evidence['archive_name'],str) and evidence['archive_name'].strip(),'Historical identity cannot assert current item fields: '+key)
            links=[(evidence['origin'],'exiledb.com')]
            if 'corroboration' in evidence: links.append((evidence['corroboration'],'pathofmuffins.com'))
            for url,host in links:
                u=urlsplit(url)
                require(u.scheme=='https' and u.netloc==host and re.fullmatch(r'/uniques/[a-z0-9-]+',u.path) and not (u.query or u.fragment),
                        'Invalid exact historical item source: '+key)
        known=0
        for name,f in item['fields'].items():
            value,sid=f['value'],f['source']
            if f['status']=='unpublished':
                require(value is None and sid is None,'Unknown fields must be null')
                continue
            require(f['status']=='official' and value is not None,'Unsupported field evidence')
            cite(sid,key);known+=1
            if name=='required_level': require(type(value) is int and value>0,'Invalid level')
            elif name=='added_physical_attack_damage':
                require(type(value) is dict and set(value)=={'minimum_roll','maximum_roll'},'Damage needs both endpoint roll ranges')
                lo,hi=bounds(value['minimum_roll']),bounds(value['maximum_roll'])
                require(lo[0]<=hi[0] and lo[1]<=hi[1],'Invalid cross-endpoint bounds')
            elif type(value) is dict and set(value)=={'min','max'}: bounds(value)
        require(item['item_coverage']==('partial' if known else 'unpublished'),'Do not claim full item coverage')

def catalogue_art_ids(doc, entries, artwork):
    """Use a reviewed exact ledger art ID only; a shared image remains unassigned."""
    if entries is None or artwork is None:
        return {}
    by_id={e["id"]:e for e in entries}
    def image_address(value):
        if not isinstance(value,list) or not value or not isinstance(value[0],str):
            return None
        u=urlsplit(value[0])
        return (u.scheme,u.netloc,u.path)
    owners={}
    for id_,mapped in artwork.items():
        address=image_address(mapped)
        if address is not None:
            owners.setdefault(address,set()).add(id_)
    result={}
    for key,item in doc["items"].items():
        if item["variant"]=="legacy" or "identity_evidence" in item:
            continue
        prefix={"runeforged":"Runeforged ","runemastered":"Runemastered "}.get(item["variant"],"")
        name=prefix+item["name"]
        eligible=[]
        for id_ in item.get("ledger_ids",[]):
            e,mapped=by_id.get(id_),artwork.get(id_)
            address=image_address(mapped)
            if not e or e["ver"]!=doc["version"] or e["entity"]!=name or e.get("gear_kind")!=item["kind"]:
                continue
            if address is None or owners[address]!={id_}:
                continue
            proof=mapped[3] if len(mapped)>3 else None
            if isinstance(proof,dict) and proof.get("source")=="poe2db":
                card=urlsplit(proof.get("card",""))
                slug=unquote(card.path.removeprefix("/us/")).replace("_"," ")
                if proof.get("patch")!=doc["version"] or slug.casefold()!=name.casefold():
                    continue
            eligible.append(id_)
        if len(eligible)==1:
            result[key]=eligible[0]
    return result

# Exact body-image + 1.0 PoE2DB history, cross-checked against the named GGG announcement.
DIRECT_1_0_UNIQUE_ART = {
    'unique:ashcaller:regular': ('https://cdn.poe2db.tw/image/1.0.0/Ashwaker.webp', 'https://poe2db.tw/us/Ashcaller', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Ashcaller'),
    'unique:redbeak:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/OneHandSwords/Uniques/Redbeak.webp', 'https://poe2db.tw/us/Redbeak', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Redbeak'),
    'unique:siegebreaker:regular': ('https://cdn.poe2db.tw/image/art/2ditems/belts/uniques/siegebreaker.webp', 'https://poe2db.tw/us/Siegebreaker', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Siegebreaker'),
    'unique:winter-s-bite:regular': ('https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Daggers/Uniques/Nevermelt.webp', 'https://poe2db.tw/us/Winters_Bite', 'https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Winter%27s%20Bite'),
}

# These separately reviewed exact GGG CDN PNGs are standalone announcement artwork, not previews or client data.
OFFICIAL_ANNOUNCEMENT_ICONS = {
    'unique:abyssus:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/Abyssus.png?key=LJxWdwgizvwpJix9XFPjug', 'https://poe2db.tw/us/Abyssus', '270d208ea5909b00cff509b09a04363b454f31a71d6b95511c212b3ab759c4e9'),
    'unique:ako-s-answer:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/AkosAnswer.png?key=rFy52vz6nq3x5mYdwTwI3Q', 'https://poe2db.tw/us/Akos_Answer', '99551b4ce100aec9a9b1c6762146f391547f901b95fb73ce80ca0b26e09fd4d3'),
    'unique:benevolence:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/Benevolence.png?key=lKCdPAvh5-zO6DwDGMRKzw', 'https://poe2db.tw/us/Benevolence', 'b9d5bd5eefb5cb1ef77b68469ba59d4318eb473367b8b4ab142f5bb31292d73c'),
    'unique:elysium:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/Elysium.png?key=j7NlC18R9guNOc1HIr_pYw', 'https://poe2db.tw/us/Elysium', '0e3a8f88ff0c3c2b1e881940818b89c45628ebbc421cf99c657a203438891e2d'),
    'unique:kaom-s-roots:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/KaomsRoots.png?key=gPb8rdF0t0SZLtfMzx5lvw&scale=1', 'https://poe2db.tw/us/Kaoms_Roots', 'd704f244a62722f3122710df2f813e7e603e03aad15e4657baef401cec6d1153'),
    'unique:oro-s-sacrifice:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/OrosSacrifice.png?key=X-r5jHXRnbKaV7zRkmFlMQ', 'https://poe2db.tw/us/Oros_Sacrifice', '550c560c8271b9ee8e3113bb3974eacb2ca7f43ad07558d8e7f72d16848af331'),
    'unique:riptide:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/Riptide.png?key=lZDVopeu9bEuX4RaSWFfBQ', 'https://poe2db.tw/us/Riptide', 'a1c18f64fc652c1aa961743aff4148784801e3ecf191ac66720cc528429e92c9'),
    'unique:the-leviathan:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/TheLeviathan.png?key=IooE_3tPT8xroL-czFf03Q', 'https://poe2db.tw/us/The_Leviathan', '8469d25bbece661202492eb8ef367364423bfb8adc783afaa7cffb9b663d6a99'),
    'unique:the-wanderer:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/TheWanderer.png?key=XwCEr3CCQSAtFJ8utVJBYg', 'https://poe2db.tw/us/The_Wanderer', '255bf0df13eaeecd8719b220617c97569c35407b9c52bb4292a73d49c359b166'),
    'unique:the-watcher-in-the-dark:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/TheWatcherintheDark.png?key=WeFKsc1hTPqPH4HxPqkKkA', 'https://poe2db.tw/us/The_Watcher_in_the_Dark', '1b996c72864907fa64750714f1356c6c31982b0b78249db2a91f5c6ad7c4ade7'),
    'unique:alpha-s-howl:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/AlphasHowl.png?key=BZdz8uSuv2cSLcx9Aljo6A&scale=1', 'https://poe2db.tw/us/Alphas_Howl', 'd8bd1ae046b24926d7d27d6985441ad07076fbe3ce546fff9ea1f376a9739b04'),
    'unique:blueflame-bracers:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/BlueflameBracers.png?key=QbbRWkFbLlrPCgDZh74Q7Q&scale=1', 'https://poe2db.tw/us/Blueflame_Bracers', '1b64e197173fe590e37a48a6e2551b00778ede8a282b0950a2e6ed15e5a7bff4'),
    'unique:redblade-banner:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/RedbladeBanner.png?key=-3h9PrnLefNY7X1IZLVc8w&scale=1', 'https://poe2db.tw/us/Redblade_Banner', 'e07e38a579136064a07773b6cd226d5b45769756899e1261f4a25c2ad583d173'),
    'unique:the-everlasting-gaze:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/TheEverlastingGaze.png?key=2yUJV6Zb4vu6HocWLW_liQ&scale=1', 'https://poe2db.tw/us/The_Everlasting_Gaze', '26f97a18b1dc439b557faeed6f55415474bbaa02fa78bf939cb1d06fc5550729'),
    'unique:the-fallen-formation:regular': ('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/TheFallenFormation.png?key=uTBfVumpJjPKuU0CIPzL_w&scale=1', 'https://poe2db.tw/us/The_Fallen_Formation', '07d684ad9a6990783e50436503edfe6e0e3b58ceff1f57cb405262526f6ec129'),
}

def exact_unique_art(doc, mappings, ledger_artwork=None):
    """Validate reviewed catalogue-only icon records, never ledger or availability evidence."""
    require(type(mappings) is dict, 'Invalid Unique artwork mapping')
    seen_addresses, seen_digests = set(), set()
    expected = {'image','source','version','pixels_sha256','width','height','historical_source'}
    normal = lambda t: re.sub(r'[^a-z0-9]', '', t.casefold())
    for key, art in mappings.items():
        r=doc['items'].get(key)
        require(r is not None and r['kind']=='unique' and r['variant']=='regular',
                'Unique artwork requires exact regular item ID: '+key)
        require(type(art) is dict, 'Invalid Unique artwork shape: '+key)
        official=art.get('edition')=='announcement'
        require(set(art)==(expected|{'edition'} if official else expected), 'Invalid Unique artwork fields: '+key)
        img, src=map(urlsplit,(art['image'],art['source']))
        direct=DIRECT_1_0_UNIQUE_ART.get(key)
        direct_match=bool(direct and direct[:2]==(art['image'],art['source']))
        if official:
            require((art['image'],art['source'],art['pixels_sha256'])==OFFICIAL_ANNOUNCEMENT_ICONS.get(key),
                    'Official artwork is not pinned to this exact named item: '+key)
        else:
            require(img.scheme=='https' and img.netloc=='cdn.poe2db.tw' and not img.query and not img.fragment
                    and (direct_match or re.fullmatch(r'/image/Art/2DItems/(?:[A-Za-z0-9_]+/)*Uniques/(?:[A-Za-z0-9_]|%20)+\.(?:webp|png)',img.path,re.I)),
                    'Not standalone PoE2DB Unique artwork: '+key)
        source_name='Splinter of Lorrata' if key=='unique:the-splinter-of-lorrata:regular' else r['name']
        require(src.scheme=='https' and src.netloc=='poe2db.tw' and not src.query and not src.fragment
                and re.fullmatch(r'/us/[^/]+',src.path)
                and normal(unquote(src.path[4:]))==normal(source_name), 'Wrong exact art source: '+key)
        require(re.fullmatch(r'[a-f0-9]{64}',art['pixels_sha256'])
                and all(type(art[k]) is int and 16<=art[k]<=512 for k in ('width','height')),
                'Invalid decoded artwork metadata: '+key)
        hist=r.get('identity_evidence')
        require(art['version']==('0.5.5' if hist and not official else '1.0.0')
                and art['historical_source']==(hist['corroboration'] if hist and not official else None),
                'Artwork does not match its evidence version: '+key)
        if official and not hist:
            ann=doc['sources'].get(r.get('change_source'),{})
            require(ann.get('passage')==f"GGG lists {r['name']} as a new Unique item in 1.0.",
                    'Missing GGG named 1.0 announcement: '+key)
        if not hist and not official:
            exact_provenance = {'source':'poe2db','card':art['source'],'patch':'1.0.0'}
            refs = [(ledger_artwork or {}).get(id_, ()) for id_ in r.get('ledger_ids', ())]
            ann=doc['sources'].get(r.get('change_source'),{})
            named_announcement=(direct_match and ann.get('url')==direct[2] and
                                ann.get('passage')==f"GGG lists {r['name']} as a new Unique item in 1.0.")
            require(named_announcement or any(len(mapped)==4 and mapped[0]==art['image'] and mapped[3]==exact_provenance
                        for mapped in refs), 'Missing reviewed 1.0 art witness: '+key)
        require(img.path.casefold() not in seen_addresses and art['pixels_sha256'] not in seen_digests,
                'Ambiguous shared Unique artwork: '+key)
        seen_addresses.add(img.path.casefold()); seen_digests.add(art['pixels_sha256'])
    return mappings

def build(doc, *, entries=None, artwork=None, unique_artwork=None):
    validate(doc)
    index_aliases=doc.get('index_aliases',{})
    require(type(index_aliases) is dict and set(index_aliases)<=set(doc['items']),'Unknown index-only alias ID')
    for key, aliases in index_aliases.items():
        require(type(aliases) is list and aliases and all(isinstance(a,str) and a.strip() for a in aliases)
                and len(set(aliases))==len(aliases),'Invalid index-only aliases: '+key)
    art_ids=catalogue_art_ids(doc,entries,artwork)
    unique_art=exact_unique_art(doc,unique_artwork if unique_artwork is not None else {},artwork)
    version=doc['version']; items=[]; files={}
    for id_,record in sorted(doc['items'].items()):
        refs={}
        for k in ('aliases','ledger_ids'):
            if k in record:
                values=record[k]
                require(isinstance(values,list) and all(isinstance(x,str) and x.strip() for x in values) and len(values)==len(set(values)),'Invalid '+k)
                refs[k]=values
        if id_ in index_aliases: refs['aliases']=list(dict.fromkeys(refs.get('aliases',[])+index_aliases[id_]))
        source_ids={f['source'] for f in record['fields'].values() if f['status']=='official'}
        if record['change_source'] is not None: source_ids.add(record['change_source'])
        sources={k:doc['sources'][k] for k in source_ids}
        envelope=dict(schema_version=1,version=version,id=id_,record=record,sources=sources)
        if id_ in art_ids: envelope["art_id"]=art_ids[id_]
        if id_ in unique_art: envelope["unique_art"]=unique_art[id_]
        payload=json_bytes(envelope)
        digest=hashlib.sha256(payload).hexdigest()
        path=DIR/f"{id_.replace(':','--')}.{digest}.json"
        require(path not in files,'Artifact path collision')
        files[path]=payload
        historical={'historical_identity':True} if 'identity_evidence' in record else {}
        items.append({'id':id_,**{k:record[k] for k in SUMMARY},**refs,**historical,'detail':{'url':path.as_posix(),'sha256':digest}})
    index=json_bytes(dict(schema_version=1,version=version,items=items))
    files[DIR/'index.json']=index  # Compatibility for guides loaded before index pinning.
    files[DIR/f'index.{hashlib.sha256(index).hexdigest()}.json']=index
    return files

def emit(doc,output, *, entries=None, artwork=None,unique_artwork=None):
    files=build(doc,entries=entries,artwork=artwork,unique_artwork=unique_artwork); output=Path(output).resolve()
    for path,payload in files.items():
        target=output.joinpath(*path.parts)
        for check in (output/'data',target.parent,target): require(not check.is_symlink(),'Catalogue output cannot use symlinks')
        require(target.resolve().is_relative_to(output),'Catalogue output escapes root')
        if path.name!='index.json' and target.exists(): require(target.read_bytes()==payload,'Immutable catalogue artifact mismatch')
    for path,payload in files.items():
        target=output.joinpath(*path.parts)
        target.parent.mkdir(parents=True,exist_ok=True)
        if path.name=='index.json' or not target.exists(): target.write_bytes(payload)
    return files

if __name__=='__main__':
    cli=argparse.ArgumentParser(); cli.add_argument('--input',type=Path,default=INPUT); cli.add_argument('--output',type=Path,required=True)
    args=cli.parse_args(); emit(decode(args.input.read_text(encoding='utf-8')),args.output)
