const pageCount=Math.ceil(Object.values(require('../docs/poe2/data/item-catalogue-1.0.0.json').items).filter(item=>!item.identity_evidence).length/25);
const assert=require('node:assert/strict'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const host=process.argv[2];(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});try{for(const w of [320,390,1920]){
const p=await b.newPage({viewport:{width:w,height:760},reducedMotion:'reduce'});p.setDefaultTimeout(4500);
await p.route('**/*',r=>r.request().url().startsWith(host)?r.continue():r.abort());
const expectFocus=async(loc)=>p.waitForFunction(el=>document.activeElement===el,await loc.elementHandle());
await p.goto(host+'#items');const s=p.getByRole('textbox',{name:'Search item catalogue'});
const next=p.getByRole('button',{name:'Next results'});
await next.press('Enter');await p.getByText('Page 2 of '+pageCount,{exact:true}).waitFor();
const pager=p.getByRole('navigation',{name:'Item catalogue pages: Page 2 of '+pageCount});
await expectFocus(pager);
await p.keyboard.press('Tab');await expectFocus(p.getByRole('button',{name:'Previous results'}));
assert.equal(new URL(p.url()).hash,'#items=2');
await s.fill('Spiked Club'); await expectFocus(s);
const row=p.getByRole('button',{name:'Details for Spiked Club',exact:true});
await row.press('Enter');
const panel=p.getByRole('region',{name:'Spiked Club item details',exact:true});await panel.locator('dl').waitFor();
await expectFocus(row); assert.equal(await row.getAttribute('aria-expanded'),'true');
await p.keyboard.press('Tab');
const close=panel.getByRole('button',{name:'Close item details',exact:true});await expectFocus(close);
await p.keyboard.press(w>=1440?'Escape':'Enter');
await expectFocus(row); assert.equal(await row.getAttribute('aria-expanded'),'false');
assert.equal(await panel.count(),0);
assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
if(w===1920){ await row.press('Enter'); await panel.locator('dl').waitFor(); await expectFocus(row); await p.keyboard.press('Tab'); await expectFocus(close); await p.setViewportSize({width:390,height:760}); await close.waitFor({state:'visible'}); await expectFocus(close); await p.keyboard.press('Enter'); await expectFocus(row); assert.equal(await panel.count(),0); console.log('PASS: 1920→390 maintains keyboard focus on the same Close button'); }
console.log('PASS keyboard pagination, item activation, next Tab, Close return and overflow',w);
await p.close();
}}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)})
