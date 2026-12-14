const assert=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]: browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=new URL('/',process.argv[2]).href;
const samples={"p100-sk-sys3-earthshatter":{"entity":"Earthshatter","notes":[],"tables":[{"title":"Earthen Pillar limit","axis":"active-level","columns":["Base Pillar limit"],"rows":[[7,6],[8,6],[9,7],[10,7],[11,7],[12,7],[13,8],[14,8],[15,8],[16,8],[17,9],[18,9],[19,9],[20,9]],"scope":"Earthshatter’s base Earthen Pillar limit before quality and other modifiers. This is not the number created by each hit or the limit for Earthquake."}],"mana":1,"sourceFolders":["7F"]},"p100-sk-sys3-molten-blast":{"entity":"Molten Blast","notes":[["Base explosion radius","The primary Molten Blast explosion has a base radius of 1.6 metres."],["Dual-wielded projectiles","While dual wielding, the primary attack fires twice as many projectiles split between your weapons, with 15% less Attack Speed. This does not describe the secondary projectile spread."]],"tables":[],"mana":1,"sourceFolders":["67"]},"p100-sk-new-blade-plunge":{"entity":"Blade Plunge","notes":[["Base Plunge damage radius","The Plunge hit has a base radius of 1.1 metres. This is separate from the later explosion, beams, and ground effects."]],"tables":[],"mana":0,"sourceFolders":["27"]},"p100-sk-new-pestilent-volley":{"entity":"Pestilent Volley","notes":[["Lodged projectile explosion radius","The projectile explosion has a base radius of 0.6 metres, with 1 extra metre if the projectile is lodged in a Poisoned target. This is not the cloud radius."]],"tables":[],"mana":1,"sourceFolders":["48"]},"p100-sk-18-explosive-grenade":{"entity":"Explosive Grenade","notes":[],"tables":[{"title":"Base grenade explosion radius","axis":"active-level","columns":["Base radius (metres)"],"rows":[[1,2.0],[2,2.0],[3,2.0],[4,2.1],[5,2.1],[6,2.1],[7,2.1],[8,2.1],[9,2.2],[10,2.2],[11,2.2],[12,2.2],[13,2.3],[14,2.3],[15,2.3],[16,2.3],[17,2.3],[18,2.4],[19,2.4],[20,2.4]],"scope":"This is the Explosive Grenade explosion radius before modifiers, not its fuse duration, Heat cost, or cooldown."}],"mana":1,"sourceFolders":["44"]},"p100-checked-flameblast":{"entity":"Flameblast","notes":[["Base explosion radius per stage","The client lists 0.6 metres of explosion radius per stage, before modifiers."]],"tables":[],"mana":0,"sourceFolders":["4C"]},"p100-checked-ball-lightning":{"entity":"Ball Lightning","notes":[["Base bolt targeting range","The normal bolts target enemies within 1.8 metres. This is their reach around the ball, not the ball’s travel distance."],["Fire Infusion ground duration","The separate Ignited Ground lasts 4 seconds. This is not the duration of the ordinary ball or its bolts."]],"tables":[],"mana":1,"sourceFolders":["44","3B"]},"p100-checked-fireball":{"entity":"Fireball","notes":[["Base explosion radius","The Fireball explosion has a base radius of 1.7 metres. This is not the range of the original projectile or the secondary projectiles."]],"tables":[],"mana":1,"sourceFolders":["2C"]},"p100-checked-elemental-weakness":{"entity":"Elemental Weakness","notes":[["Base application delay","The Curse applies after a base delay of 1.5 seconds. This is separate from cast time and how long the Curse lasts once applied."]],"tables":[],"mana":1,"sourceFolders":["4C"]}};
(async()=>{
 const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [390,1440]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(18000);
   await p.route('**/*',r=>r.request().url().startsWith(url)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
   for(const [i,[id,expected]] of Object.entries(samples).entries()){
    if(i===0)await p.goto(url+'#'+id,{waitUntil:'domcontentloaded'});
    else await p.evaluate(id=>{location.hash=id},id);
    const row=p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
    const d=row.locator('details[data-client-build="1.0.0.2"]'),sum=d.locator('summary');
    await sum.waitFor();assert.equal(await d.count(),1);assert.equal(await d.getAttribute('open'),null);
    const trigger=await row.getByRole('button',{name:'Details for '+expected.entity,exact:true}).elementHandle();
    await p.waitForFunction(el=>document.activeElement===el&&el.getAttribute('aria-expanded')==='true',trigger);
    await sum.press('Enter');
    await d.getByText(/Selected stats from the 1\.0\.0\.2 game files\./).waitFor();
    const text=(await d.innerText()).replace(/\s+/g,' ');
    for(const [n,value] of expected.notes)assert.ok(text.includes(n+': '+value),id+' exact visible note');
    // Existing Mana table stays separate from every new progression or conditional value.
    assert.equal(await d.getByRole('table',{name:expected.entity+': Base Mana cost from the 1.0.0.2 game files',exact:true}).count(),expected.mana);
    for(const t of expected.tables){
     const table=d.getByRole('table',{name:expected.entity+': '+t.title+' from the 1.0.0.2 game files',exact:true});
     assert.deepEqual(await table.getByRole('columnheader').allTextContents(),['Gem level',...t.columns]);
     assert.deepEqual(await table.locator('tbody tr').evaluateAll(xs=>xs.map(x=>Array.from(x.cells,c=>Number(c.textContent)))),t.rows);
     assert.ok(text.includes(t.scope),id+' scope');
    }
    if(id==='p100-checked-elemental-weakness'){
     assert.ok(text.includes('The patch notes and pinned client disagree on the duration at level 7'));
     assert.equal(await d.getByRole('table',{name:/curse duration/i}).count(),0);
     assert.ok(!/8\.2 seconds|8\.4 seconds/.test(text));
    }
    const links=await d.getByRole('link').evaluateAll(a=>a.map(x=>x.href));
    for(const key of expected.sourceFolders)assert.ok(links.includes('https://patch-poe2.poecdn.com/1.0.0.2/Bundles2/Folders/data/'+key+'/statdescriptions.bundle.bin'),id+' missing exact pinned source link');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   console.log('PASS',engine,width,Object.keys(samples).length,'scope-safe active skill expansions and Mana kept');await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
