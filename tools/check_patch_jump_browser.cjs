const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
if(!process.argv[2])throw Error('Usage: node tools/check_patch_jump_browser.cjs PREVIEW_URL');
const url=new URL('/',process.argv[2]).href;
const active=p=>p.evaluate(()=>document.activeElement.id||document.activeElement.tagName);
const focused=(p,id)=>p.waitForFunction(id=>document.activeElement.id===id,id);
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
try{
for(const width of [1280,390,320]){
const p=await b.newPage({viewport:{width,height:900}});
await p.route('**/*',req=>new URL(req.request().url()).origin===new URL(url).origin?req.continue():req.abort());
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(url);
const home=p.locator('#home-build-query'), patch=p.locator('#search-p100'), jump=p.getByRole('button',{name:'Jump to results'}), region=p.getByRole('region',{name:'Patch search results'});
await home.waitFor();assert.notEqual(await active(p),'home-build-query','no cold Home autofocus');
await p.locator('#hero-patch-action').press('Enter');await p.locator('#page-p100.active').waitFor();
assert.equal(new URL(p.url()).hash,'#patch=1.0.0');
await patch.fill('Feeding Frenzy II');await focused(p,'search-p100');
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
const copy=region.getByRole('button',{name:'Copy link to Feeding Frenzy II',exact:true});
assert.equal(await copy.evaluate(x=>x===document.activeElement),true);
assert.equal(await copy.getAttribute('title'),'Copy link');
assert.equal(await copy.locator('svg[aria-hidden="true"][focusable="false"] path').count(),1);
assert.ok(await copy.evaluate(el=>{
 const r=el.getBoundingClientRect(),icon=el.querySelector('svg').getBoundingClientRect(),row=el.closest('.entry-row').getBoundingClientRect();
 return icon.width>=14&&icon.height>=14&&icon.left>=r.left&&icon.right<=r.right&&r.left>=row.left&&r.right<=row.right&&document.documentElement.scrollWidth<=innerWidth+1;
}));
console.log(width+'px PASS 1 Tab to Jump + '+tabs+' more to exact gem control; result area scroll visible.');
await p.goBack();await p.locator('#page-overview.active').waitFor();await home.waitFor();
await p.goForward();await p.locator('#page-p100.active').waitFor();
await patch.fill('zzzz no real patch result qqqqq');
await focused(p,'search-p100');await p.keyboard.press('Tab');await p.keyboard.press('Space');assert.equal(await active(p),'container-p100');
await p.keyboard.press('Tab');assert.equal(await region.getByRole('button',{name:'Reset'}).evaluate(x=>x===document.activeElement),true);
await p.keyboard.press('Enter');await focused(p,'search-p100');
console.log(width+'px PASS Back and Forward preserve navigation; zero-result Jump reaches existing Reset.');
const cold=await b.newPage({viewport:{width,height:900}});
await cold.addInitScript(()=>{
 window.patchCopyAttempts=[];window.denyPatchCopy=false;
 Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{if(window.denyPatchCopy)throw Error('test clipboard denied');window.patchCopyAttempts.push(text);}}});
});
await cold.route('**/*',req=>new URL(req.request().url()).origin===new URL(url).origin?req.continue():req.abort());
await cold.goto(url+'#p100-sup-12-feeding-frenzy-ii');
await cold.locator('.entry-row.highlight[data-eid="p100-sup-12-feeding-frenzy-ii"]').waitFor();
assert.notEqual(await active(cold),'home-build-query');
await cold.locator('.entry-row.highlight details.gem-number-drawer summary').click();
await cold.locator('.gem-number-table tbody tr').first().waitFor();
assert.equal(await cold.locator('.gem-number-table tbody tr').count(),2);
console.log(width+'px PASS cold direct gem hash retains row and two numeric values.');
const coldCopy=cold.locator('.entry-row.highlight[data-eid="p100-sup-12-feeding-frenzy-ii"]').getByRole('button',{name:'Copy link to Feeding Frenzy II',exact:true});
const initialHistory=await cold.evaluate(()=>history.length),expectedUrl='https://kingofcasuals.github.io/#p100-sup-12-feeding-frenzy-ii';
await coldCopy.evaluate(el=>el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));
await coldCopy.press('Enter');
await cold.waitForFunction(()=>window.patchCopyAttempts.length===1);
assert.deepEqual(await cold.evaluate(()=>[window.patchCopyAttempts[0],location.hash,history.length]),[expectedUrl,'#p100-sup-12-feeding-frenzy-ii',initialHistory]);
await cold.waitForFunction(()=>document.querySelector('#guide-toast-announcement').textContent==='Direct link copied: #p100-sup-12-feeding-frenzy-ii');
assert.ok(await coldCopy.evaluate(el=>{const r=el.getBoundingClientRect();return document.activeElement===el&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}));
if(width===320){
 await cold.waitForFunction(()=>document.querySelector('#guide-toast-announcement').textContent===''&&!document.querySelector('#toast.show'));
 await cold.evaluate(()=>{window.denyPatchCopy=true;});
 const fallback=cold.waitForEvent('dialog').then(async d=>{try{assert.equal(d.type(),'prompt');assert.equal(d.message(),'Copy this direct link:');assert.equal(d.defaultValue(),expectedUrl);}finally{await d.dismiss();}});
 await Promise.all([fallback,coldCopy.press('Enter')]);
 assert.equal(await cold.evaluate(()=>window.patchCopyAttempts.length),1);
 assert.equal(await cold.locator('#guide-toast-announcement').textContent(),'');
 assert.equal(await coldCopy.evaluate(el=>document.activeElement===el),true);
}
assert.deepEqual(errs,[]);await cold.close();await p.close();
}
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});
