"""Exact, client-labeled engraving metadata; never an effect or availability claim."""
import hashlib
import re
from client_numeric_assets import ID, canonical, decode, require, steam_records

INPUT = 'data/gem-engraving-27351993.json'
# A revised snapshot needs a new reviewed witness, never a silent tier repin.
INPUT_SHA = 'a5e77043e41e05954536e5db00056c760b46f6f299aa63d160b4b998b86badda'
ASSET = re.compile(r'data/gem-engraving-27351993\.([0-9a-f]{64})\.json')
EMPTY = 'const GUIDE_GEM_ENGRAVING_ASSET="";'
DECL = re.compile(r'^const GUIDE_GEM_ENGRAVING_ASSET="([^"]*)";$', re.M)
GROUP_TIERS = {'Skill':{1,3,5,7,9,11,13}, 'Spirit':{4,8,14}, 'Support':{1,2,3,4,5}}
BLOCKED = {836, 837, 1216, 789, 168, 703, 868, 1023, 507, 764, 373, 371, 129, 1019}

def payload(source, ledger):
    file = source / INPUT
    require(file.is_file() and not file.is_symlink(), 'Missing reviewed engraving snapshot')
    data = file.read_bytes()
    require(hashlib.sha256(data).hexdigest() == INPUT_SHA, 'Wrong reviewed engraving snapshot')
    doc = decode(data)
    require(doc['schema_version'] == 1 and doc['version'] == '1.0.0' and doc['steam_build'] == '27351993',
            'Wrong engraving edition')
    rows = {e['id']:e for e in ledger['entries']}
    steam = None
    steam_doc = decode((source/'data/steam-gems-27351993.json').read_bytes())['records']
    official = decode((source/'data/gem-details-1.0.0.json').read_bytes())['records']
    seen, records = set(), {}
    for route, proof in doc['rows'].items():
        require(type(proof) is list and len(proof)==6, 'Malformed engraving proof')
        title, group, sg, metadata, name, tier = proof
        require(ID.fullmatch(route) is not None and type(sg) is int and sg not in seen | BLOCKED
                and bool(name) and group in GROUP_TIERS and type(tier) is int and tier in GROUP_TIERS[group],
                'Invalid engraving identity, hold or tier')
        seen.add(sg)
        require(metadata.startswith(('Metadata/Items/Gem/','Metadata/Items/Gems/')), 'Bad gem metadata')
        if metadata in steam_doc:
            claim=steam_doc[metadata]
            require((claim['name'],claim['skillGem'],claim.get('section',claim.get('kind')))==(name,sg,group),
                    'Native engraving sibling or wrong group')
        if route in rows:
            e = rows[route]
            require(e['ver']=='1.0.0' and e['cat']==('Support Gems' if group=='Support' else 'Skills')
                    and e['entity']==title and e['verdict']!='REMOVED', 'Engraving ledger anchor drift')
            require(not any(label.endswith('Engraving tier') for label, *_ in e.get('reviewed', []))
                    and not any('engraving tier' in x['label'].lower() and x['current'] is not None
                            for x in official.get(route,{}).get('stats',[])), 'Existing engraving property added twice')
        else:
            if steam is None:
                steam = steam_records(source, ledger)
            require(route=='sg-'+hashlib.sha256(metadata.encode()).hexdigest()[:16] and route in steam and
                    steam[route]['name']==title==name and steam[route].get('kind')==('Support' if group=='Support' else None),
                    'Missing existing exact Search-only engraving record')
        records[route] = [title,tier]
    require(len(records) == 451, 'Incomplete engraving coverage')
    body = canonical({'schema_version':1,'version':'1.0.0','steam_build':'27351993','rows':records})
    require(len(body) <= 28*1024, 'Engraving metadata exceeds its small asset budget')
    return f'data/gem-engraving-27351993.{hashlib.sha256(body).hexdigest()}.json', body
