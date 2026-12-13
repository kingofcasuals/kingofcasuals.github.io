'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const btype=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const url=new URL('/',process.argv[2]).href;
const PIN='https://github.com/repoe-fork/poe2/commit/1905f2adc28e07848cb925605c24e2c8bbf82197';
const cases=[
 ['unclassified:chieftain-sword:regular','Chieftain Sword', {
  history:{'Base physical damage':'55–103','Attacks per second':'1.25','Base critical hit chance':'5%','Strength requirement':'49','Dexterity requirement':'49'},
  current:{'Base physical damage':'39–72','Attacks per second':'1.25','Base critical hit chance':'5%','Strength requirement':'54','Dexterity requirement':'39'}
 }],
 ['unclassified:twin-crossbow:regular','Twin Crossbow',{history:{'Base physical damage':'20–82','Attacks per second':'1.6','Base critical hit chance':'5%','Strength requirement':'53','Dexterity requirement':'53'}}],
 ['unclassified:bulwark-tower-shield:regular','Bulwark Tower Shield',{history:{'Armour':'171','Base block chance':'26%','Strength requirement':'77'}}],
 ['unclassified:arrayed-focus:regular','Arrayed Focus',{history:{'Energy Shield':'49','Intelligence requirement':'77'}}]
];
const stats=async box=>Object.fromEntries(await box.locator('dl').evaluate(d=>[...d.querySelectorAll('dt')].map(t=>[t.textContent,t.nextElementSibling.textContent])));
(async()=>{
 const b=await btype.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [390,1440]){
   for(const [id,name,expected] of cases){
    // Cold links isolate navigation from any prior index/render state.
    const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(14000);
    const seen=[];p.on('response',r=>{if(r.url().startsWith(url+'data/item-catalogue/')&&r.status()===200)seen.push(r)});
    await p.route('**/*',r=>r.request().url().startsWith(url)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
    const hash='item='+encodeURIComponent(id);
    await p.goto(url+'#'+hash,{waitUntil:'domcontentloaded'});
    const panel=p.getByRole('region',{name:name+' item details',exact:true});
    const historic=panel.locator('details[data-item-historical-ranges]');
    const summary=historic.getByText('Older base stats (0.5.5.10)',{exact:true});
    await summary.waitFor();
    assert.equal(decodeURIComponent(new URL(p.url()).hash.slice(6)),id,'deep-link canonical ID altered');
    assert.equal(await historic.count(),1);
    assert.equal(await historic.getAttribute('open'),null);
    await summary.press('Enter');
    await historic.getByText('These numbers are from older game files. They don’t tell you the 1.0 stats or if you can get the item.',{exact:true}).waitFor();
    assert.deepEqual(await stats(historic),expected.history);
    assert.equal(await historic.getByRole('link',{name:'Source for the older stats ↗'}).getAttribute('href'),PIN);
    const current=panel.locator('[data-item-base-observation]');
    const curImplicit=panel.locator('[data-item-current-implicits]');
    const notice=panel.getByRole('link',{name:'Read GGG filter notice ↗'});assert.match(await notice.getAttribute('href'),/^https:\/\/pathofexile2\.com\/news\/1420/);
    const envelopes=(await Promise.all(seen.map(r=>r.json().catch(()=>null)))).filter(x=>x?.id===id);
    assert.equal(envelopes.length,1,'expected exact detail shard');
    const [detail]=envelopes;
    assert.equal(detail.record.variant,'regular');
    assert.equal(detail.range_observations.historical_build,'0.5.5.10');
    if(expected.current){
      const curName='Base stats from the 1.0.0.2 game files';await current.getByText(curName,{exact:true}).waitFor();
      assert.deepEqual(await stats(current),expected.current);
      await historic.getByText('Historical name: Ancient Greatblade',{exact:true}).waitFor();
      assert.equal(detail.record.slot,'Two Hand Sword');
      assert.equal(detail.base_observations.build,'1.0.0.2');
      assert.equal(detail.range_observations.historical_base.name,'Ancient Greatblade');
      assert.ok(detail.record.filter_notices.some(n=>n.type==='renamed'&&n.former==='Ancient Greatblade'));
    }else{
      assert.equal(await current.count(),0);assert.equal(await curImplicit.count(),0);
      assert.equal(detail.base_observations,undefined);
      assert.equal(detail.range_observations.current_implicit,undefined);
      assert.equal(detail.range_observations.current_elemental,undefined);
      assert.ok(detail.record.filter_notices.some(n=>n.type==='removed'));
      await panel.getByText(/GGG’s 1.0 filter notice lists this name as removed/).waitFor();
    }
    assert.equal(await panel.getByText('Required level',{exact:true}).count(),0,'drop level mislabeled as equip level');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await p.close();
   }
   console.log('PASS',engine,width,'four cold exact IDs and version/effect scopes incl. 3 archive-only guards');
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
