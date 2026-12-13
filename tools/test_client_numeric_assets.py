#!/usr/bin/env python3
"""Offline smoke/regression for authoring identity, compiled integrity, retention."""
from copy import deepcopy
import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from client_numeric_assets import assemble_client_numeric, validate_client_numeric_output, validate

SOURCE=Path(__file__).resolve().parents[1]/'docs'/'poe2'
LEDGER=json.loads((SOURCE/'ledger.json').read_text())
ROWS={r['id']:r for r in LEDGER['entries']}
ID='p100-sup-new-amplification'
BUILD='1.0.0.2'
AUTHORED=json.loads((SOURCE/'data'/f'client-observations-{BUILD}.json').read_text())

class TestClientNumericAssets(unittest.TestCase):
    def test_reject_unsupported_inputs(self):
        for x,b,change in [
            ('p100-not-real',BUILD,{}), (ID,BUILD,{'anchor_version':'0.5.0'}),
            (ID,BUILD,{'entity':'Different'}), (ID,BUILD,{'sources':['evil.example']}),
            (ID,'0.5.5.10',{}), (ID,BUILD,{'notes':[], 'tables':[]}),
            (ID,BUILD,{'tables':[{'title':'Test','axis':'active-level','columns':['Test'],'rows':[[1,3]],'scope':'Test'}]}),
            (ID,BUILD,{'tables':[{'title':'Test','axis':'table-index','columns':['Test'],'rows':[[2,3],[1,4]],'scope':'Test'}]}),
        ]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                validate(x,{**AUTHORED[ID],**change},b,ROWS)

    def test_two_generations_and_fingerprints(self):
        with TemporaryDirectory() as tmp:
            root=Path(tmp); gen=root/'artifact'; authored=root/'authored'; (authored/'data').mkdir(parents=True)
            ap=authored/'data'/f'client-observations-{BUILD}.json'
            first={ID:deepcopy(AUTHORED[ID])}
            ap.write_text(json.dumps(first),encoding='utf-8')
            routes1, files1=assemble_client_numeric(authored,LEDGER)
            nextgen=deepcopy(first)
            nextgen[ID]['notes'].append(['Test fixture only','Additional 1%'])
            ap.write_text(json.dumps(nextgen),encoding='utf-8')
            routes2, files2=assemble_client_numeric(authored,LEDGER)
            self.assertNotEqual(list(files1),list(files2))
            for name,data in {**files1,**files2}.items():
                p=gen/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data)
            self.assertEqual(validate_client_numeric_output(gen,routes1,LEDGER),set(files1))
            self.assertEqual(validate_client_numeric_output(gen,routes2,LEDGER),set(files2))
            p=gen/next(iter(files1));p.write_bytes(b'wrong')
            with self.assertRaisesRegex(ValueError,'fingerprint mismatch'):
                validate_client_numeric_output(gen,routes1,LEDGER)

    def test_scoped_snipe_and_herald(self):
        snipe, herald = (AUTHORED[i] for i in ('p100-sk-5', 'p100-sk-15-herald-of-ash'))
        self.assertEqual(snipe['entity'], 'Snipe')
        self.assertEqual(herald['entity'], 'Herald of Ash')
        self.assertEqual([k for k,r in AUTHORED.items() if r['entity'] == 'Herald of Ash'],
                         ['p100-sk-15-herald-of-ash'])
        self.assertEqual([k for k,r in AUTHORED.items() if 'spirit-reservation-text' in r['sources']],
                         ['p100-sk-15-herald-of-ash'])
        self.assertEqual([k for k,r in AUTHORED.items() if 'mana-rate-cost-type' in r['sources']],
                         ['p100-sk-5'])
        self.assertEqual([n[0] for n in snipe['notes']],
                         ['Ordinary explosion radius', 'Frozen Explosion radius',
                          'Frozen Explosion damage conversion'])
        self.assertEqual(snipe['notes'][-1][1],
                         'Only the Frozen Explosion (Icy Blast) converts 100% of its Physical Damage to Cold. '
                         'This does not apply to the initial arrow or ordinary explosion.')
        self.assertEqual([n[0] for n in herald['notes']],
                         ['Overkill threshold', 'On-kill explosion radius', 'Base Spirit reservation'])
        self.assertEqual(herald['notes'][-1][1],
                         'The regular Herald of Ash gem reserves 30 Spirit before modifiers. '
                         'This does not apply to the item-granted version.')
        self.assertEqual(herald['tables'], [])
        [rate] = snipe['tables']
        self.assertEqual(rate['axis'], 'active-level')
        self.assertEqual(rate['title'], 'Base Mana per second while channelling')
        self.assertEqual(rate['columns'], ['Mana per second'])
        self.assertIn('not a cost per cast or release', rate['scope'])
        raw = [697, 792, 894, 1003, 1119, 1243, 1376, 1518, 1669,
               1830, 2002, 2185, 2380, 2587, 2808, 3042, 3292, 3557]
        self.assertEqual(rate['rows'], [
            [lvl, ((amount + 3) // 6) / 10] for lvl, amount in enumerate(raw, 3)
        ])

    def test_build_specific_routes(self):
        groups,files=assemble_client_numeric(SOURCE,LEDGER)
        current_routes = [i for k,v in groups.items() if k.startswith(BUILD+'-') for i in v[1:]]
        self.assertCountEqual(current_routes, AUTHORED.keys())
        history = json.loads((SOURCE/'data'/'client-observations-0.5.5.10.json').read_text())
        historical_routes = [i for k,v in groups.items() if k.startswith('0.5.5.10-') for i in v[1:]]
        self.assertEqual(len(historical_routes), 115)
        self.assertCountEqual(historical_routes, history.keys())

        # Pin each reviewed evidence cohort independently, including record contents.
        def fingerprint(records):
            return hashlib.sha256(json.dumps(
                records, sort_keys=True, ensure_ascii=False, separators=(',', ':')
            ).encode()).hexdigest()

        self.assertEqual(fingerprint(sorted(AUTHORED)),
                         '9d92672fa1887ed33dfc1f82d312f98e1b0f7fc9fb342c80c3d15586ca4bd440')
        for build, authored in ((BUILD, AUTHORED), ('0.5.5.10', history)):
            assembled = {}
            for key, (digest, *ids) in groups.items():
                if not key.startswith(build + '-'):
                    continue
                payload = json.loads(files[f'data/client-numerics/{key}.{digest}.json'])
                self.assertEqual(payload['build'], build)
                records = payload['records']
                self.assertEqual(list(records), ids)
                self.assertFalse(assembled.keys() & records.keys())
                assembled.update(records)
            self.assertEqual(assembled, authored)

        original_ids = {
            'p100-checked-olroth-s-conviction',
            'p100-sup-12-feeding-frenzy-ii',
            'p100-sup-12-ice-bite-i',
            'p100-sup-12-ice-bite-ii',
            'p100-sup-3',
            'p100-sup-3-brutality-ii',
            'p100-sup-4-garukhan-s-resolve',
            'p100-sup-5-cooldown-recovery-i',
            'p100-sup-5-cooldown-recovery-ii',
            'p100-sup-8',
            'p100-sup-8-ignite-ii',
            'p100-sup-8-ignite-iii',
            'p100-sup-9-atziri-s-allure',
            'p100-support-review-amanamu-s-tithe',
            'p100-support-review-chain-i',
            'p100-support-review-chain-ii',
            'p100-support-review-chain-iii',
            'p100-support-review-fist-of-war-iii',
        }
        historical_active_ids = {
            'p040-sk-spark',
            'p050-sk-1-earthquake',
            'p050-sk-2',
            'p050-sk-2-boneshatter',
            'p050-sk-2-freezing-salvo',
            'p050-sk-2-ice-shot',
            'p050-sk-2-lightning-arrow',
            'p050-sk-2-poisonburst-arrow',
            'p050-sk-2-rolling-slam',
            'p050-sk-2-toxic-growth',
            'p050-sk-ghost-dance',
            'p050-sk-time-of-need',
            'p050-sk-whirling-assault',
        }
        original = {i: history[i] for i in original_ids}
        additions = {i: row for i,row in history.items() if i not in original_ids | historical_active_ids}
        active = {i: history[i] for i in historical_active_ids}
        self.assertEqual(len(active), 13)
        self.assertEqual(sum(len(t['rows']) for r in active.values() for t in r['tables']), 460)
        self.assertEqual(fingerprint(active), 'caf25c5f086673752fce875e46514b8d683914aca1e3ccd5b6f6c0c2c541593d')
        self.assertEqual(len(original), 18)
        self.assertEqual(len(additions), 84)
        self.assertEqual(fingerprint(original), '396ef76a06ae6943fbaa19fc95e311263b4f29eced4312b64d17e793ca614604')
        self.assertEqual(fingerprint(additions), '6edd7e608e269a69215d3808b3b3ba7425d9053ddd392817808f5041e0cd73a9')
        for path, data in files.items():
            self.assertIn(hashlib.sha256(data).hexdigest(),path)
            self.assertLessEqual(len(data),48*1024)

if __name__=='__main__':
    unittest.main()
