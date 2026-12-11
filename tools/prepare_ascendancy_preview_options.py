"""Regenerate the nine multiple-choice UI records from the pinned official export."""
from pathlib import Path
import re,sys,json,hashlib
from urllib.parse import quote
root=Path(__file__).resolve().parents[1]/'docs/poe2'
raw=Path(sys.argv[1]).read_bytes()
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(raw)=='765bcfa6f95d7361d8f0dbd820a38b32fe0a02ecf616bfbac75eba4b8e0f5966'
rows={}
for id,n in json.loads(raw)['nodes'].items():
    if not(n.get('ascendancyId') and n.get('name') and not n.get('stats') and not n.get('isAscendancyStart')):
        continue
    rows[id]=[n['id'],[[v['effect'],v['stats'], bool(v.get('grantedSkill') or any('Grants Item:' in s for s in v['stats']))] for v in n['variantEffects']]]
assert len(rows)==9 and sum(len(v[1]) for v in rows.values())==30
const='const OFFICIAL_PREVIEW_OPTIONS='+json.dumps(rows,ensure_ascii=False,separators=(',',':'))+';'
helper="""function appendOfficialPreviewOptions(parent,id,make,clean){
 const options=OFFICIAL_PREVIEW_OPTIONS[id]?.[1];if(!options)return false;
 const box=make('details');box.dataset.previewOptionCount=options.length;
 box.append(make('summary','View '+options.length+' choices · GGG 1.0 preview'));
 const list=make('ol');
 for(const [id,lines,grant] of options){
  const item=make('li');item.dataset.previewOptionId=id;const effects=make('ul');
  for(const line of lines)effects.append(make('li',clean(line).replace(/\\s+/g,' ')));
  item.append(effects);
  if(grant)item.append(make('p','Full item or skill details are not shown in this preview.'));
  list.append(item);
 }
 box.append(list);parent.append(box);return true;
}
"""
def constant(s,anchor):
    if 'const OFFICIAL_PREVIEW_OPTIONS=' in s:
        return re.sub(r'^const OFFICIAL_PREVIEW_OPTIONS=.*;$',lambda _:const,s,count=1,flags=re.M)
    assert s.count(anchor)==1
    return s.replace(anchor,const+'\n'+helper+anchor)
guide=root/'guide.js'; s=guide.read_text()
new='const OFFICIAL_PREVIEW_OPTIONS=' not in s
s=constant(s,'function addOfficialPreviewStats() {')
if new:
    s=s.replace('const nodes=entry.nodes.filter(n=>!n.start&&Boolean(n.notable)===notable&&n.stats?.length);','const choicesFor=n=>Object.keys(OFFICIAL_PREVIEW_OPTIONS).find(key=>OFFICIAL_PREVIEW_OPTIONS[key][0]===n.id);\n         const nodes=entry.nodes.filter(n=>!n.start&&Boolean(n.notable)===notable&&(n.stats?.length||choicesFor(n)));')
    s=s.replace('desc.append(lines);list.append(term,desc);','if(n.stats.length)desc.append(lines);\n           appendOfficialPreviewOptions(desc,choicesFor(n),make,display);list.append(term,desc);',1)
    s=s.replace('n.missingText&&!n.start).map','n.missingText&&!n.start&&!Object.values(OFFICIAL_PREVIEW_OPTIONS).some(row=>row[0]===n.id)).map',1)
    s=s.replace("}else detail.append(add('p','No standalone stat text in this index.'));","}else if(!Object.hasOwn(OFFICIAL_PREVIEW_OPTIONS,id))detail.append(add('p','No standalone stat text in this index.'));\n  appendOfficialPreviewOptions(detail,id,add,display);",1)
guide.write_text(s)
p=root/'passive-map/index.html'; h=p.read_text()
name=re.search(r'<script type="module" src="(map\.[a-f0-9]{64}\.js)">',h)[1]
m=p.with_name(name).read_text(); new_map='const OFFICIAL_PREVIEW_OPTIONS=' not in m
m=constant(m,'function show(id,{center=false,focus=false}={}){')
if new_map:
    needle="target.append(n[3].length?list:el('p','No standalone stat text in this index.'));"
    assert needle in m
    m=m.replace(needle,"if(n[3].length)target.append(list);else if(!Object.hasOwn(OFFICIAL_PREVIEW_OPTIONS,id))target.append(el('p','No standalone stat text in this index.'));\n appendOfficialPreviewOptions(target,id,el,clean);")
m=m.encode(); name2='map.'+sha(m)+'.js'
p.with_name(name2).write_bytes(m);p.write_text(h.replace(name,name2))
print(name2)
