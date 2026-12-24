'use strict';
const {assertSocketRingProfile}=require('./named_socket_ring_witness.cjs');
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const { [e]:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href,width=Number(process.argv[3])||390;
const profiles=require('../docs/poe2/data/item-current-accessory-observations.json').items;
const yes=['waistgate'];
const sockets=['eshtera-s-path','safrin-s-resolve','zaida-s-longevity'];
const held=['darkness-enthroned','igniferis','mageblood'];
const freshBelt=['shavronne-s-satchel'];
const {assertNamedBeltProfile}=require('./named_belt_profile_witness.cjs');
const namedBelts={'cat-o-nine-tails':'cat_o_nine_tails',ingenuity:'ingenuity'};
(async()=>{
 const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
 for(const slug of [...yes,...held,...freshBelt,...sockets,...Object.keys(namedBelts),'utility-belt']){
  const key=(slug==='utility-belt'?'base:':'unique:')+slug+':regular',data=profiles[key],p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  try{
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#item='+encodeURIComponent(key),{waitUntil:'commit'});
   const pane=p.locator('[role=region][id^="item-panel-"]');await pane.waitFor({timeout:24000});
   const properties=pane.locator('[data-reviewed-properties]');
   if(sockets.includes(slug)){
    await assertSocketRingProfile(pane,key);
   }else if(freshBelt.includes(slug)){
    await assertNamedBeltProfile(pane,key);
   }else if(Object.hasOwn(namedBelts,slug)){
    const facts=pane.locator('[data-unique-verified-facts]');
    await facts.getByText('Required level: 55',{exact:false}).waitFor();
    assert.equal(await pane.locator('[data-unique-verified-level]').filter({hasText:'Required level: 55'}).count(),1,key);
    assert.equal(await facts.getByRole('link').getAttribute('href'),'https://vaal.tools/uniques/'+namedBelts[slug]+'/',key);
    assert.doesNotMatch(await pane.innerText(),/Required level: 54|Requires:? Level 54/i);
   }else if(slug==='utility-belt'){
    await pane.locator('dl').first().waitFor();
    assert.doesNotMatch(await pane.innerText(),/Required level: 55|Requires:? Level 55/i);
   }else if(yes.includes(slug)){
    await properties.waitFor({timeout:24000});
    const exact=data.rows.filter(r=>r[0].startsWith('Required level'));
    assert.equal(exact.length,1,key);
    for(const [label,number,source] of exact){
     const dt=properties.getByText(label,{exact:true});
     if(await dt.count()){
      const dd=dt.locator('xpath=following-sibling::dd[1]');
      assert.equal((await dd.innerText()).split(/(PoE2DB|Vaal item data)/)[0].trim(),number,key);
      assert.equal(await dd.getByRole('link').getAttribute('href'),source,key);
     }else{
      await properties.getByText(label+': '+number,{exact:true}).waitFor({timeout:14000});
      assert.ok(await properties.locator('a[href="'+source+'"]').count(),key);
     }
    }
    const msg=await pane.innerText();
    if(slug==='waistgate')assert.doesNotMatch(msg,/Required level \(standard Heavy Belt\)\s*65/);
    else assert.match(msg,/Lightning Resistance/i);
   }else{
    await pane.locator('[data-reviewed-properties], [data-unique-verified-facts], dl').first().waitFor({timeout:24000});
    assert.ok(!data?.rows?.some(row=>row[0].startsWith('Required level')),key);
    assert.equal(await properties.getByText(/^Required level \(/).count(),0,key);
   }
   console.log('PASS',e,width,slug);
  }finally{await p.close();}
 }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
