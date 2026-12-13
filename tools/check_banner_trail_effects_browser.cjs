const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const exe=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;
const banners=[
 ['War Banner','sg-01cbeb7fc451b7b5'],
 ['Defiance Banner','sg-480769d9ccbaa713'],
 ['Dread Banner','sg-cae14e6102ac47af']
];
const trail='p100-sk-trail-of-caltrops';
const oldTrail='sg-338dd73f08cbc61b';
const ws=s=>s.replace(/\s+/g,' ').trim();
(async()=>{
 const b=await browser.launch({executablePath:exe});
 try{
  for(const width of (process.env.KOC_EFFECT_WIDTHS||'320,390,1440').split(',').map(Number)){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
   const patch=p.getByRole('combobox',{name:'Patch category'}),scope=p.getByRole('combobox',{name:'Record scope'});
   const query=p.locator('#search-global'), result=p.locator('#container-global');
   const card=id=>result.locator('[data-eid="'+id+'"]');
   const match=async(name,id)=>{
    await query.fill('1.0.0 '+name);
    const row=card(id);
    await row.waitFor();
    A.equal(await row.count(),1);
    const button=row.getByRole('button',{name:'Details for '+name,exact:true});
    await button.press('Enter');
    return row;
   };
   await patch.selectOption('Skills');
   await scope.selectOption('ALL_NUMBERS');
   let common=null;
   for(const [name,id] of banners){
    const row=await match(name,id);
    const info=row.getByText('Shared Banner rules · GGG 1.0',{exact:true});
    await info.press('Enter');
    const group=info.locator('..');
    const text=ws(await group.innerText());
    A.match(text,/One active Banner per type; 100 Glory to place; 10-second duration at every gem level/);
    A.match(text,/4\.5 m at gem level 4 and 6\.1 m at level 20/);
    A.match(text,/Each Banner has its own gemcutting requirements/);
    A.match(text,/50% less Glory modifier/);
    A.doesNotMatch(text,/Spirit reservation|Skill gem complete|Damage dealt/);
    if(common)A.equal(text,common,'each named card shows the same canonical group rule');else common=text;
    const link=group.getByRole('link',{name:/Official 1.0 Banner rules/});
    A.match(await link.getAttribute('href'),/^https:\/\/pathofexile2\.com\/community\/post\/683#spirit-skill-changes:~:text=Banner%20Skills/);
    A.equal(await row.locator('details[data-gem-id]').count(),0,'no duplicated official numerical profile for each Banner');
    A.equal(await row.locator('details[data-client-build="27351993"]').count(),1,'same independent Steam reservation drawer');
    A.equal(await row.getByRole('button',{name:/Copy link/}).count(),0,'Steam-only card has no new canonical bookmark');
    A.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   }
   if(width===390){
    await p.goBack();
    await card('sg-cae14e6102ac47af').locator('.toggle-label[aria-expanded="false"]:focus').waitFor();
    A.equal(await query.inputValue(),'1.0.0 Dread Banner');
    A.equal(await scope.inputValue(),'ALL_NUMBERS');
   }
   await query.fill('Banner Skills Global Overhaul');
   A.equal(await card('p100-sk-sys2').count(),0,'shared family note is not an independent numerical gem');
   await scope.selectOption('ALL');
   await card('p100-sk-sys2').waitFor({timeout:9000});
   A.match(ws(await card('p100-sk-sys2').textContent()),/Source checked/);
   await scope.selectOption('ALL_NUMBERS');
   const named=await match('Trail of Caltrops',trail);
   A.equal(await card(oldTrail).count(),0,'no second Steam-only search card');
   const official=named.locator('details[data-gem-id="'+trail+'"][data-gem-version="1.0.0"]');
   await official.locator('summary').press('Enter');
   const table=official.locator('tbody');
   await table.waitFor();
   A.equal(await table.locator('tr').count(),1);
   const tested=ws(await table.innerText());
   A.match(tested,/When you Dodge or use a Travel Skill.*old count is not stated.*3 Caltrops.*Reworked/i);
   A.doesNotMatch(tested,/Attack Damage|% of base|3 Caltrops.*3 Caltrops/);
   A.equal(await table.locator('td').nth(0).innerText(),'Not supplied','previous count unreported, not zero');
   A.match(await official.getByRole('link',{name:/Read source/}).getAttribute('href'),/spirit-skill-changes:~:text=Trail%20of%20Caltrops/);
   const steam=named.locator('details[data-client-build="27351993"]');
   A.equal(await steam.count(),1);
   await steam.locator(':scope > summary').press('Enter');
   const content=steam.locator('[data-steam-field="spirit"]');
   await content.waitFor();
   A.match(ws(await content.innerText()),/Base Spirit reservation.*30 Spirit/);
   A.equal(await steam.locator('[data-steam-field]').count(),1,'do not pull triggered hit stats or duplicate trigger count in Steam');
   await scope.selectOption('NUMERIC');
   A.equal(await card(trail).count(),1);
   const gggButton=card(trail).getByRole('button',{name:'Details for Trail of Caltrops'});
   if(await gggButton.getAttribute('aria-expanded')!=='true')await gggButton.press('Enter');
   A.equal(await card(trail).locator('details[data-client-build="27351993"]').count(),0,'official-only remains official-only');
   A.equal(await card(trail).locator('details[data-gem-id="'+trail+'"]').count(),1);
   await scope.selectOption('ALL_NUMBERS'); const gal=await match('Galvanic Rounds','p100-sk-3');
   A.match(ws(await gal.locator('.skill-patch-scope').innerText()),/30–190% projectile Attack Damage.*disagrees at level 20/);
   const galNumeric=gal.locator('details[data-gem-id="p100-sk-3"]');
   await galNumeric.locator('summary').press('Enter');await galNumeric.locator('tbody').waitFor();
   A.equal(await galNumeric.locator('tbody tr').count(),2);
   A.doesNotMatch(ws(await galNumeric.locator('tbody').innerText()),/Attack Damage|Shock chance|190%/,'conflicted Galvanic effect not added to typed current values');
   A.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   console.log('PASS',engine,width,'three exact Banner cards reuse one GGG rule, Trail 3 triggered + independent Steam reservation, no double card; Galvanic conflict intact');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
