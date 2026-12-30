const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
if (!['chromium','firefox','webkit'].includes(engine)) throw Error('Unknown browser engine: ' + engine);
if (!process.argv[2]) throw Error('Usage: node tools/check_skill_synergy_home_browser.cjs PREVIEW_URL');
const browser = require(process.env.PLAYWRIGHT_MODULE || 'playwright')[engine];
const executablePath = process.env.GUIDE_BROWSER_EXECUTABLE || (engine === 'chromium' ? process.env.CHROMIUM_EXECUTABLE : undefined);
const base = new URL('/', process.argv[2]).href, href = base + '#skill-synergy';

async function assertOpen(page) {
  const summary = page.locator('#page-p100.active #skill-synergy-picker[open] > summary');
  await summary.waitFor();
  await page.waitForFunction(() => {
    const node = document.querySelector('#page-p100.active #skill-synergy-picker[open] > summary');
    const rect = node?.getBoundingClientRect();
    return rect && rect.top >= 0 && rect.bottom <= innerHeight;
  });
  return summary;
}

async function assertHomeOpener(page) {
  await page.waitForFunction(()=>document.activeElement?.id==='home-skill-synergy');
  const opener=page.locator('#page-overview.active #home-skill-synergy');
  // Observe final geometry after the existing view animation, not an early
  // frame that can subsequently slide behind the sticky ribbon.
  await page.locator('#page-overview.active').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  const result=await opener.evaluate(el=>{
    const v=window.visualViewport,top=Math.max(v?.offsetTop||0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
      .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
    const bottom=(v?.offsetTop||0)+(v?.height||innerHeight);
    const rects=[...el.getClientRects()].filter(r=>r.width&&r.height).map(r=>({
      top:r.top,bottom:r.bottom,hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    }));
    return {focused:document.activeElement===el,y:scrollY,top,bottom,rects};
  });
  assert.ok(result.focused&&result.rects.length&&result.rects.every(r=>r.top>=result.top-.5&&r.bottom<=result.bottom+.5&&r.hit),
    JSON.stringify({width:page.viewportSize().width,result}));
  return result;
}

(async () => {
  const b = await browser.launch({executablePath});
  try {
    for (const [width,height,hasTouch] of [[320,640,false],[390,850,true]]) {
      const ctx = await b.newContext({viewport:{width,height},hasTouch,reducedMotion:'reduce'});
      try {
        await ctx.route('**/*',route => route.request().url().startsWith(base) ? route.continue() : route.abort());
        const page = await ctx.newPage(); page.setDefaultTimeout(12000);
        const viewRequests=[],errors=[];
        page.on('request', r => { if (r.url().startsWith(base+'views/')) viewRequests.push(r.url()); });
        page.on('pageerror',e=>errors.push(e.message));
        await page.goto(base,{waitUntil:'domcontentloaded'});
        const home = page.locator('#page-overview.active');
        const actions = home.locator('.home-entry-box');
        const link = home.getByRole('link',{name:'Check skills for your weapon',exact:true});
        await link.waitFor();
        assert.equal(await link.getAttribute('href'),'#skill-synergy');
        assert.equal(await link.count(),1);
        await home.locator('.home-avatar img').evaluate(img=>img.decode());
        const initial = await actions.evaluateAll(items=>items.map(item=>item.getBoundingClientRect().bottom));
        assert.equal(initial.length,2); assert.ok(initial.every(y=>y<=height),JSON.stringify(initial));
        const firstScreen=await home.evaluate(root=>{
          const v=window.visualViewport,edge=Math.max(v?.offsetTop||0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
            .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
          const bottom=(v?.offsetTop||0)+(v?.height||innerHeight);
          const links=[...root.querySelectorAll('.home-entry-tagline a')].map(el=>({
            id:el.id,href:el.getAttribute('href'),rects:[...el.getClientRects()].filter(r=>r.width>0&&r.height>0).map(r=>({
              top:r.top,bottom:r.bottom,left:r.left,right:r.right,hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
            }))
          }));
          const controls=[...root.querySelectorAll('#home-build-search .home-build-row > :is(input,button)')].map(el=>{
            const r=el.getBoundingClientRect();return {height:r.height,hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
          });
          return {edge,bottom,width:innerWidth,links,controls};
        });
        assert.deepEqual(firstScreen.links.map(({id,href})=>[id,href]),[
          ['home-short-session','#short-session-tip'],['home-short-session-30','#short-session-tip-30'],
          ['home-short-session-60','#short-session-tip-60'],['home-short-session-120','#short-session-tip-120']
        ]);
        assert.ok(firstScreen.links.every(({rects})=>rects.length&&rects.every(r=>r.top>=firstScreen.edge-.5&&r.bottom<=firstScreen.bottom+.5&&r.left>=0&&r.right<=firstScreen.width+.5&&r.hit)),JSON.stringify(firstScreen));
        assert.ok(firstScreen.controls.length===2&&firstScreen.controls.every(c=>c.height>=44&&c.hit),JSON.stringify(firstScreen));
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        assert.equal(viewRequests.length,1); assert.match(viewRequests[0], /\/views\/overview\./);
        const startLength = await page.evaluate(()=>history.length);
        if (hasTouch) await link.tap();
        else { await link.focus(); await link.press('Enter'); }
        const summary = await assertOpen(page);
        assert.equal(page.url(),href);
        assert.equal(await page.evaluate(()=>history.length),startLength+1);
        assert.ok(await summary.evaluate(summary=>summary===document.activeElement));
        assert.equal(viewRequests.length,2); assert.match(viewRequests[1], /\/views\/p100\./);
        await page.goBack(); await home.waitFor();
        await page.waitForFunction(()=>document.activeElement?.id==='home-skill-synergy');
        await assertHomeOpener(page);
        assert.equal(page.url(),base);
        await page.goForward(); await assertOpen(page);
        assert.equal(page.url(),href);
        assert.equal(await page.evaluate(()=>history.length),startLength+1);
        assert.equal(viewRequests.length,2,'Back/Forward should not refetch mounted views');
        assert.deepEqual(errors,[]);

        const direct = await ctx.newPage();direct.setDefaultTimeout(12000);
        const directRequests=[];
        direct.on('request',r=>{if(r.url().startsWith(base+'views/'))directRequests.push(r.url());});
        await direct.goto(href,{waitUntil:'domcontentloaded'});
        const directLength=await direct.evaluate(()=>history.length);
        const directSummary=await assertOpen(direct);
        assert.equal(direct.url(),href);
        assert.equal(await direct.evaluate(()=>history.length),directLength);
        assert.equal(await directSummary.evaluate(summary=>summary===document.activeElement),false);
        assert.equal(directRequests.length,1); assert.match(directRequests[0],/\/views\/p100\./);
        console.log('PASS '+engine+' '+width+'px: Home entry, protected first screen, Back/Forward and cold direct hash.');
      } finally { await ctx.close(); }
    }

 const skillHash='#p100-sk-lightning-arrow';
 for(const [width,height,touch] of [[320,568,true],[1280,900,false]]){
  const p=await b.newPage({viewport:{width,height},hasTouch:touch,reducedMotion:'reduce'});
  try{
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base,{waitUntil:'domcontentloaded'});
   const home=p.getByRole('link',{name:'Check skills for your weapon',exact:true});
   if(touch)await home.tap();else await home.press('Enter');
   const picker=p.locator('#page-p100.active #skill-synergy-picker[open]');
   await picker.waitFor();
   const weapon=picker.getByRole('combobox',{name:'Equipped weapon set',exact:true});
   const skill=picker.getByRole('combobox',{name:'Skill',exact:true});
   const result=picker.locator('#synergy-result');
   const link=result.getByRole('link',{name:'Lightning Arrow in the 1.0 patch notes',exact:true});
   await weapon.selectOption({label:'Bow'});
   await skill.selectOption({label:'Lightning Arrow'});
   await link.waitFor();
   assert.equal(await link.getAttribute('href'),skillHash);
   for(const [name,slug] of [['Lightning Rod','Lightning_Rod'],['Lightning Arrow','Lightning_Arrow']]){
    const reference=result.getByRole('link',{name:name+' skill card (PoE2DB) ↗',exact:true});
    assert.equal(await reference.getAttribute('href'),'https://poe2db.tw/us/'+slug);
    assert.equal(await reference.getAttribute('target'),'_blank');
   }
   const depth=await p.evaluate(()=>history.length);
   if(touch){
    await link.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    const hit=await link.evaluate(el=>{for(const r of el.getClientRects()){
     const x=r.x+r.width/2,y=r.y+r.height/2;
     if(el.contains(document.elementFromPoint(x,y)))return {x,y};
    }return null;});
    assert.ok(hit,'exact link is touch-hittable');
    await p.touchscreen.tap(hit.x,hit.y);
   }else await link.press('Enter');
   await p.waitForURL(base+skillHash);
   const row=p.locator('#page-p100.active [data-eid="p100-sk-lightning-arrow"].open');
   await row.locator('.entry-detail').waitFor();
   assert.equal(await row.getByRole('link',{name:'Source for this change ↗',exact:true}).getAttribute('href'),'https://pathofexile2.com/community/post/683#bow-skill-changes:~:text=Lightning%20Arrow%3A');
   assert.equal(await row.locator('.toggle-label').getAttribute('aria-expanded'),'true');
   assert.equal(await p.evaluate(()=>history.length),depth+1);
   await p.goBack();
   await p.waitForURL(base+'#skill-synergy');await link.waitFor();
   assert.equal(await weapon.inputValue(),'bow');
   assert.equal(await skill.inputValue(),'picker-lightning-arrow');
   assert.match(await result.locator('[data-weapon-result]').innerText(),/Both setup and payoff use Set 1/);
   if(!touch)await p.waitForFunction(()=>document.activeElement?.id==='synergy-lightning-arrow-patch');
   await skill.selectOption({label:'Lightning Rod'});
   assert.equal(await link.count(),0,'sibling does not claim the local record');
   await skill.selectOption({label:'Tornado Shot'});
   assert.equal(await link.count(),0,'unrelated combo remains unchanged');
   console.log('PASS',engine,width,'exact local Lightning Arrow, database links, native route and Back retained selection');
   await p.goBack();
   await p.waitForURL(base);
   await assertHomeOpener(p);
   if(!touch){
    // A fresh ordinary-motion document has no forward entries to truncate.
    // Use the same native browser process with its own fresh page context.
    const desktop=await b.newPage({viewport:{width:1363,height:936},reducedMotion:'no-preference'});
    try{
     await desktop.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
     await desktop.setViewportSize({width:1363,height:936});
     await desktop.emulateMedia({reducedMotion:'no-preference'});
     await desktop.goto(base,{waitUntil:'domcontentloaded'});
     await desktop.locator('#page-overview.active #home-skill-synergy').waitFor();
     await desktop.locator('.home-avatar img').first().evaluate(img=>img.decode());
     for(let i=0;i<80&&await desktop.evaluate(()=>document.activeElement?.id!=='home-skill-synergy');i++)await desktop.keyboard.press('Tab');
     const before=await assertHomeOpener(desktop);
     const start=await desktop.evaluate(()=>history.length);
     await desktop.keyboard.press('Enter');
     await desktop.waitForURL(href);
     assert.ok(await (await assertOpen(desktop)).evaluate(el=>el===document.activeElement));
     assert.equal(await desktop.evaluate(()=>history.length),start+1);
     await desktop.goBack();
     await desktop.waitForURL(base);
     const after=await assertHomeOpener(desktop);
     assert.ok(Math.abs(after.y-before.y)<=2,JSON.stringify({before,after}));
     console.log('PASS',engine,1363,'ordinary-motion native Tab/Enter/Back; visible focused Home opener at original position',after);
    }finally{await desktop.close();}
   }
  }finally{await p.close();}
 }
  } finally { await b.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
