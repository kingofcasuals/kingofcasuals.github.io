'use strict';
const assert=require('node:assert/strict'), e=process.env.GUIDE_BROWSER||'chromium';
const { [e]:engine }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1280,1920]){
   const p=await b.newPage({viewport:{width,height:700},reducedMotion:'reduce'});
   try{
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await p.goto(base+'#item='+encodeURIComponent('unique:rathpith-globe:regular'),{waitUntil:'commit'});
    const pane=p.getByRole('region',{name:'Rathpith Globe item details',exact:true});
    const conflict=pane.locator('[data-rathpith-life-cost-conflict]');await conflict.waitFor();
    const patch=pane.locator('dl').filter({has:p.locator('dt').filter({hasText:/^Increased spell crit per 100 max life$/})});
    assert.equal(await patch.count(),1);
    assert.deepEqual(await patch.locator('dt').allTextContents(),[
      'Increased spell crit per 100 max life','Increased spell damage per 100 max life',
      'Vaal cultivation damage over time','Vaal cultivation minions','Vaal cultivation spell modifier',
    ]);
    const rows=await patch.locator('dd').allTextContents();
    assert.match(rows[0],/1% increased Spell Critical Hit Chance/);
    assert.match(rows[1],/7% increased Spell Damage/);
    assert.ok(rows.slice(2).every(x=>x.trim().length>10));
    const source=patch.getByRole('link',{name:'GGG source for these five changes ↗'});
    assert.equal(await patch.getByRole('link').count(),1);
    assert.equal(await source.getAttribute('href'),'https://pathofexile2.com/community/post/683/comment/1831#:~:text=Rebalanced%20Unique%20item%3A%20Rathpith%20Globe');
    await source.focus();
    await p.keyboard.press('Tab');
    assert.equal(await patch.evaluate(el=>el.contains(document.activeElement)),false);
    assert.match(await conflict.innerText(),/6%.*7%/);
    assert.equal(await conflict.getByRole('link').getAttribute('href'),'https://vaal.tools/uniques/rathpith_globe/');
    assert.match(await pane.locator('[data-item-before-comparison]').textContent(),/3%.*6%/s);
    console.log('PASS',e,width,'five exact rows, one shared GGG link, historical and conflict groups separate');
   } finally {await p.close();}
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
