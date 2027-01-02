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
      if(check&&width<=680){
       const coverage=p.locator('#global-coverage-details');
       assert.equal(await coverage.isVisible(),query==='1.0.0 Arc');
       assert.equal(await coverage.locator('#global-scope-copy').isVisible(),false);
       if(compact)assert.equal(await p.locator('#global-scope-hint').innerText(),'Patch notes and 1.0 game-file records are labeled separately.');
      }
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
       assert.equal(await roll.evaluate(e=>getComputedStyle(e,'::after').content.replace(/^"|"$/g,'')),'Show ▾');
       await roll.press('Enter');assert.ok(await roll.evaluate(e=>e.parentElement.open));
       assert.equal(await roll.evaluate(e=>getComputedStyle(e,'::after').content.replace(/^"|"$/g,'')),'Hide ▴');
       await roll.press('Enter');assert.ok(!(await roll.evaluate(e=>e.parentElement.open)));
       assert.equal(await roll.evaluate(e=>getComputedStyle(e,'::after').content.replace(/^"|"$/g,'')),'Show ▾');
      }
     }
     if(width>680){
      const coverage=p.locator('#global-coverage-details');
      const coverageTitle=coverage.locator(':scope > summary');
      const count=p.locator('#count-global');
      const exactCases=[
       ['Rapid Attacks III',['p100-sup-rem-rapid-attacks-iii']],
       ['Client crash',['p101-hf4-client-crashes']],
       ['Magma Barrier',['p100-sk-11','p050-sk-magma-barrier']]
      ];
      const patchMeta={
       'p100-sup-rem-rapid-attacks-iii':['1.0.0','DEEPEST DIVE','Released: Dec 11, 2026',['https://pathofexile2.com/community/post/683','https://poe2db.tw/us/Version_1.0.0']],
       'p101-hf4-client-crashes':['1.0.1','PATCH','Released: Dec 23, 2026',['https://pathofexile2.com/community/post/24252']],
       'p100-sk-11':['1.0.0','DEEPEST DIVE','Released: Dec 11, 2026',['https://pathofexile2.com/community/post/683','https://poe2db.tw/us/Version_1.0.0']],
       'p050-sk-magma-barrier':['0.5.0','DEEP DIVE','Released: May 29, 2026',['https://www.pathofexile.com/forum/view-thread/3932540']]
      };
      for(const [query,ids] of exactCases){
       await find.fill(query);
       await p.waitForFunction(({query,ids})=>document.querySelector('#search-global').value===query&&
        JSON.stringify([...document.querySelectorAll('#container-global .entry-row')].map(r=>r.dataset.eid))===JSON.stringify(ids),{query,ids});
       assert.equal(await count.innerText(),'Showing 1–'+ids.length+' of '+ids.length+' matches');
       const first=results.locator('.entry-row').first();
       const closed=await first.evaluate(el=>el.getBoundingClientRect().top+scrollY);
       out.push(Math.round(closed));
       if(!check)continue;
       assert.ok(await coverageTitle.isVisible());
       assert.equal(await coverage.evaluate(el=>el.open),false);
       const visit=await p.evaluate(()=>({hash:location.hash,depth:history.length}));
       await coverageTitle.press('Enter');
       assert.ok(await coverage.evaluate(el=>el.open&&el.firstElementChild===document.activeElement));
       const copy=coverage.locator('#global-scope-copy');
       assert.ok(await copy.isVisible());
       assert.match(await copy.innerText(),/^\d+ patch records total · \d+ documented · \d+ gem records with GGG patch-note values · \d+ gem records with numbers from any version/);
       assert.equal(await copy.innerText(),await coverage.evaluate(el=>el.parentElement.dataset.fullCopy));
       const expanded=await first.evaluate(el=>el.getBoundingClientRect().top+scrollY);
       assert.ok(expanded-closed>=10,JSON.stringify({query,closed,expanded}));
       await coverageTitle.press('Space');assert.equal(await coverage.evaluate(el=>el.open),false);
       assert.deepEqual(await p.evaluate(()=>({hash:location.hash,depth:history.length})),visit);
       assert.equal(await count.innerText(),'Showing 1–'+ids.length+' of '+ids.length+' matches');
       assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
       for(const control of ['#search-global','#cat-global','#source-global','#global-reset','#count-global']){
        assert.ok(await p.locator(control).isVisible(),control+' remains directly accessible');
       }
       for(const row of await results.locator('.entry-row').all()){
        const block=row.locator('xpath=ancestor::section[contains(@class,"patch-block")]');
        const header=block.locator(':scope > .patch-header');
        const expected=patchMeta[await row.getAttribute('data-eid')];
        assert.deepEqual([await header.locator('.ver-pill').innerText(),await header.locator('.tier-pill').innerText(),await header.locator('.release-date').innerText(),await header.locator('a').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href')))],expected);
        for(const part of await header.locator('.ver-pill,.tier-pill,.release-date,a').all())assert.ok(await part.isVisible());
        const roll=block.locator('.patch-summary-roll > summary');
        assert.equal(await roll.evaluate(e=>getComputedStyle(e,'::after').content.replace(/^"|"$/g,'')),'Show ▾');
        await roll.press('Enter');assert.ok(await roll.evaluate(el=>el.parentElement.open));
        assert.equal(await roll.evaluate(e=>getComputedStyle(e,'::after').content.replace(/^"|"$/g,'')),'Hide ▴');
        await roll.press('Space');assert.equal(await roll.evaluate(el=>el.parentElement.open),false);
        assert.equal(await roll.evaluate(e=>getComputedStyle(e,'::after').content.replace(/^"|"$/g,'')),'Show ▾');
       }
      }
      if(check){
      const scope=p.locator('#source-global'),summary=p.locator('#global-scope-summary');
      const hiddenTotals=async()=>{
       assert.ok(await coverage.isVisible());assert.equal(await coverage.evaluate(e=>e.open),false);
       const copy=coverage.locator('#global-scope-copy');
       assert.equal(await copy.isVisible(),false);
       assert.doesNotMatch(await summary.innerText(),/patch records total/);
       await coverageTitle.press('Enter');
       assert.ok(await coverage.evaluate(e=>e.open&&e.firstElementChild===document.activeElement));
       assert.ok(await copy.isVisible());assert.match(await copy.innerText(),/patch records total/);
       assert.equal(await copy.innerText(),await coverage.evaluate(e=>e.parentElement.dataset.fullCopy));
       await coverageTitle.press('Space');assert.equal(await coverage.evaluate(e=>e.open),false);
      };
      await scope.selectOption('ALL_NUMBERS');await hiddenTotals();
      assert.match(await summary.innerText(),/Across the guide, 583 named gems have selected current numbers\. Open “Current gem stats · 1\.0\.1” in Details\. This filter also includes older numbers\./);
      await scope.selectOption('DRAFT');await hiddenTotals();
      await scope.selectOption('ALL');
      await find.fill('1.0.0 Magma Barrier');
      await p.waitForFunction(()=>document.querySelector('#search-global').value==='1.0.0 Magma Barrier'&&
       !document.querySelector('#container-global').classList.contains('plain-typed-patch-query')&&
       JSON.stringify([...document.querySelectorAll('#container-global .entry-row')].map(r=>r.dataset.eid))==='["p100-sk-11"]');
      await hiddenTotals();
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
     if(i>=cases.length){assert.ok(width>680&&gain>=12,['Rapid Attacks III','Client crash','Magma Barrier'][i-cases.length]+': '+gain);continue;}
     if(width<=600&&cases[i][2])assert.ok(gain>=40,cases[i][0]+': '+gain);
     else if(width>680&&cases[i][2])assert.ok(gain>=12,cases[i][0]+' desktop compact: '+gain);
     else if(cases[i][0]==='1.0.0 Arc')assert.ok(gain>=12,cases[i][0]+' optional coverage: '+gain);
     else assert.ok(Math.abs(gain)<=1,cases[i][0]+' unchanged: '+gain);
    }
    console.log('PASS',engine,width,JSON.stringify({previous,actual,gains}));
   }else console.log('PASS',engine,width,actual);
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
