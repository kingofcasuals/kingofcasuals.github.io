'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const {[e]:engine}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href,width=Number(process.argv[3])||390;
const {rows}=require('../docs/poe2/data/item-current-accessory-base13.json');
const ids=['unique:flesh-crucible:regular','unique:megalomaniac:regular','unique:split-personality:regular','unique:the-adorned:regular'];
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const id of ids){
   const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   try{
    await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    const flesh=id==='unique:flesh-crucible:regular';
    await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    const panel=page.locator('[role=region][id^="item-panel-"]'),section=panel.locator('[data-current-accessory-base]');
    await section.waitFor({timeout:24000});
    for(const [label,value,source] of rows[id].observations){
     if(flesh&&label==='Possible Keystone examples'){
      // The original three named examples and exact citation are retained by the complete list.
      const pool=section.locator('details[data-flesh-crucible-keystones]');
      assert.equal(await pool.count(),1);assert.equal(await pool.getAttribute('open'),null);
      const summary=pool.locator('summary');await summary.scrollIntoViewIfNeeded();assert.equal(await summary.innerText(),'38 possible Keystones');
      assert.equal(await pool.locator('li').first().isVisible(),false);
      await summary.press('Enter');
      assert.equal(await pool.evaluate(el=>el.open&&document.activeElement===el.querySelector('summary')),true);
      assert.equal(await pool.locator('li').first().isVisible(),true);
      const exact=["Resolute Technique", "Giant's Blood", "Unwavering Stance", "Avatar of Fire", "Blood Magic", "Zealot's Oath", "Ancestral Bond", "Pain Attunement", "Chaos Inoculation", "Eldritch Battery", "Mind Over Matter", "Whispers of Doom", "Necromantic Talisman", "Conduit", "Resonance", "Eternal Youth", "Primal Hunger", "Heartstopper", "Oasis", "Vaal Pact", "Iron Reflexes", "Glancing Blows", "Elemental Equilibrium", "Bulwark", "Crimson Assault", "Trusted Kinship", "Hollow Palm Technique", "Blackflame Covenant", "Ritual Cadence", "Scarred Faith", "Lord of the Wilds", "Wildsurge Incantation", "Indomitable Will", "Embrace the Night", "Withering Disintegration", "Arcane Archery", "Trarthan Ingenuity", "Emergency Aid"];
      const actual=await pool.locator('li').allTextContents();assert.deepEqual(actual,exact);
      for(const example of ['Ancestral Bond','Chaos Inoculation','Mind Over Matter'])assert.ok(actual.includes(example));
      assert.equal(await pool.locator('p').first().innerText(),'One random Keystone per copy.');
      assert.deepEqual(await pool.locator('a').evaluateAll(es=>es.map(a=>a.getAttribute('href'))),[
       rows[id].currentSource,rows[id].corroboration,source
      ]);
      for(const w of [...new Set([width,320,390])]){
       await page.setViewportSize({width:w,height:850});
       assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
       assert.equal(await pool.evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1;}),true);
      }
      await page.setViewportSize({width,height:850});
      await summary.press('Enter');assert.equal(await pool.getAttribute('open'),null);
      assert.equal(await summary.evaluate(el=>document.activeElement===el),true);
      continue;
     }
     const entry=section.getByText(label,{exact:true});assert.equal(await entry.count(),1);
     const detail=entry.locator('xpath=following-sibling::dd[1]');
     assert.ok((await detail.textContent()).includes(value));
     assert.equal(await detail.locator('a').getAttribute('href'),source);
    }
    const text=await panel.textContent();
    assert.doesNotMatch(text,/Required level\s*20|Equip requirements:\s*level 20/i);
    if(flesh){
     assert.match(text,/10–20% less/);assert.match(text,/random Keystone Passive Skill/);
     assert.match(text,/Spirit, Movement Speed, damage, Armour\/Evasion\/Energy Shield, maximum Mana, or maximum Life/);
     assert.equal(await panel.locator('[data-reviewed-properties]').getByText('Jewel limit',{exact:true}).locator('xpath=following-sibling::dd[1]').textContent(),'1');
     assert.match(await panel.locator('[data-reviewed-properties]').getByText('Corrupted',{exact:true}).locator('xpath=following-sibling::dd[1]').evaluate(el=>el.firstChild.textContent),/^Yes/);
     // Separately exercise a normal catalogue query and its single native Back.
     await page.goto(base+'#items',{waitUntil:'commit'});
     const search=page.locator('#search-global'),opener=page.locator('button[data-item-id="unique:flesh-crucible:regular"]');
     await search.waitFor();await search.fill('Flesh Crucible');
     await page.waitForFunction(()=>{const b=document.querySelector('button[data-item-id="unique:flesh-crucible:regular"]');return document.getElementById('search-global')?.value==='Flesh Crucible'&&lookupSearchState().itemCatalogueQuery==='Flesh Crucible'&&b?.getAttribute('aria-expanded')==='false';});
     await opener.waitFor();await opener.press('Enter');
     const freshPool=page.locator('[id="item-panel-unique:flesh-crucible:regular"] details[data-flesh-crucible-keystones]');
     await freshPool.waitFor();assert.equal(await freshPool.getAttribute('open'),null);
     await freshPool.locator('summary').press('Enter');assert.equal(await freshPool.evaluate(el=>el.open),true);
     await page.goBack();
     await page.waitForFunction(()=>{const b=document.querySelector('button[data-item-id="unique:flesh-crucible:regular"]');if(!b)return false;const r=b.getBoundingClientRect();return document.getElementById('search-global')?.value==='Flesh Crucible'&&b.getAttribute('aria-expanded')==='false'&&document.activeElement===b&&r.top>=0&&r.bottom<=innerHeight&&(b===document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)||b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)));});
    }else assert.equal(await panel.locator('[data-flesh-crucible-keystones]').count(),0);
    if(id.includes('megalo')){assert.match(text,/2 or 3 random Notable/);assert.match(text,/Kosis/);}
    if(id.includes('split')){assert.match(text,/Mercenary, Ranger, Shadow, Sorceress, Templar, or Warrior/);assert.doesNotMatch(text,/Possible Keystone examples/);}
    if(id.includes('adorned')){assert.match(text,/13–127%/);assert.match(text,/3–29%/);assert.doesNotMatch(text,/Identified on drop/);}
    console.log('PASS',e,width,id);
   }finally{await page.close();}
  }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
