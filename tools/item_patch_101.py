"""Official 1.0.1 item-note overlay. Never changes a pinned client statistic."""
from pathlib import Path
import json

SOURCE_URL = 'https://pathofexile2.com/community/post/24252'
IDENTITY = ('name', 'kind', 'slot', 'variant')
PACKAGES = ('ordinary', 'named')


def require(ok, message):
    if not ok:
        raise ValueError(message)


def _unique_pairs(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, 'Duplicate 1.0.1 item-note key: ' + key)
        result[key] = value
    return result


def load_patch_101(source):
    packages = {}
    for category in PACKAGES:
        path = Path(source) / 'data' / f'item-patch-101-{category}.json'
        require(not path.is_symlink(), 'Linked 1.0.1 item notes: ' + category)
        if path.is_file():
            packages[category] = json.loads(path.read_text(encoding='utf-8'), object_pairs_hook=_unique_pairs)
    return packages


def _text(value, limit):
    return type(value) is str and bool(value.strip()) and len(value) <= limit and not any(c in value for c in '\r\n\x00')


def compile_patch_101(doc, packages, slot_confirmations=None):
    require(type(packages) is dict and set(packages) <= set(PACKAGES), 'Invalid 1.0.1 item-note packages')
    result = {}
    for category, package in packages.items():
        require(type(package) is dict and set(package) == {'schema', 'version', 'source', 'items'}
                and type(package['schema']) is int and package['schema'] == 1
                and package['version'] == '1.0.1' and package['source'] == SOURCE_URL
                and type(package['items']) is dict and package['items'], 'Invalid official 1.0.1 item-note package: ' + category)
        for key, row in package['items'].items():
            item = doc['items'].get(key)
            confirmed = (slot_confirmations or {}).get(key)
            # Use the existing validated canonical slot projection, never a slot from the new note.
            if item and confirmed:
                item = {**item, 'slot': confirmed['current']}
            require(item and key not in result and type(row) is dict
                    and set(row) in (set(IDENTITY) | {'summary', 'notes'}, set(IDENTITY) | {'summary', 'notes', 'scope'})
                    and all(row[k] == item.get(k) for k in IDENTITY), 'Wrong exact 1.0.1 item-note identity: ' + key)
            require((category == 'named' and item['kind'] in ('unique', 'coin') or
                     category == 'ordinary' and item['kind'] in ('base', 'currency', 'crafting', 'socketable'))
                    and item['variant'] != 'legacy'
                    and not item.get('renamed_to') and not item.get('withdrawn_filter_notice')
                    and not item.get('historical_accessory_only') and not item.get('historical_socketable_only')
                    and not item.get('historical_consumable_only')
                    and not any(n.get('type') == 'removed' for n in item.get('filter_notices', [])),
                    'Non-current or wrong-category 1.0.1 item-note identity: ' + key)
            require(_text(row['summary'], 400) and ('scope' not in row or _text(row['scope'], 800))
                    and type(row['notes']) is list and 1 <= len(row['notes']) <= 80,
                    'Invalid 1.0.1 item-note copy: ' + key)
            for note in row['notes']:
                require(type(note) is dict and set(note) == {'text', 'anchor'}
                        and _text(note['text'], 1200) and _text(note['anchor'], 300),
                        'Invalid 1.0.1 item-note line: ' + key)
            result[key] = {'version': '1.0.1', 'source': SOURCE_URL, **row}
    return result
