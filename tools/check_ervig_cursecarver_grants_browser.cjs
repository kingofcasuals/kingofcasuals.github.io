'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const launcher=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const browser=await launcher.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||undefined});
 try{
  for(const width of [320,390,1920]){
   const page=await browser.newPage({viewport:{width,height:760}});
   await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
   async function open(id){
    await page.goto(base+'#item='+encodeURIComponent(id));
    const item=page.locator('[id="item-panel-'+id+'"]');
    await item.waitFor({state:'visible'});
    return item;
   }
   const named=await open('unique:ervig-s-ruin:regular');
   const skills=named.locator('[data-current-item-reference]');
   const note=skills.locator('[data-item-ervig-inherited-level]');
   await note.waitFor({state:'visible'});
   assert.equal(await note.count(),1);
   assert.equal(await note.innerText(),'Level 4 from the Druidic Staff base');
   const row=note.locator('xpath=..');
   assert.match(await row.innerText(),/^Base skill · Level 4/);
   assert.equal(await row.getByRole('link',{name:'Level 4 on Ervig’s tooltip ↗',exact:true}).getAttribute('href'),'https://poe2k.com/db/uniques/ervigs-cane');
   assert.match(await row.locator('xpath=preceding-sibling::dt[1]').innerText(),/^Crushing Earth/);
   const fungal=skills.getByRole('link',{name:'Fungal Terrain ↗',exact:true}).locator('xpath=parent::dt/following-sibling::dd[1]');
   await fungal.waitFor({state:'visible'});
   assert.match(await fungal.innerText(),/^Item cast/);
   assert.doesNotMatch(await fungal.innerText(),/level 4/i);
   await skills.locator('[data-item-exact-linked-skill="fungal_terrain"]').waitFor({state:'visible'});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   const ordinary=await open('base:druidic-staff:regular');
   const ownLevel=ordinary.locator('[data-item-caster-grant-baseline]');
   await ownLevel.waitFor({state:'visible'});
   assert.match(await ownLevel.innerText(),/^Base skill level: 4/);
   assert.match(await ownLevel.locator('xpath=parent::dd').innerText(),/^Crushing Earth/);
   assert.equal(await ordinary.locator('[data-item-ervig-inherited-level]').count(),0);
   const legacy=await open('socketable:legacy-of-ervig-s-cane:regular');
   await legacy.getByText(/Legacy of Ervig.s Cane/i).first().waitFor({state:'visible'});
   assert.equal(await legacy.locator('[data-item-ervig-inherited-level]').count(),0);
   const curse=await open('unique:cursecarver:regular');
   const range=curse.locator('[data-current-item-reference] [data-named-caster-grant-range="decompose"]');
   await range.waitFor({state:'visible'});
   assert.equal(await range.count(),1);
   assert.equal((await range.innerText()).trim(),'· 1.0.0c item data lists skill levels 1–20, not character level requirements. Which levels you can find isn’t confirmed. 1.0.0c grant source ↗');
   assert.equal(await range.getByRole('link',{name:'1.0.0c grant source ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/cursecarver/');
   const acrid=await open('base:acrid-wand:regular');
   const acridLevel=acrid.locator('[data-item-caster-grant-baseline]');
   await acridLevel.waitFor({state:'visible'});
   assert.match(await acridLevel.innerText(),/^Base skill level: 9/);
   assert.equal(await acrid.locator('[data-named-caster-grant-range="decompose"]').count(),0);
   const legacyCurse=await open('socketable:legacy-of-cursecarver:regular');
   await legacyCurse.getByText(/Legacy of Cursecarver/i).first().waitFor({state:'visible'});
   assert.equal(await legacyCurse.locator('[data-named-caster-grant-range="decompose"]').count(),0);
   await page.close();
   console.log('PASS',engine,width,'Ervig inherited level and Cursecarver scaling, ordinary and legacy controls');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
