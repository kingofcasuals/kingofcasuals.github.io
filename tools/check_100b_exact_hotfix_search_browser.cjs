'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const btype=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine],base=new URL('/',process.argv[2]).href;
const records=[
 ['Mutable Star','mutable-star','Unique Items',8957,/no longer gives too much effective Armour/],
 ['Conduit of the Stormy Seas','stormy-seas','Classes & Ascendancies',8957,/fixed crashes tied to Eviscerate and Conduit of the Stormy Seas/],
 ['Conquerors battles','conqueror-retry','Endgame & League',8957,/respawn to retry the fight/],
 ['Vampiric','vampiric','Endgame & League',9380,/only works on Conquerors Troops in your army/],
 ['Third weapon set','third-weapon-set','Core Mechanics & Tree',9380,/could stop working or lose their allocation/],
 ['The Trialmaster','trialmaster','Endgame & League',9380,/stops time when intended/],
 ['Holyflame Link','holyflame-link','Skills',9380,/Fixed a crash when using Holyflame Link/],
 ['Burning Monolith','burning-monolith','Endgame & League',10735,/Fixed a rare bug where the Burning Monolith could fail to complete on the Atlas\./],
];
const route=base+'#page=search-roadmap',history='#page-p100.active';
(async()=>{
 const b=await btype.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
 try{for(const [width,height] of [[320,568],[390,844],[1440,960]]){
  const touch=width<500&&engine!=='firefox';
  const p=await b.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:width===390?'no-preference':'reduce'});
  p.setDefaultTimeout(9000);
  const errors=[];p.on('pageerror',err=>errors.push(err.message));
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const search=p.locator('#page-search-roadmap.active'),q=search.locator('#search-global');
  const shortcut=search.locator('[data-history-hotfix-note] a'),category=search.locator('#cat-global'),source=search.locator('#source-global');
  await p.goto(route);
  for(const [query,slug,cat,post,evidence] of records){
   const id='history-100b-'+slug, filtered=width===390;
   const input=filtered?'1.0.0b '+query:query;
   if(filtered){await category.selectOption(cat);await source.selectOption('CHECKED');}
   await q.fill(input);
   await shortcut.waitFor();
   assert.equal(await shortcut.count(),1);
   assert.equal(await shortcut.getAttribute('href'),'#'+id);
   assert.match(await shortcut.innerText(),post===10735?/1\.0\.0b Hotfix 3 note/:post===9380?/1\.0\.0b Hotfix 2 note/:/1\.0\.0b Hotfix note/);
   assert.equal(await search.locator('#count-global').innerText(),'0 matches');
   assert.equal(await search.locator('#container-global .entry-row').count(),0);
   await shortcut.scrollIntoViewIfNeeded();
   const y=await p.evaluate(()=>scrollY);
   if(touch&&width===320)await shortcut.tap();
   else await shortcut.press('Enter');
   const note=p.locator(history+' #'+id);
   await note.waitFor();
   assert.match(await note.innerText(),evidence);
   const release=p.locator(history+' #'+(post===10735?'hotfix-100b-3':post===9380?'hotfix-100b-2':'hotfix-100b'));
   assert.equal(await release.locator('.release-current a').getAttribute('href'),'https://pathofexile2.com/community/post/'+post);
   assert.equal(new URL(p.url()).hash,'#'+id);
   await p.waitForFunction(id=>{
    const n=document.getElementById(id),r=n?.getBoundingClientRect();
    const sticky=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));
    return n===document.activeElement&&r.top>=sticky-1&&r.bottom<=innerHeight;
   },id);
   await p.goBack();
   await shortcut.waitFor();
   assert.equal(new URL(p.url()).hash,'#page=search-roadmap');
   assert.equal(await q.inputValue(),input);
   assert.equal(await category.inputValue(),filtered?cat:'ALL');
   assert.equal(await source.inputValue(),filtered?'CHECKED':'ALL');
   try{await p.waitForFunction(y=>Math.abs(scrollY-y)<=2&&document.activeElement?.id==='search-global',y);}
   catch(error){
    console.log('BACK_FAILURE',width,query,y,JSON.stringify(await p.evaluate(()=>({scrollY,id:document.activeElement?.id,active:document.activeElement?.tagName,saved:history.state?.globalSearchVisit?.saved,nav:window.navigation?.currentEntry?.getState?.()}))));
    throw error;
   }
  }
  await category.selectOption('ALL');await source.selectOption('ALL');
  for(const other of ['0.5.5 Mutable Star','1.0.0a Mutable Star','Conduit','Mutable','The Mutable Star II','Holyflame Link II','Stormy Seas','Set III','Conquerors','Eviscerate','Skitterbots','The Hallowed Monarch','Arbiter of Ash','Wardbound Minions','Monolith','Burning Monolith II','0.5.5 Burning Monolith']){
   await q.fill(other); assert.equal(await shortcut.count(),0,other);
  }
  await q.fill('The Mutable Star');
  await shortcut.waitFor();
  for(const src of ['DRAFT','NUMERIC','ALL_NUMBERS']){
   await source.selectOption(src);assert.equal(await shortcut.count(),0,src);
  }
  await source.selectOption('ALL');
  await category.selectOption('Support Gems');assert.equal(await shortcut.count(),0);
  await category.selectOption('Unique Items');await shortcut.waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS',engine,width,'8 exact official lookups, query/filters/focus/scroll Back and no unscoped aliases');
  await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
