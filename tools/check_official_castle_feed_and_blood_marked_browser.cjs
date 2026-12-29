'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,1920]){
   const p=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await p.route('**/*',r=>r.request().url().startsWith(base)&&r.request().resourceType()!=='image'?r.continue():r.abort());
   try{
    await p.goto(base+'#page=media');
    const m=p.locator('#page-media.active');
    const strip=m.locator('#media-conquerors-api');
    await m.getByRole('button',{name:'Recent event & sources',exact:true}).press('Enter');
    await strip.waitFor();
    assert.equal(await strip.count(),1);
    assert.match(await strip.innerText(),/who holds each castle.*when it changed hands.*under attack.*data feed, not a map/s);
    assert.deepEqual(await strip.locator('a').evaluateAll(a=>a.map(x=>x.href)),[
     'https://pathofexile2.com/news/13210','https://web.poecdn.com/api/endgame-castles/Conquerors%20of%20Wraeclast']);
    assert.ok(await strip.evaluate(el=>!el.closest('.media-strip')&&!el.querySelector('img,iframe')));
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    await p.goto(base+'#history-patch-100c-12865');
    const c=p.getByRole('region',{name:'1.0.0c patch notes',exact:true});
    await c.getByText('More skill and Atlas changes in 1.0.0c',{exact:true}).press('Enter');
    const n=c.locator('#history-blood-marked-100c');
    await n.waitFor();
    assert.match(await n.innerText(),/Blood Marked.*Opening Blow rises from 1% to 30%/);
    assert.match(await n.innerText(),/The 1\.0\.0c notes don’t confirm that a Divine Orb updates older copies/);
    assert.equal(await c.locator('a[href="https://pathofexile2.com/community/post/12865"]').count(),1);
    const hot=p.getByRole('region',{name:'1.0.0c Hotfix',exact:true});
    assert.doesNotMatch(await hot.innerText(),/Blood Marked|Divine Orb|Castle/);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    await p.goto(base+'#page=tips');
    const tips=p.locator('#page-tips.active');
    const opener=tips.locator('[data-patch-100c-link]');
    const roadmap=tips.locator('[aria-labelledby="tips-upcoming-title"] a');
    const coop=tips.locator('#tip-ps5-dual-couch');
    // The Tips view and its contents mount asynchronously after same-document navigation.
    await coop.waitFor({state:'visible'});
    assert.equal(await coop.count(),1);
    await opener.waitFor({state:'visible'});
    assert.match(await coop.innerText(),/^PS5 couch co-op: You can sign in to two separate accounts on one console again/);
    assert.equal(await coop.getByRole('link',{name:/GGG/}).getAttribute('href'),'https://pathofexile2.com/en/community/post/12865#:~:text=Reenabled%20the%20ability');
    assert.match(await opener.evaluate(a=>a.parentElement.innerText),/^Already beat Sevira and still missing The Reaper credit[?]/);
    const sevira=opener.locator('..');
    assert.match(await sevira.innerText(),/Talk to Doryani in your hideout or type \/recheck_achievements in chat\./);
    const command=sevira.locator('code');
    assert.equal(await command.count(),1);
    assert.equal(await command.innerText(),'/recheck_achievements');
    assert.equal(await command.evaluate(e=>getComputedStyle(e).overflowWrap),'anywhere');
    await opener.scrollIntoViewIfNeeded();
    assert.ok(await command.evaluate(e=>(()=>{const rects=Array.from(e.getClientRects());return rects.length>0&&rects.every(r=>r.width>0&&r.height>0&&r.left>=0&&r.right<=innerWidth+1)})()));
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    assert.equal(await opener.innerText(),'1.0.0c patch note →');
    assert.equal(await opener.getAttribute('href'),'#history-patch-100c-12865');
    assert.equal(await roadmap.getAttribute('href'),'#history-upcoming-11223');
    assert.doesNotMatch(await roadmap.evaluate(a=>a.parentElement.innerText),/couch co-op|Sevira/i);
    await opener.press('Enter');
    await p.waitForFunction(()=>document.activeElement?.id==='history-patch-100c-12865');
    await p.goBack();
    await p.waitForFunction(()=>document.activeElement?.matches('#page-tips.active [data-patch-100c-link]'));
    console.log('PASS',engine,width,'exact official data links and Blood Marked scope distinct from the hotfix');
   }finally{await p.close();}
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
