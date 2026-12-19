'use strict';
const a=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium',pws=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href,id='p100-rev1211-original-sin';
(async()=>{const browser=await pws[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
try{for(const width of [320,1920]){
 const p=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(9000);
 try{
 await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 await p.goto(base+'#page=search-roadmap');
 const q=p.locator('#search-global'),matches=p.locator('#container-global [data-eid="'+id+'"]');
 for(const query of ['Original Sin','1.0.0 Original Sin']){
  await q.fill(query);await matches.waitFor();
  await matches.scrollIntoViewIfNeeded();
  // A content-visibility row may be in the DOM before WebKit paints its text.
  // Read the exact visible result, applied query and its patch scope in one sample.
  const painted=await p.waitForFunction(({id,query})=>{
   if(document.querySelector('#page-search-roadmap.active #search-global')?.value!==query)return false;
   const rows=[...document.querySelectorAll('#container-global [data-eid]')].filter(row=>row.dataset.eid===id);
   if(rows.length!==1)return false;
   const row=rows[0],delta=row.querySelector('.e-delta'),scope=row.closest('.patch-block')?.querySelector('.patch-header h3');
   const r=delta?.getBoundingClientRect(),text=delta?.innerText,patch=scope?.innerText;
   return r?.height>0&&r.bottom>0&&r.top<innerHeight&&/Chaos Resistance of Enemies in your Presence is 0/.test(text)&&
     /^1[.]0[.]0(?:\s|$)/.test(patch)?{text,patch,count:rows.length}:false;
  },{id,query});
  const proof=await painted.jsonValue();
  a.equal(proof.count,1);a.match(proof.text,/Chaos Resistance of Enemies in your Presence is 0/);a.match(proof.patch,/^1[.]0[.]0(?:\s|$)/);
 }
 await q.fill('1.0.0c Original Sin');
 await p.locator('#page-search-roadmap.active #container-global .search-miss').getByText('No matching patch changes.',{exact:true}).waitFor();
 a.equal(await matches.count(),0);
 await p.goto(base+'#updates=1.0.0');
 const revision=p.locator('[id="note-revisions-1.0.0"][open]');
 const link=revision.locator('[data-amendment-entry="'+id+'"]');
 await link.waitFor();a.equal(await link.count(),1);
 a.match(await link.innerText(),/Original Sin.*older ring/);
 a.match(await link.evaluate(l=>l.closest('ul').previousElementSibling.previousElementSibling.textContent),/Dec.*11.*NZT/);
 await link.press('Enter');
 const changed=p.locator('#page-p100.active [data-eid="'+id+'"].open.highlight');await changed.waitFor();
 a.match(await changed.innerText(),/Existing copies are unaffected by this change/);
 a.equal(await changed.locator('a[href*="/comment/1569"]').count()>0,true);
 await p.goBack();await link.waitFor();
 a.equal(new URL(p.url()).hash,'#updates=1.0.0');
 console.log('PASS',e,width,'one exact Original Sin dated amendment and exact current/prelaunch split, official source and Back');
 }finally{await p.close();}
}}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
