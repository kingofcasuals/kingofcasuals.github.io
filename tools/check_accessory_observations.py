"""Exercise accepted and rejected exact accessory observations without rebuilding Pages."""
from copy import deepcopy
from pathlib import Path
from build_item_catalogue import load_accessory_observations, compile_accessory_observations, decode
root=Path(__file__).resolve().parent.parent/'docs/poe2'
def data(name):
    return decode((root/'data'/name).read_text(encoding='utf-8'))
package=load_accessory_observations(root)
items=data('item-catalogue-1.0.0.json')['items']
reviewed=data('item-properties-1.0.json')
facts=data('item-current-unique-facts.json')
result=compile_accessory_observations(items,facts,reviewed,package)
assert len(result)==18 and sum(len(rows)-len(reviewed.get(id_,[])) for id_,rows in result.items())==62
def has(key,label,value):
    return any(x[:2]==[label,value] for x in result['unique:'+key+':regular'])
assert has('icefang-s-orbit','Added Physical Damage to Attacks (built-in)','1 to 4')
assert has('nighthowl','Granted skill (built-in)','Shred')
assert has('siegebreaker','Granted skill (built-in)','Bunkerbuster')
assert has('the-taming','All Elemental Resistances (built-in)','+7–10%')
assert has('the-taming','Additional all Elemental Resistances','+10–20%')
assert has('bijouborne','Additional Charm Slots','+2')
assert not any(x[0]=='Required level' for x in result['unique:ingenuity:regular'])
grip_id='unique:grip-of-kulemak:regular'
assert [x[:2] for x in result[grip_id]]==[
    ['How to get it','Abyss: Can drop from Vessel of Kulemak.'],
    ['Abyssal Wasting (built-in)','Inflict Abyssal Wasting on Hit'],
    ['Presence Area of Effect','20–30% reduced'],
    ['Light Radius','20–30% reduced'],
]
assert not any(x[0]=='Required level' or 'Desecrated' in x[1] for x in result[grip_id])
for mutation in ('wrong_name','wrong_prior','wrong_source','bad_duplicate'):
    altered=deepcopy(package); key='unique:icefang-s-orbit:regular'; row=altered['items'][key]
    if mutation=='wrong_name': row['name']='Not Icefang'
    if mutation=='wrong_prior': row['prior']=[['Fake','1','https://poe2db.tw/us/Icefang_Orbit']]
    if mutation=='wrong_source': row['rows'][0][2]='https://invalid.example/'
    if mutation=='bad_duplicate': row['rows'].append(row['rows'][-1])
    try:
        compile_accessory_observations(items,facts,reviewed,altered)
    except ValueError:
        pass
    else:
        raise AssertionError(mutation)
print('PASS exact 18 accessory observations, eight source-hold positives and four rejection controls.')
