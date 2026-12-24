import {FACTIONS,POLL_MS,validateSnapshot,newer,isWeapon,isAttacked,graph,summarize,changes,mergeHistory,freshness,formatTime,timeOf,inPlay,eventMatches,EVENT_READY_AT} from './model.mjs';
const $=id=>document.getElementById(id);
const COLORS={Karui:'#ee8a76',Ezomyte:'#72bdfa',Maraketh:'#8cdaa6'};
const SYMBOLS={Karui:'▲',Ezomyte:'■',Maraketh:'●'};
const STORE='koc.faction-war.history.v1', MIN_MANUAL_MS=30_000;
const GITHUB_CACHE='https://raw.githubusercontent.com/kingofcasuals/kingofcasuals.github.io/faction-cache';
let latest=null,view=null,network=null,localHistory=[],remoteFrames=new Map(),remoteIndex=[],endpoint=null,mode='live',selection=null,filter='all';
let initialized=false,busy=false,lastAttempt=0,lastError='',delivery='bundled snapshot',historyRequest=0,historyBusy=false,indexBusy=false;
let geometrySignature='', bounds=null, zoom=1, pan={x:0,y:0}, pointers=new Map(),gesture=null,canvas=$('map'),ctx=canvas.getContext('2d'),width=0,height=0;
const make=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
function setText(id,text){const el=$(id);if(el.textContent!==text)el.textContent=text;}
function configEndpoint(raw){
  if(!raw||!raw.endpoint)return null;
  if(raw.transport==='github-static'){if(raw.endpoint!==GITHUB_CACHE)throw Error('Unreviewed static cache');return GITHUB_CACHE;}
  if(raw.transport!==undefined)throw Error('Unknown cache transport');
  const url=new URL(raw.endpoint,location.href);
  if((url.protocol!=='https:'&&url.origin!==location.origin)||url.username||url.password||url.search||url.hash)throw Error('Invalid live endpoint');
  return url.href.replace(/\/$/,'');
}
const staticCache=()=>endpoint===GITHUB_CACHE;
const latestURL=()=>endpoint?(staticCache()?endpoint+'/latest.json':endpoint+'/latest'):'./snapshot.json';
const historyURL=()=>endpoint+(staticCache()?'/history.json':'/history');
const snapshotURL=at=>staticCache()?endpoint+'/snapshots/'+at.replaceAll(':','-')+'.json':endpoint+'/snapshot?at='+encodeURIComponent(at);
async function request(url,{max=1_500_000}={}){
  const controller=new AbortController(),t=setTimeout(()=>controller.abort(),12_000);
  try{
    const res=await fetch(url,{signal:controller.signal,cache:'no-cache',credentials:'omit',redirect:'error'});
    if(!res.ok)throw Error('HTTP '+res.status);
    const type=res.headers.get('content-type')||'';
    if(!type.includes('json')&&!(url.startsWith(GITHUB_CACHE+'/')&&/^text\/plain(?:;|$)/i.test(type)))throw Error('Response is not JSON');
    const body=await res.text();if(body.length>max)throw Error('Response too large');
    return JSON.parse(body);
  }finally{clearTimeout(t);}
}
function remember(snapshot){
  localHistory=mergeHistory(localHistory,snapshot);
  try{localStorage.setItem(STORE,JSON.stringify(localHistory));}catch{/* Private mode/quota does not block the map. */}
}
function loadLocal(){
  try{
    const all=JSON.parse(localStorage.getItem(STORE)||'[]');
    if(Array.isArray(all))for(const raw of all.slice(-48)){try{localHistory=mergeHistory(localHistory,validateSnapshot(raw));}catch{/* discard malformed */}}
  }catch{/* disabled or malformed storage */}
}
function adopt(candidate,source){
  const prior=latest;latest=newer(latest,candidate);delivery=source;remember(latest);
  if(mode==='live'&&prior!==latest)showSnapshot(latest,{keepNeighborFocus:Boolean(prior)});
  refreshEvent();refreshHistory();
}
async function refresh({force=false}={}){
  if(!initialized||busy||(!force&&Date.now()-lastAttempt<MIN_MANUAL_MS))return;
  busy=true;lastAttempt=Date.now();$('refresh').disabled=true;lastError='';
  try{
    adopt(validateSnapshot(await request(latestURL())),endpoint?(staticCache()?'GitHub cache':'shared cache'):'bundled snapshot');
  }catch(err){lastError='Refresh failed; '+(latest?'showing last verified snapshot.':'no verified snapshot available.');}
  finally{busy=false;updateStatus();if(endpoint&&mode==='live'&&remoteIndex.length)loadSharedHistory({silent:true});}
}
function updateStatus(){
  const state=freshness(latest);
  const qualifier=state==='stale'?'Stale data':state==='unavailable'?'Data unavailable':endpoint&&['GitHub cache','shared cache'].includes(delivery)&&!lastError?'Latest cached GGG data':'Verified snapshot';
  const date=latest?' · Source updated '+formatTime(latest.meta.last_update)+' · '+delivery:'';
  const config=!endpoint?' · Live delivery not configured.':staticCache()?' · Scheduled cache (updates can be delayed).':'';
  const historical=mode==='live'?'':' · Viewing historical observation.';
  setText('status',qualifier+date+config+historical+(lastError?' · '+lastError:'')+(busy?' · Refreshing…':''));
  $('status').dataset.state=state;
  $('refresh').disabled=!initialized||busy||Date.now()-lastAttempt<MIN_MANUAL_MS;
}
function refreshEvent(){
  const matches=eventMatches(latest),c=matches.length===1?matches[0]:null,stale=freshness(latest)!=='recent';
  $('find-weapon').disabled=!c||stale;
  if(c){
    const preparation=c.flags.WeaponPrepared?'prepared (source flag)':c.flags.WeaponPreparing?'preparing':'weapon flagged';
    const description='Castle #'+c.index+' · '+c.faction+' · '+preparation+' · Source updated '+formatTime(latest.meta.last_update);
    setText('event-status',stale?'Last observed: '+description+' · Stale; current control unconfirmed.':description);
  }else setText('event-status',!latest?'Waiting for castle data.':matches.length>1?'Multiple castles match this event time; featured castle unconfirmed.':'Featured castle not yet identified by the available feed.');
  const time=timeOf(EVENT_READY_AT),left=time-Date.now();
  if(left<=0){setText('event-clock','Scheduled readiness reached · launch unconfirmed');return;}
  const secs=Math.floor(left/1000),d=Math.floor(secs/86400),h=Math.floor(secs/3600)%24,m=Math.floor(secs/60)%60,s=secs%60;
  setText('event-clock',d+'d '+String(h).padStart(2,'0')+'h '+String(m).padStart(2,'0')+'m '+String(s).padStart(2,'0')+'s · '+formatTime(EVENT_READY_AT));
}
function visibleCastle(c){return filter==='all'||(inPlay(c)&&(c.faction===filter||isWeapon(c)));}
function stats(){
  const result=summarize(view);$('stats').replaceChildren(...FACTIONS.map(f=>{
    const box=make('article',undefined,'stat'),pct=result.total?100*result.counts[f]/result.total:0;
    box.style.setProperty('--faction',COLORS[f]);box.append(make('h3',SYMBOLS[f]+' '+f),make('strong',result.counts[f]+' / '+result.total),make('p',pct.toFixed(0)+'% of castles in play','small'));
    const bar=make('div',undefined,'bar'),i=make('i');i.style.width=pct+'%';bar.append(i);box.append(bar);return box;
  }));
  if(result.destroyed)$('stats').append(make('p',result.destroyed+' destroyed · no longer in play','small'));
}
function rebuildSelect(){
  const old=selection;const options=[new Option('Choose a castle','')];
  for(const c of view.data.filter(visibleCastle))options.push(new Option('#'+c.index+' · '+(inPlay(c)?c.faction+(isWeapon(c)?' · Weapon':'')+(isAttacked(c)?' · Under attack':''):'Destroyed (not in play)'),String(c.index)));
  $('castle-select').replaceChildren(...options);$('castle-select').value=old===null?'':String(old);
}
function showSnapshot(snapshot,{keepNeighborFocus=false}={}){
  const oldSelection=selection,active=document.activeElement;
  const neighbor=keepNeighborFocus&&$('details').contains(active)&&active.matches('button[data-castle-neighbor]')?active.dataset.castleNeighbor:null;
  const before=neighbor!==null?active.getBoundingClientRect():null;
  const wasVisible=before&&before.top>=0&&before.bottom<=innerHeight;
  view=snapshot;network=graph(view);
  const sig=JSON.stringify(view.data.map(c=>[c.index,c.block_x,c.block_y]));
  if(geometrySignature!==sig){geometrySignature=sig;const xs=view.data.map(c=>c.block_x),ys=view.data.map(c=>c.block_y);bounds={minX:Math.min(...xs),maxX:Math.max(...xs),minY:Math.min(...ys),maxY:Math.max(...ys)};zoom=1;pan={x:0,y:0};}
  setText('view-label',mode==='live'?'Latest available observation':'Historical observation · '+formatTime(snapshot.meta.last_update));
  if(selection!==null&&(!network.nodes.has(selection)||!visibleCastle(network.nodes.get(selection))))selection=null;
  stats();rebuildSelect();renderDetails();draw();
  if(neighbor!==null&&!active.isConnected&&document.activeElement===document.body){
    const target=selection===oldSelection?[...$('details').querySelectorAll('button[data-castle-neighbor]')].find(b=>b.dataset.castleNeighbor===neighbor):null;
    if(target){
      target.focus({preventScroll:true});
      const box=target.getBoundingClientRect();
      if(wasVisible&&document.activeElement===target&&(box.top<0||box.bottom>innerHeight))
        target.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    }else $('castle-select').focus();
  }
}
function setFilter(f){
  filter=f;
  for(const b of $('filters').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.faction===f));
  if(view){if(selection!==null&&!visibleCastle(network.nodes.get(selection)))selection=null;rebuildSelect();renderDetails();draw();}
}
function selectCastle(id,{center=false}={}){
  if(!network?.nodes.has(id))return;
  const c=network.nodes.get(id);if(!visibleCastle(c))setFilter('all');
  selection=id;$('castle-select').value=String(id);
  if(center){const p=projection(c);pan.x+=width/2-p.x;pan.y+=height/2-p.y;}
  renderDetails();draw();
}
function renderDetails(){
  const d=$('details');d.replaceChildren();
  const c=network?.nodes.get(selection);
  if(!c){d.append(make('p','Select a castle on the map or in the list.','small'));return;}
  d.append(make('h3','Castle #'+c.index+' · '+(inPlay(c)?c.faction:'Destroyed — no longer in play')));
  if(!inPlay(c)){
    d.append(make('p','Last recorded faction: '+c.faction,'small'),make('p','Atlas block: '+c.block_x+', '+c.block_y,'small'));
    return;
  }
  if(isWeapon(c))d.append(make('p','Weapon flag present'+(c.flags.WeaponPrepared?' · prepared':c.flags.WeaponPreparing?' · preparing':''),'clock'));
  if(isAttacked(c))d.append(make('p','Under attack (source flag)','small'));
  const dl=make('dl');
  const rows=[['Atlas block',c.block_x+', '+c.block_y],['Last capture',formatTime(c.captured)],['Relative strength',(c.relative_strength*100).toFixed(1)+'%'],['Commanders',c.commanders.toLocaleString()],['Active connections',String(network.degree.get(c.index))]];
  if(c.weapon_ready_at)rows.push(['Scheduled readiness',formatTime(c.weapon_ready_at)]);
  for(const [k,v] of rows)dl.append(make('dt',k),make('dd',v));d.append(dl);
  d.append(make('h3','Neighbors'));
  const n=make('div',undefined,'neighbors');
  for(const index of c.adjacent_castle_indices){const target=network.nodes.get(index),b=make('button','#'+index+' · '+(inPlay(target)?target.faction:'Destroyed (not in play)'));b.type='button';b.dataset.castleNeighbor=String(index);b.addEventListener('click',()=>{selectCastle(index,{center:true});$('castle-select').focus();});n.append(b);}
  d.append(n);
}
function projection(c){
  if(!view)return{x:0,y:0};
  const {minX,maxX,minY,maxY}=bounds;
  const scale=Math.max(1,Math.min((width-42)/Math.max(1,maxX-minX),(height-42)/Math.max(1,maxY-minY)))*zoom;
  return {x:width/2+pan.x+(c.block_x-(minX+maxX)/2)*scale,y:height/2+pan.y-(c.block_y-(minY+maxY)/2)*scale};
}
function resize(){
  const rect=canvas.getBoundingClientRect();width=rect.width;height=rect.height;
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
  const loc=new Map(view.data.map(c=>[c.index,projection(c)]));
  ctx.lineWidth=1;
  for(const e of network.edges){
    if(!visibleCastle(network.nodes.get(e.a))||!visibleCastle(network.nodes.get(e.b)))continue;
    const a=loc.get(e.a),b=loc.get(e.b);const border=e.frontier&&$('frontiers').checked;
    ctx.strokeStyle=border?'#bf9868':'#36465a';ctx.setLineDash(border?[4,4]:[]);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
  }
  ctx.setLineDash([]);
  const ordered=[...view.data].sort((a,b)=>(+isWeapon(a)+(a.index===selection?2:0))-(+isWeapon(b)+(b.index===selection?2:0)));
  for(const c of ordered){
    if(!visibleCastle(c))continue;
    const {x,y}=loc.get(c.index);
    const r=$('commanders').checked?Math.min(19,5+Math.log2(1+c.commanders)):Math.max(5,Math.min(9,6*zoom));
    if(isWeapon(c)||isAttacked(c)||c.index===selection){
      ctx.beginPath();ctx.arc(x,y,r+5,0,Math.PI*2);ctx.lineWidth=isWeapon(c)?3:2;ctx.strokeStyle=isWeapon(c)?'#ffe09a':isAttacked(c)?'#ff9c55':'#fff';ctx.setLineDash(isAttacked(c)&&!isWeapon(c)?[3,3]:[]);ctx.stroke();ctx.setLineDash([]);
    }
    if(inPlay(c)){shape(c,x,y,r);ctx.fillStyle=COLORS[c.faction];ctx.fill();ctx.lineWidth=1.3;ctx.strokeStyle='#0a1019';ctx.stroke();}
    else {ctx.beginPath();ctx.moveTo(x-r,y-r);ctx.lineTo(x+r,y+r);ctx.moveTo(x+r,y-r);ctx.lineTo(x-r,y+r);ctx.lineWidth=2;ctx.strokeStyle='#a5aab4';ctx.stroke();}
    if(isWeapon(c)||c.index===selection||zoom>1.8){
      ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#0a1019';ctx.strokeText('#'+c.index,x,y-r-9);ctx.fillStyle='#fff';ctx.fillText('#'+c.index,x,y-r-9);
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
$('frontiers').onchange=draw;$('commanders').onchange=draw;
$('filters').addEventListener('click',e=>{const b=e.target.closest('button[data-faction]');if(b)setFilter(b.dataset.faction);});
$('castle-select').onchange=()=>{const v=$('castle-select').value;if(v===''){selection=null;renderDetails();draw();}else selectCastle(Number(v),{center:true});};
$('find-weapon').onclick=()=>{const matches=eventMatches(latest);if(matches.length!==1||freshness(latest)!=='recent')return;returnLive();selectCastle(matches[0].index,{center:true});$('castle-select').focus();};
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.querySelector('.map-layout').requestFullscreen();}catch{setText('map-help','Fullscreen is unavailable on this device. Use zoom and Fit map instead.');}};
$('fullscreen').hidden=!document.fullscreenEnabled;document.addEventListener('fullscreenchange',()=>{setText('fullscreen',document.fullscreenElement?'Exit fullscreen':'Fullscreen');resize();});
new ResizeObserver(resize).observe(canvas);
function listHistory(){
  const map=new Map(remoteIndex.map(x=>[x.at,x]));
  if(mode!=='live'&&view)map.set(mode,{at:mode,counts:summarize(view).counts,total:summarize(view).total});
  for(const s of localHistory)map.set(s.meta.last_update,{at:s.meta.last_update,counts:summarize(s).counts,total:summarize(s).total});
  return [...map.values()].sort((a,b)=>timeOf(a.at)-timeOf(b.at));
}
function refreshHistory(){
  const rows=listHistory();const sel=$('history-select');sel.replaceChildren(new Option('Latest available','live'),...rows.map(x=>new Option(formatTime(x.at),x.at)));
  sel.value=mode;const i=rows.findIndex(x=>x.at===mode);
  $('prev').disabled=historyBusy||rows.length===0||i===0;$('next').disabled=historyBusy||mode==='live';$('load-history').disabled=!endpoint||historyBusy;
  const section=$('history-metrics');section.replaceChildren();
  if(view){
    const s=summarize(view);section.append(make('p',s.frontiers+' cross-faction connections · '+s.attacked+' under attack · '+s.weapons+' weapon-flagged castles','small'));
  }
  if(rows.length>1){
    const list=make('div',undefined,'history-observations');
    for(const row of rows.slice(-8)){
      const r=make('div',undefined,'history-row'),d=make('span',formatTime(row.at)),bars=make('div',undefined,'bars');
      for(const f of FACTIONS){const b=make('i');b.style.width=((row.total?100*row.counts[f]/row.total:0))+'%';b.style.background=COLORS[f];bars.append(b);}
      bars.setAttribute('aria-hidden','true');r.append(d,bars,make('span',FACTIONS.map(f=>SYMBOLS[f]+' '+row.counts[f]).join(' · ')));list.append(r);
    }section.append(list);
  }
  const list=$('changes');list.replaceChildren();
  if(view){
    const earlier=rows.filter(x=>timeOf(x.at)<timeOf(view.meta.last_update)).at(-1);
    const previous=earlier&&(localHistory.find(s=>s.meta.last_update===earlier.at)||remoteFrames.get(earlier.at));
    if(previous){
      const diff=changes(previous,view);list.append(make('h3','Observed ownership changes'));
      list.append(make('p','Compared with '+formatTime(previous.meta.last_update)+'. Captures between observations may be missed.','small'));
      if(!diff.length)list.append(make('p','No ownership changes observed.','small'));
      else{const ul=make('ul',undefined,'change-list');for(const change of diff)ul.append(make('li','#'+change.index+': '+change.from+' → '+change.to));list.append(ul);}
    } else if(earlier)list.append(make('p','Select the preceding historical observation to load detailed changes.','small'));
  }
}
function returnLive(){historyRequest++;historyBusy=false;mode='live';if(latest)showSnapshot(latest);setText('history-status',remoteIndex.length?'Shared source observations plus this browser’s saved snapshots. Captures between observations may be missed.':'Snapshots saved by this browser. Shared history requires the configured cache; captures between observations may be missed.');updateStatus();refreshHistory();}
async function goHistory(at){
  if(at==='live'){returnLive();return;}
  const ticket=++historyRequest;historyBusy=true;refreshHistory();
  let snapshot=localHistory.find(s=>s.meta.last_update===at)||remoteFrames.get(at);
  try{
    if(!snapshot&&endpoint){snapshot=validateSnapshot(await request(snapshotURL(at)));if(snapshot.meta.last_update!==at)throw Error('Wrong historical identity');remoteFrames.set(at,snapshot);if(remoteFrames.size>16)remoteFrames.delete(remoteFrames.keys().next().value);}
    if(!snapshot)throw Error('Snapshot no longer available');
    if(ticket!==historyRequest)return;
    mode=at;showSnapshot(snapshot);setText('history-status','Historical observation · '+formatTime(at)+'. Source observations, not a complete capture log.');updateStatus();
  }catch{if(ticket===historyRequest){setText('history-status','Historical observation could not be loaded. Previous view retained.');}}
  finally{if(ticket===historyRequest){historyBusy=false;refreshHistory();}}
}
async function loadSharedHistory({silent=false}={}){
  if(!endpoint||indexBusy)return;indexBusy=true;
  try{
    const raw=await request(historyURL(),{max:250_000});if(!Array.isArray(raw)||raw.length>600)throw Error('Invalid history');
    const seen=new Set();
    remoteIndex=raw.map(r=>{if(!r||!Number.isFinite(timeOf(r.at))||seen.has(r.at)||!Number.isSafeInteger(r.total)||r.total<0||r.total>1000||timeOf(r.at)>Date.now()+300000||!r.counts||FACTIONS.some(f=>!Number.isSafeInteger(r.counts[f])||r.counts[f]<0)||FACTIONS.reduce((n,f)=>n+r.counts[f],0)!==r.total)throw Error('Invalid history entry');seen.add(r.at);return r;});
    if(mode==='live')setText('history-status','Shared source observations plus this browser’s saved snapshots. Captures between observations may be missed.');refreshHistory();
  }catch{if(!silent)setText('history-status','Shared history unavailable; saved local observations remain available.');}
  finally{indexBusy=false;}
}
$('history-select').onchange=()=>goHistory($('history-select').value);
$('prev').onclick=()=>{const rows=listHistory(),i=mode==='live'?rows.length:rows.findIndex(x=>x.at===mode);if(i>0)goHistory(rows[i-1].at);};
$('next').onclick=()=>{const rows=listHistory(),i=rows.findIndex(x=>x.at===mode);goHistory(rows[i+1]?.at||'live');};
$('live').onclick=returnLive;$('load-history').onclick=()=>loadSharedHistory();
$('refresh').onclick=()=>refresh();
document.addEventListener('visibilitychange',()=>{if(initialized&&!document.hidden&&Date.now()-lastAttempt>=POLL_MS)refresh();});
setInterval(()=>{refreshEvent();updateStatus();if(initialized&&!document.hidden&&Date.now()-lastAttempt>=POLL_MS)refresh();},1000);
async function start(){
  loadLocal();if(localHistory.length){latest=localHistory.at(-1);delivery='saved local observation';showSnapshot(latest);refreshEvent();refreshHistory();}
  try{endpoint=configEndpoint(await request('./runtime.json'));}catch{endpoint=null;lastError='Live configuration unavailable; using bundled snapshot.';}
  try{const bundled=validateSnapshot(await request('./snapshot.json'));if(!latest||timeOf(bundled.meta.last_update)>timeOf(latest.meta.last_update))adopt(bundled,'bundled snapshot');}catch{if(!latest)lastError='Bundled snapshot unavailable.';}
  initialized=true;if(endpoint){$('load-history').disabled=false;await refresh({force:true});}else{lastAttempt=Date.now();updateStatus();}
}
start();
