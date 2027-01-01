'use strict';
// Future/local native fixture. Only synthetic bodies; exact external owner pin intercepted.
const A=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {bundle,older,newest}=require('./war_atlas_synthetic_fixture.cjs');
const engine=process.env.GUIDE_BROWSER||'chromium',target=new URL(process.argv[2].replace(/\/?$/,'/')).href,home=new URL('../',target).href;
const rawURL='https://raw.githubusercontent.com/Jozzzo/conquerors-of-wraeclast/'+'a'.repeat(40)+'/latest.json';
const codeNames=['war.css','war.mjs','model.mjs','background.mjs','cache.mjs','owner-source.mjs'];
const allowed=new Set([target,new URL('index.html',target).href]);
const widths=process.argv[3]===undefined?[320,390,1920]:[Number(process.argv[3])];
A.ok(widths.every(w=>[320,390,1920].includes(w))&&new URL(target).hostname==='127.0.0.1','exact local fixture target and reviewed width');
async function exactStaticShell(){
 const r=await fetch(target,{redirect:'error'});A.ok(r.ok);const html=await r.text();
 const scripts=[...html.matchAll(/<script type="module" src="\.\/assets\/([a-f0-9]{64})\/war\.mjs">/g)];
 const styles=[...html.matchAll(/<link rel="stylesheet" href="\.\/assets\/([a-f0-9]{64})\/war\.css">/g)];
 A.equal(scripts.length,1);A.equal(styles.length,1);A.equal(scripts[0][1],styles[0][1]);
 for(const name of codeNames)allowed.add(new URL('assets/'+scripts[0][1]+'/'+name,target).href);
}
const cacheURLs=new Map(['index','latest','history'].map(s=>[new URL('cache-v4/'+s+'.json',target).href,s]));
const now=new Date(Date.parse(newest)+60000);
const waitText=(p,id,text)=>p.waitForFunction(([id,text])=>{const e=document.getElementById(id);return e&&(e.innerText.includes(text)||(id==='status'&&e.querySelector('time')?.dateTime===text));},[id,text],{timeout:10000});
// Native single-select accessible name must match its visible label exactly.
// On failure, report only finite structural facts; do not expose option values or page text.
async function nativeSelectState(p,id,name){
 return p.evaluate(({id,name})=>{
  const es=[...document.querySelectorAll('#'+id)],e=es[0];
  if(!e)return {ids:0};
  const box=e.getBoundingClientRect(),labels=[...(e.labels||[])];
  const positive=r=>r.width>0&&r.height>0;
  const display=c=>['none','contents','block','inline','inline-block','grid','inline-grid','flex','inline-flex','list-item','table'].includes(c)?c:'other';
  const visibility=c=>['visible','hidden','collapse'].includes(c)?c:'other';
  const ancestors=[];
  for(let a=e;a&&ancestors.length<12;a=a.parentElement){
   const cs=getComputedStyle(a);
   ancestors.push({tag:['SELECT','LABEL','DIV','DETAILS','MAIN','BODY','HTML'].includes(a.tagName)?a.tagName:'other',
    display:display(cs.display),visibility:visibility(cs.visibility),ariaHidden:(a.getAttribute('aria-hidden')||'').toLowerCase()==='true',
    inert:a.inert===true,hidden:a.hidden===true,open:a.tagName==='DETAILS'?a.open:null});
  }
  const label=labels.length===1?labels[0]:null;
  const texts=label?[...label.childNodes].filter(n=>n.nodeType===3):[];
  const visibleLabelText=texts.some(n=>{const range=document.createRange();range.selectNodeContents(n);return [...range.getClientRects()].some(positive);});
  const last=ancestors.at(-1);
  return {ids:es.length,isSelect:e instanceof HTMLSelectElement,singleType:e.type==='select-one',multiple:e.multiple===true,size:e.size||0,
   sizeAttribute:e.hasAttribute('size'),connected:e.isConnected,disabled:e.disabled===true,hidden:e.hidden===true,
   detailsOpen:e.closest('details')?.open===true,exactDetails:e.closest('details')?.id===(id==='records-sort'?'records-disclosure':'history-disclosure'),
   visibleBox:positive(box),positiveRects:[...e.getClientRects()].some(positive),focused:document.activeElement===e,
   exactChoiceHidden:id==='comparison-select'&&e.closest('#comparison-choice')?.hidden===true,
   exactChoiceDisplayNone:id==='comparison-select'&&!!e.closest('#comparison-choice')&&getComputedStyle(e.closest('#comparison-choice')).display==='none',
   rect:[box.left,box.top,box.right,box.bottom,box.width,box.height],viewport:[innerWidth,innerHeight],
   midpointHit:e.contains(document.elementFromPoint(box.left+box.width/2,box.top+box.height/2)),
   checkVisibility:typeof e.checkVisibility==='function'?e.checkVisibility():null,
   hasExplicitRole:e.hasAttribute('role'),explicitNameMatches:e.getAttribute('aria-label')===name,
   labelCount:labels.length,visibleLabelMatches:texts.map(n=>n.textContent).join('').trim()===name,
   visibleLabelText,labelFor:label?.htmlFor===id,labelControl:label?.control===e,
   fullAncestorChain:last?.tag==='HTML',ancestors};
 },{id,name});
}
async function assertNativeSelectBeforeTab(p,id,name){
 const state=await nativeSelectState(p,id,name);
 // The native select may be offscreen before Tab. Prove rendered/labelled
 // ownership, then retain the separate strict viewport/hit/focus and role proof.
 A.ok(state.ids===1&&state.isSelect&&state.singleType&&!state.multiple&&state.size===0&&!state.sizeAttribute&&state.connected&&!state.disabled&&!state.hidden&&
  state.detailsOpen&&state.exactDetails&&state.visibleBox&&state.positiveRects&&!state.hasExplicitRole&&state.explicitNameMatches&&
  state.labelCount===1&&state.visibleLabelMatches&&state.visibleLabelText&&state.labelFor&&state.labelControl&&state.fullAncestorChain&&
  state.ancestors.every(a=>a.display!=='none'&&a.visibility==='visible'&&!a.ariaHidden&&!a.inert&&!a.hidden&&a.open!==false),
  'before native select Tab: '+JSON.stringify(state));
 return state;
}
async function assertNamedNativeSelect(p,roleLocator,id,name,before=null){
 const native=labelledNativeSelect(p,id,name),count=await roleLocator.count(),ownedCount=await roleLocator.and(native).count();
 if(count!==1||ownedCount!==1){
  const state=await nativeSelectState(p,id,name);
  state.roleAnyName=await p.getByRole('combobox').and(native).count();
  state.roleIncludingHidden=await p.getByRole('combobox',{includeHidden:true}).and(native).count();
  state.labelExact=await p.getByLabel(name,{exact:true}).and(native).count();
  A.deepEqual([count,ownedCount],[1,1],'native named select: '+JSON.stringify({before,after:state}));
 }
}
const labelledNativeSelect=(p,id,name)=>p.locator('select#'+id).and(p.getByLabel(name,{exact:true}));
async function assertNativeSelectHidden(p,native,id,name,owner){
 const state=await nativeSelectState(p,id,name);
 A.equal(await native.count(),1);
 A.ok(state.ids===1&&state.isSelect&&state.singleType&&!state.multiple&&state.size===0&&state.connected&&
  state.exactDetails&&state.explicitNameMatches&&state.labelCount===1&&state.visibleLabelMatches&&state.labelFor&&state.labelControl&&
  !state.visibleBox&&!state.positiveRects&&state.rect?.[4]===0&&state.rect?.[5]===0&&state.fullAncestorChain&&state.ancestors.some(a=>a.display==='none')&&
  (owner==='disclosure'?!state.detailsOpen:owner==='choice'&&state.disabled&&state.exactChoiceHidden&&state.exactChoiceDisplayNone),
  'actual hidden native select: '+JSON.stringify(state));
 A.ok(await native.isHidden());
}
// Match the first Sort Tab's existing bounded readiness: native focus may
// arrive before the engine finishes its own viewport scroll. Never scroll here.
async function waitNativeSelectGeometry(p,id,name,before){
 try{
  await p.waitForFunction(id=>{const e=document.getElementById(id),r=e.getBoundingClientRect();return document.activeElement===e&&r.width>=44&&r.height>=44&&r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));},id);
 }catch(error){
  let after=null,timer;
  try{after=await Promise.race([nativeSelectState(p,id,name),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),1000);})]);}
  catch{}finally{clearTimeout(timer);}
  console.error('native select Tab geometry: '+JSON.stringify({id,before,after}));
  throw error;
 }
}
async function reachNamedNativeSelect(p,native,id,name,summary){
 const before=await assertNativeSelectBeforeTab(p,id,name);A.equal(await native.count(),1);
 // Deliberate new user journey from its actual disclosure summary, once.
 await p.locator(summary).press('Tab');
 await waitNativeSelectGeometry(p,id,name,before);
 const after=await nativeSelectState(p,id,name),r=after.rect,v=after.viewport;
 A.ok(after.ids===1&&after.focused&&r&&v&&r[4]>=44&&r[5]>=44&&r[0]>=-1&&r[2]<=v[0]+1&&r[1]>=-1&&r[3]<=v[1]+1&&after.midpointHit,
  'native select full visible focus/hit: '+JSON.stringify({before,after}));
 await assertNamedNativeSelect(p,p.getByRole('combobox',{name,exact:true}),id,name,before);
}
async function recordOwnerColumn(p,shown){
 const state=await p.evaluate(()=>{
  const table=document.querySelector('#records-disclosure .records-scroll table'),heading=document.getElementById('record-owner-heading');
  const rows=[...document.querySelectorAll('#castle-records tr')],headers=[...table.querySelectorAll('thead th')];
  const hidden=n=>n.hidden&&getComputedStyle(n).display==='none'&&n.getClientRects().length===0;
  const visible=n=>!n.hidden&&getComputedStyle(n).display!=='none'&&n.getClientRects().length>0;
  return {open:table.closest('details').open,headers:headers.map(n=>n.textContent),exactHeader:headers[3]===heading,
   seven:rows.every(row=>row.children.length===7),count:rows.length,
   ownerHidden:hidden(heading)&&rows.every(row=>hidden(row.children[3])),
   ownerVisible:visible(heading)&&rows.every(row=>visible(row.children[3])),
   othersVisible:headers.every((n,i)=>i===3||visible(n))&&rows.every(row=>[...row.children].every((n,i)=>i===3||visible(n))),
   ownerValues:rows.filter(row=>row.children[3].textContent.startsWith('Fictional-')).map(row=>[row.children[0].textContent,row.children[3].textContent]),
   ownerImages:rows.reduce((n,row)=>n+row.children[3].querySelectorAll('img').length,0)};
 });
 A.ok(state.open&&state.exactHeader&&state.seven&&state.count>0&&state.othersVisible,JSON.stringify({shown,state}));
 A.deepEqual(state.headers,['Castle','Block','Faction','Recorded owner','Strength','Commanders','Flags']);
 A.equal(state.ownerHidden,!shown);A.equal(state.ownerVisible,shown);A.equal(state.ownerImages,0);
 if(shown)A.deepEqual(state.ownerValues,[['#0','Fictional-Café#0001'],['#1','Fictional-Café#0001'],['#2','Fictional-<img src=x onerror=alert(1)>#0002']]);
 else A.deepEqual(state.ownerValues,[]);
}
async function noOverflow(p){
 const state=await p.evaluate(()=>{
  const doc=document.documentElement,table=document.querySelector('.records-scroll'),rect=table?.getBoundingClientRect();
  const pick=n=>{const r=n.getBoundingClientRect(),c=getComputedStyle(n);return{
   node:n.tagName.toLowerCase()+(n.id?'#'+n.id:'')+(typeof n.className==='string'&&n.className?'.'+n.className.trim().replace(/\s+/g,'.'):''),
   rect:[r.left,r.top,r.right,r.bottom],client:n.clientWidth,scroll:n.scrollWidth,minWidth:c.minWidth,display:c.display,overflowX:c.overflowX,columns:c.gridTemplateColumns
  };};
  const offenders=[...document.querySelectorAll('header,main,main *')].filter(n=>{
   if(n.closest('.records-scroll')&&n!==table)return false; // the table is the intentional internal scroll region
   const r=n.getBoundingClientRect();return r.width>0&&(r.left<-.5||r.right>innerWidth+.5||
    (n.clientWidth>0&&n.scrollWidth>n.clientWidth+1&&getComputedStyle(n).overflowX==='visible'));
  }).slice(0,30).map(pick);
  const disclosures=[...document.querySelectorAll('details.map-disclosure,details.extra-panel')].map(d=>{
   const parent=d.getBoundingClientRect(),summary=d.querySelector(':scope > summary'),sr=summary.getBoundingClientRect();
   return {id:d.id,open:d.open,parent:[parent.left,parent.right],summary:[sr.left,sr.right,sr.height],children:[...d.children].filter(n=>n!==summary).map(n=>{
    const r=n.getBoundingClientRect();return {rect:[r.left,r.right,r.height],client:n.clientWidth,scroll:n.scrollWidth,boxes:n.getClientRects().length,display:getComputedStyle(n).display};
   })};
  });
  return {map:!!document.getElementById('map'),width:innerWidth,doc:doc.scrollWidth,client:doc.clientWidth,body:document.body.scrollWidth,font:getComputedStyle(doc).fontSize,disclosures,
   records:table?{open:table.closest('details').open,rect:[rect.left,rect.right],height:rect.height,boxes:table.getClientRects().length,client:table.clientWidth,scroll:table.scrollWidth,overflowX:getComputedStyle(table).overflowX}:null,offenders};
 });
 A.ok(state.doc<=state.width+1,'document must not overflow horizontally: '+JSON.stringify(state));
 if(state.map){
  A.deepEqual(state.disclosures.map(d=>d.id),['map-key','background-settings','records-disclosure','history-disclosure','about-data']);
  for(const d of state.disclosures){
   A.ok(d.summary[2]>0&&d.summary[0]>=-1&&d.summary[1]<=state.width+1&&d.children.length>0,'visible disclosure summary: '+JSON.stringify(d));
   if(d.open)A.ok(d.children.every(n=>n.display!=='none'&&n.boxes>0&&n.rect[2]>0&&n.rect[0]>=d.parent[0]-1&&n.rect[1]<=d.parent[1]+1&&n.rect[0]>=-1&&n.rect[1]<=state.width+1&&n.scroll<=n.client+1),'open disclosure must fit its actual visible parent without overflow masking: '+JSON.stringify(d));
   else A.ok(d.children.every(n=>n.display==='none'&&n.boxes===0&&n.rect[2]===0),'closed disclosure retains a rendered child box: '+JSON.stringify(d));
  }
  A.ok(state.records,'missing castle table');
  const access=p.getByRole('region',{name:'Scrollable castle records'});
  if(state.records.open){
   A.ok(state.records.height>0&&state.records.boxes>0&&state.records.client>0&&state.records.rect[0]>=-1&&state.records.rect[1]<=state.width+1&&['auto','scroll'].includes(state.records.overflowX),
    'open records table overflow must be confined to its own scroll region: '+JSON.stringify(state));
   A.equal(await access.count(),1);A.ok(await access.isVisible());
  }else{
   A.equal(state.records.boxes,0);A.equal(state.records.height,0);
   A.ok(await p.locator('.records-scroll').isHidden());A.equal(await access.count(),0);
   if(await p.locator('#castle-records button').count())A.ok(await p.locator('#castle-records button').first().isHidden());
  }
 }
}
async function mapFirst(p,width){
 const layout=await p.evaluate(()=>{
  const map=document.getElementById('map'),r=map.getBoundingClientRect(),detail=document.getElementById('detail-title');
  const ids=['detail-title','event-heading','history-select','owner-query','background-mode'];
  return {top:r.top,bottom:r.bottom,height:innerHeight,scroll:scrollY,
   mapBefore:ids.map(id=>[id,Boolean(map.compareDocumentPosition(document.getElementById(id))&Node.DOCUMENT_POSITION_FOLLOWING)]),
   detailBeforeOptions:Boolean(detail.compareDocumentPosition(document.getElementById('owner-query'))&Node.DOCUMENT_POSITION_FOLLOWING),
   sourceVisible:document.getElementById('status').getBoundingClientRect().bottom<r.top,
   ownerBeside:document.querySelector('aside.info').contains(document.getElementById('show-owners')),
   ownerVisible:document.getElementById('show-owners').getBoundingClientRect().height>0,
   statusVisible:document.querySelector('#status time')?.getBoundingClientRect().height>0};
 });
 A.ok(layout.sourceVisible&&layout.statusVisible&&layout.ownerBeside&&layout.ownerVisible&&layout.detailBeforeOptions&&layout.mapBefore.every(([,after])=>after),JSON.stringify({width,layout}));
 if(width>=1363)A.ok(layout.scroll===0&&layout.top<=layout.height*.62&&Math.min(layout.bottom,layout.height)-layout.top>=240,
  'desktop map gives a meaningful initial view without scrolling: '+JSON.stringify({width,layout}));
}
async function eventResultBeforeMap(p,width){
 const result=p.locator('#event-official-result');
 A.equal(await result.count(),1);A.ok(await result.isVisible());
 A.equal(await p.locator('#about-data #event-official-result').count(),0);
 const geometry=await result.evaluate(e=>{
  const r=e.getBoundingClientRect(),map=document.getElementById('map').getBoundingClientRect();
  return {top:r.top,bottom:r.bottom,left:r.left,right:r.right, mapTop:map.top,viewport:[innerWidth,innerHeight],
   parent:e.parentElement?.id,prev:e.previousElementSibling?.id, next:e.nextElementSibling?.className};
 });
 A.ok(geometry.parent==='main'&&geometry.prev==='recent-changes'&&geometry.next==='map-layout'&&geometry.top>=0&&geometry.bottom>geometry.top&&geometry.bottom<=geometry.mapTop&&geometry.left>=-1&&geometry.right<=geometry.viewport[0]+1,JSON.stringify({width,geometry}));
 if(width>=1363)A.ok(geometry.bottom<=geometry.viewport[1],JSON.stringify({width,geometry}));
}
const centralExpected=(at,short=false)=>new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',month:'short',day:'numeric',...(short?{}:{year:'numeric',second:'2-digit'}),hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(Date.parse(at));
const exactTime=(at,short=false)=>[at,centralExpected(at,short),'Observation '+at+' (UTC)'];
async function centralTimes(p,selected,ordered){
 A.equal(await p.locator('label[for="history-select"]').evaluate(e=>e.firstChild.textContent.trim()),'Observation (Central time)');
 const shown=e=>[e.dateTime,e.textContent,e.title];
 A.deepEqual(await p.locator('#status time').evaluate(shown),exactTime(selected,true));
 A.deepEqual(await p.locator('#details > p:first-child time').evaluate(shown),exactTime(selected,true));
 A.equal(await p.locator('#replay').getAttribute('aria-valuetext'),centralExpected(selected));
 A.deepEqual(await p.locator('#history-metrics .history-row time').evaluateAll(es=>es.map(e=>[e.dateTime,e.textContent,e.title])),ordered.map(at=>exactTime(at)));
}
async function detailLabels(p,width){
 const details=await p.evaluate(at=>{
  const dl=document.querySelector('#details dl');
  const expectedDate=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit',timeZone:'America/Chicago',timeZoneName:'short'}).format(Date.parse(at));
  const labels=[...dl.querySelectorAll('dt')],values=[...dl.querySelectorAll('dd')].map(e=>e.textContent);
  const words=labels.flatMap(label=>{
   const node=label.firstChild,bounds=label.getBoundingClientRect();
   return [...node.textContent.matchAll(/\S+/g)].map(word=>{
    const range=document.createRange();range.setStart(node,word.index);range.setEnd(node,word.index+word[0].length);
    const rects=[...range.getClientRects()].filter(r=>r.width>0&&r.height>0);
    return {word:word[0],rects:rects.map(r=>[r.left,r.right,r.top,r.bottom]),bounds:[bounds.left,bounds.right]};
   });
  });
  return {labels:labels.map(e=>e.textContent),values,expectedDate,words,font:getComputedStyle(document.documentElement).fontSize};
 },newest);
 A.deepEqual(details.labels,['Atlas block','Last capture','Relative strength','Commanders','Active connections']);
 A.deepEqual(details.values,['-2, 12',details.expectedDate,'3.0%','2','2']);
 A.deepEqual(await p.locator('#details dl time').evaluate(e=>[e.dateTime,e.textContent,e.title]),[newest,centralExpected(newest),'Capture '+newest+' (UTC)']);
 A.ok(details.words.every(w=>w.rects.length===1&&w.rects[0][0]>=w.bounds[0]-1&&w.rects[0][1]<=w.bounds[1]+1),
  'each complete label word fits one line fragment: '+JSON.stringify({width,details}));
}
async function openKeyboardCastleResult(p,width,id,at,query,trigger=null,key='Enter'){
 const match=trigger||p.locator('#owner-results button[data-owner-match="'+id+'"]');
 await match.press(key);
 A.equal(await p.locator('#castle-select').inputValue(),String(id));
 A.equal(await p.locator('#history-select').inputValue(),at);
 A.equal(await p.locator('#owner-query').inputValue(),query);
 A.equal(await p.locator('#details').getAttribute('aria-live'),'polite');
 A.equal(await p.locator('aside[aria-labelledby="detail-title"]').count(),1);
 const getState=()=>p.evaluate(({id,at})=>{
  const heading=document.getElementById('detail-title'),facts=document.getElementById('details');
  const exact=facts.querySelector('h3'),source=facts.firstElementChild;
  const inspect=e=>{const r=e.getBoundingClientRect(),x=(r.left+r.right)/2,y=(r.top+r.bottom)/2;return {text:e.textContent,rect:[r.left,r.top,r.right,r.bottom],visible:r.height>0&&r.top>=-1&&r.bottom<=innerHeight+1&&r.left>=-1&&r.right<=innerWidth+1&&e.contains(document.elementFromPoint(x,y))};};
  const observed=source.querySelector('time');
  return {focused:document.activeElement===heading,heading:inspect(heading),source:inspect(source),sourceTime:observed?[observed.dateTime,observed.textContent,observed.title]:null,name:inspect(exact),expectedName:'Castle #'+id+' · ',at};
 },{id,at});
 const valid=state=>state.focused&&state.heading.visible&&state.source.visible&&state.name.visible&&state.source.text.includes('Observation '+centralExpected(at,true))&&JSON.stringify(state.sourceTime)===JSON.stringify(exactTime(at,true))&&state.name.text.startsWith(state.expectedName);
 // A native focus/scroll update can finish after trusted activation. Require
 // every original visibility/ownership invariant after browser frame progress.
 // Keep the original immediate geometry as a diagnostic instead of hiding it.
 const immediate=await getState();
 await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
 const state=await getState();
 A.ok(valid(state),'keyboard activation opens exact visible detail heading and identity: '+JSON.stringify({width,immediate,state}));
 const next=p.locator('#details [data-castle-neighbor]').first();A.ok(await next.count());
 await p.keyboard.press('Tab');A.ok(await next.evaluate(e=>e===document.activeElement),'next keyboard step reaches first detail neighbor');
 await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
 A.ok(await next.evaluate(e=>{const r=e.getBoundingClientRect();return e===document.activeElement&&r.top>=-1&&r.bottom<=innerHeight+1&&e.contains(document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2));}),'no delayed reveal pulls the newly focused neighbor offscreen');
}
async function openChanges(p,previous,selected,count){
 const action=p.locator('#recent-changes');
 A.equal(await action.innerText(),count+' castle '+(count===1?'change':'changes')+' (faction / destroyed reports) →');
 A.ok(await action.isEnabled());
 // Failure-only evidence: do not alter the actual native activation or reveal.
 await p.evaluate(()=>{
  const controller=new AbortController(),trace=[],original=document.getElementById('changes-title');
  const describe=e=>e?{tag:e.tagName,id:e.id||'',role:e.getAttribute?.('role')}:null;
  const snapshot=()=>{
   const e=document.getElementById('changes-title'),r=e?.getBoundingClientRect(),hit=r?document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2):null;
   return {active:describe(document.activeElement),heading:describe(e),sameHeading:e===original,originalConnected:original?.isConnected,
    focused:document.activeElement===e,top:r?r.top>=-1:false,bottom:r?r.bottom<=innerHeight+1:false,hit:!!e?.contains(hit),
    rect:r?.toJSON(),hitElement:describe(hit),hitParent:describe(hit?.parentElement),scrollX,scrollY,width:innerWidth,height:innerHeight,
    documentHeight:document.documentElement.scrollHeight,visualViewport:window.visualViewport?{top:visualViewport.offsetTop,height:visualViewport.height,pageTop:visualViewport.pageTop}:null,
    open:document.getElementById('history-disclosure')?.open,selected:document.getElementById('history-select')?.value};
  };
  const record=event=>{
   if(!event.isTrusted)return;
   trace.push({type:event.type,target:describe(event.target),active:describe(document.activeElement),scrollY,sameHeading:document.getElementById('changes-title')===original});
   if(trace.length>32)trace.shift();
  };
  for(const type of ['focusin','focusout','click','scroll'])window.addEventListener(type,record,{capture:true,passive:true,signal:controller.signal});
  for(const type of ['scroll','resize'])window.visualViewport?.addEventListener(type,record,{passive:true,signal:controller.signal});
  window.__atlasChangesFailure={initial:snapshot(),snapshot,trace,cleanup:()=>controller.abort()};
 });
 let changesFailure=null;
 try{
  await action.press('Enter');
  A.ok(await p.locator('#changes').isVisible());
  A.deepEqual(await p.locator('#changes time').evaluateAll(es=>es.map(e=>[e.dateTime,e.textContent,e.title])),[exactTime(previous),exactTime(selected)]);
  A.equal(await p.locator('#changes').evaluate(n=>n.nextElementSibling?.id),'history-metrics');
  await p.waitForFunction(()=>{const e=document.getElementById('changes-title'),r=e.getBoundingClientRect();return document.activeElement===e&&r.top>=-1&&r.bottom<=innerHeight+1&&e.contains(document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2));});
  A.equal(await p.locator('#history-select').inputValue(),selected);
 }catch(error){
  changesFailure=error;
  try{console.error('Atlas comparison focus failure evidence',JSON.stringify(await p.evaluate(()=>{
   const w=window.__atlasChangesFailure;return w?{initial:w.initial,trace:w.trace,final:w.snapshot()}:null;
  })));}
  catch(diagError){console.error('Atlas comparison diagnostic unavailable',String(diagError));}
  throw error;
 }finally{
  try{await p.evaluate(()=>{window.__atlasChangesFailure?.cleanup();delete window.__atlasChangesFailure;});}
  catch(cleanupError){if(!changesFailure)throw cleanupError;console.error('Atlas comparison diagnostic cleanup unavailable',String(cleanupError));}
 }
}
async function harness(browser,width,{variant={},badRaw=false,holdRaw=false,stale=false,withHome=false}={}){
 const p=await browser.newPage({viewport:{width,height:850},hasTouch:width<400,reducedMotion:'reduce'});
 let files=bundle(variant);const requests=[],errors=[];let rawCalls=0,heldResolve,releaseRaw,held=new Promise(resolve=>{heldResolve=resolve;}),gate=new Promise(resolve=>{releaseRaw=resolve;});
 p.on('request',r=>requests.push(r.url()));p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',async route=>{
  const u=route.request().url(),kind=cacheURLs.get(u);
  if(kind)return route.fulfill({contentType:'application/json',body:files[kind]});
  if(u===target||u===new URL('index.html',target).href){
   const r=await route.fetch(),html=await r.text();
   A.equal((html.match(/<html lang="en">/g)||[]).length,1);
   return route.fulfill({response:r,body:html.replace('<html lang="en">','<html lang="en" data-cache-mode="synthetic-test">')});
  }
  if(u===rawURL){
   rawCalls++;
   if(holdRaw){heldResolve();await gate;}
   // A history change is expected to abort the browser's request before fulfilment.
   try{return await route.fulfill({contentType:'text/plain; charset=utf-8',headers:{'access-control-allow-origin':'*'},body:files.raw+(badRaw?' ':'')});}
   catch(error){if(!holdRaw)throw error;}
   return;
  }
  if(allowed.has(u)||withHome&&new URL(u).origin===new URL(home).origin&&!u.startsWith(target))return route.continue();
  return route.abort();
 });
 await p.clock.install({time:stale?new Date(Date.parse(newest)+7200001):now});
 return {p,requests,errors,rawCalls:()=>rawCalls,held,releaseRaw,setVariant:next=>{files=bundle(next);}};
}
async function fitPoint(p,bx,by){
 await p.getByRole('button',{name:'Fit map'}).click();await p.locator('#map').scrollIntoViewIfNeeded();
 await p.waitForFunction(()=>{const n=document.querySelector('#map'),r=n.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);return n.width===Math.max(1,Math.round(r.width*d))&&n.height===Math.max(1,Math.round(r.height*d));});
 return p.locator('#map').evaluate((e,[bx,by])=>{
  const r=e.getBoundingClientRect(),scale=Math.max(1,Math.min((r.width-42)/9,(r.height-42)/9)),d=Math.min(devicePixelRatio||1,2);
  const x=r.width/2+(bx-2.5)*scale,y=r.height/2-(by-16.5)*scale;
  const ctx=e.getContext('2d'),sx=Math.max(0,Math.floor((x-18)*d)),sy=Math.max(0,Math.floor((y-18)*d)),ex=Math.min(e.width,Math.ceil((x+18)*d)),ey=Math.min(e.height,Math.ceil((y+18)*d));
  const im=ctx.getImageData(sx,sy,ex-sx,ey-sy);let gold=0,orange=0,selected=0;
  for(let i=0;i<im.data.length;i+=4){
   const dx=(sx+(i/4)%im.width+.5)/d-x,dy=(sy+Math.floor(i/4/im.width)+.5)/d-y;
   if(Math.abs(Math.hypot(dx,dy)-11)<=2.5&&im.data[i]>=245&&im.data[i+1]>=210&&im.data[i+1]<=235&&im.data[i+2]>=140&&im.data[i+2]<=170&&im.data[i+3]>=250)gold++;
   if(Math.hypot(dx,dy)>=8&&Math.hypot(dx,dy)<=17&&im.data[i]>=235&&im.data[i+1]>=135&&im.data[i+1]<=175&&im.data[i+2]>=65&&im.data[i+2]<=105&&im.data[i+3]>=245)orange++;
   if(Math.abs(Math.hypot(dx,dy)-11)<=1.5&&im.data[i]>=245&&im.data[i+1]>=245&&im.data[i+2]>=245&&im.data[i+3]>=245)selected++;
  }
  return {x:r.left+x,y:r.top+y,localX:x,localY:y,gold,orange,selected,hit:e.contains(document.elementFromPoint(r.left+x,r.top+y))};
 },[bx,by]);
}
(async()=>{
 await exactStaticShell();
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of widths){
   const h=await harness(browser,width),p=h.p;
   try{
    await p.goto(target);await waitText(p,'status',newest);
    A.match(await p.locator('#status').innerText(),/FICTIONAL TEST DATA.*Not live/);A.equal(await p.locator('#status').getAttribute('data-state'),'saved');
    A.deepEqual(await p.locator('#history-select option').evaluateAll(es=>es.map(e=>e.value)),[older,newest]);
    A.equal(await p.locator('#castle-select option').count(),101);A.equal(await p.locator('#castle-records tr').count(),100);
    A.match(await p.locator('#stats').innerText(),/32 \/ 100/);A.match(await p.locator('#event-status').innerText(),/Castle #95.*WeaponPreparing/);
    A.equal(h.rawCalls(),0);A.equal(await p.locator('#owner-results button').count(),0);
    A.equal(await p.locator('#owner-status').innerText(),'Select Show owners to search player names.');
    A.equal(await p.locator('#owner-fetch-status').getAttribute('data-state'),'idle');A.equal(await p.locator('#owner-fetch-status').getAttribute('data-idle'),'true');
    A.equal(await p.locator('#background-mode').inputValue(),'decorative');
    A.match(await p.locator('#view-label').innerText(),/Schematic map.*original terrain styling/);
    A.equal(await p.locator('#status time').getAttribute('datetime'),newest);A.match(await p.locator('#status').innerText(),/Updated .*hourly snapshot/);
    await centralTimes(p,newest,[older,newest]);
    A.equal(await p.locator('.heading .sub').count(),0);
    for(const id of ['records-disclosure','history-disclosure','about-data','background-settings','map-key'])A.equal(await p.locator('#'+id).getAttribute('open'),null);
    A.ok(await p.locator('#show-owners').isVisible());A.equal(h.rawCalls(),0);
    A.equal(await p.locator('#recent-changes').innerText(),'1 castle change (faction / destroyed reports) →');
    A.ok(await p.locator('#recent-changes').isVisible());
    A.equal(await p.locator('#recent-changes').evaluate(e=>e.previousElementSibling?.id),'stats');
    await noOverflow(p);await mapFirst(p,width);
    await eventResultBeforeMap(p,width);
    if(width===1920){
     await p.setViewportSize({width:1363,height:936});await noOverflow(p);await mapFirst(p,1363);
     await eventResultBeforeMap(p,1363);
     const disclosures=['map-key','background-settings','records-disclosure','history-disclosure','about-data'];
     // Verify real open geometry at the exact resized viewport, not stale
     // closed-child rectangles. Restore the initial closure before returning.
     for(const id of disclosures)await p.locator('#'+id+' summary').press('Enter');
     for(const id of disclosures)A.notEqual(await p.locator('#'+id).getAttribute('open'),null);
     await noOverflow(p);A.ok(await p.locator('.records-scroll').isVisible());A.ok(await p.locator('#background-file').isVisible());
     for(const id of [...disclosures].reverse())await p.locator('#'+id+' summary').press('Enter');
     for(const id of disclosures)A.equal(await p.locator('#'+id).getAttribute('open'),null);
     await noOverflow(p);
     await p.setViewportSize({width:1920,height:850});await noOverflow(p);
    }
    await p.locator('#records-disclosure summary').press('Enter');A.ok(await p.locator('.records-scroll').isVisible());await noOverflow(p);
    await p.locator('#about-data summary').press('Enter');A.ok(await p.locator('#source-line').isVisible());A.match(await p.locator('#source-times').innerText(),new RegExp(newest));
    await recordOwnerColumn(p,false);A.equal(h.rawCalls(),0);
    // Missing flags are unknown, not a reason to disable the newest filter.
    const newestAttack=p.locator('#attacks-only');
    A.ok(await newestAttack.isEnabled());A.equal(await newestAttack.isChecked(),false);
    A.equal(await p.locator('#attack-status').innerText(),'No attack reports available. Castle safety is unknown.');
    const missingRequests=h.requests.length;
    if(width<400)await newestAttack.tap();else await newestAttack.click();
    A.equal(await newestAttack.isChecked(),true);
    A.equal(await p.locator('#attack-status').innerText(),'No attack reports available. Castle safety is unknown. Search matches and weapon flags remain visible.');
    A.deepEqual(await p.locator('#castle-records [data-record-castle]').evaluateAll(es=>es.map(e=>Number(e.dataset.recordCastle))),[95]);
    A.deepEqual(await p.locator('#castle-select option').evaluateAll(es=>es.map(e=>e.value)),['','95']);
    const filteredRing=await fitPoint(p,3,21);A.ok(filteredRing.gold>=4,JSON.stringify(filteredRing));
    // Unflagged reciprocal neighbors are still useful to inspect while a
    // current attack filter is on. Only the exact selected destination is added.
    const filterQuery=p.locator('#owner-query'),filterSelect=p.locator('#castle-select');
    const visibleIds=()=>p.locator('#castle-records [data-record-castle]').evaluateAll(es=>es.map(e=>Number(e.dataset.recordCastle)));
    const optionIds=()=>filterSelect.locator('option').evaluateAll(es=>es.map(e=>e.value));
    const assertNeighbor=async()=>{
     A.equal(await filterSelect.inputValue(),'1');
     A.equal(await filterQuery.inputValue(),'#0');A.equal(await p.locator('#history-select').inputValue(),newest);
     A.equal(await newestAttack.isChecked(),true);
     A.deepEqual(await visibleIds(),[0,1,95]);A.deepEqual(await optionIds(),['','0','1','95']);
     A.equal(await p.locator('#castle-records tr[data-selected="true"] [data-record-castle]').getAttribute('data-record-castle'),'1');
     A.equal(await p.locator('#details h3').first().innerText(),'Castle #1 · Maraketh');
     A.equal(await p.locator('#castle-selected-label').innerText(),'#1 · Maraketh · Shown outside filters');
     A.match(await p.locator('#attack-status').innerText(),/No attack reports available. Castle safety is unknown./);
     A.doesNotMatch(await p.locator('#details').innerText(),/Reported under attack|Source flag:/);
     A.equal(h.rawCalls(),0);
    };
    await filterQuery.fill('#0');await openKeyboardCastleResult(p,width,0,newest,'#0');
    A.deepEqual(await visibleIds(),[0,95]);A.deepEqual(await optionIds(),['','0','95']);
    const neighbor=p.locator('#details button[data-castle-neighbor="1"]');
    await neighbor.press('Enter');await assertNeighbor();
    A.ok(await filterSelect.evaluate(e=>e===document.activeElement),'neighbor keyboard activation focuses exact populated selector');
    A.equal(await p.locator('#details button[data-castle-neighbor="0"]').count(),1);
    const selectedPoint=await fitPoint(p,-1,12);A.ok(selectedPoint.hit&&selectedPoint.selected>=4,JSON.stringify(selectedPoint));
    if(width<400)await p.touchscreen.tap(selectedPoint.x,selectedPoint.y);else await p.mouse.click(selectedPoint.x,selectedPoint.y);
    await assertNeighbor(); // selected destination retains its visible marker
    const oldPoint=await fitPoint(p,-2,12);A.ok(oldPoint.hit,JSON.stringify(oldPoint));
    if(width<400)await p.touchscreen.tap(oldPoint.x,oldPoint.y);else await p.mouse.click(oldPoint.x,oldPoint.y);
    A.equal(await filterSelect.inputValue(),'0');A.deepEqual(await visibleIds(),[0,95]);A.deepEqual(await optionIds(),['','0','95']);
    A.equal(await p.locator('#castle-selected-label').innerText(),'#0 · Karui');
    await neighbor.press('Enter');await assertNeighbor();
    await filterSelect.selectOption('');A.deepEqual(await visibleIds(),[0,95]);A.deepEqual(await optionIds(),['','0','95']);
    A.ok(await p.locator('#castle-selected-label').isHidden());A.equal(await p.locator('#details h3').count(),0);
    await p.locator('#filters button[data-faction="Ezomyte"]').click();
    await openKeyboardCastleResult(p,width,0,newest,'#0');
    if(width<400)await neighbor.tap();else await neighbor.click();
    await assertNeighbor();
    A.ok(await filterSelect.evaluate(e=>e===document.activeElement),'neighbor pointer activation retains selector focus');
    A.equal(await p.locator('#filters button[data-faction="Ezomyte"]').getAttribute('aria-pressed'),'true');
    // Inspect a recorded faction change under the existing restrictive filters.
    await openKeyboardCastleResult(p,width,0,newest,'#0');
    await openChanges(p,older,newest,1);
    const changed=p.locator('#changes button[data-change-castle="1"]');
    A.deepEqual(await p.locator('#changes button').evaluateAll(es=>es.map(e=>[e.dataset.changeCastle,e.textContent])),[['1','#1: Karui → Maraketh']]);
    await openKeyboardCastleResult(p,width,1,newest,'#0',changed);
    await assertNeighbor();
    A.equal(await p.locator('#filters button[data-faction="Ezomyte"]').getAttribute('aria-pressed'),'true');
    if(width<400){
     await openKeyboardCastleResult(p,width,0,newest,'#0');await changed.tap();await assertNeighbor();
     await p.waitForFunction(()=>document.activeElement===document.getElementById('detail-title'));
    }
    const changedPoint=await fitPoint(p,-1,12);A.ok(changedPoint.hit&&changedPoint.selected>=4,JSON.stringify(changedPoint));
    await p.locator('#history-disclosure summary').press('Enter');
    A.equal(await p.locator('#history-disclosure').getAttribute('open'),null);
    await noOverflow(p);const neighborZoom=await p.addStyleTag({content:'html{font-size:200%!important}'});await noOverflow(p);await neighborZoom.evaluate(e=>e.remove());
    // Changing the search, faction or observation never leaves a hidden
    // selected exception behind. The regular search and weapon exceptions remain.
    await p.locator('#owner-clear').click();A.deepEqual(await visibleIds(),[95]);A.deepEqual(await optionIds(),['','95']);
    A.equal(await filterSelect.inputValue(),'');A.ok(await p.locator('#castle-selected-label').isHidden());
    await filterQuery.fill('#0');await openKeyboardCastleResult(p,width,0,newest,'#0');await neighbor.press('Enter');await assertNeighbor();
    await p.locator('#filters button[data-faction="all"]').click();A.deepEqual(await visibleIds(),[0,95]);A.equal(await filterSelect.inputValue(),'');
    await openKeyboardCastleResult(p,width,0,newest,'#0');await neighbor.press('Enter');await assertNeighbor();
    await p.locator('#history-select').selectOption(older);await waitText(p,'status',older);
    await centralTimes(p,older,[older,newest]);
    A.equal(await newestAttack.isChecked(),false);A.equal(await newestAttack.isEnabled(),false);
    A.equal(await filterSelect.inputValue(),'1');A.equal(await p.locator('#castle-selected-label').innerText(),'#1 · Karui');
    A.equal(await p.locator('#recent-changes').innerText(),'No earlier saved observation to compare.');A.ok(await p.locator('#recent-changes').isDisabled());
    A.equal(await p.locator('#changes button').count(),0);
    A.equal(await p.locator('#castle-records tr').count(),100);
    await p.locator('#replay').press('End');await waitText(p,'status',newest);
    await centralTimes(p,newest,[older,newest]);
    A.equal(await filterSelect.inputValue(),'1');A.equal(await p.locator('#castle-selected-label').innerText(),'#1 · Maraketh');
    await filterSelect.selectOption('');await p.locator('#owner-clear').click();
    await newestAttack.press('Space');A.equal(await newestAttack.isChecked(),true);
    await newestAttack.press('Space');A.equal(await newestAttack.isChecked(),false);
    A.equal(await p.locator('#attack-status').innerText(),'No attack reports available. Castle safety is unknown.');
    A.equal(await p.locator('#castle-records tr').count(),100);A.equal(await p.locator('#castle-select option').count(),101);
    A.equal(h.rawCalls(),0);A.equal(h.requests.length,missingRequests);await noOverflow(p);
    const ring=await fitPoint(p,3,21);A.ok(ring.gold>=4,JSON.stringify(ring));
    await p.getByRole('button',{name:'Find castle with a weapon flag'}).click();
    A.equal(await p.locator('#castle-select').inputValue(),'95');A.ok(await p.locator('#castle-select').evaluate(e=>e===document.activeElement));
    await waitText(p,'details','Castle #95');A.match(await p.locator('#details').innerText(),/Source flag: WeaponPreparing/);
    // Unlike a pointer click, keyboard activation must move to the actual
    // selected castle, not leave the useful heading above the viewport.
    const weaponShortcut=p.getByRole('button',{name:'Find castle with a weapon flag'});
    await openKeyboardCastleResult(p,width,95,newest,'',weaponShortcut);
    A.match(await p.locator('#details').innerText(),/Source flag: WeaponPreparing/);
    A.equal(h.rawCalls(),0);
    // Reset selection through the actual selector before a distinct Space
    // activation, so a retained #95 cannot satisfy the second journey.
    await p.locator('#castle-select').selectOption('');
    A.equal(await p.locator('#castle-select').inputValue(),'');
    A.ok(await p.locator('#castle-selected-label').isHidden());
    A.equal(await p.locator('#details h3').count(),0);
    await openKeyboardCastleResult(p,width,95,newest,'',weaponShortcut,'Space');
    A.match(await p.locator('#details').innerText(),/Source flag: WeaponPreparing/);
    A.equal(h.rawCalls(),0);
    const zero=await fitPoint(p,-2,12);A.ok(zero.hit,JSON.stringify(zero));
    if(width<400)await p.touchscreen.tap(zero.x,zero.y);else await p.mouse.click(zero.x,zero.y);
    A.equal(await p.locator('#castle-select').inputValue(),'0');await waitText(p,'details','-2, 12');
    await detailLabels(p,width);
    // Castle-number lookup works without obtaining any owner handles.
    const owner=p.locator('#owner-query');
    await owner.fill('#95');await openKeyboardCastleResult(p,width,95,newest,'#95');A.equal(h.rawCalls(),0);
    const pointerMatch=p.locator('#owner-results button[data-owner-match="95"]');
    if(width<400)await pointerMatch.tap();else await pointerMatch.click();
    A.equal(await p.locator('#castle-select').inputValue(),'95');
    A.ok(await p.locator('#castle-select').evaluate(e=>e===document.activeElement),'existing pointer result returns focus to castle selector');
    A.equal(await owner.inputValue(),'#95');A.equal(await p.locator('#history-select').inputValue(),newest);A.equal(h.rawCalls(),0);
    A.equal(await p.locator('#castle-selected-label').innerText(),'#95 · Maraketh · Weapon flag');
    await p.locator('#castle-select').selectOption('');A.equal(await p.locator('#castle-selected-label').textContent(),'');A.ok(await p.locator('#castle-selected-label').isHidden());
    await p.locator('#owner-clear').click();
    const lookup=p.locator('#show-owners'),rankList=p.locator('#leaderboard-list'),rankScroll=p.getByRole('region',{name:'Player rankings'});
    const rankPrior=p.locator('#background-settings > summary'),rankNext=p.locator('#records-disclosure > summary');
    A.equal(await p.locator('#leaderboard-owners,#leaderboard-owner-controls,a[href="#owner-title"]').count(),0);
    A.equal(await p.locator('.leaderboard button,.leaderboard a').count(),0);A.equal(await lookup.count(),1);
    A.equal(await p.locator('#owner-title').getAttribute('tabindex'),null);
    A.ok(await lookup.isEnabled());A.equal(await lookup.innerText(),'Show owners');
    const visibleHit=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));};
    const ownerDepth=await p.evaluate(()=>history.length);
    const sameOwnerEntry=async()=>{A.equal(p.url(),target);A.equal(await p.evaluate(()=>history.length),ownerDepth);};
    const rankTab=async(expected)=>{
     const requests=h.requests.length,calls=h.rawCalls();
     A.equal(await p.locator('#background-settings').getAttribute('open'),null);
     // Arrange the actual preceding control; only a genuine Tab reaches the ranking.
     await rankPrior.scrollIntoViewIfNeeded();await rankPrior.focus();
     A.ok(await rankPrior.evaluate(e=>e===document.activeElement));A.ok(await rankPrior.evaluate(visibleHit));
     await p.keyboard.press('Tab');
     A.ok(await expected.evaluate(e=>e===document.activeElement));A.ok(await expected.evaluate(visibleHit));
     A.equal(h.rawCalls(),calls);A.equal(h.requests.length,requests);await sameOwnerEntry();
    };
    A.equal(await rankList.locator('li').count(),0);A.equal(await rankScroll.count(),0);A.equal(h.rawCalls(),0);
    A.equal(await p.locator('#leaderboard-status').innerText(),'Select Show owners in Castle details to see the rankings.');
    A.ok(await p.evaluate(()=>document.querySelector('.map-layout').compareDocumentPosition(document.querySelector('.leaderboard'))&Node.DOCUMENT_POSITION_FOLLOWING));
    await rankTab(rankNext); // Hidden rankings have no duplicate opt-in or tab stop.
    await lookup.scrollIntoViewIfNeeded();await lookup.focus();
    A.ok(await lookup.evaluate(e=>e===document.activeElement));A.ok(await lookup.evaluate(visibleHit));
    await p.keyboard.press('Enter');
    await waitText(p,'owner-fetch-status','3 of 100 castles have a reported owner.');A.equal(h.rawCalls(),1);
    A.equal(await p.locator('#owner-fetch-status').getAttribute('data-state'),'loaded');A.equal(await p.locator('#owner-fetch-status').getAttribute('data-idle'),'false');
    await waitText(p,'leaderboard-status','2 reported owners · 3 of 100 castles in play');
    A.deepEqual(await rankList.locator('li').evaluateAll(es=>es.map(e=>[e.querySelector('bdi').textContent,e.querySelector('p').textContent])),[
     ['Fictional-Café#0001','2 castles · 5 stationed commanders · Karui / Maraketh'],
     ['Fictional-<img src=x onerror=alert(1)>#0002','1 castle · 4 stationed commanders · Karui']
    ]);
    A.equal(await rankList.locator('img').count(),0);A.equal(await rankScroll.count(),1);A.ok(await rankScroll.isVisible());
    await recordOwnerColumn(p,true);A.equal(h.rawCalls(),1);
    A.equal(await lookup.innerText(),'Hide owners');
    A.ok(await lookup.evaluate(e=>e===document.activeElement));await sameOwnerEntry();
    await rankTab(rankScroll);
    const rankZoom=await p.addStyleTag({content:'html{font-size:200%!important}'});await noOverflow(p);
    A.ok(await rankScroll.evaluate(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+.5&&e.clientWidth>0&&e.scrollWidth<=e.clientWidth+1&&getComputedStyle(e).overflowY==='auto';}));
    await lookup.scrollIntoViewIfNeeded();A.ok(await lookup.evaluate(e=>{const r=e.getBoundingClientRect();return r.height>=44&&r.width>=44;}));
    A.ok(await lookup.evaluate(visibleHit));
    await rankZoom.evaluate(e=>e.remove());A.equal(h.rawCalls(),1);
    // The sole actual opt-in clears every rank without refetching.
    await lookup.scrollIntoViewIfNeeded();A.ok(await lookup.evaluate(visibleHit));
    if(width<400)await lookup.tap();else await lookup.click();
    A.equal(await rankList.locator('li').count(),0);A.equal(await rankScroll.count(),0);A.equal(h.rawCalls(),1);
    await sameOwnerEntry();
    await recordOwnerColumn(p,false);
    A.equal(await lookup.innerText(),'Show owners');
    A.equal(await p.locator('#leaderboard-status').innerText(),'Select Show owners in Castle details to see the rankings.');
    A.equal(await p.locator('#owner-fetch-status').getAttribute('data-state'),'idle');A.equal(await p.locator('#owner-fetch-status').getAttribute('data-idle'),'true');
    await lookup.press('Enter');await waitText(p,'owner-fetch-status','3 of 100 castles have a reported owner.');A.equal(h.rawCalls(),2);
    await waitText(p,'leaderboard-status','2 reported owners');
    await owner.fill('FICTIONAL-CAFE\u0301#0001');await p.locator('#owner-exact').check();
    A.deepEqual(await p.locator('#owner-results button').evaluateAll(es=>es.map(e=>e.dataset.ownerMatch)),['0','1']);
    await p.locator('#filters button[data-faction="Ezomyte"]').click();
    A.ok(await p.locator('#castle-select option[value="0"]').count());A.ok(await p.locator('#castle-select option[value="1"]').count());
    A.deepEqual(await rankList.locator('li bdi').evaluateAll(es=>es.map(e=>e.textContent)),['Fictional-Café#0001','Fictional-<img src=x onerror=alert(1)>#0002']);A.equal(h.rawCalls(),2);
    await p.locator('#owner-results button[data-owner-match="0"]').press('Enter');A.equal(await p.locator('#castle-select').inputValue(),'0');
    A.ok(await p.locator('#castle-select').evaluate(e=>e===document.activeElement));await waitText(p,'details','Fictional-Café#0001');
    await p.locator('#filters button[data-faction="all"]').click();await p.locator('#owner-clear').click();
    await owner.fill('Fictional-<img src=x onerror=alert(1)>#0002');await p.locator('#owner-exact').check();
    A.equal(await p.locator('#owner-results button[data-owner-match="2"]').count(),1);
    A.equal(await p.locator('#owner-results img').count(),0);A.equal(await p.locator('#owner-results bdi').innerText(),'Fictional-<img src=x onerror=alert(1)>#0002');
    await p.locator('#history-select').selectOption(older);await waitText(p,'status',older);
    A.equal(await p.locator('#status time').getAttribute('datetime'),older);A.match(await p.locator('#status').innerText(),/Viewing .*older snapshot/);
    A.equal(await lookup.isEnabled(),false);A.equal(await newestAttack.isEnabled(),false);A.equal(await newestAttack.isChecked(),false);await waitText(p,'attack-status','No attack flags supplied');A.equal(await owner.inputValue(),'');A.equal(await p.locator('#owner-results button').count(),0);
    A.equal(await lookup.isEnabled(),false);A.equal(await rankList.locator('li').count(),0);A.equal(await rankScroll.count(),0);
    A.doesNotMatch(await p.locator('.leaderboard').innerText(),/Fictional-Café|Fictional-<img/);
    A.doesNotMatch(await p.locator('#castle-records').innerText(),/Fictional-Café|Fictional-<img/);A.equal(h.rawCalls(),2);
    A.equal(await p.locator('#leaderboard-status').innerText(),'Rankings are available for the latest update only.');
    await rankTab(rankNext);A.equal(await lookup.isEnabled(),false);A.equal(h.rawCalls(),2);
    await owner.fill('#95');A.equal(await p.locator('#owner-results button').count(),1);
    await openKeyboardCastleResult(p,width,95,older,'#95');A.equal(h.rawCalls(),2);
    A.equal(await p.locator('#castle-selected-label').innerText(),'#95 · Maraketh');
    await p.locator('#owner-clear').click();await p.locator('#replay').press('End');await waitText(p,'status',newest);
    A.equal(await p.locator('#castle-selected-label').innerText(),'#95 · Maraketh · Weapon flag');
    A.equal(await lookup.isEnabled(),true);A.equal(await p.locator('#owner-results button').count(),0);A.equal(h.rawCalls(),2);
    A.ok(await lookup.isEnabled());A.equal(await rankList.locator('li').count(),0);A.equal(await rankScroll.count(),0);
    await p.locator('#history-disclosure summary').press('Enter');A.ok(await p.locator('#changes').isVisible());
    A.match(await p.locator('#changes').innerText(),/#1: Karui → Maraketh/);
    A.doesNotMatch(await p.evaluate(()=>JSON.stringify({local:Object.entries(localStorage),session:Object.entries(sessionStorage)})),/Fictional-Café|Fictional-<img/);
    await p.locator('#background-mode').selectOption('grid');
    const before=await fitPoint(p,3,21);A.ok(before.gold>=4);
    await p.locator('#background-mode').selectOption('decorative');
    const decorative=await fitPoint(p,3,21);A.ok(decorative.gold>=4&&Math.abs(decorative.localX-before.localX)<=1&&Math.abs(decorative.localY-before.localY)<=1);
    const requestCount=h.requests.length;
    await p.locator('#background-settings summary').press('Enter');A.ok(await p.locator('#background-file').isVisible());
    await p.locator('#background-file').setInputFiles({name:'fictional-reference.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAEElEQVR4AQEFAPr/AFpugv8EugJKcFPrMQAAAABJRU5ErkJggg==','base64')});
    await waitText(p,'background-status','not uploaded');A.equal(h.requests.length,requestCount);
    const local=await fitPoint(p,3,21);A.ok(local.gold>=4&&Math.abs(local.localX-before.localX)<=1&&Math.abs(local.localY-before.localY)<=1);
    await p.locator('#background-file').setInputFiles({name:'fake.png',mimeType:'image/png',buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')});
    await waitText(p,'background-status','Could not open that image');A.equal(await p.locator('#background-mode').inputValue(),'local');
    await p.locator('#background-remove').click();A.equal(await p.locator('#background-mode').inputValue(),'grid');A.equal(h.requests.length,requestCount);
    const removed=await fitPoint(p,3,21);A.ok(removed.gold>=4&&Math.abs(removed.localX-before.localX)<=1&&Math.abs(removed.localY-before.localY)<=1);
    await p.locator('#map').focus();await p.keyboard.press('ArrowRight');await p.keyboard.press('+');await fitPoint(p,3,21);
    const fs=p.locator('#fullscreen');if(await p.evaluate(()=>document.fullscreenEnabled)){
     await fs.click();await p.waitForFunction(()=>document.fullscreenElement?.classList.contains('map-layout'));
     A.ok(await p.evaluate(()=>document.fullscreenElement.contains(document.querySelector('#details'))));
     await fs.click();await p.waitForFunction(()=>!document.fullscreenElement);
    }else A.equal(await fs.isVisible(),false);
    A.equal(await p.locator('#attacks-only').isEnabled(),true);A.equal(await p.locator('#attacks-only').isChecked(),false);
    await lookup.click();await waitText(p,'owner-fetch-status','3 of 100 castles have a reported owner.');A.equal(h.rawCalls(),3);
    await openChanges(p,older,newest,1);
    const expiredHeading=await p.locator('#changes-title').elementHandle();
    const noPoll=h.requests.length;await p.clock.fastForward(7200001);await waitText(p,'status','more than two hours old');
    A.equal(await expiredHeading.evaluate(e=>e.isConnected),false);
    await p.waitForFunction(()=>{const e=document.getElementById('changes-title'),r=e.getBoundingClientRect();return document.activeElement===e&&r.top>=-1&&r.bottom<=innerHeight+1&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));});
    A.ok(await p.locator('#changes').isVisible());A.equal(await p.locator('#history-select').inputValue(),newest);
    A.equal(await lookup.isEnabled(),false);A.equal(await newestAttack.isEnabled(),false);A.equal(await newestAttack.isChecked(),false);A.doesNotMatch(await p.locator('#castle-records').innerText(),/Fictional-Café|Fictional-<img/);
    A.equal(await lookup.isEnabled(),false);A.equal(await rankList.locator('li').count(),0);A.equal(await rankScroll.count(),0);
    A.doesNotMatch(await p.locator('.leaderboard').innerText(),/Fictional-Café|Fictional-<img/);
    await recordOwnerColumn(p,false);
    A.equal(h.requests.length,noPoll,'expiry must make no requests');
    await p.addStyleTag({content:'html{font-size:200%!important}'});await noOverflow(p);
    await p.locator('#background-mode').selectOption('decorative');await noOverflow(p);
    A.equal(await p.locator('#background-mode option:checked').textContent(),'Terrain');
    A.equal(await p.locator('#background-mode option:checked').getAttribute('aria-label'),'Original terrain styling');
    // The numeric search keeps #95 selected into the enlarged-text arm.
    // Keep its exact native option and render all of its long flag text.
    A.equal(await p.locator('#castle-select').inputValue(),'95');
    const exactFlagOption=p.locator('#castle-select option:checked');
    const fullFlagLabel='#95 · Maraketh · Weapon flag';
    A.equal(await exactFlagOption.textContent(),width<1200?'#95 M ⚑':fullFlagLabel);
    A.equal(await exactFlagOption.getAttribute('title'),fullFlagLabel);
    A.equal(await exactFlagOption.getAttribute('aria-label'),fullFlagLabel);
    A.equal(await p.locator('#castle-selected-label').innerText(),fullFlagLabel);
    A.ok(await p.locator('#castle-selected-label').isVisible());
    const flagged=await p.evaluate(()=>{
     const select=document.getElementById('castle-select'),row=select.closest('.select-row'),flag=document.querySelector('#details .clock');
     const sel=select.getBoundingClientRect(),parent=row.getBoundingClientRect(),box=flag.getBoundingClientRect();
     const range=document.createRange();range.selectNodeContents(flag);
     const rects=[...range.getClientRects()].filter(r=>r.width>0&&r.height>0).map(r=>[r.left,r.right,r.top,r.bottom]);
     return {font:getComputedStyle(document.documentElement).fontSize,flag:flag.textContent,selection:[sel.left,sel.right],parent:[parent.left,parent.right],rowScroll:row.scrollWidth,rowClient:row.clientWidth,box:[box.left,box.right,box.top,box.bottom],flagScroll:flag.scrollWidth,flagClient:flag.clientWidth,rects};
    });
    A.equal(flagged.flag,'Source flag: WeaponPreparing');
    A.ok(flagged.selection[0]>=flagged.parent[0]-1&&flagged.selection[1]<=flagged.parent[1]+1&&flagged.rowScroll<=flagged.rowClient+1&&flagged.flagScroll<=flagged.flagClient+1&&flagged.rects.length&&flagged.rects.every(r=>r[0]>=flagged.box[0]-1&&r[1]<=flagged.box[1]+1&&r[2]>=flagged.box[2]-1&&r[3]<=flagged.box[3]+1),
     'selected flagged castle and complete flag text fit at 200%: '+JSON.stringify({width,flagged}));
    await p.locator('#castle-select').selectOption('0');await waitText(p,'details','-2, 12');await detailLabels(p,width);
    // The exact source time survives a compact native presentation. Both
    // labels must constrain the real controls, not conceal document overflow.
    A.deepEqual(await p.locator('#history-select option').evaluateAll(es=>es.map(e=>[e.textContent,e.value,e.title,e.getAttribute('aria-label')])),
     [['01-01 05:00 CST',older,older,'Observation '+centralExpected(older)+' ('+older+' UTC)'],
      ['01-01 06:00 CST',newest,newest,'Observation '+centralExpected(newest)+' ('+newest+' UTC)']]);
    A.match(await p.locator('#source-times').innerText(),new RegExp(newest));
    for(const id of ['history-select','map-labels','background-mode']){
     const measured=await p.locator('#'+id).evaluate(e=>{const a=e.closest('label'),r=e.getBoundingClientRect(),l=a.getBoundingClientRect();
      return {rect:[r.left,r.right],parent:[l.left,l.right],scroll:a.scrollWidth,client:a.clientWidth};});
     A.ok(measured.rect[0]>=measured.parent[0]-1&&measured.rect[1]<=measured.parent[1]+1&&measured.scroll<=measured.client+1,
      'actual native select fits its label at 200%: '+JSON.stringify({width,id,measured}));
    }
    A.ok(h.requests.every(u=>allowed.has(u)||cacheURLs.has(u)||u===rawURL),JSON.stringify(h.requests));A.deepEqual(h.errors,[]);
    console.log('PASS',engine,width,'synthetic cache, owner opt-in/history privacy, local overlay, geometry and text scaling');
   }finally{h.releaseRaw();await p.close();}
  }
  for(const width of widths){
   const h=await harness(browser,width,{variant:{attackFlags:true,historicalAttacks:true}}),p=h.p,attack=p.locator('#attacks-only');
   const visible=()=>p.locator('#castle-records [data-record-castle]').evaluateAll(es=>es.map(e=>Number(e.dataset.recordCastle)));
   try{
    await p.goto(target);await waitText(p,'status',newest);
    await waitText(p,'attack-status','3 castles reported under attack; 4 of 100 have an explicit attack flag.');
    A.ok(await attack.isEnabled());A.equal(h.rawCalls(),0);
    A.equal(await p.locator('#records-disclosure').getAttribute('open'),null);await noOverflow(p);
    await p.locator('#records-disclosure summary').press('Enter');A.ok(await p.locator('.records-scroll').isVisible());await noOverflow(p);
    const both=await fitPoint(p,3,21);A.ok(both.gold>=4&&both.orange>=4,JSON.stringify(both));
    const only=await fitPoint(p,1,15);A.ok(only.orange>=4&&only.hit,JSON.stringify(only));
    if(width<400)await p.touchscreen.tap(only.x,only.y);else await p.mouse.click(only.x,only.y);
    A.equal(await p.locator('#castle-select').inputValue(),'33');await waitText(p,'details','Reported under attack in this saved observation');
    await attack.check();A.deepEqual(await visible(),[33,67,95]);
    await p.locator('#filters button[data-faction="Ezomyte"]').click();A.deepEqual(await visible(),[33,95]);
    await p.locator('#owner-query').fill('#67');A.deepEqual(await visible(),[33,67,95]);A.equal(h.rawCalls(),0);
    await openKeyboardCastleResult(p,width,67,newest,'#67');await waitText(p,'details','Reported under attack in this saved observation');
    const attackedRow=p.locator('#castle-records tr').filter({has:p.locator('[data-record-castle="67"]')});
    A.equal(await attackedRow.count(),1);A.ok(await attackedRow.isVisible());
    A.match(await attackedRow.innerText(),/Reported under attack/);
    await p.locator('#history-select').selectOption(older);await waitText(p,'status',older);
    A.equal(await attack.isEnabled(),false);A.equal(await attack.isChecked(),false);await waitText(p,'attack-status','No attack flags supplied');
    A.doesNotMatch(await p.locator('#details').innerText(),/Reported under attack/);
    await p.locator('#replay').press('End');await waitText(p,'status',newest);A.ok(await attack.isEnabled());A.equal(await attack.isChecked(),false);
    await p.locator('#owner-clear').click();await p.locator('#filters button[data-faction="all"]').click();
    await attack.check();A.deepEqual(await visible(),[33,67,95]);
    // Same snapshot is not a new selection; both distinct historical frames
    // start unchecked. Earlier flags are saved evidence, never current safety.
    const refreshRole=p.getByRole('combobox',{name:'Sort list',exact:true}),refreshSort=labelledNativeSelect(p,'records-sort','Sort list'),sortRequests=h.requests.length;
    await assertNamedNativeSelect(p,refreshRole,'records-sort','Sort list');
    await refreshSort.selectOption('commanders-low');A.deepEqual(await visible(),[33,67,95]);A.equal(h.requests.length,sortRequests);
    const sameFrameRequests=h.requests.length;
    await p.locator('#refresh').press('Enter');
    await p.waitForFunction(()=>document.getElementById('refresh').getAttribute('aria-disabled')==='false');
    A.equal(await p.locator('#history-select').inputValue(),newest);A.ok(await attack.isChecked());A.deepEqual(await visible(),[33,67,95]);
    A.deepEqual(h.requests.slice(sameFrameRequests).sort(),[...cacheURLs.keys()].sort());
    A.equal(await refreshSort.inputValue(),'commanders-low');await refreshSort.selectOption('castle');A.deepEqual(await visible(),[33,67,95]);
    const firstOld='2026-01-01T10:00:00Z',secondOld='2026-01-01T09:00:00Z';
    const historyChoice=p.locator('#history-select'),ownerInput=p.locator('#owner-query');
    await historyChoice.selectOption(firstOld);await waitText(p,'status',firstOld);
    A.equal(await p.locator('#status').getAttribute('data-state'),'historical');
    await recordOwnerColumn(p,false);A.equal(h.rawCalls(),0);
    A.ok(await attack.isEnabled());A.equal(await attack.isChecked(),false);
    A.equal(await p.locator('#attack-status').innerText(),'1 castle reported under attack; 2 of 100 have an explicit attack flag. Saved observation only. Missing flags do not mean castles were safe. Search matches and weapon flags remain visible when filtering.');
    A.equal(await p.locator('#show-owners').isEnabled(),false);A.equal(await p.locator('#leaderboard-owners').count(),0);
    A.equal(await p.locator('#owner-exact').isEnabled(),false);
    await attack.press('Space');A.ok(await attack.isChecked());A.deepEqual(await visible(),[33,94]);
    A.deepEqual(await p.locator('#castle-select option').evaluateAll(es=>es.map(e=>e.value)),['','33','94']);
    await p.locator('#castle-select').selectOption('33');await waitText(p,'details','Reported under attack in this saved observation');
    await p.locator('#filters [data-faction="Karui"]').click();A.deepEqual(await visible(),[94]);
    await ownerInput.fill('#67');A.deepEqual(await visible(),[67,94]);
    await openKeyboardCastleResult(p,width,67,firstOld,'#67');A.doesNotMatch(await p.locator('#details').innerText(),/Reported under attack/);
    A.ok(await attack.isChecked());A.equal(await ownerInput.inputValue(),'#67');
    A.equal(await p.locator('#filters [data-faction="Karui"]').getAttribute('aria-pressed'),'true');
    await p.locator('#owner-clear').click();await p.locator('#filters [data-faction="all"]').click();A.deepEqual(await visible(),[33,94]);
    await historyChoice.selectOption(secondOld);await waitText(p,'status',secondOld);
    A.ok(await attack.isEnabled());A.equal(await attack.isChecked(),false);
    await attack.check();A.deepEqual(await visible(),[67,94]);
    // Explicit false is known evidence, not a reported attack or a safety claim.
    const falseOnly='2026-01-01T08:00:00Z';
    await historyChoice.selectOption(falseOnly);await waitText(p,'status',falseOnly);
    A.equal(await p.locator('#status').getAttribute('data-state'),'historical');
    A.ok(await attack.isEnabled());A.equal(await attack.isChecked(),false);
    A.equal(await p.locator('#attack-status').innerText(),'0 castles reported under attack; 1 of 100 has an explicit attack flag. Saved observation only. Missing flags do not mean castles were safe. Search matches and weapon flags remain visible when filtering.');
    await attack.press('Space');A.ok(await attack.isChecked());
    A.deepEqual(await visible(),[94],'only the independent weapon flag remains visible');
    A.deepEqual(await p.locator('#castle-select option').evaluateAll(es=>es.map(e=>e.value)),['','94']);
    await ownerInput.fill('#12');A.deepEqual(await visible(),[12,94],'explicit-false castle can be found, but is not an attack match');
    await p.locator('#castle-select').selectOption('12');await waitText(p,'details','Castle #12');
    A.doesNotMatch(await p.locator('#details').innerText(),/Reported under attack/);
    await p.locator('#owner-clear').click();A.deepEqual(await visible(),[94]);
    A.equal(await p.locator('#show-owners').isEnabled(),false);A.equal(h.rawCalls(),0);
    await noOverflow(p);
    await p.locator('#replay').press('End');await waitText(p,'status',newest);
    A.ok(await attack.isEnabled());A.equal(await attack.isChecked(),false);
    await attack.check();A.deepEqual(await visible(),[33,67,95]);A.equal(h.rawCalls(),0);
    const noPoll=h.requests.length;await p.clock.fastForward(7200001);await waitText(p,'status','more than two hours old');
    A.equal(await attack.isEnabled(),false);A.equal(await attack.isChecked(),false);A.equal((await visible()).length,100);A.equal(h.rawCalls(),0);A.equal(h.requests.length,noPoll);
    await waitText(p,'attack-status','3 castles reported under attack');await noOverflow(p);
    await historyChoice.selectOption(firstOld);await waitText(p,'status',firstOld);
    A.equal(await attack.isEnabled(),false);A.equal(await attack.isChecked(),false);A.equal((await visible()).length,100);
    A.equal(await p.locator('#show-owners').isEnabled(),false);A.equal(h.requests.length,noPoll);
    await p.locator('#replay').press('End');await waitText(p,'status',newest);
    A.equal(await attack.isEnabled(),false);A.equal(await attack.isChecked(),false);
    A.ok(await p.locator('.records-scroll').isVisible());await noOverflow(p);
    if(width===390){
     // An explicit refresh can complete while a reader has moved keyboard
     // focus to a change. A rejected archive leaves only the latest frame.
     const nextFiles=bundle({attackFlags:true,badHistoryOwner:true});
     let requested,release;const held=new Promise(resolve=>{requested=resolve;}),gate=new Promise(resolve=>{release=resolve;});
     await p.route('**/cache-v4/*.json',async route=>{
      const kind=cacheURLs.get(route.request().url());A.ok(kind);
      if(kind==='index'){requested();await gate;}
      return route.fulfill({contentType:'application/json',body:nextFiles[kind]});
     });
     const beforeRefresh=h.requests.length;
     try{
      await p.locator('#refresh').press('Enter');
      let timer;try{await Promise.race([held,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('No explicit held cache refresh')),5000);})]);}finally{clearTimeout(timer);}
      await openChanges(p,older,newest,1);await p.keyboard.press('Tab');
      const changed=await p.locator('#changes button[data-change-castle="1"]').elementHandle();
      A.ok(await changed.evaluate(e=>e===document.activeElement));
      release();await waitText(p,'status','Some older snapshots unavailable');
      A.equal(await changed.evaluate(e=>e.isConnected),false);
      A.equal(await p.locator('#history-select').inputValue(),newest);A.equal(await p.locator('#history-select option').count(),1);
      A.equal(await p.locator('#changes button').count(),0);A.equal(await p.locator('#changes-title').count(),0);
      A.ok(await p.locator('#recent-changes').isDisabled());A.ok(await p.locator('#changes').isVisible());
      await p.waitForFunction(()=>{const e=document.getElementById('history-title'),r=e.getBoundingClientRect();return document.activeElement===e&&r.top>=-1&&r.bottom<=innerHeight+1&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));});
      A.deepEqual(h.requests.slice(beforeRefresh).sort(),[...cacheURLs.keys()].sort());A.equal(h.rawCalls(),0);
      await noOverflow(p);
     }finally{release();}
    }
    A.ok(h.requests.every(u=>allowed.has(u)||cacheURLs.has(u)),JSON.stringify(h.requests));A.deepEqual(h.errors,[]);
    console.log('PASS',engine,width,'reported attack flags, double ring, filters, saved history, stale and no owner requests');
   }finally{h.releaseRaw();await p.close();}
  }
  // Exact post-event-style destruction case, synthetic data only. Every prior
  // ordinary/attack/owner fixture above runs unchanged against cache-v4.
  for(const width of widths){
   const h=await harness(browser,width,{variant:{destroyedFlags:true,destroyedChoiceHistory:true}}),p=h.p,attack=p.locator('#attacks-only');
   try{
    await p.goto(target);await waitText(p,'status',newest);
    A.equal(await p.locator('#status').getAttribute('data-state'),'saved');
    A.equal(await p.locator('#castle-select option').count(),101);
    A.match(await p.locator('#stats').innerText(),/32 \/ 99.*32 \/ 99.*35 \/ 99.*1 destroyed/s);
    A.equal(await p.locator('#event-status').innerText(),'No weapon-related flag supplied in this snapshot.');
    const findDestroyed=p.locator('#find-destroyed'),destroyedChoice=p.locator('#destroyed-choice');
    const assertDestroyedPointerReveal=async(id,at)=>{
     const state=await p.evaluate(async ({id,at})=>{
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
      const heading=document.getElementById('detail-title'),facts=document.getElementById('details');
      const source=facts.firstElementChild,name=facts.querySelector('h3');
      const inspect=e=>{
       if(!e)return {visible:false};
       const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
       return {visible:r.width>0&&r.height>0&&r.top>=-1&&r.bottom<=innerHeight+1&&r.left>=-1&&r.right<=innerWidth+1&&e.contains(document.elementFromPoint(x,y)),rect:[r.left,r.top,r.right,r.bottom]};
      };
      return {focused:document.activeElement===heading,heading:inspect(heading),source:inspect(source),name:inspect(name),
       exactIdentity:name?.textContent==='Castle #'+id+' · Destroyed — no longer in play',exactObservation:source?.querySelector('time')?.dateTime===at};
     },{id,at});
     A.ok(state.focused&&state.heading.visible&&state.source.visible&&state.name.visible&&state.exactIdentity&&state.exactObservation,
      'trusted pointer opens exact visible destroyed detail and observation: '+JSON.stringify({width,id,state}));
    };
    A.equal(await findDestroyed.innerText(),'View destroyed castle #43');A.ok(await findDestroyed.isVisible());A.ok(await destroyedChoice.isHidden());
    const about=p.locator('#about-data'),result=p.locator('#event-official-result');
    A.equal(await about.getAttribute('open'),null);await eventResultBeforeMap(p,width);
    A.ok(await result.isVisible());
    const resultText='Dec 26 event result: GGG confirmed the Karui won control of the weapon. The Ezomyte-held Weylin Acropolis was destroyed, leaving a corruption zone with 100% monster effectiveness: tougher monsters, better rewards and more experience. The saved map does not establish Weylin’s castle number. Official result ↗';
    A.equal(await result.innerText(),resultText);
    const resultLink=result.getByRole('link',{name:'Official result ↗',exact:true});
    A.equal(await resultLink.getAttribute('href'),'https://pathofexile2.com/community/post/30150');
    A.equal(await resultLink.getAttribute('target'),'_blank');
    A.equal(await resultLink.getAttribute('rel'),'noopener noreferrer');
    A.equal(await resultLink.count(),1);A.equal(await p.locator('a[href="https://pathofexile2.com/community/post/30150"]').count(),1);await noOverflow(p);
    const beforeResult=h.requests.length;
    await p.locator('#recent-changes').focus();await p.keyboard.press('Tab');
    await p.waitForFunction(()=>{const e=document.querySelector('#event-official-result a');return document.activeElement===e&&[...e.getClientRects()].some(r=>r.top>=-1&&r.bottom<=innerHeight+1&&r.left>=0&&r.right<=innerWidth+1&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)));});
    A.equal(h.requests.length,beforeResult);A.equal(h.rawCalls(),0);
    await about.locator('summary').press('Enter');A.ok(await p.locator('#source-line').isVisible());A.ok(await result.isVisible());A.equal(await result.innerText(),resultText);
    await about.locator('summary').press('Enter');A.equal(await about.getAttribute('open'),null);A.ok(await result.isVisible());
    A.equal(await p.locator('#find-weapon').isEnabled(),false);
    await waitText(p,'attack-status','2 castles reported under attack; 2 of 99 castles in play have an explicit attack flag.');
    A.equal(await p.locator('#records-disclosure').getAttribute('open'),null);await noOverflow(p);
    await p.locator('#records-disclosure summary').press('Enter');A.ok(await p.locator('.records-scroll').isVisible());await noOverflow(p);
    A.equal(await p.locator('#castle-records tr').count(),100);
    await recordOwnerColumn(p,false);A.equal(h.rawCalls(),0);
    const recordsRole=p.getByRole('combobox',{name:'Sort list',exact:true}),recordsSort=labelledNativeSelect(p,'records-sort','Sort list');
    const listIds=()=>p.locator('#castle-records [data-record-castle]').evaluateAll(es=>es.map(e=>Number(e.dataset.recordCastle)));
    const sortedState=()=>p.evaluate(()=>({
     at:document.getElementById('history-select').value,selection:document.getElementById('castle-select').value,
     choices:[...document.getElementById('castle-select').options].map(o=>[o.value,o.textContent]),
     query:document.getElementById('owner-query').value,attacks:document.getElementById('attacks-only').checked,
     faction:[...document.querySelectorAll('#filters [aria-pressed="true"]')].map(b=>b.dataset.faction),
     selected:[...document.querySelectorAll('#castle-records tr[data-selected="true"] [data-record-castle]')].map(b=>b.dataset.recordCastle),
     count:document.getElementById('records-count').textContent,details:document.getElementById('details').textContent,
     history:history.length,url:location.href
    }));
    const sortedRows=()=>p.locator('#castle-records tr').evaluateAll(rows=>rows.map(row=>[Number(row.querySelector('[data-record-castle]').dataset.recordCastle),[...row.children].map(td=>[td.textContent,td.hidden])]).sort((a,b)=>a[0]-b[0]));
    const sortedHeader=()=>p.locator('#records-disclosure th[aria-sort]').evaluateAll(es=>es.map(e=>[e.textContent,e.getAttribute('aria-sort')]));
    const allIds=Array.from({length:100},(_,id)=>id),activeIds=allIds.filter(id=>id!==43);
    const strengthAsc=[97,98,99,...allIds.slice(0,97)].filter(id=>id!==43);
    const sortPreTab=await assertNativeSelectBeforeTab(p,'records-sort','Sort list');A.equal(await recordsSort.count(),1);
    const expectedSortOptions=[['castle','Castle number'],['commanders-high','Most commanders'],['commanders-low','Fewest commanders'],['strength-high','Highest strength'],['strength-low','Lowest strength']];
    A.equal(await recordsSort.inputValue(),'castle');
    A.deepEqual(await recordsSort.locator('option').evaluateAll(es=>es.map(e=>[e.value,e.textContent])),expectedSortOptions);
    // The existing list summary owns the next native Tab stop. The table scroll
    // region is still independently keyboard-accessible immediately afterward.
    await p.keyboard.press('Tab');
    try{await p.waitForFunction(()=>{const e=document.getElementById('records-sort'),r=e.getBoundingClientRect();return document.activeElement===e&&r.width>=44&&r.height>=44&&r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));});}catch(error){try{console.error('native sort Tab geometry: '+JSON.stringify({before:sortPreTab,after:await nativeSelectState(p,'records-sort','Sort list')}));}catch{console.error('native sort Tab geometry unavailable');}throw error;}
    await assertNamedNativeSelect(p,recordsRole,'records-sort','Sort list',sortPreTab);A.equal(await recordsSort.inputValue(),'castle');
    A.deepEqual(await recordsSort.locator('option').evaluateAll(es=>es.map(e=>[e.value,e.textContent])),expectedSortOptions);
    A.deepEqual(await listIds(),allIds);A.deepEqual(await sortedHeader(),[['Castle','ascending']]);
    await p.keyboard.press('Tab');A.ok(await p.locator('.records-scroll').evaluate(e=>e===document.activeElement));
    await p.keyboard.press('Shift+Tab');A.ok(await recordsSort.evaluate(e=>e===document.activeElement));
    const sortBefore=await sortedState(),rowsBefore=await sortedRows(),requestsBeforeSort=h.requests.length;
    for(const [mode,expect,heading,order] of [
     ['commanders-high',[...activeIds].reverse().concat(43),'Commanders','descending'],
     ['commanders-low',activeIds.concat(43),'Commanders','ascending'],
     ['strength-high',[...strengthAsc].reverse().concat(43),'Strength','descending'],
     ['strength-low',strengthAsc.concat(43),'Strength','ascending'],
     ['castle',allIds,'Castle','ascending']
    ]){
     await recordsSort.selectOption(mode);
     A.equal(await recordsSort.inputValue(),mode);A.ok(await recordsSort.evaluate(e=>e===document.activeElement));
     A.deepEqual(await listIds(),expect);A.deepEqual(await sortedHeader(),[[heading,order]]);
     A.deepEqual(await sortedState(),sortBefore);A.deepEqual(await sortedRows(),rowsBefore);
     A.equal(h.requests.length,requestsBeforeSort);A.equal(h.rawCalls(),0);await noOverflow(p);
    }
    await recordsSort.selectOption('strength-high');A.deepEqual(await listIds(),[...strengthAsc].reverse().concat(43));
    await p.locator('#records-disclosure summary').press('Enter');await assertNativeSelectHidden(p,recordsSort,'records-sort','Sort list','disclosure');await noOverflow(p);
    await p.locator('#records-disclosure summary').press('Enter');A.equal(await recordsSort.inputValue(),'strength-high');A.deepEqual(await listIds(),[...strengthAsc].reverse().concat(43));
    A.deepEqual(await sortedHeader(),[['Strength','descending']]);await reachNamedNativeSelect(p,recordsSort,'records-sort','Sort list','#records-disclosure summary');
    await recordsSort.selectOption('castle');A.deepEqual(await listIds(),allIds);A.deepEqual(await sortedState(),sortBefore);
    A.equal(h.requests.length,requestsBeforeSort);await noOverflow(p);
    const row=p.locator('#castle-records tr').filter({has:p.locator('[data-record-castle="43"]')});
    A.deepEqual(await row.locator('td').allTextContents(),['#43','1, 16','Destroyed · recorded faction: Maraketh','Owner not shown','Not in play','Not in play','Destroyed (not in play)']);
    const opt=p.locator('#castle-select option[value="43"]');
    A.equal(await opt.textContent(),width<1200?'#43 Out':'#43 · Destroyed (not in play)');
    A.equal(await opt.getAttribute('aria-label'),'#43 · Destroyed (not in play)');
    A.equal(await opt.getAttribute('title'),'#43 · Destroyed (not in play)');
    await p.locator('#owner-query').fill('#43');
    await p.locator('#owner-results button[data-owner-match="43"]').press('Enter');
    await waitText(p,'details','Castle #43 · Destroyed — no longer in play');
    A.equal(await p.locator('#castle-select').inputValue(),'43');
    A.match(await p.locator('#details').innerText(),/Last recorded faction: Maraketh.*Atlas block: 1, 16/s);
    A.doesNotMatch(await p.locator('#details').innerText(),/Reported owner|Relative strength|Commanders|Reported under attack|Source flag/);
    A.equal(await p.locator('#details dl').count(),0);
    // The destroyed detail has no active neighbors; focus remains on the
    // same exact visible heading, and the next Tab reaches Show owners.
    await p.waitForFunction(()=>{const e=document.getElementById('detail-title'),r=e.getBoundingClientRect();return document.activeElement===e&&r.top>=-1&&r.bottom<=innerHeight+1&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));});
    await p.keyboard.press('Tab');A.ok(await p.locator('#show-owners').evaluate(e=>document.activeElement===e));
    await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    A.ok(await p.locator('#show-owners').evaluate(e=>document.activeElement===e));
    A.equal(h.rawCalls(),0);
    await p.locator('#owner-clear').press('Enter');await attack.check();
    A.deepEqual(await p.locator('#castle-records [data-record-castle]').evaluateAll(es=>es.map(e=>Number(e.dataset.recordCastle))),[70,92]);
    // Discover the exact destroyed record even with both faction and attack filters.
    await p.locator('#filters [data-faction="Maraketh"]').click();
    await p.locator('#owner-query').fill('#0');
    await findDestroyed.press('Space');await waitText(p,'details','Castle #43 · Destroyed — no longer in play');
    A.equal(await p.locator('#castle-select').inputValue(),'43');
    A.equal(await p.locator('#owner-query').inputValue(),'#0');A.ok(await attack.isChecked());
    A.equal(await p.locator('#filters [data-faction="Maraketh"]').getAttribute('aria-pressed'),'true');
    A.deepEqual(await p.locator('#castle-records [data-record-castle]').evaluateAll(es=>es.map(e=>Number(e.dataset.recordCastle))),[0,43,70,92]);
    A.equal(await p.locator('#castle-selected-label').innerText(),'#43 · Destroyed (not in play) · Shown outside filters');
    await p.waitForFunction(()=>{const e=document.getElementById('detail-title'),r=e.getBoundingClientRect();return document.activeElement===e&&r.top>=-1&&r.bottom<=innerHeight+1&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));});
    const selectedRuins=await fitPoint(p,1,16);A.ok(selectedRuins.hit&&selectedRuins.selected>=4,JSON.stringify(selectedRuins));
    const filteredSortState=await sortedState(),filteredSortRequests=h.requests.length;
    await reachNamedNativeSelect(p,recordsSort,'records-sort','Sort list','#records-disclosure summary');
    await recordsSort.selectOption('commanders-high');A.deepEqual(await listIds(),[92,70,0,43]);A.deepEqual(await sortedState(),filteredSortState);
    await recordsSort.selectOption('commanders-low');A.deepEqual(await listIds(),[0,70,92,43]);A.deepEqual(await sortedState(),filteredSortState);
    A.equal(h.requests.length,filteredSortRequests);A.equal(h.rawCalls(),0);
    await p.locator('#castle-select').selectOption('');
    A.deepEqual(await p.locator('#castle-records [data-record-castle]').evaluateAll(es=>es.map(e=>Number(e.dataset.recordCastle))),[0,70,92]);
    A.equal(await recordsSort.inputValue(),'commanders-low');await reachNamedNativeSelect(p,recordsSort,'records-sort','Sort list','#records-disclosure summary');await recordsSort.selectOption('castle');A.deepEqual(await listIds(),[0,70,92]);
    // The same current single-ruin control must reveal its exact detail from a real tap or pointer, not just keyboard.
    if(width<400)await findDestroyed.tap();else await findDestroyed.click();
    await waitText(p,'details','Castle #43 · Destroyed — no longer in play');
    await assertDestroyedPointerReveal(43,newest);
    A.equal(await p.locator('#castle-select').inputValue(),'43');
    A.equal(await p.locator('#history-select').inputValue(),newest);
    A.equal(await p.locator('#owner-query').inputValue(),'#0');A.ok(await attack.isChecked());
    A.equal(await p.locator('#filters [data-faction="Maraketh"]').getAttribute('aria-pressed'),'true');
    A.deepEqual(await p.locator('#castle-records [data-record-castle]').evaluateAll(es=>es.map(e=>Number(e.dataset.recordCastle))),[0,43,70,92]);
    A.equal(await p.locator('#castle-selected-label').innerText(),'#43 · Destroyed (not in play) · Shown outside filters');
    A.doesNotMatch(await p.locator('#details').innerText(),/Reported owner|Relative strength|Commanders|Reported under attack|Source flag/);
    A.equal(await p.locator('#details dl').count(),0);A.equal(h.rawCalls(),0);
    await p.locator('#castle-select').selectOption('');
    A.deepEqual(await p.locator('#castle-records [data-record-castle]').evaluateAll(es=>es.map(e=>Number(e.dataset.recordCastle))),[0,70,92]);
    await p.locator('#owner-clear').click();await p.locator('#filters [data-faction="all"]').click();
    const historySortRequests=h.requests.length;
    await reachNamedNativeSelect(p,recordsSort,'records-sort','Sort list','#records-disclosure summary');
    await recordsSort.selectOption('commanders-high');A.equal(h.requests.length,historySortRequests);
    await p.locator('#history-select').selectOption('2026-01-01T10:00:00Z');await waitText(p,'status','2026-01-01T10:00:00Z');
    A.equal(await recordsSort.inputValue(),'commanders-high');
    A.deepEqual(await listIds(),allIds.filter(id=>id!==43&&id!==44).reverse().concat(43,44));
    A.deepEqual(await sortedHeader(),[['Commanders','descending']]);
    A.equal(h.requests.length,historySortRequests);A.equal(h.rawCalls(),0);
    await reachNamedNativeSelect(p,recordsSort,'records-sort','Sort list','#records-disclosure summary');
    await recordsSort.selectOption('castle');A.deepEqual(await listIds(),allIds);
    A.ok(await destroyedChoice.isVisible());A.equal(await p.locator('#destroyed-count').textContent(),'2 destroyed castles');
    A.deepEqual(await destroyedChoice.locator('option').evaluateAll(es=>es.map(e=>e.value)),['','43','44']);
    A.equal(await destroyedChoice.inputValue(),'');A.ok(await findDestroyed.isDisabled());
    await destroyedChoice.selectOption('44');await findDestroyed.click();
    await waitText(p,'details','Castle #44 · Destroyed — no longer in play');A.equal(await p.locator('#castle-select').inputValue(),'44');
    await assertDestroyedPointerReveal(44,'2026-01-01T10:00:00Z');
    A.equal(await p.locator('#history-select').inputValue(),'2026-01-01T10:00:00Z');
    A.equal(await p.locator('#owner-query').inputValue(),'');
    A.equal(await p.locator('#filters [data-faction="all"]').getAttribute('aria-pressed'),'true');
    A.ok(await attack.isEnabled());A.equal(await attack.isChecked(),false);
    A.equal(await p.locator('#show-owners').isEnabled(),false);A.equal(await p.locator('#leaderboard-owners').count(),0);
    A.equal(h.rawCalls(),0);
    await noOverflow(p);const enlarged=await p.addStyleTag({content:'html{font-size:200%!important}'});await noOverflow(p);
    const controls=await p.evaluate(()=>['destroyed-choice','find-destroyed'].map(id=>{const e=document.getElementById(id),r=e.getBoundingClientRect();return {id,height:r.height,width:r.width,left:r.left,right:r.right,viewport:innerWidth};}));
    A.ok(controls.every(r=>r.height>=44&&r.width>=44&&r.left>=-1&&r.right<=r.viewport+1),'enlarged destroyed shortcut controls retain their hit area: '+JSON.stringify(controls));
    const sortRect=await recordsSort.evaluate(e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,height:r.height,viewport:innerWidth};});
    A.ok(sortRect.width>=44&&sortRect.height>=44&&sortRect.left>=-1&&sortRect.right<=sortRect.viewport+1,'enlarged Sort list fits: '+JSON.stringify(sortRect));
    await destroyedChoice.selectOption('43');A.equal(await destroyedChoice.inputValue(),'43');A.ok(await findDestroyed.isEnabled());
    await findDestroyed.press('Enter');
    await waitText(p,'details','Castle #43 · Destroyed — no longer in play');
    A.equal(await p.locator('#castle-select').inputValue(),'43');
    A.equal(await p.locator('#castle-records tr[data-selected="true"] [data-record-castle]').getAttribute('data-record-castle'),'43');
    A.equal(await p.locator('#history-select').inputValue(),'2026-01-01T10:00:00Z');
    A.equal(await p.locator('#owner-query').inputValue(),'');
    A.equal(await p.locator('#filters [data-faction="all"]').getAttribute('aria-pressed'),'true');
    A.equal(await attack.isEnabled(),true);A.equal(await attack.isChecked(),false);A.equal(await p.locator('#castle-records tr').count(),100);
    A.equal(await p.locator('#attack-status').innerText(),'2 castles reported under attack; 2 of 98 castles in play have an explicit attack flag. Saved observation only. Missing flags do not mean castles were safe. Search matches and weapon flags remain visible when filtering.');
    A.equal(await p.locator('#castle-selected-label').innerText(),'#43 · Destroyed (not in play)');
    await p.waitForFunction(()=>{const e=document.getElementById('detail-title'),r=e.getBoundingClientRect();return document.activeElement===e&&r.top>=-1&&r.bottom<=innerHeight+1&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));});
    await noOverflow(p);
    await enlarged.evaluate(e=>e.remove());
    // Two active attacks in this earlier frame; ruins remain outside the filter.
    const historicalRows=()=>p.locator('#castle-records [data-record-castle]').evaluateAll(es=>es.map(e=>Number(e.dataset.recordCastle)));
    await attack.press('Space');A.equal(await attack.isChecked(),true);
    A.deepEqual(await historicalRows(),[70,92]);
    A.deepEqual(await p.locator('#castle-select option').evaluateAll(es=>es.map(e=>e.value)),['','70','92']);
    A.equal(await p.locator('#castle-select').inputValue(),'');
    A.equal(await p.locator('#show-owners').isEnabled(),false);
    await destroyedChoice.selectOption('43');await findDestroyed.press('Enter');
    await waitText(p,'details','Castle #43 · Destroyed — no longer in play');
    A.equal(await attack.isChecked(),true);A.deepEqual(await historicalRows(),[43,70,92]);
    A.equal(await p.locator('#castle-select').inputValue(),'43');
    A.equal(await p.locator('#castle-selected-label').innerText(),'#43 · Destroyed (not in play) · Shown outside filters');
    A.equal(await p.locator('#history-select').inputValue(),'2026-01-01T10:00:00Z');
    await p.waitForFunction(()=>{const e=document.getElementById('detail-title'),r=e.getBoundingClientRect();return document.activeElement===e&&r.top>=-1&&r.bottom<=innerHeight+1&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));});
    // Returning to the unfiltered view preserves that selected ruin and the old test state.
    await attack.press('Space');A.equal(await attack.isChecked(),false);
    A.equal(await p.locator('#castle-records tr').count(),100);
    A.equal(await p.locator('#castle-select').inputValue(),'43');
    A.equal(await p.locator('#castle-selected-label').innerText(),'#43 · Destroyed (not in play)');
    A.equal(h.rawCalls(),0);
    await p.locator('#history-select').selectOption(older);await waitText(p,'status',older);
    A.ok(await p.locator('#destroyed-actions').isHidden());A.ok(await findDestroyed.isDisabled());A.equal(await destroyedChoice.inputValue(),'');
    A.equal(await attack.isEnabled(),false);A.equal(await attack.isChecked(),false);A.equal(await p.locator('#show-owners').isEnabled(),false);
    A.equal(await p.locator('#castle-select option').count(),101);A.equal(await p.locator('#castle-records tr').count(),100);
    A.doesNotMatch(await p.locator('#stats').innerText(),/destroyed/);
    A.match(await p.locator('#event-status').innerText(),/Castle #95.*HasWeapon.*WeaponPreparing/);
    A.equal(await about.getAttribute('open'),null);A.ok(await result.isVisible());
    await about.locator('summary').press('Enter');await result.scrollIntoViewIfNeeded();
    A.equal(await result.innerText(),resultText);
    await about.locator('summary').press('Enter');A.equal(await about.getAttribute('open'),null);
    A.ok(await p.locator('#find-weapon').isEnabled());
    await p.locator('#castle-select').selectOption('43');await waitText(p,'details','Castle #43 · Ezomyte');A.ok(await p.locator('#details dl').isVisible());
    // Older saved observation: missing Destroyed is not an explicit false.
    await p.locator('#filters [data-faction="Karui"]').click();await p.locator('#owner-query').fill('#0');
    await openChanges(p,'2026-01-01T10:00:00Z',older,3);
    A.deepEqual(await p.locator('[data-unmarked-destroyed-changes] button').evaluateAll(es=>es.map(e=>e.textContent)),[
     '#43: Destroyed flag missing; status unconfirmed · recorded faction: Ezomyte',
     '#44: Source reports not destroyed · recorded faction: Ezomyte'
    ]);
    await openKeyboardCastleResult(p,width,43,older,'#0',p.locator('#changes button[data-change-castle="43"]'));
    A.equal(await p.locator('#filters [data-faction="Karui"]').getAttribute('aria-pressed'),'true');
    A.equal(await p.locator('#castle-selected-label').innerText(),'#43 · Ezomyte · Shown outside filters');
    A.equal(await p.locator('#castle-records tr[data-selected="true"] [data-record-castle]').getAttribute('data-record-castle'),'43');
    A.ok(await attack.isDisabled());A.equal(await attack.isChecked(),false);A.equal(h.rawCalls(),0);
    await p.locator('#history-disclosure summary').press('Enter');
    await p.locator('#owner-clear').click();await p.locator('#filters [data-faction="all"]').click();
    await p.locator('#castle-select').selectOption('43');
    await p.locator('#replay').press('End');await waitText(p,'status',newest);
    A.equal(await p.locator('#find-weapon').isEnabled(),false);A.equal(await p.locator('#castle-select').inputValue(),'43');
    await waitText(p,'details','Castle #43 · Destroyed — no longer in play');
    await p.locator('#history-disclosure summary').press('Enter');A.ok(await p.locator('#changes').isVisible());
    A.match(await p.locator('#changes').innerText(),/#1: Karui → Maraketh/);
    A.doesNotMatch(await p.locator('#changes').innerText(),/#43: Ezomyte → Maraketh/);
    A.equal(await p.locator('[data-destroyed-changes] li').innerText(),'#43: Destroyed · recorded faction: Maraketh');
    A.match(await p.locator('#history-metrics').innerText(),/1 destroyed/);
    A.deepEqual(await p.locator('#changes button').evaluateAll(es=>es.map(e=>e.dataset.changeCastle)),['1','43']);
    A.equal(await p.locator('#recent-changes').innerText(),'2 castle changes (faction / destroyed reports) →');
    A.deepEqual(await p.locator('#changes time').evaluateAll(es=>es.map(e=>[e.dateTime,e.textContent,e.title])),[exactTime(older),exactTime(newest)]);
    await p.locator('#filters [data-faction="Karui"]').click();await attack.check();await p.locator('#owner-query').fill('#0');
    await p.locator('#changes button[data-change-castle="43"]').press('Enter');
    A.equal(await p.locator('#castle-select').inputValue(),'43');A.equal(await p.locator('#history-select').inputValue(),newest);
    A.equal(await p.locator('#owner-query').inputValue(),'#0');A.ok(await attack.isChecked());
    A.equal(await p.locator('#filters [data-faction="Karui"]').getAttribute('aria-pressed'),'true');
    A.equal(await p.locator('#castle-selected-label').innerText(),'#43 · Destroyed (not in play) · Shown outside filters');
    A.equal(await p.locator('#castle-records tr[data-selected="true"] [data-record-castle]').getAttribute('data-record-castle'),'43');
    await p.waitForFunction(()=>{const e=document.getElementById('detail-title'),r=e.getBoundingClientRect();return document.activeElement===e&&r.top>=-1&&r.bottom<=innerHeight+1&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));});
    const changeRuins=await fitPoint(p,1,16);A.ok(changeRuins.hit&&changeRuins.selected>=4,JSON.stringify(changeRuins));A.equal(h.rawCalls(),0);
    await p.locator('#owner-clear').click();await attack.uncheck();await p.locator('#filters [data-faction="all"]').click();
    await p.locator('#castle-select').selectOption('43');
    await p.addStyleTag({content:'html{font-size:200%!important}'});await noOverflow(p);
    A.equal(await p.locator('#castle-selected-label').innerText(),'#43 · Destroyed (not in play)');
    A.equal(await findDestroyed.innerText(),'View destroyed castle #43');A.ok(await findDestroyed.isEnabled());A.ok(await destroyedChoice.isHidden());
    A.equal(h.rawCalls(),0);A.ok(h.requests.every(u=>allowed.has(u)||cacheURLs.has(u)));A.deepEqual(h.errors,[]);
    console.log('PASS',engine,width,'destroyed castle history, no active weapon/attack/owner implication, layout and no raw requests');
   }finally{h.releaseRaw();await p.close();}
  }
  // Compare arbitrary verified earlier times using the existing later observation.
  // Separate synthetic pages, same original browser, no additional launch.
  for(const width of widths){
   const h=await harness(browser,width,{variant:{destroyedFlags:true,destroyedChoiceHistory:true,comparisonRange:true}}),p=h.p;
   const selector=labelledNativeSelect(p,'comparison-select','Compare with an earlier saved time'),notice=p.locator('#comparison-notice');
   const old='2026-01-01T10:00:00Z',same='2026-01-01T09:00:00Z';
   const times=()=>p.locator('#changes time').evaluateAll(es=>es.map(e=>[e.dateTime,e.textContent,e.title]));
   const rows=()=>p.locator('#changes button').evaluateAll(es=>es.map(e=>[e.dataset.changeCastle,e.textContent]));
   const opts=()=>selector.locator('option').evaluateAll(es=>es.map(e=>[e.value,e.textContent,e.title,e.getAttribute('aria-label')]));
   try{
    await p.goto(target);await waitText(p,'status',newest);
    A.equal(await p.locator('#history-disclosure').getAttribute('open'),null);await assertNativeSelectHidden(p,selector,'comparison-select','Compare with an earlier saved time','disclosure');
    await openChanges(p,older,newest,2);
    A.equal(await selector.inputValue(),'');A.ok(await selector.isEnabled());A.ok(await notice.isHidden());
    const comparePreTab=await assertNativeSelectBeforeTab(p,'comparison-select','Compare with an earlier saved time');
    A.deepEqual((await opts())[0].slice(0,2),['','Previous saved observation']);
    const exactOptions=await p.locator('#history-select option').evaluateAll(es=>es.slice(0,-2).map(e=>[e.value,e.textContent,e.title,e.getAttribute('aria-label')]));
    A.deepEqual((await opts()).slice(1),exactOptions);
    A.deepEqual(await rows(),[['1','#1: Karui → Maraketh'],['43','#43: Destroyed · recorded faction: Maraketh']]);
    const initialRequests=h.requests.length;
    // Native keyboard can reach the new select immediately after the summary.
    await p.locator('#history-disclosure summary').press('Tab');
    await waitNativeSelectGeometry(p,'comparison-select','Compare with an earlier saved time',comparePreTab);
    A.equal(await selector.count(),1);A.ok(await selector.evaluate(e=>document.activeElement===e));
    const compareHit=await selector.evaluate(e=>{const r=e.getBoundingClientRect();return document.activeElement===e&&r.width>=44&&r.height>=44&&r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));});
    if(!compareHit)A.ok(compareHit,'native comparison select full visible focus/hit: '+JSON.stringify({before:comparePreTab,after:await nativeSelectState(p,'comparison-select','Compare with an earlier saved time')}));
    await assertNamedNativeSelect(p,p.getByRole('combobox',{name:'Compare with an earlier saved time',exact:true}),'comparison-select','Compare with an earlier saved time',comparePreTab);
    await selector.selectOption(old);
    A.equal(await selector.inputValue(),old);A.deepEqual(await times(),[exactTime(old),exactTime(newest)]);
    A.deepEqual(await rows(),[['44','#44: Destroyed flag missing; status unconfirmed · recorded faction: Ezomyte']]);
    A.match(await p.locator('#changes').innerText(),/Earlier saved:/);
    A.equal(await p.locator('#recent-changes').innerText(),'2 castle changes (faction / destroyed reports) →');
    A.equal(await p.locator('#history-select').inputValue(),newest);A.equal(h.requests.length,initialRequests);
    await p.locator('#changes button[data-change-castle="44"]').press('Enter');
    A.equal(await p.locator('#castle-select').inputValue(),'44');A.equal(await p.locator('#history-select').inputValue(),newest);
    await p.waitForFunction(()=>{const e=document.getElementById('detail-title'),r=e.getBoundingClientRect();return document.activeElement===e&&r.top>=-1&&r.bottom<=innerHeight+1&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));});
    A.equal(await selector.inputValue(),old);A.equal(h.rawCalls(),0);
    await reachNamedNativeSelect(p,selector,'comparison-select','Compare with an earlier saved time','#history-disclosure summary');
    await selector.selectOption(same);A.deepEqual(await times(),[exactTime(same),exactTime(newest)]);
    A.deepEqual(await rows(),[]);A.match(await p.locator('#changes').innerText(),/No faction or destroyed report changes recorded/);
    A.equal(await p.locator('#recent-changes').innerText(),'2 castle changes (faction / destroyed reports) →');
    await openChanges(p,older,newest,2);A.equal(await selector.inputValue(),'');
    // A view change resets the baseline; oldest cannot compare.
    await reachNamedNativeSelect(p,selector,'comparison-select','Compare with an earlier saved time','#history-disclosure summary');
    await selector.selectOption(old);await p.locator('#history-select').selectOption(same);await waitText(p,'status',same);
    A.ok(await selector.isDisabled());await assertNativeSelectHidden(p,selector,'comparison-select','Compare with an earlier saved time','choice');A.ok(await p.locator('#recent-changes').isDisabled());A.equal(h.rawCalls(),0);
    A.ok(await p.locator('#show-owners').isDisabled());
    await p.locator('#latest').press('Enter');await waitText(p,'status',newest);A.equal(await selector.inputValue(),'');
    await reachNamedNativeSelect(p,selector,'comparison-select','Compare with an earlier saved time','#history-disclosure summary');
    await selector.selectOption(old);const beforeRefresh=h.requests.length;
    await p.locator('#refresh').press('Enter');await p.waitForFunction(()=>document.getElementById('refresh').getAttribute('aria-disabled')==='false');
    A.deepEqual(h.requests.slice(beforeRefresh).sort(),[...cacheURLs.keys()].sort());A.equal(await selector.inputValue(),old);A.deepEqual(await times(),[exactTime(old),exactTime(newest)]);
    const enlarged=await p.addStyleTag({content:'html{font-size:200%!important}'});await noOverflow(p);
    await assertNativeSelectBeforeTab(p,'comparison-select','Compare with an earlier saved time');A.equal(await selector.count(),1);A.equal(await selector.inputValue(),old);await enlarged.evaluate(e=>e.remove());
    // Local expiry retains both verified endpoints without an owner fetch or poll.
    let mark=h.requests.length;await p.clock.fastForward(7200001);await waitText(p,'status','more than two hours old');
    A.equal(await selector.inputValue(),old);A.deepEqual(await times(),[exactTime(old),exactTime(newest)]);A.equal(h.requests.length,mark);
    A.ok(await p.locator('#show-owners').isDisabled());A.equal(h.rawCalls(),0);
    // A verified refresh without the explicit earlier frame must visibly say why
    // it returned to the adjacent one rather than silently presenting another pair.
    h.setVariant({destroyedFlags:true});mark=h.requests.length;
    await p.locator('#refresh').press('Enter');await p.waitForFunction(()=>document.getElementById('refresh').getAttribute('aria-disabled')==='false');
    A.deepEqual(h.requests.slice(mark).sort(),[...cacheURLs.keys()].sort());A.equal(await selector.inputValue(),'');
    await assertNativeSelectHidden(p,selector,'comparison-select','Compare with an earlier saved time','choice');A.ok(await notice.isVisible());
    A.equal(await notice.innerText(),'Earlier comparison unavailable. Showing the previous saved observation if available.');
    A.deepEqual(await times(),[exactTime(older),exactTime(newest)]);
    A.equal(h.rawCalls(),0);A.ok(h.requests.every(u=>allowed.has(u)||cacheURLs.has(u)));A.deepEqual(h.errors,[]);
    if(width===390){
     // Same synthetic page and original native refresh, with a real seven-day
     // cutoff progression. Distinguish lost viewing selection from lost baseline.
     const a='2025-12-25T12:00:00Z',b='2025-12-25T13:00:00Z',c=newest,d='2026-01-01T13:00:00Z',e='2026-01-01T14:00:00Z',f='2026-01-01T15:00:00Z';
     const status=p.locator('#status'),choice=p.locator('#history-select'),message='Earlier selection unavailable; showing newest saved snapshot.';
     const historyOptions=()=>choice.locator('option').evaluateAll(es=>es.map(o=>o.value));
     const current=()=>status.locator('time').getAttribute('datetime');
     const controls=()=>p.evaluate(()=>({castle:document.getElementById('castle-select').value,sort:document.getElementById('records-sort').value,faction:document.querySelector('#filters [aria-pressed="true"]')?.dataset.faction}));
     const beforeControls=await controls();
     const refreshRolling=async(stage,expected)=>{
      h.setVariant({historySelectionRollover:stage});const start=h.requests.length;
      await p.locator('#refresh').press('Enter');await p.waitForFunction(()=>document.getElementById('refresh').getAttribute('aria-disabled')==='false');
      A.deepEqual(h.requests.slice(start).sort(),[...cacheURLs.keys()].sort());
      A.deepEqual(await historyOptions(),expected);A.deepEqual(await controls(),beforeControls);A.equal(h.rawCalls(),0);
     };
     A.equal(await status.getAttribute('role'),'status');A.equal(await status.getAttribute('aria-live'),'polite');
     await refreshRolling(0,[a,b,c]);A.equal(await current(),c);A.equal(await choice.inputValue(),c);A.ok(!(await status.innerText()).includes(message));
     await choice.selectOption(b);await waitText(p,'status',b);A.ok(await p.locator('#show-owners').isDisabled());
     await refreshRolling(1,[b,c,d]);A.equal(await choice.inputValue(),b);A.equal(await current(),b);A.equal(await status.getAttribute('data-state'),'historical');
     A.ok(!(await status.innerText()).includes(message));A.ok(await p.locator('#show-owners').isDisabled());
     await refreshRolling(2,[c,d,e]);A.equal(await choice.inputValue(),e);A.equal(await current(),e);A.equal(await status.getAttribute('data-state'),'saved');
     A.ok((await status.innerText()).includes(' · '+message));A.ok(await status.isVisible());A.ok(await notice.isHidden());
     A.ok(await p.locator('#show-owners').isEnabled());A.equal(await p.locator('#owner-fetch-status').getAttribute('data-state'),'idle');
     const noticeScale=await p.addStyleTag({content:'html{font-size:200%!important}'});await noOverflow(p);A.ok((await status.innerText()).includes(message));await noticeScale.evaluate(n=>n.remove());
     // A deliberate history choice clears the viewing notice, and the ordinary
     // follow-newest refresh must advance without reporting a lost selection.
     await p.locator('#prev').press('Enter');await waitText(p,'status',d);
     A.equal(await choice.inputValue(),d);A.ok(!(await status.innerText()).includes(message));A.ok(await p.locator('#show-owners').isDisabled());
     await p.locator('#latest').press('Enter');await waitText(p,'status',e);
     A.equal(await choice.inputValue(),e);A.ok(!(await status.innerText()).includes(message));
     const beforeClock=h.requests.length;await p.clock.fastForward(3600000);A.equal(h.requests.length,beforeClock);
     await refreshRolling(3,[c,d,e,f]);A.equal(await choice.inputValue(),f);A.equal(await current(),f);A.equal(await status.getAttribute('data-state'),'saved');
     A.ok(!(await status.innerText()).includes(message));A.ok(await p.locator('#show-owners').isEnabled());A.equal(await p.locator('#owner-fetch-status').getAttribute('data-state'),'idle');
     A.equal(h.rawCalls(),0);A.ok(h.requests.every(u=>allowed.has(u)||cacheURLs.has(u)));A.deepEqual(h.errors,[]);
    }
    await p.addStyleTag({content:'html{font-size:200%!important}'});await noOverflow(p);
    console.log('PASS',engine,width,'arbitrary saved observation comparison, adjacent shortcut, no owner or provider request');
   }finally{h.releaseRaw();await p.close();}
  }
  // Exact singular and zero wording, with one explicitly supplied Boolean.
  if(widths.includes(390))for(const [attackFlags,count,word] of [['single',1,'castle'],['zero',0,'castles']]){
   const h=await harness(browser,390,{variant:{attackFlags,comparisonNoChange:attackFlags==='zero'}}),p=h.p;
   try{
    await p.goto(target);await waitText(p,'status',newest);
    A.equal(await p.locator('#attack-status').innerText(),count+' '+word+' reported under attack; 1 of 100 has an explicit attack flag. Search matches and weapon flags remain visible when filtering.');
    const explicitAttack=p.locator('#attacks-only');
    A.ok(await explicitAttack.isEnabled());A.equal(h.rawCalls(),0);
    A.equal(await p.locator('#castle-records tr').count(),100);
    if(attackFlags==='zero'){
     await explicitAttack.press('Space');A.equal(await explicitAttack.isChecked(),true);
     A.deepEqual(await p.locator('#castle-records [data-record-castle]').evaluateAll(es=>es.map(e=>Number(e.dataset.recordCastle))),[95]);
     await explicitAttack.press('Space');A.equal(await explicitAttack.isChecked(),false);A.equal(await p.locator('#castle-records tr').count(),100);
     await openChanges(p,older,newest,0);
     A.match(await p.locator('#changes').innerText(),/No faction or destroyed report changes recorded/);
     A.equal(await p.locator('#changes button').count(),0);A.equal(h.rawCalls(),0);
    }
    A.deepEqual(h.errors,[]);
    A.ok(h.requests.every(u=>allowed.has(u)||cacheURLs.has(u)),JSON.stringify(h.requests));
   }finally{h.releaseRaw();await p.close();}
  }
  // Width 390 retains the entire seven-case negative matrix; Chromium runs all widths by default.
  if(widths.includes(390))for(const [name,opts] of [
   ['partial',{variant:{partial:true}}],['digest',{variant:{badLatestDigest:true}}],['latest-owner',{variant:{badLatestOwner:true}}],
   ['history-owner',{variant:{badHistoryOwner:true}}],['stale',{stale:true}],['raw-digest',{badRaw:true}],['held-raw',{holdRaw:true}]
  ]){
   const h=await harness(browser,390,opts),p=h.p;
   try{
    await p.goto(target);await waitText(p,'status','FICTIONAL TEST DATA');await waitText(p,'status',newest);
    A.equal(h.rawCalls(),0);
    if(['partial','digest','latest-owner'].includes(name)){
     A.equal(await p.locator('#status').getAttribute('data-state'),'incomplete');A.match(await p.locator('#status').innerText(),/Last saved .*Latest snapshot unavailable or incomplete/);A.equal(await p.locator('#show-owners').isEnabled(),false);A.equal(await p.locator('#attacks-only').isEnabled(),false);A.equal(await p.locator('#castle-records tr').count(),100);
    }else if(name==='history-owner'){
     A.match(await p.locator('#status').innerText(),/Some older snapshots unavailable/);A.equal(await p.locator('#history-select option').count(),1);
     A.ok(await p.locator('#recent-changes').isDisabled());A.equal(await p.locator('#recent-changes').innerText(),'No earlier saved observation to compare.');
    }else if(name==='stale'){
     A.equal(await p.locator('#status').getAttribute('data-state'),'stale');A.equal(await p.locator('#show-owners').isEnabled(),false);
    }else if(name==='raw-digest'){
     await p.locator('#show-owners').press('Enter');await waitText(p,'owner-fetch-status','Couldn’t load owners. Try again or open the source in About.');A.equal(h.rawCalls(),1);
     A.equal(await p.locator('#owner-fetch-status').getAttribute('data-state'),'error');A.equal(await p.locator('#owner-fetch-status').getAttribute('data-idle'),'false');
     await waitText(p,'leaderboard-status','Couldn’t load owners. Try again.');
    }else{
     await p.locator('#show-owners').press('Enter');
     let timer;try{await Promise.race([h.held,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('No explicit held owner request')),5000);})]);}finally{clearTimeout(timer);}
     await p.locator('#history-select').selectOption(older);await waitText(p,'status',older);h.releaseRaw();
     await p.clock.fastForward(8100);
     A.equal(await p.locator('#show-owners').isEnabled(),false);A.equal(h.rawCalls(),1);
     A.match(await p.locator('#owner-status').innerText(),/Owner names are unavailable for historical or out-of-date snapshots/);
    }
    A.equal(await p.locator('#records-disclosure').getAttribute('open'),null);
    await p.locator('#records-disclosure summary').press('Enter');A.ok(await p.locator('.records-scroll').isVisible());
    A.equal(await p.locator('#castle-records tr').count(),100);
    await recordOwnerColumn(p,false);
    const actualRecordText=await p.locator('#castle-records').innerText();A.ok(actualRecordText.trim().length>0);
    A.doesNotMatch(actualRecordText,/Fictional-Café|Fictional-<img|Synthetic public cache leak|Synthetic historical leak/);
    A.equal(await p.locator('#leaderboard-list li').count(),0);A.equal(await p.getByRole('region',{name:'Player rankings'}).count(),0);
    A.doesNotMatch(await p.locator('.leaderboard').innerText(),/Fictional-Café|Fictional-<img|Synthetic public cache leak|Synthetic historical leak/);
    A.deepEqual(h.errors,[]);console.log('PASS',engine,name);
   }finally{h.releaseRaw();await p.close();}
  }
  for(const width of widths){
   const h=await harness(browser,width,{withHome:true}),p=h.p;
   try{
    await p.goto(home);const link=p.locator('#page-overview.active #home-war-atlas');await link.waitFor({state:'visible'});
    A.equal(await link.evaluate(e=>e.href),target);A.equal(await link.getAttribute('target'),null);
    if(width<400)await link.tap();else await link.press('Enter');
    await p.waitForURL(target);await waitText(p,'status',newest);A.equal(h.rawCalls(),0);
    await p.goBack();await link.waitFor({state:'visible'});await noOverflow(p);
    // Cross-document browser focus is recorded, not simulated or guaranteed. The exact link must remain keyboard-operable.
    console.log('Home Back focus',engine,width,await p.evaluate(()=>document.activeElement?.id||document.activeElement?.tagName));
    await link.press('Enter');await p.waitForURL(target);await waitText(p,'status',newest);A.equal(h.rawCalls(),0);
   }finally{h.releaseRaw();await p.close();}
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
