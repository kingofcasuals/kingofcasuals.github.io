'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
const db='https://poe2db.tw/us/';
const expected=[
 ['base:bladed-spear:regular',['Requires level 54 · Weapon range: 1.5 m · PoE2DB ↗',db+'Spears#:~:text=Bladed%20Spear']],
 ['base:ornate-buckler:regular',['124 Evasion: level 54 · 148 Evasion: level 65 · PoE2DB ↗',db+'Bucklers#:~:text=Ornate%20Buckler']],
 ['base:splintered-tower-shield:regular',['Requires level 1 · Vaal Tools ↗','https://vaal.tools/items/tower_shield_splintered_tower_shield/'],
  ['Base movement penalty: 3% · PoE2DB ↗',db+'Tower_Shields#:~:text=Splintered%20Tower%20Shield']],
 ['base:stratified-targe:regular',['Base movement penalty: 1.5% · PoE2DB ↗',db+'Targes#:~:text=Stratified%20Targe']],
 ['base:studded-greatclub:runeforged',['Requires level 38 · Weapon range: 1.5 m · Base damage: 60.75–160.5 Lightning + 20.25–53.5 Physical · PoE2DB ↗',db+'Two_Hand_Maces#:~:text=Runeforged%20Studded%20Greatclub'],
  ['75% of this weapon’s base Physical damage is converted to Lightning · PoE2DB ↗',db+'Runeforged_Studded_Greatclub'],
  ["Unique upgrade: Brain Rattler (Studded Greatclub) + 245 Verisium + 1 Medved's Crest of the Circle · PoE2DB ↗", "https://poe2db.tw/us/Runeforging#:~:text=Runeforged%20Studded%20Greatclub"]],
 ['base:studded-greatclub:runemastered',['Requires level 55 · Weapon range: 1.5 m · Base damage: 40.5–362.25 Lightning + 13.5–120.75 Physical · PoE2DB ↗',db+'Two_Hand_Maces#:~:text=Runemastered%20Studded%20Greatclub'],
  ['75% of this weapon’s base Physical damage is converted to Lightning · PoE2DB ↗',db+'Runemastered_Studded_Greatclub'],
  ["Unique upgrade: Brain Rattler (Runeforged Studded Greatclub) + 1,835 Verisium + 1 Vorana's Crest of the Scythe · PoE2DB ↗", "https://poe2db.tw/us/Runeforging#:~:text=Runemastered%20Studded%20Greatclub"]],
 ['base:heavy-belt-flask-charge-generation:runemastered',['Requires level 65 · PoE2DB ↗',db+'Belts#:~:text=Runemastered%20Heavy%20Belt']],
 ['base:gemini-crossbow:regular',['Requires level 78 · PoE2DB ↗',db+'Crossbows#:~:text=Gemini%20Crossbow']],
 ['base:marching-mace:runeforged',['Requires level 65 · Weapon range: 1.3 m · PoE2DB ↗',db+'One_Hand_Maces#:~:text=Runeforged%20Marching%20Mace'],
  ["Unique upgrade: Seeing Stars (Marching Mace) + 1,140 Verisium + 5 Exceptional Verisium + 1 Uhtred's Crest of the Chalice · PoE2DB ↗", "https://poe2db.tw/us/Runeforging#:~:text=Runeforged%20Marching%20Mace"]],
 ['base:marching-mace:regular'],['unique:brain-rattler:regular'],
 ['base:enlightened-robe:regular'],['base:conqueror-plate:regular'],['base:shrine-sceptre:regular'],['base:bleak-crossbow:regular'],
 ['base:stout-crossbow:regular'],['base:wyrm-quarterstaff:regular'],['unique:seven-league-step:regular']
];
(async()=>{
 const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{
  for(const width of [320,1920]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   const remote=[];
   await page.route('**/*',r=>{
    const url=r.request().url();
    if(url.startsWith(base))return r.continue();
    if(/^https:\/\/(?:poe2db\.tw|vaal\.tools|www\.poe2way\.com)\//.test(url)&&r.request().resourceType()==='document')remote.push(url);
    return r.abort();
   });
   for(const [id,...lines] of expected){
    await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
    const pane=page.locator('[id="item-panel-'+id+'"]');
    await pane.locator('[aria-live="polite"] :is(dl,a)').first().waitFor({state:'attached'});
    const summary=pane.locator('[data-base-reference]');
    assert.deepEqual(await summary.evaluateAll(ps=>ps.map(p=>[p.textContent,p.querySelector('a').href])),lines,id);
    assert.equal(await pane.locator('[data-item-historical-ranges] [data-base-reference],[data-item-base-observation] [data-base-reference]').count(),0);
    const conflict={'base:gemini-crossbow:regular':['Reload time','0.8 s','1.1 s'],
     'base:enlightened-robe:regular':['Required level','73','67']}[id];
    const notes=pane.getByText('GGG notes',{exact:true});
    const advice=pane.locator('[data-base-conflict-advice]');
    if(conflict){
     const [label,current,official]=conflict;
     const data=pane.getByText(label,{exact:true}).locator('+ dd');
     assert.equal(await data.innerText(),current+' · 1.0 item data ↗');
     assert.equal(await data.locator('a').getAttribute('href'),'https://pathofmuffins.com/items/'+id.split(':')[1]);
     const patch=notes.locator('+ dd');
     assert.equal(await patch.innerText(),official+' Read official source ↗');
     assert.match(await patch.locator('a').getAttribute('href'),/^https:\/\/pathofexile2\.com\/community\/post\/683[\/#]/);
     const exactAdvice=id==='base:enlightened-robe:regular'?'Check the required level shown on the actual item before buying it or spending crafting currency on it.':
      'Check the reload time shown on the actual item before buying it or spending crafting currency on it.';
     assert.equal(await advice.count(),1,id);
     assert.equal(await advice.getAttribute('data-base-conflict-advice'),id);
     assert.equal(await advice.innerText(),exactAdvice);
     assert.equal(await advice.locator('a,button,input').count(),0);
     assert.equal(await pane.getByText('Before spending',{exact:true}).locator('+ dd').getAttribute('data-base-conflict-advice'),id);
    }else {assert.equal(await notes.count(),0,id);assert.equal(await advice.count(),0,id);}
    if(id==='base:stratified-targe:regular')assert.match(await pane.innerText(),/Required level\s+45/);
    if(lines.length)assert.equal(await pane.getByText('Required level',{exact:true}).locator('+ dd').filter({hasText:'Not verified'}).count(),0,id);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id);
   }
   assert.deepEqual(remote,[]);
   await page.close();
   console.log('PASS',engine,width,'database equip references, variant gates, damage splits, penalties, exclusions and separate GGG values.');
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
