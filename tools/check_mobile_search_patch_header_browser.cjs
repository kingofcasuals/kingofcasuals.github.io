'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const current=new URL('/',process.argv[2]).href;
const baseline=process.argv[4]?new URL('/',process.argv[4]).href:null;
const cases=[['Agnar','[data-eid="p100-uni-2-agnar"]',true],['Arc','[data-eid="p100-checked-arc"]',true],['1.0.0 Arc','[data-eid="p100-checked-arc"]',false],['uniq daggers','[data-search-items]',false]];
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of process.argv[3]?[Number(process.argv[3])]:[320,390,1920]){
   async function measure(base,check){
    const p=await browser.newPage({viewport:{width,height:568},reducedMotion:'reduce'});
    try{
     await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
     await p.goto(base+'#page=search-roadmap');
     const results=p.locator('#container-global'),find=p.locator('#search-global');
     const out=[];
     for(const [query,selector,compact] of cases){
      await find.fill('');await p.waitForFunction(()=>!document.querySelector('#container-global.plain-typed-patch-query'));
      await find.fill(query);const row=results.locator(selector).first();await row.waitFor();
      await p.waitForFunction(({compact,query})=>document.querySelector('#search-global').value===query&&
       document.querySelector('#container-global').classList.contains('plain-typed-patch-query')===(compact||query==='uniq daggers'),{compact,query});
      const b=await row.boundingBox();
      const y=await p.evaluate(()=>scrollY);
      out.push(Math.round(b.y+y));
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      if(check&&query==='Agnar'){
       const header=results.locator('.patch-block > .patch-header').first();
       assert.ok(await header.locator('.release-date').isVisible());
       const links=header.locator('a');assert.equal(await links.count(),2);
       if(width<=600){
        for(const link of await links.all())assert.ok((await link.boundingBox()).height>=43);
        const info=await header.evaluate(el=>{
         const box=el.getBoundingClientRect(),title=el.querySelector('h3'),name=title.children[1];
         const fragments=[...title.querySelectorAll(':scope > :not(.emp-mini-stamp)'),...el.querySelectorAll('a,.release-date,.release-notes')]
          .flatMap(n=>[...n.getClientRects()]);
         return {height:box.height,title:name.textContent.trim(),version:title.querySelector('.ver-pill').textContent.trim(),
          tier:title.querySelector('.tier-pill').textContent.trim(),dates:el.querySelector('.release-notes').textContent.trim(),
          fits:fragments.length>=7&&fragments.every(r=>r.width>0&&r.left>=box.left-.5&&r.right<=box.right+.5)};
        });
        assert.ok(info.height<210,JSON.stringify(info));
        assert.equal(info.title,'Full Release — Conquerors of Wraeclast');
        assert.equal(info.version,'1.0.0');
        assert.equal(info.tier,'DEEPEST DIVE');
        assert.match(info.dates,/English copy dated:/);
        assert.ok(info.fits,JSON.stringify(info));
       }
       const roll=results.locator('.patch-summary-roll > summary').first();
       await roll.press('Enter');assert.ok(await roll.evaluate(e=>e.parentElement.open));
       await roll.press('Enter');assert.ok(!(await roll.evaluate(e=>e.parentElement.open)));
      }
     }
     return out;
    } finally {await p.close();}
   }
   const actual=await measure(current,true);
   if(baseline){
    const previous=await measure(baseline,false);
    const gains=actual.map((pos,i)=>previous[i]-pos);
    for(const [i,gain] of gains.entries()){
     if(width<=600&&cases[i][2])assert.ok(gain>=40,cases[i][0]+': '+gain);
     else assert.ok(Math.abs(gain)<=1,cases[i][0]+' unchanged: '+gain);
    }
    console.log('PASS',engine,width,JSON.stringify({previous,actual,gains}));
   }else console.log('PASS',engine,width,actual);
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
