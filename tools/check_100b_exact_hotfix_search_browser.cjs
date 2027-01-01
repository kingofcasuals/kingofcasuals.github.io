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

  const x=await b.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:width===390?'no-preference':'reduce'});
  try{
   x.setDefaultTimeout(9000);
   const xboxErrors=[];x.on('pageerror',err=>xboxErrors.push(err.message));
   await x.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const s=x.locator('#page-search-roadmap.active'),input=s.locator('#search-global'),cat=s.locator('#cat-global'),src=s.locator('#source-global'),link=s.locator('[data-history-hotfix-note] a');
   const id='history-dec12-xbox-portal-fix',hash='#'+id,filtered=width===390;
   const query=filtered?'1.0.0 Xbox portal fix':'Xbox portal';
   await x.goto(route);
   if(filtered){await cat.selectOption('Monsters & QoL');await src.selectOption('CHECKED');}
   await input.fill(query);
   await link.waitFor();
   assert.equal(await link.count(),1);assert.equal(await link.getAttribute('href'),hash);
   assert.equal(await link.innerText(),'See the 1.0.0 launch log note for Xbox portal fix →');
   assert.equal(await s.locator('#count-global').innerText(),'0 matches');
   assert.equal(await s.locator('#container-global .entry-row').count(),0);
   await link.scrollIntoViewIfNeeded();
   const y=await x.evaluate(()=>scrollY),depth=await x.evaluate(()=>history.length);
   if(touch&&width===320)await link.tap();else await link.press('Enter');
   const note=x.locator(history+' #'+id);
   const verifyNote=async()=>{
    await note.waitFor();
    assert.equal(new URL(x.url()).hash,hash);
    assert.equal(await note.getAttribute('tabindex'),'-1');
    assert.match(await note.innerText(),/Dec 12, 3:18 p.m. Central.*Restart the game on Xbox.*unnumbered launch fix/s);
    const official=note.getByRole('link',{name:'Xbox portal fix ↗',exact:true});
    assert.equal(await official.count(),1);
    assert.equal(await official.getAttribute('href'),'https://pathofexile2.com/news/1758#:~:text=equipped%20MTX%20portals');
    assert.equal(await official.getAttribute('target'),'_blank');assert.equal(await official.getAttribute('rel'),'noopener noreferrer');
    assert.equal(await note.locator('time').getAttribute('datetime'),'2026-12-12T21:18:40.121Z');
    await x.waitForFunction(id=>{
     const n=document.getElementById(id),r=n?.getBoundingClientRect();
     const sticky=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));
     return n===document.activeElement&&r.width>0&&r.height>0&&r.top>=sticky-1&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    },id);
   };
   const verifyBack=async()=>{
    await link.waitFor();assert.equal(new URL(x.url()).hash,'#page=search-roadmap');
    assert.equal(await input.inputValue(),query);assert.equal(await cat.inputValue(),filtered?'Monsters & QoL':'ALL');assert.equal(await src.inputValue(),filtered?'CHECKED':'ALL');
    await x.waitForFunction(y=>Math.abs(scrollY-y)<=2&&document.activeElement?.id==='search-global',y);
    assert.equal(await x.evaluate(()=>history.length),depth+1);
   };
   await verifyNote();assert.equal(await x.evaluate(()=>history.length),depth+1);
   await x.goBack();await verifyBack();await x.goForward();await verifyNote();await x.goBack();await verifyBack();
   await cat.selectOption('ALL');await src.selectOption('ALL');
   for(const alias of ['Xbox portal','Xbox portal fix','1.0.0 Xbox portal fix']){await input.fill(alias);await link.waitFor();assert.equal(await link.count(),1);assert.equal(await link.getAttribute('href'),hash);}
   for(const other of ['Xbox','portal','Xbox cosmetic portal','Xbox portal fix II','1.0.0b Xbox portal','1.0.1 Xbox portal fix','0.5.5 Xbox portal']){await input.fill(other);assert.equal(await s.locator('[data-history-hotfix-note] a[href="'+hash+'"]').count(),0,other);}
   await input.fill('Xbox portal');await link.waitFor();
   for(const filter of ['DRAFT','NUMERIC','ALL_NUMBERS']){await src.selectOption(filter);assert.equal(await link.count(),0,filter);}
   await src.selectOption('ALL');await cat.selectOption('Support Gems');assert.equal(await link.count(),0);
   await cat.selectOption('Monsters & QoL');await link.waitFor();assert.deepEqual(xboxErrors,[]);
   console.log('PASS',engine,width,'exact Xbox launch-log shortcut, native history and scoped filters');
  }finally{await x.close();}

  // Two exact dated hardware fixes in fresh pages; the existing Xbox journey is untouched.
  for(const record of [
   {id:'history-hotfix-100c-13854',aliases:['Console textures','Console texture fix','PC texture fix'],name:'Console and lower-end PC textures',patch:'1.0.0c Hotfix 3',version:'1.0.0c',wrong:'1.0.0b',section:'section[aria-labelledby="history-hotfix-100c-13854"]',time:'2026-12-17T10:27:36Z',date:'Dec 17 at 4:27 a.m. Central',post:13854,source:'Read GGG’s Hotfix 3 notes ↗',evidence:/Fixed a bug that could unload textures on consoles and lower-end PCs[.]/,restart:'Restart the game to get the client changes.',negative:['console','textures','PC','console texture fix II']},
   {id:'history-100b-macos-linked-chat-crash',aliases:['macOS linked item crash','macOS chat crash','Mac linked item crash'],name:'macOS linked-chat-item crash',patch:'1.0.0b Hotfix 2',version:'1.0.0b',wrong:'1.0.0c',section:'section#hotfix-100b-2',time:'2026-12-15T07:20:37Z',date:'Dec 15, 1:20 a.m. Central',post:9380,source:'Official Hotfix 2 notes ↗',evidence:/Fixed a macOS crash when receiving a chat message with a linked item[.]/,restart:'Restart the game to get the client fixes.',negative:['Mac','macOS','Mac crash','macOS crash','chat','macOS chat crash II']}
  ]){
   const h=await b.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:width===390?'no-preference':'reduce'});
   try{
    h.setDefaultTimeout(9000);
    const hardwareErrors=[];h.on('pageerror',err=>hardwareErrors.push(err.message));
    await h.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    const s=h.locator('#page-search-roadmap.active'),input=s.locator('#search-global'),cat=s.locator('#cat-global'),src=s.locator('#source-global'),link=s.locator('[data-history-hotfix-note] a');
    const {id,aliases,name,patch,version,wrong,section,time,date,post,source,evidence,restart,negative}=record,hash='#'+id,filtered=width===390;
    const query=filtered?version+' '+aliases[1]:aliases[0];
    await h.goto(route);
    if(filtered){await cat.selectOption('Monsters & QoL');await src.selectOption('CHECKED');}
    await input.fill(query);await link.waitFor();
    assert.equal(await link.count(),1);assert.equal(await link.getAttribute('href'),hash);
    assert.equal(await link.innerText(),'See the '+patch+' note for '+name+' →');
    assert.equal(await s.locator('#count-global').innerText(),'0 matches');
    assert.equal(await s.locator('#container-global .entry-row').count(),0);
    await link.scrollIntoViewIfNeeded();
    const y=await h.evaluate(()=>scrollY),depth=await h.evaluate(()=>history.length);
    if(touch&&width===320)await link.tap();else await link.press('Enter');
    const note=h.locator(history+' #'+id),release=h.locator(history+' '+section);
    const verifyNote=async()=>{
     await note.waitFor();assert.equal(new URL(h.url()).hash,hash);
     assert.equal(await note.getAttribute('tabindex'),'-1');
     await h.waitForFunction(id=>{
      const n=document.getElementById(id),r=n?.getBoundingClientRect();
      const sticky=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));
      return n===document.activeElement&&r.width>0&&r.height>0&&r.top>=sticky-1&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
     },id);
     assert.equal(await release.locator('#'+id).count(),1);
     assert.match(await release.innerText(),evidence);
     if(post===9380)assert.match(await note.innerText(),evidence);
     assert.equal(await release.getByText(restart,{exact:true}).count(),1);
     assert.equal(await release.locator('time').getAttribute('datetime'),time);
     assert.equal(await release.locator('time').innerText(),date);
     const official=release.getByRole('link',{name:source,exact:true});
     assert.equal(await official.count(),1);assert.equal(await official.getAttribute('href'),'https://pathofexile2.com/community/post/'+post);
     assert.equal(await official.getAttribute('target'),'_blank');assert.equal(await official.getAttribute('rel'),'noopener noreferrer');
    };
    const verifyBack=async()=>{
     await link.waitFor();assert.equal(new URL(h.url()).hash,'#page=search-roadmap');
     assert.equal(await input.inputValue(),query);assert.equal(await cat.inputValue(),filtered?'Monsters & QoL':'ALL');assert.equal(await src.inputValue(),filtered?'CHECKED':'ALL');
     await h.waitForFunction(y=>Math.abs(scrollY-y)<=2&&document.activeElement?.id==='search-global',y);
     assert.equal(await h.evaluate(()=>history.length),depth+1);
    };
    await verifyNote();assert.equal(await h.evaluate(()=>history.length),depth+1);
    await h.goBack();await verifyBack();await h.goForward();await verifyNote();await h.goBack();await verifyBack();
    await cat.selectOption('ALL');await src.selectOption('ALL');
    for(const alias of [...aliases,version+' '+aliases[1]]){await input.fill(alias);await link.waitFor();assert.equal(await link.count(),1);assert.equal(await link.getAttribute('href'),hash);}
    for(const other of [...negative,wrong+' '+aliases[0],'1.0.0 '+aliases[0],'1.0.1 '+aliases[0],'0.5.5 '+aliases[0]]){await input.fill(other);assert.equal(await s.locator('[data-history-hotfix-note] a[href="'+hash+'"]').count(),0,other);}
    await input.fill(aliases[0]);await link.waitFor();
    for(const filter of ['DRAFT','NUMERIC','ALL_NUMBERS']){await src.selectOption(filter);assert.equal(await link.count(),0,filter);}
    await src.selectOption('ALL');await cat.selectOption('Support Gems');assert.equal(await link.count(),0);
    await cat.selectOption('Monsters & QoL');await link.waitFor();assert.deepEqual(hardwareErrors,[]);
    console.log('PASS',engine,width,'exact dated hardware shortcut',id,'native history and scoped filters');
   }finally{await h.close();}
  }
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
