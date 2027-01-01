import {drawBackground} from './background.mjs';
import {FACTIONS,isWeapon,isAttacked,graph,summarize,changes,formatCentralTime,centralObservationOption,timeOf,findOwners,inPlay,rankOwners,newlyDestroyed,noLongerMarkedDestroyed} from './model.mjs';
import {loadCache,topologyKey,withoutOwners,STALE_MS} from './cache.mjs';
import {fetchOwnerOverlay} from './owner-source.mjs';
const demo=document.documentElement.dataset.cacheMode==='synthetic-test';
let cacheInfo={},loading=false,resizeFrame=0,expiryTimer=0,historySummaries=new Map();
let ownerOverlay=null,ownerController=null,ownerEpoch=0;
const $=id=>document.getElementById(id);
const COLORS={Karui:'#ee8a76',Ezomyte:'#72bdfa',Maraketh:'#8cdaa6'};
const SYMBOLS={Karui:'▲',Ezomyte:'■',Maraketh:'●'};
let backgroundMode='decorative',backgroundImage=null,backgroundGeneration=0;
let frames=[],view=null,network=null,topology=null,selection=null,filter='all',ownerMatches=new Set(),selectionException=null;
let bounds=null,zoom=1,pan={x:0,y:0},pointers=new Map(),gesture=null,canvas=$('map'),ctx=canvas.getContext('2d'),width=0,height=0;
const make=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
function centralTimeElement(at,short=false,label='Observation'){const t=make('time',formatCentralTime(at,short));t.dateTime=at;t.title=label+' '+at+' (UTC)';return t;}
function setText(id,text){const el=$(id);if(el.textContent!==text)el.textContent=text;}
function setOwnerFetchStatus(state,text){const el=$('owner-fetch-status');el.dataset.state=state;el.dataset.idle=String(state==='idle');setText('owner-fetch-status',text);}
function updateStatus(earlierSelectionUnavailable=false){
 const at=view?.meta.last_update,latest=view&&cacheInfo.latest===view,expired=latest&&Date.now()-timeOf(at)>STALE_MS;
 const state=$('status');state.replaceChildren();
 if(demo)state.append(document.createTextNode('FICTIONAL TEST DATA · '));
 if(at){
  const t=centralTimeElement(at,true);
  state.append(document.createTextNode(!cacheInfo.latestValid?'Last saved ':latest?'Updated ':'Viewing '),t);
  if(!cacheInfo.latestValid)state.append(document.createTextNode(' · Latest snapshot unavailable or incomplete'));
  else if(latest&&(cacheInfo.stale||expired))state.append(document.createTextNode(' · more than two hours old; current control unknown.'));
  else state.append(document.createTextNode(latest?' · hourly snapshot':' · older snapshot'));
 }else state.append(document.createTextNode('Map unavailable.'));
 if(cacheInfo.historyError&&at)state.append(document.createTextNode(' · Some older snapshots unavailable.'));
 if(earlierSelectionUnavailable)state.append(document.createTextNode(' · Earlier selection unavailable; showing newest saved snapshot.'));
 if(demo)state.append(document.createTextNode(' · Not live'));
 $('status').dataset.state=!at?'unavailable':!cacheInfo.latestValid?'incomplete':latest&&(cacheInfo.stale||expired)?'stale':latest?'saved':'historical';
 const source=$('source-record');
 if(view&&!demo){source.href=view.source.url;source.hidden=false;}else{source.hidden=true;source.removeAttribute('href');}
 setText('source-times',view?'Observed '+at+' (UTC) · '+(demo?'Invented fixture retrieval ':'Jozzzo retrieval ')+view.source.provider_fetched_at+' (UTC) · Guide cache retrieved '+view.source.retrieved_at+' (UTC).':'No saved timestamp.');
}
function refreshDestroyed(){
 const matches=view?.data.filter(c=>!inPlay(c))||[],group=$('destroyed-actions'),choice=$('destroyed-choice'),button=$('find-destroyed');
 group.hidden=!matches.length;$('destroyed-choice-label').hidden=matches.length<2;
 choice.disabled=matches.length<2;choice.replaceChildren(new Option('Choose',''),...matches.map(c=>new Option('#'+c.index,String(c.index))));
 button.disabled=matches.length!==1;
 setText('destroyed-count',matches.length+' destroyed castles');
 // Reuse the exact selected-outside-filter path; a choice never alters the
 // current snapshot, search, attack or faction filters.
 button.textContent=matches.length===1?'View destroyed castle #'+matches[0].index:'View destroyed castle';
}
function refreshEvent(){
 const matches=view?.data.filter(isWeapon)||[],c=matches.length===1?matches[0]:null;
 $('find-weapon').disabled=!c;
 if(c){
  const recorded=Object.entries(c.flags).filter(([key,v])=>v&&['HasWeapon','WeaponPreparing'].includes(key)).map(([key])=>key).join(' · ');
  setText('event-status','Castle #'+c.index+' · '+c.faction+' · Source flag: '+recorded+'.');
 }else setText('event-status',!view?'Saved records unavailable.':matches.length>1?matches.length+' castles have weapon-related source flags; no unique event castle established.':view.data.some(c=>!inPlay(c)&&(c.flags.HasWeapon===true||c.flags.WeaponPreparing===true))?'No castle in play has a reported weapon flag.':'No weapon-related flag supplied in this snapshot.');
 setText('event-clock',view?'Event castle and availability unconfirmed.':'');
 refreshDestroyed();
}
const ownerFrame=()=>view&&cacheInfo.latest===view&&cacheInfo.latestValid&&!cacheInfo.stale&&Date.now()-timeOf(view.meta.last_update)<=STALE_MS;
const ownersAvailable=()=>ownerFrame()&&ownerOverlay!==null;
const ownerName=c=>ownersAvailable()&&inPlay(c)?ownerOverlay.get(c.index)||null:null;
function clearOwnerOverlay(){
 ownerEpoch++;ownerController?.abort();ownerController=null;ownerOverlay=null;
 if(!/^#(?:0|[1-9][0-9]{0,6})$/.test($('owner-query').value.trim()))$('owner-query').value='';
 $('owner-exact').checked=false;
 setOwnerFetchStatus('idle','Owners not loaded.');
}
function renderLeaderboard(){
 const rows=ownersAvailable()?rankOwners(view,ownerOverlay):[];
 const list=$('leaderboard-list'),scroll=$('leaderboard-scroll');
 list.replaceChildren(...rows.map(row=>{
  const li=make('li'),name=make('bdi',row.name);
  li.append(name,make('p',row.castles+(row.castles===1?' castle':' castles')+' · '+row.commanders+' stationed commanders'+ ' · '+row.factions.join(' / ')));
  return li;
 }));
 scroll.hidden=!rows.length;
 setText('leaderboard-status',!ownerFrame()?'Rankings are available for the latest update only.':ownerController?'Loading owners…':!ownersAvailable()?($('owner-fetch-status').dataset.state==='error'?'Couldn’t load owners. Try again.':'Select Show owners in Castle details to see the rankings.'):!rows.length?'No reported owners of castles in play.':rows.length+(rows.length===1?' reported owner':' reported owners')+' · '+rows.reduce((n,r)=>n+r.castles,0)+' of '+view.data.filter(inPlay).length+' castles in play have reported owners.');
}
function syncOwnerButton(){
 const b=$('show-owners');
 const disabled=!ownerFrame()||loading,pending=!!ownerController;
 b.disabled=disabled;b.setAttribute('aria-disabled',String(pending||disabled));
 b.textContent=pending?'Loading owners…':ownersAvailable()?'Hide owners':'Show owners';
 renderLeaderboard();
}
async function toggleOwners(){
 if(!ownerFrame()||ownerController||loading)return;
 if(ownerOverlay!==null){clearOwnerOverlay();syncOwnerButton();refreshOwnerSearch();return;}
 const snapshot=view,epoch=++ownerEpoch,controller=new AbortController();ownerController=controller;syncOwnerButton();
 setOwnerFetchStatus('loading','Loading owners…');
 const deadline=setTimeout(()=>controller.abort(),8000);
 try{
  const names=await fetchOwnerOverlay(snapshot,{demo,signal:controller.signal});
  if(ownerEpoch!==epoch||view!==snapshot||!ownerFrame()||controller.signal.aborted)return;
  ownerOverlay=names;setOwnerFetchStatus('loaded',names.size+' of '+snapshot.data.filter(inPlay).length+' castles have a reported owner.');
  refreshOwnerSearch();
 }catch{
  if(ownerEpoch===epoch&&view===snapshot){ownerOverlay=null;setOwnerFetchStatus('error','Couldn’t load owners. Try again or open the source in About.');refreshOwnerSearch();}
 }finally{clearTimeout(deadline);if(ownerEpoch===epoch){ownerController=null;syncOwnerButton();}}
}
$('show-owners').onclick=toggleOwners;
function syncAttackFilter(){
 const active=view?.data.filter(inPlay)||[],control=$('attacks-only'),n=active.filter(c=>Object.hasOwn(c.flags,'UnderAttack')).length,attacked=active.filter(isAttacked).length;
 const historical=!!view&&cacheInfo.latestValid&&view!==cacheInfo.latest;
 const historicalAllowed=historical&&n>0&&!cacheInfo.stale&&Date.now()-timeOf(cacheInfo.latest.meta.last_update)<=STALE_MS;
 const allowed=!!ownerFrame()||historicalAllowed;
 if(!allowed)control.checked=false;
 control.disabled=!allowed;
 setText('attack-status',!view?'Attack flags unavailable.':!n?(allowed?(control.checked?'No attack reports available. Castle safety is unknown. Search matches and weapon flags remain visible.':'No attack reports available. Castle safety is unknown.'):'No attack flags supplied for this observation. This does not mean castles are safe.'):attacked+(attacked===1?' castle':' castles')+' reported under attack; '+n+' of '+active.length+(active.length===view.data.length?'':' castles in play')+(n===1?' has':' have')+' an explicit attack flag. '+(historicalAllowed?'Saved observation only. Missing flags do not mean castles were safe. Search matches and weapon flags remain visible when filtering.':allowed?'Search matches and weapon flags remain visible when filtering.':'Attack filter unavailable for earlier or out-of-date observations.'));
}
function matchesCastleFilters(c){if(!c)return false;return ownerMatches.has(c.index)||isWeapon(c)||((!$('attacks-only').checked||isAttacked(c))&&(filter==='all'||(inPlay(c)&&c.faction===filter)));}
function visibleCastle(c){return !!c&&(c.index===selectionException||matchesCastleFilters(c));}
// Keyboard shortcuts can be below the details. Keep their exact selected
// castle visible if native focus/scroll or layout settles later.
function revealCastleDetails(id,snapshot,query){
 const heading=$('detail-title'),details=$('details'),cancel=new AbortController();
 const signal=cancel.signal;
 for(const type of ['pointerdown','touchstart','wheel','keydown','pagehide'])
  window.addEventListener(type,event=>{if(event.isTrusted)cancel.abort();},{capture:true,passive:true,signal});
 const owned=()=>!signal.aborted&&document.activeElement===heading&&view===snapshot&&selection===id&&$('owner-query').value.trim()===query;
 const reveal=()=>heading.scrollIntoView({block:'start',inline:'nearest',behavior:'instant'});
 heading.focus({preventScroll:true});reveal();
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  if(owned()){
   const top=heading.getBoundingClientRect(),source=details.firstElementChild?.getBoundingClientRect(),name=details.querySelector('h3')?.getBoundingClientRect();
   const height=window.visualViewport?.height||innerHeight;
   // On very short/enlarged views prioritize the focused heading when the
   // complete identity physically cannot fit together.
   const identityFits=!!(source&&name&&name.bottom-top.top<=height);
   if(top.top<-.5||top.bottom>height+.5||(identityFits&&(source.top<-.5||name.bottom>height+.5)))reveal();
  }
  cancel.abort();
 }));
}
function updateOwnerMatches(){
 const input=$('owner-query'),query=input.value.trim(),exact=$('owner-exact').checked;
 const ownersAllowed=ownersAvailable(),names=ownersAllowed?ownerOverlay.size:0,active=view?.data.filter(inPlay).length||0;
 const castleId=/^#(0|[1-9][0-9]{0,6})$/.exec(query);
 const matches=castleId?(view?.data.filter(c=>c.index===Number(castleId[1]))||[]):ownersAllowed?findOwners({...view,data:view.data.map(c=>({...c,account:ownerName(c)}))},query,exact):[];
 ownerMatches=new Set(matches.map(c=>c.index));
 input.disabled=!view;$('owner-exact').disabled=!ownersAllowed;
 $('owner-clear').disabled=!view||(!input.value&&!exact);
 setText('owner-status',!view?'Owner data unavailable.':castleId?(matches.length?('Castle #'+castleId[1]+' found in this observation.'):('Castle #'+castleId[1]+' not in this observation.')):!ownersAllowed?(ownerFrame()?'Select Show owners to search player names.':'Owner names are unavailable for historical or out-of-date snapshots. Search by castle number.'):!names?'Owner unavailable in saved data for all castles.':!query?names+' of '+active+' castles have a recorded owner.':matches.length+' matching '+(matches.length===1?'castle':'castles')+' in this observation. '+(active-names)+(active===view.data.length?' castles':' castles in play')+' have no saved owner name.');
 const list=$('owner-results');list.replaceChildren(...matches.map(c=>{
  const li=make('li'),button=make('button','#'+c.index+' · '+(inPlay(c)?c.faction+' · ':'Destroyed (not in play)')),name=make('bdi',ownerName(c)||'Owner unavailable in saved data');
  button.type='button';button.dataset.ownerMatch=String(c.index);if(inPlay(c))button.append(name);
  button.addEventListener('click',e=>{selectCastle(c.index,{center:true});if(castleId&&e.isTrusted&&e.detail===0)revealCastleDetails(c.index,view,query);else $('castle-select').focus();});li.append(button);return li;
 }));
}
function refreshOwnerSearch(){
 updateOwnerMatches();
 if(!view)return;
 selectionException=null;
 if(selection!==null&&!visibleCastle(network.nodes.get(selection)))selection=null;
 rebuildSelect();renderDetails();draw();
}
$('owner-query').addEventListener('input',refreshOwnerSearch);
$('owner-exact').addEventListener('change',refreshOwnerSearch);
$('owner-clear').addEventListener('click',()=>{
 $('owner-query').value='';$('owner-exact').checked=false;$('owner-query').focus();refreshOwnerSearch();
});
function stats(){
  const result=summarize(view);$('stats').replaceChildren(...FACTIONS.map(f=>{
    const box=make('article',undefined,'stat'),pct=result.total?100*result.counts[f]/result.total:0;
    box.style.setProperty('--faction',COLORS[f]);box.append(make('h3',SYMBOLS[f]+' '+f),make('strong',result.counts[f]+' / '+result.total),make('p',pct.toFixed(0)+'% of castles in play','small'));
    const bar=make('div',undefined,'bar'),i=make('i');i.style.width=pct+'%';bar.append(i);box.append(bar);return box;
  }));
  if(result.destroyed)$('stats').append(make('p',result.destroyed+' destroyed · no longer in play','small'));
}
const RECORD_SORT=Object.freeze({
 castle:['record-castle-heading','ascending'],
 'commanders-high':['record-commanders-heading','descending'],
 'commanders-low':['record-commanders-heading','ascending'],
 'strength-high':['record-strength-heading','descending'],
 'strength-low':['record-strength-heading','ascending']
});
function sortCastleRecords(rows,mode){
 const ordered=[...rows];
 if(!Object.hasOwn(RECORD_SORT,mode)||mode==='castle')return ordered.sort((a,b)=>a.index-b.index);
 const direction=mode.endsWith('-high')?-1:1;
 // Use the same one-decimal strength the list actually displays, not a hidden
 // more precise tiebreaker or inferred player power.
 const metric=mode.startsWith('commanders-')?c=>c.commanders:c=>Number((100*c.relative_strength).toFixed(1));
 return ordered.sort((a,b)=>{
  const aActive=inPlay(a),bActive=inPlay(b);
  if(aActive!==bActive)return aActive?-1:1;
  return (!aActive?0:direction*(metric(a)-metric(b)))||a.index-b.index;
 });
}
function renderRecords(){
 const body=$('castle-records'),select=$('records-sort');
 const mode=Object.hasOwn(RECORD_SORT,select.value)?select.value:'castle';
 select.disabled=!view;
 const rows=sortCastleRecords(view?.data.filter(visibleCastle)||[],mode);
 for(const heading of new Set(Object.values(RECORD_SORT).map(([id])=>id)))$(heading).removeAttribute('aria-sort');
 $(RECORD_SORT[mode][0]).setAttribute('aria-sort',RECORD_SORT[mode][1]);
 const showRecordOwners=Boolean(ownersAvailable()&&ownerOverlay.size);
 $('record-owner-heading').hidden=!showRecordOwners;
 body.replaceChildren(...rows.map(c=>{const tr=make('tr'),cell=make('td'),button=make('button','#'+c.index);
 button.type='button';button.dataset.recordCastle=String(c.index);button.addEventListener('click',()=>{selectCastle(c.index,{center:true});$('castle-select').focus();});cell.append(button);tr.dataset.selected=String(c.index===selection);tr.append(cell);
 for(const v of [c.block_x+', '+c.block_y,inPlay(c)?c.faction:'Destroyed · recorded faction: '+c.faction,inPlay(c)?ownerName(c)||'Owner unavailable in saved data':'Owner not shown',inPlay(c)?(100*c.relative_strength).toFixed(1)+'%':'Not in play',inPlay(c)?String(c.commanders):'Not in play',inPlay(c)?Object.entries(c.flags).filter(([,v])=>v).map(([key])=>key==='UnderAttack'?'Reported under attack':key).join(', ')||'None recorded':'Destroyed (not in play)']){const cell=make('td',v);if(tr.children.length===3)cell.hidden=!showRecordOwners;tr.append(cell);}return tr;}));
 setText('records-count',rows.length+' of '+(view?.data.length||0)+' castles shown in selected observation.');
}
$('records-sort').addEventListener('change',()=>{if(view)renderRecords();});
const compactCastleChoices=matchMedia('(max-width:1199px)');
function castleChoiceLabel(c){
 return '#'+c.index+' · '+(inPlay(c)?c.faction+(isWeapon(c)?' · Weapon flag':'')+(isAttacked(c)?' · Reported under attack':''):'Destroyed (not in play)');
}
function castleChoice(c){
 const full=castleChoiceLabel(c),short='#'+c.index+' '+(inPlay(c)?c.faction[0]+(isWeapon(c)?' ⚑':'')+(isAttacked(c)?' !':''):'Out'),option=new Option(compactCastleChoices.matches?short:full,String(c.index));
 option.title=full;option.setAttribute('aria-label',full);option.dataset.compactLabel=short;return option;
}
compactCastleChoices.addEventListener('change',()=>{
 for(const option of $('castle-select').options)if(option.dataset.compactLabel)option.textContent=compactCastleChoices.matches?option.dataset.compactLabel:option.title;
});
function rebuildSelect(){
  const old=selection;const options=[new Option('Choose a castle','')];
  for(const c of view.data.filter(visibleCastle))options.push(castleChoice(c));
  $('castle-select').disabled=false;$('castle-select').replaceChildren(...options);$('castle-select').value=old===null?'':String(old);renderRecords();
}
function showSnapshot(snapshot,{earlierSelectionUnavailable=false}={}){
 if(snapshot!==view)clearOwnerOverlay();
 if(snapshot.meta.last_update!==view?.meta.last_update||snapshot.source.raw_sha256!==view?.source.raw_sha256)$('attacks-only').checked=false;
 selectionException=null;
 view=snapshot;network=graph(view);syncOwnerButton();syncAttackFilter();updateOwnerMatches();
 if(selection!==null&&(!network.nodes.has(selection)||!visibleCastle(network.nodes.get(selection))))selection=null;
 stats();rebuildSelect();renderDetails();draw();updateStatus(earlierSelectionUnavailable);refreshEvent();refreshHistory();
}
function setFilter(f){
  filter=f;selectionException=null;
  for(const b of $('filters').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.faction===f));
  if(view){if(selection!==null&&!visibleCastle(network.nodes.get(selection)))selection=null;rebuildSelect();renderDetails();draw();}
}
function selectCastle(id,{center=false,keepOutsideFilters=false}={}){
  if(!network?.nodes.has(id))return;
  const c=network.nodes.get(id),previousException=selectionException;
  // Following a neighbor or explicitly finding a destroyed record is not a change to the filters.
  // Keep only that destination visible until another selection or filter change.
  selectionException=!matchesCastleFilters(c)&&(keepOutsideFilters||previousException===id)?id:null;
  if(!visibleCastle(c))setFilter('all');
  selection=id;
  if(previousException!==selectionException)rebuildSelect();
  else{$('castle-select').value=String(id);for(const row of $('castle-records').querySelectorAll('tr'))row.dataset.selected=String(row.querySelector('button')?.dataset.recordCastle===String(id));}
  if(center){const p=projection(c);pan.x+=width/2-p.x;pan.y+=height/2-p.y;}
  renderDetails();draw();
}
function renderDetails(){
  const d=$('details');d.replaceChildren();
  if(view){const observed=make('p',undefined,'small');observed.append('Observation ',centralTimeElement(view.meta.last_update,true),demo?' · fictional test data':'');d.append(observed);}
  const c=network?.nodes.get(selection),selectedLabel=$('castle-selected-label');
  setText('castle-selected-label',c?castleChoiceLabel(c)+(c.index===selectionException?' · Shown outside filters':''):'');selectedLabel.hidden=!c;
  if(!c){d.append(make('p','Select a castle on the map or in the list.','small'));return;}
  d.append(make('h3','Castle #'+c.index+' · '+(inPlay(c)?c.faction:'Destroyed — no longer in play')));
  if(!inPlay(c)){
    d.append(make('p','Last recorded faction: '+c.faction,'small'),make('p','Atlas block: '+c.block_x+', '+c.block_y,'small'));
    return;
  }
  const owner=make('p',undefined,'recorded-owner');
  if(ownerName(c)){owner.append(document.createTextNode('Reported owner: '),make('bdi',ownerName(c)));}else owner.textContent=ownerFrame()&&!ownersAvailable()?'Owner not loaded. Select Show owners.':'Owner unavailable in saved data';d.append(owner);
  if(isWeapon(c))d.append(make('p','Source flag: '+Object.entries(c.flags).filter(([k,v])=>v&&['HasWeapon','WeaponPreparing'].includes(k)).map(([k])=>k).join(' · '),'clock'));
  if(isAttacked(c))d.append(make('p','Reported under attack in this saved observation','small'));
  const dl=make('dl');
  const rows=[['Atlas block',c.block_x+', '+c.block_y],['Last capture',centralTimeElement(c.captured,false,'Capture')],['Relative strength',(c.relative_strength*100).toFixed(1)+'%'],['Commanders',c.commanders.toLocaleString()],['Active connections',String(network.degree.get(c.index))]];
  // Do not interpret provider weapon timestamps as readiness or official event timing.
  for(const [k,v] of rows){const dd=make('dd');dd.append(v);dl.append(make('dt',k),dd);}d.append(dl);
  d.append(make('h3','Neighbors'));
  const n=make('div',undefined,'neighbors');
  for(const index of c.adjacent_castle_indices){const target=network.nodes.get(index),b=make('button','#'+index+' · '+(inPlay(target)?target.faction:'Destroyed (not in play)'));b.type='button';b.dataset.castleNeighbor=String(index);b.addEventListener('click',()=>{selectCastle(index,{center:true,keepOutsideFilters:true});$('castle-select').focus();});n.append(b);}
  d.append(n);
}
function projection(c){
  if(!view)return{x:0,y:0};
  const {minX,maxX,minY,maxY}=bounds;
  const scale=Math.max(1,Math.min((width-42)/Math.max(1,maxX-minX),(height-42)/Math.max(1,maxY-minY)))*zoom;
  return {x:width/2+pan.x+(c.block_x-(minX+maxX)/2)*scale,y:height/2+pan.y-(c.block_y-(minY+maxY)/2)*scale};
}
function resize(){
  const rect=canvas.getBoundingClientRect();if(rect.width===width&&rect.height===height&&canvas.width>0){draw();return;}width=rect.width;height=rect.height;
  const dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.max(1,Math.round(width*dpr));canvas.height=Math.max(1,Math.round(height*dpr));ctx.setTransform(dpr,0,0,dpr,0,0);draw();
}
function shape(c,x,y,r){
  ctx.beginPath();
  if(c.faction==='Karui'){ctx.moveTo(x,y-r);ctx.lineTo(x+r,y+r*.8);ctx.lineTo(x-r,y+r*.8);ctx.closePath();}
  else if(c.faction==='Ezomyte')ctx.rect(x-r*.8,y-r*.8,r*1.6,r*1.6);
  else ctx.arc(x,y,r*.89,0,Math.PI*2);
}
function draw(){
  ctx.clearRect(0,0,width,height);if(!view||!width||!height)return;
  // Fixed neutral schematic: reference grid and network never change with ownership or filter.
  const loc=new Map([...topology.nodes.values()].map(c=>[c.index,projection(c)]));
  drawBackground(ctx,{mode:backgroundMode,width,height,bounds,project:projection,image:backgroundImage});
  for(const e of topology.edges){
   const a=loc.get(e.a),b=loc.get(e.b);ctx.strokeStyle='#36465a';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
  }
  ctx.strokeStyle='#81818d';ctx.setLineDash([2,5]);for(const e of topology.uncertain){const a=loc.get(e.a),b=loc.get(e.b);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();}ctx.setLineDash([]);
  ctx.fillStyle='#657083';for(const {x,y} of loc.values()){ctx.beginPath();ctx.arc(x,y,2,0,Math.PI*2);ctx.fill();}
  // Overlay only the active cross-faction connections from this observation.
  if($('frontiers').checked)for(const e of network.edges){
   if(!e.frontier||!visibleCastle(network.nodes.get(e.a))||!visibleCastle(network.nodes.get(e.b)))continue;
   const a=loc.get(e.a),b=loc.get(e.b);ctx.strokeStyle='#bf9868';ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
  }
  ctx.setLineDash([]);
  const ordered=[...view.data].sort((a,b)=>(+isWeapon(a)+(a.index===selection?2:0))-(+isWeapon(b)+(b.index===selection?2:0)));
  for(const c of ordered){
    if(!visibleCastle(c))continue;
    const {x,y}=loc.get(c.index);
    const r=$('commanders').checked&&inPlay(c)?Math.min(19,5+Math.log2(1+c.commanders)):Math.max(5,Math.min(9,6*zoom));
    if(isWeapon(c)||isAttacked(c)||c.index===selection){
      ctx.beginPath();ctx.arc(x,y,r+5,0,Math.PI*2);ctx.lineWidth=isWeapon(c)?3:2;ctx.strokeStyle=isWeapon(c)?'#ffe09a':isAttacked(c)?'#ff9c55':'#fff';ctx.setLineDash(isAttacked(c)&&!isWeapon(c)?[3,3]:[]);ctx.stroke();ctx.setLineDash([]);
    }
    if(isWeapon(c)&&isAttacked(c)){
      ctx.beginPath();ctx.arc(x,y,r+9,0,Math.PI*2);ctx.strokeStyle='#ff9c55';ctx.lineWidth=2;ctx.setLineDash([3,3]);ctx.stroke();ctx.setLineDash([]);
    }
    if(inPlay(c)){shape(c,x,y,r);ctx.fillStyle=COLORS[c.faction];ctx.fill();ctx.lineWidth=1.3;ctx.strokeStyle='#0a1019';ctx.stroke();}
    else {ctx.beginPath();ctx.moveTo(x-r,y-r);ctx.lineTo(x+r,y+r);ctx.moveTo(x+r,y-r);ctx.lineTo(x-r,y+r);ctx.lineWidth=2;ctx.strokeStyle='#a5aab4';ctx.stroke();}
    if(ownerMatches.has(c.index)){
      ctx.beginPath();ctx.arc(x,y,r+(isWeapon(c)&&isAttacked(c)?14:10),0,Math.PI*2);ctx.lineWidth=2.5;ctx.strokeStyle='#64e8fb';ctx.setLineDash([]);ctx.stroke();
    }
    if($('map-labels').value!=='selected'||ownerMatches.has(c.index)||isWeapon(c)||isAttacked(c)||c.index===selection||zoom>1.8){
      ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#0a1019';const label=$('map-labels').value==='strength'?(inPlay(c)?(100*c.relative_strength).toFixed(0)+'%':'×'):$('map-labels').value==='commanders'?(inPlay(c)?String(c.commanders):'×'):'#'+c.index;ctx.strokeText(label,x,y-r-9);ctx.fillStyle='#fff';ctx.fillText(label,x,y-r-9);
    }
  }
}
function zoomBy(factor,anchor={x:width/2,y:height/2}){
  const old=zoom;zoom=Math.max(.65,Math.min(8,zoom*factor));const k=zoom/old;
  pan.x=anchor.x-width/2-k*(anchor.x-width/2-pan.x);pan.y=anchor.y-height/2-k*(anchor.y-height/2-pan.y);draw();
}
function point(e){const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};}
function twoGesture(){const [a,b]=[...pointers.values()];return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};}
canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0&&e.pointerType==='mouse')return;
  canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,point(e));
  gesture=pointers.size===1?{start:point(e),last:point(e),moved:false}:pointers.size===2?{multi:true,last:twoGesture(),moved:true}:null;
});
canvas.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId))return;const p=point(e);pointers.set(e.pointerId,p);
  if(pointers.size===2&&gesture?.multi){const n=twoGesture(),o=gesture.last;pan.x+=n.x-o.x;pan.y+=n.y-o.y;zoomBy(n.d/Math.max(1,o.d),n);gesture.last=n;}
  else if(pointers.size===1&&gesture&&!gesture.multi){if(Math.hypot(p.x-gesture.start.x,p.y-gesture.start.y)>4)gesture.moved=true;if(gesture.moved){pan.x+=p.x-gesture.last.x;pan.y+=p.y-gesture.last.y;draw();}gesture.last=p;}
});
function endPointer(e,click){
  if(!pointers.has(e.pointerId))return;
  if(click&&pointers.size===1&&gesture&&!gesture.moved&&view){
    const p=point(e);let hit=null,best=16;
    for(const c of view.data.filter(visibleCastle)){const n=projection(c),d=Math.hypot(p.x-n.x,p.y-n.y);if(d<best){hit=c;best=d;}}
    if(hit)selectCastle(hit.index);
  }
  pointers.delete(e.pointerId);gesture=pointers.size===1?{start:[...pointers.values()][0],last:[...pointers.values()][0],moved:true}:null;
}
canvas.addEventListener('pointerup',e=>endPointer(e,true));canvas.addEventListener('pointercancel',e=>endPointer(e,false));canvas.addEventListener('lostpointercapture',e=>endPointer(e,false));
canvas.addEventListener('wheel',e=>{if(document.activeElement!==canvas&&!e.ctrlKey)return;e.preventDefault();zoomBy(e.deltaY<0?1.15:1/1.15,point(e));},{passive:false});
canvas.addEventListener('keydown',e=>{const actions={ArrowLeft:()=>pan.x+=32,ArrowRight:()=>pan.x-=32,ArrowUp:()=>pan.y+=32,ArrowDown:()=>pan.y-=32,'+':()=>zoomBy(1.25),'=':()=>zoomBy(1.25),'-':()=>zoomBy(.8),Home:()=>{zoom=1;pan={x:0,y:0};}};if(actions[e.key]){e.preventDefault();actions[e.key]();draw();}});
$('zoom-in').onclick=()=>zoomBy(1.25);$('zoom-out').onclick=()=>zoomBy(.8);$('fit').onclick=()=>{zoom=1;pan={x:0,y:0};draw();};
$('frontiers').onchange=draw;$('commanders').onchange=draw;$('map-labels').onchange=draw;$('attacks-only').onchange=()=>{syncAttackFilter();setFilter(filter);};
$('background-mode').onchange=()=>{backgroundMode=$('background-mode').value;setText('view-label',backgroundMode==='grid'?'Schematic map · grid':backgroundMode==='decorative'?'Schematic map · original terrain styling':'Schematic map · unaligned local reference');setText('background-status',backgroundMode==='grid'?'Neutral grid. Castle locations and links use recorded block coordinates.':backgroundMode==='decorative'?'Original decorative treatment. Not georeferenced. Castle coordinates unchanged.':'Private local image. Not georeferenced, not uploaded. Castle coordinates unchanged.');draw();};
$('background-remove').onclick=()=>{
 const b=$('background-remove'),hadFocus=document.activeElement===b;
 ++backgroundGeneration;backgroundImage?.close();backgroundImage=null;
 $('background-file').value='';$('background-mode').value='grid';$('background-local-option').disabled=true;
 if(hadFocus)$('background-mode').focus();b.disabled=true;$('background-mode').onchange();
};
$('background-file').onchange=async()=>{const f=$('background-file').files?.[0];if(!f)return;const gen=++backgroundGeneration;
 $('background-remove').disabled=false;
 try{if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>4*1024*1024||!f.size||typeof createImageBitmap!=='function')throw Error('Unsupported file');const bytes=new Uint8Array(await f.slice(0,12).arrayBuffer());
 const png=bytes.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v),jpg=bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255,webp=bytes.length>=12&&String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP';
 if(!(f.type==='image/png'&&png||f.type==='image/jpeg'&&jpg||f.type==='image/webp'&&webp))throw Error('Wrong file signature');
 const image=await createImageBitmap(f);
 if(gen!==backgroundGeneration){image.close();return;}if(image.width>4096||image.height>4096){image.close();throw Error('Image too large');}
 backgroundImage?.close();backgroundImage=image;$('background-local-option').disabled=false;$('background-mode').value='local';$('background-mode').onchange();
 }catch{if(gen===backgroundGeneration)setText('background-status','Could not open that image. Use PNG, JPEG, or WebP under 4 MB and 4096 pixels per side. Existing background unchanged.');}
 finally{if(gen===backgroundGeneration){$('background-file').value='';if(!backgroundImage){const b=$('background-remove');if(document.activeElement===b)$('background-mode').focus();b.disabled=true;}}}};
$('filters').addEventListener('click',e=>{const b=e.target.closest('button[data-faction]');if(b)setFilter(b.dataset.faction);});
$('castle-select').onchange=()=>{const v=$('castle-select').value;if(v===''){selection=null;if(selectionException!==null){selectionException=null;rebuildSelect();}else renderRecords();renderDetails();draw();}else selectCastle(Number(v),{center:true});};
$('destroyed-choice').onchange=()=>{$('find-destroyed').disabled=!$('destroyed-choice').value;};
$('find-destroyed').onclick=e=>{
 const matches=view?.data.filter(c=>!inPlay(c))||[];
 const chosen=$('destroyed-choice').value,c=matches.length===1?matches[0]:matches.find(c=>String(c.index)===chosen);
 if(!c)return;
 selectCastle(c.index,{center:true,keepOutsideFilters:true});
 if(e.isTrusted)revealCastleDetails(c.index,view,$('owner-query').value.trim());
 else $('castle-select').focus();
};
$('find-weapon').onclick=e=>{
 const matches=view?.data.filter(isWeapon)||[];
 if(matches.length!==1)return;
 const id=matches[0].index;
 selectCastle(id,{center:true});
 if(e.isTrusted&&e.detail===0)revealCastleDetails(id,view,$('owner-query').value.trim());
 else $('castle-select').focus();
};
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.querySelector('.map-layout').requestFullscreen();}catch{setText('map-help','Fullscreen is unavailable on this device. Use zoom and Fit map instead.');}};
$('fullscreen').hidden=!document.fullscreenEnabled;document.addEventListener('fullscreenchange',()=>{setText('fullscreen',document.fullscreenElement?'Exit fullscreen':'Fullscreen');scheduleResize();});
function scheduleResize(){if(!resizeFrame)resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;resize();});}
new ResizeObserver(scheduleResize).observe(canvas);
function refreshHistory(){
 const i=frames.indexOf(view),sel=$('history-select');sel.value=view?.meta.last_update||'';const replay=$('replay');replay.max=String(Math.max(0,frames.length-1));replay.value=String(Math.max(0,i));replay.disabled=frames.length<2;replay.setAttribute('aria-valuetext',view?formatCentralTime(view.meta.last_update):'No observation');
 $('prev').disabled=i<=0;$('next').disabled=i<0||i===frames.length-1;$('latest').disabled=i<0||i===frames.length-1;
 const section=$('history-metrics');section.replaceChildren();
 if(view){
  const s=summarize(view);section.append(make('p',s.frontiers+' cross-faction connections · '+s.weapons+' castles with reported weapon flags','small'));
 }
 const rows=frames.map(x=>({at:x.meta.last_update,...historySummaries.get(x)}));
 const list=make('div',undefined,'history-observations');list.tabIndex=0;list.setAttribute('role','region');list.setAttribute('aria-label','Scrollable saved observations');
 for(const row of rows){
  const r=make('div',undefined,'history-row'),d=make('span'),bars=make('div',undefined,'bars');d.append(centralTimeElement(row.at));
  for(const f of FACTIONS){const b=make('i');b.style.width=(row.total?100*row.counts[f]/row.total:0)+'%';b.style.background=COLORS[f];bars.append(b);}
  bars.setAttribute('aria-hidden','true');r.append(d,bars,make('span',FACTIONS.map(f=>SYMBOLS[f]+' '+row.counts[f]).join(' · ')+(row.destroyed?' · '+row.destroyed+' destroyed':'')));list.append(r);
 }section.append(list);
 refreshChanges(i);
}
// An explicit baseline belongs to one selected observation, never to the map's
// owner overlay or another view. Use the exact verified timestamps, not labels.
let comparisonAt='',comparisonViewAt='',comparisonNotice='',comparisonProof='';
function comparisonPair(saved,i,chosen,owner){
 const selected=saved[i]?.meta.last_update||'';
 const eligible=i>1?saved.slice(0,i-1):[];
 const baseline=owner===selected&&chosen?eligible.find(s=>s.meta.last_update===chosen):null;
 return {selected,eligible,baseline:baseline||saved[i-1]||null,
  chosen:baseline?chosen:'',lost:Boolean(owner===selected&&chosen&&!baseline)};
}
function refreshChanges(i){
 const action=$('recent-changes'),diffArea=$('changes');diffArea.replaceChildren();
 const choice=$('comparison-select'),choiceRow=$('comparison-choice'),notice=$('comparison-notice');
 const prior=comparisonViewAt, pair=comparisonPair(frames,i,comparisonAt,prior);
 const proof=pair.chosen?[pair.baseline.source.raw_sha256,view.source.raw_sha256].join(':'):'';
 if(pair.chosen&&comparisonProof&&proof!==comparisonProof){pair.chosen='';pair.baseline=frames[i-1]||null;pair.lost=true;}
 comparisonProof=pair.chosen?proof:'';
 if(prior!==pair.selected)comparisonNotice='';
 if(pair.lost)comparisonNotice='Earlier comparison unavailable. Showing the previous saved observation if available.';
 comparisonAt=pair.chosen;comparisonViewAt=pair.selected;
 const oldOptions=[...$('history-select').options];
 choice.replaceChildren(new Option('Previous saved observation',''),...pair.eligible.map(s=>
  oldOptions.find(o=>o.value===s.meta.last_update).cloneNode(true)));
 choice.value=comparisonAt;choice.disabled=pair.eligible.length===0;choiceRow.hidden=choice.disabled;
 setText('comparison-notice',comparisonNotice);notice.hidden=!comparisonNotice;
 action.disabled=i<=0;
 if(i<=0){
  const message=view?'No earlier saved observation to compare.':'No saved observations to compare.';
  setText('recent-changes',message);diffArea.append(make('p',message,'small'));return;
 }
 const snapshot=view,previous=frames[i-1],before=pair.baseline;
 const adjacentCount=changes(previous,snapshot).length+newlyDestroyed(previous,snapshot).length+noLongerMarkedDestroyed(previous,snapshot).length;
 setText('recent-changes',adjacentCount+' castle '+(adjacentCount===1?'change':'changes')+' (faction / destroyed reports) →');
 const diff=changes(before,snapshot),destroyed=newlyDestroyed(before,snapshot),unmarked=noLongerMarkedDestroyed(before,snapshot);
 const count=diff.length+destroyed.length+unmarked.length;
 const heading=make('h3','Recorded faction changes');heading.id='changes-title';heading.tabIndex=-1;diffArea.append(heading);
 const caption=make('p',undefined,'small'),previousTime=centralTimeElement(before.meta.last_update),selectedTime=centralTimeElement(snapshot.meta.last_update);
 caption.append(comparisonAt?'Earlier saved: ':'Previous saved: ',previousTime,' · Selected: ',selectedTime,'. Captures between observations may be missed.');
 diffArea.append(caption);
 const addList=(rows,label,kind)=>{
  if(!rows.length)return;
  const ul=make('ul',undefined,'change-list');ul.dataset[kind]='';
  for(const c of rows){
   const li=make('li'),button=make('button',label(c));button.type='button';button.dataset.changeCastle=String(c.index);
   button.setAttribute('aria-label','Inspect castle '+label(c));
   button.onclick=()=>{
    if(view!==snapshot)return;
    selectCastle(c.index,{center:true,keepOutsideFilters:true});
    revealCastleDetails(c.index,snapshot,$('owner-query').value.trim());
   };
   li.append(button);ul.append(li);
  }
  diffArea.append(ul);
 };
 if(!diff.length)diffArea.append(make('p',count?'No faction changes recorded between these two observations.':'No faction or destroyed report changes recorded between these two observations.','small'));
 else addList(diff,c=>'#'+c.index+': '+c.from+' → '+c.to,'factionChanges');
 if(destroyed.length){
  diffArea.append(make('h3','Castles newly marked destroyed'));
  addList(destroyed,c=>'#'+c.index+': Destroyed · recorded faction: '+c.faction,'destroyedChanges');
 }
 if(unmarked.length){
  diffArea.append(make('h3','Castles no longer marked destroyed'));
  addList(unmarked,c=>'#'+c.index+': '+(c.reported===false?'Source reports not destroyed':'Destroyed flag missing; status unconfirmed')+' · recorded faction: '+c.faction,'unmarkedDestroyedChanges');
 }
}
$('comparison-select').onchange=()=>{
 const i=frames.indexOf(view),value=$('comparison-select').value;
 const pair=comparisonPair(frames,i,value,view?.meta.last_update||'');
 comparisonAt=pair.chosen;comparisonProof='';comparisonNotice=pair.lost?'Earlier comparison unavailable. Showing the previous saved observation if available.':'';
 refreshChanges(i);
};
$('recent-changes').onclick=()=>{
 // This shortcut always reports and opens the immediately previous period.
 if(comparisonAt||comparisonNotice){comparisonAt='';comparisonNotice='';comparisonProof='';refreshChanges(frames.indexOf(view));}
 const heading=$('changes-title');if(!heading||$('recent-changes').disabled)return;
 $('history-disclosure').open=true;
 heading.focus({preventScroll:true});heading.scrollIntoView({block:'start',inline:'nearest',behavior:'instant'});
};
function choose(at){const snapshot=frames.find(x=>x.meta.last_update===at);if(snapshot)showSnapshot(snapshot);}
$('history-select').onchange=()=>choose($('history-select').value);$('replay').oninput=()=>{const v=frames[Number($('replay').value)];if(v)showSnapshot(v);};
$('prev').onclick=()=>{const i=frames.indexOf(view);if(i>0)showSnapshot(frames[i-1]);};
$('next').onclick=()=>{const i=frames.indexOf(view);if(i>=0&&i<frames.length-1)showSnapshot(frames[i+1]);};
$('latest').onclick=()=>{if(frames.length)showSnapshot(frames[frames.length-1]);};
function adopt(result){
 // Capture only focus on generated controls; never refocus a stable control or
 // pull a keyboard user away from a new control while the cache is loading.
 const active=document.activeElement,focusKey=['ownerMatch','recordCastle','castleNeighbor','changeCastle'].find(key=>active?.dataset[key]!==undefined);
 const focusId=focusKey?active.dataset[focusKey]:null,comparisonHeading=active?.id==='changes-title',comparisonSelect=active?.id==='comparison-select';
 const oldAt=view?.meta.last_update,followNewest=!view||view===frames[frames.length-1];
 if(result.frames.length&&topology&&topologyKey(result.frames[0])!==topologyKey({data:[...topology.nodes.values()]}))
  throw Error('New cache topology differs');
 if(!result.frames.length)throw Error('No complete cached observation');
 const loaded=result.frames;
 if(!topology){
  topology=graph(loaded[0]);
  const xs=loaded[0].data.map(c=>c.block_x),ys=loaded[0].data.map(c=>c.block_y);
  bounds={minX:Math.min(...xs),maxX:Math.max(...xs),minY:Math.min(...ys),maxY:Math.max(...ys)};
 }
 cacheInfo=result;frames=loaded;historySummaries=new Map(frames.map(frame=>[frame,summarize(frame)]));
 // Compact Central minute labels retain exact UTC option identities and
 // distinguish same-minute observations, including the repeated fall-back hour.
 const seen=new Map();
 $('history-select').replaceChildren(...frames.map(s=>{
  const label=centralObservationOption(s.meta.last_update,seen),option=new Option(label.text,label.value);
  option.title=label.title;option.setAttribute('aria-label',label.aria);
  return option;
 }));
 $('history-select').disabled=false;
 const retainedEarlier=!followNewest&&frames.find(r=>r.meta.last_update===oldAt);
 showSnapshot(retainedEarlier||frames[frames.length-1],{earlierSelectionUnavailable:!followNewest&&!retainedEarlier});
 setText('history-status',frames.length+' saved '+(frames.length===1?'observation':'observations')+'. Owner names are not kept in history. Changes between or after snapshots may be missing.');
 clearTimeout(expiryTimer);
 if(cacheInfo.latest&&!cacheInfo.stale){
  const expires=timeOf(cacheInfo.latest.meta.last_update)+STALE_MS-Date.now();
  expiryTimer=setTimeout(()=>{
   if(!cacheInfo.latest)return;
   const current=cacheInfo.latest,redacted=withoutOwners(current);
   adopt({...cacheInfo,frames:frames.map(r=>r===current?redacted:r),latest:redacted,stale:true});
  },Math.max(1,expires+1)); // Local expiry only; never polls or fetches.
 }
 if(comparisonSelect&&$('comparison-select').disabled&&(document.activeElement===document.body||document.activeElement===active)&&$('history-disclosure').open){
  const destination=$('changes-title')||$('history-title');
  if(destination.getClientRects().length){destination.focus({preventScroll:true});destination.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});}
 }
 if((focusKey||comparisonHeading)&&!active.isConnected&&document.activeElement===document.body){
  const controls=[...document.querySelectorAll('button')],exact=focusKey&&controls.find(b=>b.dataset[focusKey]===focusId&&b.getClientRects().length);
  if(comparisonHeading||focusKey==='changeCastle'){
   // Keep the reader in the open comparison, including when expiry or an
   // incomplete refreshed archive removes the formerly focused comparison.
   const candidate=$('history-disclosure').open?(comparisonHeading?$('changes-title'):exact):null;
   const destination=candidate?.getClientRects().length?candidate:$('history-title');
   if(destination.getClientRects().length){
    destination.focus({preventScroll:true});
    destination.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
   }
  }else (exact||$('castle-select')).focus({preventScroll:true});
 }
}
function unavailable(){
 if(frames.length){
  // A failed refresh leaves the map usable but never retains old handle names.
  const old=frames.map(withoutOwners);
  adopt({frames:old,latest:null,latestValid:false,stale:false,historyError:true});
 }else{
  cacheInfo={};view=null;topology=null;network=null;bounds=null;
  $('history-select').disabled=true;syncAttackFilter();updateStatus();refreshEvent();refreshChanges(-1);
  setText('history-status','No saved observations available.');
 }
}
async function start(){
 if(loading)return;
 loading=true;$('refresh').setAttribute('aria-disabled','true');
 clearOwnerOverlay();syncOwnerButton();if(view)refreshOwnerSearch();
 try{const result=await loadCache({demo});if(!result.frames.length)throw Error('No verified frame');adopt(result);}
 catch{unavailable();}
 finally{loading=false;$('refresh').setAttribute('aria-disabled','false');syncOwnerButton();}
}
if(demo){
 document.title='War Atlas · Fictional test data';
 document.querySelector('.heading .eyebrow').textContent='FICTIONAL TEST DATA';
 const source=$('source-record');$('source-line').replaceChildren(document.createTextNode('Fictional test fixture. No current game observation.'),source);
 $('about-attribution').textContent='Invented test records only. No live or public game-account source is represented.';
}
$('refresh').onclick=start;
start();
