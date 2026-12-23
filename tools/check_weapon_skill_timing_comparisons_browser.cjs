'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['twisted-empyrean','Starborn Onslaught','starborn_onslaught','1.5','1.2','Rebalanced%20Unique%20item%3A%20Twisted%20Empyrean'],
 ['fury-of-the-king','Molten Crash','molten_crash','0.65','0.55','Rebalanced%20Unique%20item%3A%20Fury%20of%20the%20King'],
 ['the-ordained','Righteous Descent','righteous_descent','2.5','2','Rebalanced%20Unique%20item%3A%20The%20Ordained'],
];
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
   const open=async id=>{
    await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
    return page.locator('[id="item-panel-'+id+'"]');
   };
   for(const [key,skill,slug,added,old,anchor] of cases){
    const pane=await open('unique:'+key+':regular');
    const note=pane.locator('[data-item-skill-timing-comparison="'+slug+'"]');
    await note.waitFor();
    assert.equal(await note.count(),1);
    assert.equal(await note.locator('xpath=preceding-sibling::dt[1]').textContent(),skill);
    const live=note.locator('[data-item-skill-timing-current]');
    const older=note.locator('[data-item-skill-timing-older]');
    assert.equal(await live.textContent(),'1.0 · Added attack time: +'+added+' s · Current skill data ↗');
    assert.equal(await older.textContent(),'Before 1.0 · Total attack time: '+old+' s · GGG patch comparison ↗');
    assert.equal(await live.getByRole('link').getAttribute('href'),'https://vaal.tools/skills/'+slug+'/');
    assert.equal(await older.getByRole('link').getAttribute('href'),'https://pathofexile2.com/community/post/683/comment/1831#:~:text='+anchor);
    const granted=pane.locator('[data-item-weapon-granted]');
    if(key==='the-ordained'){
     const entries=await granted.locator('li').evaluateAll(nodes=>nodes.map(li=>li.firstChild?.textContent?.trim()));
     assert.equal(entries.filter(name=>name===skill).length,1,'exact grant independent of tooltip evidence');
     const reported=granted.locator('[data-item-reported-grant-level="righteous_descent"]');
     assert.equal(await reported.count(),1);
     assert.match(await reported.innerText(),/^Reported skill level: 18\. The item data lists skill levels 1–20\./);
     assert.deepEqual(await reported.locator('a').evaluateAll(links=>links.map(a=>a.href)),[
      'https://poe2db.tw/us/The_Ordained','https://mobalytics.gg/poe-2/database/weapons/the-ordained'
     ]);
    }else{
     assert.equal(await granted.getByText(skill,{exact:true}).count(),1);
     assert.equal(await granted.locator('[data-item-reported-grant-level]').count(),0);
    }
    assert.doesNotMatch(await note.textContent(),/0\.5\.5/);
    if(key==='the-ordained'){
     assert.match(await note.textContent(),/supports for skills that leap into the air/);
     assert.match(await pane.innerText(),/previously 150–250%/);
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   const held=await open('unique:atziri-s-contempt:regular');
   await held.locator('[data-item-skill-source-conflict="shattering_spite"]').getByText(/Earlier: 0\.35 s total attack time/).waitFor();
   assert.equal(await held.locator('[data-item-skill-timing-comparison]').count(),0);
   const rune=await open('socketable:legacy-of-twisted-empyrean:regular');
   await rune.locator('[aria-live="polite"] :is(dl,a)').first().waitFor({state:'attached'});
   assert.equal(await rune.locator('[data-item-skill-timing-comparison]').count(),0);
   await page.close();
   console.log('PASS',engine,width,'three exact current added/prior total timing rows, source identities and Atziri/Rune negatives');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
