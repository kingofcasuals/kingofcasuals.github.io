'use strict';
const A=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');const base=new URL('/',process.argv[2]).href;
(async()=>{const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE}); try{
for(const width of [320,390,1920]){
 const p=await b.newPage({viewport:{width,height:820},reducedMotion:'reduce'});
 try{
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.goto(base+'#page=analytics');const ana=p.locator('#page-analytics.active');
  const draw=ana.locator('.coverage-drawer');
  await draw.waitFor();
  A.equal(await draw.getAttribute('open'),null);
  A.equal(await draw.locator(':scope > summary').innerText(),'Find what changed');
  A.ok(await ana.evaluate(root=>{
   const head=root.querySelector(':scope > .sec-head'),drawer=root.querySelector(':scope > .coverage-drawer'),label=root.querySelector(':scope > #analytics-retrospective-title'),grid=root.querySelector(':scope > .charts-grid'),changes=root.querySelector(':scope > .momentum-changes');
   return head?.nextElementSibling===drawer&&drawer?.nextElementSibling===changes&&changes?.nextElementSibling===label&&label?.nextElementSibling===grid
    &&drawer instanceof HTMLDetailsElement&&!drawer.open&&label.tagName==='H3'&&label.innerText==='Retrospective charts'&&label.tabIndex===-1
    &&grid.getAttribute('role')==='group'&&grid.getAttribute('aria-labelledby')===label.id
    &&grid.children.length===2&&[...grid.children].every(c=>c.classList.contains('chart-card'))
    &&grid.children[0].contains(root.querySelector('#chart-volatility'))&&grid.children[1].contains(root.querySelector('#chart-growth'))
    &&root.querySelectorAll('.coverage-drawer').length===1&&root.querySelectorAll('#analytics-retrospective-title').length===1;
  }),'current answer links precede historical charts; original group and default state retained');
  // Keep the old inventory and campaign endpoints as data checks, and the
  // actual player-facing expansion graph/table as the rendered witness.
  A.deepEqual(await p.evaluate(()=>{
   const oldest=DATA.patches.find(q=>q.ver==='0.1.0'),launch=DATA.patches.find(q=>q.ver==='1.0.0');
   const count100=DATA.entries.filter(e=>isFullReleaseVersion(e.ver)).length;
   return [DATA.patches.length,oldest.classes,launch.classes,launch.ascendancies,oldest.acts,launch.acts,
     DATA.entries.length,count100,DATA.entries.length-count100,DATA.entries.filter(isChecked).length,DATA.entries.filter(e=>!isChecked(e)).length];
  }),[12,6,10,26,3,6,1577,1200,377,1567,10]);
  const growth=ana.locator('#growth-data-table');
  await growth.locator(':scope > summary').press('Enter');
  const growthTable=growth.getByRole('table',{name:'View expansion chart data'});
  await growthTable.waitFor();
  const rowValues=async ver=>growthTable.locator('tbody tr').filter({has:p.getByRole('rowheader',{name:ver,exact:true})}).locator('td').allTextContents();
  A.deepEqual(await rowValues('0.1.0'),['12','6','3']);
  A.deepEqual(await rowValues('1.0.0'),['26','10','6']);
  await ana.locator('#chart-volatility [data-patch-plot="1.0.1"]').waitFor({state:'attached'});
  await growth.locator(':scope > summary').press('Enter');
  await draw.locator(':scope > summary').press('Enter');
  A.notEqual(await draw.getAttribute('open'),null);
  A.equal(await draw.locator('.kpi,.kpi-grid').count(),0);
  A.doesNotMatch(await draw.innerText(),/Checked entries|Draft records|Campaign Scope|Patches Tracked/i);
  const lookup=[
   ['Current and launch patch notes →','p100'],
   ['Class and Ascendancy changes →','classes'],
   ['Skills, gear and mechanics →','search-roadmap'],
   ['Older Early Access notes →','archive']
  ];
  A.equal(await draw.getByRole('link').count(),lookup.length);
  for(const [label,id] of lookup){
   const link=draw.getByRole('link',{name:label,exact:true});
   A.equal(await link.getAttribute('href'),'#page='+id);
   await link.scrollIntoViewIfNeeded();
   A.ok(await link.evaluate(n=>{const r=n.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return r.height>=44&&r.width>=44&&r.left>=-.5&&r.right<=innerWidth+.5&&x>=0&&x<innerWidth&&y>=0&&y<innerHeight&&n.contains(document.elementFromPoint(x,y));}),label+' is a visible touch target');
   await link.press('Enter');
   await p.locator('#page-'+id+'.active').waitFor();
   A.equal(new URL(p.url()).hash,'#page='+id);
   await p.goBack();
   await draw.waitFor();
   A.equal(new URL(p.url()).hash,'#page=analytics');
   A.notEqual(await draw.getAttribute('open'),null);
  }
  // Selected 1.0.1 entries count as a tracked patch, not an expansion.
  A.equal(await p.evaluate(()=>DATA.patches.filter(q=>q.ver==='1.0.1'&&q.partial_index===true).length),1);
  await p.goto(base+'#skill-synergy');
  const picker=p.locator('#page-p100.active #skill-synergy-picker[open]'); const summary=picker.locator('summary');await summary.waitFor();
  const main=picker.locator('#synergy-weapon'), swap=picker.locator('#synergy-swap'), skill=picker.locator('#synergy-skill');
  await main.selectOption('bow');await swap.selectOption('crossbow');await skill.selectOption('picker-glacial-bolt');
  const result=picker.locator('#synergy-result');A.match(await result.innerText(),/set 2 only: switch to crossbow/i);
  const link=picker.locator('#synergy-browse-classes');await link.press('Enter');
  await p.locator('#page-classes.active').waitFor();A.equal(new URL(p.url()).hash,'#page=classes');
  await p.goBack();await summary.waitFor();A.equal(new URL(p.url()).hash,'#skill-synergy');
  A.deepEqual([await main.inputValue(),await swap.inputValue(),await skill.inputValue()],['bow','crossbow','picker-glacial-bolt']);
  A.match(await result.innerText(),/set 2 only: switch to crossbow/i);
  console.log('PASS',e,width,'explicit Analytics endpoints and exact Picker choices preserved through Browse classes + Back');
 }finally{await p.close()}
}
}finally{await b.close()}})().catch(x=>{console.error(x);process.exitCode=1});
