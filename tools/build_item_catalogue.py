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

def build(doc, *, entries=None, artwork=None):
    validate(doc)
    index_aliases=doc.get('index_aliases',{})
    require(type(index_aliases) is dict and set(index_aliases)<=set(doc['items']),'Unknown index-only alias ID')
    for key, aliases in index_aliases.items():
        require(type(aliases) is list and aliases and all(isinstance(a,str) and a.strip() for a in aliases)
                and len(set(aliases))==len(aliases),'Invalid index-only aliases: '+key)
    art_ids=catalogue_art_ids(doc,entries,artwork)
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

def emit(doc,output, *, entries=None, artwork=None):
    files=build(doc,entries=entries,artwork=artwork); output=Path(output).resolve()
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
