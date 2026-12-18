'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=new URL('/',process.argv[2]).href;
(async()=>{const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
for(const width of [320,390,1920]){
 const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
 await p.route('**/*',r=>r.request().url().startsWith(url)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
 const open=async(id,name)=>{await p.goto(url+'#item='+encodeURIComponent('unique:'+id+':regular'),{waitUntil:'domcontentloaded'});const body=p.getByRole('region',{name:name+' item details',exact:true});await body.waitFor();await body.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});return body;};
 let card=await open('killjoy','Killjoy');
 const panel=card.locator('[data-named-armour-forge-outcomes]');await panel.waitFor();
 assert.equal(await panel.count(),1);
 assert.doesNotMatch(await card.locator('[data-current-armour-coexist]').innerText(),/70 base Runic Ward/);
 assert.equal(await panel.getAttribute('open'),null);
 await panel.locator('summary').press('Enter');
 assert.match(await panel.innerText(),/70 base Runic Ward/);
 const dest=panel.getByRole('link',{name:'Exact outcome ↗'});
 assert.equal(await dest.getAttribute('href'),'https://vaal.tools/items/gloves_runemastered_buckled_wraps/');
 assert.equal(await panel.getByRole('link',{name:'Recipe records ↗'}).getAttribute('href'),'https://poe2db.tw/us/Runemastered_Buckled_Wraps');
 assert.doesNotMatch(await panel.innerText(),/Linen/);
 const cases=[['carrion-call','Carrion Call',/Early Access 0\.1\.1:.*20–30% increased Minion Damage/,/20–30.*increased.*Damage|Minion Damage/,/\/3696353#/],['the-dark-defiler','The Dark Defiler',/Early Access 0\.1\.1:.*3% to 5%.*per Undead Minion.*Divine Orb could update existing copies/,/Gain 5% of Damage as Chaos Damage per Undead Minion/,/\/3696353#/],['rathpith-globe','Rathpith Globe',/Early Access 0\.4\.0:.*5% to 3%.*10% to 6%.*Divine Orb could update the damage roll/,/7% increased Spell Damage per 100 Maximum Life for Non-Channelling Skills/,/\/3883495#/],['seed-of-cataclysm','Seed of Cataclysm',/Early Access 0\.5\.0:.*30–50% increased Critical Spell Damage Bonus.*already existed were unchanged/,/25–40% increased Critical Hit Chance for Spells/,/\/3932540#/]];
 for(const [id,name,text,current,href] of cases){
  card=await open(id,name);
  const history=card.locator('[data-older-named-unique-note]');await history.waitFor();
  assert.equal(await history.count(),1);
  assert.match((await history.innerText()).replace(/\s+/g,' '),text);
  assert.match(await card.innerText(),current);
  const source=history.getByRole('link');assert.match(await source.getAttribute('href'),href);
  assert.equal(await source.getAttribute('rel'),'noopener noreferrer');
  assert.equal(await card.locator('[data-named-armour-forge-outcomes]').count(),0);
 }
 card=await open('venopuncture','Venopuncture');assert.equal(await card.locator('[data-older-named-unique-note]').count(),0);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await p.close();console.log('PASS',engine,width,'exact Killjoy forged base and three dated Unique notes');
}
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
