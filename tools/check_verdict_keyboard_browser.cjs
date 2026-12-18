const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const base=new URL('/',process.argv[2]).href;
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
try {
 const c=await b.newContext({viewport:{width:390,height:900}});
 await c.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 const p=await c.newPage();p.setDefaultTimeout(7000);let attempts=0;
 await p.route('**/views/analytics.*.html', async r=>{attempts++;if(attempts<=2)await r.fulfill({status:503,body:'fixture'});else await r.continue();});
 await p.goto(base,{waitUntil:'domcontentloaded'});await p.locator('#page-overview.active').waitFor();
 await p.locator('#btnNextPage').click();
 const retry=p.getByRole('button',{name:'Try again'});await retry.waitFor();
 await retry.press('Enter');
 await retry.waitFor();assert.equal(attempts,2);
 const retained=await retry.evaluate(el=>el.ownerDocument.activeElement===el);
 // Run the other independent acceptance cases even if this baseline failed.
 console.log('retry focused after second failure:',retained);
 await retry.press('Enter');await p.locator('#page-analytics.active').waitFor();
 const headingFocus=await p.evaluate(()=>document.activeElement?.matches('#page-analytics h2'));
 console.log('heading focused after keyboard recovery:',headingFocus);
 let checked=0;
 for(const [view,key] of [['p100','p100'],['archive','archive'],['search-roadmap','global']]){
  await p.goto(base+'#page='+view);await p.locator('#page-'+view+'.active').waitFor();
  const group=p.getByRole('group',{name:'Change type'}).filter({visible:true});
  const count=await group.getByRole('button').count();console.log(view,'native verdict buttons:',count);
  assert.equal(count,view==='search-roadmap'?8:7);
  const removalLabel=view==='archive'?'Early Access removals':'REMOVED';
  const removed=group.getByRole('button',{name:removalLabel,exact:true});
  await removed.waitFor();
  assert.equal(await removed.getAttribute('data-v'),'REMOVED');
  await removed.press('Space');assert.equal(await removed.getAttribute('aria-pressed'),'true');
  assert.equal(await group.locator('[aria-pressed="true"]').count(),1);
  await group.getByRole('button',{name:'ALL',exact:true}).press('Enter');
  assert.equal(await group.getByRole('button',{name:'ALL',exact:true}).getAttribute('aria-pressed'),'true');
  checked++;
 }
 assert.equal(checked,3,'All three patch/lookup views need keyboard-usable verdicts');
 assert.equal(retained,true,'Keep keyboard focus on Retry after another error');
 assert.equal(headingFocus,true,'Successful retry moves keyboard focus into new view');
} finally {await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});
