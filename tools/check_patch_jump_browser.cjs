const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
if(!process.argv[2])throw Error('Usage: node tools/check_patch_jump_browser.cjs PREVIEW_URL');
const url=new URL('/',process.argv[2]).href;
const active=p=>p.evaluate(()=>document.activeElement.id||document.activeElement.tagName);
const focused=(p,id)=>p.waitForFunction(id=>document.activeElement.id===id,id);
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
try{
for(const width of [1280,390]){
const p=await b.newPage({viewport:{width,height:900}});
await p.route('**/*',req=>new URL(req.request().url()).origin===new URL(url).origin?req.continue():req.abort());
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(url);
const home=p.locator('#home-build-query'), patch=p.locator('#search-p100'), jump=p.getByRole('button',{name:'Jump to results'}), region=p.getByRole('region',{name:'Patch search results'});
await home.waitFor();assert.notEqual(await active(p),'home-build-query','no cold Home autofocus');
await home.fill('Feeding Frenzy II');await home.press('Enter');
await focused(p,'search-p100');
assert.equal(new URL(p.url()).hash,'#page=p100');
assert.equal(await patch.inputValue(),'Feeding Frenzy II');
await p.keyboard.press('Tab');
assert.equal(await jump.evaluate(n=>n===document.activeElement),true,'only one Tab to action');
await p.keyboard.press('Enter');
assert.equal(await active(p),'container-p100');
const areaInView=await region.evaluate(n=>{const r=n.getBoundingClientRect(), top=document.querySelector('.top-chrome'), mb=document.querySelector('.mobile-bar');const minimum=Math.max(getComputedStyle(top).position==='sticky'?top.getBoundingClientRect().bottom:0,mb.offsetHeight?mb.getBoundingClientRect().bottom:0);return r.top>=Math.floor(minimum)&&r.top<innerHeight;});
assert.equal(areaInView,true,'result start not obscured by sticky header');
let tabs=0,row;
do {await p.keyboard.press('Tab');tabs++;row=await p.evaluate(()=>document.activeElement?.closest('.entry-row')?.dataset.eid);} while(!row&&tabs<6);
assert.equal(row,'p100-sup-12-feeding-frenzy-ii');
assert.equal(await region.getByRole('button',{name:'Copy link to Feeding Frenzy II'}).evaluate(x=>x===document.activeElement),true);
console.log(width+'px PASS 1 Tab to Jump + '+tabs+' more to exact gem control; result area scroll visible.');
await p.goBack();
await focused(p,'home-build-query');
assert.equal(await home.inputValue(),'Feeding Frenzy II');
await p.goForward();
await p.locator('#page-p100.active').waitFor();
assert.notEqual(await active(p),'home-build-query');
await p.goBack();
await p.locator('#page-overview.active').waitFor();
assert.notEqual(await active(p),'home-build-query','focus restore one-shot; later back not stolen');
await home.fill('zzzz no real patch result qqqqq');await home.press('Enter');
await focused(p,'search-p100');await p.keyboard.press('Tab');await p.keyboard.press('Space');assert.equal(await active(p),'container-p100');
await p.keyboard.press('Tab');assert.equal(await region.getByRole('button',{name:'Reset'}).evaluate(x=>x===document.activeElement),true);
await p.keyboard.press('Enter');await focused(p,'search-p100');
console.log(width+'px PASS Back restores same query/focus once; Forward works; zero-result Jump reaches existing Reset.');
const cold=await b.newPage({viewport:{width,height:900}});
await cold.route('**/*',req=>new URL(req.request().url()).origin===new URL(url).origin?req.continue():req.abort());
await cold.goto(url+'#p100-sup-12-feeding-frenzy-ii');
await cold.locator('.entry-row.highlight[data-eid="p100-sup-12-feeding-frenzy-ii"]').waitFor();
assert.notEqual(await active(cold),'home-build-query');
await cold.locator('.entry-row.highlight details.gem-number-drawer summary').click();
await cold.locator('.gem-number-table tbody tr').first().waitFor();
assert.equal(await cold.locator('.gem-number-table tbody tr').count(),2);
console.log(width+'px PASS cold direct gem hash retains row and two numeric values.');
assert.deepEqual(errs,[]);await cold.close();await p.close();
}
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});
