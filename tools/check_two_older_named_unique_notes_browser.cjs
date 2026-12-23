'use strict';
const assert=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=new URL('/',process.argv[2]).href;
const cases=[
 ["The Eternal Spark","the-eternal-spark",/Early Access 0\.1\.1:.*50% to 40%.*separate 40%/,'https://www.pathofexile.com/forum/view-thread/3696353#:~:text=The%20Eternal%20Spark%20Unique%20Focus',/100% more Mana Recovery from Flasks/],
 ["Icefang's Orbit","icefang-s-orbit",/Pre-1\.0 build reference:.*15–25% increased Poison Magnitude/,'https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/9a094f80853e72e5ca4a71530363dd5ea478dcb0/src/Data/Uniques/ring.lua#L216-L227',/25–35% increased Magnitude of Poison/],
 ["Venopuncture","venopuncture"],["Killjoy","killjoy"]
];
(async()=>{const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
for(const width of [320,390,1920]){const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
await p.route('**/*',r=>r.request().url().startsWith(url)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
for(const [name,id,history,href,current] of cases){
 await p.goto(url+'#item='+encodeURIComponent('unique:'+id+':regular'),{waitUntil:'domcontentloaded'});
 const panel=p.getByRole('region',{name:name+' item details',exact:true});await panel.waitFor();
 await panel.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});
 const note=panel.locator('[data-older-named-unique-note]');
 if(!history){assert.equal(await note.count(),0);continue;}
 await note.waitFor();assert.equal(await note.count(),1);
 assert.match((await note.innerText()).replace(/\s+/g,' '),history);assert.match(await panel.innerText(),current);
 const source=note.getByRole('link');assert.equal(await source.getAttribute('href'),href);
 assert.equal(await source.getAttribute('rel'),'noopener noreferrer');
 await source.focus();assert.ok(await source.evaluate(e=>document.activeElement===e));
 if(id==='the-eternal-spark'){
  const currentStats=panel.locator('[data-current-unique-profile]');
  assert.equal(await currentStats.getByText('40% increased Mana Regeneration Rate',{exact:true}).count(),1);
  assert.equal(await currentStats.getByText('100% more Mana Recovery from Flasks',{exact:true}).count(),1);
  assert.equal(await currentStats.getByText('You don’t need to stand still for the Mana regeneration bonus. Flasks give you twice as much Mana back.',{exact:false}).count(),1);
  assert.equal(await currentStats.getByText('40% increased Mana Regeneration Rate while stationary',{exact:true}).count(),0);
  assert.equal(await currentStats.getByRole('link',{name:'1.0.0c item tooltip ↗'}).getAttribute('href'),'https://vaal.tools/uniques/the_eternal_spark/');
  assert.equal(await currentStats.getByRole('link',{name:'Matching item stats ↗'}).getAttribute('href'),'https://poe2db.tw/us/The_Eternal_Spark');
 }
 if(id==='icefang-s-orbit'){
  const previous=panel.locator('[data-item-before-comparison]');assert.equal(await previous.count(),1);
  await previous.locator('summary').press('Enter');
  assert.match(await previous.innerText(),/10–20% chance/);
  assert.doesNotMatch(await previous.innerText(),/15–25%/);
 }
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
}
await p.goto(url+'#item='+encodeURIComponent('base:crystal-focus:regular'),{waitUntil:'domcontentloaded'});
const ordinary=p.getByRole('region',{name:'Crystal Focus item details',exact:true});await ordinary.waitFor();
await ordinary.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});
assert.equal(await ordinary.locator('[data-eternal-spark-flask-recovery]').count(),0);
assert.equal(await ordinary.getByText('100% more Mana Recovery from Flasks',{exact:true}).count(),0);
assert.equal(await ordinary.getByRole('link',{name:'Matching item stats ↗'}).count(),0);
await p.close();console.log('PASS',engine,width,'two named historical facts; current and ordinary controls intact');
}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
