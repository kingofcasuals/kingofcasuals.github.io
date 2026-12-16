'use strict';
const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:type}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=new URL('/',process.argv[2]).href;
(async()=>{const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 const p=await b.newPage({viewport:{width:390,height:850},reducedMotion:'reduce'});
 await p.route('**/*',r=>r.request().url().startsWith(root)?r.continue():r.abort());
 const open=async(id,name)=>{
  await p.goto('about:blank');
  await p.goto(root+'#item='+encodeURIComponent('unique:'+id+':regular'),{waitUntil:'domcontentloaded'});
  const item=p.getByRole('region',{name:name+' item details',exact:true});
  await item.getByRole('heading',{name:name+' item details',exact:true}).waitFor({timeout:30000});return item;
 };
 const mage=await open('mageblood','Mageblood'),legacies=mage.locator('[data-current-named-belt-variants="base_legacies"]');
 await legacies.waitFor({timeout:30000});a.equal(await legacies.getAttribute('open'),null);
 await legacies.locator('summary').press('Enter');const example=legacies.locator('[data-mageblood-duplicate-example]');
 a.match(await example.innerText(),/one Ruby effect.*every active Legacy.*Granite.*25–50%/);
 a.equal(await mage.locator('a[href="https://vaal.tools/uniques/mageblood/"]').count(),1);
 a.equal(await example.locator('a[href="https://vaal.tools/mechanics/mage_s_legacy/"]').count(),1);
 a.equal(await legacies.locator('dt').count(),14);
 const hunt=await open('headhunter','Headhunter'),before=hunt.locator('[data-headhunter-earlier-duration]');
 await before.waitFor({timeout:30000});a.equal(await before.getAttribute('open'),null);await before.locator('summary').press('Enter');
 a.match(await before.innerText(),/0\.2\.1.*20 to 60 seconds.*Existing copies changed automatically/);
 a.match(await before.locator('a').getAttribute('href'),/3787044/);
 a.equal(await hunt.locator('[data-current-unique-patch]').count(),1);
 const calamity=await open('the-coming-calamity','The Coming Calamity'),forge=calamity.locator('[data-named-armour-forge-outcomes]');
 await forge.waitFor({timeout:30000});a.equal(await forge.getAttribute('open'),null);await forge.locator('summary').press('Enter');
 a.equal(await forge.locator('ol li').count(),1);
 a.match(await forge.locator('li').innerText(),/\+60–80 to maximum Life/);
 a.equal(await forge.locator('li a').getAttribute('href'),'https://vaal.tools/items/body_armour_runemastered_heroic_armour/');
 const sacr=await open('sacrosanctum','Sacrosanctum'),sacrForge=sacr.locator('[data-named-armour-forge-outcomes]');
 await sacrForge.waitFor({timeout:30000});a.equal(await sacrForge.getAttribute('open'),null);
 a.doesNotMatch(await sacr.innerText(),/\+20–30 to Spirit/);
 await sacrForge.locator('summary').press('Enter');
 a.match(await sacrForge.innerText(),/separate Runemastered outcomes.*not modifiers/s);
 a.match(await sacrForge.locator('li').innerText(),/\+20–30 to Spirit/);
 a.equal(await sacrForge.locator('li a').getAttribute('href'),'https://vaal.tools/items/body_armour_runemastered_corvus_mantle/');
 const byr=await open('byrnabas','Byrnabas'),cadence=byr.locator('[data-byrnabas-storm-cadence]');
 await cadence.waitFor({timeout:30000});
 a.match(await cadence.innerText(),/every 6 seconds.*chases and slows.*lasts 6 seconds.*0\.2 seconds.*2\.5 m.*Cold or Lightning/);
 a.match(await byr.locator('[data-byrnabas-charm-slots]').innerText(),/Charm Slots: 1–2/);
 a.match(await byr.locator('[data-byrnabas-charm-slots] a').getAttribute('href'),/vaal\.tools\/uniques\/byrnabas/);
 const moon=await open('shattered-moon','Shattered Moon'),payoff=moon.locator('[data-bloodmoon-crystals-payoff]');
 await payoff.waitFor({timeout:30000});a.match(await payoff.innerText(),/four fragments.*1\.5 seconds.*1 m radius.*level 11.*unscalable Physical.*8\.1%.*remaining Bleed.*20 fragments.*can’t inflict Bleeding/);
 a.match(await payoff.locator('a').getAttribute('href'),/poe2db\.tw\/us\/Bloodmoon_Crystals/);
 const brass=await open('the-brass-dome','The Brass Dome'),brassForge=brass.locator('[data-named-armour-forge-outcomes]');
 await brassForge.waitFor({timeout:30000});a.equal(await brassForge.getAttribute('open'),null);
 a.match(await brassForge.locator('summary').innerText(),/^Runeforged/);
 await brassForge.locator('summary').press('Enter');
 a.match(await brassForge.locator('li').innerText(),/keeps the Armour-sharing built-in/);
 a.equal(await brassForge.locator('li a').getAttribute('href'),'https://vaal.tools/items/body_armour_runeforged_champion_cuirass/');
 a.equal(await brass.getByText(/Grants .* of this item's Armour to Allies in your Presence/).count(),1);
 const murk=await open('murkshaft','Murkshaft'),toad=murk.locator('[data-murkshaft-toad-payoff]');
 await toad.waitFor({timeout:30000});a.match(await toad.innerText(),/2\.5 m.*not based on your weapon.*always Poisons/);
 a.equal(await murk.locator('[data-current-item-reference] dd').textContent(),'Triggered effect · 25% chance to trigger when you kill an enemy.');
 a.equal(await murk.locator('[data-item-weapon-granted]').count(),0);
 const pol=await open('polcirkeln','Polcirkeln'),shatter=pol.locator('[data-polcirkeln-shatter]');
 await shatter.waitFor({timeout:30000});a.match(await shatter.innerText(),/Chilled by your hit.*even if it never froze.*destroys the corpse.*corpse skills/);
 for(const [id,name,tag,pattern] of [
  ['powertread','Powertread','data-named-power-leylines',/stand on a leyline until it dissipates to gain one Power Charge.*6 seconds/],
  ['ashcaller','Ashcaller','data-ashcaller-spirit-payoff',/Ancestral Flame.*Fire damage cone.*Covers enemies in Ash.*maximum Fire Infusions/],
  ['the-infinite-pursuit','The Infinite Pursuit','data-named-bonespear-field',/enemies touch the spears.*explode.*Maiming and Impaling/],
 ]){
  const item=await open(id,name),next=item.locator('['+tag+']');await next.waitFor({timeout:30000});
  a.match(await next.innerText(),pattern);a.equal(await next.locator('a').count(),2);
 }
 console.log('PASS',engine,'exact named belt example/history, separate forged armours, distinct weapon, ring and armour conditions');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
