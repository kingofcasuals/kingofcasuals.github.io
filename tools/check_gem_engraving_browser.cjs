'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;
const path=/\/data\/gem-engraving-27351993\.[a-f0-9]{64}\.json$/;
const text=(n)=>n.replace(/\s+/g,' ').trim();
async function run(browser,width){
 const phone=width<600;
 const context=await browser.newContext({viewport:{width,height:phone?844:900},reducedMotion:'reduce',hasTouch:phone,isMobile:phone&&engine==='chromium',serviceWorkers:'block'});
 const p=await context.newPage(), requests=[], errors=[];
 const click=async l=>phone?l.tap():l.click();
 p.on('pageerror',e=>errors.push(e.message));
 p.on('request',r=>{if(path.test(r.url()))requests.push(r.url());});
 await context.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 try{
  await p.goto(base,{waitUntil:'domcontentloaded'});await p.locator('#page-overview.active').waitFor();
  assert.equal(requests.length,0,'cold Home does not load engraving data');
  await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
  const q=p.locator('#page-search-roadmap.active #search-global'), source=p.locator('#source-global');
  await q.waitFor();
  const row=(id)=>p.locator('#container-global .entry-row[data-eid="'+id+'"]');
  async function find(query,id){
   await q.fill(query);
   const card=row(id);await card.waitFor();
   return card;
  }
  async function open(card){
   const button=card.locator('.toggle-label');
   // The result can be below the viewport on WebKit. Use actual scrolling,
   // not a synthetic click or scrollIntoView in the clipped patch card.
   let hit;
   for(let i=0;i<8;i++){
    hit=await button.evaluate(async el=>{
     let last='', stable=0, target;
     for(let f=0;f<18;f++){
      await new Promise(requestAnimationFrame);
      const r=el.getBoundingClientRect(), x=r.left+r.width/2,y=r.top+r.height/2;
      target={x,y,scrollY,h:innerHeight,w:innerWidth,hit:el.contains(document.elementFromPoint(x,y))};
      const key=[x,y,scrollY].join(','); stable=(key===last)?stable+1:0; last=key;
      if(stable>=2)return {...target,stable:true};
     }
     return {...target,stable:false};
    });
    if(!hit.stable)continue;
    if(hit.hit)break;
    await p.mouse.move(hit.w*.58,hit.h*.68);
    await p.mouse.wheel(0,Math.max(-520,Math.min(520,hit.y-hit.h/2)));
    await p.waitForFunction(y=>scrollY!==y,hit.scrollY,{timeout:1400});
   }
   assert.ok(hit?.stable&&hit.hit,'No visible hit target for Details: '+JSON.stringify(hit));
   if(phone)await p.touchscreen.tap(hit.x,hit.y);else await p.mouse.click(hit.x,hit.y);
   await p.waitForFunction(id=>[...document.querySelectorAll('.entry-row[data-eid]')].some(n=>n.dataset.eid===id&&n.classList.contains('open')),
      await card.getAttribute('data-eid'));
   await card.locator('.entry-detail').waitFor();
   return card.locator('[data-current-gem-engraving]');
  }
  async function shown(slot,tier){
   await p.waitForFunction(s=>[...document.querySelectorAll('.entry-row.open [data-current-gem-engraving]:not([hidden])')].some(n=>n.textContent===s),
      'Engraving tier: '+tier+' · 1.0 game files (Steam 27351993)');
   assert.equal(text(await slot.innerText()),'Engraving tier: '+tier+' · 1.0 game files (Steam 27351993)');
  }
  // Same-name family, separate exact variant identity, never propagate the neighboring tier.
  const second=await find('Persistent Ground','sg-5732a0e425e360e7');
  assert.equal(requests.length,0,'rendering Search summaries does not load engraving data');
  await shown(await open(second),5);
  assert.equal(requests.length,1);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await p.goBack();
  const first=await find('Persistent Ground','sg-685a83709397df1f');
  const held=await open(first);assert.equal(await held.getAttribute('hidden'),'');assert.equal(await held.textContent(),'');
  await p.goBack();
  const boon=await find("Alchemist's Boon",'p100-sk-alchemist-s-boon');
  await shown(await open(boon),4);await p.goBack();
  const raised=await find('Heightened Curse','sg-563ef3781ec800f4');
  await shown(await open(raised),5);await p.goBack();
  const existing=await find('Lightning Conduit','p100-checked-lightning-conduit');
  const untouched=await open(existing);
  assert.equal(await untouched.getAttribute('hidden'),'');
  const exactReview=existing.locator('details[data-reviewed-properties]').locator(':scope > summary');
  await click(exactReview);
  assert.match(await existing.locator('details[data-reviewed-properties]').innerText(),/Engraving tier — 13/);
  await p.goBack();
  const lineage=await find("Hyrri's Draw",'p100-sup-new-hyrri-s-draw');
  const exempt=await open(lineage);assert.equal(await exempt.getAttribute('hidden'),'');
  assert.doesNotMatch(await lineage.locator('.entry-detail').innerText(),/Engraving tier: 0/);
  await p.goBack();
  await source.selectOption('NUMERIC');
  const official=await find("Alchemist's Boon",'p100-sk-alchemist-s-boon');
  assert.equal(await (await open(official)).count(),0,'GGG-only numbers do not gain the client engraving line');
  assert.equal(requests.length,1,'content-addressed metadata fetched once, only on explicit Details');
  assert.deepEqual(errors,[]);
  console.log(`PASS ${engine} ${width}: unopened deferred; exact newly labeled ranks/Spirit/Support; held, Lineage, existing tier and GGG-only preserved`);
 }catch(e){console.error('FAIL context',width,requests,errors,await p.evaluate(()=>({hash:location.hash,secure:isSecureContext,opened:[...document.querySelectorAll('.entry-row.open')].map(e=>e.dataset.eid),active:document.activeElement?.outerHTML.slice(0,250)})));throw e;}finally{await context.close();}
}
(async()=>{const b=await browserType.launch({executablePath});try{
 for(const width of [390,1280])await run(b,width);
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
