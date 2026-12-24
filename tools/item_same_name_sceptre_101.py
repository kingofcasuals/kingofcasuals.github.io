"""A separately attributed current same-name Sceptre report; not authority to reclassify the official armour record."""
import hashlib,json
from copy import deepcopy

SANDS_ID = 'unique:the-sands-of-time:regular'
PREDECESSOR_SHA256 = '0b73fa30bbb5dfa5742b12acb739def7049192f5d01a41151f5b07647b7ace8b'
SANDS_SCEPTRE_101 = {'version': '1.0.1',
 'name': 'The Sands of Time',
 'source_slot': 'Sceptre',
 'base': 'Chronal Sceptre',
 'source_unique_id': 491,
 'source_base_id': 2258,
 'base_metadata': 'Metadata/Items/Weapons/OneHandWeapons/Sceptres/FourSceptre12',
 'raw_source': 'https://vaal.tools/uniques/the_sands_of_time/',
 'raw_sha256': '0ec5cc0348d63d09cc4c98fb9c17c8480b41a670dce870fb24ec931fc6fe8235',
 'snapshot': '320dfed2fa05',
 'db_source': 'https://poe2db.tw/us/The_Sands_of_Time',
 'db_sha256': '996c33c3d4c1a21700ec810c05f01cc7cb87dadf172e8b2be9d71f488d278136',
 'nexus_source': 'https://exilenexus.com/poe2/uniques/the-sands-of-time',
 'nexus_sha256': 'a4b6f3565f91e1d20c333ed1c9692ecce0d341eede5850ec7544a904c0b2958b',
 'observed_date': '2026-12-24',
 'lines': ['Grants Transience.',
           'Grants Suspend in Time.',
           '70% reduced Spirit.',
           '4–6% increased Cast Speed for each different non-instant Spell cast Recently.',
           '3–4% increased Mana Regeneration Rate per 10 Reserved Spirit.',
           '10% increased Spell Damage per 10 Unreserved Spirit.',
           'Triggers Suspend in Time when you cast a Spell.'],
 'plain': 'Reserved Spirit helps Mana Regeneration; unreserved Spirit increases Spell Damage. The granted skill '
          'levels are unconfirmed.'}

def same_name_sceptre_101(key,envelope):
    if key!=SANDS_ID:
        return None
    record=envelope['record']
    digest=hashlib.sha256(json.dumps([record,envelope['sources']],ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()).hexdigest()
    if not (envelope['id']==key and digest==PREDECESSOR_SHA256
            and (record['name'],record['kind'],record['slot'],record['variant'])==('The Sands of Time','unique','Body armour','regular')
            and not any(record.get(k) for k in ('aliases','identity_evidence','current_item_reference','renamed_to','withdrawn_filter_notice'))
            and not any(k in envelope for k in ('unique_art','art_id','nonunique_art','current_unique_profile','current_projected_tooltip','current_item_reference'))):
        raise ValueError('Wrong exact same-name Sands of Time source or artwork scope')
    return deepcopy(SANDS_SCEPTRE_101)
