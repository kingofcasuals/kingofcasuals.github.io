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
assert len(result)==92 and sum(len(rows)-len(reviewed.get(id_,[])) for id_,rows in result.items())==249
def has(key,label,value):
    return any(x[:2]==[label,value] for x in result['unique:'+key+':regular'])
assert has('icefang-s-orbit','Added Physical Damage to Attacks (built-in)','1 to 4')
assert has('nighthowl','Granted skill (built-in)','Shred')
assert has('siegebreaker','Granted skill (built-in)','Bunkerbuster')
assert has('the-taming','All Elemental Resistances (built-in)','+7–10%')
assert has('the-taming','Additional all Elemental Resistances','+10–20%')
assert has('bijouborne','Additional Charm Slots','+2')
assert not any(x[0]=='Required level' for x in result['unique:ingenuity:regular'])
assert not any('Desecrated' in x[1] for x in result['unique:grip-of-kulemak:regular'])
# The only reductions from 93/251 are the two ambiguous Level 1
# displays. Neither should remove the other named effects or historical identity.
touch='unique:kalandra-s-touch:regular'
grip='unique:grip-of-kulemak:regular'
assert touch not in package['items'] and touch not in result
assert reviewed[touch]==[['Effect','Reflects the opposite ring.','https://poe2db.tw/us/Kalandras_Touch']]
grip_source='https://poe2db.tw/us/Grip_of_Kulemak'
grip_prior=[['How to get it','Abyss: Can drop from Vessel of Kulemak.',grip_source+'#:~:text=Drops%20from%20Vessel%20of%20Kulemak']]
assert reviewed[grip]==grip_prior
assert result[grip]==grip_prior+[
    ['Abyssal Wasting (built-in)','Inflict Abyssal Wasting on Hit',grip_source],
    ['Presence Area of Effect','20–30% reduced',grip_source],
    ['Light Radius','20–30% reduced',grip_source],
]
for k,slug in [(touch,'kalandras-touch'),(grip,'grip-of-kulemak')]:
    row=items[k]
    assert row['slot']=='Ring' and row['variant']=='regular' and row['change_evidence']=='no_documented_change'
    assert row['identity_evidence']=={
        'archive_name':row['name'],'build':'0.5.5.5','corroboration':'https://pathofmuffins.com/uniques/'+slug,
        'origin':'https://exiledb.com/uniques/'+slug,'status':'historical','version':'0.5.5',
    }
    assert not any(line[0]=='Required level' for line in result.get(k,reviewed[k]))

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
assert has('waistgate', 'Required level (standard Heavy Belt)', '50')
assert has('eshtera-s-path', 'Required level (current Sapphire-jewel variant)', '40')
for slug in ('igniferis', 'cat-o-nine-tails', 'darkness-enthroned', 'ingenuity', 'mageblood', 'shavronne-s-satchel'):
    k='unique:'+slug+':regular'
    assert not any(row[0].startswith('Required level') for row in result.get(k,reviewed.get(k,[]))), k
for slug, label_or_level, position in (('waistgate','65',1), ('eshtera-s-path','Required level',0)):
    altered=deepcopy(package)
    altered['items']['unique:'+slug+':regular']['rows'][0][position]=label_or_level
    try:
        compile_accessory_observations(items,facts,reviewed,altered)
    except ValueError:
        pass
    else:
        raise AssertionError(slug)
print('PASS exact 92 accessory observations, two exact Level 1 holds with preserved Ring effects and history, six other equip holds, and six rejection controls.')
