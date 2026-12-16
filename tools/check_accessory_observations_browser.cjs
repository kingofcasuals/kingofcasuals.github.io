'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const data=require('../docs/poe2/data/item-current-accessory-observations.json').items;
const base=new URL('/',process.argv[2]).href;
const clean=s=>s.replace(/\s+/g,' ').trim();
(async()=>{
 const browser=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try {
  for (const width of (process.env.GUIDE_WIDTHS||'390,1920').split(',').map(Number)){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   let n=0, remaps=0;
   for (const [id,e] of Object.entries(data)){
    await page.goto('about:blank');
    await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
    const pane=page.getByRole('region',{name:e.name+' item details',exact:true});
    const block=pane.locator('[data-reviewed-properties]');
    try{await block.waitFor({timeout:18000});}
    catch(error){
     console.error(id,(await page.locator('body').innerText()).slice(0,700));
     throw error;
    }
    const known=clean(await block.innerText());
    async function verifiedRow(label,value,href){
     const labelNode=block.locator('dt').filter({hasText:new RegExp('^'+label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$')});
     const v=await labelNode.count();
     if(v){
      assert.equal(v,1,id+': duplicate '+label);
      const dd=labelNode.locator('xpath=following-sibling::*[1]').filter({hasText:value});
      await dd.waitFor({state:'visible',timeout:3000});
      assert.equal(await dd.locator('a').getAttribute('href'),href,id+': '+label+' source');
     }else{
      await block.getByText(label+': '+value,{exact:true}).waitFor({state:'visible',timeout:3000});
      assert.ok((await block.locator('a').evaluateAll(a=>a.map(x=>x.href))).includes(href),id+': '+label+' source');
     }
    }
    for (const [label,value,href] of e.rows){
      await verifiedRow(label,value,href);
      n++;
    }
    for (const [oldLabel,label] of Object.entries(e.labels)){
      const [,value,href]=e.prior.find(row=>row[0]===oldLabel);
      await verifiedRow(label,value,href);
      assert.equal(await block.getByText(oldLabel,{exact:true}).count(),0,id+': stale '+oldLabel);
      remaps++;
    }
    const text=clean(await pane.innerText());
    if (e.name==='Icefang\'s Orbit') assert.ok(text.includes('25–35% increased Magnitude of Poison you inflict'));
    if (e.name==='Ryslatha\'s Coil') assert.ok(text.includes('30% less Minimum Physical Attack Damage'));
    if (e.name==='Grip of Kulemak') assert.doesNotMatch(text,/Required level|no (?:level|equip) requirement|4 Random Desecrated Modifiers/i);
    if (e.name==='Ingenuity') assert.ok(!known.includes('Required level'));
   }
   await page.close();
   assert.equal(n,62); assert.equal(remaps,5);
   console.log('PASS '+engine+' '+width+': '+n+' exact visible label/value/source fields and '+remaps+' implicit remaps, history and source holds.');
  }
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
