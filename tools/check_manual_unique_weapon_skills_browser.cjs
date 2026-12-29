'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['nightfall','nightfall','Soaring Midnight','soaring_midnight','Soaring_Midnight',
  /pierces 3 targets.*all targets on the way back.*in flight.*Embrace the Fall.*Catching.*or destroying an Ice Crystal.*skips/,/base cost|1[.]5 seconds|0[.]6 seconds/,/This cost change does not apply to Embrace the Fall/],
 ['adonia-s-ego','adonia_s_ego','Pinnacle of Power','pinnacle_of_power','Pinnacle_of_Power',
  /only at maximum Power Charges.*spends them all.*15% more Elemental Damage per Power Charge.*Flammability and Ignite magnitude, Shock chance, and Freeze buildup/,/12 seconds|5 seconds|Mana|level/i,/12-second base duration, previously 5 seconds per Power Charge consumed/],
 ['the-last-lament','the_last_lament','Compose Requiem','requiem','Requiem#:~:text=Compose%20Requiem',
  /3[.]33 Anguish per second.*100 Anguish.*Compose Requiem.*into Requiem for 12 seconds.*Requiem shot does not use ammunition/,/Mana|Level|Sword/i,/Requiem no longer has a Mana cost/],
];
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   // Passive, bounded local fixture evidence only; successful journeys stay silent.
   const trace=[],started=Date.now();
   const mark=(type,fields)=>{trace.push({type,ms:Date.now()-started,...fields});if(trace.length>80)trace.shift();};
   const ownPath=url=>{
    try{const u=new URL(url),b=new URL(base);return u.origin===b.origin&&(u.pathname==='/'||u.pathname==='/index.html'||(/^\/assets\/.+\.(?:js|mjs|css)$/.test(u.pathname))||u.pathname.startsWith('/data/'))?u.pathname:null;}catch{return null;}
   };
   page.on('request',r=>{const path=ownPath(r.url());if(path)mark('request',{path,resource:r.resourceType()});});
   page.on('response',r=>{const path=ownPath(r.url());if(path)mark('response',{path,status:r.status()});});
   page.on('requestfinished',r=>{const path=ownPath(r.url());if(path)mark('finished',{path});});
   page.on('requestfailed',r=>{const path=ownPath(r.url());if(path)mark('failed',{path,error:String(r.failure()?.errorText||'').slice(0,200)});});
   page.on('pageerror',e=>mark('pageerror',{name:e.name,message:String(e.message).slice(0,300)}));
   await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
   const open=async id=>{
    await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
    return page.locator('[id="item-panel-'+id+'"]');
   };
   for(const [key,item,skill,slug,db,pattern,exclude,keep] of cases){
    const pane=await open('unique:'+key+':regular');
    const profile=pane.locator('[data-current-weapon-tooltip="1.0.0b"]');
    const note=profile.locator('[data-item-manual-weapon-skill="'+slug+'"]');
    try{await note.waitFor();}catch(error){
     const diagnostic=await Promise.race([page.evaluate(id=>{
      const panel=document.getElementById('item-panel-'+id);
      const profile=panel?.querySelector('[data-current-weapon-tooltip="1.0.0b"]');
      const body=panel?.querySelector('[aria-live="polite"]');
      const root=document.querySelector('#page-search-roadmap');
      const geometry=e=>{if(!e)return null;const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {hidden:e.hidden,display:s.display,visibility:s.visibility,rect:[r.x,r.y,r.width,r.height],clientRects:e.getClientRects().length};};
      return {hash:location.hash,ready:document.readyState,viewActive:root?.classList.contains('active'),
       status:root?.querySelector('[data-item-status]')?.textContent?.slice(0,250),
       rows:[...root?.querySelectorAll('[data-item-list] button[data-item-id]')||[]].slice(0,25).map(e=>[e.dataset.itemId,e.getAttribute('aria-expanded')]),
       panel:geometry(panel),profile:geometry(profile),notes:[...panel?.querySelectorAll('[data-item-manual-weapon-skill]')||[]].slice(0,25).map(e=>[e.dataset.itemManualWeaponSkill,geometry(e)]),
       loader:body?.textContent?.slice(0,350),retry:!!body&&[...body.querySelectorAll('button')].some(e=>e.textContent==='Retry item details')};
     },'unique:'+key+':regular').catch(e=>({diagnosticError:String(e).slice(0,250)})),new Promise(resolve=>setTimeout(()=>resolve({diagnosticError:'DOM sample unavailable after 1000ms'}),1000))]);
     console.error('MANUAL_UNIQUE_WEAPON_SKILL_WAIT_DIAG',JSON.stringify({engine,width,key,slug,diagnostic,trace}));
     throw error;
    }
    assert.equal(await note.count(),1);
    assert.match(await note.innerText(),pattern);
    assert.doesNotMatch(await note.innerText(),exclude);
    assert.deepEqual(await note.locator('a').evaluateAll(as=>as.map(a=>a.href)),[
     'https://vaal.tools/skills/'+slug+'/','https://poe2db.tw/us/'+db]);
    assert.equal(await profile.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/'+item+'/');
    assert.equal(await profile.locator('[data-item-weapon-granted]').getByText(skill,{exact:true}).count(),1);
    const range=profile.locator('[data-item-nightfall-soaring-midnight-range]');
    if(key==='nightfall'){
     assert.equal(await range.count(),1);
     assert.match(await range.innerText(),/^Soaring Midnight — levels 1–20 in the 1.0.0c item data. Which levels you can find isn’t confirmed./);
     assert.deepEqual(await range.locator('a').evaluateAll(as=>as.map(a=>a.href)),['https://vaal.tools/uniques/nightfall/','https://poe2db.tw/us/Nightfall']);
     assert.equal(await range.getByRole('link',{name:'Level 16 example ↗'}).count(),1);
     assert.deepEqual(await profile.locator('[data-item-weapon-granted] li').allTextContents(),['Soaring Midnight']);
     const inherited=pane.locator('[data-current-item-reference]').getByRole('link',{name:'Raise Shield ↗',exact:true});
     assert.equal(await inherited.count(),1);
     assert.equal(await inherited.getAttribute('href'),'https://vaal.tools/skills/raise_shield/');
     assert.equal(await inherited.locator('xpath=parent::dt/following-sibling::dd[1]').textContent(),'Base skill');
     assert.equal(await pane.locator('[data-item-nightfall-soaring-midnight-range]').count(),1);
    }else assert.equal(await range.count(),0);
    assert.equal(await pane.locator('[data-item-historical-ranges] [data-item-manual-weapon-skill]').count(),0);
    assert.match(await pane.innerText(),keep);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   for(const key of ['requiem','double-vision','svalinn']){
    const pane=await open('unique:'+key+':regular');
    await pane.locator('[aria-live="polite"] :is(dl,a)').first().waitFor({state:'attached'});
    assert.equal(await pane.locator('[data-item-manual-weapon-skill],[data-item-nightfall-soaring-midnight-range]').count(),0);
   }
   const thaumic=await open('unique:the-thaumic-draw:regular');
   const quiver=thaumic.locator('[data-current-projected-tooltip="1.0.0b"]');
   const grantList=quiver.locator('[data-item-weapon-granted]');
   await grantList.getByRole('link',{name:'Archmage',exact:true}).waitFor();
   assert.deepEqual(await grantList.locator('li').allTextContents(),['Archmage','Mana Tempest']);
   assert.equal(await thaumic.locator('[data-item-thaumic-grant-link]').count(),2);
   for(const [label,slug] of [['Archmage','Archmage'],['Mana Tempest','Mana_Tempest']]){
    const link=grantList.getByRole('link',{name:label,exact:true});
    assert.equal(await link.count(),1);
    assert.equal(await link.getAttribute('href'),'https://poe2db.tw/us/'+slug);
    assert.equal(await link.getAttribute('target'),'_blank');
    assert.equal(await link.getAttribute('rel'),'noopener noreferrer');
    assert.equal(await link.getAttribute('data-item-thaumic-grant-link'),slug);
    // Exercise the real anchor click locally, without contacting an external site.
    await link.evaluate(el=>el.addEventListener('click',event=>{
     event.preventDefault();el.dataset.fixtureTrustedClick=String(event.isTrusted);
    },{once:true}));
    await link.click();assert.equal(await link.getAttribute('data-fixture-trusted-click'),'true');
   }
   for(const id of ['base:volant-quiver:regular','unique:the-lethal-draw:regular','unique:blue-tongue:runeforged']){
    const other=await open(id);
    await other.locator('[aria-live="polite"] :is(dl,a)').first().waitFor({state:'attached'});
    assert.equal(await other.locator('[data-item-thaumic-grant-link]').count(),0);
   }
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.close();
   console.log('PASS',engine,width,'three exact manual item grants, separate GGG change notes and same-name Sword exclusions; exact Thaumic Draw grant links and ordinary/other/forged controls');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
