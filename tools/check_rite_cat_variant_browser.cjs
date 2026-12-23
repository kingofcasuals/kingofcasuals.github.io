'use strict';
const assert=require('node:assert/strict'), name=process.env.GUIDE_BROWSER||'chromium';
const {[name]:engine}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {assertNamedCharmProfile}=require('./named_charm_profile_witness.cjs');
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
    await assertNamedCharmProfile(pane,'unique:rite-of-passage:regular');
    const control=await open('charm:golden-charm:regular','Golden Charm');
    await control.getByText('Required level',{exact:true}).waitFor();
    assert.match(await control.getByText('Required level',{exact:true}).locator('+ dd').innerText(),/^50/);
    assert.equal(await control.locator('[data-current-accessory-base]').count(),0);
    assert.equal(await control.locator('[data-rite-one-spirit]').count(),0);
    console.log('PASS',name,width,'Cat example separate from other variants and Pragmatism; regular Golden Charm unchanged');
   }finally{await p.close();}
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
