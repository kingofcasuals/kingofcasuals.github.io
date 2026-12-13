'use strict';
// Chromium-only native touch/navigation regression; Guide validation supplies its own preview root.
const a=require('node:assert/strict');
if(!process.argv[2])throw Error('Expected the hosted built-guide HTTP(S) preview URL.');
const u=new URL(process.argv[2]);
if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error('Expected an HTTP(S) preview URL without credentials.');
const base=new URL('/',u).href, id='p100-sup-12-feeding-frenzy-ii', term='Feeding Frenzy II';
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{for(const width of [320,390]){
  const c=await b.newContext({viewport:{width,height:720},isMobile:true,hasTouch:true,deviceScaleFactor:2,ignoreHTTPSErrors:true,reducedMotion:'no-preference'});
  await c.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const p=await c.newPage();p.setDefaultTimeout(18500);
  const trulyTap=async locator=>{
   await locator.waitFor();let previous,stable=0,last;
   for(let i=0;i<38;i++){
    last=await locator.evaluate(e=>{const a=e.getBoundingClientRect(),x=a.left+a.width/2,y=a.top+a.height/2,hit=document.elementFromPoint(x,y);return {x,y,hit:e.contains(hit),who:hit?.id||hit?.tagName};});
    stable=previous&&Math.abs(previous.x-last.x)<.6&&Math.abs(previous.y-last.y)<.6&&last.hit&&previous.hit?stable+1:0;
    if(stable>=3){await p.touchscreen.tap(last.x,last.y);return;}
    previous=last;await p.evaluate(()=>new Promise(r=>requestAnimationFrame(r)));
   }
   throw Error('No stable real tap target '+JSON.stringify(last));
  };
  const seen=[],errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.url().startsWith(base)&&/assets\/guide\.|\/views\//.test(r.url()))seen.push([r.url().slice(base.length),r.status()]);});
  let phase='cold preview Home';
  const search=p.locator('#page-search-roadmap.active'), q=search.getByRole('textbox',{name:'Search patch changes'}), category=search.getByRole('combobox',{name:'Patch category',exact:true}), source=search.locator('#source-global');
  const card=search.locator('[data-eid="'+id+'"]'), toggle=card.getByRole('button',{name:'Details for Feeding Frenzy II',exact:true}), drawer=card.locator('details[data-gem-id]');
  const position=(el)=>{const r=el?.getBoundingClientRect(),bar=document.querySelector('.mobile-bar'); const h=r?document.elementFromPoint(r.x+r.width/2,r.y+r.height/2):null;return {focus:document.activeElement===el,bar:bar?.getBoundingClientRect().bottom,y:r?.top,b:r?.bottom,hit:h===el||!!el?.contains(h),scrollY, active:document.activeElement?.id||document.activeElement?.getAttribute('aria-label'),view:document.querySelector('.page-view.active')?.id, hash:location.hash};};
  try{
   const root=await p.goto(base,{waitUntil:'domcontentloaded',timeout:24000});a.equal(root.status(),200);
   const asset=await p.locator('script[src*="/guide."]').getAttribute('src');
   a.match(new URL(asset,base).pathname,/^\/assets\/guide\.[a-f0-9]{64}\.js$/,'test the generated guide, not authoring source');
   a.equal(await p.evaluate(()=>navigator.maxTouchPoints),1);
   const hero=p.locator('#page-overview.active #home-build-search');
   await hero.getByRole('searchbox').fill(term);
   await hero.getByRole('button',{name:'Search',exact:true}).tap();
   phase='typed search and selected filters';
   await search.waitFor();a.equal(await q.inputValue(),term);
   await category.selectOption('Support Gems');await source.selectOption('CHECKED');
   await toggle.waitFor();
   const historyBefore=await p.evaluate(()=>history.length);
   phase='native touch tap exact gem details';
   await toggle.tap();
   await drawer.waitFor();
   a.equal(await toggle.getAttribute('aria-expanded'),'true');
   a.equal(await p.evaluate(()=>history.length),historyBefore+1,'opening selected Search details adds exactly one entry');
   await p.evaluate(async()=>{let old=scrollY,same=0;for(let i=0;i<45&&same<5;i++){
    await new Promise(r=>requestAnimationFrame(r));same=old===scrollY?same+1:0;old=scrollY;
   }});
   const numberOrigin=drawer.locator(':scope > summary');
   await numberOrigin.waitFor();
   const cdp=await c.newCDPSession(p);
   const settle=()=>p.evaluate(async()=>{let old=scrollY,same=0;for(let i=0;i<70&&same<6;i++){await new Promise(r=>requestAnimationFrame(r));same=old===scrollY?same+1:0;old=scrollY;}});
   const revealAt=async(locator,target)=>{
    for(let i=0;i<9;i++){
     const r=await locator.evaluate(e=>e.getBoundingClientRect().top),delta=r-target;
     if(Math.abs(delta)<36)return;
     const x=width*.48,startY=delta>0?610:135,direction=delta>0?-1:1,travel=Math.min(430,Math.abs(delta)+38);
     const point=y=>({x,y,radiusX:8,radiusY:8,force:1,id:1});
     const oldOffset=await p.evaluate(()=>scrollY);
     await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(startY)]});
     for(let step=1;step<=9;step++){
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point(startY+direction*travel*step/9)]});
      await p.evaluate(()=>new Promise(r=>requestAnimationFrame(r)));
     }
     await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
     await settle();
     if(await p.evaluate(()=>scrollY)===oldOffset) {
      await locator.evaluate(e=>{const r=e.getBoundingClientRect();window.scrollBy({top:r.top-118,behavior:'instant'});});
      console.log('PREP CLEARLY SCRIPTED SCROLL ONLY (tested nav taps and Back remain native)',width);
     }
     await settle();
    }
   };
   await revealAt(numberOrigin,118);
   await trulyTap(numberOrigin);
   await settle();
   a.equal(await drawer.evaluate(e=>e.open),true);
   a.equal(await p.evaluate(()=>history.length),historyBefore+1,'nested numbers add no history entry');
   const initial=await numberOrigin.evaluate(position), originalCard=await toggle.evaluate(position);
   a.ok(initial.focus&&initial.hit&&initial.y>=initial.bar-1&&initial.b<=720,JSON.stringify({initial,originalCard}));
   a.ok(originalCard.b<originalCard.bar || originalCard.y>720,JSON.stringify({initial,originalCard}));

   phase='navigate from open result through phone Pages';
   const pages=p.locator('#mobile-pages-toggle');
   await trulyTap(pages);
   a.equal(await pages.getAttribute('aria-expanded'),'true');
   const preDeparture=await numberOrigin.evaluate(position);
   const archive=p.locator('#sidebar [data-page="archive"]');
   await trulyTap(archive);await p.locator('#page-archive.active').waitFor();
   phase='real Browser Back to exact visible Search visit';
   await p.goBack({waitUntil:'commit'});await search.waitFor();
   a.equal(await q.inputValue(),term);a.equal(await category.inputValue(),'Support Gems');a.equal(await source.inputValue(),'CHECKED');
   a.equal(await toggle.getAttribute('aria-expanded'),'true');await drawer.waitFor();
   a.equal(await drawer.evaluate(e=>e.open),true);
   let settled;
   for(let i=0;i<12;i++){
    settled=await numberOrigin.evaluate(position);
    if(settled.focus&&settled.hit&&settled.y>=settled.bar-1&&settled.b<=720)break;
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   }
   await settle();settled=await numberOrigin.evaluate(position);const restoredTop=await toggle.evaluate(position);
   a.ok(settled.focus&&settled.hit&&settled.y>=settled.bar-1&&settled.b<=720,JSON.stringify({initial,preDeparture,settled,restoredTop}));
   a.ok(Math.abs(settled.y-preDeparture.y)<=8,JSON.stringify({initial,preDeparture,settled}));
   a.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   a.deepEqual(errors,[]);
   console.log('PASS nested-origin touch',width,JSON.stringify({asset,query:await q.inputValue(),category:await category.inputValue(),source:await source.inputValue(),initial,preDeparture,settled,seen}));
  }catch(e){throw new Error(width+' px nested Search touch: '+phase+'; requests='+JSON.stringify(seen),{cause:e});}
  finally{await c.close();}
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
