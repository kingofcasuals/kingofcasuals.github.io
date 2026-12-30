const assert = require('node:assert/strict');
const { [process.env.GUIDE_BROWSER || 'chromium']: engine } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;
const old = [['Facebreaker','p050-uni-1-facebreaker'],["Brutus' Lead Sprinkler",'p050-uni-1-brutus-lead-sprinkler']];
(async()=>{
 const browser=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try {
  for (const width of [390,1440]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await page.route('**/*',r=>r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
   await page.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
   const view=page.locator('#page-search-roadmap.active');
   const search=view.locator('#search-global');
   const chip=label=>view.getByRole('button',{name:label,exact:true});
   const row=id=>view.locator('[data-eid="'+id+'"]');
   const badge=async(id,label)=>{await row(id).getByText(label,{exact:true}).waitFor();assert.equal(await row(id).locator('.entry-main .badge').textContent(),label);};
   for (const [name,id] of old){
    await chip('ALL').click();await search.fill(name);
    await badge(id,'Introduced in 0.5.0');
    assert.match(await row(id).locator('.e-delta').textContent(),/added in 0\.5\.0/);
    await chip('New in 1.0').click();await row(id).waitFor({state:'detached'});
    await chip('Introduced earlier').click();await badge(id,'Introduced in 0.5.0');
   }
   const gate='p100-uni-2-gatecrasher';
   await chip('ALL').click();await search.fill('Gatecrasher');
   await row(gate).waitFor();
   assert.equal(await row(gate).locator('.entry-main .badge').textContent(),'LISTED');
   assert.match(await row(gate).locator('.e-delta').textContent(),/First availability unconfirmed/);
   for(const filter of ['New in 1.0','Introduced earlier','Reworks & fixes']){
    await chip(filter).click();await row(gate).waitFor({state:'detached'});
   }
   await chip('New in 1.0').click();await search.fill('Hand of Weeping Black');
   await badge('p100-uni-2-hand-of-weeping-black','New in 1.0');
   await chip('Introduced earlier').click();await row('p100-uni-2-hand-of-weeping-black').waitFor({state:'detached'});
   await chip('ALL').click();await search.fill("Fairgraves' Curse");
   await badge('p100-rev1210-fairgraves-curse','BUFF');
   for(const [query,id,label] of [
    ['Client crashes 1.0.1','p101-hf4-client-crashes','Bug fix'],
    ['Shadow Illusion tooltip 1.0.1','p101-hf3-shadow-illusion-tooltip','Tooltip fix']
   ]){
    const revealFixBadge=async()=>{
     const card=row(id),opener=card.locator('.toggle-label');
     await card.waitFor();await card.scrollIntoViewIfNeeded();await opener.waitFor();await opener.focus();
     await page.waitForFunction(({id,label})=>{
      const card=document.querySelector('#page-search-roadmap.active #container-global [data-eid="'+id+'"]');
      const button=card?.querySelector('.toggle-label'),badge=card?.querySelector('.entry-main .badge.b-REWORK');
      // The shared badge CSS renders uppercase; retain both semantic and painted text.
      return button===document.activeElement&&badge?.textContent===label&&badge.innerText===label.toUpperCase()&&getComputedStyle(badge).textTransform==='uppercase';
     },{id,label});
     await badge(id,label);assert.equal(await card.locator('.entry-main .badge.b-REWORK').innerText(),label.toUpperCase());
    };
    await chip('ALL').click();await search.fill(query);await revealFixBadge();
    const reworks=chip('Reworks & fixes');
    await reworks.click();assert.equal(await reworks.getAttribute('aria-pressed'),'true');
    await revealFixBadge();
    assert.equal(await row(id).locator('.entry-main .badge.b-REWORK').count(),1);
    await chip('New in 1.0').click();await row(id).waitFor({state:'detached'});
   }
   for(const [,id] of old){
    await page.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
    const archive=page.locator('#page-archive.active [data-eid="'+id+'"]');
    await archive.getByText('Introduced in 0.5.0',{exact:true}).waitFor();
   }
   await page.goto(base+'#item=unique%3Agatecrasher%3Aregular');
   const detail=page.getByRole('region',{name:'Gatecrasher item details'});
   await detail.getByText(/First availability unconfirmed/).waitFor();
   await page.locator('a[data-patch-origin="unique:gatecrasher:regular"][href="#'+gate+'"]').click();
   const history=page.locator('#page-p100.active [data-eid="'+gate+'"].open');
   await history.waitFor();
   for(const source of ['https://www.pathofexile.com/forum/view-thread/3932540','https://pathofexile2.com/community/post/683']){
    assert.equal(await history.locator('.entity-refs a[href^="'+source+'"][href$="Gatecrasher"]').count(),1);
   }
   await page.locator('#cat-p100').selectOption('Unique Items');
   assert.match(await page.locator('#gear-scope-p100 .gear-counts').innerText(),/^187 documented records .*67 launch listings [(]66 new, 1 unconfirmed[)] .*120 changed[/]removed$/);
   await page.close();
  }
  console.log('PASS historical Unique labels, split introduction filters, true 1.0 new and an existing-item change at phone and desktop.');
 } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
