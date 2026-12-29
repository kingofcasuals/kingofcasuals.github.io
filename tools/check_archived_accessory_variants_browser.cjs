'use strict';
const assert=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const old='Older built-in modifiers (0.5.5.10)';
const ring=['Fire and Cold Resistance','Fire and Lightning Resistance','Cold and Lightning Resistance'].map(q=>
  [q,['+12–16% to '+q.replace(/Resistance$/,'Resistances')]]);
const flat='+30–40 to maximum Runic Ward',stun='20–30% increased Stun Threshold';
const chains=[['Maximum Cold Resistance',[flat,'+2–3% to Maximum Cold Resistance']],
 ['Cold Skill Levels',[flat,'+1–2 to Level of all Cold Skills']],['Increased Maximum Runic Ward',['15–20% increased maximum Runic Ward']]];
const belts=[['Life Flask Recovery to Runic Ward',[stun,'15–25% Life Recovery from Flasks also applies to Runic Ward']],
 ['Runic Ward Regeneration',[stun,'20–40% increased Runic Ward Regeneration Rate']],
 ['Runic Ward Overflow',[stun,'Runic Ward recovery can Overflow maximum Runic Ward']],
 ['Flask Charge Generation',[stun,'Flasks gain 0.5–1 charges per Second']]];
const families=[['Two-Stone Ring','regular',ring],['Veridical Chain','runemastered',chains],['Heavy Belt','runemastered',belts]];
const slug=t=>t.toLowerCase().replace(/[^a-z0-9]+/g,'-');
const id=(n,v,q)=>'base:'+slug(n)+'-'+slug(q)+':'+v;
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{
  for(const width of [390,1920]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});page.setDefaultTimeout(25000);
   await page.route('**/*',r=>r.request().url().startsWith(base)&&!['image','media','font'].includes(r.request().resourceType())?r.continue():r.abort());
   const results=page.locator('button[data-item-id]'),q=page.getByRole('combobox',{name:'Search item catalogue'});
   const scope=page.getByRole('combobox',{name:'Version'}),searchRoute=base+'#items';
   const show=page.getByRole('button',{name:'Show items',exact:true}),hide=page.getByRole('button',{name:'Hide items',exact:true});
   const firstId=id('Two-Stone Ring','regular',ring[0][0]);
   await page.goto(base+'#item='+encodeURIComponent(firstId),{waitUntil:'domcontentloaded'});
   const cold=page.getByRole('region',{name:'Two-Stone Ring (Fire and Cold Resistance) item details',exact:true});
   await cold.getByText(old,{exact:true}).waitFor();
   await page.goto(searchRoute,{waitUntil:'domcontentloaded'});await show.or(hide).waitFor();if(await show.isVisible())await show.evaluate(el=>el.click());
   for(const [n,v,fixtures] of families){
    const native=(v==='runemastered'?'Runemastered ':'')+n;
    await q.fill(native);await scope.selectOption('historic');
    await page.getByText('No match in the item catalogue.',{exact:true}).waitFor({state:'attached'});
    assert.equal(await results.count(),0);
    await scope.selectOption('current');
    for(const [qualifier] of fixtures) await page.getByRole('button',{name:'Details for '+native+' ('+qualifier+')',exact:true}).waitFor();
    assert.deepEqual((await results.evaluateAll(xs=>xs.map(x=>x.dataset.itemId))).sort(),
     fixtures.map(([qualifier])=>id(n,v,qualifier)).sort());
    for(const [qualifier,lines] of fixtures){
     const key=id(n,v,qualifier),title=native+' ('+qualifier+')';
     const deep=new URL(base);deep.hash='item='+encodeURIComponent(key);
     await page.goto(deep.href,{waitUntil:'domcontentloaded'});
     const pane=page.getByRole('region',{name:title+' item details',exact:true});
     const box=pane.locator('[data-item-historical-ranges]');
     await box.getByText(old,{exact:true}).evaluate(el=>el.click());
     assert.equal(await box.getAttribute('open'),'');
     assert.deepEqual(await box.locator('li').allTextContents(),lines,key);
     const reviewed=pane.locator('[data-reviewed-properties] dl dt');
     const values=await reviewed.evaluateAll(ts=>ts.filter(t=>t.textContent.trim()==='Implicit').map(t=>t.nextElementSibling.textContent.trim()));
     assert.deepEqual(values.sort(),lines.slice().sort(),key);
     // This fixture aborts images. Await the new exact art fallback before
     // testing that the failed image is removed; all old numeric guards remain.
     if(v==='runemastered'||n==='Two-Stone Ring'){
      await pane.getByText(/Exact artwork could not load.*Artwork matched to 1.0.1 item.*Artwork: Grinding Gear Games/).waitFor();
      const source=pane.getByRole('link',{name:'Exact item on PoE2DB',exact:true});
      assert.equal(await source.getAttribute('href'),'https://poe2db.tw/us/'+(v==='runemastered'?'Runemastered_':'')+n.replaceAll(' ','_'),key);
      assert.equal(await source.getAttribute('target'),'_blank',key);
      assert.equal(await page.locator('[data-item-card-art='+JSON.stringify(key)+']').count(),1,key);
     }else{
      assert.equal(await page.locator('[data-item-card-art='+JSON.stringify(key)+']').count(),0,key);
      assert.equal(await pane.locator('figure[data-catalogue-art]').count(),0,key);
     }
     assert.equal(await pane.locator('[data-item-current-implicits],[data-item-base-observation],[data-item-card-reference],img').count(),0,key);
     assert.match(await box.getByRole('link',{name:'Source for the older stats ↗',exact:true}).getAttribute('href'),/1905f2adc28e07848cb925605c24e2c8bbf82197$/);
     assert.match(await box.innerText(),/These records don’t establish 1\.0 stats or availability/);
    }
    await page.goto(searchRoute,{waitUntil:'domcontentloaded'});
   }
   await q.fill('Runemastered Heavy Belt (Flask Charge Generation)');await scope.selectOption('current');
   const exact=page.getByRole('button',{name:'Details for Runemastered Heavy Belt (Flask Charge Generation)',exact:true});
   await exact.waitFor();assert.equal(await results.count(),1);
   await exact.evaluate(el=>{el.focus();el.click()});
   await page.getByRole('region',{name:'Runemastered Heavy Belt (Flask Charge Generation) item details',exact:true}).waitFor();
   await page.goBack();await exact.waitFor();
   await page.waitForFunction(()=>document.activeElement?.dataset.itemId==='base:heavy-belt-flask-charge-generation:runemastered');
   assert.equal(await q.inputValue(),'Runemastered Heavy Belt (Flask Charge Generation)');assert.equal(await scope.inputValue(),'current');
   await page.goto(base+'#item='+encodeURIComponent('base:heavy-belt:regular'));
   const current=page.getByRole('region',{name:'Heavy Belt item details',exact:true});
   const cur=(current.locator('[data-item-current-implicits]'));
   await cur.getByText(stun+'.',{exact:true}).waitFor();
   assert.deepEqual(await cur.locator('li').allTextContents(),[stun+'.']);
   await page.goto(base+'#item='+encodeURIComponent('base:veridical-chain:regular'));
   const ordinary=page.getByRole('region',{name:'Veridical Chain item details',exact:true});
   const archived=ordinary.locator('[data-item-historical-ranges]');await archived.getByText(old,{exact:true}).evaluate(el=>el.click());
   assert.deepEqual(await archived.locator('li').allTextContents(),[flat]);
   await ordinary.locator('[data-reviewed-properties] dl').getByText(flat,{exact:true}).waitFor();
   assert.equal(await ordinary.locator('[data-item-current-implicits]').count(),0);
   for(const ambiguous of ['base:two-stone-ring:regular','base:veridical-chain:runemastered','base:heavy-belt:runemastered']){
    await page.goto(base+'#item='+encodeURIComponent(ambiguous));await page.getByText(/Item link not found\./).waitFor();
   }
   await page.close();
  }
 }finally{await browser.close();}
 console.log('PASS',engine,'390/1920: cold entry and 10 exact hash links, all three families, current and historical evidence without ambiguous routing, qualified search/Back and ordinary bases unchanged.');
})().catch(e=>{console.error(e);process.exitCode=1;});
