"""Validate launch identity routing with current source and disposable edge cases."""
from copy import deepcopy
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from coverage_compare import Preflight, REVIEWED_VERSION, SOURCE, read, risk
l = read(SOURCE/'ledger.json')
m = read(SOURCE/'numeric-manifest.json')
p = Preflight(l,m,REVIEWED_VERSION)
S,G='Skills','Support Gems'
def row(entity, category=G, **extra): return dict(entity=entity,category=category,**extra)
tests = [
(row('Essence Drain',S),'eligible_identity','p100-sk-19'),
(row('chain   II'),'eligible_identity','p100-support-review-chain-ii'),
(row('Chain 2'),'eligible_identity','p100-support-review-chain-ii'),
(row('Chain',variant_rank=2),'eligible_identity','p100-support-review-chain-ii'),
(row('Chain'),'unsupported_or_missing_variant',None),
(row('Chain IV'),'unsupported_or_missing_variant',None),
(row('Chain II',variant_rank=3),'variant_rank_conflict',None),
(row('Frantic Rapid Attacks'),'draft_review','p100-sup-rem-rapid-attacks-iii'),
(row('Derangement'),'alias_review','p100-sup-7'),
(row('Fan the Flames'),'family_or_amendment_review','p100-sup-12-fan-the-flames'),
(row('Chain II',S),'wrong_category',None),
(row('Chain II',variant_rank=None),'invalid_variant_rank',None),
(row('Chain II',variant_rank=True),'invalid_variant_rank',None),
(row('Essence Drain',S,variant_rank=1),'invalid_variant_rank',None),
(row('Chain','Equipment'),'unsupported_category',None),
(row('Chain II',version='0.5.5'),'wrong_version',None),
(row('Unknown gem'),'unmatched_identity',None),
(row('Arc',S,source_version='0.5.5',source_url='old-source'),'unexpected_identity_fields',None),
(row('Arc',S,id='p100-conflicting'),'unexpected_identity_fields',None),
(row('Brutality III → Pure Brutality'),'malformed_identity',None),
(None,'malformed_identity',None),
]
for name, suffix in (
    ('Armour Break I', 'armour-break-i'),
    ('Armour Break II', 'armour-break-ii'),
    ('Armour Break III', 'armour-break-iii'),
    ('Fire Penetration', 'fire-penetration'),
    ('Cold Penetration', 'cold-penetration'),
    ('Lightning Penetration', 'lightning-penetration'),
):
    tests.append((row(name), 'removed_from_current_intake', f'p100-sup-rem-{suffix}'))
for r,status,eid in tests:
 x=p.resolve(r); assert (x['status'],x.get('candidate_id')) == (status,eid), (r,x)
for eid,name in p.canonical.items():
 e=p.rows[eid]; x=p.resolve(row(name,e['cat']))
 assert (x['status'],x['candidate_id']) == (risk(e),eid), (name,eid,x)
assert len(p.canonical) == sum(e['cat'] in (S,G) for e in p.rows.values())
out=p.compare({'version':REVIEWED_VERSION,'rows':[row('Derange'),row('Derangement'),row('Chain II')]})
assert out['status_counts']=={'duplicate_target_review':2,'eligible_identity':1}
d=deepcopy(l)
e=next(e for e in d['entries'] if e['id']=='p100-sup-7')
e['aliases'].append('Chain II')
out=Preflight(d,m,REVIEWED_VERSION).resolve(row('Chain II'))
assert out['status']=='ambiguous_identity' and len(out['candidate_ids'])==2
d['entries'].append(e)
for ll,ver in [(l,'0.5.5'),(d,REVIEWED_VERSION)]:
 try: Preflight(ll,m,ver)
 except ValueError: pass
 else: raise AssertionError('accepted invalid invocation')
ds=p.summary()
assert len(ds['gem_holds']) == sum(risk(p.rows[eid]) != 'eligible_identity' for eid in p.canonical)
for category in (G,S):
    count = ds['categories'][category]
    assert sum(count['identity_disposition'].values()) == count['rows']
with TemporaryDirectory(prefix='poe2-identity-test-') as scratch:
    example = Path(scratch) / 'identities.json'
    command = [sys.executable, '-B', str(Path(__file__).with_name('coverage_compare.py')), str(example)]
    example.write_text(json.dumps({'version': REVIEWED_VERSION, 'rows': [row('Chain II')]}), encoding='utf-8')
    output = json.loads(subprocess.check_output(command, text=True))
    assert output['compare']['rows'][0]['candidate_id'] == 'p100-support-review-chain-ii'
    for invalid, error in [
        ('{"version":"1.0.0","rows":[],"rows":[]}', 'duplicate JSON key'),
        ('{"version":"0.5.5","rows":[]}', 'input must contain only version 1.0.0'),
        ('{"version":"1.0.0","rows":[],"source_url":"not accepted here"}', 'input must contain only version 1.0.0'),
    ]:
        example.write_text(invalid, encoding='utf-8')
        outcome = subprocess.run(command, text=True, capture_output=True, check=False)
        assert outcome.returncode == 2 and error in outcome.stderr and not outcome.stdout, outcome

print(f'PASS {len(p.canonical)} canonical rows, {len(tests)} explicit edge cases, alias duplicates, source collision/duplicate ID, version scope and census')

# Run the independent direct-ID import regression in the existing hosted validator.
subprocess.check_call([sys.executable, "-B", str(Path(__file__).with_name("check_launch_gem_identity.py"))])
