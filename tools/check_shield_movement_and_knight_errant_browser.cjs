'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const home=new URL('/',process.argv[2]).href,pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:850}});
  await p.route('**/*',r=>r.request().url().startsWith(home)?r.continue():r.abort());
  const open=async id=>{
   await p.goto(home+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const q=p.locator('[id="item-panel-'+id+'"]');await q.waitFor();
   await q.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});return q;
  };
  for(const [kind,parts,n,skill] of [
   ['tower_shield',['aged-tower-shield','cultist-tower-shield','metalworked-tower-shield'],3,'Raise Shield'],
   ['crest_shield',['painted-crest-shield','engraved-crest-shield','descry-crest-shield'],1.5,'Raise Shield'],
   ['targe',['ironwood-targe','fur-lined-targe','mercenary-targe'],1.5,'Parry']
  ])for(const slug of parts){
   const q=await open('base:'+slug+':regular'), note=q.locator('[data-item-shield-base-movement-penalty]');
   assert.equal(await note.count(),1,slug);
   assert.equal(await q.getByText('Base movement penalty',{exact:true}).count(),1,slug);
   assert.ok((await note.locator('dd').innerText()).startsWith(n+'% reduced Movement Speed'),slug);
   assert.equal(await note.locator('a').getAttribute('href'),'https://vaal.tools/items/'+kind+'_'+slug.replaceAll('-','_')+'/');
   assert.ok((await q.locator('[data-current-base-trait="granted_skill"]').innerText()).includes(skill),slug);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  }
  for(const [kind,parts,n,skill] of [
   ['tower_shield',['phalanx-tower-shield','defiant-tower-shield','blacksteel-tower-shield'],3,'Raise Shield'],
   ['crest_shield',['stoic-crest-shield','empyreal-crest-shield','deified-crest-shield'],1.5,'Raise Shield'],
   ['targe',['mosaic-targe','aureate-targe','grand-targe'],1.5,'Parry']
  ])for(const slug of parts){
   const q=await open('base:'+slug+':regular'), note=q.locator('[data-item-shield-base-movement-penalty]');
   assert.equal(await note.count(),1,slug);
   assert.equal(await q.getByText('Base movement penalty',{exact:true}).count(),1,slug);
   assert.ok((await note.locator('dd').innerText()).startsWith(n+'% reduced Movement Speed'),slug);
   assert.equal(await note.getByRole('link',{name:'1.0 game-file extract ↗'}).getAttribute('href'),
     'https://vaal.tools/items/'+kind+'_'+slug.replaceAll('-','_')+'/');
   if(kind==='targe'){
    assert.equal(await q.locator('[data-current-base-trait="granted_skill"]').count(),0,slug);
    assert.match(await q.innerText(),/\bParry\b/,slug);
   }else assert.ok((await q.locator('[data-current-base-trait="granted_skill"]').innerText()).includes(skill),slug);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  }
  for(const id of ['base:soaring-targe:regular','base:blazon-crest-shield:regular','base:soaring-targe:runeforged','base:ornate-buckler:regular']){
   const q=await open(id);assert.equal(await q.locator('[data-item-shield-base-movement-penalty]').count(),0,id);
   if(id.includes('buckler'))assert.doesNotMatch(await q.innerText(),/Base movement penalty|0% reduced Movement Speed/);
  }
  const knight=await open('unique:the-knight-errant:regular');
  const evidence=knight.getByText('Documented change',{exact:true}).locator('xpath=following-sibling::dd[1]');
  assert.match(await evidence.innerText(),/^1\.0 patch notes: No longer grants Iron Reflexes\. Gain 1 Valour per metre travelled[\s\S]*alternates every 5 seconds/);
  assert.match(await evidence.getByRole('link').getAttribute('href'),/^https:\/\/pathofexile2\.com\/community\/post\/683\/comment\/1831/);
  assert.equal(await knight.getByText(/Iron Reflexes/).count(),1);
  await p.close();
  console.log('PASS',e,width,'18 current shield penalties alongside their exact skills; Knight-errant removal only in official 1.0 changes');
 }}finally{await b.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
