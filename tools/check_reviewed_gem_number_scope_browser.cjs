const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]: browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const reviewedClient=[
 ['p100-sup-new-shattering-parry','Shattering Parry'],
 ['p100-sup-1','Muster Support'],
 ['p100-sup-12','Electrocute'],
 ['p100-support-review-arcane-surge-support','Arcane Surge Support'],
 ['p100-rev1210-sand-and-death','Sand and Death'],
 ['p100-rev1211-compound-fracture','Compound Fracture'],
];
const alsoOfficial=new Set(['p100-sup-1','p100-support-review-arcane-surge-support']);
(async()=>{
 const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{
  for(const width of [390,1920]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await page.goto(base+'#page=search-roadmap');
   const scope=page.getByRole('combobox',{name:'Record scope'});
   const category=page.getByRole('combobox',{name:'Patch category'});
   const query=page.locator('#search-global');
   const results=page.locator('#container-global');
   const row=id=>results.locator('[data-eid="'+id+'"]');
   const select=async(id,name,cat,hasBroad,hasOfficial)=>{
    await scope.selectOption('ALL');
    await category.selectOption(cat);
    await query.fill('1.0.0 '+name);
    const card=row(id);
    await card.waitFor();
    await scope.selectOption('NUMERIC');
    assert.equal(await card.count(),Number(hasOfficial),id+' GGG patch-note scope');
    await scope.selectOption('ALL_NUMBERS');
    assert.equal(await card.count(),Number(hasBroad),id+' any-version numbers scope');
    return card;
   };
   await scope.selectOption('ALL_NUMBERS');
   const coverage=page.locator('#global-coverage-details'),coverageTitle=coverage.locator(':scope > summary'),scopeStats=coverage.locator('#global-scope-copy');
   assert.equal(await coverage.evaluate(e=>e.open),false);assert.equal(await scopeStats.isVisible(),false);
   await coverageTitle.press('Enter');assert.ok(await scopeStats.isVisible());
   const summary=await scopeStats.innerText();
   await coverageTitle.press('Space');assert.equal(await coverage.evaluate(e=>e.open),false);
   const total=summary.match(/(\d+) gem records with numbers from any version/);
   assert.ok(total);
   assert.match(await page.locator('#count-global').innerText(),new RegExp('of '+total[1]+' matches$'));
   for(const [id,name] of reviewedClient){
    const hasOfficial=alsoOfficial.has(id);
    const card=await select(id,name,'Support Gems',true,hasOfficial);
    await card.locator('.toggle-label').press('Enter');
    const properties=card.locator('details[data-reviewed-properties]');
    await properties.getByText('From the 1.0 game files',{exact:true}).press('Enter');
    assert.match(await properties.innerText(),/Cost multiplier — 100%/);
    assert.match(await properties.innerText(),/The listed levels don’t tell you whether you can get the gem/);
    const official=card.locator('details[data-gem-id][data-gem-version="1.0.0"]');
    assert.equal(await official.count(),Number(hasOfficial),'Only exact newly sourced patch-note profiles');
    if(hasOfficial){
     await official.locator('summary').press('Enter');
     await official.locator('.gem-number-source a').waitFor();
     assert.match(await official.locator('.gem-number-source a').getAttribute('href'),/^https:\/\/pathofexile2\.com\/community\/post\/683\/comment\/1831/);
    }
    if(name==='Shattering Parry'){
     await properties.getByText(/Armour broken when supported skills inflict Parried by effect level/).press('Enter');
     assert.equal(await properties.getByText('Lv 20 — 5361',{exact:true}).count(),1);
    }
   }
   await select('p100-sk-sys6','Persistent minion gem quality','Skills',false,false);
   await select('p100-sup-rem-branching-fissures','Branching Fissures','Support Gems',false,false);
   await select('p100-sup-rem-rapid-attacks-iii','Rapid Attacks III','Support Gems',true,false);
   await select('p100-sup-12-feeding-frenzy-ii','Feeding Frenzy II','Support Gems',true,true);
   assert.equal(await page.evaluate(()=>{
    const row={id:'fixture-review-text-no-value',cat:'Support Gems',ver:'1.0.0',source_status:'Checked against synthetic fixture',
     reviewed:[['Tier 3 description','Supports otherwise eligible skills','steam-27351993'],['Effect by level',{'1':'not stated'},'steam-27351993']]};
    return anyVersionGemNumbers(row);
   }),false,'Label, source, and effect-level keys are not numerical properties');
   console.log('PASS',engine,width,'six numeric client properties, two distinct official promotions, text-only/removed/legacy controls and matching scope total');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
