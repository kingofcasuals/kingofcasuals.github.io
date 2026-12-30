const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {verifyLanes}=require('./check_class_guide_links_browser.cjs');
if(!process.argv[2]) throw Error('Usage: node tools/check_home_landing_browser.cjs PREVIEW_URL');
const base=new URL('/',process.argv[2]).href,origin=new URL(base).origin;
const home='#page-overview.active',patch='#page-p100.active',global='#page-search-roadmap.active';
const id='p100-sup-12-feeding-frenzy-ii',gem=`[data-eid="${id}"]`;
const aliases=[['#cls-witch','#page-classes.active #cls-witch.highlight'],['#updates=1.0.0','#page-p100.active [id="note-revisions-1.0.0"][open]'],['#patch=1.0.0',patch],['#p100-sk-13',patch+' [data-eid="p100-sk-sys3-boneshatter"].highlight'],['#p050-sup-1-freezing-salvo','#page-archive.active [data-eid="p050-sk-2-freezing-salvo"].highlight']];
async function overflow(p,label){
 const [w,s]=await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]);
 assert.ok(s<=w+1,`${label} overflows: ${s} > ${w}`);
}
async function verifyExternalRecovery(p,view,raw){
 const miss=view.locator('#container-global .guide-empty-results');
 await miss.getByText('No matching patch changes.',{exact:true}).waitFor();
 const sites=miss.locator('details');
 assert.equal(await sites.getAttribute('open'),null);
 await sites.locator('summary').press('Enter');
 assert.equal(await sites.getAttribute('open'),'');
 const links=sites.getByRole('link');
 assert.deepEqual(await links.allInnerTexts(),['Search PoE2DB ↗','Search Icy Veins ↗','Search Google ↗']);
 const expected=['site:poe2db.tw '+raw,'site:icy-veins.com '+raw,raw+' Path of Exile 2'];
 for(let i=0;i<expected.length;i++){
   const link=links.nth(i),u=new URL(await link.getAttribute('href'));
   assert.equal(u.origin+u.pathname,'https://www.google.com/search');
   assert.equal(u.searchParams.get('q'),expected[i]);
   assert.equal(await link.getAttribute('target'),'_blank');
   assert.equal(await link.getAttribute('rel'),'noopener noreferrer');
 }
 assert.equal(await view.locator('[data-eid]').count(),0);await overflow(p,'empty search');
 return miss;
}
async function verifySearch(p,c){
 const q=p.locator('#home-build-query'),view=p.locator(global),target=view.locator('#search-global');
 await q.fill('   ');await q.press('Enter');assert.equal(new URL(p.url()).hash,'');assert.ok(await q.evaluate(el=>el===document.activeElement));
 await q.fill('  Feeding Frenzy II  ');await q.press('Enter');await view.locator(gem).waitFor();assert.equal(new URL(p.url()).hash,'#page=search-roadmap');
 assert.equal(await p.title(),'Global Search | King of Casuals | PoE 2 Companion');
 assert.equal(await target.inputValue(),'Feeding Frenzy II');assert.ok(await target.evaluate(el=>el===document.activeElement));
 assert.equal(await view.locator('[data-eid]').first().getAttribute('data-eid'),id);
 await p.goBack();await p.locator(home).waitFor();assert.equal(new URL(p.url()).hash,'');assert.equal(await p.title(),'King of Casuals | PoE 2 Companion');await p.goForward();await view.locator(gem).waitFor();assert.equal(await target.inputValue(),'Feeding Frenzy II');assert.equal(await p.title(),'Global Search | King of Casuals | PoE 2 Companion');
 const incoming=await c.newPage();
 try{
   await incoming.goto(base+'#'+id,{waitUntil:'domcontentloaded'});await incoming.locator(patch+' '+gem+'.highlight').waitFor();
   const d=incoming.locator(`details[data-gem-id="${id}"]`);if(await d.getAttribute('open')===null)await d.locator('summary').click();
   await d.locator('tbody tr').first().waitFor();const rows=await d.locator('tbody tr').allTextContents();
   assert.match(rows.join(' ').replace(/\s+/g,' '),/30%.*35%.*15%.*30%/);await overflow(incoming,'gem');
 }finally{await incoming.close();}
 await p.goBack();await p.locator(home).waitFor();await q.fill('zzkocnostatqxyz');await q.press('Enter');
 const miss=await verifyExternalRecovery(p,view,'zzkocnostatqxyz');
 // The Original Sin amendment now matches in Patch changes. Use the
 // no-match recovery before changing the query so the action stays available.
 await miss.getByRole('button',{name:'Search all items',exact:true}).press('Enter');
 assert.equal(await target.inputValue(),'zzkocnostatqxyz');
 assert.ok(await target.evaluate(el=>el===document.activeElement));
 await target.fill('Original Sin');
 const ring=view.locator('[data-item-id="unique:original-sin:regular"]');
 await ring.waitFor();
 assert.equal(await target.inputValue(),'Original Sin');
 assert.equal(await target.evaluate(el=>el===document.activeElement),true);
 await ring.press('Enter');
 await view.getByRole('region',{name:'Original Sin item details'}).getByText(/Existing copies are unaffected/i).first().waitFor();
 await p.goBack();await ring.waitFor();
 assert.equal(await target.inputValue(),'Original Sin');
 await p.goBack();await miss.waitFor();
 assert.equal(await target.inputValue(),'zzkocnostatqxyz');
 // Type the exact name in restored Patch changes: its verified launch
 // amendment should now replace the no-match recovery prompt.
 await target.fill('Original Sin');
 await view.locator('[data-eid="p100-rev1211-original-sin"]').waitFor();
 assert.equal(await miss.count(),0);
}
async function verifyLegacy(p){
 for(const [hash,s] of aliases){await p.goto(base+hash,{waitUntil:'domcontentloaded'});await p.locator(s).waitFor();}
 await p.goto(base+'#watchlist',{waitUntil:'domcontentloaded'});const w=p.locator('#build-watchlist');
 await w.locator('#watchlist-input').fill('Graveturn Bell');await w.getByRole('button',{name:'Add to watchlist'}).click();
 const t=w.locator('#watchlist-topics').getByRole('button',{name:/Graveturn Bell/});await t.waitFor();
 await p.goto(base,{waitUntil:'domcontentloaded'});const q=p.locator('#home-build-query');await q.fill('1.0.0 Arc');await q.press('Enter');
 const a=p.locator(global+' [data-eid]').first();await a.waitFor();assert.equal(await a.getAttribute('data-eid'),'p100-checked-arc');
 await p.goto(base+'#watchlist',{waitUntil:'domcontentloaded'});await p.reload({waitUntil:'domcontentloaded'});await t.waitFor();
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
 try{
   for(const [width,height] of [[1920,1080],[1366,768],[1080,720],[390,850],[320,640]]){
     const c=await b.newContext({viewport:{width,height},reducedMotion:'reduce'});
     try{
       await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
       const p=await c.newPage(),errors=[];p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message));
       if(width===1366)await p.clock.install({time:new Date('2026-12-09T14:12:34Z')});
       await p.goto(base,{waitUntil:'domcontentloaded'});
       const m=p.locator(home),left=m.getByRole('heading',{name:/^What should I play\?$/i}),right=m.getByRole('heading',{name:/^What changed in 1\.0\.1\?$/i});
       await left.waitFor();await right.waitFor();await m.getByRole('heading',{name:'What changed at launch?',exact:true}).waitFor();await overflow(p,`home ${width}`);
       const avatar=m.locator('.home-start-header .home-avatar img');
       await avatar.waitFor();
       assert.equal(await avatar.getAttribute('alt'),'EMP1241 avatar');
       await avatar.evaluate(img=>img.decode());
       const icon=await avatar.boundingBox();
       assert.ok(icon&&icon.width>=50&&icon.y+icon.height<height,JSON.stringify(icon));
       if([320,390,1920].includes(width)){
         const eventPanel=m.locator('section[aria-labelledby="home-castle-event-title"]');
         for(const [id,path] of [['home-weapon-event-art','assets/home-illustrations/weapons-of-mass-corruption.162ccfbf10f318d277237daece230fb20589f88234be1f11928de8ca246eb088.svg'],['home-war-atlas-art','assets/home-illustrations/war-atlas.4be6f5d7c25dcf30e57ed5b83eb7e9dc368d0a6cc7fa095df541ab865c8d53b6.svg']]){
           const image=eventPanel.locator('#'+id);await image.scrollIntoViewIfNeeded();
           // Lazy SVG source selection is asynchronous after Home mounts. Require the actual current image
           // to load from its exact immutable URL before asking the native decoder to confirm it.
           const ready=await p.waitForFunction(({id,url,relative})=>{
            const el=document.querySelector('#page-overview.active #'+id);
            return el instanceof HTMLImageElement&&el.isConnected&&el.getAttribute('src')===relative&&el.currentSrc===url&&el.complete&&el.naturalWidth===1200&&el.naturalHeight===600;
           },{id,url:base+path,relative:'./'+path});
           assert.equal(await ready.jsonValue(),true);await ready.dispose();
           const witness=await image.evaluate(async (el,{id,url,relative})=>{
            const selector='#page-overview.active #'+id;
            const same=()=>el instanceof HTMLImageElement&&el.isConnected&&document.querySelector(selector)===el&&el.getAttribute('src')===relative&&el.currentSrc===url&&el.complete&&el.naturalWidth===1200&&el.naturalHeight===600;
            const state=()=>({connected:el.isConnected,sameNode:document.querySelector(selector)===el,currentSrc:el.currentSrc,complete:el.complete,width:el.naturalWidth,height:el.naturalHeight});
            await new Promise(requestAnimationFrame);
            const before=state();
            if(!same())throw Error('Home illustration not ready '+id+': '+JSON.stringify(before));
            try{await el.decode()}catch(e){throw Error('Home illustration native decode '+id+': '+JSON.stringify({name:e.name,message:e.message,before,after:state()}));}
            if(!same())throw Error('Home illustration changed during decode '+id+': '+JSON.stringify({before,after:state()}));
            const r=el.getBoundingClientRect();
            return {dimensions:[el.currentSrc,el.naturalWidth,el.naturalHeight],layout:r.width>=220&&r.height>=100&&r.left>=0&&r.right<=innerWidth+1};
           },{id,url:base+path,relative:'./'+path});
           assert.deepEqual(witness.dimensions,[base+path,1200,600]);
           assert.ok(witness.layout,id+' '+width);
         }
         await overflow(p,'Home event illustrations '+width);
         const atlas=eventPanel.getByRole('link',{name:'Open War Atlas →',exact:true});
         assert.equal(await atlas.count(),1);
         assert.equal(await atlas.getAttribute('id'),'home-war-atlas');
         assert.equal(await atlas.getAttribute('href'),'./war-atlas/');
         assert.equal(await atlas.getAttribute('target'),null);
         assert.equal(await eventPanel.locator('[aria-labelledby="home-war-atlas-title"] a').count(),1);
         assert.equal(await m.locator('#home-war-atlas-link,a[href="https://exilenexus.com/poe2/conquerors"]').count(),0);
         await p.evaluate(()=>scrollTo(0,0));
       }
       if(width===320){
         const second=await p.locator('.home-entry-box').nth(1).boundingBox();
         const viewH=await p.evaluate(()=>innerHeight);
         assert.ok(second&&second.width<=width&&viewH===height,JSON.stringify(second));
         const menu=p.locator('#mobile-pages-toggle');
         assert.ok((await menu.boundingBox()).height>=44);
         await menu.click();
         await p.locator('#sidebar button[data-page="classes"]').click();
         await p.locator('#page-classes.active h2').first().waitFor();
         assert.equal(await menu.getAttribute('aria-expanded'),'false');
         assert.ok(await p.locator('#page-classes.active h2').first().evaluate(el=>el===document.activeElement));
         await p.goto(base,{waitUntil:'domcontentloaded'});await left.waitFor();
       }
       if(width>=1080){
         const boxes=await p.locator('.home-entry-box').evaluateAll(els=>els.map(e=>e.getBoundingClientRect().bottom));
         assert.ok(boxes.length===2&&boxes.every(y=>y<=height),JSON.stringify(boxes));
       }
       const f=m.locator('#home-build-search');await f.getByRole('combobox',{name:/Search skills, items, and patch notes/i}).waitFor();
       if(process.env.KOC_SCREENSHOT_DIR&&(width===1366||width===390)) await p.screenshot({path:process.env.KOC_SCREENSHOT_DIR+'/landing-'+width+'.png'});
       if(width===1366){
         const timer=p.locator('#comeback-countdown [data-part]');const before=await timer.allTextContents();
         assert.equal(before.length,4);assert.ok(before.every(x=>/^\d+$/.test(x.trim())));
         await p.clock.fastForward(2200);assert.notDeepEqual(await timer.allTextContents(),before);
         await m.getByRole('link',{name:/Pick a playstyle/}).click();
         await p.locator('#page-classes.active').waitFor();
         await verifyLanes(p);
         await p.goBack();await m.waitFor();
       }
       if(width===1366||width===390) await verifySearch(p,c);
       if(width===320){
         const raw='zzkocnostatqxyz & "qqzx"',q=p.locator('#home-build-query'),view=p.locator(global);
         await q.fill(raw);await q.press('Enter');
         await view.locator('#search-global').waitFor();
         assert.equal(await view.locator('#search-global').inputValue(),raw);
         await verifyExternalRecovery(p,view,raw);
         await p.goBack();await m.waitFor();
       }
       if(width===390) await verifyLegacy(p);
       assert.deepEqual(errors,[]);console.log('PASS',width,height);
     }finally{await c.close();}
   }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
