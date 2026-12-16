const assert=require('node:assert/strict'),eng=process.env.GUIDE_BROWSER||'chromium';
const browser=require(process.env.PLAYWRIGHT_MODULE||'playwright')[eng],base=new URL('/',process.argv[2]).href;
const cases={
 'keelhaul':['Keelhaul',['Life and Mana Flasks each gain 1–2 charges per second','50% reduced Recovery Rate','triggers the Geyser skill'],['0.25']],
 'olroth-s-resolve':["Olroth's Resolve",['50% of your current Runic Ward','200% of the Ward lost for 10 seconds','former Runic Ward regeneration'],['2.5–5%', 'old mechanic']],
 'redblade-banner':['Redblade Banner',['20–30% increased Block Chance','at least 20 Power','8 seconds','Shield attacks','cannot refresh'],['10–15%']],
 'fairgraves-curse':["Fairgraves' Curse",['200–300% increased Flammability Magnitude','75–100% increased Ignite Magnitude','not chances'],['30–50%','10–20%']],
 'the-biting-gale':['The Biting Gale',['Renamed from Kingsguard','70–100% increased Armour','+60–80 Maximum Life','+10–15% to all Elemental Resistances','while you have an Endurance Charge','lose 1 Endurance Charge'],[]],
 'vow-of-noama':['Vow of Noama',['Renamed from The Dancing Mirage','Dancing Mirages skill','10 Tailwind stacks','Existing copies are unaffected'],[]],
 'molten-tenet':['Molten Tenet',['Renamed from Infernoclasp','+10–20 Strength','+25–50% Fire Resistance','25–50% of Armour','recoup 10% of prevented Fire Damage','Existing copies are unaffected'],[]],
 'thunderstep':['Thunderstep',['80–100% increased Evasion Rating','15–25% increased Movement Speed','+10–15 Dexterity','+30–50% Lightning Resistance','on landing','own damage','Existing copies are unaffected'],[]],
};
(async()=>{
 const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [390,1440]){
   for(const [slug,[name,values,old]] of Object.entries(cases)){
    const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(45000);
    await p.route('**/*',r=>r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
    const id='unique:'+slug+':regular';const seen=[];
    p.on('response',r=>{if(r.status()===200&&r.url().includes('/data/item-catalogue/'))seen.push(r)});
    let url=base+'#item='+encodeURIComponent(id);
    await p.goto(url,{waitUntil:'commit'});
    const panel=p.getByRole('region',{name:name+' item details',exact:true});
    const body=panel.locator('[aria-live="polite"]');
    const line=body.locator('dt').filter({hasText:/^Documented change$/}).locator('xpath=following-sibling::dd[1]');
    await line.waitFor();
    assert.equal(p.url(),url);
    assert.equal(await line.count(),1);
    if(slug==='thunderstep'){
     const policy=body.locator('dt').filter({hasText:/^Existing copies and Divine Orbs$/}).locator('xpath=following-sibling::dd[1]');
     assert.equal(await policy.count(),1);
     const rollout=await body.locator('[data-official-launch-availability="11223"]').count();
     assert.match(await policy.innerText(),rollout?
      /^Existing copies are unaffected by this rework[.] Thunderous Impact requires a new copy[.]/:
      /^Existing copies are unaffected by this rework[.] Look for a new copy if you want Thunderous Impact[.]/);
     if(rollout){
      const launchAvailability=await body.evaluate(node=>[...node.querySelectorAll('dt')]
       .find(term=>term.textContent==='Availability in the patch notes')?.nextElementSibling?.textContent);
      assert.match(launchAvailability,/^The 1[.]0 launch notes listed Thunderstep as obtainable again, without naming a drop source[.]/);
      assert.doesNotMatch(await body.innerText(),/GGG says Thunderstep can be obtained again|Look for a new copy if you want Thunderous Impact/);
     }
     assert.doesNotMatch(await body.innerText(),/existing copies can be updated to the new values with a Divine Orb/i);
    }
    const launch=body.locator('[data-item-launch-fix]');
    assert.equal(await launch.count(),slug==='fairgraves-curse'?1:0);
    if(slug==='fairgraves-curse'){
     assert.match(await launch.innerText(),/Spectral Fire from this bow can no longer Ignite/);
     assert.equal(await launch.getByRole('link',{name:'1.0.0 Hotfix 4 ↗'}).getAttribute('href'),'https://pathofexile2.com/community/post/2895');
    }
    let t=await line.innerText();for(const needle of values)assert.ok(t.includes(needle),name+' '+needle);
    assert.equal(await body.locator('[data-item-base-observation]').count(),0);
    const envelopes=(await Promise.all(seen.map(x=>x.json().catch(()=>null)))).filter(x=>x?.id===id);
    assert.equal(envelopes.length,1);const record=envelopes[0];
    assert.equal(record.record.variant,'regular');
    const cite=record.sources[record.record.change_source].url;
    const u=new URL(cite);assert.equal(u.origin,'https://pathofexile2.com');assert.ok(['/community/post/683','/community/post/683/comment/1831'].includes(u.pathname));assert.ok(u.hash.includes(':~:text='),cite);
    assert.ok(await body.locator('a').evaluateAll(xs=>xs.map(a=>a.href)).then(x=>x.includes(cite)));
    if(old.length){
     const h=body.locator('details[data-item-before-comparison]');
     assert.equal(await h.getAttribute('open'),null);
     await h.locator('summary').press('Enter');
     assert.ok(await h.getAttribute('open')!==null);
     t=await h.innerText(); for (const needle of old)assert.ok(t.includes(needle),name+' archive '+needle);
     assert.ok(!t.includes(values[0]),'current text leaked into historical drawer');
    }
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await p.close();
   }
   console.log('PASS',eng,width,'eight exact Unique cards, official source links, four intact folded comparisons, copy/scope qualifiers');
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
