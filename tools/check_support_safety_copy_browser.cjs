const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]: browserType}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const notes={
  "p100-sup-sys1-electromagnetism": "Don’t count on a Rift from a lone Shocked or Electrocuted target. The linked hit needs at least three affected enemies nearby that aren’t already in a Rift.",
  "p100-sup-4-practised-combo": "Put this on the Strike you actually land to build Combo. You’re rolling for extra Combo on hits from that Strike, not on every hit in your build.",
  "p100-sup-12-crazed-minions": "Only minions from the supported skill hit harder, and only shortly after they revive. The support no longer raises the skill’s cost above its base multiplier.",
  "p100-sup-12-feeding-frenzy-ii": "Minions from the supported skill hit harder, but they also take more damage. This doesn’t buff minions from your other skills.",
  "p100-p1-inferno": "Look for Inferno if your old guide says Eternal Flame III. A Critical Hit from the linked skill can refresh an Ignite, but it isn’t guaranteed.",
  "p100-support-review-adhesive-grenades-ii": "Let grenades from the linked skill sit still if you want the damage bonus. The patch notes count time spent stationary, not the whole fuse.",
  "p100-support-review-ailith-s-chimes": "Spend Combo with the supported skill to get a Power Charge. Don’t count Combo spent by other skills or assume you get a charge for each point spent.",
  "p100-support-review-amanamu-s-tithe": "This isn’t an early leveling socket: it needs level 65. Cull with the supported skill to get the Abyssal buff. You only get one modifier from this effect.",
  "p100-support-review-measured-ammo-conservation": "Bolts from the supported Crossbow Attack can save ammo, but that skill reloads slower when you do reload. Look for this name instead of Ammo Conservation III.",
  "p100-support-review-expanse": "Bigger area comes with a cooldown on the linked skill. If that skill also has another support from the Increased Area of Effect family, pick one.",
  "p100-support-review-fist-of-war-iii": "The shorter wait is for Ancestral Boosts on the supported attack. Treat the interval as the fastest they can happen, not a boost on every swing.",
  "p100-support-review-fortress-ii": "The old area penalty is gone, but the linked skill still deals less damage with Hits. Don’t read this as a bigger area or as the hit penalty going away.",
  "p100-support-review-frenzied-riposte": "Apply Parried another way, then hit with the supported skill to spend it for a Frenzy Charge. This support won’t set up the Parried debuff for you.",
  "p100-support-review-perfection": "Build stacks by getting the timing right on the linked skill. Missing the timing wipes your stacks, so don’t count on keeping the damage bonus between attempts.",
  "p100-support-review-chain-i": "The linked skill gets one extra chain. Chain I doesn’t lower the first hit; its hit penalty only starts after it chains.",
  "p100-support-review-chain-ii": "The linked skill gets two extra chains. The first hit avoids Chain II’s penalty, but that penalty is larger than Tier III’s once the hit chains.",
  "p100-support-review-chain-iii": "Tier III gives the same two extra chains as Tier II with a smaller hit penalty after chaining. Neither tier applies that penalty to the first hit.",
  "p100-support-review-poison-spores": "Enemies have to take Poison damage to build up a Pustule. The one-second cooldown is on the Pustule explosion, not your Poison skill."
};
const proof=[
 ['p100-sup-sys1-electromagnetism',/at least 3 Shocked or Electrocuted enemies/],
 ['p100-sup-12-feeding-frenzy-ii',null],
 ['p100-support-review-ailith-s-chimes',/does not quantify charges per Combo spent/],
 ['p100-support-review-expanse',/8-second cooldown/],
 ['p100-support-review-chain-i',/30% less Hit Damage after chaining/],
 ['p100-support-review-chain-ii',/50% less Hit Damage after chaining/],
 ['p100-support-review-chain-iii',/40% less Hit Damage after chaining/],
 ['p100-support-review-poison-spores',/Up to 1 Pustule/],
];
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [390,1440]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   try{
    await p.route('**/*',r=>r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
    for(const [id,metric] of proof){
     await p.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
     const row=p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
     const msg=row.locator('.e-delta');
     await msg.waitFor({timeout:15000});assert.equal(await msg.textContent(),notes[id],id);
     if(metric){
      const d=row.locator('details[data-client-build="1.0.0.2"]');
      await d.locator('summary').click();
      await d.locator('[data-client-content] p').first().waitFor();
      assert.match(await d.innerText(),metric);
     }else assert.ok((await row.innerText()).includes('Both modifiers apply to minions created by the supported skill.'));
    }
    // Exact current interaction, while the launch source and partial historical numbers stay intact.
    await p.goto(base+'#p100-sup-new-solerai-s-spite',{waitUntil:'domcontentloaded'});
    const solerai=p.locator('.page-view.active .entry-row.open[data-eid="p100-sup-new-solerai-s-spite"]');
    const soleraiMain=solerai.locator('.e-delta');
    await soleraiMain.waitFor({timeout:15000});
    assert.equal(await soleraiMain.textContent(),"Start with an already Ignited enemy. Your linked spell cannot Ignite; its hit consumes that Ignite to create Solerai’s Sun, which follows enemies and spreads it.");
    assert.match(await solerai.locator('.entry-main').textContent(),/Name checked · stats pending/);
    const soleraiDetail=solerai.locator('.entry-detail');
    const current=await soleraiDetail.textContent();
    assert.match(current,/Current 1[.]0[.]1 game data/);
    assert.match(current,/spells you cast yourself that hit/);
    assert.match(current,/cannot Ignite; hitting an Ignited enemy consumes that Ignite/);
    assert.match(current,/Sun, which follows enemies and spreads the consumed Ignite/);
    assert.match(current,/cannot support skills that already consume Ignite or skills used by Minions/);
    for(const href of ['https://vaal.tools/gems/solerai_s_spite/','https://poe2db.tw/us/Solerais_Spite','https://poe2db.tw/us/Version_1.0.0#:~:text=New%20Lineage%20Support%3A%20Solerai%27s%20Spite']) {
     assert.equal(await soleraiDetail.locator('.entity-refs a[href="'+href+'"]').count(),1,href);
    }
    const historical=soleraiDetail.getByText('From the 1.0 game files',{exact:true});
    await historical.click();
    const historicalDrawer=soleraiDetail.locator('details[data-reviewed-properties][open]');
    await historicalDrawer.waitFor();
    assert.equal(await historicalDrawer.count(),1);
    assert.equal(await historicalDrawer.locator(':scope > summary').innerText(),'From the 1.0 game files');
    const prior=await historicalDrawer.innerText();
    assert.match(prior,/Minimum level(?:\s|—)*65/);
    assert.match(prior,/Cannot Support Skills which already Consume Ignite, or Skills used by Minions[.]/);
    assert.match(prior,/Solerai's Sun · Base cooldown/);
    assert.match(prior,/Solerai's Sun · Stored uses/);
    const orb=solerai.locator('details[data-client-build="1.0.0.2"]');
    await orb.locator('summary').click();
    await orb.locator('[data-client-content] p').first().waitFor();
    assert.match(await orb.innerText(),/Orb lasts 5 seconds.*base Ignite radius is 3 metres/);
    await p.goto(base+'#page=search-roadmap');
    const q=p.locator('#page-search-roadmap.active #search-global');
    await q.fill('Frenzied Riposte');
    const target=p.locator('#page-search-roadmap.active .entry-row[data-eid="p100-support-review-frenzied-riposte"] .e-delta');
    await target.waitFor();
    assert.equal(await target.textContent(),notes['p100-support-review-frenzied-riposte']);
    console.log('PASS',engine,width,'source-backed scoped Support copy, existing version drawers, and Global Search');
   }finally{await p.close();}
  }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
