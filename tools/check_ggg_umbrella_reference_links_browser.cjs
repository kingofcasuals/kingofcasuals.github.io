'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const origin=new URL('/',process.argv[2]).href;
const approved=new Set(Object.values(require('../docs/poe2/entry-art.json')).map(v=>v[0]));
const original='https://pathofexile2.com/community/post/683/comment/1831#:~:text=';
const exact={
 'p100-sk-sys1':original+encodeURIComponent('Crossbow Ammo Skills now continue to reload in the background'),
 'p100-sk-sys2':'https://pathofexile2.com/community/post/683#spirit-skill-changes:~:text='+encodeURIComponent('Banner Skills no longer have a shared global limit'),
 'p100-sk-sys4':original+encodeURIComponent('Ancestrally boosted strikes now create 2 Ancestors'),
 'p100-sk-sys5':original+encodeURIComponent('The costs of skills used by Totems now must be spent by the player'),
 'p100-sk-sys6':original+encodeURIComponent('Gem Quality of Persistent Minion gems now also applies'),
 'p100-rev1210-undead-minion-type':'https://pathofexile2.com/community/post/683#updated-patch-notes',
};
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
 try {
  for(const width of [390,1440]){
   const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   try{
    const externalArt=[];
    await page.route('**/*',r=>{
     const url=r.request().url();
     if(url.startsWith(origin))return r.continue();
     if(r.request().resourceType()==='image'&&(!approved.has(url)||r.request().headers().referer!==undefined))externalArt.push(url);
     return r.abort();
    });
    for(const [id,href] of Object.entries(exact)){
     await page.goto(origin+'#'+id,{waitUntil:'domcontentloaded',timeout:30000});
     const row=page.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
     const refs=row.locator('.entity-refs');
     const exactLink=refs.getByRole('link',{name:'Find this change in the patch notes',exact:true});
     await exactLink.waitFor({timeout:20000});
     assert.equal(await exactLink.getAttribute('href'),href,id);
     assert.equal(await exactLink.getAttribute('target'),'_blank',id);
     await exactLink.focus();
     assert.ok(await exactLink.evaluate(el=>el===document.activeElement),id+' reference must remain focusable');
     if(id==='p100-rev1210-undead-minion-type'){
      assert.equal(await row.locator('.entry-detail a[href='+JSON.stringify(href)+']').count(),1,'verified singleton amendment has one source destination');
      assert.equal(await exactLink.getAttribute('rel'),'noopener noreferrer');
      const revision=row.locator('.source-line').filter({hasText:'Note revision:'});
      assert.equal(await revision.textContent(),'Note revision: 2026-12-10 · Skill Changes. Expand the dated dropdown. Verified official passage: Undead Minion Skills.');
      const source=row.locator('.source-line').filter({hasText:'Source:'});
      assert.equal(await source.textContent(),'Source: GGG Dec 10 NZT amendment (prelaunch)');
     }
     assert.equal(await row.locator('.entry-art img,[data-entry-card-art]').count(),0,id+' reference is not artwork');
     if(id==='p100-sk-sys1'){
      const family=refs.getByRole('link',{name:'Crossbows',exact:true});
      assert.equal(await family.getAttribute('href'),'https://poe2db.tw/us/Crossbows');
     }
    }
    // Mixed and unverified amendment evidence are intentionally untouched.
    const broad='https://pathofexile2.com/community/post/683#updated-patch-notes';
    const mixed='p100-rev1210-fairgraves-curse',unverified='p100-rev1211-dance-with-death';
    for(const id of [mixed,unverified]){
     await page.goto(origin+'#'+id,{waitUntil:'domcontentloaded',timeout:30000});
     const row=page.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
     const revision=row.locator('.source-line').filter({hasText:'Note revision:'});
     const oldLink=revision.getByRole('link',{name:'Official update section ↗',exact:true});
     await oldLink.waitFor({timeout:20000});assert.equal(await oldLink.getAttribute('href'),broad);
     assert.equal(await row.locator('.entry-detail a[href='+JSON.stringify(broad)+']').count(),3,id+' intentionally unchanged');
     assert.equal(await row.locator('.source-line').filter({hasText:'Source:'}).getByRole('link',{name:'Source for this change ↗',exact:true}).getAttribute('href'),broad);
     if(id===mixed){
      const distinct='https://pathofexile2.com/community/post/2895#:~:text=Fixed%20a%20bug%20where%20Spectral%20Fire%20from%20Fairgraves%27%20Curse%20Artillery%20Bow%20could%20Ignite';
      const ref=row.locator('.entity-refs a[href='+JSON.stringify(distinct)+']');
      assert.equal(await ref.count(),1);assert.equal(await ref.getAttribute('target'),'_blank');assert.equal(await ref.getAttribute('rel'),'noopener noreferrer');
     }
    }
    // Same-launch ordinary search of exact original 1.0 Skills now retains one descriptive source.
    const launchCitations=[{"id":"p100-sk-enfeeble","name":"Enfeeble","href":"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Enfeeble%3A%20Now%20has%20a%20Duration","label":"Find this change in the patch notes","source":"Source: GGG 1.0 patch notes (partial stats)","distinct":[]},{"id":"p100-sk-sys3-forge-hammer","name":"Forge Hammer","href":"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Forge%20Hammer%3A%20Now%20has%20an%20Attack%20Speed","label":"GGG: Forge Hammer 1.0 changes","source":"Source: GGG 1.0 patch notes (partial stats) · Mace Skill Changes · Find: Forge Hammer: Now has an Attack Speed","distinct":["https://pathofexile2.com/community/post/683/comment/1831#:~:text=The%20minimum%20time%20between%20Molten%20Fissure%20aftershocks","https://pathofexile2.com/community/post/683/comment/1831#:~:text=Aftershocks%20of%20Molten%20Fissures"]}];
    await page.goto(origin+'#page=search-roadmap',{waitUntil:'domcontentloaded',timeout:30000});
    const search=page.locator('#page-search-roadmap.active');
    await search.waitFor();
    await search.locator('#cat-global').selectOption('ALL');
    await search.locator('#source-global').selectOption('ALL_NUMBERS');
    for(const c of launchCitations){
     await search.locator('#search-global').fill(c.name);
     const card=search.locator('#container-global [data-eid="'+c.id+'"]'),opener=card.locator('.toggle-label');
     await opener.waitFor();assert.equal(await card.count(),1,c.id);
     assert.equal(await opener.getAttribute('aria-expanded'),'false',c.id);
     await opener.press('Enter');
     const detail=card.locator('.entry-detail');await detail.waitFor();
     const link=detail.locator('.entity-refs a[href='+JSON.stringify(c.href)+']');
     await link.waitFor();assert.equal(await link.count(),1,c.id);
     assert.equal(await link.getAttribute('target'),'_blank');assert.equal(await link.getAttribute('rel'),'noopener noreferrer');
     assert.equal(await detail.getByRole('link',{name:c.label,exact:true}).getAttribute('href'),c.href);
     assert.equal(await detail.locator('a[href='+JSON.stringify(c.href)+']').count(),1,c.id+' only one exact source destination');
     const source=detail.locator('.source-line').filter({hasText:'Source:'});
     assert.equal(await source.count(),1,c.id);
     assert.equal(await source.innerText(),c.source,c.id);
     assert.equal(await source.getByRole('link',{name:'Source for this change ↗',exact:true}).count(),0,c.id);
     for(const href of c.distinct){
      const other=detail.locator('.entity-refs a[href='+JSON.stringify(href)+']');
      assert.equal(await other.count(),1,c.id+' distinct reference retained');
      assert.equal(await other.getAttribute('target'),'_blank');assert.equal(await other.getAttribute('rel'),'noopener noreferrer');
     }
     await link.scrollIntoViewIfNeeded();await link.focus();
     // An inline reference can wrap. Each real fragment must be visible and hit the same exact anchor.
     const visibility=await link.evaluate(a=>{
      const fragments=[...a.getClientRects()].filter(r=>r.width>0&&r.height>0);
      const active=document.activeElement===a;
      const samples=fragments.map(r=>{
       const inside=r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight;
       const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
       return {r,inside,hit,same:a.contains(hit)};
      });
      const ok=active&&samples.length>0&&samples.every(s=>s.inside&&s.same);
      if(ok)return {ok};
      // Failure only: bounded geometry and categorical hit ownership, never hrefs or text.
      const kind=s=>s.same?'anchor':!s.hit?'none':s.hit.closest('.top-chrome,.mobile-bar')?'sticky':s.hit.closest('.entry-rail-header')?'rail-header':'other';
      return {ok,active,viewport:[innerWidth,innerHeight],fragmentCount:samples.length,
       fragments:samples.slice(0,8).map(s=>({rect:[s.r.left,s.r.top,s.r.right,s.r.bottom],inside:s.inside,hit:kind(s)}))};
     });
     assert.ok(visibility.ok,c.id+' exact retained source focus/hit'+(visibility.ok?'':' '+JSON.stringify(visibility)));
     await page.goBack();await opener.waitFor();
     await page.waitForFunction(el=>document.activeElement===el,await opener.elementHandle());
     assert.equal(new URL(page.url()).hash,'#page=search-roadmap');
     assert.equal(await search.locator('#search-global').inputValue(),c.name);
     assert.equal(await search.locator('#cat-global').inputValue(),'ALL');assert.equal(await search.locator('#source-global').inputValue(),'ALL_NUMBERS');
     assert.equal(await opener.getAttribute('aria-expanded'),'false');assert.equal(await card.locator('details[data-current-gem-owner][open]').count(),0);
    }
    assert.deepEqual(externalArt,[]);
    console.log('PASS',engine,width,'five exact original GGG anchors; December 10 Undead and Crossbows family retained; no artwork for the exact reference rows or unapproved images.');
   }finally{await page.close();}
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
