'use strict';
const assert=require('node:assert/strict'),exe=process.env.GUIDE_BROWSER_EXECUTABLE;
const home=new URL('/',process.argv[2]).href,e=process.env.GUIDE_BROWSER||'chromium';
const source='https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json';
const cases={
 'altar-robe':[3,false],'ancestral-mail':[4,false],'barbarian-plate':[5,false],
 'ascetic-garb':[3,false],'ornate-ringmail':[4,true],'primal-markings':[3,true],
 'falconer-s-jacket':[3,false],'corsair-coat':[3,false]
};
(async()=>{
 const b=await require(process.env.PLAYWRIGHT_MODULE||'playwright')[e].launch(exe?{executablePath:exe}:{});
 try{for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:850}});
  await p.route('**/*',r=>r.request().url().startsWith(home)?r.continue():r.abort());
  const open=async id=>{
   await p.goto(home+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const box=p.locator('[id="item-panel-'+id+'"]');await box.waitFor();
   await box.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});return box;
  };
  for(const [name,[value,refOnly]] of Object.entries(cases)){
   const q=await open('base:'+name+':regular'), dl=q.locator('[data-item-base-movement-penalty]');
   assert.equal(await dl.count(),1,name);
   assert.equal(await dl.locator('dt').innerText(),'Base movement penalty');
   assert.match(await dl.locator('dd').innerText(),new RegExp('^'+value+'% reduced Movement Speed'));
   assert.equal((await dl.innerText()).includes('Base reference only'),refOnly,name);
   assert.equal(await dl.locator('a').getAttribute('href'),source);
   if(name==='ascetic-garb'){
    const content=await q.innerText();
    assert.match(content,/176[\s\S]*57/);assert.match(content,/197[\s\S]*63/);
   }else if(name==='falconer-s-jacket'||name==='corsair-coat'){
    assert.match(await q.innerText(),/5% increased Movement Speed/i,name);
   }
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,name);
  }
  for(const id of ['base:knight-armour:regular','base:tournament-mail:regular','unique:silks-of-veneration:regular','unique:the-road-warrior:regular']){
   const q=await open(id);assert.equal(await q.locator('[data-item-base-movement-penalty]').count(),0,id);
   if(id.startsWith('base:')) assert.match(await q.innerText(),/4%/);
  }
  await p.close();console.log('PASS',e,width,'exact 3/4/5 penalties, separate Ascetic profiles, unmodified old and existing controls');
 }}finally{await b.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
