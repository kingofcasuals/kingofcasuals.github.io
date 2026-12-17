'use strict';
const {fixtures:copyAmulets,assertCurrentCopyAmulet}=require('./named_current_copy_amulet_witness.cjs');
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:type}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   page.setDefaultTimeout(12000);
   await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   const open=async(id,name)=>{
    await page.goto(url+'#item='+encodeURIComponent(id));
    const pane=page.getByRole('region',{name:name+' item details',exact:true});
    await pane.locator('[aria-live="polite"]').getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});
    return pane;
   };
   const ever=await open('unique:evergrasping-ring:regular','Evergrasping Ring');
   const now=ever.locator('[data-current-accessory-base]');
   await now.waitFor();
   assert.match(await now.innerText(),/^Base: Pearl Ring/);
   assert.equal(await now.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/evergrasping_ring/');
   const recipient=now.getByText('Who gets the extra Chaos damage',{exact:true}).locator('+ dd');
   assert.equal(await recipient.evaluate(el=>el.firstChild.textContent),'Allies in your Presence benefit, but so do enemies in your Presence. Each group gains extra Chaos damage based on its own damage; this does not convert your damage.');
   assert.equal(await recipient.getByRole('link',{name:'Named recipient modifiers ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Evergrasping_Ring#:~:text=Enemies%20in%20your%20Presence%20Gain');
   const exact=ever.locator('[data-reviewed-properties][data-unique-roll-source]');
   assert.equal(await exact.getAttribute('data-unique-roll-source'),'https://poe2db.tw/us/Evergrasping_Ring');
   const implicit=exact.locator('[data-named-ring-base-implicit]');
   assert.equal(await implicit.locator('dt').textContent(),'Cast Speed (built-in)');
   assert.equal(await implicit.locator('dd').evaluate(x=>x.firstChild.textContent.trim()),'7–10% increased');
   assert.deepEqual(await implicit.locator('a').evaluateAll(xs=>xs.map(x=>x.href)),[
    'https://vaal.tools/uniques/evergrasping_ring/','https://poe2db.tw/us/Pearl_Ring'
   ]);
   assert.equal(await exact.getByText('Cast Speed: 7–10% increased',{exact:true}).count(),0);

   assert.equal(await exact.getByText('Allies in your Presence gain extra Chaos damage: 15–25% of their damage',{exact:true}).count(),1);
   assert.equal(await exact.getByText('Enemies in your Presence gain extra Chaos damage: 6–12% of their damage',{exact:true}).count(),1);
   assert.doesNotMatch(await ever.innerText(),/Compatible Jewels|Socketable in Gloves|Grasping Ring can be socketed/i);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));

   const lig=await open('unique:ligurium-talisman:regular','Ligurium Talisman');
   const grant=lig.locator('[data-current-accessory-base]');
   await grant.waitFor();
   const stats=await assertCurrentCopyAmulet(lig,'unique:ligurium-talisman:regular');
   assert.equal(await grant.locator('p').count(),0);
   assert.equal(await stats.locator('a[href="https://vaal.tools/uniques/ligurium_talisman/"]').count(),1);
   const skill=grant.getByText('Granted skill · new copies',{exact:true}).locator('+ dd');
   assert.equal(await skill.evaluate(el=>el.firstChild.textContent),'Self Sacrifice trades Life for Energy Shield recovery. The amulet’s passive Life Regeneration applying to Energy Shield is a separate effect.');
   assert.equal(await skill.getByRole('link',{name:'Self Sacrifice skill ↗',exact:true}).getAttribute('href'),'https://vaal.tools/skills/self_sacrifice/');
   for(const stat of ['+30–35 to Spirit','Life Regeneration is applied to Energy Shield instead'])
    assert.equal(await stats.getByText(stat,{exact:true}).count(),1);
   const oldPolicy=lig.getByText('Existing copies and Divine Orbs',{exact:true}).locator('+ dd');
   assert.equal(await oldPolicy.evaluate(el=>el.firstChild.textContent),'Existing copies do not gain Self Sacrifice.');
   assert.equal(await oldPolicy.getByRole('link',{name:'Read official source ↗',exact:true}).getAttribute('href'),
    'https://pathofexile2.com/community/post/683/comment/1831#:~:text=Reworked%20Unique%20item%3A%20Ligurium%20Talisman');
   assert.doesNotMatch(await lig.innerText(),/Level \d+ Self Sacrifice|\d+% of sacrificed Life|\b25–35\s*(?:to )?Spirit/i);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));

   const ordinary=await open('base:grasping-ring:regular','Grasping Ring');
   assert.equal(await ordinary.locator('[data-current-accessory-base]').count(),0);
   assert.doesNotMatch(await ordinary.innerText(),/Who gets the extra Chaos damage|Self Sacrifice/i);
   console.log('PASS',engine,width,'separate Evergrasping recipients, ordinary base guard, current-only Ligurium skill and held grant level');
   await page.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
