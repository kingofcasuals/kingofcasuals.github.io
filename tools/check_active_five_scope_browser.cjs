const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['p100-sk-sys6-parry',/Shield Parry base Attack damage/,['Gem level','Base Attack damage (%)'],1,
  [[65],[71],[78],[85],[92],[98],[104],[110],[114],[119],[124],[129],[134],[139],[144],[150],[155],[160],[166],[171]],
  [/Shield-granted Parry variant only/i,/not damage for sword or dagger Parry/i,/3–4 Physical damage per 5 Armour or Evasion Rating/i]],
 ['p100-sk-12',/Conditional bonuses/,['Gem level','Increased Critical Hit Chance with a Power Charge (%)','Increased Skill Speed with a Frenzy Charge (%)'],14,
  [[27,18],[27,18],[28,18],[28,19],[29,19],[29,19],[30,19]], [/each bonus requires the respective charge/i,/increased, not more/i]],
 ['p100-sk-17',/Damage bonus while on a Leyline/,['Gem level','More damage (%)'],1,
  Array.from({length:20},(_,i)=>[10+i]),[/while you stand on a Leyline/i,/all damage, not just Spell Damage/i,/not the Ascendancy variant/i]],
 ['p100-sk-17-overwhelming-presence',/Enemy thresholds in your Presence/,['Gem level','Less Elemental Ailment Threshold (%)','Less Stun Threshold (%)'],8,
  [[18,19],[19,19],[19,20],[20,20],[20,21],[21,21],[21,22],[22,22],[22,23],[23,23],[23,24],[24,24],[24,25]],
  [/enemies in your Presence/i,/less, not reduced/i]],
 ['p100-sk-new-weaver-s-trap',null,null,null,null,[/70% of the base costs of its socketed skills/i,/not a fixed Mana cost/i]]
];
const holds=[
 ['p100-sk-3',/Base Mana to fire/,/Attack Damage|109%|190%/i],
 ['p100-sk-18',/Base Mana to fire/,/Attack Damage|164%|347%|632%/i],
 ['p100-sk-15',/Explosion base Physical Damage/,/Bleeding Magnitude/i]
];
const partialHolds=[
 ['p100-sk-15-herald-of-ash',[/20% of the slain enemy’s maximum Life/,/base radius of 1\.2 metres/],/\b(?:30|33|49)%|\b(?:Mana|Spirit|cooldown|availability)\b/i],
 ['p100-sk-5',[/base radius of 2\.5 metres/,/base radius of 3 metres/],/\b\d+%|\b(?:Mana|Spirit|cooldown|availability)\b/i]
];
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});try{
 for(const width of [390,1440]){
  const c=await b.newContext({viewport:{width,height:850},reducedMotion:'reduce'});
  try{
   const p=await c.newPage();p.setDefaultTimeout(12000);const requests=[];
   await p.route('**/*',r=>{const u=r.request().url();if(!u.startsWith(base))return r.abort();if(u.includes('/data/client-numerics/'))requests.push(u);return r.continue();});
   const go=async id=>{await p.goto(base+'#'+id,{waitUntil:'domcontentloaded'}); const row=p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');await row.waitFor();return row.locator('details[data-client-build="1.0.0.2"]');};
   const show=async d=>{const sum=d.locator('summary');await sum.waitFor();assert.equal(await sum.innerText(),'Client numbers (1.0.0.2)');assert.equal(await d.getAttribute('open'),null);await sum.press('Enter');await d.locator('[data-client-content]').getByText(/Observed in GGG’s 1\.0\.0\.2 client files/).waitFor();};
   for(const [id,title,cols,start,nums,phrases] of cases){
    const prior=requests.length,d=await go(id);await d.waitFor();assert.equal(requests.length,prior);
    await show(d);
    const prose=await d.innerText(); for(const phrase of phrases)assert.match(prose,phrase,id);
    const values=d.getByRole('link',{name:'Per-level stat values',exact:true});
    if(title){
     assert.equal(await d.getByRole('table').count(),1); const t=d.getByRole('table',{name:title});
     assert.deepEqual(await t.getByRole('columnheader').allTextContents(),cols);
     assert.deepEqual(await t.locator('tbody tr').evaluateAll(a=>a.map(tr=>Array.from(tr.cells,c=>Number(c.textContent)))),nums.map((v,i)=>[start+i,...v]));
     assert.match(await values.getAttribute('href'),/patch-poe2\.poecdn\.com\/1\.0\.0\.2\/Bundles2\/Folders\/data\/61\/balance\.datc64\.bundle\.bin$/);
    }else{
     assert.equal(await d.getByRole('table').count(),0);
     assert.doesNotMatch(prose,/\b0 Mana\b|Base Mana cost/i);
     assert.match(await d.getByRole('link',{name:'English skill descriptions',exact:true}).getAttribute('href'),/1\.0\.0\.2\/Bundles2\/Folders\/data\/4C\/statdescriptions\.bundle\.bin$/);
    }
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   for(const [id,title,forbidden] of holds){
    const d=await go(id);
    if(title){await show(d);assert.equal(await d.getByRole('table').count(),1);assert.equal(await d.getByRole('table',{name:title}).count(),1);assert.doesNotMatch(await d.innerText(),forbidden);}
    else assert.equal(await d.count(),0);
   }
   for(const [id,facts,forbidden] of partialHolds){
    const d=await go(id); assert.equal(await d.count(),1); await show(d);
    const prose=await d.innerText();
    for(const fact of facts) assert.match(prose,fact,id);
    assert.equal(await d.getByRole('table').count(),0);
    assert.doesNotMatch(prose,forbidden);
   }
   console.log('PASS',engine,width,'five exact numeric records, three older scope-safe holds, and two partial-note-only exceptions');
  }finally{await c.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
