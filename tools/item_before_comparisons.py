"""Exact-name former Unique values from the first-party patch comparison only."""
import hashlib
import json
import math
import re
from urllib.parse import quote

PATH = 'data/item-before-1.0-comparisons.json'
SOURCE = 'https://pathofexile2.com/community/post/683'
REVIEWED = 'a2c1f2205145a59e2cc7db77f2b0d851e4c489b08f0e70f3d33cfe49e9563caf'


def fingerprint(doc):
    return hashlib.sha256(json.dumps(doc, sort_keys=True, ensure_ascii=False,
        separators=(',', ':')).encode('utf-8')).hexdigest()


def compile_before_comparisons(items, doc):
    # This is a reviewed data package, not an importer for unchecked patches or alias joins.
    if type(doc) is not dict or set(doc) != {'schema', 'items'} or doc['schema'] != 1             or fingerprint(doc) != REVIEWED:
        raise ValueError('Unreviewed Before 1.0 comparison package')
    result = {}
    for key, row in doc['items'].items():
        target = items.get(key, {})
        name = row['name']
        if target.get('kind') != 'unique' or target.get('variant') != 'regular'                 or row['variant'] != 'regular' or target.get('name') != name                 or target.get('slot') != row['slot']                 or target.get('ledger_ids', []) != row['ledger_ids']:
            raise ValueError('Before 1.0 comparison has no exact catalogue identity: '+key)
        fields = set()
        for f in row['rows']:
            field, value = f['field'], f['value']
            values = value if type(value) is list else [value]
            distribution = (field == 'former_random_elemental_skill_levels'
                            and key == 'unique:sunsplinter:regular' and name == 'Sunsplinter'
                            and row['slot'] == 'Shield' and value == [3, 2, 1] and f['unit'] == 'levels')
            if field == 'former_random_elemental_skill_levels' and not distribution:
                raise ValueError('Invalid former elemental skill distribution: '+key)
            if not re.fullmatch(r'[a-z][a-z_0-9]{0,79}', field) or field in fields                     or not all(type(v) in (int, float) and math.isfinite(v) and abs(v) <= 10000 for v in values)                     or (type(value) is list and not distribution and (len(value) != 2 or value[0] >= value[1]))                     or any(type(f[k]) is not str or not 1 <= len(f[k]) <= 360 for k in ('label', 'unit', 'scope')):
                raise ValueError('Invalid Before 1.0 comparison field: '+key)
            fields.add(field)
        result[key] = {'kind':'ggg_patch_comparison','name':name,'variant':row['variant'],
            'source':SOURCE+'#:~:text='+quote(name,safe=''),'rows':row['rows']}
    return result
