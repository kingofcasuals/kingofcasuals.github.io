'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const home=new URL('/',process.argv[2]).href,pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const [width,height] of [[320,568],[390,844],[667,375],[1920,1080]]){
  const p=await b.newPage({viewport:{width,height},hasTouch:width<700,isMobile:width<700&&e!=='firefox',reducedMotion:'reduce'});p.setDefaultTimeout(18000);
  await p.route('**/*',r=>r.request().url().startsWith(home)?r.continue():r.abort());
  const open=async hash=>{await p.goto(home+hash,{waitUntil:'domcontentloaded'});await p.locator('#page-archive.active #search-archive').waitFor();};
  await open('#page=archive');await p.evaluate(()=>document.documentElement.style.fontSize='200%');
  const a=p.locator('#page-archive.active'), q=a.getByRole('textbox',{name:'Search Early Access patch notes',exact:true}), patch=a.locator('#ver-archive');
  assert.equal(await q.getAttribute('id'),'search-archive');
  assert.equal(await a.getByRole('textbox',{name:'Search patch changes',exact:true}).count(),0);
  await q.press('Tab');assert.equal(await patch.evaluate(x=>document.activeElement===x),true);
  const list=a.locator('#container-archive'),empty=list.locator('.guide-empty-results');
  const exact=list.locator('.entry-row[data-eid="p011-mech-1-temporalis"]');
  await q.fill('Temporalis');await exact.waitFor();
  const semanticList=list.getByRole('list',{name:'Patch 0.1.1 changes',exact:true,includeHidden:true});
  const assertExactList=async()=>{
   assert.equal(await semanticList.count(),1);
   assert.equal(await semanticList.getByRole('listitem',{includeHidden:true}).count(),1);
   assert.equal(await semanticList.getByRole('listitem',{includeHidden:true}).getAttribute('data-eid'),'p011-mech-1-temporalis');
   assert.equal(await exact.locator('.toggle-label').getAttribute('aria-expanded'),'false');
   assert.equal(await exact.locator('.toggle-label').getAttribute('aria-controls'),'entry-details-archive-p011-mech-1-temporalis');
   assert.equal(await exact.getByRole('button',{name:'Details for Temporalis',exact:true,includeHidden:true}).count(),1);
  };
  await assertExactList();
  const state=()=>p.evaluate(()=>[location.hash,history.length]);
  const old=await state();await patch.selectOption('0.1.0b');await empty.waitFor();
  assert.equal(await list.locator('.entry-row').count(),0);
  assert.equal(await list.locator('.entry-list[role="list"]').count(),0);
  const clear=empty.getByRole('button',{name:'Clear filters',exact:true});
  if(width===667)await clear.tap();else{await clear.focus();await p.keyboard.press('Enter');}
  await exact.waitFor();
  assert.equal(await q.inputValue(),'Temporalis');assert.equal(await patch.inputValue(),'ALL');
  assert.deepEqual(await list.locator('.entry-row').evaluateAll(rs=>rs.map(x=>x.dataset.eid)),['p011-mech-1-temporalis']);
  await assertExactList();
  assert.equal(await q.evaluate(x=>document.activeElement===x),true);assert.deepEqual(await state(),old);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  await q.fill('Decree of Acuity');
  assert.equal(await empty.locator('span').innerText(),'No archived changes match this search. This archive covers selected Early Access changes.');
  assert.equal(await empty.getByRole('button',{name:'Clear filters',exact:true}).count(),0);
  assert.deepEqual(await pageArchiveState(),['#page=archive','ALL','ALL','ALL']);
  await q.fill('Huntress');
  assert.equal(await a.locator('#count-archive').innerText(),'Showing 1–4 of 4 matches');
  await q.fill('Decree of Acuity');
  const reset=empty.getByRole('button',{name:'Reset',exact:true});await reset.press('Enter');assert.equal(await q.inputValue(),'');
  assert.deepEqual(await pageArchiveState(),['#page=archive','ALL','ALL','ALL']);
  function pageArchiveState(){return p.evaluate(()=>[location.hash,document.querySelector('#ver-archive').value,
   document.querySelector('#cat-archive').value,document.querySelector('[data-vgroup="archive"] [aria-pressed="true"]').dataset.v]);}
  await q.fill('Temporalis');await patch.selectOption('0.1.0b');await empty.waitFor();
  await a.locator('.toolbar').getByRole('button',{name:'Reset',exact:true}).press('Enter');
  assert.equal(await q.inputValue(),'');assert.equal(await patch.inputValue(),'ALL');
  await open('#patch=0.1.0b');await p.waitForFunction(()=>document.querySelector('#ver-archive').value==='0.1.0b');
  await q.fill('Temporalis');await reset.waitFor();assert.equal(await p.evaluate(()=>location.hash),'#patch=0.1.0b');
  await p.close();console.log('PASS',e,width,'Archive no-match clears filters without erasing query, bookmarks and full Reset unchanged');
 }}finally{await b.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
