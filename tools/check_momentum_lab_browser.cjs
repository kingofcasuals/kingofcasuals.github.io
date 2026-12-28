const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await browserType.launch({executablePath});
 try{
  for(const width of [390,2048]){
   const ctx=await b.newContext({viewport:{width,height:900}});
   await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const p=await ctx.newPage();p.setDefaultTimeout(9000);
   await p.goto(base+'#page=analytics',{waitUntil:'domcontentloaded'});
   const upcoming=p.locator('.momentum-change-group').filter({hasText:'New in 1.0'});
   const history=p.getByRole('heading',{name:'Who changed at the 1.0.0 launch?',exact:true});
   const chart=p.locator('#chart-ascendancy');
   const lab=p.locator('#momentum-lab');
   await history.waitFor();
   assert.equal((await p.locator('.nav-link[data-page="analytics"] > span').first().textContent()).trim(),'2. Patch Analysis');
   assert.match(await p.locator('.page-tab[data-page="analytics"]').textContent(),/Patch Analysis$/);
   assert.match(await p.locator('#pagerInfo').textContent(),/ — Patch Analysis$/);
   await p.getByRole('heading',{name:/^Patch Analysis\b/}).waitFor();
   assert.equal(await p.getByRole('heading',{name:'Optional Momentum Score',exact:true}).count(),1);
   const summary=upcoming.locator('summary');
   assert.match(await summary.textContent(),/Assassin.*Infiltrator.*Knight.*Master at Arms/);
   assert.match(await p.locator('.momentum-change-group').filter({has:p.locator('summary strong').getByText('Buffed',{exact:true})}).locator('summary').textContent(),/Titan/);
   await summary.press('Enter');
   assert.match(await upcoming.locator('ul').innerText(),/Assassin/);
   assert.equal(await chart.isVisible(),false);
   const scoreScope=lab.getByText('This ranks patch changes, not build strength, popularity, gear cost or difficulty.',{exact:true});
   assert.equal(await scoreScope.count(),1);
   assert.equal(await scoreScope.isVisible(),false);
   await lab.locator(':scope > summary').click();
   await chart.waitFor();
   assert.match(await lab.innerText(),/This ranks patch changes, not build strength, popularity, gear cost or difficulty\./);
   assert.equal(await scoreScope.isVisible(),true);
   assert.equal(await chart.getByRole('link',{name:/Assassin patch history/}).count(),0);
   assert.match(await lab.innerText(),/Open “View Ascendancy score calculations” to see how each score was calculated/);
   const calculations=lab.locator('details.chart-data-fallback > summary').filter({hasText:/^View Ascendancy score calculations$/});
   await calculations.press('Enter');
   assert.equal(await calculations.locator('xpath=..').getAttribute('open'),'');
   await calculations.press('Enter');
   const titan=chart.getByRole('link',{name:/Titan patch history/});
   const defaultTitan=await titan.getAttribute('aria-label');
   const buff=lab.getByRole('slider',{name:'Score points per listed buff'});
   const defaultBuff=await buff.inputValue();
   await buff.fill('25');
   assert.notEqual(await titan.getAttribute('aria-label'),defaultTitan);
   const reset=lab.getByRole('button',{name:'Reset to defaults'});
   await reset.evaluate(button=>{
    const probe=window.__momentumResetPointer=[];
    for(const type of ['pointerdown','pointerup','click']){
     document.addEventListener(type,event=>{
      probe.push({type,trusted:event.isTrusted,onReset:event.composedPath().includes(button),
       target:event.target.tagName,x:event.clientX,y:event.clientY,scrollY:scrollY});
     },{capture:true,once:true});
    }
    button.scrollIntoView({block:'center',behavior:'instant'});
   });
   // The disclosure and slider focus can move the viewport before the player clicks.
   // Wait until two successive pairs of painted frames agree that the button owns its center point.
   await reset.evaluate(button=>new Promise((resolve,reject)=>{
    let prev=null,pairs=0,frames=0;
    const sample=()=>{
     const r=button.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
     const hit=button.contains(document.elementFromPoint(x,y)),here=[x,y,scrollX,scrollY];
     pairs=hit&&prev&&here.every((v,i)=>Math.abs(v-prev[i])<0.5)?pairs+1:0;
     if(pairs>=2)return resolve();
     if(++frames>=90)return reject(new Error('Reset center did not settle: '+JSON.stringify({hit,here})));
     prev=here;requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
   }));
   await reset.click();
   const pointer=await p.evaluate(()=>window.__momentumResetPointer);
   const settled={pointer,slider:await buff.inputValue(),score:await titan.getAttribute('aria-label')};
   assert.deepEqual(pointer.map(x=>[x.type,x.trusted,x.onReset]),
    [['pointerdown',true,true],['pointerup',true,true],['click',true,true]],JSON.stringify(settled));
   assert.equal(settled.slider,defaultBuff,JSON.stringify(settled));
   assert.equal(settled.score,defaultTitan,JSON.stringify(settled));
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   const assassin=upcoming.getByRole('link',{name:'Assassin patch history',exact:true});
   const assassinPanel='asc-history-cls-shadow-Assassin';
   assert.equal(await assassin.count(),1);
   assert.equal(await assassin.getAttribute('href'),'#'+assassinPanel);
   await assassin.click();
   await p.waitForURL(u=>u.hash==='#'+assassinPanel);
   await p.locator('#page-classes.active #cls-shadow .asc-head[aria-controls="'+assassinPanel+'"][aria-expanded="true"]').waitFor();
   assert.doesNotMatch(await p.locator('#cls-shadow').innerText(),/\d+\/100/);
   await p.goBack();await history.waitFor();
   assert.equal(await upcoming.getAttribute('open'),'');
   // Lich's launch wording-only record and the later Eternal Life nerf
   // are different patches. Preserve the exact link and keyboard return.
   const lichGroup=p.locator('.momentum-change-group').filter({has:p.locator('summary strong').getByText('No direct change noted in 1.0.0',{exact:true})});
   await lichGroup.locator(':scope > summary').press('Enter');
   const lichLink=lichGroup.getByRole('link',{name:'Lich patch history',exact:true});
   assert.equal(await lichLink.count(),1);assert.equal(await lichLink.getAttribute('href'),'#asc-history-cls-witch-Lich');
   assert.match(await lichLink.locator('xpath=ancestor::li[1]').innerText(),/Price of Power still gives 40% more damage.*Wording only.*Abyssal Lich’s Umbral Soul changes are separate/s);
   await lichLink.press('Enter');await p.waitForURL(u=>u.hash==='#asc-history-cls-witch-Lich');
   const lich=p.locator('#page-classes.active #cls-witch .asc-head[aria-controls="asc-history-cls-witch-Lich"][aria-expanded="true"]');
   await lich.waitFor();const lichBadge=lich.locator('[data-asc-verdict-patch="1.0.0c"]');
   assert.equal(await lichBadge.innerText(),'1.0.0c · NERF');
   await p.waitForFunction(()=>{const e=document.querySelector('#page-classes.active #cls-witch .asc-head[aria-controls="asc-history-cls-witch-Lich"]');const r=e?.getBoundingClientRect();return r&&document.activeElement===e&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));});
   const steps=p.locator('#asc-history-cls-witch-Lich .asc-step');
   assert.deepEqual(await steps.locator('.p-tag').allTextContents(),['[0.2.0]','[1.0.0]','[1.0.0c]','[1.0.1]']);
   assert.deepEqual(await steps.locator('.badge').allTextContents(),['NEW','UNTOUCHED','NERF','UNTOUCHED']);
   assert.match(await steps.nth(2).innerText(),/Eternal Life no longer lets you use skills whose Life cost cannot be paid/);
   assert.equal(await steps.nth(2).getByRole('link',{name:'GGG 1.0.0c notes ↗',exact:true}).getAttribute('href'),'https://pathofexile2.com/community/post/12865');
   assert.match(await steps.nth(3).innerText(),/No node changes/);
   await p.goBack();await history.waitFor();assert.equal(await lichGroup.getAttribute('open'),'');
   await p.waitForFunction(()=>{const e=document.querySelector('#momentum-changes-list a[data-momentum-change="Lich"]');const r=e?.getBoundingClientRect();return r&&document.activeElement===e&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));});
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   console.log('PASS '+engine+' '+width+'px: names first, no debut score, optional math, keyboard control and native history');
   await ctx.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
