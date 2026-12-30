const a=require('node:assert/strict'), pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await pw.chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{for(const w of [390,1280]){
 const p=await b.newPage({viewport:{width:w,height:900}}),base=new URL('/passive-map/',process.argv[2]).href;
 const q=id=>p.locator('#'+id),status=q('planner-summary'),fragment=()=>new URL(p.url()).hash;
 const key='kingofcasuals.passive-planner.draft.v1.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a',snapshot=()=>p.evaluate(k=>localStorage.getItem(k),key);
 const ready=async(name,count)=>{
  await status.getByText(name,{exact:true}).waitFor();
  if(count===0){
   await status.getByText('No passives chosen yet. Allocate a passive to see its effects here.',{exact:true}).waitFor();
   const groups=status.locator('details[data-key="totals"],details[data-key="picked"]');
   a.equal(await groups.count(),2);
   a.ok(await groups.evaluateAll(es=>es.every(e=>e.hidden&&e.inert)));
   a.equal(await status.locator('.planner-pick').count(),0);
  }else await status.getByText('Chosen nodes ('+count+')',{exact:true}).waitFor();
 };
 const start=async name=>{await q('planner-class').selectOption({label:name});await q('planner-apply').press('Enter');};
 const find=async node=>{await q('query').fill(node);await q('query').press('Enter');await q('results').locator('button').first().press('Enter');};
 await p.goto(base);await start('Ranger');await find('56651');await q('planner-allocate').press('Enter');await ready('Ranger',1);const ranger=await snapshot();
 await q('planner-choose').press('Enter');await start('Witch');await ready('Witch',0);const witch=await snapshot();
 await p.goto(base+ranger);await ready('Ranger',1);await find('35234');a.equal(fragment(),ranger,'inspect alone retains share URL');await q('planner-allocate').press('Enter');await ready('Ranger',2);a.equal(fragment(),'');
 await p.goBack();await ready('Ranger',1);a.equal(fragment(),ranger);await p.goForward();await ready('Ranger',2);a.equal(fragment(),'');
 await p.goto(base+witch);await ready('Witch',0);await find('4739');await q('planner-allocate').press('Enter');await ready('Witch',1);a.equal(fragment(),'');
 await p.goBack();await ready('Witch',0);a.equal(fragment(),witch);await p.goBack();await ready('Ranger',2);a.equal(fragment(),'');await p.reload();await ready('Ranger',2);
 await p.goForward();await ready('Witch',0);await p.goForward();await ready('Witch',1);
 await p.evaluate(()=>{Object.defineProperty(Storage.prototype,'setItem',{value(){throw Error('blocked');},configurable:true});});await p.goto(base+ranger);await ready('Ranger',1);await find('35234');await q('planner-allocate').press('Enter');await ready('Ranger',2);a.equal(fragment(),ranger,'save denied leaves original link');await q('planner-draft-status').getByText(/could not be saved/).waitFor();
 console.log('PASS',w,'cross-class chronological draft/share history, reload of older draft entry and denied storage');await p.close();
}}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
