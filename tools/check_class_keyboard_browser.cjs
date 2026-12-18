const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
try{
 const c=await b.newContext({viewport:{width:390,height:850}});
 await c.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 const p=await c.newPage();p.setDefaultTimeout(7000);
 await p.goto(base+'#page=classes',{waitUntil:'domcontentloaded'});
 await p.locator('#page-classes.active').waitFor();
 const group=p.getByRole('group',{name:'Class filter'});
 assert.equal(await group.getByRole('button').count(),6,'six native keyboard-usable class filters');
 const all=group.getByRole('button',{name:/all classes/i}),recent=group.getByRole('button',{name:'New in 1.0'});
 await p.getByRole('button',{name:'Collapse all Ascendancies',exact:true}).focus();
 await p.keyboard.press('Tab');assert.equal(await all.evaluate(e=>e===document.activeElement),true);
 await p.keyboard.press('Tab');assert.equal(await recent.evaluate(e=>e===document.activeElement),true);
 const before=await p.locator('#class-grid-container .class-card').count();
 await p.keyboard.press('Space');
 assert.equal(await recent.getAttribute('aria-pressed'),'true');
 assert.equal(await group.locator('[aria-pressed="true"]').count(),1);
 assert.ok((await p.locator('#class-grid-container .class-card').count())<before);
 await p.goto(base+'#cls-witch');await p.locator('#cls-witch.highlight').waitFor();
 assert.equal(await all.getAttribute('aria-pressed'),'true');
 assert.equal(await group.locator('[aria-pressed="true"]').count(),1);
 console.log('PASS six filters, Tab/Space, pressed state, and direct class-link reset');
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
