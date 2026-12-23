'use strict';
const a=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const {[e]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
for (const [width,height] of [[320,568],[1920,900]]) {
 const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});
 p.setDefaultTimeout(12000);await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 const ready=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 await p.addInitScript(()=>{
  const trace=window.__mediaCampaignTrace=[];
  const snapshot=(type,event)=>{
   const describe=n=>n&&[n.tagName,n.id,n.getAttribute?.('href'),n.closest?.('.page-view')?.id];
   trace.push({type,at:performance.now(),hash:location.hash,active:describe(document.activeElement),
    target:describe(event.target),related:describe(event.relatedTarget),oldURL:event.oldURL,newURL:event.newURL,
    key:event.key,detail:event.detail,pointerType:event.pointerType,mediaVisit:history.state?.mediaVisit??null});
   if(trace.length>45)trace.shift();
  };
  for(const type of ['keydown','pointerdown','click','focusin','focusout','hashchange','popstate'])
   window.addEventListener(type,event=>{if(event.isTrusted)snapshot(type,event);},{capture:true,passive:true});
 });
 if(width===320)await p.addInitScript(()=>{
  const first=performance.timeOrigin;
  const probe=window.__mediaClockProbe={first,drifts:0};
  Object.defineProperty(performance,'timeOrigin',{configurable:true,get:()=>first+(probe.drifts?1:0)});
  window.addEventListener('hashchange',event=>{
   if(event.isTrusted&&location.hash==='#page=media'&&new URL(event.oldURL).hash==='#p100-camp-1')probe.drifts++;
  },{capture:true});
 });
 await p.goto(base+'#page=media');const media=p.locator('#page-media.active'),link=media.locator('a[href="#p100-camp-1"]');
 await link.waitFor();const beforeLink=link.locator('xpath=preceding-sibling::a');await beforeLink.focus();await p.keyboard.press('Tab');
 const owns=()=>link.evaluate(x=>x===document.activeElement);
 const hit=()=>link.evaluate(x=>{const r=x.getBoundingClientRect();return x.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));});
 const pos=()=>p.evaluate(()=>[scrollY,...Array.from(document.querySelectorAll('#page-media .media-strip'),r=>r.scrollLeft)]);
 const item=p.locator('#page-p100.active [data-eid="p100-camp-1"]');
 await ready();a.ok(await owns());a.ok(await hit());const old=await pos();
 await p.waitForFunction(()=>Boolean(history.state?.mediaVisit?.documentId),null,{timeout:1000});
 const departureMarker=await p.evaluate(()=>history.state.mediaVisit);a.ok(departureMarker);
 await p.keyboard.press('Enter');await item.waitFor();
 for(let n=0;n<2;n++){
  await p.goBack({waitUntil:'commit'});await media.waitFor();await ready();await ready();
  try{
   await p.waitForFunction(()=>{
    const link=document.querySelector('#page-media.active a[href="#p100-camp-1"]');
    return link&&document.activeElement===link;
   },null,{timeout:1000});
   a.ok(await owns(),'restore exact media link');
   a.ok(await hit(),'restored link is visible');
  }catch(error){
   const report=await p.evaluate(()=>{
    const link=document.querySelector('#page-media a[href="#p100-camp-1"]');
    const active=document.activeElement, rect=link?.getBoundingClientRect();
    const marker=history.state?.mediaVisit;
    const saved=typeof mediaVisits!=='undefined'&&marker?mediaVisits.get(marker.key):null;
    return {hash:location.hash,active:active&&[active.tagName,active.id,active.getAttribute('href'),active.closest('.page-view')?.id],
     viewport:[innerWidth,innerHeight],mediaVisit:marker??null,activeMediaVisit:typeof activeMediaVisit==='undefined'?null:activeMediaVisit,
     saved:saved&&{y:saved.y,rails:saved.rails,keyboard:saved.referenceOpener?.getAttribute('href'),pointer:saved.referencePointerOpener?.getAttribute('href')},
     rect:rect&&[rect.x,rect.y,rect.width,rect.height],centerTarget:rect&&document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)?.outerHTML.slice(0,220),
     position:[scrollY,...Array.from(document.querySelectorAll('#page-media .media-strip'),r=>r.scrollLeft)],trace:window.__mediaCampaignTrace??[]};
   });
   console.error('Media campaign native Back diagnostic',JSON.stringify({engine:e,width,height,pass:n+1,origin:old,...report}));
   throw error;
  }
  a.ok((await pos()).every((x,i)=>Math.abs(x-old[i])<=1.5),'restore exact document and rail positions');
  if(width===320){
   const proof=await p.evaluate(()=>({marker:history.state.mediaVisit,clock:performance.timeOrigin,first:window.__mediaClockProbe.first,drifts:window.__mediaClockProbe.drifts}));
   a.equal(proof.clock,proof.first+1);a.equal(proof.drifts,n+1);a.deepEqual(proof.marker,departureMarker);
   console.log('PASS media clock drift',e,width,n+1,proof.drifts);
  }
  if(n===0){await p.goForward({waitUntil:'commit'});await item.waitFor();}
 }
 await link.click();await item.waitFor();await p.goBack({waitUntil:'commit'});await media.waitFor();await ready();
 a.equal(await owns(),false,'later pointer visit must not replay keyboard focus');
 if(width===320){
  await p.reload({waitUntil:'domcontentloaded'});await media.waitFor();
  await p.waitForFunction(old=>location.hash==='#page=media'&&Boolean(history.state?.mediaVisit?.documentId)&&history.state.mediaVisit.documentId!==old,departureMarker.documentId,{timeout:1000});
  const fresh=await p.evaluate(()=>({marker:history.state.mediaVisit,drifts:window.__mediaClockProbe.drifts}));
  a.equal(fresh.drifts,0);a.ok(departureMarker.documentId&&fresh.marker.documentId);
  a.notEqual(fresh.marker.documentId,departureMarker.documentId);a.equal(await owns(),false,'reload must not inherit keyboard Media ownership');
 }
 const open=async id=>{await p.goto('about:blank');await p.goto(base+'#item='+encodeURIComponent(id));return p.getByRole('region',{name:/ item details$/}).filter({visible:true});};
 const m=await open('unique:mj-lner:regular');const forge=m.locator('[data-mjolner-forge]');
 await forge.waitFor();a.equal(await forge.getAttribute('open'),null);await forge.locator('summary').press('Enter');
 a.deepEqual(await forge.locator('[data-forge-outcome]').evaluateAll(xs=>xs.map(x=>x.dataset.forgeOutcome)),['2078','2079']);
 a.match(await forge.innerText(),/40–60% increased Lightning Damage.*All of this weapon’s base damage is Lightning/s);
 a.match(await forge.innerText(),/50–100% chance for Lightning Skills to Chain an additional time/);a.equal(await forge.locator('a').count(),3);
 const o=await open('unique:olrovasara:regular');await o.locator('[data-olrovasara-forge]').waitFor();a.equal(await o.locator('[data-mjolner-forge]').count(),0);
 const apep=await open('unique:apep-s-supremacy:regular');const hist=apep.locator('[data-apep-dated-recharge]');await hist.waitFor();
 a.equal(await hist.getAttribute('open'),null);await hist.locator('summary').press('Enter');a.match(await hist.innerText(),/0.5.0.*removed 30–50% faster start.*current 30–50% increased Recharge Rate/s);
 for(const [id,key,re] of [['window-to-paradise','window-to-paradise-exposure',/Fire, Cold, and Lightning resistances.*don’t have to block/],['reins-of-the-lord','reins-petrified-blood',/10 seconds.*unreserved maximum Life.*20%.*150%.*4 seconds/s]]){
  const pan=await open('unique:'+id+':regular'),section=pan.locator('[data-exact-current-item-note="'+key+'"]');
  await section.waitFor();a.match(await section.innerText(),re);a.equal(await section.locator('a').count(),2);
 }
 await p.close();console.log('PASS '+e+' '+width+' exact Media history and four isolated item profiles');
}
}finally{await b.close();}})().catch(err=>{console.error(err);process.exitCode=1;});
