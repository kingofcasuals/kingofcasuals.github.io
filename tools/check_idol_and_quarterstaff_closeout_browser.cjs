'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const widths=[390,1920];
const removals={'bladed':'Bladed Quarterstaff','guardian':'Guardian Quarterstaff','waxing':'Waxing Quarterstaff'};
(async()=>{
 const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of widths){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  try{
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const goto=id=>p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const details=name=>p.getByRole('region',{name:name+' item details',exact:true});
   await goto('socketable:fox-idol:regular');
   const fox=details('Fox Idol');
   await fox.getByText('Other Idols in this Body Armour also grant their Bonded modifiers.',{exact:false}).waitFor();
   assert.match(await fox.innerText(),/does not activate this bonus itself/);
   assert.equal(await fox.getByRole('link',{name:'Vaal item data ↗',exact:true}).count(),2);
   assert.match(await fox.innerText(),/50% increased Presence Area of Effect/);
   assert.match(await fox.innerText(),/Minions have 30% increased Area of Effect/);
   assert.doesNotMatch(await fox.innerText(),/Required level|How to get it|Bat Idol/);
   for(const [slug,name]of Object.entries(removals)){
    await p.goto(base+'#items',{waitUntil:'commit'});
    const query=p.getByRole('combobox',{name:'Search item catalogue'});
    const version=p.getByRole('combobox',{name:'Version'});
    await query.fill(name);await version.selectOption('current');
    await p.getByText('No match in the item catalogue.',{exact:true}).waitFor();
    await version.selectOption('historic');
    const baseRecord=p.locator('button[data-item-id="base:'+slug+'-quarterstaff:regular"]');
    await baseRecord.waitFor();
    await p.locator('button[data-item-id="unclassified:'+slug+'-quarterstaff:regular"]').waitFor();
    await baseRecord.click();
    const historical=details(name).locator('[data-item-retired-quarterstaff]');
    await historical.waitFor(); assert.match(await historical.innerText(),/Removed from the 1\.0 loot filter\. These older stats don’t tell us if the item can still drop\./);
    assert.match(await historical.locator('a').getAttribute('href'),/^https:\/\/pathofexile2.com\/news\/1420/);
   }
   await goto('base:crescent-quarterstaff:runeforged');
   const cres=p.locator('[id="item-panel-base:crescent-quarterstaff:runeforged"]'),split=cres.locator('[data-item-runeforged-crescent-split]');
   await split.waitFor();assert.deepEqual(await split.locator('dd').allTextContents(),['38–79.5','38–79.5']);
   assert.match(await cres.innerText(),/1.4/);assert.doesNotMatch(await cres.innerText(),/76–159/);
   assert.match(await split.innerText(),/50% Cold and 50% Lightning/);
   await goto('base:crescent-quarterstaff:regular');const regular=details('Crescent Quarterstaff');await regular.getByText(/Freeze/).first().waitFor();
   assert.equal(await regular.locator('[data-item-runeforged-crescent-split]').count(),0);
   assert.deepEqual(errors,[]);console.log('PASS',engine,width,'Fox exact effects, three removed Quarterstaff pairs, and Crescent typed split');
  }finally{await p.close();}
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
