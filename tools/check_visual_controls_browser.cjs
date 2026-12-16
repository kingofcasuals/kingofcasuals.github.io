'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:browserType}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const released=['#p100-sup-new-skitterbots','#item=unique%3Athe-hallowed-monarch%3Aregular'];
const gold='rgb(212, 166, 70)',hover='rgb(255, 225, 160)';
const setFocus=async l=>{await l.focus();await l.page().keyboard.press('Tab');};
const noOverflow=async p=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow '+p.url());
async function target(l,w){
 const o=await l.evaluate(e=>{
  const r=e.getBoundingClientRect(),s=getComputedStyle(e);
  return {x:r.x,end:r.right,w:r.width,h:r.height,c:s.color,sc:s.colorScheme};
 });
 assert.ok(o.w>=44&&o.h>=44&&o.x>=-1&&o.end<=w+1,JSON.stringify(o));
 return o;
}
async function textLink(l,href){
 assert.equal(await l.getAttribute('href'),href);
 assert.equal(await l.evaluate(el=>getComputedStyle(el).color),gold);
 assert.match(await l.evaluate(el=>getComputedStyle(el).textDecorationLine),/underline/);
}
async function visibleKeyboardFocus(l){
 await l.waitFor();
 const s=await l.evaluate(e=>({active:e===document.activeElement,visible:e.matches(':focus-visible'),style:getComputedStyle(e).outlineStyle,color:getComputedStyle(e).outlineColor}));
 assert.ok(s.active&&s.visible&&s.style!=='none'&&s.color===gold,JSON.stringify(s));
}
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const w of [320,390,1024,1363,1920]){
   const p=await b.newPage({viewport:{width:w,height:900},reducedMotion:'reduce'});
   await p.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
   await p.goto(base+'#page=archive');
   const archive=p.locator('#page-archive.active');
   await archive.locator('[data-vgroup=archive] [data-v="NEW"]').click();
   const badges=archive.locator('.entry-main > :nth-child(3) > .badge.b-NEW');
   await badges.first().waitFor();
   const measured=await badges.evaluateAll(els=>els.map(e=>{
    const b=e.getBoundingClientRect(),c=e.parentElement.getBoundingClientRect(),d=e.parentElement.nextElementSibling.getBoundingClientRect(),s=getComputedStyle(e);
    return {text:e.textContent,b:[b.left,b.right,b.top,b.bottom],c:[c.left,c.right],d:[d.left,d.right,d.top,d.bottom],whiteSpace:s.whiteSpace};
   }));
   for(const x of measured){
    assert.equal(x.whiteSpace,'normal',x.text);
    assert.ok(x.b[0]>=x.c[0]-1&&x.b[1]<=x.c[1]+1,JSON.stringify(x));
    assert.ok(x.b[1]<=x.d[0]+1||x.b[3]<=x.d[2]+1,JSON.stringify(x));
   }
   await noOverflow(p);
   await p.goto(base+'#patch=1.0.0b');
   const ho=p.locator('#page-p100.active #hotfix-100b-2 .cheat-list > li > a[href]');
   await ho.first().waitFor();assert.equal(await ho.count(),2);
   const hotfixLinks=[];
   for(const [i,href] of released.entries()){
    const l=ho.nth(i);await textLink(l,href);
    const flow=await l.evaluate(e=>{
     const s=getComputedStyle(e),r=e.getBoundingClientRect(),p=e.parentElement.getBoundingClientRect();
     return {display:s.display,width:r.width,parent:p.width,x:r.x,padding:s.padding,border:s.borderWidth};
    });
    assert.equal(flow.display,'inline');assert.equal(flow.padding,'0px');assert.equal(flow.border,'0px');
    assert.ok(flow.width<flow.parent,JSON.stringify(flow));
    hotfixLinks.push(flow);
   }
   await noOverflow(p);
   const arakaali=p.locator('#page-p100.active #pragmatism-charm-warning a[href^="#item="]');
   assert.equal(await arakaali.getAttribute('href'),'#item=unique%3Aarakaali-s-gift%3Aregular');
   const uniqueExamples=arakaali.locator('xpath=ancestor::details[1]');
   await uniqueExamples.locator(':scope > summary').press('Enter');
   await arakaali.press('Enter');
   await p.waitForURL(base+'#item=unique%3Aarakaali-s-gift%3Aregular');
   const arakaaliPanel=p.locator('[id="item-panel-unique:arakaali-s-gift:regular"]');
   await arakaaliPanel.waitFor();
   await arakaaliPanel.getByText(/Wildwood/i).first().waitFor();
   assert.match(await arakaaliPanel.innerText(),/Wildwood/i);
   await p.goto(base+'#filter-records');
   const search=p.locator('#page-search-roadmap.active');
   await textLink(search.locator('a[href="#item-filter-1-0"]'),'#item-filter-1-0');
   const filterSource=search.locator('[data-filter-records] > p:first-child a');
   // The previous Archive click may leave the cursor over this newly shown link.
   await p.mouse.move(0,0);
   assert.equal(await filterSource.evaluate(el=>el.matches(':hover,:focus-visible')),false,'measure resting filter source color');
   await textLink(filterSource,'https://pathofexile2.com/news/1420');
   await filterSource.hover();
   assert.equal(await filterSource.evaluate(el=>getComputedStyle(el).color),hover,'pointer highlight remains visible');
   await p.mouse.move(0,0);
   await setFocus(search.locator('#search-global'));
   await visibleKeyboardFocus(filterSource);
   assert.equal(await filterSource.evaluate(el=>getComputedStyle(el).color),hover,'keyboard highlight remains visible');
   await p.goto(base+'#items');
   await search.locator('#search-global').fill('Headhunter');
   const version=search.getByRole('combobox',{name:'Version',exact:true});
   const details=search.getByRole('button',{name:'Details for Headhunter',exact:true});
   const patch=search.locator('[data-patch-origin="unique:headhunter:regular"]');
   await details.waitFor();
   await p.mouse.move(0,0);
   const v=await target(version,w),d=await target(details,w);
   assert.equal(v.sc,'dark'); assert.equal(v.c,'rgb(226, 230, 240)'); assert.equal(d.c,'rgb(226, 230, 240)');
   const stable=async () => {const status=search.locator('[data-item-status]');await setFocus(status);await visibleKeyboardFocus(version);};
   await stable();
   await textLink(patch,'#p100-gear-unique-headhunter');
   await setFocus(patch);await visibleKeyboardFocus(details);await p.keyboard.press('Enter');
   const panel=search.getByRole('region',{name:'Headhunter item details',exact:true});
   await panel.getByRole('heading',{name:'Current stats',exact:true}).waitFor();
   await panel.getByRole('button',{name:'Close item details'}).press('Enter');
   await panel.waitFor({state:'hidden'});
   // The catalogue intentionally restores focus on the next animation frame.
   await p.waitForFunction(()=>document.activeElement?.dataset.itemId==='unique:headhunter:regular');
   await visibleKeyboardFocus(details);
   await details.hover();assert.equal(await details.evaluate(e=>getComputedStyle(e).color),gold);
   await patch.hover();assert.equal(await patch.evaluate(e=>getComputedStyle(e).color),hover);
   await noOverflow(p);
   await p.goto(base+'#page=classes');
   const lane=p.locator('#page-classes.active #starter-minion-routes');
   const guide=lane.getByRole('link',{name:'Minion Witch leveling'});
   await lane.locator('summary').press('Enter');
   // The previous hover test leaves the cursor over catalogue content. A
   // Classes layout or scroll can put this link under that same cursor.
   await p.mouse.move(0,0);
   assert.equal(await guide.evaluate(e=>e.matches(':hover,:focus-visible')),false,'measure resting link color');
   await textLink(guide,'https://www.poe-vault.com/poe2/witch/infernalist/minion-leveling-build#67-act-i-notes');
   await setFocus(lane.locator('summary'));await visibleKeyboardFocus(guide);
   assert.equal(await guide.evaluate(e=>getComputedStyle(e).color),hover,'keyboard focus uses the same highlight as hover');
   await noOverflow(p);
   console.log('PASS',engine,w,measured.length,'Archive badges, two inline Hotfix links, Version/Details ≥44px, exact themed links and keyboard return');
   const widest=measured.reduce((best,x)=>x.text.length>best.text.length?x:best,measured[0]);
   console.log(JSON.stringify({width:w,badge:widest,hotfixLinks,version:v,details:d}));
   await p.close();
  }
 }finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
