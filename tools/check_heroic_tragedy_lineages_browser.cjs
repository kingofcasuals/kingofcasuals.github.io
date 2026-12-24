'use strict';
const assert=require('node:assert/strict'),name=process.env.GUIDE_BROWSER||'chromium';
const {[name]:engine}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   try{
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    const open=async(id,label)=>{
     await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
     const pane=p.getByRole('region',{name:label+' item details',exact:true});
     await pane.locator('[data-current-accessory-base]').waitFor();return pane;
    };
    const pane=await open('unique:heroic-tragedy:regular','Heroic Tragedy');
    const now=pane.locator('[data-current-accessory-base]');
    const current=pane.locator('[data-current-heroic101]');await current.waitFor();
    assert.match(await current.innerText(),/Seen in Conquerors of Wraeclast trade listings/);
    assert.equal(await current.getByRole('link',{name:'Current league listings ↗'}).getAttribute('href'),'https://www.poestash.com/poe2/market/item/heroic-tragedy');
    assert.equal(await pane.locator('[data-item-acquisition]').count(),0);
    for(const [who,attribute,keystone,defence] of [
       ['Vorana','Strength','Black Scythe Training','Energy Shield'],
       ['Medved','Dexterity','Circular Teachings','Armour'],
       ['Olroth','Intelligence','Knightly Tenets','Evasion Rating']]){
      const dt=now.getByText(who+' copy',{exact:true});assert.equal(await dt.count(),1);
      const dd=dt.locator('+ dd');
      assert.match(await dd.innerText(),new RegExp(keystone+'.*inherent '+attribute+' bonus.*1% increased '+defence+' per 2 '+attribute));
      assert.equal(await dd.getByRole('link',{name:'Keystone effect ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Heroic_Tragedy#:~:text='+encodeURIComponent(keystone));
    }
    const past=now.locator('[data-accessory-earlier-patch]');
    assert.equal(await past.getAttribute('open'),null);
    await past.getByText('Earlier patch changes',{exact:true}).press('Enter');
    assert.match(await past.innerText(),/did not apply to existing copies/);
    assert.equal(await past.getByRole('link',{name:'GGG 0.2.0 notes ↗'}).getAttribute('href'),'https://www.pathofexile.com/forum/view-thread/3740562#:~:text=The%20name%20and%20text%20of%20the%20Keystones');
    const text=await pane.innerText();
    assert.match(text,/Lineage \(one per copy\).*Vorana, Medved, or Olroth/s);
    assert.match(text,/Timeless seed.*100–8000/s);
    assert.doesNotMatch(await now.innerText(),/equip level|seed|odds|Notables/i);
    const other=await open('unique:undying-hate:regular','Undying Hate');
    assert.match(await other.innerText(),/Amanamu/);
    assert.equal(await other.getByText('Vorana copy',{exact:true}).count(),0);
    console.log('PASS',name,width,'three independent Keystone lineages; exact historical copy policy and other Timeless Jewel control');
   }finally{await p.close();}
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
