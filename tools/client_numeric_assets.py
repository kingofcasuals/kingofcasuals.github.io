"""Fingerprinted, on-demand client observations. Never official patch profiles."""
from collections import defaultdict
import hashlib
import json
import math
import re

BUILDS = {'1.0.0.2', '0.5.5.10'}
SOURCES = {
    '1.0.0.2': {'bases', 'gems', 'gem-effects', 'effects', 'effect-levels',
                'quality-stats', 'orb-of-storms-text',
                'incinerate-primary-text', 'incinerate-ground-text', 'living-bomb-primary-text',
                'frost-wall-primary-text', 'eye-of-winter-text', 'comet-primary-text',
                'statsets', 'stat-levels', 'stats', 'gem-text', 'general-text', 'skill-text', 'active-text',
                'active-skill-identity', 'fan-the-flames-text',
                'wasting-hex-trigger-text', 'impaling-blade-trigger-text', 'volatile-shades-explosion-text',
                'bone-spire-trigger-text', 'cloud-vipers-trigger-text', 'caltrops-trigger-text', 'profane-decay-trigger-text', 'doom-blast-trigger-text', 'battershout-trigger-text', 'bloodmoon-beam-trigger-text',
                'living-lightning-text', 'triggered-support-text-00', 'triggered-support-text-01', 'triggered-support-text-03', 'triggered-support-text-0b', 'triggered-support-text-0c', 'triggered-support-text-1c', 'triggered-support-text-27', 'triggered-support-text-2c', 'triggered-support-text-44', 'triggered-support-text-55', 'triggered-support-text-58', 'triggered-support-text-67', 'triggered-support-text-69', 'triggered-support-text-7f', 'triggered-support-text-82',
                'blood-rage-text', 'cloak-of-darkness-text', 'grim-bargain-text', 'jagged-edge-text', 'seething-metal-projectile-text', 'seething-metal-text',
                'earthshatter-primary-text', 'molten-blast-primary-text', 'blade-plunge-primary-text', 'pestilent-volley-primary-text', 'explosive-grenade-text', 'ball-lightning-primary-text', 'ball-lightning-ground-text', 'fireball-text', 'worldcutter-sand-text', 'worldcutter-primary-text', 'electrocution-trap-trigger-text', 'poison-trap-cloud-text', 'intimidate-warcry-text', 'fire-trap-trigger-text', 'sandblast-disk-text', 'freezing-trap-trigger-text', 'scrap-collector-text', 'snipe-explosion-text', 'herald-of-ash-text', 'mana-rate-cost-type', 'spirit-reservation-text', 'contingency-plan-text', 'whispers-of-the-damned-text', 'nightmare-text', 'eviscerate-text', 'echoing-strikes-text', 'bone-offering-text', 'infernal-cry-text', 'forge-hammer-text', 'forge-hammer-fissure-text', 'elemental-weakness-text', 'pestilent-volley-cloud-text'},
    '0.5.5.10': {'repoe-identity', 'repoe-stats'},
}
KINDS = {'active-level', 'table-index'}
EMPTY = 'const GUIDE_CLIENT_NUMERIC_ASSETS={};'
DECL = re.compile(r'^const GUIDE_CLIENT_NUMERIC_ASSETS=(\{.*\});$', re.M)
ASSET = re.compile(r'data/client-numerics/(1\.0\.0\.2|0\.5\.5\.10|27351993)-([a-f0-9])\.([a-f0-9]{64})\.json')
ID = re.compile(r'[a-z0-9]+(?:-[a-z0-9]+)*')

def require(ok, message):
    if not ok:
        raise ValueError(message)

def unique(pairs):
    obj = {}
    for k,v in pairs:
        require(k not in obj, f'Duplicate client numeric key: {k}')
        obj[k] = v
    return obj

def decode(data):
    return json.loads(data, object_pairs_hook=unique, parse_constant=lambda s: require(False, f'Nonfinite number: {s}'))

def canonical(obj):
    return json.dumps(obj,ensure_ascii=False,separators=(',', ':'),sort_keys=True,allow_nan=False).encode('utf-8')

def short(s, limit):
    return isinstance(s,str) and 0 < len(s.strip()) <= limit and '\x00' not in s

def bucket(i):
    return hashlib.sha256(i.encode('utf-8')).hexdigest()[0]

def validate(i,record,build,rows):
    r=rows.get(i)
    require(r is not None and ID.fullmatch(i) and r['cat'] in {'Skills','Support Gems'}, f'Unknown gem ID: {i}')
    require(isinstance(record,dict) and set(record)=={'entity','anchor_version','sources','notes','tables'}
            and record['entity']==r['entity'] and record['anchor_version']==r['ver']
            and (build!='1.0.0.2' or r['ver']=='1.0.0'), f'Client numeric identity/version mismatch: {i}')
    s=record['sources']
    require(isinstance(s,list) and len(s)==len(set(s)) and 1<=len(s)<=12 and set(s)<=SOURCES[build], f'Unexpected source for {i}')
    require(set(s)&({'bases','gems'} if build=='1.0.0.2' else {'repoe-identity'}) and
            set(s)&({'statsets','stat-levels','effect-levels'} if build=='1.0.0.2' else {'repoe-stats'}), f'Identity and value sources required for {i}')
    notes, tables=record['notes'], record['tables']
    require(isinstance(notes,list) and len(notes)<=12 and isinstance(tables,list) and len(tables)<=6 and (notes or tables), f'No reviewed numeric evidence for {i}')
    for n in notes:
        require(isinstance(n,list) and len(n)==2 and short(n[0],100) and short(n[1],450), f'Malformed numeric note: {i}')
    for t in tables:
        require(isinstance(t,dict) and set(t)=={'title','axis','columns','rows','scope'} and short(t['title'],100) and short(t['scope'],360)
                and t['axis'] in KINDS and (t['axis']!='active-level' or r['cat']=='Skills'), f'Malformed numeric table: {i}')
        cols=t['columns']
        require(isinstance(cols,list) and 1<=len(cols)<=4 and all(short(c,70) for c in cols), f'Malformed columns: {i}')
        trs=t['rows']
        require(isinstance(trs,list) and 1<=len(trs)<=50, f'Malformed numerical rows: {i}')
        last=0
        for row in trs:
            require(isinstance(row,list) and len(row)==len(cols)+1 and type(row[0]) is int and last<row[0]<=100 and
                    all(type(x) in (int,float) and abs(x)<=10**12 and math.isfinite(x) for x in row[1:]),
                    f'Malformed or unordered numeric level: {i}')
            last=row[0]

STEAM = '27351993'

def steam_records(source, ledger):
    from steam_gems import load_steam_gems
    records = {}
    reserved = {e['id'] for e in ledger['entries']} | set(ledger.get('entry_aliases', {})) | set(ledger.get('withdrawn_entries', {}))
    for metadata, skill in load_steam_gems(source, ledger['entries']).items():
        if not skill['fields']:
            continue
        key = skill['ledgerId']
        if not key:
            # Search presentation key only. Never insert a client definition into patch history.
            key = 'sg-' + hashlib.sha256(metadata.encode()).hexdigest()[:16]
            require(key not in reserved, 'Client search key collision')
        require(key not in records, 'Duplicate Steam binding')
        record = {k:skill[k] for k in ('name','conditions','fields')}
        if 'kind' in skill:
            record['kind'] = skill['kind']
            # Display the reviewed sentence intact. Numeric arrays and evidence stay in source.
            fields = []
            for field in skill['fields']:
                view = {k:field[k] for k in ('key','layer','text','component','trigger') if k in field}
                if 'series' in field:
                    view['series'] = [[x['level'],x['text']] for x in field['series']]
                fields.append(view)
            record['fields'] = fields
        records[key] = record
    return records

def assemble_client_numeric(source,ledger):
    rows={r['id']:r for r in ledger['entries']}
    payloads={}; groups={}
    for build in sorted(BUILDS | {STEAM}):
        filename = f'steam-gems-{build}.json' if build==STEAM else f'client-observations-{build}.json'
        path=source/'data'/filename
        if not path.exists():continue
        require(not path.is_symlink(), f'Linked client numeric source: {build}')
        parsed=steam_records(source,ledger) if build==STEAM else decode(path.read_bytes())
        require(isinstance(parsed,dict), f'Malformed client numeric source: {build}')
        buckets=defaultdict(dict)
        for i,r in sorted(parsed.items()):
            if build!=STEAM:
                validate(i,r,build,rows)
            buckets[bucket(i)][i]=r
        for suffix, records in sorted(buckets.items()):
            key=f'{build}-{suffix}'
            data=canonical({'schema_version':1,'build':build,'records':records})
            require(len(data)<=48*1024, f'Client numeric asset exceeds 48 KiB: {key}')
            digest=hashlib.sha256(data).hexdigest()
            payloads[f'data/client-numerics/{key}.{digest}.json']=data
            # Only unbound names need to travel in the index. All numbers stay lazy.
            routes = [[i,v['name']] + ([v['kind']] if 'kind' in v else []) if build==STEAM and i not in rows else i for i,v in records.items()]
            groups[key]=[digest,*routes]
    return groups,payloads

def validate_client_numeric_output(root,compiled,ledger):
    rows={r['id']:r for r in ledger['entries']}
    require(isinstance(compiled,dict), 'Invalid generated client numeric manifest')
    files=set()
    for key,g in compiled.items():
        require(isinstance(g,list) and len(g)>=2 and isinstance(g[0],str), 'Invalid client numeric manifest row')
        digest,*ids=g
        rel=f'data/client-numerics/{key}.{digest}.json'
        m=ASSET.fullmatch(rel)
        require(m is not None,'Invalid client numeric shard path')
        build,suffix,_=m.groups()
        names={}
        keys=[]
        for ref in ids:
            if build==STEAM and isinstance(ref,list):
                require((len(ref)==2 or (len(ref)==3 and ref[2] in ('Support','Lineage')))
                        and isinstance(ref[0],str) and re.fullmatch(r'sg-[0-9a-f]{16}',ref[0])
                        and ref[0] not in rows and short(ref[1],150),'Invalid client search identity')
                names[ref[0]] = ref[1:]
                ref = ref[0]
            require(isinstance(ref,str),'Invalid numeric route')
            keys.append(ref)
        path=root/rel
        require(path.is_file() and not path.is_symlink(), f'Missing client numeric asset: {rel}')
        data=path.read_bytes()
        require(len(data)<=48*1024 and hashlib.sha256(data).hexdigest()==digest, f'Client numeric asset fingerprint mismatch: {rel}')
        parsed=decode(data)
        require(isinstance(parsed,dict) and set(parsed)=={'schema_version','build','records'} and
                type(parsed['schema_version']) is int and parsed['schema_version']==1 and parsed['build']==build and
                isinstance(parsed['records'],dict) and list(parsed['records'])==keys,
                f'Wrong client numeric asset schema or IDs: {rel}')
        for i,r in parsed['records'].items():
            require(bucket(i)==suffix,f'Wrong client numeric bucket: {i}')
            if build==STEAM:
                # The artifact check compares every byte to the validated source projection.
                row=rows.get(i,{})
                require(isinstance(r,dict), 'Invalid Steam record')
                support = 'kind' in r
                if support:
                    require(r['kind'] in ('Support','Lineage'), 'Invalid Steam Support type')
                category = 'Support Gems' if support else 'Skills'
                require(i in names or (row.get('ver')=='1.0.0' and row.get('cat')==category),
                        'Invalid Steam anchor')
                expected = {'name','conditions','fields'} | ({'kind'} if support else set())
                require(set(r)==expected and short(r['name'],150)
                        and (i not in names or names[i]==[r['name']] + ([r['kind']] if support else []))
                        and isinstance(r['conditions'],list)
                        and isinstance(r['fields'],list) and r['fields'],'Invalid Steam record')
            else:
                validate(i,r,build,rows)
        files.add(rel)
    return files
