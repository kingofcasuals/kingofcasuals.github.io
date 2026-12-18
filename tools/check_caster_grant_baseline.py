"""Offline authority and isolated build checks for ordinary Staff grant levels."""
import copy
import json
import sys
from pathlib import Path
from build_item_catalogue import regular_staff_grant_baseline, staff_grant_authority

def main(preview):
    directory=preview/'data/item-catalogue'
    index=json.loads((directory/'index.json').read_text())
    authority=staff_grant_authority()
    seen=set()
    for entry in index['items']:
        if 'detail' not in entry:
            continue
        envelope=json.loads((preview/entry['detail']['url']).read_text())
        if 'current_caster_grant_baseline' not in envelope:
            continue
        key=envelope['id']
        assert key in authority and key not in seen, key
        seen.add(key)
        record, reviewed=envelope['record'],envelope['reviewed']
        assert regular_staff_grant_baseline(key, record, reviewed)==envelope['current_caster_grant_baseline']
        for field, value in (('historical_identity',True),('renamed_to','different'),('variant','runeforged'),('kind','unique'),('name','Wrong')):
            try:
                regular_staff_grant_baseline(key,{**record,field:value},reviewed)
            except ValueError:
                pass
            else:
                raise AssertionError((key,field))
        stale=copy.deepcopy(reviewed)
        next(row for row in stale if row[0]=='Granted skill')[1]='Wrong'
        try:
            regular_staff_grant_baseline(key,record,stale)
        except ValueError:
            pass
        else:
            raise AssertionError(key)
    assert seen==set(authority)
    print('PASS: exact five compiled projections, no other compiled aliases/variants, six rejected join mutations per identity.')

if __name__=='__main__':
    main(Path(sys.argv[1]))
