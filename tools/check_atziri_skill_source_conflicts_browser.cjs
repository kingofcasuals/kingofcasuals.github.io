'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const rows=[
 ['atziri-s-contempt','Shattering Spite','shattering_spite','Shattering_Spite',
  'Rebalanced%20unique%20item%3A%20Atziri%27s%20Contempt',
  /1\.0\.0b skill data: \+0\.50 s added attack time/,
  /GGG 1\.0 launch notes: \+0\.45 s added attack time\. Earlier: 0\.35 s total attack time/],
 ['atziri-s-rule','Mirror of Refraction','mirror_of_refraction','Mirror_of_Refraction',
  'Rebalanced%20Unique%20Item%3A%20Atziri%27s%20Rule',
  /1.0.0b skill data: a projectile that shatters a mirror is copied 7 times/,
  /GGG 1.0 launch notes: shattering mirrors no longer creates additional projectiles/],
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
   for(const [item,skill,slug,db,anchor,shown,official] of rows){
    const pane=await open('unique:'+item+':regular');
    const dd=pane.locator('[data-item-skill-source-conflict="'+slug+'"]');
    await dd.waitFor();
    assert.equal(await dd.count(),1);
    assert.equal(await dd.locator('xpath=preceding-sibling::dt[1]').innerText(),skill);
    const ps=dd.locator('p');
    assert.equal(await ps.count(),3);
    if(slug==='mirror_of_refraction')assert.equal(await ps.first().innerText(),'The skill data lists copies. The launch notes discuss additional projectiles.');
    assert.match(await ps.nth(1).innerText(),shown);
    assert.match(await ps.nth(2).innerText(),official);
    assert.deepEqual(await ps.nth(1).locator('a').evaluateAll(links=>links.map(a=>a.href)),[
     'https://vaal.tools/skills/'+slug+'/','https://poe2db.tw/us/'+db]);
    assert.equal(await ps.nth(2).getByRole('link').getAttribute('href'),
     'https://pathofexile2.com/community/post/683/comment/1831#:~:text='+anchor);
    assert.equal(await pane.locator('[data-item-weapon-granted]').getByText(skill,{exact:true}).count(),1);
    assert.doesNotMatch(await dd.innerText(),/0.5.5|whichever is higher|zero copies/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   const spear=await open('unique:the-ordained:regular');
   await spear.locator('[data-item-skill-timing-comparison="righteous_descent"]').waitFor();
   assert.equal(await spear.locator('[data-item-skill-source-conflict]').count(),0);
   await page.close();
   console.log('PASS',engine,width,'two exact Atziri source conflicts, separate GGG and live sources, clean timing control');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
