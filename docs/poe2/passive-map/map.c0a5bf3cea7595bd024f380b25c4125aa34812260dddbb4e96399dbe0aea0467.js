
(function bindHomePlannerArrival(){
 try{
  const nav=window.navigation,current=nav?.currentEntry,activation=nav?.activation,from=activation?.from;
  if(activation?.navigationType!=='push'||!from?.key||!current?.key||from.index!==current.index-1)return;
  const source=new URL('../',location.href),expected=new URL('./',location.href);
  if((from.url&&from.url!==source.href)||location.href!==expected.href)return;
  const saved=from.getState()?.homePlannerOrigin;
  if(saved?.key!==from.key||saved.from!==source.href||saved.to!==location.href||!saved.token)return;
  sessionStorage.setItem('koc-home-planner-arrival-v1',JSON.stringify({from:from.key,to:current.key,token:saved.token}));
 }catch{/* Keep ordinary Planner loading and its draft state unchanged. */}
})();
// Pair one exact native Classes bookmark launch with this adjacent Planner entry.
(function bindWitchPlannerArrival(){
 const url=new URL(location.href),token=url.searchParams.get('witchReturn');
 if(!token||!/^[-0-9a-f]{36}$/.test(token)||url.searchParams.size!==1||url.hash)return;
 try{
  const stateKey='koc-witch-planner-v2',saved=JSON.parse(sessionStorage.getItem(stateKey)||'null');
  url.search='';
  const source=new URL('../',url);source.hash='cls-witch';
  if(!saved||saved.arrived||saved.token!==token||saved.dest!==url.href||saved.from!==source.href)return;
  history.replaceState(history.state,'',url.href);
  const nav=window.navigation,entry=nav?.currentEntry,arrival=nav?.activation;
  if(arrival?.navigationType!=='push'||arrival.from?.key!==saved.sourceKey||
     !entry?.key||!entry?.id||entry.url!==url.href||arrival.from.index!==entry.index-1)return;
  history.replaceState({...history.state,witchPlannerArrival:token},'',url.href);
  const exact=nav.currentEntry;
  if(!exact?.key||exact.url!==url.href)return;
  nav.updateCurrentEntry({state:{...exact.getState(),witchPlannerReceipt:token}});
  sessionStorage.setItem(stateKey,JSON.stringify({...saved,arrived:true,destKey:exact.key}));
 }catch{/* The Planner can still open without a return receipt. */}
})();
const plannerSummaryFile='./planner-summary.f91c5796cb41e941282fed77fe66c8997f4b200f67366cbc98c39199f515d0b1.mjs';
const plannerEngineFile='./planner-engine.6d5b04ae83f9ac4da98010bfb096ad88e23e85d39fdc496e7668d56f158ba798.mjs';
const plannerGraphFile='./planner-graph.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a.json';
const plannerLoaderFile='./planner-loader.d8e96e53217f64a1a4ed4bda6778586c51765d1f290ca9873fea352d82dbfddb.mjs';
const pointCaps=Object.freeze({"version":"1.0.1","graphCommit":"1a72b08b75823aae3110523a81f164a99511e7e7","regular":null,"ascendancy":{"limit":8,"status":"preview_standard","source":"https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/45fa34211c8f920adbe704b239be1159bfb96861/src/Modules/Build.lua#L1026-L1063","corroboration":"https://poe2db.tw/us/Ascendancy_Points","evidence":"Earlier 1.0 planning budget only: old Path of Building sets ascMax to 8 and the glossary lists four sets of two. The new export does not verify a 1.0.1 maximum."}});
const jewelRadiusMetadata={"sockets":["11753","13511","15438","15484","16878","17820","19598","20785","21984","22613","23788","2491","24912","25809","25970","26196","26725","27860","28475","28544","29123","31683","32671","32763","33631","33989","344","34483","36044","36130","36578","36634","38296","38615","39047","40415","41263","42747","42961","45196","46882","47055","48768","50864","51396","53779","54127","54258","55190","57242","58953","59740","60028","60234","60735","61419","61834","6230","63132","7960"],"tiers":[]};
const jewelSockets=new Set(jewelRadiusMetadata.sockets);
const jewelTiers=jewelRadiusMetadata.tiers;
let jewelRadiusIndex=-1;
function addJewelRadiusControl(target,id){
 if(!jewelTiers.length||!jewelSockets.has(id))return;
 const area=el('section');area.append(el('h3','Jewel radius preview'));
 const label=el('label','Radius overlay');const picker=el('select');
 picker.id='planner-jewel-radius';label.htmlFor=picker.id;
 const source=el('a','Radius evidence');
 function refreshSource(){const tier=jewelTiers[jewelRadiusIndex];source.hidden=!tier;if(tier)source.href=tier.source;}
 uiOption(picker,'-1','Off');jewelTiers.forEach((tier,i)=>uiOption(picker,String(i),tier.name));
 picker.value=String(jewelRadiusIndex);
 picker.onchange=()=>{
  jewelRadiusIndex=Number(picker.value);refreshSource();paint();
 };
 refreshSource();
 area.append(label,picker,el('p','Shows distance only. Does not allocate a socket, equip a jewel, or change stats.'),source);
 target.append(area);
}
function drawJewelRadius(){
 const tier=jewelTiers[jewelRadiusIndex];
 if(!tier||!jewelSockets.has(node)||!inView(node))return;
 const [x,y]=point(...data.nodes[node].slice(0,2));
 ctx.save();ctx.beginPath();ctx.arc(x,y,tier.treeUnits*scale,0,2*Math.PI);
 ctx.fillStyle='#8ce9df1f';ctx.strokeStyle='#8ce9df';ctx.lineWidth=2;
 ctx.fill();ctx.stroke();ctx.restore();
}
const attributeColors=Object.freeze({s:'#ff7d82',d:'#71db99',i:'#81b8ff'});
const treeFile='./tree.8c789c53f7a022c27b1589961323b8085a24ce1e6264ea50ad57257424fbb9c9.json';
const $=id=>document.getElementById(id), canvas=$('map'), ctx=canvas.getContext('2d');
const source='1a72b08b75823aae3110523a81f164a99511e7e7', colors={standard:'#c8a65b',ascendancy:'#68aebd',special:'#b28098'};
let data, ids, edges, node, lookup=new Map(), mode='core', scale=1,fitScale=1,cx=0,cy=0,w=0,h=0,ratio=1,raf=0, atlas;
const clean=t=>String(t).replace(/\[([^\]|]+)(?:\|([^\]]+))?\]/g,(_,name,alias)=>alias||name).replace(/<underline>\{([^{}]+)\}(?:<\/underline>)?/g,'$1');
const inView=id=>Boolean(data?.nodes[id]&&(mode==='whole'||!data.nodes[id][5]&&data.nodes[id][4]!=='ascendancy'));
const fitIDs=()=>ids.filter(inView);
const toggleStatus=t=>{$('status').textContent=t};
const el=(tag,text)=>{const item=document.createElement(tag);if(text)item.textContent=text;return item};
const paint=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;draw()})};
// At maximum zoom the closest linked standard ordinary/notable pair
// (43791–53320, 132.2 units) leaves room for 58/84 px frames and both rings.
const maxScale=.625;
const viewBounds=new Map();
function bounds(){
 if(viewBounds.has(mode))return viewBounds.get(mode);
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 for(const id of fitIDs()){const [x,y]=data.nodes[id];minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);}
 const box=[minX,minY,maxX,maxY];viewBounds.set(mode,box);return box;
}
function fit(){
 hideMapHover();
 const [a,b,c,d]=bounds();cx=(a+c)/2;cy=(b+d)/2;scale=fitScale=Math.min(w/(c-a+1800),h/(d-b+1800));paint();
}
function recenter(){
 if(!data||!w||!h)return;
 hideMapHover();
 if(inView(node)){[cx,cy]=data.nodes[node];}
 else{const [a,b,c,d]=bounds();cx=(a+c)/2;cy=(b+d)/2;}
 paint();
}
function resize(redraw=paint){
 const {width,height}=canvas.getBoundingClientRect();if(!width||!height)return;
 const nextRatio=Math.min(devicePixelRatio,2);
 if(width===w&&height===h&&nextRatio===ratio)return;
 hideMapHover();
 const old=w;w=width;h=height;ratio=nextRatio;
 const pixelsWide=Math.floor(w*ratio),pixelsHigh=Math.floor(h*ratio);
 if(canvas.width!==pixelsWide)canvas.width=pixelsWide;
 if(canvas.height!==pixelsHigh)canvas.height=pixelsHigh;
 if(!old)fit();else redraw();
 // Reflow can lift the route above the viewport. Leave a manually scrolled page alone.
 if(old && old!==w && scrollY===shownMapY &&
    (document.activeElement===canvas || nearRoute.contains(document.activeElement)) &&
    nearRoute.getBoundingClientRect().top<0)centerMapInPage();
}
function moveCamera(x,y,z=scale){
 const [a,b,c,d]=bounds();
 // Keep at least a strip of the tree's bounding box in view in each axis.
 const dx=Math.max(0,w/2-24)/z,dy=Math.max(0,h/2-24)/z;
 cx=Math.max(a-dx,Math.min(c+dx,x));cy=Math.max(b-dy,Math.min(d+dy,y));
 scale=z;paint();
}
function zoomAt(target,x,y,worldX,worldY){
 hideMapHover();
 const z=Math.max(.004,Math.min(maxScale,target));
 moveCamera(worldX-(x-w/2)/z,worldY-(y-h/2)/z,z);
}
function zoom(f,x=w/2,y=h/2){
 zoomAt(scale*f,x,y,cx+(x-w/2)/scale,cy+(y-h/2)/scale);
}
function nodeRadius(n,selected,zoomRatio){
 const keystone=n[7]&1,major=n[7]&7||n[8];
 const dot=(keystone?2.8:major?2.25:1)+(zoomRatio>1.35?Math.min(3.2,(zoomRatio-1.35)*(major?2.4:1.35)):0);
 return Math.max(selected?8.5:dot,scale/maxScale*(keystone?48:n[7]&2?42:major?35:29));
}
function metalFrame(x,y,r,active,tone){
 const bevel=ctx.createLinearGradient(x-r*.4,y-r,x+r*.4,y+r);
 const shades=active?['#ffefb3','#c28330','#664020','#e6ad54','#fff2bc']:['#e3c79a','#8d6846','#36261d','#9e7855','#ceb287'];
 shades.forEach((color,i)=>bevel.addColorStop(i/4,color));
 ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=bevel;ctx.fill();
 ctx.beginPath();ctx.arc(x,y,r*.93,0,2*Math.PI);ctx.fillStyle='#141416';ctx.fill();
 ctx.strokeStyle='#422e20';ctx.lineWidth=Math.max(1,r*.055);ctx.stroke();
 ctx.beginPath();ctx.arc(x,y,r*.79,0,2*Math.PI);ctx.strokeStyle=tone;ctx.lineWidth=Math.max(1,r*.045);ctx.stroke();
}
const point=(x,y)=>[((x-cx)*scale+w/2),((y-cy)*scale+h/2)];
const key=(a,b)=>a<b?a+':'+b:b+':'+a;
function draw(){
 if(!data||!w||!h)return;
 ctx.setTransform(ratio,0,0,ratio,0,0);
 // The contrast and optional art sit in CSS; clear old pixels before painting the graph.
 ctx.clearRect(0,0,w,h);
 const visible=new Set(fitIDs()),zoomRatio=scale/fitScale,planned=allocatedNodes();
 function drawEdge(e){
  const [a,b,ox,oy,r,start,span]=e;const p=data.nodes[a],q=data.nodes[b];if(!visible.has(a)||!visible.has(b))return;
  const [x,y]=point(p[0],p[1]),[u,v]=point(q[0],q[1]);if(Math.max(x,u)<-40||Math.min(x,u)>w+40||Math.max(y,v)<-40||Math.min(y,v)>h+40)return;
  ctx.beginPath();
  if(r){const [j,k]=point(ox,oy);ctx.arc(j,k,r*scale,start,start+span,span<0);}
  else{ctx.moveTo(x,y);ctx.lineTo(u,v);}
  ctx.stroke();
 }
 ctx.strokeStyle=zoomRatio<1.35?'#98785787':'#b58c60c9';ctx.lineWidth=zoomRatio<1.35?.58:Math.max(.8,scale*2.8);
 for(const e of edges)drawEdge(e);
 drawJewelRadius();
 if(planned.size){
  const planEdgeKeys=new Set(planner.edges(planState).map(([a,b])=>key(String(a),String(b))));
  ctx.strokeStyle='#ffd572';ctx.lineWidth=Math.max(2.45,scale*6);
  for(const e of edges)if(planEdgeKeys.has(key(e[0],e[1])))drawEdge(e);
 }
 if(routePreview){
  const walk=[routePreview.anchor,...routePreview.steps], routeEdges=new Set(walk.slice(1).map((id,i)=>key(walk[i],id)));
  ctx.save();ctx.setLineDash([6,4]);ctx.strokeStyle='#e4b7ff';ctx.lineWidth=2.5;
  for(const e of edges)if(routeEdges.has(key(e[0],e[1])))drawEdge(e);
  ctx.restore();
 }
 const labels=[],obstacles=[];
 const spriteReady=atlas?.complete&&atlas.naturalWidth;
 // The export includes coincident mastery markers and Ascendancy alternatives.
 // Use stable drawing layers without changing pick order or ambiguity checks.
 const layers=[[],[],[],[]];
 for(const id of visible){
  const n=data.nodes[id];
  const layer=id===node?3:planned.has(id)?2:n[4]==='special'&&!n[6]?0:1;
  layers[layer].push(id);
 }
 for(const layer of layers)for(const id of layer){
  const [x,y,baseName,,cat,,baseSprite,rank,start]=data.nodes[id];let [a,b]=point(x,y);
  const selected=id===node,rad=nodeRadius(data.nodes[id],selected,zoomRatio),margin=rad+6;
  if(a<-margin||a>w+margin||b<-margin||b>h+margin)continue;
  const effect=planEffect(id),name=(effect||start||namedAscendancyStart(id))?nameOf(id):baseName,sprite=effect?(effect.supported?effect.sprite:null):baseSprite;
  if(!name&&id!==node)continue;
  const keystone=Boolean(rank&1),notable=Boolean(rank&2),major=keystone||notable||rank&4||start;
  const attribute=planAttribute(id),tone=attributeColors[attribute]||colors[cat]||'#697789';
  const framed=rad>=9,active=planned.has(id);
  if(framed)metalFrame(a,b,rad,active||selected,attribute?tone:active?'#ffdb86':tone);
  else{
   ctx.beginPath();ctx.arc(a,b,rad,0,2*Math.PI);
   ctx.fillStyle=selected?'#202436':major?'#101822':tone;
   ctx.globalAlpha=major||selected?1:.72;ctx.fill();ctx.globalAlpha=1;
   if(major||selected){ctx.lineWidth=selected?1.7:keystone?1.05:.8;ctx.strokeStyle=selected?'#f3d58d':tone;ctx.stroke();}
  }
  const showSprite=!attribute&&spriteReady&&sprite&&(selected||keystone&&zoomRatio>1.28||notable&&zoomRatio>1.56||zoomRatio>2.65);
  if(showSprite){
   const [sx,sy,sw,sh]=sprite,inside=framed?rad*.74:rad-(selected?1.5:.65);
   ctx.save();ctx.beginPath();ctx.arc(a,b,inside,0,2*Math.PI);ctx.clip();
   ctx.globalAlpha=selected||framed?1:.72;ctx.filter=selected||framed?'none':'saturate(.55) brightness(.84)';
   const edge=Math.min(sw,sh), cropX=sx+(sw-edge)/2, cropY=sy+(sh-edge)/2;
   ctx.drawImage(atlas,cropX,cropY,edge,edge,a-inside,b-inside,inside*2,inside*2);
   ctx.restore();
  }
  if(framed&&!showSprite&&!attribute){
   // A category medallion for nodes with no illustration or a missing atlas.
   const shade=ctx.createRadialGradient(a,b-rad*.22,0,a,b,rad*.76);
   shade.addColorStop(0,tone);shade.addColorStop(1,'#1b1921');
   ctx.beginPath();ctx.arc(a,b,rad*.74,0,2*Math.PI);ctx.fillStyle=shade;ctx.fill();
  }
  if(framed)obstacles.push([a,b,rad+5]);
  if(active){
   const ringRadius=Math.max(5.2,rad+2.5);ctx.beginPath();ctx.arc(a,b,ringRadius,0,2*Math.PI);ctx.strokeStyle=attributeColors[attribute]||'#ffcf68';ctx.lineWidth=2;ctx.stroke();
   if(attribute){ctx.beginPath();ctx.arc(a,b,framed?rad*.73:Math.max(2,rad-2),0,2*Math.PI);ctx.fillStyle=tone;ctx.fill();}
  }
  if(selected&&(framed||!active)){
   ctx.beginPath();ctx.arc(a,b,rad+(framed?5:3),0,2*Math.PI);ctx.strokeStyle=framed?'#fff4d6':'#d2a65377';ctx.lineWidth=framed?1.5:1;ctx.stroke();
  }
  if((selected||start)&&scale>=.012&&name&&!internalStart(id))labels.push([name,a,b,selected,rad]);
 }
 for(const [name,a,b,selected,rad] of labels.sort((x,y)=>Number(x[3])-Number(y[3]))){
  ctx.font=selected?'bold 14px system-ui':'10px system-ui';ctx.textAlign='center';ctx.lineWidth=3;
  const half=Math.min(w/2,ctx.measureText(name).width/2+5);
  const x=Math.max(half,Math.min(w-half,a)),above=b-rad-12,below=b+rad+24;
  const blocked=y=>obstacles.some(([u,v,r])=>Math.abs(x-u)<half+r&&Math.abs(y-5-v)<r+8);
  const y=above<16||below<h-4&&blocked(above)&&!blocked(below)?below:above;
  ctx.strokeStyle='#090d15';ctx.strokeText(name,x,y,w-8);ctx.fillStyle=selected?'#ffdfa0':'#bbc6d7';ctx.fillText(name,x,y,w-8);
 }
 $('zoom-level').textContent=(scale/fitScale).toFixed(2)+'× fit';
}
function internalStart(id){const n=data.nodes[id];return n[8]&&/^(MARAUDER|TEMPLAR|SIX)$/.test(n[2]);}
function planEffect(id){return planVisible&&planState?planner.effect(planState,id):null;}
function namedAscendancyStart(id){
 const n=data.nodes[id];
 return n[4]==='ascendancy'&&(n[7]&4)&&n[5]?n[5]+' starting point':null;
}
function nameOf(id){const effect=planEffect(id);return (planVisible&&planState&&planner.rootName(planState,id))||namedAscendancyStart(id)||(effect?(effect.supported?effect.name:effect.pending?'Class passive · Effect not listed':'Class passive · Allocation unavailable'):(internalStart(id)?'Starting-area connector':data.nodes[id][2]||'Tree connector'));}
const pendingPassiveText='Spend one point here. The effect for this class is not listed in the planner.';
const masteryText='Mastery marker · No selectable effect in this preview.';
const isMastery=id=>Boolean(planner?.isMastery(id));
function planAttribute(id){return planVisible&&planState?planState.attributes[id]:null;}
function statsOf(id){const att=planAttribute(id);if(att)return ['+5 to '+planner.attributeNames[att]];const effect=planEffect(id);return effect?(effect.supported?effect.stats:[]):data.nodes[id][3];}
const OFFICIAL_PREVIEW_OPTIONS={"60287":["AscendancyMercenary3Notable2",[[32952,["+2 to Level of all Skills with a [Strength] requirement"],false],[63259,["+2 to Level of all Skills with a [Dexterity] requirement"],false],[37397,["+2 to Level of all Skills with an [Intelligence] requirement"],false]]],"36189":["AscendancyDuelist2Notable6",[[20710,["Grants Skill: <underline>{Maraketh Standard}"],true],[21650,["Grants Skill: <underline>{Karui Standard}"],true],[44073,["Grants Skill: <underline>{Vaal Standard}"],true],[55212,["Grants Skill: <underline>{Ezomyte Standard}"],true],[4106,["Grants Skill: <underline>{Kalguuran Standard}"],true]]],"18158":["AscendancyWitch1Notable8",[[60556,["Grants Skill: <underline>{Covenant of Beidat}"],true],[14424,["Grants Skill: <underline>{Covenant of Ghorr}"],true],[10155,["Grants Skill: <underline>{Covenant of K'Tash}"],true]]],"57008":["AscendancyDuelist1Style3Choice2Notable3",[[60964,["Prevent 0.5% of Life Loss from [Hit|Hits] per [Rage], up to a maximum of 50%, then lose\nthat much Life over 4 seconds","30% less effects of [Rage]"],false],[14514,["[LifeLeech|Life Leech] can [Overflow|Overflow] maximum Life","80% less amount of [LifeLeech|Life Leeched] while on Full Life"],false],[25284,["[Deflect] [Hit|Hits] you take if you haven't [Deflect|Deflected] [Recently]","[Deflect|Deflecting] grants a Frenzy [Charges|Charge] if you haven't [Deflect|Deflected] [Recently]"],false]]],"42151":["AscendancyShadow2Notable4",[[15108,["Grants Item: <underline>{Maligaro's Perfection}"],true],[42117,["Grants Skill: <underline>{Izaro's Prototype}"],true],[54955,["Grants Skill: <underline>{Cadigan's Masterwork}"],true]]],"42416":["AscendancyRanger1Notable2_Choice",[[59542,["[Projectile|Projectiles] deal 0% more [Hit] damage to targets in the first 3.5 metres of their movement, scaling up with distance travelled to reach 20% after 7 metres"],false],[41875,["[Projectile|Projectiles] deal 20% more [Hit] damage to targets in the first 3.5 metres of their movement, scaling down with distance travelled to reach 0% after 7 metres"],false]]],"57141":["AscendancyRanger3Notable7_Choice",[[38004,["Grants Skill: <underline>{Explosive Concoction}"],true],[18940,["Grants Skill: <underline>{Shattering Concoction}"],true],[56618,["Grants Skill: <underline>{Fulminating Concoction}"],true],[58379,["Grants Skill: <underline>{Acidic Concoction}"],true],[9710,["Grants Skill: <underline>{Bleeding Concoction}"],true]]],"16433":["AscendancyRanger3Notable8_Choice_",[[12795,["Can Allocate Passive Skills from the Sorceress's starting point","Grants 4 Passive Skill Points"],false],[57253,["Can Allocate Passive Skills from the Warrior's starting point","Grants 4 Passive Skill Points"],false]]],"3781":["AscendancyMonk3Notable2",[[63530,["[Chaos] Damage from [Hit|Hits] also [Contributes|Contributes] to [Flammability] and [Ignite] [BuffMagnitude|Magnitudes]"],false],[48096,["[Chaos] Damage from [Hit|Hits] also [Contributes|Contributes] to [Freeze] Buildup"],false],[53592,["[Chaos] Damage from [Hit|Hits] also [Contributes|Contributes] to [Shock] Chance"],false],[42427,["Grants [UnravellingBuff|Unravelling]"],false]]]};
function appendOfficialPreviewOptions(parent,id,make,clean){
 const options=OFFICIAL_PREVIEW_OPTIONS[id]?.[1];if(!options)return false;
 const box=make('details');box.dataset.previewOptionCount=options.length;
 box.append(make('summary','View '+options.length+' choices · GGG 1.0.1 tree export'));
 const list=make('ol');
 for(const [id,lines,grant] of options){
  const item=make('li');item.dataset.previewOptionId=id;const effects=make('ul');
  for(const line of lines)effects.append(make('li',clean(line).replace(/\s+/g,' ')));
  item.append(effects);
  if(grant)item.append(make('p','Full item or skill details are not shown in this preview.'));
  list.append(item);
 }
 box.append(list);parent.append(box);return true;
}
let shownMapY=null;
function centerMapInPage(){
 canvas.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
 shownMapY=scrollY;
}
function revealMapCanvas(){
 canvas.focus({preventScroll:true});
 centerMapInPage();
}
function revealSelectedPassive(){
 if(!inView(node))return;
 [cx,cy]=data.nodes[node];hideMapHover();paint();revealMapCanvas();
 if(matchMedia('(pointer:coarse) and (max-width:360px) and (max-height:600px) and (orientation:portrait)').matches&&$('app').classList.contains('tree-focus')){
  const buttons=[...$('planner-map-attribute').querySelectorAll('button:enabled')];
  if(buttons.length){
   const bottom=Math.max(...buttons.map(button=>button.getBoundingClientRect().bottom));
   const over=Math.ceil(bottom+4-innerHeight);
   if(over>0&&canvas.getBoundingClientRect().top>=over){scrollBy({top:over,behavior:'instant'});shownMapY=scrollY;}
  }
 }
}
let checkedPassiveTextReturn=false;
function rememberPassiveTextReturn(event){
 if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||!planVisible||!planState||!inView(node))return;
 const build=planner.shareBuild(planState);
 if(!build.ok)return;
 const picked=$('planner-summary').querySelector('[data-key="picked"]');
 try{history.replaceState({...history.state,kocPassiveTextReturn:{id:node,mode,pickedOpen:Boolean(picked?.open),fragment:build.fragment}},'');}catch{}
}
function restorePassiveTextReturn(){
 if(checkedPassiveTextReturn)return;
 checkedPassiveTextReturn=true;
 if(performance.getEntriesByType('navigation')[0]?.type!=='back_forward'||!planState)return;
 const saved=history.state?.kocPassiveTextReturn;
 if(!saved||typeof saved.id!=='string'||!Object.hasOwn(data.nodes,saved.id)||!['core','whole'].includes(saved.mode))return;
 const row=data.nodes[saved.id],build=planner.shareBuild(planState);
 if(!build.ok||build.fragment!==saved.fragment||
    (saved.mode==='core'&&(row[5]||row[4]==='ascendancy')))return;
 if(mode!==saved.mode){mode=saved.mode;clearSearchComparison();$('view').value=mode;fit();}
 const picked=$('planner-summary').querySelector('[data-key="picked"]');
 if(picked)picked.open=saved.pickedOpen===true;
 show(saved.id,{center:true,focus:true});
}
const nearAttributeViewport=matchMedia('(max-width:670px), (pointer:coarse) and (orientation:landscape) and (max-height:480px) and (max-width:950px)');
function placeAttributeChooser(chooser=$('planner-attribute-chooser')){
 if(!chooser)return;
 const near=nearAttributeViewport.matches,target=$('planner-'+(near?'map-attribute':'detail-attribute'));
 if(chooser.parentElement===target)return;
 const active=chooser.contains(document.activeElement)?document.activeElement:null;
 if(active&&!near)$('planner-passive-details').open=true;
 target.append(chooser);
 $('planner-attribute-help').textContent=(near?'Tap':'Choose an Attribute here, or tap')+' the node to cycle. A removable node clears after blue and restarts at Strength if you keep cycling it. Other new Attribute nodes use your last choice.';
 active?.focus({preventScroll:true});
}
function placeBuildControls({mediaChange=false}={}){
 const copy=$('planner-copy-build'),undo=$('planner-undo-route');
 const fallback=$('planner-build-fallback'),status=$('planner-build-status');
 const active=document.activeElement;
 const priorParent=undo.parentElement;
 const owned=mediaChange&&active===undo&&undo.isConnected&&!undo.hidden&&!undo.disabled;
 if(nearAttributeViewport.matches){
  $('planner-map-sharing').append(copy,fallback,undo);
  $('planner-map-feedback').after(status);
 }else{
  $('planner-focus-stats').after(status,fallback,copy,undo);
 }
 placeEditSlot();
 if(active===copy||active===undo||fallback.contains(active))active.focus({preventScroll:true});
 // Only the already-owned reversal crosses the responsive breakpoint.
 // Keep previously visible controls and ordinary slot moves scroll-neutral.
 if(owned&&undo.parentElement!==priorParent&&undo.isConnected&&!undo.hidden&&!undo.disabled&&
    document.activeElement===undo&&undo.getClientRects().length){
  const r=undo.getBoundingClientRect();
  if(r.width>0&&r.height>0&&(r.top<0||r.left<0||r.bottom>innerHeight||r.right>innerWidth))
   undo.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
 }
}
function placeEditSlot(){
 if(!nearAttributeViewport.matches)return;
 const undo=$('planner-undo-route'),rail=$('planner-map-route'),preview=$('planner-map-preview'),sharing=$('planner-map-sharing');
 const near=!undo.hidden&&!rail.hidden&&!preview.hidden;
 const target=near?rail:sharing;
 if(undo.parentElement===target)return;
 const focused=document.activeElement===undo;
 if(near)$('planner-map-route-status').before(undo);else sharing.append(undo);
 if(focused&&!undo.hidden&&undo.getClientRects().length)undo.focus({preventScroll:true});
}
nearAttributeViewport.addEventListener('change',()=>{
 placeAttributeChooser();placeBuildControls({mediaChange:true});
});
placeBuildControls();
let resumeAttribute=null;
function attributeStart(id){
 return resumeAttribute?.id===id&&resumeAttribute.state===planState?'s':planState.lastAttribute;
}
// Explain a shared playable start only from the already validated graph.
function sharedClassStartName(raw,graph,id,chosenClassId){
 if(raw?.nodes?.[id]?.kind!=='class-start')return null;
 const rows=Object.entries(graph?.classes||{}).filter(([key,entry])=>{
  const c=raw.classes?.[key];
  return entry.root===id&&c?.startId===id&&c.previewStatus==='normal'&&typeof c.name==='string'&&c.name.length>0;
 });
 if(rows.length!==2)return null;
 const names=rows.map(([key])=>[key,raw.classes[key].name]);
 if(names[0][1]===names[1][1])return null;
 names.sort((a,b)=>Number(b[0]===chosenClassId)-Number(a[0]===chosenClassId)||a[1].localeCompare(b[1]));
 return names.map(x=>x[1]).join(' & ')+' shared starting point';
}
function show(id,{center=false,focus=false,keyboardAction=false}={}){
 if(id!==node){resumeAttribute=null;if(editReceipt){editReceipt.beforeResume=null;editReceipt.afterResume=null;}}
 if(center||focus||id!==node)$("planner-passive-details").open=true;
 if(!data.nodes[id])return;
 hideMapHover();
 if(routePreview?.target!==id)clearRoute();
 if(node!==id)jewelRadiusIndex=-1;
 node=id;
 const n=data.nodes[id], target=$('node');
 const inspectStart=!planVisible&&planner?.sharedClassStartName(id,planState?.classId);
 const heading=el('h2',inspectStart||nameOf(id));heading.tabIndex=-1;
 const context=n[5]||({standard:'Passive tree',ascendancy:'Ascendancy',special:'Special record'})[n[4]];
 const showMap=el('button','Show on map');showMap.type='button';showMap.id='planner-show-selected-map';
 showMap.setAttribute('aria-controls','map');showMap.onclick=revealSelectedPassive;
 $('planner-map-attribute').querySelector('#planner-attribute-chooser')?.remove();
 target.replaceChildren(heading,showMap,el('p',context+' · GGG 1.0.1 tree export · Node '+id));
 const effect=planEffect(id),stats=statsOf(id);
 if(isMastery(id))target.append(el('p',masteryText));
 if(!effect&&planVisible&&planState&&planner.attribute(id)){
  const attr=planAttribute(id), choice=el('p',attr?'Selected: '+planner.attributeNames[attr]:'Unallocated · next pick: '+planner.attributeNames[attributeStart(id)]);
  choice.className='planner-attribute-choice';choice.dataset.attribute=attr||'';
  const choices=el('div');choices.className='planner-toolbar';choices.setAttribute('role','group');choices.setAttribute('aria-label','Choose Attribute');
  for(const key of ['s','d','i']){
   const button=el('button',planner.attributeNames[key]);button.type='button';button.dataset.attributePick=key;
   button.setAttribute('aria-pressed',String(attr===key));
   button.onclick=()=>{if(planAttribute(node)!==key)plannerAction('attribute',{choice:key});};choices.append(button);
  }
  const detail=el('div');detail.id='planner-detail-attribute';
  const chooser=el('div');chooser.id='planner-attribute-chooser';chooser.append(choice,choices);
  const help=el('p');help.id='planner-attribute-help';target.append(detail,help);
  placeAttributeChooser(chooser);
 }
 if(effect)target.append(el('p',effect.supported?'Class-specific effect at this position.':effect.pending?pendingPassiveText:'The preview does not give enough information to spend a point here.'));
 const list=el('ul');stats.flatMap(s=>clean(s).split(/\r?\n/)).filter(Boolean).forEach(s=>list.append(el('li',s)));if(stats.length)target.append(list);else if(!effect&&!isMastery(id)&&!Object.hasOwn(OFFICIAL_PREVIEW_OPTIONS,id))target.append(el('p','No stats are listed for this passive.'));
 if(!effect)appendOfficialPreviewOptions(target,id,el,clean);
 const requirements=planner?.previewUnlockRecords(id);
 if(requirements?.length){
  const group=el('section');group.id='planner-unlock-records';
  group.append(el('h3','Unlock requirements in the GGG preview'));
  const list=el('ul');for(const line of requirements)list.append(el('li',line));
  group.append(list,el('p','Listed by GGG’s export. The planner does not evaluate these requirements.'));
  target.append(group);
 }
 addJewelRadiusControl(target,id);
 const connected=(lookup.get(id)||[]).filter(x=>data.nodes[x][2]);
 if(connected.length){target.append(el('h3','Connected nodes'));connected.forEach(next=>{const b=el('button',nameOf(next));b.className='item';b.onclick=()=>show(next,{center:true,focus:true});target.append(b)});}
 if(!effect){const textLink=el('a','See this passive in the 1.0.1 text viewer');textLink.href='../#passive-node-101='+encodeURIComponent(id);textLink.title='1.0.1 text export';textLink.onclick=rememberPassiveTextReturn;target.append(textLink);}
 if(center){if(n[4]==='ascendancy'||Math.abs(n[0])>12900||Math.abs(n[1])>12900){if(mode!=='whole'){mode='whole';clearSearchComparison();}$('view').value=mode;}cx=n[0];cy=n[1];scale=Math.max(scale,.037);}
 updatePlannerActions();
 if(focus)heading.focus({preventScroll:keyboardAction&&(matchMedia('(max-width:840px)').matches||$('planner-preview-route').hidden)});
 paint();
}
let resultPage=0,lastSearch='',lastSearchScope='all';
let compareEpoch=0,comparisonState=null;
function canCompareSearch(){
 return !!(planVisible&&planState&&planner&&$('query').value.trim().toLowerCase()===lastSearch&&lastSearch);
}
function clearSearchComparison(){
 compareEpoch++;
 const root=$('results'),button=root.querySelector('#planner-compare-routes'),status=root.querySelector('#planner-compare-status');
 if(button)button.hidden=!canCompareSearch();
 if(status){status.textContent='';status.hidden=true;}
 for(const cue of root.querySelectorAll('[data-route-comparison]')){cue.textContent='';cue.hidden=true;}
}
window.addEventListener('pagehide',clearSearchComparison);
function refreshSearchEligibility(){
 for(const row of $('results').querySelectorAll('[data-node-id]')){
  const cue=row.querySelector('[data-route-eligibility]');
  if(!cue)continue;
  const foreign=!!(planVisible&&planState&&planner&&!planner.inSearchScope(planState,row.dataset.nodeId));
  cue.textContent=foreign?'Different Ascendancy':'';
  cue.hidden=!foreign;
 }
}
function compareRouteLabel(state,id){
 if(!planner.inSearchScope(state,id))return 'Different Ascendancy';
 if(isMastery(id))return 'Reference only';
 if(data.nodes[id][8]||planner.isStart(id))return 'Starting point · no route';
 const x=planner.inspect(state,id);
 if(x.allocated)return 'Already in your plan';
 if(!x.allocate.ok&&x.allocate.code!=='disconnected')return explainReject(x.allocate);
 const result=planner.previewRoute(state,id);
 if(!result.ok)return explainReject(result);
 return result.cost+' '+(result.pool==='ascendancy'?'Ascendancy':'passive')+' '+(result.cost===1?'point':'points')+
  ([result.anchor,...result.steps].every(inView)?'':' · Full tree needed');
}
async function compareSearchRoutes(button,status){
 if(!canCompareSearch()||!button.isConnected)return;
 const root=$('results'),state=planState,view=mode,epoch=++compareEpoch;
 const rows=[...root.querySelectorAll('[data-node-id]')];
 if(!rows.length||rows.length>10)return;
 const owns=()=>epoch===compareEpoch&&state===planState&&view===mode&&canCompareSearch()&&button.isConnected&&rows.every(r=>r.parentElement===root);
 status.hidden=false;status.textContent='Comparing this page…';
 const labels=[];
 for(const row of rows){
  // At most one result per task; no path search until the user asks.
  await new Promise(resolve=>setTimeout(resolve,0));
  if(!owns())return;
  try{labels.push(compareRouteLabel(state,row.dataset.nodeId));}
  catch{labels.push('Route preview unavailable');}
 }
 if(!owns())return;
 rows.forEach((row,i)=>{
  const cue=row.querySelector('[data-route-comparison]');
  // The independent foreign-tree cue already gives the exact reason.
  cue.textContent=row.querySelector('[data-route-eligibility]').hidden?labels[i]:'';
  cue.hidden=!cue.textContent;
 });
 status.textContent='Compared this page. No points spent.';
}
function syncPlannerSearchScope(){
 const select=$('planner-search-scope'),active=!!(planVisible&&planState&&planner);
 $('planner-search-in').hidden=!active;select.disabled=!active;
 if(!active){select.value='all';return 'all';}
 const asc=planner.searchAscendancyName(planState);
 const label=asc?'Main tree + '+asc:'Main tree';
 if(select.options[1].text!==label)select.options[1].text=label;
 return select.value==='mine'?'mine:'+planState.classId+':'+(planState.ascendancyId||''):'all';
}
// Describe the verified map, not a spendable path or class-specific effect.
function mapLandmark(id){
 const origin=data.nodes[id];
 if(!origin||!(origin[4]==='standard'&&!origin[5]||origin[4]==='ascendancy'&&origin[5]))return '';
 const sameDomain=n=>n&&n[4]===origin[4]&&n[5]===origin[5];
 const seen=new Set([id]),levels=[[],[]];
 for(const next of lookup.get(id)||[]){if(seen.has(next)||!sameDomain(data.nodes[next]))continue;seen.add(next);levels[0].push(next);}
 for(const next of levels[0])for(const other of lookup.get(next)||[]){if(seen.has(other)||!sameDomain(data.nodes[other]))continue;seen.add(other);levels[1].push(other);}
 const valid=n=>n[2]&&n[2]!==origin[2]&&!n[8]&&!(n[7]&4);
 const tiers=[n=>Boolean(n[7]&3),n=>n[2]!=='Attribute',n=>n[2]==='Attribute'];
 for(const tier of tiers)for(const [depth,neighbors] of levels.entries()){
  const names=[...new Set(neighbors.map(next=>data.nodes[next]).filter(n=>valid(n)&&tier(n)).map(n=>n[2]))].sort();
  if(!names.length)continue;
  return (depth===0?'Map neighbor: ':'2 map links: ')+names.slice(0,2).join(', ')+(names.length>2?' +'+(names.length-2)+' more':'');
 }
 return '';
}
function search({page,focus=false,query=$('query').value}={}){
 const str=query.trim().toLowerCase(),root=$('results'),status=$('planner-search-status');
 clearSearchComparison();
 status.textContent='';
 const scope=syncPlannerSearchScope(),scoped=scope!=='all';
 if(str!==lastSearch||scope!==lastSearchScope){resultPage=0;lastSearch=str;lastSearchScope=scope;}
 if(page!==undefined)resultPage=page;
 root.replaceChildren();
 const heading=el('h3','');heading.tabIndex=-1;root.append(heading);
 if(!str){
  heading.textContent='Type a name or effect to find a node.';
  if(focus)status.textContent=heading.textContent;
  return;
 }
 const terms=str.split(/\s+/);
 const items=ids.filter(id=>{if(scoped&&!planner.inSearchScope(planState,id))return false;const n=data.nodes[id];return id===str||(n[2]||namedAscendancyStart(id))&&terms.every(t=>[nameOf(id),n[5],namedAscendancyStart(id)?n[2]:'',...statsOf(id).map(clean)].join(' ').toLowerCase().includes(t));}).sort((a,b)=>Number(nameOf(b).toLowerCase()===str)-Number(nameOf(a).toLowerCase()===str)||nameOf(a).localeCompare(nameOf(b))||Number(a)-Number(b));
 const size=10,pages=Math.ceil(items.length/size);resultPage=Math.min(Math.max(resultPage,0),Math.max(0,pages-1));
 const start=resultPage*size,end=Math.min(start+size,items.length);
 if(!items.length){
  heading.textContent='No matching passives';
  status.textContent=scoped?'No matching passives in this search scope. Choose All trees to look elsewhere.':'No matching passives. Try another name or effect.';
  return;
 }
 heading.textContent='Matches: '+items.length+' · Showing '+(start+1)+'–'+end;
 items.slice(start,end).forEach(id=>{
  const n=data.nodes[id],b=el('button',nameOf(id));
  const region=n[5]||'Main tree',effect=statsOf(id).map(clean).join(' · ');
  const landmark=mapLandmark(id);
  b.className='item';b.dataset.nodeId=id;b.append(el('small',region+(landmark?' · '+landmark:'')),el('small',effect||'No stat text in this export'));
  const eligibility=el('small',''),comparison=el('small','');
  eligibility.dataset.routeEligibility='';comparison.dataset.routeComparison='';
  eligibility.hidden=comparison.hidden=true;b.append(eligibility,comparison);
  b.onclick=event=>{show(id,{center:true,focus:true,keyboardAction:event.detail===0});revealKeyboardAction(event);};root.append(b);
 });
 if(pages>1){
  const nav=el('nav','');nav.setAttribute('aria-label','Search result pages');
  for(const [label,target] of [['Previous results',resultPage-1],['Next results',resultPage+1]]){
   const btn=el('button',label);btn.type='button';btn.disabled=target<0||target>=pages;
   btn.onclick=()=>search({page:target,focus:true,query:str});nav.append(btn);
  }root.append(nav);
 }
 if(planVisible&&planState&&planner){
  const compare=el('button','Compare route costs');compare.type='button';compare.id='planner-compare-routes';compare.setAttribute('aria-controls','planner-compare-status');
  const note=el('small','');note.id='planner-compare-status';note.setAttribute('role','status');note.hidden=true;
  compare.hidden=!canCompareSearch();compare.onclick=()=>void compareSearchRoutes(compare,note);
  root.append(compare,note);refreshSearchEligibility();
 }
 if(focus)heading.focus();
}
// A current text record can open its exact map node without loading a saved plan.
function passiveInspectionId(address,base){
 const url=new URL(address);
 if(url.origin!==base.origin||url.pathname!==base.pathname||url.hash)return null;
 return /^\?inspect=([1-9][0-9]{0,4})$/.exec(url.search)?.[1]||null;
}
function watchPassiveInspection(address,base){
 const id=passiveInspectionId(address,base);if(!id)return null;
 const controller=new AbortController(),{signal}=controller;
 let route=true,focus=[document.body,document.documentElement,$('load')].includes(document.activeElement);
 const relinquish=event=>{if(event.isTrusted&&(event.type!=='focusin'||![document.body,document.documentElement,$('load')].includes(event.target)))focus=false;};
 const departed=()=>{route=false;};
 for(const type of ['pointerdown','keydown','touchstart','wheel','input','focusin'])
  document.addEventListener(type,relinquish,{capture:true,passive:true,signal});
 window.addEventListener('pagehide',relinquish,{signal});
 for(const type of ['hashchange','popstate'])window.addEventListener(type,departed,{signal});
 const ownsRoute=()=>route&&location.href===address;
 return {id,ownsRoute,ownsFocus:()=>ownsRoute()&&focus&&[document.body,document.documentElement,$('load')].includes(document.activeElement),
  stop:()=>controller.abort()};
}
let openingMap=false;
async function open({focus=false}={}){
 if(openingMap||data)return;
 openingMap=true;
 const initiatedFromRetry=focus&&document.activeElement===$('load');
 const inspect=watchPassiveInspection(location.href,new URL('./',import.meta.url));
 $('load').disabled=true;toggleStatus('Loading the 1.0.1 passive map…');
 try{
  const f=new URL(treeFile,import.meta.url),res=await fetch(f);if(!res.ok)throw Error('download');
  const bytes=await res.arrayBuffer(),digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  if(!f.pathname.endsWith('.'+digest+'.json'))throw Error('digest');
  data=JSON.parse(new TextDecoder().decode(bytes));if(data.commit!==source||Object.keys(data.nodes).length!==5629)throw Error('source');
  ids=Object.keys(data.nodes);
  // GGG includes layout tethers between distant domains, not spendable paths.
  edges=data.edges.filter(([a,b])=>(data.nodes[a][4]==='ascendancy')===(data.nodes[b][4]==='ascendancy'));
  lookup=new Map();
  for(const [a,b] of edges){for(const [x,y] of [[a,b],[b,a]]){if(!lookup.has(x))lookup.set(x,[]);lookup.get(x).push(y);}}
  atlas=new Image();atlas.onload=paint;atlas.src=new URL('../assets/passive-icons-normal.776d36e936e8b4fc2583b6a35376d24aeed3abc2dcc8b2c0dd7321b1d00d0e06.webp',import.meta.url);
  const moveFocus=initiatedFromRetry&&[document.body,$('load')].includes(document.activeElement);
  $('app').hidden=false;$('load').hidden=true;toggleStatus('');resize();fit();
  if(inspect?.ownsRoute()&&Object.hasOwn(data.nodes,inspect.id)){
   syncPlanner();
   const enable=$('enable-planner');enable.textContent='Enable planner';enable.hidden=false;
   plannerText('Inspect only. Enable the planner to work on a plan.');
   const reveal=inspect.ownsFocus();inspect.stop();
   show(inspect.id,{center:true,focus:reveal});
   return;
  }
  if(moveFocus)$('query').focus({preventScroll:true});
  // A slow planner bundle must not take over an already usable map or query.
  // Install before yielding; even a quickly focused query can precede the import.
  const autoChoice=automaticClassChoice();
  setTimeout(()=>void enablePlanner({autoChoice}).finally(autoChoice.finish),0);
 }catch{
  data=null;
  toggleStatus('The 1.0.1 map didn’t load. Retry or see the official export under About this map and sources.');
  $('load').hidden=false;$('load').disabled=false;
 }finally{inspect?.stop();openingMap=false;}
}
// Extra late desktop feedback placement is canceled by the next trusted input.
let plannerRevealIntent=0,pendingPlannerLateReveal=null;
for(const type of ['keydown','pointerdown','touchstart','wheel','input']){
 document.addEventListener(type,event=>{
  if(event.isTrusted)plannerRevealIntent++;
 },{capture:true,passive:true});
}
// A real mouse move hands ownership from a pending desktop keyboard reveal
// to the pointer before its next press. Layout-generated zero-motion events
// and touch gestures must not cancel keyboard placement.
document.addEventListener('pointermove',event=>{
 if(pendingPlannerLateReveal&&event.isTrusted&&event.pointerType==='mouse'&&(event.movementX||event.movementY)){
  plannerRevealIntent++;pendingPlannerLateReveal=null;
 }
},{capture:true,passive:true});
// Native focus scroll treats the sticky stats as transparent. Reveal only
// focused result/read controls actually covered by that card, after native placement.
function revealCoveredPlannerFocus(event){
 const target=event.target,summary=$('planner-summary');
 if(summary.hidden||getComputedStyle(summary).position!=='sticky')return;
 // Don't move a pointer target between press and release. The headings are
 // programmatically focused after activation; native Tab targets are focus-visible.
 if(!target.matches('h2,h3,:focus-visible'))return;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  if(document.activeElement!==target)return;
  const cover=summary.getBoundingClientRect(),box=target.getBoundingClientRect();
  if(box.top<cover.bottom&&box.bottom>cover.top&&box.left<cover.right&&box.right>cover.left){
   window.scrollBy({top:box.top-cover.bottom-8,behavior:'instant'});
  }
 }));
}
// Keep the single list beside the canvas on desktop, ahead of the long stats
// rail. On a narrow screen it keeps its original position and route workflow.
const stackedResults=matchMedia('(max-width:840px)');
const searchResults=$('results'),resultsRail=searchResults.parentElement;
function placeSearchResults(){
 const wide=!stackedResults.matches;
 if(searchResults===(wide?resultsRail.firstElementChild:resultsRail.lastElementChild))return;
 const focused=document.activeElement;
 const restore=searchResults.contains(focused);
 if(wide)resultsRail.prepend(searchResults);
 else resultsRail.append(searchResults);
 if(restore){
  focused.focus({preventScroll:true});
  focused.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
 }
}
stackedResults.addEventListener('change',placeSearchResults);
placeSearchResults();
for(const id of ['results','node'])$(id).addEventListener('focusin',revealCoveredPlannerFocus);

$('load').onclick=()=>void open({focus:true});$('search').onsubmit=e=>{e.preventDefault();search({page:0,focus:true});};
$('planner-search-scope').onchange=()=>search({page:0});
$('query').addEventListener('input',()=>{
 clearSearchComparison();
 $('planner-search-status').textContent='';
 if(lastSearch&&!$('query').value.trim())search();
});
$('view').onchange=e=>{mode=e.target.value;clearSearchComparison();clearRoute();fit();updatePlannerActions()};$('fit').onclick=fit;$('recenter').onclick=recenter;$('zoom-in').onclick=()=>zoom(1.36);$('zoom-out').onclick=()=>zoom(1/1.36);
let canvasResizeFrame=0;
new ResizeObserver(()=>{
 if(!data||canvasResizeFrame)return;
 // Avoid changing the observed canvas's backing size during observer delivery.
 canvasResizeFrame=requestAnimationFrame(()=>{canvasResizeFrame=0;if(data)resize();});
}).observe(canvas);
const focusToggle=$('planner-focus');
// Only Focus moves the existing mode actions; the ordinary plan controls
// retain their original order. Never replace a button or add a Tab stop.
function placeModeActions(){
 const go=$('planner-go-tree'),top=go.parentElement,choose=$('planner-choose'),inspect=$('planner-inspect'),enable=$('enable-planner');
 const focus=$('app').classList.contains('tree-focus'),status=$('planner-launch-status'),toolbar=focusToggle.parentElement;
 const moveBefore=(el,anchor)=>{
  if(el.nextElementSibling===anchor&&el.parentElement===anchor.parentElement)return;
  const owned=document.activeElement===el;
  anchor.before(el);
  if(owned&&!el.hidden&&el.isConnected)el.focus({preventScroll:true});
 };
 if(focus){
  moveBefore(enable,focusToggle);moveBefore(inspect,enable);
  if(planVisible&&!planState)moveBefore(choose,inspect);else moveBefore(choose,go);
  if(status.previousElementSibling!==toolbar)toolbar.after(status);
 }else{
  if(enable.parentElement!==top){const owned=document.activeElement===enable;top.append(enable);if(owned&&!enable.hidden&&enable.isConnected)enable.focus({preventScroll:true});}
  moveBefore(inspect,enable);moveBefore(choose,go);
  if(status.previousElementSibling!==top)top.after(status);
 }
}
let focusScroll=null;
// Explicit navigation ends keyboard inspection. Never clear on blur:
// pressing an action must not put the sticky summary over its click target.
function leaveKeyboardAction(){
 $('node').querySelector('h2[data-keyboard-action]')?.removeAttribute('data-keyboard-action');
}
function setTreeFocus(on){
 const app=$('app');
 if(on===app.classList.contains('tree-focus'))return;
 leaveKeyboardAction();
 hideMapHover();
 if(on)focusScroll=window.scrollY;
 app.classList.toggle('tree-focus',on);
 placeModeActions();
 focusToggle.setAttribute('aria-pressed',String(on));
 $('planner-focus-tools').hidden=!on;
 $('planner-focus-stats').hidden=!on;
 if(on)focusToggle.closest('.toolbar').scrollIntoView({block:'start',behavior:'instant'});
 else if(focusScroll!==null){window.scrollTo({top:focusScroll,behavior:'instant'});focusScroll=null;}
 focusToggle.focus({preventScroll:true});
 // Match the canvas and hit coordinates before the next input, including on exit.
 resize(draw);
}
focusToggle.onclick=()=>setTreeFocus(!($('app').classList.contains('tree-focus')));
$('planner-focus-tools').onclick=()=>{
 // Reveal the label as well as the field; native input focus can clip both.
 $('query').focus({preventScroll:true});
 $('search').scrollIntoView({block:'nearest',behavior:'instant'});
};
$('planner-focus-stats').onclick=()=>{
 leaveKeyboardAction();
 const region=$('planner-summary');
 const heading=region.hidden?null:region.querySelector('h2');
 if(!heading){
  $('planner-passive-details').querySelector('summary')?.focus();
  return;
 }
 heading.tabIndex=-1;
 heading.focus({preventScroll:true});
 const bounds=heading.getBoundingClientRect();
 if(bounds.top<8||bounds.bottom>(window.visualViewport?.height||innerHeight)-8)
  window.scrollBy({top:bounds.top-8,behavior:'instant'});
};
document.addEventListener('keydown',event=>{
 if(event.key!=='Escape'||event.defaultPrevented||event.isComposing||document.querySelector('dialog[open]')||!$('app').classList.contains('tree-focus'))return;
 if(event.target.matches('input,select,textarea,[contenteditable]'))return;
 event.preventDefault();setTreeFocus(false);
});

canvas.addEventListener('wheel',e=>{
 if(document.activeElement!==canvas||e.ctrlKey||e.metaKey)return;
 e.preventDefault();
 const unit=e.deltaMode===1?16:e.deltaMode===2?h:1;
 zoom(Math.exp(-e.deltaY*unit*.0013),e.offsetX,e.offsetY);
},{passive:false});
const pointers=new Map();let dragging=0,multiGesture=false,pinch=null;
function pinchPosition(){
 const [p,q]=pointers.values(),r=canvas.getBoundingClientRect();
 return {x:(p.x+q.x)/2-r.left,y:(p.y+q.y)/2-r.top,d:Math.hypot(p.x-q.x,p.y-q.y)};
}
function resetPinch(){
 pinch=null;
 if(pointers.size!==2)return;
 const {x,y,d}=pinchPosition();
 if(d>2)pinch={d,scale,worldX:cx+(x-w/2)/scale,worldY:cy+(y-h/2)/scale};
}
const passiveModeText=()=>{
 const active=Boolean(planVisible&&planState&&planContext&&planner.hasBudget(planState));
 $('planner-map-mode').hidden=!active;
 canvas.dataset.mode=active?'allocate':'inspect';
 const cue=$('planner-current-mode'),text=active?'Editing plan':'Inspect only';
 if(cue.textContent!==text)cue.textContent=text;
 return active;
};
function canvasPick(e){
 const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
 let best=null,dist=Infinity,nextDist=Infinity;
 for(const id of fitIDs()){
  const n=data.nodes[id];if(!n[2])continue;
  const [a,b]=point(n[0],n[1]),d=Math.hypot(x-a,y-b);
  if(d<dist){nextDist=dist;best=id;dist=d;}else if(d<nextDist)nextDist=d;
 }
 // Resolve the same frame that was painted. Keep the extra touch tolerance
 // and ambiguous-pair protections on dense overview dots.
 const separation=nextDist-dist,selected=best===node;
 const radius=best?nodeRadius(data.nodes[best],selected,scale/fitScale):0;
 const selectedRing=selected&&planVisible&&planState?.allocated.includes(best)&&dist<=radius+2.5;
 const precise=dist<=Math.max(6,radius)&&separation>=2;
 const clearTouch=e.pointerType==='touch'&&dist<=11&&separation>=4;
 return {id:dist<13||dist<=radius||selectedRing?best:null,radius,precise,
   planPrecise:precise||selectedRing&&separation>=2||clearTouch,overlap:separation<2};
}
const hoverBox=$('planner-node-hover');
let hoverFrame=0,hoverEvent=null,hoverNode=null,hoverWidth=0,hoverHeight=0;
function hideMapHover(){
 if(hoverFrame)cancelAnimationFrame(hoverFrame);
 hoverFrame=0;hoverEvent=null;hoverNode=null;hoverBox.hidden=true;
}
function showMapHover(){
 hoverFrame=0;
 const e=hoverEvent;
 if(!data||!e||pointers.size){hideMapHover();return;}
 const hit=canvasPick(e);
 if(!hit.id||!hit.precise){hideMapHover();return;}
 if(hit.id!==hoverNode){
  const name=el('strong',nameOf(hit.id));
  const stats=statsOf(hit.id).flatMap(t=>clean(t).split(/\r?\n/)).map(t=>t.trim()).filter(Boolean).slice(0,2);
  hoverBox.replaceChildren(name);
  for(const stat of stats)hoverBox.append(el('span',stat));
  hoverBox.append(el('small',isMastery(hit.id)?masteryText:planEffect(hit.id)?.pending?pendingPassiveText:'Click or use Search for full details.'));
  hoverNode=hit.id;hoverBox.hidden=false;
  hoverWidth=hoverBox.offsetWidth;hoverHeight=hoverBox.offsetHeight;
 }
 const w=hoverWidth,h=hoverHeight,gap=Math.max(16,hit.radius+8);
 let left=e.clientX+gap,top=e.clientY+18;
 if(left+w>window.innerWidth-8)left=e.clientX-w-gap;
 if(top+h>window.innerHeight-8)top=e.clientY-h-16;
 hoverBox.style.left=Math.max(8,Math.min(window.innerWidth-w-8,left))+'px';
 hoverBox.style.top=Math.max(8,Math.min(window.innerHeight-h-8,top))+'px';
}
canvas.addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse'||e.buttons||pointers.size){hideMapHover();return;}
 hoverEvent={clientX:e.clientX,clientY:e.clientY};
 if(!hoverFrame)hoverFrame=requestAnimationFrame(showMapHover);
});
canvas.addEventListener('pointerleave',hideMapHover);
canvas.addEventListener('pointercancel',hideMapHover);
window.addEventListener('scroll',hideMapHover,{capture:true,passive:true});
window.addEventListener('blur',hideMapHover);
canvas.addEventListener('pointerdown',e=>{
 hideMapHover();
 if(!data||![0,2].includes(e.button))return;
 canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
 if(!pointers.size){dragging=0;multiGesture=false;}
 else multiGesture=true;
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,hit:canvasPick(e),inspect:e.button!==0||e.shiftKey||e.ctrlKey||e.altKey||e.metaKey});
 resetPinch();
});
canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;const p=pointers.get(e.pointerId),{x,y}=p;
 const dx=e.clientX-x,dy=e.clientY-y;
 p.x=e.clientX;p.y=e.clientY;
 if(pointers.size>1){
  dragging=20;
  if(!pinch){resetPinch();return;}
  // Resolve both translation and zoom from the original world anchor, even
  // when one finger arrives first or a parallel pan starts at the zoom cap.
  const {x,y,d}=pinchPosition();
  if(d>2)zoomAt(pinch.scale*d/pinch.d,x,y,pinch.worldX,pinch.worldY);
 }else{
  dragging=Math.max(dragging,Math.hypot(e.clientX-p.startX,e.clientY-p.startY));
  if(dragging>5&&!p.inspect)moveCamera(cx-dx/scale,cy-dy/scale);
 }
});
const cancelPick=e=>{
 if(!pointers.delete(e.pointerId))return;
 if(pointers.size)multiGesture=true;
 resetPinch();
};
canvas.addEventListener('pointercancel',cancelPick);
canvas.addEventListener('lostpointercapture',cancelPick);
canvas.addEventListener('contextmenu',e=>{if(canvas.dataset.mode==='allocate')e.preventDefault();});
canvas.addEventListener('pointerup',e=>{
 const down=pointers.get(e.pointerId);if(!down)return;
 cancelPick(e);if(multiGesture||dragging>5||pointers.size||Math.hypot(e.clientX-down.x,e.clientY-down.y)>5)return;
 const hit=canvasPick(e);if(!hit.id)return;
 const reversalBefore=canvasEditSlot();
 try{
 show(hit.id);
 if(!passiveModeText()||down.inspect||e.shiftKey||e.ctrlKey||e.altKey||e.metaKey
    ||data.nodes[node][8]||planner.isStart(node))return;
 // Down and up must resolve to the same clear target; hover never arms a pick.
 if(!hit.planPrecise||!down.hit.planPrecise||down.hit.id!==hit.id){
  updatePlannerActions(hit.overlap?'Several passives are close together. Zoom in or choose the exact node in the sidebar.':'Use the center of the node or the sidebar to change this passive.');
  return;
 }
 const action=planner.inspect(planState,node);
 const type=planner.attribute(node)?'attribute':action.allocated?'refund':'allocate';
 if(type==='attribute'&&(action.allocated||action.allocate.ok)){plannerAction(type,{moveFocus:false,canvasCommit:e});return;}
 if(type==='attribute'&&action.allocate.code==='disconnected'){showRoute();return;}
 if(type==='attribute')return;
 if(action[type].ok)plannerAction(type,{moveFocus:false,canvasCommit:e});
 else if(type==='allocate'&&action.allocate.code==='disconnected')showRoute();
 else if(type==='refund'&&action.refund.code==='would-disconnect')$('planner-map-feedback-status').textContent='Remove the passives farther along this path first.';
 }finally{markCanvasExposure(e,reversalBefore);}
});
canvas.addEventListener('keydown',e=>{if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey)return;hideMapHover();const go={ArrowLeft:[-70,0],ArrowRight:[70,0],ArrowUp:[0,-70],ArrowDown:[0,70]}[e.key];
 if(go){e.preventDefault();moveCamera(cx+go[0]/scale,cy+go[1]/scale);}
 else if(['+','=','-'].includes(e.key)){e.preventDefault();zoom(e.key==='-'?1/1.36:1.36);}
});
window.addEventListener('error',event=>{console.error(event.error||event.message)});

let planner=null,planState=null,planContext=null,planVisible=false,routePreview=null;
// One reversible committed transaction in this tab; never serialize it.
let editReceipt=null;
function sameEditState(a,b){
 return a===b||Boolean(a&&b&&a.classId===b.classId&&a.ascendancyId===b.ascendancyId&&
  a.lastAttribute===b.lastAttribute&&a.playerBudget.regular===b.playerBudget.regular&&
  a.playerBudget.ascendancy===b.playerBudget.ascendancy&&
  a.allocated.length===b.allocated.length&&a.allocated.every((id,i)=>id===b.allocated[i])&&
  Object.keys(a.attributes).length===Object.keys(b.attributes).length&&
  Object.entries(a.attributes).every(([id,value])=>b.attributes[id]===value));
}
function editDirection(receipt,state){
 if(!receipt)return '';
 return receipt.after===state?'undo':receipt.before===state?'redo':'';
}
function editResume(receipt,state,id){
 return receipt?.state===state&&receipt.id===id?receipt:null;
}
function recordEdit(before,after,kind,beforeResume,afterResume){
 if(sameEditState(before,after))return false;
 editReceipt={before,after,kind,beforeResume:editResume(beforeResume,before,node),afterResume:editResume(afterResume,after,node)};
 return true;
}
function clearEdit(){editReceipt=null;}
function syncEditControl(){
 const button=$('planner-undo-route'),direction=planVisible?editDirection(editReceipt,planState):'';
 if(!direction)clearEdit();
 button.hidden=!direction;
 button.textContent=direction==='redo'?'Redo last edit':'Undo last edit';
 placeEditSlot();
}
let lastObservedHash=null,copyEpoch=0,copyState=null;
const allocatedNodes=()=>new Set(planVisible&&planState?planner.nodes(planState).map(String):[]);
const plannerText=message=>$('planner-launch-status').textContent=message;
const blockedReasons={
 'route-unavailable':'This preview couldn’t find a path to that passive for your build.',
 'route-budget-or-blocked':'No route fits the points you have left.',
 'stale-route':'The plan changed. Preview the route again before adding nodes.',
 'route-changed':'The route no longer matches the preview. Nothing was added.',
 'points-unverified':'This preview can’t confirm how many of these points your build can spend.',
 'disconnected':'Connect this passive to your class start or to an allocated passive first.',
 'point-cap':'Not enough points left in this planner’s budget.',
 'budget-above-sourced-max':'That point total exceeds this planner’s budget.',
 'unknown-node':'This is a map reference, not an allocatable passive.',
 'free-root':'Starting points are free. Pick a passive connected to this starting point.',
 'foreign-root':'That is a different starting point, not a passive you spend a point on.',
 'choice-parent-required':'Allocate the parent passive before picking a choice.',
 'mutually-exclusive':'Only one option can be selected in that group.',
 'not-connected':'Connect this passive to your class start or to an allocated passive first.',
 'wrong-ascendancy':'Pick the matching Ascendancy before allocating this passive.',
 'wrong-class':'This passive does not belong to your selected class.',
 'start-node':'Starting points are free. Pick a passive connected to this starting point.',
 'unsupported-rule':'This passive needs a rule the preview planner does not support yet.',
 'unsupported-node':'This is a reference record, not an allocatable passive.',
 'insufficient-points':'You’ve spent all your points of this type.',
 'would-disconnect':'Remove the passives farther along this path first.',
 'already-allocated':'This passive is already in your plan.',
 'invalid-attribute-choice':'Choose Strength, Dexterity or Intelligence for the new route Attributes.',
 'not-allocated':'Allocate this passive before refunding it.'
};
function explainReject(result,fallback='This action is not supported by the verified preview rules.'){
 return blockedReasons[result?.code]||fallback;
}
function uiOption(select,id,label){const x=el('option',label);x.value=id;select.append(x);}
function updateAscendancyOptions(){
 const base=$('planner-class').value,t=$('planner-ascendancy'),last=t.value;
 t.replaceChildren();uiOption(t,'','None');
 for(const a of planner.ascendancies.filter(a=>String(a.classId)===base))uiOption(t,String(a.id),a.name);
 if([...t.options].some(x=>x.value===last))t.value=last;
}
function updateChoiceStatus(){
 const base=$('planner-class').value,asc=$('planner-ascendancy').value||null;
 $('planner-choice-status').textContent=!planState?'':base!==planState.classId?'Changing class clears all allocated passives and Attribute choices.':asc!==planState.ascendancyId?'Changing Ascendancy refunds your Ascendancy picks. Your regular passives and Attribute choices stay.':'';
}
function openClassChooser(){
 const dialog=$('planner-identity');if(!planVisible||dialog.open)return;
 $('planner-class').value=planContext?.classId||'';
 updateAscendancyOptions();
 $('planner-ascendancy').value=planContext?.ascendancyId||'';
 updateChoiceStatus();
 dialog.showModal();$('planner-class').focus({preventScroll:true});
}
function plannerApply(event){
 if(!planner)return;
 const dialog=$('planner-identity');
 const classId=$('planner-class').value,ascendancyId=$('planner-ascendancy').value||null;
 if(!classId){$('planner-choice-status').textContent='Choose a class first.';return;}
 if(planContext?.classId===classId&&planContext?.ascendancyId===ascendancyId){
  clearRejectedLink();dialog.close();return;
 }
 try{
  const sameClass=planState?.classId===classId;
  const result=sameClass?planner.changeAscendancy(planState,ascendancyId):planner.start({classId,ascendancyId});
  if(!result?.ok){$('planner-choice-status').textContent=explainReject(result,'Could not start this preview plan.');return;}
  clearRoute();clearEdit();planState=result.state;planContext={classId,ascendancyId};clearRejectedLink();storeLocalDraft();
  dialog.close();
  focusPlanStart('regular',{moveFocus:false,revealMap:true});
  plannerText(sameClass?'Ascendancy updated. Regular passives and Attribute choices kept.':'');
  $('planner-apply').textContent='Apply class settings';syncPlanner();
  focusPlannerTarget(canvas,event?.detail===0&&!matchMedia('(max-width:670px)').matches);
 }catch{$('planner-choice-status').textContent='The preview rules did not load correctly. The map remains available to inspect.';}
}
function focusPlanStart(pool,{moveFocus=true,revealMap=moveFocus}={}){
 if(!planState||!planVisible)return;
 const id=planner.rootIds(planState)[pool];
 if(!id)return;
 clearRoute();
 mode=pool==='ascendancy'?'whole':'core';$('view').value=mode;
 const narrowMap=revealMap&&matchMedia('(max-width:670px)').matches;
 show(String(id),{center:true,focus:moveFocus&&!narrowMap});search({query:lastSearch});
 if(narrowMap)revealMapCanvas();
}
function buildMessage(message){
 const status=$('planner-build-status');status.textContent=message;status.hidden=!message;
}
// Reuse the versioned share codec and its validation; local drafts are never put in the URL.
let rejectedBuildHash=null,openedBuildHash=null,lastObservedDraft=null;
const localDraftKey='kingofcasuals.passive-planner.draft.v1.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a';
let triedLocalDraft=false;
let draftRecoveryKey=null,draftNoticeSuccess=false;
function draftMessage(text,recoveryKey=null,success=false){
 draftRecoveryKey=recoveryKey;draftNoticeSuccess=success;
 const status=$('planner-draft-status');status.hidden=!text;status.textContent=text;
}
// Inspect has its own current mode notice. Retire only old success notices,
// while keeping the saved-draft receipt and any actionable storage warning.
function dismissDraftSuccess(){
 if(!draftNoticeSuccess)return;
 draftNoticeSuccess=false;
 const status=$('planner-draft-status');status.hidden=true;status.textContent='';
}
// One browser draft is shared between tabs. Never change this tab's plan or
// URL in response to another tab, but don't keep promising draft recovery.
window.addEventListener('storage',event=>{
 if(!draftRecoveryKey||(event.key!==localDraftKey&&event.key!==null))return;
 try{if(event.storageArea!==localStorage)return;}catch{return;}
 if(event.newValue===draftRecoveryKey)return;
 draftMessage('The saved draft changed while you were away. Copy this build link before closing to keep this plan.');
});
function storeLocalDraft(){
 const encoded=planner.shareBuild(planState);
 if(!encoded.ok)return;
 try{
  localStorage.setItem(localDraftKey,encoded.fragment);
  if(openedBuildHash&&location.hash===openedBuildHash)stripBuildHash(encoded.fragment);
  else rememberBareDraft(encoded.fragment);
  openedBuildHash=null;
  draftMessage('Draft saved in this browser.',encoded.fragment,true);
 }catch{draftMessage('Draft could not be saved in this browser. Copy the build link to keep it.');}
}
function rememberBareDraft(fragment){
 if(location.hash)return;
 // Keep the current bare visit distinct from a share link opened later in this
 // tab. replaceState records its draft without adding a visit or changing URL.
 history.replaceState({...history.state,kocPlannerDraft:fragment},'');
 lastObservedDraft=fragment;
}
function historyDraft(){
 const fragment=history.state?.kocPlannerDraft;
 return !location.hash&&typeof fragment==='string'?fragment:null;
}
function restoreLocalDraft({fromHistory=false,snapshot=null}={}){
 if(!fromHistory){
  if(triedLocalDraft)return false;
  triedLocalDraft=true;
  if(planState)return false;
 }
 let raw=snapshot;
 if(!raw){
  if(fromHistory)return false;
  try{raw=localStorage.getItem(localDraftKey);}catch{return false;}
 }
 if(!raw)return false;
 let decoded=planner.readBuild(raw);
 if(!decoded.ok&&snapshot&&!fromHistory){
  // Only on a fresh load, fall back from a bad history entry to a valid
  // browser draft. A bad same-document entry cannot replace an active plan.
  try{
   const fallback=localStorage.getItem(localDraftKey);
   if(fallback&&fallback!==snapshot){const candidate=planner.readBuild(fallback);if(candidate.ok)decoded=candidate;}
  }catch{}
 }
 if(!decoded.ok){
  const reason=decoded.code==='build-version-mismatch'?'from a different passive-tree version':'invalid';
  draftMessage('Saved draft was '+reason+' and was not opened.');
  return false;
 }
 if(fromHistory){clearRoute();resetCopiedLink();buildMessage('');rejectedBuildHash=openedBuildHash=null;}
 clearEdit();planState=decoded.state;
 planContext={classId:planState.classId,ascendancyId:planState.ascendancyId};
 $('planner-apply').textContent='Apply class settings';
 const reopened=planner.shareBuild(planState);
 if(!fromHistory&&reopened.ok&&!snapshot){try{rememberBareDraft(reopened.fragment);}catch{}}
 draftMessage('Restored your draft from this browser.',reopened.ok?reopened.fragment:null,true);
 return true;
}
function resetCopiedLink(){
 copyEpoch++;copyState=null;$('planner-build-fallback').hidden=true;$('planner-build-url').value='';
}
function stripBuildHash(snapshot=null){
 const clean=new URL(location.href);clean.hash='';
 const state={...history.state};
 if(snapshot)history.pushState({...state,kocPlannerDraft:snapshot},'',clean.href);
 else{delete state.kocPlannerDraft;history.replaceState(state,'',clean.href);}
 lastObservedHash='';lastObservedDraft=snapshot;buildMessage('');$('planner-link-status').textContent='';
}
function clearRejectedLink(){
 if(rejectedBuildHash&&location.hash===rejectedBuildHash)stripBuildHash();
 rejectedBuildHash=null;
}
function restoreLinkedBuild(hash){
 const arrival=$('planner-link-status');
 if(!hash.startsWith('#build=')){arrival.textContent='';return false;}
 const result=planner.readBuild(hash);
 if(!result.ok){
  rejectedBuildHash=hash;
  const message=result.code==='build-version-mismatch'
   ?'This link uses a different passive-tree version. No build was loaded.'
   :'This link is invalid or the plan does not fit this planner’s rules. No build was loaded.';
  arrival.textContent=message;
  if($('planner-identity').open)$('planner-choice-status').textContent=message;
  return false;
 }
 rejectedBuildHash=null;openedBuildHash=hash;arrival.textContent='';
 const restored=result.state;
 clearRoute();clearEdit();resetCopiedLink();planState=restored;
 draftMessage('');
 planContext={classId:restored.classId,ascendancyId:restored.ascendancyId};
 $('planner-apply').textContent='Apply class settings';
 buildMessage('Linked build loaded · GGG 1.0.1 tree export.');
 return true;
}
function setClassSettings(){
 $('planner-class').value=planContext?.classId||'';
 updateAscendancyOptions();
 $('planner-ascendancy').value=planContext?.ascendancyId||'';
}
function restorePlannerVisit(hash){
 // During startup the controller reads the newest URL once its rules are ready.
 if(!planner)return;
 const snapshot=historyDraft();
 if(hash===lastObservedHash&&snapshot===lastObservedDraft)return;
 lastObservedHash=hash;lastObservedDraft=snapshot;
 clearEdit();syncEditControl();
 const opened=restoreLinkedBuild(hash);
 const resumed=!opened&&snapshot&&restoreLocalDraft({fromHistory:true,snapshot});
 if(!opened&&!resumed)return;
 if($('planner-identity').open)$('planner-identity').close();
 planVisible=true;setClassSettings();
 $('enable-planner').hidden=true;plannerText('');
 focusPlanStart('regular',{moveFocus:false});syncPlanner();
}
window.addEventListener('hashchange',event=>{
 if(new URL(event.newURL).hash===location.hash)restorePlannerVisit(location.hash);
});
window.addEventListener('popstate',()=>{
 clearEdit();syncEditControl();
 if(historyDraft())restorePlannerVisit(location.hash);
});
async function copyBuild(){
 if(!planVisible||!planState)return;
 const saved=planState, token=++copyEpoch, result=planner.shareBuild(saved);
 const copyFocus=document.activeElement;
 $('planner-build-fallback').hidden=true;
 if(!result.ok){buildMessage('Could not make a link for this plan.');return;}
 const url=new URL(location.href);url.search='';url.hash=result.fragment;
 copyState=saved;
 try{
  if(!navigator.clipboard?.writeText)throw Error('clipboard unavailable');
  await navigator.clipboard.writeText(url.href);
  if(token!==copyEpoch)return;
  buildMessage('Build link copied · GGG 1.0.1 tree export.');
 }catch{
  if(token!==copyEpoch)return;
  const input=$('planner-build-url');input.value=url.href;$('planner-build-fallback').hidden=false;
  buildMessage('Copy this link manually.');
  // A delayed permission failure must not take focus from the player's next action.
  if(document.activeElement===copyFocus){input.focus({preventScroll:true});input.select();}
 }
}
function syncPlanner(){
 const state=planVisible?planState:null;
 if(comparisonState!==state){comparisonState=state;clearSearchComparison();refreshSearchEligibility();}
 hideMapHover();
 passiveModeText();
 $('planner-actions').hidden=!planVisible||!planState;
 $('planner-summary').hidden=!planVisible||!planState;
 $('planner-legend').hidden=!planVisible||!planState;
 $('planner-class-start').hidden=!planVisible||!planState;
 $('planner-copy-build').hidden=!planVisible||!planState;
 // The engine replaces immutable state on every successful build edit or load.
 syncEditControl();
 $('planner-choose').hidden=!planVisible;
 $('planner-choose').textContent=planState?'Class / Ascendancy':'Choose class';
 $('planner-inspect').hidden=!planVisible||!planState;
 placeModeActions();
 if(!planVisible||(copyState&&copyState!==planState)){
  resetCopiedLink();
  buildMessage('');
 }
 $('planner-asc-start').hidden=!planVisible||!planState?.ascendancyId;
 updatePlannerActions();
 $('planner-map-feedback').hidden=!planVisible||!planState;
 if(planVisible&&planState){
  $('planner-map-points').textContent=planner.render($('planner-summary'),planState,{onHighlight(id,keyboard){
   show(String(id),{center:true,focus:true,keyboardAction:keyboard});
   if(keyboard)revealKeyboardAction(null,true,matchMedia('(max-width:840px)').matches?'center':'nearest');
  }})??'';
 }
 paint();
}
const nearRoute=$('planner-map-route'),nearConfirm=$('planner-map-confirm');
let nearConfirmPress=null;
// WebKit may retarget a canvas tap's compatibility click to a button the tap just revealed.
document.addEventListener('pointerdown',event=>{
 nearConfirmPress=null;
 if(!event.isPrimary||event.button!==0)return;
 if(nearConfirm.contains(event.target))nearConfirmPress=event.pointerId;
 else if(event.target===canvas)nearConfirmPress='map';
},true);
document.addEventListener('pointerup',event=>{
 if(nearConfirmPress!==event.pointerId)return;
 nearConfirmPress=nearConfirm.contains(document.elementFromPoint(event.clientX,event.clientY))?'released':null;
},true);
document.addEventListener('pointercancel',event=>{
 if(nearConfirmPress===event.pointerId)nearConfirmPress=null;
},true);
function syncRouteAttributes(){
 const count=routePreview?.steps.filter(planner.attribute).length||0;
 const select=$('planner-route-attribute'),status=$('planner-map-route-status');
 $('planner-route-attribute-label').hidden=!count;select.disabled=!count;
 if(!count){
  status.removeAttribute('aria-label');nearConfirm.removeAttribute('aria-describedby');return;
 }
 for(const option of select.options)option.textContent=planner.attributeNames[option.value]+' (+'+5*count+')';
 const choice=routePreview.attributeDefault,name=planner.attributeNames[choice],total=5*count;
 select.value=choice;
 // The existing compact map caption carries the choice without adding a row.
 status.textContent='+'+total+' '+({s:'Str',d:'Dex',i:'Int'}[choice]);
 status.setAttribute('aria-label','Preview only · +'+total+' '+name+' from '+count+' new '+(count===1?'Attribute':'Attributes'));
 nearConfirm.setAttribute('aria-describedby','planner-map-route-status');
}
function changeRouteAttributes(event){
 if(!routePreview||!planVisible||!planState||event.target!==$('planner-route-attribute')||
    event.target.disabled||$('planner-route-attribute-label').hidden)return;
 const result=planner.changeRouteAttribute(planState,routePreview,event.target.value);
 if(!result.ok){clearRoute();updatePlannerActions(explainReject(result));return;}
 routePreview=result;
 renderRouteSteps(result,{preserveOpen:true});syncRouteAttributes();
}
$('planner-route-attribute').onchange=changeRouteAttributes;
function syncNearRoute(eligible=false,message=''){
 const active=Boolean(routePreview);
 if(!active&&nearConfirmPress!=='map')nearConfirmPress=null;
 nearRoute.hidden=!eligible&&!active;
 $('planner-map-preview').hidden=active;
 $('planner-map-confirm').hidden=$('planner-map-cancel').hidden=!active;
 $('planner-map-route-status').textContent=message;
 syncRouteAttributes();placeEditSlot();
}
function updatePlannerActions(message){
 $('planner-map-feedback-status').textContent='';
 const showMap=$('planner-show-selected-map');if(showMap)showMap.hidden=!inView(node);
 const a=$('planner-allocate'),r=$('planner-refund'),t=$('planner-action-status'),choices=$('planner-attribute-chooser')?.querySelectorAll('[data-attribute-pick]')||[];
 choices.forEach(b=>b.disabled=true);
 a.disabled=r.disabled=true;a.hidden=r.hidden=false;a.textContent='Allocate';r.textContent='Remove point from plan';$('planner-preview-route').hidden=true;
 syncNearRoute();
 if(!planVisible||!planState)return;
 if(!node){t.textContent='Inspect a passive first.';return;}
 if(isMastery(node)){a.hidden=r.hidden=true;t.textContent=masteryText;return;}
 if(!inView(node)){t.textContent='Switch to Full tree to see and change this passive.';return;}
 if(data.nodes[node][8]||planner.isStart(node)){t.textContent=blockedReasons['start-node'];return;}
 const x=planner.inspect(planState,node);
 a.disabled=!x.allocate.ok;r.disabled=!x.refund.ok;
 $('planner-preview-route').hidden=!passiveModeText()||x.allocate.code!=='disconnected';
 syncNearRoute(!$('planner-preview-route').hidden,routePreview?'Preview only':message);
 if(planner.attribute(node)){
  const attr=planAttribute(node), clears=attr==='i'&&x.refund.ok;
  const next=attr==='s'?'d':attr==='d'?'i':attr==='i'?'s':attributeStart(node);
  choices.forEach(b=>b.disabled=!attr&&!x.allocate.ok);
  a.disabled=!attr&&!x.allocate.ok;
  a.textContent=clears?'Remove Attribute point':attr?'Change to '+planner.attributeNames[next]:'Allocate '+planner.attributeNames[next];
  r.hidden=!attr||!x.refund.ok||clears;r.textContent='Remove Attribute point';
  t.textContent=message||(attr==='i'&&!x.refund.ok?'This Attribute keeps your path connected. Click to change it to Strength without removing the point.':attr?'Selected: '+planner.attributeNames[attr]+' · +5. Click again to cycle.':x.allocate.ok?'Connected and ready to allocate.':explainReject(x.allocate));
  return;
 }
 if(x.pointCost===0)a.textContent='Allocate (0 points)';
 const free=x.pointCost===0?' · 0 Ascendancy points':'';
 t.textContent=message|| (x.allocated?(x.refund.ok?'Allocated in your plan. You can remove it.'+free:explainReject(x.refund)):(x.allocate.ok?'Connected and ready to allocate.'+free:explainReject(x.allocate)));
}
function clearRoute(){
 if(!routePreview)return;
 const nearFocused=nearRoute.contains(document.activeElement);
 routePreview=null;$('planner-route').hidden=true;syncNearRoute();paint();
 if(nearFocused)canvas.focus({preventScroll:true});
}
// Keep the selected passive and its action message together
// after a keyboard search or confirmation. Never move the map for taps or clicks.
function revealKeyboardAction(event,keyboard=event?.detail===0,tallAlignment='nearest'){
 const heading=document.activeElement,status=$('planner-action-status');
 if(!keyboard||!heading.matches('#node > h2')||!status.getClientRects().length)return;
 if(matchMedia('(min-width:841px)').matches){
  if(!$('planner-preview-route').hidden)return;
  // A pointer press clears :focus-visible before release. Keep the summary
  // clear until explicit navigation or show() replaces this heading.
  heading.dataset.keyboardAction='';
 }
 // Keyboard owns the scroll only while this exact heading owns focus.
 // Firefox can apply viewport placement after the selected-passive layout changes.
 const intent=plannerRevealIntent;
 const reveal=()=>{
  if(intent!==plannerRevealIntent||document.activeElement!==heading||!heading.isConnected||!status.getClientRects().length)return;
  const {top,bottom}=heading.getBoundingClientRect(),end=status.getBoundingClientRect().bottom,margin=8;
  if(end-top>innerHeight-margin*2){
   const edge=tallAlignment==='center'?margin:0;
   if(top<edge||bottom>innerHeight-edge)heading.scrollIntoView({block:tallAlignment,behavior:'instant'});
   return;
  }
  if(top<margin||end>innerHeight-margin){
   const shift=top<margin?top-margin:Math.min(top-margin,end-innerHeight+margin);
   if(Math.abs(shift)>1)window.scrollBy({top:shift,behavior:'instant'});
  }
 };
 reveal();
 requestAnimationFrame(reveal);
 // Only the desktop keyboard blocked-refund message needs extra late placement.
 // Do not extend generic search/canvas/Attribute positioning: it can move the
 // canvas after a pointer user has measured or started a subsequent gesture.
 const reason=blockedReasons['would-disconnect'];
 if(!matchMedia('(min-width:841px)').matches||status.textContent!==reason||
    !planState||!node||planner.attribute(node))return;
 const selected=node,state=planState,owner={};
 pendingPlannerLateReveal=owner;
 const stillOwnsAction=()=>pendingPlannerLateReveal===owner&&intent===plannerRevealIntent&&node===selected&&planState===state&&
  document.activeElement===heading&&heading.isConnected&&status.textContent===reason&&
  status.getClientRects().length&&matchMedia('(min-width:841px)').matches;
 // A late native scroll adjustment can arrive after the initial four frames,
 // especially after a saved-plan reload. This owner alone may correct clipping.
 const deadline=performance.now()+300;
 const lateReveal=()=>{
  if(!stillOwnsAction()){
   if(pendingPlannerLateReveal===owner)pendingPlannerLateReveal=null;
   return;
  }
  reveal();
  if(performance.now()<deadline)requestAnimationFrame(lateReveal);
  else if(pendingPlannerLateReveal===owner)pendingPlannerLateReveal=null;
 };
 requestAnimationFrame(lateReveal);
}
function focusPlannerTarget(target,reveal){
 target.focus({preventScroll:true});
 if(reveal)requestAnimationFrame(()=>{
  if(document.activeElement!==target)return;
  const rect=target.getBoundingClientRect();
  if(rect.top<0||rect.bottom>innerHeight)target.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
 });
}
// Preserve exact route order. Collapse only a contiguous run of at least
// three generic Attributes; the full list always retains every node identity.
function groupedRouteSteps(steps,isAttribute){
 const groups=[];
 for(let start=0;start<steps.length;){
  let end=start+1;
  if(isAttribute(steps[start]))while(end<steps.length&&isAttribute(steps[end]))end++;
  if(end-start>=3)groups.push({start,ids:steps.slice(start,end)});
  else for(let i=start;i<end;i++)groups.push({start:i,ids:[steps[i]]});
  start=end;
 }
 return groups;
}
function renderRouteSteps(result,{preserveOpen=false}={}){
 const items=$('planner-route-steps'),overview=$('planner-route-overview'),full=$('planner-route-full'),wasOpen=preserveOpen&&full.open;
 const attribute=planner.attributeNames[result.attributeDefault];
 const label=id=>planner.attribute(id)?'Attribute · +5 '+attribute:nameOf(id);
 const groups=groupedRouteSteps(result.steps,planner.attribute),grouped=groups.some(group=>group.ids.length>1);
 items.replaceChildren();overview.replaceChildren();
 for(const id of result.steps){const li=el('li',label(id));li.dataset.routeNodeId=id;items.append(li);}
 if(grouped){
  for(const group of groups){
   const count=group.ids.length;
   const li=el('li',count===1?label(group.ids[0]):count+' Attributes · +'+5*count+' '+attribute+' (+5 each)');
   li.value=group.start+1;overview.append(li);
  }
  full.querySelector(':scope > summary').textContent='Show all '+result.steps.length+' steps';
  if(items.parentElement!==full)full.append(items);
 }else if(items.parentElement===full)full.after(items);
 full.open=grouped&&wasOpen;full.hidden=overview.hidden=!grouped;
}
function showRoute({focus=false,near=false,reveal=false}={}){
 if(!passiveModeText()||!node||!inView(node)||data.nodes[node][8]||planner.isStart(node))return;
 const result=planner.previewRoute(planState,node);
 if(!result.ok){clearRoute();updatePlannerActions(explainReject(result));return;}
 if(![result.anchor,...result.steps].every(inView)){clearRoute();updatePlannerActions('Switch to Full tree to see the whole route.');return;}
 routePreview=result;
 const pool=result.pool==='ascendancy'?'Ascendancy':'passive', noun=result.cost===1?'point':'points';
 renderRouteSteps(result);
 const cost=result.cost+' '+pool+' '+noun;
 $('planner-route-cost').textContent=result.steps.length+' '+(result.steps.length===1?'passive':'passives')+' · '+cost+
  (result.allowed===null?'':' · '+result.pointsAfter+' / '+result.allowed+' after adding');
 $('planner-confirm-route').textContent='Add route · '+cost;
 $('planner-map-confirm-cost').textContent=cost;
 $('planner-route').hidden=false;
 updatePlannerActions('Route preview only. Nothing has been spent. Confirm to add the highlighted path.');
 if(focus)focusPlannerTarget($(near?'planner-map-confirm':'planner-confirm-route'),reveal);paint();
}
function confirmRoute({near=false}={}){
 if(!routePreview||!passiveModeText())return;
 if(![routePreview.anchor,...routePreview.steps].every(inView)){clearRoute();updatePlannerActions();return;}
 const before=planState,pending=routePreview,result=planner.commitRoute(before,pending);clearRoute();
 if(!result.ok){updatePlannerActions(explainReject(result));$(near?'planner-map-preview':'planner-preview-route').focus({preventScroll:near});return;}
 recordEdit(before,result.state,'route',resumeAttribute,null);
 planState=result.state;resumeAttribute=null;storeLocalDraft();
 if(planner.attribute(node))show(node);
 syncPlanner();
 updatePlannerActions('Added '+pending.steps.length+' connected passives to your plan.');
 if(near)$('planner-map-feedback-status').textContent='Route added.';
 (near?canvas:$('node').querySelector('h2'))?.focus({preventScroll:true});
}
function reverseLastEdit(){
 if(!planVisible||!planState||!editReceipt)return;
 const direction=editDirection(editReceipt,planState);
 if(!direction)return;
 const receipt=editReceipt,target=direction==='undo'?receipt.before:receipt.after;
 // Existing share validator checks the exact graph, connected allocations,
 // Attribute choices and point budgets; never reconstruct a route to undo it.
 if(target.classId!==planState.classId||target.ascendancyId!==planState.ascendancyId||
    !planner.shareBuild(target).ok){clearEdit();syncEditControl();updatePlannerActions('That edit is no longer available.');return;}
 clearRoute();planState=target;
 resumeAttribute=editResume(direction==='undo'?receipt.beforeResume:receipt.afterResume,target,node);
 storeLocalDraft();
 if(node)show(node);
 if(lastSearch)search({query:lastSearch});
 syncPlanner();
 const message=(receipt.kind==='route'?'Route':'Edit')+(direction==='undo'?' undone.':' redone.');
 updatePlannerActions(message);
 // The same status is below the map. On the narrow preview rail, do not
 // create a second line of duplicate feedback beside the two existing actions.
 if($('planner-undo-route').parentElement===nearRoute)$('planner-map-route-status').textContent='';
 $('planner-map-feedback-status').textContent=message;
 canvas.focus({preventScroll:true});
}
function plannerAction(type,{moveFocus=true,choice=null,canvasCommit=null}={}){
 if(!planVisible||!planState||!node||!inView(node)||data.nodes[node][8]||planner.isStart(node))return;
 const before=planState,beforeResume=resumeAttribute;
 const previousAttribute=planAttribute(node);
 const resumed=type==='attribute'&&!previousAttribute&&resumeAttribute?.id===node&&resumeAttribute.state===planState;
 const direct=type==='attribute'&&(choice||(resumed?'s':null));
 const result=direct?planner.chooseAttribute(planState,node,direct):planner[type==='attribute'?'cycleAttribute':type](planState,node);
 if(!result?.ok){updatePlannerActions(explainReject(result));return;}
 if(sameEditState(before,result.state)){updatePlannerActions();return;}
 markCanvasEdit(canvasCommit);
 clearRoute();planState=result.state;
 resumeAttribute=type==='attribute'&&!direct&&previousAttribute==='i'&&!planAttribute(node)?{id:node,state:planState}:null;
 recordEdit(before,planState,type,beforeResume,resumeAttribute);
 storeLocalDraft();
 if(planner.attribute(node)){
  show(node);
  if(lastSearch&&previousAttribute!==planAttribute(node))search({query:lastSearch});
 }
 syncPlanner();
 if(type==='attribute'){
  updatePlannerActions(result.retainedPath?'Changed to Strength · +5. This node stays allocated to keep your path connected.':planAttribute(node)?undefined:'Attribute point removed · 1 point returned.');
  if(moveFocus){
   const focus=choice?$('planner-attribute-chooser')?.querySelector('[data-attribute-pick="'+choice+'"]'):$('planner-allocate');
   if(focus&&!focus.disabled)focus.focus({preventScroll:true});
  }
  return;
 }
 updatePlannerActions(type==='allocate'?(planner.inspect(planState,node).pointCost===0?'Added to your plan · 0 Ascendancy points.':'Added to your plan.'):'Point removed from your plan.');
 if(!moveFocus)return;
 const newFocus=type==='allocate'?$('planner-refund'):$('planner-allocate');
 if(!newFocus.disabled)newFocus.focus({preventScroll:true});
 else $('node').querySelector('h2')?.focus({preventScroll:true});
}
function automaticClassChoice(){
 const watch=new AbortController();
 let moved=![document.body,document.documentElement,$('load')].includes(document.activeElement);
 const remember=event=>{if(event.isTrusted)moved=true;};
 for(const name of ['pointerdown','keydown','input','focusin'])
  document.addEventListener(name,remember,{capture:true,passive:true,signal:watch.signal});
 return {allowed:()=>!moved,finish:()=>watch.abort()};
}
let openingPlanner=false;
async function enablePlanner({focus=false,autoChoice}={}){
 const button=$('enable-planner'); if(!data||openingPlanner||planVisible)return;
 openingPlanner=true;
 const initiatedFromButton=focus&&document.activeElement===button;
 button.disabled=true;plannerText('Loading your planner…');
 try{
  planner ||= await loadPlannerController();
  if(!planner){
   plannerText('Planner controls did not load. Reload the planner or keep inspecting the map.');
   button.textContent='Reload planner';button.hidden=false;
   button.onclick=()=>location.reload();
   return;
  }
  const hash=location.hash,linked=hash!==lastObservedHash&&restoreLinkedBuild(hash);
  lastObservedHash=hash;
  lastObservedDraft=historyDraft();
  const resumed=restoreLocalDraft({snapshot:lastObservedDraft});
  $('planner-class').replaceChildren();uiOption($('planner-class'),'','Choose a class');
  for(const x of planner.classes)uiOption($('planner-class'),String(x.id),x.name);
  setClassSettings();
  planVisible=true;
  const moveFocus=initiatedFromButton&&[document.body,button].includes(document.activeElement);
  if(linked||resumed)focusPlanStart('regular',{moveFocus:false});
  else{if(node)show(node);if(planState)search();}
  button.hidden=true;plannerText('');
  syncPlanner();
  restorePassiveTextReturn();
  if(!planState&&!location.hash.startsWith('#build=')&&(!autoChoice||autoChoice.allowed()))openClassChooser();
  else if(moveFocus){
   const nearby=$('app').classList.contains('tree-focus')&&!$('planner-inspect').hidden;
   $(nearby?'planner-inspect':'planner-choose').focus({preventScroll:true});
  }
 }catch{
  plannerText('The planner didn’t load. You can still look around the map.');
  button.textContent='Retry planner controls';button.hidden=false;
 }finally{button.disabled=false;openingPlanner=false;}
}
$('enable-planner').onclick=()=>void enablePlanner({focus:true});
$('planner-inspect').onclick=()=>{clearRoute();clearEdit();planVisible=false;dismissDraftSuccess();if(node)show(node);search();if($('planner-identity').open)$('planner-identity').close();$('enable-planner').textContent='Return to planner';$('enable-planner').hidden=false;plannerText('Inspect only. Your current plan stays open in this tab when you return to the planner.');syncPlanner();$('enable-planner').focus({preventScroll:true});};
$('planner-class').onchange=()=>{updateAscendancyOptions();updateChoiceStatus();};
$('planner-ascendancy').onchange=updateChoiceStatus;
$('planner-choose').onclick=openClassChooser;
$('planner-go-tree').onclick=revealMapCanvas;
$('planner-choose-cancel').onclick=()=>$('planner-identity').close();
$('planner-identity').addEventListener('close',()=>{
 if(planVisible&&(document.activeElement===document.body||$('planner-identity').contains(document.activeElement)))$('planner-choose').focus({preventScroll:true});
});
$('planner-apply').onclick=plannerApply;
$('planner-copy-build').onclick=()=>void copyBuild();
// Guard only a completed, genuine direct map edit or the reversal's
// own input sequence. An unrelated, canceled or dragged map gesture
// cannot leave a conflicting receipt for later nonpointer activation.
let editPress=null;
const editPointers=new Set(),editButton=$('planner-undo-route');
function editOwner(token){return token?.receipt===editReceipt&&token.state===planState&&Boolean(editDirection(editReceipt,planState));}
function permitEditClick(token,event){
 if(!event.isTrusted)return false;
 if(!token)return event.detail===0;
 if(token.kind==='released')return editOwner(token);
 if(token.kind==='keyboard')return event.detail===0&&editOwner(token);
 return false;
}
function markCanvasEdit(event){
 if(event?.isTrusted&&event.isPrimary&&event.button===0&&event.currentTarget===canvas)
  editPress={kind:'canvas',pointerId:event.pointerId};
}
function canvasEditSlot(){
 const parent=editButton.parentElement,route=$('planner-map-route'),sharing=$('planner-map-sharing');
 const hidden=editButton.hidden,routeHidden=route.hidden,sharingHidden=sharing.hidden;
 return {parent,hidden,routeHidden,sharingHidden,eligible:!hidden&&Boolean(editDirection(editReceipt,planState))&&
  (parent===route?!routeHidden:parent===sharing?!sharingHidden&&(!nearAttributeViewport.matches||routeHidden):Boolean(parent&&!parent.hidden))};
}
function markCanvasExposure(event,before){
 const after=canvasEditSlot();
 if(after.eligible&&(!before.eligible||after.parent!==before.parent))markCanvasEdit(event);
}
function clearCompletedEditPress(){if(!editPointers.size)editPress=null;}
document.addEventListener('pointerdown',event=>{
 if(!event.isTrusted)return;
 const concurrent=editPointers.size>(editPointers.has(event.pointerId)?1:0);
 editPointers.add(event.pointerId);
 if(!concurrent)editPress=null;
 else if(editPress?.kind==='armed'||editPress?.kind==='released')
  editPress={kind:'blocked',pointerId:editPress.pointerId};
 if(!editButton.contains(event.target))return;
 if(concurrent||!event.isPrimary||event.button!==0||editButton.hidden||!editDirection(editReceipt,planState)){
  editPress={kind:'blocked',pointerId:event.pointerId};return;
 }
 editPress={kind:'armed',pointerId:event.pointerId,receipt:editReceipt,state:planState};
},true);
document.addEventListener('pointerup',event=>{
 if(!event.isTrusted)return;
 editPointers.delete(event.pointerId);
 if(editPress?.kind!=='armed')return;
 const token=editPress;
 if(token.pointerId===event.pointerId&&event.isPrimary&&event.button===0&&editOwner(token)&&
    !editButton.hidden&&editButton.contains(document.elementFromPoint(event.clientX,event.clientY)))
  editPress={...token,kind:'released'};
 else editPress={kind:'blocked',pointerId:token.pointerId};
},true);
document.addEventListener('pointercancel',event=>{
 if(!event.isTrusted)return;
 editPointers.delete(event.pointerId);
 if(editPress?.kind==='armed'&&editPress.pointerId===event.pointerId)
  editPress={kind:'blocked',pointerId:event.pointerId};
},true);
document.addEventListener('click',event=>{
 if(event.isTrusted&&!editButton.contains(event.target))clearCompletedEditPress();
},true);
document.addEventListener('keydown',event=>{
 if(!event.isTrusted||event.isComposing)return;
 const own=event.target===editButton&&document.activeElement===editButton&&
  ['Enter',' '].includes(event.key)&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey;
 if(own){
  editPress=!event.repeat&&!event.defaultPrevented&&editDirection(editReceipt,planState)
   ?{kind:'keyboard',receipt:editReceipt,state:planState}:{kind:'blocked'};
 }else if(!['Alt','Control','Meta','Shift','AltGraph','CapsLock','NumLock','ScrollLock'].includes(event.key))
  clearCompletedEditPress();
},true);
document.addEventListener('contextmenu',event=>{if(event.isTrusted)clearCompletedEditPress();},true);
function retireEditInput(event){if(event.isTrusted){editPointers.clear();editPress=null;}}
window.addEventListener('blur',retireEditInput);
window.addEventListener('pagehide',retireEditInput);
editButton.addEventListener('mousedown',event=>{
 if(event.isTrusted&&editPress?.kind==='canvas')event.preventDefault();
});
editButton.onclick=event=>{
 if(!event.isTrusted){event.preventDefault();return;}
 const token=editPress;editPress=null;
 if(permitEditClick(token,event)){reverseLastEdit();return;}
 event.preventDefault();
 if(token?.kind==='canvas'&&document.activeElement===editButton)canvas.focus({preventScroll:true});
};
$('planner-class-start').onclick=()=>focusPlanStart('regular');
$('planner-asc-start').onclick=()=>focusPlanStart('ascendancy');
$('planner-allocate').onclick=()=>plannerAction(node&&planner.attribute(node)?'attribute':'allocate');
$('planner-refund').onclick=()=>plannerAction('refund');
$('planner-preview-route').onclick=event=>showRoute({focus:true,reveal:event.detail===0&&!matchMedia('(max-width:670px)').matches});
$('planner-confirm-route').onclick=event=>{confirmRoute();revealKeyboardAction(event);};
$('planner-map-preview').onclick=()=>showRoute({focus:true,near:true});
nearConfirm.addEventListener('mousedown',event=>{
 if(nearConfirmPress==='map')event.preventDefault();
});
nearConfirm.onclick=event=>{
 const source=nearConfirmPress;nearConfirmPress=null;
 if(event.detail===0||source==='released')confirmRoute({near:true});
 else{
  event.preventDefault();
  if(source==='map'&&document.activeElement===nearConfirm)canvas.focus({preventScroll:true});
 }
};
function cancelRoute({near=false}={}){
 if(!routePreview)return;
 clearRoute();updatePlannerActions();
 $(near?'planner-map-preview':'planner-preview-route').focus({preventScroll:true});
}
for(const {near,region,add,cancel} of [
 {near:true,region:'planner-map-route',add:'planner-map-confirm',cancel:'planner-map-cancel'},
 {near:false,region:'planner-route',add:'planner-confirm-route',cancel:'planner-cancel-route'}
]){
 $(cancel).onclick=()=>cancelRoute({near});
 $(region).addEventListener('keydown',event=>{
  if(!routePreview||event.key!=='Escape'||event.defaultPrevented||event.isComposing||
     ![add,cancel].includes(event.target.id))return;
  // Dismiss the inner action before the document's Focus-mode Escape handler.
  event.preventDefault();cancelRoute({near});
 });
}

async function loadPlannerController(){
 // A failed module import can stick for this document. Keep graph retries in place.
 const modules=await Promise.all([import(plannerLoaderFile),import(plannerEngineFile),import(plannerSummaryFile)]).catch(()=>null);
 if(!modules)return null;
 const [loader,api,summary]=modules;
 if(loader.plannerGraphMeta?.commit!==source||plannerGraphFile!=='./planner-graph.'+loader.plannerGraphMeta?.digest+'.json')throw Error('planner metadata');
 const raw=await loader.loadPlannerGraph();
 const graph=api.adaptAllocationGraph(raw);
 if(pointCaps.graphCommit!==raw.source?.commit||pointCaps.version!=='1.0.1')throw Error('Planner point cap scope');
 const maxima={regular:pointCaps.regular,ascendancy:pointCaps.ascendancy};
 const engine=api.createAllocationPlanner(graph,{...maxima,trackRegular:true});
 const startIds=new Set([...Object.values(graph.classes),...Object.values(graph.ascendancies)].map(x=>x.root));
 const planRoots=s=>[graph.classes[s.classId].root,s.ascendancyId&&graph.ascendancies[s.ascendancyId].root].filter(Boolean);
 return {
  maxima,attributeNames:api.attributeNames,
  shareBuild(s){
   if(!engine.validateState(s).ok)return {ok:false};
   return api.encodeBuildFragment(loader.plannerGraphMeta.digest,[s.classId,s.ascendancyId,s.playerBudget.regular,s.allocated,Object.entries(s.attributes),s.lastAttribute]);
  },
  readBuild(fragment){
   const decoded=api.decodeBuildFragment(fragment,loader.plannerGraphMeta.digest);
   if(!decoded.ok)return decoded;
   const restored=engine.restoreBuild(decoded.fields);
   if(!restored.ok)return restored;
   return engine.withPlayerBudget(restored.state,{regular:null});
  },
  hasBudget(s){const limits=engine.validateState(s).limits;return Boolean(limits?.regular.trackOnly||limits?.regular.allowed!=null||(s.ascendancyId!==null&&limits?.ascendancy.allowed!=null));},
  rootIds:s=>({regular:graph.classes[s.classId].root,ascendancy:s.ascendancyId?graph.ascendancies[s.ascendancyId].root:null}),
  classes:Object.values(raw.classes).filter(x=>Object.hasOwn(graph.classes,x.id)).sort((a,b)=>a.name.localeCompare(b.name)),
  ascendancies:Object.values(raw.ascendancies).filter(x=>Object.hasOwn(graph.ascendancies,x.id)).sort((a,b)=>a.name.localeCompare(b.name)),
  // Search scope is exact exported tree membership, not a promise of allocation.
  // Keep shared main-tree references even if the allocation adapter excludes them.
  searchAscendancyName:s=>raw.ascendancies[s.ascendancyId]?.name||null,
  inSearchScope(s,id){const record=raw.nodes[id];return !!record&&(!record.ascendancyId||record.ascendancyId===s.ascendancyId);},
  isStart:id=>startIds.has(String(id)),
  isMastery:id=>raw.nodes[id]?.kind==='mastery',
  previewUnlockRecords(id){
   const constraint=raw.nodes[id]?.constraint;
   if(!constraint)return [];
   const records=[];
   if(constraint.ascendancy){
    const asc=raw.ascendancies[constraint.ascendancy];
    records.push('Ascendancy: '+(asc?.name||constraint.ascendancy));
   }
   for(const key of constraint.nodes||[]){
    const name=raw.nodes[String(key)]?.name;
    records.push('Passive: '+(name?name+' (node '+key+')':'Node '+key));
   }
   return records;
  },
  attribute:id=>raw.nodes[id]?.kind==='attribute'&&graph.nodes[id]?.unsupported===null,
  effect(s,id){
   const replacement=raw.classes[s.classId].overridePairs?.[id];if(!replacement)return null;
   const slot=raw.classEffects?.[s.classId]?.[id];if(!slot?.supported)return {supported:false,pending:engine.hasPendingEffect(s,id)};
   const projected=engine.projectNode(s,id);
   return projected?{...projected,supported:true,sprite:null}:{supported:false};
  },
  sharedClassStartName(id,chosenClassId){return sharedClassStartName(raw,graph,id,chosenClassId)},
  rootName(s,id){return id===graph.classes[s.classId].root?raw.classes[s.classId].name+' starting point':s.ascendancyId&&id===graph.ascendancies[s.ascendancyId].root?raw.ascendancies[s.ascendancyId].name+' starting point':null},
  changeAscendancy:engine.changeAscendancy,
  start({classId,ascendancyId}){
   const state=engine.newState({classId,ascendancyId}),r=engine.validateState(state);
   return {...r,state};
  },
  nodes:s=>s.allocated,
  edges(s){
   const ids=new Set([...s.allocated,...planRoots(s)]),edges=[];
   for(const id of ids)for(const next of graph.nodes[id]?.neighbors||[])if(id<next&&ids.has(next))edges.push([id,next]);
   return edges;
  },
  inspect(s,id){
   const a=engine.inspect(s,id),allocated=s.allocated.includes(id);
   const removal=allocated?engine.previewRemoval(s,id):null;
   return {allocated,pointCost:a.pointCost,allocate:{ok:a.canAllocate,code:a.reason||a.code},refund:{ok:removal?.ok&&!removal.affected.length,code:removal?.affected?.length?'would-disconnect':removal?.code||a.reason||a.code}};
  },
  previewRoute:(s,id)=>engine.previewRoute(s,id),changeRouteAttribute:engine.changeRouteAttribute,commitRoute:(s,preview)=>engine.commitRoute(s,preview),
  chooseAttribute:(s,id,choice)=>engine.chooseAttribute(s,id,choice),cycleAttribute:(s,id)=>engine.cycleAttribute(s,id),
  allocate:(s,id)=>engine.allocate(s,id),refund:(s,id)=>engine.unallocate(s,id),
  render(container,s,handlers){
   const check=engine.validateState(s);if(!check.ok)return;
   const nodes=s.allocated.map(id=>{const n=raw.nodes[id],pending=engine.hasPendingEffect(s,id),effect=pending?{name:'Class passive · Effect not listed',stats:[]}:engine.projectNode(s,id)||n;return {id,pending,name:s.attributes[id]?'Attribute · '+api.attributeNames[s.attributes[id]]:effect.name,stats:s.attributes[id]?['+5 to '+api.attributeNames[s.attributes[id]]]:effect.stats.map(text=>clean(text).replace(/[ \t]+/g,' ').trim()),kind:n.kind}});
   summary.renderPlannerSummary(container,{className:raw.classes[s.classId].name,ascendancyName:raw.ascendancies[s.ascendancyId]?.name,base:{used:check.points.regular,cap:check.limits.regular.allowed,provenance:check.limits.regular.playerEntered!==null?'your budget':check.limits.regular.sourcedMaximum?'verified cap':null},ascendancy:{used:check.points.ascendancy,cap:s.ascendancyId?check.limits.ascendancy.allowed:null,provenance:check.limits.ascendancy.sourcedMaximum?.status==='preview_standard'?'1.0 planning budget':null,budgetSource:check.limits.ascendancy.sourcedMaximum?.status==='preview_standard'?check.limits.ascendancy.sourcedMaximum.source:null},nodes},handlers);
   const {regular,ascendancy}=check.points;
   return s.ascendancyId?regular+' passive · '+ascendancy+' Ascendancy points used'
    :regular+' '+(regular===1?'point':'points')+' used';
  }
 };
}

void open();
