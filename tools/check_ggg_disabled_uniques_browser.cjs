'use strict';const assert=require('node:assert/strict');
const e=process.env.GUIDE_BROWSER||'chromium', { [e]:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const positives=require('../docs/poe2/data/item-launch-availability-11223.json');
const negatives={'unique:echo-of-kalandra:regular':{name:'Echo of Kalandra'},'unique:requiem:regular':{name:'Requiem'},'unique:sable-edge:regular':{name:'Sable Edge'}};
(async()=>{
 const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [390,1920])for(const [id,c] of Object.entries({...positives,...negatives})){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  try{
   const errs=[];p.on('pageerror',x=>errs.push(x.message));
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const panel=p.getByRole('region',{name:c.name+' item details',exact:true});
   if(positives[id]){
    const note=panel.locator('[data-official-launch-availability="11223"]');await note.waitFor();
    assert.equal(await note.count(),1);
    const msg=await note.innerText();
    const expected=id==='unique:gatecrasher:regular'
     ? 'GGG disabled Gatecrasher at the 1.0 launch and said it would return. We haven’t verified that it’s back, so don’t plan a farm around it yet. GGG’s Dec. 15 update ↗'
     : c.state==='held_out_no_date'
      ? 'Disabled. GGG hasn’t given a return date. GGG’s Dec. 15 update ↗'
      : 'GGG plans to bring this back. Its return hasn’t been confirmed yet. GGG’s Dec. 15 update ↗';
    assert.equal(msg,expected);
    if(id==='unique:gatecrasher:regular')assert.match(await panel.innerText(),/First availability unconfirmed/);
    assert.doesNotMatch(msg,/return is confirmed|can now drop|available now/i);
    assert.equal(await note.getByRole('link').getAttribute('href'),'https://pathofexile2.com/news/11223');
   }else{
    await panel.getByRole('heading',{name:c.name+' item details',exact:true}).waitFor();
    await p.waitForFunction(name=>[...document.querySelectorAll('[role="region"]')].some(r=>r.innerText.includes(name+' item details')&&!r.innerText.includes('Loading item details…')),c.name);
    assert.equal(await panel.locator('[data-official-launch-availability]').count(),0);
   }
   assert.deepEqual(errs,[]);
   console.log('PASS',e,width,id);
  }finally{await p.close();}
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
