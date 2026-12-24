"""Check exact four 1.0.1 partial cards in an emitted gaming artifact."""
import hashlib
import json
import sys
from pathlib import Path

root=Path(sys.argv[1])
index=json.loads((root/'data/item-catalogue/index.json').read_text())
rows={x['id']:x for x in index['items']}
for key,name,slot,source,link in [
 ('unique:goldshaper:regular','Goldshaper','One Hand Mace','ggg-101-goldshaper','https://poe2db.tw/us/Goldshaper'),
 ('unique:caged-mammoth:regular','Caged Mammoth','Gloves','ggg-101-caged-mammoth','https://poe2db.tw/us/Caged_Mammoth')]:
    row=rows[key]
    assert (row['name'],row['slot'],row['kind'],row['variant'],row['item_coverage'])==(name,slot,'unique','regular','partial')
    raw=(root/row['detail']['url']).read_bytes()
    assert hashlib.sha256(raw).hexdigest()==row['detail']['sha256']
    envelope=json.loads(raw)
    assert envelope['id']==key
    record=envelope['record']
    assert set(record['fields'])=={'documented_update'}
    assert record['change_source']==source==record['fields']['documented_update']['source']
    assert record['item_card_reference']==link
    official=envelope['sources'][source]
    assert official['item_keys']==[key] and official['version']=='1.0.1' and official['url']=='https://pathofexile2.com/community/post/24252'
    assert not ('art' in row or 'artwork' in row or 'current_item_reference' in record)
for key in ('base:construct-hammer:regular','base:titan-mitts:regular'):
    assert key in rows
    assert 'patch101' not in rows[key]
    assert 'ggg-101-goldshaper' not in (root/rows[key]['detail']['url']).read_text()
    assert 'ggg-101-caged-mammoth' not in (root/rows[key]['detail']['url']).read_text()
ledger=json.loads((Path(__file__).parents[1]/'docs/poe2/ledger.json').read_text())
for key,name,level,link in [
 ('p101-sup-new-toxic-residue','Toxic Residue',3,'https://poe2db.tw/us/Toxic_Residue'),
 ('p101-sup-new-scattered-fragments','Scattered Fragments',5,'https://poe2db.tw/us/Scattered_Fragments')]:
    [r]=[r for r in ledger['entries'] if r['id']==key]
    assert (r['entity'],r['ver'],r['cat'],r['verdict'])==(name,'1.0.1','Support Gems','NEW')
    assert r['properties_pending'] is True and not r.get('reviewed')
    assert '1.0.1 community game data' in r['detail'] and f'Level {level} Uncut' in r['detail']
    assert ('15% more Poison magnitude' if level==3 else '30% more projectile speed') in r['plain']
    exact_source = ('https://vaal.tools/gems/toxic_residue/' if level==3 else 'https://vaal.tools/gems/scattered_fragments/')
    assert any(ref=={'name':name+' – 1.0.1 community gem data','url':exact_source,'kind':'verified'} for ref in r['references'])
    assert {x['url'] for x in r['references']}=={'https://pathofexile2.com/community/post/24252','https://pathofexile2.com/en/community/post/11223',link,exact_source}
    assert not any(r2['entity']==name and r2['ver']!='1.0.1' for r2 in ledger['entries'])
assert next(p for p in ledger['patches'] if p['ver']=='1.0.1')['partial_index'] is True
print('PASS: exact four new 1.0.1 partial cards, source boundaries, ordinary negatives, and no inferred stats.')
