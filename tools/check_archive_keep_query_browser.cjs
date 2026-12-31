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
  // Exact former-event boundary: current comparisons do not relabel the archive.
  await patch.selectOption('0.5.5');await q.fill('Viridian Wildwood');
  const former=list.locator('.entry-row[data-eid="p055-lg-1"]'),formerToggle=former.getByRole('button',{name:'Details for Forbidden Rites Event League & Viridian Wildwood',exact:true});
  await former.waitFor();assert.equal(await former.count(),1);
  await former.scrollIntoViewIfNeeded();await formerToggle.focus();
  const formerCopy="Ritual reward rerolls are still in 1.0.1. Don’t plan around the old Forbidden Rites Boss Ritual chains, Sacred Blooms or Viridian Wildwood: their return isn’t confirmed. Current Crimson Wildwood has Sanguar monsters.";
  await p.waitForFunction(({copy})=>{
   const row=document.querySelector('#page-archive.active #container-archive [data-eid="p055-lg-1"]'),d=row?.querySelector('.e-delta');
   const r=d?.getBoundingClientRect();return r&&r.width>0&&r.height>0&&d.innerText===copy;
  },{copy:formerCopy});
  assert.equal(await former.locator('.e-delta').innerText(),formerCopy);
  assert.equal(await formerToggle.getAttribute('aria-expanded'),'false');
  const origin=await state();await p.keyboard.press('Enter');
  const formerDetail=former.locator('.entry-detail');
  assert.equal(await formerToggle.getAttribute('aria-expanded'),'true');
  assert.match(await formerDetail.innerText(),/Boss Rituals stacked bosses across a chain of campaign encounters/);
  assert.match(await formerDetail.innerText(),/The old Viridian Wildwood Unique Map was disabled/);
  const refs=await formerDetail.locator('.entity-refs a').evaluateAll(as=>as.map(a=>[a.getAttribute('href'),a.innerText.trim(),a.target,a.rel]));
  assert.deepEqual(refs,[["https://www.pathofexile.com/forum/view-thread/4000864#:~:text=The%20Viridian%20Wildwood%20Unique%20Map%20has%20been%20disabled", "Forbidden Rites Event League & Viridian Wildwood ↗", "_blank", "noopener noreferrer"], ["https://pathofexile2.com/community/post/33477", "GGG 1.0.1 Hotfix 6 — Ritual reward rerolls ↗", "_blank", "noopener noreferrer"], ["https://pathofexile2.com/community/post/24252", "GGG 1.0.1 — Crimson Wildwood ↗", "_blank", "noopener noreferrer"]]);
  assert.equal(await formerDetail.locator('.source-line a').getAttribute('href'),'https://www.pathofexile.com/forum/view-thread/4000864');
  assert.match(await formerDetail.innerText(),/Patch 0\.5\.5/);
  assert.equal(await formerToggle.evaluate(x=>document.activeElement===x),true);
  await p.keyboard.press('Enter');assert.equal(await formerToggle.getAttribute('aria-expanded'),'false');
  assert.equal(await q.inputValue(),'Viridian Wildwood');assert.equal(await patch.inputValue(),'0.5.5');assert.deepEqual(await state(),origin);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  await open('#patch=0.1.0b');await p.waitForFunction(()=>document.querySelector('#ver-archive').value==='0.1.0b');
  await q.fill('Temporalis');await reset.waitFor();assert.equal(await p.evaluate(()=>location.hash),'#patch=0.1.0b');
  await p.close();console.log('PASS',e,width,'Archive no-match clears filters without erasing query, bookmarks and full Reset unchanged');
 }}finally{await b.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
