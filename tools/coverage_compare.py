"""Read-only identity preflight for a proposed current skill/support gem table.

Usage: python -B tools/coverage_compare.py [table-identities.json]
Input: {"version":"1.0.0","rows":[{"entity":"Chain II","category":"Support Gems"}]}
Optional variant_rank is the Roman-name rank (1–4), NOT socket, acquisition or level tier.
Only PoE 2 1.0.0 is reviewed. Output input_index is zero-based.
No source is fetched or checked; a proposed identity is not permission to import numbers.
"""
import argparse
from collections import Counter, defaultdict
import json
from pathlib import Path
import unicodedata

SOURCE = Path(__file__).resolve().parents[1] / 'docs' / 'poe2'
REVIEWED_VERSION = '1.0.0'
CATEGORIES = ('Skills', 'Support Gems')
NUMERICAL_CATEGORIES = (*CATEGORIES, 'Unique Items', 'Uniques & Items', 'Weapons')
ROMAN = ('i', 'ii', 'iii', 'iv')
IDENTITY_FIELDS = {'category', 'entity', 'variant_rank', 'version'}
# Checked 1.0 REWORK rows documenting conversion of old copies, not current gems.
REPLACED_ROWS = {
    'p100-sup-rem-armour-break-i', 'p100-sup-rem-armour-break-ii', 'p100-sup-rem-armour-break-iii',
    'p100-sup-rem-cold-penetration', 'p100-sup-rem-fire-penetration', 'p100-sup-rem-lightning-penetration',
}
# Reviewed mechanics/amendment rows, not one independently named active/support gem.
FAMILY_ROWS = {
    'p100-sk-sys1', 'p100-sk-sys2', 'p100-sk-sys4', 'p100-sk-sys5',
    'p100-sk-sys6', 'p100-rev1208-supercharged-slam-stages',
    'p100-sup-11-long-fuse', 'p100-sup-12-fan-the-flames',
}


def read(path):
    def no_duplicate(keys):
        result = {}
        for key, val in keys:
            if key in result:
                raise ValueError(f'duplicate JSON key: {key}')
            result[key] = val
        return result
    return json.loads(path.read_text(encoding='utf-8'), object_pairs_hook=no_duplicate)


def name_key(value):
    value = unicodedata.normalize('NFC', value).replace('’', "'").replace('‘', "'")
    return ' '.join(value.split()).lower()


def roman_name(value):
    """Return an explicit suffix only. Never infer a rank from a family name."""
    stem, _, suffix = value.rpartition(' ')
    if stem and suffix in ROMAN:
        return stem, (ROMAN.index(suffix) + 1)
    if stem and suffix in ('1', '2', '3', '4'):
        return stem, int(suffix)
    return value, None


def risk(row):
    if not row['source_status'].startswith(('Checked', 'Confirmed')):
        return 'draft_review'
    if row['verdict'] == 'REMOVED' or row['id'] in REPLACED_ROWS:
        return 'removed_from_current_intake'
    if row['id'] in FAMILY_ROWS:
        return 'family_or_amendment_review'
    return 'eligible_identity'


class Preflight:
    def __init__(self, data, manifest, version):
        if version != REVIEWED_VERSION or version not in {p['ver'] for p in data['patches']}:
            raise ValueError(f'only {REVIEWED_VERSION} is reviewed and it must exist in the ledger')
        self.version = version
        version_rows = [e for e in data['entries'] if e['ver'] == version]
        self.rows = {e['id']: e for e in version_rows}
        if len(self.rows) != len(version_rows):
            raise ValueError('duplicate ledger identity ID')
        self.profiles = manifest.get(version, {}).get('records', {})
        self.canonical = {}
        self.names = defaultdict(set)
        self.stems = defaultdict(set)
        for eid, row in self.rows.items():
            if row['cat'] not in CATEGORIES:
                continue
            parts = [x.strip() for x in row['entity'].split('→')]
            self.canonical[eid] = parts[-1]
            names = parts + [piece for alias in row.get('aliases', []) for piece in alias.split('→')]
            for label in filter(None, map(name_key, names)):
                if row['cat'] == 'Support Gems':
                    stem, suffix = roman_name(label)
                    if suffix:
                        self.stems[stem].add(suffix)
                        label = f'{stem} {ROMAN[suffix-1]}'
                self.names[row['cat'], label].add(eid)

    def summary(self):
        tallies = {}
        for cat in NUMERICAL_CATEGORIES:
            rows = [e for e in self.rows.values() if e['cat'] == cat]
            item = {'rows': len(rows), 'source_checked': sum(risk(e) != 'draft_review' for e in rows)}
            item['awaiting_full_properties'] = sum(
                risk(e) != 'draft_review' and self.profiles.get(e['id']) != 'complete' and
                (e.get('properties_pending') is True or
                 (e['verdict'] == 'NEW' and 'individual properties are not supplied' in e['detail'].lower()))
                for e in rows)
            item['indexed_partial'] = sum(self.profiles.get(e['id']) == 'partial' for e in rows)
            item['indexed_complete'] = sum(self.profiles.get(e['id']) == 'complete' for e in rows)
            if cat in CATEGORIES:
                item['identity_disposition'] = dict(Counter(risk(e) for e in rows))
            tallies[cat] = item
        return {
            'version': self.version,
            'scope': 'Current skill and support gem identities only; equipment totals are informational.',
            'warning': 'Mapping is not evidence of stats, source version, coverage or eligibility to publish.',
            'categories': tallies,
            'gem_holds': [
                {'id': e['id'], 'entity': e['entity'], 'reason': risk(e)}
                for e in self.rows.values() if e['cat'] in CATEGORIES and risk(e) != 'eligible_identity'],
            'gem_name_collisions': [
                {'category': cat, 'name': label, 'ids': sorted(ids)}
                for (cat, label), ids in sorted(self.names.items()) if len(ids) > 1],
        }

    def resolve(self, incoming):
        if not isinstance(incoming, dict):
            return {'status': 'malformed_identity'}
        extra = incoming.keys() - IDENTITY_FIELDS
        if extra:
            return {'status': 'unexpected_identity_fields', 'fields': sorted(extra)}
        cat, entity, rank = (incoming.get(k) for k in ('category', 'entity', 'variant_rank'))
        if cat not in CATEGORIES:
            return {'status': 'unsupported_category'}
        if not isinstance(entity, str) or not entity.strip() or '→' in entity:
            return {'status': 'malformed_identity'}
        if 'version' in incoming and incoming['version'] != self.version:
            return {'status': 'wrong_version'}
        if 'variant_rank' in incoming and (cat != 'Support Gems' or type(rank) is not int or not 1 <= rank <= 4):
            return {'status': 'invalid_variant_rank'}
        key = name_key(entity)
        if cat == 'Support Gems':
            stem, suffix = roman_name(key)
            if rank is not None and suffix is not None and rank != suffix:
                return {'status': 'variant_rank_conflict'}
            if rank or suffix:
                key = f'{stem} {ROMAN[(rank or suffix)-1]}'
        ids = self.names.get((cat, key), set())
        if len(ids) > 1:
            return {'status': 'ambiguous_identity', 'candidate_ids': sorted(ids)}
        if not ids:
            if cat == 'Support Gems' and (stem in self.stems or risk_of_family(self.rows, self.names.get((cat, stem), set()))):
                return {'status': 'unsupported_or_missing_variant'}
            if any(self.names.get((other, key)) for other in CATEGORIES if other != cat):
                return {'status': 'wrong_category'}
            return {'status': 'unmatched_identity'}
        eid = next(iter(ids))
        row = self.rows[eid]
        status = risk(row)
        canonical = name_key(self.canonical[eid])
        if status == 'eligible_identity' and key != canonical:
            if cat == 'Support Gems' and not (rank or suffix) and stem in self.stems:
                status = 'variant_rank_required'
            else:
                status = 'alias_review'
        return {'status': status, 'candidate_id': eid, 'canonical_entity': self.canonical[eid]}

    def compare(self, incoming):
        if (not isinstance(incoming, dict) or incoming.keys() != {'version', 'rows'}
                or incoming['version'] != self.version or not isinstance(incoming['rows'], list)):
            raise ValueError(f'input must contain only version {self.version} and a rows list')
        results = [self.resolve(row) for row in incoming['rows']]
        routable = ('eligible_identity', 'alias_review')
        matched = Counter(r['candidate_id'] for r in results if r['status'] in routable)
        for result in results:
            if result['status'] in routable and matched[result['candidate_id']] > 1:
                result['status'] = 'duplicate_target_review'
        return {'status_counts': dict(Counter(r['status'] for r in results)),
                'rows': [{'input_index': i, **r} for i, r in enumerate(results)]}


def risk_of_family(rows, ids):
    return any(risk(rows[eid]) == 'family_or_amendment_review' for eid in ids)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('identities', nargs='?', type=Path)
    args = parser.parse_args()
    try:
        data, manifest = read(SOURCE / 'ledger.json'), read(SOURCE / 'numeric-manifest.json')
        check = Preflight(data, manifest, REVIEWED_VERSION)
        result = check.summary()
        if args.identities is not None:
            result['compare'] = check.compare(read(args.identities))
    except (ValueError, OSError) as e:
        parser.error(str(e))
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
