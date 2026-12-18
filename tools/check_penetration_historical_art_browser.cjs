const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=new URL('/',process.argv[2]).href;
const cases=[
 ['cold','Cold Penetration','cold-penetration','https://poe2db.tw/us/Version_1.0.0#:~:text=Cold%20Penetration%3A'],
 ['fire','Fire Penetration I','fire-penetration-i','https://pathofexile2.com/community/post/683/comment/1831#:~:text=Fire%20Penetration%3A%20Can%20no%20longer%20be%20obtained'],
 ['lightning','Lightning Penetration','lightning-penetration','https://poe2db.tw/us/Version_1.0.0#:~:text=Lighting%20Penetration%3A'],
];
(async()=>{
 const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
 for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  p.setDefaultTimeout(11000);
  await p.route('**/*',r=>r.request().url().startsWith(url)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
  for(const [key,name,slug,patch] of cases){
   const id='p100-sup-rem-'+key+'-penetration';
   await p.goto(url+'#'+id,{waitUntil:'domcontentloaded'});
   const row=p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
   await row.waitFor();
   const box=row.locator('[data-support-art-reference]');
   const link=box.getByRole('link',{name:name+' artwork (before 1.0) on Exile Nexus',exact:true});
   await link.waitFor();
   const href='https://exilenexus.com/poe2/gems/'+slug;
   assert.equal(await link.getAttribute('href'),href);
   assert.equal(await link.getAttribute('rel'),'noopener noreferrer');
   assert.equal(await link.getAttribute('target'),'_blank');
   assert.equal(await row.locator('a[href="'+href+'"]').count(),1);
   assert.equal(await row.locator('a[href="'+patch+'"]').count(),1);
   assert.equal(await row.locator('[data-support-icon],figure.entry-art img').count(),0);
   assert.match(await box.innerText(),/Artwork: Grinding Gear Games.*Retired gem/);
   assert.match(await row.innerText(),/existing copies convert to Elemental Penetration/i);
   await link.focus();
   assert.ok(await link.evaluate(el=>el===document.activeElement));
   await p.keyboard.press('Tab');
   await p.keyboard.press('Shift+Tab');
   assert.ok(await link.evaluate(el=>el===document.activeElement));
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  for(const id of ['p100-support-review-fire-penetration-ii','p100-sup-new-elemental-penetration']){
   await p.goto(url+'#'+id,{waitUntil:'domcontentloaded'});
   const row=p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
   await row.waitFor();
   assert.equal(await row.locator('a[href*="exilenexus.com"]').count(),0);
   assert.doesNotMatch(await row.innerText(),/existing copies convert to Elemental Penetration/i);
  }
  await p.close();
  console.log('PASS: historical Penetration cards and controls at '+width+'px');
 }
 }finally{await b.close();}
})().catch(e=>{ console.error(e);process.exitCode=1; });
