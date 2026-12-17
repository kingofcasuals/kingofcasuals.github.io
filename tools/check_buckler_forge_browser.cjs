'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of (process.argv[3]?[+process.argv[3]]:[320,1920])){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await p.route('**/*',r=>r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
   async function open(id,name){
    await p.goto(base+'#item='+encodeURIComponent(id));
    const panel=p.getByRole('region',{name:name+' item details',exact:true});
    await panel.waitFor();
    await p.waitForFunction(id=>{
     const node=document.getElementById('item-panel-'+id)?.querySelector('[aria-live="polite"]');
     return !!node?.innerText.trim()&&!/Loading item details|Unable to load item details/i.test(node.innerText);
    },id);
    return panel;
   }
   const values=[
    ['calgyra-s-arc',"Calgyra's Arc",'Ornate',5611],
    ['sunsplinter','Sunsplinter','Array',5612],
    ['rondel-de-ezo','Rondel de Ezo','Plated',5607],
    ['dunkelhalt','Dunkelhalt','Leather',5605],
   ];
   for(const [slug,name,base,id] of values){
    const panel=await open('unique:'+slug+':regular',name);
    const details=panel.locator('[data-named-forge-outcomes]');
    await details.waitFor();assert.equal(await details.count(),1);
    assert.equal(await details.getAttribute('open'),null);
    const original=panel.locator("[data-current-item-reference] dt").filter({hasText:/^Parry ↗$/});
    assert.deepEqual(await original.allTextContents(),["Parry ↗"]);
    await details.locator('summary').click();
    const outcome=details.locator('[data-named-forged-base-id="'+id+'"] a');
    assert.equal(await outcome.innerText(),'Runemastered '+base+' Buckler ↗');
    assert.equal(await outcome.getAttribute('href'),'https://vaal.tools/items/buckler_runemastered_'+base.toLowerCase()+'_buckler/');
    assert.equal(await details.getByRole('link',{name:'Recipe records ↗'}).getAttribute('href'),'https://poe2db.tw/us/Runemastered_'+base+'_Buckler');
    assert.match(await details.innerText(),/Runemastered Buckler keeps Parry/);
   }
   for(const [id,name] of [['base:ornate-buckler:regular','Ornate Buckler'],['unique:stalwart-ode:regular','Stalwart Ode']]){
    const p=await open(id,name);assert.equal(await p.locator('[data-named-forged-base-id]').count(),0);
   }
   for(const [id,name,count] of [['unique:duality:regular','Duality',3],['unique:agnar:regular','Agnar',4]]){
    const p=await open(id,name);assert.equal(await p.locator('[data-named-forge-outcomes] ol li').count(),count);
    assert.equal(await p.locator('[data-named-forged-base-id]').count(),0);
   }
   const tabula=await open('unique:tabula-rasa:regular','Tabula Rasa');
   assert.equal(await tabula.locator('[data-item-armour-named-requirements]').getByText('Required level',{exact:true}).count(),0);
   assert.equal(await tabula.locator('[data-tabula-drop-level-hold]').count(),1);
   assert.match(await tabula.innerText(),/Jewel Sockets: 6/);
   const fallen=await open('unique:the-fallen-formation:regular','The Fallen Formation');
   const variants=fallen.locator('[data-fallen-formation-alternatives]');
   await variants.waitFor();await variants.locator('summary').click();
   assert.match(await variants.innerText(),/10–15% of your main-hand weapon’s damage/);
   assert.match(await variants.innerText(),/2–4% of your maximum Life per second and Mana equal to 2–4%/);
   for(const [slug,name,sel] of [['pillar-of-the-caged-god','Pillar of the Caged God','[data-pillar-equip-hold]'],['the-blood-thorn','The Blood Thorn','[data-blood-thorn-equip-hold]']]){
    const p=await open('unique:'+slug+':regular',name);
    assert.equal(await p.locator('[data-item-weapon-equip]').getByText('Required level',{exact:true}).count(),0);
    assert.equal(await p.locator(sel).count(),1);
   }
   await p.close();console.log('PASS',engine,width,'four exact Buckler outcomes, Parry, unaffected forge siblings and existing evidence holds');
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
