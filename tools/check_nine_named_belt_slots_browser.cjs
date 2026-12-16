'use strict';
const assert=require('node:assert/strict'),{cases,assertNamedBeltSlots}=require('./named_belt_slots_witness.cjs');
const e=process.env.GUIDE_BROWSER||'chromium',pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const open=async(id)=>{await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    const pane=p.locator('[id="item-panel-'+id+'"]');await pane.waitFor();
    await pane.getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});return pane;};
   for(const id of Object.keys(cases)){
    const pane=await open(id);await assertNamedBeltSlots(pane,id);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,id);
    if(id==='unique:waistgate:regular'){
     assert.match(await pane.locator('[data-current-accessory-base]').innerText(),/Both slots can hold Life Flasks, or both can hold Mana Flasks. The belt does not let you equip Charms in Flask slots/);
     assert.doesNotMatch(await pane.locator('[data-reviewed-properties]').innerText(),/Flasks gain (0\.5|1) charge/);
    }
    if(id==='unique:soul-tether:regular'){
     assert.match(await pane.innerText(),/You lose 5% of maximum Energy Shield per second/);
     assert.match(await pane.innerText(),/Excess Life Recovery from Leech is applied to Energy Shield/);
     assert.match(await pane.innerText(),/Older 0\.5\.5 item sources/);
    }
    if(id==='unique:mageblood:regular'||id==='unique:darkness-enthroned:regular'){
     const variants=pane.locator('[data-current-named-belt-variants]');
     assert.equal(await variants.getAttribute('open'),null);
     assert.equal(await variants.locator('dt').count(),id.includes('mageblood')?14:5);
     const sockets=pane.locator('[data-darkness-augment-sockets]');
     if(id==='unique:darkness-enthroned:regular'){
      assert.equal(await sockets.count(),1);
      assert.match(await sockets.innerText(),/^Augment Sockets: 2[.] /);
      assert.equal(await sockets.locator('a').getAttribute('href'),'https://vaal.tools/uniques/darkness_enthroned/#:~:text=Has%202');
      assert.doesNotMatch(await pane.innerText(),/Required level|Equip requirements/i);
     }else assert.equal(await sockets.count(),0);

    }
   }
   for(const ordinary of [...new Set(Object.values(cases).map(x=>'base:'+x[1]+':regular')),
    'base:heavy-belt-life-flask-recovery-to-runic-ward:runemastered','base:heavy-belt-runic-ward-regeneration:runemastered',
    'base:heavy-belt-runic-ward-overflow:runemastered','base:heavy-belt-flask-charge-generation:runemastered']){
    const pane=await open(ordinary);
    assert.equal(await pane.locator('[data-current-named-belt-slots]').count(),0,ordinary);
    assert.equal(await pane.locator('[data-darkness-augment-sockets]').count(),0,ordinary);
    assert.doesNotMatch(await pane.innerText(),/Both slots can hold Life Flasks|\+2 Charm Slots|Armour Bonus Variant/,ordinary);
   }
   await p.close();console.log('PASS',e,width,'nine exact named base slot rules, distinct Bijouborne +2, six ordinary and four Runemastered siblings');
  }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
