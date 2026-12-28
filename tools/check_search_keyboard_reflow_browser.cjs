'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browser=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
const failures=[];
async function position(p){
 return p.evaluate(async()=>{
  for(let i=0;i<3;i++)await new Promise(requestAnimationFrame);
  const el=document.activeElement,r=el.getBoundingClientRect(),x=r.left+r.width/2;
  return {name:el.getAttribute('aria-label')||el.textContent.trim().slice(0,35),
   visible:[r.top+2,r.bottom-2].every(y=>el.contains(document.elementFromPoint(x,y))),
   top:r.top,bottom:r.bottom,y:scrollY};
 });
}
(async()=>{
 const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{
  for(const [category,term,id] of [['Support Gems','Feeding Frenzy II','p100-sup-12-feeding-frenzy-ii'],['Skills','Arc','p100-checked-arc']]){
   const p=await b.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
   p.setDefaultTimeout(10000);
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
   const query=p.locator('#search-global'),row=p.locator('#container-global .entry-row[data-eid="'+id+'"][data-entry-rail]'),opener=row.locator('.toggle-label');
   await p.locator('#cat-global').selectOption(category);
   await query.fill(term);
   // Results are grouped by patch, so a newer prefix match (Archon of Chayula)
   // can precede the exact Arc record. Exercise the real named rail, not that row.
   await p.waitForFunction(({id,term})=>{
    const rows=document.querySelectorAll('#container-global .entry-row[data-eid="'+id+'"][data-entry-rail]');
    const label=rows[0]?.querySelector('.toggle-label')?.getAttribute('aria-label');
    return rows.length===1&&(label==='Details for '+term||label==='Details for '+term+', Patch 1.0.0');
   },{id,term});
   assert.equal(await opener.count(),1);
   await query.click();
   for(let i=0;i<30&&!await opener.evaluate(el=>el===document.activeElement);i++)await p.keyboard.press('Tab');
   assert.ok(await opener.evaluate(el=>el===document.activeElement));
   const before=await position(p);
   await p.keyboard.press('Enter');
   await row.locator('.entry-rail-close').waitFor();
   assert.equal(await p.locator('#container-global .entry-rail-selected.open').count(),1);
   assert.equal(await p.locator('#container-global .entry-rail-selected.open').getAttribute('data-eid'),id);
   assert.ok(await opener.evaluate(el=>el===document.activeElement));
   const opened=await position(p);
   if(!opened.visible)failures.push([term,opened]);
   await p.keyboard.press('Tab');
   // Firefox also puts the scrollable region itself in the Tab order.
   if(await p.evaluate(()=>document.activeElement.matches('.entry-detail')))await p.keyboard.press('Tab');
   assert.ok(await p.evaluate(()=>document.activeElement.matches('.entry-rail-close')));
   let chips=0;
   for(let i=0;i<30;i++){
    await p.keyboard.press('Shift+Tab');
    const kind=await p.evaluate(()=>document.activeElement.matches('[data-vgroup="global"] button')?'chip':document.activeElement.id);
    if(kind==='search-global')break;
    if(kind==='chip'){
     chips++;
     const now=await position(p);
     if(!now.visible)failures.push([term,now]);
    }
   }
   assert.equal(chips,8);
   await p.goBack();
   await p.waitForFunction(()=>document.activeElement.matches('#container-global .toggle-label[aria-expanded="false"]'));
   assert.ok(await opener.evaluate(el=>el===document.activeElement));
   const back=await position(p);
   assert.ok(back.visible&&Math.abs(back.top-before.top)<3,JSON.stringify({term,before,back}));
   await p.close();
  }
  assert.deepEqual(failures,[],'obscured focus: '+JSON.stringify(failures));
  console.log('PASS: keyboard Details, all eight verdicts in reverse and Back in Skills and Supports.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
