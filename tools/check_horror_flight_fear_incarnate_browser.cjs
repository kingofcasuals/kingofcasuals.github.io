'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium',url=new URL('/',process.argv[2]).href;
const {[engine]:type}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const browser=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   const open=async(id,name)=>{
    await page.goto(url+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    const pane=page.getByRole('region',{name:name+' item details',exact:true});
    await pane.locator('[aria-live="polite"]').getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});
    return pane;
   };
   const flight=await open('unique:horror-s-flight:regular',"Horror's Flight");
   const current=flight.locator('[data-current-armour-variant="named-engraved-bracers-observation"]');
   await current.waitFor();
   assert.equal(await current.locator('p').first().innerText(),'1.0.0b · Engraved Bracers');
   const equip=current.locator('[data-item-armour-named-requirements]');
   assert.deepEqual(await equip.locator('dt').allTextContents(),['Dexterity required']);
   assert.deepEqual(await equip.locator('dd').allTextContents(),['76']);
   assert.deepEqual(await current.getByRole('heading',{name:'Granted skill',exact:true}).locator('+ ul li').allTextContents(),['Crushing Fear']);
   assert.deepEqual(await current.getByRole('heading',{name:'Item modifiers',exact:true}).locator('+ ul li').allTextContents(),['Gain 1 Fear Incarnate when you Cull a target']);
   const mechanics=current.locator('[data-named-horror-fear]');
   assert.equal(await mechanics.count(),1);
   assert.equal(await mechanics.getByRole('heading').innerText(),'Fear Incarnate · Raven-Touched copy');
   assert.equal(await mechanics.locator('p').evaluate(el=>el.firstChild.textContent.trim()),
    'Each Fear Incarnate stack gives 10% increased Culling Strike threshold for 10 seconds, up to 20 stacks. Gaining a stack refreshes the timer.');
   assert.equal(await mechanics.getByRole('link',{name:'Fear Incarnate mechanic ↗',exact:true}).getAttribute('href'),'https://vaal.tools/mechanics/fear_incarnate/');
   const payoff=current.locator('[data-named-horror-crushing-fear]');
   assert.equal(await payoff.count(),1);
   assert.equal(await payoff.evaluate(el=>el.firstChild.textContent.trim()),
    'Crushing Fear dashes to an enemy and strikes with Culling Strike. If the skill kills the enemy, it releases a shockwave.');
   assert.deepEqual(await payoff.locator('a').evaluateAll(links=>links.map(a=>a.getAttribute('href'))),[
    'https://vaal.tools/skills/crushing_fear/#:~:text=Dash%20to%20an%20enemy',
    'https://poe2db.tw/us/Crushing_Fear#:~:text=Dash%20to%20an%20enemy',
   ]);
   assert.doesNotMatch(await current.innerText(),/Required level|Level 15|guaranteed on every copy|10 percentage points/i);
   const older=flight.getByRole('link',{name:'Historical item record ↗'});
   assert.equal(await older.getAttribute('href'),'https://exiledb.com/uniques/horrors-flight');
   const reviewed=flight.locator('[data-reviewed-properties][data-unique-roll-source]');
   assert.equal(await reviewed.locator('li').count(),4);
   assert.doesNotMatch(await reviewed.innerText(),/Fear Incarnate|Raven-Touched|Crushing Fear/);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   const ordinary=await open('base:engraved-bracers:regular','Engraved Bracers');
   assert.equal(await ordinary.locator('[data-named-horror-fear], [data-named-horror-crushing-fear]').count(),0);
   assert.doesNotMatch(await ordinary.innerText(),/Fear Incarnate|Crushing Fear/);
   await page.close();
   console.log('PASS',engine,width,'exact Raven-Touched stacking and base/older/equip guard');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
