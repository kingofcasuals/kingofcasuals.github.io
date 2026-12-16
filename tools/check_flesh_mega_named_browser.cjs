'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const {[e]:engine}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href,width=Number(process.argv[3])||390;
const {rows}=require('../docs/poe2/data/item-current-accessory-base13.json');
const ids=['unique:flesh-crucible:regular','unique:megalomaniac:regular','unique:split-personality:regular','unique:the-adorned:regular'];
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const id of ids){
   const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   try{
    await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    const panel=page.locator('[role=region][id^="item-panel-"]'),section=panel.locator('[data-current-accessory-base]');
    await section.waitFor({timeout:24000});
    for(const [label,value,source] of rows[id].observations){
     const entry=section.getByText(label,{exact:true});assert.equal(await entry.count(),1);
     const detail=entry.locator('xpath=following-sibling::dd[1]');
     assert.ok((await detail.textContent()).includes(value));
     assert.equal(await detail.locator('a').getAttribute('href'),source);
    }
    const text=await panel.textContent();
    assert.doesNotMatch(text,/Required level\s*20|Equip requirements:\s*level 20/i);
    if(id.includes('flesh')){assert.match(text,/10–20% less/);assert.match(text,/random Keystone Passive Skill/);}
    if(id.includes('megalo')){assert.match(text,/2 or 3 random Notable/);assert.match(text,/Kosis/);}
    if(id.includes('split')){assert.match(text,/Mercenary, Ranger, Shadow, Sorceress, Templar, or Warrior/);assert.doesNotMatch(text,/Possible Keystone examples/);}
    if(id.includes('adorned')){assert.match(text,/13–127%/);assert.match(text,/3–29%/);assert.doesNotMatch(text,/Identified on drop/);}
    console.log('PASS',e,width,id);
   }finally{await page.close();}
  }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
