'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const src=require('../docs/poe2/data/item-catalogue-1.0.0.json').items;
const slots=new Set(['Spear','One Hand Mace','Two Hand Mace','Quarterstaff','Wand','Staff']);
const rows=Object.entries(require('../docs/poe2/data/item-properties-1.0.json')).filter(([id,ls])=>
 slots.has(src[id].slot)&&src[id].kind==='base'&&ls.every(l=>l[2].startsWith('https://poe2db.tw/us/')));
assert.equal(rows.length,53);
for (const [slot,n] of [['Spear',13],['One Hand Mace',2],['Two Hand Mace',12],['Quarterstaff',5],['Wand',11],['Staff',10]])
 assert.equal(rows.filter(([id])=>src[id].slot===slot).length,n);
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [390,1920]){
   const p=await b.newPage({viewport:{width,height:820},reducedMotion:'reduce'});p.setDefaultTimeout(12000);
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const detail=name=>p.getByRole('button',{name:'Details for '+name,exact:true});
   const panel=name=>p.getByRole('region',{name:name+' item details',exact:true});
   for(const [id,stats] of rows){
    const name=src[id].name;
    await p.goto(base+'#item='+encodeURIComponent(id));
    const pane=panel(name),section=pane.locator('[data-reviewed-properties]');
    const retired=new Set(['base:waxing-quarterstaff:regular','base:bladed-quarterstaff:regular','base:guardian-quarterstaff:regular']).has(id);
    const heading=section.getByRole('heading',{name:retired?'Archived item reference':/1\.0 base stats/});
    await heading.waitFor();
    assert.deepEqual(await section.locator('dt').allTextContents(),stats.map(([label])=>label),name);
    assert.deepEqual(await section.locator('dd').evaluateAll(nodes=>nodes.map(el=>[...el.childNodes]
      .filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent).join('').trim())),stats.map(([,value])=>value),name);
    const retireNotice=pane.locator('[data-item-retired-quarterstaff]');
    if(retired){
     assert.equal(await heading.getByRole('link').count(),0,name);
     assert.equal(await retireNotice.count(),1,name);
     const link=await retireNotice.getByRole('link',{name:'Read GGG filter notice ↗',exact:true}).getAttribute('href');
     assert.ok(link.startsWith('https://pathofexile2.com/news/1420#:~:text='),link);
     assert.match(await retireNotice.innerText(),/Removed from the 1\.0 loot filter\. These older stats don’t tell us if the item can still drop\./);
     assert.equal(await pane.locator('[data-base-reference], [data-item-base-observation]').count(),0,name);
    }else{
     assert.equal(await retireNotice.count(),0,name);
     assert.equal(await heading.getByRole('link').getAttribute('href'),stats[0][2],name);
    }
    const spearProof={
     "base:hardwood-spear:regular":["2098","https://vaal.tools/items/spear_hardwood_spear/"],
     "base:ironhead-spear:regular":["2099","https://vaal.tools/items/spear_ironhead_spear/"],
     "base:steelhead-spear:regular":["2815","https://vaal.tools/items/spear_steelhead_spear/"],
     "base:orichalcum-spear:regular":["3695","https://vaal.tools/items/spear_orichalcum_spear/"]
    }[id],spear=section.locator('[data-spear-throw-frenzy101]');
    if(spearProof){
     await spear.waitFor();
     assert.equal(await spear.count(),1,id);
     assert.equal(await spear.getAttribute('data-spear-throw-frenzy101'),spearProof[0],id);
     assert.match(await spear.innerText(),/^Spear Throw is built in\. If you have a Frenzy Charge, throwing consumes it and the spear explodes at the end of its flight\./);
     assert.deepEqual(await spear.getByRole('link').evaluateAll(xs=>xs.map(a=>[a.textContent,a.href,a.target,a.rel])),[
      ['Spear Throw · 1.0.1 skill data ↗','https://vaal.tools/skills/spear_throw/','_blank','noopener noreferrer'],
      ['1.0.1 base data ↗',spearProof[1],'_blank','noopener noreferrer']
     ],id);
     assert.doesNotMatch(await spear.innerText(),/Requires level|skill level|obtainable|drop level|DPS/i,id);
    }else assert.equal(await spear.count(),0,id+' no unverified grant transfer');
    assert.doesNotMatch(await section.innerText(),/obtainable|drops from|drop level/i,name);
   }
   for(const [id,name] of [['base:barbed-spear:runeforged','Runeforged Barbed Spear'],['unique:saitha-s-spear:regular',"Saitha's Spear"]]){
    await p.goto(base+'#item='+encodeURIComponent(id));
    const pane=panel(name);
    await pane.waitFor();
    await pane.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});
    assert.equal(await pane.locator('[data-spear-throw-frenzy101]').count(),0,id);
   }
   await p.goto(base+'#items');
   const q=p.getByRole('combobox',{name:'Search item catalogue',exact:true});
   for(const [name,id,selector,reference] of [
    ['Grasping Ring','base:grasping-ring:regular','dd','https://poe2db.tw/us/Grasping_Ring'],
    ['Evergrasping Ring','unique:evergrasping-ring:regular','li','https://poe2db.tw/us/Evergrasping_Ring'],
   ]){
    await q.fill(name);
    await detail(name).waitFor();
    assert.equal(await detail(name).count(),1);
    assert.equal(await detail(name).getAttribute('data-item-id'),id);
    await detail(name).click();
    const box=panel(name),section=box.locator('[data-reviewed-properties]');
    await section.locator(selector).first().waitFor();
    const text=await section.innerText();
    assert.equal(await section.locator('a[href="'+reference+'"]').count(),1,name);
    if(name==='Grasping Ring'){
     assert.match(text,/This item gains bonuses from Socketed Items as though it was Gloves/);
     assert.doesNotMatch(text,/Drops from[^\n]*40/);
     const equip=box.locator('[data-base-reference]').filter({hasText:/Requires level 40/});
     assert.equal(await equip.count(),1);
     assert.equal(await equip.getByRole('link').getAttribute('href'),"https://poe2db.tw/us/Rings#:~:text=Grasping%20Ring,Gloves");
    }else{
     assert.match(text,/Cast Speed/);
     assert.doesNotMatch(text,/as though it was Gloves/);
     assert.equal(await section.locator('a[href="https://poe2db.tw/us/Grasping_Ring"]').count(),0);
    }
   }
   await p.close();
  }
 }finally{await b.close();}
 console.log('PASS:',engine,'53 precise 1.0 card/source mappings at phone and desktop widths; separate Grasping and Evergrasping.');
})().catch(e=>{console.error(e);process.exitCode=1;});
