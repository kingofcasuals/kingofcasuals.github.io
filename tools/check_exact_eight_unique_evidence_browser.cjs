const assert=require('node:assert/strict');
const eng=process.env.GUIDE_BROWSER||'chromium';
const { [eng]: engine}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=new URL('/',process.argv[2]).href;
const targets={
 'pledge-of-absolution':['Pledge of Absolution',['80–120% increased Armour and Evasion','8–14% increased Attack Speed','100% of missing Armour','80–100% increased Armour Break Duration','1% of the Physical Damage']],
 'blood-price':['Blood Price',['80–100% increased Armour','+180–220 Maximum Life','at least 10% of Life reserved','25–33% of their Life cost','Blood Magic']],
 'igniferis':['Igniferis',['free persistent aura','applies to existing copies','temporarily reverted the rate']],
 'stone-of-lazhwar':['Stone of Lazhwar',['20–30% increased Mana Cost Efficiency','+5% chance to Block per 10%','lose 5%','Existing copies are unaffected']],
 'trampletoe':['Trampletoe',['20% increased Movement Speed','30% of overkill damage within 2 metres','no longer scales twice','Divine Orb']],
 'the-infinite-pursuit':['The Infinite Pursuit',['10–20% increased Hazard Critical Hit Chance','50% increased Hazard Critical Hit Damage Bonus','15% Movement Speed','movement-speed value with a Divine Orb']],
 'revered-resin':['Revered Resin',['0.3–0.5 charges per second','Divine Orb']],
 'the-knight-errant':['The Knight-errant',['1 Valour per metre','1% more Armour and Evasion, up to 40%','alternates every 5 seconds','+30–50 to Stun and Ailment Threshold']]
};
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [390,1440]){
   for(const [slug,[name,terms]] of Object.entries(targets)){
    const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(28000);
    await p.route('**/*',r=>r.request().url().startsWith(root)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
    const id='unique:'+slug+':regular';const received=[];
    p.on('response',r=>{if(r.status()===200&&r.url().includes('/data/item-catalogue/'))received.push(r)});
    await p.goto(root+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    const panel=p.getByRole('region',{name:name+' item details',exact:true});
    const content=panel.locator('[aria-live="polite"]');
    const patch=content.getByText(/^1\.0 patch notes:/);
    await patch.waitFor();
    assert.equal(await patch.count(),1);
    const text=await patch.innerText();for(const term of terms)assert.ok(text.includes(term),name+': '+term);
    assert.equal(decodeURIComponent(new URL(p.url()).hash.slice(6)),id);
    assert.equal(await content.locator('[data-item-base-observation]').count(),0,'Not a 1.0.0.2 full profile');
    const matched=(await Promise.all(received.map(r=>r.json().catch(()=>null)))).filter(x=>x?.id===id);
    assert.equal(matched.length,1);
    const detail=matched[0];const cite=detail.sources[detail.record.change_source].url;
    assert.match(cite,/^https:\/\/pathofexile2\.com\/community\/post\/683(?:\/comment\/1831)?#.*:~:text=/);
    assert.ok(await content.locator('a').evaluateAll(as=>as.map(a=>a.href)).then(h=>h.includes(cite)),'Link must retain exact scope');
    if(slug==='igniferis'){
      const hotfix=content.getByText(/^Temporary Hotfix 5:/);
      await hotfix.waitFor();
      assert.match(await hotfix.innerText(),/Every 4 seconds, recover 1 Life for every 0\.2 Life Recovery per second from Regeneration/);
      assert.match(await hotfix.locator('a').getAttribute('href'),/^https:\/\/pathofexile2\.com\/community\/post\/2941#:/);
      assert.match(await hotfix.innerText(),/This was the temporary rate before 1\.0\.0c\./);
      const latest=content.locator(':scope > [data-item-patch-announcement="1.0.0c"]');
      assert.equal(await latest.count(),1);
      assert.match(await latest.innerText(),/Every 4 seconds, recover 4 Life per 0\.5 Life Recovery per second from Regeneration\. This affects existing copies\./);
      assert.match(await latest.innerText(),/Warmth Quality gives the aura 0–10% increased Recoup speed, not more Recoup/);
      assert.equal(await latest.getByRole('link').getAttribute('href'),'https://pathofexile2.com/community/post/12865');
      const other=content.locator(':scope > :not([data-item-patch-announcement])');
      assert.doesNotMatch((await other.allTextContents()).join(' '),/recover 4 Life/);
    }
    if(slug==='pledge-of-absolution'){
      const policy=content.getByText(/GGG explicitly allows Divine Orbs to update the Armour and Evasion and the Attack Speed rolls/);await policy.waitFor();
      assert.match(await policy.innerText(),/do not extend that policy to the other new effects/);
      const compare=content.locator('details[data-item-before-comparison]');assert.equal(await compare.getAttribute('open'),null);
      await compare.locator('summary').press('Enter');
      await compare.getByText('50–70%',{exact:false}).waitFor();
      const old=await compare.innerText();
      assert.equal(await compare.locator('summary').innerText(),'Older stats named in the 1.0 patch notes');
      for(const term of ['50–70%','5–10%','20–30 points','Aerisvane’s Wings'])assert.ok(old.includes(term),term);
      assert.ok(!old.includes('80–120%'));
      assert.ok(detail.record.identity_evidence.archive_name==="Aerisvane's Wings"&&detail.record.change_evidence==='documented_change');
      const row=panel.locator('..');await row.getByText(/Gloves · 1\.0 · Patch notes/).waitFor();
      const search=p.getByPlaceholder('Search items by name, slot or selected effects…');
      await search.fill("Aerisvane's Wings");
      await p.getByRole('heading',{name:'Pledge of Absolution',exact:true}).waitFor();
      assert.equal(await p.getByRole('heading',{name:'Pledge of Absolution',exact:true}).count(),1);
      assert.equal(await p.getByRole('heading',{name:"Aerisvane's Wings",exact:true}).count(),0);
    }
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await p.close();
   }
   console.log('PASS',eng,width,'all eight exact Unique detail cards, source/profiles/old policy + former-name search');
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
