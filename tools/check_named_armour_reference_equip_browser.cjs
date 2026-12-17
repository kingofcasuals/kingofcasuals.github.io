'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const width=Number(process.argv[3])||390;
const proof=require('../docs/poe2/data/item-named-armour-equip42.json').rows;
const holds={'unique:corpsewade:regular':'Corpsewade','unique:vis-mortis:regular':'Vis Mortis','unique:the-rat-cage:regular':'The Rat Cage'};
const dropOnly={
 'unique:innsmouth:regular':['Shabby Hood','innsmouth',2392],
 'unique:wings-of-caelyn:regular':['Rusted Greathelm','wings_of_caelyn',2381],
 'unique:luminous-pace:regular':['Straw Sandals','luminous_pace',2500],
};
(async()=>{
 const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const [id,p] of [...Object.entries(proof),...Object.entries(holds).map(([id,name])=>[id,{name}])]){
  const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  try{
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const card=page.getByRole('region',{name:p.name+' item details',exact:true});
   const section=card.locator('[data-current-unique-reference]');
   await section.waitFor({timeout:18000});
   if(holds[id])assert.equal(await section.getAttribute('data-named-armour-equip'),null);
   else if(Object.hasOwn(dropOnly,id)){
    const [base,slug,baseId]=dropOnly[id];
    assert.equal(p.namedEquip.level,1,id);
    assert.equal(p.base,base,id);
    assert.equal(await section.locator('.item-detail-base').innerText(),base,id);
    assert.equal(await section.getAttribute('data-named-armour-equip'),null,id);
    const summary=section.locator('.item-detail-requirements');
    assert.equal(await summary.count(),1,id);
    assert.match(await summary.innerText(),/^Base defence before modifiers: /,id);
    assert.doesNotMatch(await summary.innerText(),/(?:Equip requirements|Base requirements|Unique equip level):/i,id);
    const note=section.locator('[data-armour-equip-level-hold]');
    assert.equal(await note.count(),1,id);
    assert.equal(await note.evaluate(el=>el.firstChild.textContent.trim()),'Equip level unverified. In the 1.0 item data, level 1 is the base’s drop level.',id);
    assert.equal(await note.getByRole('link',{name:'Exact item and base data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/'+slug+'/#:~:text='+baseId,id);
   }else{
    assert.equal(await section.getAttribute('data-named-armour-equip'),'1.0.0b');
    assert.equal(await section.locator('.item-detail-base').innerText(),p.base);
    const node=section.locator('.item-detail-requirements');
    assert.equal(await node.count(),1);
    const expected=Object.entries({level:'level',strength:'Strength',dexterity:'Dexterity',intelligence:'Intelligence'}).flatMap(([k,label])=>p.namedEquip[k]?[k==='level'?label+' '+p.namedEquip[k]:p.namedEquip[k]+' '+label]:[]);
    assert.ok((await node.innerText()).startsWith('Equip requirements: '+expected.join(', ')),id);
    for(const [label,url]of [['Vaal equip requirements ↗',p.source],['PoE2DB equip requirements ↗',p.corroboration]])assert.equal(await section.getByRole('link',{name:label,exact:true}).getAttribute('href'),url,id);
   }
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,id);
   assert.deepEqual(errors,[]);
   console.log('PASS',engine,width,id);
  }finally{await page.close();}
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
