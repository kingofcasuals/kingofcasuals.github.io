'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=new URL('/',process.argv[2]).href;
(async()=>{const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,args:engine==='chromium'?['--blink-settings=minimumFontSize=25,minimumLogicalFontSize=25']:[]});try{
for(const width of [320,390,1920]){const p=await b.newPage({viewport:{width,height:850}});
await p.route('**/*',r=>r.request().url().startsWith(url)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
await p.goto(url+'#page=archive');const view=p.locator('#page-archive.active');
const group=view.getByRole('group',{name:'Change type'}),chip=group.getByRole('button',{name:'Early Access removals',exact:true});
await chip.waitFor();assert.equal(await chip.getAttribute('data-v'),'REMOVED');
await chip.press('Enter');assert.equal(await chip.getAttribute('aria-pressed'),'true');
const items=await view.locator('.entry-row[data-eid]:visible').evaluateAll(a=>a.map(x=>x.dataset.eid));
assert.equal(items.length,5,JSON.stringify(items));
assert.ok(items.every(x=>/^p0/.test(x)));
assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
assert.ok(await chip.evaluate(e=>document.activeElement===e&&e.scrollWidth<=e.clientWidth+1));
const all=group.getByRole('button',{name:'ALL',exact:true});
await all.press('Enter');assert.equal(await chip.getAttribute('aria-pressed'),'false');
assert.equal(await all.getAttribute('aria-pressed'),'true');
assert.ok(await view.locator('.entry-row[data-eid]:visible').count()>items.length);
console.log('PASS',engine,width,items);
await p.close();}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
