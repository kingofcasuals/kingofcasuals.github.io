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
    const art='https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/ThunderousSilence.webp';
    const artRequests=[];
    await p.route('**/*',r=>{
     if(slug==='thunderstep'&&r.request().url()===art&&r.request().resourceType()==='image'){
      artRequests.push(r.request().headers().referer);
      return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="212" height="212"><rect width="212" height="212"/></svg>'});
     }
     return r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort();
    });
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
     const exact=body.locator('[data-thunderstep-base-evasion101="unique:thunderstep:regular"]');
     await exact.waitFor();
     assert.equal(await exact.count(),1);assert.equal(await exact.getAttribute('data-unique-id'),'106');
     assert.equal(await exact.getAttribute('data-base-id'),'2497');
     assert.match(await exact.innerText(),/^Base Evasion before quality and modifiers: 102\./);
     assert.deepEqual(await exact.locator('a').evaluateAll(es=>es.map(a=>a.href)),['https://vaal.tools/uniques/thunderstep/','https://www.poe2way.com/db/unique/thunderstep/en']);
     assert.doesNotMatch(await exact.innerText(),/184|204|186|220|245|Runic Ward|Required level|Skill: Level/);
     const observed=body.locator('[data-current-armour-variant="regular-current-observation"]');
     assert.match(await observed.innerText(),/1\.0\.0b · Studded Boots/);
     assert.equal(await observed.getByText('Required level',{exact:true}).locator('+ dd').innerText(),'28');
     assert.equal(await observed.getByText('Dexterity required',{exact:true}).locator('+ dd').innerText(),'39');
     assert.match(await observed.locator('[data-thunderous-impact-preview]').innerText(),/2\.2 m impact radius[\s\S]*8 seconds/);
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
    if(slug==='thunderstep'){
     async function closedArt(itemID,selector){
      const toggle=p.locator('[data-item-id='+JSON.stringify(itemID)+']');assert.equal(await toggle.count(),1);
      if(await toggle.getAttribute('aria-expanded')==='true')await toggle.press('Enter');
      await p.locator('[data-item-id='+JSON.stringify(itemID)+'][aria-expanded="false"]').waitFor();
      const slot=p.locator(selector.replace(/ img$/,''));assert.equal(await slot.count(),1);await slot.scrollIntoViewIfNeeded();
      const img=slot.locator('img');await img.waitFor({state:'visible'});await img.scrollIntoViewIfNeeded();
      const proof={selector,toggleSelector:'[data-item-id='+JSON.stringify(itemID)+']',url:art,w:212,h:212};
      const deadline=performance.now()+10000;
      let ready,failed=false;
      async function withinDeadline(promise,phase){
       let timer;
       const remaining=deadline-performance.now();
       const timeout=()=>Error('Exact Thunderstep artwork exceeded 10000ms: '+phase);
       if(remaining<=0){Promise.resolve(promise).catch(()=>{});throw timeout();}
       try{
        const value=await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(timeout()),remaining);})]);
        if(performance.now()>deadline)throw timeout();
        return value;
       }finally{clearTimeout(timer);}
      }
      try{
       ready=await p.waitForFunction(({selector,toggleSelector,url,w,h})=>{
        const im=document.querySelector(selector),absolute=new URL(url,document.baseURI).href;
        return document.querySelector(toggleSelector)?.getAttribute('aria-expanded')==='false'&&im?.isConnected&&im.getAttribute('src')===url&&im.currentSrc===absolute&&im.complete&&im.naturalWidth===w&&im.naturalHeight===h?im:false;
       },proof,{timeout:Math.max(1,deadline-performance.now())});
       await withinDeadline(ready.evaluate(async (im,{selector,toggleSelector,url,w,h})=>{
        const absolute=new URL(url,document.baseURI).href;
        const same=i=>document.querySelector(toggleSelector)?.getAttribute('aria-expanded')==='false'&&i?.isConnected&&document.querySelector(selector)===i&&i.getAttribute('src')===url&&i.currentSrc===absolute&&i.complete&&i.naturalWidth===w&&i.naturalHeight===h;
        const state=i=>({closed:document.querySelector(toggleSelector)?.getAttribute('aria-expanded')==='false',sameNode:document.querySelector(selector)===i,connected:i?.isConnected,src:i?.getAttribute('src'),currentSrc:i?.currentSrc,complete:i?.complete,w:i?.naturalWidth,h:i?.naturalHeight,loading:i?.loading,visibility:document.visibilityState,hash:location.hash});
        if(!same(im))throw Error('Exact Thunderstep artwork changed before frame: '+JSON.stringify(state(im)));
        await new Promise(requestAnimationFrame);
        if(!same(im))throw Error('Exact Thunderstep artwork changed after frame: '+JSON.stringify(state(im)));
        const before=state(im);
        try{await im.decode();}
        catch(error){
         throw Error('Exact Thunderstep native decode rejected: '+JSON.stringify({name:error.name,message:error.message,before,after:state(im)}));
        }
        if(!same(im))throw Error('Exact Thunderstep artwork changed during decode: '+JSON.stringify({before,after:state(im)}));
       },proof),'same-node frame/decode');
      }catch(error){
       failed=true;
       console.error('Thunderstep art readiness/decode',eng,width,proof,error.message);
       throw error;
      }finally{
       if(ready){
        try{await withinDeadline(ready.dispose(),'handle disposal');}
        catch(error){if(!failed)throw error;console.error('Thunderstep art handle cleanup',eng,width,proof,error.message);}
       }
      }
      assert.equal(await img.getAttribute('src'),art);assert.equal(await img.getAttribute('referrerpolicy'),'no-referrer');
      assert.equal(await toggle.getAttribute('aria-expanded'),'false');assert.equal(await img.count(),1);
     }
     await closedArt(id,'[data-item-card-art='+JSON.stringify(id)+'] img');
     const rmID='unique:thunderstep:runemastered';
     await p.goto(base+'#item='+encodeURIComponent(rmID));
     const rm=p.getByRole('region',{name:'Runemastered Thunderstep item details',exact:true}),up=rm.locator('[data-current-named-upgrade]');
     await up.waitFor();
     assert.match(await up.innerText(),/Runemastered Studded Boots/);
     for(const token of ['Evasion: 133','Runic Ward: 33','700 × Verisium','65 Dexterity'])assert.ok((await up.innerText()).includes(token),token);
     assert.equal(await rm.locator('[data-thunderstep-base-evasion101],[data-thunderous-impact-preview]').count(),0);
     assert.match(await up.locator('[data-standard-item-image-details]').innerText(),/Standard item image: Thunderstep · 1\.0\.1/);
     await closedArt(rmID,'[data-standard-item-image-reference='+JSON.stringify(rmID)+'] img');
     assert.match(await p.locator('[data-standard-item-image-label='+JSON.stringify(rmID)+']').innerText(),/Standard item image · 1\.0\.1/);
     assert.ok(artRequests.length>0&&artRequests.every(ref=>ref===undefined),'exact authorized image requests without referrer');
     await p.goto(base+'#item='+encodeURIComponent('unclassified:studded-boots:regular'));
     const ordinary=p.getByRole('region',{name:'Studded Boots item details',exact:true});
     await ordinary.getByText(/Its 1\.0 availability is not verified/).waitFor();
     assert.equal(await ordinary.locator('[data-thunderstep-base-evasion101],[data-thunderous-impact-preview],img, dl').count(),0);
     assert.equal(await p.locator('[data-item-card-art="unclassified:studded-boots:regular"]').count(),0);
    }
    await p.close();
   }
   console.log('PASS',eng,width,'eight exact Unique cards, official source links, four intact folded comparisons, copy/scope qualifiers');
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
