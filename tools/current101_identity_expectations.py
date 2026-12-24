"""Exact current8 expansion over the prior 1.0.0c catalogue, not a loosened count.
Historical identities and their compiled detail hashes are pinned from the exact
1914-record predecessor at each existing range/charge fixture stage.
"""
import hashlib
import json
from item_new_regular_uniques15 import NEW_REGULAR_UNIQUES15

CURRENT8 = {
    'base:enriched-bloodstone-amulet:regular': ('Enriched Bloodstone Amulet','base','Amulet','regular','ggg-101-enriched-bloodstone'),
    'base:enriched-crimson-amulet:regular': ('Enriched Crimson Amulet','base','Amulet','regular','ggg-101-enriched-crimson'),
    'base:exquisite-vest:runeforged': ('Exquisite Vest','base','Body armour','runeforged','ggg-101-exquisite-vest-evasion'),
    'crafting:bloodbound-essence:regular': ('Bloodbound Essence','crafting','Essence','regular','ggg-101-bloodbound-essence'),
    'crafting:essence-of-the-sanguar:regular': ('Essence of the Sanguar','crafting','Essence','regular','ggg-101-essence-sanguar'),
    'socketable:bat-idol:regular': ('Bat Idol','socketable','Idol','regular','ggg-101-bat-idol'),
    'unique:caged-mammoth:regular': ('Caged Mammoth','unique','Gloves','regular','ggg-101-caged-mammoth'),
    'unique:goldshaper:regular': ('Goldshaper','unique','One Hand Mace','regular','ggg-101-goldshaper'),
}
# Before/after quiver fixtures differ by exactly nine ordinary quivers.
PREDECESSOR_IDS = {
    1914: 'b8e3e33500751503d71e493892912686b220192eaebe6179b6e125de7800362d',
    1905: 'e8ac560e5ac8250331853811dd22ea334e9c681b5c01e4fc55c61e7d9b0e8707',
}
HISTORICAL = {
    573: ('b62d96938a98e9edf68f9dfcf3399d811ccfdc4b1793679d2049984462c642b3',
          '26bb947474a74572ddb35cd1037f39451520ca3c96478f99f66fa56a72bc271f'),
    542: ('552a8a512ec88734c1851273fac78d2b074da87683327cc1f665d244bcc9ac7c',
          'b67fd42ad87c66b2af895d9f98fe2ecf180b3037f06ff1e867daf1f83cdfcbc4'),
}

def _digest(value):
    return hashlib.sha256(json.dumps(value,sort_keys=True,separators=(',',':')).encode()).hexdigest()

def assert_current8(cat, rows, predecessor_count, historical_count):
    if isinstance(rows,list):
        assert len(rows)==len({r['id'] for r in rows})
        rows={r['id']:r for r in rows}
    assert len(CURRENT8)==8
    assert set(NEW_REGULAR_UNIQUES15)<=set(rows)
    for k,pin in NEW_REGULAR_UNIQUES15.items():
        assert cat['items'][k]==pin['seed'] and all(rows[k][x]==pin['seed'][x] for x in ('name','kind','slot','variant','change_evidence')) and not rows[k].get('historical_identity'),k
    rows={k:v for k,v in rows.items() if k not in NEW_REGULAR_UNIQUES15}
    assert len(rows)==predecessor_count+len(CURRENT8)
    assert set(CURRENT8)<=set(rows)
    assert _digest(sorted(set(rows)-set(CURRENT8)))==PREDECESSOR_IDS[predecessor_count]
    historical={k:r for k,r in rows.items() if r.get('historical_identity')}
    assert len(historical)==historical_count
    assert len(rows)-len(historical)==predecessor_count-historical_count+len(CURRENT8)
    assert _digest(sorted(historical))==HISTORICAL[historical_count][0]
    assert _digest({k:r['detail']['sha256'] for k,r in historical.items()})==HISTORICAL[historical_count][1]
    for k,(name,kind,slot,variant,sid) in CURRENT8.items():
        row=rows[k]; record=cat['items'][k]; source=cat['sources'][sid]
        assert tuple(row[x] for x in ('name','kind','slot','variant'))==(name,kind,slot,variant),k
        assert tuple(record[x] for x in ('name','kind','slot','variant','change_source'))==(name,kind,slot,variant,sid),k
        assert row['change_evidence']==record['change_evidence']=='documented_change'
        assert not row.get('historical_identity') and not record.get('identity_evidence')
        assert not any(record.get(x) for x in ('historical_socketable_only','historical_accessory_only','historical_consumable_only'))
        assert (source['kind'],source['version'],source['url'],source['item_keys'])==('official','1.0.1','https://pathofexile2.com/community/post/24252',[k]),k
