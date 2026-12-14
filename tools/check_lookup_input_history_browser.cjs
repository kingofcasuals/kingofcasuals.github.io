'use strict';
const assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
const requested=process.argv[3]||'all',widths=process.argv[4]?[Number(process.argv[4])]:[390,1920];
const options={
 patch:{hash:'#page=search-roadmap',value:'0.3.0 Arc'},
 filter:{hash:'#filter-records',value:'Rending Staff'},
 item:{hash:'#items',value:'Rending Staff'}
};
async function replace(q,p,word){
 await q.press('ControlOrMeta+a');
 await p.keyboard.type(word);
}
async function actual(b,scope,width){
 const c=await b.newContext({viewport:{width,height:width===390?844:1080},
  isMobile:width===390&&engine!=='firefox',hasTouch:width===390,deviceScaleFactor:2});
 const p=await c.newPage(),errors=[];
 p.setDefaultTimeout(8000);
 p.on('pageerror',e=>errors.push(e.message));
 await c.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 // No native logic or settings replaced: forward calls synchronously with original return/throw.
 // Listener only counts genuine input and notes its URL; no forced layout or asynchronous await.
 await p.addInitScript(()=>{
  const trace=window.historyWriteProof={writes:[],inputs:[]};
  window.addEventListener('input',e=>{
   if(e.isTrusted&&e.target.id==='search-global')trace.inputs.push({time:performance.now(),value:e.target.value});
  },{capture:true,passive:true});
  for(const method of ['replaceState','pushState']){
   const original=history[method];
   history[method]=function(...args){
    const datum={time:performance.now(),method,hash:location.hash};
    try{return Reflect.apply(original,this,args);}
    catch(e){datum.error=e.name+': '+e.message;datum.stack=e.stack?.split('\n').slice(0,5);throw e;}
    finally{trace.writes.push(datum);}
   };
  }
 });
 try{
  const {hash,value}=options[scope],q=p.locator('#search-global');
  const patchHash='#page=search-roadmap',filter=p.locator('[data-filter-records]');
  const version=p.getByRole('combobox',{name:'Version',exact:true});
  const catalogueRow=p.getByRole('button',{name:'Details for Rending Staff',exact:true});
  const panel=p.getByRole('region',{name:'Rending Staff item details',exact:true});
  const match=scope==='filter'?filter.getByText('Rending Staff',{exact:true}):
   scope==='item'?catalogueRow:p.locator('#container-global [data-eid="p030-sk-arc"] .toggle-label');
  const restored=async(text,route=hash)=>{
   await p.waitForFunction(([text,route])=>location.hash===route&&document.querySelector('#page-search-roadmap.active #search-global')?.value===text,[text,route]).catch(async error=>{
    console.error('restoration state',JSON.stringify(await p.evaluate(()=>({hash:location.hash,q:document.querySelector('#search-global')?.value,
     focus:document.activeElement?.id,state:history.state,nav:window.navigation?.currentEntry?.getState()}))));
    throw error;
   });
   assert.equal(await q.inputValue(),text);
  };
  await p.goto(base+patchHash,{waitUntil:'domcontentloaded'});
  await p.locator('#page-search-roadmap.active').waitFor();
  let origin;
  if(scope!=='patch'){
   const button=scope==='filter'?'filters':'items';
   await p.locator('[data-item-scope] [value='+button+']').click();
   await p.waitForFunction(hash=>location.hash===hash,hash);
   if(scope==='item'){
    await version.selectOption('all');
    origin=await p.evaluate(()=>window.navigation?.currentEntry?.key);
    await p.getByRole('button',{name:'Next results',exact:true}).click();
    assert.equal(new URL(p.url()).hash,'#items=2');
   }
  }
  if(scope==='patch'){
   // Use the actual category and GGG-only filters; opening and returning establishes
   // a saved Patch Search entry, a real requirement for that scope's restore path.
   await p.locator('#cat-global').selectOption('Skills');
   await p.locator('#source-global').selectOption('NUMERIC');
  }
  await q.click();
  await replace(q,p,value);
  await match.waitFor();
  assert.equal(new URL(p.url()).hash,hash);
  if(scope==='patch'){
   await match.press('Enter');
   await p.locator('[data-eid="p030-sk-arc"].open').waitFor();
   await p.goBack();
   await p.locator('[data-eid="p030-sk-arc"] .toggle-label:focus').waitFor();
  }
  await q.press('End');
  const length=await p.evaluate(()=>history.length);
  await p.evaluate(()=>{historyWriteProof.writes.length=0;historyWriteProof.inputs.length=0;});
  const start=performance.now();
  for(let i=0;i<116;i++){
   const remaining=start+i*57-performance.now();
   if(remaining>0)await new Promise(r=>setTimeout(r,remaining));
   if(i%2)await p.keyboard.press('Backspace');
   else await p.keyboard.type('x');
  }
  // The last trusted key is Backspace to return to a matching exact query.
  const trace=await p.evaluate(()=>historyWriteProof);
  const duration=trace.inputs.at(-1).time-trace.inputs[0].time;
  const out={scope,width,engine,version:b.version(),trusted:trace.inputs.length,duration,
   writes:trace.writes.length,failures:trace.writes.filter(r=>r.error).map(r=>[r.error,r.stack]),
   query:await q.inputValue(),length:[length,await p.evaluate(()=>history.length)],errors};
  console.log(JSON.stringify(out));
  assert.equal(trace.inputs.length,116);
  assert(duration<10000,'did not test actual browser budget: '+duration);
  assert.deepEqual(errors,[]);
  assert.equal(await q.inputValue(),value);
  assert.equal(length,await p.evaluate(()=>history.length));
  await match.waitFor();
  // Use a fresh distinct final query and native Reload immediately after its last trusted key.
  const tail=scope==='patch'?value:value.slice(0,-1);
  if(scope!=='patch'){
   await q.press('End');
   await p.keyboard.press('Backspace');
   await p.reload({waitUntil:'domcontentloaded'});
   await restored(tail);
   await match.waitFor();
  }
  if(scope==='patch'){
   assert.deepEqual(await p.locator('#cat-global,#source-global').evaluateAll(xs=>xs.map(e=>e.value)),['Skills','NUMERIC']);
   await match.press('Enter');
   await p.locator('[data-eid="p030-sk-arc"].open').waitFor();
   await p.goBack();
   await p.locator('[data-eid="p030-sk-arc"] .toggle-label:focus').waitFor();
   assert.equal(await q.inputValue(),tail);
   assert.equal(await p.evaluate(()=>history.length),length); // replaces the earlier Forward detail
   await p.goForward();
   await p.locator('[data-eid="p030-sk-arc"].open').waitFor();
   await p.goBack();
   await p.locator('[data-eid="p030-sk-arc"] .toggle-label:focus').waitFor();
   await p.locator('#cat-global').selectOption('Support Gems');
   await p.locator('#source-global').selectOption('NUMERIC');
   await q.click();
   await replace(q,p,'1.0.0 Feeding Frenzy II');
   const ranked=p.locator('#container-global [data-eid="p100-sup-12-feeding-frenzy-ii"]');
   await ranked.locator('.toggle-label').press('Enter');
   await ranked.locator('details[data-gem-version="1.0.0"]').waitFor();
   await p.goBack();
   await ranked.locator('.toggle-label:focus').waitFor();
   assert.equal(await q.inputValue(),'1.0.0 Feeding Frenzy II');
   assert.deepEqual(await p.locator('#cat-global,#source-global').evaluateAll(xs=>xs.map(e=>e.value)),['Support Gems','NUMERIC']);
   // The exact held rank must not appear as verified by GGG.
   await q.click();
   await replace(q,p,'1.0.0 Rapid Attacks III');
   const rapid=p.locator('#container-global [data-eid="p100-sup-rem-rapid-attacks-iii"]');
   assert.equal(await rapid.count(),0);
   await p.locator('#source-global').selectOption('ALL_NUMBERS');
   await rapid.locator('.toggle-label').press('Enter');
   await rapid.getByText('From the 1.0.0.2 game files',{exact:true}).waitFor();
   assert.equal(await rapid.locator('details[data-gem-version]').count(),0);
  }else{
   // Departure is real native Back: the most recent query is not the prior stable
   // one and has no time to wait for a debounce or to blur on an in-page link.
   const prior=tail.slice(0,-1);
   await q.press('End');
   await p.keyboard.press('Backspace');
   await p.goBack();
   await p.waitForFunction(([target,origin])=>location.hash===target&&(!origin||window.navigation?.currentEntry?.key===origin),
    [scope==='item'?'#items':patchHash,origin]);
   await p.reload({waitUntil:'domcontentloaded'});
   await p.locator('#page-search-roadmap.active').waitFor();
   await p.goForward();
   await restored(prior);
   await match.waitFor();
   const opener=scope==='filter'?filter.locator('li').filter({hasText:'Rending Staff'}).getByRole('link',{name:'Open exact catalogue entry'}):catalogueRow;
   // A native exact-item link and catalogue details still form distinct normal visits.
   await opener.press('Enter');
   await panel.waitFor();
   assert.equal(new URL(p.url()).hash, '#item=base%3Arending-staff%3Aregular');
   await p.goBack();
   await restored(prior);
   await p.waitForFunction(kind=>{
    const el=document.activeElement;
    return kind==='filter'?
      el?.closest('[data-filter-records] li')?.textContent.startsWith('Rending Staff'):
      el?.matches('button[data-item-id="base:rending-staff:regular"]');
   },scope);
   assert.equal(await opener.evaluate(el=>document.activeElement===el),true,'detail Back did not return to exact opener');
   if(scope==='item')assert.equal(await version.inputValue(),'all');
   else{
    await q.fill('s');
    await filter.locator('[data-filter-more]').press('Enter');
    const limit=await filter.locator('li').count();
    assert(limit>35,'not the first result page');
    await p.reload({waitUntil:'domcontentloaded'});
    await restored('s');
    await p.waitForFunction(count=>document.querySelectorAll('[data-filter-records] li').length===count,limit);
   }
  }
  assert.deepEqual(errors,[]);
  assert(trace.writes.length<20,'rapid typing still writes '+trace.writes.length+' times');
  console.log('PASS',engine,width,scope,scope==='patch'?'budget, exact patch/source/rank, and Back/Forward':'budget, distinct immediate Reload, query, and Back/Forward');
 }finally{await c.close();}
}
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  const failures=[];
  for(const width of widths)for(const scope of requested==='all'?Object.keys(options):requested.split(',')){
   try{await actual(b,scope,width);}
   catch(e){console.error(scope,width,e);failures.push([scope,width]);}
  }
  assert.deepEqual(failures,[]);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
