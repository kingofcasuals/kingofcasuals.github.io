"""Offline authority and isolated build checks for ordinary caster grant levels."""
import copy
import json
import sys
from pathlib import Path
from build_item_catalogue import (regular_caster_grant_baseline, caster_grant_authority,
    ordinary_shrine_grant_alternatives, shrine_sceptre_authority, SHRINE_SCEPTRE_ID)

def main(preview):
    directory=preview/'data/item-catalogue'
    index=json.loads((directory/'index.json').read_text())
    authority=caster_grant_authority()
    seen=set()
    seen_shrine=False
    for entry in index['items']:
        if 'detail' not in entry:
            continue
        envelope=json.loads((preview/entry['detail']['url']).read_text())
        if 'current_shrine_grant_alternatives' in envelope:
            assert not seen_shrine and envelope['id']==SHRINE_SCEPTRE_ID
            sh=envelope['record']; sh_review=envelope['reviewed']
            assert ordinary_shrine_grant_alternatives(envelope['id'],sh,sh_review)==shrine_sceptre_authority()==envelope['current_shrine_grant_alternatives']
            assert len(envelope['current_shrine_grant_alternatives'])==3
            for mutated in ({**sh,'variant':'runemastered'},{**sh,'aliases':['Impurity']},{**sh,'equip_requirement':{}},{**sh,'historical_identity':True}):
                try:
                    ordinary_shrine_grant_alternatives(envelope['id'],mutated,sh_review)
                except ValueError:
                    pass
                else:
                    raise AssertionError('Allowed mismatch for Shrine Sceptre alternatives')
            seen_shrine=True
        if 'current_caster_grant_baseline' not in envelope:
            continue
        key=envelope['id']
        assert key in authority and key not in seen, key
        seen.add(key)
        record, reviewed=envelope['record'],envelope['reviewed']
        assert regular_caster_grant_baseline(key, record, reviewed)==envelope['current_caster_grant_baseline']
        for field, value in (('historical_identity',True),('renamed_to','different'),('variant','runeforged'),('kind','unique'),('name','Wrong'),('slot','Amulet')):
            try:
                regular_caster_grant_baseline(key,{**record,field:value},reviewed)
            except ValueError:
                pass
            else:
                raise AssertionError((key,field))
        stale=copy.deepcopy(reviewed)
        alternate=copy.deepcopy(record)
        if key=='base:rending-staff:regular':
            alternate['fields']['granted_skill']['value']='Soulrend'
        else:
            next(row for row in stale if row[0]=='Granted skill')[1]='Wrong'
        try:
            regular_caster_grant_baseline(key,alternate,stale)
        except ValueError:
            pass
        else:
            raise AssertionError(key)
    assert seen==set(authority) and seen_shrine
    print(f'PASS: {len(seen)} exact compiled projections, no other compiled aliases/variants, seven rejected join mutations per identity.')

if __name__=='__main__':
    main(Path(sys.argv[1]))
