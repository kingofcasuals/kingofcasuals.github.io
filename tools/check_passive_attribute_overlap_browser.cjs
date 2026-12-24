async function checkVersion(archive){
'use strict';
const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]: browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL(archive?'/passive-map/'+'preview-1.0.0.html':'/passive-map/',process.argv[2]).href;
const share='#build=2.'+(archive?'367fdb33de88dbc23712f27d787c1f716a5d7813d4e86d26bcfc126e880587d5':'e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a')+'.WyI0IiwiU2hhZG93MSIsbnVsbCxbIjEwMzY0IiwiMTcyNDgiLCI1NTM0MiJdLFtbIjE3MjQ4IiwiaSJdLFsiNTUzNDIiLCJpIl1dLCJpIl0';
return (async()=>{
 const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
 try{
  for(const [width,height] of [[1363,936],[1920,1080]]){
   const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
   try{
    const origin=new URL(base).origin;
    await p.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    await p.addInitScript(()=>document.addEventListener('pointerdown',e=>{
     const key=e.target.closest('[data-attribute-pick]')?.dataset.attributePick;
     if(key)window.lastAttributePointer=[key,e.isTrusted];
    },true));
    const summary=p.locator('#planner-summary'),picked=summary.locator('details[data-key=picked] > summary');
    const details=p.locator('#planner-passive-details');
    const wanted=key=>p.locator('#planner-detail-attribute [data-attribute-pick='+key+']');
    const chooser=p.locator('#planner-detail-attribute .planner-attribute-choice');
    const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    await p.goto(base+share);await picked.waitFor();
    if(!(await picked.evaluate(e=>e.parentElement.open)))await picked.click();
    await p.getByRole('button',{name:'Highlight Attribute · Intelligence (node 17248) on map',exact:true}).click();
    await p.waitForFunction(()=>document.activeElement.matches('#node h2')&&document.querySelector('.planner-attribute-choice')?.dataset.attribute==='i');
    await wanted('d').evaluate(e=>{
     const r=e.getBoundingClientRect(),s=document.querySelector('#planner-summary');
     // Scroll the real control into the vertical area occupied by the old sticky card.
     window.scrollTo({top:scrollY+r.top+r.height/2-(12+s.offsetHeight-48),behavior:'instant'});
    });
    for(const [key,name] of [['d','Dexterity'],['s','Strength']]){
     await settle();const button=wanted(key);
     const pos=await button.evaluate(e=>{const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,h=document.elementFromPoint(x,y);
      return {x,y,hit:e.contains(h),blocking:h?.closest('.planner-pick')?.textContent??h?.id??null};});
     A.ok(pos.hit,engine+' '+width+' real Attribute control blocked: '+JSON.stringify(pos));
     await p.mouse.click(pos.x,pos.y);
     await p.waitForFunction(k=>document.querySelector('.planner-attribute-choice')?.dataset.attribute===k,key);
     A.deepEqual(await p.evaluate(()=>window.lastAttributePointer),[key,true]);
     A.equal(await button.getAttribute('aria-pressed'),'true');
     A.equal(await chooser.innerText(),'Selected: '+name);
     A.equal(await summary.locator('.planner-pick').count(),3);
     const ar=async id=>await summary.locator('[data-planner-focus="node:'+id+'"]').getAttribute('aria-label');
     A.ok(['Highlight Attribute · '+name+' on map','Highlight Attribute · '+name+' (node 17248) on map'].includes(await ar('17248')));
     A.ok(['Highlight Attribute · Intelligence on map','Highlight Attribute · Intelligence (node 55342) on map'].includes(await ar('55342')));
     const draft=await p.evaluate(()=>history.state.kocPlannerDraft);
     const [,,,,attributes]=JSON.parse(Buffer.from(draft.split('.')[2],'base64url').toString());
     A.deepEqual(attributes,[['17248',key],['55342','i']]);
    }
    await details.locator(':scope > summary').press('Enter');
    A.equal(await details.evaluate(e=>e.open),false);
    A.equal(await summary.evaluate(e=>getComputedStyle(e).position),'sticky');
    await p.getByRole('button',{name:'Highlight Attack Damage on map',exact:true}).click();
    A.equal(await summary.evaluate(e=>getComputedStyle(e).position),'sticky');
    console.log('PASS',engine,width+'×'+height,'trusted Attribute clicks preserve picks; closing details restores sticky stats');
   }finally{await p.close();}
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

}
(async()=>{for(const archive of [true,false]){console.log("Planner version",archive?"1.0 archive":"1.0.1 current");await checkVersion(archive);if(process.exitCode)break;}})().catch(e=>{console.error(e);process.exitCode=1;});
