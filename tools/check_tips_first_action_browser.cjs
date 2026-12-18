'use strict';
const a=require('node:assert/strict'), name=process.env.GUIDE_BROWSER||'chromium';
const {[name]:engine}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:568},reducedMotion:'reduce'});
   try{
    await p.context().route('**/*',r=>{
     const url=r.request().url();
     if(url.startsWith(base))return r.continue();
     if(r.request().isNavigationRequest()&&url.split('#')[0]==='https://pathofexile2.com/community/post/683')return r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>Fixture only</title><main id="general-changes-and-improvements">Una reference fixture</main>'});
     return r.abort();
    });
    await p.goto(base+'#page=tips',{waitUntil:'domcontentloaded'});
    const section=p.locator('#quick-1-0-tips');
    const summary=section.locator(':scope > details').first().locator(':scope > summary');
    const rollout=p.locator('#page-tips [aria-labelledby="tips-upcoming-title"] a[href="#history-upcoming-11223"]');
    await summary.waitFor();
    const heights=[];
    for(const size of [100,200]){
     await p.evaluate(z=>{document.documentElement.style.fontSize=z+'%'},size);
     a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
     const q=await summary.boundingBox();a.ok(q);
     heights.push(Math.round(q.y+q.height));
     if(width<400)a.ok(q.y+q.height<=568,JSON.stringify({width,size,q}));
    }
    a.ok(await section.getByRole('heading',{name:'Before you start over'}).evaluate(e=>!!(e.compareDocumentPosition(document.getElementById('tips-upcoming-title'))&4)));
    const act=section.getByRole('heading',{name:'Act 1: when to talk to Renly and Una'});
    await summary.press('Enter'); a.ok(await act.isVisible());
    const quest=act.locator('..');
    a.match(await quest.locator('p').first().innerText(),/After you heal the Hooded One in Clearfell, talk to Renly to start Finding the Forge\. Later, when you free the Hooded One from the Tree of Souls, summon Una right there in the Grim Tangle\. For Una, you don’t need to go back to Clearfell\.$/);
    a.deepEqual(await quest.locator('a').evaluateAll(links=>links.map(link=>[link.href,link.target])),[
     ['https://pathofexile2.com/community/post/683#quest-changes','_blank'],
     ['https://pathofexile2.com/community/post/683#general-changes-and-improvements','_blank']
    ]);
    if(width===320){
     const focused=()=>p.evaluate(()=>document.activeElement?.textContent.trim());
     const current=await p.evaluate(()=>[location.hash,history.length]);
     const [renly,una]=await quest.locator('a').all();
     for(const link of [renly,una]){
      await p.keyboard.press('Tab');
      a.ok(await link.evaluate(e=>e===document.activeElement));
      // A focused multi-line link must have a reachable line below the fixed header.
      a.ok(await link.evaluate(e=>[...e.getClientRects()].some(r=>r.y>=document.querySelector('.mobile-bar').getBoundingClientRect().bottom&&r.bottom<=innerHeight&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))));
     }
     const [child]=await Promise.all([p.context().waitForEvent('page'),p.keyboard.press('Enter')]);
     await child.waitForURL('https://pathofexile2.com/community/post/683#general-changes-and-improvements');
     await child.getByText('Una reference fixture').waitFor();
     a.deepEqual(await child.evaluate(()=>[window.opener,document.referrer]),[null,'']);
     await child.close();
     a.deepEqual(await p.evaluate(()=>[location.hash,history.length]),current);
     a.ok(await act.isVisible());
     a.equal(await focused(),'GGG: Una ↗');
     await p.keyboard.press('Tab');
     a.equal(await focused(),'GGG: returning character FAQ ↗');
     for(let i=0;i<3;i++)await p.keyboard.press('Shift+Tab');
     console.log('PASS '+name+' 320px, 200%: native source focus/new-tab/unchanged Tips history');
    }
    a.ok(await summary.evaluate(el=>el===document.activeElement));
    await p.keyboard.press('Space'); a.ok(!(await act.isVisible()));
    const original=p.locator('#original-launch-reference'), originalSummary=original.locator(':scope > summary');
    const calendar=original.getByRole('link',{name:'Original launch calendar event ↗',exact:true});
    a.ok(!(await calendar.isVisible()));
    await originalSummary.press('Enter');a.ok(await calendar.isVisible());
    const template=new URL(await calendar.getAttribute('href'));
    a.equal(template.origin+template.pathname,'https://calendar.google.com/calendar/render');
    a.equal(template.searchParams.get('action'),'TEMPLATE');
    a.equal(template.searchParams.get('text'),'PoE 2 full release');
    a.equal(template.searchParams.get('dates'),'20261211T190000Z/20261211T191500Z');
    await originalSummary.press('Enter');a.ok(!(await calendar.isVisible()));

    await rollout.press('Enter');await p.waitForFunction(()=>document.activeElement?.id==='history-upcoming-11223');
    await p.goBack();await p.waitForFunction(()=>document.activeElement?.matches('#page-tips [aria-labelledby="tips-upcoming-title"] a[href="#history-upcoming-11223"]'));
    console.log('PASS',name,width,heights,'tips-first, no horizontal overflow, exact rollout and Back');
   }finally{await p.close();}
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
