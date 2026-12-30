const assert=require('node:assert/strict'), engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]: browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[{"id":"p100-checked-eye-of-winter","entity":"Eye of Winter","source":"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Eye%20of%20Winter%3A%20Now%20deals","plain":"Give yourself more room to cast Eye of Winter. The first shard hit on each enemy still gets a bonus once per cast, but don’t judge the new version by the old shard count or up-front hit.","delta":"Cooldown removed; level 13 damage 16–24 → 9–13; level 20 40–59 → 22–32","action":"patch","proof":"Cooldown removed"},{"id":"p100-sk-new-bloodied-blade","entity":"Bloodied Blade","source":"https://poe2db.tw/us/Version_1.0.0","plain":"Trying Bloodied Blade with two weapons? Check the main hand for the extra hit, and judge the separate explosion on its own.","delta":"Introduced in 1.0.0","action":"numeric","proof":"Primary channelled attack Mana field"},{"id":"p100-sk-new-weaver-s-trap","entity":"Weaver's Trap","source":"https://poe2db.tw/us/Version_1.0.0","plain":"Check the base cost again after you swap a skill into Weaver’s Trap. That cost depends on the skills you socket, so don’t budget around one fixed number.","delta":"Introduced in 1.0.0","action":"numeric","proof":"Socketed skill base cost"},{"id":"p100-rev1210-bone-offering","entity":"Bone Offering","source":"https://pathofexile2.com/community/post/683#updated-patch-notes","plain":"If your shielded minions are taking big hits, check Bone Offering. The shield absorbs the first hit above its threshold, and the damage reduction can linger after the shield is gone.","delta":"Explosion inflicts 3 Impales; shield threshold 25% → 5% of minion maximum Life","action":"patch","proof":"Explosion inflicts 3 Impales"},{"id":"p100-sup-new-dismember-i","entity":"Dismember I","source":"https://poe2db.tw/us/Version_1.0.0","plain":"Use this on the skill that actually Dismembers the target if you want Flesh Chunks. It’s a different trigger from activating a Wind Blade with Tier II.","delta":"Introduced in 1.0.0","action":"numeric","proof":"Flesh Chunks"},{"id":"p100-sup-new-dismember-ii","entity":"Dismember II","source":"https://poe2db.tw/us/Version_1.0.0","plain":"Use this where the linked skill creates Wind Blades you’ll activate. Tier II can trigger Flesh Chunks on Wind Blade activation, not on Dismember.","delta":"Introduced in 1.0.0","action":"numeric","proof":"Wind Blade trigger"},{"id":"p100-rev1210-sin-s-lament","entity":"Sin's Lament","source":"https://pathofexile2.com/community/post/683#updated-patch-notes","plain":"Freeze something first and hit it with the supported projectile to get the Fork. The added Cold damage is after it forks, not on that first hit.","delta":"New Lineage Support named; properties pending","action":"numeric","proof":"Added Cold Damage after Fork"},{"id":"p100-sup-new-ngamahu-s-fire","entity":"Ngamahu's Fire","source":"https://poe2db.tw/us/Version_1.0.0","plain":"Save this socket for a Fire Spell you want to Ancestrally Boost. Make sure you have an Endurance Charge to spend when you use it.","delta":"Introduced in 1.0.0","action":"numeric","proof":"Charge cost"},{"id":"p100-uni-3-bloodbarrier","entity":"Bloodbarrier","source":"https://poe2db.tw/us/Version_1.0.0","plain":"Already have Bloodbarrier? Your copy gets the new Corrupted Blood effect when you Block. Get the reworked version if you also want the separate Physical hit when you apply Parried to an enemy with Corrupted Blood.","delta":"On block: Corrupted Blood equal to 200% max life","action":"unique","proof":null},{"id":"p100-gear-unique-everlasting-gaze","entity":"Everlasting Gaze","source":"https://poe2db.tw/us/Version_1.0.0","plain":"Look for Blessing of Lunaris before you buy. It spends Energy Shield for a Cold damage buff, and hitting with a Cold Skill calls down moonbeams. An old copy won’t gain the skill.","delta":"4–6 life regen/sec; Zealot's Oath; Blessing of Lunaris","action":"unique","proof":null}];
(async()=>{
 const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [390,1440]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   p.setDefaultTimeout(18000);
   await p.route('**/*',r=>r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
   for(const [i,r] of cases.entries()){
    if(i===0)await p.goto(base+'#'+r.id,{waitUntil:'domcontentloaded'});
    else await p.evaluate(id=>{ location.hash=id; },r.id);
    const row=p.locator('.page-view.active .entry-row.open[data-eid="'+r.id+'"]');
    await row.waitFor();
    // Mounted open rows can still be skipped by content-visibility:auto.
    await row.scrollIntoViewIfNeeded();
    await p.waitForFunction(function practicalRendered({id,expected,plain,unique}){
     const row=document.querySelector('.page-view.active .entry-row.open[data-eid="'+id+'"]');
     const delta=row?.querySelector('.e-delta'),rect=delta?.getBoundingClientRect();
     if(!rect||rect.width<=0||rect.height<=0||delta.innerText!==expected)return false;
     if(!unique)return true;
     return [...row.querySelectorAll('.plain-take')].some(n=>{
      const r=n.getBoundingClientRect(),text=n.innerText;
      return r.width>0&&r.height>0&&/^What it means:/.test(text)&&text.replace(/\s+/g,' ').trim().includes(plain);
     });
    },
     {id:r.id,expected:r.action==='unique'?r.delta:r.plain,plain:r.plain,unique:r.action==='unique'});
    if(r.action==='unique'){
     const detail=row.locator('.plain-take').filter({hasText:r.plain});
     await detail.waitFor();
     assert.match(await detail.innerText(),/^What it means:/);
     assert.equal(await row.locator('.e-delta').innerText(),r.delta);
    }else{
     assert.equal(await row.locator('.e-delta').innerText(),r.plain);
    }
    assert.ok((await row.locator('a').evaluateAll(a=>a.map(x=>x.href))).includes(r.source),r.id+' source link');
    if(r.action==='numeric'){
     const d=row.locator('details[data-client-build="1.0.0.2"]');
     const trigger=await row.getByRole('button',{name:'Details for '+r.entity,exact:true}).elementHandle();
     await p.waitForFunction(el=>document.activeElement===el&&el.getAttribute('aria-expanded')==='true',trigger);
     await d.locator('summary').press('Enter');
     if(r.id==='p100-sk-new-bloodied-blade'){
      const table=d.getByRole('table',{name:/Bloodied Blade: Primary channelled attack Mana field/});
      await table.waitFor();
      assert.equal(await table.locator('tbody tr').count(),20);
      assert.match(await table.locator('tbody tr').last().innerText(),/20\s+62/);
     }else{
      await d.getByText(r.proof+':',{exact:true}).waitFor();
     }
     if(r.id==='p100-rev1210-sin-s-lament')assert.match(await d.innerText(),/40–60/);
    }
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
   const search=p.locator('#page-search-roadmap.active #search-global');
   await search.fill('Dismember II');
   const hit=p.locator('#page-search-roadmap.active .entry-row[data-eid="p100-sup-new-dismember-ii"]');
   await hit.waitFor();
   assert.equal(await hit.locator('.e-delta').textContent(),cases.find(c=>c.id==='p100-sup-new-dismember-ii').plain);
   await p.goto(base+'#item='+encodeURIComponent('base:dyad-crossbow:regular'),{waitUntil:'domcontentloaded'});
   const item=p.getByRole('region',{name:'Dyad Crossbow item details',exact:true});
   await item.getByText('Rain Skills fire one additional projectile.',{exact:false}).waitFor();
   await item.getByText('Existing copies do not gain this new implicit.',{exact:false}).waitFor();
   assert.ok((await item.getByRole('link',{name:'Read official source ↗'}).evaluateAll(a=>a.map(x=>x.href))).some(u=>u.startsWith('https://pathofexile2.com/community/post/683/comment/1831#:~:text=The%20Implicit%20Modifier%20on%20Dyad%20Crossbow')));
   await p.goto(base+'#item='+encodeURIComponent('base:dyad-crossbow:runeforged'),{waitUntil:'domcontentloaded'});
   const forged=p.getByRole('region',{name:'Runeforged Dyad Crossbow item details',exact:true});
   // FourCrossbowVerisium5a directly references Mods[1963] in Steam build 27351993.
   // This independent client observation carries no regular-copy policy.
   const observed=forged.locator('[data-reviewed-properties]');
   await observed.getByText(/From the 1.0 game files/).waitFor();
   assert.equal(await observed.getByText('Implicit',{exact:true}).locator('+ dd').innerText(),'Rain Skills fire an additional Projectile');
   assert.equal(await observed.locator('a').count(),0);
   assert.doesNotMatch(await forged.innerText(),/Rain Skills fire one additional projectile|Existing copies do not gain this new implicit/);
   await p.close();
   console.log('PASS',engine,width,cases.length,'all three categories; exact sources and original client data; Search; regular vs Runeforged Dyad');
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
