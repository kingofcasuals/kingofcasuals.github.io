'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=new URL('/',process.argv[2]).href;
(async()=>{const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of [320,390,1920]){
  const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce',hasTouch:width<500});
  await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await page.goto(url+'#item='+encodeURIComponent('unique:voll-s-protector:regular'));
  const pane=page.getByRole('region',{name:"Voll's Protector item details",exact:true});
  const box=pane.locator('[data-current-armour-variant="plated-vestments-current-observation"]');
  await box.waitFor();
  const current=await box.innerText();
  assert.match(current,/1\.0\.0b · Plated Vestments/);
  for(const k of ['Strength required','Intelligence required'])assert.equal(await box.getByText(k,{exact:true}).locator('+ dd').innerText(),'52');
  assert.equal(await box.getByText('Required level',{exact:true}).count(),0);
  assert.deepEqual(await box.locator('li').allTextContents(),['150–200% increased Armour and Energy Shield','25% reduced maximum Mana','+13–17% to Chaos Resistance','25% chance to gain a Power Charge on Critical Hit']);
  assert.doesNotMatch(current,/747|896|Runemastered|Base stats before item modifiers|older copies kept/i);
  const before=box.locator('[data-named-voll-earlier-patch]');
  assert.equal(await before.getAttribute('open'),null);
  await before.locator('summary').press('Enter');
  assert.match(await before.innerText(),/moved from Ironclad Vestments to Plated Vestments in 0\.4\.0[\s\S]*Existing copies kept their base/);
  assert.match(await before.getByRole('link',{name:'GGG 0.4.0 notes ↗',exact:true}).getAttribute('href'),/3883495/);
  await page.goto(url+'#item='+encodeURIComponent('unique:loreweave:regular'));
  const lore=page.getByRole('region',{name:'Loreweave item details',exact:true}).locator('[data-current-armour-variant]');
  await lore.waitFor();
  assert.match(await lore.innerText(),/Ornate Ringmail/);assert.equal(await lore.locator('[data-named-voll-earlier-patch]').count(),0);
  await page.close(); console.log('PASS',engine,width,'Voll current modifiers and attributes; exact historical base, no fallback level or quality-adjusted values');
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
