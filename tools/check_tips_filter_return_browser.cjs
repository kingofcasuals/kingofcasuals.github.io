'use strict';
const assert=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const driver=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine],base=new URL('/',process.argv[2]).href;
const options={executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)};
if(engine==='chromium'){
 options.args=['--blink-settings=minimumFontSize=25,minimumLogicalFontSize=25'];
 if(process.env.USE_DEV_SHM==='1')options.ignoreDefaultArgs=['--disable-dev-shm-usage'];
}
if(engine==='firefox')options.firefoxUserPrefs={'font.minimum-size.x-western':25};
const anchor='#tip-custom-shield-filters a[href="#item-filter-1-0"]',ref='#page-p100.active #item-filter-1-0 > summary';
const focus=(p,selector)=>p.waitForFunction(s=>document.activeElement.matches(s),selector);
const state=(p,selector)=>p.evaluate(async selector=>{
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
 const n=document.querySelector(selector);
 let y=[];
 for(let d=n?.closest('details');d;d=d.parentElement.closest('details'))y.push(d.open);
 const rs=[...n.getClientRects()].filter(r=>r.width&&r.height);
 const vv=visualViewport,edge=Math.max(vv?.offsetTop||0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(x=>x.offsetHeight&&getComputedStyle(x).position==='sticky').map(x=>x.getBoundingClientRect().bottom)),floor=(vv?.offsetTop||0)+(vv?.height||innerHeight);
 const visible=rs.length>0&&rs.every(r=>r.top>=edge-.5&&r.bottom<=floor+.5&&n.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)));
 const r=n.getBoundingClientRect();
 return {hash:location.hash,y:scrollY,rect:[r.left,r.top,r.width,r.bottom],open:y,visible,focus:n===document.activeElement,
  over:document.documentElement.scrollWidth>document.documentElement.clientWidth};
},selector);
(async()=>{const b=await driver.launch(options);try{
 for(const [width,height]of [[320,568],[568,320],[1920,900]]){
  const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce',serviceWorkers:'block'});
  p.setDefaultTimeout(15000);
  try{
   await p.route('**/*',r=>r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
   if(engine==='webkit')await p.addInitScript(()=>window.addEventListener('DOMContentLoaded',()=>document.documentElement.style.fontSize='200%',{once:true}));
   await p.bringToFront();
   await p.goto(base+'#page=tips',{waitUntil:'commit'});
   const tips=p.locator('#page-tips.active'), opener=tips.locator(anchor);
   const group=tips.locator('summary').filter({hasText:'Gear and passive tree checks'});
   await group.press('Enter');
   await opener.waitFor();
   const filter=tips.locator('#tip-custom-shield-filters');
   assert.equal(await filter.getByRole('heading',{name:'Set up or update your loot filter',exact:true}).count(),1);
   assert.equal(await filter.locator(':scope > p').first().innerText(),'On PC or console, sign in to the official PoE 2 Item Filters list with the account you play on, choose a filter marked for your game version, and subscribe to it. Restart the game if needed, then open Options → Game and select the filter from the item-filter dropdown.');
   assert.equal(await filter.locator(':scope > p').nth(2).innerText(),'If you edit your own filter, check any rule that only matches the old Shield class. 1.0 uses Tower Shields, Crest Shields, and Targes. If you match exact names, check renamed bases like Ancient Greatblade (now Chieftain Sword) and Sword Spear (now Bladed Spear). GGG’s full list also covers new items, including Stackable Currency and Skill Gems.');
   assert.deepEqual(await filter.locator('a').evaluateAll(xs=>xs.map(x=>[x.textContent,x.getAttribute('href'),x.target,x.rel])),[
     ['official PoE 2 Item Filters list','https://pathofexile2.com/item-filter/ladder','_blank','noopener noreferrer'],
     ['GGG: console filters ↗','https://www.pathofexile.com/forum/view-thread/3695606','_blank','noopener noreferrer'],
     ['Filter maintainer: setup steps ↗','https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2#how-to-install','_blank','noopener noreferrer'],
     ['GGG’s item filter changes ↗','https://pathofexile2.com/news/1420','_blank','noopener noreferrer'],
     ['Browse 1.0 loot-filter names and classes →','#item-filter-1-0','','']
   ]);
   const filterOrigin=await p.evaluate(()=>[location.hash,history.length]);
   // Real keyboard order through each non-mutating external anchor, without opening it.
   await group.focus();
   for(const link of await filter.locator('a').all()){
    await p.keyboard.press('Tab');
    assert.equal(await link.evaluate(e=>document.activeElement===e),true);
    assert.deepEqual(await p.evaluate(()=>[location.hash,history.length]),filterOrigin);
   }
   assert.equal(await opener.innerText(),'Browse 1.0 loot-filter names and classes →');
   await opener.focus();
   const before=await state(p,anchor);
   assert(before.focus&&before.visible&&!before.over);
   assert.deepEqual(before.open,[true]);
   await p.keyboard.press('Enter');
   await focus(p,ref);
   assert.equal(new URL(p.url()).hash,'#item-filter-1-0');
   assert((await state(p,ref)).visible,'Filter Notes summary is visible beneath navigation');
   assert.match(await p.locator(ref).innerText(),/^1\.0 loot filter: item names and classes/);
   await p.keyboard.press('Tab');
   await focus(p,'#tip-filter-search');
   const lookup=p.locator('#tip-filter-search'),reference=p.locator('#page-p100.active #item-filter-1-0');
   const lookupOrigin=await p.evaluate(()=>[location.hash,history.length]);
   const lookupRows=reference.locator('[data-filter-group]:not([hidden]) li:not([hidden])');
   const lookupStatus=reference.getByRole('status');
   const checkLookup=async(value,rows,message)=>{
    await lookup.fill(value);
    assert.deepEqual(await lookupRows.allTextContents(),rows);
    assert.equal(await lookupStatus.textContent(),message);
    assert.deepEqual(await p.evaluate(()=>[location.hash,history.length]),lookupOrigin);
    assert.equal(await lookup.evaluate(e=>e===document.activeElement),true);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),true);
   };
   await checkLookup('BaseType "Sword Spear" "Ancient Greatblade" "Fixture Unlisted"',['Ancient Greatblade → Chieftain Sword','Sword Spear → Bladed Spear'],'2 matching entries. Not listed in this 1.0 reference: Fixture Unlisted.');
   await checkLookup('BaseType "bladed spear" "Sword Spear" "Sword Spear"',['Sword Spear → Bladed Spear'],'1 matching entry.');
   await checkLookup('BaseType "Fixture Unlisted" "FIXTURE UNLISTED"',[],'No matching entries. Not listed in this 1.0 reference: Fixture Unlisted.');
   await checkLookup('BaseType "Sword Spea"',[],'No matching entries. Not listed in this 1.0 reference: Sword Spea.');
   await checkLookup('Sword Spear',['Sword Spear → Bladed Spear'],'1 matching entries');
   await checkLookup('BaseType Sword Spear',[],'No matching entries');
   await checkLookup('BaseType "'+'X'.repeat(2040)+'"',[],'No matching entries');
   await lookup.fill('');
   assert.equal(await lookupRows.count(),591);
   assert.equal(await lookupStatus.textContent(),'');
   assert.deepEqual(await p.evaluate(()=>[location.hash,history.length]),lookupOrigin);
   assert.equal(await lookup.evaluate(e=>e===document.activeElement),true);
   await p.goBack({waitUntil:'commit'});
   await focus(p,'#page-tips.active '+anchor);
   const returned=await state(p,anchor);
   const {y:beforeY,rect:beforeRect,...beforeContext}=before;
   const {y:afterY,rect:afterRect,...afterContext}=returned;
   assert.deepEqual(afterContext,beforeContext);
   // Firefox can quantize a scroll position to a fractional CSS pixel.
   assert(Math.abs(afterY-beforeY)<=.5,'exact reading position within browser subpixel quantization');
   for(let i=0;i<beforeRect.length;i++)assert(Math.abs(afterRect[i]-beforeRect[i])<=.5,'same positioned source link');
   // Follow the existing Gear sources from the returned opener to the next jewel-radius source.
   const nextOrigin=await p.evaluate(()=>[location.hash,history.length]);
   for(const [label,url] of [
    ['Salvage and disenchant ↗','https://poe2explained.com/mechanics/salvage-and-gold/'],
    ['Finding the Forge ↗','https://poe2db.tw/us/Finding_the_Forge'],
    ['GGG trading FAQ ↗','https://www.pathofexile.com/forum/view-thread/3828185']
   ]){
    const link=tips.locator('#tip-unwanted-gear').getByRole('link',{name:label,exact:true});
    assert.equal(await link.count(),1);
    await p.keyboard.press('Tab');
    assert.deepEqual(await link.evaluate(e=>[e===document.activeElement,e.href,e.target,e.rel]),[true,url,'_blank','noopener noreferrer']);
    assert.deepEqual(await p.evaluate(()=>[location.hash,history.length]),nextOrigin);
   }
   for(const [label,href] of [
    ['Artificer’s Orb','#item=currency%3Aartificer-s-orb%3Aregular'],
    ['Gemcutter’s Prism','#item=currency%3Agemcutter-s-prism%3Aregular'],
    ['Blacksmith’s Whetstone','#item=currency%3Ablacksmith-s-whetstone%3Aregular']
   ]){
    const link=tips.locator('#tip-sockets-quality-currency').getByRole('link',{name:label,exact:true});
    assert.equal(await link.count(),1);
    await p.keyboard.press('Tab');
    assert.deepEqual(await link.evaluate(e=>[e===document.activeElement,e.getAttribute('href'),e.target,e.rel]),[true,href,'','']);
    assert.deepEqual(await p.evaluate(()=>[location.hash,history.length]),nextOrigin);
   }
   const currency=tips.locator('#tip-sockets-quality-currency').getByRole('link',{name:'1.0.1 currency data ↗',exact:true});
   assert.equal(await currency.count(),1);
   await p.keyboard.press('Tab');
   assert.deepEqual(await currency.evaluate(e=>[e===document.activeElement,e.href,e.target,e.rel]),[true,'https://vaal.tools/crafting/?tab=soulcores','_blank','noopener noreferrer']);
   assert.deepEqual(await p.evaluate(()=>[location.hash,history.length]),nextOrigin);
   // Stance advice moved intact to Combat; its source is still present but
   // cannot receive Tab while that independent disclosure remains closed.
   const combat=tips.locator('#tips-combat-controller-controls');
   assert.equal(await combat.getAttribute('open'),null);
   const stance=combat.locator('#tip-ready-stance a[href="https://pathofexile2.com/community/post/8442#bug-fixes"]');
   assert.equal(await stance.count(),1);
   assert.deepEqual(await stance.evaluate(e=>[e.textContent,e.href,e.target,e.rel]),['1.0.0b ↗','https://pathofexile2.com/community/post/8442#bug-fixes','_blank','noopener noreferrer']);
   assert.equal(await stance.isVisible(),false);
   const jewel=tips.locator('#tips-gear-passive-checks article').filter({has:p.getByRole('heading',{name:'Recheck what your radius jewel reaches',exact:true})}).getByRole('link',{name:'GGG: jewel radius ↗',exact:true});
   assert.equal(await jewel.count(),1);
   await p.keyboard.press('Tab');
   assert.deepEqual(await jewel.evaluate(e=>[e===document.activeElement,e.href,e.target,e.rel]),[true,'https://pathofexile2.com/community/post/683#item-changes','_blank','noopener noreferrer']);
   assert.deepEqual(await p.evaluate(()=>[location.hash,history.length]),nextOrigin);
   await p.goForward({waitUntil:'commit'});
   await focus(p,ref);
   await p.goBack({waitUntil:'commit'});
   await focus(p,'#page-tips.active '+anchor);
   await opener.click();
   await focus(p,ref);
   await p.goBack({waitUntil:'commit'});
   await tips.waitFor();
   assert(!(await state(p,anchor)).focus,'pointer return must not inherit a previous keyboard ownership marker');
   const general=tips.locator('a[href="#page=p100"]');
   await general.press('Enter');
   await p.locator('#page-p100.active').waitFor();
   assert.equal(new URL(p.url()).hash,'#page=p100');
   await p.goBack({waitUntil:'commit'});
   await tips.waitFor();
   assert(!(await state(p,anchor)).focus,'other Tips routes must not restore the Filter Notes source');
   console.log(engine,width,height,'exact keyboard return, next Tab, Forward and pointer/site controls passed');
  }finally{await p.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
