'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});try{
 for(const [width,height] of [[320,630],[1440,900]]){
  const touch=width===320,ctx=await b.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch&&engine!=='firefox',reducedMotion:'reduce'});
  try{
   await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const p=await ctx.newPage();p.setDefaultTimeout(12000);await p.goto(base,{waitUntil:'domcontentloaded'});
   await p.locator('#page-overview.active').waitFor();
   await p.locator('#hero-patch-action').press('Enter');
   await p.waitForURL('**/#patch=1.0.0');
   await p.locator('#page-p100.active #ver-p100').waitFor();
   assert.equal(await p.locator('#ver-p100').inputValue(),'1.0.0');
   // Direct launch route: only the incompatible checkbox is cleared.
   const current=p.locator('#page-p100.active'),currentNumbers=current.locator('#checked-gems-p100'),currentQuery=current.locator('#search-p100');
   await currentNumbers.check();
   await currentQuery.fill('The Last Lament');
   const patchCategory=current.getByRole('combobox',{name:'Patch category',exact:true});
   assert.equal(await patchCategory.count(),1);
   assert.equal(await current.getByRole('group',{name:'Quick patch category',exact:true}).count(),0);
   await patchCategory.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
   await patchCategory.press('Tab');
   await p.keyboard.press('Shift+Tab');
   const categoryHit=await patchCategory.evaluate(el=>{
    const r=el.getBoundingClientRect();
    const edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
    return {focus:el===document.activeElement,hit:el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)),w:r.width,h:r.height,visible:r.top>=edge-1&&r.bottom<=innerHeight+1};
   });
   assert.ok(categoryHit.focus&&categoryHit.hit&&categoryHit.visible&&categoryHit.w>=44&&categoryHit.h>=44,JSON.stringify(categoryHit));
   await patchCategory.selectOption('Weapons');
   assert.equal(await patchCategory.evaluate(el=>el===document.activeElement),true);
   const family=current.locator('#weapon-family-p100');
   assert.ok(await family.isVisible());
   assert.equal(await family.evaluate(el=>el.previousElementSibling.matches('.toolbar-row')&&el.nextElementSibling.id==='checked-gems-status-p100'),true);
   assert.equal(await family.inputValue(),'ALL');
   await current.locator('[data-eid="p100-gear-unique-the-last-lament"]').waitFor({state:'attached'});
   assert.equal(await currentNumbers.isChecked(),false);assert.ok(await currentNumbers.isDisabled());
   assert.equal(await current.locator('#checked-gems-status-p100').innerText(),'Choose Skills or Support Gems to use numbers-only.');
   assert.ok(await current.locator('#checked-gems-status-p100').isVisible());
   assert.equal(await current.locator('#cat-p100').inputValue(),'Weapons');
   assert.equal(await current.locator('#ver-p100').inputValue(),'1.0.0');
   assert.equal(await current.locator('#source-p100').inputValue(),'ALL');
   assert.equal(await currentQuery.inputValue(),'The Last Lament');
   assert.equal(new URL(p.url()).hash,'#patch=1.0.0');
   await current.locator('#cat-p100').selectOption('ALL');
   assert.ok(await currentNumbers.isEnabled());assert.equal(await currentNumbers.isChecked(),false);
   assert.equal(await family.isVisible(),false);
   assert.equal(await current.locator('#checked-gems-status-p100').isVisible(),false);
   await currentQuery.fill('');
   const ledgerForCategory=require('../docs/poe2/ledger.json').entries;
   const categoryRows=(version,cat)=>ledgerForCategory.filter(e=>e.ver===version&&(cat==='ALL'||(cat==='Weapons'?(e.cat==='Weapons'||(e.cat==='Unique Items'&&Array.isArray(e.weapon_family)&&e.weapon_family.length>0)):(e.cat===cat||(e.related_cats||[]).includes(cat)))));
   for(const ver of ['1.0.1','1.0.0']){
    await current.locator('#ver-p100').selectOption(ver);
    for(const cat of ['Skills','Weapons','Unique Items','ALL']){
     await patchCategory.selectOption(cat);
     const expected=categoryRows(ver,cat);
     assert.equal(await current.locator('#count-p100').innerText(),expected.length?'Showing 1–'+Math.min(25,expected.length)+' of '+expected.length+' matches':'0 matches');
     const actual=await current.locator('#container-p100 .entry-row').evaluateAll(els=>els.map(el=>el.dataset.eid));
     assert.equal(actual.length,Math.min(25,expected.length));
     assert.ok(actual.every(id=>expected.some(e=>e.id===id)));
     assert.equal(await family.isVisible(),cat==='Weapons');
     assert.equal(await current.locator('#gear-scope-p100').isVisible(),['Weapons','Unique Items'].includes(cat));
     assert.equal(await current.locator('#ver-p100').inputValue(),ver);
     assert.equal(await current.locator('#source-p100').inputValue(),'ALL');
     assert.equal(await currentQuery.inputValue(),'');
     assert.equal(new URL(p.url()).hash,'#patch=1.0.0');
    }
   }
   if(engine==='chromium'&&!touch){
    await patchCategory.evaluate(el=>{
     window.patchCategoryNativeChanges=[];
     el.addEventListener('change',event=>window.patchCategoryNativeChanges.push({value:el.value,trusted:event.isTrusted}));
    });
    await patchCategory.focus();await patchCategory.press('ArrowDown');
    assert.equal(await patchCategory.inputValue(),'Classes & Ascendancies');
    const classes=categoryRows('1.0.0','Classes & Ascendancies');
    assert.equal(await current.locator('#count-p100').innerText(),'Showing 1–'+Math.min(25,classes.length)+' of '+classes.length+' matches');
    await patchCategory.press('Home');
    assert.equal(await patchCategory.inputValue(),'ALL');
    const all=categoryRows('1.0.0','ALL');
    assert.equal(await current.locator('#count-p100').innerText(),'Showing 1–'+Math.min(25,all.length)+' of '+all.length+' matches');
    assert.deepEqual(await p.evaluate(()=>window.patchCategoryNativeChanges),[{value:'Classes & Ascendancies',trusted:true},{value:'ALL',trusted:true}]);
    assert.equal(await patchCategory.evaluate(el=>el===document.activeElement),true);
   }
   const nav=async id=>{
    const link=p.locator('#sidebar .nav-link[data-page="'+id+'"]');
    if(touch){await p.locator('#mobile-pages-toggle').tap();await p.locator('#sidebar.open').waitFor();await link.tap();}
    else await link.press('Enter');
    await p.locator('#page-'+id+'.active').waitFor();
    assert.equal(await link.getAttribute('aria-current'),'page');
   };
   await nav('archive');
   let filter=p.locator('#search-archive');
   const controls=['#search-archive','#ver-archive','#cat-archive','#page-archive .toolbar-row > button','#source-archive'];
   await filter.focus();
   for(let i=0;i<controls.length;i++){
    if(i)await p.keyboard.press('Tab');
    const m=await p.locator(controls[i]).evaluate(el=>{
     const r=el.getBoundingClientRect();
     const chrome=[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky');
     const edge=Math.max(0,...chrome.map(n=>n.getBoundingClientRect().bottom));
     return {focus:el===document.activeElement,visible:r.top>=edge-1&&r.bottom<=innerHeight+1,
      hit:el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)),
      w:r.width,h:r.height,font:getComputedStyle(el).fontSize};
    });
    assert.ok(m.focus&&m.visible&&m.hit,JSON.stringify({width,control:controls[i],m}));
    if(touch)assert.ok(m.h>=44&&m.w>=44,JSON.stringify({width,control:controls[i],m}));
    if(touch&&i===0)assert.equal(m.font,'16px');
   }
   await filter.fill('Sprint');
   const desktopRows=p.locator('#container-archive .entry-row');
   await desktopRows.first().waitFor({state:'attached'});
   await p.locator('#ver-archive').selectOption('0.5.5');
   assert.equal(await p.locator('#ver-archive').inputValue(),'0.5.5');
   assert.equal(await filter.inputValue(),'Sprint');
   await p.locator('#page-archive .toolbar-row > button').press('Enter');
   assert.equal(await filter.inputValue(),'');
   assert.equal(await p.locator('#ver-archive').inputValue(),'ALL');
   const archive=p.locator('#page-archive.active'),numbers=archive.locator('#checked-gems-archive'),category=archive.locator('#cat-archive'),numericStatus=archive.locator('#checked-gems-status-archive');
   const blocked=async value=>{
    assert.equal(await category.inputValue(),value);
    assert.equal(await numbers.isChecked(),false);assert.ok(await numbers.isDisabled());
    assert.equal(await numbers.getAttribute('aria-describedby'),'checked-gems-status-archive');
    assert.ok(await numericStatus.isVisible());
    assert.equal(await numericStatus.innerText(),'Choose Skills or Support Gems to use numbers-only.');
    assert.ok(await desktopRows.count()>0,'non-gem category shows its own patch records: '+value);
   };
   await numbers.check();
   const numericManifest=require('../docs/poe2/numeric-manifest.json'),ledgerRows=require('../docs/poe2/ledger.json').entries;
   // The archive's gem filter excludes numeric profiles belonging to Unique items.
   const numericTotal=ledgerRows.filter(e=>e.ver.startsWith('0.')&&['Skills','Support Gems'].includes(e.cat)&&/^(Checked|Confirmed)/.test(e.source_status)&&Boolean(numericManifest[e.ver]?.records?.[e.id])).length;
   assert.ok((await numericStatus.innerText()).startsWith('Selected patches: '+numericTotal+' gem records with numbers from the selected patch notes.'));
   await category.selectOption('Weapons');await blocked('Weapons');
   const expectedWeapons=ledgerRows.filter(e=>e.ver.startsWith('0.')&&(e.cat==='Weapons'||e.cat==='Unique Items'&&e.weapon_family?.length)).map(e=>e.id).sort();
   const shownWeapons=(await desktopRows.evaluateAll(rows=>rows.map(r=>r.dataset.eid))).sort();
   assert.equal(shownWeapons.length,Math.min(25,expectedWeapons.length));
   assert.ok(shownWeapons.every(id=>expectedWeapons.includes(id)));
   if(expectedWeapons.length<=25)assert.deepEqual(shownWeapons,expectedWeapons);
   assert.ok(['p050-uni-1-brutus-lead-sprinkler','p050-uni-1-death-s-harp','p050-uni-1-svalinn'].every(id=>expectedWeapons.includes(id)));
   for(const value of ['Unique Items','Uniques & Items','Classes & Ascendancies','Core Mechanics & Tree','Endgame & League','Monsters & QoL']){
    await category.selectOption(value);await blocked(value);
   }
   await category.selectOption('ALL');
   assert.ok(await numbers.isEnabled());assert.equal(await numbers.isChecked(),false);assert.equal(await numericStatus.isVisible(),false);
   await numbers.check();
   for(const value of ['Skills','Support Gems']){
    await category.selectOption(value);assert.ok(await numbers.isEnabled());assert.ok(await numbers.isChecked());assert.ok(await desktopRows.count()>0);
   }
   // A compatible category may deliberately have no numerical records.
   await p.locator('#ver-archive').selectOption('0.5.5');
   assert.ok(await numbers.isEnabled());assert.ok(await numbers.isChecked());
   assert.match(await numericStatus.innerText(),/No gems with numbers from patch notes/);
   await p.locator('#ver-archive').selectOption('0.5.0');
   await category.selectOption('Weapons');await blocked('Weapons');
   await filter.fill("Death's Harp");await p.locator('#source-archive').selectOption('CHECKED');
   assert.deepEqual(await desktopRows.evaluateAll(rows=>rows.map(r=>r.dataset.eid)),['p050-uni-1-death-s-harp']);
   const savedArchiveHash=new URL(p.url()).hash;
   await nav('search-roadmap');
   assert.equal(new URL(p.url()).hash,'#page=search-roadmap');
   assert.equal(await p.locator('[data-item-scope] button[value="patch"]').getAttribute('aria-pressed'),'true');
   filter=p.locator('#search-global');await filter.fill('Rapid Attacks');
   await p.locator('#container-global .entry-row').first().waitFor({state:'attached'});
   assert.equal(await filter.inputValue(),'Rapid Attacks');
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await p.goBack();await archive.waitFor();
   assert.equal(new URL(p.url()).hash,savedArchiveHash);
   assert.equal(await archive.locator('#search-archive').inputValue(),"Death's Harp");
   assert.equal(await archive.locator('#ver-archive').inputValue(),'0.5.0');
   assert.equal(await archive.locator('#source-archive').inputValue(),'CHECKED');
   await blocked('Weapons');
   assert.deepEqual(await desktopRows.evaluateAll(rows=>rows.map(r=>r.dataset.eid)),['p050-uni-1-death-s-harp']);
   console.log('PASS',engine,width,'native Home→1.0→Archive→Global, five unobstructed Archive keyboard stops, size, filter/reset, patch scope; compatible numerical and non-gem categories, exact Archive Back.');
  }finally{await ctx.close()}
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
