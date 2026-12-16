'use strict';
const assert=require('node:assert/strict'), name=process.env.GUIDE_BROWSER||'chromium';
const {[name]:engine}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
   try{
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    const open=async(id,label)=>{
     await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
     return p.getByRole('region',{name:label+' item details',exact:true});
    };
    const pane=await open('unique:rite-of-passage:regular','Rite of Passage');
    const now=pane.locator('[data-current-accessory-base]');await now.waitFor();
    assert.match(await now.innerText(),/Base: Golden Charm/);
    const cat=now.getByText('Verified 1.0 Cat variant example',{exact:true}).locator('+ dd');
    assert.match(await cat.innerText(),/10–20 seconds.*Other copies can differ/);
    assert.equal(await cat.getByRole('link',{name:'Exact Cat variant ↗',exact:true}).getAttribute('href'),'https://pathofmuffins.com/uniques/rite-of-passage');
    const held=now.getByText('Equip level not independently verified',{exact:true});
    assert.match(await held.locator('+ dd').innerText(),/displayed level 50.*drop level/i);
    assert.equal(await pane.getByText('Required level',{exact:true}).count(),0);
    assert.match(await pane.innerText(),/Wildwood Empowerment with Pragmatism.*changes every 20 seconds/s);
    assert.match(await pane.innerText(),/Owl, Serpent, Primate, Bear, Boar, Ox, Wolf, Stag, and Cat/);
    assert.match(await pane.innerText(),/Used when you kill a Rare or Unique enemy/);
    const control=await open('charm:golden-charm:regular','Golden Charm');
    await control.getByText('Required level',{exact:true}).waitFor();
    assert.match(await control.getByText('Required level',{exact:true}).locator('+ dd').innerText(),/^50/);
    assert.equal(await control.locator('[data-current-accessory-base]').count(),0);
    console.log('PASS',name,width,'Cat example separate from other variants and Pragmatism; regular Golden Charm unchanged');
   }finally{await p.close();}
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
