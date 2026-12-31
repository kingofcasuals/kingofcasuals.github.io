'use strict';
const A=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');const base=new URL('/',process.argv[2]).href;
(async()=>{const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE}); const analyticsTrace=[];try{
for(const width of [320,390,1920]){
 const p=await b.newPage({viewport:{width,height:820},reducedMotion:'reduce'});
 try{
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.goto(base+'#page=analytics');const ana=p.locator('#page-analytics.active');
  const draw=ana.locator('.coverage-drawer');
  await draw.waitFor();
  A.equal(await draw.getAttribute('open'),null);
  A.equal(await draw.locator(':scope > summary').innerText(),'Find what changed');
  const closedCue=await draw.locator(':scope > summary > .roll-cue').evaluate(e=>{const s=getComputedStyle(e,'::after');return [s.content.replace(/^"|"$/g,''),e.closest('details').open,s.transform];});
  A.deepEqual(closedCue.slice(0,2),['',false]);A.notEqual(closedCue[2],'none');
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
  const openCue=await draw.locator(':scope > summary > .roll-cue').evaluate(e=>{const s=getComputedStyle(e,'::after');return [s.content.replace(/^"|"$/g,''),e.closest('details').open,s.transform];});
  A.deepEqual(openCue.slice(0,2),['',true]);A.notEqual(openCue[2],'none');A.notEqual(openCue[2],closedCue[2]);
  A.equal(await draw.locator('.kpi,.kpi-grid').count(),0);
  A.doesNotMatch(await draw.innerText(),/Checked entries|Draft records|Campaign Scope|Patches Tracked/i);
  const lookup=[
   ['Current and launch patch notes →','p100'],
   ['Class and Ascendancy changes →','classes'],
   ['Skills, gear and mechanics →','search-roadmap'],
   ['Older Early Access notes →','archive']
  ];
  A.equal(await draw.getByRole('link').count(),lookup.length);
  // Passive evidence only. This does not authorize any product focus behavior.
  // All route and event labels are finite fixture values; opaque entry keys
  // become local equality IDs, never raw keys or document/user data.
  try{
   await p.evaluate(()=>{
    const ids=['analytics','p100','classes','search-roadmap','archive'];
    const channels=ids.slice(1),records=Object.fromEntries(channels.map(id=>[id,[]])),dropped=Object.fromEntries(channels.map(id=>[id,0]));
    const anchor=id=>document.querySelector('#page-analytics .coverage-drawer a[href="#page='+id+'"]');
    const anchorId=node=>node?channels.find(id=>anchor(id)===node)||null:null;
    const route=value=>{
     if(typeof value!=='string'||!value)return 'unavailable';
     try{const u=new URL(value,location.href);return u.origin===location.origin&&u.pathname===location.pathname&&u.search===location.search?
      ids.find(id=>u.hash==='#page='+id)||'other':'other';}catch{return 'unavailable';}
    };
    const keys=new Map();let issue=null,intent=null,sequence=0;
    const key=value=>{
     if(typeof value!=='string'||!value)return null;
     if(!keys.has(value)){if(keys.size>=24)return null;keys.set(value,keys.size+1);}
     return keys.get(value);
    };
    const entry=e=>e?[route(e.url),Number.isInteger(e.index)?e.index:null,key(e.key),typeof e.sameDocument==='boolean'?e.sameDocument:null]:null;
    const nav=window.navigation,available=Boolean(nav&&typeof nav.entries==='function');
    const snapshot=()=>{
     const active=document.activeElement;
     const focus=active===document.body?'body':anchorId(active)||'other';
     let entries=null;
     if(available){
      try{const current=nav.currentEntry,all=nav.entries();entries=current?[entry(current),entry(all[current.index-1]),entry(all[current.index+1])]:null;}
      catch{issue='entry-read-unavailable';}
     }
     return [route(location.href),focus,entries];
    };
    const guard=new AbortController(),options={capture:true,passive:true,signal:guard.signal};
    const record=(phase,event,extra={})=>{
     if(!intent)return;
     if(records[intent].length>=24){dropped[intent]=Math.min(1000,dropped[intent]+1);return;}
     try{records[intent].push([++sequence,phase,event?.isTrusted===true,...snapshot(),extra]);}
     catch{issue='event-read-unavailable';}
    };
    window.addEventListener('keydown',event=>{
     const id=anchorId(event.target);
     if(event.key==='Enter'&&id){intent=id;record('keydown',event,{exactAnchor:document.activeElement===anchor(id),prevented:event.defaultPrevented});}
    },options);
    window.addEventListener('click',event=>{
     if(!intent)return;
     record('click',event,{exactAnchor:event.target===anchor(intent),detail:Number.isInteger(event.detail)?event.detail:null,prevented:event.defaultPrevented});
    },options);
    if(available){
     nav.addEventListener('navigate',event=>{
      const type=['push','replace','reload','traverse'].includes(event.navigationType)?event.navigationType:'unavailable';
      record('navigate',event,{type,sameDocument:typeof event.destination?.sameDocument==='boolean'?event.destination.sameDocument:null,
       hashChange:typeof event.hashChange==='boolean'?event.hashChange:null,exactSource:!!event.sourceElement&&event.sourceElement===anchor(intent),
       source:event.sourceElement==null?'none':anchorId(event.sourceElement)||'other',
       target:route(event.destination?.url),prevented:event.defaultPrevented,
       destinationKey:key(event.destination?.key),destinationIndex:Number.isInteger(event.destination?.index)?event.destination.index:null});
     },options);
     nav.addEventListener('currententrychange',event=>record('currententrychange',event,{
      type:['push','replace','reload','traverse'].includes(event.navigationType)?event.navigationType:'unavailable',from:entry(event.from)}),options);
    }
    for(const type of ['popstate','hashchange']){
     const extra=event=>type==='hashchange'?{oldRoute:route(event.oldURL),newRoute:route(event.newURL)}:{};
     window.addEventListener(type,event=>record(type+'-capture',event,extra(event)),options);
     window.addEventListener(type,event=>record(type+'-bubble',event,extra(event)),{...options,capture:false});
    }
    window.addEventListener('focusin',event=>record('focusin',event,{target:anchorId(event.target)||'other'}),options);
    window.__kocAnalyticsPassiveTrace=()=>{
     guard.abort();
     const result={available,issue,records,dropped,final:snapshot()};
     delete window.__kocAnalyticsPassiveTrace;
     return result;
    };
   });
  }catch{/* Diagnostic unavailability must not change the native oracle. */}
  for(const [label,id] of lookup){
   const link=draw.getByRole('link',{name:label,exact:true});
   A.equal(await link.getAttribute('href'),'#page='+id);
   await link.scrollIntoViewIfNeeded();
   A.ok(await link.evaluate(n=>{const r=n.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return r.height>=44&&r.width>=44&&r.left>=-.5&&r.right<=innerWidth+.5&&x>=0&&x<innerWidth&&y>=0&&y<innerHeight&&n.contains(document.elementFromPoint(x,y));}),label+' is a visible touch target');
   await link.evaluate(a=>{
    a.addEventListener('click',event=>{
     const r=a.getBoundingClientRect(),entry=navigation.currentEntry;
     a.kocDrawerOrigin={trusted:event.isTrusted,focused:document.activeElement===a,y:scrollY,top:r.top,
      visible:analyticsDrawerVisible(a),key:entry.key,index:entry.index};
    },{capture:true,once:true});
   });
   await link.press('Enter');
   await p.locator('#page-'+id+'.active').waitFor();
   A.equal(new URL(p.url()).hash,'#page='+id);
   await p.goBack();
   await draw.waitFor();
   A.equal(new URL(p.url()).hash,'#page=analytics');
   A.notEqual(await draw.getAttribute('open'),null);
   const origin=await link.evaluate(a=>a.kocDrawerOrigin);
   A.ok(origin?.trusted&&origin.focused&&origin.visible&&origin.key&&Number.isInteger(origin.index),label+' exact native keyboard departure');
   await p.waitForFunction(({id,origin})=>{
    const a=document.querySelector('#page-analytics.active .coverage-drawer[open] a[href="#page='+id+'"]'),entry=navigation.currentEntry;
    if(!a)return false;
    const r=a.getBoundingClientRect();
    return entry.key===origin.key&&entry.index===origin.index&&document.activeElement===a&&analyticsDrawerVisible(a)&&
     Math.abs(scrollY-origin.y)<=8&&Math.abs(r.top-origin.top)<=8;
   },{id,origin});
  }
  try{
   const evidence=await p.evaluate(()=>window.__kocAnalyticsPassiveTrace?.()||null);
   analyticsTrace.push({width,evidence});
  }catch{analyticsTrace.push({width,evidence:null});}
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
}finally{
 try{console.log('ANALYTICS-NAVIGATION-OBSERVATION',JSON.stringify({engine:['chromium','firefox','webkit'].includes(e)?e:'other',entryColumns:['route','index','localKey','sameDocument'],entryOrder:['current','previous','next'],eventColumns:['sequence','phase','trusted','route','focus','entries','data'],widths:analyticsTrace}));}catch{/* Diagnostics are never an assertion. */}
 await b.close()}})().catch(x=>{console.error(x);process.exitCode=1});
