'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const driver=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const link='https://pathofexile2.com/community/post/15301';
(async()=>{const browser=await driver.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE, ...(engine==='chromium'?{args:['--blink-settings=minimumFontSize=25,minimumLogicalFontSize=25']}:engine==='firefox'?{firefoxUserPrefs:{'font.minimum-size.x-western':25}}:{})});
try{
 for(const [width,height] of [[320,568],[390,844],[1920,1080]]){
  const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});p.setDefaultTimeout(14000);
  try {
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   if(engine==='webkit')await p.addInitScript(()=>addEventListener('DOMContentLoaded',()=>document.documentElement.style.fontSize='200%',{once:true}));
   const key='#item='+encodeURIComponent('unique:cradle-of-blood:regular');
   await p.goto(base+key,{waitUntil:'commit'});
   const cradle=p.getByRole('region',{name:'Cradle of Blood item details',exact:true});
   const followup=cradle.locator('[data-item-official-followup="15301"]');
   await followup.waitFor();
   assert.equal(await followup.innerText(),'1.0.0c Hotfix 4: You can use Cradle of Blood at most once per second. GGG’s hotfix notes ↗');
   assert.doesNotMatch(await followup.innerText(),/next restart patch|will show the limit/);
   assert.match(await cradle.innerText(),/8[–-]12 seconds/i);
   assert.equal(await followup.locator('a').getAttribute('href'),link);
   const capacity=cradle.locator('[data-cradle-capacity101]');
   await capacity.waitFor();
   assert.equal(await capacity.count(),1);
   assert.equal(await capacity.innerText(),'Holds 150–250 Charges after its own modifier (base 50). There is no minimum charge cost to use it; it spends all stored charges to grant Bloodwell. Vaal Tools · 1.0.1 item data ↗ · PoE2K · named capacity ↗');
   assert.deepEqual(await capacity.locator('a').evaluateAll(es=>es.map(e=>e.getAttribute('href'))),[
    'https://vaal.tools/uniques/cradle_of_blood/','https://poe2k.com/db/uniques/cradle-of-blood']);
   assert.match(await cradle.locator('[data-exact-current-item-note="cradle-bloodwell"]').innerText(),/1% of Damage as Extra Physical Damage per 10 flask charges.*charges spent, not the flask’s capacity/);
   assert.doesNotMatch(await capacity.innerText(),/333 Mana|10 charges to use/);
   assert.equal(await cradle.locator('[data-lavianga-base-recovery101]').count(),0);

   await p.goto(base+'#item='+encodeURIComponent('flask:anemic-flask:regular'),{waitUntil:'commit'});
   const anemic=p.getByRole('region',{name:'Anemic Flask item details',exact:true});
   await anemic.waitFor();await anemic.getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});
   assert.equal(await anemic.locator('[data-item-official-followup="15301"]').count(),0);
   assert.equal(await anemic.locator('[data-cradle-capacity101],[data-lavianga-base-recovery101]').count(),0);
   await p.goto(base+'#item='+encodeURIComponent('unique:lavianga-s-spirits:regular'),{waitUntil:'commit'});
   const lavi=p.getByRole('region',{name:"Lavianga's Spirits item details",exact:true});
   const recovery=lavi.locator('[data-current-unique-profile] [data-lavianga-base-recovery101]');
   await recovery.waitFor();assert.equal(await recovery.count(),1);
   assert.equal(await recovery.innerText(),'Base recovery before the Unique’s modifiers: 185 Mana over 2 seconds. This flask reduces that amount by 70–80%, and its effect applies constantly rather than on manual use. Vaal Tools · 1.0.1 item data ↗ · Path of Muffins · named base stats ↗');
   assert.deepEqual(await recovery.locator('a').evaluateAll(es=>es.map(e=>e.getAttribute('href'))),[
    'https://vaal.tools/uniques/lavianga_s_spirits/','https://pathofmuffins.com/uniques/laviangas-spirits']);
   assert.doesNotMatch(await recovery.innerText(),/36–55|37–56|37–57|charges per use|Level 40/);
   assert.equal(await lavi.locator('[data-cradle-capacity101]').count(),0);
   for(const [id,name,settled] of [
    ['flask:gargantuan-mana-flask:regular','Gargantuan Mana Flask','[data-item-charge-observation]'],
    ['unique:melting-maelstrom:regular','Melting Maelstrom','[data-current-accessory-base]']
   ]){
    await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    const other=p.getByRole('region',{name:name+' item details',exact:true});
    await other.locator(settled).first().waitFor();
    assert.equal(await other.locator('[data-cradle-capacity101],[data-lavianga-base-recovery101]').count(),0,id);
   }

   await p.goto(base+'#page=p100',{waitUntil:'commit'});
   const history=p.locator('#page-p100.active');
   await history.locator('#cat-p100').selectOption('Skills');
   await p.getByLabel('Weapon requirement (preview)',{exact:true}).selectOption('Dual swords');
   const cyclone=history.locator('[data-eid="p100-sk-new-cyclone"]');
   await cyclone.waitFor();
   await cyclone.getByRole('button',{name:'Details for Cyclone',exact:true}).click();
   const note=cyclone.locator('[data-hotfix-100c-4]');
   await note.waitFor();assert.equal(await note.locator('a').getAttribute('href'),link);
   assert.match(await note.innerText(),/no longer ignores chilled ground.*fixed missing visual effects/);
   assert.equal(await p.locator('.page-view.active [data-hotfix-100c-4]').count(),1);
   assert.equal(await history.locator('[data-cradle-capacity101],[data-lavianga-base-recovery101]').count(),0);
   await p.goto(base+'#page=tips',{waitUntil:'commit'});
   const tips=p.locator('#page-tips.active');
   await tips.waitFor();
   // The named regular Cradle detail above keeps the exact fact and source.
   // Ordinary Tips must not repeat that niche item warning.
   assert.equal(await tips.locator('#tip-100c-hotfix-4').count(),0);
   assert.equal(await tips.getByText(/Cradle of Blood.*once per second/).count(),0);
   assert.equal(await tips.locator('a[href="'+link+'"]').count(),0);
   assert.equal(await tips.locator('#tip-100c-hotfix-3 a').getAttribute('href'),'https://pathofexile2.com/community/post/13854');
   console.log('PASS',engine,width,'exact Cradle and Cyclone scope, ordinary Flask negative, no duplicate Tips warning');
  }finally{await p.close();}
 }
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
