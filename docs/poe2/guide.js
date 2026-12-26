
const DATA = /* @LEDGER@ */;
const guideDataReady=typeof DATA!=="undefined";
const NUMERIC_DETAILS = /* @NUMERIC_MANIFEST@ */;

const CLASS_BACKGROUNDS = Object.freeze({
  "cls-shadow": "https://web.poecdn.com/protected/image/poe2/early-access/character-classes/backgrounds/shadow.webp?key=sFHzsBmXY9YEiYf6_sIDLg",
  "cls-duelist": "https://web.poecdn.com/protected/image/poe2/early-access/character-classes/backgrounds/duelist.webp?key=L2UA-Q3ZnE33gzYjb4hE9Q",
  "cls-warrior": "https://web.poecdn.com/protected/image/poe2/early-access/character-classes/backgrounds/warrior.webp?key=yC2XpzONCPEYBBnHaRJHUQ",
  "cls-sorceress": "https://web.poecdn.com/protected/image/poe2/early-access/character-classes/backgrounds/sorceress.webp?key=S5pA5V8D1DKOPJObAmy5Ow",
  "cls-ranger": "https://web.poecdn.com/protected/image/poe2/early-access/character-classes/backgrounds/ranger.webp?key=xooV4yBK-TYq4gSSgKcBLg",
  "cls-huntress": "https://web.poecdn.com/protected/image/poe2/early-access/character-classes/backgrounds/huntress.webp?key=GbnGgfxjQd_dwFlau38yag",
  "cls-druid": "https://web.poecdn.com/protected/image/poe2/early-access/character-classes/backgrounds/druid.webp?key=sHRb0lN7jTAP_3Eg9gNxXA",
  "cls-monk": "https://web.poecdn.com/protected/image/poe2/early-access/character-classes/backgrounds/monk.webp?key=QBuqRBbfLW_VxqL5Iq2F-A",
  "cls-mercenary": "https://web.poecdn.com/protected/image/poe2/early-access/character-classes/backgrounds/mercenary.webp?key=ZymvHOqsJFGIP04r5t73JA",
  "cls-witch": "https://web.poecdn.com/protected/image/poe2/early-access/character-classes/backgrounds/witch.webp?key=ktHnDsnTlidOnJCVHnFyyA"
});

const PAGES = [
  { id: 'overview',       label: 'Overview & Current Patch' },
  { id: 'analytics',      label: 'Patch Analysis' },
  { id: 'classes',        label: 'Classes & Ascendancies (0.1–1.0)' },
  { id: 'p100',           label: '1.x Patch History' },
  { id: 'tips',           label: '1.0 Tips' },
  { id: 'archive',        label: 'Early Access Archive' },
  { id: 'search-roadmap', label: 'Global Search, Roadmap & Credits' },
  { id: 'media',          label: 'Media' }
];


function isFullReleaseVersion(v){return /^1\.\d+\.\d+(?:[a-z]+(?:\d+)?)?$/i.test(String(v));}
function versionParts(v){const m=String(v).match(/^(\d+)\.(\d+)\.(\d+)(.*)$/);return m?[Number(m[1]),Number(m[2]),Number(m[3]),m[4].toLowerCase()]:[0,0,0,String(v)];}
function comparePatchVersions(a,b){const x=versionParts(a.ver),y=versionParts(b.ver);for(let i=0;i<3;i++){if(x[i]!==y[i])return y[i]-x[i];}return y[3].localeCompare(x[3],undefined,{numeric:true});}
function getFullReleasePatches(){return DATA.patches.filter(p=>isFullReleaseVersion(p.ver)).sort(comparePatchVersions);}
function latestFullReleaseVersion(){return getFullReleasePatches().find(p=>!p.partial_index)?.ver||"1.0.0";}
function releaseDay(p){
 const raw=p.release_date||String(p.date||"").match(/^\d{4}-\d{2}-\d{2}/)?.[0];
 if(!raw||!Number.isFinite(Date.parse(raw+"T00:00:00Z")))return "Release date not confirmed";
 return new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"}).format(new Date(raw+"T00:00:00Z"));
}
function releaseDateLabel(p){
 const day=releaseDay(p);
 if(day==="Release date not confirmed")return day;
 return (p.release_status==="scheduled"?"Scheduled release: ":p.release_status==="released"?"Released: ":"Listed release date (not confirmed): ")+day;
}
function notesDateLabel(p){
 if(!p.notes_date)return "";
 return (p.notes_status==="mirror"?"English copy dated: ":"Patch notes: ")+releaseDay({release_date:p.notes_date});
}
function initReleaseTimeline(){
 const patches=getFullReleasePatches(),select=document.getElementById("ver-p100"),panel=document.getElementById("release-timeline");
 if(!patches.length||!select||!panel)return;
 const current=patches[0];
 select.innerHTML='<option value="ALL">All 1.x patches (newest first)</option>'+patches.map(p=>'<option value="'+esc(p.ver)+'">'+esc(p.ver+' — '+releaseDay(p))+'</option>').join("");
 // The newest indexed patch can be partial; start browsing the last complete release.
 select.value=latestFullReleaseVersion();
 const previous=patches.slice(1);
 panel.innerHTML='<div class="release-current"><div><span class="release-eyebrow">INDEXED PATCH NOTES</span><h3>'+esc(current.ver+' · '+current.name)+'</h3></div><div><div class="release-date">'+esc(releaseDateLabel(current))+'</div>'+(notesDateLabel(current)?'<div class="release-notes">'+esc(notesDateLabel(current))+'</div>':"")+'</div><button type="button" class="btn btn-gold" onclick="jumpToPatchVersion(\''+esc(current.ver)+'\')">View newest patch</button></div><div class="release-notes">Full release history stays here; older patches are not overwritten. '+(DATA.patch_tracker_updated?'Last archive update: '+esc(releaseDay({release_date:DATA.patch_tracker_updated}))+".":"")+'</div><details class="release-previous"><summary>Previous 1.x patches ('+previous.length+')</summary><div class="release-list">'+(previous.length?previous.map(p=>'<button type="button" class="btn" onclick="jumpToPatchVersion(\''+esc(p.ver)+'\')"><span>'+esc(p.ver+' · '+p.name)+'</span><span>'+esc(releaseDateLabel(p))+(notesDateLabel(p)?'<br><small class="release-notes">'+esc(notesDateLabel(p))+'</small>':'')+'</span></button>').join(""):"<p class='release-notes'>Older full-release patches will appear here as they are added.</p>")+'</div></details>';
}

let currentPage = 'overview';
let classFilter = 'ALL';

// Verdict chip state per ledger view
const pageVerdicts = { p100: 'ALL', archive: 'ALL', global: 'ALL' };

// Live adjustable Momentum formula weights
const WEIGHTS = {
  buff: 14,
  nerf: -16,
  rework: 8,
  mixed: 2,
  recency: {
    '1.0.0': 1.50,
    '0.5.5': 1.00,
    '0.5.0': 1.00,
    '0.4.0': 0.75,
    '0.3.0': 0.50,
    '0.2.0': 0.50,
    '0.1.1': 0.25,
    '0.1.0': 0.25
  }
};


function isChecked(e){return e.source_status.startsWith('Checked')||e.source_status.startsWith('Confirmed');}
function ledgerVerdict(e){return e.steamOnly||e.currentSupportOnly?'Client':isChecked(e)?e.verdict:'DRAFT';}
function ledgerVerdictLabel(e){
 const kind=ledgerVerdict(e);
 if(kind==='DRAFT')return 'Draft';
 if(kind!=='NEW')return kind;
 return e.ver==='1.0.0'?'New in 1.0':'Introduced in '+e.ver;
}
function ledgerMatchesVerdict(e,filter,view){
 const kind=ledgerVerdict(e);
 if(filter==='ALL')return true;
 if(filter==='EARLIER_INTRO')return kind==='NEW'&&!isFullReleaseVersion(e.ver);
 return kind===filter&&(filter!=='NEW'||(view==='archive'||view==='p050'?!isFullReleaseVersion(e.ver):e.ver==='1.0.0'));
}
function tallyLedgerVerdicts(entries,patches){
 const kinds=['NEW','BUFF','NERF','REWORK','MIXED','REMOVED','LISTED','DRAFT'];
 const zero=()=>Object.fromEntries(kinds.map(v=>[v,0]));
 const totals=zero(),byPatch=Object.fromEntries(patches.map(p=>[p.ver,zero()]));
 for(const e of entries){const v=ledgerVerdict(e);byPatch[e.ver][v]++;totals[v]++;}
 return {totals,byPatch};
}
function wasNameOnly(e){return isChecked(e)&&e.verdict==='NEW'&&e.delta==='Introduced in 1.0.0'&&/individual properties are not supplied/i.test(e.detail);}
function numericCoverage(e){return NUMERIC_DETAILS[e.ver]?.records?.[e.id]||'';}
function isNameOnly(e){return wasNameOnly(e)&&!numericCoverage(e);}
function awaitsFullProperties(e){return wasNameOnly(e)||(isChecked(e)&&e.properties_pending===true);}
function isPendingProperties(e){return awaitsFullProperties(e)&&numericCoverage(e)!=='complete';}
function sourceTagLabel(e){return e.currentSupportOnly?'From 1.0.1 game data':e.steamOnly?'From the 1.0 game files':!isChecked(e)?'Draft':awaitsFullProperties(e)?numericCoverage(e)==='complete'?'All listed patch stats':numericCoverage(e)==='partial'?'Some patch stats':(wasNameOnly(e)?'Name listed · stats pending':'Stats pending'):'Patch record';}
const PLAYER_SOURCE_STATUS_COPY=Object.freeze({
 "Checked against English PoE2DB notes (prelaunch mirror)": "PoE2DB English notes (prelaunch mirror)",
 "Checked against English PoE2DB notes (prelaunch mirror; December 8 review)": "PoE2DB English notes (prelaunch mirror; reviewed Dec 8)",
 "Checked against original English GGG 1.0 patch notes; partial figures": "GGG 1.0 patch notes (partial stats)",
 "Checked against original English GGG 1.0 patch notes; partial effect values": "GGG 1.0 patch notes (partial effect stats)",
 "Checked against original English GGG 1.0 patch notes (prelaunch)": "GGG 1.0 patch notes (prelaunch)",
 "Checked against original GGG 0.5.0 patch notes; partial historical values, not 1.0": "GGG 0.5.0 patch notes (partial older stats)",
 "Checked against original GGG historical patch notes; partial values only": "Older GGG patch notes (partial stats)",
 "Checked against GGG’s 1.0 item filter information (name and identity only)": "GGG 1.0 item filter (name and identity only)",
 "Checked against original English GGG December 11 NZT amendment (prelaunch)": "GGG Dec 11 NZT amendment (prelaunch)",
 "Checked against original English GGG December 10 NZT amendment (prelaunch)": "GGG Dec 10 NZT amendment (prelaunch)",
 "Confirmed in official GGG patch notes": "GGG patch notes",
 "Checked against the official English 1.0 patch notes": "GGG 1.0 patch notes",
 "Checked against original GGG 0.2.0 patch notes; historical, not 1.0": "GGG 0.2.0 patch notes (older)",
 "Checked against original GGG 0.3.0 patch notes; historical, not 1.0": "GGG 0.3.0 patch notes (older)",
 "Checked against original GGG 0.4.0 patch notes; historical, not 1.0": "GGG 0.4.0 patch notes (older)",
 "Checked against original GGG 0.5.0 patch notes; historical, not 1.0": "GGG 0.5.0 patch notes (older)",
 "Checked against original GGG 0.5.1 patch notes; historical, not 1.0": "GGG 0.5.1 patch notes (older)"
});
function playerSourceStatusLabel(value){return Object.hasOwn(PLAYER_SOURCE_STATUS_COPY,value)?PLAYER_SOURCE_STATUS_COPY[value]:playerEvidenceCopy(value);}
const STARTER_MINION_HASH='#starter-minion-routes',STARTER_MINION_LINK='a[href="'+STARTER_MINION_HASH+'"]';
// Translate only known source wording for players; keep evidence keys and exports exact.
function playerEvidenceCopy(text){
 return String(text??'').replaceAll('Steam Windows build 27351993 describes','The 1.0 game files describe')
  .replaceAll('Steam Windows build 27351993','the 1.0 game files')
  .replaceAll('Observed in the November 19 client export (0.5.5.10):','From the older 0.5.5.10 game files (November 19):')
  .replaceAll('pinned 1.0.0.2 projectile field','projectile damage in the 1.0.0.2 game files')
  .replaceAll('English 1.0.0.2 client data','1.0.0.2 game files')
  .replaceAll('client table below','table below')
  .replaceAll('The patch notes and Steam client disagree on Corrupted Blood against Unique enemies.','The 1.0 patch notes and game files disagree on Corrupted Blood against Unique enemies.');
}
function initCasualGuide(){
 const choices=['Start here','All','Fight from range','Let minions help','Heavy melee','Active melee','Active melee or companions','Explore different forms','Explore something new'];
 const filters=document.getElementById('starter-filters'), grid=document.getElementById('starter-grid');
 // Starter shortcuts can overlap; Witch spells and Huntress throws also work at range.
 const additionalStarterGoals={'cls-witch':'Fight from range','cls-huntress':'Fight from range'};
 // Each route below maps to its credited guide in the Classes minion section.
 // Order these routes with the current campaign guides first.
 const minionRoutes={
  'cls-witch':'Campaign · Minion Witch · 1.0 update from PoE Vault',
  'cls-huntress':'Campaign · Spirit Walker · 1.0 update from PoE Vault',
  'cls-sorceress':'Campaign · Disciple of Varashta · Older guide',
  'cls-druid':'Campaign · Shaman · Older guide',
  'cls-mercenary':'Endgame · Gemling Legionnaire · 1.0 update pending'
 };
 const minionRouteOrder=Object.keys(minionRoutes);
 const minionRoutePosition=id=>{
  const index=minionRouteOrder.indexOf(id);
  return index<0?minionRouteOrder.length:index;
 };
 const draw=(goal)=>{
  filters.querySelectorAll('button').forEach(b=>{b.classList.toggle('active',b.dataset.goal===goal);b.setAttribute('aria-pressed',String(b.dataset.goal===goal));});
  const wantsMinions=goal==='Let minions help';
  const cards=DATA.classes.filter(c=>c.casual&&(goal==='All'||(goal==='Start here'&&['cls-ranger','cls-witch','cls-warrior'].includes(c.id))||c.casual.goal===goal||additionalStarterGoals[c.id]===goal||(wantsMinions&&Object.hasOwn(minionRoutes,c.id))));
  if(wantsMinions)cards.sort((a,b)=>minionRoutePosition(a.id)-minionRoutePosition(b.id));
  grid.innerHTML=cards.map(c=>{
   const path=wantsMinions?minionRoutes[c.id]:null;
   const type=path||c.casual.style+' · '+c.casual.effort;
   const content=path?`<p><a href="#starter-minion-routes">Minion and companion links →</a></p>`:`<p>${linkedNames(c.casual.overview)}</p><p><strong>First night:</strong> ${linkedNames(c.casual.first_session)}</p><p><strong>Watch for:</strong> ${linkedNames(c.casual.watch)}</p>`;
   return `<article class="starter-card"><span class="starter-type">${esc(type)}</span><h3>${esc(c.name)}</h3>${content}<a href="#${esc(c.id)}" class="btn btn-gold" data-starter-class="${esc(c.id)}">Explore ${esc(c.name)} →</a> <button type="button" class="btn" onclick="chooseStarter('${esc(c.id)}')">Save as my starter</button></article>`;
  }).join('');
 };
 grid.addEventListener('click',event=>{
  const guide=event.target.closest(STARTER_MINION_LINK);
  if(guide&&plainGemCatalogueClick(event)&&currentPage==='classes'){
   if(location.hash===STARTER_MINION_HASH){event.preventDefault();openStarterMinionGuides();return;}
   const id=guide.closest('.starter-card')?.querySelector('[data-starter-class]')?.dataset.starterClass;
   if(id)history.replaceState({...history.state,starterMinionOrigin:{visit:performance.timeOrigin,from:location.hash,id,y:scrollY,open:document.getElementById('starter-minion-routes')?.open===true}},'');
   return; // Preserve the native hash change and its Back entry.
  }
  const link=event.target.closest('a[data-starter-class]');
  if(!link||!plainGemCatalogueClick(event)||currentPage!=='classes')return;
  event.preventDefault();
  jumpToClass(link.dataset.starterClass,true);
 });
 choices.forEach(goal=>{const b=document.createElement('button');b.type='button';b.className='chip';b.dataset.goal=goal;b.textContent=goal==='All'?'All 10 classes':goal;b.onclick=()=>draw(goal);filters.append(b);});draw('Start here');

 const planner=document.querySelector('#page-classes a[href="./passive-map/"]');
 let witchEnter=false;
 planner.addEventListener('keydown',event=>{
  witchEnter=location.hash==='#cls-witch'&&event.isTrusted&&event.key==='Enter'&&
   event.target===planner&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey;
 });
 for(const signal of ['keyup','pointerdown','blur'])planner.addEventListener(signal,()=>{witchEnter=false;});
 planner.addEventListener('click',event=>{
  const witchKeyboard=witchEnter||event.detail===0;
  witchEnter=false;
  if(!plainGemCatalogueClick(event))return;
  const goal=filters.querySelector('[aria-pressed=true]')?.dataset.goal;
  if(location.hash==='#cls-witch'){
   if(!event.isTrusted)return;
   const source=window.navigation?.currentEntry;
   if(!source?.key||source.url!==location.href)return; // Use normal links when the browser cannot identify both entries.
   // Pass just a one-use token to the Planner; the class view stays on its history entry.
   const stateKey='koc-witch-planner-v2';
   try{
    const {witchPlannerOrigin:_,...prior}=history.state||{};
    history.replaceState(prior,'');
    sessionStorage.removeItem(stateKey);
    if(!witchKeyboard||document.activeElement!==planner)return;
    const dest=new URL(planner.href);
    if(dest.origin!==location.origin||dest.search||dest.hash||!dest.pathname.endsWith('/passive-map/'))return;
    const token=crypto.randomUUID();
    history.replaceState({...prior,witchPlannerOrigin:{
     token,from:location.href,dest:dest.href,goal,classFilter,
     search:document.getElementById('classSearch').value.slice(0,256),y:scrollY,
     lanes:[...document.querySelectorAll('[data-starter-lane][open]')].map(el=>el.dataset.starterLane),
     witchAsc:[...document.querySelectorAll('#cls-witch .asc-box.open .asc-head')].map(el=>el.getAttribute('aria-controls'))
    }},'');
    sessionStorage.setItem(stateKey,JSON.stringify({token,from:location.href,dest:dest.href,sourceKey:source.key,arrived:false}));
    dest.searchParams.set('witchReturn',token);
    event.preventDefault();
    try{location.assign(dest.href);}
    catch{location.assign(planner.href);}
   }catch{/* If storage is unavailable, let the ordinary link open. */}
   return;
  }
  if(!['#home-playstyle-paths','#page=classes'].includes(location.hash))return;
  const lanes=[...document.querySelectorAll('[data-starter-lane][open]')].map(el=>el.dataset.starterLane);
  history.replaceState({...history.state,classPlannerOrigin:{hash:location.hash,goal,lanes}},'');
 });

 try{const date=new Date('2026-12-11T19:00:00Z');document.getElementById('local-launch').textContent=new Intl.DateTimeFormat(undefined,{weekday:'short',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(date)+' (your time)';}catch(e){}
}

function initLedgerControls(key) {
 const bar=document.getElementById('search-'+key).closest('.toolbar-row');
 const source=document.createElement('select');
 source.id='source-'+key;source.className='filter-select';
 if(key==='global'){
  source.setAttribute('aria-label','Record scope');
  source.setAttribute('aria-describedby','global-scope-summary');
  for(const [value,label] of [
   ['ALL','All results'],
   ['CHECKED','Documented records'],
   ['ALL_NUMBERS','Gems with numbers (any version)'],
   ['NUMERIC','Gems with GGG patch-note values'],
   ['DRAFT','Draft / not checked'],
   ['PENDING','Documented, stats incomplete']
  ])source.add(new Option(label,value));
  source.onchange=()=>renderPatchPage(key);
  bar.insertBefore(source,document.getElementById('global-reset'));
  const jump=document.getElementById('global-results-jump');
  jump.onclick=()=>{
   const target=jump.hidden?null:firstGlobalSearchResult();
   if(!target)return;
   target.focus({preventScroll:true});
   revealGuideFocus(target);
  };
  const summary=document.createElement('p');
  summary.id='global-scope-summary';summary.className='chart-note global-scope-summary';summary.setAttribute('data-global-patch-only','');
  const scopeCopy=document.createElement('span');summary.append(scopeCopy);
  const broaden=document.createElement('button');
  broaden.type='button';broaden.className='btn';broaden.textContent='Show documented records';
  broaden.onclick=()=>{source.value='CHECKED';source.focus({preventScroll:true});renderPatchPage(key);};
  summary.append(broaden);bar.after(summary);
  homeExactSearchMedia.addEventListener('change',()=>{
   // Moving the result container can blur the same Clear filters button.
   const clear=document.querySelector('#container-global .filtered-search-miss button:focus');
   const results=clear?.closest('#container-global'),from=results?.parentElement;
   layoutHomeExactSearch();
   if(!clear?.isConnected||results.parentElement===from||document.activeElement!==document.body)return;
   clear.focus({preventScroll:true});
   const box=clear.getBoundingClientRect(),top=globalSearchViewportTop();
   const bottom=window.visualViewport?.height||innerHeight;
   if(box.top<top||box.bottom>bottom)window.scrollBy({top:box.top<top?box.top-top:box.bottom-bottom,behavior:'instant'});
  });
  return;
 }
 source.setAttribute('aria-label','Source');
 for(const [value,label] of [['ALL','All records'],['CHECKED','Documented records'],['DRAFT','Draft / not checked'],['PENDING','Documented, stats incomplete']])source.add(new Option(label,value));
 source.value=key==='p100'?'CHECKED':'ALL';
 source.onchange=()=>renderPatchPage(key);bar.append(source);
 const label=document.createElement('label'),checked=document.createElement('input');
 label.className='checked-gems-filter';
 checked.type='checkbox';checked.id='checked-gems-'+key;
 checked.onchange=()=>renderPatchPage(key);
 label.append(checked,' Only gems with numbers from patch notes');bar.append(label);
 const status=document.createElement('p');status.id='checked-gems-status-'+key;
 status.className='chart-note';status.setAttribute('role','status');status.hidden=true;
 bar.after(status);
}

function computeAscendancyMomentum(asc) {
  if (!asc.timeline || asc.introduced === 'Post-1.0') {
    return { score: 0, equation: 'Roadmap (Unreleased)' };
  }
  let score = 50.0;
  const parts = ['50 (base)'];
  asc.timeline.forEach(([ver, verdict]) => {
    const mult = WEIGHTS.recency[ver] ?? (isFullReleaseVersion(ver)?WEIGHTS.recency['1.0.0']:0.5);
    let pts = 0;
    if (verdict === 'BUFF') pts = WEIGHTS.buff;
    else if (verdict === 'REWORK') pts = WEIGHTS.rework;
    else if (verdict === 'MIXED') pts = WEIGHTS.mixed;
    else if (verdict === 'NERF') pts = WEIGHTS.nerf;
    const delta = pts * mult;
    if (delta !== 0) {
      const sign = delta > 0 ? '+' : '';
      const fmt = Number.isInteger(delta) ? String(delta) : delta.toFixed(1);
      parts.push(`${sign}${fmt} (${ver} ${verdict} ×${mult})`);
    }
    score += delta;
  });
  const finalScore = Math.max(0, Math.min(100, Math.round(score)));
  return { score: finalScore, equation: parts.join(' ') + ' = ' + finalScore };
}

function syncSlidersUI() {
  document.getElementById('sl-buff').value = WEIGHTS.buff;
  document.getElementById('sl-nerf').value = WEIGHTS.nerf;
  document.getElementById('sl-rework').value = WEIGHTS.rework;
  document.getElementById('sl-mixed').value = WEIGHTS.mixed;
  document.getElementById('sl-rec10').value = WEIGHTS.recency['1.0.0'];

  document.getElementById('val-buff').textContent = (WEIGHTS.buff >= 0 ? '+' : '') + WEIGHTS.buff;
  document.getElementById('val-nerf').textContent = String(WEIGHTS.nerf);
  document.getElementById('val-rework').textContent = (WEIGHTS.rework >= 0 ? '+' : '') + WEIGHTS.rework;
  document.getElementById('val-mixed').textContent = (WEIGHTS.mixed >= 0 ? '+' : '') + WEIGHTS.mixed;
  document.getElementById('val-rec10').textContent = WEIGHTS.recency['1.0.0'].toFixed(2) + 'x';

  document.getElementById('liveFormulaReadout').textContent =
    `Live Weights: BUFF ${WEIGHTS.buff >= 0 ? '+' : ''}${WEIGHTS.buff} · NERF ${WEIGHTS.nerf} · REWORK ${WEIGHTS.rework >= 0 ? '+' : ''}${WEIGHTS.rework} · MIXED ${WEIGHTS.mixed >= 0 ? '+' : ''}${WEIGHTS.mixed} · 1.0 Recency ×${WEIGHTS.recency['1.0.0'].toFixed(2)}`;
}

function updateWeightsFromUI() {
  WEIGHTS.buff = Number(document.getElementById('sl-buff').value);
  WEIGHTS.nerf = Number(document.getElementById('sl-nerf').value);
  WEIGHTS.rework = Number(document.getElementById('sl-rework').value);
  WEIGHTS.mixed = Number(document.getElementById('sl-mixed').value);
  WEIGHTS.recency['1.0.0'] = Number(document.getElementById('sl-rec10').value);
  syncSlidersUI();
  renderAscendancyChart();
}

function resetMomentumWeights() {
  WEIGHTS.buff = 14; WEIGHTS.nerf = -16; WEIGHTS.rework = 8; WEIGHTS.mixed = 2; WEIGHTS.recency['1.0.0'] = 1.5;
  syncSlidersUI();
  renderAscendancyChart();
  showToast('Momentum weights reset to default');
}

function applyPureHistoryPreset() {
  WEIGHTS.mixed = 0;
  syncSlidersUI();
  renderAscendancyChart();
  showToast('Mixed changes now count for zero points');
}

function applyStrictNerfPreset() {
  WEIGHTS.nerf = -24;
  syncSlidersUI();
  renderAscendancyChart();
  showToast('Nerf weight set to −24');
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
}


const REFERENCE_KIND_LABELS={verified:"Gem / item details",catalog:"Unverified database route",history:"Historical entry (may be unavailable)","source-linked":"Database listed in source",find:"Find name in patch notes",announcement:"Exact announcement",rename:"Rename in 1.0 notes",patch:"Named patch passage",family:"Weapon / equipment family"};
const REFERENCE_TOOLTIP={"source-linked":"The English source lists this named entity. Check the database version; the individual destination has not been reopened.",find:"Try highlighting this name in its patch. Highlighting depends on your browser and source wording.",verified:"Database lookup only. Listed stats may not match the patch shown here.",catalog:"Open the named database route. Not every destination has been individually checked; check the version and use the named patch passage if needed.",history:"Historical entry; may be renamed or removed in 1.0. Route availability varies.",announcement:"Open the exact named announcement. Full gem or item stats may not be published yet.",rename:"Read the precise rename in the English 1.0 patch notes.",patch:"Jump to the named phrase in its patch notes. Text highlighting depends on your browser and source wording.",family:"Open the database page for this exact equipment family."};
const HISTORICAL_PENETRATION_ART=Object.freeze({
 "p100-sup-rem-cold-penetration":["Cold Penetration","Cold Penetration","https://exilenexus.com/poe2/gems/cold-penetration"],
 "p100-sup-rem-fire-penetration":["Fire Penetration","Fire Penetration I","https://exilenexus.com/poe2/gems/fire-penetration-i"],
 "p100-sup-rem-lightning-penetration":["Lightning Penetration","Lightning Penetration","https://exilenexus.com/poe2/gems/lightning-penetration"],
});
const ELEMENTAL_PENETRATION_CARD="https://vaal.tools/gems/elemental_penetration_4/";
const EXACT_CURRENT_ASCENDANCY_EXPORT_LINKS=Object.freeze({"GGG 1.0.1 tree — Vassal of K'Tash":"https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json#:~:text=Vassal%20of%20K%27Tash","GGG 1.0.1 tree — Sanguine Tides":"https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json#:~:text=Sanguine%20Tides","GGG 1.0.1 tree — Shared Teachings":"https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json#:~:text=Shared%20Teachings","GGG 1.0.1 tree — Threads of Chaos":"https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json#:~:text=Threads%20of%20Chaos","GGG 1.0.1 tree — Unnamed Heartwood":"https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json#:~:text=Unnamed%20Heartwood"});
function hasEntityReferenceLink(ref){if(ref?.kind==="passive-export"&&Object.hasOwn(EXACT_CURRENT_ASCENDANCY_EXPORT_LINKS,ref.name)&&ref.url===EXACT_CURRENT_ASCENDANCY_EXPORT_LINKS[ref.name])return true;if(ref?.kind==='verified'&&((ref.name==='Toxic Residue – 1.0.1 community gem data'&&ref.url==='https://vaal.tools/gems/toxic_residue/')||(ref.name==='Scattered Fragments – 1.0.1 community gem data'&&ref.url==='https://vaal.tools/gems/scattered_fragments/')||(ref.name==='Solerai’s Spite – 1.0.1 community gem data'&&ref.url==='https://vaal.tools/gems/solerai_s_spite/')))return true;if(ref?.kind==="exact-historical-support-art")return Object.values(HISTORICAL_PENETRATION_ART).some(([,name,url])=>ref.name===name&&ref.url===url);if(ref?.kind==="exact-support-card")return ref.url===ELEMENTAL_PENETRATION_CARD;if(ref?.kind==="patch"&&ref.url==="https://pathofexile2.com/news/1420#renamed-items")return true;if(ref?.kind==="passive-export")return /^https:\/\/github\.com\/grindinggear\/poe2-skilltree-export\/blob\/(?:73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18|bd87e6512c92b868542eddfb1ba4ea8b6dc2da36)\/data\.json#:~:text=The%20(?:Catha%27s|M%C3%B3rrigan%27s)%20(?:Guidance|Balance)$/.test(ref.url);return !!ref&&(ref.kind==="client-snapshot"?/^https:\/\/github\.com\/repoe-fork\/poe2\/blob\/1905f2adc28e07848cb925605c24e2c8bbf82197\/data\/(?:base_items\/SoulCore|augments)\.json#:~:text=Metadata(?:\/|%2F)Items(?:\/|%2F)SoulCores(?:\/|%2F)[A-Za-z0-9]+$/.test(ref.url):/^https:\/\/(?:poe2db\.tw\/|www\.pathofexile\.com\/forum\/view-thread\/|(?:www\.)?pathofexile2\.com\/community\/post\/)/.test(ref.url));}
function entityAnchor(ref,label,compact=false){
 if(!hasEntityReferenceLink(ref))return esc(label||"");
 const title=REFERENCE_TOOLTIP[ref.kind]||"Open the named reference";
 return '<a class="entity-link'+(compact?' entity-inline':'')+'" href="'+esc(ref.url)+'" target="_blank" rel="noopener noreferrer" title="'+esc(title)+'" onclick="event.stopPropagation()">'+esc(label||ref.name)+' <span aria-hidden="true">↗</span></a>';
}
const referenceNames=Object.keys(typeof DATA==="undefined"?{}:DATA.reference_names||{}).filter(n=>n.includes(" ")||/^(Cyclone|Earthquake|Earthshatter|Boneshatter|Earthrend|Sandblast|Perforate|Fireball|Flameblast|Comet|Vampirism|Muster|Mageblood|Facebreaker|Loreweave|Temporalis|Abyssus|Windripper|Snipe|Volcano|Pounce|Parry|Skitterbots|Daggers|Crossbows|Talismans|Quarterstaves|Spears|Bucklers|Sceptres|Staves|Wands|Foci|Quivers|Charms|Jewels)$/.test(n)).sort((a,b)=>b.length-a.length);
const escapeNameRegex=t=>t.replace(/[.*+?^$(){}|[\]\\]/g,"\\$&");
const entityNameRegex=referenceNames.length?new RegExp("(^|[^\\p{L}\\p{N}])("+referenceNames.map(escapeNameRegex).join("|")+")(?![\\p{L}\\p{N}])","gu"):null;
function linkedNames(t,skip){
 const str=String(t??"");
 if(!entityNameRegex)return esc(str);
 let out="",last=0;entityNameRegex.lastIndex=0;
 for(const m of str.matchAll(entityNameRegex)){const at=m.index+m[1].length;const name=m[2];const ref=DATA.reference_names[name];out+=esc(str.slice(last,at));out+=name===skip||!["verified","family"].includes(ref?.kind)?esc(name):entityAnchor(ref,name,true);last=at+name.length;}
 return out+esc(str.slice(last));
}
// These database descriptions have no patch label. Keep them out of numeric coverage.
const DATABASE_GEM_NOTES=Object.freeze({
 'sg-a4f1eee3a5b9dbf6':['Charged Mark','Shocked Ground has a radius of 1.4 m at level 1 of the supported Mark and 2.3 m at level 20.'],
 'p100-sup-new-wasting-hex':['Wasting Hex','Wasting Torment uses the supported Curse’s gem level. It deals 89.3 Chaos damage per second to each cursed target at level 1 and 370.3 at level 20.'],
 'p100-support-review-fist-of-war-iii':['Fist of War III','Ancestral Boost has double its usual effect on supported Slams you use yourself.'],
});
function databaseGemNote(entry){
 if(entry?.ver!=='1.0.0'||!Object.hasOwn(DATABASE_GEM_NOTES,entry.id))return '';
 const [name,note]=DATABASE_GEM_NOTES[entry.id];
 if(entry.entity!==name||entry.cat!=='Support Gems'||Boolean(entry.steamOnly)!==entry.id.startsWith('sg-'))return '';
 const label=entry.id==='p100-sup-new-wasting-hex'?entityAnchor({url:'https://poe2db.tw/us/Wasting_Hex'},'PoE2DB',true):'PoE2DB';
 return '<p data-database-gem-note><strong>'+label+' (patch not listed):</strong> '+esc(note)+'</p>';
}
function renderEntityReferences(refs,gemNote='',artworkHref=''){
 if(!refs?.length)return "";
 const direct=refs.filter(r=>hasEntityReferenceLink(r)&&["verified","family"].includes(r.kind)),passages=refs.filter(r=>hasEntityReferenceLink(r)&&r.kind==="patch");
 const client=refs.filter(r=>["client-snapshot","passive-export"].includes(r.kind)&&hasEntityReferenceLink(r)).map(r=>entityAnchor(r,r.name,true)).join(" · ");
 const hasArtwork=artworkHref&&direct.some(r=>r.kind==='verified'&&r.url===artworkHref);
 const primary=direct.map(r=>entityAnchor(r,hasArtwork&&r.url===artworkHref?r.name+' artwork on PoE2DB':r.kind==="family"?r.name:r.name+(r.url.startsWith("https://poe2db.tw/")?" on PoE2DB":" — database"),true)).join(" · ");
 const artworkCredit=hasArtwork?'<small data-verified-artwork-credit>Artwork: Grinding Gear Games</small>':'';
 const change=passages.map(r=>entityAnchor(r,passages.length===1?"Find this change in the patch notes":r.name,true)).join(" · ");
 const versionNote=gemNote||(direct.some(r=>r.kind==="verified"&&r.url.startsWith("https://poe2db.tw/"))?'<small class="database-version-note">PoE2DB stats may not match this patch.</small>':"");
 if(!primary&&!change&&!client)return gemNote;
 return '<div class="entity-refs">'+primary+(primary&&change?" · ":"")+change+artworkCredit+versionNote+(client?'<p>'+client+'</p>':"")+'</div>';
}

// Exact destinations from the Skill, Spirit, Ascendancy and 1.0 indexes.
// A Gemling link opens the base skill. Its additional quality effect is in the patch notes.
const SKILL_LOOKUPS=Object.freeze({
 "p100-sk-19-ferocious-roar":["Ferocious Roar","Ferocious_Roar"],
 "p100-sk-alchemist-s-boon":["Alchemist's Boon","Alchemists_Boon",null,true],
 "p100-sk-ancestral-warrior-totem":["Ancestral Warrior Totem","Ancestral_Warrior_Totem",null,true],
 "p100-sk-arctic-armour":["Arctic Armour","Arctic_Armour",null,true],
 "p100-sk-barkskin":["Barkskin","Barkskin",null,true],
 "p100-sk-blood-hunt":["Blood Hunt","Blood_Hunt",null,true],
 "p100-sk-disengage":["Disengage","Disengage",null,true],
 "p100-sk-electrocuting-arrow":["Electrocuting Arrow","Electrocuting_Arrow",null,true],
 "p100-sk-enfeeble":["Enfeeble","Enfeeble",null,true],
 "p100-sk-escape-shot":["Escape Shot","Escape_Shot",null,true],
 "p100-sk-explosive-spear":["Explosive Spear","Explosive_Spear",null,true],
 "p100-sk-falling-thunder":["Falling Thunder","Falling_Thunder",null,true],
 "p100-sk-firestorm":["Firestorm","Firestorm",null,true],
 "p100-sk-flame-breath":["Flame Breath","Flame_Breath",null,true],
 "p100-sk-flicker-strike":["Flicker Strike","Flicker_Strike",null,true],
 "p100-sk-frozen-locus":["Frozen Locus","Frozen_Locus",null,true],
 "p100-sk-furious-slam":["Furious Slam","Furious_Slam",null,true],
 "p100-sk-gathering-storm":["Gathering Storm","Gathering_Storm",null,true],
 "p100-sk-glacial-lance":["Glacial Lance","Glacial_Lance",null,true],
 "p100-sk-hand-of-chayula":["Hand of Chayula","Hand_of_Chayula",null,true],
 "p100-sk-leap-slam":["Leap Slam","Leap_Slam",null,true],
 "p100-sk-lightning-arrow":["Lightning Arrow","Lightning_Arrow",null,true],
 "p100-sk-lightning-spear":["Lightning Spear","Lightning_Spear",null,true],
 "p100-sk-lunar-assault":["Lunar Assault","Lunar_Assault",null,true],
 "p100-sk-new":["Arcane Parry","Arcane_Parry"],
 "p100-sk-new-blade-of-night":["Blade of Night","Blade_of_Night"],
 "p100-sk-new-cloak-of-darkness":["Cloak of Darkness","Cloak_of_Darkness"],
 "p100-sk-new-cluster-trap":["Cluster Trap","Cluster_Trap"],
 "p100-sk-new-contingency-plan":["Contingency Plan","Contingency_Plan"],
 "p100-sk-new-detonate":["Detonate","Detonate"],
 "p100-sk-new-echoing-strikes":["Echoing Strikes","Echoing_Strikes"],
 "p100-sk-new-fire-trap":["Fire Trap","Fire_Trap"],
 "p100-sk-new-freezing-trap":["Freezing Trap","Freezing_Trap"],
 "p100-sk-new-grim-bargain":["Grim Bargain","Grim_Bargain"],
 "p100-sk-new-haemorrhage":["Haemorrhage","Haemorrhage"],
 "p100-sk-new-molten-forge":["Molten Forge","Molten_Forge"],
 "p100-sk-new-nightmare":["Nightmare","Nightmare"],
 "p100-sk-new-null-trap":["Null Trap","Null_Trap"],
 "p100-sk-new-rain-of-steel":["Rain of Steel","Rain_of_Steel"],
 "p100-sk-new-rending-dash":["Rending Dash","Rending_Dash"],
 "p100-sk-new-shadow-extraction":["Shadow Extraction","Shadow_Extraction"],
 "p100-sk-new-whispers-of-the-damned":["Whispers of the Damned","Whispers_of_the_Damned"],
 "p100-sk-poisonburst-arrow":["Poisonburst Arrow","Poisonburst_Arrow",null,true],
 "p100-sk-pounce":["Pounce","Pounce",null,true],
 "p100-sk-profane-ritual":["Profane Ritual","Profane_Ritual",null,true],
 "p100-sk-rake":["Rake","Rake",null,true],
 "p100-sk-rampage":["Rampage","Rampage",null,true],
 "p100-sk-rolling-magma":["Rolling Magma","Rolling_Magma",null,true],
 "p100-sk-shield-wall":["Shield Wall","Shield_Wall",null,true],
 "p100-sk-siphoning-strike":["Siphoning Strike","Siphoning_Strike",null,true],
 "p100-sk-skeletal-brute":["Skeletal Brute","Skeletal_Brute",null,true],
 "p100-sk-skeletal-frost-mage":["Skeletal Frost Mage","Skeletal_Frost_Mage",null,true],
 "p100-sk-skeletal-sniper":["Skeletal Sniper","Skeletal_Sniper",null,true],
 "p100-sk-sniper-s-mark":["Sniper's Mark","Snipers_Mark",null,true],
 "p100-sk-spark":["Spark","Spark",null,true],
 "p100-sk-spell-totem":["Spell Totem","Spell_Totem",null,true],
 "p100-sk-spiral-volley":["Spiral Volley","Spiral_Volley",null,true],
 "p100-sk-storm-lance":["Storm Lance","Storm_Lance",null,true],
 "p100-sk-stormcaller-arrow":["Stormcaller Arrow","Stormcaller_Arrow",null,true],
 "p100-sk-sunder":["Sunder","Sunder",null,true],
 "p100-sk-temporal-chains":["Temporal Chains","Temporal_Chains",null,true],
 "p100-sk-thunderous-leap":["Thunderous Leap","Thunderous_Leap",null,true],
 "p100-sk-thunderstorm":["Thunderstorm","Thunderstorm",null,true],
 "p100-sk-toxic-domain":["Toxic Domain","Toxic_Domain",null,true],
 "p100-sk-toxic-growth":["Toxic Growth","Toxic_Growth",null,true],
 "p100-sk-trail-of-caltrops":["Trail of Caltrops","Trail_of_Caltrops",null,true],
 "p100-sk-twister":["Twister","Twister",null,true],
 "p100-sk-vaulting-impact":["Vaulting Impact","Vaulting_Impact",null,true],
 "p100-sk-vine-arrow":["Vine Arrow","Vine_Arrow",null,true],
 "p100-sk-volcanic-fissure":["Volcanic Fissure","Volcanic_Fissure",null,true],
 "p100-sk-volcano":["Volcano","Volcano",null,true],
 "p100-sk-vulnerability":["Vulnerability","Vulnerability",null,true],
 "p100-sk-whirling-assault":["Whirling Assault","Whirling_Assault",null,true],
 "p100-sk-whirlwind-lance":["Whirlwind Lance","Whirlwind_Lance",null,true],
 "p100-sk-wind-serpent-s-fury":["Wind Serpent's Fury","Wind_Serpents_Fury",null,true],
 "p100-sk-wing-blast":["Wing Blast","Wing_Blast",null,true],
 "sg-01cbeb7fc451b7b5":["War Banner","War_Banner",null,true],
 "sg-03786c57c9749315":["Rhoa Mount","Rhoa_Mount",null,true],
 "sg-03f8b013794fac32":["Spear of Solaris","Spear_of_Solaris",null,true],
 "sg-0597647a5eea7961":["Rapid Assault","Rapid_Assault",null,true],
 "sg-0688f1d6aad365fb":["Raise Zombie","Raise_Zombie",null,true],
 "sg-072137055c5f242d":["Pain Offering","Pain_Offering",null,true],
 "sg-08bff53a8f392e81":["Ember Fusillade","Ember_Fusillade",null,true],
 "sg-0bac18b3334e57e7":["Cast on Minion Death","Cast_on_Minion_Death",null,true],
 "sg-0dac0bc5440a4194":["Frost Darts","Frost_Darts",null,true],
 "sg-0dbb849083abc289":["Mana Tempest","Mana_Tempest",null,true],
 "sg-11de177163f9bb95":["Wind Blast","Wind_Blast",null,true],
 "sg-1327f100118d6236":["Perfect Strike","Perfect_Strike",null,true],
 "sg-15a522fc3f313b63":["Mana Remnants","Mana_Remnants",null,true],
 "sg-16276d67f4277f04":["Lunar Blessing","Lunar_Blessing",null,true],
 "sg-16dcb89a083cefe0":["Stampede","Stampede",null,true],
 "sg-183f6ae9f9517824":["Unearth","Unearth",null,true],
 "sg-1cba846eb90f6c56":["Fangs of Frost","Fangs_of_Frost",null,true],
 "sg-1e03347cf7f7b5d4":["Combat Frenzy","Combat_Frenzy",null,true],
 "sg-20981ca08dc213bc":["Sacrifice","Sacrifice",null,true],
 "sg-28d872fdd6921885":["Arctic Howl","Arctic_Howl",null,true],
 "sg-2f70457c801808f9":["Ice Strike","Ice_Strike",null,true],
 "sg-305748cc2f91f5ce":["Skeletal Arsonist","Skeletal_Arsonist",null,true],
 "sg-3402913fa41c5473":["Blasphemy","Blasphemy",null,true],
 "sg-3a70c0fe191cf640":["Cross Slash","Cross_Slash",null,true],
 "sg-3ac3fa243d120c26":["Wolf Pack","Wolf_Pack",null,true],
 "sg-3c998d9634edebe9":["Despair","Despair",null,true],
 "sg-4101f63e15f02313":["Withering Presence","Withering_Presence",null,true],
 "sg-430699b1e71b3aec":["Oil Grenade","Oil_Grenade",null,true],
 "sg-45301f688cdefabe":["Spearfield","Spearfield",null,true],
 "sg-480769d9ccbaa713":["Defiance Banner","Defiance_Banner",null,true],
 "sg-4b67b65fce13061c":["Briarpatch","Briarpatch",null,true],
 "sg-4f581206453e88dd":["Grim Feast","Grim_Feast",null,true],
 "sg-504428b12bf3ba1a":["Ice Nova","Ice_Nova",null,true],
 "sg-51cad5526207dfc8":["Frostbolt","Frostbolt",null,true],
 "sg-52f48f2987e0621d":["Staggering Palm","Staggering_Palm",null,true],
 "sg-56de7c8cf76562a2":["Tempest Bell","Tempest_Bell",null,true],
 "sg-5a45db264b0e9df0":["Herald of Plague","Herald_of_Plague",null,true],
 "sg-5c4d7b110c76e093":["Tornado","Tornado",null,true],
 "sg-5e0520d6457b662c":["Iron Ward","Iron_Ward",null,true],
 "sg-5fa0dc811a4fffc2":["Bonestorm","Bonestorm",null,true],
 "sg-5ff739a6bf8728aa":["Cast on Critical","Cast_on_Critical",null,true],
 "sg-62953b9783014e47":["Wave of Frost","Wave_of_Frost",null,true],
 "sg-667fd7fcc583cd85":["Bone Cage","Bone_Cage",null,true],
 "sg-6823645557f422ef":["Convalescence","Convalescence",null,true],
 "sg-6b75fda036710373":["Rolling Slam","Rolling_Slam",null,true],
 "sg-6b8073b9131c27c6":["Thrashing Vines","Thrashing_Vines",null,true],
 "sg-6fbc23398465d66c":["Primal Strikes","Primal_Strikes",null,true],
 "sg-71818c45b7ae734d":["Berserk","Berserk",null,true],
 "sg-71fba5b21d76ac2e":["Ghost Dance","Ghost_Dance",null,true],
 "sg-7271cb6382bb24f1":["Elemental Invocation","Elemental_Invocation",null,true],
 "sg-7e2a3838b9c4a3aa":["Skeletal Storm Mage","Skeletal_Storm_Mage",null,true],
 "sg-7efe8662a80f2fc6":["Wind Dancer","Wind_Dancer",null,true],
 "sg-8130c5afddf48661":["Barrage","Barrage",null,true],
 "sg-895f02353e8abcd1":["Projected Mirage","Projected_Mirage",null,true],
 "sg-89f20a3ea76a7dbc":["Blink","Blink",null,true],
 "sg-917b46be8f9b3936":["Archmage","Archmage",null,true],
 "sg-92e170385e2da5af":["Emergency Reload","Emergency_Reload",null,true],
 "sg-94e87939f0cf8123":["Tame Beast","Tame_Beast",null,true],
 "sg-963aa67d71c2b632":["Shockchain Arrow","Shockchain_Arrow",null,true],
 "sg-96e78a165c3c7cb7":["Flash Grenade","Flash_Grenade",null,true],
 "sg-972fa6bb432b1b81":["Attrition","Attrition",null,true],
 "sg-97324b99d210d709":["Lingering Illusion","Lingering_Illusion",null,true],
 "sg-9ad228821be86619":["Fortifying Cry","Fortifying_Cry",null,true],
 "sg-9bf0be640ca4f3ca":["Trinity","Trinity",null,true],
 "sg-9ce06221b95fe00c":["Storm Wave","Storm_Wave",null,true],
 "sg-9eea43a84e620f79":["Devour","Devour",null,true],
 "sg-a06caedae2f60763":["Whirling Slash","Whirling_Slash",null,true],
 "sg-a28f6cd2bb7106f3":["Freezing Salvo","Freezing_Salvo",null,true],
 "sg-a303663caa36ccc5":["Tempest Flurry","Tempest_Flurry",null,true],
 "sg-a4315f5b2dbb3943":["Skeletal Cleric","Skeletal_Cleric",null,true],
 "sg-a46e5aeffc130e81":["Barrier Invocation","Barrier_Invocation",null,true],
 "sg-a771fcd7659a3c84":["Scavenged Plating","Scavenged_Plating",null,true],
 "sg-a8054380aa4fca13":["Flame Wall","Flame_Wall",null,true],
 "sg-a8bbaf08b56babea":["Mantra of Destruction","Mantra_of_Destruction",null,true],
 "sg-ab8bf26bc5005997":["Rain of Arrows","Rain_of_Arrows",null,true],
 "sg-b05fa9a431cd14fc":["Savage Fury","Savage_Fury",null,true],
 "sg-b314f5ca19485ad3":["Cast on Elemental Ailment","Cast_on_Elemental_Ailment",null,true],
 "sg-b8a653810b5b2fac":["Herald of Thunder","Herald_of_Thunder",null,true],
 "sg-b8da3ae623163f75":["Freezing Mark","Freezing_Mark",null,true],
 "sg-bbaf3d25a13b6822":["Shard Scavenger","Shard_Scavenger",null,true],
 "sg-bcfa27f63e187dee":["Resonating Shield","Resonating_Shield",null,true],
 "sg-bfc9c58b882d2d3e":["Cast on Dodge","Cast_on_Dodge",null,true],
 "sg-c62fcf259b504328":["Bloodhound's Mark","Bloodhounds_Mark",null,true],
 "sg-c6e389fa0f45ed31":["Oil Barrage","Oil_Barrage",null,true],
 "sg-cae14e6102ac47af":["Dread Banner","Dread_Banner",null,true],
 "sg-caff00ab9ba3f393":["Feral Invocation","Feral_Invocation",null,true],
 "sg-cc25ce5af3e531e7":["Skeletal Reaver","Skeletal_Reaver",null,true],
 "sg-cdc9b6b9d3aee5ca":["Shield Charge","Shield_Charge",null,true],
 "sg-ce235f519bd5741c":["Shattering Palm","Shattering_Palm",null,true],
 "sg-d7c4bf4ddf71e7c6":["Siphon Elements","Siphon_Elements",null,true],
 "sg-d809c08309b96b94":["Magnetic Salvo","Magnetic_Salvo",null,true],
 "sg-d8608e7549a2f181":["Frost Bomb","Frost_Bomb",null,true],
 "sg-daa0f95c4f696aea":["Tornado Shot","Tornado_Shot",null,true],
 "sg-db2966ef9f9ec08d":["Seismic Cry","Seismic_Cry",null,true],
 "sg-dd45cf8df5590b80":["Raging Spirits","Raging_Spirits",null,true],
 "sg-df8102353568d50e":["Reaper's Invocation","Reapers_Invocation",null,true],
 "sg-e1d4333fab57ecaf":["Eternal Rage","Eternal_Rage",null,true],
 "sg-e35fcf4961ef6e13":["Herald of Ice","Herald_of_Ice",null,true],
 "sg-e757ca5bca975a63":["Voltaic Mark","Voltaic_Mark",null,true],
 "sg-f0e26f2a3b76ab60":["Walking Calamity","Walking_Calamity",null,true],
 "sg-f1c1d0a27c7f0be1":["Detonate Dead","Detonate_Dead",null,true],
 "sg-f1e6e16e2ed2f0a7":["Voltaic Grenade","Voltaic_Grenade",null,true],
 "sg-f2d85d71f3c4e813":["Elemental Conflux","Elemental_Conflux",null,true],
 "sg-f53374d67ffd0a56":["Time of Need","Time_of_Need",null,true],
 "sg-f70a65e503375bc6":["Bind Spectre","Bind_Spectre",null,true],
 "sg-f908b1fb4f92cdc5":["Soul Offering","Soul_Offering",null,true],
 "sg-faed135513e1818e":["Charged Staff","Charged_Staff",null,true],
 "sg-fbb9aaab136974a8":["Ancestral Cry","Ancestral_Cry",null,true],
 "sg-fc8a48d2beda8d05":["Lightning Rod","Lightning_Rod",null,true],
 "sg-fd81a803e550cce7":["Entangle","Entangle",null,true],
});
const ASCENDANCY_LOOKUPS=Object.freeze({
 "p100-abyssal-lich-umbral-well":["Abyssal Lich — Umbral Well","Umbral_Well","Umbral Well"],
 "p100-checked-smith-of-kitava-heat-of-the-forge":["Smith of Kitava — Heat of the Forge","Heat_of_the_Forge","Heat of the Forge"],
 "p100-checked-smith-of-kitava-living-weapon":["Smith of Kitava — Living Weapon","Living_Weapon","Living Weapon"],
 "p100-checked-titan-earthbreaker":["Titan — Earthbreaker","Earthbreaker","Earthbreaker"],
 "p100-checked-warbringer-turtle-charm":["Warbringer — Turtle Charm","Turtle_Charm","Turtle Charm"],
 "p100-checked-warbringer-wooden-wall":["Warbringer — Wooden Wall","Wooden_Wall","Wooden Wall"],
 "p100-cls-1":["Duelist","Duelist"],
 "p100-cls-2":["Shadow","Shadow"],
 "p100-cls-3":["Infernalist — Vassal of K'Tash","Vassal_of_KTash","Vassal of K'Tash"],
 "p100-cls-3-infernalist-altered-flesh":["Infernalist — Altered Flesh","Altered_Flesh","Altered Flesh"],
 "p100-cls-3-infernalist-beidat-s-gaze":["Infernalist — Beidat's Gaze","Beidats_Gaze","Beidat's Gaze"],
 "p100-cls-3-infernalist-beidat-s-hand":["Infernalist — Beidat's Hand","Beidats_Hand","Beidat's Hand"],
 "p100-cls-3-infernalist-beidat-s-will":["Infernalist — Beidat's Will","Beidats_Will","Beidat's Will"],
 "p100-cls-3-infernalist-covenant-of-beidat":["Infernalist — Covenant of Beidat","Covenant_of_Beidat","Covenant of Beidat"],
 "p100-cls-3-infernalist-covenant-of-ghorr":["Infernalist — Covenant of Ghorr","Covenant_of_Ghorr","Covenant of Ghorr"],
 "p100-cls-3-infernalist-covenant-of-k-tash":["Infernalist — Covenant of K'Tash","Covenant_of_KTash","Covenant of K'Tash"],
 "p100-cls-3-infernalist-loyal-hellhound":["Infernalist — Loyal Hellhound","Loyal_Hellhound","Loyal Hellhound"],
 "p100-cls-3-infernalist-loyal-pack":["Infernalist — Loyal Pack","Loyal_Pack","Loyal Pack"],
 "p100-cls-3-infernalist-pyromantic-pact":["Infernalist — Pyromantic Pact","Pyromantic_Pact","Pyromantic Pact"],
 "p100-cls-4":["Blood Mage — Dominion of Blood","Dominion_of_Blood","Dominion of Blood"],
 "p100-cls-5":["Acolyte of Chayula — Order of the Keepers","Order_of_the_Keepers","Order of the Keepers"],
 "p100-cls-6":["Oracle — Harmony Within","Harmony_Within","Harmony Within"],
 "p100-cls-6-oracle-first-sting":["Oracle — First Sting","#passive-node=6088","First Sting"],
 "p100-cls-6-oracle-forced-outcome":["Oracle — Forced Outcome","Forced_Outcome","Forced Outcome"],
 "p100-cls-7":["Witch Hunter — Obsessive Rituals","Obsessive_Rituals","Obsessive Rituals"],
 "p100-cls-8":["Tactician — Whoever Pays Best","Whoever_Pays_Best","Whoever Pays Best"],
 "p100-cls-9":["Disciple of Varashta — Kelari’s Malediction","Kelaris_Malediction","Kelari's Malediction"],
 "p100-gemling-quality-ancestral-warrior-totem":["Gemling Legionnaire — Ancestral Warrior Totem (Advanced Thaumaturgy)","Ancestral_Warrior_Totem","Base skill: Ancestral Warrior Totem"],
 "p100-gemling-quality-arctic-armour":["Gemling Legionnaire — Arctic Armour (Advanced Thaumaturgy)","Arctic_Armour","Base skill: Arctic Armour"],
 "p100-gemling-quality-ball-lightning":["Gemling Legionnaire — Ball Lightning (Advanced Thaumaturgy)","Ball_Lightning","Base skill: Ball Lightning"],
 "p100-gemling-quality-barrage":["Gemling Legionnaire — Barrage (Advanced Thaumaturgy)","Barrage","Base skill: Barrage"],
 "p100-gemling-quality-berserk":["Gemling Legionnaire — Berserk (Advanced Thaumaturgy)","Berserk","Base skill: Berserk"],
 "p100-gemling-quality-bone-cage":["Gemling Legionnaire — Bone Cage (Advanced Thaumaturgy)","Bone_Cage","Base skill: Bone Cage"],
 "p100-gemling-quality-bonestorm":["Gemling Legionnaire — Bonestorm (Advanced Thaumaturgy)","Bonestorm","Base skill: Bonestorm"],
 "p100-gemling-quality-briarpatch":["Gemling Legionnaire — Briarpatch (Advanced Thaumaturgy)","Briarpatch","Base skill: Briarpatch"],
 "p100-gemling-quality-cast-on-critical":["Gemling Legionnaire — Cast on Critical (Advanced Thaumaturgy)","Cast_on_Critical","Base skill: Cast on Critical"],
 "p100-gemling-quality-cast-on-dodge":["Gemling Legionnaire — Cast on Dodge (Advanced Thaumaturgy)","Cast_on_Dodge","Base skill: Cast on Dodge"],
 "p100-gemling-quality-charged-staff":["Gemling Legionnaire — Charged Staff (Advanced Thaumaturgy)","Charged_Staff","Base skill: Charged Staff"],
 "p100-gemling-quality-cluster-grenade":["Gemling Legionnaire — Cluster Grenade (Advanced Thaumaturgy)","Cluster_Grenade","Base skill: Cluster Grenade"],
 "p100-gemling-quality-conductive-runes":["Gemling Legionnaire — Conductive Runes (Advanced Thaumaturgy)","Conductive_Runes","Base skill: Conductive Runes"],
 "p100-gemling-quality-contagion":["Gemling Legionnaire — Contagion (Advanced Thaumaturgy)","Contagion","Base skill: Contagion"],
 "p100-gemling-quality-despair":["Gemling Legionnaire — Despair (Advanced Thaumaturgy)","Despair","Base skill: Despair"],
 "p100-gemling-quality-detonate-living":["Gemling Legionnaire — Detonate Living (Advanced Thaumaturgy)","Detonate_Living","Base skill: Detonate Living"],
 "p100-gemling-quality-ember-fusillade":["Gemling Legionnaire — Ember Fusillade (Advanced Thaumaturgy)","Ember_Fusillade","Base skill: Ember Fusillade"],
 "p100-gemling-quality-enfeeble":["Gemling Legionnaire — Enfeeble (Advanced Thaumaturgy)","Enfeeble","Base skill: Enfeeble"],
 "p100-gemling-quality-explosive-spear":["Gemling Legionnaire — Explosive Spear (Advanced Thaumaturgy)","Explosive_Spear","Base skill: Explosive Spear"],
 "p100-gemling-quality-falling-thunder":["Gemling Legionnaire — Falling Thunder (Advanced Thaumaturgy)","Falling_Thunder","Base skill: Falling Thunder"],
 "p100-gemling-quality-feral-invocation":["Gemling Legionnaire — Feral Invocation (Advanced Thaumaturgy)","Feral_Invocation","Base skill: Feral Invocation"],
 "p100-gemling-quality-flicker-strike":["Gemling Legionnaire — Flicker Strike (Advanced Thaumaturgy)","Flicker_Strike","Base skill: Flicker Strike"],
 "p100-gemling-quality-freezing-mark":["Gemling Legionnaire — Freezing Mark (Advanced Thaumaturgy)","Freezing_Mark","Base skill: Freezing Mark"],
 "p100-gemling-quality-frost-darts":["Gemling Legionnaire — Frost Darts (Advanced Thaumaturgy)","Frost_Darts","Base skill: Frost Darts"],
 "p100-gemling-quality-frost-wall":["Gemling Legionnaire — Frost Wall (Advanced Thaumaturgy)","Frost_Wall","Base skill: Frost Wall"],
 "p100-gemling-quality-frostbolt":["Gemling Legionnaire — Frostbolt (Advanced Thaumaturgy)","Frostbolt","Base skill: Frostbolt"],
 "p100-gemling-quality-frostflame-nova":["Gemling Legionnaire — Frostflame Nova (Advanced Thaumaturgy)","Frostflame_Nova","Base skill: Frostflame Nova"],
 "p100-gemling-quality-fury-of-the-mountain":["Gemling Legionnaire — Fury of the Mountain (Advanced Thaumaturgy)","Fury_of_the_Mountain","Base skill: Fury of the Mountain"],
 "p100-gemling-quality-glacial-bolt":["Gemling Legionnaire — Glacial Bolt (Advanced Thaumaturgy)","Glacial_Bolt","Base skill: Glacial Bolt"],
 "p100-gemling-quality-glacial-lance":["Gemling Legionnaire — Glacial Lance (Advanced Thaumaturgy)","Glacial_Lance","Base skill: Glacial Lance"],
 "p100-gemling-quality-hailstorm-rounds":["Gemling Legionnaire — Hailstorm Rounds (Advanced Thaumaturgy)","Hailstorm_Rounds","Base skill: Hailstorm Rounds"],
 "p100-gemling-quality-hammer-of-the-gods":["Gemling Legionnaire — Hammer of the Gods (Advanced Thaumaturgy)","Hammer_of_the_Gods","Base skill: Hammer of the Gods"],
 "p100-gemling-quality-hand-of-chayula":["Gemling Legionnaire — Hand of Chayula (Advanced Thaumaturgy)","Hand_of_Chayula","Base skill: Hand of Chayula"],
 "p100-gemling-quality-herald-of-blood":["Gemling Legionnaire — Herald of Blood (Advanced Thaumaturgy)","Herald_of_Blood","Base skill: Herald of Blood"],
 "p100-gemling-quality-ice-nova":["Gemling Legionnaire — Ice Nova (Advanced Thaumaturgy)","Ice_Nova","Base skill: Ice Nova"],
 "p100-gemling-quality-infernal-cry":["Gemling Legionnaire — Infernal Cry (Advanced Thaumaturgy)","Infernal_Cry","Base skill: Infernal Cry"],
 "p100-gemling-quality-leylines":["Gemling Legionnaire — Leylines (Advanced Thaumaturgy)","Leylines","Base skill: Leylines"],
 "p100-gemling-quality-lightning-rod":["Gemling Legionnaire — Lightning Rod (Advanced Thaumaturgy)","Lightning_Rod","Base skill: Lightning Rod"],
 "p100-gemling-quality-lightning-spear":["Gemling Legionnaire — Lightning Spear (Advanced Thaumaturgy)","Lightning_Spear","Base skill: Lightning Spear"],
 "p100-gemling-quality-lightning-warp":["Gemling Legionnaire — Lightning Warp (Advanced Thaumaturgy)","Lightning_Warp","Base skill: Lightning Warp"],
 "p100-gemling-quality-lunar-assault":["Gemling Legionnaire — Lunar Assault (Advanced Thaumaturgy)","Lunar_Assault","Base skill: Lunar Assault"],
 "p100-gemling-quality-oil-barrage":["Gemling Legionnaire — Oil Barrage (Advanced Thaumaturgy)","Oil_Barrage","Base skill: Oil Barrage"],
 "p100-gemling-quality-perfect-strike":["Gemling Legionnaire — Perfect Strike (Advanced Thaumaturgy)","Perfect_Strike","Base skill: Perfect Strike"],
 "p100-gemling-quality-projected-mirage":["Gemling Legionnaire — Projected Mirage (Advanced Thaumaturgy)","Projected_Mirage","Base skill: Projected Mirage"],
 "p100-gemling-quality-rapid-shot":["Gemling Legionnaire — Rapid Shot (Advanced Thaumaturgy)","Rapid_Shot","Base skill: Rapid Shot"],
 "p100-gemling-quality-rolling-slam":["Gemling Legionnaire — Rolling Slam (Advanced Thaumaturgy)","Rolling_Slam","Base skill: Rolling Slam"],
 "p100-gemling-quality-shockchain-arrow":["Gemling Legionnaire — Shockchain Arrow (Advanced Thaumaturgy)","Shockchain_Arrow","Base skill: Shockchain Arrow"],
 "p100-gemling-quality-skeletal-cleric":["Gemling Legionnaire — Skeletal Cleric (Advanced Thaumaturgy)","Skeletal_Cleric","Base skill: Skeletal Cleric"],
 "p100-gemling-quality-skeletal-reaver":["Gemling Legionnaire — Skeletal Reaver (Advanced Thaumaturgy)","Skeletal_Reaver","Base skill: Skeletal Reaver"],
 "p100-gemling-quality-skeletal-storm-mage":["Gemling Legionnaire — Skeletal Storm Mage (Advanced Thaumaturgy)","Skeletal_Storm_Mage","Base skill: Skeletal Storm Mage"],
 "p100-gemling-quality-skyfall":["Gemling Legionnaire — Skyfall (Advanced Thaumaturgy)","Skyfall","Base skill: Skyfall"],
 "p100-gemling-quality-spark":["Gemling Legionnaire — Spark (Advanced Thaumaturgy)","Spark","Base skill: Spark"],
 "p100-gemling-quality-spearfield":["Gemling Legionnaire — Spearfield (Advanced Thaumaturgy)","Spearfield","Base skill: Spearfield"],
 "p100-gemling-quality-spiral-volley":["Gemling Legionnaire — Spiral Volley (Advanced Thaumaturgy)","Spiral_Volley","Base skill: Spiral Volley"],
 "p100-gemling-quality-storm-wave":["Gemling Legionnaire — Storm Wave (Advanced Thaumaturgy)","Storm_Wave","Base skill: Storm Wave"],
 "p100-gemling-quality-sunder":["Gemling Legionnaire — Sunder (Advanced Thaumaturgy)","Sunder","Base skill: Sunder"],
 "p100-gemling-quality-supercharged-slam":["Gemling Legionnaire — Supercharged Slam (Advanced Thaumaturgy)","Supercharged_Slam","Base skill: Supercharged Slam"],
 "p100-gemling-quality-thunderous-leap":["Gemling Legionnaire — Thunderous Leap (Advanced Thaumaturgy)","Thunderous_Leap","Base skill: Thunderous Leap"],
 "p100-gemling-quality-tornado":["Gemling Legionnaire — Tornado (Advanced Thaumaturgy)","Tornado","Base skill: Tornado"],
 "p100-gemling-quality-twister":["Gemling Legionnaire — Twister (Advanced Thaumaturgy)","Twister","Base skill: Twister"],
 "p100-gemling-quality-unearth":["Gemling Legionnaire — Unearth (Advanced Thaumaturgy)","Unearth","Base skill: Unearth"],
 "p100-gemling-quality-voltaic-mark":["Gemling Legionnaire — Voltaic Mark (Advanced Thaumaturgy)","Voltaic_Mark","Base skill: Voltaic Mark"],
 "p100-gemling-quality-vulnerability":["Gemling Legionnaire — Vulnerability (Advanced Thaumaturgy)","Vulnerability","Base skill: Vulnerability"],
 "p100-gemling-quality-walking-calamity":["Gemling Legionnaire — Walking Calamity (Advanced Thaumaturgy)","Walking_Calamity","Base skill: Walking Calamity"],
 "p100-gemling-quality-wave-of-frost":["Gemling Legionnaire — Wave of Frost (Advanced Thaumaturgy)","Wave_of_Frost","Base skill: Wave of Frost"],
 "p100-gemling-quality-whirling-slash":["Gemling Legionnaire — Whirling Slash (Advanced Thaumaturgy)","Whirling_Slash","Base skill: Whirling Slash"],
 "p100-gemling-quality-whirlwind-lance":["Gemling Legionnaire — Whirlwind Lance (Advanced Thaumaturgy)","Whirlwind_Lance","Base skill: Whirlwind Lance"],
 "p100-gemling-quality-wind-blast":["Gemling Legionnaire — Wind Blast (Advanced Thaumaturgy)","Wind_Blast","Base skill: Wind Blast"],
 "p100-gemling-quality-wind-dancer":["Gemling Legionnaire — Wind Dancer (Advanced Thaumaturgy)","Wind_Dancer","Base skill: Wind Dancer"],
 "p100-new-blood-barbs":["Blood Mage — Blood Barbs","Blood_Barbs","Blood Barbs"],
 "p100-new-chayulas-gift":["Acolyte of Chayula — Chayula’s Gift","Chayulas_Gift","Chayula's Gift"],
 "p100-new-invoker-blizzard":["Invoker — I am the Blizzard…","I_am_the_Blizzard...","I am the Blizzard..."],
 "p100-new-invoker-elemental-expression":["Invoker — Elemental Expression","Elemental_Expression","Elemental Expression"],
 "p100-new-invoker-protect":["Invoker — …and Protect me from Harm","#passive-node=65173","...and Protect me from Harm"],
 "p100-new-invoker-rage":["Invoker — Unbound Avatar","Unbound_Avatar","Unbound Avatar"],
 "p100-new-invoker-thunder":["Invoker — I am the Thunder…","I_am_the_Thunder...","I am the Thunder..."],
 "p100-new-lich-price-of-power":["Lich — Price of Power","Price_of_Power","Price of Power"],
 "p100-new-martial-artist-hollow-form":["Martial Artist — Hollow Form","Hollow_Form","Hollow Form"],
 "p100-new-pathfinder-running-assault":["Pathfinder — Running Assault","Running_Assault","Running Assault"],
 "p100-new-pathfinder-sustainable-practices":["Pathfinder — Sustainable Practices","Sustainable_Practices","Sustainable Practices"],
 "p100-new-ritualist-blood-boil":["Ritualist — Blood Boil","Blood_Boil","Blood Boil"],
 "p100-new-ruzhans-gambit":["Disciple of Varashta — Ruzhan’s Gambit","Ruzhans_Gambit","Ruzhan's Gambit"],
 "p100-new-sanguine-tides":["Blood Mage — Sanguine Tides","Sanguine_Tides","Sanguine Tides"],
 "p100-new-shared-teachings":["Acolyte of Chayula — Shared Teachings","Shared_Teachings","Shared Teachings"],
 "p100-new-spirit-walker-primal-bounty":["Spirit Walker — Primal Bounty","Primal_Bounty","Primal Bounty"],
 "p100-new-unravelling":["Acolyte of Chayula — The Unravelling","Unravelling","Unravelling"],
 "p100-pathfinder-bleeding-concoction":["Pathfinder — Bleeding Concoction","Bleeding_Concoction","Bleeding Concoction"],
 "p100-pathfinder-explosive-concoction":["Pathfinder — Explosive Concoction","Explosive_Concoction","Explosive Concoction"],
 "p100-pathfinder-fulminating-concoction":["Pathfinder — Fulminating Concoction","Fulminating_Concoction","Fulminating Concoction"],
 "p100-pathfinder-shattering-concoction":["Pathfinder — Shattering Concoction","Shattering_Concoction","Shattering Concoction"],
 "p100-rev1208-gemling-arc":["Gemling Legionnaire — Arc (Advanced Thaumaturgy)","Arc","Base skill: Arc"],
 "p100-rev1208-gemling-snap":["Gemling Legionnaire — Snap (Advanced Thaumaturgy)","Snap","Base skill: Snap"],
 "p100-rev1208-herald-of-the-dreamer":["Acolyte of Chayula — Herald of the Dreamer","Herald_of_the_Dreamer","Herald of the Dreamer"],
 "p100-rev1210-acidic-concoction":["Pathfinder — Acidic Concoction","Acidic_Concoction","Acidic Concoction"],
 "p100-rev1210-elemental-storm":["Stormweaver — Elemental Storm","Elemental_Storm","Elemental Storm"],
 "p100-rev1210-mind-phylacteries":["Ritualist — Mind Phylacteries","Mind_Phylacteries","Mind Phylacteries"],
 "p100-rev1210-wildwood-persistence":["Ritualist — Wildwood Persistence","Wildwood_Persistence","Wildwood Persistence"],
 "p100-spirit-walker-cathas-guidance":["Spirit Walker — The Catha's Guidance","The_Cathas_Guidance","The Catha's Guidance"],
 "p100-spirit-walker-morrigans-balance":["Spirit Walker — The Mórrigan's Balance","The_M%C3%B3rrigans_Balance","The Mórrigan's Balance"],
});
function renderSkillLookup(row){
 if(row.ver!=='1.0.0'||!row.id||Boolean(row.steamOnly)!==row.id.startsWith('sg-'))return '';
 const cards=row.cat==='Skills'?SKILL_LOOKUPS:row.cat==='Classes & Ascendancies'?ASCENDANCY_LOOKUPS:null;
 if(!cards||!Object.hasOwn(cards,row.id))return '';
 // The optional fourth tuple value marks exact named cards with a source icon.
 const [entity,path,customLabel,artOnCard]=cards[row.id];
 const label=customLabel??entity;
 if(row.entity!==entity)return '';
 const artwork=row.cat==='Skills'&&artOnCard===true&&!Object.hasOwn(GUIDE_ENTRY_ART_IDS,row.id);
 const link=path==='#passive-node=6088'||path==='#passive-node=65173'
  ?'<a class="entity-link entity-inline" href="'+path+'">'+esc(label)+' · GGG 1.0 preview</a>'
  :entityAnchor({url:'https://poe2db.tw/us/'+path},label+' on PoE2DB'+(artwork?' · Artwork':''),true);
 const credit=artwork?'<span class="source-tag">Art: Grinding Gear Games</span>':'';
 return '<div class="entity-refs" data-skill-lookup'+(artwork?' data-skill-art-source':'')+'>'+link+credit+'</div>';
}

// Changes without an individual card use wording players can find in the 1.0 notes.
const SKILL_SOURCE_HINTS=Object.freeze({
 "p100-gemling-quality-projected-mirage":["Gemling Legionnaire — Projected Mirage (Advanced Thaumaturgy)","Now Projected Mirage, Now has"],
 "p100-new-gore-spike":["Blood Mage — Gore Spike","The Gore Spike Ascendancy Passive Skill"],
 "p100-new-inner-turmoil":["Acolyte of Chayula — Inner Turmoil","The Inner Turmoil Ascendancy Passive Skill"],
 "p100-new-martial-artist-fists-area":["Martial Artist — Fist of Stone area","The Area of Effect for Attacks Modifier"],
 "p100-new-martial-artist-fists-crit":["Martial Artist — Fist of Stone critical chance","The Base Critical Hit Chance Modifier"],
 "p100-new-martial-artist-fists-es":["Martial Artist — Fist of Stone recharge","The faster start of Energy Shield Recharge Modifier"],
 "p100-new-martial-artist-fists-level":["Martial Artist — Fist of Stone per-level modifiers","Explicit and Implicit Modifiers that were per 1 Player level"],
});
function skillLookupDisplay(row){
 if(row.ver!=='1.0.0'||row.cat!=='Classes & Ascendancies'||row.source_url!=='https://poe2db.tw/us/Version_1.0.0'||!Object.hasOwn(SKILL_SOURCE_HINTS,row.id))return row;
 const [entity,phrase]=SKILL_SOURCE_HINTS[row.id];
 if(row.entity!==entity)return row;
 if(row.id!=='p100-gemling-quality-projected-mirage')return row.source_passage?row:{...row,source_passage:phrase};
 // The mirror no longer contains the old fragment. Keep the original alias in Search.
 if(row.source_passage!=='Mirage Archer, now Projected Mirage: Now has')return row;
 const stale=row.source_url+'#:~:text='+encodeURIComponent(row.source_passage);
 return {...row,source_passage:phrase,references:row.references?.filter(r=>r.kind!=='patch'||r.url!==stale)};
}

// Exact external card references only. These do not verify stats, approve reuse,
// or supply any URL to the image loader.
const RETIRED_SUPPORT_ART=Object.freeze({
 "p100-sup-rem-armour-break-i":["Armour Break I","Retired gem"],
 "p100-sup-rem-armour-break-ii":["Armour Break II","Retired gem"],
 "p100-sup-rem-armour-break-iii":["Armour Break III","Retired gem"],
 "p100-sup-rem-rapid-attacks-iii":["Rapid Attacks III","Listed as Frantic Rapid Attacks. Availability unclear."],
});
const SUPPORT_CARD_REFERENCES=Object.freeze({
 "p100-support-review-amanamu-s-tithe":["Amanamu's Tithe","Amanamu's Tithe","Amanamus_Tithe"],
 "p100-support-review-jagged-ground-i":["Jagged Ground I","Jagged Ground","Jagged_Ground"],
 "p100-checked-olroth-s-conviction":["Olroth's Conviction","Olroth's Conviction","Olroths_Conviction"],
 "p100-support-review-uul-netol-s-embrace":["Uul Netol's Embrace","Uul-Netol's Embrace","Uul-Netols_Embrace"],
 "p100-support-review-behead-i":["Behead I","Behead I","Behead_I"],
 "p100-support-review-blinding-potency":["Blinding Potency","Blinding Potency","Blinding_Potency"],
 "p100-support-review-chaos-attunement":["Chaos Attunement","Chaos Attunement","Chaos_Attunement"],
 "p100-support-review-charged-sparks":["Charged Sparks","Charged Sparks","Charged_Sparks"],
 "p100-support-review-cold-exposure":["Cold Exposure","Cold Exposure","Cold_Exposure"],
 "p100-support-review-crescendo-ii":["Crescendo II","Crescendo II","Crescendo_II"],
 "p100-support-review-encroaching-ground":["Encroaching Ground","Encroaching Ground","Encroaching_Ground"],
 "p100-support-review-enduring-impact-i":["Enduring Impact I","Enduring Impact I","Enduring_Impact_I"],
 "p100-support-review-enduring-impact-ii":["Enduring Impact II","Enduring Impact II","Enduring_Impact_II"],
 "p100-support-review-gambleshot":["Gambleshot","Gambleshot","Gambleshot"],
 "p100-support-review-heightened-charges":["Heightened Charges","Heightened Charges","Heightened_Charges"],
 "p100-support-review-holy-descent":["Holy Descent","Holy Descent","Holy_Descent"],
 "p100-support-review-polar-sparks":["Polar Sparks","Polar Sparks","Polar_Sparks"],
 "p100-support-review-practical-magic-i":["Practical Magic I","Practical Magic","Practical_Magic"],
 "p100-support-review-punch-through":["Punch Through","Punch Through","Punch_Through"],
 "p100-support-review-pursuit-iii":["Pursuit III","Pursuit III","Pursuit_III"],
 "p100-support-review-rapid-attacks-ii":["Rapid Attacks II","Rapid Attacks II","Rapid_Attacks_II"],
 "p100-support-review-rearm-i":["Rearm I","Rearm I","Rearm_I"],
 "p100-support-review-rearm-ii":["Rearm II","Rearm II","Rearm_II"],
 "p100-support-review-retaliate-i":["Retaliate I","Retaliate I","Retaliate_I"],
 "p100-support-review-retaliate-ii":["Retaliate II","Retaliate II","Retaliate_II"],
 "p100-support-review-retreat-iii":["Retreat III","Retreat III","Retreat_III"],
 "p100-support-review-rip":["Rip","Rip","Rip"],
 "p100-support-review-rising-tempest":["Rising Tempest","Rising Tempest","Rising_Tempest"],
 "p100-support-review-searing-flame-i":["Searing Flame I","Searing Flame I","Searing_Flame_I"],
 "p100-support-review-searing-flame-ii":["Searing Flame II","Searing Flame II","Searing_Flame_II"],
 "p100-support-review-spectral-volley":["Spectral Volley","Spectral Volley","Spectral_Volley"],
 "p100-support-review-splinter-totem-i":["Splinter Totem I","Splinter Totem I","Splinter_Totem_I"],
 "p100-support-review-splinter-totem-ii":["Splinter Totem II","Splinter Totem II","Splinter_Totem_II"],
 "p100-support-review-stoicism-i":["Stoicism I","Stoicism I","Stoicism_I"],
 "p100-support-review-stoicism-ii":["Stoicism II","Stoicism II","Stoicism_II"],
 "p100-support-review-stomping-ground":["Stomping Ground","Stomping Ground","Stomping_Ground"],
 "p100-support-review-stormfire":["Stormfire","Stormfire","Stormfire"],
 "p100-support-review-streamlined-rounds":["Streamlined Rounds","Streamlined Rounds","Streamlined_Rounds"],
 "p100-support-review-subjugation":["Subjugation","Subjugation","Subjugation"],
 "p100-support-review-supercritical":["Supercritical","Supercritical","Supercritical"],
 "p100-support-review-swift-affliction-i":["Swift Affliction I","Swift Affliction I","Swift_Affliction_I"],
 "p100-support-review-swift-affliction-ii":["Swift Affliction II","Swift Affliction II","Swift_Affliction_II"],
 "p100-support-review-tectonic-slams":["Tectonic Slams","Tectonic Slams","Tectonic_Slams"],
 "p100-support-review-thrill-of-the-kill-i":["Thrill of the Kill I","Thrill of the Kill I","Thrill_of_the_Kill_I"],
 "p100-support-review-thrill-of-the-kill-ii":["Thrill of the Kill II","Thrill of the Kill II","Thrill_of_the_Kill_II"],
 "p100-support-review-vanguard-i":["Vanguard I","Vanguard I","Vanguard_I"],
 "p100-support-review-vanguard-ii":["Vanguard II","Vanguard II","Vanguard_II"],
 "p100-support-review-volcanic-eruption":["Volcanic Eruption","Volcanic Eruption","Volcanic_Eruption"],
 "p100-support-review-volt":["Volt","Volt","Volt"],
 "p100-support-review-window-of-opportunity-ii":["Window of Opportunity II","Window of Opportunity II","Window_of_Opportunity_II"],
 "p100-support-review-withering-touch":["Withering Touch","Withering Touch","Withering_Touch"],
 "p100-support-review-ratha-s-assault":["Ratha's Assault","Ratha's Assault","Rathas_Assault"],
 "p100-support-review-styrn-s-mountain":["Styrn's Mountain","Styrn's Mountain","Styrns_Mountain"],
 "p100-support-review-tasalio-s-rhythm":["Tasalio's Rhythm","Tasalio's Rhythm","Tasalios_Rhythm"],
 "p100-support-review-uhtred-s-rite":["Uhtred's Rite","Uhtred's Rite","Uhtreds_Rite"],
 "p100-support-review-vorana-s-siege":["Vorana's Siege","Vorana's Siege","Voranas_Siege"],
 "p100-support-review-xibaqua-s-rending":["Xibaqua's Rending","Xibaqua's Rending","Xibaquas_Rending"],
 "p100-support-review-armour-demolish-i":["Armour Demolish I","Armour Demolisher I","Armour_Demolisher_I"],
 "p100-support-review-armour-demolish-ii":["Armour Demolish II","Armour Demolisher II","Armour_Demolisher_II"],
 "p100-sup-new-inner-rage":["Inner Rage","Inner Rage","Inner_Rage"],
 "p100-sup-new-elemental-penetration":["Elemental Penetration","Elemental Penetration",ELEMENTAL_PENETRATION_CARD,"Vaal Tools"],
 "p100-sup-11":["Projectile Acceleration I","Projectile Acceleration","Projectile_Acceleration"],
 "p100-sup-remnant-potency-i":["Remnant Potency I","Remnant Potency","Remnant_Potency"],
 "p100-sup-remnant-resonance":["Remnant Resonance","Remnant Resonance","Remnant_Resonance"]
});
// Direct artwork links only. PoE2DB Support_Gems entries matched by exact name and
// metadata to RePoE 1.0.0.4 (70f3cab9): skill_gems for regulars, base_items for Lineage.
const SUPPORT_ICON_LINKS=Object.freeze({
 "p100-sup-new-inner-rage":["Inner Rage","deathsfurysupport"],
 "p100-sup-new-elemental-penetration":["Elemental Penetration","coldpenetrationsupport"],
 "p100-support-review-armour-demolish-i":["Armour Demolish I","increasedarmourbreaksupport"],
 "p100-support-review-armour-demolish-ii":["Armour Demolish II","increasedarmourbreaksupport"],
 "p100-support-review-embitter":["Embitter","embittersupport"],
 "p100-sup-creeping-chill":["Creeping Chill","creepingchillsupport"],
 "p100-sup-deadly-resolve":["Deadly Resolve","dangerousresolvesupport"],
 "p100-sup-delayed-reaction":["Delayed Reaction","delayedreactionsupport"],
 "p100-sup-haemocrystals":["Haemocrystals","haemocrystalssupport"],
 "p100-sup-harmonic-remnants-i":["Harmonic Remnants I","rushedremnantssupport"],
 "p100-sup-harmonic-remnants-ii":["Harmonic Remnants II","rushedremnantssupport"],
 "p100-sup-remnant-potency-i":["Remnant Potency I","interludesupport"],
 "p100-sup-remnant-resonance":["Remnant Resonance","interludesupport"],
 "p100-sup-ricochet-i":["Ricochet I","terrainchainsupport"],
 "p100-sup-ricochet-ii":["Ricochet II","terrainchainsupport"],
 "p100-sup-skittering-stone-i":["Skittering Stone I","skitteringstone"],
 "p100-sup-skittering-stone-ii":["Skittering Stone II","skitteringstone"],
 "p100-support-review-behead-i":["Behead I","beheadsupport"],
 "p100-support-review-blinding-potency":["Blinding Potency","blindsupport"],
 "p100-support-review-chaos-attunement":["Chaos Attunement","addedchaosdamagesupport"],
 "p100-support-review-cold-exposure":["Cold Exposure","coldexposuresupport"],
 "p100-support-review-crescendo-ii":["Crescendo II","extendedcombo"],
 "p100-support-review-charged-sparks":["Charged Sparks","empoweredsparks"],
 "p100-support-review-polar-sparks":["Polar Sparks","empoweredsparks"],
 "p100-support-review-encroaching-ground":["Encroaching Ground","expandinggroundsupport"],
 "p100-support-review-enduring-impact-i":["Enduring Impact I","enduranceonheavystunsupport"],
 "p100-support-review-enduring-impact-ii":["Enduring Impact II","enduranceonheavystunsupport"],
 "p100-support-review-gambleshot":["Gambleshot","gambleshotsupport"],
 "p100-support-review-heightened-charges":["Heightened Charges","potencysupport"],
 "p100-support-review-holy-descent":["Holy Descent","holydescentsupport"],
 "p100-support-review-jagged-ground-i":["Jagged Ground I","jaggedgroundsupport"],
 "p100-support-review-practical-magic-i":["Practical Magic I","stunningmagic"],
 "p100-support-review-punch-through":["Punch Through","punchthroughsupport"],
 "p100-support-review-pursuit-iii":["Pursuit III","pursuitsupport"],
 "p100-support-review-rapid-attacks-ii":["Rapid Attacks II","fasterattack"],
 "p100-support-review-ratha-s-assault":["Ratha's Assault","Azadian",true],
 "p100-support-review-rearm-i":["Rearm I","rearmsupport"],
 "p100-support-review-rearm-ii":["Rearm II","rearmsupport"],
 "p100-support-review-subjugation":["Subjugation","temperedvaloursupport"],
 "p100-support-review-retaliate-i":["Retaliate I","steelynervesupport"],
 "p100-support-review-retaliate-ii":["Retaliate II","steelynervesupport"],
 "p100-support-review-retreat-iii":["Retreat III","retreatingassaultsupport"],
 "p100-support-review-rip":["Rip","ripsupport"],
 "p100-support-review-rising-tempest":["Rising Tempest","tempesttemposupport"],
 "p100-support-review-selfless-remnants":["Selfless Remnants","figureheadsupport"],
 "p100-support-review-splinter-totem-i":["Splinter Totem I","splintertotemsupport"],
 "p100-support-review-splinter-totem-ii":["Splinter Totem II","splintertotemsupport"],
 "p100-support-review-stoicism-i":["Stoicism I","nofearsupport"],
 "p100-support-review-stoicism-ii":["Stoicism II","nofearsupport"],
 "p100-support-review-stomping-ground":["Stomping Ground","stompinggroundsupport"],
 "p100-support-review-stormfire":["Stormfire","stormfiresupport"],
 "p100-support-review-streamlined-rounds":["Streamlined Rounds","autoshotgunsupport"],
 "p100-support-review-styrn-s-mountain":["Styrn's Mountain","KnightsLegacy",true],
 "p100-support-review-supercritical":["Supercritical","increasedcritdamagesupport"],
 "p100-support-review-swift-affliction-i":["Swift Affliction I","swiftafflictionsupport"],
 "p100-support-review-swift-affliction-ii":["Swift Affliction II","swiftafflictionsupport"],
 "p100-support-review-tasalio-s-rhythm":["Tasalio's Rhythm","LineageTasalio",true],
 "p100-support-review-tectonic-slams":["Tectonic Slams","cascadingslams"],
 "p100-support-review-thrill-of-the-kill-i":["Thrill of the Kill I","thrillofthekillsupport"],
 "p100-support-review-thrill-of-the-kill-ii":["Thrill of the Kill II","thrillofthekillsupport"],
 "p100-support-review-uhtred-s-rite":["Uhtred's Rite","UthredsChalice",true],
 "p100-support-review-uul-netol-s-embrace":["Uul Netol's Embrace","LineageUulNetol",true],
 "p100-support-review-vanguard-i":["Vanguard I","guardonstunsupport"],
 "p100-support-review-vanguard-ii":["Vanguard II","guardonstunsupport"],
 "p100-support-review-volcanic-eruption":["Volcanic Eruption","volcaniceruptionsupport"],
 "p100-support-review-volt":["Volt","voltsupport"],
 "p100-support-review-vorana-s-siege":["Vorana's Siege","VoranasSiege",true],
 "p100-support-review-window-of-opportunity-ii":["Window of Opportunity II","windowofopportunitysupport"],
 "p100-support-review-withering-touch":["Withering Touch","witheringtouchsupport"],
 "p100-support-review-xibaqua-s-rending":["Xibaqua's Rending","LineageXibaqua",true],
});
// Both the catalogue and Support details use only locally pinned links. Never fetch these icons.
function iconReferences(name,icons,version,support=false){
 const refs=document.createElement('div');
 refs.className='entity-refs';
 if(support)refs.dataset.supportIcon='';
 else refs.dataset.itemIconLinks='';
 const span=text=>{const s=document.createElement('span');s.textContent=text;refs.append(s);};
 span(version==='0.5.5'?'0.5.5 artwork':'1.0 artwork');
 for(const [label,url] of icons){
  const a=document.createElement('a');
  a.textContent=label+' ↗';a.href=url;
  a.setAttribute('aria-label',support?label+' for '+name+' on PoE2DB':name+' · '+(icons.length===1?'View icon':label+' icon'));
  a.target='_blank';a.rel='noopener noreferrer';
  refs.append(a);
 }
 span('Artwork: Grinding Gear Games');
 return refs;
}
function renderSupportIconLink(row){
 if(row.ver!=='1.0.0'||row.cat!=='Support Gems'||row.steamOnly||!Object.hasOwn(SUPPORT_ICON_LINKS,row.id))return '';
 const [name,file,lineage]=SUPPORT_ICON_LINKS[row.id];
 if(row.entity!==name)return '';
 const folder=lineage?'Art/2DItems/Gems/New/NewSupport/Lineage/':'art/2dart/skillicons/support/4k/';
 const url='https://cdn.poe2db.tw/image/'+folder+file+'.webp';
 const label=lineage?'View gem icon':'View skill icon';
 return iconReferences(name,[[label,url]],row.ver,true).outerHTML;
}
function renderSupportCardReference(row){
 if(row.cat!=="Support Gems"||row.ver!=="1.0.0")return "";
 const historical=Object.hasOwn(HISTORICAL_PENETRATION_ART,row.id)?HISTORICAL_PENETRATION_ART[row.id]:null;
 if(historical&&row.entity===historical[0]){
  const [,name,url]=historical;
  const ref=row.references?.find(ref=>ref.kind==="history"&&ref.name===name&&ref.url===url);
  if(!ref)return "";
  return '<div class="entity-refs" data-support-art-reference>'+entityAnchor({...ref,kind:"exact-historical-support-art"},name+' artwork (before 1.0) on Exile Nexus',true)
   +'<small>Artwork: Grinding Gear Games · Retired gem</small></div>';
 }
 const retired=Object.hasOwn(RETIRED_SUPPORT_ART,row.id)?RETIRED_SUPPORT_ART[row.id]:null;
 if(retired&&row.entity===retired[0]){
  const [name,note]=retired;
  const ref=row.references?.find(ref=>ref.kind==="history"&&/^https:\/\/poe2db\.tw\/us\/[A-Za-z0-9_]+$/.test(ref.url));
  if(!ref)return "";
  return '<div class="entity-refs" data-support-art-reference>'+entityAnchor(ref,name+' artwork on PoE2DB',true)
   +'<small>Artwork: Grinding Gear Games · '+esc(note)+'</small></div>';
 }
 if(!Object.hasOwn(SUPPORT_CARD_REFERENCES,row.id))return "";
 const [expected,card,source,provider="PoE2DB"]=SUPPORT_CARD_REFERENCES[row.id];
 if(row.entity!==expected)return "";
 const exact=source===ELEMENTAL_PENETRATION_CARD;
 const href=exact?source:"https://poe2db.tw/us/"+source;
 const naming=row.id==="p100-support-review-practical-magic-i"
  ?"PoE2DB lists the card without a rank. Its 1.0 history names Practical Magic I."
  :card===expected?"":"Listed as “"+card+"” on PoE2DB.";
 return '<div class="entity-refs" data-support-card-reference>'+entityAnchor({url:href,kind:exact?"exact-support-card":undefined},card+" card on "+provider,true)
  +(naming?'<small>'+esc(naming)+'</small>':"")+'</div>';
}

// Versioned, on-demand numerical properties. Never infer missing levels or DPS.
const NUMERIC_PROFILE_ASSETS = false;
const numericBundleCache=new Map();
const numericStateLabels={changed:"Changed",unchanged:"Unchanged",newly_disclosed:"Newly disclosed / no prior value",removed:"Removed",reworked:"Reworked; not a direct comparison"};
function gemStatStateLabel(stat){
 const state=numericStateLabels[stat.state]||stat.state;
 if(stat.state!=='changed')return state;
 const {previous,current}=stat;
 if(Number.isFinite(previous)&&Number.isFinite(current)){
  if(current>previous)return 'Higher value';
  if(current<previous)return 'Lower value';
 }
 const isRange=value=>Array.isArray(value)&&value.length===2&&value.every(Number.isFinite)&&value[0]<=value[1];
 if(isRange(previous)&&isRange(current)){
  const [lo,hi]=previous,[nextLo,nextHi]=current;
  if(nextLo>=lo&&nextHi>=hi&&(nextLo>lo||nextHi>hi))return 'Higher range';
  if(nextLo<=lo&&nextHi<=hi&&(nextLo<lo||nextHi<hi))return 'Lower range';
 }
 return state;
}
// The optional fourth field marks a reviewed quantity embedded in prose, not a gem level or version label.
const OBSERVED_CLIENT_050 = Object.freeze({
 "p050-sup-2-infernal-legion-iii":[["Legacy client data", "Supported minions take this much of their maximum life as fire damage per second", "10%"], ["Legacy client data", "Fire resistance granted to supported minions", "+20%"], ["Legacy client data", "Supported minions ignite enemies within 2 metres as though dealing base fire damage equal to this share of the minion’s maximum life", "10%"]],
 "p050-sup-2-overextend":[["Existing copies", "More critical damage bonus for supported skills", "30%"], ["Existing copies", "You are Dazed after a critical strike with the supported skill", "5 seconds"]],
 "p050-sup-2-shock-conduction-ii":[["Legacy client data", "Hits from supported skills always Shock Drenched targets.", ""], ["Legacy client data", "Shocking hits from supported skills have this chance to also Shock other enemies within 2.5 metres", "50%"]],
 "p050-sk-2-pounce":[["Spirit gem", "The export lists separate main Pounce, Pounce support, mark, and wolf-summon components. The official cooldown note does not establish whether they share a cooldown.", ""]],
 'p050-sk-2-lightning-arrow':[['Projectile','Physical damage converted to lightning','80%'],['Beam','Physical damage converted to lightning','100%']],
 'p050-sk-1-spell-totem':[['Summon','Mana at gem level 1','18'],['Summon','Mana at gem level 20','121']],
 'p050-sk-1-mirage-archer':[['Spawn','Duration at gem level 1','5.05 seconds'],['Spawn','Duration at gem level 20','6 seconds']],
 'p050-sk-1-mirage-deadeye':[['Spawn','Duration at gem level 1','4.05 seconds'],['Spawn','Duration at gem level 20','5 seconds']],
 "p050-sup-1":[["Support", "Stored seals are expended to repeat self-cast spells; excludes skills with cooldowns or seals.", ""]],
 "p050-sup-1-expand":[["Support", "Spending seals enlarges the area of self-cast spells; excludes channelled skills and skills with cooldowns or seals.", ""]],
 "p050-sup-1-rage-i":[["Support", "Supported melee hits generate Rage; amount not stated.", ""]],
 "p050-sup-1-rage-ii":[["Support", "Supported melee hits generate Rage; the description does not distinguish this tier’s amount from the earlier tier.", ""]],
 "p050-sup-1-rage-iii":[["Support", "Melee hits generate Rage, and attacks are faster while you or the supported minion are below maximum Rage; sizes of the bonuses are not stated.", ""]],
 "p050-sup-1-advancing-storm":[["Support", "A supported storm starts at the user and moves toward the target; rate not stated.", ""]],
 "p050-sup-1-morgana-s-tempest":[["Support", "Raises the storm limit and moves storms quickly from user to target, with reduced effectiveness; excludes triggered skills. No magnitude stated.", ""]],
 "p050-sup-1-minion-splash-i":[["Support", "Adds splash to the Strikes of minions created by the supported skill; no range or damage stated.", ""]],
 "p050-sup-1-minion-splash-ii":[["Support", "Adds splash and increases the area of the Strikes of minions created by the supported skill; no radius or damage stated.", ""]],
 "p050-uni-1":[["Support", "While the supported persistent buff is active, you periodically grant Guard to allies within your Presence; no period or amount stated.", ""]],
 "p050-uni-1-eonyr-s-thunder":[["Support", "Lightning damage from supported skills can Electrocute, but supported skills cannot Shock. Enemies slain while Electrocuted by supported skills explode for lightning damage based on their maximum life; the fraction is not stated.", ""]],
 "p050-uni-1-medved-s-felling":[["Support", "Your supported melee attacks gain Rage on hit and get faster with Rage, but using them costs life based on Rage; no scaling stated.", ""]],
 "p050-uni-1-m-rrigan-s-insight":[["Support", "Supported skills that hit deal more damage and trigger Nature’s Exchange on consuming an enemy’s Freeze; excludes skills that already consume Freeze. Trigger details not supplied.", ""]],
 "p050-uni-1-uhtred-s-rite":[["Support", "Supported cooldown skills grant Overflowing Chalice on use, with more damage during a life flask effect and greater mana-cost efficiency during a mana flask effect. Magnitudes not stated.", ""]],
 "p050-uni-1-uhtred-s-constellation":[["Support", "Non-instant cooldown skills gain 2 additional cooldown uses and deal more damage per distinct cooldown skill used recently; damage magnitude not stated.", "", true]],
 "p050-uni-1-vruun-s-inevitability":[["Support", "Other melee Strikes build Combo; the supported attack spends it for increased area. It cannot support skills that already gain Combo or modify minions’ skills. No threshold or scaling stated.", ""]],
});
const OBSERVED_CLIENT_1002=Object.freeze({
 "p100-sup-new-meginord-s-pride":[["Glory cost","Supported skills require 30 Glory."],["Glory generation","Hits with supported Attacks generate Glory equal to 50% of the enemy’s Monster Power."],["Damage","Supported skills deal 20% more Damage."]],
 "p100-sup-new-viridi-s-lead":[["Companion critical hit chance","For each recent critical strike you made with an Attack, supported companions have 10% increased Critical Hit Chance, up to 100%."],["Companion critical bonus","For each recent critical strike you made with an Attack, supported companions have 5% increased Critical Bonus, up to 50%."]],
 "p100-sup-new-chain-reaction":[["Trap damage","Supported skills deal 25% less Trap Damage."],["Leaving Stealth","Supported skills deal 10% more Damage for each trap triggered earlier in the sequence when you leave Stealth."]],
 "p100-sup-new-escalating-totems":[["Totem skill speed","Totems from supported skills gain 5% increased Skill Speed per second they’ve existed, up to 20%."],["Totem duration","30% increased Totem Duration."]],
 "p100-sup-new-growing-storm":[["Storm area","Supported Storm skills gain 10% increased area of effect per second, up to 100%."]],
 "p100-sup-new-from-the-icy-brink":[["Damage as extra Cold","Recently revived supported minions gain 40% of Damage as extra Cold Damage."],["Freeze buildup","Recently revived supported minions cause 200% more Freeze Buildup."],["Cold conversion","Recently revived supported minions convert 100% of Physical Damage to Cold Damage."]],
 "p100-sup-new-durability-ii":[["Object hits","Objects created by supported skills can be hit 3 additional times."]],
 "p100-sup-new-calculated-traps":[["Trap damage","Supported skills deal 15% more Trap Damage."]],
 'p100-sup-new-abundant-remnants-i':[["Supported skills", "25% chance to create an additional Remnant."]],
 'p100-sup-new-abundant-remnants-ii':[["Supported skills", "35% chance to create an additional Remnant."]],
 'p100-sup-new-hyrri-s-draw':[["Supported skills", "Fire 2 additional projectiles, with 20% less Skill Speed and 20% less Projectile Speed."]],
 'p100-sup-new-decay':[["Supported skills", "Inflict 100% more Decay and deal 25% less Damage."]],
 'p100-sup-new-elemental-penetration':[["Supported skills", "Penetrate 30% of enemy Elemental Resistances."]],
 'p100-sup-new-ancestral-advantage':[["Supported skills", "Consuming Parried with a supported skill Ancestrally Boosts your next Strike or Slam, no more than once every 2 seconds."]],
 'p100-sup-new-innocence-s-ambition':[["Supported projectiles", "Deal 20–30 added Fire Damage if they pierce an Ignited enemy."]],
 'p100-sup-new-lundara-s-gale':[["Supported Storm skills", "Trigger Gale every 2.5 seconds."],["Gale’s Twisters","Gale’s Twisters last 2 seconds. Twisters fired from the same trigger can hit the same target no more than once every 0.66 seconds."]],
 'p100-sup-rem-rapid-attacks-iii':[
  ['Name in the game files','Frantic Rapid Attacks. The patch notes’ acquisition and rename lines still leave availability and legacy copies unverified.'],
  ['Supported skills','35% increased Attack Speed; 50% less Damage.']
 ],

});
const OBSERVED_CLIENT_1002_ACTIVE_SOURCES=Object.freeze([
 ['English item names','A1/statdescriptions.bundle.bin'],['Gem identity data','78/statdescriptions.bundle.bin'],['Gem effect identities','A0/statdescriptions.bundle.bin'],
 ['Granted effects and cost types','5D/balance.datc64.bundle.bin'],['Per-level costs','32/balance.datc64.bundle.bin']
]);
const OBSERVED_CLIENT_1002_EXTRA_SUPPORT_IDS=new Set(["p100-sup-new-meginord-s-pride","p100-sup-new-viridi-s-lead","p100-sup-new-chain-reaction","p100-sup-new-escalating-totems","p100-sup-new-growing-storm","p100-sup-new-from-the-icy-brink","p100-sup-new-durability-ii","p100-sup-new-calculated-traps"]);
const OBSERVED_CLIENT_1002_EXTRA_SUPPORT_SOURCES=Object.freeze([
 ['English item names','A1/statdescriptions.bundle.bin'],['Gem identity data','78/statdescriptions.bundle.bin'],['Gem effect identities','A0/statdescriptions.bundle.bin'],
 ['Granted effects','5D/balance.datc64.bundle.bin'],['Support stat data','D0/balance.datc64.bundle.bin'],['Stat identities','28/balance.datc64.bundle.bin'],['Support descriptions','25/statdescriptions.bundle.bin']
]);
const OBSERVED_CLIENT_1002_ACTIVE_STAT_SOURCES=Object.freeze([
 ['Skill stat sets','D0/balance.datc64.bundle.bin'],['Skill stat identities','28/balance.datc64.bundle.bin'],['English skill stat descriptions','4C/statdescriptions.bundle.bin']
]);
const OBSERVED_CLIENT_1002_ACTIVE_STAT_IDS=new Set(["p100-sk-new-blade-conduit","p100-sk-new-worldcutter","p100-sk-new-ethereal-knives"]);
const OBSERVED_CLIENT_1002_ACTIVE_TRAP_IDS=new Set(["p100-sk-new-fire-trap","p100-sk-new-electrocution-trap"]);
const OBSERVED_CLIENT_05510=Object.freeze({
 "p100-checked-arc":["1.0.0",[["Gem level 5","14 Mana; 2–39 base Lightning Damage; chains 6 times."],["Gem level 20","81 Mana; 20–386 base Lightning Damage; chains 9 times."],["Gem level 30","208 Mana; 73–1,384 base Lightning Damage; chains 11 times."],["Base cast time","1.10 seconds. Lightning Infusion is separate: 6 additional chains and 200% more damage."]]],
 "p100-sk-19":["1.0.0",[["Gem level 3","7 Mana; 8–16 base Chaos Damage on hit; debuff deals 19.3 Chaos Damage per second."],["Gem level 20","57 Mana; 138–257 base Chaos Damage on hit; debuff deals 443.5 Chaos Damage per second."],["Gem level 30","145 Mana; 495–920 base Chaos Damage on hit; debuff deals 1,955.8 Chaos Damage per second."],["Base timing","0.80 seconds to cast; 4-second debuff."]]],
 "p100-sup-rem-rapid-attacks-iii":["1.0.0",[["Name in the older game files","Rapid Attacks III. The 1.0.0.2 observation uses Frantic Rapid Attacks for the same exact item ID."],["Single-level support","Supported Skills have 35% increased Attack Speed and deal 50% less Damage. Cost Multiplier: 100%."]]],
 "p040-sk-lightning-rod":["0.4.0",[["Mana cost","4 at gem level 1; 30 at 20; 62 at 30."],["Arrow limits","Maximum 10 active arrows; each arrow lasts up to 20 seconds and disappears after it is chained to 8 times."],["Burst","2-metre radius. Converts 100% of Physical Damage to Lightning Damage."]]],
 "p100-sk-sys3":["1.0.0",[["Gem level 20","Hits break 4,918 Armour."]]],
 "p100-sk-sys3-boneshatter":["1.0.0",[["Shockwave from a Unique","The shockwave deals 50% more damage with hits if it originates from a Unique enemy."]]],
 "p100-sk-sys3-earthquake":["1.0.0",[["Gem level 20","The aftershock has a 3-metre radius."]]],
 "p100-sk-2":["1.0.0",[["Poison cloud","The cloud lasts 6 seconds."]]],
 "p100-sk-5":["1.0.0",[["Icy Blast","The icy explosion has a 3-metre radius."]]],
 "p100-sk-15":["1.0.0",[["Reservation","Reserves 30 Spirit."]]],
 "p100-sk-18-explosive-grenade":["1.0.0",[["Damage conversion","Converts 80% of physical damage to fire."]]],
 "p100-sk-19-dark-effigy":["1.0.0",[["Gem level 20 projectile","The totem projectile deals 69–128 Chaos damage."]]],
 "p100-sk-20-hammer-of-the-gods":["1.0.0",[["Use requirement","Requires 20 Glory."]]],
 "p100-checked-flameblast":["1.0.0",[["Gem level 20","The base hit lists 244–367 Fire damage."]]],
 "p100-checked-eye-of-winter":["1.0.0",[["Gem level 20","The base hit lists 40–59 Cold damage."]]],
 "p100-sk-sys6-parry":["1.0.0",[["Parried target","The debuff makes the target take 50% more Attack damage."]]]
});
function renderHistoricalGemObservation(r){
 const match=Object.hasOwn(OBSERVED_CLIENT_05510,r.id)?OBSERVED_CLIENT_05510[r.id]:null;
 if(!match||r.ver!==match[0])return '';
 const pin='https://github.com/repoe-fork/poe2/blob/1905f2adc28e07848cb925605c24e2c8bbf82197/data/';
 const lines=match[1].map(([label,value])=>'<li><strong>'+esc(label)+':</strong> '+esc(value)+'</li>').join('');
 return '<details class="client-observation"><summary>From older game files (0.5.5.10)</summary><p>These numbers are from the 0.5.5.10 game files, not this card’s patch or 1.0.</p><ul>'+lines+'</ul><p>Historical sources: <a href="'+pin+'skill_gems.json">Gem identity</a> · <a href="'+pin+'skills.json">Numerical data</a></p></details>';
}
function renderObservedClientDetails(r){
 const historic=renderHistoricalGemObservation(r);
 if(r.ver==='1.0.0'&&Object.hasOwn(OBSERVED_CLIENT_1002,r.id)){
  const lines=OBSERVED_CLIENT_1002[r.id].map(([label,value])=>'<li><strong>'+esc(label)+':</strong> '+esc(value)+'</li>').join('');
  const cdn='https://patch-poe2.poecdn.com/1.0.0.2/Bundles2/Folders/data/';
  const paths=OBSERVED_CLIENT_1002_ACTIVE_STAT_IDS.has(r.id)?[...OBSERVED_CLIENT_1002_ACTIVE_SOURCES,...OBSERVED_CLIENT_1002_ACTIVE_STAT_SOURCES]:OBSERVED_CLIENT_1002_ACTIVE_TRAP_IDS.has(r.id)?OBSERVED_CLIENT_1002_ACTIVE_SOURCES:OBSERVED_CLIENT_1002_EXTRA_SUPPORT_IDS.has(r.id)?[
   ...OBSERVED_CLIENT_1002_EXTRA_SUPPORT_SOURCES,...(r.id==='p100-sup-new-escalating-totems'?[['General stat descriptions','F5/statdescriptions.bundle.bin']]:[])
  ]:r.id==='p100-sk-19'?[
   ['Cast data','5D/balance.datc64.bundle.bin'],['Per-level stat data','61/balance.datc64.bundle.bin'],['Debuff description','48/statdescriptions.bundle.bin'],['Damage descriptions','F5/statdescriptions.bundle.bin']
  ]:[['English item names','A1/statdescriptions.bundle.bin'],['Support stat data','D0/balance.datc64.bundle.bin'],['Support descriptions','25/statdescriptions.bundle.bin']];
  const scopedPaths=r.id==='p100-sup-new-lundara-s-gale'?[...paths,['Triggered skill identities','20/balance.datc64.bundle.bin'],['English Gale skill description','34/statdescriptions.bundle.bin']]:paths;
  const links=scopedPaths.map(([label,path])=>'<a href="'+cdn+path+'">'+label+'</a>').join(' · ');
  const current='<details class="client-observation"><summary>From the 1.0.0.2 game files</summary><ul>'+lines+'</ul><p>Source files (downloads): '+links+'</p></details>';
  return r.cat==='Support Gems'?current+historic:historic+current;
 }
 if(r.ver!=='0.5.0'||!Object.hasOwn(OBSERVED_CLIENT_050,r.id))return historic;
 const pin='https://github.com/repoe-fork/poe2/blob/ebf5f0eae9e880ea3eacbc8f2c65776e1fa4492d/data/';
 const fields=OBSERVED_CLIENT_050[r.id].map(([part,label,value])=>'<li><strong>'+esc(part)+':</strong> '+esc(label)+(value?' <strong>'+esc(value)+'</strong>':'')+'</li>').join('');
 return '<details class="client-observation"><summary>From the May 30 game files</summary><p>These are partial numbers from the May 30, 2026 game files, not a patch-note comparison.</p><ul>'+fields+'</ul><p><a href="'+pin+'skill_gems.json">Source for gem names</a> · <a href="'+pin+'skills.json">Source for skill numbers</a></p></details>';
}
const SKILL_PATCH_SCOPE=Object.freeze({
 "p100-sk-16": {
  "entity": "Killing Palm",
  "preview": "The cap is different in the 1.0.0.2 files. See both sources in Details.",
  "patch": "2–4 additional valid targets at gem levels 1–20 (previously uncapped).",
  "client": "The English 1.0.0.2 client data describes 3–5 additional cullable targets (not the total, including the first target). It disagrees with the published patch-note cap. We haven’t verified which applies in play."
 },
 "p100-sk-3": {
  "entity": "Galvanic Rounds",
  "preview": "The patch notes and client files disagree on projectile damage. See Details.",
  "patch": "30–190% projectile Attack Damage at gem levels 1–20, up from 10–36%. The notes say it can Shock, has 400% more chance to Shock, and its lightning beams match projectile damage and chain twice. It moves from tier 11 to tier 5; the listed Mana endpoints are 2 and 18.",
  "client": "The pinned 1.0.0.2 projectile field disagrees at level 20. The client table below shows only firing Mana, not verified current damage."
 },
 "p100-sk-18": {
  "entity": "Stormblast Bolts",
  "preview": "The patch notes and database list different explosion damage.",
  "patch": "267–632% explosion Attack Damage at gem levels 9–20 (was 222–470%). The notes say an arcing shot can detonate a bolt, a Detonator gives 30% more damage, and the skill moves from tier 9 to tier 11. The listed Mana endpoints are 7 and 53.",
  "client": "The game-file table only lists firing Mana. It does not list explosion damage."
 },
 "p100-sk-15": {
  "entity": "Herald of Blood",
  "preview": "The patch notes and client files disagree on the Bleeding buff. See Details.",
  "patch": "10–29% increased Bleeding Magnitude at gem levels 4–20 replaces the old chance to Aggravate Bleeding. The notes say exploding enemies leave their corpses behind.",
  "client": "The pinned Bleeding buff field is 26% at gem level 20, not the 29% in the patch notes. The client table below is explosion damage only. The current Bleeding buff in play is unverified."
 },
 "p100-sk-15-herald-of-ash": {
  "entity": "Herald of Ash",
  "preview": "The patch notes and game files give different Ignite numbers at gem level 4. See Details.",
  "patch": "The Ignite is calculated as though the skill dealt 30–49% of overkill damage as Fire damage at gem levels 4–20. The old figure was expressed as damage per second, so the units are different.",
  "client": "At gem level 4, the game files show 33% of overkill damage, but the patch notes give 30%. Both give 49% at level 20. No full range from the game files is shown."
 },
 "p100-sk-5": {
  "entity": "Snipe",
  "preview": "The database shows separate damage for the two explosions.",
  "patch": "The notes list 484–2337% Attack Damage for Icy Blast explosions at gem levels 3–20, down from 764–3067%. Base Mana cost is halved; the Unique-enemy explosion loses its separate 33–50% more hit damage bonus. Rare and Unique enemies allow repeated Freeze consumption.",
  "client": "The ordinary and Frozen explosions use separate game-file components. The game-file data shown here gives their radii, not their damage."
 }
});
function exactSkillPatchScope(row){
 const evidence=Object.hasOwn(SKILL_PATCH_SCOPE,row.id)?SKILL_PATCH_SCOPE[row.id]:null;
 return evidence&&row.ver==='1.0.0'&&row.cat==='Skills'&&row.entity===evidence.entity?evidence:null;
}
function renderSkillPatchScope(evidence){
 return '<div class="skill-patch-scope"><div class="plain-take"><strong>From the 1.0 patch notes:</strong> '+esc(evidence.patch)+' <a href="https://pathofexile2.com/community/post/683" target="_blank" rel="noopener">Official notes ↗</a></div><p><strong>From the 1.0.0.2 game files:</strong> '+esc(playerEvidenceCopy(evidence.client))+'</p></div>';
}
const GUIDE_CLIENT_NUMERIC_ASSETS={};
const CLIENT_NUMERIC_ROUTES=new Map();
// A definition without a patch entry belongs in Search only. No fabricated patch change.
const steamSearchRows=new Map();
for(const [key,[digest,...ids]] of Object.entries(GUIDE_CLIENT_NUMERIC_ASSETS)){
 const build=key.slice(0,-2);
 for(const ref of ids){
  const id=Array.isArray(ref)?ref[0]:ref;
  if(Array.isArray(ref))steamSearchRows.set(id,{id,entity:ref[1],ver:'1.0.0',cat:ref[2]?'Support Gems':'Skills',
    steamOnly:true,source_status:'Steam Windows build 27351993',delta:ref[2]?ref[2]+' · partial client properties':'Partial client properties'});
  if(!CLIENT_NUMERIC_ROUTES.has(id))CLIENT_NUMERIC_ROUTES.set(id,[]);
  CLIENT_NUMERIC_ROUTES.get(id).push({build,key,digest});
 }
}
// Current-only reference records are separate from patch announcements and the old Steam build.
// Tuple: exact name, Vaal slug, PoE2DB slug, Uncut crafting level (null for Lineage),
// optional numbered family rank, socket attribute, effect, optional 1.0.1 Muffins slug, acquisition note.
const CURRENT_SUPPORT_ROSTER_101=Object.freeze([
 ['Chaotic Freeze','chaotic_freeze','Chaotic_Freeze',3,null,'Intelligence','Link this to a non-Ailment Chaos damage-over-time spell. Chaos hits from any source build Freeze against enemies taking damage over time from its Debuff. Cannot support Minion skills.','chaotic-freeze',null],
 ['Concussive Spells','concussive_spells','Concussive_Spells',4,null,'Intelligence','Linked spells that hit with Physical damage Daze enemies on a critical hit.','concussive-spells',null],
 ['Culling Strike I','culling_strike_i','Culling_Strike_I',4,1,'Dexterity','Supported attacking skills Cull Rare or Unique enemies on hit.','culling-strike-i',null],
 ['Defy I','defy_i','Defy_I',2,1,'Strength','Hit damage from supported attacks you use yourself is Lucky while you are Surrounded.','defy-i',null],
 ['Defy II','defy_ii','Defy_II',5,2,'Strength','Hit damage from supported attacks you use yourself is Lucky while you are Surrounded. Insufficient Mana does not stop you using them while Surrounded.','defy-ii',null],
 ['Elemental Confluence','elemental_confluence','Elemental_Confluence',5,null,'Strength','Supported attacks deal 20% more Elemental Attack damage and 5% more Attack damage for each Elemental Ailment on enemies they hit. Use another skill to apply ailments; supported skills cannot inflict them.','elemental-confluence',null],
 ['Lifetap','lifetap','Lifetap',2,null,'Strength','Spend Life instead of Mana on the supported skill. You cannot use this support on a Spirit-reserving skill.',null,null],
 ['Maim','maim','Maim',2,null,'Dexterity','Supported attacks always Maim on a hit.',null,null],
 ['Opening Move','opening_move','Opening_Move',1,null,'Strength','Link this to a hitting Travel skill. It Dazes targets you hit while they are still at full Life.',null,null],
 ['Advancing Storm','advancing_storm','Advancing_Storm',4,null,'Intelligence','Supported Storms start at your location and move toward the targeted location.',null,null],
 ['Neural Overload','neural_overload','Neural_Overload',3,null,'Dexterity','Nearby targets Primed for Electrocution are marked. Hitting a marked target with a supported skill Electrocutes them.',null,null],
 ["Ahn's Citadel",'ahn_s_citadel','Ahns_Citadel',null,null,'Intelligence','Supported skills that create walls in a line create them along a fissure instead.',null,'Lineage support; requires Level 65. Reported source: global drops.'],
 ["Arbiter's Ignition",'arbiter_s_ignition','Arbiters_Ignition',null,null,'Intelligence','Ignite an enemy with a supported Fire spell to gain Elemental Archon.',null,'Lineage support; requires Level 65. Reported drop source: Arbiter of Ash.'],
 ["Oisín's Oath",'ois_n_s_oath','Ois%C3%ADns_Oath',null,null,'Intelligence','Supported hitting skills base Mana Leech on Elemental rather than Physical damage.',null,'Lineage support; requires Level 65. Reported source: global drops.'],
 ['Pin','pin','Pin',1,null,'Dexterity','Supported hitting skills can Pin with Physical damage instead of stunning. Stun Buildup modifiers apply to Pin Buildup instead.',null,null],
 ['Nova Projectiles','nova_projectiles','Nova_Projectiles',2,null,'Dexterity','Supported Projectile skills fire in a circle. Does not support skills that rain projectiles down from above.',null,null],
]);
const currentSupportSearchRows=new Map();
for(const [name,slug,db,craftLevel,familyTier,attribute,note,muffins,acquisition] of CURRENT_SUPPORT_ROSTER_101){
 const id='cs101-'+slug.replaceAll('_','-');
 if(!/^[a-z0-9_]+$/.test(slug)||currentSupportSearchRows.has(id))continue;
 currentSupportSearchRows.set(id,Object.freeze({id,entity:name,ver:'1.0.1',cat:'Support Gems',currentSupportOnly:true,
  source_status:'Checked against 1.0.1 game data',delta:note,slug,db,craftLevel,familyTier,attribute,muffins,acquisition}));
}
function currentSupportHasNumbers(row){
 return row.currentSupportOnly&&(Number.isInteger(row.craftLevel)||Number.isInteger(row.familyTier)||Boolean(row.acquisition&&/\d/.test(row.acquisition)));
}
function currentSupportRowsForSearch(view,cat,verdict,source,query){
 if(view!=='global'||!['ALL','Support Gems'].includes(cat)||verdict!=='ALL'||
    !['ALL','CHECKED','ALL_NUMBERS'].includes(source)||
    !(query||cat==='Support Gems'||source==='ALL_NUMBERS'))return [];
 return [...currentSupportSearchRows.values()].filter(row=>source!=='ALL_NUMBERS'||currentSupportHasNumbers(row));
}
function renderCurrentSupportRosterDetails(row){
 const exact=currentSupportSearchRows.get(row.id);
 if(!exact||row!==exact||row.ver!=='1.0.1'||row.cat!=='Support Gems'||row.steamOnly||!row.currentSupportOnly)return '';
 const link=(url,label)=>'<a class="entity-link" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' ↗</a>';
 const facts=[row.craftLevel?'Uncut Support Gem (Level '+row.craftLevel+')':row.acquisition,
  row.familyTier?'Support family rank '+row.familyTier:null,row.attribute?'Socketing adds 5 '+row.attribute+' to your total Support Gem requirement':null].filter(Boolean);
 const sources=[link('https://vaal.tools/gems/'+row.slug+'/','Vaal Tools 1.0.1'),link('https://poe2db.tw/us/'+row.db,'PoE2DB')];
 if(row.muffins)sources.push(link('https://pathofmuffins.com/gems/'+row.muffins,'Path of Muffins 1.0.1'));
 return '<section class="plain-take" data-current-support-roster-detail="1.0.1"><p><strong>Current game data · 1.0.1</strong></p><p>'+esc(row.delta)+'</p><p>'+esc(facts.join(' · '))+'</p><p>'+sources.join(' · ')+'</p><p><a class="entity-link" href="#'+esc(row.id)+'">Direct gem link ↗</a></p></section>';
}
function hasLazyClientNumbers(entry){return CLIENT_NUMERIC_ROUTES.has(entry.id);}
const CLIENT_NUMERIC_REQUESTS=new Map();
const CLIENT_NUMERIC_SOURCES={
 bases:['English item identities','A1/statdescriptions.bundle.bin'],
 gems:['Gem identities','78/statdescriptions.bundle.bin'],
 'gem-effects':['Gem effect identities','A0/statdescriptions.bundle.bin'],
 effects:['Granted effects and cost types','5D/balance.datc64.bundle.bin'],
 'effect-levels':['Per-level costs','32/balance.datc64.bundle.bin'],
 statsets:['Stat sets','D0/balance.datc64.bundle.bin'],
 'stat-levels':['Per-level stat values','61/balance.datc64.bundle.bin'],
 stats:['Stat identities','28/balance.datc64.bundle.bin'],
 'gem-text':['English gem descriptions','25/statdescriptions.bundle.bin'],
 'general-text':['English stat descriptions','F5/statdescriptions.bundle.bin'],
 'skill-text':['English skill descriptions','4C/statdescriptions.bundle.bin'],
 'active-text':['English active skill descriptions','3B/statdescriptions.bundle.bin'],
 'active-skill-identity':['Triggered skill identities','20/balance.datc64.bundle.bin'],
 'fan-the-flames-text':['English Fan the Flames skill description','A1/statdescriptions.bundle.bin'],
 'wasting-hex-trigger-text':['English Wasting Torment debuff description','A1/statdescriptions.bundle.bin'],
 'impaling-blade-trigger-text':['English Impaling Blade trigger description','1D/statdescriptions.bundle.bin'],
 'volatile-shades-explosion-text':['English Shade Explosion description','1F/statdescriptions.bundle.bin'],
 'bone-spire-trigger-text':['English Bone Spire description','Tiny.V5.bundle.bin'],
 'cloud-vipers-trigger-text':['English Cloud of Vipers description','10/statdescriptions.bundle.bin'],
 'caltrops-trigger-text':['English Caltrops description','71/statdescriptions.bundle.bin'],
 'profane-decay-trigger-text':['English Profane Decay description','88/statdescriptions.bundle.bin'],
 'doom-blast-trigger-text':['English Doom Blast description','14/statdescriptions.bundle.bin'],
 'battershout-trigger-text':['English Battershout explosion description','03/statdescriptions.bundle.bin'],
 'bloodmoon-beam-trigger-text':['English Bloodmoon Beam description','69/statdescriptions.bundle.bin'],
 "living-lightning-text":["English Living Lightning skill description","Tiny.V3.2.bundle.bin"],
 "triggered-support-text-00":["English triggered skill description","00/statdescriptions.bundle.bin"],
 "triggered-support-text-01":["English triggered skill description","01/balance.datc64.1.bundle.bin"],
 "triggered-support-text-03":["English triggered skill description","03/statdescriptions.bundle.bin"],
 "triggered-support-text-0b":["English triggered skill description","0B/statdescriptions.bundle.bin"],
 "triggered-support-text-0c":["English triggered skill description","0C/statdescriptions.bundle.bin"],
 "triggered-support-text-1c":["English triggered skill description","1C/statdescriptions.bundle.bin"],
 "triggered-support-text-27":["English triggered skill description","27/statdescriptions.bundle.bin"],
 "triggered-support-text-2c":["English triggered skill description","2C/statdescriptions.bundle.bin"],
 "triggered-support-text-44":["English triggered skill description","44/statdescriptions.bundle.bin"],
 "triggered-support-text-55":["English triggered skill description","55/statdescriptions.bundle.bin"],
 "triggered-support-text-58":["English triggered skill description","58/statdescriptions.bundle.bin"],
 "triggered-support-text-67":["English triggered skill description","67/statdescriptions.bundle.bin"],
 "triggered-support-text-69":["English triggered skill description","69/statdescriptions.bundle.bin"],
 "triggered-support-text-7f":["English triggered skill description","7F/statdescriptions.bundle.bin"],
 "triggered-support-text-82":["English triggered skill description","82/statdescriptions.bundle.bin"],
 'cloak-of-darkness-text':['English Cloak of Darkness skill description','19/statdescriptions.bundle.bin'],
 'grim-bargain-text':['English Grim Bargain skill description','7F/statdescriptions.bundle.bin'],
 'jagged-edge-text':['English Jagged Edge skill description','03/statdescriptions.bundle.bin'],
 'seething-metal-text':['English Seething Metal skill description','16/statdescriptions.bundle.bin'],
 'seething-metal-projectile-text':['English Seething Sword skill description','34/statdescriptions.bundle.bin'],
 'blood-rage-text':['English Blood Rage skill description','44/statdescriptions.bundle.bin'],
 'contingency-plan-text':['English Contingency Plan skill description','31/statdescriptions.bundle.bin'],
 'whispers-of-the-damned-text':['English Whispers of the Damned skill description','39/statdescriptions.bundle.bin'],
 'nightmare-text':['English Nightmare skill description','85/statdescriptions.bundle.bin'],
 'eviscerate-text':['English Eviscerate skill description','53/statdescriptions.bundle.bin'],
 'echoing-strikes-text':['English Echoing Strikes skill description','08/statdescriptions.bundle.bin'],
 'bone-offering-text':['English Bone Offering skill description','02/statdescriptions.bundle.bin'],
 'infernal-cry-text':['English Infernal Cry skill description','71/statdescriptions.bundle.bin'],
 'forge-hammer-text':['English Forge Hammer primary skill description','2D/statdescriptions.bundle.bin'],
 'forge-hammer-fissure-text':['English Forge Hammer Fissure skill description','1C/statdescriptions.bundle.bin'],
 'elemental-weakness-text':['English Elemental Weakness skill description','39/statdescriptions.bundle.bin'],
 'pestilent-volley-cloud-text':['English Pestilent Volley cloud skill description','22/statdescriptions.bundle.bin'],
 'earthshatter-primary-text':['English Earthshatter primary skill description','7F/statdescriptions.bundle.bin'],
 'molten-blast-primary-text':['English Molten Blast primary skill description','67/statdescriptions.bundle.bin'],
 'blade-plunge-primary-text':['English Blade Plunge primary skill description','27/statdescriptions.bundle.bin'],
 'pestilent-volley-primary-text':['English Pestilent Volley lodged-projectile description','48/statdescriptions.bundle.bin'],
 'explosive-grenade-text':['English Explosive Grenade skill description','44/statdescriptions.bundle.bin'],
 'ball-lightning-primary-text':['English Ball Lightning primary skill description','44/statdescriptions.bundle.bin'],
 'ball-lightning-ground-text':['English Ball Lightning Ignited Ground description','3B/statdescriptions.bundle.bin'],
 'fireball-text':['English Fireball skill description','2C/statdescriptions.bundle.bin'],
 'worldcutter-sand-text':['English Worldcutter Sandstorm description','03/statdescriptions.bundle.bin'],
 'worldcutter-primary-text':['English Worldcutter primary skill description','7A/statdescriptions.bundle.bin'],
 'electrocution-trap-trigger-text':['English Electrocution Trap triggered skill description','14/statdescriptions.bundle.bin'],
 'poison-trap-cloud-text':['English Poison Trap cloud description','01/balance.datc64.1.bundle.bin'],
 'intimidate-warcry-text':['English Intimidate Warcry description','78/statdescriptions.bundle.bin'],
 'fire-trap-trigger-text':['English Fire Trap triggered skill description','2C/statdescriptions.bundle.bin'],
 'sandblast-disk-text':['English Sandblast skill and Disk description','3C/statdescriptions.bundle.bin'],
 'freezing-trap-trigger-text':['English Freezing Trap triggered skill description','10/statdescriptions.bundle.bin'],
 'scrap-collector-text':['English Scrap Collector skill description','0F/statdescriptions.bundle.bin'],
 'snipe-explosion-text':['English Snipe explosion descriptions','DB/statdescriptions.bundle.bin'],
 'herald-of-ash-text':['English Herald of Ash skill description','2C/statdescriptions.bundle.bin'],
 'mana-rate-cost-type':['English Mana per second cost type','Tiny.VE.bundle.bin'],
 'spirit-reservation-text':['English Spirit reservation text','12/balance.datc64.bundle.bin'],
 'quality-stats':['Gem quality values','1C/statdescriptions.bundle.bin'],
 'incinerate-primary-text':['English Incinerate primary skill description','BB/statdescriptions.bundle.bin'],
 'incinerate-ground-text':['English Incinerate Ignited Ground description','D8/statdescriptions.bundle.bin'],
 'living-bomb-primary-text':['English Living Bomb primary skill description','66/statdescriptions.bundle.bin'],
 'frost-wall-primary-text':['English Frost Wall primary skill description','30/statdescriptions.bundle.bin'],
 'eye-of-winter-text':['English Eye of Winter skill description','0E/statdescriptions.bundle.bin'],
 'comet-primary-text':['English Comet primary skill description','12/statdescriptions.bundle.bin'],
 'orb-of-storms-text':['English Orb of Storms skill description','1F/statdescriptions.bundle.bin'],
 'repoe-identity':['Gem identities','skill_gems.json'],
 'repoe-stats':['Numerical data','skills.json']
};
function renderReviewedProperties(entry,listOnly=false){
 if(!entry.reviewed?.length)return '';
 const steam=entry.reviewed.some(line=>line[2]==='steam-27351993');
 const heading=steam?'From the 1.0 game files':'From the 1.0 patch notes';
 const rows=entry.reviewed.map(([label,value,source])=>{
  if(typeof value==='object'){
   const cells=Object.entries(value).sort(([a],[b])=>parseInt(a)-parseInt(b)).map(([level,amount])=>
    '<li>Lv '+esc(level)+' — '+esc(amount)+'</li>');
   return '<li><details class="core-roll"><summary>'+esc(label)+' by effect level</summary><ul>'+cells.join('')+'</ul></details></li>';
  }
  const link=source.startsWith('https://pathofexile2.com/community/post/683')?' <a href="'+esc(source)+'" target="_blank" rel="noopener noreferrer">GGG 1.0 ↗</a>':'';
  return '<li><strong>'+esc(label)+'</strong> — '+esc(value)+link+'</li>';
 });
 if(listOnly)return '<ul>'+rows.join('')+'</ul>';
 return '<details class="core-roll" data-reviewed-properties><summary>'+heading+'</summary>'+(steam?'<p>Some stats only. The listed levels don’t tell you whether you can get the gem.</p>':'')+'<ul>'+rows.join('')+'</ul></details>';
}
// These exact Steam entries place a Banner covered by the same published family rule.
const SHARED_BANNER_CLIENT_IDS=Object.freeze({"sg-01cbeb7fc451b7b5":"War Banner","sg-480769d9ccbaa713":"Defiance Banner","sg-cae14e6102ac47af":"Dread Banner"});
// The two source statements disagree for this exact rank, not for the whole Support family.
function renderPersistentGroundEngravingConflict(entry){
 if(entry.id!=='sg-685a83709397df1f'||entry.entity!=='Persistent Ground I'||
    entry.ver!=='1.0.0'||entry.cat!=='Support Gems'||!entry.steamOnly)return '';
 return '<p class="source-line" data-persistent-ground-engraving-conflict><strong>Engraving tier:</strong> '+
  '<a href="https://pathofexile2.com/community/post/683/comment/1831#:~:text=Persistent%20Ground%20I%3A%20Is%20now%20a%20Tier%203%20Support" target="_blank" rel="noopener noreferrer">GGG’s 1.0 patch notes ↗</a> list tier 3 (was 2). Windows Steam build 27351993 lists tier 2. The current in-game tier is unverified.</p>';
}
// Exact PoE2DB Support cards and directory tags. These are not patch-note or effect stats.
const SUPPORT_SOCKET_REFERENCES=Object.freeze({
 "p100-sup-12":["Electrocute","Electrocute",2,"Lightning","Dexterity","electrocute"],
 "p100-sup-new-shattering-parry":["Shattering Parry","Shattering_Parry",1,"Physical","Dexterity","shattering_parry"],
 "p100-sup-new-ancestral-advantage":["Ancestral Advantage","Ancestral_Advantage",3,"Attack, Melee","Strength","ancestral_advantage"],
 "p100-sup-new-calculated-traps":["Calculated Traps","Calculated_Traps",4,"Trap","Intelligence"],
 "p100-sup-new-chain-reaction":["Chain Reaction","Chain_Reaction",3,"Trap","Dexterity"],
 "p100-sup-new-cloud-of-vipers":["Cloud Of Vipers","Cloud_Of_Vipers",3,"Spell, Attack, Trigger, AoE, Sustained, Physical, Duration, Repeatable","Dexterity"],
 "p100-sup-new-dark-torture":["Dark Torture","Dark_Torture",5,"Attack, Melee","Dexterity"],
 "p100-sup-new-deatheater":["Deatheater","Deatheater",4,"","Dexterity"],
 "p100-sup-new-inner-rage":["Inner Rage","Inner_Rage",5,"","Strength"],
 "p100-sup-new-stunforged":["Stunforged","Stunforged",1,"Attack, Melee, Strike","Strength"],
 "p100-sup-new-wasting-hex":["Wasting Hex","Wasting_Hex",3,"Spell, Trigger, Chaos, Duration, Curse","Intelligence"],
 "p100-sup-renamed-mark-of-siphoning-i":["Mark of Siphoning I","Mark_of_Siphoning_I",1,"Mark","Intelligence"]
});
function renderSupportSocketReference(entry){
 if(entry.ver!=='1.0.0'||entry.cat!=='Support Gems'||entry.verdict==='REMOVED'||
    !Object.hasOwn(SUPPORT_SOCKET_REFERENCES,entry.id))return '';
 const [name,slug,tier,tags,attribute,currentSource]=SUPPORT_SOCKET_REFERENCES[entry.id];
 if(entry.entity!==name)return '';
 const facts=['Support tier '+tier];
 if(tags)facts.push('Tags: '+tags);
 if(attribute)facts.push('Socketing adds 5 '+attribute+' to your total Support Gem requirement');
 // Wasting Hex already links to its exact PoE2DB item card in the details below.
 const ruleOnly=entry.id==='p100-sup-new-wasting-hex';
 const source=ruleOnly?'Support_Gem_Requirements':slug;
 return '<p class="source-line" data-support-socket-reference>'+esc(facts.join(' · '))+
  ' · '+entityAnchor({url:'https://poe2db.tw/us/'+source},ruleOnly?'PoE2DB socketing rule':'PoE2DB',true)+
  (currentSource&&/^[a-z_]+$/.test(currentSource)?' · <a class="entity-link entity-inline" href="'+esc('https://vaal.tools/gems/'+currentSource+'/')+'" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">1.0.0c data <span aria-hidden="true">↗</span></a>':'')+'</p>';
}
// Pinned reference notes, separate from patch events and measured game-file fields.
// The optional fourth field describes the linked mechanic, not a gem-specific stat.
const SUPPORT_REFERENCES=Object.freeze({
 // Exact named destinations listed by the Support Gems directory. Two fields mean link only.
 "sg-f85c2c842f828769":["Abiding Hex","Abiding_Hex"],
 "sg-61f17e58019b2a2f":["Acute Affliction","Acute_Affliction"],
 "sg-9b06df34d3c3276a":["Aftershock I","Aftershock_I"],
 "sg-2e45b1774b0b8941":["Aftershock II","Aftershock_II"],
 "sg-1e7491b7099bb2ff":["Ambrosia I","Ambrosia_I"],
 "sg-381893ea8b481206":["Ambrosia II","Ambrosia_II"],
 "sg-1803662c3d8dc705":["Ammo Conservation I","Ammo_Conservation_I"],
 "sg-a94b90190e957044":["Ammo Conservation II","Ammo_Conservation_II"],
 "sg-dd2d3253e22883fc":["Ancestral Call I","Ancestral_Call_I"],
 "sg-105aaab12bb2f6b8":["Ancestral Call II","Ancestral_Call_II"],
 "sg-15768bcbd7451e7b":["Arakaali's Lust","Arakaalis_Lust"],
 "sg-943c5d8604553dcc":["Arjun's Medal","Arjuns_Medal"],
 "sg-5736d034bcb1c65c":["Atalui's Bloodletting","Ataluis_Bloodletting"],
 "sg-94ffa22d27c99c94":["Atziri's Communion","Atziris_Communion"],
 "sg-411c103d638e5924":["Atziri's Impatience","Atziris_Impatience"],
 "sg-af88ec8db4329c5f":["Barbs I","Barbs_I"],
 "sg-42be8653e46f812c":["Barbs II","Barbs_II"],
 "sg-57e9bd8fbdf57c84":["Behead II","Behead_II"],
 "sg-c4ff367c72768323":["Bhatair's Vengeance","Bhatairs_Vengeance"],
 "sg-3cc6090047876552":["Bidding I","Bidding_I"],
 "sg-d5145a4460506ccf":["Bidding II","Bidding_II"],
 "sg-ba00ab50ec4bcb52":["Blazing Critical","Blazing_Critical"],
 "sg-f157112e45b5b13e":["Bone Shrapnel","Bone_Shrapnel"],
 "sg-b6077f21b26beaad":["Boundless Energy I","Boundless_Energy_I"],
 "sg-b8f713d5f5a5c973":["Boundless Energy II","Boundless_Energy_II"],
 "sg-f899b35e0c4f9f09":["Breachlord's Rift","Breachlords_Rift"],
 "sg-54597f30b9898a9e":["Break Posture","Break_Posture"],
 "sg-e7d863a649875d9c":["Brink I","Brink_I"],
 "sg-e8392ae0d51efac0":["Brink II","Brink_II"],
 "sg-8b3a5ff6875367b5":["Brittle Armour","Brittle_Armour"],
 "sg-7079771bbef57b60":["Burgeon I","Burgeon_I"],
 "sg-9b337a8c0ab3d28c":["Burgeon II","Burgeon_II"],
 "sg-72f90afb21d92a97":["Burning Inscription","Burning_Inscription"],
 "sg-e9c903b997254123":["Bursting Plague","Bursting_Plague"],
 "sg-d830c8c0587c5c16":["Cadence","Cadence"],
 "sg-a4c00ddfe34d12b4":["Cannibalism I","Cannibalism_I"],
 "sg-21246b224d58712a":["Cannibalism II","Cannibalism_II"],
 "sg-cd96f8bfd663247b":["Chaos Mastery","Chaos_Mastery"],
 "sg-1099f35c105ae184":["Charge Inhibitor","Charge_Inhibitor"],
 "sg-3760419e65b3ef0d":["Charge Profusion I","Charge_Profusion_I"],
 "sg-0ea17e3ffb765cb7":["Charge Profusion II","Charge_Profusion_II"],
 "sg-a4f1eee3a5b9dbf6":["Charged Mark","Charged_Mark"],
 "sg-c904de9a1795be7e":["Charged Shots I","Charged_Shots_I"],
 "sg-4fabf39f16b88092":["Charged Shots II","Charged_Shots_II"],
 "sg-abe39bf774b09a31":["Cirel's Cultivation","Cirels_Cultivation"],
 "sg-9473a18ec9739567":["Clarity I","Clarity_I"],
 "sg-222384a79252d29f":["Clarity II","Clarity_II"],
 "sg-c2ab897c89bd91d8":["Clash","Clash"],
 "sg-5b06f1479dc086e8":["Close Combat I","Close_Combat_I"],
 "sg-ce1b943f5a03c202":["Close Combat II","Close_Combat_II"],
 "sg-7ac4c47cadf5ff19":["Cold Attunement","Cold_Attunement"],
 "sg-a01593c2ddba0313":["Cold Mastery","Cold_Mastery"],
 "sg-6536babf54bf10e5":["Compressed Duration I","Compressed_Duration_I"],
 "sg-a3882df36f150c57":["Compressed Duration II","Compressed_Duration_II"],
 "sg-b8a3ac0fe3d705b3":["Concentrated Area","Concentrated_Area"],
 "sg-d777342a18808661":["Concoct I","Concoct_I"],
 "sg-22e3d7924b8aff60":["Concoct II","Concoct_II"],
 "sg-d78c38a3ee84a40f":["Controlled Hazard","Controlled_Hazard"],
 "sg-ae54f7dc54249e28":["Cool Headed","Cool_Headed"],
 "sg-785b3de2d68e63c6":["Corpse Conservation","Corpse_Conservation"],
 "sg-6a5fb3980c986c9b":["Coursing Current","Coursing_Current"],
 "sg-df51e086917a201d":["Crescendo I","Crescendo_I"],
 "sg-5ede6f02f935c23b":["Culling Strike II","Culling_Strike_II"],
 "sg-3770301d43d0eaa2":["Culmination I","Culmination_I"],
 "sg-1d46786ac4c2fd0e":["Culmination II","Culmination_II"],
 "sg-5644ab39e6f91548":["Cursed Ground","Cursed_Ground"],
 "sg-1331c3c2576b16a3":["Danse Macabre","Danse_Macabre"],
 "sg-c041875b3b8cbbe0":["Daresso's Passion","Daressos_Passion"],
 "sg-75eade4ae24c7d51":["Deadly Herald","Deadly_Herald"],
 "sg-d67f483853de8dad":["Deadly Poison I","Deadly_Poison_I"],
 "sg-29c42b2868b4276a":["Deadly Poison II","Deadly_Poison_II"],
 "sg-03460f59c2c05a7c":["Deathmarch","Deathmarch"],
 "sg-d3bb459a9729b0a8":["Deep Cuts I","Deep_Cuts_I"],
 "sg-56ae9d7cac06a445":["Deep Cuts II","Deep_Cuts_II"],
 "sg-f60ae2a34a825437":["Deep Freeze","Deep_Freeze"],
 "sg-254f70c66ad79159":["Delayed Gratification","Delayed_Gratification"],
 "sg-aeefba7cacb0f168":["Deliberation","Deliberation"],
 "sg-86e8d9d734df78a5":["Dialla's Desire","Diallas_Desire"],
 "sg-2e51b856789fd5d4":["Direstrike I","Direstrike_I"],
 "sg-9ebb91fa674a1895":["Direstrike II","Direstrike_II"],
 "sg-3524c5a149ae6de6":["Doedre's Undoing","Doedres_Undoing"],
 "sg-6ee08e5afacdbdf4":["Dominus' Grasp","Dominus_Grasp"],
 "sg-9a9b78fe3105762f":["Drain Ailments","Drain_Ailments"],
 "sg-20cac35812cc2e59":["Durability I","Durability_I"],
 "sg-c15479a5726de6f9":["Echoing Cry","Echoing_Cry"],
 "sg-56a5a15d3b6780cc":["Efficiency I","Efficiency_I"],
 "sg-96a6bfb4b125ee3b":["Efficiency II","Efficiency_II"],
 "sg-fb21437706f4b938":["Einhar's Beastrite","Einhars_Beastrite"],
 "sg-ea2c3172320211c9":["Elemental Armament I","Elemental_Armament_I"],
 "sg-bd25abc708afb037":["Elemental Armament II","Elemental_Armament_II"],
 "sg-66200a1f3c2ff714":["Elemental Army","Elemental_Army"],
 "sg-2aea4285c43b7167":["Elemental Discharge","Elemental_Discharge"],
 "sg-e0cf3d46e5244987":["Elemental Focus","Elemental_Focus"],
 "sg-5240584fbc12e020":["Energy Capacitor","Energy_Capacitor"],
 "sg-42fa95daa6f28001":["Energy Retention","Energy_Retention"],
 "sg-f95ac92a8b2f4b3c":["Enraged Warcry I","Enraged_Warcry_I"],
 "sg-38c3b4dc0b006ce0":["Enraged Warcry II","Enraged_Warcry_II"],
 "sg-d4bb658ac7c59417":["Escalating Poison","Escalating_Poison"],
 "sg-070072eca6c22775":["Esh's Prowess","Eshs_Prowess"],
 "sg-ab41bed88cba9cf1":["Esh's Radiance","Eshs_Radiance"],
 "sg-334fd960f93ff72a":["Essence Harvest","Essence_Harvest"],
 "sg-075b343daec01021":["Eternal Flame II","Eternal_Flame_II"],
 "sg-b01c9f594e61ef75":["Execute I","Execute_I"],
 "sg-806535c0f2d66487":["Execute II","Execute_II"],
 "sg-28fe63ed53e623dd":["Execute III","Execute_III"],
 "sg-3a48d4ee6f9da2c2":["Expand","Expand"],
 "sg-8efa9a04eff36ccd":["Exposing Cry","Exposing_Cry"],
 "sg-f9c6794fe6b39135":["Extraction","Extraction"],
 "sg-d860a3098a917314":["Feeding Frenzy I","Feeding_Frenzy_I"],
 "sg-7634b893fdc89988":["Fiery Death","Fiery_Death"],
 "sg-50fb8b287aa3c9d3":["Fire Attunement","Fire_Attunement"],
 "sg-3d44108421205980":["Fire Exposure","Fire_Exposure"],
 "sg-0e915764e06ef4ef":["Fire Mastery","Fire_Mastery"],
 "sg-91a2e7a6d92a87ef":["Fist of War I","Fist_of_War_I"],
 "sg-7efe3519accef46b":["Fist of War II","Fist_of_War_II"],
 "sg-9dc54af9101ea9b6":["Fluke","Fluke"],
 "sg-b4f614ebe60e265c":["Focused Curse","Focused_Curse"],
 "sg-06a21d5cbee070ec":["Font of Blood","Font_of_Blood"],
 "sg-e06ba6833bc0a571":["Font of Mana","Font_of_Mana"],
 "sg-1404da3b8ed8a1b4":["Fork","Fork"],
 "sg-16bf5d5439c803a9":["Fortress I","Fortress_I"],
 "sg-92d6f5d31cdee8c0":["Freeze","Freeze"],
 "sg-8f71b4dd6e3b07fe":["Frost Nexus","Frost_Nexus"],
 "sg-a11f8aeb734da347":["Frozen Spite","Frozen_Spite"],
 "sg-8b3729b615679d33":["Glacier","Glacier"],
 "sg-a61916c1611c8d1c":["Gorge","Gorge"],
 "sg-c019720a08f23fc3":["Guatelitzi's Ablation","Guatelitzis_Ablation"],
 "sg-0d5af85b1831650e":["Hardy Totems I","Hardy_Totems_I"],
 "sg-053fdc43df7dee45":["Hardy Totems II","Hardy_Totems_II"],
 "sg-1a6754f0b024b083":["Hayoxi's Fulmination","Hayoxis_Fulmination"],
 "sg-9080f969fae40867":["Heavy Swing","Heavy_Swing"],
 "sg-aca81492d75f34e5":["Heft","Heft"],
 "sg-b95774b061acceea":["Heightened Accuracy I","Heightened_Accuracy_I"],
 "sg-d754212d56d42131":["Heightened Accuracy II","Heightened_Accuracy_II"],
 "sg-563ef3781ec800f4":["Heightened Curse","Heightened_Curse"],
 "sg-60523eefe05c8c8b":["Helbrym's Hide","Helbryms_Hide"],
 "sg-5a8032b889f0b7c6":["Her Declaration","Her_Declaration"],
 "sg-50e0fb13e223cc0c":["Herbalism I","Herbalism_I"],
 "sg-23d3fe354b6075e1":["Herbalism II","Herbalism_II"],
 "sg-f497b311a08da2fb":["Hex Bloom","Hex_Bloom"],
 "sg-af9566137478fa82":["Hit and Run","Hit_and_Run"],
 "sg-c085a6a1202ca8ba":["Hourglass","Hourglass"],
 "sg-e63c7938379cbe55":["Icicle","Icicle"],
 "sg-af4feb66c09192ff":["Immolate","Immolate"],
 "sg-2ecf59d64ab0ae54":["Impact Shockwave","Impact_Shockwave"],
 "sg-d67c8f30f7cff2df":["Infernal Legion I","Infernal_Legion_I"],
 "sg-c658add314b62e75":["Infernal Legion II","Infernal_Legion_II"],
 "sg-e8863172308feaa9":["Intense Agony","Intense_Agony"],
 "sg-24012d6627ef09de":["Ixchel's Torment","Ixchels_Torment"],
 "sg-d4fd77befa6645fd":["Kalisa's Crescendo","Kalisas_Crescendo"],
 "sg-e1517efc00fb2042":["Kaom's Madness","Kaoms_Madness"],
 "sg-48e7de2eefbebfd0":["Knockback","Knockback"],
 "sg-7513582774e0108c":["Kurgal's Leash","Kurgals_Leash"],
 "sg-97c2f889c62e7304":["Last Gasp","Last_Gasp"],
 "sg-b2ea72050493488a":["Lasting Shock","Lasting_Shock"],
 "sg-051303e17adf95a8":["Life Drain","Life_Drain"],
 "sg-b1a49c897dc5d70f":["Life Leech I","Life_Leech_I"],
 "sg-4b1e13b6394be4a8":["Life Leech II","Life_Leech_II"],
 "sg-00ed2d74e57c3db0":["Life Leech III","Life_Leech_III"],
 "sg-7fe87ae1119842bb":["Lightning Attunement","Lightning_Attunement"],
 "sg-c5a1a98ab5064c17":["Lightning Exposure","Lightning_Exposure"],
 "sg-0ad337382f74297f":["Lightning Mastery","Lightning_Mastery"],
 "sg-a296c1063c38ba25":["Longshot I","Longshot_I"],
 "sg-9df3937227e5f2bf":["Longshot II","Longshot_II"],
 "sg-1665e302bc14e570":["Loyalty","Loyalty"],
 "sg-0bc5e3b2c5acb433":["Magnified Area I","Magnified_Area_I"],
 "sg-353e2ba94ce67800":["Magnified Area II","Magnified_Area_II"],
 "sg-9e5559ea58d89e69":["Mana Leech","Mana_Leech"],
 "sg-b5d2cde138edf6d7":["Mark of Siphoning II","Mark_of_Siphoning_II"],
 "sg-886d5e7fde268fbd":["Master's Will","Masters_Will"],
 "sg-58742523f62c3c47":["Meat Shield I","Meat_Shield_I"],
 "sg-89b68b4c5810d288":["Meat Shield II","Meat_Shield_II"],
 "sg-b93c4b11ee3a812d":["Minion Instability","Minion_Instability"],
 "sg-365b11d15a1cd343":["Minion Mastery","Minion_Mastery"],
 "sg-a0ab64bfddf45809":["Minion Pact I","Minion_Pact_I"],
 "sg-05b8ee0d1cf066b4":["Minion Pact II","Minion_Pact_II"],
 "sg-eaf4cdfc4900156d":["Minion Splash II","Minion_Splash_II"],
 "sg-39c0fb835d6f9d54":["Mobility","Mobility"],
 "sg-976088f8724cc259":["Momentum","Momentum"],
 "sg-4c91b594599598a1":["Multishot I","Multishot_I"],
 "sg-9b8a6ca1443f28ef":["Multishot II","Multishot_II"],
 "sg-9f935193c1adf654":["Mórrigan's Insight","M%C3%B3rrigans_Insight"],
 "sg-bbaf0d76cec80124":["Nimble Reload","Nimble_Reload"],
 "sg-818c89752670be56":["Olroth's Hubris","Olroths_Hubris"],
 "sg-ae3647a0b5f49d48":["Overabundance I","Overabundance_I"],
 "sg-2d2d7ae9a75556db":["Overabundance II","Overabundance_II"],
 "sg-79fee820e0dd5886":["Paquate's Pact","Paquates_Pact"],
 "sg-f5d0bef0bbaeea98":["Payload","Payload"],
 "sg-1a293f25c087636b":["Perfected Endurance","Perfected_Endurance"],
 "sg-a6eadb5b9fe42dbe":["Perpetual Charge","Perpetual_Charge"],
 "sg-685a83709397df1f":["Persistent Ground I","Persistent_Ground_I"],
 "sg-5732a0e425e360e7":["Persistent Ground II","Persistent_Ground_II"],
 "sg-b876451b9b5879a2":["Pervasive Profanity","Pervasive_Profanity"],
 "sg-5b810f519f65b104":["Physical Mastery","Physical_Mastery"],
 "sg-d7247b94507fe126":["Pierce I","Pierce_I"],
 "sg-0e8cefdb2fa211bd":["Pierce II","Pierce_II"],
 "sg-40b510378d51f9f6":["Pierce III","Pierce_III"],
 "sg-e51f1c0cd53cb383":["Precision I","Precision_I"],
 "sg-4ae63990b2132990":["Precision II","Precision_II"],
 "sg-c802f7e68fad1049":["Profanity","Profanity"],
 "sg-a33a65653dd96699":["Prolonged Duration I","Prolonged_Duration_I"],
 "sg-4667c57bc8fe731a":["Prolonged Duration II","Prolonged_Duration_II"],
 "sg-8d540315a3a2329a":["Prototype Seventeen","Prototype_Seventeen"],
 "sg-beb611b1e1129ba4":["Pursuit I","Pursuit_I"],
 "sg-8570bda1d4b83ade":["Pursuit II","Pursuit_II"],
 "sg-ce6f72bfa9f3673c":["Quill Burst","Quill_Burst"],
 "sg-2e3af67be95d44c0":["Rage I","Rage_I"],
 "sg-4186527c924030a0":["Rage II","Rage_II"],
 "sg-c0010bc043dad9a7":["Rage III","Rage_III"],
 "sg-3917d451ae90b70d":["Rageforged I","Rageforged_I"],
 "sg-a11886d8dddb3344":["Rageforged II","Rageforged_II"],
 "sg-be7fe9b6de423138":["Raging Cry","Raging_Cry"],
 "sg-b8f5b742bd8b615a":["Rapid Attacks I","Rapid_Attacks_I"],
 "sg-a20dfde9f487542c":["Rapid Casting I","Rapid_Casting_I"],
 "sg-693f22b0781a309a":["Rapid Casting II","Rapid_Casting_II"],
 "sg-f1256ae143e16c45":["Refraction I","Refraction_I"],
 "sg-1ecd5433d672e822":["Refraction II","Refraction_II"],
 "sg-fb1dfe6ad5d44a92":["Relentless Stun","Relentless_Stun"],
 "sg-a32193946f1617db":["Retreat I","Retreat_I"],
 "sg-16bb9a7271f643df":["Retreat II","Retreat_II"],
 "sg-a078fc41f6f86c6f":["Rigwald's Ferocity","Rigwalds_Ferocity"],
 "sg-dc505b228aecd065":["Ritualistic Curse","Ritualistic_Curse"],
 "sg-b1760e377f938f52":["Romira's Requital","Romiras_Requital"],
 "sg-87b9b99221a08bb2":["Sacrificial Lamb I","Sacrificial_Lamb_I"],
 "sg-1402e92e66a9b3da":["Sacrificial Lamb II","Sacrificial_Lamb_II"],
 "sg-2144e4167af576a3":["Sacrificial Offering","Sacrificial_Offering"],
 "sg-50deef46d403a8ce":["Salvo","Salvo"],
 "sg-cc8fcf32129c7b6e":["Second Wind I","Second_Wind_I"],
 "sg-7fe2a9a9aa88545a":["Second Wind II","Second_Wind_II"],
 "sg-ad3c4c729a25f689":["Second Wind III","Second_Wind_III"],
 "sg-e9c3dd715b8e5424":["Seismic Upheaval","Seismic_Upheaval"],
 "sg-d5662899bfc595ee":["Seraph's Heart","Seraphs_Heart"],
 "sg-645d52d27d16a690":["Shifting Rapid Casting","Shifting_Rapid_Casting"],
 "sg-c04debbd214fee7a":["Shock","Shock"],
 "sg-aefcad002a0a9d63":["Shock Conduction I","Shock_Conduction_I"],
 "sg-17aee8865d578309":["Shocking Leap","Shocking_Leap"],
 "sg-264c950a7fe1b238":["Short Fuse I","Short_Fuse_I"],
 "sg-7a39df68e4869443":["Short Fuse II","Short_Fuse_II"],
 "sg-a747117b468cb4ba":["Sione's Temper","Siones_Temper"],
 "sg-86b558f757d02623":["Slow Potency","Slow_Potency"],
 "sg-012f8c86e70eb887":["Soul Drain","Soul_Drain"],
 "sg-dc7b048f3b7b2bab":["Spell Cascade","Spell_Cascade"],
 "sg-66de2cf77f35304f":["Spell Echo","Spell_Echo"],
 "sg-ffdc293cea4d360a":["Steadfast I","Steadfast_I"],
 "sg-a548cf09ff80f9e5":["Steadfast II","Steadfast_II"],
 "sg-db9ea6c04773349a":["Strong Hearted","Strong_Hearted"],
 "sg-28561ce52c56676d":["Stun I","Stun_I"],
 "sg-1a3832abaf225e00":["Stun II","Stun_II"],
 "sg-c95a1b3e61588283":["Styrn's Ferocity","Styrns_Ferocity"],
 "sg-584fd3714bb5b97b":["Tacati's Ire","Tacatis_Ire"],
 "sg-3f04df067f8622bd":["Tangmazu's Thurible","Tangmazus_Thurible"],
 "sg-116bb9dcfd9d771f":["Tawhoa's Tending","Tawhoas_Tending"],
 "sg-fce46f3423237df8":["Tear","Tear"],
 "sg-1e3ecae53b82f05f":["Tecrod's Revenge","Tecrods_Revenge"],
 "sg-3777d47614ef3638":["Thornskin I","Thornskin_I"],
 "sg-e0e98a0d9876efdf":["Thornskin II","Thornskin_II"],
 "sg-21135360551d4602":["Tireless","Tireless"],
 "sg-5bec0fceeafa7aa1":["Trickster's Shard","Tricksters_Shard"],
 "sg-79c2cd903c153388":["Tul's Avalanche","Tuls_Avalanche"],
 "sg-227d437fe854a802":["Tul's Stillness","Tuls_Stillness"],
 "sg-cc6529b7507d9aa0":["Uhtred's Augury","Uhtreds_Augury"],
 "sg-e59ffc5860abde81":["Uhtred's Constellation","Uhtreds_Constellation"],
 "sg-e8da2c77f0979da2":["Uhtred's Exodus","Uhtreds_Exodus"],
 "sg-d0b89ecb6420f066":["Uhtred's Omen","Uhtreds_Omen"],
 "sg-430800b2734f8caf":["Unleash","Unleash"],
 "sg-c617ca9957209dee":["Upheaval","Upheaval"],
 "sg-05f31f3f856d3232":["Urgent Totems I","Urgent_Totems_I"],
 "sg-eee5a6176bb0cf10":["Urgent Totems II","Urgent_Totems_II"],
 "sg-1e71f1dcdc105aea":["Uruk's Smelting","Uruks_Smelting"],
 "sg-7c25b85398eeef5d":["Varashta's Blessing","Varashtas_Blessing"],
 "sg-28c8bd91e9780d1b":["Verglas","Verglas"],
 "sg-fb308d3759d05028":["Vilenta's Propulsion","Vilentas_Propulsion"],
 "sg-35fb559219ce969a":["Vitality I","Vitality_I"],
 "sg-dbd1dcd0233d7383":["Vitality II","Vitality_II"],
 "sg-33a0504733c036cc":["Vruun's Aftermath","Vruuns_Aftermath"],
 "sg-291ffabd69c4d116":["Vruun's Inevitability","Vruuns_Inevitability"],
 "sg-348f0b99a97cc8c1":["Warm Blooded","Warm_Blooded"],
 "sg-64e3a38639e9565e":["Wildfire","Wildfire"],
 "sg-55fe59052358dfb0":["Wildshards I","Wildshards_I"],
 "sg-806212943e97bc06":["Wildshards II","Wildshards_II"],
 "sg-a5ad8fd930dfd9b1":["Window of Opportunity I","Window_of_Opportunity_I"],
 "sg-81ef477f7d984369":["Xoph's Pyre","Xophs_Pyre"],
 "sg-b07576c7157cbdcf":["Zarokh's Refrain","Zarokhs_Refrain"],
 "sg-de5ca02318eb542a":["Zarokh's Revolt","Zarokhs_Revolt"],
 "sg-5822f923d12e8b52":["Zenith I","Zenith_I"],
 "sg-88c2c849046350be":["Zenith II","Zenith_II"],
 "sg-a50279418b6b5d03":["Zerphi's Infamy","Zerphis_Infamy"],
 'sg-0351888e54642b92':["Kulemak's Dominion",'Kulemaks_Dominion','When you cast a Cascadable spell that affects an area around you or a target location, it also affects an area around supported Offerings. The spell deals <strong>50% less damage</strong> in those extra areas.'],
 'sg-e3f3fd0b691229b1':['Surprise Attack','Surprise_Attack','Supported hits Blind enemies at full Life.','By default, Blind gives 20% less Accuracy Rating and 20% less Evasion Rating for 4 seconds.'],
 'sg-66d040053e989436':['Tectonic Ground','Tectonic_Ground','Aftershocks from supported Slams create Jagged Ground with a base duration of 4 seconds.','By default it slows enemy movement in its area by 40%.'],
 'sg-4a3e525e699ed9e8':['Ancestral Crescendo','Ancestral_Crescendo','The Final Strike of a supported combo gets Ancestral Boost.','On Strikes, that summons two ancestral spirits to echo the Strike.'],
 'sg-126de390f6672d13':['Hulking Minions','Hulking_Minions','Supported Reviving Minions become Gigantic.','Gigantic gives 20% more maximum Life, 20% more damage and 20% increased size.'],
 'sg-b4a826a9fa5f098d':['Impale','Impale','Supported Attacks apply one Impale per hit but cannot extract Impales.','By default, Impale stores 30% of the hit’s Physical damage before mitigation.'],
 'sg-ddede840098380a9':['Crystalline Shards','Crystalline_Shards','Ice Crystal explosions from supported skills inflict one Impale per hit. Cold damage counts as Physical for that Impale. Supported skills cannot extract Impales.','By default, Impale stores 30% of the hit’s Physical damage before mitigation.'],
 'sg-08fef6367be54411':["Rakiata's Flow",'Rakiatas_Flow','Only Empowered Attacks and Spells qualify. Their hits treat enemy monsters’ Elemental Resistances as inverted.'],
 'sg-b762593ca5bd52d0':["Khatal's Rejuvenation",'Khatals_Rejuvenation','Collect a Remnant from a supported skill to gain Khatal’s Rejuvenation.','Each stack lasts 10 seconds and gives 5% increased Cooldown Recovery Rate, up to 8 stacks.'],
 'sg-e6546f44fe1724f2':['Eternal Mark','Eternal_Mark','A supported Mark stays on the enemy the first time it activates.'],
 'sg-467b2f873a161799':['Minion Splash I','Minion_Splash_I','Supported minions’ Strikes also hit nearby enemies with Melee Splash.','Splash damage has a base radius of 1.5 metres.'],
 'sg-6af8d06812f5d8d9':["Breachlord's Amalgam",'Breachlords_Amalgam','Adds a cooldown to Cold or Lightning projectile skills you use yourself that have no cooldown. The projectiles return to you and pierce all targets on the way back.']
});
function renderSupportReference(entry){
 if(entry.ver!=='1.0.0'||entry.cat!=='Support Gems'||!entry.steamOnly)return '';
 const pin='https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/';
 if(!Object.hasOwn(SUPPORT_REFERENCES,entry.id))return '';
 const [name,slug,effect,mechanic]=SUPPORT_REFERENCES[entry.id];
 if(name!==entry.entity)return '';
 if(!effect)return '<div class="entity-refs" data-support-lookup>'+entityAnchor({url:'https://poe2db.tw/us/'+slug},name+' card on PoE2DB',true)+'</div>';
 const kulemak=entry.id==='sg-0351888e54642b92';
 const body=(kulemak?effect:esc(effect))+(mechanic?' '+esc(mechanic):'');
 return '<div '+(kulemak?'data-kulemak-reference':'data-support-reference')+'><p>'+body+'</p>'+
  '<p class="source-line">'+
  (entry.id==='sg-08fef6367be54411'?'<a href="https://pathofexile2.com/community/post/683/comment/1494" target="_blank" rel="noopener noreferrer">GGG 1.0 ↗</a> gives the narrower rule. The game files and PoE2DB summary say “Skills that Hit”. ':'')+
  'Effect: <a href="https://poe2db.tw/us/'+slug+'" target="_blank" rel="noopener noreferrer">PoE2DB ↗</a> · <a href="'+pin+'data/skills.json" target="_blank" rel="noopener noreferrer">RePoE data ↗</a>'+
  (mechanic?' · <a href="'+pin+'data/keywords.json" target="_blank" rel="noopener noreferrer">Mechanic ↗</a>':'')+
  ' (<a href="'+pin+'exported-version.txt" target="_blank" rel="noopener noreferrer">1.0.0.2.8 ↗</a>)</p></div>';
}
// Published 1.0.1 deltas only; older ledger and numeric sources remain intact.
// IDs, entity, category and client/ledger provenance are all exact (no substring matching).
const publishedSkillDeltas101=Object.freeze({
 "p100-sk-sys3-forge-hammer":["Forge Hammer","Skills",false,["The Aftershocks from your Molten Fissures now deal 40% less damage instead of 70% less. This change does not affect the main hit."]],
 "p100-sk-volcanic-fissure":["Volcanic Fissure","Skills",false,["The Aftershocks from your Molten Fissures now deal 40% less damage instead of 70% less. This change does not affect the main hit."]],
 "p100-sk-new-weaver-s-trap":["Weaver's Trap","Skills",false,["Weaver’s Trap still spends a cooldown from each trap skill and throws them close together. Other multi-trap throws now use one cooldown and spread traps out."]],
 "p100-sk-new-rain-of-steel":["Rain of Steel","Skills",false,["The default Buried Blade limit is now 12, up from 10. Rain of Steel’s separate +5 to Limit for Buried Blades it triggers is not the default limit."]],
 "p100-sk-new-blade-plunge":["Blade Plunge","Skills",false,["The default Buried Blade limit is now 12, up from 10."]],
 "p100-sk-6-fragmentation-rounds":["Fragmentation Rounds","Skills",false,["Mana cost reduced by approximately 10%."]],
 "p100-rev1211-ice-shards":["Ice Shards","Skills",false,["Mana cost reduced by approximately 33%."]],
 "p100-sk-18-rapid-shot":["Rapid Shot","Skills",false,["Mana cost reduced by approximately 50%."]],
 "p100-sk-3":["Galvanic Rounds","Skills",false,["Mana cost reduced by approximately 62%."]],
 "p100-rev1211-armour-piercing-rounds":["Armour Piercing Rounds","Skills",false,["Mana cost reduced by approximately 59%."]],
 "p100-sk-4":["Galvanic Shards → Shockburst Shards","Skills",false,["Mana cost reduced by approximately 20%."]],
 "p100-sk-sys1":["Crossbow ammo and grenades","Skills",false,["Ammo skill icons show passive reload progress."]],
 "p100-support-review-streamlined-rounds":["Streamlined Rounds","Support Gems",false,["This support no longer raises Mana cost (was 120% of normal)."]],
 "p100-sk-new-cyclone":["Cyclone","Skills",false,["You can stop spinning and act sooner. Base damage is about 28% higher at every level."]],
 "p100-sk-sys4":["Ancestral Boost Overhaul","Skills",false,["Spirits now appear using the same placement rules as Echoing Strikes.","Ancestral Boost no longer wastes its empowerment on skills that cannot be echoed."]],
 "sg-5a45db264b0e9df0":["Herald of Plague","Skills",true,["Poison on enemies you kill spreads to 3–5 enemies at gem levels 8–20 (was 1)."]],
 "p100-rev1208-contagion":["Contagion","Skills",false,["Poison spreads to 3–5 enemies at gem levels 1–20 (was 1)."]],
 "p100-sk-new-concussive-trap":["Concussive Trap","Skills",false,["Hit an Ignited enemy to fire explosive projectiles instead of a cone. Damage and Ignited Ground are unchanged; the explosion happens at the target."]],
 "p100-sk-new-contingency-plan":["Contingency Plan","Skills",false,["Throws two extra traps instead of one."]],
 "p100-sup-new-multitrap":["Multitrap","Support Gems",false,["Throws two extra traps instead of one and deals 20% less damage instead of 30% less. You lose one stored cooldown use; a skill with no uses left cannot be used."]],
 "p100-sk-new-cluster-trap":["Cluster Trap","Skills",false,["Bomb projectiles can be detonated immediately."]],
 "p100-sk-new-freezing-trap":["Freezing Trap","Skills",false,["Creates an additional Ice Fragment per additional Impale extracted by the hit."]],
 "p100-sk-new-fire-trap":["Fire Trap","Skills",false,["At gem levels 5–20, Attack Damage 158–398% → 160–449%."]],
 "p100-sk-new-poison-trap":["Poison Trap","Skills",false,["Gas Explosion inflicts 100% more Flammability Magnitude, helping you Ignite enemies, not increasing Ignite damage."]],
 "p100-sk-new-detonate":["Detonate","Skills",false,["Now a Spell. Aim near the traps you want to trigger; it triggers traps in a large area around the target instead of all traps."]],
 "p100-sk-new-cobra-lash":["Cobra Lash","Skills",false,["Poison an enemy first, then use Cobra Lash to spread its regular Poison to other enemies. It no longer removes Poison or inflicts necrotic Poison. Chains on hitting a poisoned enemy instead of from Stealth, then prioritizes enemies without Poison."]],
 "p100-sk-new-blade-vortex":["Blade Vortex","Skills",false,["Channel movement penalty 70% → 35%; blades last one extra hit at all levels and disintegrate 85% slower vs Normal/Magic enemies (was 65% slower)."]],
 "p100-sk-new-shadow-extraction":["Shadow Extraction","Skills",false,["Backstab Attack Damage at gem levels 7–20: 147–281% → 197–374%."]],
 "p100-sk-new-intimidate":["Intimidate","Skills",false,["Shockwaves 70% more → 100% more Stun Buildup; 7 shockwaves at level 20, previously 5 all levels."]],
 "p100-sk-new-worldcutter":["Worldcutter","Skills",false,["15% more damage all levels; Blood Enhanced Blood Pools deal 40% more damage all levels."]],
 "p100-checked-living-bomb":["Living Bomb","Skills",false,["Quality grants 30% more Ignite Magnitude instead of 20% more Flammability Magnitude."]],
 "p100-rev1210-ravenous-swarm":["Ravenous Swarm","Skills",false,["Supports now count Ravenous Swarm as undamageable minions."]],
 "p100-sk-new-echoing-strikes":["Echoing Strikes","Skills",false,["Echoing Strikes no longer wastes its effect on skills that cannot be echoed."]],
 "p100-checked-incinerate":["Incinerate","Skills",false,["Movement slowdown has been fixed. Incinerate granted by Candlemaker can now build stages."]],
 "sg-97c2f889c62e7304":["Last Gasp","Support Gems",true,["Last Gasp no longer kills undamageable minions."]],
 "p100-sk-spell-totem":["Spell Totem","Skills",false,["Can use Flameblast and correctly consumes Power Charges."]],
 "sg-3ac3fa243d120c26":["Wolf Pack","Skills",true,["You can now turn Wolf Pack off even when another Pack Companion skill is active."]],
 "sg-f1256ae143e16c45":["Refraction I","Support Gems",true,["Only works with a placed Supported Banner. The description was corrected; the effect itself did not change."]],
 "sg-1ecd5433d672e822":["Refraction II","Support Gems",true,["Only works with a placed Supported Banner. The description was corrected; the effect itself did not change."]],
 "p100-support-review-subjugation":["Subjugation","Support Gems",false,["Only works with a placed Supported Banner. The description was corrected; the effect itself did not change."]],
});
const currentGemObservations101=/* @CURRENT_GEM_OBSERVATIONS_101@ */;
const currentGemTypedObservations101=/* @CURRENT_GEM_TYPED_OBSERVATIONS_101@ */;
function typedSkillObservation101(row){
 const rec=Object.hasOwn(currentGemTypedObservations101,row.id)?currentGemTypedObservations101[row.id]:null;
 if(!rec||row.entity!==rec.entity||row.cat!==rec.category||row.ver!==rec.anchor_version||row.steamOnly)return null;
 const f=rec.facts;
 let main,detail;
 switch(row.id){
  case 'p100-sk-new-cobra-lash':
   main='Level 20: +'+f[0].value+' chains on poisoned hit.';
   detail=main+' Previously +'+f[0].previous.value+' while Ambushing; this is not total chains.';
   break;
  case 'p100-sk-new-worldcutter':
   main='Level 20: '+f[0].value+'% Strike damage.';
   detail=main+' Blood-enhanced pool: '+f[1].value+' base Physical damage per second.';
   break;
  case 'p100-sk-new-cyclone':
   main='Level 20: '+f[1].value+'% Cyclone damage.';
   detail='Main Cyclone damage: '+f[0].value+'% at level '+f[0].level+'; '+f[1].value+'% at level '+f[1].level+'. Sand and Blood effects are separate.';
   break;
  case 'p100-rev1208-contagion':
   main='Level 20: spreads Poison to '+f[1].value+' enemies.';
   detail='Each Poison spreads to '+f[0].value+' enemies at level '+f[0].level+' and '+f[1].value+' at level '+f[1].level+'. Previously one. This is not the Chaos damage-over-time spread count.';
   break;
  case 'p100-sk-new-detonate':
   main='Base trap trigger radius: '+f[0].value+' m.';
   detail=main+' Aim near the traps you want to trigger. This is not the traps’ own explosion radius.';
   break;
  case 'p100-sk-new-concussive-trap':
   main='Level 20: '+f[0].value+'% Ignite-triggered projectile damage.';
   detail=main+' The earlier ember payoff had the same level-20 Attack Damage. The cone was replaced by projectiles.';
   break;
  case 'p100-checked-incinerate':
   main='Ordinary Incinerate: '+f[0].value+'% movement penalty.';
   detail=main+' Applies while performing this skill, not to ordinary walking or Candlemaker’s granted skill.';
   break;
  default:return null;
 }
 return {main,detail,url:rec.source.url};
}

// Selected Picker skills can carry the same exact official patch delta as Search.
function renderPickerSkillDelta101(id,anchor){
 if(!anchor||!Object.hasOwn(publishedSkillDeltas101,id))return '';
 const [name,cat,steam,changes]=publishedSkillDeltas101[id];
 const row=DATA.entries.find(e=>e.id===id);
 if(!row||row.ver!=='1.0.0'||cat!=='Skills'||row.cat!==cat||row.entity!==name||
    anchor.name!==name||Boolean(row.steamOnly)!==steam)return '';
 return '<p class="launch-fix" data-picker-skill-101="'+esc(id)+'"><strong>1.0.1:</strong> '+esc(changes.join(' '))+
  ' <a class="entity-link" href="https://pathofexile2.com/community/post/24252" target="_blank" rel="noopener noreferrer">GGG 1.0.1 notes ↗</a></p>';
}

function renderPublishedSkillDelta101(row,viewKey,position="main"){
 if(viewKey!=='global'||row.ver!=='1.0.0'||!Object.hasOwn(publishedSkillDeltas101,row.id))return '';
 const [name,cat,steam,changes]=publishedSkillDeltas101[row.id];
 if(row.entity!==name||row.cat!==cat||Boolean(row.steamOnly)!==steam)return '';
 const link='<a class="entity-link" id="skill-101-'+esc(position)+'-'+esc(row.id)+'" data-skill-101-history="'+esc(position)+'" aria-label="Read 1.0.1 History for '+esc(name)+' ('+(position==='detail'?'Details':'main card')+')" href="#history-patch-101-24252">'+(position==='main'?'History →':'Read 1.0.1 History →')+'</a>';
 const observation=Object.hasOwn(currentGemObservations101,row.id)?currentGemObservations101[row.id]:null;
 const fact=observation?.fact;
 const current=fact?'Level '+fact.level+': '+fact.value+' Mana (was '+fact.previous+').':'';
 const typed=typedSkillObservation101(row);
 if(position==='main')return '<span data-published-skill-patch="1.0.1">'+(current?'1.0.1 · '+esc(current):typed?'1.0.1 · '+esc(typed.main):'1.0.1 changes in Details')+' · '+link+'</span>';
 const observed=current?'<p data-current-gem-observation="1.0.1"><strong>'+esc(current)+'</strong> <a href="'+esc(observation.source.url)+'" target="_blank" rel="noopener noreferrer">1.0.1 community game data ↗</a></p>':'';
 const typedObserved=typed?'<p data-current-gem-typed-observation="1.0.1"><strong>'+esc(typed.detail)+'</strong> <a href="'+esc(typed.url)+'" target="_blank" rel="noopener noreferrer">1.0.1 community game data ↗</a></p>':'';
 return '<div class="published-skill-delta" data-published-skill-patch="1.0.1"><strong>1.0.1 published notes:</strong> '+esc(changes.join(' '))+' '+link+observed+typedObserved+'<div class="source-tag">Stats below are from earlier patches.</div></div>';
}
const announcedGemPatch100c=new Map([
 ['p100-rev1211-explosive-shot',['Explosive Shot',false,'Quality gives 0–20% more Reload Speed instead of 0–30% more Ignite Magnitude. This is a Quality change, not a change to the Mana cost or base reload speed.']],
 ['p100-checked-living-bomb',['Living Bomb',false,'Spell Cascade can support it. A triggered bomb can now explode even if its target dies.']],
 ['p100-sk-new-whispers-of-the-damned',['Whispers of the Damned',false,'It can empower triggered attacks as well as attacks you use yourself. The separate Warcry change excludes attacks that deal no damage.']],
 ['p100-sk-new-shroud',['Shroud',false,'Shroud’s own damage killing an enemy no longer resets its cooldown. GGG removed the temporary Hotfix 4 restrictions on killing enemies and applying damaging ailments.']],
 ['p100-sk-new-eviscerate',['Eviscerate',false,'The description now explains how it works while dual-wielding. This is wording only, not a change to the skill.']],
 ['sg-9bf0be640ca4f3ca',['Trinity',true,'GGG fixed the missing Quality description. The patch notes did not list a new Quality value.']],
 ['sg-daa0f95c4f696aea',['Tornado Shot',true,'Its tornadoes cannot copy Returning Projectiles. That is different from the earlier hotfix, where copied returning projectiles dealt no damage.']],
]);
function renderAnnouncedGemPatch100c(r){
 const note=announcedGemPatch100c.get(r.id);
 if(!note||r.entity!==note[0]||r.cat!=='Skills'||(note[1]?!r.steamOnly:r.steamOnly||r.ver!=='1.0.0'))return '';
 return '<p class="launch-fix" data-announced-gem-patch="1.0.0c"><a class="entity-link" href="https://pathofexile2.com/community/post/12865" target="_blank" rel="noopener noreferrer">1.0.0c notes ↗</a> '+esc(note[2])+'</p>'+(r.id==='sg-daa0f95c4f696aea'?renderTornadoHotfix101('gem'):'');
}
function renderTornadoHotfix101(context){
 return '<p class="launch-fix" data-tornado-hotfix101="'+esc(context)+'"><a class="entity-link" href="https://pathofexile2.com/community/post/25208" target="_blank" rel="noopener noreferrer">1.0.1 Hotfix 3 ↗</a> Chaining projectiles can be copied again. Restart your client if the copied projectiles are invisible. Returning projectiles still cannot be copied.</p>';
}
function renderSteamSearchDetails(entry){
 const name=Object.hasOwn(SHARED_BANNER_CLIENT_IDS,entry.id)?SHARED_BANNER_CLIENT_IDS[entry.id]:'';
 const banner=name===entry.entity&&DATA.entries.find(row=>row.id==='p100-sk-sys2'&&row.ver==='1.0.0'&&row.cat==='Skills');
 const shared=banner?'<details class="core-roll"><summary>Shared Banner rules · GGG 1.0</summary><p>'+esc(banner.delta)+'</p><p>'+esc(banner.detail)+'</p><a href="'+esc(banner.source_url)+'" target="_blank" rel="noopener noreferrer">Official 1.0 Banner rules ↗</a></details>':'';
 return renderLaunchFix(entry.id,entry.entity,entry.ver)+shared+renderReleaseFacetEvidence(entry)+renderPersistentGroundEngravingConflict(entry)+renderSupportReference(entry)+renderSkillLookup(entry)+databaseGemNote(entry)+renderClientNumbers(entry);
}
// Component notes aren't additional measurements in either numeric table.
const CAST_ON_RULE='Your Energy cap is 10 per 0.1 seconds of total base cast time across your socketed spells. At the cap, all those spells trigger and your Energy drops to zero.';
const SPELL_INVOCATION_RULE='You can store up to 500 Energy before modifiers. Use the Invocation to trigger socketed spells. Each spell costs 10 Energy per 0.1 seconds of its base cast time and can trigger more than once if you have enough Energy.';
const ENERGY_TRIGGER_NOTES=Object.freeze({
 'sg-5ff739a6bf8728aa':['Cast on Critical',CAST_ON_RULE+' Socketed skills deal 20% less damage.'],
 'sg-bfc9c58b882d2d3e':['Cast on Dodge',CAST_ON_RULE],
 'sg-b314f5ca19485ad3':['Cast on Elemental Ailment',CAST_ON_RULE],
 'sg-0bac18b3334e57e7':['Cast on Minion Death','When one of your Persistent Minions is killed, you gain 50 base Energy, scaled by its Power. Very underlevelled minions give less. You can’t socket spells that create minions. '+CAST_ON_RULE],
 'sg-a46e5aeffc130e81':['Barrier Invocation',SPELL_INVOCATION_RULE],
 'sg-7271cb6382bb24f1':['Elemental Invocation',SPELL_INVOCATION_RULE],
 'sg-df8102353568d50e':["Reaper's Invocation",SPELL_INVOCATION_RULE],
 'sg-caff00ab9ba3f393':['Feral Invocation','You can store up to 500 Energy before modifiers. Use the Invocation to create a visage that uses a socketed Shapeshifting Attack once. Each visage costs 10 Energy per 0.1 seconds of that skill’s base attack time. With enough Energy, you can create several at once.']
});
// Ordinary Spirit gems only. The separate Gemling bonuses aren’t regular quality.
const HERALD_EFFECT_NOTES=Object.freeze({
 'p100-sk-15-herald-of-ash':['Herald of Ash','Kill with a non-Herald Attack. The Overkill damage must reach 20% of the enemy’s maximum Life. At 20% ordinary quality, add 5 percentage points to the share of Overkill damage used for Ignite.'],
 'p100-sk-15':['Herald of Blood','Kill an enemy with Blood Loss to trigger a 1.5 m explosion. It uses its own base damage, not your weapon’s. It also deals 15% of the enemy’s Blood Loss as unscalable Physical Attack damage. At 20% ordinary quality, add 4 percentage points to that share.'],
 'sg-e35fcf4961ef6e13':['Herald of Ice','Shatter an enemy with a non-Herald Attack hit. The explosion can’t be evaded and can’t Freeze. At 20% ordinary quality, its radius grows from 1.6 m to 2 m.'],
 'sg-5a45db264b0e9df0':['Herald of Plague','When you kill a Poisoned enemy, each regular Poison spreads to one nearby enemy, preferring different targets when possible. At 20% ordinary quality, add 20 percentage points to the chance to Hinder on spread.'],
 'sg-b8a653810b5b2fac':['Herald of Thunder','Kill a Shocked enemy with a non-Herald Attack hit. Your next 2 Attack hits call down bolts (3 from gem level 11). At 20% ordinary quality, you get 2 more hits. Each bolt deals 40% of base Attack Damage at gem level 4 and 122% at level 20. It hits in a 1 m radius and can’t Shock.']
});
const SKILL_EFFECT_NOTES=Object.freeze({
 ...HERALD_EFFECT_NOTES,
 ...ENERGY_TRIGGER_NOTES,
 'sg-f70a65e503375bc6':['Bind Spectre','','Summoning a Spectre costs up to 35% less Spirit for monsters with low Life and damage. There’s no change for monsters with very high Life and damage.'],
 'sg-3402913fa41c5473':['Blasphemy','Socketed Curses get +1 m to base radius.'],
 'sg-89f20a3ea76a7dbc':['Blink','The cooldown drops from 4.1 seconds at gem level 8 to 3.5 at level 20.'],
 'sg-6823645557f422ef':['Convalescence','Energy Shield recharge starts right away and can’t be interrupted for up to 3.15 seconds at gem level 4 or 3.95 seconds at level 20. The buff ends at full Energy Shield, and you can’t use the skill while full. It costs 20 Mana to start. The 30-second cooldown pauses during the buff.'],
 'p100-sk-3':['Galvanic Rounds','The projectile cannot chain. Its Attack Damage is listed as 109% at gem level 20, not GGG’s 190%. The beam converts 100% of Physical damage to Lightning on this card, versus 30% in the game files below. The beam has 280% more chance to Shock.'],
 'sg-97324b99d210d709':['Lingering Illusion','The spawned illusion lists a 10 Mana cost.'],
 'sg-895f02353e8abcd1':['Projected Mirage','The Mirage has a 10-second cooldown. Socketed skills cannot consume Charges.'],
 'sg-305748cc2f91f5ce':['Skeletal Arsonist','The blast deals 300% of base Attack Damage, converts all Physical damage to Fire and adds 8% of the minion’s maximum Life as Fire damage. The Life limits differ at gem levels 3 and 20: the command lists 83 and 1,379, while Explosive Demise lists 77 and 1,096.','Minions that explode through Explosive Demise now count as Detonators.'],
 'sg-a4315f5b2dbb3943':['Skeletal Cleric','Revive Skeleton takes 1.2 seconds to cast and has a 5-second cooldown. Heal takes 1 second to cast.'],
 'p100-sk-skeletal-frost-mage':['Skeletal Frost Mage','Ice Armour protects minions in a 4 m radius. They take 40% reduced damage from hits.'],
 'sg-cc25ce5af3e531e7':['Skeletal Reaver','Enraged Reavers gain 2 Rage per hit but lose Life over time. Enrage recharges in 4 seconds.'],
 'p100-sk-skeletal-sniper':['Skeletal Sniper','Gas Arrow’s cloud starts at a 1.4 m radius and lasts 8 seconds. It gains 20% more radius per second, up to 80%. A Detonator sets it off.'],
 'sg-7e2a3838b9c4a3aa':['Skeletal Storm Mage','Death Storm strikes fallen Skeletons. Each bolt explodes in a 2 m radius and leaves Shocked Ground of the same size for 6 seconds.'],
 'sg-94e87939f0cf8123':['Tame Beast','Your summoned Beast keeps up to 4 of its monster modifiers.'],
 'p100-sk-trail-of-caltrops':['Trail of Caltrops','Up to 20 Caltrops can stay active. Each lasts 8 seconds or until triggered. The hit Maims in a 0.5 m radius. At gem level 8: 64% of base Attack Damage and 46–70 base Physical damage. At level 20: 143% and 159–238.'],
 'sg-9bf0be640ca4f3ca':['Trinity','Gain 3% more Elemental Damage at gem level 14 and 6% at level 20 per 30 Affinity of any type. RePoE’s tooltip agrees, but the internal name still says 50.']
});
function renderSkillEffect(entry){
 const id=entry.id;
 if(entry.ver!=='1.0.0'||entry.cat!=='Skills'||typeof id!=='string'||Boolean(entry.steamOnly)!==id.startsWith('sg-'))return '';
 const note=Object.hasOwn(SHARED_BANNER_CLIENT_IDS,id)
  ?[SHARED_BANNER_CLIENT_IDS[id],'An Attack hit generates Glory equal to 100% of the monster’s Power before modifiers. At 20% ordinary quality, the Banner has 10% increased reservation efficiency.']
  :Object.hasOwn(SKILL_EFFECT_NOTES,id)?SKILL_EFFECT_NOTES[id]:null;
 if(!note||note[0]!==entry.entity)return '';
 const [name,effect,patch]=note;
 const ggg=patch?'<p>'+entityAnchor({url:'https://pathofexile2.com/community/post/683/comment/1831'},'GGG 1.0',true)+' '+esc(patch)+'</p>':'';
 const [rev,version]=Object.hasOwn(ENERGY_TRIGGER_NOTES,id)||Object.hasOwn(HERALD_EFFECT_NOTES,id)
  ?['70f3cab9de23ffec9f1f514741074f02380405ab','1.0.0.4']
  :['7e93110c833f3308300521bae822862e9f1c1c44','1.0.0.2.8'];
 const pin=name==='Blasphemy'?'':' · <a href="https://github.com/repoe-fork/poe2/blob/'+rev+'/data/skills.json" target="_blank" rel="noopener noreferrer">RePoE '+version+' ↗</a>';
 return '<div data-skill-effect>'+ggg+(effect?'<p><strong>PoE2DB:</strong> '+esc(effect)+pin+'</p>':'')+'</div>';
}
// Community component notes stay outside both the patch and game-file tables.
const CURSE_DURATION_SOURCE_NOTE='PoE2DB and Vaal Tools list a duration of 8.2 seconds at gem level 7. The 1.0 patch notes list 8.4 seconds. All three give 9 seconds at level 20.';
const VAAL_SKILL_NOTES=Object.freeze({
 'p100-sk-temporal-chains':['Temporal Chains','temporal_chains',CURSE_DURATION_SOURCE_NOTE],
 'p100-sk-vulnerability':['Vulnerability','vulnerability',CURSE_DURATION_SOURCE_NOTE],
 'p100-checked-elemental-weakness':['Elemental Weakness','elemental_weakness',CURSE_DURATION_SOURCE_NOTE],
 'p100-sk-volcano':['Volcano','volcano','PoE2DB and Vaal Tools list the Eruption at 4–6 base Fire damage at gem level 1. The 1.0 patch notes give 2–6. All three list 129–194 at level 20.'],
 'p100-sk-18':['Stormblast Bolts','stormblast_bolts','PoE2DB and Vaal Tools give the Explosion 186% of base Attack Damage at gem level 11 and 347% at level 20. GGG lists 632% at level 20. Its 267% figure is for level 9.'],
 'p100-sk-5':['Snipe','snipe','PoE2DB and Vaal Tools split the two explosions. At gem levels 3 and 20, the ordinary Explosion deals 484% and 1449% of base Attack Damage; Icy Blast deals 582% and 2337%. GGG lists 484% and 2337% under Icy Blast.'],
 'sg-4101f63e15f02313':['Withering Presence','withering_presence','The aura periodically inflicts nearby enemies with Withered. Quality adds up to 1 second to Withered’s duration.'],
 'sg-a28f6cd2bb7106f3':['Freezing Salvo','freezing_salvo','The attack repeats once per broken Seal. Modifiers to projectile count change the number of repeats instead.'],
 'p100-sk-new-contingency-plan':['Contingency Plan','contingency_plan','While the buff lasts, Trap skills throw one extra Trap and your Trap limit goes up by 4.'],
 'p100-sk-new-nightmare':['Nightmare','nightmare','Shade Whip deals 111% Attack Damage at gem level 13 and 156% at level 20. Its Attack Speed is 30% of base, with 30% more while dual wielding.'],
 'p100-sk-new-weaver-s-trap':["Weaver's Trap",'weaver_s_trap','Throw uses 70% of base Attack Speed and spends the socketed Traps’ cooldowns together. Traps that trigger as soon as they arm go off in socket order, left to right. Ordinary quality gives socketed skills 0–10% increased Cooldown Recovery Rate.'],
 'sg-a4315f5b2dbb3943':['Skeletal Cleric','skeletal_cleric','Heal · Life Regeneration granted: 218.32 at gem level 13 and 454.05 at level 20.'],
 'sg-bbaf3d25a13b6822':['Shard Scavenger','shard_scavenger','Crossbow Attacks spend no bolts during the buff. Ordinary quality gives 0–10% increased Reservation Efficiency.'],
 'sg-20981ca08dc213bc':['Sacrifice','sacrifice','While Sacrifice is active, your skills can use Undead minions that can revive in place of corpses, but your minions revive more slowly. Ordinary quality makes them revive 0–5% more quickly.'],
 'p100-sk-new-bloodied-blade':['Bloodied Blade','bloodied_blade','The explosion has a 1.5 m radius. Its Attack Damage rises from 65% at gem level 1 to 265% at level 20.'],
 'p100-sk-new-charged-slash':['Charged Slash','charged_slash','Attack Damage from gem level 1 to 20: Readied Spin 30% → 306%, lightning projectiles 60% → 187%.'],
 'p100-sk-new-concussive-trap':['Concussive Trap','concussive_trap','Attack Damage from gem level 3 to 20: shockwave 85% → 254%, Icy Blast on consuming Freeze 303% → 1217%, embers on consuming Ignite 97% → 290%.'],
 'p100-sk-new-cyclone':['Cyclone','cyclone','From gem level 7 to 20, Sand disks go from 16% to 31% Attack Damage and Blood waves from 115% to 218%. Channelling costs 15.5 → 49.28 Mana per second. Attack speed modifiers affect that cost.'],
 'p100-sk-new-freezing-trap':['Freezing Trap','freezing_trap','Attack Damage from gem level 1 to 20: main explosion 50% → 181%, small explosions 10% → 31%, Ice Fragments 45% → 140%.'],
 'p100-sk-new-null-trap':['Null Trap','null_trap','Attack Damage from gem level 11 to 20: trap explosion 261% → 453%, Grasp of Darkness explosion 55% → 102%.'],
 'p100-sk-new-shroud':['Shroud','shroud','Shroud hits and Blinds within 2.5 m of the Shade. Against Unique monsters, the Blind reaches 8 m.'],
});
function renderVaalSkillNote(entry){
 if(entry.ver!=='1.0.0'||entry.cat!=='Skills'||!Object.hasOwn(VAAL_SKILL_NOTES,entry.id)||Boolean(entry.steamOnly)!==entry.id.startsWith('sg-'))return '';
 const [name,slug,note]=VAAL_SKILL_NOTES[entry.id];
 if(entry.entity!==name)return '';
 const withered=slug==='withering_presence'&&DATA.entries.find(r=>r.id==='p100-checked-withered'&&r.ver===entry.ver&&r.entity==='Withered');
 const mechanic=withered?'<p><a href="#'+esc(withered.id)+'">Withered in 1.0</a>: '+esc(withered.detail)+'</p>':'';
 return '<p data-vaal-skill><a class="entity-link entity-inline" href="https://vaal.tools/skills/'+slug+'/" target="_blank" rel="noopener noreferrer">Vaal Tools 1.0 ↗</a> '+esc(note)+'</p>'+mechanic;
}
function renderConvalescenceAdditionalQuality(entry){
 if(entry.id!=='sg-6823645557f422ef'||entry.entity!=='Convalescence'||entry.ver!=='1.0.0'||entry.cat!=='Skills'||!entry.steamOnly)return '';
 return '<p data-convalescence-additional-quality><a class="entity-link entity-inline" href="https://vaal.tools/skills/convalescence/" target="_blank" rel="noopener noreferrer">Vaal Tools 1.0.1 ↗</a> Gemling Legionnaire’s <a class="entity-link entity-inline" href="https://raw.githubusercontent.com/grindinggear/poe2-skilltree-export/1a72b08b75823aae3110523a81f164a99511e7e7/data.json" target="_blank" rel="noopener noreferrer">Advanced Thaumaturgy</a> adds 0–30% increased Cooldown Recovery Rate from Convalescence’s quality, alongside its ordinary duration bonus.</p>';
}
function renderBlinkAdditionalQuality(entry){
 if(entry.id!=='sg-89f20a3ea76a7dbc'||entry.entity!=='Blink'||entry.ver!=='1.0.0'||entry.cat!=='Skills'||!entry.steamOnly)return '';
 return '<p data-blink-additional-quality><a class="entity-link entity-inline" href="https://vaal.tools/skills/blink/" target="_blank" rel="noopener noreferrer">Vaal Tools 1.0.1 ↗</a> With Gemling Legionnaire’s <a class="entity-link entity-inline" href="https://raw.githubusercontent.com/grindinggear/poe2-skilltree-export/1a72b08b75823aae3110523a81f164a99511e7e7/data.json" target="_blank" rel="noopener noreferrer">Advanced Thaumaturgy</a>, Blink’s quality also adds 0–2.5 metres to the teleport. Its ordinary quality still improves cooldown recovery.</p>';
}
// Current Lineage effects not included in the earlier 1.0.0.2 observations.
const CURRENT_LINEAGE_SUPPORT_101=Object.freeze({
 "p100-sup-new-innocence-s-ambition":["Innocence's Ambition","innocence_s_ambition","Innocences_Ambition","Supported skills cannot Ignite. Their projectiles pierce Ignited enemies an additional time. Use another skill to apply Ignite first."],
 "p100-sup-new-meginord-s-pride":["Meginord's Pride","meginord_s_pride","Meginords_Pride","Hits from supported skills apply Sundered Armour to enemies with Fully Broken Armour."],
 "p100-sup-new-lundara-s-gale":["Lundara's Gale","lundara_s_gale","Lundaras_Gale","Cooldown Recovery Rate modifiers on the supported Storm skill also change how often Gale triggers."]
});
function renderCurrentLineageSupport101(entry){
 if(entry.ver!=='1.0.0'||entry.cat!=='Support Gems'||entry.steamOnly||!Object.hasOwn(CURRENT_LINEAGE_SUPPORT_101,entry.id))return '';
 const [name,slug,db,note]=CURRENT_LINEAGE_SUPPORT_101[entry.id];
 if(name!==entry.entity)return '';
 const link=(url,label)=>'<a class="entity-link entity-inline" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>';
 return '<p data-current-lineage-support-101>'+link('https://vaal.tools/gems/'+slug+'/','Vaal Tools 1.0.1 ↗')+' '+esc(note)+' '+link('https://poe2db.tw/us/'+db,'PoE2DB ↗')+'</p>';
}
// Current support mechanics missing from the earlier numerical observations.
const CURRENT_SUPPORT_MECHANIC_101=Object.freeze({
 "p100-sup-new-armour-implosion":["Armour Implosion","armour_implosion","https://poe2db.tw/us/Armour_Implosion","PoE2DB ↗","Use another skill to break armour first. The supported skill cannot break armour; its hits consume Fully Broken Armour to trigger Implosion."],
 "p100-sup-new-infernal-empowerment":["Infernal Empowerment","infernal_empowerment","https://poe2db.tw/us/Infernal_Empowerment","PoE2DB ↗","Link this to a skill that Empowers another skill. Killing blows from melee attacks it Empowers trigger a fire explosion (Combust)."],
 "p100-sup-new-grounding-rod":["Grounding Rod","grounding_rod","https://poe2db.tw/us/Grounding_Rod","PoE2DB ↗","Electrocute with your supported attack to apply Grounding Rod. Hit the marked enemy with a chaining Lightning beam to trigger Lightning Burst; the mark disappears when Electrocution ends."],
 "p100-sup-new-reprieve":["Reprieve","reprieve","https://poe2db.tw/us/Reprieve","PoE2DB ↗","Using the supported skill yourself triggers the nearby Slow, without needing a hit."],
 "p100-sup-new-sevira-s-devotion":["Sevira's Devotion","sevira_s_devotion","https://poe2db.tw/us/Seviras_Devotion","PoE2DB ↗","A supported attack hit triggers Blood Nova at the enemy and leaves Blood Ground. The Nova's base damage comes from Life spent, not your weapon, and cannot be evaded."],
 "p100-sup-new-calculated-traps":["Calculated Traps","calculated_traps","https://poe2db.tw/us/Calculated_Traps","PoE2DB ↗","Enemies walking over your supported traps won't trigger them. Detonator skills can set them off."],
 "p100-sup-new-planned-fuse":["Planned Fuse","planned_fuse","https://poe2db.tw/us/Planned_Fuse","PoE2DB ↗","Grenades from supported skills only explode when a Detonator skill sets them off."],
 "p100-sup-new-infusion-inhibitor":["Infusion Inhibitor","infusion_inhibitor","https://exilenexus.com/poe2/gems/infusion-inhibitor","Exile Nexus ↗","Supported skills cannot consume Infusions."],
 "p100-sup-new-fire-inhibitor":["Fire Inhibitor","fire_inhibitor","https://poe2db.tw/us/Fire_Inhibitor","PoE2DB ↗","Supported skills cannot consume Fire Infusions."],
 "p100-sup-new-cold-inhibitor":["Cold Inhibitor","cold_inhibitor","https://poe2db.tw/us/Cold_Inhibitor","PoE2DB ↗","Supported skills cannot consume Cold Infusions."],
 "p100-sup-new-lightning-inhibitor":["Lightning Inhibitor","lightning_inhibitor","https://poe2db.tw/us/Lightning_Inhibitor","PoE2DB ↗","Supported skills cannot consume Lightning Infusions."],
 "p100-sup-new-overchannel":["Overchannel","overchannel","https://poe2db.tw/us/Overchannel","PoE2DB ↗","After gaining Overchannel, use a non-Channelling skill immediately after you stop Channelling to Empower it with the same 15% more damage bonus."],
 "p100-sup-new-beguiling-shades":["Beguiling Shades","beguiling_shades","https://pathofmuffins.com/gems/beguiling-shades","Path of Muffins 1.0.1 ↗","Link it to a skill that puts you into Stealth. When you’re about to be detected, it sacrifices your nearest Shade to avoid detection for 1 second. This can happen repeatedly while you have Shades to sacrifice."],
 "p100-sup-new-explosive-retreat":["Explosive Retreat","explosive_retreat","https://poe2db.tw/us/Explosive_Retreat","PoE2DB ↗","When the supported skill puts you into Stealth, it drops a detonating projectile at your feet. The bomb copies the linked skill gem’s level: at gem levels 1–20 its Attack Damage is 50–181% of base. Its projectiles cannot Fork."],
 "p100-sup-new-volatile-shades":["Volatile Shades","volatile_shades","https://poe2db.tw/us/Volatile_Shades","PoE2DB ↗","Shades created by the linked skill trigger a separate explosion on death. The explosion copies that skill gem’s level, dealing 60–245% of base Attack Damage at gem levels 1–20. Shade damage modifiers also apply to the explosion."],
 "p100-sup-new-puppet-master-i":["Puppet Master I","puppet_master_i","https://poe2db.tw/us/Puppet_Master_I","PoE2DB ↗","Link to a Persistent Buff. While it is active, each time one of your minions revives you have a 30% Surpassing Chance to gain a Puppet Master stack. Reserves an extra 15 Spirit. Each stack lasts 8 seconds independently (base limit 5), giving minions 10% increased Command Skill damage, 2% increased Movement Speed and 3% increased Skill Speed.",true],
 "p100-sup-new-puppet-master-ii":["Puppet Master II","puppet_master_ii","https://poe2db.tw/us/Puppet_Master_II","PoE2DB ↗","Link to a Persistent Buff. While it is active, each time one of your minions revives you have a 50% Surpassing Chance to gain a Puppet Master stack. Reserves an extra 30 Spirit. Each stack lasts 8 seconds independently (base limit 5), giving minions 10% increased Command Skill damage, 2% increased Movement Speed and 3% increased Skill Speed.",true],
 "p100-sup-new-imminent-doom":["Imminent Doom","imminent_doom","https://poe2db.tw/us/Imminent_Doom","PoE2DB ↗","Link to a Curse you cast yourself. When that Curse is removed from an enemy, Doom Blast hits around that enemy after up to 0.4 seconds. It copies the linked gem’s level: 10–18 base Chaos damage at level 1 and 325–604 at level 20, with a 2-metre base radius. Linked Curses have 60% less duration."],
 "p100-sup-new-atmospheric-mana":["Atmospheric Mana","atmospheric_mana","https://poe2db.tw/us/Atmospheric_Mana","PoE2DB ↗","Link to a Persistent Buff (30 extra Spirit reservation). While active, reaching Low Mana lets you cast or trigger Spells despite insufficient Mana for the next 4 seconds."]
});
function renderCurrentSupportMechanic101(entry){
 if(entry.ver!=='1.0.0'||entry.cat!=='Support Gems'||entry.steamOnly||!Object.hasOwn(CURRENT_SUPPORT_MECHANIC_101,entry.id))return '';
 const [name,slug,ref,provider,note,puppetMaster]=CURRENT_SUPPORT_MECHANIC_101[entry.id];
 if(name!==entry.entity)return '';
 const link=(url,label)=>'<a class="entity-link entity-inline" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>';
 return '<p data-current-support-mechanic-101>'+link('https://vaal.tools/gems/'+slug+'/','Vaal Tools 1.0.1 ↗')+' '+esc(note)+' '+link(ref,provider)+(puppetMaster===true?' '+link('https://vaal.tools/mechanics/puppet_master/','Puppet Master buff (Vaal Tools 1.0.1) ↗')+' '+link('https://poe2db.tw/us/Puppet_Master','Puppet Master buff (PoE2DB) ↗'):'')+'</p>';
}
// Current skill mechanics separate from the earlier numerical observations.
const CURRENT_SKILL_MECHANIC_101=Object.freeze({
 "p100-sk-new-duplicity":["Duplicity","duplicity","Duplicity","Bait the next nearby enemy hit with Duplicity. A Shade takes the triggering hit instead as you teleport behind the enemy in Stealth, but avoiding damage builds Heavy Stun on you. If that hit Heavy Stuns you, none of Duplicity’s other effects happen. Its Grasp of Darkness makes affected enemies explode when killed, immobilised or when the debuff is consumed. Collect the Remnant for 3 Darkness.",null],
 "p100-sk-new-shadow-extraction":["Shadow Extraction","shadow_extraction","Shadow_Extraction","Hit an enemy Engulfed in Darkness to consume the debuff and summon a Shade that backstabs them. Dual-wielding adds a main-hand hit to the spinning attack. The separate Backstab hits with both weapons at 35% less damage when dual-wielding.",null],
 "p100-sk-new-shroud":["Shroud","shroud","Shroud","Shroud dashes you into Stealth, leaving a Shade where you started; you can use it to interrupt another skill. If it has no uses left, killing an enemy resets its cooldown only while you are out of Stealth. Shroud’s own damage cannot reset it.",null],
 "p100-sk-new-rain-of-steel":["Rain of Steel","rain_of_steel","Rain_of_Steel","Heavy Stun enemies to build Glory. At 40 Glory, Rain of Steel fires 15 projectiles before modifiers, each planting a Buried Blade on impact. Buried Blades triggered this way have a base limit of 17.",null],
 "p100-sk-new-blade-plunge":["Blade Plunge","blade_plunge","Blade_Plunge","Release Blade Plunge to explode the Buried Blades. Hold it for one additional attack time to prime them: primed explosions deal 150% more damage and have +0.4 metres to radius. From Blood Stance or Sand Stance, it creates Blood Pools or sand disks respectively around the blades while you hold the skill.",null],
 "p100-sk-new-engage":["Engage","engage","Engage","Hit a Parried enemy with Engage to consume Parried, trigger an explosion with a base radius of 2 metres, and gain Frenzy Charges (1 at gem level 1, 2 from level 8, 3 from level 16). You can use Engage to interrupt another skill.",null],
 "p100-sk-new-charged-slash":["Charged Slash","charged_slash","Charged_Slash","Use regular Charged Slash if you need to apply Shock. From Ready Stance, it spins and fires 5 chaining projectiles before modifiers, but neither the spin nor its projectiles can Shock. Charged Slash also charges Buried Blades on hit.",null],
 "p100-sk-new-earthrend":["Earthrend","earthrend","Earthrend","Earthrend leaves a Buried Blade at the end of the fissure. From Ready Stance, it instead places blades along the fissure. Up to 12 blades can be active, each lasting 8 seconds before modifiers. Chaining Lightning beams charge them for 4 seconds so they zap nearby targets.",null],
 "p100-sk-new":["Arcane Parry","arcane_parry","Arcane_Parry","While active, Arcane Parry imbues your Parry in 4 seconds before modifiers. Cooldown Recovery Rate also changes imbuement speed. Once fully imbued, your next successful Parry triggers Arcane Wave. It applies Parried to enemies hit and gives you Arcane Enhancement for 4 seconds, letting your Physical Attack damage leech Mana.",null],
 "p100-sk-new-whispers-of-the-damned":["Whispers of the Damned","whispers_of_the_damned","Whispers_of_the_Damned","The Warcry has a 6-metre radius. It Empowers one Attack per 10 enemy Power in range, counting up to 50 Power.",null],
 "p100-sk-new-eclipse":["Eclipse","eclipse","Eclipse","After the first 3 seconds, the Darkness drain rate increases by 100% each second. While active, attacks count as used from Stealth and as expending maximum Darkness; Shade durations pause.",null],
 "p100-sk-new-eviscerate":["Eviscerate","eviscerate","Eviscerate","You cannot gain Frenzy Charges while using Eviscerate. Both weapons hit separately when dual-wielding.",null],
 "p100-sk-new-scrap-collector":["Scrap Collector","scrap_collector","Scrap_Collector","Ordnance lets you bypass Trap and Grenade skill cooldowns. Its default maximum is 3 before modifiers.","https://poe2db.tw/us/Ordnance"],
 "p100-sk-new-spirits-of-solerai":["Spirits of Solerai","spirits_of_solerai","Spirits_of_Solerai","While active, Fire Area Spells you or your Meta Minions use summon a Spirit on use; Fire Projectile Spells summon a Spirit on their first target hit. Spirits are invulnerable and last 12 seconds. Their base limit is 6 at gem levels 4–5, 7 from level 6, 8 from level 11 and 9 at levels 16–20. At 20% quality, the limit increases by 3 and Spiritfire deals 20% more Fire damage.",null],
 "p100-sk-new-soul-extraction":["Soul Extraction","soul_extraction","Soul_Extraction","Apply Decay first. At gem level 11, Soul Extraction deals 33.8 base Chaos damage per second plus 338.2 against targets with Decay; at level 20 those rates are 151.6 and 1516. It removes 473.5–2668.1 Decay per second over those gem levels. Spell Damage modifiers also scale its damage over time.",null],
 "p100-sk-new-molten-forge":["Molten Forge","molten_forge","Molten_Forge","The anvil lands after 1 second. Hit it with a Strike to gain 1 Forged in Flame and trigger a shockwave, which can trigger once every 0.3 seconds. The anvil lasts 10 seconds or 6 hits before modifiers. Ignite the anvil for shockwaves to gain 50% of Physical damage as extra Fire damage. At 20% quality the anvil survives 2 extra hits, and ignited-anvil shockwaves gain 25% of Physical damage as extra Fire damage from quality.",null],
 "p100-sk-new-blood-rage":["Blood Rage","blood_rage","Blood_Rage","Blood Rage spends all your Rage for a 5% Surpassing Chance to gain a Frenzy Charge per Rage consumed. At 20% quality, it gives 20% increased Damage if you consumed a Frenzy Charge in the last 4 seconds, and a 10% chance when gaining a Frenzy Charge to gain an additional one.",null]
});
function renderCurrentSkillMechanic101(entry){
 if(entry.ver!=='1.0.0'||entry.cat!=='Skills'||entry.steamOnly||!Object.hasOwn(CURRENT_SKILL_MECHANIC_101,entry.id))return '';
 const [name,slug,db,note,keyword]=CURRENT_SKILL_MECHANIC_101[entry.id];
 if(name!==entry.entity)return '';
 const link=(url,label)=>'<a class="entity-link entity-inline" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>';
 return '<p data-current-skill-mechanic-101>'+link('https://vaal.tools/skills/'+slug+'/','Vaal Tools 1.0.1 ↗')+' '+esc(note)+' '+link('https://poe2db.tw/us/'+db,'PoE2DB ↗')+(keyword?' '+link(keyword,'Ordnance ↗'):'')+'</p>';
}
// Additional current Support effects, separate from GGG patch changes and Steam tables.
const PINNED_SUPPORT_NOTES=Object.freeze({
 "p100-sup-new-ngamahu-s-fire":["Ngamahu's Fire", "1218454", "Supported Fire Spells you cast yourself can spend 1 Endurance Charge for an Ancestral Boost. For these spells, that means 30% more damage and 25% increased area of effect.", "162"],
 "sg-7c25b85398eeef5d":["Varashta's Blessing", "1235421", "The tooltip says supported skills deal 10% more damage for each different Command skill you used in the last 15 seconds. The internal stat name says 8 seconds. Skills used by minions don’t qualify."],

 "sg-60523eefe05c8c8b":["Helbrym's Hide", "1207409", "Helbrym’s Composure stores the damage you take. When it expires, you gain Guard equal to 50% of the stored damage and Rage equal to 3% of the same damage.", "1978"],
 "p100-sup-new-vampirism":["Vampirism", "1233908", "Vampirically Boosted Strikes deal 30% more Physical damage and leech 30% of Physical damage as Life.", "4542"],
 "p100-support-review-selfless-remnants":["Selfless Remnants", "1225980", "When you pick up a Remnant from a supported skill, allies in your Presence get its effect instead of you. Presence has a base radius of 4 metres.", "3514"],
 "p100-rev1210-sand-and-death":["Sand and Death", "1225580", "Supported melee hits that kill a blinded enemy grant Sand-Ingrained. Outside Sand Stance, a skill with a Sand Stance bonus can spend it to get that bonus. Supported skills can’t inflict Blind.", "3850"],
 "p100-rev1211-compound-fracture":["Compound Fracture", "1225236", "Supported hits on Heavy Stunned enemies aggravate Bleeding. Aggravated Bleeding treats the enemy as moving, so it deals 100% extra damage even while they stand still.", "90"],
 "p100-sup-12":["Electrocute", "1199043", "Lightning damage from supported hits builds up Electrocution. Once Electrocuted, the enemy can’t act for 5 seconds by default.", "1202"],
 "p100-sup-9-atziri-s-allure":["Atziri's Allure", "1185371", "A target normally has a limit of one Curse. Supported Curses you cast yourself ignore that limit but also reflect back onto you.", "958"],
 "p100-sup-new-blood-reave":["Blood Reave", "1187538", "Supported melee hits that kill a bleeding enemy grant Blood-Soaked. Outside Blood Stance, a skill with a Blood Stance bonus can spend it to get that bonus. Supported skills can’t inflict Bleeding.", "390"],
 "p100-support-review-adhesive-grenades-i":["Adhesive Grenades I", "1182887", "Supported grenades stop where they first land instead of bouncing."],
 "p100-support-review-astral-projection":["Astral Projection", "1185218", "Supported Novas are centred on the target instead of on you."],
 "p100-support-review-embitter":["Embitter", "1199613", "If a supported skill would gain extra hit damage of another type, it gains that damage as Cold instead."],
 "p100-support-review-gambleshot":["Gambleshot", "1205522", "Supported projectiles that aren’t aimed at the ground randomly Fork, Chain one extra time, or Pierce one extra time."],
 "p100-support-review-withering-touch":["Withering Touch", "1237451", "Supported hits can inflict Withered based on Chaos damage dealt relative to the enemy’s Ailment Threshold. The chance can surpass 100%."],
 "sg-54597f30b9898a9e":["Break Posture", "1195066", "Supported Attack hits Daze enemies when they fully break the enemy’s Armour."],
});
function renderPinnedSupportNote(entry){
 if(entry.ver!=='1.0.0'||entry.cat!=='Support Gems'||Boolean(entry.steamOnly)!==entry.id.startsWith('sg-')||!Object.hasOwn(PINNED_SUPPORT_NOTES,entry.id))return '';
 const [name,line,note,keyword]=PINNED_SUPPORT_NOTES[entry.id];
 if(entry.entity!==name)return '';
 const source='https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/data/';
 const link=(file,anchor,label)=>'<a class="entity-link entity-inline" href="'+source+file+'.json#L'+anchor+'" target="_blank" rel="noopener noreferrer">'+label+'</a>';
 return '<p data-pinned-support-effect>'+link('skills',line,'RePoE 1.0.0.2.8 ↗')+' '+esc(note)+(keyword?' '+link('keywords',keyword,'Mechanic ↗'):'')+'</p>';
}
// Primary qualityStats only (PoB 3d6df1a6, act_str/int/dex). Do not include the Gemling bonus.
const ORDINARY_QUALITY=Object.freeze({
 "sg-b314f5ca19485ad3":["Cast on Elemental Ailment",15,"Energy gained","Cast_on_Elemental_Ailment"],
 "sg-5ff739a6bf8728aa":["Cast on Critical",10,"Reservation Efficiency","Cast_on_Critical"],
 "sg-a46e5aeffc130e81":["Barrier Invocation",15,"Energy gained","Barrier_Invocation"],
 "sg-bfc9c58b882d2d3e":["Cast on Dodge",10,"Reservation Efficiency","Cast_on_Dodge"],
 "sg-71fba5b21d76ac2e":["Ghost Dance",20,"Reservation Efficiency","Ghost_Dance"],
 "p100-sk-18-explosive-grenade":["Explosive Grenade",20,"Cooldown Recovery Rate","Explosive_Grenade"],
 "sg-96e78a165c3c7cb7":["Flash Grenade",20,"Cooldown Recovery Rate","Flash_Grenade"],
 "sg-430699b1e71b3aec":["Oil Grenade",20,"Cooldown Recovery Rate","Oil_Grenade"],
 "p100-sk-2":["Gas Grenade",20,"Cooldown Recovery Rate","Gas_Grenade"],
 "sg-f1e6e16e2ed2f0a7":["Voltaic Grenade",20,"Cooldown Recovery Rate","Voltaic_Grenade"],
 "sg-0bac18b3334e57e7":["Cast on Minion Death",20,"Energy gained","Cast_on_Minion_Death"],
 "sg-92e170385e2da5af":["Emergency Reload",10,"Cooldown Recovery Rate","Emergency_Reload"],
 "p100-sk-18-cluster-grenade":["Cluster Grenade",20,"Cooldown Recovery Rate","Cluster_Grenade"],
 "sg-df8102353568d50e":["Reaper's Invocation",20,"Energy gained","Reapers_Invocation"],
 "sg-917b46be8f9b3936":["Archmage",10,"Reservation Efficiency","Archmage"],
 "p100-sk-sys3-forge-hammer":["Forge Hammer",10,"Cooldown Recovery Rate","Forge_Hammer"],
 "p100-sk-19-ice-shot":["Ice Tipped Arrows",10,"Cooldown Recovery Rate","Ice-Tipped_Arrows"],
 "sg-caff00ab9ba3f393":["Feral Invocation",20,"Energy gained","Feral_Invocation"],
 "p100-sk-new-echoing-strikes":["Echoing Strikes",20,"Cooldown Recovery Rate","Echoing_Strikes"],
 "p100-sk-new-blade-conduit":["Blade Conduit",20,"Cooldown Recovery Rate","Blade_Conduit"],
 "p100-sk-new-contingency-plan":["Contingency Plan",20,"Cooldown Recovery Rate","Contingency_Plan"],
});
function renderOrdinaryQuality(entry){
 if(entry.ver!=='1.0.0'||entry.cat!=='Skills'||!Object.hasOwn(ORDINARY_QUALITY,entry.id)||
    Boolean(entry.steamOnly)!==entry.id.startsWith('sg-'))return '';
 const [name,pct,effect,path]=ORDINARY_QUALITY[entry.id];
 if(name!==entry.entity)return '';
 const ref=entityAnchor({url:'https://poe2db.tw/us/'+path},'PoE2DB',true);
 return '<p data-ordinary-quality><strong>At 20% quality:</strong> '+pct+'% increased '+effect+' · '+ref+'</p>';
}
function renderClientNumbers(entry,includeSteam=true){
 const routes=CLIENT_NUMERIC_ROUTES.get(entry.id)||[];
 const hasSteam=includeSteam&&routes.some(route=>route.build==='27351993');
 const ledgerHerald=includeSteam&&!entry.steamOnly&&Object.hasOwn(HERALD_EFFECT_NOTES,entry.id)&&routes.some(route=>route.build==='1.0.0.2');
 const merged=hasSteam&&entry.reviewed?.length&&entry.reviewed.every(line=>line[2]==='steam-27351993');
 const lazy=(build,label,prior='')=>routes.some(route=>route.build===build)
  ?'<details class="client-observation client-numeric" '+(merged&&build==='27351993'?'data-reviewed-properties ':'')+'data-client-build="'+build+'" data-client-id="'+esc(entry.id)+'" data-client-version="'+esc(entry.ver)+'" ontoggle="loadClientNumbers(this)"><summary>'+label+'</summary>'+prior+'<p data-client-status role="status"></p><div data-client-content></div></details>':'';
 const prior=merged?renderReviewedProperties(entry,true):'';
 const steam=hasSteam?lazy('27351993','From the 1.0 game files',
  '<p>Some stats only. The listed levels don’t tell you whether you can get the gem.</p>'+prior):'';
 return (includeSteam?renderPinnedSupportNote(entry)+renderCurrentLineageSupport101(entry)+renderCurrentSupportMechanic101(entry)+renderCurrentSkillMechanic101(entry)+renderVaalSkillNote(entry)+renderConvalescenceAdditionalQuality(entry)+renderBlinkAdditionalQuality(entry)+renderOrdinaryQuality(entry):'')+(hasSteam||ledgerHerald?renderSkillEffect(entry):'')+(merged?'':renderReviewedProperties(entry))+steam+
  lazy('1.0.0.2','From the 1.0.0.2 game files')+renderObservedClientDetails(entry)+
  lazy('0.5.5.10','From older game files (0.5.5.10)');
}
function checkoutClientNumbers(build,id,version,asset){
 const entry=DATA.entries.find(e=>e.id===id&&e.ver===version);
 const r=asset?.records&&Object.hasOwn(asset.records,id)?asset.records[id]:null;
 if(build==='27351993'){
  const skill=entry||steamSearchRows.get(id);
  const support=r?.kind==='Support'||r?.kind==='Lineage';
  if(!skill||skill.cat!==(support?'Support Gems':'Skills')||version!=='1.0.0'||asset.build!==build||asset.schema_version!==1||
     !r?.fields?.length||!Array.isArray(r.conditions)||(skill.steamOnly&&r.name!==skill.entity))
   throw staleNumeric('Wrong Steam skill');
  return r;
 }
 if(!entry||!['Skills','Support Gems'].includes(entry.cat)||!r||asset.schema_version!==1||asset.build!==build||
  r.entity!==entry.entity||r.anchor_version!==version||Object.keys(r).sort().join()!=='anchor_version,entity,notes,sources,tables'||
  (build==='1.0.0.2'&&version!=='1.0.0'))throw staleNumeric('Wrong client record');
 const txt=(x,max)=>typeof x==='string'&&x.trim().length>0&&x.length<=max;
 const sources=r.sources;
 if(!Array.isArray(sources)||sources.length<1||sources.length>12||new Set(sources).size!==sources.length||
    !sources.every(s=>Object.hasOwn(CLIENT_NUMERIC_SOURCES,s)&&(build==='0.5.5.10')===s.startsWith('repoe-'))||
    !Array.isArray(r.notes)||r.notes.length>12||!r.notes.every(n=>Array.isArray(n)&&n.length===2&&txt(n[0],100)&&txt(n[1],450))||
    !Array.isArray(r.tables)||r.tables.length>6||!(r.notes.length||r.tables.length))
  throw staleNumeric('Wrong client data schema');
 for(const t of r.tables){
  if(!t||!['active-level','table-index'].includes(t.axis)||(t.axis==='active-level'&&entry.cat!=='Skills')||
   !txt(t.title,100)||!txt(t.scope,360)||!Array.isArray(t.columns)||t.columns.length<1||t.columns.length>4||
   !t.columns.every(c=>txt(c,70))||!Array.isArray(t.rows)||t.rows.length<1||t.rows.length>50)throw staleNumeric('Wrong client numeric table');
  let last=0;
  for(const row of t.rows){
   if(!Array.isArray(row)||row.length!==t.columns.length+1||!Number.isInteger(row[0])||row[0]<=last||row[0]>100||
    !row.slice(1).every(x=>Number.isFinite(x)&&Math.abs(x)<=1e12))throw staleNumeric('Wrong client level data');
   last=row[0];
  }
 }
 return r;
}
function fetchClientNumbers({build,key,digest}){
 const path='./data/client-numerics/'+key+'.'+digest+'.json';
 if(!/^(1\.0\.0\.2|0\.5\.5\.10|27351993)-[a-f0-9]$/.test(key)||!/^[a-f0-9]{64}$/.test(digest))throw staleNumeric('Wrong client asset path');
 if(!CLIENT_NUMERIC_REQUESTS.has(path)){
  const p=(async()=>{
   const response=await fetch(path,{credentials:'same-origin',redirect:'error'});
   if([404,410].includes(response.status))throw staleNumeric('Client asset unavailable');
   if(!response.ok)throw Error('Client asset not received');
   const bytes=await response.arrayBuffer();
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
   if(hash!==digest)throw staleNumeric('Client asset digest mismatch');
   try{
    const asset=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    if(!asset||asset.schema_version!==1||asset.build!==build||!asset.records||Array.isArray(asset.records))throw Error('wrong client shard shape');
    return asset;
   }catch{throw staleNumeric('Wrong client shard');}
  })().catch(err=>{if(!err.stale)CLIENT_NUMERIC_REQUESTS.delete(path);throw err;});
  CLIENT_NUMERIC_REQUESTS.set(path,p);
 }
 return CLIENT_NUMERIC_REQUESTS.get(path);
}
function steamSkillMarkup(r){
 const lines=r.fields.map(f=>{
  const describe=value=>{
   const parts=Array.isArray(value)?value:[value];
   const unit=value===1?f.unit?.replace(/^(second|use|.* Charge)s$/,'$1'):f.unit;
   return esc(f.template?f.template.replace(/\{(\d+)\}/g,(_,i)=>parts[i]):
    String(value)+(unit.startsWith('%')?'':' ')+unit);
  };
  const prefix=f.template?(f.component===r.name?'':f.component):f.label;
  const title=prefix?'<strong>'+esc(prefix)+'</strong> — ':'';
  const start='<li data-steam-field="'+esc(f.key)+'">';
  if(f.axis!=='levels')return start+title+describe(f.value)+'</li>';
  const levels=f.values.flatMap((v,i)=>v==null?[]:[{level:i+1,text:'Lv '+(i+1)+' — '+describe(v)}]);
  const list=levels.map(x=>'<li data-level="'+x.level+'">'+x.text+'</li>').join('');
  return start+'<details class="core-roll"><summary><span>'+title+levels[0].text+' · By level</span></summary><ul>'+list+'</ul></details></li>';
 });
 return r.conditions.map(s=>'<p>'+esc(s)+'</p>').join('')+'<ul>'+lines.join('')+'</ul>';
}
function steamSupportMarkup(r){
 // A granted action has its own trigger and numbers, even if its sibling uses identical wording.
 const groups=new Map();
 for(const field of r.fields){
  const group=field.layer==='secondary'?field.key.split('.').slice(0,2).join('.'):'support';
  if(!groups.has(group))groups.set(group,[]);
  groups.get(group).push(field);
 }
 const action=r.fields.find(f=>f.trigger);
 const scope=action?[action.trigger]:r.conditions;
 const sections=[...groups.values()].sort((a,b)=>Number(a[0].layer==='secondary')-Number(b[0].layer==='secondary'));
 return '<p><strong>'+esc(r.name)+' · '+esc(r.kind)+'</strong></p>'+scope.map(s=>'<p>'+esc(s)+'</p>').join('')+
  sections.map(fields=>{
   const first=fields[0];
   const title=first.layer==='secondary'?'<p><strong>'+esc(first.component)+'</strong></p>'+
    (first.trigger!==action.trigger?'<p>'+esc(first.trigger)+'</p>':''):'';
   return title+'<ul>'+fields.sort((a,b)=>Number(a.layer==='column')-Number(b.layer==='column')).map(f=>{
    const body=f.series?'<details class="core-roll"><summary>By level</summary><ul>'+
     f.series.map(([level,text])=>'<li data-level="'+level+'">Lv '+level+' — '+esc(text)+'</li>').join('')+
     '</ul></details>':esc(f.text);
    return '<li data-steam-layer="'+esc(f.layer)+'" data-steam-field="'+esc(f.key)+'">'+body+'</li>';
   }).join('')+'</ul>';
  }).join('');
}
function clientNumericMarkup(r,build){
 if(build==='27351993')return r.kind?steamSupportMarkup(r):steamSkillMarkup(r);
 const historical=build==='0.5.5.10';
 const prefix=historical?'https://github.com/repoe-fork/poe2/blob/1905f2adc28e07848cb925605c24e2c8bbf82197/data/':
  'https://patch-poe2.poecdn.com/1.0.0.2/Bundles2/Folders/data/';
 const links=r.sources.map(s=>{const [label,path]=CLIENT_NUMERIC_SOURCES[s];const sourcePrefix=(s==='living-lightning-text'||s==='mana-rate-cost-type'||s==='bone-spire-trigger-text')?'https://patch-poe2.poecdn.com/1.0.0.2/Bundles2/':prefix;return '<a href="'+sourcePrefix+path+'">'+label+'</a>';}).join(' · ');
 const description=historical?'These numbers are from the 0.5.5.10 game files, not from 1.0 or this card’s patch notes.':
  'Selected stats from the 1.0.0.2 game files.';
 const notes=r.notes.length?'<ul>'+r.notes.map(([label,value])=>'<li><strong>'+esc(label)+':</strong> '+esc(value)+'</li>').join('')+'</ul>':'';
 const tables=r.tables.map(t=>{
  const label=r.entity+': '+t.title+' from the '+build+' game files';
  return '<p>'+esc(t.scope)+'</p><div class="gem-number-scroll" role="region" tabindex="0" aria-label="'+esc('Scrollable '+label)+'"><table class="gem-number-table" aria-label="'+esc(label)+'"><thead><tr><th scope="col">'+
   (t.axis==='active-level'?'Gem level':'Level in the game files')+'</th>'+t.columns.map(c=>'<th scope="col">'+esc(c)+'</th>').join('')+
   '</tr></thead><tbody>'+t.rows.map(([level,...values])=>'<tr><th scope="row">'+level+'</th>'+values.map(v=>'<td>'+esc(String(v))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 }).join('');
 return '<p>'+description+'</p>'+notes+tables+'<p class="source-line">'+(historical?'Historical source files: ':'Source files (downloads): ')+links+'</p>';
}
async function loadClientNumbers(drawer,keyboardRetry=false){
 if(!drawer.open||!drawer.closest('.page-view.active .entry-row.open')||['loading','loaded','stale'].includes(drawer.dataset.loadState))return;
 const status=drawer.querySelector('[data-client-status]'),content=drawer.querySelector('[data-client-content]');
 const focusedRetry=keyboardRetry&&content.contains(document.activeElement);
 if(focusedRetry)drawer.querySelector('summary').focus({preventScroll:true});
 drawer.dataset.loadState='loading';content.replaceChildren();status.textContent='Loading numbers…';
 const stillActive=()=>drawer.isConnected&&drawer.open&&drawer.closest('.page-view.active .entry-row.open');
 const {clientId:id,clientVersion:ver,clientBuild:build}=drawer.dataset;
 try{
  const route=CLIENT_NUMERIC_ROUTES.get(id)?.find(r=>r.build===build);
  if(!route)throw staleNumeric('Missing client manifest route');
  const asset=await fetchClientNumbers(route);
  if(!stillActive()){drawer.dataset.loadState='';status.textContent='';return;}
  content.innerHTML=clientNumericMarkup(checkoutClientNumbers(build,id,ver,asset),build);
  status.textContent='';drawer.dataset.loadState='loaded';
 }catch(err){
  if(!stillActive()){drawer.dataset.loadState='';status.textContent='';return;}
  drawer.dataset.loadState=err.stale?'stale':'error';
  status.textContent=err.stale?'The archive has been updated. Refresh to see the right numbers.':
   steamSearchRows.has(id)?'Couldn’t load the game-file numbers.':'Couldn’t load the game-file numbers. You can still read the patch details.';
  const button=document.createElement('button');
  button.type='button';button.className='btn';button.textContent=err.stale?'Refresh page':'Try loading numbers again';
  button.onclick=event=>err.stale?refreshGuideForGem(id):loadClientNumbers(drawer,event.detail===0);
  content.append(button);
  if(focusedRetry&&drawer.querySelector('summary')===document.activeElement)button.focus({preventScroll:true});
 }
}

function renderGemDetails(r){
 const coverage=numericCoverage(r);
 if(!coverage)return isPendingProperties(r)?'<p class="source-line">The patch notes don’t list all the stats. Any game-file numbers shown here are partial, with the version labeled.</p>':'';
 return '<details class="gem-number-drawer" data-gem-id="'+esc(r.id)+'" data-gem-version="'+esc(r.ver)+'" ontoggle="if(this.open)loadGemDetails(this)"><summary>From the '+esc(r.ver==='1.0.0'?'1.0':r.ver)+' patch notes'+(coverage==='complete'?'':' (partial)')+'</summary><div class="gem-number-content" aria-live="polite"><p>Open to load the details.</p></div></details>';
}
function formatGemValue(v,unit,modifier){
 if(v===null||v===undefined)return 'Not supplied';
 const val=Array.isArray(v)?v.map(String).join('–'):String(v);
 return val+(unit==='%'?'%':unit==='number'?'':' '+unit)+(modifier&&modifier!=='flat'&&modifier!=='base'?' '+modifier:'');
}
function gemLevels(record){return [...new Set(record.stats.map(s=>s.level).filter(n=>Number.isInteger(n)))].sort((a,b)=>a-b);}
function gemQualities(record){return [...new Set(record.stats.map(s=>s.quality).filter(n=>Number.isInteger(n)))].sort((a,b)=>a-b);}
function gemConditions(record){return [...new Set(record.stats.map(s=>s.condition).filter(Boolean))].sort();}
function visibleGemStats(record,level='all',quality='all',condition='all'){
 return record.stats.filter(s=>(level==='all'||s.level===null||String(s.level)===String(level))
  &&(quality==='all'||(s.quality!==null&&String(s.quality)===String(quality)))
  &&(condition==='all'||'condition:'+s.condition===condition));
}
function gemFilterControls(record){
 const make=(values,label,kind,allLabel)=>values.length?'<label>'+label+' <select data-gem-filter="'+kind+'" aria-label="'+label+'"><option value="all">'+allLabel+'</option>'+values.map(([value,text])=>'<option value="'+esc(value)+'">'+esc(text)+'</option>').join('')+'</select></label>':'';
 const controls=make(gemLevels(record).map(n=>[n,n]),'Published gem level','level','All published levels')
  +make(gemQualities(record).map(n=>[n,n+'%']),'Gem quality','quality','Any / not specified')
  +make(gemConditions(record).map(s=>['condition:'+s,s]),'Condition','condition','All conditions');
 return controls?'<div class="gem-number-select">'+controls+'</div>':'';
}
function gemStatTable(record,version,level='all',quality='all',condition='all'){
 const historical=version.startsWith('0.');
 const before=historical?'Before '+version+'*':'Previous*';
 const current=historical?'In '+version:'This patch';
 const rows=visibleGemStats(record,level,quality,condition).map(s=>{
  const source=record.sources.find(x=>x.id===s.source);
  const oldSource=s.previous_source?record.sources.find(x=>x.id===s.previous_source):null;
  const scope=[s.component!=='main'?s.component:'',s.level!==null?'Gem level '+s.level:'Level not specified by source',s.quality!==null?s.quality+'% quality':'',s.condition].filter(Boolean).join(' · ');
  const prior=s.previous===null?(s.state==='newly_disclosed'?'Not established':'Not supplied'):formatGemValue(s.previous,s.unit,s.modifier);
  const next=s.current===null&&s.state==='removed'?'Removed':formatGemValue(s.current,s.unit,s.modifier);
  return '<tr><th scope="row">'+esc(s.label)+(scope?'<div class="source-tag">'+esc(scope)+'</div>':'')+'</th><td>'+esc(prior)+'</td><td>'+esc(next)+'</td><td>'+esc(gemStatStateLabel(s))+'<div class="source-tag">'+esc(source?.id||'')+(oldSource?' · previous: '+esc(oldSource.id):'')+'</div></td></tr>';
 }).join('');
 const comparison='Gem stat comparison for '+record.entity+' in patch '+version;
 return rows?'<div class="gem-number-scroll" tabindex="0" role="region" aria-label="'+esc('Scrollable gem stat comparison for '+record.entity+' in patch '+version)+'"><table class="gem-number-table" aria-label="'+esc(comparison)+'"><thead><tr><th scope="col">Property</th><th scope="col">'+esc(before)+'</th><th scope="col">'+esc(current)+'</th><th scope="col">Status / source</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<p>No exact numeric values for this selection.</p>';
}
function numericSourceLinks(record){
 const describe=s=>[s.kind==='official'?'Official':'Secondary mirror',record.entity,'patch '+s.version,s.section,s.passage].filter(Boolean).join(' · ');
 const descriptions=record.sources.map(describe);
 return record.sources.map((s,n)=>{
  const label='Read source ↗: '+descriptions[n]+(descriptions.filter(d=>d===descriptions[n]).length>1?' · '+s.id:'');
  return '<p class="gem-number-source"><strong>'+esc(s.id)+' · '+esc(s.kind==='official'?'Official':'Secondary mirror')+'</strong> · '+esc(s.section)+' · '+esc(s.passage)+' · checked '+esc(s.observed)+(s.publication_date?' · published '+esc(s.publication_date):'')+' · <a href="'+esc(s.url)+'" aria-label="'+esc(label)+'" target="_blank" rel="noopener noreferrer">Read source ↗</a></p>';
 }).join('');
}
function loadNumericBundle(ver){
 const spec=NUMERIC_DETAILS[ver];
 if(!spec)return Promise.reject(new Error('No file for patch'));
 if(!numericBundleCache.has(ver)){
  const request=fetch('./'+spec.file+'?rev='+encodeURIComponent(spec.revision),{credentials:'same-origin'}).then(response=>{if(!response.ok)throw Error('HTTP '+response.status);return response.json();}).then(bundle=>{
   if(bundle.schema_version!==1||bundle.version!==ver||bundle.revision!==spec.revision||!bundle.records)throw Error('Mismatched data revision');
   return bundle;
  }).catch(err=>{numericBundleCache.delete(ver);throw err;});
  numericBundleCache.set(ver,request);
 }
 return numericBundleCache.get(ver);
}
function staleNumeric(message){return Object.assign(Error(message),{stale:true});}
function checkedNumericRecord(ver,id,record,spec){
 const entry=DATA.entries.find(e=>e.id===id&&e.ver===ver);
 if(!entry||!record||record.entity!==entry.entity||record.category!==entry.cat||record.coverage!==spec.records[id])throw staleNumeric('Record not matched');
 return record;
}
function loadNumericProfile(ver,id){
 const spec=NUMERIC_DETAILS[ver];
 if(!spec||!Object.hasOwn(spec.records,id))return Promise.reject(staleNumeric('No numerical profile'));
 if(!NUMERIC_PROFILE_ASSETS)return loadNumericBundle(ver).then(bundle=>checkedNumericRecord(ver,id,bundle.records[id],spec));
 const digest=spec.assets?.[id];
 if(!/^[a-f0-9]{64}$/.test(digest||'')||!Number.isSafeInteger(spec.revision)||spec.revision<1)return Promise.reject(staleNumeric('Invalid profile address'));
 const path='./data/gem-profile-assets/'+encodeURIComponent(ver)+'/r'+spec.revision+'/'+encodeURIComponent(id)+'.'+digest+'.json';
 if(!numericBundleCache.has(path)){
  const request=(async()=>{
   const response=await fetch(path,{credentials:'same-origin'});
   if(response.status===404||response.status===410)throw staleNumeric('Profile unavailable');
   if(!response.ok)throw Error('HTTP '+response.status);
   const bytes=await response.arrayBuffer();
   const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
   if(actual!==digest)throw staleNumeric('Profile digest mismatch');
   let asset;
   try{asset=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}
   catch(e){throw staleNumeric('Invalid profile asset');}
   if(asset?.schema_version!==1||asset.version!==ver||asset.revision!==spec.revision||asset.id!==id)throw staleNumeric('Mismatched profile asset');
   return checkedNumericRecord(ver,id,asset.record,spec);
  })().catch(err=>{if(!err.stale)numericBundleCache.delete(path);throw err;});
  numericBundleCache.set(path,request);
 }
 return numericBundleCache.get(path);
}
function refreshGuideForGem(id){
 const url=new URL(window.location.href);
 url.searchParams.set('_guide_refresh',String(Date.now()));
 url.hash=steamSearchRows.has(id)?'page=search-roadmap':encodeURIComponent(id);
 window.location.replace(url.href);
}
function relatedSnipePatchNote(entry){
 const peer=entry.id==='p040-sk-snipe'?'p050-sk-2-snipe':
  entry.id==='p050-sk-2-snipe'?'p040-sk-snipe':null;
 if(!peer)return '';
 const other=DATA.entries.find(r=>r.id===peer&&r.entity===entry.entity&&r.cat===entry.cat);
 if(!other||!numericCoverage(other))return '';
 return '<p class="source-line">Compare Icy Blast at the same published gem level: <a href="#'+esc(other.id)+'">Snipe in '+esc(other.ver)+'</a>.</p>';
}
async function loadGemDetails(drawer,keyboardRetry=false){
 if(!drawer.open||['loading','loaded','stale'].includes(drawer.dataset.loadState))return;
 const pane=drawer.querySelector('.gem-number-content');
 // Keep a keyboard user's place when replacing the focused retry button.
 const retryAnchor=keyboardRetry&&drawer.dataset.loadState==='error'&&pane.querySelector('button')===document.activeElement
  ?drawer.querySelector('summary'):null;
 retryAnchor?.focus({preventScroll:true});
 drawer.dataset.loadState='loading';pane.textContent='Loading numbers…';
 try{
  const {gemVersion,gemId}=drawer.dataset;
  const record=await loadNumericProfile(gemVersion,gemId);
  const entry=DATA.entries.find(e=>e.id===gemId&&e.ver===gemVersion);
  const exact=entry.references?.find(r=>r.kind==='verified'&&r.name===entry.entity&&/^https:\/\/poe2db\.tw\/us\/[^/?#]+\/?$/.test(r.url));
  const catalog=exact?'<p>'+entityAnchor(exact,entry.entity+' on PoE2DB',true)+' <small>Database values may differ by patch.</small></p>':'';
  pane.innerHTML=catalog+'<p>'+esc(record.coverage_note)+'</p>'+gemFilterControls(record)+'<div class="gem-number-results">'+gemStatTable(record,gemVersion)+'</div>'+relatedSnipePatchNote(entry)+(record.properties.length?'<ul>'+record.properties.map(p=>'<li>'+esc(p.text)+' <small>('+esc(p.source)+')</small></li>').join('')+'</ul>':'')+'<p class="source-line">*'+(gemVersion.startsWith('0.')?'The before column gives the prior value identified by the source':'Previous means the prior value identified by the source')+'; an absent value is unknown, not zero. Level filters list only published levels. Rows without a stated level are labeled separately. No interpolated values or DPS estimates.</p>'+numericSourceLinks(record);
  const get=(key)=>pane.querySelector('[data-gem-filter="'+key+'"]')?.value||'all';
  for(const sel of pane.querySelectorAll('[data-gem-filter]')){
   sel.addEventListener('change',()=>{pane.querySelector('.gem-number-results').innerHTML=gemStatTable(record,gemVersion,get('level'),get('quality'),get('condition'));});
  }
  drawer.dataset.loadState='loaded';
 }catch(err){
  drawer.dataset.loadState=err.stale?'stale':'error';
  pane.innerHTML=err.stale?'<p>This entry has been updated. Refresh to see its numbers.</p><button class="btn" type="button">Refresh page</button>':'<p>Couldn’t load these numbers. The patch summary above is still available.</p><button class="btn" type="button">Try again</button>';
  const action=pane.querySelector('button');
  action.addEventListener('click',event=>err.stale?refreshGuideForGem(drawer.dataset.gemId):loadGemDetails(drawer,event.detail===0));
  if(drawer.open&&drawer.closest('.page-view.active')&&retryAnchor?.matches(':focus'))action.focus({preventScroll:true});
 }
}

function plainGemCatalogueClick(e){
 return e.button===0&&!e.defaultPrevented&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey;
}
function checkedGemNumbers(entry){
 return (entry.cat==='Skills'||entry.cat==='Support Gems')&&isChecked(entry)&&numericCoverage(entry);
}
function anyVersionGemNumbers(entry){
 if(entry.cat!=='Skills'&&entry.cat!=='Support Gems')return false;
 return Boolean(checkedGemNumbers(entry)||
  (entry.ver==='1.0.0'&&Object.hasOwn(OBSERVED_CLIENT_1002,entry.id))||
  (entry.ver==='0.5.0'&&Object.hasOwn(OBSERVED_CLIENT_050,entry.id)&&OBSERVED_CLIENT_050[entry.id].some(([, ,value,quantityInProse])=>/\d/.test(value)||quantityInProse===true))||
  hasLazyClientNumbers(entry)||(Object.hasOwn(OBSERVED_CLIENT_05510,entry.id)&&OBSERVED_CLIENT_05510[entry.id][0]===entry.ver)||
  // Reviewed values appear as a scalar or as effect-level amounts in the client-properties drawer.
  entry.reviewed?.some(([,value])=>(value&&typeof value==='object'?Object.values(value):[value])
   .some(amount=>Number.isFinite(amount)||(typeof amount==='string'&&/\d/.test(amount)))));
}
// Old catalogue URLs now open the matching patch list with the same filter.
function openCheckedGemPatch(wanted){
 if(wanted&&!DATA.patches.some(p=>p.ver===wanted)){
  routeToGuideView('archive',()=>{
   resetPageFilters('archive',false);
   goPageReady('archive',false);
   const results=document.getElementById('container-archive');
   results.innerHTML='<div id="unindexed-gem-catalogue" class="release-notes" tabindex="-1"><p><strong>Patch '+esc(wanted.slice(0,60))+' is not indexed here.</strong> No gem stats are listed from GGG for that patch.</p><a class="btn" href="#page=archive">Browse indexed archive patches</a></div>';
   document.getElementById('count-archive').textContent='Patch not indexed';
   const notice=results.firstElementChild;
   notice.focus({preventScroll:true});
   notice.scrollIntoView({block:'start',behavior:'instant'});
  });
  return;
 }
 const ver=wanted||latestFullReleaseVersion();
 const target=guidePatchPage(ver);
 routeToGuideView(target,()=>{
  resetPageFilters(target,false);
  document.getElementById('ver-'+target).value=ver;
  document.getElementById('checked-gems-'+target).checked=true;
  goPageReady(target,false);
  document.getElementById('search-'+target)?.scrollIntoView({block:'start',behavior:'instant'});
 });
}
function renderEntryTitle(r){return esc(r.entity)+(r.related_cats?.length?`<div class="source-tag">${esc(r.related_cats.join(" / "))} also indexed here</div>`:"");}
function renderReferenceHint(r){return '';}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2200);
}

const GUIDE_ENTRY_ART_ASSET={};
const GUIDE_ENTRY_ART_IDS={};
const GUIDE_ENTRY_ART_SIZES={};
const entryArtModules=new Map();
function entryArtModule(id){
 const group=Object.hasOwn(GUIDE_ENTRY_ART_IDS,id)?GUIDE_ENTRY_ART_IDS[id]:null;
 const digest=group&&Object.hasOwn(GUIDE_ENTRY_ART_ASSET,group)?GUIDE_ENTRY_ART_ASSET[group]:null;
 if(!digest)return Promise.resolve(null);
 if(!entryArtModules.has(digest)){
  const path='./assets/entry-art.'+digest+'.js';
  entryArtModules.set(digest,import(new URL(path,document.baseURI).href).catch(()=>null));
 }
 return entryArtModules.get(digest);
}
const pendingCardArt=new Map();
let cardArtObserver;
function pruneCardArt(){
 for(const slot of pendingCardArt.keys())if(!slot.isConnected){
  cardArtObserver?.unobserve(slot);pendingCardArt.delete(slot);
 }
}
function visibleCardArt(slot){
 if(!slot.isConnected||!slot.closest('.page-view.active'))return false;
 const r=slot.getBoundingClientRect();
 return r.width>0&&r.height>0&&r.bottom>0&&r.right>0&&r.top<(window.visualViewport?.height||innerHeight)&&r.left<innerWidth;
}
function mountCardArt(slot,art){
 if(!art||!Number.isInteger(art.width)||!Number.isInteger(art.height)||art.width<1||art.height<1||art.width>1600||art.height>1600)return;
 let url;try{url=new URL(art.image);}catch{return;}
 if(url.protocol!=='https:'||!['cdn.poe2db.tw','web.poecdn.com'].includes(url.hostname))return;
 const im=document.createElement('img');
 im.alt='';im.width=art.width;im.height=art.height;im.loading='lazy';im.decoding='async';im.referrerPolicy='no-referrer';
 const label=['0.5.5 art','Preview','Gallery art','Shared art','GGG art','PoE2DB art'].includes(art.badge)?art.badge:'';
 let badge;
 if(label){
  slot.dataset.artEra=label;
  badge=document.createElement('span');badge.className='card-art-badge';badge.textContent=label;
  if(slot.dataset.itemCardArt){
   badge.id='card-art-status-'+slot.dataset.itemCardArt;
   slot.closest('h3')?.setAttribute('aria-describedby',badge.id);
  }
 }
 slot.title=(label?label+' · ':'')+'Artwork: Grinding Gear Games · Source in Details';
 im.onerror=()=>{im.remove();badge?.remove();slot.closest('h3')?.removeAttribute('aria-describedby');slot.removeAttribute('data-art-era');slot.removeAttribute('title');slot.dataset.cardArtUnavailable='';};
 slot.append(im);if(badge)slot.append(badge);im.src=art.image;
}
function queueCardArt(slot,load,isCurrent){
 if(!slot||!window.IntersectionObserver)return;
 if(!cardArtObserver)cardArtObserver=new IntersectionObserver(entries=>{
  for(const entry of entries){
   const target=entry.target,request=pendingCardArt.get(target);
   if(!request||request.loading||!entry.isIntersecting||!visibleCardArt(target)||!request.isCurrent())continue;
   request.loading=true;
   Promise.resolve().then(request.load).then(art=>{
    request.loading=false;
    if(!target.isConnected||!request.isCurrent()){
     cardArtObserver.unobserve(target);pendingCardArt.delete(target);return;
    }
    if(!visibleCardArt(target))return;
    cardArtObserver.unobserve(target);pendingCardArt.delete(target);
    mountCardArt(target,art);
   }).catch(()=>{cardArtObserver.unobserve(target);pendingCardArt.delete(target);});
  }
 });
 pendingCardArt.set(slot,{load,isCurrent,loading:false});cardArtObserver.observe(slot);
}
function observeEntryCardArt(container){
 pruneCardArt();
 for(const slot of container.querySelectorAll('[data-entry-card-art]')){
  const id=slot.dataset.entryCardArt;
  if(!Object.hasOwn(GUIDE_ENTRY_ART_IDS,id)||slot.querySelector('img')||pendingCardArt.has(slot))continue;
  queueCardArt(slot,async()=> (await entryArtModule(id))?.entryThumbnail(id),()=>slot.isConnected);
 }
}
function renderEntryArt(id){
 if(!Object.hasOwn(GUIDE_ENTRY_ART_IDS,id))return '';
 const size=Object.hasOwn(GUIDE_ENTRY_ART_SIZES,id)?GUIDE_ENTRY_ART_SIZES[id]:null;
 const reserve=size?`<span class="entry-art-placeholder" data-art-placeholder aria-hidden="true" style="--entry-art-width:${size[0]}px;--entry-art-ratio:${size[0]}/${size[1]}"></span>`:'';
 // The hidden caption has the same text and box as the loaded caption, but
 // its inert anchor cannot fetch or expose the image before the shard loads.
 const caption=size?.[2], mobileCaption=size?.[3];
 const credit=caption?esc(caption[0])+' · Artwork: Grinding Gear Games · <a>'+esc(caption[1])+'</a>':'Artwork: Grinding Gear Games';
 const precredit=mobileCaption?'<span class="entry-art-wide-placeholder">'+credit+'</span><span class="entry-art-phone-placeholder">'+esc(mobileCaption[0])+'<a>'+esc(mobileCaption[1])+'</a></span>':credit;
 const room=caption||mobileCaption?' data-entry-art-tap-room':'';
 return '<figure class="entry-art" data-entry-art'+room+' hidden>'+reserve+'<figcaption>'+precredit+'</figcaption></figure>';
}
function requestEntryArt(row,id=row.dataset?.eid,isOpen=()=>row.classList.contains('open'),onStatus){
 const group=Object.hasOwn(GUIDE_ENTRY_ART_IDS,id)?GUIDE_ENTRY_ART_IDS[id]:null;
 const digest=group&&Object.hasOwn(GUIDE_ENTRY_ART_ASSET,group)?GUIDE_ENTRY_ART_ASSET[group]:null;
 const figure=digest&&row.querySelector('[data-entry-art]');
 if(!figure||figure.querySelector('img')||figure.hasAttribute('data-art-unavailable'))return;
 const reserve=figure.querySelector('[data-art-placeholder]');
 if(reserve)figure.hidden=false; // Reserve the image box in the same task as opening Details.
 entryArtModule(id).then(module=>{
  if(!row.isConnected||!isOpen())return;
  if(module)module.openEntryArt(row,id);
  reserve?.remove();
  const image=figure.querySelector('img');
  if(!image){
   figure.hidden=true;
   figure.setAttribute('data-art-unavailable','');
   onStatus?.(false);
  }else if(onStatus){
   const notify=ok=>{if(row.isConnected&&isOpen())onStatus(ok);};
   if(image.complete)notify(image.naturalWidth>0);
   else {
    image.addEventListener('load',()=>notify(true),{once:true});
    image.addEventListener('error',()=>notify(false),{once:true});
   }
  }
 });
}
// Gear recipes point at the same vetted entry IDs and lazy artwork shard.
function openGearRecipeArt(){
 const section=document.getElementById('advanced-gear-setups');
 const isOpen=()=>section?.open&&Boolean(section.closest('.page-view.active'));
 if(!isOpen())return;
 section.querySelectorAll('[data-gear-art]').forEach(slot=>{
  const id=slot.dataset.gearArt;
  if(!Object.hasOwn(GUIDE_ENTRY_ART_IDS,id))return;
  if(!slot.firstElementChild){
   slot.innerHTML=renderEntryArt(id);
   if(slot.hasAttribute('data-gear-art-shared')){
    const context=document.createElement('span');
    context.dataset.entryArtContext='';
    context.textContent=' · Shared artwork for both belt variants.';
    slot.querySelector('figcaption')?.append(context);
   }
  }
  requestEntryArt(slot,id,isOpen);
 });
}
// A selection only changes presentation. The owning row retains its one Details subtree.
const entryRailMedia=matchMedia('(min-width: 900px) and (hover: hover) and (pointer: fine)');
let entryRailHeaderObserver,entryRailFocusedClose,entryRailFocusedLink;
document.addEventListener('focusin',event=>{
 entryRailFocusedClose=event.target.matches?.('.entry-rail-close')?event.target:null;
 const detail=event.target.matches?.('a[href]')&&event.target.closest('.page-view.active .entry-rail-selected.open > .entry-detail');
 entryRailFocusedLink=detail&&getComputedStyle(detail).position==='fixed'?event.target:null;
});
// A rapid rail-to-inline resize can coalesce WebKit's media-query change events.
// Retain the exact focused ordinary link, never a pointer-selected destination.
window.addEventListener('resize',()=>{
 const link=entryRailFocusedLink;
 if(!link||innerWidth>=900)return;
 requestAnimationFrame(()=>{
  if(link!==entryRailFocusedLink||document.activeElement!==link||!link.isConnected||innerWidth>=900)return;
  entryRailFocusedLink=null;
  const box=link.getBoundingClientRect();
  if(box.top<0||box.bottom>innerHeight)
   link.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
 });
});
function measureEntryRailHeader(){
 const header=document.querySelector('.top-chrome');
 if(!header)return;
 const measure=()=>{
  if(!header.isConnected)return;
  const style=document.documentElement.style,height=header.offsetHeight+'px';
  if(style.getPropertyValue('--entry-rail-header-height')!==height)style.setProperty('--entry-rail-header-height',height);
 };
 measure();
 if(!entryRailHeaderObserver&&typeof ResizeObserver==='function'){
  let pendingMeasure=0;
  // The measured height affects the fixed Details rail. Resize delivery
  // must not synchronously change layout in the same rendering cycle.
  entryRailHeaderObserver=new ResizeObserver(()=>{
   if(!pendingMeasure)pendingMeasure=requestAnimationFrame(()=>{pendingMeasure=0;measure();});
  });
  entryRailHeaderObserver.observe(header);
 }
}
// Explicit item/skill selection is exclusive even when rendered inline.
// The bulk Expand control still acts on all rows, not as a selection.
function closeOtherEntryDetails(row){
 for(const other of row.closest('.page-view')?.querySelectorAll('[data-entry-rail].open')||[])
  if(other!==row)setEntryOpen(other,false);
}
entryRailMedia.addEventListener('change',event=>{
 const active=document.activeElement;
 if(event.matches){
  measureEntryRailHeader();
  document.querySelectorAll('.page-view .entry-rail-selected.open').forEach(closeOtherEntryDetails);
 } else {
  // CSS can hide Close before the media-query listener runs and drop its focus.
  const close=active?.matches('.entry-rail-close')?active:active===document.body?entryRailFocusedClose:null;
  const owner=close?.closest('.page-view.active .entry-rail-selected.open');
  const target=owner?.querySelector('.toggle-label')||
   (active?.closest('.entry-rail-selected > .entry-detail')?active:null);
  if(!target?.isConnected)return;
  if(owner)target.focus({preventScroll:true});
  requestAnimationFrame(()=>{
   if(!entryRailMedia.matches&&target.isConnected&&target===document.activeElement)
    target.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
  });
 }
});
// After a keyboard or picker action, keep the restored focus visible without
// scrolling when it is already clear or when the player moves focus elsewhere.
function revealGuideFocus(target){
 if(!target)return;
 const align=()=>{
  if(document.activeElement!==target||!target.isConnected)return;
  const safeEdge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
   .filter(node=>node.offsetHeight&&getComputedStyle(node).position==='sticky')
   .map(node=>node.getBoundingClientRect().bottom));
  const rect=target.getBoundingClientRect();
  if(rect.top<safeEdge+8||rect.bottom>(window.visualViewport?.height||window.innerHeight)-8)
   target.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
 };
 align();
 requestAnimationFrame(align);
}
// Native footer Tab focus may be clipped while the sticky header or promo
// settles, even when the CSS scroll behavior is instant. Reveal only an
// actually clipped keyboard link; the user keeps control of any later scroll.
document.addEventListener('focusin',event=>{
 const link=event.target;
 if(!event.isTrusted||!link.matches?.('.guide-end :is(footer a,.release-streamer-promo a):focus-visible'))return;
 const guard=new AbortController(),cancel=e=>{if(e.isTrusted)guard.abort();};
 for(const type of ['pointerdown','touchstart','wheel','keydown','pagehide'])
  window.addEventListener(type,cancel,{capture:true,passive:true,signal:guard.signal});
 const reveal=()=>{
  if(guard.signal.aborted||document.activeElement!==link||!link.isConnected||!link.matches(':focus-visible'))return;
  const v=window.visualViewport;
  const top=Math.max(v?.offsetTop||0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
   .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
  const bottom=(v?.offsetTop||0)+(v?.height||innerHeight);
  const fragments=[...link.getClientRects()].filter(r=>r.height&&r.width);
  if(fragments.length&&fragments.some(r=>r.top<top-.5||r.bottom>bottom+.5))
   link.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
 };
 reveal();
 requestAnimationFrame(()=>{reveal();guard.abort();});
});
function handleEntryRailKey(event){
 if(event.key!=='Escape'||event.defaultPrevented||getComputedStyle(event.currentTarget).position!=='fixed')return;
 if(event.target.closest('dialog,[role="dialog"],input,select,textarea,[contenteditable="true"]'))return;
 const row=event.currentTarget.closest('.page-view.active .entry-rail-selected.open');
 if(!row||!event.currentTarget.contains(document.activeElement))return;
 event.preventDefault();
 event.stopPropagation();
 toggleGuideResult(row,false);
 revealGuideFocus(row.querySelector('.toggle-label'));
}
const GUIDE_GEM_ENGRAVING_ASSET="";
let gemEngravingRequest;
function fillCurrentGemEngraving(row){
 const slot=row.querySelector('[data-current-gem-engraving]');
 if(!slot||!slot.hidden||!GUIDE_GEM_ENGRAVING_ASSET||!window.isSecureContext)return;
 if(!gemEngravingRequest){
  const path=GUIDE_GEM_ENGRAVING_ASSET;
  const expected=/^data\/gem-engraving-27351993\.([0-9a-f]{64})\.json$/.exec(path)?.[1];
  if(!expected)return;
  gemEngravingRequest=fetch('./'+path,{mode:'same-origin',redirect:'error'}).then(async response=>{
   if(!response.ok)throw Error('Engraving metadata unavailable');
   const bytes=await response.arrayBuffer();
   const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');
   if(digest!==expected)throw Error('Unexpected engraving metadata digest');
   const current=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
   if(current.schema_version!==1||current.version!=='1.0.0'||current.steam_build!=='27351993'||!current.rows||Array.isArray(current.rows))
    throw Error('Unexpected engraving metadata version');
   return current.rows;
  }).catch(()=>{gemEngravingRequest=null;return null;});
 }
 gemEngravingRequest.then(records=>{
  if(!records||!row.isConnected||!row.classList.contains('open')||!row.closest('.page-view.active'))return;
  const fact=Object.hasOwn(records,row.dataset.eid)&&records[row.dataset.eid];
  if(!Array.isArray(fact)||fact[0]!==slot.dataset.currentGemEngraving||!Number.isInteger(fact[1])||fact[1]<1||fact[1]>14)return;
  slot.textContent='Engraving tier: '+fact[1]+' · 1.0 game files (Steam 27351993)';
  slot.hidden=false;
 });
}
function setEntryOpen(row,open=!row.classList.contains('open'),selectRail=false){
 const toggle=row.querySelector('.toggle-label');
 const detail=row.querySelector('.entry-detail');
 if(!open&&detail?.contains(document.activeElement))toggle?.focus({preventScroll:true});
 if(!open)row.classList.remove('entry-rail-selected');
 else if(selectRail&&row.hasAttribute('data-entry-rail')){
  const previous=row.closest('.page-view')?.querySelector('.entry-rail-selected');
  if(previous&&previous!==row)previous.classList.remove('entry-rail-selected');
  row.classList.add('entry-rail-selected');
  closeOtherEntryDetails(row);
  if(entryRailMedia.matches)measureEntryRailHeader();
 }
 row.classList.toggle('open',open);
 toggle?.setAttribute('aria-expanded',String(open));
 if(open){requestEntryArt(row);fillCurrentGemEngraving(row);row.querySelectorAll(".client-numeric[open]").forEach(drawer=>loadClientNumbers(drawer));}
}
let mobilePagesFocusGeneration=0;
let cataloguePagesOpen=null,cataloguePagesChoice=null;
function revealSidebarFocus(sidebar,target){
 const button=target.getBoundingClientRect(), bounds=sidebar.getBoundingClientRect();
 if(button.top<bounds.top)sidebar.scrollTop+=button.top-bounds.top;
 else if(button.bottom>bounds.bottom)sidebar.scrollTop+=button.bottom-bounds.bottom;
}
function setMobilePagesOpen(open,keyboard=false){
 const generation=++mobilePagesFocusGeneration;
 const sidebar=document.getElementById('sidebar');
 const toggle=document.getElementById('mobile-pages-toggle');
 globalSearchMenuNumber=open?(globalSearchMenuNumber||visibleGlobalSearchNumber(globalSearchFocusedNumber)):null;
 cataloguePagesOpen=open&&keyboard&&toggle.getClientRects().length&&currentPage==='search-roadmap'&&
  /^#items(?:=[1-9][0-9]{0,5})?$/.test(location.hash)&&document.getElementById('search-global')?.value.trim()
  ?{from:location.hash,y:scrollY,documentTime:performance.timeOrigin}:null;
 sidebar.classList.toggle('keyboard-open',open&&keyboard);
 sidebar.classList.toggle('open',open);
 toggle.setAttribute('aria-expanded',String(open));
 if(!open||!keyboard||!toggle.getClientRects().length)return;
 const pageButton=sidebar.querySelector('.nav-link.active')||sidebar.querySelector('.nav-link');
 if(!pageButton)return;
 let focusRetries=0;
 const focusPage=()=>{
  if(generation!==mobilePagesFocusGeneration||!sidebar.classList.contains('open')||document.activeElement!==toggle||!toggle.getClientRects().length)return;
  if(getComputedStyle(pageButton).visibility==='visible'){
   revealSidebarFocus(sidebar,pageButton);
   pageButton.focus({preventScroll:true});
  }
  // A late paint must not strand keyboard focus on Pages. Only its
  // uninterrupted keyboard opening can own the pending handoff.
  if(document.activeElement!==toggle)return;
  if(focusRetries++<2)requestAnimationFrame(focusPage);
  else setTimeout(focusPage,Math.min(600,120*focusRetries));
 };
 focusPage();
}
function initMobilePages(){
 const bar=document.querySelector('.mobile-bar');
 const sidebar=document.getElementById('sidebar');
 const toggle=document.getElementById('mobile-pages-toggle');
 const style=document.documentElement.style;
 const measure=()=>{
  const height=bar.getBoundingClientRect().height+'px';
  if(style.getPropertyValue('--mobile-bar-height')!==height)style.setProperty('--mobile-bar-height',height);
  if(sidebar.classList.contains('open')&&sidebar.contains(document.activeElement)&&toggle.getClientRects().length)
   revealSidebarFocus(sidebar,document.activeElement);
 };
 measure();
 if(typeof ResizeObserver==='function'){
  let pendingMeasure=0;
  // The bar's height changes the sidebar's layout. Do not write it during
  // the observer delivery that also watches the sidebar's navigation group.
  const observer=new ResizeObserver(()=>{
   if(!pendingMeasure)pendingMeasure=requestAnimationFrame(()=>{
    pendingMeasure=0;
    measure();
   });
  });
  observer.observe(bar,{box:'border-box'});
  // The active route can wrap after keyboard focus has moved to it.
  observer.observe(sidebar.querySelector('.nav-group'));
 }
 window.addEventListener('resize',measure);
 document.addEventListener('pointerdown',e=>{
  const onPages=toggle.contains(e.target);
  const onSidebarLink=sidebar.contains(e.target)&&e.target.closest('.nav-link[data-page]');
  // A navigation pointer can blur the summary before its click handler runs.
  if(onPages||onSidebarLink&&!sidebar.classList.contains('open')){
   globalSearchMenuNumber=visibleGlobalSearchNumber(document.activeElement);
  }else if(!sidebar.contains(e.target)){
   globalSearchMenuNumber=null;
   if(sidebar.classList.contains('open')&&toggle.getClientRects().length)setMobilePagesOpen(false);
  }
  if(sidebar.classList.contains('keyboard-open')&&document.activeElement===toggle)mobilePagesFocusGeneration++;
 },true);
 document.addEventListener('wheel',e=>{
  if(!sidebar.contains(e.target))globalSearchMenuNumber=null;
 },{passive:true});
 document.addEventListener('focusin',e=>{
  if(sidebar.classList.contains('open')&&!sidebar.contains(e.target)&&!toggle.contains(e.target))setMobilePagesOpen(false);
 });
 sidebar.addEventListener('click',event=>{
  const button=event.target.closest('.nav-link[data-page]');
  if(!button||!event.isTrusted||event.detail!==0||document.activeElement!==button||
     !sidebar.classList.contains('keyboard-open')||!cataloguePagesOpen||
     cataloguePagesOpen.from!==location.hash||button.dataset.page==='search-roadmap')return;
  cataloguePagesChoice={...cataloguePagesOpen,to:'#page='+button.dataset.page,button,allowed:itemArrival(location.hash,true)};
 },true);
 window.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&sidebar.classList.contains('open')){
   setMobilePagesOpen(false);
   if(toggle.getClientRects().length)toggle.focus();
  }
 });
}


// Item Catalogue is another scope of global search, not another patch ledger.
const GUIDE_ITEM_CATALOGUE_ASSET="";
const GUIDE_ITEM_CATALOGUE_INDEX="";
let itemCatalogueController, itemCatalogueModule, itemCatalogueSequence=0, itemCatalogueRouteHash;
const itemCatalogueHash=(hash=location.hash)=>/^#items(?:=[1-9][0-9]{0,5})?$/.test(hash)||hash.startsWith('#item=');
const catalogueItemFromHash=hash=>{
 if(!hash.startsWith('#item='))return null;
 try{return decodeURIComponent(hash.slice(6))||'invalid-item-link';}catch{return 'invalid-item-link';}
};
// A fresh item URL owns one reveal, not a later history visit or a new user action.
let filterItemArrival;
function itemArrival(hash,keepOpenerFocus=false){
 const guard=new AbortController();
 const cancel=e=>{if(e.isTrusted)guard.abort();};
 const listeners=['pointerdown','touchstart','wheel','keydown','input','pagehide'];
 if(!keepOpenerFocus)listeners.push('focusin');
 else{
  listeners.push('popstate','hashchange');
  // Do not pull the viewport around if this explicit interaction is no longer fresh.
  const deadline=setTimeout(()=>guard.abort(),1500);
  guard.signal.addEventListener('abort',()=>clearTimeout(deadline),{once:true});
 }
 for(const type of listeners)window.addEventListener(type,cancel,{capture:true,passive:true,signal:guard.signal});
 return ()=>{
  const allowed=!guard.signal.aborted&&location.hash===hash;
  guard.abort();
  return allowed;
 };
}
// First-party filter names are a separate reference, not verified item profiles.
const GUIDE_FILTER_RECORDS = "data/item-filter-source.1.0.0.30f3cbd0ba89a32c78a91145c31f7220e806fff0b1deffb7f96898d78c8c3def.json";
const filterRecordHash=()=>location.hash==='#filter-records';
// Only typing in the two lookup lists uses a draft on the current history entry.
// Selection and paging still write the ordinary history entry and clear any draft.
function lookupSearchState(){
 const {lookupInputKey,...state}=history.state||{};
 const entry=window.navigation?.currentEntry;
 const draft=entry?.getState()?.lookupInput;
 // Fragment navigation can copy Navigation API state to a different entry.
 if(draft&&draft.entryKey===entry.key&&draft.hash===location.hash)return draft.state;
 if(lookupInputKey?.hash===location.hash){
  try{return JSON.parse(sessionStorage.getItem(lookupInputKey.key))||state;}catch{}
 }
 return state;
}
function rememberLookupSearchInput(state){
 const entry=window.navigation?.currentEntry;
 if(entry){
  navigation.updateCurrentEntry({state:{...entry.getState(),lookupInput:{entryKey:entry.key,hash:location.hash,state}}});
  return;
 }
 // Older browsers can still associate the latest query with this exact entry.
 const previous=history.state?.lookupInputKey;
 const key=previous?.hash===location.hash?previous.key:'koc-lookup-input:'+crypto.randomUUID();
 try{sessionStorage.setItem(key,JSON.stringify(state));}catch{
  history.replaceState(state,'');
  return;
 }
 if(previous?.key!==key)history.replaceState({...state,lookupInputKey:{hash:location.hash,key}},'');
}
let filterRecordData=null,filterRecordLimit=35,filterRecordRender=0;
const filterRecordKey=s=>s.normalize('NFKD').toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();
async function loadFilterRecordData(){
 if(!filterRecordData){
  filterRecordData=(async()=>{
   const response=await fetch('./'+GUIDE_FILTER_RECORDS);
   if(!response.ok)throw Error('Filter records unavailable');
   const bytes=await response.arrayBuffer();
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
   if(!GUIDE_FILTER_RECORDS.endsWith('.'+digest+'.json'))throw Error('Wrong filter records digest');
   const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
   if(data.version!=='1.0.0'||data.source!=='https://pathofexile2.com/news/1420'||!Array.isArray(data.records))throw Error('Wrong filter records version');
   return data.records;
  })().catch(e=>{filterRecordData=null;throw e});
 }
 return filterRecordData;
}
async function renderFilterRecords({reset=false,focusOrigin=null,focusScrollY=null,keyboardMore=false}={}){
 const root=document.getElementById('page-search-roadmap'), panel=root.querySelector('[data-filter-records]'), search=root.querySelector('#search-global');
 const status=panel.querySelector('[role=status]'), list=panel.querySelector('ul'), more=panel.querySelector('[data-filter-more]');
 let focusedLink;
 if(reset)filterRecordLimit=35;
 const query=search.value.trim(), seq=++filterRecordRender;
 status.textContent='Loading the 1.0 item filter list…';
 const previousCount=list.childElementCount;
 if(!keyboardMore)more.hidden=true;
 list.replaceChildren();
 try{
  const data=await loadFilterRecordData();
  if(seq!==filterRecordRender||!filterRecordHash()||currentPage!=='search-roadmap'||search.value.trim()!==query)return;
  const keys=filterRecordKey(query).split(' ').filter(Boolean);
  const recordName=r=>filterRecordKey([r.name,r.former||'',r.itemClass||''].join(' '));
  const rows=data.filter(r=>keys.every(term=>recordName(r).includes(term)));
  const visible=rows.slice(0,filterRecordLimit);
  const kinds={new:'New filter name',renamed:'Renamed',removed:'Listed as removed',class:'Shield class'};
  for(const r of visible){
   const li=document.createElement('li'), name=document.createElement('strong'), desc=document.createElement('div');
   name.textContent=r.former?r.former+' → '+r.name:r.name;
   desc.textContent=kinds[r.type]+(r.itemClass?' · '+r.itemClass:'');
   li.append(name,desc);
   if(r.catalogueId){
    const a=document.createElement('a');a.href='#item='+encodeURIComponent(r.catalogueId);a.textContent='Open exact catalogue entry';
    a.setAttribute('aria-label',a.textContent+': '+name.textContent);
    const origin=JSON.stringify([r.type,r.name,r.former||'',r.catalogueId]);
    if(origin===focusOrigin)focusedLink=a;
    a.addEventListener('click',event=>{
     if(!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){
      if(event.isTrusted&&!event.defaultPrevented)filterItemArrival=itemArrival(a.hash);
      history.replaceState({...lookupSearchState(),filterRecordLimit,filterRecordOrigin:origin,filterRecordTarget:a.hash,filterRecordScrollY:window.scrollY},'');
     }
    });
    li.append(a);
   }
   list.append(li);
  }
  status.textContent=rows.length?('Showing '+visible.length+' of '+rows.length+' filter records.'): 'No matches in GGG’s loot-filter changes. To look up an item and its stats, choose Item catalogue.';
  const exhausted=visible.length>=rows.length;
  if(keyboardMore&&document.activeElement===more&&visible.length>previousCount){
   // Keep repeated keyboard activation possible. At the end, reveal the first new record.
   let target=more;
   if(exhausted){
    const first=list.children[previousCount];
    target=first.querySelector('a')||first;
    if(target===first)first.tabIndex=-1;
    target.focus({preventScroll:true});
   }
   target.scrollIntoView({block:'center',behavior:'instant'});
  }
  more.hidden=exhausted;
  if(focusOrigin&&!focusedLink)root.removeAttribute('data-filter-record-return');
  if(focusedLink){
   focusedLink.focus({preventScroll:true});
   const repair=new AbortController(), {signal}=repair;
   const stop=()=>repair.abort();
   const stillOrigin=()=>seq===filterRecordRender&&filterRecordHash()&&
    focusedLink.isConnected&&document.activeElement===focusedLink;
   const inView=()=>{
    const r=focusedLink.getBoundingClientRect();
    return r.top>=globalSearchViewportTop()-.5&&r.bottom<=(window.visualViewport?.height||window.innerHeight)+.5;
   };
   const restorePosition=()=>{
    if(Number.isFinite(focusScrollY))window.scrollTo({top:focusScrollY,behavior:"instant"});
    if(!Number.isFinite(focusScrollY)||!inView())
     focusedLink.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"});
    return window.scrollY;
   };
   // Keep the previous viewport when the focused origin is still visible.
   // Repair a late native restore once, never after a newer user action.
   const timeout=setTimeout(stop,650);
   signal.addEventListener('abort',()=>clearTimeout(timeout),{once:true});
   for(const type of ['pointerdown','wheel','touchstart','keydown'])
    window.addEventListener(type,stop,{capture:true,passive:true,signal});
   requestAnimationFrame(()=>{
    if(signal.aborted||!stillOrigin()){stop();return;}
    let pending=false;
    const restoredY=restorePosition();
    window.addEventListener('scroll',()=>{
     if(pending)return;
     pending=true;
     requestAnimationFrame(()=>{
      pending=false;
      if(signal.aborted||!stillOrigin()){stop();return;}
      if(!inView()||Math.abs(window.scrollY-restoredY)>1){stop();restorePosition();}
     });
    },{passive:true,signal});
   });
  }
 }catch{
  if(seq!==filterRecordRender||!filterRecordHash()||search.value.trim()!==query)return;
  if(focusOrigin)root.removeAttribute('data-filter-record-return');
  status.textContent='Couldn’t load the 1.0 item filter list.';
  const retry=document.createElement('button');retry.type='button';retry.textContent='Try loading the filter list again';
  retry.onclick=()=>{status.focus({preventScroll:true});renderFilterRecords()};
  const item=document.createElement('li');item.append(retry);list.append(item);
 }
}
function routeFilterRecords(event){
 routeToGuideView('search-roadmap',()=>{
  if(!filterRecordHash())return;
  goPageReady('search-roadmap',false);
  const page=document.getElementById('page-search-roadmap'), search=document.getElementById('search-global');
  const saved=lookupSearchState();
  const restore=Boolean(saved.filterRecordOrigin&&event?.oldURL&&new URL(event.oldURL).hash===saved.filterRecordTarget);
  // Removing the old item's rail class must not restart the page fade on a history return.
  page.toggleAttribute('data-filter-record-return',restore);
  const catalogue=page.querySelector('[data-item-results]');
  catalogue.hidden=true;
  // A retained item card must not reserve the desktop rail in filter scope.
  catalogue.querySelector('.entry-rail-selected')?.classList.remove('entry-rail-selected');
  page.querySelector('[data-filter-records]').hidden=false;
  page.querySelectorAll('[data-global-patch-only],#cat-global,#source-global').forEach(x=>{x.hidden=true;});
  page.querySelectorAll('[data-item-scope] button').forEach(x=>x.setAttribute('aria-pressed',String(x.value==='filters')));
  search.value=saved.filterRecordQuery||'';
  search.setAttribute('aria-label','Search item filter records');search.placeholder='Search names, former names or item classes…';
  const limit=saved?.filterRecordLimit;
  filterRecordLimit=Number.isSafeInteger(limit)&&limit>=35?limit:35;
  renderFilterRecords({focusOrigin:restore?saved.filterRecordOrigin:null,focusScrollY:restore?saved.filterRecordScrollY:null});
 });
}

// Share one lazy, verified catalogue index. A patch-search miss never loads details.
let itemCatalogueManifestPromise;
async function readCatalogueJSON(url,expectedDigest){
 const response=await fetch(url);
 if(!response.ok)throw Error('Catalogue response unavailable');
 if(!expectedDigest)return response.json();
 const bytes=await response.arrayBuffer();
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
 if(digest!==expectedDigest)throw Error('Wrong catalogue digest');
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
function loadCatalogueManifest(){
 if(!itemCatalogueManifestPromise){
  const index=GUIDE_ITEM_CATALOGUE_INDEX||'./data/item-catalogue/index.json';
  const digest=GUIDE_ITEM_CATALOGUE_INDEX.match(/\.([a-f0-9]{64})\.json$/)?.[1];
  itemCatalogueManifestPromise=readCatalogueJSON(index,digest).then(m=>{
   if(m.schema_version!==1||m.version!=='1.0.0'||!Array.isArray(m.items))throw Error('Incomplete catalogue index');
   return m;
  }).catch(error=>{itemCatalogueManifestPromise=null;throw error;});
 }
 return itemCatalogueManifestPromise;
}
function exactCurrentCatalogueHint(items,query){
 const term=normalizeLedgerSearch(query);
 if(!term)return null;
 const exact=items.filter(r=>{
  if(r.historical_identity||r.renamed_to||r.withdrawn_filter_notice)return false;
  const upgrade=r.kind==='unique'&&r.named_upgrade_of&&['runeforged','runemastered'].includes(r.variant);
  if(!upgrade&&r.variant!=='regular')return false;
  const name=normalizeLedgerSearch((upgrade?r.variant+' ':'')+r.name),slot=normalizeLedgerSearch(r.search_slot||r.slot);
  if(!name)return false;
  const candidate=r.kind==='unique'?term.replace(/^unique | unique$/g,''):term;
  const alternate={'unique:the-splinter-of-lorrata:regular':'Splinter of Lorrata','unique:vow-of-noama:regular':'Vow of Naoma'}[upgrade?r.named_upgrade_of:r.id];
  const aliases=alternate?[normalizeLedgerSearch((upgrade?r.variant+' ':'')+alternate)]:[];
  const names=[name,...aliases.filter(a=>(r.aliases||[]).some(x=>normalizeLedgerSearch(x)===a))];
  return names.some(n=>candidate===n||Boolean(slot&&(candidate===n+' '+slot||candidate===n+' '+slot.replace(/s$/,''))));
 });
 if(exact.length===1&&exact[0].kind==='unique')return exact[0];
 if(exact.length)return null;
 const older=items.filter(r=>r.historical_identity&&r.kind==='unique'&&r.variant==='regular'&&
    ((r.historical_disabled_101===true&&['unique:forgotten-by-time:regular','unique:the-remembered-tales:regular'].includes(r.id))||
     ({'unique:demigod-s-virtue:regular':'race_prize','unique:the-dancing-dervish:regular':'drop_disabled_report'}[r.id]===r.historical_special_lookup&&!!r.historical_special_lookup))&&normalizeLedgerSearch(r.name)===term);
 return older.length===1?older[0]:null;
}
function showExactCatalogueHint(button,rawQuery){
 const current=()=>button.isConnected&&currentPage==='search-roadmap'&&location.hash==='#page=search-roadmap'&&
  document.getElementById('search-global')?.value===rawQuery&&button.closest('#container-global .search-miss');
 setTimeout(async()=>{
  if(!current())return;
  try{
   const manifest=await loadCatalogueManifest();
   if(!current())return;
   const item=exactCurrentCatalogueHint(manifest.items,rawQuery);
   if(!item)return;
   button.dataset.exactCatalogueMatch=item.id;
   button.classList.add('exact-catalogue-hint');
   const upgrade=!!item.named_upgrade_of,older=!!item.historical_identity,race=older&&item.historical_special_lookup==='race_prize';
   const display=upgrade?item.variant[0].toUpperCase()+item.variant.slice(1)+' '+item.name:item.name;
   const hasUpgrades=!upgrade&&manifest.items.some(r=>r.named_upgrade_of===item.id&&r.name===item.name&&r.slot===item.slot&&r.kind==='unique'&&['runeforged','runemastered'].includes(r.variant));
   button.setAttribute('aria-label','View item: '+display+', '+item.slot+', '+(race?'past race prize':older?'older drop-disabled item':upgrade?'1 matching upgrade':hasUpgrades?'upgrade options':'1 catalogue match')+(item.thumbnail?.badge?', '+item.thumbnail.badge:''));
   const label=document.createElement('span');label.className='exact-catalogue-hint-copy';
   const name=document.createElement('span');name.className='exact-catalogue-hint-name';name.textContent=display;
   const info=document.createElement('span');info.textContent=item.slot+' · '+(race?'Past race prize · Not a normal drop':older?'Older item · Drops disabled':upgrade?'1 matching upgrade':hasUpgrades?'Upgrade options':'1 matching item');
   const action=document.createElement('span');action.textContent='View item →';
   label.append(name,info,action);button.replaceChildren(label);
   if(item.thumbnail?.image){
    const art=document.createElement('span');art.className='card-art-thumb';art.setAttribute('aria-hidden','true');
    button.prepend(art);queueCardArt(art,()=>item.thumbnail,current);
   }
   button.onclick=()=>{
    if(!current())return;
    changeItemCatalogue({scope:'items',id:item.id,q:rawQuery,version:older?'historic':'current',open:true,focusId:item.id});
   };
  }catch{/* Keep the existing catalogue action if this optional hint cannot load. */}
 },180);
}

const ITEM_CATALOGUE_HISTORY_VISIT=performance.timeOrigin;
let namedUpgradeSerial=0,activeNamedUpgradeReceipt=null;
// A browser may reject rapid History API writes. Keep the requested controls
// separate from the committed route/results, and offer an explicit retry.
let pendingItemCatalogueHistory=null;
function clearItemCatalogueHistoryError(){
 const pending=pendingItemCatalogueHistory;
 pendingItemCatalogueHistory=null;
 if(!pending)return;
 pending.notice.remove();
 if(pending.resume)pending.resume();
 else {pending.list.hidden=pending.wasHidden;pending.list.inert=pending.wasInert;pending.status.hidden=pending.wasStatusHidden;pending.status.inert=pending.wasStatusInert;}
}
function reportItemCatalogueHistoryError(request){
 const panel=document.querySelector('#page-search-roadmap.active [data-item-results]');
 const list=panel?.querySelector('[data-item-list]');
 const status=panel?.querySelector('[data-item-status]');
 if(!list||!status)return false;
 const hash=location.hash,sequence=itemCatalogueSequence,wasInert=list.inert,wasHidden=list.hidden,wasStatusHidden=status.hidden,wasStatusInert=status.inert;
 const resume=itemCatalogueController?.suspendHistoryUpdate?.();
 const notice=document.createElement('div');
 notice.dataset.itemHistoryError='';
 const message=document.createElement('p');
 message.setAttribute('role','alert');
 message.textContent='Couldn’t update your search. Try again.';
 const button=document.createElement('button');
 button.type='button';button.className='btn';button.textContent='Retry item search';
 notice.append(message,button);status.before(notice);
 if(!resume){list.hidden=true;list.inert=true;status.hidden=true;status.inert=true;}
 const pending={notice,list,status,wasInert,wasHidden,wasStatusHidden,wasStatusInert,resume,hash,sequence,request};
 pendingItemCatalogueHistory=pending;
 button.onclick=event=>{
  if(pendingItemCatalogueHistory!==pending||location.hash!==hash||
     sequence!==itemCatalogueSequence||currentPage!=='search-roadmap')return;
  // A keyboard Retry restores meaningful focus before the notice is removed.
  if(event.detail===0&&document.activeElement===button)
   document.getElementById('search-global')?.focus({preventScroll:true});
  changeItemCatalogue({...pending.request,explicitRetry:true});
 };
 return true;
}
function routeItemCatalogue({focusId,focusPager=false,focusPatch=false,focusItemBlock,preserveScroll=false,arrival,renameReturn,namedUpgradeReturn,phoneReveal,pagesReturn,focusSearch=false}={}){
 clearItemCatalogueHistoryError();
 const sequence=++itemCatalogueSequence;
 routeToGuideView('search-roadmap',async()=>{
  if(sequence!==itemCatalogueSequence||!itemCatalogueHash())return;
  itemCatalogueRouteHash=location.hash;
  goPageReady('search-roadmap',false,preserveScroll||(currentPage==='search-roadmap'&&!!focusId&&!focusPatch));
  const page=document.getElementById('page-search-roadmap');
  const panel=page.querySelector('[data-item-results]');
  const search=document.getElementById('search-global');
  const saved=lookupSearchState();
  const q=typeof saved.itemCatalogueQuery==='string'?saved.itemCatalogueQuery:'';
  const id=catalogueItemFromHash(location.hash);
  const pageNumber=id?(saved.itemCataloguePage||1):Number(location.hash.split('=')[1]||1);
  const patchOnly=[...page.querySelectorAll('[data-global-patch-only],#cat-global,#source-global')];
  panel.hidden=false;
  page.querySelector('[data-filter-records]').hidden=true;
  patchOnly.forEach(el=>{el.hidden=true;});
  search.value=q;
  search.setAttribute('aria-label','Search item catalogue');
  search.placeholder='Search items by name, slot or kind…';
  if(focusSearch){search.focus({preventScroll:true});revealGuideFocus(search);}
  const status=panel.querySelector('[data-item-status]');
  try{
   if(!itemCatalogueController){
    status.textContent='Loading item catalogue…';
    itemCatalogueModule ||= import(new URL(GUIDE_ITEM_CATALOGUE_ASSET || './item-catalogue.mjs',location.href).href).catch(error=>{itemCatalogueModule=null;throw error;});
    const {mountItemCatalogue}=await itemCatalogueModule;
    if(sequence!==itemCatalogueSequence||!itemCatalogueHash()||currentPage!=='search-roadmap'||pendingItemCatalogueHistory)return;
    let manifest;
    const read=readCatalogueJSON;
    const artEntries=new Map(DATA.entries.filter(e=>Object.hasOwn(GUIDE_ENTRY_ART_IDS,e.id)).map(e=>[e.id,e]));
    const NONUNIQUE_101_ART = {"base:enriched-bloodstone-amulet:regular":{"identity":{"name":"Enriched Bloodstone Amulet","kind":"base","slot":"Amulet","variant":"regular","change_source":"ggg-101-enriched-bloodstone","change_evidence":"documented_change"},"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/RogueExileAmulet2.webp","source":"https://poe2db.tw/us/Enriched_Bloodstone_Amulet","version":"1.0.1","width":108},"source":{"kind":"official","version":"1.0.1","url":"https://pathofexile2.com/community/post/24252","section":"Conquerors of Wraeclast Improvements","passage":"New Amulet: Enriched Bloodstone Amulet.","item_keys":["base:enriched-bloodstone-amulet:regular"],"change_assertion":"documented_change"}},"base:enriched-crimson-amulet:regular":{"identity":{"name":"Enriched Crimson Amulet","kind":"base","slot":"Amulet","variant":"regular","change_source":"ggg-101-enriched-crimson","change_evidence":"documented_change"},"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/RogueExileAmulet1.webp","source":"https://poe2db.tw/us/Enriched_Crimson_Amulet","version":"1.0.1","width":108},"source":{"kind":"official","version":"1.0.1","url":"https://pathofexile2.com/community/post/24252","section":"Conquerors of Wraeclast Improvements","passage":"New Amulet: Enriched Crimson Amulet.","item_keys":["base:enriched-crimson-amulet:regular"],"change_assertion":"documented_change"}},"crafting:bloodbound-essence:regular":{"identity":{"name":"Bloodbound Essence","kind":"crafting","slot":"Essence","variant":"regular","change_source":"ggg-101-bloodbound-essence","change_evidence":"documented_change"},"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Essence/BloodboundEssence.webp","source":"https://poe2db.tw/us/Bloodbound_Essence","version":"1.0.1","width":108},"source":{"kind":"official","version":"1.0.1","url":"https://pathofexile2.com/community/post/24252","section":"Conquerors of Wraeclast Improvements","passage":"New Essence: Bloodbound Essence.","item_keys":["crafting:bloodbound-essence:regular"],"change_assertion":"documented_change"}},"crafting:essence-of-the-sanguar:regular":{"identity":{"name":"Essence of the Sanguar","kind":"crafting","slot":"Essence","variant":"regular","change_source":"ggg-101-essence-sanguar","change_evidence":"documented_change"},"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Essence/SanguarEssence.webp","source":"https://poe2db.tw/us/Essence_of_the_Sanguar","version":"1.0.1","width":108},"source":{"kind":"official","version":"1.0.1","url":"https://pathofexile2.com/community/post/24252","section":"Conquerors of Wraeclast Improvements","passage":"New Essence: Essence of the Sanguar.","item_keys":["crafting:essence-of-the-sanguar:regular"],"change_assertion":"documented_change"}},"socketable:bat-idol:regular":{"identity":{"name":"Bat Idol","kind":"socketable","slot":"Idol","variant":"regular","change_source":"ggg-101-bat-idol","change_evidence":"documented_change"},"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/IdolofBat.webp","source":"https://poe2db.tw/us/Bat_Idol","version":"1.0.1","width":108},"source":{"kind":"official","version":"1.0.1","url":"https://pathofexile2.com/community/post/24252","section":"Conquerors of Wraeclast Improvements","passage":"Added the Bat Idol, a new Hunting Grounds reward.","item_keys":["socketable:bat-idol:regular"],"change_assertion":"documented_change"}}};
    const CURRENT_SOCKETABLE_101_ART={"socketable:adept-rune:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/DexRune.webp","shared_with":[],"source":"https://poe2db.tw/us/Adept_Rune","version":"1.0.1","width":108},"currency_id":1115,"metadata":"Metadata/Items/SoulCores/RuneDexterity","name":"Adept Rune","predecessor_sha256":"1dd4190b65c79f6537bfaf1fac3cb19275979b6c91d57539f5ec811c8ed54a68","slot":"Rune","source":"https://vaal.tools/currency/adept_rune/","vaal_icon":"https://vaal.tools/icons/9b8e145e6df6b4ec.webp","db_image_sha256":"f2887304ca64b5be0e87bc96245275c1b604b79af73ea9ee5ea85ca0e15a0d0d","vaal_image_sha256":"9b8e145e6df6b4ecfa2064c1d9d5f8468d8820d929ec901b177994f543ea18c9","full_alpha_equal":true,"source_version":"1.0.1","db_page_sha256":"d5802df4bc713adbc5d6d5a0f39a81d1b1ed4ae90dc9d0219359cf8efb0d924a","vaal_page_sha256":"6608aa520047a81ac4efd70fa90f9cea104a4335ee93898bbb223698ed240f43"},"socketable:bear-idol:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableBear.webp","shared_with":[],"source":"https://poe2db.tw/us/Bear_Idol","version":"1.0.1","width":108},"currency_id":1201,"metadata":"Metadata/Items/SoulCores/TalismanBear","name":"Bear Idol","predecessor_sha256":"96761eaa663d55cc399876b07af9045b87519ecfb83c2ac94e6044d80440ba1e","slot":"Idol","source":"https://vaal.tools/currency/bear_idol/","vaal_icon":"https://vaal.tools/icons/c42d7f29784fc646.webp","db_image_sha256":"d56e8b024cc47e38bb281184bf8a5895d38acf9f6b88d7a565ac7179f29ad27e","vaal_image_sha256":"c42d7f29784fc646896f00a0816b494fea42d123974026efd6b97f27a55b5adf","full_alpha_equal":true,"source_version":"1.0.1","db_page_sha256":"ee1c75386f53a03bfff33992a944d0dd08d2e2a955756c7dbbefe3a984c26522","vaal_page_sha256":"ed5da99dde25f5505b727424cff45d05425d8ed5997ac45a0c25582730b9d5a0"},"socketable:boar-idol:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableBoar.webp","shared_with":[],"source":"https://poe2db.tw/us/Boar_Idol","version":"1.0.1","width":108},"currency_id":1200,"metadata":"Metadata/Items/SoulCores/TalismanBoar","name":"Boar Idol","predecessor_sha256":"1c09bdbfdd456db278d51163112b5a89f5dbe40d4bfa82a8b568a921981fa8c8","slot":"Idol","source":"https://vaal.tools/currency/boar_idol/","vaal_icon":"https://vaal.tools/icons/6cc14f33f7eb41b4.webp","db_image_sha256":"be3064fcbaabd005f2d7fee54e5080070a14416c48e60654fa0782ca9348bd09","vaal_image_sha256":"6cc14f33f7eb41b4888ee7fb2785642e739ca05bee0bb8aed39ce4887fdff582","full_alpha_equal":true,"source_version":"1.0.1","db_page_sha256":"7840d91b55da884eb0598a22288566b46a031d0447d431adff6ec2610e1153b1","vaal_page_sha256":"371348b26f41a0d6cf8e15ae7a577cdc093b73ca0a65583ec103286f703f3cd5"},"socketable:cat-idol:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableCat.webp","shared_with":[],"source":"https://poe2db.tw/us/Cat_Idol","version":"1.0.1","width":108},"currency_id":1197,"metadata":"Metadata/Items/SoulCores/TalismanCat","name":"Cat Idol","predecessor_sha256":"8fcea50c527f0e3d685d370bc0e583cfa7fd4171cf535438dc9f6f7ec69f97dc","slot":"Idol","source":"https://vaal.tools/currency/cat_idol/","vaal_icon":"https://vaal.tools/icons/4ced9116b75b3340.webp","db_image_sha256":"6196273c423594e4db6e5fa4d076911f518eac76796aa2bcf5e56367bc8574ed","vaal_image_sha256":"4ced9116b75b33408a7ea6bcabb3bbe361e3547f39b1d7897f865b2b34b3d8be","full_alpha_equal":true,"source_version":"1.0.1","db_page_sha256":"6402eff2047ecab9d925162cad6c1c1d35e780a31cc8d2965da545e0396e8768","vaal_page_sha256":"70ec849487e22a3705323e765f2ac8b8c8ed384e290bc57660b6b17c996337e3"},"socketable:hawk-idol:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableHawk.webp","shared_with":[],"source":"https://poe2db.tw/us/Hawk_Idol","version":"1.0.1","width":108},"currency_id":1223,"metadata":"Metadata/Items/SoulCores/IdolHawk","name":"Hawk Idol","predecessor_sha256":"42ccaab3061202f481b2fd83eb8a7e87098c4b36f5760a531772b4d8afa4cb17","slot":"Idol","source":"https://vaal.tools/currency/hawk_idol/","vaal_icon":"https://vaal.tools/icons/693a65aff74af43c.webp","db_image_sha256":"883672772399917d5327da34153a70382e56746dab60d67dcfd4969f3151d17b","vaal_image_sha256":"693a65aff74af43c84003dd284c508094a027c3ee02c3f775813b22192fbcab3","full_alpha_equal":true,"source_version":"1.0.1","db_page_sha256":"fa3472c97eb4bda5d11659d02be980d7873a822f8c41bfa622a9759e2a3b0dd9","vaal_page_sha256":"08a4a005f9c1bf0b69683e520324bbe725c006d3b39bbf121b950976fd93b3f8"},"socketable:idol-of-alira:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/IdoloAlira.webp","shared_with":[],"source":"https://poe2db.tw/us/Idol_of_Alira","version":"1.0.1","width":108},"currency_id":1216,"metadata":"Metadata/Items/SoulCores/IdolSpecial5","name":"Idol of Alira","predecessor_sha256":"0575b117001e5c686ee2950a299b6df2181d3ea87a5fdd23a23138dfe1bfe39f","slot":"Idol","source":"https://vaal.tools/currency/idol_of_alira/","vaal_icon":"https://vaal.tools/icons/6ec9b68874156c66.webp","db_image_sha256":"78eb0568e1af27a12733c43da5e5feb5defea2bb0f9d6a46dca5bf246dce1c70","vaal_image_sha256":"6ec9b68874156c66955e5b40d71149573a7c055c62a717b30d9a18010176133b","full_alpha_equal":true,"source_version":"1.0.1","db_page_sha256":"8528cd0c012723c56cf61e813a0d71f39d30651df5b7536cda6dc3805d73e5c7","vaal_page_sha256":"2a9aa222f3b90b6cf6a388deba2fb4768bafa826dca283578d732217e3083d4b"},"socketable:idol-of-eeshta:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableOwlSpecial.webp","shared_with":[],"source":"https://poe2db.tw/us/Idol_of_Eeshta","version":"1.0.1","width":108},"currency_id":1208,"metadata":"Metadata/Items/SoulCores/TalismanSpecial4","name":"Idol of Eeshta","predecessor_sha256":"cc75af210446ac32c7f09a852a05c884eaaf92009cb311e641395cffb08c4f3d","slot":"Idol","source":"https://vaal.tools/currency/idol_of_eeshta/","vaal_icon":"https://vaal.tools/icons/5687f1b54528e9ed.webp","db_image_sha256":"a1b724d25216c889da0b701d4537e9372c93224aa5ee0ca2b1c3f42302871be6","vaal_image_sha256":"5687f1b54528e9eda9504198750976fc57f1157267d8da13defa101e0ded1af4","full_alpha_equal":true,"source_version":"1.0.1","db_page_sha256":"e5c1c1f21ae61b9817a1553e1fdcf3a4ee8629603e2e21a4837872c23999dec4","vaal_page_sha256":"7107814f870666e6602bea6d823f9a50a6906859c3a396609c4a48d13bdcf78d"},"socketable:idol-of-egrin:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableCatSpecial.webp","shared_with":[],"source":"https://poe2db.tw/us/Idol_of_Egrin","version":"1.0.1","width":108},"currency_id":1209,"metadata":"Metadata/Items/SoulCores/TalismanSpecial5","name":"Idol of Egrin","predecessor_sha256":"b716de81f7f6fa622c64f5bdd1ae66fe6c22472b4d123608a9942bce0f040d3f","slot":"Idol","source":"https://vaal.tools/currency/idol_of_egrin/","vaal_icon":"https://vaal.tools/icons/fb1c20c494175c23.webp","db_image_sha256":"87cd7d59db6308953a5d62cf31a93aada312048cfb8fb1458ab1d02a7019fd93","vaal_image_sha256":"fb1c20c494175c2375eb859793e24b2142e8ca76b60d9e648001390e6f7ef88d","full_alpha_equal":true,"source_version":"1.0.1","db_page_sha256":"204fc6afe8a06e5070bd6662bcf00028e90b6c170f0e3ab2314093b151aeb6cc","vaal_page_sha256":"71d5eb1999eb0563e3ae8fdd8de5009aade00537c231d26937a507ccf752c3af"},"socketable:idol-of-eramir:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/IdolofEramir.webp","shared_with":[],"source":"https://poe2db.tw/us/Idol_of_Eramir","version":"1.0.1","width":108},"currency_id":1214,"metadata":"Metadata/Items/SoulCores/IdolSpecial3","name":"Idol of Eramir","predecessor_sha256":"4529a01f24747959fde1d61a10c4383fe23bd44c4bad7be3d0c10978582d3d35","slot":"Idol","source":"https://vaal.tools/currency/idol_of_eramir/","vaal_icon":"https://vaal.tools/icons/bde4bfc1b14c7138.webp","db_image_sha256":"2b1eeb94b8bd1b6ac785dbd116b0c2bbfb893750f8971c92c765bb76fc709dd7","vaal_image_sha256":"bde4bfc1b14c71384c076370eda3746bc398eecb823e341b927719fc38b5805e","full_alpha_equal":true,"source_version":"1.0.1","db_page_sha256":"67181a060900e1f692064589d441fddc23888ed1554b8b004649b02dc3218eee","vaal_page_sha256":"5bba518945f611cedea05ed97db3e29f36a83ca37e75f89a318c183f7d25a8d2"},"socketable:idol-of-greust:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/IdolofGreust.webp","shared_with":[],"source":"https://poe2db.tw/us/Idol_of_Greust","version":"1.0.1","width":108},"currency_id":1212,"metadata":"Metadata/Items/SoulCores/IdolSpecial1","name":"Idol of Greust","predecessor_sha256":"5ecb3a318a6136fc378f9c7668a18fb502e2f8214cf817c0c1d50f218d91a4e7","slot":"Idol","source":"https://vaal.tools/currency/idol_of_greust/","vaal_icon":"https://vaal.tools/icons/aab4fcb05ef8941d.webp","db_image_sha256":"fff91a6464d07862c271bcf8ac49c9204c6eda3aa0199831811cab5471928377","vaal_image_sha256":"aab4fcb05ef8941dc604d0d47ee5054358658148ce72d7a7464ed2c831c7fb96","full_alpha_equal":true,"source_version":"1.0.1","db_page_sha256":"1b0830567b172442d679823b76e292f06a9f2e264a7337b28562cdca6fd83488","vaal_page_sha256":"580a0b52953151ad56571a0f33c549fe783e1a44d8ba9524f9a830fa2d1b7d75"},"socketable:idol-of-grold:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableBearSpecial.webp","shared_with":[],"source":"https://poe2db.tw/us/Idol_of_Grold","version":"1.0.1","width":108},"currency_id":1207,"metadata":"Metadata/Items/SoulCores/TalismanSpecial3","name":"Idol of Grold","predecessor_sha256":"9f324f1f8e76d96248e9efaad6f70dac736d4c1853fe2a499e3340d7e3e7c1cf","slot":"Idol","source":"https://vaal.tools/currency/idol_of_grold/","vaal_icon":"https://vaal.tools/icons/0a8e8fc6202bf78d.webp","db_image_sha256":"31bdf5afff1afbeb084b1c5a972641ab62fb329502a71d6cd9cd7c8736462e7e","vaal_image_sha256":"0a8e8fc6202bf78dc58ccc9e8066fc064982ebd47fc355f24c30cb8c0af5b226","full_alpha_equal":true,"source_version":"1.0.1","db_page_sha256":"a823d673bfad3985338cdae6392d43a4bc08c2ba5695dfff6218e7ee778e99a5","vaal_page_sha256":"79870a00fb23ca79be458356d577f86791ce08c2297a3e05ddf960c582edb2de"},"socketable:idol-of-kraityn:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/IdoloKraityn.webp","shared_with":[],"source":"https://poe2db.tw/us/Idol_of_Kraityn","version":"1.0.1","width":108},"currency_id":1217,"metadata":"Metadata/Items/SoulCores/IdolSpecial6","name":"Idol of Kraityn","predecessor_sha256":"b71d3babc257ac1fa2ba3996fc3d5146e2bbd9ce3d74ab17895ce9a2caf80a12","slot":"Idol","source":"https://vaal.tools/currency/idol_of_kraityn/","vaal_icon":"https://vaal.tools/icons/7a7658de32ee4ebc.webp","db_image_sha256":"0cbb806f4f55f342e81299487287d13dd52b9601e41fa13a6b4c0f69e6466d93","vaal_image_sha256":"7a7658de32ee4ebcb1b5db7649865ec366e2842ac35c9f2306b4f365a9f46627","full_alpha_equal":true,"source_version":"1.0.1","db_page_sha256":"ca7e38c94f1d9b45244737f633a552799fd52494d8e0d1bd7c0b492a51d1183e","vaal_page_sha256":"63397170b13d1578b8820c90f7494b6e7ff0b1f6c7f8720d8ba95f1921afdc3c"},"socketable:idol-of-oak:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/IdolofOak.webp","shared_with":[],"source":"https://poe2db.tw/us/Idol_of_Oak","version":"1.0.1","width":108},"currency_id":1215,"metadata":"Metadata/Items/SoulCores/IdolSpecial4","name":"Idol of Oak","predecessor_sha256":"c9326b84d9909f8b3c49c885c2c943cf4c67fcccee6210707a6dba9c75c4e1bf","slot":"Idol","source":"https://vaal.tools/currency/idol_of_oak/","vaal_icon":"https://vaal.tools/icons/eb8e72cb0b70e518.webp","db_image_sha256":"f0baabebe78fc327ef42b914b7d21b093e7327d4a982c89e773fcf5a3ad94fb3","vaal_image_sha256":"eb8e72cb0b70e5180df20458c78aa5045ae6dbd3c8a8dc42f23e4f627a2d24e4","full_alpha_equal":true,"source_version":"1.0.1","db_page_sha256":"18981341e04030c45e903393bcb1e55f8e7e27d73117e5e8b0b0c0f9179b26bc","vaal_page_sha256":"74b770af26452a6c8784aca0c4c4dcc507bf72921ffe2d3899ac55280b2869e5"},"socketable:idol-of-ralakesh:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableMonkeySpecial.webp","shared_with":[],"source":"https://poe2db.tw/us/Idol_of_Ralakesh","version":"1.0.1","width":108},"currency_id":1211,"metadata":"Metadata/Items/SoulCores/TalismanSpecial7","name":"Idol of Ralakesh","predecessor_sha256":"d2378a95eb705351fd39b1908e2fe761a6c605588a6830c23b4bd2bc78e13e3a","slot":"Idol","source":"https://vaal.tools/currency/idol_of_ralakesh/","vaal_icon":"https://vaal.tools/icons/46989d7600fa05a4.webp","db_image_sha256":"20d16501a8c3bc43aeca14b98284881b847602181a2b5586fe0123ff5319033a","vaal_image_sha256":"46989d7600fa05a44db2d3c295c153bb368480ff8486e045fbfe79f24929c952","full_alpha_equal":true,"source_version":"1.0.1","db_page_sha256":"75f9012889777599e97c9488f57959c883d61ed8c50b93b20bc4ca5fba4ca248","vaal_page_sha256":"0513ae66156a05eb51c33b6ad3b0d786c5c105ab4a794ff3b2a2c248840fac15"},"socketable:idol-of-silk:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/IdolofSilk.webp","shared_with":[],"source":"https://poe2db.tw/us/Idol_of_Silk","version":"1.0.1","width":108},"currency_id":1218,"metadata":"Metadata/Items/SoulCores/IdolSpecial7","name":"Idol of Silk","predecessor_sha256":"666de11cea8ff78b4ee0f0a060790b19200761bb2c5ade3e943f465469f969f4","slot":"Idol","source":"https://vaal.tools/currency/idol_of_silk/","vaal_icon":"https://vaal.tools/icons/047264fdd8256abd.webp","db_image_sha256":"e41e84d3a5f702c2cc92d1575bbc53856d150792984ebebc7c09fa56de37f519","vaal_image_sha256":"047264fdd8256abdf6503198d5efff60e57db794c758944d0da6620b180d96da","full_alpha_equal":true,"source_version":"1.0.1","db_page_sha256":"64f19cec231c00d8fdc78ea3d8ee4d74de49162bc4b7237ef98b30b13d3cafd2","vaal_page_sha256":"2f56eac87d3b17601c07ad8da7107f8646db5a901153893e096575062571d9f1"},"socketable:idol-of-sirrius:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableWolfSpecial.webp","shared_with":[],"source":"https://poe2db.tw/us/Idol_of_Sirrius","version":"1.0.1","width":108},"currency_id":1205,"metadata":"Metadata/Items/SoulCores/TalismanSpecial1","name":"Idol of Sirrius","predecessor_sha256":"794395c63e18263566dbf7f703bb70e3027f69a87c0bd618a7deddb714753d52","slot":"Idol","source":"https://vaal.tools/currency/idol_of_sirrius/","vaal_icon":"https://vaal.tools/icons/93e629f2245faea0.webp","db_image_sha256":"7154c61c1f81b69c4d9b923c6dde2c1a4089f1f4f9956da4a8be529de59bdfa1","vaal_image_sha256":"93e629f2245faea0f8ba4681698dc97d4d49e5ded3d6b1b9447fd1144dcd3ca5","full_alpha_equal":true,"source_version":"1.0.1","db_page_sha256":"482b7ebb9f0286b82d67a648f71373c4ae87a77b142fa3d7813905850acaa4b0","vaal_page_sha256":"dff9d95ddeaa611d3923cbc34e784a0d5cf64c42b419ecf7b5331b0fa34ba2fe"},"socketable:idol-of-the-martyr:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/RitualCorruptedIdol2.webp","shared_with":[],"source":"https://poe2db.tw/us/Idol_of_the_Martyr","version":"1.0.1","width":108},"currency_id":1220,"metadata":"Metadata/Items/SoulCores/IdolCorrupted2","name":"Idol of the Martyr","predecessor_sha256":"830d93cf133cd5e6986473e65010ce189510dc070b2ec8f2d77918e86bf01ed0","slot":"Idol","source":"https://vaal.tools/currency/idol_of_the_martyr/","vaal_icon":"https://vaal.tools/icons/01b6a414c654948a.webp","db_image_sha256":"547e5fafe401a504a29b5e7d0e77ad1c440083a715616a09c9a4c6e98df15be8","vaal_image_sha256":"01b6a414c654948a1f7f34bcf723e66a0527fafd31aaaf28f479d1f3cc23886c","full_alpha_equal":true,"source_version":"1.0.1","db_page_sha256":"89fb5130455633439fe5f12ee1206d423aa2356516c43576d7a4fee3736b83f8","vaal_page_sha256":"7557a550397219196970640ec56ab653998c8b906fb52cb2e55f7afff5326ccf"},"socketable:idol-of-the-pharisee:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/RitualCorruptedIdol3.webp","shared_with":[],"source":"https://poe2db.tw/us/Idol_of_the_Pharisee","version":"1.0.1","width":108},"currency_id":1221,"metadata":"Metadata/Items/SoulCores/IdolCorrupted3","name":"Idol of the Pharisee","predecessor_sha256":"d1f08c46f5e66cd19cb982a43967679816b688eaffb00de04a100ab26765e3d9","slot":"Idol","source":"https://vaal.tools/currency/idol_of_the_pharisee/","vaal_icon":"https://vaal.tools/icons/bbfe36ecca99ca08.webp","db_image_sha256":"9b87be93e0e7faa074df82584d5d9733f1ee0e6dd3843efebf264e99d0b4a8bb","vaal_image_sha256":"bbfe36ecca99ca08d68a05d841bcc1516b77c6211be7cd48569301d961b21c4d","full_alpha_equal":true,"source_version":"1.0.1","db_page_sha256":"70315d7dcc6027c58f1a0df34927a91e9c9292a8c214b41f56a748a6dac0ae15","vaal_page_sha256":"950286ee78b4828c014176de46c6d2c295b92a310970b2d3826697da672ecee0"},"socketable:idol-of-the-sycophant:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/RitualCorruptedIdol1.webp","shared_with":[],"source":"https://poe2db.tw/us/Idol_of_the_Sycophant","version":"1.0.1","width":108},"currency_id":1219,"metadata":"Metadata/Items/SoulCores/IdolCorrupted1","name":"Idol of the Sycophant","predecessor_sha256":"1ff72ff99e76dbd5af32820711f5f42e91b80fc96f7af0a19f5febaa18dd7c85","slot":"Idol","source":"https://vaal.tools/currency/idol_of_the_sycophant/","vaal_icon":"https://vaal.tools/icons/532c755e91e327db.webp","db_image_sha256":"48e07ba162bf480289c3d0f1bced2ce6ab00bceaa74016405c8a1bd17114a088","vaal_image_sha256":"532c755e91e327dbe5ca10465c847be13c57c04aec0f35bd058850e4176c41fd","full_alpha_equal":true,"source_version":"1.0.1","db_page_sha256":"4a34afcabe9e83d0bdb32bff43233e35905108d0a8987fa5a743e79f5c6e666e","vaal_page_sha256":"a751c032f4d82dc38f8ebd82a8344de39716685673387c30b0a78ee5f7800961"},"socketable:owl-idol:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableOwl.webp","shared_with":[],"source":"https://poe2db.tw/us/Owl_Idol","version":"1.0.1","width":108},"currency_id":1196,"metadata":"Metadata/Items/SoulCores/TalismanOwl","name":"Owl Idol","predecessor_sha256":"09881350356717d73f15566daa3a73f1dbbda03555a97cf76606c4800d60b566","slot":"Idol","source":"https://vaal.tools/currency/owl_idol/","vaal_icon":"https://vaal.tools/icons/d79935e8d7fa436a.webp","db_image_sha256":"e4b21320dde8865153ba80d94dd36cd48203d37cfa67d290cef2ee21cb3ba504","vaal_image_sha256":"d79935e8d7fa436a740218bea2ada5c44de29022edd6017d47720af5b11e5a83","full_alpha_equal":true,"source_version":"1.0.1","db_page_sha256":"af14a3a36baabbbdc69b57c93336518e42f281305a6eb1b3e990c6332c912528","vaal_page_sha256":"9b40de20102b8283bcca71c92ac69c8625305e4dda1393822303922a3f35ba09"},"socketable:ox-idol:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableOx.webp","shared_with":[],"source":"https://poe2db.tw/us/Ox_Idol","version":"1.0.1","width":108},"currency_id":1202,"metadata":"Metadata/Items/SoulCores/TalismanOx","name":"Ox Idol","predecessor_sha256":"0b12fd2a1ad4d65dbf6ac5a9b91115689a3ff9a5dc39b073dea1c5d74abf4514","slot":"Idol","source":"https://vaal.tools/currency/ox_idol/","vaal_icon":"https://vaal.tools/icons/d7e7c02db6975bbb.webp","db_image_sha256":"82a4f6beb03bee14da30941cb21594a836f9e903e85169515155c5675045e374","vaal_image_sha256":"d7e7c02db6975bbbf0d26d646b853ed711896220f0cf7dabc5aabc07f39d1cc9","full_alpha_equal":true,"source_version":"1.0.1","db_page_sha256":"ac2da88d240eb9db9495aeb3e0e5a131f5f70c3e2701455b4ee6e830cf4da6fc","vaal_page_sha256":"40d9158435f146fa5119f9c18a7521bb0f0fa673f7bbbff09c98fd14efe81d8b"},"socketable:panther-idol:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketablePanther.webp","shared_with":[],"source":"https://poe2db.tw/us/Panther_Idol","version":"1.0.1","width":108},"currency_id":1222,"metadata":"Metadata/Items/SoulCores/IdolPanther","name":"Panther Idol","predecessor_sha256":"bb9033d0cf10ea1a73fa0b204f855fe31284ce35077c67d36027206e17a8c872","slot":"Idol","source":"https://vaal.tools/currency/panther_idol/","vaal_icon":"https://vaal.tools/icons/85f772b445409fab.webp","db_image_sha256":"140788811cda4d170c07c09fa60f4796ef706af16957a8d14c54aec7d301b8b4","vaal_image_sha256":"85f772b445409fabd5ec8740f5e302c1f85c7b8efdd9d725333429a624b8ce87","full_alpha_equal":true,"source_version":"1.0.1","db_page_sha256":"7e59db40cb4fbbf38962294b18c58520a5723f96360f2f3290afb6e5b030421b","vaal_page_sha256":"ddf81f919d235d5fbb9dbd0fb78156893b08d746fb13db16853ed4a001aa588f"},"socketable:primate-idol:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableMonkey.webp","shared_with":[],"source":"https://poe2db.tw/us/Primate_Idol","version":"1.0.1","width":108},"currency_id":1195,"metadata":"Metadata/Items/SoulCores/TalismanMonkey","name":"Primate Idol","predecessor_sha256":"6286c2f19d62a296b540792991eb19bb7041e3907238cbc5234f256e5eb9ba43","slot":"Idol","source":"https://vaal.tools/currency/primate_idol/","vaal_icon":"https://vaal.tools/icons/abc3c417829d9bd8.webp","db_image_sha256":"3e5b110ad285628c9f859f2528d768734135062f60dc6bb0e51af509f91cc7ee","vaal_image_sha256":"abc3c417829d9bd8ade7e418e2ce64a2d044ebff6bcc815e21639c0c4d8b9015","full_alpha_equal":true,"source_version":"1.0.1","db_page_sha256":"c9d812189db2c366faffea335a23104915dfd2007d8eae68857d35da9d0b503c","vaal_page_sha256":"2428c27f3d8281206792e6c20ea83df0231385323dcf0b7d0cce43dc9f368f3b"},"socketable:snake-idol:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableSnake.webp","shared_with":[],"source":"https://poe2db.tw/us/Snake_Idol","version":"1.0.1","width":108},"currency_id":1194,"metadata":"Metadata/Items/SoulCores/TalismanSnake","name":"Snake Idol","predecessor_sha256":"f1bd961131dfad88fa6948b8893ee19cde3251a5ff4d23221028797740b87167","slot":"Idol","source":"https://vaal.tools/currency/snake_idol/","vaal_icon":"https://vaal.tools/icons/6a630e47f309a172.webp","db_image_sha256":"400061ff43ef1b479f4a15f0f78f75f8183d9d4244321d4be59e6a659bfe09d4","vaal_image_sha256":"6a630e47f309a172cd54b1f12b86b276759100eb08e8fe98586956d9b1c07428","full_alpha_equal":true,"source_version":"1.0.1","db_page_sha256":"3fc77a9ff63584c21d1626dbdff1f13ce6cb3207bfe0925ef9223b64b2d8e57a","vaal_page_sha256":"20a0c7f32741fbf86b4cecaa7908212b52955dfa285eb1dda37cda7e234529ec"},"socketable:stoat-idol:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableStoat.webp","shared_with":[],"source":"https://poe2db.tw/us/Stoat_Idol","version":"1.0.1","width":108},"currency_id":1224,"metadata":"Metadata/Items/SoulCores/IdolStoat","name":"Stoat Idol","predecessor_sha256":"8c298f3d16373a1533b738aaa159f0453a8692af644ab04456c3f20e054c6d59","slot":"Idol","source":"https://vaal.tools/currency/stoat_idol/","vaal_icon":"https://vaal.tools/icons/db6a3d6692aa76aa.webp","db_image_sha256":"85789a7f9878470a056387b5d87a3f9fc20c1cd2fbd72c055cfe5f0c16bc31b4","vaal_image_sha256":"db6a3d6692aa76aa3f2ec6cd68896b762f5db9357044551530c8a42ccba9940c","full_alpha_equal":true,"source_version":"1.0.1","db_page_sha256":"8526e429f9a846f703315fa04aa43371782cb76cde31f70e0be24497fa00e19e","vaal_page_sha256":"6a31813684fcccab1341b695743986dc39a9fa37d4fcb37a001ebb1ecb9e18ff"},"socketable:wolf-idol:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/TormentedSpiritSocketables/AzmeriSocketableWolf.webp","shared_with":[],"source":"https://poe2db.tw/us/Wolf_Idol","version":"1.0.1","width":108},"currency_id":1198,"metadata":"Metadata/Items/SoulCores/TalismanWolf","name":"Wolf Idol","predecessor_sha256":"f40d589b152fbd04502cbda5a2d605f2bc4b0454b810d0799d23bc8e9b917d5c","slot":"Idol","source":"https://vaal.tools/currency/wolf_idol/","vaal_icon":"https://vaal.tools/icons/a0bdd72d9ad85f31.webp","db_image_sha256":"6bdee6fef542eb4a3b2fac0e9645c7867dd431444e6cafc86b545a5610f3a6b0","vaal_image_sha256":"a0bdd72d9ad85f31eb333255bdf8e9d945854baf32879bf965a44b285dd46ef5","full_alpha_equal":true,"source_version":"1.0.1","db_page_sha256":"c955f0aac4f0959cccb6f3fb7ebb28c73f85e8e2cf7d7ba9d031fdb01ad5b65d","vaal_page_sha256":"a83f0950d5fa275139c71d76dcd42a5f494bb122f3008bb30897d3ed6f3794a9"}};
    Object.assign(CURRENT_SOCKETABLE_101_ART,{"socketable:carved-cunning:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Ritual/RitualAmbushPredators.webp","shared_with":[],"source":"https://poe2db.tw/us/Carved_Cunning","version":"1.0.1","width":108},"currency_id":10000810,"db_image_sha256":"4b2718628415f0664fe35f26314322f8c4a71c2e6fb3617dc0b654668bce7498","db_page_sha256":"8261641aa1eb86514ebbc7f0adac1dce3ad1513ce9da1f8c21c6579c42656453","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/CarvedCunning","name":"Carved Cunning","predecessor_sha256":"343fcc8b0e7036b19cb560df996e967cc15428bed1b1ccbbdeda4abc67fc651f","slot":"Idol","source":"https://vaal.tools/currency/carved_cunning/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/b0bd08a8c7804a17.webp","vaal_image_sha256":"b0bd08a8c7804a1777dfc822900cc078db019e535c3ef37c0ec71931084e9ea1","vaal_page_sha256":"5a4d308c075d75adfd718ed1423a57157999a119d18048e9b9053c222979b470"},"socketable:carved-majesty:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Ritual/RitualMajesticBeasts.webp","shared_with":[],"source":"https://poe2db.tw/us/Carved_Majesty","version":"1.0.1","width":108},"currency_id":10000811,"db_image_sha256":"293d8a1c942b651b3c3f0894887dd4213bb680cd429b8918b6054ae3c0ae49bf","db_page_sha256":"b80813d36b8da70f461b07220b8ca0f4f64846161f57505904b1361a47f746ca","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/CarvedMajesty","name":"Carved Majesty","predecessor_sha256":"0d0b5be830bc253f43e091df0333cfeb10efc8e1f4cbce837d751134d3902ace","slot":"Idol","source":"https://vaal.tools/currency/carved_majesty/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4f020dc5ba8c9f11.webp","vaal_image_sha256":"4f020dc5ba8c9f112b0d23f3719ab3b3397f52a302d18f2b751e2cdfc382e47b","vaal_page_sha256":"ef00806ef551f3debc2e7df2f0daa3688173e54fb2d41ba69b076482c931353c"},"socketable:carved-mischief:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Ritual/RitualMischievousCreatures.webp","shared_with":[],"source":"https://poe2db.tw/us/Carved_Mischief","version":"1.0.1","width":108},"currency_id":10000812,"db_image_sha256":"212f54d06a101e7bdfe24d47cda487e9e8a125587456e113d942f53ed50ab3c7","db_page_sha256":"4fccd4e251ca818749da9c2c0c90cdaf19dad1a9e0277fa6f9fcf399b9f3ba75","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/CarvedMischief","name":"Carved Mischief","predecessor_sha256":"2e3c41d116560b8514b8217a353d9bd3b9808905867fc73390fa8eaac0fe3766","slot":"Idol","source":"https://vaal.tools/currency/carved_mischief/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/ee890355f2851662.webp","vaal_image_sha256":"ee890355f28516620000712d5bfe78d3a97df412a7974efb925d916dc4a6cf30","vaal_page_sha256":"f8ae7c72d78c67c8ee4e77deb96a8ca141de498dafa187fac36dde6747b7ca9c"},"socketable:carved-tenacity:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Ritual/RitualTenaciousBeasts.webp","shared_with":[],"source":"https://poe2db.tw/us/Carved_Tenacity","version":"1.0.1","width":108},"currency_id":10000813,"db_image_sha256":"ffb87aebc3341e4f16999bde73c1042bacb6659cc95d9844bb606d5c3b0f10f4","db_page_sha256":"ec54a11c423161ca6dd81c870d74b8a1ec70a84e4efdf91d0745939631cadf39","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/CarvedTenacity","name":"Carved Tenacity","predecessor_sha256":"8d21d9db1f9110ea1613bac076f9e01c5c32453e15ae17043dc7cdc2f11a09a4","slot":"Idol","source":"https://vaal.tools/currency/carved_tenacity/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/6a8a22729579964b.webp","vaal_image_sha256":"6a8a22729579964b46d7a3306cd57b5608b249a9f27caeb2617c42a817ec1bc8","vaal_page_sha256":"3dd01c7f505ccfa28ecbccda8c8fe488c2d88928e0da2dc834d34619fd06507f"}});
    Object.assign(CURRENT_SOCKETABLE_101_ART,{"socketable:greater-adept-rune:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/DexRuneTier3.webp","shared_with":[],"source":"https://poe2db.tw/us/Greater_Adept_Rune","version":"1.0.1","width":108},"currency_id":1116,"db_image_sha256":"03e48c74f40ea93a3a7a45da5294d86f353b00912bd81425901161ce11556bd9","db_page_sha256":"7e30e2dce2a06439500d809b2a8615806222075b4d338cbac6eeba217de19263","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneDexterityGreater","name":"Greater Adept Rune","predecessor_sha256":"fa58b2c12d19c2be72aad9137b73dfd39635b71accccae7fe14838df2ccc92cc","slot":"Rune","source":"https://vaal.tools/currency/greater_adept_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/cd5fedbe9cf7a2e6.webp","vaal_image_sha256":"cd5fedbe9cf7a2e625a597669c9c76e3159b8de52b48d305378898313b79785b","vaal_page_sha256":"e251fcf659fa4171b4c2f61e58f41bcb9a9078fec7acf04fc06195392d1b761e"},"socketable:greater-body-rune:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/LifeRuneTier2.webp","shared_with":[],"source":"https://poe2db.tw/us/Greater_Body_Rune","version":"1.0.1","width":108},"currency_id":1105,"db_image_sha256":"6917044b749e4e72d6db4ed0b2ff7ec1108648e2b03cb6f636a231133d4e4b52","db_page_sha256":"0112caaa9f80e0b31b320d590c5fd7ae57d908d6d764cf9aadd5d1a7818ef02a","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneLifeGreater","name":"Greater Body Rune","predecessor_sha256":"3781619524e33464455ce541734b4f1be624c5a1cc856cb2efcc6e4c12fa13cf","slot":"Rune","source":"https://vaal.tools/currency/greater_body_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/c90598ca03166a9f.webp","vaal_image_sha256":"c90598ca03166a9f8df32afb92187c361cb0162d4ab73ea426a3e0aaf822fefa","vaal_page_sha256":"72f4b09d25c9e220c3728d428b7796ae3d0c7c4fac2b87fc2f47a6e5ff9a4cba"},"socketable:greater-charging-rune:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/WardRegenerationGreater.webp","shared_with":[],"source":"https://poe2db.tw/us/Greater_Charging_Rune","version":"1.0.1","width":108},"currency_id":1394,"db_image_sha256":"69087e18596da799aa5ff1a5fa41a3e640f35516af0a465a14e730b972499058","db_page_sha256":"9aabb2092703456573bb5e44a1d08516a0afce87c14d6810f0c4609e6d32d479","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWard2Greater","name":"Greater Charging Rune","predecessor_sha256":"b5b9734c676c5792077facbb32d1dd9058a52012d7e493be679273094bc8dd46","slot":"Rune","source":"https://vaal.tools/currency/greater_charging_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/fd8c177e3dcf8844.webp","vaal_image_sha256":"fd8c177e3dcf88444c72c7830b3a14b769853fabe1c2bf18cbd9307da20ea7ee","vaal_page_sha256":"b05c238c93536874e6f8d75d77ef9d8a0355701526596b313aa0fea2076f98dd"},"socketable:greater-desert-rune:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/FireRuneTier2.webp","shared_with":[],"source":"https://poe2db.tw/us/Greater_Desert_Rune","version":"1.0.1","width":108},"currency_id":1101,"db_image_sha256":"7abd94bfb44ff2e34c3fe11470a186e15feb37274c5e620c6e3255b9a95e4734","db_page_sha256":"dafc1f50ecbab9713e0626b984c3b58850e83243a02a3212e4b92a8103de8b76","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneFireGreater","name":"Greater Desert Rune","predecessor_sha256":"108218af657777784aa719a83b17688f86273b45b39fbe6da4de7aa3fe9cc6e3","slot":"Rune","source":"https://vaal.tools/currency/greater_desert_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/306912f57879ca10.webp","vaal_image_sha256":"306912f57879ca1016dd98b8512e06f0afa7d341346b75a117df3358629a2414","vaal_page_sha256":"4b7dc047f8e8258258b90c90aa11bdc20b7973686a4692fed42cc3449e7a9add"},"socketable:greater-glacial-rune:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/ColdRuneTier2.webp","shared_with":[],"source":"https://poe2db.tw/us/Greater_Glacial_Rune","version":"1.0.1","width":108},"currency_id":1102,"db_image_sha256":"c7bd5e3fa3cbe36faa5a3996f3b5593febfe5015e1bf971e9a88fe3e63e564fa","db_page_sha256":"6491ab95509170b800f76dc9b313def81a64efdfb2a48e70ba444e49b6dc3439","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneColdGreater","name":"Greater Glacial Rune","predecessor_sha256":"568ad07bb4a5fc4ddd3c2fca37d62e28e489ffd9c121d42dcf455a0e0e6915a6","slot":"Rune","source":"https://vaal.tools/currency/greater_glacial_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/b1e1bd05834cc508.webp","vaal_image_sha256":"b1e1bd05834cc5086eb37268d68731197e6d540a63f8806fd6a93eef213145fa","vaal_page_sha256":"c31c37ea3d8c2a2163f202458343e84ce47ac0f0ea0ee5ab2d41e4ae5e2550fd"},"socketable:greater-inspiration-rune:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/ManaRecoveryRuneTier2.webp","shared_with":[],"source":"https://poe2db.tw/us/Greater_Inspiration_Rune","version":"1.0.1","width":108},"currency_id":1108,"db_image_sha256":"3e146ad5ab560480432a3f565222f7a3c382178880a0292ad6a39c46724a2ede","db_page_sha256":"8f6293ef9859a691448d484d9359b229ea1b316ab613aae3e6eeb48c79aa5774","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneManaRecoveryGreater","name":"Greater Inspiration Rune","predecessor_sha256":"4fe62eeebd479ba6ece73203ce53425d08886f2915aa56eb531551258a500c87","slot":"Rune","source":"https://vaal.tools/currency/greater_inspiration_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4e68399a9dbb4094.webp","vaal_image_sha256":"4e68399a9dbb4094ce01473ee5ced7937ece1cf83e399811bfbfe84ce7694755","vaal_page_sha256":"5460cd0c7b6e2eb073cabe056e0c034b63473eab713261078046e7476d9eae15"},"socketable:greater-iron-rune:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/EnhanceRuneTier2.webp","shared_with":[],"source":"https://poe2db.tw/us/Greater_Iron_Rune","version":"1.0.1","width":108},"currency_id":1104,"db_image_sha256":"abc883171ee48eb3b5e457202a579b157fa1719af1ab2ee14accd0f88927ea69","db_page_sha256":"0b9fdbeda3b386b04814aaa8346ce913fc2a33edded797e3b13fd2198b0dd54c","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneEnhanceGreater","name":"Greater Iron Rune","predecessor_sha256":"16440f9252491be65cc8cf39920cb61bc42d955265103df554aac335300e5d69","slot":"Rune","source":"https://vaal.tools/currency/greater_iron_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/1c0df947a7148a60.webp","vaal_image_sha256":"1c0df947a7148a604a34a3902a38ed008c540f39f91ca019aec57494474f6f2e","vaal_page_sha256":"453f1869d523478bf1409c7fbfdd8c2e7361ed14570fd215e712d55501046ee8"},"socketable:greater-mind-rune:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/ManaRuneTier2.webp","shared_with":[],"source":"https://poe2db.tw/us/Greater_Mind_Rune","version":"1.0.1","width":108},"currency_id":1106,"db_image_sha256":"4c93df9ea3e1eab2b4549f63bed8846ded128d4c1d1c1df60d04d778a516c3c9","db_page_sha256":"791d088c2278a64bae829b63db51641c60e5460d463dad4e96506648cf6a5328","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneManaGreater","name":"Greater Mind Rune","predecessor_sha256":"b821293abff5cf672e9fda5de2b1c368a0cb63ae210815146ddc5f1a74cb90e3","slot":"Rune","source":"https://vaal.tools/currency/greater_mind_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/e588d00a7c0c478d.webp","vaal_image_sha256":"e588d00a7c0c478d1eb963d884fd3ea226743dde5ec490646ab3a72c420a42a7","vaal_page_sha256":"51c19df463121bfa2813382a07c240aa866b8096c845e9a0867dfecd2328de49"},"socketable:greater-rebirth-rune:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/LifeRecoveryRuneTier2.webp","shared_with":[],"source":"https://poe2db.tw/us/Greater_Rebirth_Rune","version":"1.0.1","width":108},"currency_id":1107,"db_image_sha256":"86bb05c113523b5cbb723d60f44eed4ac0f4ae2627715e88fd5535b851de04ab","db_page_sha256":"9baed57c316af90d09e3cf2b5709de8c9400f12f761e8ced0bc6692dfb8954bc","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneLifeRecoveryGreater","name":"Greater Rebirth Rune","predecessor_sha256":"4c5c858cf4dbf6a9aa8659e9950526813ef6403d1e433486bb5c3c597e01e4a7","slot":"Rune","source":"https://vaal.tools/currency/greater_rebirth_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/344d5faaf6a03001.webp","vaal_image_sha256":"344d5faaf6a030019dfbeab292f4f246e8e6e66d417ce4e68286aa4329f015c3","vaal_page_sha256":"d8649d314fd9bc094c11abc3606f92ec73566526925311d2313f7712379e234b"},"socketable:greater-resolve-rune:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/IntRuneTier3.webp","shared_with":[],"source":"https://poe2db.tw/us/Greater_Resolve_Rune","version":"1.0.1","width":108},"currency_id":1119,"db_image_sha256":"52c2b34be43d77fc942d5a2c4dbc23ca3a72103b749f6d99822813e870fa119f","db_page_sha256":"2ea3d79f1e08bf1336ed7b65cd9eea19534b51e3c1a46bac6ccda863ac89ae11","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneIntelligenceGreater","name":"Greater Resolve Rune","predecessor_sha256":"7afd9cfaed3eb3cceac1bcbcbc35244fc6b2aec5317eee12fd66d46e69c993f1","slot":"Rune","source":"https://vaal.tools/currency/greater_resolve_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/dfc580fd80d99f68.webp","vaal_image_sha256":"dfc580fd80d99f6805c84b26dcaed2109c7a24618099f5c7e28620ce69aa4159","vaal_page_sha256":"d2041eb7966f574fc3a94399c8054c5d7db2d4cb3c1e74d6d8c59f03a34b47ee"},"socketable:greater-robust-rune:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/StrengthRuneTier3.webp","shared_with":[],"source":"https://poe2db.tw/us/Greater_Robust_Rune","version":"1.0.1","width":108},"currency_id":1113,"db_image_sha256":"e12599856072189fcc516a0d8c493e0771c7dede1c93036d0db7b6cf418c0b52","db_page_sha256":"b353d5ba87b508494f7c9185f530a10f26ddc74c228ae03dabc1f8b7ea4a48f5","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneStrengthGreater","name":"Greater Robust Rune","predecessor_sha256":"9c140a31f86371391b19219059551d1c3e8d6850efff63a5b253512bcafbd985","slot":"Rune","source":"https://vaal.tools/currency/greater_robust_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/7116605c3f36cb5f.webp","vaal_image_sha256":"7116605c3f36cb5fac99eb15d00b8bcd3dec6fe9d395527fbaf413ba99d169ae","vaal_page_sha256":"62563bc3a0e4cae5cfcb5fe0ca5f881c5d6c2fdebcba0791b67ebf1bfc3d28d8"},"socketable:greater-rune-of-alacrity:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/LightningRuneSpecial3.webp","shared_with":[],"source":"https://poe2db.tw/us/Greater_Rune_of_Alacrity","version":"1.0.1","width":108},"currency_id":1125,"db_image_sha256":"a99a9c3a8dbdcddca59217485d412e882fa87c99b82697862389d4b84d43ebff","db_page_sha256":"bd65fdfce15d5f2d50f03a5c76315f138ec288d891bd7e8d64d1bbea39a56eaa","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneSpecial3","name":"Greater Rune of Alacrity","predecessor_sha256":"bd3794c5d78fc3df810fe04c124aca0e4c0c25d214cd503b6c424f9278992dd4","slot":"Rune","source":"https://vaal.tools/currency/greater_rune_of_alacrity/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/b9898bf719b7161d.webp","vaal_image_sha256":"b9898bf719b7161d8c9ea100a5a222453394d4095ff20ee0677173f51b71599c","vaal_page_sha256":"8c083853a70a85b65762da8d07eb6fb10c7506350773a2e2cafb3682b6dfddfe"},"socketable:greater-rune-of-leadership:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/LightningRuneSpecial1.webp","shared_with":[],"source":"https://poe2db.tw/us/Greater_Rune_of_Leadership","version":"1.0.1","width":108},"currency_id":1123,"db_image_sha256":"55ae55bebb785b300648acac2ea907321163bc4d7b269fb4216580b039959cdf","db_page_sha256":"c9fa7405f53b661fbcf14cea71f9cdc6e49ac5df5b7d4ca9864bfa5e238695af","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneSpecial1","name":"Greater Rune of Leadership","predecessor_sha256":"a14465839431fd7c4870bf2e31ac6fe53da3aa98c274d905cf3a805d6af628ce","slot":"Rune","source":"https://vaal.tools/currency/greater_rune_of_leadership/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/42e6905ebb74257d.webp","vaal_image_sha256":"42e6905ebb74257d153f29fc98536621272af7930724290c3a0fe9ef7b120a7a","vaal_page_sha256":"f227f91168a2a57316a8e0fbf6d8f4316d133c97e461cb45fd84f72b645fa944"},"socketable:greater-rune-of-nobility:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/LightningRuneSpecial4.webp","shared_with":[],"source":"https://poe2db.tw/us/Greater_Rune_of_Nobility","version":"1.0.1","width":108},"currency_id":1126,"db_image_sha256":"40e51dd1b0b96ac670b1bcf00e773c3dc7d45ff9ef4572df188a63d4308de6b9","db_page_sha256":"c702902dd46b2f228f602052cfc587bff1136ac985d147e3d33e724eceb8f836","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneSpecial4","name":"Greater Rune of Nobility","predecessor_sha256":"d43daf2a7c296682c4d34b9afedaaba5778e07021a99a1017177ccd6fa23d709","slot":"Rune","source":"https://vaal.tools/currency/greater_rune_of_nobility/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/629b8c7cec46ac89.webp","vaal_image_sha256":"629b8c7cec46ac899ebcbdee77a4af1c503c974499768119f89adbe534a594d4","vaal_page_sha256":"ad4c7e8fd0312e4dfda89fd1a532415d6ad45ea737981d34988498738aa42636"},"socketable:greater-rune-of-tithing:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/LightningRuneSpecial2.webp","shared_with":[],"source":"https://poe2db.tw/us/Greater_Rune_of_Tithing","version":"1.0.1","width":108},"currency_id":1124,"db_image_sha256":"811b6c29b7b0e9404cdc8e7fb784bacb69ff4e8be5528130bebcc035bf9bbdd6","db_page_sha256":"32c1fe769e88bacc5af9e149da500e1759a599847cb3bc9007d1217d1530c7d9","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneSpecial2","name":"Greater Rune of Tithing","predecessor_sha256":"b1cd6e83494d68cf64b0324e837e6df93c0ce8fd65921522dc998924b46433e4","slot":"Rune","source":"https://vaal.tools/currency/greater_rune_of_tithing/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/6ed92a459ed68dea.webp","vaal_image_sha256":"6ed92a459ed68dea9596773c316093df9e6de67e0226bab891873912d574d2e8","vaal_page_sha256":"c049d320429841516a25b5d1de3da960fbcbc0317be4dc68d2a0c72851deb42c"},"socketable:greater-stone-rune:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/StunRuneTier2.webp","shared_with":[],"source":"https://poe2db.tw/us/Greater_Stone_Rune","version":"1.0.1","width":108},"currency_id":1109,"db_image_sha256":"36109ac2a0afc61a9d532b63b040df5b5cf24dab330325e41479e09039e0dc60","db_page_sha256":"8402521aab2572af4e89f26d0b138399473ec2d4bede0a3ae3afa0935a33316c","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneStunGreater","name":"Greater Stone Rune","predecessor_sha256":"1c2405eb66461a0f18a0535b7342e8109390bccfcd88c410f74a0c047a756220","slot":"Rune","source":"https://vaal.tools/currency/greater_stone_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/9756f3ccb5d76b25.webp","vaal_image_sha256":"9756f3ccb5d76b253d78f620189d00b9130e8d08197b3ea5e998d75e6ef35c7e","vaal_page_sha256":"23dd6c01dbfc78011ac181ade1c76796d4dcafc2fb91519d0c17bafa863fca8a"},"socketable:greater-storm-rune:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/LightningRuneTier2.webp","shared_with":[],"source":"https://poe2db.tw/us/Greater_Storm_Rune","version":"1.0.1","width":108},"currency_id":1103,"db_image_sha256":"0fbe242d66d9052c2dc0e766d774116f17ccd9b3c803ee8440761032fa45a1ad","db_page_sha256":"0aaa26710b7502ffe27b9c31d66c6bf8cf9383489f461a5b5473bc7c5db6015f","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneLightningGreater","name":"Greater Storm Rune","predecessor_sha256":"bda37906ae20f20170633f09e06c3024cd3fd19170cc457786f7c1fcd887600a","slot":"Rune","source":"https://vaal.tools/currency/greater_storm_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/24aaf5983fdc8fbf.webp","vaal_image_sha256":"24aaf5983fdc8fbf78651f2dd6f32a14d0ad2f3271cd6f5cd8760e63d080ece9","vaal_page_sha256":"ea4e20afec8bc9343f8af32a612a43ebf21e56094dc56b88e5b4c6dc97aecd5c"},"socketable:greater-tempered-rune:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PhyDmgRuneTier3.webp","shared_with":[],"source":"https://poe2db.tw/us/Greater_Tempered_Rune","version":"1.0.1","width":108},"currency_id":1122,"db_image_sha256":"7d9ce568a7fffbe9f3d86c84083cb1d9d44bbdb55cde91a5a64bba13eab5bdd4","db_page_sha256":"71ba10117c094e9dfe65763f9b87d6d59e424955e288ef58e859849c1f44fd1a","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RunePhysicalGreater","name":"Greater Tempered Rune","predecessor_sha256":"9e0314469af3f2ebe1f2640c640ca02f6d959ed042fdc2879ab01fd14f6340a6","slot":"Rune","source":"https://vaal.tools/currency/greater_tempered_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/acaa43c64f99c1de.webp","vaal_image_sha256":"acaa43c64f99c1dee9950daf685b2dd0284fb050d7f7c2ea8478eff6ee51e057","vaal_page_sha256":"6099efc10c3f151f562b63b24e1c2e4b7ba1e97e8e26cd1304dfd77172cfb99d"},"socketable:greater-ward-rune:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/AddedWardGreater.webp","shared_with":[],"source":"https://poe2db.tw/us/Greater_Ward_Rune","version":"1.0.1","width":108},"currency_id":1390,"db_image_sha256":"f418bd6a9aa32bcbde7c194cea7d9a891b0314cfdbdad5189ec41abd4808f53c","db_page_sha256":"3b0099b92bb0680c600f97dd02df61e1ae61c2ac5c1d02df5fa4994da12f8488","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWard1Greater","name":"Greater Ward Rune","predecessor_sha256":"3f38461e18a4ca18657c5f30697a00deb8a7f9fb7bb4dfad23774233a0518383","slot":"Rune","source":"https://vaal.tools/currency/greater_ward_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/f0e1eb19825c8c87.webp","vaal_image_sha256":"f0e1eb19825c8c87a1970904259e5d01629f731e0ede0553b949346488a3a84d","vaal_page_sha256":"d3af72158175ddb6bdfb5c0156765f8b41cf59faa78e1e723d4eb4a5d1549b42"},"socketable:rune-of-accumulation:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EarlyMythicRune6.webp","shared_with":[],"source":"https://poe2db.tw/us/Rune_of_Accumulation","version":"1.0.1","width":108},"currency_id":1431,"db_image_sha256":"891f1166fb760d729505ca1aeb759473a5b6cb4664126623c2d86dc9c306e6c6","db_page_sha256":"a5f00e7aaffaaa02fb7f15052adf131b0306df7bc8e890e99815e58c16bfb35e","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOfTheAncients19","name":"Rune of Accumulation","predecessor_sha256":"879e039961e6c58e77e534ab9fbf5b452356fda58c60fe812edc4190defb4a07","slot":"Rune","source":"https://vaal.tools/currency/rune_of_accumulation/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/f21c1fc9015a0127.webp","vaal_image_sha256":"f21c1fc9015a01278071317852367ed9c5de811d33b072e227e6c5f290d46838","vaal_page_sha256":"f7659bca2b584ca508a3897e3975f0f88c97b370474f4726d2bfe33c7b67cb20"},"socketable:rune-of-confrontation:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EarlyMythicRune13.webp","shared_with":[],"source":"https://poe2db.tw/us/Rune_of_Confrontation","version":"1.0.1","width":108},"currency_id":1438,"db_image_sha256":"4a7875ec53753520a542577eb5f3df7df7134bafc46d02a9b45c613212014730","db_page_sha256":"22b7c01ae75a9093b4afd40660b67e5c09af638ccf38dea801e4b813d25a6ef2","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOfTheAncients26","name":"Rune of Confrontation","predecessor_sha256":"83f0b6e16387024c8ce324102b4c229440dc18794f91ca3530d0075368015b73","slot":"Rune","source":"https://vaal.tools/currency/rune_of_confrontation/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/cccb5926d5c1b889.webp","vaal_image_sha256":"cccb5926d5c1b889f9b935c3b7ebab88f070d6511b1077ec143ee80db2360476","vaal_page_sha256":"2bf4133e19a74369a88f14132ec2c02fd63234ab1dbabf9737aa0cee62c55c31"},"socketable:rune-of-consistency:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EarlyMythicRune10.webp","shared_with":[],"source":"https://poe2db.tw/us/Rune_of_Consistency","version":"1.0.1","width":108},"currency_id":1435,"db_image_sha256":"81089db9d6bac1237badce9d53978346559e9ae77b0f132411997013c62e953f","db_page_sha256":"7e0bcdd8ef67d07dae0d4b0069c0254d468ad03960f32ceb4346744ff5679bc3","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOfTheAncients23","name":"Rune of Consistency","predecessor_sha256":"32e8aeb4a11724ec92786fd56668b72eb7b60bda673bffe15c1585fa0f919bdc","slot":"Rune","source":"https://vaal.tools/currency/rune_of_consistency/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/5aa089c0c849d1bf.webp","vaal_image_sha256":"5aa089c0c849d1bf40203b847f2f6f9da0bf4382b329a21b38225edd958391d9","vaal_page_sha256":"0877ff592fb527f874230278908c5142fff93f2f3655dec21c6b61e70cde8d30"},"socketable:rune-of-culmination:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EarlyMythicRune4.webp","shared_with":[],"source":"https://poe2db.tw/us/Rune_of_Culmination","version":"1.0.1","width":108},"currency_id":1429,"db_image_sha256":"e4ad3397e6a5fb6e6e9d47cfa674838dedc5d668d93871470b85809e98a4e947","db_page_sha256":"a94d4bc4bc71c425d453d890e4382923e7b90f48b1424a743695068b1cb9f1b5","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOfTheAncients17","name":"Rune of Culmination","predecessor_sha256":"d0d029c4af7a037d0114cac43dfd2fcf2fe658dfaea04b895bb6cf2ce63f2b88","slot":"Rune","source":"https://vaal.tools/currency/rune_of_culmination/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/f8ec6dd026e96f2d.webp","vaal_image_sha256":"f8ec6dd026e96f2dffe916a236fd619bf590606a96ce14eef35e0f29ac0d772a","vaal_page_sha256":"e4cce00eb7bbed44950f171bdf97ac02eac3f9c54c881fafd29a4a56786c0165"},"socketable:rune-of-foundations:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EarlyMythicRune7.webp","shared_with":[],"source":"https://poe2db.tw/us/Rune_of_Foundations","version":"1.0.1","width":108},"currency_id":1432,"db_image_sha256":"2122e17f96d9b786662b450e1262b7ef8bcd13d2d3b289da5bf02eebb6138942","db_page_sha256":"65b7bbf7a198a3202c18d2890d79828916c8c0c8777d9d9a3e2f212ae757bab7","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOfTheAncients20","name":"Rune of Foundations","predecessor_sha256":"7c275e1e223e6b90015d214f80e8b60bbf3b6ac2461e5328513f41c6f4eb6c9d","slot":"Rune","source":"https://vaal.tools/currency/rune_of_foundations/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/709d3062b4c18b4a.webp","vaal_image_sha256":"709d3062b4c18b4a5e0dc45fa9cec6e61f026a0de80c3c4357d2dc7547c4868a","vaal_page_sha256":"5092d790fcc4fb0a785a42ff4ef85486ff21ae3936fc93857a59d846dbc0ae17"}});
    Object.assign(CURRENT_SOCKETABLE_101_ART,{"socketable:citaqualotl-s-soul-core-of-foulness:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/NewSoulCoreChaos2.webp","shared_with":[],"source":"https://poe2db.tw/us/Citaqualotls_Soul_Core_of_Foulness","version":"1.0.1","width":108},"currency_id":1175,"db_image_sha256":"97400256ae72db9e03227b4b725f1fa2f68f0a46960c9b28bbf07904683acfeb","db_page_sha256":"4136a88c3142c0c5b031e2d77a2422e8acd0311367ec4d3527ae61b9c407f834","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/SoulCoreSpecial14","name":"Citaqualotl's Soul Core of Foulness","predecessor_sha256":"d2608454e6349cd3a27a5d4131491616accee5bad2056cbf3ab901ebdf535909","slot":"Soul Core","source":"https://vaal.tools/currency/citaqualotl_s_soul_core_of_foulness/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/f66f498588dcad4f.webp","vaal_image_sha256":"f66f498588dcad4f69aa818814f0432380918807de0d09bbc737be05e7372721","vaal_page_sha256":"c45f553729bc53a9c61e5fcc3675c5a2d04459a586a4ac26be65e643094d873e"},"socketable:citaqualotl-s-thesis:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/PerfectSoulCores/SoulCoreSacrifice.webp","shared_with":[],"source":"https://poe2db.tw/us/Citaqualotls_Thesis","version":"1.0.1","width":108},"currency_id":10000803,"db_image_sha256":"a380f39be9d2a2ba4a46f8328dfc885f5cef242c92b607ad2356c8adf04ff121","db_page_sha256":"5def5f7a9b3b5394bd417da86a33a0512f39dc2bfed573996067f94b5aaa35bf","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/ThesisOfSacrifice","name":"Citaqualotl's Thesis","predecessor_sha256":"7ec6ac12724c5c6bce9bbd0ea1559324fa08cf7dcdc24c7700ed541949e886bc","slot":"Soul Core","source":"https://vaal.tools/currency/citaqualotl_s_thesis/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/0baac1d860126b84.webp","vaal_image_sha256":"0baac1d860126b8425d15f04c6e7e44e11c1f4c29fa82297ef1bf3eeac1d53f8","vaal_page_sha256":"a5116b1a72e33b8903518a78cdaf7503154df19087c71e9e407a59acf719ba9d"},"socketable:guatelitzi-s-soul-core-of-endurance:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/NewSoulCoreEnduranceCharge.webp","shared_with":[],"source":"https://poe2db.tw/us/Guatelitzis_Soul_Core_of_Endurance","version":"1.0.1","width":108},"currency_id":1170,"db_image_sha256":"07c8a5edd738278aa42f4c9e0d5b9c7ec106dfce7fa4221d204eec592da02436","db_page_sha256":"c980de8bed8a17f08665d07689707bcd52c9f3a65d812b4f3574c685b4232c14","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/SoulCoreSpecial9","name":"Guatelitzi's Soul Core of Endurance","predecessor_sha256":"800ce7db287aff08a58a1006859b0334257e242b222585400878c68a2874550c","slot":"Soul Core","source":"https://vaal.tools/currency/guatelitzi_s_soul_core_of_endurance/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/217d706caa49d742.webp","vaal_image_sha256":"217d706caa49d7424a73f81484d0e4b73be1d8ffa2028d1af5c5442710d6a8d6","vaal_page_sha256":"0f8562ef0f5cd4c2dc001fdb49b7c14ccb573587f1ae22400c41ebad1c434d7c"},"socketable:guatelitzi-s-thesis:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/PerfectSoulCores/SoulCoreBlood.webp","shared_with":[],"source":"https://poe2db.tw/us/Guatelitzis_Thesis","version":"1.0.1","width":108},"currency_id":10000802,"db_image_sha256":"9ef5a491d7bfb6394763f935598dc4700562c9b80c41712a6728d814a289105e","db_page_sha256":"47e763a0d9b2fe7807260780cb04052014f79433520164c3dbbdbbb5252fbf57","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/ThesisOfBlood","name":"Guatelitzi's Thesis","predecessor_sha256":"5377f3bf804bd11c9d3f0a2db696612e4af39e2bfac385d812bdd157cd3d30e6","slot":"Soul Core","source":"https://vaal.tools/currency/guatelitzi_s_thesis/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/3f4d9387ae1e3279.webp","vaal_image_sha256":"3f4d9387ae1e32790d976c65420ff06ebfe6750d2561b77173023d477f9c20a7","vaal_page_sha256":"877d36b2fb37b1f251eaffa648d80fad65fde34d08e282d6505d4bc937aebee9"},"socketable:hayoxi-s-soul-core-of-heatproofing:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/NewSoulCoreIce.webp","shared_with":[],"source":"https://poe2db.tw/us/Hayoxis_Soul_Core_of_Heatproofing","version":"1.0.1","width":108},"currency_id":1162,"db_image_sha256":"0af4a434ea3c2f56752e6e2bcb95d2779974cfaebcf22ffb60a368c5af1a27de","db_page_sha256":"acd84fe8eb76c51d3821e110922af917d83ca8294da097232d8ae3600ca082ba","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/SoulCoreSpecial1","name":"Hayoxi's Soul Core of Heatproofing","predecessor_sha256":"f9aa5db775d16e680380af0e6dd78c2d00a65c8b085311419bb60a64144ff049","slot":"Soul Core","source":"https://vaal.tools/currency/hayoxi_s_soul_core_of_heatproofing/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/a5a542e01b1e934b.webp","vaal_image_sha256":"a5a542e01b1e934b423472c07f7c5d0084b35b2ff5c82fd79547c764ecb3851e","vaal_page_sha256":"714f8f7153526589b54c5b448cc146cebcfab67a0c38ffff571531261bf5ceb6"},"socketable:jiquani-s-thesis:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/PerfectSoulCores/SoulCoreSoul.webp","shared_with":[],"source":"https://poe2db.tw/us/Jiquanis_Thesis","version":"1.0.1","width":108},"currency_id":10000804,"db_image_sha256":"0775cf73275f4c7d403906d68fef8571f5a7bcb335deab249d691a88e2284d5c","db_page_sha256":"8af54986365324022aad562d961d545c5c04054afbb14aabad40501c6559e048","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/ThesisOfSouls","name":"Jiquani's Thesis","predecessor_sha256":"8c539c2b617d1746fbcc15422961b185f891b7ec122d7dbc50de7f7bfc2505ba","slot":"Soul Core","source":"https://vaal.tools/currency/jiquani_s_thesis/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/513221f4531d17c3.webp","vaal_image_sha256":"513221f4531d17c3489791b7b4bf07bcf619967e0f2d629255be27f7ab12fc90","vaal_page_sha256":"dcad31f3243497f35fc96d39e6256f276b9984aa1356dea73429612269864a29"},"socketable:opiloti-s-soul-core-of-assault:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/NewSoulCoreFrenzyCharge.webp","shared_with":[],"source":"https://poe2db.tw/us/Opilotis_Soul_Core_of_Assault","version":"1.0.1","width":108},"currency_id":1169,"db_image_sha256":"322a48608ab222b40f1c567f4c66b0fa0e42101986d17ec8c3738ab404c4df09","db_page_sha256":"625595813a309f414d9eef354872e42899b6ee600fef68964c6a77bd2d1fce57","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/SoulCoreSpecial8","name":"Opiloti's Soul Core of Assault","predecessor_sha256":"648c559e88462a533a58e115c56d422ece5d3827023ed5b4744832407c2763a4","slot":"Soul Core","source":"https://vaal.tools/currency/opiloti_s_soul_core_of_assault/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/80346f32e3d1bf9d.webp","vaal_image_sha256":"80346f32e3d1bf9d31d36128e4b7416b35e806631e718369e29b16922be86b53","vaal_page_sha256":"78e304569eca695831c3445df9494c4e2e41dfb6c1f8fb7e86d70316c370684d"},"socketable:quipolatl-s-soul-core-of-flow:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/NewSoulCoreTimeCooldown.webp","shared_with":[],"source":"https://poe2db.tw/us/Quipolatls_Soul_Core_of_Flow","version":"1.0.1","width":108},"currency_id":1166,"db_image_sha256":"caa6e5e66d1e056eb4ab3c420bc01abb200c73b1d7a73800d61d41a651fa4f31","db_page_sha256":"4f12ec6b54d531ec6fb4c10c98890894b79c95f684a66214a49619bde8306ef3","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/SoulCoreSpecial5","name":"Quipolatl's Soul Core of Flow","predecessor_sha256":"d6d74349f79270afb48c0f7e31c914821497f3c566d93f34f895847c93c7775a","slot":"Soul Core","source":"https://vaal.tools/currency/quipolatl_s_soul_core_of_flow/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/1a0f7577d7d55a2d.webp","vaal_image_sha256":"1a0f7577d7d55a2dfda27b7e8cf67200f29a3ba4eaf4c84e6407bd5c4d99e054","vaal_page_sha256":"341e165a913523424fe8e5d068b6edd9280688216203050ce6f200ec4b72055f"},"socketable:quipolatl-s-thesis:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/PerfectSoulCores/SoulCoreScience.webp","shared_with":[],"source":"https://poe2db.tw/us/Quipolatls_Thesis","version":"1.0.1","width":108},"currency_id":10000805,"db_image_sha256":"f957c6fe4fa14933890abb0ef6e4b2c970cd1e74675f14c2e203f2befba71a55","db_page_sha256":"071d37558b80ed858179e47b46ba31291618662d9016cf7eba6e99759d4fc0c6","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/ThesisOfExperiments","name":"Quipolatl's Thesis","predecessor_sha256":"25b19168e0e461f3d05591019bbc788707b9e95d34a97f27419c410e6abcf45b","slot":"Soul Core","source":"https://vaal.tools/currency/quipolatl_s_thesis/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/253844ab092b6906.webp","vaal_image_sha256":"253844ab092b690602ba5b158ccc0ba73927d36770762981174e4a630b465d23","vaal_page_sha256":"eb4cdd1f6a1ed6ab04aed10f8b97846945c50b4c597700359363ff347033869b"},"socketable:soul-core-of-azcapa:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/GreaterSoulCoreWealthRarity.webp","shared_with":[],"source":"https://poe2db.tw/us/Soul_Core_of_Azcapa","version":"1.0.1","width":108},"currency_id":1158,"db_image_sha256":"91adfaaf3c3d9c1c8eb82ee6c0b797eaf33d5630f1c9dff8aa71153c833006d0","db_page_sha256":"f292bfc936861f47e3920aecf0c3b8bccf84755f2cb36d0870b9a7ba6982bd83","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/SoulCoreLight","name":"Soul Core of Azcapa","predecessor_sha256":"a25b63916c138a48eb52b9b44f92f432d2bd9086aa4677134b1d709ad386de9b","slot":"Soul Core","source":"https://vaal.tools/currency/soul_core_of_azcapa/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/1c112879a9b333a7.webp","vaal_image_sha256":"1c112879a9b333a7315838ddc10de709af71ee7e83d46ca9d81239743f487e59","vaal_page_sha256":"b49ddc2967ebdc8d917b174164e5f1d91333e54b158687d7dfb73738d3f6ceed"},"socketable:tacati-s-soul-core-of-affliction:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/NewSoulCoreChaos1.webp","shared_with":[],"source":"https://poe2db.tw/us/Tacatis_Soul_Core_of_Affliction","version":"1.0.1","width":108},"currency_id":1173,"db_image_sha256":"bc17adb3217b20459e1b9177958b3f5eeeecd7a050f908ba8bec59545e08c2c0","db_page_sha256":"4f527a55af8ce4d4e093702dfd199d02a0e02f45908f312ef6ea46b8e75dcc03","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/SoulCoreSpecial12","name":"Tacati's Soul Core of Affliction","predecessor_sha256":"6f23ec5c11e416f916f2e1401f097f6273813165cf2f319f9158de7bc43c522b","slot":"Soul Core","source":"https://vaal.tools/currency/tacati_s_soul_core_of_affliction/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/0551b47b093fe445.webp","vaal_image_sha256":"0551b47b093fe4455c59d43a518c062d5894ed49347074257056c449be26a1e6","vaal_page_sha256":"1ffa5688e7580d6a9de842b1b20e42e713abe0522ddac1a35e32a7603a68454e"},"socketable:topotante-s-soul-core-of-dampening:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/NewSoulCoreFire.webp","shared_with":[],"source":"https://poe2db.tw/us/Topotantes_Soul_Core_of_Dampening","version":"1.0.1","width":108},"currency_id":1164,"db_image_sha256":"9767175bd05b458d635bab5d5cda4644d18311f5a85fefdfd056817bd31e1868","db_page_sha256":"55d0f8df35591a000c349665aeaff451d5972184dd4d90834ac67a7fcb178ff3","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/SoulCoreSpecial3","name":"Topotante's Soul Core of Dampening","predecessor_sha256":"62c7d45a4af1f817ed0fc4e3cfe8a1dccae093d89f18227c18842df22ac18911","slot":"Soul Core","source":"https://vaal.tools/currency/topotante_s_soul_core_of_dampening/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/c3b5f10b65ed06c9.webp","vaal_image_sha256":"c3b5f10b65ed06c9a4bac035a7f8af430ac8074c8956c72ae1b79d463276f449","vaal_page_sha256":"208ab1157d18e1f856a528b65342d48aeba63cc8ad1aed443fe6ffa725cefb78"},"socketable:tzamoto-s-soul-core-of-ferocity:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/NewSoulCoreRage.webp","shared_with":[],"source":"https://poe2db.tw/us/Tzamotos_Soul_Core_of_Ferocity","version":"1.0.1","width":108},"currency_id":1167,"db_image_sha256":"8a59f6b0f425c75b51d25fec18df6094d2c635fa5f91c911b48c861bee0dd5c6","db_page_sha256":"0519b3b02de22d0fa8a447fdd4aae892357b72286566cbdb27639b0142a492c5","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/SoulCoreSpecial6","name":"Tzamoto's Soul Core of Ferocity","predecessor_sha256":"aa01c4050e50b308a7aa3341b5557439c6381ff7c9eeb9d990425f4346ffd03d","slot":"Soul Core","source":"https://vaal.tools/currency/tzamoto_s_soul_core_of_ferocity/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/0dd26c798c88f8ec.webp","vaal_image_sha256":"0dd26c798c88f8ecd7b94ec8a0fff86e8093645df390e2db81af508099890e72","vaal_page_sha256":"2b9266bea75e035f895418ff929419d97040686447313875bae6bddf521a2824"},"socketable:xipocado-s-soul-core-of-dominion:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/NewSoulCoreMinion.webp","shared_with":[],"source":"https://poe2db.tw/us/Xipocados_Soul_Core_of_Dominion","version":"1.0.1","width":108},"currency_id":1176,"db_image_sha256":"ef1d07fe481e165cc391061ed6be6296742a5cb8913a275ca3487306b007066c","db_page_sha256":"acdb846bc1d0317bfcc22aca95c184c46af80fedc0860e85f7bab4f51402b111","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/SoulCoreSpecial15","name":"Xipocado's Soul Core of Dominion","predecessor_sha256":"d01fea8ccd34c5c2736bafcb2f24bf26b5ced7ede55c21c57d58b21817d3790e","slot":"Soul Core","source":"https://vaal.tools/currency/xipocado_s_soul_core_of_dominion/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/65966c07d043c587.webp","vaal_image_sha256":"65966c07d043c587a919afc13b3ae447bd4382cad2add16bf695c59483c981fe","vaal_page_sha256":"474d9d2e4a46fc23667d200c1c0c4a98555a2a37861b2e51808ee3ade03301c4"},"socketable:xopec-s-soul-core-of-power:regular":{"art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/NewSoulCorePowerCharge.webp","shared_with":[],"source":"https://poe2db.tw/us/Xopecs_Soul_Core_of_Power","version":"1.0.1","width":108},"currency_id":1171,"db_image_sha256":"d19e536db4059d63bd86a6929aba9819ed49f86281c9226530d32e5bcc8b47c0","db_page_sha256":"07e75488abee5949a5c5eea9ef718158727e0c60e353af6237bf1e4ae27569fb","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/SoulCoreSpecial10","name":"Xopec's Soul Core of Power","predecessor_sha256":"64d946310e298b7faa827187570fca976620023627fe30e1d56893d9d7f5ce97","slot":"Soul Core","source":"https://vaal.tools/currency/xopec_s_soul_core_of_power/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/cbc291c84a7e373a.webp","vaal_image_sha256":"cbc291c84a7e373ae1f1c72c4b3c3b7c1939f147ff53597b9e08e900426c2585","vaal_page_sha256":"f2b947669f9f26d874406cae12bd3384b78f1fac581fba3fd8d9c22cd21e79fb"}});
    Object.assign(CURRENT_SOCKETABLE_101_ART,{"socketable:ancient-rune-of-animosity:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune11.webp","source":"https://poe2db.tw/us/Ancient_Rune_of_Animosity","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1423,"db_image_sha256":"cf2cb6c57320a1fdfbfb019a48254868ef230ad3d3ace66b3f5e94c5277f1b30","db_page_sha256":"cb3dae5e2aef15a78a6883c3e369bbf8e10746c57f6db3ce3133fb4c731e8ea5","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOfTheAncients11","name":"Ancient Rune of Animosity","predecessor_sha256":"3f441840aeb8f988e0f58b81223a4277a54ba880948f7dd4408bf9a96e0a5f9f","slot":"Rune","source":"https://vaal.tools/currency/ancient_rune_of_animosity/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4b78ea6392be7b44.webp","vaal_image_sha256":"4b78ea6392be7b44810d1652e4df20fcb09501f557363a1682f820699f4ed669","vaal_page_sha256":"5be2b2231fa76ca34ca1747f8004e871bb56e193a0024c0c499957fa7c3c6ca0"},"socketable:ancient-rune-of-control:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune6.webp","source":"https://poe2db.tw/us/Ancient_Rune_of_Control","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1418,"db_image_sha256":"6dd5a1eddc2779b3a01b81fe890743633bbd60a33e8fc55adce68763998f214d","db_page_sha256":"ee4ad20c815bdbf792bc5fe8017df353eac73acfb679aac9249e0a89f3250746","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOfTheAncients6","name":"Ancient Rune of Control","predecessor_sha256":"a2262e6e99d36788a07217bd579f85bb61ab3bb1600121a05264dabe87ef7cfb","slot":"Rune","source":"https://vaal.tools/currency/ancient_rune_of_control/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4b464b2dbf77199d.webp","vaal_image_sha256":"4b464b2dbf77199d07ffb881801a3b058f0517a5d5a491bcd9ede7950e893830","vaal_page_sha256":"f407c99ac38c7d19136318674efca30e62a2b766d39d279bd302e4dd3808256e"},"socketable:ancient-rune-of-decay:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune8.webp","source":"https://poe2db.tw/us/Ancient_Rune_of_Decay","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1420,"db_image_sha256":"8ece87f1f0447755d5b012b36c9065d764926084ecf7d0d48155d697fe011579","db_page_sha256":"2c3a30d2436ef499ecf839163e1a37235bd6c459c30efa559cbfcc251bbe911b","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOfTheAncients8","name":"Ancient Rune of Decay","predecessor_sha256":"9a64e310c02435d66295c0e45fd335986512bac1a916c3b98526c4b49bbaffc7","slot":"Rune","source":"https://vaal.tools/currency/ancient_rune_of_decay/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4cda054c5a4c25b7.webp","vaal_image_sha256":"4cda054c5a4c25b7dbda4d3184ef6e5ba3e876e865c8af1f3864566bd29634d3","vaal_page_sha256":"dd422260c752e565f35a806716ec5b081a16fb110e95ff935f3937d8e0f18748"},"socketable:ancient-rune-of-detonation:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune12.webp","source":"https://poe2db.tw/us/Ancient_Rune_of_Detonation","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1424,"db_image_sha256":"714c652f3302df16d95aa7c1888cf114902a2d47f059f95b0f42b2f8948f2852","db_page_sha256":"164fca38196800740210f62529952e8f2367509a53a83ed1ebc7d11b2d855d2e","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOfTheAncients12","name":"Ancient Rune of Detonation","predecessor_sha256":"5afa453ffe73bab66f912143408f7a796f3d8de1d1b3fd5845aa2447bb929990","slot":"Rune","source":"https://vaal.tools/currency/ancient_rune_of_detonation/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/59771637a348885b.webp","vaal_image_sha256":"59771637a348885bcef146c11cb5cc38fedfc029ed978f1c3e0c6521f70abd3b","vaal_page_sha256":"872573249a3b46630a9331a707abe4d4ce5eca56c2185de31a375c90b38e6c95"},"socketable:ancient-rune-of-discovery:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune7.webp","source":"https://poe2db.tw/us/Ancient_Rune_of_Discovery","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1419,"db_image_sha256":"acb48b293924c1a8d2cb39bb765af6c4343d2b7ad47e42afe03ae5b1eeee8aed","db_page_sha256":"2dbb08235a77853440a45ca2c1a1c22ab9736f111debbd5ac5298485924e1a10","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOfTheAncients7","name":"Ancient Rune of Discovery","predecessor_sha256":"51da49ddba59d0905335987dc474ffe64d891eb19dc5981c8bfa8d2183a99f16","slot":"Rune","source":"https://vaal.tools/currency/ancient_rune_of_discovery/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/e48b26d8cda24f25.webp","vaal_image_sha256":"e48b26d8cda24f251959fcdd1e1e21a0026410ebe2a53a45bf950b6b87f32de9","vaal_page_sha256":"6c921efbe5d9e90983798bbe3db0711c496374e3103ad2ec06479ac1b5f40920"},"socketable:ancient-rune-of-prowess:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune5.webp","source":"https://poe2db.tw/us/Ancient_Rune_of_Prowess","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1417,"db_image_sha256":"4a42275cf55f0da9b6e4e194f038344693acdc73f9e5913f5dfabae6bd4931c3","db_page_sha256":"12e5fa764f97f92f156742abcdef9ace041573326edd020010b24e13d6d0d0fd","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOfTheAncients5","name":"Ancient Rune of Prowess","predecessor_sha256":"2df9fdcf9b05252521c2d7a8548b59e3eca0e219ba74e3275fad359c75fe3100","slot":"Rune","source":"https://vaal.tools/currency/ancient_rune_of_prowess/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/844f5e481784a801.webp","vaal_image_sha256":"844f5e481784a801b649eb06799c616a61ab46a456743d4688e5c9dc791acaaf","vaal_page_sha256":"550efb6f32936c6f8644bd664308e2cba6a4bbb089448f4568d048a6ef7bb2de"},"socketable:ancient-rune-of-retaliation:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune13.webp","source":"https://poe2db.tw/us/Ancient_Rune_of_Retaliation","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1425,"db_image_sha256":"bc4e17f329c77a3881a1692c72d4bd1ad020b056ac246cc0869e486dfc3be82b","db_page_sha256":"024daf0ef4ba495f693227589b951e02f0a2835a1a2a9d404bf90d70c4a4116b","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOfTheAncients13","name":"Ancient Rune of Retaliation","predecessor_sha256":"7a24216492246c7f04e48fee8330b4f6bb6d771376b587b2f95ddddf94bf52e2","slot":"Rune","source":"https://vaal.tools/currency/ancient_rune_of_retaliation/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/ee1f622f0ff602eb.webp","vaal_image_sha256":"ee1f622f0ff602eb4a6a60beb4608060958c310418894986887be1becaa3ac28","vaal_page_sha256":"c9436829eba9da5c9c7ea05438adf56166a1ee21cc5d371a0276e22eafb326b1"},"socketable:ancient-rune-of-shattering:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune4.webp","source":"https://poe2db.tw/us/Ancient_Rune_of_Shattering","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1416,"db_image_sha256":"d24007a93e92aec2968761e4805364073875a130ec17d1f6d32a9d4f6f355873","db_page_sha256":"39f1de2c6a994542db67c6a5d6072399231085b3469f2c312f02348584b619f0","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOfTheAncients4","name":"Ancient Rune of Shattering","predecessor_sha256":"7a51b7623c70de75f769ca4b3e1cefd6ad064a0cd2de8210fc24e889edbcd670","slot":"Rune","source":"https://vaal.tools/currency/ancient_rune_of_shattering/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/2a9050692063c851.webp","vaal_image_sha256":"2a9050692063c851b28da4be8b71291c82cdb136c4adaaf7f6b3b61d09483976","vaal_page_sha256":"4e86a8f5a6f75c0e19f3ca9b66922f57ce3223db3f00a59c2adf7ccfa660b965"},"socketable:ancient-rune-of-the-horde:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune10.webp","source":"https://poe2db.tw/us/Ancient_Rune_of_the_Horde","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1422,"db_image_sha256":"b7ca6e5df68832ff26889ab7c93cf1b1eed570657450a77fe61c14291b6dedb5","db_page_sha256":"c1456ecc4eed5d56326268edc58c9100c2e7338ba8a7483805874b49b94ae7dc","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOfTheAncients10","name":"Ancient Rune of the Horde","predecessor_sha256":"36b13bc484a771627a21c09e0848e46b3fe1b4674d1e6943b6366158f6147103","slot":"Rune","source":"https://vaal.tools/currency/ancient_rune_of_the_horde/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/63c743816a5afece.webp","vaal_image_sha256":"63c743816a5afece59bcb89c82dac77db02ea380b07911ac2e1e83d7216ac7bb","vaal_page_sha256":"8b8d6b97bfac559c71b722d5ec8d49ad2cf4acfec77b6c37c7c15d258d318fe3"},"socketable:ancient-rune-of-witchcraft:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune9.webp","source":"https://poe2db.tw/us/Ancient_Rune_of_Witchcraft","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1421,"db_image_sha256":"840a924c0d0f164a4fbe4f6a47dcf012595aa3d3b8c9c3a8f2e4d0decef96185","db_page_sha256":"bfa2fddaa58bb9f3b5d2f53b2363f791480b71e8c3d8d67b4cbcf1bd4a172385","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOfTheAncients9","name":"Ancient Rune of Witchcraft","predecessor_sha256":"a07f72a637fca82b6382aac0a6bd199c700d2b70657b6ba950521e60d61ac7b8","slot":"Rune","source":"https://vaal.tools/currency/ancient_rune_of_witchcraft/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/fbe29b3fad360bbd.webp","vaal_image_sha256":"fbe29b3fad360bbd838d3fb33413fee624daa9782560a952c5f3dfb24bdd686c","vaal_page_sha256":"a4da51317d7625e23ab4bad149948adb7c0f483c0523ac9773e2f25b2c3c2795"},"socketable:betrayal-of-aldur:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/ElementalConversionRuneChaos.webp","source":"https://poe2db.tw/us/Betrayal_of_Aldur","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1446,"db_image_sha256":"f7894bf1251f61d42495992b922417907fba8022577d978f75feb2a298a7b9bd","db_page_sha256":"b390597815d51646e5d70fe3dd8786313659590d976a3dcc34f2c9423923729e","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneConvertChaos","name":"Betrayal of Aldur","predecessor_sha256":"6b5a1133892d4bcb601e8165091799e9c25dbb0b145d9d3759a60ae151a98ce8","slot":"Rune","source":"https://vaal.tools/currency/betrayal_of_aldur/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/878c0e9712eaa2ef.webp","vaal_image_sha256":"878c0e9712eaa2ef4754104e2ecc6f0fe09f43c69d769ab4ebe3c4a3e5ab9bbb","vaal_page_sha256":"09182567187042e1bd49e6ceb24ac9adb12487c86a0f26b5918af55d25ecb3df"},"socketable:breath-of-aldur:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/ElementalConversionRuneCold.webp","source":"https://poe2db.tw/us/Breath_of_Aldur","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1444,"db_image_sha256":"2f6726dd8678b2c0f39e5275bc5c9bb16836d6921858d543ed205510c80877be","db_page_sha256":"72bf409ebb11e73313f7a8ef99a2ea740c34c617519c8574d59187f64fe1f66c","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneConvertCold","name":"Breath of Aldur","predecessor_sha256":"dc061feb7d09ab8364e9625bd4efe8e726a05747019d0c14ae3d7f077086f765","slot":"Rune","source":"https://vaal.tools/currency/breath_of_aldur/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/b1ddb8bc1b48877a.webp","vaal_image_sha256":"b1ddb8bc1b48877ae922d10ead4afed592da5986d4dbb0e4c8e8517b168fb303","vaal_page_sha256":"b3ac4a9dd9ff108c9c7c1d5dab932cecdf148d8a3abc4ab3817067f1329f7a4c"},"socketable:charging-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/WardRegenerationNormal.webp","source":"https://poe2db.tw/us/Charging_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1393,"db_image_sha256":"3a12eb69b542c0aa9bd78752dd87dd4e0d6e75878677e56050f507d833fe4424","db_page_sha256":"609fb4a2cd0741a2e1f314ce9340965087b9b714c8c1b495a68caf9c764ea0dc","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWard2Normal","name":"Charging Rune","predecessor_sha256":"19eb1dc391670bfc2ceee4bafe15e9832152f67e79e3ecec9c11679ae9a13ed5","slot":"Rune","source":"https://vaal.tools/currency/charging_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/21f02ca235786993.webp","vaal_image_sha256":"21f02ca235786993e3134265e9ef63033d5e469be36f832ae4f050e890993047","vaal_page_sha256":"56d24189afa907cf823ea4a5e4c9609d036742baf098cf778c71e03f1d520211"},"socketable:countess-seske-s-rune-of-archery:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune14.webp","source":"https://poe2db.tw/us/Countess_Seskes_Rune_of_Archery","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1140,"db_image_sha256":"7433d851b90bbb97fc83a3a46b8886240e8516af44488ef50db34b70e2189000","db_page_sha256":"66e55b72963e62cc7a5df73a90793f1215cf14fb90eb74e6d5f2ea09f104a1b0","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneSpecial18","name":"Countess Seske's Rune of Archery","predecessor_sha256":"06f87c08e183793291bdb17d79189fe45c623dbf685e59e150fad200ef5c6652","slot":"Rune","source":"https://vaal.tools/currency/countess_seske_s_rune_of_archery/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/f5c43aec17239fa1.webp","vaal_image_sha256":"f5c43aec17239fa1c74b77892aa9c7d18a064651ad8e503ba9d4a921f7a60caa","vaal_page_sha256":"6ad439a21d62026bff25c54f2f0175cf8b48108f30c8320377b9868a96f31078"},"socketable:courtesan-mannan-s-rune-of-cruelty:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune11.webp","source":"https://poe2db.tw/us/Courtesan_Mannans_Rune_of_Cruelty","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1137,"db_image_sha256":"c85481f0b74a82dd7f4f215608e0288462c93043c47eb73ee5694f77b929edc1","db_page_sha256":"6cb82be5dfedf446f467fd9b90e61f251d7176db743615b01d4656cd9b04ab30","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneSpecial15","name":"Courtesan Mannan's Rune of Cruelty","predecessor_sha256":"bc078fa9ae372943c748e9532148be090c0440cf802f6825b26ae0130bc2f6f9","slot":"Rune","source":"https://vaal.tools/currency/courtesan_mannan_s_rune_of_cruelty/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/158ef320e60c0d3c.webp","vaal_image_sha256":"158ef320e60c0d3cc4b42acc61f687b0270c3fc028b27a785bf256753a31e737","vaal_page_sha256":"4e22dacfce5e967d5e929f7e763f44ee888210f5440647a945bb695783218f4c"},"socketable:craiceann-s-rune-of-recovery:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune10.webp","source":"https://poe2db.tw/us/Craiceanns_Rune_of_Recovery","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1136,"db_image_sha256":"14cef20dbb03daac2da6e7cc04b2fecd204845fa294a25760baeee185d34db67","db_page_sha256":"7c9037eb305838e2312294da71f6d05e48347d3a8e7212a6f28eed3d0af5f26a","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneSpecial14","name":"Craiceann's Rune of Recovery","predecessor_sha256":"21b2d50fb93d316e4d82862e3e0b551686a4232f529e317022d047c89dd231e5","slot":"Rune","source":"https://vaal.tools/currency/craiceann_s_rune_of_recovery/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/c509d47898c02606.webp","vaal_image_sha256":"c509d47898c026060a2f651b732ff0b18521e42558c5b28d40733fa140ee2866","vaal_page_sha256":"b17f58288e8c67acd79ae7a3695c033ec7eb7ca9c9268292c97684151f16cb6b"},"socketable:craiceann-s-rune-of-warding:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune6.webp","source":"https://poe2db.tw/us/Craiceanns_Rune_of_Warding","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1132,"db_image_sha256":"04bbfd74309b9e162d13aaecc5cf872a849d0f424ca006f09d4e3cc530a7dc23","db_page_sha256":"6d4656e9cf942f53fc7ec16b1f880b67533975e3d10e6d5c42d31aa52e8527bd","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneSpecial10","name":"Craiceann's Rune of Warding","predecessor_sha256":"3719a90ebefcc9d7a800a9b0eb7ac9150ed0abcd4821074609cf451d2c515280","slot":"Rune","source":"https://vaal.tools/currency/craiceann_s_rune_of_warding/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/ea95f48e5ffed4ab.webp","vaal_image_sha256":"ea95f48e5ffed4ab09bf769d8924ebce8f9dbb36134743bb7dad4452e4c58177","vaal_page_sha256":"c19834d8a6889578e94c83bd39fcf8b1e25a9e98d26519d56283140938d3b364"},"socketable:emergent-instinct:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/ExpeditionWarAncientAugment.webp","source":"https://poe2db.tw/us/Emergent_Instinct","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":10000809,"db_image_sha256":"fa203fb8b5d9cfa5653f04401a5cb32f9a75a7d867ab61eba5aee3abf52a80c1","db_page_sha256":"0dd20646497118c9dd1c81adc1a162d78122ef5d33bcfe75f4224afa2fc2ae9c","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/EmergentInstinct","name":"Emergent Instinct","predecessor_sha256":"3dbcc6942bb449c76d7819ac03c9fa2c5310e7bd33322029e9c1bab9760034b6","slot":"Rune","source":"https://vaal.tools/currency/emergent_instinct/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4a4b4c44fd1c90db.webp","vaal_image_sha256":"4a4b4c44fd1c90dbf3d6ada72d5227d63ffc1d8b32845651c7045fe6fb0f1b73","vaal_page_sha256":"44de5f3ee55e5984cda0699e9224a0584021503b44ea06650b7f6df158c2f6c6"},"socketable:emergent-possibility:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/ExpeditionScienceAncientAugment.webp","source":"https://poe2db.tw/us/Emergent_Possibility","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":10000807,"db_image_sha256":"f5923ece3c09d344f18d4fda4e78f79721c64558ff75be0e17f6b6ba829a969e","db_page_sha256":"3e689fd72b9915d3f8e05d7a7c2ae2ff6a90e9ca750e82ae9ad6e22a349e5ac6","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/EmergentPossibility","name":"Emergent Possibility","predecessor_sha256":"c14d9a6f0a7c979b78683d5287edc4e8b10d3add17330703d8b9a9a09e8127e8","slot":"Rune","source":"https://vaal.tools/currency/emergent_possibility/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/dc6b739fce893ec7.webp","vaal_image_sha256":"dc6b739fce893ec72828a20b11253e918d2ea39247da6e823fa9a263261a1188","vaal_page_sha256":"638f315e052983d97e81bbbbe108c43d536937f3606462767fdc65322e168eee"},"socketable:emergent-protection:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/ExpeditionValorAncientAugment.webp","source":"https://poe2db.tw/us/Emergent_Protection","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":10000808,"db_image_sha256":"a98510cf2a3ad44fc44196955de5f9859b3eee24b5dedd5b11e09bfea97b973d","db_page_sha256":"3b6362675f2b0617fdd846d808f9161b721d61370dd5ba0d7652ba5b60aeea8c","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/EmergentProtection","name":"Emergent Protection","predecessor_sha256":"6ada749cf59862e689f0ad5bea449fa98811d4ab8c580e107e0aadcd4cc7df93","slot":"Rune","source":"https://vaal.tools/currency/emergent_protection/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/15b95a3b7f1f3dbd.webp","vaal_image_sha256":"15b95a3b7f1f3dbd32d698f4728f41f7f2bc11fe3ecf018d5cf87f6d20563870","vaal_page_sha256":"d4aa92357dc9f7e1d0ef460b73556c22d9cc1b9d5919f5ab07b3c359c8a2e6dd"},"socketable:emergent-vigour:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/ExpeditionReligionAncientAugment.webp","source":"https://poe2db.tw/us/Emergent_Vigour","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":10000806,"db_image_sha256":"5aac466b928c78049ac386c9b70d5563a3e8f186a8366d8471cd7a832056c896","db_page_sha256":"7128827b629beedd354b0febb133fefd7a93bc4f47fe7a70d24cab1665ebb233","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/EmergentVigour","name":"Emergent Vigour","predecessor_sha256":"c8090e373cb1c7d7e573b45cde3651bc38a724270f7cf7403868e911ccc61202","slot":"Rune","source":"https://vaal.tools/currency/emergent_vigour/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/b366fcc4ee866584.webp","vaal_image_sha256":"b366fcc4ee8665842a72552c2d4565f55fef1ed934708afe5139395a92f2a152","vaal_page_sha256":"a06269296e4abfaa9e75004b808b7b1b4e60a4d966a100489abb75f5dce9f2a4"},"socketable:farrul-s-rune-of-grace:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune4.webp","source":"https://poe2db.tw/us/Farruls_Rune_of_Grace","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1130,"db_image_sha256":"e3b098c596e47f8fe51fcb731c77256350f7234a7d2e6787c52d37f663cf0170","db_page_sha256":"a1c383da054dee8e7eee2dbc76776deff2a2f0e6fb4e139649483b3282619346","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneSpecial8","name":"Farrul's Rune of Grace","predecessor_sha256":"0bdebb38843a07b3d9a50661e39224a66a25875f18a66c8c66cebb9c49e24b0f","slot":"Rune","source":"https://vaal.tools/currency/farrul_s_rune_of_grace/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/a290aca1011bf9b6.webp","vaal_image_sha256":"a290aca1011bf9b6ef2aaf1eda43ebb076760dacd5a7749188a18a66c4a28bc3","vaal_page_sha256":"4ebf8eb3fa0559e9668dc33c50688a6760bc21fc491522684dc41023271dc8ce"},"socketable:farrul-s-rune-of-the-chase:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune5.webp","source":"https://poe2db.tw/us/Farruls_Rune_of_the_Chase","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1131,"db_image_sha256":"3326e11e253bab2f0e734e9384a4a36caaf5b14f4c2e2a9a117125ccb5f294cb","db_page_sha256":"eddea5e055564981f40d8c36ba1f93cf1d66145a3a642cd6ecefd139df32e127","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneSpecial9","name":"Farrul's Rune of the Chase","predecessor_sha256":"de3b87cb1fba8010b9378e67c9a138b3d029db02349d85df3324d061d8b7402f","slot":"Rune","source":"https://vaal.tools/currency/farrul_s_rune_of_the_chase/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/d63ee9f87bc15baa.webp","vaal_image_sha256":"d63ee9f87bc15baa220a6c662263396b795ec65a417e7ad52a7327f3a255e611","vaal_page_sha256":"1ef7235822066e61a0434882a9715fa62e86d50acbd6a1e84399a3833e29ec6a"},"socketable:farrul-s-rune-of-the-hunt:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune9.webp","source":"https://poe2db.tw/us/Farruls_Rune_of_the_Hunt","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1135,"db_image_sha256":"e99f55c79f68f3e1d8367f3f2b0602faa332e3f1123903c81eed0f5cc40816c6","db_page_sha256":"9af1ceef69ce6437c4c573b80760ad65d01c700da2792b33592e7b798b21b9b9","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneSpecial13","name":"Farrul's Rune of the Hunt","predecessor_sha256":"b2283f6a819d8c69596d8f2e8a2cade024f2bda400f21f8788cf69fc233a19fc","slot":"Rune","source":"https://vaal.tools/currency/farrul_s_rune_of_the_hunt/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/39b14d35f296bca6.webp","vaal_image_sha256":"39b14d35f296bca6a514ee7b61434bbc3b2f627e38aab93480c1be90a5502971","vaal_page_sha256":"6334121364ed1ee7d56a90ccb26e0f449c66936d50bc454819c0df8351db0bb5"},"socketable:fenumus-rune-of-agony:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune3.webp","source":"https://poe2db.tw/us/Fenumus_Rune_of_Agony","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1129,"db_image_sha256":"c81c014825409655e9fb28ba2e1b777142cfe03477f1bcafd3d351337783cb0c","db_page_sha256":"9d47d990ab0ce413f82a8381246ac3d517d2a907162a64a94d24b9fd3ecce694","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneSpecial7","name":"Fenumus' Rune of Agony","predecessor_sha256":"c8b74696cbe36bf3a354cb00a05b49a375050ff5a9bc43fb69a1655ee8a00746","slot":"Rune","source":"https://vaal.tools/currency/fenumus_rune_of_agony/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/626eb806b4974cc1.webp","vaal_image_sha256":"626eb806b4974cc194dfb8cc2f4a6b449cea38d757e59aa9305c43de758ae9e4","vaal_page_sha256":"0cadb911d1480aed1b3345c34eda85807abf6dcce792552b69df2264d51591a7"},"socketable:fenumus-rune-of-draining:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune16.webp","source":"https://poe2db.tw/us/Fenumus_Rune_of_Draining","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1142,"db_image_sha256":"2fdadcbf9d4af5bf7e03ef438a680eabf75b1154468475b840b7b3d7e74775ab","db_page_sha256":"ce6b97ec08975db92619adf9e9c0c4e75c1a390cdfdb844b345c8fba4ee1c7d6","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneSpecial20","name":"Fenumus' Rune of Draining","predecessor_sha256":"71245eedc34a18d66e2e74ccb7a618b0d1699e531daae9a0d5fc4d4be472ce71","slot":"Rune","source":"https://vaal.tools/currency/fenumus_rune_of_draining/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/277b9693c14fa742.webp","vaal_image_sha256":"277b9693c14fa742bd51462db5df917c7e72cb3144a6c51a186cf24e20a4e4e2","vaal_page_sha256":"d4dc3a3f1a081f2c4b97e20f453b4e41b95b1ee090f03147f4838061c19016b4"},"socketable:fenumus-rune-of-spinning:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune13.webp","source":"https://poe2db.tw/us/Fenumus_Rune_of_Spinning","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1139,"db_image_sha256":"83c9a011e5c4eb02ea1e2c72ce9644f96d31da9dc997c31e916fb21908b2c4b9","db_page_sha256":"ae04d9d3af81d51703d62704750f8d817d05783eb0ff3c439d9525885324b48a","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneSpecial17","name":"Fenumus' Rune of Spinning","predecessor_sha256":"b1eed7f01e8e374e005ff08b49904a2ad169f06439c441b9dd030b0e9c611276","slot":"Rune","source":"https://vaal.tools/currency/fenumus_rune_of_spinning/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/8a86b41de4f5449b.webp","vaal_image_sha256":"8a86b41de4f5449b22c2e9537c61265ae955e837fc5d8e14bb124c635c57736d","vaal_page_sha256":"819fc08b5baefb75d8af5bc0be1b11caa4f6b7e1debcf335d6dd54c1b1f0cc08"},"socketable:hedgewitch-assandra-s-rune-of-wisdom:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune1.webp","source":"https://poe2db.tw/us/Hedgewitch_Assandras_Rune_of_Wisdom","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1127,"db_image_sha256":"4a817e8950a986aa2d7614b8bc7979e077578ca9ccda0d0ed4fd68a20b1840c8","db_page_sha256":"3e2a79e4c72137c216073ed70e92d5158405529850979385142ae9df66a6fab3","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneSpecial5","name":"Hedgewitch Assandra's Rune of Wisdom","predecessor_sha256":"718a610e808c6a82b9e5fe410f89e22e1c51fcfeeeffe0161125a61a06951970","slot":"Rune","source":"https://vaal.tools/currency/hedgewitch_assandra_s_rune_of_wisdom/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/70634314a2331c38.webp","vaal_image_sha256":"70634314a2331c38965bda6e106e3e0989fe851ed385f2a7b21317f7b7f9149a","vaal_page_sha256":"8e23adc3bcd008f3287c266d6ab1c85d163ac4ece9e6b32beb097ffcaf02e69a"},"socketable:ire-of-aldur:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/ElementalConversionRuneLightning.webp","source":"https://poe2db.tw/us/Ire_of_Aldur","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1445,"db_image_sha256":"36a52d22ab0edbdaa148ce8977ea448570032af297de11ff4c00d34ead2b77be","db_page_sha256":"85a83195459a7f34a90fc995b1b97fd4f05ee022338b30960f0a992e3db50fb8","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneConvertLightning","name":"Ire of Aldur","predecessor_sha256":"8575df051aca3d3551709dfad9bfb17e813d4b6d4e7fde560b275d9e39070668","slot":"Rune","source":"https://vaal.tools/currency/ire_of_aldur/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/d13ad6e4558ebb66.webp","vaal_image_sha256":"d13ad6e4558ebb667d3681be76ada5ea64ec9b3bbfe83ddd14fca4bd666ab6a3","vaal_page_sha256":"ec5c587c56046418abb7f458ac2740542f82cf4c44853094d3d2b50c0cec5096"},"socketable:katla-s-gloom:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneChaos.webp","source":"https://poe2db.tw/us/Katlas_Gloom","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1456,"db_image_sha256":"ffc31db80d19fe67ba47c39501d76f7bb13c8a7a3cd6ebfc3cecb98c6267968d","db_page_sha256":"11460b3c22083fb1521074eef5dca96746e3f59d5f1b6f08d2e44ef89a625e09","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWarpingDecayInfluence","name":"Katla's Gloom","predecessor_sha256":"34b896d22a403eca728c9c00dbb90e4fb544b00eb9796743b0ff976c9503c61f","slot":"Rune","source":"https://vaal.tools/currency/katla_s_gloom/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/eaad2e7d5f28b46e.webp","vaal_image_sha256":"eaad2e7d5f28b46ed5dfa6f97b68d6da51900e6e06a842dc9659d857a32f21d2","vaal_page_sha256":"529480b51d9e1a71978daa458d206ea25923cd1d04185084e25961c689f6f1a4"},"socketable:kolr-s-hunt:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneDex.webp","source":"https://poe2db.tw/us/Kolrs_Hunt","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1452,"db_image_sha256":"691241491cdfccac6f6d05646733c4ea27262e8e48eff0dd5b555ace131309be","db_page_sha256":"c25923a5cbfeaadcfc292cd668293a4d0baf231d521bd88508295f41b18c6fc5","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWarpingMarksmanInfluence","name":"Kolr's Hunt","predecessor_sha256":"854ed128c88e96ad86357cb18b6ebf89baa919991383f684ae851e005a85be23","slot":"Rune","source":"https://vaal.tools/currency/kolr_s_hunt/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/06985c43de27870e.webp","vaal_image_sha256":"06985c43de27870e376d551d87d723e65e457e2ca54120596482fdeadc05603e","vaal_page_sha256":"d1419847b3afd7d98b2524c246e7dc5429e56f675237ead2fd7160f30f21f7d3"},"socketable:lady-hestra-s-rune-of-winter:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune18.webp","source":"https://poe2db.tw/us/Lady_Hestras_Rune_of_Winter","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1144,"db_image_sha256":"17013582a9f7d9e1f3e7928b2b4f32c8d71c910c8f0f364117062c1c763af34e","db_page_sha256":"df2b2c5c8cfc8bd70fbd1c0be0e85355cbb8575f13bf133bd88540bbdffc6a8e","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneSpecial22","name":"Lady Hestra's Rune of Winter","predecessor_sha256":"fdde1ae192b70bd2ef11a885c971fb96c96bc18f0da97fd96ec8250a0255f0fe","slot":"Rune","source":"https://vaal.tools/currency/lady_hestra_s_rune_of_winter/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/efce3f21b646f03c.webp","vaal_image_sha256":"efce3f21b646f03cc4f9506288a598d80d4357bb872f1f2547da68dd0b8a3c67","vaal_page_sha256":"e062738efe8ced5f3004a07ef14ec307b08ac2b9e2db5c513720b606a9a801bd"},"socketable:legacy-of-adonia-s-ego:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Adonias_Ego","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1505,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"5fb0445c0a3c8f17af047e16bcf3632070a2cc87db95ce10c9744bba5bde0063","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyAdoniasEgo","name":"Legacy of Adonia's Ego","predecessor_sha256":"22db983c35c89637299eb29c460add26632876fe91e981fd8809ec27650d583e","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_adonia_s_ego/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"cd2032de32bc15552c3e2377f3de0f74ca45b53bfba618f1605873632534d3d0"},"socketable:legacy-of-alkem-eira:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Alkem_Eira","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1490,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"596d2684ad40290ee4fa2eecd9925253eab8c00a66d979b6fa20a325a13fec15","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyAlkemEira","name":"Legacy of Alkem Eira","predecessor_sha256":"b90c3324162603d507f9f4dcb4e1efacde3ad9cae868ff94f7f76c391b30df27","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_alkem_eira/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"eb0fe21d52c8737f6ed64267584731852b0ea90a3aa53e18d653ae19660a4a4f"},"socketable:legacy-of-amor-mandragora:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Amor_Mandragora","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1511,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"5b72e91fe4a2ad18a562434fcc98750f5bba0ad977cb99170c24b4552645162e","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyAmorMandragora","name":"Legacy of Amor Mandragora","predecessor_sha256":"9be4771b5e3b55d569cac07fd5b235548cb2dd109d791b17c04ea2498cbc5e86","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_amor_mandragora/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"b2bb8b79329dacaef743dbe2dd0c145878d41ddfb7900839c71764af259d7e97"},"socketable:legacy-of-ashrend:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Ashrend","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1463,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"9cc172cf0c6e060aaf1cf6e1dd287f1e9992f6edd1a16b1253d2651736205943","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyAshrend","name":"Legacy of Ashrend","predecessor_sha256":"e22386d28e8d15c87f5f43522ce06750b45d3b1fd2946a9e7492ec10470f775a","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_ashrend/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"e2a3ea3877461917f9ed99f5995ff0999aa40e29f748583531a52f4fe2cb0859"},"socketable:legacy-of-blackbraid:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Blackbraid","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1459,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"425225a576d9cafe6395a9bef547cebf7f95630b7538fb6b979638c236c39b47","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyBlackbraid","name":"Legacy of Blackbraid","predecessor_sha256":"75650428312afe5036c7ec62a850fc8a29ffc696757701ab65a33d32676b1217","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_blackbraid/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"c49954e889dafe302041e2dcb5c56c6a87c9b4287c806df46f1a2f76f49c8d68"},"socketable:legacy-of-brain-rattler:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Brain_Rattler","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1500,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"961e41cce29fd5119370c37328855d5213602e33f4166c95a5255582bca687f1","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyBrainRattler","name":"Legacy of Brain Rattler","predecessor_sha256":"780487b3934af87cd409243483acefd4eced7ceb574e4950d33ec676ccfc621f","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_brain_rattler/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"f1e2141787c7fb7e9c9ac559674b2cd675aaff080aedde4e24d4f3c53ea5f517"},"socketable:legacy-of-bramblejack:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Bramblejack","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1458,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"50b88b20ccdf54aa88b1fcdbe735aeb42800245f4204a560e666121c41c09e5e","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyBramblejack","name":"Legacy of Bramblejack","predecessor_sha256":"21994c48ad359a7650917ad33c6403c638584af1979b035ce3bc28d17fc2923f","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_bramblejack/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"76a8638421406cbd90369e7ebf593baeb9730e014d0b41d16782bbc969127028"},"socketable:legacy-of-briarpatch:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Briarpatch","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1482,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"31bad4c92d461afbb57b52b04458c0a8e548757ebd77132b8de8b2a909aac1d2","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyBriarpatch","name":"Legacy of Briarpatch","predecessor_sha256":"bcf11417e4aba7a26b8d62621880d7369c133598f9f1cdd981084b2ca9ca8091","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_briarpatch/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"f5c455efc2e28a3e2ebf0e9444a3febba6b7717ef27d28ec0031da32f4ba8720"},"socketable:legacy-of-briskwrap:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Briskwrap","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1464,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"5d2fe956ecb74b0a888e9318ea2f6f4a6fe15d3813e08036457d7e8218b83d92","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyBriskwrap","name":"Legacy of Briskwrap","predecessor_sha256":"d10627bbbe4f42cb90b523590522ade4e230eecf8ad211fae3c3c922469a3b32","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_briskwrap/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"b1d246ae7a3d32a895ff78562db8e027b8391ea0f3fff2e0902ccd38cbee0b01"},"socketable:legacy-of-brynhand-s-mark:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Brynhands_Mark","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1494,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"bd2eadd3baa42543b5fe5d432a692ce5a603dfc993ea2e74100173b4c9d7b31a","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyBrynhandsMark","name":"Legacy of Brynhand's Mark","predecessor_sha256":"00b36019cb99edd55e0f8bcac8b4e61c5d25c5a18f4bd2a7dad5e243ce6ce2d9","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_brynhand_s_mark/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"f4ffb14c30dd131367d0de71a7e85df4825f0ab89bf509da2e585de006cb2495"},"socketable:legacy-of-bushwhack:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Bushwhack","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1483,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"d5773f06a5207c0aff09cc8d0f2bcc390890d5413a82d321409c1b7baada2112","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyBushwhack","name":"Legacy of Bushwhack","predecessor_sha256":"d1b4075c0926eeb0ff415a4e8d91a4bc4e73af1904e67d63bb3bc1bd65a8fff3","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_bushwhack/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"9080249fd91c4c6bd553a7c5c4b0f4c3f89320037fd3416fac422eb28b1a2e21"},"socketable:legacy-of-candlemaker:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Candlemaker","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1478,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"263672048c1a2eb9c6f25edd06042fc22928d7388141bffd5754b6f3046eed76","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyCandlemaker","name":"Legacy of Candlemaker","predecessor_sha256":"11ad37d365c7cdc56d1f9ed4a90c9c9fcda9690c8fa37aefc493d14ad02717a7","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_candlemaker/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"6090bd6c3729e3db9130c479ce8aedc04875e105c40ccc2d356dd93b10739a16"},"socketable:legacy-of-chernobog-s-pillar:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Chernobogs_Pillar","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1489,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"76e7e2eb78a242c9315a999473cc210976f12948cf094ce6a7497bd37b56ed15","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyChernobogsPillar","name":"Legacy of Chernobog's Pillar","predecessor_sha256":"90fbfbdc2d4a91a14b73f93bd526b3fad8993b9015f208dd98b3d89c962f79a8","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_chernobog_s_pillar/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"747a8a2c68067997f9eb3549a96e80bdb5fbce197e1c9831978515a4c2fe5ec9"},"socketable:legacy-of-crown-of-thorns:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Crown_of_Thorns","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1472,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"55e46517854dbd13568af8074590fbe42b43b0f05a7e3f5d3809f3eb9a64d885","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyCrownofThorns","name":"Legacy of Crown of Thorns","predecessor_sha256":"a8ad556fd6fe6f8fde142a3f16a3231dd6a165e8c1118a56aac49eafebf49336","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_crown_of_thorns/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"82d8a09e271deaeb2b6da71f4eb83c8cabb8cca8a9f9aac66da56ef13b7c1dea"},"socketable:legacy-of-cursecarver:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Cursecarver","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1506,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"c680cc66af1af53c95e454024e6534caaeb67b934e199225c7930bbab0e9c279","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyCursecarver","name":"Legacy of Cursecarver","predecessor_sha256":"341eb1fcfcbd0e6b9232b174ec65856f3ea88c73dbc8a2aa3006e4d94d021950","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_cursecarver/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"3f3af647066d7ff85a4eceafd72adafc0948b66481c3ea38cacce6c960697e5b"},"socketable:legacy-of-deathblow:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Deathblow","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1479,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"0ff8e18f56b3b250333a763c89551aaeb9fc939ecc905313dacec04b80b4553e","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyDeathblow","name":"Legacy of Deathblow","predecessor_sha256":"072fb9c77510ba1188fbaa2539bb97cfbd68d1b31e84fd48e6b02b94e3d39c9e","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_deathblow/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"617d0724c5726b1635b7bca54bfaa73bab11400863506769bc736c015f417be6"},"socketable:legacy-of-deidbell:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Deidbell","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1469,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"d91005c33dece280e24ec2e6c20ce92203cb16cd9258481ef1ad35a08cdeb510","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyDeidbell","name":"Legacy of Deidbell","predecessor_sha256":"5c76ed5b72fce177162e52a1acbeb4d42e7dfb28089ce4285e6a292c3e2a8e3a","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_deidbell/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"f843b74d190f00e721bd6caee094687318c475df5b1a9ebc42f34fd7b7ed8a2d"},"socketable:legacy-of-dionadair:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Dionadair","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1487,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"0413e82345497b2b352c75fd05aed8a7045de36ad66961bbb873334a124172b0","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyDionadair","name":"Legacy of Dionadair","predecessor_sha256":"34659dd14ed58dfb8c4638565115875f29bf479da10f1744960852afc5dfbb09","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_dionadair/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"54727042ecc97ca8dc34438bff11139ac61b9b9c733010c3f401e2b9b53e1f52"},"socketable:legacy-of-duality:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Duality","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1502,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"0cd9d3bc1d882218787f28620822128c363fa25c01027cb6759648ddd07e35c8","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyDuality","name":"Legacy of Duality","predecessor_sha256":"d23dc7537c82dae635c04c513a9f5280f748f6daa5abe12835ca5ca70cb71bdb","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_duality/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"cf5de6ad626bc733c0f3c5bdaf92f9237299e4a16ce9cea43b995d89113f6cd4"},"socketable:legacy-of-dunkelhalt:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Dunkelhalt","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1492,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"a9273acec93c1059f4be35bcd84d19f2ca591f1536e99fb5e1b4fac098d562a2","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyDunkelhalt","name":"Legacy of Dunkelhalt","predecessor_sha256":"c0a727d0f0c8231de41451f6e947a61ca418b2267f0bec8e9ac07e485df566c7","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_dunkelhalt/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"6317d27bd8cdc033a786f1df3f3aad337f0b66153e490507acfe61ec4add7279"},"socketable:legacy-of-dusk-vigil:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Dusk_Vigil","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1507,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"52d473529c7869572a9e95c00100a65e8a442d655fcb3618857951a2d42e671d","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyDuskVigil","name":"Legacy of Dusk Vigil","predecessor_sha256":"56c5a090e35a1ab0d814191db9a475a5ca2fffa71473f4d9b2b97a5e035ebdd8","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_dusk_vigil/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"37e06197e4c1e661a6280f6f477b4e18bca79c300094ba5eab40c033d59a0f40"},"socketable:legacy-of-erian-s-cobble:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Erians_Cobble","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1474,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"e685158cc7711ebf94702bf8d6f1f00160bbcda56ca042c623e1d4fadd19357c","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyEriansCobble","name":"Legacy of Erian's Cobble","predecessor_sha256":"301e9621f7e02b05ec3783256b2b9bc4ab3ea8cddf6996467a633fb543946630","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_erian_s_cobble/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"6ff70a66556468ca4bb7ffb365237e28b1a1d8f5b84cf7953fd5366c47418f9f"},"socketable:legacy-of-ezomyte-peak:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Ezomyte_Peak","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1468,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"25f19a47c02e70ed2d00aa553cfbc866177a7bcf3ba432d62f3c06e11b1f7c3d","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyEzomytePeak","name":"Legacy of Ezomyte Peak","predecessor_sha256":"4c6c60d83d17ed491054a336990871e62159f7258bee8e7ae99f5a636527d9f3","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_ezomyte_peak/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"5d43b9b6248f7ab58f2d1f49222db7749b069c97cdd9b2aaec919615534cfaad"},"socketable:legacy-of-facebreaker:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Facebreaker","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1519,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"f4e23836cfd6cb4592249756696ecc18e9031071c999e8d266bc1809ebafa738","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyFacebreaker","name":"Legacy of Facebreaker","predecessor_sha256":"dce8cfada073f274cd759725cd3a9e106ad62f5e370f22d6237bc8ccb01c9cdd","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_facebreaker/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"2c2a0cadf9d21ed5645ea6139b370f8d204a3bcb05e5ead825b99896ede6ad62"},"socketable:legacy-of-foxshade:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Foxshade","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1462,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"372dd470444cdccacd4c029da7f034ef2907e0d623ac24a015a1302e6858bc7f","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyFoxshade","name":"Legacy of Foxshade","predecessor_sha256":"bf53be483e14838581c79f4f3a535183f3cdaaf5e44f346806bb5d4cd68e89df","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_foxshade/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"9fa3d03ce24c8f57070f1c151f967a144653c225d123f3df79cfab9399c47968"},"socketable:legacy-of-greymake:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Greymake","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1473,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"dd70db6d86ff21d42915d1d58db6016a83c243c49a931924513a79e443a04740","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyGreymake","name":"Legacy of Greymake","predecessor_sha256":"be3263a47ed59bf42843251e5d047d5942d646d74b3c06aad4d89a62574166f9","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_greymake/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"97653f2e9e5877bcc32c143b737bf5db93180d7ba160dc82578569c5639fc406"},"socketable:legacy-of-hrimnor-s-hymn:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Hrimnors_Hymn","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1499,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"ee05a18630175a09018571ab91fbf5ce9e238fcefe575969b8a537b46d325e2a","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyHrimnorsHymn","name":"Legacy of Hrimnor's Hymn","predecessor_sha256":"f456255baf010663b5fe3594bf3d0aeaec371c714f7d99ffce7ba5542c493017","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_hrimnor_s_hymn/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"7a5ae537b1bc0658b33e240565e6ead19b56c15e82d49e90d2e626d10cb1a48a"},"socketable:legacy-of-ironbound:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Ironbound","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1510,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"efd945a68423a592a765921e3e4243605da74237c6b81bfc57f83b22277161ea","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyIronbound","name":"Legacy of Ironbound","predecessor_sha256":"bd25f33e602c43296c7acef992812a12ee2642047dc8a73c0facb7ab3ffc2c3c","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_ironbound/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"bc33c5e0ed1fc66644b5c836773aa9b92042f03ccfbd0b9fa12ebe438fb60fd7"},"socketable:legacy-of-keeper-of-the-arc:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Keeper_of_the_Arc","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1514,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"404b680b6575d8b6ec073626cba2f30b0271fa2d00e4beebd4da402caaee28f9","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyKeeperoftheArc","name":"Legacy of Keeper of the Arc","predecessor_sha256":"d9cfce38090b65ac5212bd0cf4c98f4cd224da06af4cbdb4bc12dbd9731e0939","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_keeper_of_the_arc/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"4ab94f5c324aadf819919b6ab68bc9129c6b229a1510d1230d00775dc60f6e00"},"socketable:legacy-of-legionstride:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Legionstride","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1480,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"674759676ff5ede02631963b5336dac447368fa4ddf9151e83695ee0ea59b92d","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyLegionstride","name":"Legacy of Legionstride","predecessor_sha256":"78836f1bde4c8410d3e02b39d80d5bd8f789c0445e2c78047630c9871123a300","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_legionstride/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"ae7b00919c5bd33a3e19aaedfecea60c751d3f3f4c937301df7fbf457f1d7825"},"socketable:legacy-of-mj-lner:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Mj%C3%B6lner","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1496,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"9b194a8d80f45e10916fffc8a133a3eaf39551c610cff7a1d4753f653b4b0797","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyMjölner","name":"Legacy of Mjölner","predecessor_sha256":"dd50839915beb9d409e57b669f5c0908c21fd99c5f159aee24ba834bdb94e404","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_mj_lner/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"ba81c7b1bad9e97dbedbdd5904776d071e6d4f21a23c533d0d487f89694af647"},"socketable:legacy-of-northpaw:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Northpaw","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1477,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"c0eac2292d12f9aac3183ca5c028d81390f3cee7c4132b94b7caed72a566208f","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyNorthpaw","name":"Legacy of Northpaw","predecessor_sha256":"597acfdd118b89278d78eb7dfec5d233221c2286f1277f1ad593bb870931457c","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_northpaw/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"8bf1ed6b2ba088938fa90e93a5aa87efd9e3883fdd73bfeda3b41f549fa7e4df"},"socketable:legacy-of-oaksworn:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Oaksworn","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1491,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"2494f0e6838ca02d6a18add7add749a4c182719d7f003bb6e7828f6de130beef","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyOaksworn","name":"Legacy of Oaksworn","predecessor_sha256":"5a262dddfb37310ce7ab00cd55e6d84f2f451035841e3c51dbdafcc0b145834c","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_oaksworn/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"85f51e436258c14be60708d791092ddcd917b9c551c38f7ecd6b45456c967aa9"},"socketable:legacy-of-obern-s-bastion:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Oberns_Bastion","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1486,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"441142303916820a068bb85d7ac328bc9db220f4111077f5c05a23f1abf6910a","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyObernsBastion","name":"Legacy of Obern's Bastion","predecessor_sha256":"a50246fb3e073e7cb7e0b10ef8aef7cfc94b3eeca1d836c58fe213dddfc3be06","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_obern_s_bastion/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"30b2def952ae85bb4d16eca18fa8052f183e858bd1422bba5d9e5d607f30a0c0"},"socketable:legacy-of-olrovasara:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Olrovasara","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1515,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"0e2f33e4640ca517d2ed430922bdc5848afe3bc41e383e6b631b21fc0287a2e6","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyOlrovasara","name":"Legacy of Olrovasara","predecessor_sha256":"a19dc667152ebb2001932b1a2f64c92c7287a6518cdb34bcd4c1ff0da53e0275","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_olrovasara/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"7d5da8cf370e4959588517cb42e629c3816888b3b20aff681de15afdfee018f8"},"socketable:legacy-of-quill-rain:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Quill_Rain","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1509,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"cb1615232515e9705e7cd2c4bdc39ebb7f0cc2db20c43a722fffc74191d7c9b1","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyQuillRain","name":"Legacy of Quill Rain","predecessor_sha256":"0aed62806fdb3b91588900ce1438d5f5fcfe9e67ff20a9b2ce002b894a5e2b0d","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_quill_rain/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"a4770a104139e26c0e5fc8e4bbcd617c5e6c5b39bb4a72fb82effcf657b4ad1b"},"socketable:legacy-of-rondel-de-ezo:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Rondel_de_Ezo","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1493,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"dfa22a36a440bd9ac341197ba691023a9c91aed36df7157ed62c934f3885fa38","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyRondeldeEzo","name":"Legacy of Rondel de Ezo","predecessor_sha256":"dc8a4cb227ebc78475fe490d253035fdc306533f4272e351a0524e42ebbbd39c","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_rondel_de_ezo/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"5b47ff08248090d19cd7e550a74ac45e5e8998ef172c87eadca2ad502fd5106c"},"socketable:legacy-of-serle-s-grit:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Serles_Grit","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1517,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"37ef0fa28290f0816606c94a8d22590fe8a92b465805393dc0f72135f7337294","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacySerlesGrit","name":"Legacy of Serle's Grit","predecessor_sha256":"b6f0ee8f8c4f48ec328ed94a2b59320a8ba9429c641d9dfeab55ff3e7daf4878","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_serle_s_grit/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"de7161dd8117d30bf2a6a6832319afe5b5de3f4cc50697d4e10f3b0fc4ba4f75"},"socketable:legacy-of-starkonja-s-head:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Starkonjas_Head","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1471,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"a0fe06e1951a9812e898db255c8ee28687d9c8314ed4ede66bfd0745e253a1ab","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyStarkonjasHead","name":"Legacy of Starkonja's Head","predecessor_sha256":"ef7806ba33d51c2b7f1eb220b97e23937fbe781d332dc6804c2996c601e2da28","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_starkonja_s_head/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"8e1d7b676de8096168a8d0720e0ca80fcba44b030675db20f0a310c216f9f386"},"socketable:legacy-of-svalinn:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Svalinn","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1513,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"ec4b857efe61896134f4550b40be3c6f4777113289bc62b23e8f27801605ba95","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacySvalinn","name":"Legacy of Svalinn","predecessor_sha256":"83b56e07b17d65a31df5216da3bb6e732e407a9863b7653142281d1557ae02e6","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_svalinn/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"38fe703bfa751420b61e30507760114e534ef1f79c15632abbecb74baac8f31d"},"socketable:legacy-of-the-knight-errant:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_The_Knight-errant","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1485,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"d57ce9229b7634278a381e5c16479add26eff716e29193d43b2162a3dd8f4fa6","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyTheKnight-errant","name":"Legacy of The Knight-errant","predecessor_sha256":"81ada356b174990ceb230dbe7a341a67da4ed24ea5294eae1a09e02d11b41d4a","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_the_knight_errant/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"1d5d0b7538e604720428f8585f05f6b8907297fe06e609aabed3947629a09c21"},"socketable:legacy-of-the-sentry:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_The_Sentry","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1504,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"a8e854f293984ac74267c24a30c4872be751c8d548b9e51295509cb9853d5f9d","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyTheSentry","name":"Legacy of The Sentry","predecessor_sha256":"181d6288c121887993a060ef211e3708e0096fc3c213e449b11fe66922cc5d91","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_the_sentry/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"cd1c47fa1f602fb000c07419735c050567cd1aafeb22a0840bb36d700082f6c7"},"socketable:legacy-of-the-vile-knight:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_The_Vile_Knight","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1476,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"f2b1e9cc446dff0dedb6c4204fbbee0fe1a2d451874c5f9514d11ad807218efd","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyTheVileKnight","name":"Legacy of The Vile Knight","predecessor_sha256":"9fda0e1879839f8713546350653985019bdc0880b531aa1f2cb79aa323232c40","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_the_vile_knight/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"fd73c73771a260da9f35b1a2fb3b961352fc2ade2b2b762712fe5c386a5a4a78"},"socketable:legacy-of-trampletoe:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Trampletoe","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1481,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"6e273e11ac7e292bdd4b53a10a621a486a9b9f512e42dce0e6f65f23826a530c","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyTrampletoe","name":"Legacy of Trampletoe","predecessor_sha256":"968aff5410fb7141de965f529816b9b936f1a41e25f6ef3614794435de554981","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_trampletoe/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"e1e3f3e695edd570642bb821785b7b1782d0dd20e9647212a8496252a26269be"},"socketable:legacy-of-trenchtimbre:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Trenchtimbre","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1495,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"4754c23895cb40194342e9600afb561c23c27343afb0edcdc42b37110e7465df","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyTrenchtimbre","name":"Legacy of Trenchtimbre","predecessor_sha256":"836f33bfa08295ba4458913ecac220df1a628f1b23cc3488acdfe9733782c2b8","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_trenchtimbre/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"6c41e0275d9b71f9df2e44afcc6cbb48e50e8ee9bdb708ebe9b309afc2d1fb3e"},"socketable:legacy-of-twisted-empyrean:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Twisted_Empyrean","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1497,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"2229438002e206e746923a303bfff93e80f8870cd2b53e1caf8446a3a63eca85","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyTwistedEmpyrean","name":"Legacy of Twisted Empyrean","predecessor_sha256":"9db5a7a55b7f1147417d25ef7f5ed1ab7b4107e647d7c849743adab470beeaec","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_twisted_empyrean/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"14f656fae2d31240bc794b5a1ed87eff061278e31c3459c7dc59b3b44da2b7b9"},"socketable:legacy-of-wings-of-caelyn:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Wings_of_Caelyn","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1467,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"ed8ddc5515248cdfca75c877d473f7c3e63614b7b1eaa2de5a031a9bf69ad03e","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyWingsofCaelyn","name":"Legacy of Wings of Caelyn","predecessor_sha256":"a7c3510c283b4eeedeb0d2630e5eb8877fcfeadf8228cdd97d1273dce1f831ed","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_wings_of_caelyn/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"45c495b05c4a71de0bd0e75028bd3b50f1f932a2d55367486d2d33a5fc9250e1"},"socketable:legacy-of-wulfsbane:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp","source":"https://poe2db.tw/us/Legacy_of_Wulfsbane","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1488,"db_image_sha256":"89a94d99c9fb02857a30712757e1c78eb65b9734b09f70857455b6e937076342","db_page_sha256":"ea6026af8da41b79089bc43f295aac4e2b81ff760bc0a326776c71fe9edb430f","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOlrothsLegacyWulfsbane","name":"Legacy of Wulfsbane","predecessor_sha256":"ccb9a0fd85572ec3690d9d236227bc3ac443b3f3a499c31b08362d0d2bc491cd","slot":"Rune","source":"https://vaal.tools/currency/legacy_of_wulfsbane/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4614305cdbb2f0c1.webp","vaal_image_sha256":"4614305cdbb2f0c178c8ddb60157fb8b20a83012497ce124b3d8b214fa58fbda","vaal_page_sha256":"f3a2b2168a998c204375ce86bc15e4d6e3bc631aa0afc04dc318800538c4d4ea"},"socketable:lesser-adept-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/DexRuneTier1.webp","source":"https://poe2db.tw/us/Lesser_Adept_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1114,"db_image_sha256":"11152404e77eee7e8e981347379951faddbdb2031e526dfa821a0450af31947e","db_page_sha256":"c42625427f4fd8d8482b30b3810b08ddfa6200d92947fd2f7048c45698a50e49","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneDexterityLesser","name":"Lesser Adept Rune","predecessor_sha256":"879012f0ad13fd5d623520e16dc6a9009e2045dd5b2158ba8256583074bb9d0a","slot":"Rune","source":"https://vaal.tools/currency/lesser_adept_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/65d38caf6d42e64a.webp","vaal_image_sha256":"65d38caf6d42e64a94ab17c516f26dd1950b1ad1a3951b9455f5d8d357bd0817","vaal_page_sha256":"0637a1898239f70b9acf72259d6dd24aadfd92cf5afb1b191c48e860f0d82a61"},"socketable:lesser-body-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/LifeRuneTier1.webp","source":"https://poe2db.tw/us/Lesser_Body_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1095,"db_image_sha256":"b3db8ed6b85fd748f87e9174f08c38b6a2c86191a3a3b3b6d0eb7de0be0fb992","db_page_sha256":"b19a7b116b1d598364d8eec6e62fcc3819e68edf882c98aa9b6ee25cc178dc51","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneLifeLesser","name":"Lesser Body Rune","predecessor_sha256":"957378956cf402bdc42a81819ed5381e1c435cde69bd81c1994a2d02d4fc6335","slot":"Rune","source":"https://vaal.tools/currency/lesser_body_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/adc065e71baa83d1.webp","vaal_image_sha256":"adc065e71baa83d13daa1e542b79af10c682c03488f4e0fb09405cca6a20bf1a","vaal_page_sha256":"b34face5358e0c5d01fb1e070476c2f4f25cb4d903f057e3d42934283622e908"},"socketable:lesser-charging-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/WardRegenerationLesser.webp","source":"https://poe2db.tw/us/Lesser_Charging_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1392,"db_image_sha256":"8131e0decc598995d0875f49c45fa3dbd8c455e75de03523af7187acf799b179","db_page_sha256":"26f4e7be9a11a22cd599cbbd65ef2f4c802006a92ba0b0268ad1adde0fcbacfb","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWard2Lesser","name":"Lesser Charging Rune","predecessor_sha256":"b4e34f4aa3c003e2efd34facb3add41fdcb928c5acdc644d459f55af36a2af29","slot":"Rune","source":"https://vaal.tools/currency/lesser_charging_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/424297b4e51a4b6e.webp","vaal_image_sha256":"424297b4e51a4b6e75b276af7a86ace322e097b7056a7f48845168448fcba853","vaal_page_sha256":"c04a2e46e56fd4b5e81872177e9d8903e669540e974f1fda77b9909c9356c783"},"socketable:lesser-desert-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/FireRuneTier1.webp","source":"https://poe2db.tw/us/Lesser_Desert_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1091,"db_image_sha256":"135756ebf13a2675a96d54de7dd4c1d1eca07dd3f9bda06002be6cfc0c6b58c9","db_page_sha256":"7bb98575e1f770591c51b022399051185159540d69395a2d602f8a1721c9980f","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneFireLesser","name":"Lesser Desert Rune","predecessor_sha256":"1dda10cde43f0149c7481d9d51dc1a5d6c31e4cf9d9fa3fecda0c20bc3173d56","slot":"Rune","source":"https://vaal.tools/currency/lesser_desert_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/f2b9fbdecac2816e.webp","vaal_image_sha256":"f2b9fbdecac2816e99a5e1b68bc0ce0e6c75d5c015a7b586608de6bf3eebac6a","vaal_page_sha256":"4487498482185cb7a5d506e7a42245348f79fac04836df06e89282dfa114bbfd"},"socketable:lesser-glacial-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/ColdRuneTier1.webp","source":"https://poe2db.tw/us/Lesser_Glacial_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1092,"db_image_sha256":"b64842c1cf227130fec8be67b184f84aec13d1504466776e79f52752d71d59ff","db_page_sha256":"a73606458240bda091dc4be8b12e60fd45e9f3f48aef673443f14acd5ae420cd","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneColdLesser","name":"Lesser Glacial Rune","predecessor_sha256":"a1a7d615616b6888bf17107bb6b91e772d8d44a71ac97945f562a53b15558cca","slot":"Rune","source":"https://vaal.tools/currency/lesser_glacial_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/96918e9ea47ae4b6.webp","vaal_image_sha256":"96918e9ea47ae4b6e10be07b24f5d2543d70d2fa51a27381f15de703c7ba1309","vaal_page_sha256":"a07bac7ce4012262cba0babde90291ea150e2130196f6d79a9b2b2eea9b52840"},"socketable:lesser-inspiration-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/ManaRecoveryRuneTier1.webp","source":"https://poe2db.tw/us/Lesser_Inspiration_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1098,"db_image_sha256":"442f5a242ebdb3db7cf2598edbe39ffe73b6c0bf528dd7f0b7b67812f36e299f","db_page_sha256":"dabef2a8ff0f8d9bf00b1418c52e385791eae9b4e1ebd73d4d81315857c8c196","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneManaRecoveryLesser","name":"Lesser Inspiration Rune","predecessor_sha256":"9e969a8bc84120bc8a5a79ef429156d7db1ad4e4c651fe593a72cd7066454d17","slot":"Rune","source":"https://vaal.tools/currency/lesser_inspiration_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/fb8955d598936f7f.webp","vaal_image_sha256":"fb8955d598936f7f3499a818c2abefa2fa70c288c3796e6f65aa94d777f1a016","vaal_page_sha256":"c07bc39c52fadd31dc4e217f2d9a08802e740c33082b28bfa01287bc0bf8b674"},"socketable:lesser-iron-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/EnhanceRuneTier1.webp","source":"https://poe2db.tw/us/Lesser_Iron_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1094,"db_image_sha256":"d908bfc23cfd5ba95a94b66b6dc9e4a887dedb28cfae1a6c620fc656925f54f6","db_page_sha256":"0cb02b8407877c64eba8fcf25cf3d5001e721779470ba8cbd9a879b3e95e5320","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneEnhanceLesser","name":"Lesser Iron Rune","predecessor_sha256":"7edb61b4b69a5c27d24ce6005841a34e0c78bcd27f409d13bc7f5578aa2fc0c7","slot":"Rune","source":"https://vaal.tools/currency/lesser_iron_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/1a79dd96c113f74c.webp","vaal_image_sha256":"1a79dd96c113f74ca456f4328b50bfafec3ef537242c9be8817281725618bb7e","vaal_page_sha256":"228c79e95b2cab10b3566f1de3ca2172de9d3a49eee7a32afa756699dbb62caf"},"socketable:lesser-mind-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/ManaRuneTier1.webp","source":"https://poe2db.tw/us/Lesser_Mind_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1096,"db_image_sha256":"d5757a4cd840f0e552a95262d9535b8090e53630961e3deffbcdffde8dd1c128","db_page_sha256":"5af39aeb5ba9f20d37658b16cf7b509408cf22b6bf7c9daaf06db83877dc87c2","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneManaLesser","name":"Lesser Mind Rune","predecessor_sha256":"717be1c78d7904a88ef2bebb2c9d529925656d5a7c59bef87aed4d0b120a0c6b","slot":"Rune","source":"https://vaal.tools/currency/lesser_mind_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/c0978c9cf6519b07.webp","vaal_image_sha256":"c0978c9cf6519b0768f293e69d4d8ffa59a3fb6bdcd3c6d85cb0c6844a6937e6","vaal_page_sha256":"6b60bdc1d63112538db720c0622daedfeab44b246ec3d2de81c531b42c71feb9"},"socketable:lesser-rebirth-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/LifeRecoveryRuneTier1.webp","source":"https://poe2db.tw/us/Lesser_Rebirth_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1097,"db_image_sha256":"9e3ae07cb53d5b6036a6e4a5afc3de9a9990f70cb999cffc6587120af030c526","db_page_sha256":"73cc9de73c15ef58d5b8932b6b37dc06bbacc44f0f3030ffbc6899ac32414ccd","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneLifeRecoveryLesser","name":"Lesser Rebirth Rune","predecessor_sha256":"908bfad7c90a023afb3c6b47dcd35c8db074fbd0e3be523faa1cd9f39ea30158","slot":"Rune","source":"https://vaal.tools/currency/lesser_rebirth_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/fdf2c66d8e16595d.webp","vaal_image_sha256":"fdf2c66d8e16595d42a5e6d395dc30f5a320ff2cc01695ac83e7d93ae6619dc5","vaal_page_sha256":"bfc58ab685574c2a867f2f57cf67864c9ad7ef88785ab9df8334851aa70d8e0a"},"socketable:lesser-resolve-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/IntRuneTier1.webp","source":"https://poe2db.tw/us/Lesser_Resolve_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1117,"db_image_sha256":"57420e6ffae307ecac64b45ced3b33f3a503034ebb971f699614ee84466fcc64","db_page_sha256":"8e02eb7ddd452d627d7a1e1caf9a153b44061921af240f6f9fb750a8a59868ab","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneIntelligenceLesser","name":"Lesser Resolve Rune","predecessor_sha256":"87f4c3b6cd079a2e2381c7bbdf4f0931ff7a8b224d712d63abb6f421c5b7b2ae","slot":"Rune","source":"https://vaal.tools/currency/lesser_resolve_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/d58d9946556e42a6.webp","vaal_image_sha256":"d58d9946556e42a66f91ae1022123027a81bb87f5f15e3548cecef296d4aa9f0","vaal_page_sha256":"a7ee35398c479c7652e6c6477efe645ac10f7f2f760ae4cbaa23e146674ba50a"},"socketable:lesser-robust-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/StrengthRuneTier1.webp","source":"https://poe2db.tw/us/Lesser_Robust_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1111,"db_image_sha256":"27ad70928e34eb63a0c1d685a20b0545be025023cf33522fe82ee4b2a69d8f9c","db_page_sha256":"6d36871d6dfddbbadabfb83c57fa22320cec4cc62629fb82c6d1c002b731fe0a","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneStrengthLesser","name":"Lesser Robust Rune","predecessor_sha256":"205c2fadcf615d0150963cfb0439ab84fab71a7b6bd2aabb1b555d9135a761b0","slot":"Rune","source":"https://vaal.tools/currency/lesser_robust_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/186263ed61e5f578.webp","vaal_image_sha256":"186263ed61e5f578151dba5b5e29be3564f4eb10335eb97bc8470dcd28ef6038","vaal_page_sha256":"8b9e1da1d80f93e05ff2fc145ad131a3288e22eba650b8fe8eeb041af3681b46"},"socketable:lesser-stone-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/StunRuneTier1.webp","source":"https://poe2db.tw/us/Lesser_Stone_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1099,"db_image_sha256":"ba74927d79d82b309ae28e2611be234e27e59e1547e62257bbe0877021971805","db_page_sha256":"83b9a7fadc793ae068b2f87fd9bed4450ba8c2f6490ddb8688cb0c4781235a48","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneStunLesser","name":"Lesser Stone Rune","predecessor_sha256":"783435efcb5c64c05cc6ae919237330dba81d0f466141657a1ba0af5002b8160","slot":"Rune","source":"https://vaal.tools/currency/lesser_stone_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/f02da541c8258e93.webp","vaal_image_sha256":"f02da541c8258e93b4d92e30b78f678e1115cd3a88850690e650599a9d535c82","vaal_page_sha256":"fe276f71969746288257f63b88917e8623e17578431d52973daf41bb8af7665a"},"socketable:lesser-storm-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/LightningRuneTier1.webp","source":"https://poe2db.tw/us/Lesser_Storm_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1093,"db_image_sha256":"be076baa2f3f412d5b24f7f2bfc9eac3c0692eea95ea3577d8d193232a7ec3b5","db_page_sha256":"fa848bb2fd3f3e01a975d23b98fc2207629bdc27cdb107388abb32987014c9f3","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneLightningLesser","name":"Lesser Storm Rune","predecessor_sha256":"8610a48760fb8fa5172f5155dc4795405eaa4d2312dfc80cd27ee686d6ffcbbe","slot":"Rune","source":"https://vaal.tools/currency/lesser_storm_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/205995e72d5ade83.webp","vaal_image_sha256":"205995e72d5ade83bbbdf9838472308afe278c6860c41382a843e667c4fc8a88","vaal_page_sha256":"6dee3f3ee1318ef533e0c51aa39974d4487f90ea01c326cf5a92f0d93b65db10"},"socketable:lesser-tempered-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PhyDmgRuneTier1.webp","source":"https://poe2db.tw/us/Lesser_Tempered_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1120,"db_image_sha256":"dee3cdc8418863b11c9fcb73a360fa61e7d5620a5b8b82684e2752bc216663fb","db_page_sha256":"ab25976ffc2763ff63d5770a8345b3f256f7c0dbf66c9e2c647c89ce8a58a603","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RunePhysicalLesser","name":"Lesser Tempered Rune","predecessor_sha256":"0f4bfe00274de35d361a3034fbf2e09f55ea59aa3d7fe4e82f6032dca78741e1","slot":"Rune","source":"https://vaal.tools/currency/lesser_tempered_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/97b5de8a0f4a019d.webp","vaal_image_sha256":"97b5de8a0f4a019db3f4e1b708c00e18fc01e5d379ee049c4ec8a13205380c4e","vaal_page_sha256":"6f1c5510206e89ba7ca9be3c84d34536bf22fb15a8ef292e7800ead1fa535af7"},"socketable:lesser-ward-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/AddedWardLesser.webp","source":"https://poe2db.tw/us/Lesser_Ward_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1388,"db_image_sha256":"0096779975e7c68b22a9a3c72e1b1ce105a0f983d0c264375c74fa1417304ec4","db_page_sha256":"31ef464a9f8fe9222201acb3174e1d57d6a4d161c2d89f466f093b8a76559103","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWard1Lesser","name":"Lesser Ward Rune","predecessor_sha256":"d4b0a85e46c63e94a0e55b4dc32049b69c71461ca18c4ebf8d9e378b57d7c61f","slot":"Rune","source":"https://vaal.tools/currency/lesser_ward_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/117f1001ddd1f9b3.webp","vaal_image_sha256":"117f1001ddd1f9b36ff2a068ec819c5d5f11a81cad3f0e2c657d2fc45cfa1dfb","vaal_page_sha256":"670f95fe0993af9971a51efaa2db67d7ee3ce7078c177f56d8a09ec3baf72949"},"socketable:medved-s-tending:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneCold.webp","source":"https://poe2db.tw/us/Medveds_Tending","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1455,"db_image_sha256":"1fd8658b0c28b02f94d8366082deeeed9ed047e4ac8dede4b2e66c394ce07922","db_page_sha256":"5e5c1d74754700982e4890d1e2c91f5057a246ce0650625db92059c75e4fde71","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWarpingSoulInfluence","name":"Medved's Tending","predecessor_sha256":"1408ecd3cc6a122f3db58c4f7f769a5c02841ce894be626dcafe51e2390fc677","slot":"Rune","source":"https://vaal.tools/currency/medved_s_tending/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/b2d32cfa8e71c071.webp","vaal_image_sha256":"b2d32cfa8e71c0712f6f1ec609747b3ab465ff44091ed559d7006b5203efd7dc","vaal_page_sha256":"3f4528d341b2058d49f6d8ce4031113fc49ccb64745dfcbaa5d05d8884d545db"},"socketable:passion-of-aldur:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/ElementalConversionRuneFire.webp","source":"https://poe2db.tw/us/Passion_of_Aldur","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1443,"db_image_sha256":"a24d7b8105936b8262ac442b18ab9a601eba8755ca1223c2e418759d0129e09f","db_page_sha256":"e5668566da578493f5643fdac8ddfcf460766e2bc88dc93f82e0ec35cb9757f3","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneConvertFire","name":"Passion of Aldur","predecessor_sha256":"6b2b9f7d13ff0289f1b2aad7638678df28fdaa2476e0a43336d693faf1713c59","slot":"Rune","source":"https://vaal.tools/currency/passion_of_aldur/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/deba637bbb834b60.webp","vaal_image_sha256":"deba637bbb834b600354e15bf28ccaf9aad8797efca2774c43b96f649c4139c2","vaal_page_sha256":"7e963cc6c0a54c8d6ce005d25622f923384772c50b36f88a7420443a30c5d9ae"},"socketable:perfect-adept-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PerfectRuneDexterity.webp","source":"https://poe2db.tw/us/Perfect_Adept_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1384,"db_image_sha256":"faf05c00ebb98d6f6674288a4438e2a295efe0df4ee5383b60679ec49b5ac371","db_page_sha256":"d36a5ad8032c82e92eb286d57a840bc724f102b1a12f9b7897170aa4dd543c7e","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneDexterityPerfect","name":"Perfect Adept Rune","predecessor_sha256":"448ff9b6a62ac1f856225bd13fb6a16fa433526431943b331a9161faa7717e3f","slot":"Rune","source":"https://vaal.tools/currency/perfect_adept_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/da7e688bbd1ede1f.webp","vaal_image_sha256":"da7e688bbd1ede1fdf042413a8f30bdca4ad84591ffdf9c341af52abcf5275ac","vaal_page_sha256":"44b7a9f8e8726128e994c693613392c873dc4e4769701dd4b7f10109d038a81f"},"socketable:perfect-body-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PerfectRuneLife.webp","source":"https://poe2db.tw/us/Perfect_Body_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1377,"db_image_sha256":"7055a17710c1f63e863cbf5a9df0656822c3b37255a61f7b62cee3bc2a1f1873","db_page_sha256":"eae237b4d29eb2b71f61b62b1e5d8078c19e94fa856d5d56160db86beaa28be1","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneLifePerfect","name":"Perfect Body Rune","predecessor_sha256":"41b5f640fd1219e2e44c0644a0b6b7e5aebe609c0bde8da557dbc386cae7e025","slot":"Rune","source":"https://vaal.tools/currency/perfect_body_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/ff7dc9b4e805f725.webp","vaal_image_sha256":"ff7dc9b4e805f7257bee677206ef23d872a7b28248a9d58333b15b7dca7d58d2","vaal_page_sha256":"a9480144556d56a273c6f52c14682126585f10a0187defcf00a8682f4cac2262"},"socketable:perfect-charging-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/WardRegenerationPerfect.webp","source":"https://poe2db.tw/us/Perfect_Charging_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1395,"db_image_sha256":"409ff83a8e847cc6a59fd73764c9fb8eb4c63c6c16a324d4c6b36c10cbf93602","db_page_sha256":"a51aa75db7a142e6a7a82ca94683bbe9b65988a9f74ce5af14eab69a622839e6","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWard2Perfect","name":"Perfect Charging Rune","predecessor_sha256":"894b5c19b3a75b33dfc5218f16899fb1249afa9b6eb02e91832bf6be36218d60","slot":"Rune","source":"https://vaal.tools/currency/perfect_charging_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/57fcbd1858b66051.webp","vaal_image_sha256":"57fcbd1858b66051ef202e35dd38160877bd32038c48f8390742b6672357a04c","vaal_page_sha256":"ecedac266c9c7d44d7564a228b67c9d5efaa44f742005db6d95fa3fdde06d388"},"socketable:perfect-desert-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PerfectRuneFire.webp","source":"https://poe2db.tw/us/Perfect_Desert_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1373,"db_image_sha256":"c022b389700221b260059c9a9fcb91f05f34928e4960ebd4bbd706a97751c3ad","db_page_sha256":"80dcb8a27c8fcde85f833dbbe99d53489000b5ebcf4d4c588f77880802eb3149","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneFirePerfect","name":"Perfect Desert Rune","predecessor_sha256":"3a9ba0871fe14a61c1dece3acd0c29afe67a31fa55c43259aeedbad18133d2bb","slot":"Rune","source":"https://vaal.tools/currency/perfect_desert_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/0b6e975370f75c80.webp","vaal_image_sha256":"0b6e975370f75c8098ec791bfa4b7a7cdb35f26e18fc66c50507fef573f9ceff","vaal_page_sha256":"2b51886f73c1bcd4c2d0b11dc868dd7a5103e3d650a07320aa069e1007c2e4b6"},"socketable:perfect-glacial-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PerfectRuneCold.webp","source":"https://poe2db.tw/us/Perfect_Glacial_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1374,"db_image_sha256":"56eeb5f4932a1839a6161e0063769c1ecc1fd74734f928986b15e122a353ddf8","db_page_sha256":"17926c19d6e15b57822fc850502819eb4f2b398b3ff02b6e9a1567a6fa070cf0","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneColdPerfect","name":"Perfect Glacial Rune","predecessor_sha256":"e538f42db6d0be82bef2736dacecf1185e05cf1707add733d386d534cf676faf","slot":"Rune","source":"https://vaal.tools/currency/perfect_glacial_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/21b211f08f97e172.webp","vaal_image_sha256":"21b211f08f97e1729c98654ed2b095163af4f900a123e9a62fd2348ace86a84d","vaal_page_sha256":"aeb6a1b3cb3fde40165824c7c95e9dac2132b8ea2e013c036a83cdaecdfdd60d"},"socketable:perfect-inspiration-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PerfectRuneManaRecovery.webp","source":"https://poe2db.tw/us/Perfect_Inspiration_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1380,"db_image_sha256":"404c891fa304feade1dd8824e5ec6e6279cc4a4457a5d66ede152aca2c25e80c","db_page_sha256":"bb5f42e5639d3c9b34fc2113067becde38ccb27d71377f09584e3d68826c4c10","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneManaRecoveryPerfect","name":"Perfect Inspiration Rune","predecessor_sha256":"3935825d9a00ee2403dc07fce2277b09c70c272d43cb61d6db142b731078e45f","slot":"Rune","source":"https://vaal.tools/currency/perfect_inspiration_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/3cc2a7933a0049a7.webp","vaal_image_sha256":"3cc2a7933a0049a7a4eb134a9368b4489c6dd07d4a9a40bed1728981d2bde6b9","vaal_page_sha256":"6014d50c7262acf053957163734651d8a048632c6e4cc43f8caa6c0f16b66dcd"},"socketable:perfect-iron-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PerfectRuneEnhance.webp","source":"https://poe2db.tw/us/Perfect_Iron_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1376,"db_image_sha256":"0a09b46bf605391db8888399438e0481adb0633d739f611239d6656fa5ca7dee","db_page_sha256":"dfd59a87e9deb393f30c88cdb5760fe782d81cc1344179e2b075e7f6704b77da","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneEnhancePerfect","name":"Perfect Iron Rune","predecessor_sha256":"4c7cfaff4b00ba37e7104073e5b585666ba7cf5dd07aee53c6603886a237edd5","slot":"Rune","source":"https://vaal.tools/currency/perfect_iron_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/552bcd8128ee6868.webp","vaal_image_sha256":"552bcd8128ee6868f04f416b33ee8afb8d5c1df91885724433d0e9f2b5726a32","vaal_page_sha256":"2f071f77ef8d06af0198dbda04e7c994c1a851152d2ddbd7481b8c147b532e84"},"socketable:perfect-mind-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PerfectRuneMana.webp","source":"https://poe2db.tw/us/Perfect_Mind_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1378,"db_image_sha256":"31e2be22184a141ce3e9fc9a4a16ef7ecb5fc6d4b7445be827bd91a74abcce50","db_page_sha256":"9ac36f4ac186b774d411ce912ee41c23a86a53b65d4f89e4286593f2f7e3ac31","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneManaPerfect","name":"Perfect Mind Rune","predecessor_sha256":"c177f3ce8c3c4e63dbce14360eaa59f50f79c4fb9d07799de3fa611b6ff1463e","slot":"Rune","source":"https://vaal.tools/currency/perfect_mind_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/f3c78b1fd3ad4655.webp","vaal_image_sha256":"f3c78b1fd3ad4655af290f98f84edd3ef953aba8dff17e434edf9c2b4a0f1645","vaal_page_sha256":"1740a08966c734cb5fd99006c2398b702c19fde093b0cf29ea4bce83c18b45ae"},"socketable:perfect-rebirth-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PerfectRuneLifeRecovery.webp","source":"https://poe2db.tw/us/Perfect_Rebirth_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1379,"db_image_sha256":"cdfae7d53f5b2eda2fb6c37d9da7fd02c5054b731fc8f291d80c1b6bfe6359e4","db_page_sha256":"3a390b557c1237eeb91dfd9639b7db6a821e7d5c2b323d9e13f292eaa35e3a35","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneLifeRecoveryPerfect","name":"Perfect Rebirth Rune","predecessor_sha256":"756bfcea753d98b0507c32c0201c2e5814db07fadaff1298f58d756ec61a4b3e","slot":"Rune","source":"https://vaal.tools/currency/perfect_rebirth_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/8f9d068fa9a1e420.webp","vaal_image_sha256":"8f9d068fa9a1e42000adc99b802d5c7e3f9121649b20dc4edbb0aece54562ded","vaal_page_sha256":"89f8bec7b6617522d6d1fdcb73aa0bd4757bd9b3911b143ede309f7d90569e7d"},"socketable:perfect-resolve-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PerfectRuneIntelligence.webp","source":"https://poe2db.tw/us/Perfect_Resolve_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1385,"db_image_sha256":"34e564c40278225dcfe057d7bde020d66e6a93b919bb6626ec027fe49a42452a","db_page_sha256":"64cc7e3f83f65fb6466eafb80ab03ec5b1a4be6d8c8f36238fc8b25902718d72","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneIntelligencePerfect","name":"Perfect Resolve Rune","predecessor_sha256":"9ee2654d91443a9e1c9a901da2d65225ac13931f1af2bfaabec898fabf4976d8","slot":"Rune","source":"https://vaal.tools/currency/perfect_resolve_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/91b52147de3bf3c3.webp","vaal_image_sha256":"91b52147de3bf3c372bbd3c89f25d75a1e9875a17645080b4947c7f5fc7520c3","vaal_page_sha256":"bcaa570dd7b746659ee6eab731a5c11c447a730b7e6fa5fd7a1474b84cd9bd0f"},"socketable:perfect-robust-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PerfectRuneStrength.webp","source":"https://poe2db.tw/us/Perfect_Robust_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1383,"db_image_sha256":"157d7e28fb16ab621e17845076899259357445432cccee7142ae812a8424f165","db_page_sha256":"8f88c91d2955784b7b0915cea11ac6ede8959617c3c7813fac12dbd25acf28e0","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneStrengthPerfect","name":"Perfect Robust Rune","predecessor_sha256":"db5829083f540a4c94c42bc6e19c8004c3e6dca7f5a354456bdd7e56a77be578","slot":"Rune","source":"https://vaal.tools/currency/perfect_robust_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/b93266576d50002b.webp","vaal_image_sha256":"b93266576d50002b452bac3f99448cc305f7176ef781e3e2489dc35e98d671cc","vaal_page_sha256":"cf8eb3767c798c97ffa790c1eaa8b6917d16945868a8501d5909cbf1aaa295ed"},"socketable:perfect-stone-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PerfectRuneStun.webp","source":"https://poe2db.tw/us/Perfect_Stone_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1381,"db_image_sha256":"8958336bbdbe058fc8eecb1df000f07ddbefe70e97586ff81928e5a8ea896cf3","db_page_sha256":"6f14a3422c27de664c2c7b7885dcb073e8a1fde459cf69a245c895ce98d53921","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneStunPerfect","name":"Perfect Stone Rune","predecessor_sha256":"d0c35dc06090e9822c059ab487c78dfb2c14370adb812821dd729eeef3e16f9c","slot":"Rune","source":"https://vaal.tools/currency/perfect_stone_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/95f8a68bdb2d67db.webp","vaal_image_sha256":"95f8a68bdb2d67db1bdf683fb3bd491049d7d11a3b1c9f9a774102dfe28629bc","vaal_page_sha256":"88d70bda780d6c87e9e2250e027d6499355acb2ba2d554f63a39af7190e50504"},"socketable:perfect-storm-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PerfectRuneLightning.webp","source":"https://poe2db.tw/us/Perfect_Storm_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1375,"db_image_sha256":"f3702b24f100c231adf21b92d6d718828ff8ef42fce232b6625103ab1b2923fd","db_page_sha256":"9377204a8510e5802924c50ae4e43e6fc4a85edf1084787df5ca47d8282ee170","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneLightningPerfect","name":"Perfect Storm Rune","predecessor_sha256":"7c0465b353d17223b9ef0d2fded40f77cf966ac00d45cc70e6359a69ed507b50","slot":"Rune","source":"https://vaal.tools/currency/perfect_storm_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/3ec55a730e1d2c48.webp","vaal_image_sha256":"3ec55a730e1d2c48a39fa0ce18cc544cfdd5fd4d3294a36a69fe4f124f4c0652","vaal_page_sha256":"20aac6c70526326d85cca6339814ec9767b75c63cfc548168ff8a002f6acaeee"},"socketable:perfect-ward-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/AddedWardPerfect.webp","source":"https://poe2db.tw/us/Perfect_Ward_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1391,"db_image_sha256":"3a178cd5e7f0871b489e913dd2242ca2ed1b3f1013a2693ddcaa417117a5c9a4","db_page_sha256":"5356b3fcec30427327d7d97865c02bc976ddd03450dec703b84ab6937ea71e0d","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWard1Perfect","name":"Perfect Ward Rune","predecessor_sha256":"e9a615cc93fd5851e4bc9bcb75a9833dbad985c5d874267a73af01fea3e0204c","slot":"Rune","source":"https://vaal.tools/currency/perfect_ward_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/c34756c5e0920af9.webp","vaal_image_sha256":"c34756c5e0920af99aaf07d8d08b91b035333583598311bed49bd932b1bf2768","vaal_page_sha256":"11fca3b18dae24bddf54723a18f0288844bfb4085f295a8d5e9a57149b4b90c5"},"socketable:resolve-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/IntRune.webp","source":"https://poe2db.tw/us/Resolve_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1118,"db_image_sha256":"c8199a06eb771e05c0a0506b194da3d2ef4a914ac9550b5b65c3dea91e4c7740","db_page_sha256":"ecff12db7d033454ab46359a6bdea9145e20035f2b33115a42849d4513d4301c","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneIntelligence","name":"Resolve Rune","predecessor_sha256":"2626f9105d14e7e09aef4ed63f7c1de47c7a4f55462044a6e57ef1a18d9379bc","slot":"Rune","source":"https://vaal.tools/currency/resolve_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/1c81468419db03ec.webp","vaal_image_sha256":"1c81468419db03ecdc3a7b97ef34a71095fac3f7704f41d80377525235b57bb9","vaal_page_sha256":"a49dc98934cf625c5bac34b344b9b0f159e9a071ec80f71d4a8d5d7e520c9673"},"socketable:robust-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/StrengthRune.webp","source":"https://poe2db.tw/us/Robust_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1112,"db_image_sha256":"7d4fbe5c96f553cda91096403050802dc87f38c4686e7c2576bba2f0d2bb7cc3","db_page_sha256":"566f46140a619e2760bd9f6d8ddcdb055bd97f35b091b715f223c7fd118e8635","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneStrength","name":"Robust Rune","predecessor_sha256":"cbe41cc4590573dc5d2c86025fd08d405ca308ab0ea0668e2df9f63d82c755f0","slot":"Rune","source":"https://vaal.tools/currency/robust_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/592134619e14d98e.webp","vaal_image_sha256":"592134619e14d98eb34c2887fdb03330b0796830e91e91cfd8c0230ef3b56586","vaal_page_sha256":"75d7f82193cc5a4c219e35ba3b5d303c41d1ff198a21a8b2dccee35033db073f"},"socketable:rune-of-reach:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EarlyMythicRune11.webp","source":"https://poe2db.tw/us/Rune_of_Reach","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1436,"db_image_sha256":"2ba4e4e0c9d1ffbfb46a332209a38f18b252e1ee6644714be06bc23062cc0dd6","db_page_sha256":"52009bf1e4e2b22147e300a7d1579d4ae0513a6669f63828b2f7a7813e1cdb7f","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOfTheAncients24","name":"Rune of Reach","predecessor_sha256":"d43a5249770fe0e6556c1a797194c4eca16cbc92989a4c911e633b5ea18e5924","slot":"Rune","source":"https://vaal.tools/currency/rune_of_reach/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/7e848d0af0535438.webp","vaal_image_sha256":"7e848d0af05354383f34c5badc5464062de730bbbe9858e8ae4b6c21ccb55ee2","vaal_page_sha256":"ccbeb2687929444fa9e6cb8ee78a13c27330ca6d57639d4af544918a2c1d1ee3"},"socketable:rune-of-renown:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EarlyMythicRune5.webp","source":"https://poe2db.tw/us/Rune_of_Renown","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1430,"db_image_sha256":"fa7e62a84ee1c47e0db3687f4f72bf2887b52b85dcd61d7eec8a4519a220297e","db_page_sha256":"3229974e36325dd5cd351984efb1be1a8ec08a77785a3b41e42068f685dc1e4e","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOfTheAncients18","name":"Rune of Renown","predecessor_sha256":"926e8bb1ede818aecf2b99154bd89f290b616edf995b95951deb08cb5109f4d5","slot":"Rune","source":"https://vaal.tools/currency/rune_of_renown/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/6fd24f018a8d0159.webp","vaal_image_sha256":"6fd24f018a8d0159f1b3486e61cb1734dc401ab7f446fb0f06074920bd5e1c3a","vaal_page_sha256":"e21fa2a7efbbc5db06ff126b40648976b6fa31f9bbf012a3be9b66a8fd119a2c"},"socketable:rune-of-the-blossom:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EarlyMythicRune9.webp","source":"https://poe2db.tw/us/Rune_of_the_Blossom","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1434,"db_image_sha256":"04c278d0f645bb8225a12f67ca881e6acddec9fcaf2b3ba381f3887e03de5053","db_page_sha256":"2869f02b26bc11c8120a19c5477352407a49a8c2b53202e859a308e8a694b261","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOfTheAncients22","name":"Rune of the Blossom","predecessor_sha256":"0c7da1c939d35d7fb67ae0c338a112de6730cddadb877a10cd445262271eaa60","slot":"Rune","source":"https://vaal.tools/currency/rune_of_the_blossom/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/626891fc01e364da.webp","vaal_image_sha256":"626891fc01e364da7235a4ef14672172934ab967fe344f3e8725119aa6426f85","vaal_page_sha256":"7226ad4b15460e5d45eaec05e3ebb1580539a96936586a5337bb6aaee02c025b"},"socketable:rune-of-the-hunt:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EarlyMythicRune2.webp","source":"https://poe2db.tw/us/Rune_of_the_Hunt","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1427,"db_image_sha256":"a2549b165b2e3e10f00d7bcab078c3b56e2a3d93b0ee70d8f9d172519af46b8c","db_page_sha256":"85c0ab96debfaef8ddb19d9d4ed085b973d7a4221ca079d07206ae5146d64d3b","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOfTheAncients15","name":"Rune of the Hunt","predecessor_sha256":"ccc8e7ee82c28bace42094a7420016b80e152907d24a558957e840aa55af290a","slot":"Rune","source":"https://vaal.tools/currency/rune_of_the_hunt/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/48bd52bdd63fba31.webp","vaal_image_sha256":"48bd52bdd63fba313dc3728d8039c47c2191b66065b8934765f9923556c49a3a","vaal_page_sha256":"796d2676a8eff0f0e907c7ab69da02b13bf7ccf3ca0a4d7ae7ae404991cadc28"},"socketable:rune-of-the-prism:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EarlyMythicRune8.webp","source":"https://poe2db.tw/us/Rune_of_the_Prism","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1433,"db_image_sha256":"f50321e453549554e7c6e02ee0d13f5c97abf3eca75ef03ae0c9f36ed30d9c35","db_page_sha256":"d60bfa9d21ef3feab495a485f339b6906ef373e683d9c8f6d371654c6ea7f254","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOfTheAncients21","name":"Rune of the Prism","predecessor_sha256":"4906448e612221d55e9cc073aa9fd62352fa706504477fc50f7548a8c1c418b9","slot":"Rune","source":"https://vaal.tools/currency/rune_of_the_prism/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/088d97b9c581f919.webp","vaal_image_sha256":"088d97b9c581f9198d617fa42d5dc278bd375e456a979e2b608b3c6270e7f2d0","vaal_page_sha256":"caff338a2fc312e72ae86e68bf74e5d25b625199bc0c54207ed80c8fbb0c2d10"},"socketable:rune-of-vital-flame:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EarlyMythicRune12.webp","source":"https://poe2db.tw/us/Rune_of_Vital_Flame","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1437,"db_image_sha256":"7091cd9a5483b0cffe016a4845b0679f9e65a19080dc03d4c77e83d12077bdee","db_page_sha256":"6b8c4b4b93f2910ff1701c03e5a2777440d11db9c1a2a90b62ffbe0335fb69c7","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOfTheAncients25","name":"Rune of Vital Flame","predecessor_sha256":"6cec2b527e46210468ed99c31943c8b2b1845001a21c80fbfcf40711fb0f50a8","slot":"Rune","source":"https://vaal.tools/currency/rune_of_vital_flame/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/76b45458d6fdd004.webp","vaal_image_sha256":"76b45458d6fdd0047ffa8f7ba13b9b66d03e0d0ea0564e40977bb02d10df1b2c","vaal_page_sha256":"7ccf825747c6e01f1db6da8500585c1eefcf445db3eec0c85237a6bb121d5159"},"socketable:rune-of-vitality:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EarlyMythicRune1.webp","source":"https://poe2db.tw/us/Rune_of_Vitality","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1426,"db_image_sha256":"40e07f05445a49f883f31cadf555c726dc38281bf457ed930e5b52ede892aff1","db_page_sha256":"03ef780943e41bc50e5a79b73f551942d81a323cbc5084d5e75c82fe55d96ba3","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneOfTheAncients14","name":"Rune of Vitality","predecessor_sha256":"581b2f60b7fa7b7ca6c1eb9a6e6a6109e32c4480a90573023a8119ad9f76ee0c","slot":"Rune","source":"https://vaal.tools/currency/rune_of_vitality/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/8afb0a1df0bc915f.webp","vaal_image_sha256":"8afb0a1df0bc915ff9f358802034dd77e85c4a0de6f68cd96ef24648d842c91c","vaal_page_sha256":"b519967dc39acd30b81f26b7b897b513c8cca7619e6d94882b15aded17ddc0f2"},"socketable:saqawal-s-rune-of-erosion:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune8.webp","source":"https://poe2db.tw/us/Saqawals_Rune_of_Erosion","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1134,"db_image_sha256":"491edf4ad0df004a71b6901b1283a86a4b1a97d5671450338ef97575202d23c8","db_page_sha256":"0ee203c6d04c796ce7ca2950c3b46c332f0c7c8ffd90cd8188ce1a2a2f2e2ae4","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneSpecial12","name":"Saqawal's Rune of Erosion","predecessor_sha256":"902325cf9f2289b3636e1626d1ddadc8906f3d18a86aee8a26c28aaa27fb9d3a","slot":"Rune","source":"https://vaal.tools/currency/saqawal_s_rune_of_erosion/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/2476d76ab270e5ec.webp","vaal_image_sha256":"2476d76ab270e5ecad652be2e168a0098eae87024972840746fa14f9645ebc7d","vaal_page_sha256":"e39c8a5a1970fd165c1a1be2984f07410a0b713d2dbd59a02e145b301053d8f4"},"socketable:saqawal-s-rune-of-memory:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune7.webp","source":"https://poe2db.tw/us/Saqawals_Rune_of_Memory","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1133,"db_image_sha256":"5d1aa40e54be1267bfd86a79f53c266c3f4bf905d46f186fbb5fda5b7dd2d5dc","db_page_sha256":"f9c28b114fd82c885fc9b00028785450302b79ae4bc16155a0776def0be84d54","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneSpecial11","name":"Saqawal's Rune of Memory","predecessor_sha256":"8e6200e1d12af8e7741a7bcfa7a806e4041237cc4784a46bd652da105388d809","slot":"Rune","source":"https://vaal.tools/currency/saqawal_s_rune_of_memory/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/90bd6b1614545478.webp","vaal_image_sha256":"90bd6b1614545478fb5dd60032fea9d693ccbde4e8206af454ec8f5a3780c752","vaal_page_sha256":"264ee983755735cead222bd978815845ea0a30e18a792681a1b5fb8cf7dafaca"},"socketable:serle-s-triumph:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRune2.webp","source":"https://poe2db.tw/us/Serles_Triumph","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1448,"db_image_sha256":"687016347a02d8ce253c04fa128374ca9af276f23024ed386996aaad1a2edc14","db_page_sha256":"51ad602c26586d1e17a1506f33163bb760b147e9de256a5a5f1d3a7670932660","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWarpingAdditionalSuffix","name":"Serle's Triumph","predecessor_sha256":"73a6eff529484eb8fc0faf246b9ed866f85020a1adaaf695ec697db450045e23","slot":"Rune","source":"https://vaal.tools/currency/serle_s_triumph/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/d919ef71399d9ff9.webp","vaal_image_sha256":"d919ef71399d9ff9be7616f110a520b318446b63f35897fa87039d137e7d24d0","vaal_page_sha256":"239f838378aff232a2f4128b03faab428a03c4c50ebf7a67fb84366f1ffdbc93"},"socketable:tempered-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/PhyDmgRune.webp","source":"https://poe2db.tw/us/Tempered_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1121,"db_image_sha256":"f745d82a73d8e30b95190eb4020fa234519d9a0fe4634bd74f361c17c2ca0c4b","db_page_sha256":"0a95f45436393d78f46e8ce2bc33b84012c0a239fb2ca44182bb65b5e993a276","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RunePhysical","name":"Tempered Rune","predecessor_sha256":"35dd861f5238156ed725050cd62c210cfd706f0a2791b261bc8a6aac9f29c79e","slot":"Rune","source":"https://vaal.tools/currency/tempered_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/a33c0832caceecd4.webp","vaal_image_sha256":"a33c0832caceecd4576a13251445ec1103fc042b39330abd29d65622d33eb7ef","vaal_page_sha256":"a7d8d55a1130e7559464c65e0631e74c12674eb4d2585ab725f922f40465a999"},"socketable:thane-girt-s-rune-of-wildness:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune15.webp","source":"https://poe2db.tw/us/Thane_Girts_Rune_of_Wildness","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1141,"db_image_sha256":"a2187e294038f3f61080636a474e95eb3a6250a163a49581932ed9bb5ffa8de7","db_page_sha256":"109dd58f2e7a5625577799f74f6541a068d69352397581fd7ffcdf82e4957119","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneSpecial19","name":"Thane Girt's Rune of Wildness","predecessor_sha256":"cbe83ee1f76710715b50d00a96f5dbb766dbb7914e2ccb1535ba31edd874d473","slot":"Rune","source":"https://vaal.tools/currency/thane_girt_s_rune_of_wildness/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/955ced870396df43.webp","vaal_image_sha256":"955ced870396df43a73c3224211f095e0634b7cf892e15e5ca856f3abc0ccf49","vaal_page_sha256":"69a2cc4854d3fbfee77bbddc7c134d517109a4b81f7a28ccae3e528919f3da5f"},"socketable:thane-grannell-s-rune-of-mastery:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune12.webp","source":"https://poe2db.tw/us/Thane_Grannells_Rune_of_Mastery","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1138,"db_image_sha256":"b4db7ff8fcd9f3f61cf26741e531eb8494573ba47428324935ac924a560e3d3c","db_page_sha256":"d7265040de8f4f90569b7b1cc452d567c2efe9bee1e3c22b92fb3279a47747be","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneSpecial16","name":"Thane Grannell's Rune of Mastery","predecessor_sha256":"7c82d929645e6e200ffb6a7cf576b5b5ef994fdc7e82e14d61f209fc1fd34b08","slot":"Rune","source":"https://vaal.tools/currency/thane_grannell_s_rune_of_mastery/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4dd6d13acb9f4127.webp","vaal_image_sha256":"4dd6d13acb9f4127305ef746ef65600949df429125cac5dc3e492f9c010424ce","vaal_page_sha256":"24471763feda893bcaa3aa71780aa1cf78c129d3a78c540d54837944a1588a9d"},"socketable:thane-leld-s-rune-of-spring:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune19.webp","source":"https://poe2db.tw/us/Thane_Lelds_Rune_of_Spring","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1145,"db_image_sha256":"aa5899853aae81d60d73fd1fd9c10ee8fbc9c2ab5722f465ccdf5b49acb12819","db_page_sha256":"1baff22d10297c7c5c1ab7917600aa6c937c04a9d81f8efd191776fbb0e34fb5","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneSpecial23","name":"Thane Leld's Rune of Spring","predecessor_sha256":"ba3e406f816697fffc58fedb5af94c5f759f3fa8021660c6a395109ef78016b0","slot":"Rune","source":"https://vaal.tools/currency/thane_leld_s_rune_of_spring/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/7ba4bc6a547953db.webp","vaal_image_sha256":"7ba4bc6a547953db67ee2b9df2cefe3b679a9b5570dec907ac18a8ed11989bb9","vaal_page_sha256":"dbf7d5fc525e6189fb49a34b0ab4063ad381edd954f10ffce0957fcf779b928f"},"socketable:thane-myrk-s-rune-of-summer:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune17.webp","source":"https://poe2db.tw/us/Thane_Myrks_Rune_of_Summer","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1143,"db_image_sha256":"f31336cbfbe36c2377e2531a53ad139848023324fed7ffecbdd6ebff38b3b5a2","db_page_sha256":"7a44fc39938d07a769007b7914c7761244687ed5016572f54965b48b88a953e3","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneSpecial21","name":"Thane Myrk's Rune of Summer","predecessor_sha256":"0858361c41d0cfc74ec357b2b40e4f2407e934b8afb627f8157f45a53318844a","slot":"Rune","source":"https://vaal.tools/currency/thane_myrk_s_rune_of_summer/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/d23ad4b6d691b2d7.webp","vaal_image_sha256":"d23ad4b6d691b2d71cc9a67c67c44562aa715cba75fe9fea5d1936f2989340b7","vaal_page_sha256":"af4c8ca1286c69b1f0316366148f31393ab1daf4350cf388ac21b7bc10f8c1f8"},"socketable:the-greatwolf-s-rune-of-claws:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune20.webp","source":"https://poe2db.tw/us/The_Greatwolfs_Rune_of_Claws","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1146,"db_image_sha256":"7dd8511105afe06849a335169ed09335c6e06134ba4201e937d38d6ecd8095c3","db_page_sha256":"66dc6fef3d14e319830f356d34018cd28821833146c85bbc42a2a60d93642e08","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneSpecial24","name":"The Greatwolf's Rune of Claws","predecessor_sha256":"3a0935dfa843dcfe31c5beb11aea105d51c0afa4c69f880e790847f23cfd9909","slot":"Rune","source":"https://vaal.tools/currency/the_greatwolf_s_rune_of_claws/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/d0af358ef44e06d5.webp","vaal_image_sha256":"d0af358ef44e06d501ea3b4913e657442219e00ec2f3a9e0b8362a36ec99df69","vaal_page_sha256":"9783207dc1edd3d40f650b0b054b66a9ea47d8fe9e87d40514a27ed813129534"},"socketable:the-greatwolf-s-rune-of-willpower:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Runes/NewRune21.webp","source":"https://poe2db.tw/us/The_Greatwolfs_Rune_of_Willpower","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1147,"db_image_sha256":"5862ed87eceffd64d31947a8aaf8f98fdd95416b105ea538c444acd097b1c314","db_page_sha256":"8b182eb73c1c1b7238972ee8de530634891751fdc77a50b8ed61d24fdc0a8599","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneSpecial25","name":"The Greatwolf's Rune of Willpower","predecessor_sha256":"b3ffc853156c6a294528846a724b8f899025a401c2a366c97068e63f1022a8a0","slot":"Rune","source":"https://vaal.tools/currency/the_greatwolf_s_rune_of_willpower/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/87291936fd46da90.webp","vaal_image_sha256":"87291936fd46da90d9e396ac86c8f0db61f0924ba5abedbfa0cc739b179ae1c1","vaal_page_sha256":"4a20d45566f4c28437b2d1d080289f080f65617b5ccd5c2346046ff351e94e31"},"socketable:uhtred-s-sidereus:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneTime.webp","source":"https://poe2db.tw/us/Uhtreds_Sidereus","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1451,"db_image_sha256":"6f442d7abdf9d3e883204daaf176a727d3ea88062c85b238b124e8374249021a","db_page_sha256":"4531ea9ffb64d77ee42955c8a0a6e915ff4d3593618b1118f3f98a44e0b4311c","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWarpingTimeInfluence","name":"Uhtred's Sidereus","predecessor_sha256":"60a311c1462701721a4f97c6ce3e1b2b7496e6cc026d3075995cde1d8b96f3aa","slot":"Rune","source":"https://vaal.tools/currency/uhtred_s_sidereus/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/111bd55fdb454a7f.webp","vaal_image_sha256":"111bd55fdb454a7fea3e05902894116c2867524cc8a8f0e8822cb1efe6d6710d","vaal_page_sha256":"05154da628434c02527b1ba656738538e0f50f5918451b92cb2082ff54a3773a"},"socketable:vorana-s-carnage:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRunePhysical.webp","source":"https://poe2db.tw/us/Voranas_Carnage","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1453,"db_image_sha256":"f86023269710743754a263fe0cd87b66e8ae2955fabd9efb81cdf2659eb7f59f","db_page_sha256":"b84fb1eca9d533a2b109801d8b518b52aa3b4027fdf8489521cc17600c7f2589","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWarpingBerserkerInfluence","name":"Vorana's Carnage","predecessor_sha256":"4bb6363199e9b4eb6b87b65faba35bd4cf0879e6d87e4c1ad7d3837a53eb11b0","slot":"Rune","source":"https://vaal.tools/currency/vorana_s_carnage/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/2fd978b80b44c43a.webp","vaal_image_sha256":"2fd978b80b44c43a6584d72d048ee0228d7b5ceb25efae04321bbf155f9e7144","vaal_page_sha256":"09fbc7845fcdfa08fe7cd3a02929d5435c79f13b0b98196a4c38caed05f905c7"},"socketable:ward-rune:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/AddedWardNormal.webp","source":"https://poe2db.tw/us/Ward_Rune","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1389,"db_image_sha256":"ab473d5d79c00a7476e98f1f922123cd18dca6dfefa06224eac7a124cfb59685","db_page_sha256":"a8220d28288ca0eba866f94f92ba4bd9288ba56c38a8e37c62f2386ddcfa02b2","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWard1Normal","name":"Ward Rune","predecessor_sha256":"aad3d8c86b60e3052c94faea8a3abc4b190492bcc7444425f49dbde5f25d134a","slot":"Rune","source":"https://vaal.tools/currency/ward_rune/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/61c9cdfb9bcf4392.webp","vaal_image_sha256":"61c9cdfb9bcf4392f22e2184273d1fa8f46576ae305921f9db2eb4bbe17d362c","vaal_page_sha256":"fc47620e1b6b0a163ef4501c5b1cb08a40a75af170e67b7d87e642f2793ec8b8"},"socketable:warding-rune-of-annihilation:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard16.webp","source":"https://poe2db.tw/us/Warding_Rune_of_Annihilation","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1406,"db_image_sha256":"7fdb72f6347d4950bdfd6edd6d0385385d600b3237d3f2471123d849df9a8040","db_page_sha256":"f537d91906128cf251f9cb173b3e6cf47ae7d01f310d96d35dd28fb43afdca10","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWardSpecial16","name":"Warding Rune of Annihilation","predecessor_sha256":"a5cc80562042e62f8bf18ab908d6d20780738274417c02fb70d1e836386390c8","slot":"Rune","source":"https://vaal.tools/currency/warding_rune_of_annihilation/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/82d34174c51d14c1.webp","vaal_image_sha256":"82d34174c51d14c13a81ef970138f8cf5aec23e35583ccabf7b171e0a93fa26d","vaal_page_sha256":"927025f3b8fbaa9b4d93f372a863a85f406cd538c0282d2dbd32286dd8a23011"},"socketable:warding-rune-of-armature:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard18.webp","source":"https://poe2db.tw/us/Warding_Rune_of_Armature","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1407,"db_image_sha256":"ce924511516efc3312a43f9e4b6b1430ba2aea45cdf5857732311c631d346d25","db_page_sha256":"1db95d8546b9719b87a051e74883f4eabe8fd0f0a6ad8f5416a0390ac60a6c6d","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWardSpecial18","name":"Warding Rune of Armature","predecessor_sha256":"ffca1716d8d7befc79c55ada03719f44efb72de54a479b6a89f4e94060e5850c","slot":"Rune","source":"https://vaal.tools/currency/warding_rune_of_armature/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/cb0b40e0b1753081.webp","vaal_image_sha256":"cb0b40e0b17530816486e145ba369ef6e00987f60ef58631b0499c3b10701547","vaal_page_sha256":"5266f8f0c7c98908f4ea31dac615fa74a2905713071bbcd600cfa59741c3505e"},"socketable:warding-rune-of-courage:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard9.webp","source":"https://poe2db.tw/us/Warding_Rune_of_Courage","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1401,"db_image_sha256":"1f6489d62b40b95755fb550e7b28d8e0948a73463144b699dc32c0f90b2956c9","db_page_sha256":"20a4b7d7ab19ef66fbc74d7f319050638373871eef864ef6de90e318c8a13fc9","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWardSpecial9","name":"Warding Rune of Courage","predecessor_sha256":"ccb9887fe9d9620e613c7a7cd9f50239048958cf2ef94ac13eec5372e62c3ab0","slot":"Rune","source":"https://vaal.tools/currency/warding_rune_of_courage/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/e729503642045f16.webp","vaal_image_sha256":"e729503642045f166ed378683cf7df4c314fb735666c2437bdddc8bfb461716e","vaal_page_sha256":"f2765a1f3148b2b4606f62f3176afebb49d9857e1dc50a836f2cb2190084ef02"},"socketable:warding-rune-of-desperation:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard4.webp","source":"https://poe2db.tw/us/Warding_Rune_of_Desperation","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1399,"db_image_sha256":"87939996230795e6c758cadbd14d082196f641beb7af6f574d2ee12c3dbd55b1","db_page_sha256":"7bc9699d8a362892d2587e3722cd0af52552366de8894f3bac34b66a33e5c722","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWardSpecial4","name":"Warding Rune of Desperation","predecessor_sha256":"9a3b489f2a3b7ec9635d63ee83f3e27ecc742a077fbaefc36080cea01374b5d9","slot":"Rune","source":"https://vaal.tools/currency/warding_rune_of_desperation/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/969ba0d9d7295cd5.webp","vaal_image_sha256":"969ba0d9d7295cd5a410bd13b3899f417ed4d247222c8d1e8c742a19aaa2d396","vaal_page_sha256":"5e89bc772954a8c5d28579ad781f631c3b9858d81065315738c578adfa272a28"},"socketable:warding-rune-of-disintegration:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard3.webp","source":"https://poe2db.tw/us/Warding_Rune_of_Disintegration","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1398,"db_image_sha256":"1ce1f43ed110c6daec56f997b785f81762b546eceb4feef10ce22b896f8423f1","db_page_sha256":"ba5905afcfe7ca08eedbacc097bd4085158fc86f4f6559be8993941dd9866c8f","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWardSpecial3","name":"Warding Rune of Disintegration","predecessor_sha256":"c344178eb2cf77a105fdaa989df53f67724acd1b67d7e031753d75e7a617faef","slot":"Rune","source":"https://vaal.tools/currency/warding_rune_of_disintegration/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/6d2eefeb0676b381.webp","vaal_image_sha256":"6d2eefeb0676b3813148aa76193da5fb0af561e6b81f6f6a58e93adfd08cf398","vaal_page_sha256":"fef335dda735d407e16086361fdeb2739d80ec5ae0f13dae3477a7c391788e61"},"socketable:warding-rune-of-glancing:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard13.webp","source":"https://poe2db.tw/us/Warding_Rune_of_Glancing","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1403,"db_image_sha256":"9c1d94207bd36ef596cb5c569282355357be68e2f20b0c5cb7480b9bd81e7b7e","db_page_sha256":"58a8768de6c525d1c80a4bdb477b64e0f430ca68d1afe4ee097aec719c9605ab","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWardSpecial13","name":"Warding Rune of Glancing","predecessor_sha256":"111f1e2e4ed934bfdac3966e4a4353452daa1ed9b746544125af659cc4ddba38","slot":"Rune","source":"https://vaal.tools/currency/warding_rune_of_glancing/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/91c87242bc3efe0a.webp","vaal_image_sha256":"91c87242bc3efe0a71c88a8f9aac43dac27a42ec5e4b88a698df6f2c43ae1e72","vaal_page_sha256":"54e1b4bd991522312d243e8221fbf18540ba6631e3a573af8cfcbc77711c3d1a"},"socketable:warding-rune-of-heart:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard14.webp","source":"https://poe2db.tw/us/Warding_Rune_of_Heart","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1404,"db_image_sha256":"2b0c0ec2872300274a6e9efccbf5ddec7241e354e911d21721528eae2b14c300","db_page_sha256":"173baba71669298e304897b5dc22bb0db5c01c3869321c3eaebc8ac982379d35","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWardSpecial14","name":"Warding Rune of Heart","predecessor_sha256":"ca769350df2ca1be6bc08436348e7c0fe64d64af666638cfb2d28635d8b3bab8","slot":"Rune","source":"https://vaal.tools/currency/warding_rune_of_heart/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/b4d3289de3f86ee1.webp","vaal_image_sha256":"b4d3289de3f86ee12760d4876eb47838d52882a6829c33603a4a49a21503d6eb","vaal_page_sha256":"2884a55c2971e5e9d2b5001dde830739c5a6329f4fbef56aa6b199f35e323910"},"socketable:warding-rune-of-hollowing:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard24.webp","source":"https://poe2db.tw/us/Warding_Rune_of_Hollowing","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1412,"db_image_sha256":"a9209c57758680218a87076c9c12b21fcdcfd0f08d4fc098efc8a81c4fc3d097","db_page_sha256":"c4b2432ecd1d4f99841dcf3bbc212cd35ef1f60bc4456db2a482b3a6ada5de09","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWardSpecial24","name":"Warding Rune of Hollowing","predecessor_sha256":"7784d44d5298199f3d6f137a47da3a5447904c42890cfb0f1589d62c30c0a243","slot":"Rune","source":"https://vaal.tools/currency/warding_rune_of_hollowing/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/3ceaf57c47a2ad94.webp","vaal_image_sha256":"3ceaf57c47a2ad944a8aa2d88caa962766245a6ee8b2fd5900e556916979ec2d","vaal_page_sha256":"2e3c6e4fd0c3cb6e584643ba1a17d5a4d97a5d4fc7fff3f5ee3b9021e11637c1"},"socketable:warding-rune-of-nourishment:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard15.webp","source":"https://poe2db.tw/us/Warding_Rune_of_Nourishment","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1405,"db_image_sha256":"cc658b770026db7a2f8c2c907f5e1bac154b9be704500428410ea021ff131eb7","db_page_sha256":"672780ae04a06a5afc1abec4d35a3997b2c272e98f54e73cc4a2c483b4891e9c","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWardSpecial15","name":"Warding Rune of Nourishment","predecessor_sha256":"b1f0efd782897f4c8e75e34ccf38de4f33111785d373f0468b26992f458dd683","slot":"Rune","source":"https://vaal.tools/currency/warding_rune_of_nourishment/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/dcba38378938296b.webp","vaal_image_sha256":"dcba38378938296b24505dae320fba4547705df9c145304f835ed46bef1b8d03","vaal_page_sha256":"f16413ce3ca5768ee5d208aeb4368129e1d6eac927ac498a8642e3f8aaa53ac1"},"socketable:warding-rune-of-obsession:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard19.webp","source":"https://poe2db.tw/us/Warding_Rune_of_Obsession","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1408,"db_image_sha256":"4520c15a3cebe5fc71cb01c73eb0e900361261383d95af87b6d8c80dc1f402e7","db_page_sha256":"67250e81dcffcf7cd6445d565125e29509f913eb4fb246156a8f66682a043be6","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWardSpecial19","name":"Warding Rune of Obsession","predecessor_sha256":"bf3b04a76e4a24d714fbdf633da9de2d4a2e60c9ab1f1352bc069e6a80ea1014","slot":"Rune","source":"https://vaal.tools/currency/warding_rune_of_obsession/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/3ff8d23956401db3.webp","vaal_image_sha256":"3ff8d23956401db381d1609103561c34f620c81b5e588967e6d443450ea4425a","vaal_page_sha256":"eda7dbcf521db0941aef6309ff8eedf074490c2a0ad9f0e89922621d705585ba"},"socketable:warding-rune-of-protection:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard2.webp","source":"https://poe2db.tw/us/Warding_Rune_of_Protection","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1397,"db_image_sha256":"688816507f7281dbc533dbd385fe723d4edd04e815471f650d43d13d2b670bac","db_page_sha256":"2d97a7347f5c1a9ef9844195b41948c41d2ca4d0897b80a39555c550326e4a75","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWardSpecial2","name":"Warding Rune of Protection","predecessor_sha256":"b34645ddcd3dccd40e3a62754657d538130eaf82db3e8462e88ba1208c024a87","slot":"Rune","source":"https://vaal.tools/currency/warding_rune_of_protection/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/7395a74d2110f818.webp","vaal_image_sha256":"7395a74d2110f818ab1aa74cf5ae76d73024e20591cad0d92d8f6199d6f67d3b","vaal_page_sha256":"0f1391747ebb6e58c94784f7a003090046bc06790da80dfdd89ebd48227e2aae"},"socketable:warding-rune-of-reinforcement:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard1.webp","source":"https://poe2db.tw/us/Warding_Rune_of_Reinforcement","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1396,"db_image_sha256":"8364016993340610f70d99fdcd90cee373ea05a0a460700a96aff8ad951a76b2","db_page_sha256":"998e81d60aea2fb1014d3f8e79d77eca99e5765741396ff8a0128e2ba4297b20","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWardSpecial1","name":"Warding Rune of Reinforcement","predecessor_sha256":"4dd9ededae18b6d97c68590635167c5fe469f226e7f7968f9d121f3e294d6c0b","slot":"Rune","source":"https://vaal.tools/currency/warding_rune_of_reinforcement/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/e57a06b1a3a00bf5.webp","vaal_image_sha256":"e57a06b1a3a00bf52431c287744549b4ff53bcb1bc0e3a6e0a3710dbab754265","vaal_page_sha256":"0a800c4dce291c703d0532d439f6e6fbc8615c692679d30bc6ffdc59bf68e9f9"},"socketable:warding-rune-of-salvaging:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard21.webp","source":"https://poe2db.tw/us/Warding_Rune_of_Salvaging","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1410,"db_image_sha256":"e4c7c3b5434722ecb591963e4ee6369c52384f097df7ba119f6321eb8adbb27b","db_page_sha256":"e04c3e40ea6a4215a7d7eb9df0d3122b3bacc1f05e0bd5c204d5ba5fa969d857","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWardSpecial21","name":"Warding Rune of Salvaging","predecessor_sha256":"c5816baea6ab04883f4d4adaefb73d8a2a64e0d1e940faa8efd2f0535270b2f8","slot":"Rune","source":"https://vaal.tools/currency/warding_rune_of_salvaging/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/b37255c5df8082c4.webp","vaal_image_sha256":"b37255c5df8082c4dfde10cd69f42e643fbeeddff6670c94dc9eff66fe309380","vaal_page_sha256":"886587d8712deeb7bf40b113ef9e22fab451158d63c7f8b6f6ad0a3f8a0eb61b"},"socketable:warding-rune-of-stability:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard10.webp","source":"https://poe2db.tw/us/Warding_Rune_of_Stability","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1402,"db_image_sha256":"00a62d28856b7ac75959832c945508e0a5aadfceec3c1f90ad941d935abc162d","db_page_sha256":"145f32ffa74e40058f27c04c7a6cb3b8f4f24d5f5eb148f119d68d160912b00a","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWardSpecial10","name":"Warding Rune of Stability","predecessor_sha256":"d50bfb4d680e00c5ca50aa1fe2ff97326c1e96a919905c65564b40446670026e","slot":"Rune","source":"https://vaal.tools/currency/warding_rune_of_stability/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/2ead868e812785a2.webp","vaal_image_sha256":"2ead868e812785a2dcb5ab3623830a1d952e4e0017f3cb034c56bb548c675bfc","vaal_page_sha256":"217d08dbb376f1fb6d436a2196e96d20214ce5710ea3932bc7b84833620d5b4f"},"socketable:warding-rune-of-symbiosis:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/RunicWard8.webp","source":"https://poe2db.tw/us/Warding_Rune_of_Symbiosis","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1400,"db_image_sha256":"111207dd09f019795a763773f4e5cf185c9cd3749f1c193401a6bb2a191d2bee","db_page_sha256":"915a93d527bf73a59e1d9dbfcd7f95fb1f41f3cec1c5542ef0a06a743a0aabe1","full_alpha_equal":true,"metadata":"Metadata/Items/SoulCores/RuneWardSpecial8","name":"Warding Rune of Symbiosis","predecessor_sha256":"472d9e08be6c3f3e62607e7d798977a0cf28b7212aacc778af2403121531c56c","slot":"Rune","source":"https://vaal.tools/currency/warding_rune_of_symbiosis/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/12f9adb7696b489e.webp","vaal_image_sha256":"12f9adb7696b489e1f894f60b9c0c62380e8a87bd46c7502615c7bb3266110f5","vaal_page_sha256":"4b7847b4c583ab11aaac219493fb2d88d4e8dd99abe2a9767ba79d35749dc30f"}});
    const CURRENT_LEGACY_RUNE_101_ART_IDS=["socketable:legacy-of-adonia-s-ego:regular","socketable:legacy-of-aegis-aurora:regular","socketable:legacy-of-alkem-eira:regular","socketable:legacy-of-amor-mandragora:regular","socketable:legacy-of-ashrend:regular","socketable:legacy-of-blackbraid:regular","socketable:legacy-of-bluetongue:regular","socketable:legacy-of-brain-rattler:regular","socketable:legacy-of-bramblejack:regular","socketable:legacy-of-briarpatch:regular","socketable:legacy-of-briskwrap:regular","socketable:legacy-of-brynhand-s-mark:regular","socketable:legacy-of-bushwhack:regular","socketable:legacy-of-candlemaker:regular","socketable:legacy-of-chernobog-s-pillar:regular","socketable:legacy-of-crown-of-thorns:regular","socketable:legacy-of-cursecarver:regular","socketable:legacy-of-deathblow:regular","socketable:legacy-of-deidbell:regular","socketable:legacy-of-dionadair:regular","socketable:legacy-of-duality:regular","socketable:legacy-of-dunkelhalt:regular","socketable:legacy-of-dusk-vigil:regular","socketable:legacy-of-erian-s-cobble:regular","socketable:legacy-of-ervig-s-cane:regular","socketable:legacy-of-ezomyte-peak:regular","socketable:legacy-of-facebreaker:regular","socketable:legacy-of-foxshade:regular","socketable:legacy-of-gatecrasher:regular","socketable:legacy-of-greentusk:regular","socketable:legacy-of-greymake:regular","socketable:legacy-of-horns-of-brynden:regular","socketable:legacy-of-hrimnor-s-hymn:regular","socketable:legacy-of-ironbound:regular","socketable:legacy-of-keeper-of-the-arc:regular","socketable:legacy-of-legionstride:regular","socketable:legacy-of-mj-lner:regular","socketable:legacy-of-northpaw:regular","socketable:legacy-of-oaksworn:regular","socketable:legacy-of-obern-s-bastion:regular","socketable:legacy-of-olrovasara:regular","socketable:legacy-of-quill-rain:regular","socketable:legacy-of-redbeak:regular","socketable:legacy-of-rondel-de-ezo:regular","socketable:legacy-of-runeseeker-s-call:regular","socketable:legacy-of-serle-s-grit:regular","socketable:legacy-of-seske-s-spoon:regular","socketable:legacy-of-shiversting:regular","socketable:legacy-of-starkonja-s-head:regular","socketable:legacy-of-svalinn:regular","socketable:legacy-of-the-fallen-formation:regular","socketable:legacy-of-the-knight-errant:regular","socketable:legacy-of-the-sentry:regular","socketable:legacy-of-the-vile-knight:regular","socketable:legacy-of-trampletoe:regular","socketable:legacy-of-trenchtimbre:regular","socketable:legacy-of-twisted-empyrean:regular","socketable:legacy-of-wings-of-caelyn:regular","socketable:legacy-of-winter-s-bite:regular","socketable:legacy-of-wulfsbane:regular"];
    const CURRENT_LEGACY_RUNE_101_NEW_IDS=["socketable:legacy-of-adonia-s-ego:regular","socketable:legacy-of-alkem-eira:regular","socketable:legacy-of-amor-mandragora:regular","socketable:legacy-of-ashrend:regular","socketable:legacy-of-blackbraid:regular","socketable:legacy-of-brain-rattler:regular","socketable:legacy-of-bramblejack:regular","socketable:legacy-of-briarpatch:regular","socketable:legacy-of-briskwrap:regular","socketable:legacy-of-brynhand-s-mark:regular","socketable:legacy-of-bushwhack:regular","socketable:legacy-of-candlemaker:regular","socketable:legacy-of-chernobog-s-pillar:regular","socketable:legacy-of-crown-of-thorns:regular","socketable:legacy-of-cursecarver:regular","socketable:legacy-of-deathblow:regular","socketable:legacy-of-deidbell:regular","socketable:legacy-of-dionadair:regular","socketable:legacy-of-duality:regular","socketable:legacy-of-dunkelhalt:regular","socketable:legacy-of-dusk-vigil:regular","socketable:legacy-of-erian-s-cobble:regular","socketable:legacy-of-ezomyte-peak:regular","socketable:legacy-of-facebreaker:regular","socketable:legacy-of-foxshade:regular","socketable:legacy-of-greymake:regular","socketable:legacy-of-hrimnor-s-hymn:regular","socketable:legacy-of-ironbound:regular","socketable:legacy-of-keeper-of-the-arc:regular","socketable:legacy-of-legionstride:regular","socketable:legacy-of-mj-lner:regular","socketable:legacy-of-northpaw:regular","socketable:legacy-of-oaksworn:regular","socketable:legacy-of-obern-s-bastion:regular","socketable:legacy-of-olrovasara:regular","socketable:legacy-of-quill-rain:regular","socketable:legacy-of-rondel-de-ezo:regular","socketable:legacy-of-serle-s-grit:regular","socketable:legacy-of-starkonja-s-head:regular","socketable:legacy-of-svalinn:regular","socketable:legacy-of-the-knight-errant:regular","socketable:legacy-of-the-sentry:regular","socketable:legacy-of-the-vile-knight:regular","socketable:legacy-of-trampletoe:regular","socketable:legacy-of-trenchtimbre:regular","socketable:legacy-of-twisted-empyrean:regular","socketable:legacy-of-wings-of-caelyn:regular","socketable:legacy-of-wulfsbane:regular"];
    for(const id of CURRENT_LEGACY_RUNE_101_NEW_IDS)CURRENT_SOCKETABLE_101_ART[id].art.shared_with=CURRENT_LEGACY_RUNE_101_ART_IDS.filter(peer=>peer!==id);
    Object.assign(CURRENT_SOCKETABLE_101_ART,{"socketable:ancient-rune-of-dueling:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune2.webp","source":"https://poe2db.tw/us/Ancient_Rune_of_Dueling","version":"1.0.1","width":108,"height":108,"shared_with":["socketable:ancient-rune-of-blades:regular"]},"currency_id":1414,"metadata":"Metadata/Items/SoulCores/RuneOfTheAncients2","name":"Ancient Rune of Dueling","slot":"Rune","predecessor_sha256":"ab18609e971ac2b87c4d678000075a801f532977f432fcfaee4732c2626d0780","source":"https://vaal.tools/currency/ancient_rune_of_dueling/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/debd31434ca81c97.webp","vaal_image_sha256":"debd31434ca81c97f19a463cd78b405edfcc046739bcd66cbc5658f135a71997","vaal_page_sha256":"6804b98acb12c3cbaaec55f95f726c7aca5a10585c2388f2e062c24502411b52","db_image_sha256":"305206afa4464419b9f8fd54f5a049221a70c217c864881193c38fd86c8dd430","db_page_sha256":"3052a412c6bbf499856a92427ecf994aa1171f34c5bea21bb57a21fe927b9a72","full_alpha_equal":true,"shared_alpha_sha256":"6dc4d74a10edba9413c4f2b074dcdf3fd9c6546df2d9ef60501b2dd035a4eca6","third_source":"https://pathofmuffins.com/socketables/ancient-rune-of-dueling","third_source_sha256":"831b3c924e38da01342ca6fbf682a886ff00befee076383025c49d2b4220c5ad","third_source_version":"1.0.1","third_source_steam_build":27637013,"third_image":"https://pathofmuffins.com/img/s/128/game/2ditems/currency/expedition2/endgamerune2.webp","third_image_sha256":"4855d95fa06131e697d9c669d1b0ac541f91ba8a5e6ced49e9a9c658c6338260","historical_visual_dds":"Art/2DItems/Currency/Expedition2/EndgameRune2.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475"},"socketable:ancient-rune-of-splinters:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune1.webp","source":"https://poe2db.tw/us/Ancient_Rune_of_Splinters","version":"1.0.1","width":108,"height":108,"shared_with":["socketable:ancient-rune-of-extraction:regular"]},"currency_id":1413,"metadata":"Metadata/Items/SoulCores/RuneOfTheAncients1","name":"Ancient Rune of Splinters","slot":"Rune","predecessor_sha256":"789978c261480c31ba98af76b4195c1905321fe0d1d65706266351432ee97bee","source":"https://vaal.tools/currency/ancient_rune_of_splinters/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/9b366ef8041faeb8.webp","vaal_image_sha256":"9b366ef8041faeb865a4b3f83059fbc4b0002f9daac1f86e31eec70510a17328","vaal_page_sha256":"70c753f67d7d1dbfd18bcf08d8229aa7049d1886c96fe5a576358143577c3e90","db_image_sha256":"0da50b8fa1d3c54427fe5146a70b3eae5f849d8017ecb87133f0924a24f93280","db_page_sha256":"9a65b1b7d6853b4b6b3efbe8d1d6719562a66741c4ebf855646a2696d0f02835","full_alpha_equal":true,"shared_alpha_sha256":"4587047c4ba345dc28778fca20679c23986e848b4cf56454c1938ee6dbc188f7","third_source":"https://pathofmuffins.com/socketables/ancient-rune-of-splinters","third_source_sha256":"e5fc77ba18cca7141e120d4158e510cc3a7416e75b2c1afddf6521b31e1bb16a","third_source_version":"1.0.1","third_source_steam_build":27637013,"third_image":"https://pathofmuffins.com/img/s/128/game/2ditems/currency/expedition2/endgamerune1.webp","third_image_sha256":"922a070df5496b56464656ad333b301d8dee1b5fd822344b8aec9339dec281b4","historical_visual_dds":"Art/2DItems/Currency/Expedition2/EndgameRune1.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475"},"socketable:ancient-rune-of-the-titan:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/EndgameRune3.webp","source":"https://poe2db.tw/us/Ancient_Rune_of_the_Titan","version":"1.0.1","width":108,"height":108,"shared_with":["socketable:ancient-rune-of-mechanism:regular"]},"currency_id":1415,"metadata":"Metadata/Items/SoulCores/RuneOfTheAncients3","name":"Ancient Rune of the Titan","slot":"Rune","predecessor_sha256":"3c77b5f141facab6f81755f27ef067222cad52dbf1b4e6f85aee742e12fc3e56","source":"https://vaal.tools/currency/ancient_rune_of_the_titan/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/5baf0173f1430cb4.webp","vaal_image_sha256":"5baf0173f1430cb4adfd8f4a714e27f8d0ed7fabee4fefdfbde787403b7c54b7","vaal_page_sha256":"5ed2afbd1aa6fbf1a716bd9709bbbec910d8e59cf5fa03451356767c041b1e12","db_image_sha256":"73c3a8f292d79d946dfee95a50b477b8ec65e541a25f5394b328448c55094fa6","db_page_sha256":"694b195f463da178ffee6687f2fb1eddf1f7e8fac10d9c7943d20128524faa58","full_alpha_equal":true,"shared_alpha_sha256":"6dc4d74a10edba9413c4f2b074dcdf3fd9c6546df2d9ef60501b2dd035a4eca6","third_source":"https://pathofmuffins.com/socketables/ancient-rune-of-the-titan","third_source_sha256":"6b122561f5c793719a000deb1a77d8bec0fa9f7e40610e5a43b7f7df2ceb0e4b","third_source_version":"1.0.1","third_source_steam_build":27637013,"third_image":"https://pathofmuffins.com/img/s/128/game/2ditems/currency/expedition2/endgamerune3.webp","third_image_sha256":"10453a27400d7d3bab51db9dfbe2d6252326dfc08bfb50946d396de99c3ce974","historical_visual_dds":"Art/2DItems/Currency/Expedition2/EndgameRune3.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475"},"socketable:zalatl-s-soul-core-of-insulation:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/NewSoulCoreLightning.webp","source":"https://poe2db.tw/us/Zalatls_Soul_Core_of_Insulation","version":"1.0.1","width":108,"height":108,"shared_with":[]},"currency_id":1163,"metadata":"Metadata/Items/SoulCores/SoulCoreSpecial2","name":"Zalatl's Soul Core of Insulation","slot":"Soul Core","predecessor_sha256":"59f38eb130d2f2b1cc7119dbc8234e53bd092961491d53be852723019e76e461","source":"https://vaal.tools/currency/zalatl_s_soul_core_of_insulation/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/8a7ac412904deaeb.webp","vaal_image_sha256":"8a7ac412904deaeb6cde002f579ff05db0adddb8a209249a3061ddd88253accb","vaal_page_sha256":"9de3b1725f18a3d19fd9e9bef76c0272bd72c36dacf9bab0f76983aa36aa23a0","db_image_sha256":"fc90d2f5e0c101415cbbd0dc7ddd9850d8dc51bacf4ae9b3ebe67019964de99a","db_page_sha256":"fd042ba27890adeb69a8ad792298c52f7e6f82b865ae3f340563298915dd28e8","full_alpha_equal":true,"shared_alpha_sha256":"17f172574f264e5ff245245ab378d1aba9cae942289624fac70a0d1956306749","third_source":"https://pathofmuffins.com/socketables/zalatls-soul-core-of-insulation","third_source_sha256":"f4d845f47d6e21698eece57aac2a788f211205e4d1ec0a85373ef1eff0868ffb","third_source_version":"1.0.1","third_source_steam_build":27637013,"third_image":"https://pathofmuffins.com/img/s/128/game/2ditems/currency/soulcores/newsoulcorelightning.webp","third_image_sha256":"5cbb3a435c9a7b4ee8e94242883314ffbd165e5d183b25334b712f9cf36dc1a1","historical_visual_dds":"Art/2DItems/Currency/SoulCores/NewSoulCoreLightning.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475"}});
    const CURRENT_ANCIENT_RUNE_101_PEERS={"socketable:ancient-rune-of-dueling:regular":"socketable:ancient-rune-of-blades:regular","socketable:ancient-rune-of-splinters:regular":"socketable:ancient-rune-of-extraction:regular","socketable:ancient-rune-of-the-titan:regular":"socketable:ancient-rune-of-mechanism:regular"};
    const currentSocketable101ArtMatches=(item,profile)=>{
     const pin=CURRENT_SOCKETABLE_101_ART[item.id],r=profile.record,art=profile.nonunique_art,proof=profile.current_socketable_art_101;
     const same=(a,b)=>!!a&&Object.keys(a).length===Object.keys(b).length&&Object.entries(b).every(([k,v])=>a[k]===v);
     if(!pin||!r||!art||!proof||profile.version!=='1.0.0'||profile.id!==item.id||item.historical_identity||
        item.renamed_to||item.withdrawn_filter_notice||item.filter_statuses?.includes('removed')||
        item.kind!=='socketable'||item.variant!=='regular'||!item.reviewed_properties||
        r.kind!==item.kind||r.variant!==item.variant||r.name!==item.name||r.slot!==item.slot||
        r.name!==pin.name||r.slot!==pin.slot||r.historical_socketable_only!==true||r.identity_evidence||
        r.change_evidence!=='no_documented_change'||r.change_source!==null||
        profile.range_observations?.historical_only_socketable!==true||
        profile.range_observations?.historical_build!=='0.5.5.10'||!profile.reviewed?.length)return false;
     const {art:expectedArt,...expectedProof}=pin;
     const {shared_with,...exactArt}=expectedArt;
     const shared=shared_with.length>0;
     const exactLegacy=shared&&CURRENT_LEGACY_RUNE_101_NEW_IDS.includes(item.id)&&
       exactArt.image==='https://cdn.poe2db.tw/image/Art/2DItems/Currency/Expedition2/GameWarpRuneUniqueFragment.webp'&&
       shared_with.length===59&&shared_with.every((k,i)=>k===CURRENT_LEGACY_RUNE_101_ART_IDS.filter(peer=>peer!==item.id)[i]);
     const exactAncient=shared&&Object.hasOwn(CURRENT_ANCIENT_RUNE_101_PEERS,item.id)&&
       shared_with.length===1&&shared_with[0]===CURRENT_ANCIENT_RUNE_101_PEERS[item.id];
     return (!shared||exactLegacy||exactAncient)&&same(art,{...exactArt,...(shared?{shared_art:true}:{})})&&same(proof,expectedProof);
    };
    const CURRENT_FORGED_NONWEAPON_101_ART={"base:exquisite-vest:runeforged":{"name":"Exquisite Vest","slot":"Body armour","variant":"runeforged","qualifier":null,"base_id":3114,"metadata":"Metadata/Items/Armours/BodyArmours/FourBodyDex13Verisium","source":"https://vaal.tools/items/body_armour_runeforged_exquisite_vest/","source_version":"1.0.1","vaal_page_sha256":"9f676d9d65bd89331574274b4a45de9cbe45cfe2ebc75f53166c02a4c974d065","db_page_sha256":"a31f937d2f07aa81535023eea6613157b1ba9c0adc4eaf2f2b81524fa7057d60","db_image_sha256":"c21eb14995fcdfe7349ead9d4d4957166f434cbf1e567914322c08f920da78a5","vaal_image_sha256":"7fc7981eed16c29d61728f0366cfb24bf52d3f36b6fb137e44ebfdd0ebc83749","vaal_icon":"https://vaal.tools/icons/7fc7981eed16c29d.webp","full_alpha_equal":true,"predecessor_sha256":"9323fc65a4d7601bb4836d771ab6a27a52ab6bc4235f9660b7bd5480dbf18aac","art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Basetypes/BodyDex13.webp","source":"https://poe2db.tw/us/Runeforged_Exquisite_Vest","version":"1.0.1","width":212,"height":316,"shared_with":[]},"historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","historical_visual_dds":"Art/2DItems/Armours/BodyArmours/Basetypes/BodyDex13.dds"},"base:heavy-belt-flask-charge-generation:runemastered":{"name":"Heavy Belt","slot":"Belt","variant":"runemastered","qualifier":"Flask Charge Generation","base_id":2657,"metadata":"Metadata/Items/Belts/FourBelt9VerisiumUnique4","source":"https://vaal.tools/uniques/waistgate/","source_version":"1.0.1","vaal_page_sha256":"49cab2a77d961455e606691721572f58878626a0e915ed06467c86dd5354faa3","db_page_sha256":"fad800553783671dbfde63bad3ce5e75da1fabb8396164f72e27b72526039514","db_image_sha256":"88c4ff0c62cf3810290bd3c471f455ca4cc3ef63f48c1be9efdbfb225e531a34","vaal_image_sha256":"464c1cb83d65c5259ada6dcaa4686ac1e6d4c70b25d1ee04dc6bce6606efee3b","vaal_icon":"https://vaal.tools/icons/464c1cb83d65c525.webp","full_alpha_equal":true,"predecessor_sha256":"11bc9f4afffdc732b66cbe6eed996e8bfe4e56ac6a3778edf8267741c4f399e7","art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt09.webp","source":"https://poe2db.tw/us/Runemastered_Heavy_Belt","version":"1.0.1","width":212,"height":108,"shared_with":["base:heavy-belt-life-flask-recovery-to-runic-ward:runemastered","base:heavy-belt-runic-ward-overflow:runemastered","base:heavy-belt-runic-ward-regeneration:runemastered","base:heavy-belt:regular"]},"historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","historical_visual_dds":"Art/2DItems/Belts/Basetypes/Belt09.dds"},"base:heavy-belt-life-flask-recovery-to-runic-ward:runemastered":{"name":"Heavy Belt","slot":"Belt","variant":"runemastered","qualifier":"Life Flask Recovery to Runic Ward","base_id":2654,"metadata":"Metadata/Items/Belts/FourBelt9VerisiumUnique1","source":"https://vaal.tools/uniques/waistgate/","source_version":"1.0.1","vaal_page_sha256":"49cab2a77d961455e606691721572f58878626a0e915ed06467c86dd5354faa3","db_page_sha256":"fad800553783671dbfde63bad3ce5e75da1fabb8396164f72e27b72526039514","db_image_sha256":"88c4ff0c62cf3810290bd3c471f455ca4cc3ef63f48c1be9efdbfb225e531a34","vaal_image_sha256":"464c1cb83d65c5259ada6dcaa4686ac1e6d4c70b25d1ee04dc6bce6606efee3b","vaal_icon":"https://vaal.tools/icons/464c1cb83d65c525.webp","full_alpha_equal":true,"predecessor_sha256":"136f9b7167b536f965e3387dfb52495a16e91043219d622c64f24500ae15c89d","art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt09.webp","source":"https://poe2db.tw/us/Runemastered_Heavy_Belt","version":"1.0.1","width":212,"height":108,"shared_with":["base:heavy-belt-flask-charge-generation:runemastered","base:heavy-belt-runic-ward-overflow:runemastered","base:heavy-belt-runic-ward-regeneration:runemastered","base:heavy-belt:regular"]},"historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","historical_visual_dds":"Art/2DItems/Belts/Basetypes/Belt09.dds"},"base:heavy-belt-runic-ward-overflow:runemastered":{"name":"Heavy Belt","slot":"Belt","variant":"runemastered","qualifier":"Runic Ward Overflow","base_id":2656,"metadata":"Metadata/Items/Belts/FourBelt9VerisiumUnique3","source":"https://vaal.tools/uniques/waistgate/","source_version":"1.0.1","vaal_page_sha256":"49cab2a77d961455e606691721572f58878626a0e915ed06467c86dd5354faa3","db_page_sha256":"fad800553783671dbfde63bad3ce5e75da1fabb8396164f72e27b72526039514","db_image_sha256":"88c4ff0c62cf3810290bd3c471f455ca4cc3ef63f48c1be9efdbfb225e531a34","vaal_image_sha256":"464c1cb83d65c5259ada6dcaa4686ac1e6d4c70b25d1ee04dc6bce6606efee3b","vaal_icon":"https://vaal.tools/icons/464c1cb83d65c525.webp","full_alpha_equal":true,"predecessor_sha256":"6d9552756a6dd451cc4f53c372d5ccfb9eddd8fe40c1c028dfe3e12292481bef","art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt09.webp","source":"https://poe2db.tw/us/Runemastered_Heavy_Belt","version":"1.0.1","width":212,"height":108,"shared_with":["base:heavy-belt-flask-charge-generation:runemastered","base:heavy-belt-life-flask-recovery-to-runic-ward:runemastered","base:heavy-belt-runic-ward-regeneration:runemastered","base:heavy-belt:regular"]},"historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","historical_visual_dds":"Art/2DItems/Belts/Basetypes/Belt09.dds"},"base:heavy-belt-runic-ward-regeneration:runemastered":{"name":"Heavy Belt","slot":"Belt","variant":"runemastered","qualifier":"Runic Ward Regeneration","base_id":2655,"metadata":"Metadata/Items/Belts/FourBelt9VerisiumUnique2","source":"https://vaal.tools/uniques/waistgate/","source_version":"1.0.1","vaal_page_sha256":"49cab2a77d961455e606691721572f58878626a0e915ed06467c86dd5354faa3","db_page_sha256":"fad800553783671dbfde63bad3ce5e75da1fabb8396164f72e27b72526039514","db_image_sha256":"88c4ff0c62cf3810290bd3c471f455ca4cc3ef63f48c1be9efdbfb225e531a34","vaal_image_sha256":"464c1cb83d65c5259ada6dcaa4686ac1e6d4c70b25d1ee04dc6bce6606efee3b","vaal_icon":"https://vaal.tools/icons/464c1cb83d65c525.webp","full_alpha_equal":true,"predecessor_sha256":"af17269f711e25f83d3cbef0b462049ef76bc7e1fd19a04ffb349a0a12932d6f","art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt09.webp","source":"https://poe2db.tw/us/Runemastered_Heavy_Belt","version":"1.0.1","width":212,"height":108,"shared_with":["base:heavy-belt-flask-charge-generation:runemastered","base:heavy-belt-life-flask-recovery-to-runic-ward:runemastered","base:heavy-belt-runic-ward-overflow:runemastered","base:heavy-belt:regular"]},"historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","historical_visual_dds":"Art/2DItems/Belts/Basetypes/Belt09.dds"},"base:veridical-chain-cold-skill-levels:runemastered":{"name":"Veridical Chain","slot":"Amulet","variant":"runemastered","qualifier":"Cold Skill Levels","base_id":2616,"metadata":"Metadata/Items/Amulets/FourAmuletUnique1VerisiumUnique2","source":"https://vaal.tools/uniques/eventide_petals/","source_version":"1.0.1","vaal_page_sha256":"7860278da87ab77705bcfa713eca2982de99b8c4e1c7272fda1c904b9d3bbdfd","db_page_sha256":"0d39fe473122ae8674b44aaf17e4b10fe8d830d6e25ec2e0205f2941267eb27f","db_image_sha256":"846fc4f300f026f9d89c29bcb183ed052a7e7bb47909df56ab0b88ad358f7476","vaal_image_sha256":"73383ef976dfa910cf8871768a7e08ae901e78076b156b58f11ba7fa1d560e3a","vaal_icon":"https://vaal.tools/icons/73383ef976dfa910.webp","full_alpha_equal":true,"predecessor_sha256":"737e9f8583cabef4adba82eb31a3b9a35bae020c03d61ecb9efe87ce90f4e071","art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/BloodstoneAmulet.webp","shared_with":["base:bloodstone-amulet:regular","base:scarlet-pendant:regular","base:veridical-chain-increased-maximum-runic-ward:runemastered","base:veridical-chain-maximum-cold-resistance:runemastered","base:veridical-chain:regular"],"source":"https://poe2db.tw/us/Runemastered_Veridical_Chain","version":"1.0.1","width":108},"historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","historical_visual_dds":"Art/2DItems/Amulets/Basetypes/BloodstoneAmulet.dds"},"base:veridical-chain-increased-maximum-runic-ward:runemastered":{"name":"Veridical Chain","slot":"Amulet","variant":"runemastered","qualifier":"Increased Maximum Runic Ward","base_id":2617,"metadata":"Metadata/Items/Amulets/FourAmuletUnique1VerisiumUnique3","source":"https://vaal.tools/uniques/eventide_petals/","source_version":"1.0.1","vaal_page_sha256":"7860278da87ab77705bcfa713eca2982de99b8c4e1c7272fda1c904b9d3bbdfd","db_page_sha256":"0d39fe473122ae8674b44aaf17e4b10fe8d830d6e25ec2e0205f2941267eb27f","db_image_sha256":"846fc4f300f026f9d89c29bcb183ed052a7e7bb47909df56ab0b88ad358f7476","vaal_image_sha256":"73383ef976dfa910cf8871768a7e08ae901e78076b156b58f11ba7fa1d560e3a","vaal_icon":"https://vaal.tools/icons/73383ef976dfa910.webp","full_alpha_equal":true,"predecessor_sha256":"5c940bd44348ddfff3c999a8d2180bbd9d73a5d8c524a2192bd4cce3337565ee","art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/BloodstoneAmulet.webp","shared_with":["base:bloodstone-amulet:regular","base:scarlet-pendant:regular","base:veridical-chain-cold-skill-levels:runemastered","base:veridical-chain-maximum-cold-resistance:runemastered","base:veridical-chain:regular"],"source":"https://poe2db.tw/us/Runemastered_Veridical_Chain","version":"1.0.1","width":108},"historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","historical_visual_dds":"Art/2DItems/Amulets/Basetypes/BloodstoneAmulet.dds"},"base:veridical-chain-maximum-cold-resistance:runemastered":{"name":"Veridical Chain","slot":"Amulet","variant":"runemastered","qualifier":"Maximum Cold Resistance","base_id":2615,"metadata":"Metadata/Items/Amulets/FourAmuletUnique1VerisiumUnique1","source":"https://vaal.tools/uniques/eventide_petals/","source_version":"1.0.1","vaal_page_sha256":"7860278da87ab77705bcfa713eca2982de99b8c4e1c7272fda1c904b9d3bbdfd","db_page_sha256":"0d39fe473122ae8674b44aaf17e4b10fe8d830d6e25ec2e0205f2941267eb27f","db_image_sha256":"846fc4f300f026f9d89c29bcb183ed052a7e7bb47909df56ab0b88ad358f7476","vaal_image_sha256":"73383ef976dfa910cf8871768a7e08ae901e78076b156b58f11ba7fa1d560e3a","vaal_icon":"https://vaal.tools/icons/73383ef976dfa910.webp","full_alpha_equal":true,"predecessor_sha256":"29c126893743c7db79716bb3aa5a8d09076005fd1463b2de5c61e5c17816cacc","art":{"height":108,"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/BloodstoneAmulet.webp","shared_with":["base:bloodstone-amulet:regular","base:scarlet-pendant:regular","base:veridical-chain-cold-skill-levels:runemastered","base:veridical-chain-increased-maximum-runic-ward:runemastered","base:veridical-chain:regular"],"source":"https://poe2db.tw/us/Runemastered_Veridical_Chain","version":"1.0.1","width":108},"historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","historical_visual_dds":"Art/2DItems/Amulets/Basetypes/BloodstoneAmulet.dds"}};
    const currentForgedNonweapon101ArtMatches=(item,profile)=>{
     const pin=CURRENT_FORGED_NONWEAPON_101_ART[item.id],r=profile.record,art=profile.nonunique_art,proof=profile.current_forged_nonweapon_art_101;
     const same=(a,b)=>!!a&&Object.keys(a).length===Object.keys(b).length&&Object.entries(b).every(([k,v])=>a[k]===v);
     if(!pin||!r||!art||!proof||profile.version!=='1.0.0'||profile.id!==item.id||item.historical_identity||
        item.renamed_to||item.withdrawn_filter_notice||item.filter_statuses?.includes('removed')||
        item.kind!=='base'||r.kind!=='base'||r.identity_evidence||
        !['name','slot','variant'].every(k=>r[k]===item[k]&&item[k]===pin[k])||
        (r.archive_variant_qualifier??null)!==pin.qualifier||(item.archive_variant_qualifier??null)!==pin.qualifier)return false;
     if(pin.qualifier!==null){
      const old=profile.range_observations;
      if(!item.reviewed_properties||!profile.reviewed?.length||old?.historical_build!=='0.5.5.10'||
         old?.historical_accessory_variant?.item_id!==item.id||old?.historical_accessory_variant?.qualifier!==pin.qualifier)return false;
     }else if(item.id!=='base:exquisite-vest:runeforged'||profile.current_native_101?.base_id!==pin.base_id||
        profile.current_native_101?.metadata_id!==pin.metadata)return false;
     const {art:expectedArt,...expectedProof}=pin;
     const {shared_with,...exactArt}=expectedArt;
     return same(art,{...exactArt,...(shared_with.length?{shared_art:true}:{})})&&same(proof,expectedProof);
    };
    const CURRENT_ACCESSORY_BASE_101_ART={"base:biostatic-ring:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/BreachlordRing_Tul.webp","source":"https://poe2db.tw/us/Biostatic_Ring","version":"1.0.1","width":84,"height":84,"shared_with":[]},"name":"Biostatic Ring","slot":"Ring","qualifier":null,"scope":"historical_accessory","base_id":2639,"metadata":"Metadata/Items/Rings/FourRingB1","source":"https://vaal.tools/items/ring_biostatic_ring/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/6304be7f3f918654.webp","vaal_page_sha256":"4d7f5ff8c1cac77472a2f8ee77fa444d524e2707c855e530cdf303084c0d0f6d","vaal_image_sha256":"6304be7f3f918654573155799186ecd051a2c83391adb74cc2aea068fa681dfe","db_page_sha256":"c6a183502ce11fd2fb4e54b80f87259c1132b8c0173bf26ed51ae1fed4d6edb9","db_image_sha256":"3f449a6da2d1781c2fceeeaee90b42ea8f1a397b53587b8c2839b3fc9b080c03","full_alpha_equal":true,"alpha_sha256":"804dfffe5cd9223288bb142d7685cc050244e1ff693a8dfc2ffc1a650a764b7e","historical_visual_dds":"Art/2DItems/Rings/BreachlordRing_Tul.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"19e1cde3c62dadf04104f378913cd8313a7a7e67ac264174b4f7d2ffd9ae7e82","availability_status":"not_seen_in_game","availability_source":"https://vaal.tools/items/classes/ring/","availability_record":"Biostatic Ring Not seen in game. Last checked 2026-12-14 10:27 CET. 52 +1% to all maximum Resistances Act 4, Arastas (lvl 52)"},"base:bloodstone-amulet:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/BloodstoneAmulet.webp","source":"https://poe2db.tw/us/Bloodstone_Amulet","version":"1.0.1","width":108,"height":108,"shared_with":["base:scarlet-pendant:regular","base:veridical-chain-cold-skill-levels:runemastered","base:veridical-chain-increased-maximum-runic-ward:runemastered","base:veridical-chain-maximum-cold-resistance:runemastered","base:veridical-chain:regular"]},"name":"Bloodstone Amulet","slot":"Amulet","qualifier":null,"scope":"current_implicit","base_id":2608,"metadata":"Metadata/Items/Amulets/FourAmulet7","source":"https://vaal.tools/items/amulet_bloodstone_amulet/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/73383ef976dfa910.webp","vaal_page_sha256":"e70f39140744550c75d9bc754e2abdeda9c96e721679e92c68003eaa6ef5208f","vaal_image_sha256":"73383ef976dfa910cf8871768a7e08ae901e78076b156b58f11ba7fa1d560e3a","db_page_sha256":"452e1b7e8698a37f2f19d4c4a24066bcd35d56d64122d0b605095cb93aab0420","db_image_sha256":"846fc4f300f026f9d89c29bcb183ed052a7e7bb47909df56ab0b88ad358f7476","full_alpha_equal":true,"alpha_sha256":"8d946e20ec1da3bbf9002437bc544bf7d36ac6615e8a68dddcdbb340e8aa0ae6","historical_visual_dds":"Art/2DItems/Amulets/Basetypes/BloodstoneAmulet.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"11a9582d487db45e0ded347c4c839e299aed9e5fa70eb6286d987c1c6c629699","availability_status":"current_named_no_explicit_restriction_not_proof_of_drop","availability_source":"https://vaal.tools/items/classes/amulet/","availability_record":"Bloodstone Amulet 18 +(30-40) to maximum Life Act 2, Mawdun Mine (lvl 18)"},"base:breach-ring:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/BreachRing.webp","source":"https://poe2db.tw/us/Breach_Ring","version":"1.0.1","width":108,"height":108,"shared_with":["base:refined-breach-ring:regular"]},"name":"Breach Ring","slot":"Ring","qualifier":null,"scope":"historical_accessory","base_id":2730,"metadata":"Metadata/Items/Rings/FourRingBreach","source":"https://vaal.tools/items/ring_breach_ring/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/947f3cd8609a568c.webp","vaal_page_sha256":"6febfce045e7e729deceb71861495a7690c63f3e95438b5ad3023b3cd2585986","vaal_image_sha256":"947f3cd8609a568c6327393bdd47a451f6d8568606a52cb688e90addcdd3685b","db_page_sha256":"824e75ded85438939bae890cdb3031e99b9fbabfe4acfb77c6a23737335e97aa","db_image_sha256":"c3f72d78532be627165da9d471b65927aa72aa91c08fe1ce96eec05d74aef7eb","full_alpha_equal":true,"alpha_sha256":"10fedaf851a91385e002822b9b9c635b95d33482eb6399e977032213173a4485","historical_visual_dds":"Art/2DItems/Rings/Basetypes/BreachRing.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"77639bfb2613c4f1d443f701f5abd12aeb730915d0a2b09ca3c594c6476baa7f","availability_status":"current_named_no_explicit_restriction_not_proof_of_drop","availability_source":"https://vaal.tools/items/classes/ring/","availability_record":"Breach Ring 40 +20% to Maximum Quality Act 3, The Azak Bog (lvl 40)"},"base:distorted-amulet:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/DistortedAmulet.webp","source":"https://poe2db.tw/us/Distorted_Amulet","version":"1.0.1","width":108,"height":108,"shared_with":[]},"name":"Distorted Amulet","slot":"Amulet","qualifier":null,"scope":"historical_accessory","base_id":2707,"metadata":"Metadata/Items/Amulets/FourAmuletDelirium2","source":"https://vaal.tools/items/amulet_distorted_amulet/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/2252cbef25e9d699.webp","vaal_page_sha256":"2e9906b31cb8673b341e28c9c281f8b5d553e019027513fd29f20ab328c9afe6","vaal_image_sha256":"2252cbef25e9d69919a380ba578c05a51598a4e0c2f41fedc1019552ec026eae","db_page_sha256":"e229d8946c3653043a50fd93de0060d52684e72498e115724518dd6a17d828fb","db_image_sha256":"d4ad70826edd2ed826595679a9c578aba51077a90d859664cdf5c54677cfe061","full_alpha_equal":true,"alpha_sha256":"265db888bc102eec1c4af74cf6e3f18abe2c925a63af801ccdf11269cd137ced","historical_visual_dds":"Art/2DItems/Amulets/Basetypes/DistortedAmulet.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"aa96872ab9cf9d8e12ca0cdae2daf80a3d602b57bebeceab98253fc08cdb2a81","availability_status":"current_named_no_explicit_restriction_not_proof_of_drop","availability_source":"https://vaal.tools/items/classes/amulet/","availability_record":"Distorted Amulet 1 - 1 Suffix Modifier allowed Act 1, The Riverbank (lvl 1)"},"base:dusk-amulet:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/HeistAmulet1.webp","source":"https://poe2db.tw/us/Dusk_Amulet","version":"1.0.1","width":80,"height":80,"shared_with":["base:gloam-amulet:regular"]},"name":"Dusk Amulet","slot":"Amulet","qualifier":null,"scope":"historical_accessory","base_id":2702,"metadata":"Metadata/Items/Amulets/FourAmuletLake1","source":"https://vaal.tools/items/amulet_dusk_amulet/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4e97c0c403c25e45.webp","vaal_page_sha256":"3550f0d832ec817d28dc74d0350b7b3bac0324927af97bbc0f1437b4a803dbb9","vaal_image_sha256":"4e97c0c403c25e455fe4bdef3714edc5983a658718bb974c76098a69b82e1c3e","db_page_sha256":"8937c0f9fef36f4c1c80554216b16a18349ecbaa609b82269fdb839f3ad73477","db_image_sha256":"fa51ddda033bfc6a5a70566ef49ae6511f28cab8c164a6c260fdd9583cadada3","full_alpha_equal":true,"alpha_sha256":"e53581798fc52828bc113b10a559983c661c824829e0f497d6a331127e007bfe","historical_visual_dds":"Art/2DItems/Amulets/HeistAmulet1.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"cc1b411f28082db645428eb232faf68b71c44dbecbe595bdc7677224db6aded4","availability_status":"current_named_no_explicit_restriction_not_proof_of_drop","availability_source":"https://vaal.tools/items/classes/amulet/","availability_record":"Dusk Amulet 1 +1 Prefix Modifier allowed - 1 Suffix Modifier allowed Act 1, The Riverbank (lvl 1)"},"base:dusk-ring:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/LakeRing1.webp","source":"https://poe2db.tw/us/Dusk_Ring","version":"1.0.1","width":80,"height":80,"shared_with":[]},"name":"Dusk Ring","slot":"Ring","qualifier":null,"scope":"historical_accessory","base_id":2698,"metadata":"Metadata/Items/Rings/FourRingLake1","source":"https://vaal.tools/items/ring_dusk_ring/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/f76a91fa9eea9c94.webp","vaal_page_sha256":"c2b25f5d33a89e0df8aa65b13db6847fe1e870f4e15309f0d844c4a271de8d32","vaal_image_sha256":"f76a91fa9eea9c948c2b495c1effe6c05a1fa9f9a9a6a78d4d28e361dd3315d0","db_page_sha256":"ca465eb73ea0ee5bb69b60c6e030bad946090cd7062b78e6edb389c9715a8796","db_image_sha256":"aa883deccf34009afc8758ad74a6bed56b398415414205d9391c7ef532c70615","full_alpha_equal":true,"alpha_sha256":"993559a20f908ad0b81759d88ad22d4a34e56fa662f9a4479336d293a4f18455","historical_visual_dds":"Art/2DItems/Rings/LakeRing1.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"bc6f476120721cc98199c89fd1a11bad4870c2c0ced202554daf1f1c5f171bf2","availability_status":"current_named_no_explicit_restriction_not_proof_of_drop","availability_source":"https://vaal.tools/items/classes/ring/","availability_record":"Dusk Ring 1 +1 Prefix Modifier allowed - 1 Suffix Modifier allowed Act 1, The Riverbank (lvl 1)"},"base:forking-belt:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/ForkingBelt.webp","source":"https://poe2db.tw/us/Forking_Belt","version":"1.0.1","width":212,"height":108,"shared_with":[]},"name":"Forking Belt","slot":"Belt","qualifier":null,"scope":"historical_accessory","base_id":2664,"metadata":"Metadata/Items/Belts/FourBeltB4","source":"https://vaal.tools/items/belt_forking_belt/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/6e07719123d0d801.webp","vaal_page_sha256":"0a9918f68f0d7a173bbf13263713f4e1138632f4f9af4d87189290a3bb6d7cd9","vaal_image_sha256":"6e07719123d0d801229b1a44d9b8b69d28b2427fbfe4cbc9f822fcdfd1c891a0","db_page_sha256":"240d96f4a6d483e7cdef215840e1771c564014e51ad7b56a34da3491642914ed","db_image_sha256":"bdb1e144adac6e65fdc74f6090ac89c9d1c6b7afbab08ecefe5e89af75d55ade","full_alpha_equal":true,"alpha_sha256":"141c154ed52428b91dc69824df4e617d15afb328cf11f2b3a90a67013f6f9d29","historical_visual_dds":"Art/2DItems/Belts/Basetypes/ForkingBelt.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"e12745b6adef9e73b8a10a662fe4df9291d86a03c48739fd857934308617d2db","availability_status":"current_named_no_explicit_restriction_not_proof_of_drop","availability_source":"https://vaal.tools/items/classes/belt/","availability_record":"Forking Belt 32 Has (1-2) Charm Slots Has 1 Charm Slot Adds 1 to (20-30) Lightning damage to Attacks Breach Tree birthing"},"base:gloam-amulet:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/HeistAmulet1.webp","source":"https://poe2db.tw/us/Gloam_Amulet","version":"1.0.1","width":80,"height":80,"shared_with":["base:dusk-amulet:regular"]},"name":"Gloam Amulet","slot":"Amulet","qualifier":null,"scope":"historical_accessory","base_id":2703,"metadata":"Metadata/Items/Amulets/FourAmuletLake2","source":"https://vaal.tools/items/amulet_gloam_amulet/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4e97c0c403c25e45.webp","vaal_page_sha256":"3fb57e81261a4a77feb2a901e6429baa184c43adc648a999a2851af051dbed74","vaal_image_sha256":"4e97c0c403c25e455fe4bdef3714edc5983a658718bb974c76098a69b82e1c3e","db_page_sha256":"73e1d8d5e57326acc2a160ccb385c08f364b6f7f5d373e8e264c46f01ce9d896","db_image_sha256":"fa51ddda033bfc6a5a70566ef49ae6511f28cab8c164a6c260fdd9583cadada3","full_alpha_equal":true,"alpha_sha256":"e53581798fc52828bc113b10a559983c661c824829e0f497d6a331127e007bfe","historical_visual_dds":"Art/2DItems/Amulets/HeistAmulet1.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"f2854838b3adcaa8313d3dc6f1eed5275979530cd7ff6254f6b529dc4870d638","availability_status":"current_named_no_explicit_restriction_not_proof_of_drop","availability_source":"https://vaal.tools/items/classes/amulet/","availability_record":"Gloam Amulet 1 - 1 Prefix Modifier allowed +1 Suffix Modifier allowed Act 1, The Riverbank (lvl 1)"},"base:gloam-ring:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/LakeRing2.webp","source":"https://poe2db.tw/us/Gloam_Ring","version":"1.0.1","width":80,"height":80,"shared_with":[]},"name":"Gloam Ring","slot":"Ring","qualifier":null,"scope":"historical_accessory","base_id":2699,"metadata":"Metadata/Items/Rings/FourRingLake2","source":"https://vaal.tools/items/ring_gloam_ring/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/619ae58c6fa41784.webp","vaal_page_sha256":"fff290778c3cbea0e127f6b3fb9b02275c3c65a6609da7b57e0ecb0b0f3e837b","vaal_image_sha256":"619ae58c6fa4178471d4f97987d443e4fd46cc10b6a10dfb9fa9f58fa18845c3","db_page_sha256":"8f9929c70f9996aeaeaef04a88260bfe43ec377912b38e41ad6ed6a6bdb4dd86","db_image_sha256":"eaf58bc8aff847674cc178ef1062f62747602ea0a4a743a90cbb8dfecec068ed","full_alpha_equal":true,"alpha_sha256":"73318f64d69d617ebea92820098ce00b6ae0a03b2090f43e2323c84a98514127","historical_visual_dds":"Art/2DItems/Rings/LakeRing2.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"8abf64dc606e9d73ef215d7bdaef5136e7bbd89a2ca1532b59dcbfdd96def4d6","availability_status":"current_named_no_explicit_restriction_not_proof_of_drop","availability_source":"https://vaal.tools/items/classes/ring/","availability_record":"Gloam Ring 1 - 1 Prefix Modifier allowed +1 Suffix Modifier allowed Act 1, The Riverbank (lvl 1)"},"base:invoking-belt:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/InvokingBelt.webp","source":"https://poe2db.tw/us/Invoking_Belt","version":"1.0.1","width":212,"height":108,"shared_with":[]},"name":"Invoking Belt","slot":"Belt","qualifier":null,"scope":"historical_accessory","base_id":2662,"metadata":"Metadata/Items/Belts/FourBeltB2","source":"https://vaal.tools/items/belt_invoking_belt/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/1924b416fc877045.webp","vaal_page_sha256":"2dc9804b769d085bae2346c304025abd223d8d4644e7af24b50b7fef449d13c0","vaal_image_sha256":"1924b416fc8770452e1b21eff31fc636423e8636b2c3096e7ed7ff40144ecc89","db_page_sha256":"48596d36a1bc2a91632cd6c7ac4f2635916b81926b7dfcf4f00d1ac2797a56e3","db_image_sha256":"f1d5f128b37c296bc05545c835914c0e760335cdf19acfb0b88a985020b74e18","full_alpha_equal":true,"alpha_sha256":"9b3845e9a9f2cb0d33e599241fb1133a3a610115f842c3526b174c4619ea8394","historical_visual_dds":"Art/2DItems/Belts/Basetypes/InvokingBelt.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"4dca820b0214c3bfa538ab0c8b74439701a01231fe8e94c5de47ff2e4da90319","availability_status":"current_named_no_explicit_restriction_not_proof_of_drop","availability_source":"https://vaal.tools/items/classes/belt/","availability_record":"Invoking Belt 32 Has (1-2) Charm Slots Has 1 Charm Slot (8-12)% increased Cast Speed Breach Tree birthing"},"base:iron-ring:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/IronRing.webp","source":"https://poe2db.tw/us/Iron_Ring","version":"1.0.1","width":108,"height":108,"shared_with":["base:two-stone-ring-cold-and-lightning-resistance:regular","base:two-stone-ring-fire-and-cold-resistance:regular","base:two-stone-ring-fire-and-lightning-resistance:regular"]},"name":"Iron Ring","slot":"Ring","qualifier":null,"scope":"historical_accessory","base_id":2624,"metadata":"Metadata/Items/Rings/FourRing1","source":"https://vaal.tools/items/ring_iron_ring/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/0393d41ac3290212.webp","vaal_page_sha256":"d7f8e6dee91781472377ea3b6bb036724fd6802a58d2d7848c8acdc2015682c9","vaal_image_sha256":"0393d41ac32902129647f8cc15f204110c939d442183213219ef084d1f454354","db_page_sha256":"3d5d4db00b19305775e375171f5995f54f14404ffe12a942e31c355b684eb19c","db_image_sha256":"aa2d0230233a09d85f7b0dcc05847ce405e4c28646a0fb53f98012a57c9a0357","full_alpha_equal":true,"alpha_sha256":"2fcc25c8f657258ad1a22500d28bb100e736bd2ede1833b9255e4bae8a029ff7","historical_visual_dds":"Art/2DItems/Rings/Basetypes/IronRing.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"a8b0ad59d717f34b07c4bc69e32802a4aadb3dfca1a8f4f25c706dbe0187be8e","availability_status":"current_named_no_explicit_restriction_not_proof_of_drop","availability_source":"https://vaal.tools/items/classes/ring/","availability_record":"Iron Ring 1 Adds 1 to 4 Physical Damage to Attacks Act 1, The Riverbank (lvl 1)"},"base:kinetic-ring:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/BreachlordRing_UulNetol.webp","source":"https://poe2db.tw/us/Kinetic_Ring","version":"1.0.1","width":84,"height":84,"shared_with":[]},"name":"Kinetic Ring","slot":"Ring","qualifier":null,"scope":"historical_accessory","base_id":2642,"metadata":"Metadata/Items/Rings/FourRingB4","source":"https://vaal.tools/items/ring_kinetic_ring/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/a2de5f462191c58d.webp","vaal_page_sha256":"635ead1bd04bf7e8348fb6389060ed0e51dca789bee4cf9e4446ecd52da70288","vaal_image_sha256":"a2de5f462191c58de880b409e58147e5a8bed409f57387541efe7b1fa17f6f72","db_page_sha256":"6fa0c57ceb44e8f6b47a307edc908883f09f2229e91490bdfaefb82e38b25a4f","db_image_sha256":"bd8b8afbef86114ced6a81707378a1432bca6c39c8a9f24c6242f3f56a5b5490","full_alpha_equal":true,"alpha_sha256":"0a5521c0b60770512d388068bf49d53149d92c204aa4f3d42099a34b1a9776b3","historical_visual_dds":"Art/2DItems/Rings/BreachlordRing_UulNetol.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"5a4af1e88a22f7ec0bff1ccf8f7f3b0545bbe82a88890bd60e04b405c03a0b4a","availability_status":"current_named_no_explicit_restriction_not_proof_of_drop","availability_source":"https://vaal.tools/items/classes/ring/","availability_record":"Kinetic Ring 40 Adds (6-9) to (11-15) Physical Damage to Attacks Act 3, The Azak Bog (lvl 40)"},"base:mnemonic-ring:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/BreachlordRing_Esh.webp","source":"https://poe2db.tw/us/Mnemonic_Ring","version":"1.0.1","width":84,"height":84,"shared_with":[]},"name":"Mnemonic Ring","slot":"Ring","qualifier":null,"scope":"historical_accessory","base_id":2641,"metadata":"Metadata/Items/Rings/FourRingB3","source":"https://vaal.tools/items/ring_mnemonic_ring/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/ec1ef0a568db6fff.webp","vaal_page_sha256":"4d5302c0de3437ad16761db3109b409940be5bf8e85e971e1ad19509c3fed11d","vaal_image_sha256":"ec1ef0a568db6fffd60c00c2fe5d4d0202c95b8d2f71d6f24d3629e97e9435b8","db_page_sha256":"5d270f37c67d38edfe80ec3f948d74aabb3688669e1f1ccbac2eed7b37ce51c6","db_image_sha256":"38fd6ed9b27d00eabcf4652bab2181660019f90b8c8f594f8f186e41a5c49b71","full_alpha_equal":true,"alpha_sha256":"204443e105103082523afd220a551329b5975f4c717514c05666e26122ee578f","historical_visual_dds":"Art/2DItems/Rings/BreachlordRing_Esh.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"4b763bf2e367ace6cc59a3e8a5ee4d6c20a5209fbfb065f1baa1ebc1423f9bd2","availability_status":"current_named_no_explicit_restriction_not_proof_of_drop","availability_source":"https://vaal.tools/items/classes/ring/","availability_record":"Mnemonic Ring 40 (4-6)% increased maximum Mana Act 3, The Azak Bog (lvl 40)"},"base:oneiric-ring:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/BreachlordRing_Chayula.webp","source":"https://poe2db.tw/us/Oneiric_Ring","version":"1.0.1","width":84,"height":84,"shared_with":[]},"name":"Oneiric Ring","slot":"Ring","qualifier":null,"scope":"historical_accessory","base_id":2643,"metadata":"Metadata/Items/Rings/FourRingB5","source":"https://vaal.tools/items/ring_oneiric_ring/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/4767c2b1c8c355a8.webp","vaal_page_sha256":"f2769ceecb905855023f124ef77b0c50663cb40fcffddcb2c0cf169ac787fe8d","vaal_image_sha256":"4767c2b1c8c355a8f0bfeb87f208295a04a18a967703c5fdc4b1e2225febecd1","db_page_sha256":"fceb90375551276d975d46224eb1b95ae0a78e4e6d2c724a570f35ce117b8398","db_image_sha256":"519e7c12438c6e9e9cf32791b52f300e9f9f0c5f7524f8fccd3fc370d0f9eaaa","full_alpha_equal":true,"alpha_sha256":"15ddaee929aa3042135b4f370645cf92ba2652df5a5d14f6573b4f84b32238a8","historical_visual_dds":"Art/2DItems/Rings/BreachlordRing_Chayula.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"23604c5b15ab072952c7d662d1c0f70038131019f0fa3bb264f0dca6dcb05850","availability_status":"current_named_no_explicit_restriction_not_proof_of_drop","availability_source":"https://vaal.tools/items/classes/ring/","availability_record":"Oneiric Ring 47 (11-23)% increased Chaos Damage Act 4, Volcanic Warrens (lvl 47)"},"base:penumbra-amulet:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/HeistAmulet2.webp","source":"https://poe2db.tw/us/Penumbra_Amulet","version":"1.0.1","width":80,"height":80,"shared_with":["base:tenebrous-amulet:regular"]},"name":"Penumbra Amulet","slot":"Amulet","qualifier":null,"scope":"historical_accessory","base_id":2704,"metadata":"Metadata/Items/Amulets/FourAmuletLake3","source":"https://vaal.tools/items/amulet_penumbra_amulet/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/7a271bcda20de2a2.webp","vaal_page_sha256":"d371da2de064c0da790f1175a709e5bc378c8db958bcfd35bac4b1799cd96083","vaal_image_sha256":"7a271bcda20de2a2d7ed9b3c387671cf4b9842f4d16199c20a1c5dd18c49c067","db_page_sha256":"87cc66181d454d29525215d685cac2e24efc5c4d413d838a6a4d5d39c46d574c","db_image_sha256":"eab659de46f66449f80047623572698492be4a963b8880b19db7d9ef45ae9f03","full_alpha_equal":true,"alpha_sha256":"d87658c9867f0cb90c777af0c9fb55c6170917161f0eb2725ffa9874c9d4a4c9","historical_visual_dds":"Art/2DItems/Amulets/HeistAmulet2.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"4e96db2a293ed34481ce3b8cc28e3ae0006abdbad14ab49d041481baab24bd31","availability_status":"current_named_no_explicit_restriction_not_proof_of_drop","availability_source":"https://vaal.tools/items/classes/amulet/","availability_record":"Penumbra Amulet 1 +2 Prefix Modifiers allowed - 2 Suffix Modifiers allowed Act 1, The Riverbank (lvl 1)"},"base:penumbra-ring:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/LakeRing3.webp","source":"https://poe2db.tw/us/Penumbra_Ring","version":"1.0.1","width":80,"height":80,"shared_with":[]},"name":"Penumbra Ring","slot":"Ring","qualifier":null,"scope":"historical_accessory","base_id":2700,"metadata":"Metadata/Items/Rings/FourRingLake3","source":"https://vaal.tools/items/ring_penumbra_ring/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/20d1f208d2756cdd.webp","vaal_page_sha256":"8c79e784655a8047487511ceda4e3f89d942e48d69051bc9be441375fbda654c","vaal_image_sha256":"20d1f208d2756cdd4993aabaaf2ca85e1fe35730286f9cc036a3d8cb46d3d152","db_page_sha256":"b22f9c84ae797d9b6495eb96b0ecb434a4182bda8f7655d83ebb68e7ed05c488","db_image_sha256":"6138adb61b12e9d29e1e0fa2fd5606ad44eaf1b6260c45218a5aca827c71afd7","full_alpha_equal":true,"alpha_sha256":"876fb8809c450e6801b48fd9265bd9267742225d0612ec58eda3d23904dc87a8","historical_visual_dds":"Art/2DItems/Rings/LakeRing3.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"92d0d143e02cd5a34182e4c1e7a63953e0da63dce6f9c70c742c421668df8076","availability_status":"current_named_no_explicit_restriction_not_proof_of_drop","availability_source":"https://vaal.tools/items/classes/ring/","availability_record":"Penumbra Ring 1 +2 Prefix Modifiers allowed - 2 Suffix Modifiers allowed Act 1, The Riverbank (lvl 1)"},"base:refined-breach-ring:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/BreachRing.webp","source":"https://poe2db.tw/us/Refined_Breach_Ring","version":"1.0.1","width":108,"height":108,"shared_with":["base:breach-ring:regular"]},"name":"Refined Breach Ring","slot":"Ring","qualifier":null,"scope":"historical_accessory","base_id":2731,"metadata":"Metadata/Items/Rings/FourRingBreach2","source":"https://vaal.tools/items/ring_refined_breach_ring/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/947f3cd8609a568c.webp","vaal_page_sha256":"0cfd21e33d2e69c1db6f7c171d9dd1b8bc3bc78f5110486a0bafe798225aa2c0","vaal_image_sha256":"947f3cd8609a568c6327393bdd47a451f6d8568606a52cb688e90addcdd3685b","db_page_sha256":"080dcb9b3548c2d8f8fffdaa3061e2f3ed2edfa2fb4e4b9f450f57ce1def8c09","db_image_sha256":"c3f72d78532be627165da9d471b65927aa72aa91c08fe1ce96eec05d74aef7eb","full_alpha_equal":true,"alpha_sha256":"10fedaf851a91385e002822b9b9c635b95d33482eb6399e977032213173a4485","historical_visual_dds":"Art/2DItems/Rings/Basetypes/BreachRing.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"27436111fa7d738979c7f9935ad450569dea2b06aa3b53cd9c9c0680ee3c7203","availability_status":"current_named_no_explicit_restriction_not_proof_of_drop","availability_source":"https://vaal.tools/items/classes/ring/","availability_record":"Refined Breach Ring 40 +25% to Maximum Quality Act 3, The Azak Bog (lvl 40)"},"base:scarlet-pendant:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/BloodstoneAmulet.webp","source":"https://poe2db.tw/us/Scarlet_Pendant","version":"1.0.1","width":108,"height":108,"shared_with":["base:bloodstone-amulet:regular","base:veridical-chain-cold-skill-levels:runemastered","base:veridical-chain-increased-maximum-runic-ward:runemastered","base:veridical-chain-maximum-cold-resistance:runemastered","base:veridical-chain:regular"]},"name":"Scarlet Pendant","slot":"Amulet","qualifier":null,"scope":"current_implicit","base_id":2614,"metadata":"Metadata/Items/Amulets/FourAmuletUnique2","source":"https://vaal.tools/items/amulet_scarlet_pendant/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/73383ef976dfa910.webp","vaal_page_sha256":"482e9f771b6ada2a3ecb6180a8c689576833f357cf2a9c631a34d6074efc88bd","vaal_image_sha256":"73383ef976dfa910cf8871768a7e08ae901e78076b156b58f11ba7fa1d560e3a","db_page_sha256":"af2095b047e2fcfa0a2c76dbc08c85d237924e8e5444cc1c5c07cce24dfc065b","db_image_sha256":"846fc4f300f026f9d89c29bcb183ed052a7e7bb47909df56ab0b88ad358f7476","full_alpha_equal":true,"alpha_sha256":"8d946e20ec1da3bbf9002437bc544bf7d36ac6615e8a68dddcdbb340e8aa0ae6","historical_visual_dds":"Art/2DItems/Amulets/Basetypes/BloodstoneAmulet.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"f53e2a2b936ce710533097dd1ab16fb5b87990bcf8cca26bf15a8e06a95b0d0b","availability_status":"unique_only_plain_not_drop","availability_source":"https://vaal.tools/items/classes/amulet/","availability_record":"Scarlet Pendant Only obtainable as Reins of the Lord . The plain base cannot drop. 60 (15-25)% of Skill Mana Costs Converted to Life Costs Act 5, Noble Terraces (lvl 60)"},"base:sinew-belt:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/SinewBelt.webp","source":"https://poe2db.tw/us/Sinew_Belt","version":"1.0.1","width":212,"height":108,"shared_with":[]},"name":"Sinew Belt","slot":"Belt","qualifier":null,"scope":"historical_accessory","base_id":2663,"metadata":"Metadata/Items/Belts/FourBeltB3","source":"https://vaal.tools/items/belt_sinew_belt/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/fc06ca373197bfd3.webp","vaal_page_sha256":"84acaa6aa8d361b47f8b3a8a6c0fcfe440fd48b1139be87e3a9327199f25dba0","vaal_image_sha256":"fc06ca373197bfd346a4a912ac8c9bc1e04cc7370fcfc152809cd1c59ec7a650","db_page_sha256":"c2b8cb628b45d9fa0ee737ccc60215c4577d386eab538f296c2b821ff223203e","db_image_sha256":"0e9afbe9254a02b178d5b5d49e3003cf6413dd6774a3077738f8a37055689d39","full_alpha_equal":true,"alpha_sha256":"fb016d9c80b35b88d0ccc46ee94019cfd8627726b9ca44fbbe6423474a168f3d","historical_visual_dds":"Art/2DItems/Belts/Basetypes/SinewBelt.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"79bce09844fd8836b1fed0805b6b4daf946a1206d75cbb5b363e2682d1daa4b8","availability_status":"current_named_no_explicit_restriction_not_proof_of_drop","availability_source":"https://vaal.tools/items/classes/belt/","availability_record":"Sinew Belt 32 Has (1-2) Charm Slots Has 1 Charm Slot +(15-20) to Strength Breach Tree birthing"},"base:stalking-belt:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/StalkingBelt.webp","source":"https://poe2db.tw/us/Stalking_Belt","version":"1.0.1","width":212,"height":108,"shared_with":[]},"name":"Stalking Belt","slot":"Belt","qualifier":null,"scope":"historical_accessory","base_id":2661,"metadata":"Metadata/Items/Belts/FourBeltB1","source":"https://vaal.tools/items/belt_stalking_belt/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/c59e57508c7b8079.webp","vaal_page_sha256":"70fbe0af53e34651d2e9146173f0085a16bafa1a790fe45a3fceaeea6c65c9fc","vaal_image_sha256":"c59e57508c7b807995572dcf2ab32a7a025ad5c9733773a184ca1dfc887915c6","db_page_sha256":"b046213aad5a08161a1e4e72106975063016f2490f8a1eb20bccad9c0c9a2e9f","db_image_sha256":"dcc01f8fc3a3d709a415e07af2dc33534699c8a551d02b01a626bdb2706310e7","full_alpha_equal":true,"alpha_sha256":"63f6c9b1aecde274603e1f131fcf702a6515d7cf04d2e6f197e8c42dd6045eea","historical_visual_dds":"Art/2DItems/Belts/Basetypes/StalkingBelt.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"11242df293c51eb90aaa4e38e495d7cd8999db5b88aebc41f52d9a4dc3123c73","availability_status":"current_named_no_explicit_restriction_not_proof_of_drop","availability_source":"https://vaal.tools/items/classes/belt/","availability_record":"Stalking Belt 50 Has (1-2) Charm Slots Has 1 Charm Slot This item gains bonuses from Socketed Items as though it was Boots Breach Tree birthing"},"base:tenebrous-amulet:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/HeistAmulet2.webp","source":"https://poe2db.tw/us/Tenebrous_Amulet","version":"1.0.1","width":80,"height":80,"shared_with":["base:penumbra-amulet:regular"]},"name":"Tenebrous Amulet","slot":"Amulet","qualifier":null,"scope":"historical_accessory","base_id":2705,"metadata":"Metadata/Items/Amulets/FourAmuletLake4","source":"https://vaal.tools/items/amulet_tenebrous_amulet/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/7a271bcda20de2a2.webp","vaal_page_sha256":"d19abdbac23e357550f0c368c49c43dd7920a92d0e4aa0c2e4c363c19b81daa1","vaal_image_sha256":"7a271bcda20de2a2d7ed9b3c387671cf4b9842f4d16199c20a1c5dd18c49c067","db_page_sha256":"11263bd6769bd340e5d10f7e20eb9173e2b6ea8d9b35da648a7facc6de2359fa","db_image_sha256":"eab659de46f66449f80047623572698492be4a963b8880b19db7d9ef45ae9f03","full_alpha_equal":true,"alpha_sha256":"d87658c9867f0cb90c777af0c9fb55c6170917161f0eb2725ffa9874c9d4a4c9","historical_visual_dds":"Art/2DItems/Amulets/HeistAmulet2.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"b7d5deaaac463ca7887b525aa897581b307cfa777e49efb38755adb9a8afb459","availability_status":"current_named_no_explicit_restriction_not_proof_of_drop","availability_source":"https://vaal.tools/items/classes/amulet/","availability_record":"Tenebrous Amulet 1 - 2 Prefix Modifiers allowed +2 Suffix Modifiers allowed Act 1, The Riverbank (lvl 1)"},"base:tenebrous-ring:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/LakeRing4.webp","source":"https://poe2db.tw/us/Tenebrous_Ring","version":"1.0.1","width":80,"height":80,"shared_with":[]},"name":"Tenebrous Ring","slot":"Ring","qualifier":null,"scope":"historical_accessory","base_id":2701,"metadata":"Metadata/Items/Rings/FourRingLake4","source":"https://vaal.tools/items/ring_tenebrous_ring/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/f3bc97588cbbe20d.webp","vaal_page_sha256":"5d46abdbc9ecb92e51915d75b8c3335e37935d09bd177eed6dc61f7fb4b0748f","vaal_image_sha256":"f3bc97588cbbe20d4fa37aaf0ff549dd85be55093ca88639439e542d7f9d0f59","db_page_sha256":"1f98f19d8206839daffd99fe95d606eb464ead099b6565a275adbf04a2184ccf","db_image_sha256":"c9fd18da2fb352f0276cdd91699b5cce031f5739df92105c7029a2302fe5eb30","full_alpha_equal":true,"alpha_sha256":"93100c8b8c773f7ef242a9f3879edc9c79079110276efe101f2fc0ca07d0bfe8","historical_visual_dds":"Art/2DItems/Rings/LakeRing4.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"ee59342900505acb787bebd9d7711d1b12d9303e4afc882cc905fece604dc118","availability_status":"current_named_no_explicit_restriction_not_proof_of_drop","availability_source":"https://vaal.tools/items/classes/ring/","availability_record":"Tenebrous Ring 1 - 2 Prefix Modifiers allowed +2 Suffix Modifiers allowed Act 1, The Riverbank (lvl 1)"},"base:twisted-amulet:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/TwistedAmulet.webp","source":"https://poe2db.tw/us/Twisted_Amulet","version":"1.0.1","width":108,"height":108,"shared_with":[]},"name":"Twisted Amulet","slot":"Amulet","qualifier":null,"scope":"historical_accessory","base_id":2706,"metadata":"Metadata/Items/Amulets/FourAmuletDelirium1","source":"https://vaal.tools/items/amulet_twisted_amulet/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/ffa46c074507e0ac.webp","vaal_page_sha256":"af6714ee2ca38f57838e407064d2f5dbcf9e20f2848b3b4ab8384b93d715ca26","vaal_image_sha256":"ffa46c074507e0ac00c50b355746b67f2c7f0326cb1ef9d624c4f2e1319bc563","db_page_sha256":"56cd1e175aabf14e3e83b2db820097227b0fa8b82df0fa18c472410b2c8b201e","db_image_sha256":"950157750a092b91998cc81fe6beed62bce2d3cc300376b6770ee58dd8c7870e","full_alpha_equal":true,"alpha_sha256":"bd97a4e70e4b32266807cd5e05702659f0dd5daeffd13932e3f055bcad5bfb86","historical_visual_dds":"Art/2DItems/Amulets/Basetypes/TwistedAmulet.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"ca1e95ca035cf52293b14b81681a45765598c7a6e209b8e9ecb4766c342c012f","availability_status":"current_named_no_explicit_restriction_not_proof_of_drop","availability_source":"https://vaal.tools/items/classes/amulet/","availability_record":"Twisted Amulet 1 - 1 Prefix Modifier allowed Act 1, The Riverbank (lvl 1)"},"base:two-stone-ring-cold-and-lightning-resistance:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/IronRing.webp","source":"https://poe2db.tw/us/Two-Stone_Ring","version":"1.0.1","width":108,"height":108,"shared_with":["base:iron-ring:regular","base:two-stone-ring-fire-and-cold-resistance:regular","base:two-stone-ring-fire-and-lightning-resistance:regular"]},"name":"Two-Stone Ring","slot":"Ring","qualifier":"Cold and Lightning Resistance","scope":"historical_variant","base_id":2638,"metadata":"Metadata/Items/Rings/FourRing13c","source":"https://vaal.tools/items/ring_two_stone_ring_2638/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/0393d41ac3290212.webp","vaal_page_sha256":"8126b13e18b6099f92e08a09f55d80ec583a1c8f990be1126540781356afa8ed","vaal_image_sha256":"0393d41ac32902129647f8cc15f204110c939d442183213219ef084d1f454354","db_page_sha256":"6f05b30784c50df52a5dcd7bd8ea7ccda7bfed7699e9041a50ef11cc0b88a3cf","db_image_sha256":"aa2d0230233a09d85f7b0dcc05847ce405e4c28646a0fb53f98012a57c9a0357","full_alpha_equal":true,"alpha_sha256":"2fcc25c8f657258ad1a22500d28bb100e736bd2ede1833b9255e4bae8a029ff7","historical_visual_dds":"Art/2DItems/Rings/Basetypes/IronRing.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"ef64d87f246da1fc6495bd02dfeebb461d110867fd23cf815225eca32ae557ec","availability_status":"unique_only_plain_not_drop","availability_source":"https://vaal.tools/items/classes/ring/","availability_record":"Two-Stone Ring Only obtainable as Berek's Grip , Berek's Respite . The plain base cannot drop. 35 +(12-16)% to Cold and Lightning Resistances Act 3, Infested Barrens (lvl 35)"},"base:two-stone-ring-fire-and-cold-resistance:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/IronRing.webp","source":"https://poe2db.tw/us/Two-Stone_Ring","version":"1.0.1","width":108,"height":108,"shared_with":["base:iron-ring:regular","base:two-stone-ring-cold-and-lightning-resistance:regular","base:two-stone-ring-fire-and-lightning-resistance:regular"]},"name":"Two-Stone Ring","slot":"Ring","qualifier":"Fire and Cold Resistance","scope":"historical_variant","base_id":2636,"metadata":"Metadata/Items/Rings/FourRing13a","source":"https://vaal.tools/items/ring_two_stone_ring_2636/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/0393d41ac3290212.webp","vaal_page_sha256":"3328acc5ed781a67d3ff6ce77a044efc0db6c0327bddc06103b1ada588567e0c","vaal_image_sha256":"0393d41ac32902129647f8cc15f204110c939d442183213219ef084d1f454354","db_page_sha256":"6f05b30784c50df52a5dcd7bd8ea7ccda7bfed7699e9041a50ef11cc0b88a3cf","db_image_sha256":"aa2d0230233a09d85f7b0dcc05847ce405e4c28646a0fb53f98012a57c9a0357","full_alpha_equal":true,"alpha_sha256":"2fcc25c8f657258ad1a22500d28bb100e736bd2ede1833b9255e4bae8a029ff7","historical_visual_dds":"Art/2DItems/Rings/Basetypes/IronRing.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"d6022ed5c2efe651dbe129c87d416341f76ad8a3747fa68fb6290a8673bf5e7e","availability_status":"unique_only_plain_not_drop","availability_source":"https://vaal.tools/items/classes/ring/","availability_record":"Two-Stone Ring Only obtainable as Berek's Grip , Berek's Respite . The plain base cannot drop. 35 +(12-16)% to Fire and Cold Resistances Act 3, Infested Barrens (lvl 35)"},"base:two-stone-ring-fire-and-lightning-resistance:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/Basetypes/IronRing.webp","source":"https://poe2db.tw/us/Two-Stone_Ring","version":"1.0.1","width":108,"height":108,"shared_with":["base:iron-ring:regular","base:two-stone-ring-cold-and-lightning-resistance:regular","base:two-stone-ring-fire-and-cold-resistance:regular"]},"name":"Two-Stone Ring","slot":"Ring","qualifier":"Fire and Lightning Resistance","scope":"historical_variant","base_id":2637,"metadata":"Metadata/Items/Rings/FourRing13b","source":"https://vaal.tools/items/ring_two_stone_ring_2637/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/0393d41ac3290212.webp","vaal_page_sha256":"d853240f8d742e3c50cf0803cdd28f723336c2a9d42e07b9839af026be8e43fd","vaal_image_sha256":"0393d41ac32902129647f8cc15f204110c939d442183213219ef084d1f454354","db_page_sha256":"6f05b30784c50df52a5dcd7bd8ea7ccda7bfed7699e9041a50ef11cc0b88a3cf","db_image_sha256":"aa2d0230233a09d85f7b0dcc05847ce405e4c28646a0fb53f98012a57c9a0357","full_alpha_equal":true,"alpha_sha256":"2fcc25c8f657258ad1a22500d28bb100e736bd2ede1833b9255e4bae8a029ff7","historical_visual_dds":"Art/2DItems/Rings/Basetypes/IronRing.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"bd647f99b151003ee5890b7a5234a0eef7c38b45161ffeba41903d26a31a756e","availability_status":"unique_only_plain_not_drop","availability_source":"https://vaal.tools/items/classes/ring/","availability_record":"Two-Stone Ring Only obtainable as Berek's Grip , Berek's Respite . The plain base cannot drop. 35 +(12-16)% to Fire and Lightning Resistances Act 3, Infested Barrens (lvl 35)"},"base:veridical-chain:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Basetypes/BloodstoneAmulet.webp","source":"https://poe2db.tw/us/Veridical_Chain","version":"1.0.1","width":108,"height":108,"shared_with":["base:bloodstone-amulet:regular","base:scarlet-pendant:regular","base:veridical-chain-cold-skill-levels:runemastered","base:veridical-chain-increased-maximum-runic-ward:runemastered","base:veridical-chain-maximum-cold-resistance:runemastered"]},"name":"Veridical Chain","slot":"Amulet","qualifier":null,"scope":"historical_accessory","base_id":2613,"metadata":"Metadata/Items/Amulets/FourAmuletUnique1","source":"https://vaal.tools/items/amulet_veridical_chain/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/73383ef976dfa910.webp","vaal_page_sha256":"794263d36657a0acc6c24e460cf908a646c23e7648cf8d995e02d3d8d33a7274","vaal_image_sha256":"73383ef976dfa910cf8871768a7e08ae901e78076b156b58f11ba7fa1d560e3a","db_page_sha256":"bdf62e3aeb8845927f0e86b0f3931a7bf671afea0950f30f91a56681133bf3f3","db_image_sha256":"846fc4f300f026f9d89c29bcb183ed052a7e7bb47909df56ab0b88ad358f7476","full_alpha_equal":true,"alpha_sha256":"8d946e20ec1da3bbf9002437bc544bf7d36ac6615e8a68dddcdbb340e8aa0ae6","historical_visual_dds":"Art/2DItems/Amulets/Basetypes/BloodstoneAmulet.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"d34b9fc92178d7b46f2f17827ddecba16d87b846cc4483cd41a2a5079b2f9517","availability_status":"unique_only_plain_not_drop","availability_source":"https://vaal.tools/items/classes/amulet/","availability_record":"Veridical Chain Only obtainable as Eventide Petals . The plain base cannot drop. 52 +(30-40) to maximum Runic Ward Act 4, Arastas (lvl 52)"},"base:vitalic-ring:regular":{"art":{"image":"https://cdn.poe2db.tw/image/Art/2DItems/Rings/BreachlordRing_Xoph.webp","source":"https://poe2db.tw/us/Vitalic_Ring","version":"1.0.1","width":84,"height":84,"shared_with":[]},"name":"Vitalic Ring","slot":"Ring","qualifier":null,"scope":"historical_accessory","base_id":2640,"metadata":"Metadata/Items/Rings/FourRingB2","source":"https://vaal.tools/items/ring_vitalic_ring/","source_version":"1.0.1","vaal_icon":"https://vaal.tools/icons/3f201e9497e2c7ee.webp","vaal_page_sha256":"352eb23d0a287f071ceba44907bbba59a39c735544994ff8133a466490c08999","vaal_image_sha256":"3f201e9497e2c7eeb834d2822adf9862cd8614acfd6f07dd213dddb095c69494","db_page_sha256":"44a61737a4b3a3d458df7142fa23a758acae367ee988ad97cc85cff66b253e17","db_image_sha256":"1f6b44607284f46d5d634b5665b539c281321e3314c40dec2f20e1b1ba5df059","full_alpha_equal":true,"alpha_sha256":"a584d89863bfc135930fede7d5c65a4b3304d52a030658812b881221767339d3","historical_visual_dds":"Art/2DItems/Rings/BreachlordRing_Xoph.dds","historical_visual_source":"https://raw.githubusercontent.com/repoe-fork/poe2/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json","historical_visual_sha256":"8116f0177c49cf6bf657fc416bdabb3bba43ee2e34efdacf546ef2e247012475","predecessor_sha256":"20c4843bde3e54892108870c05c84b99af78efe64bacf7cbb2504ed0b883140a","availability_status":"current_named_no_explicit_restriction_not_proof_of_drop","availability_source":"https://vaal.tools/items/classes/ring/","availability_record":"Vitalic Ring 40 (4-6)% increased maximum Life Act 3, The Azak Bog (lvl 40)"}};
    const currentAccessoryBase101ArtMatches=(item,profile)=>{
     const pin=CURRENT_ACCESSORY_BASE_101_ART[item.id],r=profile.record,art=profile.nonunique_art,proof=profile.current_accessory_base_art_101,old=profile.range_observations;
     const same=(a,b)=>!!a&&Object.keys(a).length===Object.keys(b).length&&Object.entries(b).every(([k,v])=>a[k]===v);
     if(!pin||!r||!art||!proof||profile.version!=='1.0.0'||profile.id!==item.id||item.historical_identity||
        item.renamed_to||item.withdrawn_filter_notice||item.filter_statuses?.includes('removed')||
        !item.reviewed_properties||!profile.reviewed?.length||item.kind!=='base'||r.kind!=='base'||r.identity_evidence||
        item.variant!=='regular'||r.variant!=='regular'||!['name','slot'].every(k=>r[k]===item[k]&&item[k]===pin[k])||
        (r.archive_variant_qualifier??null)!==pin.qualifier||(item.archive_variant_qualifier??null)!==pin.qualifier||
        old?.historical_build!=='0.5.5.10'||Boolean(r.historical_accessory_only)!==(pin.scope==='historical_accessory'))return false;
     const scoped=pin.scope==='historical_accessory'&&old.historical_only_accessory===true||
       pin.scope==='historical_variant'&&old.historical_accessory_variant?.item_id===item.id&&old.historical_accessory_variant?.qualifier===pin.qualifier||
       pin.scope==='current_implicit'&&!!old.current_implicit;
     const {art:expectedArt,...expectedProof}=pin,{shared_with,...exactArt}=expectedArt;
     return scoped&&same(art,{...exactArt,...(shared_with.length?{shared_art:true}:{})})&&same(proof,expectedProof);
    };
    const nonunique101ArtMatches=(item,profile)=>{
     const pin=NONUNIQUE_101_ART[item.id], art=profile.nonunique_art, r=profile.record;
     if(!pin||!art||!r||profile.version!=='1.0.0'||profile.id!==item.id||
        item.historical_identity||item.variant!=='regular'||item.renamed_to||
        item.withdrawn_filter_notice||item.filter_statuses?.includes('removed')||r.identity_evidence)return false;
     const sid=pin.identity.change_source, src=profile.sources?.[sid], update=r.fields?.documented_update;
     const same=(obj,expected)=>!!obj&&Object.keys(obj).length===Object.keys(expected).length&&
       Object.entries(expected).every(([k,v])=>Array.isArray(v)?Array.isArray(obj[k])&&obj[k].length===v.length&&v.every((x,i)=>obj[k][i]===x):Object.hasOwn(obj,k)&&obj[k]===v);
     return ['name','kind','slot','variant'].every(k=>item[k]===pin.identity[k])&&
       Object.entries(pin.identity).every(([k,v])=>r[k]===v)&&update?.status==='official'&&update.source===sid&&
       same(art,pin.art)&&same(src,pin.source);
    };
    const attachArt=(slot,item,profile,isCurrent)=>{
     const status=slot.querySelector('p');
     const loading=()=>{slot.dataset.itemArtPending='';status.textContent='Loading artwork…';};
     const settled=()=>delete slot.dataset.itemArtPending;
     if(profile.nonunique_art && item.kind!=='unique' && item.variant!=='legacy'
       && profile.record.kind===item.kind && profile.record.variant===item.variant && profile.record.name===item.name
       && (Object.hasOwn(CURRENT_SOCKETABLE_101_ART,item.id)?currentSocketable101ArtMatches(item,profile):Object.hasOwn(CURRENT_FORGED_NONWEAPON_101_ART,item.id)?currentForgedNonweapon101ArtMatches(item,profile):Object.hasOwn(CURRENT_ACCESSORY_BASE_101_ART,item.id)?currentAccessoryBase101ArtMatches(item,profile):Object.hasOwn(NONUNIQUE_101_ART,item.id)?nonunique101ArtMatches(item,profile):profile.nonunique_art.version===profile.version)){
      const art=profile.nonunique_art;
      const fig=document.createElement('figure'), img=document.createElement('img'), cap=document.createElement('figcaption');
      const source=document.createElement('a');
      fig.className='entry-art';
      fig.dataset.catalogueArt='';
      fig.hidden=true;
      img.alt='';
      img.width=art.width;img.height=art.height;img.decoding='async';
      img.referrerPolicy='no-referrer';
      source.href=art.source;source.target='_blank';source.rel='noopener noreferrer';
      source.textContent='Exact item on PoE2DB';
      const edition=art.version==='1.0.1'?'Artwork matched to 1.0.1 item · ':art.edition==='announcement'?'1.0 announcement artwork · ':art.shared_art?'Shared base artwork · ':'';
      const announcement=art.announcement_source?Object.assign(document.createElement('a'),{href:art.announcement_source,target:'_blank',rel:'noopener noreferrer',textContent:'GGG 1.0 item filter notice'}):null;
      const imageSource=art.edition==='announcement'?Object.assign(document.createElement('a'),{href:art.image,target:'_blank',rel:'noopener noreferrer',textContent:'Open announcement image ↗'}):null;
      cap.append(edition+'Artwork: Grinding Gear Games · ',source);
      if(imageSource)cap.append(' · ',imageSource);
      if(announcement)cap.append(' · ',announcement);
      fig.append(img,cap);slot.append(fig);
      loading();
      img.onload=()=>{if(slot.isConnected&&isCurrent()){fig.hidden=false;status.hidden=true;settled();}};
      img.onerror=()=>{if(slot.isConnected&&isCurrent()){fig.remove();status.replaceChildren('Exact artwork could not load. '+edition,source,' · Artwork: Grinding Gear Games');if(imageSource)status.append(' · ',imageSource);if(announcement)status.append(' · ',announcement);settled();}};
      img.src=art.image;
      return;
     }
     if(profile.unique_art&&item.kind==='unique'&&item.variant==='regular'){
      const art=profile.unique_art;
      const officialImage=art.edition==='announcement'&&art.image.startsWith('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/');
      // These two existing PoE2DB gallery images do not prove the final-client artwork.
      const galleryImage=!art.edition&&art.version==='1.0.0'&&(
       (item.id==='unique:ashcaller:regular'&&art.image==='https://cdn.poe2db.tw/image/1.0.0/Ashwaker.webp')||
       (item.id==='unique:belmund-s-bane:regular'&&art.image==='https://cdn.poe2db.tw/image/1.0.0/Belmunds_Bane.webp'));
      const reserveCaption=officialImage||galleryImage;
      const phoneTapRoom=matchMedia('(max-width:480px)').matches&&(
       (item.id==='unique:fidelio:regular'&&art.edition==='teaser'&&art.image==='https://cdn.poe2db.tw/image/1.0.0/Fidelio.webp')||
       (item.id==='unique:hiltless:regular'&&art.edition==='showcase'&&art.image==='https://cdn.poe2db.tw/image/1.0.0/Hiltless.webp'));
      const fig=document.createElement('figure');
      fig.className='entry-art';
      const img=document.createElement('img');
      const cap=document.createElement('figcaption');
      const link=document.createElement('a');
      img.alt=item.name+' icon';
      img.width=art.width;img.height=art.height;img.decoding='async';
      img.referrerPolicy='no-referrer';
      link.href=art.source;link.target='_blank';link.rel='noopener noreferrer';
      link.textContent='PoE2DB';
      const artLabel=art.edition==='announcement'
       ? (item.historical_identity?'1.0 announcement artwork (not 0.5.5 artwork) · ':'1.0 announcement artwork · ')
       : art.edition==='teaser' ? '1.0 teaser artwork · '
       : art.edition==='showcase' ? '1.0 showcase artwork · '
       : (art.version==='0.5.5'
          ? (art.historical_name?'0.5.5 artwork (as '+art.historical_name+') · ':'0.5.5 artwork · ')
          : galleryImage?'PoE2DB gallery artwork (1.0 client match not verified) · ':art.version==='1.0.1'?'Artwork matched to 1.0.1 item · ':'Artwork · ');
      cap.append(artLabel,link,' · © Grinding Gear Games');
      const snakebite=profile.current_snakebite_art_101;
      if(item.id==='unique:snakebite:regular'&&item.name==='Snakebite'&&item.slot==='Gloves'&&art.version==='1.0.1'&&
         art.image==='https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Uniques/Snakebite.webp'&&
         snakebite?.version==='1.0.1'&&snakebite.unique_id===83&&snakebite.base_id===2455&&
         snakebite.source==='https://vaal.tools/uniques/snakebite/'){
       const source=document.createElement('a');source.href=snakebite.source;source.target='_blank';source.rel='noopener noreferrer';
       source.textContent='1.0.1 item reference ↗';cap.append(' · ',source);
      }
      if(officialImage){
       const source=document.createElement('a');source.href=art.image;source.target='_blank';
       source.rel='noopener noreferrer';source.textContent='Open GGG announcement image ↗';cap.append(' · ',source);
      }
      if(art.edition==='showcase'){
       const source=document.createElement('a');source.href=art.announcement_source;source.target='_blank';
       source.rel='noopener noreferrer';source.textContent='Official 1.0 patch notes';cap.append(' · ',source);
      }
      if(art.edition==='teaser'){
       const cite=(href,label)=>{
        const a=document.createElement('a');a.href=href;a.target='_blank';a.rel='noopener noreferrer';a.textContent=label;return a;
       };
       cap.append(' · ',cite(art.teaser_source,'Official GGG teaser'),' · ',cite(art.cutout_source,'vaal.tools cutout'));
      }
      if(reserveCaption||phoneTapRoom){
       // Keep the complete caption and exact image box in flow while art is pending.
       const scale=Math.min(1,160/art.width,156/art.height);
       img.style.inlineSize=(art.width*scale)+'px';
       img.style.aspectRatio=art.width+' / '+art.height;
       if(reserveCaption){
        fig.dataset.catalogueArtCaption='';
        slot.dataset.catalogueArtPending='';
       }
       if(phoneTapRoom){
        fig.dataset.entryArtTapRoom='';
        slot.dataset.artTapRoomPending='';
       }
      }
      fig.append(img,cap);fig.hidden=!(reserveCaption||phoneTapRoom);slot.append(fig);
      loading();
      img.onload=()=>{
       if(!slot.isConnected||!isCurrent())return;
       delete slot.dataset.catalogueArtPending;
       delete slot.dataset.artTapRoomPending;
       fig.hidden=false;status.hidden=true;settled();
      };
      img.onerror=()=>{
       if(!slot.isConnected||!isCurrent())return;
       delete slot.dataset.catalogueArtPending;
       delete slot.dataset.artTapRoomPending;
       if(reserveCaption){
        const message=document.createElement('span');
        message.textContent='Exact artwork could not load.';
        status.replaceChildren(message,' ',...cap.childNodes);
       }else{
        // The exact source and art edition remain available when this optional icon fails.
        status.replaceChildren(...cap.childNodes);
       }
       fig.remove();settled();
      };
      img.src=art.image;
      return;
     }
     const e=artEntries.get(profile.art_id);
     const variantName=({"runeforged":"Runeforged ","runemastered":"Runemastered "}[item.variant]||'')+item.name;
     if(!e||item.variant==='legacy'||!(item.ledger_ids||[]).includes(e.id)||e.ver!==profile.version||
       e.entity!==variantName||e.gear_kind!==item.kind)return;
     const markup=renderEntryArt(e.id);if(!markup)return;
     slot.insertAdjacentHTML('beforeend',markup);
     loading();
     requestEntryArt(slot,e.id,isCurrent,ok=>{
      status.hidden=ok||Boolean(slot.querySelector('[data-entry-art-fallback]'));
      if(!status.hidden)status.textContent='Exact artwork could not load.';
      settled();
     });
    };
    const attachThumbnail=(slot,item,isCurrent)=>{
     const art=item.thumbnail;
     if(!art)return;
     if(art.entry_id){
      const e=artEntries.get(art.entry_id);
      const variantName=({"runeforged":"Runeforged ","runemastered":"Runemastered "}[item.variant]||'')+item.name;
      if(!e||item.variant==='legacy'||!(item.ledger_ids||[]).includes(e.id)||e.ver!==manifest?.version||
         e.entity!==variantName||e.gear_kind!==item.kind)return;
      queueCardArt(slot,async()=> (await entryArtModule(e.id))?.entryThumbnail(e.id),isCurrent);
     }else queueCardArt(slot,()=>art,isCurrent);
    };
    itemCatalogueController=mountItemCatalogue(page,{
     search,patchOnly,bindScope:false,onPatchQuery:()=>renderPatchPage('global'),onRailOpen:measureEntryRailHeader,onItemPatch:findItemPatch100b,
     lookupEntry:id=>DATA.entries.find(e=>e.id===id),
     loadIndex:async()=>{
      manifest=await loadCatalogueManifest();
      return manifest.items;
     },
     loadDetails:async itemId=>{
      const detail=manifest?.items.find(item=>item.id===itemId)?.detail;
      if(!detail||typeof detail.url!=='string'||!/^[0-9a-f]{64}$/.test(detail.sha256||''))throw Error('Unavailable profile');
      const url=new URL(detail.url,location.href);
      if(url.origin!==location.origin||!url.pathname.includes('/data/item-catalogue/')||url.search||url.hash||
       !url.pathname.endsWith('.'+detail.sha256+'.json'))throw Error('Unavailable profile');
      return read(url,detail.sha256);
     },
     navigate:changeItemCatalogue,attachArt,attachThumbnail,pruneCardArt,iconReferences,
     rememberItemLink:(id,hash,y)=>{
      if(itemCatalogueHash())history.replaceState({...lookupSearchState(),itemPatchOrigin:{id,hash,y}},'');
     },
     rememberDisplay:({open,version})=>{
      if(itemCatalogueHash())history.replaceState({...lookupSearchState(),itemCatalogueOpen:open,itemCatalogueVersion:version},'');
     },
     rememberOlderComparison:(id,open)=>{
      if(catalogueItemFromHash(location.hash)!==id)return;
      const state=lookupSearchState();
      const previous=state.itemCatalogueOlderComparison;
      if(open){
       if(previous?.id===id&&previous.visit===ITEM_CATALOGUE_HISTORY_VISIT)return;
       history.replaceState({...state,itemCatalogueOlderComparison:{id,visit:ITEM_CATALOGUE_HISTORY_VISIT}},'');
      }else if(previous?.id===id&&previous.visit===ITEM_CATALOGUE_HISTORY_VISIT){
       const {itemCatalogueOlderComparison,...rest}=state;
       history.replaceState(rest,'');
      }
     },
    });
   }
   const older=saved.itemCatalogueOlderComparison;
   const olderComparison=older?.id===id&&older?.visit===ITEM_CATALOGUE_HISTORY_VISIT;
   itemCatalogueController.apply({scope:'items',id,q,page:pageNumber,focusId,focusPager,focusPatch,focusItemBlock,arrival,renameReturn,namedUpgradeReturn,phoneReveal,olderComparison,open:saved.itemCatalogueOpen,version:saved.itemCatalogueVersion});
   if(pagesReturn)requestAnimationFrame(()=>requestAnimationFrame(()=>{
    const toggle=document.getElementById('mobile-pages-toggle');
    if(!pagesReturn.allowed()||sequence!==itemCatalogueSequence||!toggle.getClientRects().length)return;
    if(scrollY!==pagesReturn.y)window.scrollTo({top:pagesReturn.y,behavior:'instant'});
    toggle.focus({preventScroll:true});
   }));
  }catch{
   if(sequence!==itemCatalogueSequence||!itemCatalogueHash()||pendingItemCatalogueHistory)return;
   status.textContent='Item catalogue couldn’t load.';
   const retry=document.createElement('button');
   retry.type='button';retry.textContent='Retry item catalogue';
   retry.onclick=event=>{
    if(event.detail===0&&document.activeElement===retry)status.focus({preventScroll:true});
    routeItemCatalogue();
   };
   panel.querySelector('[data-item-list]').replaceChildren(retry);
  }
 });
}
function changeItemCatalogue({scope, id, q, page=1, focusId, focusPager, phoneReveal=false,replace=false,open,version,typing=false,namedUpgradeFrom,explicitRetry=false}){
 const next=scope==='items'?(id?'#item='+encodeURIComponent(id):page>1?'#items='+page:'#items'):'#page=search-roadmap';
 const current=location.hash;
 const pending=pendingItemCatalogueHistory;
 if(!explicitRetry&&pending&&scope==='items'&&replace&&!id&&page===1&&
    pending.hash===current&&pending.sequence===itemCatalogueSequence&&currentPage==='search-roadmap'){
  // Input/version changes replace only the pending draft; they cannot flood History.
  pending.request={scope,id,q,page,focusId,focusPager,phoneReveal,replace,open:open??pending.request.open,version:version??pending.request.version,typing};
  return;
 }
 if(scope==='items'&&!itemCatalogueHash(current))rememberGlobalSearchVisit();
 const state=scope==='items'?{itemCatalogueQuery:q,itemCataloguePage:page,itemCatalogueOpen:open,itemCatalogueVersion:version}:{};
 clearItemCatalogueHistoryError();
 const previousNamedUpgradeReceipt=activeNamedUpgradeReceipt;
 activeNamedUpgradeReceipt=null;
 if(scope==='items'&&itemCatalogueHash(current)&&current!==next&&
    typeof namedUpgradeFrom==='string'&&/^unique:[a-z0-9-]+:regular$/.test(namedUpgradeFrom)&&
    [namedUpgradeFrom.replace(/:regular$/,':runeforged'),namedUpgradeFrom.replace(/:regular$/,':runemastered')].includes(id)){
  const receipt={visit:ITEM_CATALOGUE_HISTORY_VISIT,serial:++namedUpgradeSerial,from:current,to:next,id:namedUpgradeFrom,q,version,page,y:scrollY};
  history.replaceState({...lookupSearchState(),...state,namedUpgradeOrigin:receipt},'');
  state.namedUpgradeTarget=receipt;
  activeNamedUpgradeReceipt=receipt;
 }
 try{
  if(typing&&scope==='items'&&current===next)rememberLookupSearchInput(state);
  else history[replace||current===next?'replaceState':'pushState'](state,'',next);
 }catch(error){
  if(scope!=='items'||!replace||id||page!==1||!itemCatalogueHash(current)||error?.name!=='SecurityError'||
     !/^Attempt to use history\.replaceState\(\) more than \d+ times per \d+(?:\.\d+)? seconds\.?$/.test(error.message)||
     !reportItemCatalogueHistoryError({scope,id,q,page,focusId,focusPager,phoneReveal,replace,open,version,typing}))throw error;
  // The failed edit never left the committed upgrade route. Preserve its Back receipt.
  activeNamedUpgradeReceipt=previousNamedUpgradeReceipt;
  return;
 }
 if(scope==='items')routeItemCatalogue({focusId,focusPager,phoneReveal:phoneReveal&&id?itemArrival(next,true):null});
 else goPage('search-roadmap',false);
}
function initItemCatalogueScope(){
 document.getElementById('search-global').addEventListener('change',()=>{
  // Input already schedules a save. Do not flush it on the blur immediately
  // before Details saves the exact opener and pushes its own history entry.
  if(history.state?.globalSearchVisit&&!cancelSearchEdit)rememberGlobalSearchVisit();
 });
 const page=document.getElementById('page-search-roadmap');
 const editCurrentSupportRoute=event=>{
  if(!event.isTrusted||currentPage!=='search-roadmap'||!currentSupportSearchRows.has(location.hash.slice(1)))return;
  const target=event.target;
  const isEdit=event.type==='input'?target.matches('#search-global'):
   event.type==='change'?target.matches('#cat-global,#source-global'):
   target.closest('#global-reset,[data-vgroup="global"] button,#global-scope-summary button');
  if(!isEdit)return;
  history.pushState({currentSupportEditedSearch:true},'','#page=search-roadmap');
 };
 for(const type of ['input','change','click'])page.addEventListener(type,editCurrentSupportRoute,true);
 // Native in-page links bypass goPageReady. Save the viewport after the last filter edit.
 page.addEventListener('click',event=>{
  // Opening the docked detail narrows results and can push the focused button below the fold.
  if(event.detail===0&&entryRailMedia.matches&&event.target.matches('#container-global .entry-rail-selected.open .toggle-label'))
   revealGuideFocus(event.target);
  if(!event.defaultPrevented&&event.target.closest('.asc-point a'))rememberGlobalSearchVisit(event.target.closest('.entry-row'));
  else if(!event.defaultPrevented&&event.target.closest('a[href^="#"]')&&
    (history.state?.globalSearchVisit||event.target.closest(':is([data-history-skill-note],[data-history-hotfix-note],[data-history-known-issue]) a')))rememberGlobalSearchVisit();
 });
 // Native Tab scrolling doesn't account for the sticky header covering filters.
 page.addEventListener('keydown',event=>{
  if(event.key!=='Tab'||location.hash!=='#page=search-roadmap')return;
  requestAnimationFrame(()=>{
   const target=document.activeElement;
   if(target.matches('#page-search-roadmap .toolbar :is(button,input,select):focus-visible')&&!target.closest('#container-global'))
    revealGuideFocus(target);
  });
 });
 page.addEventListener('focusin',e=>{
  globalSearchFocusedNumber=e.target.matches('#container-global :is(.gem-number-drawer,.client-observation) > summary')?e.target:null;
  globalSearchMenuNumber=null;
 });
 page.querySelector('[data-filter-more]').addEventListener('click',event=>{
  filterRecordLimit+=35;
  history.replaceState({...lookupSearchState(),filterRecordLimit},'');
  renderFilterRecords({keyboardMore:event.detail===0});
 });
 const scopes=page.querySelector('[data-item-scope]');
 const isCurrentLookupScope=button=>
  (button?.value==='items'&&itemCatalogueHash())||(button?.value==='filters'&&filterRecordHash());
 scopes.addEventListener('mousedown',event=>{
  // Keep the user's focus when reactivating the current lookup scope.
  if(event.button===0&&isCurrentLookupScope(event.target.closest('button[value]')))event.preventDefault();
 });
 scopes.addEventListener('click',event=>{
  const button=event.target.closest('button[value]');
  if(!button||isCurrentLookupScope(button))return;
  const q=document.getElementById('search-global').value;
  if(button.value==='filters'){
   if(!itemCatalogueHash())rememberGlobalSearchVisit();
   history.pushState({filterRecordQuery:q},'', '#filter-records');
   routeFilterRecords();return;
  }
  changeItemCatalogue({scope:button.value,q});
 });
}
function searchGuideInput(input){
 if(filterRecordHash()){
  rememberLookupSearchInput({filterRecordQuery:input.value});
  renderFilterRecords({reset:true});return;
 }
 if(itemCatalogueHash()){
  if(!itemCatalogueController?.input())changeItemCatalogue({scope:'items',q:input.value,replace:true,typing:true});
 }else renderPatchPage('global');
}

// Multi-Page Router
// Published views are requested only when visited. Keep mounted views so controls keep their state.
let guideViewSequence=0,guideViewAbort=null;
const GUIDE_VIEW_ASSETS={};
const initializedGuideViews=new Set();
const HISTORY_GEM_TIP_LINK='#page-p100 a[href="#gem-reshaping-tip"]';
// WebKit can vary precision between reads of the same document's time origin.
const HISTORY_GEM_TIP_VISIT=performance.timeOrigin;
function initGuideView(id){
 if(initializedGuideViews.has(id))return;
 if(id==='overview'){
  initEventClocks();initHomeBuildSearch();initHomeSkillSynergy();initHomeWatchlistLinks();initHomeResourceLinks();
 }else if(id==='p100'){
  initLedgerControls(id);initReleaseTimeline();initWatchlist();initSkillSynergy();initAmendmentReviews();
  document.getElementById('history-search-jump')?.addEventListener('click',()=>{
   const search=document.getElementById('search-p100');
   if(!search)return;
   search.focus({preventScroll:true});
   search.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
  });
  document.getElementById('history-hotfix-7-prospero-coin')?.addEventListener('click',event=>{
   if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
   history.replaceState({...history.state,hotfixItemOrigin:{from:location.hash,to:event.currentTarget.hash,y:scrollY}},'');
  });
  document.querySelector(HISTORY_GEM_TIP_LINK)?.addEventListener('click',event=>{
   if(!plainGemCatalogueClick(event))return;
   history.replaceState({...history.state,historyGemTipOrigin:{
    visit:HISTORY_GEM_TIP_VISIT,from:location.hash,y:scrollY
   }},'');
  });
  document.getElementById('advanced-gear-setups')?.addEventListener('toggle',openGearRecipeArt);
 }else if(id==='archive'){
  initLedgerControls(id);
 }else if(id==='search-roadmap'){
  initLedgerControls('global');initItemCatalogueScope();renderUntouched();
  bindSynergyLink(document.querySelector(SEARCH_FILTER_NOTES_LINK),(event,keyboard)=>{
   if(!event.isTrusted||location.hash!=='#page=search-roadmap')return;
   const state={...history.state};
   if(keyboard)state.searchFilterNotesOrigin={documentTime:performance.timeOrigin,y:scrollY};
   else if(Object.hasOwn(state,'searchFilterNotesOrigin'))delete state.searchFilterNotesOrigin;
   else return;
   history.replaceState(state,'');
  });
 }else if(id==='classes'){
  initCasualGuide();renderClasses();initClassesSkillSynergy();initPagePatchHistory("classes");
 }else if(id==='media'){
  document.querySelector('#page-media .media-reference-jump').addEventListener('click',()=>{
   const heading=document.getElementById('media-resources-title');
   heading.focus({preventScroll:true});
   heading.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
   rememberMediaVisit();
  });
  document.querySelector('#page-media a[href="#twitch-drops"]').addEventListener('click',event=>{
   if(!plainGemCatalogueClick(event))return;
   rememberMediaVisit();
   const visit=mediaVisits.get(activeMediaVisit);
   if(visit)visit.dropsOpener=event.currentTarget;
  });
  const rolloutLink=document.querySelector('#media-couch-coop a[href="#history-upcoming-11223"]');
  const rememberRolloutOpener=event=>{
   if(!event.isTrusted||event.defaultPrevented||document.activeElement!==rolloutLink||
     event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
   // Firefox may report detail=1 for Enter's synthesized click.
   if(event.type==='keydown'?(event.key!=='Enter'||event.isComposing||event.repeat):
     (event.button!==0||event.detail!==0))return;
   rememberMediaVisit();
   const visit=mediaVisits.get(activeMediaVisit);
   if(visit)visit.coopOpener=rolloutLink;
  };
  rolloutLink?.addEventListener('keydown',rememberRolloutOpener);
  rolloutLink?.addEventListener('click',rememberRolloutOpener);
  for(const link of document.querySelectorAll('#page-media .media-foot-links a:is([href="#cls-shadow"],[href="#items"],[href="#page=p100"],[href="#p100-camp-1"],[href="#p100-lg-1"],[href="#asc-historical-spirit-walker"],[href="#asc-historical-martial-artist"],[href="#patch=0.5.5"],[href="#patch=0.5.0"],[href="#patch=0.4.0"],[href="#patch=0.3.0"],[href="#patch=0.2.0"],[href="#tips-death-recap"],[href="#tip-active-pause"])')){
   const rememberReferenceOpener=event=>{
    if(!event.isTrusted||event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    if(event.type==='keydown'?(event.key!=='Enter'||event.isComposing||event.repeat||document.activeElement!==link):
      event.button!==0)return;
    rememberMediaVisit();
    const visit=mediaVisits.get(activeMediaVisit);
    if(visit){
     const pointer=event.type==='pointerdown';
     visit.referenceOpener=pointer?null:link;
     visit.referencePointerOpener=pointer?link:null;
    }
   };
   link.addEventListener('keydown',rememberReferenceOpener);
   link.addEventListener('pointerdown',rememberReferenceOpener);
   if(link.hash==='#cls-shadow')link.addEventListener('click',event=>{
    if(event.isTrusted&&event.detail>0&&plainGemCatalogueClick(event)&&
      mediaVisits.get(activeMediaVisit)?.referencePointerOpener===link)pendingMediaShadowPointer=true;
   });
  }
 }else if(id==='tips'){
  initLaunchPlan();initDiscordPlayQuestTip();initPagePatchHistory("tips");
 }else if(id==='analytics'){
  renderMomentumChanges();syncSlidersUI();renderStaticCharts();renderAscendancyChart();
  document.getElementById('page-analytics').addEventListener('click',rememberMomentumClassOrigin);
  document.getElementById('chart-ascendancy').addEventListener('focusin',revealMomentumScoreFocus);
  document.getElementById('momentum-changes-list').addEventListener('focusin',revealMomentumChangeFocus);
 }
 initializedGuideViews.add(id);
}
// Small, authored examples. Skill tooltips are database evidence, not official patch sources.
// Named item skills with a reviewed 1.0 change. Standalone options are not combos.
const SYNERGY_ITEM_SKILLS={
 "picker-shattering-spite":{"name":"Shattering Spite","weapon":"atziris-contempt","role":"Granted by Atziri’s Contempt","action":"The explosion needs Bloodstone Lances already lodged in enemies in your Presence. Shattering Spite does not lodge its own lances. The 1.0 notes specify 0.45 seconds added to attack time, not total attack time.","itemUrl":"https://poe2db.tw/us/Atziris_Contempt","skillUrl":"https://poe2db.tw/us/Shattering_Spite","patchUrl":"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Rebalanced%20unique%20item%3A%20Atziri%27s%20Contempt"},
 "picker-righteous-descent":{"name":"Righteous Descent","weapon":"the-ordained","role":"Granted by The Ordained","action":"Righteous Descent can consume a nearby Fragment of Divinity to empower the leap. The 1.0 notes let it use supports for skills that leap into the air and specify 2.5 seconds added to attack time, not total attack time.","itemUrl":"https://poe2db.tw/us/The_Ordained","skillUrl":"https://poe2db.tw/us/Righteous_Descent","patchUrl":"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Rebalanced%20Unique%20item%3A%20The%20Ordained"},
 "picker-molten-crash":{"name":"Molten Crash","weapon":"fury-of-the-king","role":"Granted by Fury of the King","action":"Molten Crash shapeshifts and leaps, then slams and creates Molten Fissures. It consumes Rage to make additional fissures. The 1.0 notes specify 0.65 seconds added to attack time, not total attack time.","itemUrl":"https://poe2db.tw/us/Fury_of_the_King","skillUrl":"https://poe2db.tw/us/Molten_Crash","patchUrl":"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Rebalanced%20Unique%20item%3A%20Fury%20of%20the%20King"},
 "picker-soaring-midnight":{"name":"Soaring Midnight","weapon":"nightfall","role":"Granted by Nightfall","action":"Throw Nightfall with Soaring Midnight. While the shield is in flight, the skill becomes Embrace the Fall. The 1.0 notes specify 1.5 seconds base attack time for Embrace the Fall, not for Soaring Midnight.","itemUrl":"https://poe2db.tw/us/Nightfall","skillUrl":"https://poe2db.tw/us/Soaring_Midnight","patchUrl":"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Rebalanced%20Unique%20item%3A%20Nightfall"},
 "picker-mirror-of-refraction":{name:"Mirror of Refraction",weapon:"atziris-rule",role:"Granted by Atziri’s Rule",
  action:"The skill card lists 7 base copies when a Spell Projectile shatters a mirror. Returning projectiles aren’t copied. GGG’s 1.0 notes say shattering its mirrors no longer creates extra projectiles.",
  itemUrl:"https://poe2db.tw/us/Atziris_Rule",skillUrl:"https://poe2db.tw/us/Mirror_of_Refraction",patchUrl:"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Rebalanced%20Unique%20Item%3A%20Atziri%27s%20Rule"},
 "picker-starborn-onslaught":{name:"Starborn Onslaught",weapon:"twisted-empyrean",role:"Granted by Twisted Empyrean",
  action:"Chill or Freeze enemies to build 20 Glory, then use Starborn Onslaught. In 1.0 it adds 1.5 seconds to the attack time. That is not its total attack time.",
  itemUrl:"https://poe2db.tw/us/Twisted_Empyrean",skillUrl:"https://poe2db.tw/us/Starborn_Onslaught",patchUrl:"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Rebalanced%20Unique%20item%3A%20Twisted%20Empyrean"},
 "picker-coiling-bolts":{name:"Coiling Bolts",weapon:"liminal-coil",role:"Granted by Liminal Coil",
  action:"Fire one Physical and one Chaos projectile. They can chain through already Cursed enemies. GGG lists 9% base critical hit chance in 1.0.",
  itemUrl:"https://poe2db.tw/us/Liminal_Coil",skillUrl:"https://poe2db.tw/us/Coiling_Bolts",patchUrl:"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Rebalanced%20Unique%20Item%3A%20Liminal%20Coil"},
 "picker-the-stars-answer":{name:"The Stars Answer",weapon:"runeseeker-s-call",role:"Granted by Runeseeker’s Call",
  action:"You need at least 10,000 Mana to cast it. It repeatedly triggers Starfall near you. You can’t recast while it’s active, and you don’t cast Starfall separately.",
  itemUrl:"https://poe2db.tw/us/Runeseekers_Call",skillUrl:"https://poe2db.tw/us/The_Stars_Answer",patchUrl:"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Rebalanced%20Unique%20item%3A%20Runeseeker%27s%20Call"},
 "picker-fangs-of-agnar":{"name":"Fangs of Agnar","weapon":"agnar","role":"Granted by Agnar","action":"Swing to raise two walls of ice crystals, then slam to break them. This happens in one use of Fangs of Agnar.","itemUrl":"https://poe2db.tw/us/Agnar","skillUrl":"https://poe2db.tw/us/Fangs_of_Agnar","previewUrl":"https://pathofexile2.com/fullrelease#other"},
 "picker-batwing-brume":{"name":"Batwing Brume","weapon":"belmund-s-bane","role":"Granted by Belmund’s Bane","action":"Reappear at your target and leave a damaging bat swarm. Stand in the swarm for more Evasion. Batwing Brume cannot Impale.","itemUrl":"https://poe2db.tw/us/Belmunds_Bane","skillUrl":"https://poe2db.tw/us/Batwing_Brume","previewUrl":"https://www.youtube.com/watch?v=EbDVFY13mvw&t=123s"},
 "picker-tear-through-reality":{"name":"Tear Through Reality","weapon":"benevolence","role":"Granted by Benevolence","action":"Dash through an enemy or toward a spot you choose. Use it in Ready Stance to leave a burning tear as well.","itemUrl":"https://poe2db.tw/us/Benevolence","skillUrl":"https://poe2db.tw/us/Tear_Through_Reality","previewUrl":"https://pathofexile2.com/fullrelease#other"},
 "picker-siege-of-sands":{"name":"Siege of Sands","weapon":"elysium","role":"Granted by Elysium","action":"Channel, then dash through your target. Sand Mirages follow with their own dashes. Hitting an enemy already carrying Wind Blades makes those blades go off.","itemUrl":"https://poe2db.tw/us/Elysium","skillUrl":"https://poe2db.tw/us/Siege_of_Sands","previewUrl":"https://pathofexile2.com/fullrelease#other"},
 "picker-infernal-step":{"name":"Infernal Step","weapon":"oro-s-sacrifice","role":"Granted by Oro’s Sacrifice","action":"Teleport and strike. Repeated uses build Sacrificial Flames for more strikes and damage, but you also take more Fire damage yourself.","itemUrl":"https://poe2db.tw/us/Oros_Sacrifice","skillUrl":"https://poe2db.tw/us/Infernal_Step","previewUrl":"https://pathofexile2.com/fullrelease#other"},
 "picker-tasalios-charge":{"name":"Tasalio’s Charge","weapon":"riptide","role":"Granted by Riptide","action":"Lunge at an enemy. This attack can’t Freeze. Hit an already Frozen enemy to consume its Freeze, pull in nearby enemies, then make a cold explosion.","itemUrl":"https://poe2db.tw/us/Riptide","skillUrl":"https://poe2db.tw/us/Tasalios_Charge","previewUrl":"https://pathofexile2.com/fullrelease#other"},
 "picker-perfect-squall":{"name":"Perfect Squall","weapon":"windripper","role":"Granted by Windripper","action":"Hold to charge, then release with Perfect Timing so the shot bursts into smaller squalls. A small squall can consume a Whirlwind it touches.","itemUrl":"https://poe2db.tw/us/Windripper","skillUrl":"https://poe2db.tw/us/Perfect_Squall","previewUrl":"https://pathofexile2.com/fullrelease#other"},
 "picker-mana-drain":{name:"Mana Drain",weapon:"lifesprig",role:"Granted by Lifesprig",
  action:"Mana Drain leeches Mana from an enemy. It comes from the Attuned Wand base. Lifesprig’s Plant bonus is separate.",
  itemUrl:"https://poe2db.tw/us/Attuned_Wand#Unique",skillUrl:"https://poe2db.tw/us/Mana_Drain",patchUrl:"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Reworked%20Unique%20Item%3A%20Lifesprig"},
 "picker-burning-effigy":{name:"Burning Effigy",weapon:"ashcaller",role:"Granted by Ashcaller",
  action:"Raise a totem to bombard Ignited enemies. The Searing Wand base grants Burning Effigy. The totem fires Molten Effusion, not you.",
  itemUrl:"https://poe2db.tw/us/Searing_Wand#Unique",skillUrl:"https://poe2db.tw/us/Burning_Effigy",patchUrl:"https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Ashcaller"},
 "picker-feast-of-flesh":{name:"Feast of Flesh",weapon:"the-unborn-lich",role:"Granted by The Unborn Lich",
  action:"Consume nearby corpses to recover Life and Mana over time. Feast of Flesh comes from the Ravenous Staff base, not a random Desecrated modifier.",
  itemUrl:"https://poe2db.tw/us/Ravenous_Staff#Unique",skillUrl:"https://poe2db.tw/us/Feast_of_Flesh",patchUrl:"https://pathofexile2.com/community/post/683/comment/1831#:~:text=The%20Prefix%20Desecrated%20Modifier%20no%20longer%20grants"},
 "picker-abyssal-pact":{name:"Abyssal Pact",weapon:"the-watcher-in-the-dark",role:"Granted by The Watcher in the Dark",
  action:"Cast Abyssal Pact to sacrifice some Life from a minion that can take damage. It deals Physical damage around that minion. This is the Rotwood Oar skill, not Lightless Stalker.",
  itemUrl:"https://poe2db.tw/us/Rotwood_Oar#Unique",skillUrl:"https://poe2db.tw/us/Abyssal_Pact",patchUrl:"https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20The%20Watcher%20in%20the%20Dark"},
 "picker-phantasmal-arrow":{name:"Phantasmal Arrow",weapon:"fairgraves-curse",role:"Granted by Fairgraves’ Curse",
  action:"Fire an arrow that sticks where it lands and explodes after a short delay. Phantasmal Arrow is the attack you use. Spectral Fire is a separate debuff.",
  itemUrl:"https://poe2db.tw/us/Artillery_Bow#Unique",skillUrl:"https://poe2db.tw/us/Phantasmal_Arrow",patchUrl:"https://pathofexile2.com/community/post/683#updated-patch-notes:~:text=Fairgraves%27%20Curse"},
 "picker-perfect-draw":{name:"Perfect Draw",weapon:"makoto",role:"Granted by Makoto",
  action:"Channel to sheathe your sword, then release to dash. Release with Perfect Timing to slash an enemy at the end of the dash.",
  itemUrl:"https://poe2db.tw/us/Makoto",skillUrl:"https://poe2db.tw/us/Perfect_Draw",patchUrl:"https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Makoto"},
 "picker-graven-stakes":{name:"Load Graven Stakes",weapon:"penance",role:"Granted by Penance",
  action:"Load your crossbow with stakes that Impale on hit and explode after a short delay. You can’t reload these stakes manually.",
  itemUrl:"https://poe2db.tw/us/Penance",skillUrl:"https://poe2db.tw/us/Graven_Stakes",patchUrl:"https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Penance"},
 "picker-arohonguis-bloodmoon":{name:"Arohongui’s Bloodmoon",weapon:"shattered-moon",role:"Granted by Shattered Moon",
  action:"Cast to create a frozen moon above you. Cast again to make it bigger before it flies at an enemy and deals Cold damage on impact.",
  itemUrl:"https://poe2db.tw/us/Shattered_Moon",skillUrl:"https://poe2db.tw/us/Arohonguis_Bloodmoon",patchUrl:"https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Shattered%20Moon"},
 "picker-arctic-cyclone":{name:"Arctic Cyclone",weapon:"shiversting",role:"Granted by Shiversting",
  action:"Channel to spin forward with your two-handed sword, hitting enemies around you.",
  itemUrl:"https://vaal.tools/uniques/shiversting/",itemLabel:"Exact Unique item (Vaal Tools)",skillUrl:"https://poe2db.tw/us/Arctic_Cyclone",patchUrl:"https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Shiversting"},
 "picker-blazing-vortex":{name:"Blazing Vortex",weapon:"the-flame-of-hope",role:"Granted by The Flame of Hope",
  action:"Shoot an arrow into the air. A fiery vortex forms where it lands, slowing enemies inside and dealing Fire damage over time.",
  itemUrl:"https://poe2db.tw/us/The_Flame_of_Hope",skillUrl:"https://poe2db.tw/us/Blazing_Vortex",patchUrl:"https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20The%20Flame%20of%20Hope"},
 "picker-mana-tempest":{name:"Mana Tempest",weapon:"bow-the-thaumic-draw",role:"Granted by The Thaumic Draw",
  action:"Cast a storm and stay inside it to empower spells that cost Mana. The storm drains your Mana. With this quiver, the benefits also apply to attacks.",
  itemUrl:"https://poe2db.tw/us/The_Thaumic_Draw",skillUrl:"https://poe2db.tw/us/Mana_Tempest",patchUrl:"https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20The%20Thaumic%20Draw"},
 "picker-blood-sacrifice":{name:"Blood Sacrifice",weapon:"viper-s-pledge",role:"Granted by Viper’s Pledge",
  action:"Sacrifice some of your Life to gain Blood Sacrament. While it lasts, your Attack Hits always inflict Bleeding and enemies in your Presence gain Corrupted Blood.",itemUrl:"https://vaal.tools/uniques/viper_s_pledge/",itemLabel:"Exact Unique item (Vaal Tools)",
  skillUrl:"https://vaal.tools/skills/blood_sacrifice/",skillLabel:"Skill card (Vaal Tools)"},
 "picker-feasting-blade":{name:"Feasting Blade",weapon:"sable-edge",role:"Granted by Sable Edge",
  action:"While active, Life Leech builds Blood Tithe instead of healing you. Build enough Blood Tithe to gain Blood Harvest.",itemUrl:"https://vaal.tools/uniques/sable_edge/",itemLabel:"Exact Unique item (Vaal Tools)",
  skillUrl:"https://vaal.tools/skills/feasting_blade/",skillLabel:"Skill card (Vaal Tools)",patchUrl:"https://pathofexile2.com/community/post/683/comment/1831#:~:text=New%20Unique%20item%3A%20Sable%20Edge.%20%28previously%20Rod%20of%20Enervation%29"},
 "picker-fungal-terrain":{name:"Fungal Terrain",weapon:"ervig-s-ruin",role:"Granted by Ervig’s Ruin",
  action:"Grow mushrooms that explode when touched by enemies, leaving spores that deal Physical damage over time. Crushing Earth is a separate Druidic Staff skill.",itemUrl:"https://vaal.tools/uniques/ervig_s_cane/",itemLabel:"Exact Unique item (Vaal Tools)",
  skillUrl:"https://vaal.tools/skills/fungal_terrain/",skillLabel:"Skill card (Vaal Tools)",patchUrl:"https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Ervig%27s%20Ruin"},
 "picker-staff-unleash":{name:"Unleash",weapon:"screamcatcher",role:"Granted by Screamcatcher",
  action:"Cast Unleash from the Roaring Staff base. Your next repeatable spell repeats twice if it has no cooldown.",
  itemUrl:"https://poe2db.tw/us/Roaring_Staff#Unique",skillUrl:"https://vaal.tools/skills/unleash_2/",skillLabel:"Spell card (Vaal Tools)",patchUrl:"https://pathofexile2.com/community/post/683#unique-items:~:text=New%20Unique%20item%3A%20Screamcatcher"},
 "picker-requiem":{name:"Requiem",weapon:"the-last-lament",role:"Granted by The Last Lament",
  action:"At 100 Anguish, use Compose Requiem. For 12 seconds, your Crossbow fires Requiem without using ammunition. Requiem no longer costs mana. That does not make your other Crossbow attacks free.",
  itemUrl:"https://poe2db.tw/us/The_Last_Lament",skillUrl:"https://poe2db.tw/us/Requiem#:~:text=Compose%20Requiem",patchUrl:"https://pathofexile2.com/community/post/683/comment/1831#:~:text=Rebalanced%20Unique%20item%3A%20The%20Last%20Lament"}
};
const SYNERGY_SKILLS={
 ...SYNERGY_ITEM_SKILLS,
 "p100-sk-new-viper-strike":{"name":"Viper Strike","weapon":"dagger","role":"Apply Poison","action":"Stab the target to Poison it.","db":"Viper_Strike"},
 "p100-sk-new-ethereal-knives":{"name":"Ethereal Knives","weapon":"dagger","role":"Apply Impale","action":"Outside Stealth, land the knives on that same target to Impale it.","db":"Ethereal_Knives"},
 "p100-sk-new-blade-vortex":{"name":"Blade Vortex","weapon":"dagger","role":"Extract Impale","action":"Channel near that enemy while it is still poisoned. The periodic channel extracts Impale; orbiting blade hits do not.","db":"Blade_Vortex"},
 "p100-checked-frost-wall":{"name":"Frost Wall","noWeaponListed":true,"role":"Place Ice Crystals","action":"Place a wall where you can line up your next hit on a crystal.","db":"Frost_Wall"},
 "p100-sk-6":{"name":"Glacial Cascade","weapon":"quarterstaff","role":"Break Ice Crystals","action":"Aim the final spike at an Ice Crystal so the crystal explodes.","db":"Glacial_Cascade"},
 "p100-sk-2":{"name":"Gas Grenade","weapon":"crossbow","role":"Make a Poison cloud","action":"Fire Gas Grenade and wait for its fuse to leave a cloud.","db":"Gas_Grenade"},
 "p100-sk-18-explosive-grenade":{"name":"Explosive Grenade","weapon":"crossbow","role":"Detonate the cloud","action":"Use Explosive Grenade as your Detonator: get its blast to the Poison cloud.","db":"Explosive_Grenade"},
 "picker-whirling-slash":{"name":"Whirling Slash","weapon":"spear","role":"Create a Whirlwind","action":"Use Whirling Slash to create a Whirlwind.","db":"Whirling_Slash"},
 "picker-twister":{"name":"Twister","weapon":"spear","role":"Consume the Whirlwind","action":"Send Twister through the Whirlwind before stepping out, so it consumes the Whirlwind and creates extra twisters.","db":"Twister"},
 "picker-lightning-rod":{"name":"Lightning Rod","weapon":"bow","role":"Plant a rod for lightning beams","action":"Plant a Lightning Rod near where you plan to shoot.","db":"Lightning_Rod"},
 "picker-lightning-arrow":{"name":"Lightning Arrow","weapon":"bow","role":"Send a chaining beam to the rod","action":"Fire Lightning Arrow into a nearby enemy or wall so a lightning beam can chain to the rod.","db":"Lightning_Arrow"},
 "picker-tornado-shot":{"name":"Tornado Shot","weapon":"bow","role":"Place the Tornado","action":"Place the Tornado where you can aim your next shot directly into it.","db":"Tornado_Shot"},
 "picker-ice-shot":{"name":"Ice Shot","weapon":"bow","role":"Send an arrow into the Tornado","action":"Fire the Ice Shot arrow into the placed Tornado so it spits out copied arrows.","db":"Ice_Shot"},
 "picker-rolling-slam":{"name":"Rolling Slam","weapon":"mace","role":"Build Stun with the first slam","action":"Use Rolling Slam to build Stun with its first hit. Check whether the enemy is Primed for Stun after the attack.","db":"Rolling_Slam"},
 "picker-boneshatter":{"name":"Boneshatter","weapon":"mace","role":"Trigger Heavy Stun and a shockwave","action":"Hit the enemy with Boneshatter once it shows Primed for Stun. This triggers Heavy Stun and a shockwave.","db":"Boneshatter"},
 "picker-lunar-assault":{"name":"Lunar Assault","weapon":"talisman","role":"Build Freeze in Werewolf form","action":"Use Lunar Assault in Werewolf form to build Freeze until the enemy is Frozen.","db":"Lunar_Assault"},
 "picker-shred":{"name":"Shred","weapon":"talisman","role":"Hit a Frozen enemy to make Ice Fragments","action":"Use Shred, your basic Werewolf attack, on that Frozen enemy to trigger Ice Fragments. They land and explode.","db":"Shred"},
 "picker-tempest-flurry":{"name":"Tempest Flurry","weapon":"quarterstaff","role":"Build Combo by Striking enemies","action":"Land Tempest Flurry Strikes on enemies until there’s enough Combo to place the Bell.","db":"Tempest_Flurry"},
 "picker-tempest-bell":{"name":"Tempest Bell","weapon":"quarterstaff","role":"Place the Bell and strike it","action":"Place Tempest Bell near the enemies, then hit the Bell itself to make damaging shockwaves.","db":"Tempest_Bell"},
 "picker-sand-scour":{"name":"Sand Scour","weapon":"sword","role":"Enter Sand Stance under the right condition","action":"Heavy Stun an enemy with Sand Scour or consume an available Frenzy Charge with it. Hold the skill to enter Sand Stance.","db":"Sand_Scour"},
 "picker-perforate":{"name":"Perforate","weapon":"sword","role":"Release Sand Disks from Sand Stance","action":"Use Perforate while in Sand Stance. The drill’s first hit on each enemy releases Sand Disks.","db":"Perforate"},
 "picker-shield-wall":{"name":"Shield Wall","weapon":"armoured-shield","role":"Place the wall","action":"Use your Armoured Shield to put a wall near the enemies.","db":"Shield_Wall"},
 "picker-shield-charge":{"name":"Shield Charge","weapon":"armoured-shield","role":"Shatter the wall segments","action":"Use Shield Charge to shatter the wall. Its segments explode and damage nearby enemies.","db":"Shield_Charge"},
 "picker-heart-of-ice":{"name":"Heart of Ice","weapon":"whispering-ice","role":"Chill enemies in your Presence","action":"With Heart of Ice active, get enemies into your Presence and check that they are Chilled.","db":"Heart_of_Ice"},
 "picker-icestorm":{"name":"Icestorm","weapon":"whispering-ice","role":"Consume Chill or Freeze for improved bolts","action":"While the affected enemies are in front of you, cast Icestorm to consume their Chill or Freeze and improve its bolts.","db":"Icestorm"},
 "picker-power-siphon":{"name":"Power Siphon","weapon":"adonias-ego","role":"Gain Power Charges by culling enemies","action":"Use Power Siphon on enemies highlighted as being in Culling range. A hit culls the enemy and grants a Power Charge.","db":"Power_Siphon"},
 "picker-pinnacle-of-power":{"name":"Pinnacle of Power","weapon":"adonias-ego","role":"Spend maximum Power Charges","action":"Wait until you have maximum Power Charges, then activate Pinnacle of Power to consume all of them for its elemental buff.","db":"Pinnacle_of_Power"},
 "picker-glacial-bolt":{"name":"Glacial Bolt","weapon":"crossbow","role":"Place Ice Crystals","action":"Fire Glacial Bolt to place Ice Crystals near enemies.","db":"Glacial_Bolt"},
 "p100-sk-6-fragmentation-rounds":{"name":"Fragmentation Rounds","weapon":"crossbow","role":"Shatter your Ice Crystal","action":"Switch ammo on the same Crossbow and aim Fragmentation Rounds at one of your crystals, not the enemy.","db":"Fragmentation_Rounds"},
 "p100-sk-18":{"name":"Stormblast Bolts","weapon":"crossbow","role":"Lodge bolts near enemies","action":"Fire Stormblast Bolts so the bolts lodge close to your target.","reference":["Stormblast Bolts 1.0 changes (PoE2DB mirror)","https://poe2db.tw/us/Version_1.0.0#:~:text=Can%20now%20be%20detonated%20if%20they%20are%20hit%20by%20an%20arcing%20shot"]},
 "p100-sk-3":{"name":"Galvanic Rounds","weapon":"crossbow","role":"Chain a shot to detonate a bolt","action":"Switch ammo on the same Crossbow and shoot a nearby enemy. If the lightning beam chains to a lodged bolt, the bolt detonates.","reference":["GGG: Shockburst Rounds renamed to Galvanic Rounds","https://pathofexile2.com/community/post/683/comment/1831#:~:text=Shockburst%20Rounds%3A%20Has%20been%20renamed%20to%20Galvanic%20Rounds"]},
 "picker-volcanic-fissure":{"name":"Volcanic Fissure","weapon":"mace","role":"Lay a Molten Fissure","action":"Lay a Molten Fissure where you can land your next Slam.","db":"Volcanic_Fissure"},
 "p100-sk-sys3-earthshatter":{"name":"Earthshatter","weapon":"mace","role":"Set off a spreading Aftershock","action":"Use Earthshatter on the existing Molten Fissure. This different Slam makes that fissure produce a spreading Aftershock.","db":"Earthshatter"},
 "picker-pounce":{"name":"Pounce","weapon":"talisman","role":"Mark an enemy on landing","action":"Hit with Pounce to trigger Predator’s Mark on the highest-rarity enemy hit. If you socketed another Mark into Pounce, it triggers that Mark instead.","db":"Pounce"},
 "picker-cross-slash":{"name":"Cross Slash","weapon":"talisman","role":"Activate the Mark and release a shockwave","action":"Land both Cross Slash gouges on the same Marked enemy to activate its Mark and trigger an extra shockwave.","db":"Cross_Slash"},
 "picker-permafrost-bolts":{"name":"Permafrost Bolts","weapon":"crossbow","role":"Build Freeze","action":"Shoot with Permafrost Bolts until the target is Frozen. Chill isn’t enough.","db":"Permafrost_Bolts"},
 "p100-sk-new-pestilent-volley":{"name":"Pestilent Volley","weapon":"dagger","role":"Spread the strongest active Poison","action":"Lodge one of the knives in that enemy while it’s still Poisoned. The cloud can spread the strongest Poison from that hit target.","db":"Pestilent_Volley"},
 "picker-frozen-locus":{"name":"Frozen Locus","weapon":"quarterstaff","role":"Place an Ice Crystal","action":"Leap back with Frozen Locus to place an Ice Crystal where you can line up the next strike.","db":"Frozen_Locus"},
 "picker-killing-palm":{"name":"Killing Palm","weapon":"quarterstaff","role":"Cull for Power Charges","action":"Use Killing Palm on an enemy in Culling range. Getting the kill, not just hitting, grants a Power Charge.","db":"Killing_Palm"},
 "picker-falling-thunder":{"name":"Falling Thunder","weapon":"quarterstaff","role":"Spend Power Charges for projectiles","action":"With a Power Charge banked, face the next group and slam to send lightning projectiles forward.","db":"Falling_Thunder"},
 "p100-sk-new-bloodied-blade":{"name":"Bloodied Blade","weapon":"sword","role":"Spend a Frenzy Charge to inflict Bleeding","action":"Start with a Frenzy Charge. Spend it with Bloodied Blade and land the gore explosion so it actually inflicts Bleeding.","db":"Bloodied_Blade"},
 "p100-sk-new-haemorrhage":{"name":"Haemorrhage","weapon":"sword","role":"Rupture the Bleeding","action":"Hit the same enemy while it’s still Bleeding to rupture the Bleeding and trigger gore.","db":"Haemorrhage"},
 "p100-sk-new-rain-of-steel":{"name":"Rain of Steel","weapon":"sword","role":"Build Glory and plant Buried Blades","action":"Heavy Stun enemies to build Glory. At full Glory, cast Rain of Steel near enemies to leave Buried Blades.","db":"Rain_of_Steel"},
 "p100-sk-new-blade-plunge":{"name":"Blade Plunge","weapon":"sword-twohand-single","role":"Release the channel to explode Buried Blades","action":"While the blades are still there, channel Blade Plunge on the same single two-handed sword, then release to explode them.","db":"Blade_Plunge"}
};
const SYNERGY_ROUTES=[
 {steps:["p100-sk-new-viper-strike","p100-sk-new-ethereal-knives","p100-sk-new-blade-vortex"],
  title:"Poison → Impale → extract",style:"Dagger setup and payoff.",
  evidence:"1.0 preview skill cards",
  notes:"Extracting Impale while the target is poisoned triggers a physical burst based on stored Impale damage. In 1.0.0b, that burst’s Festering Wounds debuff lasts 8 seconds. Ethereal Knives from Stealth uses spectral knives that do not hit; use the normal version for this example.",
  sources:[["GGG: Poison and Impale rule","https://pathofexile2.com/community/post/683#:~:text=Extracting%20Impale%20from%20a%20Poisoned%20target"],["GGG: 1.0.0b duration","https://pathofexile2.com/community/post/8442"]]},
 {steps:["p100-checked-frost-wall","p100-sk-6"],
  title:"Place Ice Crystals → break Ice Crystals",style:"Crystal setup and quarterstaff payoff.",
  evidence:"Named skill cards; GGG 1.0 notes for the separate Freeze payoff",
  notes:"Frost Wall is a spell with no weapon listed. Cast it with your Quarterstaff set active to avoid a swap. Breaking a crystal and consuming Freeze are separate payoffs. The Freeze bonus requires the final spike to hit an already Frozen enemy; hitting a crystal does not by itself meet the Frozen-enemy condition.",
  sources:[["GGG: Glacial Cascade’s separate Freeze rule","https://pathofexile2.com/community/post/683#quarterstaff-skill-changes:~:text=Glacial%20Cascade%3A%20Final%20Burst"]]},
 {steps:["p100-sk-2","p100-sk-18-explosive-grenade"],
  title:"Make a Poison cloud → detonate it",style:"Crossbow setup and payoff.",
  evidence:"Database skill descriptions",
  notes:"In 1.0, an already Ignited enemy touching the cloud no longer detonates it. Use the Detonator rather than waiting for contact.",
  sources:[["GGG: Poison cloud detonation change","https://pathofexile2.com/community/post/683#skill-changes:~:text=Poison%20clouds%20no%20longer%20detonate%20when%20they%20are%20touching%20an%20ignited%20enemy."]]},
 {steps:["picker-whirling-slash","picker-twister"],
  title:"Create a Whirlwind → make extra twisters",style:"Spear setup and payoff.",
  evidence:"Database skill descriptions",
  notes:"Twister needs to touch the Whirlwind to use it up. Leaving the Whirlwind’s area first collapses it, so stay inside until Twister reaches it.",
  sources:[]},
 {steps:["picker-lightning-rod","picker-lightning-arrow"],
  title:"Plant a Lightning Rod → chain a beam to it",style:"Bow setup and payoff.",
  evidence:"Database skill descriptions",
  notes:"The lightning beam chains, not the arrow projectile itself. Aim at an enemy or wall close enough for a beam to reach the planted rod.",
  sources:[]},
 {steps:["picker-tornado-shot","picker-ice-shot"],
  title:"Place a Tornado → copy an Ice Shot arrow",style:"Bow setup and payoff.",
  evidence:"Database skill descriptions",
  notes:"Aim the arrow into the Tornado itself. The skill descriptions establish copied arrows, not whether the copies produce Ice Shot’s cone or shards.",
  sources:[]},
 {steps:["picker-rolling-slam","picker-boneshatter"],
  title:"Build Stun → trigger Heavy Stun",style:"One- or two-handed mace setup and payoff.",
  evidence:"Database skill descriptions",
  notes:"Rolling Slam builds Stun; wait for the target to become Primed. Boneshatter is the payoff and cannot build Stun itself.",
  sources:[]},
 {steps:["picker-lunar-assault","picker-shred"],
  title:"Freeze the enemy → make exploding Ice Fragments",style:"Talisman and Werewolf for both steps.",
  evidence:"Database skill descriptions",
  notes:"Shred needs a target that is already Frozen when it hits; Chill alone is not enough. Both skills use Werewolf form.",
  sources:[]},
 {steps:["picker-tempest-flurry","picker-tempest-bell"],
  title:"Build Combo → hit the Bell for shockwaves",style:"Quarterstaff setup and payoff.",
  evidence:"Database skill descriptions",
  notes:"Successful Strikes on enemies build Combo before placement. After placing the Bell, hit the Bell, not just the enemy beside it, to trigger its shockwave.",
  sources:[]},
 {steps:["picker-sand-scour","picker-perforate"],
  title:"Enter Sand Stance → release Sand Disks",style:"One- or two-handed sword setup and payoff.",
  evidence:"Database skill descriptions",
  notes:"Sand Scour needs to Heavy Stun a target or actually consume a Frenzy Charge for the hold to enter Sand Stance. A hold without either condition gives Ready Stance instead. Perforate’s Sand Disks are the Sand Stance payoff, not the normal drill’s payoff.",
  sources:[]},
 {steps:["picker-shield-wall","picker-shield-charge"],
  title:"Place a wall → shatter it with Shield Charge",style:"Armoured Shield setup and payoff.",
  evidence:"Database skill descriptions",
  notes:"Both skills explicitly require an Armoured Shield. A Buckler does not qualify; neither does an unspecified offhand.",
  sources:[]},
 {steps:["picker-heart-of-ice","picker-icestorm"],
  title:"Chill enemies → fuel Icestorm",style:"Item-granted setup and payoff on the same staff.",
  evidence:"Database item and skill descriptions",
  notes:"This routine needs the named unique, not just a staff. Heart of Ice supplies Chill in your Presence; Icestorm consumes the Chill or Freeze on enemies in front of you. Keep the staff equipped for both steps.",
  sources:[["PoE2DB: The Whispering Ice item","https://poe2db.tw/us/The_Whispering_Ice"]]},
 {steps:["picker-power-siphon","picker-pinnacle-of-power"],
  title:"Cull enemies → spend maximum Power Charges",style:"Item-granted setup and payoff on the same wand.",
  evidence:"Database item and skill descriptions",
  notes:"Power Siphon only targets enemies in Culling range. Pinnacle of Power needs maximum Power Charges, not just some. The named wand grants both skills; a generic wand does not prove that it grants Pinnacle of Power.",
  sources:[["PoE2DB: Adonia’s Ego item","https://poe2db.tw/us/Adonias_Ego"]]},
 {"steps":["picker-glacial-bolt","p100-sk-6-fragmentation-rounds"],"title":"Place Ice Crystals → shatter one","style":"Use two ammo skills on the same Crossbow.","evidence":"Database skill descriptions; GGG 0.3 patch notes","notes":"The crystal hit does not require a Frozen enemy. The 1.0 change to the explosion bonus against Frozen Unique enemies is separate.","sources":[["GGG: Ice Crystal shattering rule","https://www.pathofexile.com/forum/view-thread/3826682"],["PoE2DB: 1.0 patch notes mirror","https://poe2db.tw/us/Version_1.0.0"]]},
 {"steps":["p100-sk-18","p100-sk-3"],"title":"Lodge Stormblast Bolts → chain a shot into one","style":"Use two ammo skills on the same Crossbow.","evidence":"GGG 1.0 patch notes and PoE2DB mirror","notes":"The chain must hit a lodged bolt. This does not establish the Detonator-only bonus. The 1.0 notes call out the old skill name, Shockburst Rounds, in the rename.","sources":[]},
 {"steps":["picker-volcanic-fissure","p100-sk-sys3-earthshatter"],"title":"Lay a Molten Fissure → set off its Aftershock","style":"One- or two-handed mace setup and payoff.","evidence":"Skill cards and official 1.0 and 1.0.1 patch notes","notes":"The second Slam must be a different skill and land on the existing Molten Fissure. Earthshatter’s Earthen Pillars are separate; detonating them is not needed. Fissure Aftershocks have a 0.5 s minimum repeat interval. Separate fissures can hit the same enemy at once; branches count as one. In 1.0.1, the fissure-creating skill’s Aftershocks deal 40% less damage (was 70% less in 1.0). This does not affect Earthshatter’s own hit or Pillars.","sources":[["GGG: 1.0 Molten Fissure Aftershock rules","https://pathofexile2.com/community/post/683/comment/1831#skill-changes:~:text=Aftershocks%20of%20Molten%20Fissures"],["GGG: 1.0.1 Molten Fissure damage","https://pathofexile2.com/community/post/24252"]]},
 {"steps":["picker-pounce","picker-cross-slash"],"title":"Mark with Pounce → hit both Cross Slash gouges","style":"Talisman and Werewolf for both steps.","evidence":"Database skill descriptions; 1.0 patch notes mirror cross-checked","notes":"Both gouges must hit the same Marked enemy. Ice Fragments are a separate Cross Slash interaction and are not required for the Mark payoff.","sources":[]},
 {"steps":["picker-permafrost-bolts","p100-sk-6-fragmentation-rounds"],"title":"Freeze the enemy → shatter it with Fragmentation Rounds","style":"Use both ammo skills on the same Crossbow.","evidence":"Prelaunch skill cards.","notes":"This is the Frozen-enemy payoff. Exploding an Ice Crystal is a separate routine.","sources":[],"stepCopy":{"p100-sk-6-fragmentation-rounds":{"role":"Consume Freeze on the enemy","action":"Swap ammo, not weapons. Shoot that Frozen enemy to consume its Freeze and make an explosion."}}},
 {"steps":["p100-sk-new-viper-strike","p100-sk-new-pestilent-volley"],"title":"Poison an enemy → spread its strongest Poison","style":"Use both with the same Dagger.","evidence":"Prelaunch skill cards.","notes":"The knife must lodge in the Poisoned enemy. A knife stuck in the ground doesn’t pick up that enemy’s Poison for you.","sources":[]},
 {"steps":["picker-frozen-locus","p100-sk-6"],"title":"Place your Ice Crystal → shatter it with the final spike","style":"Use both skills on the same Quarterstaff.","evidence":"Prelaunch skill cards.","notes":"You’re aiming at your crystal. The separate Frozen-enemy payoff is not required.","sources":[]},
 {"steps":["picker-killing-palm","picker-falling-thunder"],"title":"Cull for Power Charges → spend them on lightning projectiles","style":"Use both with the same Quarterstaff.","evidence":"Prelaunch skill cards.","notes":"Falling Thunder can still slam with no charges. This routine is about the extra projectiles you get from spending charges.","sources":[]},
 {"steps":["picker-permafrost-bolts","p100-sk-6"],"title":"Freeze with a Crossbow → Glacial Cascade if still Frozen","style":"Needs a Crossbow and a Quarterstaff. Use the set shown on each step.","evidence":"Skill descriptions.","notes":"No crystal is needed for the Freeze payoff.","sources":[],"stepCopy":{"p100-sk-6":{"role":"Consume the enemy’s Freeze","action":"Switch to the Quarterstaff set. If the same enemy is still Frozen, hit it with Glacial Cascade’s final spike."}}},
 {"steps":["p100-sk-new-bloodied-blade","p100-sk-new-haemorrhage"],"title":"Inflict Bleeding → rupture it for a gore blast","style":"One- or two-handed sword setup and payoff.","evidence":"Named 1.0 prelaunch skill cards and 1.0 patch list.","notes":"Bring a Frenzy Charge; this pair doesn’t generate one. Bloodied Blade can also trigger the gore against a Parried target, but this route doesn’t provide Parry. No Blood Stance needed.","sources":[["1.0 notes: Bloodied Blade","https://poe2db.tw/us/Version_1.0.0#:~:text=New%20Skill%3A%20Bloodied%20Blade"],["1.0 notes: Haemorrhage","https://poe2db.tw/us/Version_1.0.0#:~:text=New%20Skill%3A%20Haemorrhage"]]},
 {"steps":["p100-sk-new-rain-of-steel","p100-sk-new-blade-plunge"],"title":"Plant Buried Blades → explode them on release","style":"Both steps use the same single two-handed sword.","evidence":"Named 1.0 prelaunch skill cards and 1.0 patch list.","notes":"Rain of Steel can normally use either sword type. This example uses one two-handed sword for both steps. Wait for full Glory and detonate while blades are still there.","sources":[["1.0 notes: Rain of Steel","https://poe2db.tw/us/Version_1.0.0#:~:text=New%20Skill%3A%20Rain%20of%20Steel"],["1.0 notes: Blade Plunge","https://poe2db.tw/us/Version_1.0.0#:~:text=New%20Skill%3A%20Blade%20Plunge"]]}
];
const SYNERGY_WEAPON_LABELS={bow:"Bow",crossbow:"Crossbow",dagger:"Dagger",mace:"Mace (one- or two-handed)",quarterstaff:"Quarterstaff",spear:"Spear",talisman:"Talisman",sword:"Sword (one- or two-handed)","sword-twohand-single":"Two-handed sword","armoured-shield":"Armoured Shield","whispering-ice":"The Whispering Ice (Permafrost Staff)","adonias-ego":"Adonia’s Ego (Siphoning Wand)","atziris-rule":"Atziri’s Rule (Staff)","twisted-empyrean":"Twisted Empyrean (Two-handed Mace)","the-last-lament":"The Last Lament (Crossbow)","atziris-contempt":"Atziri’s Contempt (Spear)","the-ordained":"The Ordained (Spear)","fury-of-the-king":"Fury of the King (Talisman)","nightfall":"Nightfall (Shield)","liminal-coil":"Liminal Coil (Twisted Wand)","runeseeker-s-call":"Runeseeker’s Call (Runic Fork)","agnar":"Agnar (Two-handed Sword)","belmund-s-bane":"Belmund’s Bane (Dagger)","benevolence":"Benevolence (One-handed Sword)","elysium":"Elysium (One-handed Sword)","oro-s-sacrifice":"Oro’s Sacrifice (Two-handed Sword)","riptide":"Riptide (Spear)","windripper":"Windripper (Bow)","lifesprig":"Lifesprig (Attuned Wand)","ashcaller":"Ashcaller (Searing Wand)","the-unborn-lich":"The Unborn Lich (Ravenous Staff)","the-watcher-in-the-dark":"The Watcher in the Dark (Rotwood Oar)","fairgraves-curse":"Fairgraves’ Curse (Artillery Bow)","makoto":"Makoto (Cursed Blade)","penance":"Penance (Conscripted Instrument)","shattered-moon":"Shattered Moon (Frigid Wand)","shiversting":"Shiversting (Bastard Sword)","the-flame-of-hope":"The Flame of Hope (Tribal Bow)","bow-the-thaumic-draw":"Bow + The Thaumic Draw (Volant Quiver)","viper-s-pledge":"Viper’s Pledge (Bloodletting Dagger)","sable-edge":"Sable Edge (Covetous Blade)","ervig-s-ruin":"Ervig’s Ruin (Druidic Staff)","screamcatcher":"Screamcatcher (Roaring Staff)"};
// These capabilities come only from the indicated set. Missing gear isn't inferred.
const SYNERGY_SET_CAPABILITIES={
 bow:["bow"],crossbow:["crossbow"],dagger:["dagger"],mace:["mace"],quarterstaff:["quarterstaff"],spear:["spear"],talisman:["talisman"],
 "sword-1h":["sword"],"sword-2h":["sword","sword-twohand-single"],"sword-dual":["sword"],
 "sword-armoured":["sword","armoured-shield"],"sword-buckler":["sword"],"armoured-shield":["armoured-shield"],
 "whispering-ice":["whispering-ice"],"adonias-ego":["adonias-ego"],"atziris-rule":["atziris-rule"],"twisted-empyrean":["twisted-empyrean"],"the-last-lament":["the-last-lament"],"atziris-contempt":["atziris-contempt"],"the-ordained":["the-ordained"],"fury-of-the-king":["fury-of-the-king"],"nightfall":["nightfall"],"liminal-coil":["liminal-coil"],"runeseeker-s-call":["runeseeker-s-call"],"agnar":["agnar"],"belmund-s-bane":["belmund-s-bane"],"benevolence":["benevolence"],"elysium":["elysium"],"oro-s-sacrifice":["oro-s-sacrifice"],"riptide":["riptide"],"windripper":["windripper"],"lifesprig":["lifesprig"],"ashcaller":["ashcaller"],"the-unborn-lich":["the-unborn-lich"],"the-watcher-in-the-dark":["the-watcher-in-the-dark"],"fairgraves-curse":["fairgraves-curse"],"makoto":["makoto"],"penance":["penance"],"shattered-moon":["shattered-moon"],"shiversting":["shiversting"],"the-flame-of-hope":["the-flame-of-hope"],"bow-the-thaumic-draw":["bow-the-thaumic-draw"],"viper-s-pledge":["viper-s-pledge"],"sable-edge":["sable-edge"],"ervig-s-ruin":["ervig-s-ruin"],"screamcatcher":["screamcatcher"]
};
function bindSynergyLink(link,activate){
 if(!link)return;
 let fromEnter=false;
 const plain=e=>!e.defaultPrevented&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey;
 link.addEventListener('keydown',event=>{
  // Firefox can dispatch a trusted Enter click with mouse-style detail=1.
  fromEnter=event.isTrusted&&plain(event)&&event.key==='Enter'&&!event.isComposing&&
    !event.repeat&&document.activeElement===link;
 });
 for(const type of ['blur','pointerdown','keyup'])link.addEventListener(type,()=>{fromEnter=false;});
 link.addEventListener('click',event=>{
  const keyboard=event.isTrusted&&document.activeElement===link&&(fromEnter||event.detail===0);
  fromEnter=false;
  if(!plain(event)||event.button!==0)return;
  activate(event,keyboard);
 });
}
const SYNERGY_LIMINAL_ITEM_ID='unique:liminal-coil:regular';
const SYNERGY_LIMINAL_ITEM_HASH='#item='+encodeURIComponent(SYNERGY_LIMINAL_ITEM_ID);
let pendingSynergyItem=null;
const CURRENT_SUPPORT_BROWSE_DOCUMENT=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
let currentSupportBrowseSequence=0,pendingCurrentSupportBrowse=null;
function restoreCurrentSupportBrowseOrigin(event){
 const receipt=history.state?.currentSupportBrowseOrigin;
 if(!event?.oldURL||new URL(event.oldURL).hash!=='#page=search-roadmap'||location.hash!==receipt?.from||
    receipt.document!==CURRENT_SUPPORT_BROWSE_DOCUMENT||!Number.isFinite(receipt.y)||
    activeCurrentSupportBrowse?.key!==receipt.key||activeCurrentSupportBrowse.document!==receipt.document)return false;
 activeCurrentSupportBrowse=null;
 routeToGuideView('p100',()=>{
  goPageReady('p100',false);
  const link=document.getElementById('synergy-browse-current-supports');
  if(!link)return;
  link.closest('details').open=true;
  link.focus({preventScroll:true});
  const seq=guideViewSequence,guard=new AbortController(),{signal}=guard;
  const stop=()=>guard.abort();
  for(const type of ['pointerdown','wheel','touchstart','keydown','hashchange','pagehide'])
   window.addEventListener(type,stop,{capture:true,passive:true,signal});
  const place=()=>{
   if(signal.aborted||seq!==guideViewSequence||location.hash!==receipt.from||document.activeElement!==link){stop();return;}
   revealGuideFocus(link);
  };
  window.scrollTo({top:receipt.y,behavior:'instant'});
  place();requestAnimationFrame(()=>requestAnimationFrame(place));
  setTimeout(()=>{place();stop();},180);
 });
 return true;
}
let activeCurrentSupportBrowse=null;
function initSkillSynergy(){
 const picker=document.getElementById("skill-synergy-picker");
 if(!picker)return;
 const browse=picker.querySelector("#synergy-browse-classes");
 bindSynergyLink(browse,(event,keyboard)=>{
  const state={...history.state};
  if(keyboard){
   history.replaceState({...state,skillSynergyBrowseReturn:{visit:performance.timeOrigin,from:location.hash,y:scrollY}},'',location.href);
  }else if(Object.hasOwn(state,'skillSynergyBrowseReturn')){
   delete state.skillSynergyBrowseReturn;history.replaceState(state,'',location.href);
  }
  // Leave the default link navigation and its Back/Forward entry intact.
 });
 const supportBrowse=picker.querySelector('#synergy-browse-current-supports');
 bindSynergyLink(supportBrowse,(event,keyboard)=>{
  if(!event.isTrusted||currentPage!=='p100'||!picker.open||!supportBrowse.getClientRects().length||
     !['#skill-synergy','#page=p100'].includes(location.hash))return;
  const state={...history.state};
  pendingCurrentSupportBrowse=null;
  if(keyboard){
   const receipt={document:CURRENT_SUPPORT_BROWSE_DOCUMENT,key:++currentSupportBrowseSequence,from:location.hash,y:scrollY};
   state.currentSupportBrowseOrigin=receipt;pendingCurrentSupportBrowse=receipt;
  }else delete state.currentSupportBrowseOrigin;
  history.replaceState(state,'');
 });
 const primary=picker.querySelector("#synergy-weapon");
 const secondary=picker.querySelector("#synergy-swap");
 const select=picker.querySelector("#synergy-skill");
 const result=picker.querySelector("#synergy-result");
 const status=picker.querySelector("#synergy-status");
 const alternates=document.createElement("div");
 alternates.id="synergy-alternate-choices";
 alternates.hidden=true;
 select.closest("fieldset").after(alternates);
 let usable=[],soloSets=new Map(),shownAlternates="";
 const capabilities=value=>Object.hasOwn(SYNERGY_SET_CAPABILITIES,value)?SYNERGY_SET_CAPABILITIES[value]:[];
 const weaponNames=list=>list.filter(w=>w!=="sword"||!list.includes("sword-twohand-single")).map(w=>SYNERGY_WEAPON_LABELS[w]).join(", ");
 function stepRequirements(id){
  const item=SYNERGY_SKILLS[id];
  return item?.noWeaponListed===true?[]:(item?.requiresAll||[item?.weapon]);
 }
 const stepFits=(id,set,declared)=>{
  if(!declared)return false;
  const item=SYNERGY_SKILLS[id], required=stepRequirements(id);
  return item?.noWeaponListed===true||Boolean(required.length&&required.every(weapon=>weapon&&set.includes(weapon)));
 };
 const stepWeaponLabel=id=>SYNERGY_SKILLS[id]?.noWeaponListed===true
  ?"No weapon listed on this skill card."
  :"Requires: "+weaponNames(stepRequirements(id));
 // Preview other-set choices without claiming the selected skill combines with them.
 function independentSetChoices(anchor,activeSets){
  if(activeSets.size!==1)return '';
  const otherSet=activeSets.has(1)?2:1, options=new Map();
  for(const [id,set] of soloSets)if(id!==anchor&&set===otherSet)options.set(id,SYNERGY_SKILLS[id].name);
  for(const {route,stepSets} of usable){
   if(route.steps.includes(anchor)||!stepSets.every(value=>value===otherSet))continue;
   const id=route.steps[0];
   if(!options.has(id))options.set(id,route.steps.map(step=>SYNERGY_SKILLS[step].name).join(' + '));
  }
  if(!options.size)return '';
  const buttons=[...options].map(([id,label])=>`<button type="button" class="btn" data-other-set-skill="${esc(id)}">See ${esc(label)}</button>`).join(' ');
  return `<div data-synergy-other-set><p><strong>Separate choices on Set ${otherSet}</strong> · These don’t use ${esc(SYNERGY_SKILLS[anchor].name)}.</p>${buttons}</div>`;
 }
 function showIndependentChoices(anchor,activeSets){
  const markup=anchor?independentSetChoices(anchor,activeSets):"";
  if(markup===shownAlternates)return;
  shownAlternates=markup;
  alternates.innerHTML=markup;
  alternates.hidden=!markup;
 }
 alternates.addEventListener('click',event=>{
  const button=event.target.closest('[data-other-set-skill]');
  if(!button||!alternates.contains(button))return;
  const id=button.dataset.otherSetSkill;
  if(![...select.options].some(c=>c.value===id))return;
  select.value=id;render();
  const heading=result.querySelector('h3');
  if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});revealGuideFocus(heading);}
 });
 function renderAnnouncedPickerPatch100c(id){
  const what=id==='picker-blazing-vortex'?'Blazing Vortex':id==='picker-tornado-shot'?'Tornado Shot’s tornadoes':'';
  return what?'<p class="launch-fix" data-announced-picker-patch="'+esc(id)+'"><a class="entity-link" href="https://pathofexile2.com/community/post/12865" target="_blank" rel="noopener noreferrer">1.0.0c notes ↗</a> '+esc(what)+' cannot copy Returning Projectiles in 1.0.0c. The earlier hotfix only stopped those copies from dealing damage.</p>'+renderTornadoHotfix101(id):'';
 }
 function render(cleared=""){
  const anchor=SYNERGY_SKILLS[select.value];
  const set=soloSets.get(select.value);
  if(anchor&&set){
   const condition=set===2?"Set 2: switch to "+weaponNames(stepRequirements(select.value))+" before using this skill."
    :"Set 1: use this skill with "+weaponNames(stepRequirements(select.value))+" equipped.";
   showIndependentChoices(select.value,new Set([set]));
   const exactItem=select.value==='picker-coiling-bolts'&&anchor.weapon==='liminal-coil';
   const guideLink=exactItem?`<a id="synergy-current-item" href="${SYNERGY_LIMINAL_ITEM_HASH}">Liminal Coil details</a> · `:'';
   result.innerHTML=`<h3>${esc(anchor.name)} · ${esc(anchor.role)}</h3><p><strong>${esc(stepWeaponLabel(select.value))}</strong></p><p data-weapon-result><strong>${esc(condition)}</strong></p><p>${esc(anchor.action)}</p><p>Item-granted skill only.</p>${renderAnnouncedPickerPatch100c(select.value)}<p class="release-notes">${guideLink}${anchor.previewUrl||anchor.patchUrl?`<a href="${esc(anchor.previewUrl||anchor.patchUrl)}" target="_blank" rel="noopener noreferrer">${anchor.previewUrl?"GGG 1.0 showcase":"GGG 1.0 patch notes"} ↗</a> · `:""}<a href="${esc(anchor.itemUrl)}" target="_blank" rel="noopener noreferrer">${esc(anchor.itemLabel||"Exact Unique item (PoE2DB)")} ↗</a>${anchor.skillUrl?` · <a href="${esc(anchor.skillUrl)}" target="_blank" rel="noopener noreferrer">${esc(anchor.skillLabel||"Skill card (PoE2DB)")} ↗</a>`:""}</p>`;
   if(exactItem)bindSynergyLink(result.querySelector('#synergy-current-item'),(event,keyboard)=>{
    const state={...history.state};
    if(!keyboard){
     if(Object.hasOwn(state,'synergyItemOrigin')){delete state.synergyItemOrigin;history.replaceState(state,'',location.href);}
     return;
    }
    const origin={visit:performance.timeOrigin,from:location.hash,y:scrollY};
    history.replaceState({...state,synergyItemOrigin:origin},'',location.href);
    pendingSynergyItem=origin;
    // Ordinary anchors still own history, modifier clicks and copying the deep link.
   });
   const announcement=anchor.name+". "+condition;
   if(status.textContent!==announcement)status.textContent=announcement;
   return;
  }
  const routes=anchor?usable.filter(item=>item.route.steps.includes(select.value)):[];
  if(!routes.length){
   showIndependentChoices("");
   const unlisted=primary.value==='other';
   const emptyPrompt=unlisted&&!secondary.value?"This picker can’t check an unlisted weapon. If your other weapon is listed, choose it in Set 2."
    :unlisted?"This picker can’t check an unlisted weapon. No reviewed examples match Set 2."
    :"No examples for these sets. Other skills may still work. Try a different weapon set.";
   const prompt=!primary.value?"Choose your first weapon to see skill examples."
    :!usable.length&&!soloSets.size?emptyPrompt
    :soloSets.size?"Pick a skill to see its weapon requirements and the exact item or an example.":"Pick a skill to see its weapon requirements and an example.";
   const count=select.options.length-1;
   result.innerHTML=count?"<p>"+esc(prompt)+"</p>":"";
   const setLabels=[primary,secondary].map((set,i)=>set.value
    ?"Set "+(i+1)+": "+set.selectedOptions[0].textContent.trim()+".":"").filter(Boolean);
   const choices=count?count+" reviewed skill "+(count===1?"choice. ":"choices. ")+setLabels.join(" "):prompt;
   const removed=SYNERGY_SKILLS[cleared];
   const hasNeededSet=removed&&[primary,secondary].some(set=>stepFits(cleared,capabilities(set.value),set.value));
   const reason=removed?(hasNeededSet||removed.noWeaponListed
    ?removed.name+" was cleared: it fits a weapon set, but has no example here. "
    :removed.name+" was cleared: it needs "+weaponNames(stepRequirements(cleared))+". "):"";
   const announcement=reason+choices;
   if(status.textContent!==announcement)status.textContent=announcement;
   return;
  }
  const cards=routes.map(({route,requirements,swap,stepSets})=>{
   const condition=stepSets.every(set=>set===2)
    ?"Set 2 only: switch to "+weaponNames(swap)+" before the first step. Both setup and payoff stay on Set 2."
    :swap.length?"This routine uses both sets. Switch to "+weaponNames(swap)+" for the steps marked Set 2."
    :requirements.length?"Listed weapon requirement met: "+weaponNames(requirements)+". Both setup and payoff use Set 1."
    :"No weapon listed for these skills. Both setup and payoff use Set 1.";
   const steps=route.steps.map((id,index)=>{
    const item=SYNERGY_SKILLS[id];
    const setNote=stepSets[index]===2?(stepSets[index-1]===2?" · Stay on your second weapon set.":" · Switch to your second weapon set.")
     :stepSets[index-1]===2?" · Return to your equipped weapon set.":"";
    const requirement=stepWeaponLabel(id)+setNote;
    const copy=route.stepCopy?.[id]||item;
    const [referenceLabel,referenceUrl]=item.reference||[item.name+" skill card (PoE2DB)","https://poe2db.tw/us/"+item.db];
    const guideLink=id==='picker-lightning-arrow'&&select.value===id&&primary.value==='bow'&&
     route.steps.length===2&&route.steps[0]==='picker-lightning-rod'&&route.steps[1]===id
     ?'<span> · </span><a id="synergy-lightning-arrow-patch" href="#p100-sk-lightning-arrow">Lightning Arrow in the 1.0 patch notes</a>':'';
    return `<li><strong>${esc(item.name)} · ${esc(copy.role)}</strong><div>${esc(requirement)}</div><div>${esc(copy.action)}</div><a href="${esc(referenceUrl)}" target="_blank" rel="noopener noreferrer">${esc(referenceLabel)} ↗</a>${guideLink}</li>`;
   }).join("");
   const sources=route.sources.map(([label,url])=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`).join(" · ");
   return {condition,html:`<section><h4>${esc(route.title)}</h4><p data-weapon-result><strong>${esc(condition)}</strong></p><p>${esc(route.style)}</p><ol class="cheat-list">${steps}</ol><p>${esc(route.notes)}</p><p class="release-notes">${esc(route.evidence)}${sources?" · "+sources:""}</p></section>`};
  });
  showIndependentChoices(select.value,new Set(routes.flatMap(route=>route.stepSets)));
  const weapon=stepWeaponLabel(select.value);
  const steps=[...new Set(routes.flatMap(({route})=>route.steps.filter(id=>id!=='p100-sk-6-fragmentation-rounds'||route.steps.includes('picker-permafrost-bolts'))))];
  const affected=[...new Set(steps.map(id=>SYNERGY_SKILLS[id].name))];
  const announced=steps.map(renderAnnouncedPickerPatch100c).join("");
  result.innerHTML=`<h3>${esc(anchor.name)} · ${esc(anchor.role)}</h3><p><strong>${esc(weapon)}</strong></p>${renderPickerSkillDelta101(select.value,anchor)}${announced}${affected.map(renderHotfix9).join("")}${cards.map(card=>card.html).join("")}`;
  const conditions=[...new Set(cards.map(card=>card.condition))];
  const announcement=anchor.name+". "+(cards.length===1?"":cards.length+" interaction examples. ")+conditions.join(" ");
  if(status.textContent!==announcement)status.textContent=announcement;
 }
 function refreshOptions(){
  const old=select.value;
  const main=capabilities(primary.value), second=capabilities(secondary.value);
  usable=primary.value?SYNERGY_ROUTES.flatMap(route=>{
   if(!route.steps.length)return [];
   const requirements=[...new Set(route.steps.flatMap(stepRequirements))];
   // One set must satisfy all requirements for each step. Prefer the main set for
   // a complete route, then the second set, before considering a labeled swap.
   const fits=(known,declared)=>route.steps.every(id=>stepFits(id,known,declared));
   const stepSets=fits(main,primary.value)?route.steps.map(()=>1)
    :fits(second,secondary.value)?route.steps.map(()=>2)
    :route.steps.map(id=>stepFits(id,main,primary.value)?1:stepFits(id,second,secondary.value)?2:0);
   if(stepSets.includes(0))return [];
   const swap=[...new Set(route.steps.flatMap((id,index)=>stepSets[index]===2?stepRequirements(id):[]))];
   return [{route,requirements,swap,stepSets}];
  }).sort((a,b)=>a.swap.length-b.swap.length):[];
  soloSets=new Map();
  if(primary.value)for(const id of Object.keys(SYNERGY_ITEM_SKILLS)){
   if(stepFits(id,main,primary.value))soloSets.set(id,1);
   else if(stepFits(id,second,secondary.value))soloSets.set(id,2);
  }
  const ids=[...new Set([...usable.flatMap(item=>item.route.steps),...soloSets.keys()])].sort((a,b)=>SYNERGY_SKILLS[a].name.localeCompare(SYNERGY_SKILLS[b].name));
  const placeholder=!primary.value?"Select your equipped weapon first":ids.length?"Pick a skill":"No matching examples";
  const choices=ids.map(id=>{
   const needsSecond=soloSets.has(id)?soloSets.get(id)===2:usable.filter(item=>item.route.steps.includes(id)).every(item=>item.swap.length);
   return new Option(SYNERGY_SKILLS[id].name+(needsSecond?" (Set 2 needed)":""),id);
  });
  select.replaceChildren(new Option(placeholder,""),...choices);
  select.disabled=!ids.length;
  select.value=ids.includes(old)?old:"";
  render(old&&!select.value?old:"");
 }
 [primary,secondary].forEach(control=>control.addEventListener("change",refreshOptions));
 select.addEventListener("change",()=>render());
 refreshOptions();
}
function guidePageHeading(id){
 const view=document.getElementById('page-'+id);
 return view?.querySelector(id==='overview'?'.home-start-header h2':'h2');
}
function routeToGuideView(id,action,pagerTrigger){
 if(id!=='overview')clearHomePagesNativeReturn();
 if(!PAGES.some(p=>p.id===id))return;
 const seq=++guideViewSequence;
 guideViewAbort?.abort();
 guideViewAbort=null;
 const box=document.getElementById('guide-view-status'), message=document.getElementById('guide-view-message'), retry=document.getElementById('guide-view-retry');
 const origin=document.activeElement, wasRetry=origin===retry;
 const keyboardOrigin=origin!==document.body&&origin?.matches(':focus-visible');
 // Keep the active reading position stable while a new view loads asynchronously.
 box.classList.toggle('floating-view-loading',currentPage==='search-roadmap'||(id==='media'&&currentPage==='overview'));
 const clear=()=>{box.classList.remove('floating-view-loading');box.hidden=true;retry.hidden=true;retry.onclick=null;};
 const ready=()=>{
  if(!initializedGuideViews.has(id)){initGuideView(id);refreshDerivedData();}
  clear();
  action();
  if(wasRetry&&(document.activeElement===document.body||document.activeElement===retry)){
   const heading=guidePageHeading(id);if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
  }
 };
 if(document.getElementById('page-'+id)){ready();return;}
 const digest=GUIDE_VIEW_ASSETS[id];
 const url='./views/'+id+'.'+digest+'.html';
 const early=window.guideColdHome;
 delete window.guideColdHome;
 const reuse=!!early&&early.path===url;
 if(early&&!reuse)early.controller.abort();
 const marker=document.querySelector('template[data-guide-view="'+id+'"]');
 const label=PAGES.find(p=>p.id===id).label;
 const failed=()=>{
  if(seq!==guideViewSequence)return;
  box.classList.remove('floating-view-loading');
  box.hidden=false;message.textContent='Couldn’t load '+label+'. Your saved choices are still here.';
  retry.hidden=false;retry.onclick=()=>routeToGuideView(id,action);
  if((wasRetry&&document.activeElement===document.body)||(keyboardOrigin&&document.activeElement===origin)){
   retry.focus({preventScroll:true});
   retry.scrollIntoView({block:'center',behavior:'instant'});
  }else if(id==='archive'&&pagerTrigger&&document.activeElement===origin&&(origin===pagerTrigger||origin===document.body)){
   // A tap can leave focus on the pager or body, far below the error.
   box.scrollIntoView({block:'center',behavior:'instant'});
  }
 };
 if(!marker||!/^[0-9a-f]{64}$/.test(digest||'')){failed();return;}
 box.hidden=false;retry.hidden=true;retry.onclick=null;message.textContent='Loading '+label+'…';
 const controller=reuse?early.controller:new AbortController();guideViewAbort=controller;
 const timeout=setTimeout(()=>controller.abort(),10000);
 (async()=>{
  try{
   if(!crypto.subtle)throw Error('View verification unavailable');
   const res=await (reuse?early.response:fetch(url,{signal:controller.signal,mode:'same-origin'}));
   if(!res?.ok)throw Error('View request failed');
   const bytes=await res.arrayBuffer();
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)), n=>n.toString(16).padStart(2,'0')).join('');
   if(hash!==digest)throw Error('View digest mismatch');
   if(seq!==guideViewSequence)return;
   const tpl=document.createElement('template');
   tpl.innerHTML=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
   const section=tpl.content.firstElementChild;
   if(!section||section.id!=='page-'+id||!section.classList.contains('page-view')||
      tpl.content.children.length!==1||tpl.content.querySelector('script, iframe, object, embed'))throw Error('Unexpected view');
   marker.replaceWith(tpl.content);
   try{ready();}catch(e){section.remove();initializedGuideViews.delete(id);document.querySelector('main.content').prepend(marker);throw e;}
  }catch(e){failed();}
  finally{clearTimeout(timeout);if(seq===guideViewSequence)guideViewAbort=null;}
 })();
}
// Only a successful Home search can request one focus restoration to its origin.
let homeSearchReturnToken=null,homeSearchSequence=0,homeCatalogueReturnToken=null;
let skillSynergyReturnToken=null,skillSynergySequence=0;
function initHomeSkillSynergy(){
 const link=document.getElementById('home-skill-synergy');
 link?.addEventListener('click',event=>{
  if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  openSkillSynergy(true);
 });
}
function initClassesSkillSynergy(){
 const link=document.getElementById('classes-skill-synergy');
 bindSynergyLink(link,(event,keyboard)=>{
  const state={...history.state};
  if(!keyboard){
   if(Object.hasOwn(state,'classesSkillSynergyReturn')){
    delete state.classesSkillSynergyReturn;
    history.replaceState(state,'',location.href);
   }
   return;
  }
  event.preventDefault();
  const visit=performance.timeOrigin,from=location.hash;
  history.replaceState({...state,classesSkillSynergyReturn:{visit,from,y:scrollY}},'',location.href);
  history.pushState({classesSkillSynergyLanding:{visit,from}},'','#skill-synergy');
  openSkillSynergy(true);
 });
}
const CLASSES_PATCH_HISTORY_HASH='#page=p100';
const PAGE_PATCH_HISTORY_ORIGINS={
 classes:{id:'classes-browse-patch-history',hashes:new Set(['#page=classes','#home-playstyle-paths'])},
 tips:{id:'tips-old-build-patch-history',hashes:new Set(['#page=tips'])}
};
const classesPatchHistoryDocumentId=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
let classesPatchHistoryVisit=0, classesPatchHistoryShown=0;
const pagePatchHistoryVisits=new Map();
function showClassesPatchHistory(visit){
 routeToGuideView('p100',()=>{
  if(location.hash!==CLASSES_PATCH_HISTORY_HASH||history.state?.classesPatchHistoryLanding?.visit!==visit)return;
  goPageReady('p100',false);
  classesPatchHistoryShown=visit;
  const heading=guidePageHeading('p100');
  if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});revealGuideFocus(heading);}
 });
}
function initPagePatchHistory(page){
 const owned=PAGE_PATCH_HISTORY_ORIGINS[page],link=document.getElementById(owned.id);
 bindSynergyLink(link,(event,keyboard)=>{
  if(!event.isTrusted||currentPage!==page||!owned.hashes.has(location.hash)||
     link.getAttribute('href')!==CLASSES_PATCH_HISTORY_HASH)return;
  const {classesPatchHistoryOrigin:priorOrigin,classesPatchHistoryLanding:priorLanding,...state}=history.state||{};
  if(!keyboard){
   if(priorOrigin||priorLanding)history.replaceState(state,'',location.href);
   return;
  }
  event.preventDefault();
  const from=location.hash,visit=++classesPatchHistoryVisit,documentId=classesPatchHistoryDocumentId;
  pagePatchHistoryVisits.set(visit,{page,from});
  history.replaceState({...state,classesPatchHistoryOrigin:{documentId,visit,page,from,y:scrollY}},'',location.href);
  history.pushState({classesPatchHistoryLanding:{documentId,visit,page,from}},'',CLASSES_PATCH_HISTORY_HASH);
  showClassesPatchHistory(visit);
 });
}
function restoreClassesPatchHistoryPair(event){
 if(!event?.oldURL)return false;
 const shown=classesPatchHistoryShown;
 classesPatchHistoryShown=0;
 const old=new URL(event.oldURL).hash;
 const state=history.state;
 const origin=state?.classesPatchHistoryOrigin, landing=state?.classesPatchHistoryLanding;
 const paired=record=>{
  if(record?.documentId!==classesPatchHistoryDocumentId)return false;
  const visit=pagePatchHistoryVisits.get(record.visit);
  return !!visit&&visit.page===record.page&&visit.from===record.from&&
   Object.hasOwn(PAGE_PATCH_HISTORY_ORIGINS,record.page)&&PAGE_PATCH_HISTORY_ORIGINS[record.page].hashes.has(record.from);
 };
 if(paired(origin)&&origin.visit===shown&&origin.from===location.hash&&old===CLASSES_PATCH_HISTORY_HASH&&Number.isFinite(origin.y)){
  routeToGuideView(origin.page,()=>{
   if(location.hash!==origin.from||history.state?.classesPatchHistoryOrigin?.visit!==origin.visit)return;
   goPageReady(origin.page,false);
   window.scrollTo({top:origin.y,behavior:'instant'});
   const link=document.getElementById(PAGE_PATCH_HISTORY_ORIGINS[origin.page].id);
   if(link){link.focus({preventScroll:true});revealGuideFocus(link);}
  });
  return true;
 }
 if(paired(landing)&&location.hash===CLASSES_PATCH_HISTORY_HASH){
  if(old===landing.from){showClassesPatchHistory(landing.visit);return true;}
  // Back into an older, owned History entry may come from a later site route.
  // Keep its pair for a subsequent Back, without moving focus on that re-entry.
  classesPatchHistoryShown=landing.visit;
 }
 return false;
}
function restoreSkillSynergyItemOrigin(event){
 const origin=history.state?.synergyItemOrigin;
 if(!event?.oldURL||origin?.visit!==performance.timeOrigin||origin.from!==location.hash||
    new URL(event.oldURL).hash!==SYNERGY_LIMINAL_ITEM_HASH||!Number.isFinite(origin.y))return false;
 routeToGuideView('p100',()=>{
  goPageReady('p100',false,true);
  const link=document.getElementById('synergy-current-item');
  if(!link||link.hash!==SYNERGY_LIMINAL_ITEM_HASH)return;
  const picker=document.getElementById('skill-synergy-picker');
  if(picker)picker.open=true;
  link.focus({preventScroll:true});
  const seq=guideViewSequence,repair=new AbortController(),{signal}=repair;
  const stop=()=>repair.abort();
  for(const type of ['pointerdown','wheel','touchstart','keydown','hashchange'])
   window.addEventListener(type,stop,{capture:true,passive:true,signal});
  const place=()=>{
   if(signal.aborted||seq!==guideViewSequence||location.hash!==origin.from||
      !link.isConnected||document.activeElement!==link){stop();return;}
   const r=link.getBoundingClientRect(),top=globalSearchViewportTop()+4,bottom=(visualViewport?.height||innerHeight)-4;
   if(r.top<top||r.bottom>bottom)
    window.scrollBy({top:r.top<top?r.top-top:r.bottom-bottom,behavior:'instant'});
  };
  window.scrollTo({top:origin.y,behavior:'instant'});
  place();
  // Guard a late native fragment/history restore without moving on newer input.
  requestAnimationFrame(()=>requestAnimationFrame(place));
  setTimeout(place,75);
  setTimeout(()=>{place();stop();},180);
 });
 return true;
}
function restoreSkillSynergyBrowseOrigin(event){
 const back=history.state?.skillSynergyBrowseReturn;
 if(!event?.oldURL||back?.visit!==performance.timeOrigin||back.from!==location.hash||new URL(event.oldURL).hash!=='#page=classes')return false;
 routeToGuideView('p100',()=>{
  goPageReady('p100',false);
  const browse=document.getElementById('synergy-browse-classes');
  const picker=browse?.closest('details');
  if(picker)picker.open=true;
  window.scrollTo({top:back.y,behavior:'instant'});
  browse?.focus({preventScroll:true});
  browse?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
 });
 return true;
}
function restoreClassesSkillSynergyOrigin(event){
 const back=history.state?.classesSkillSynergyReturn;
 if(!event?.oldURL||back?.visit!==performance.timeOrigin||back.from!==location.hash||new URL(event.oldURL).hash!=='#skill-synergy')return false;
 routeToGuideView('classes',()=>{
  goPageReady('classes',false);
  const link=document.getElementById('classes-skill-synergy');
  window.scrollTo({top:back.y,behavior:'instant'});
  link?.focus({preventScroll:true});
  link?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
 });
 return true;
}
function openSkillSynergy(deliberate=false){
 routeToGuideView('p100',()=>{
  const disclosure=document.getElementById('skill-synergy-picker');
  if(!disclosure)return;
  // Measure after the view loader clears, before the browser records Home's position.
  const phoneHome=deliberate&&currentPage==='overview'&&document.documentElement.getBoundingClientRect().width<=640;
  if(deliberate&&location.hash!=='#skill-synergy'){
   if(currentPage==='overview'){
    skillSynergyReturnToken=performance.timeOrigin+':'+(++skillSynergySequence);
    history.replaceState({...history.state,skillSynergyOrigin:skillSynergyReturnToken},'');
   }
   history.pushState(null,'','#skill-synergy');
  }
  goPageReady('p100',false);
  disclosure.open=true;
  const summary=disclosure.querySelector('summary');
  if(deliberate)summary?.focus({preventScroll:true});
  if(phoneHome&&summary)window.scrollBy({top:summary.getBoundingClientRect().top-globalSearchViewportTop()-8,behavior:'instant'});
  else summary?.scrollIntoView({block:'center',behavior:'instant'});
 });
}
let homePatchVisitSequence=0,renderedHomePatchVisit=null;
const HOME_PLAYSTYLE_ACTION='#page-overview .home-entry-actions a[href="#home-playstyle-paths"]';
// A native history event can round timeOrigin differently within the same document.
const homeStarterClassDocumentId=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
let homePlaystyleSequence=0,activeHomePlaystyleVisit=null;
const HOME_PLANNER_OPEN='#page-overview .home-entry-actions a[href="./passive-map/"]';
function initHomePlannerBack(){
 const link=document.querySelector(HOME_PLANNER_OPEN);
 if(!link)return;
 let enter=false;
 link.addEventListener('keydown',e=>{enter=e.isTrusted&&e.key==='Enter'&&!e.repeat&&!e.isComposing&&!e.defaultPrevented&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey;});
 for(const name of ['keyup','pointerdown','blur'])link.addEventListener(name,()=>{enter=false;});
 link.addEventListener('click',e=>{
  const keyboard=enter||e.detail===0;
  enter=false;
  if(!e.isTrusted||!plainGemCatalogueClick(e)||currentPage!=='overview'||location.hash)return;
  const nav=window.navigation,entry=nav?.currentEntry;
  if(!entry?.key||entry.url!==location.href)return;
  try{
   const {homePlannerOrigin:_,...state}=entry.getState()||{};
   if(keyboard&&document.activeElement===link)
    state.homePlannerOrigin={key:entry.key,from:location.href,to:link.href,y:scrollY,token:crypto.randomUUID()};
   nav.updateCurrentEntry({state});
  }catch{/* Keep the native link on browsers without adjacent-entry state. */}
 });
}
function restoreHomePlannerBack(){
 if(location.hash)return false;
 const type=performance.getEntriesByType('navigation')[0]?.type;
 try{
  const nav=window.navigation,entry=nav?.currentEntry,saved=entry?.getState()?.homePlannerOrigin;
  if(type==='reload'&&saved){
   const {homePlannerOrigin:_,...state}=entry.getState()||{};
   nav.updateCurrentEntry({state});
   return false;
  }
  if(type!=='back_forward')return false;
  const next=entry&&nav.entries()[entry.index+1];
  const receipt=JSON.parse(sessionStorage.getItem('koc-home-planner-arrival-v1')||'null');
  if(!saved||!receipt||saved.key!==entry.key||saved.from!==location.href||!next?.key||(next.url&&next.url!==saved.to)||nav.activation?.from?.key!==next.key||
     receipt.from!==entry.key||receipt.to!==next.key||receipt.token!==saved.token||!Number.isFinite(saved.y))return false;
  routeToGuideView('overview',()=>{
   if(location.href!==saved.from||nav.currentEntry?.key!==saved.key)return;
   goPageReady('overview',false,true);
   const link=document.querySelector(HOME_PLANNER_OPEN);
   link?.focus({preventScroll:true});
   window.scrollTo({top:saved.y,behavior:'instant'});
   const seq=guideViewSequence, stop=new AbortController();
   const cancel=event=>{if(event.isTrusted)stop.abort();};
   for(const type of ['pointerdown','touchstart','wheel','keydown','input','pagehide','popstate','hashchange','focusin'])
    window.addEventListener(type,cancel,{capture:true,passive:true,signal:stop.signal});
   const correct=()=>{
    if(stop.signal.aborted||location.href!==saved.from||nav.currentEntry?.key!==saved.key||
       seq!==guideViewSequence||!link?.isConnected||document.activeElement!==link)return;
    if(Math.abs(window.scrollY-saved.y)>.5)window.scrollTo({top:saved.y,behavior:'instant'});
   };
   // Mobile WebKit can restore its visual viewport after the first paint.
   // Make one final correction, but never after the player has taken over.
   requestAnimationFrame(()=>requestAnimationFrame(correct));
   const close=setTimeout(()=>{correct();stop.abort();},420);
   stop.signal.addEventListener('abort',()=>clearTimeout(close),{once:true});
  });
  return true;
 }catch{return false;}
}

function initHomeResourceLinks(){
 initHomePlannerBack();
 const patchLink=document.getElementById('hero-patch-action');
 const openPatchFromKeyboard=event=>{
  const link=event.currentTarget;
  if(!event.isTrusted||document.activeElement!==link||event.defaultPrevented||
     event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  // Firefox dispatches detail=1 on an anchor's Enter click. Handle Enter
  // explicitly; the native link still owns pointer and modified activation.
  if(event.type==='keydown'?(event.key!=='Enter'||event.isComposing):(event.detail!==0||event.button!==0))return;
  const hash=link.hash,from=location.hash,y=window.scrollY,version=hash.slice('#patch='.length);
  if(currentPage!=='overview'||!hash.startsWith('#patch=')||!isFullReleaseVersion(version)||!DATA.patches.some(p=>p.ver===version))return;
  event.preventDefault();
  if(event.repeat)return;
  routeToGuideView('p100',()=>{
   if(currentPage!=='overview'||location.hash!==from)return;
   const focus=link===document.activeElement;
   const visit=focus?{documentTime:performance.timeOrigin,key:++homePatchVisitSequence,from,hash,y}:null;
   if(visit)history.replaceState({...history.state,homePatchOrigin:visit},'');
   history.pushState(visit?{homePatchVisit:visit}:null,'',hash);
   jumpToPatchVersionReady(version,false);
   if(visit){
    renderedHomePatchVisit=visit.key;
    focusHomePatchHeading();
   }
  });
 };
 patchLink?.addEventListener('keydown',openPatchFromKeyboard);
 patchLink?.addEventListener('click',openPatchFromKeyboard);
 const latest=document.getElementById('home-latest-amendments');
 function openLatestFromKeyboard(ev){
  if(!ev.isTrusted||document.activeElement!==latest||ev.defaultPrevented||
     ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey)return false;
  if(ev.type==='keydown'?(ev.key!=='Enter'||ev.isComposing):(ev.detail!==0||ev.button!==0))return false;
  const hash=latest.hash,from=location.hash,y=scrollY,ver=hash.slice(9);
  if(currentPage!=='overview'||!hash.startsWith('#updates=')||
     !getFullReleasePatches().some(p=>p.ver===ver))return false;
  ev.preventDefault();
  if(ev.repeat)return true;
  routeToGuideView('p100',()=>{
   if(currentPage!=='overview'||location.hash!==from)return;
   const visit=latest===document.activeElement?
    {documentTime:performance.timeOrigin,key:++homePatchVisitSequence,from,hash,y,linkId:latest.id}:null;
   if(visit){
    history.replaceState({...history.state,homePatchOrigin:visit},'');
    history.pushState({homePatchVisit:visit},'',hash);
   }
   jumpToNoteRevisionsReady(ver,true,null);
   if(visit)renderedHomePatchVisit=visit.key;
  });
  return true;
 }
 latest?.addEventListener('keydown',openLatestFromKeyboard);
 latest?.addEventListener('click',ev=>{
  if(openLatestFromKeyboard(ev)||!plainGemCatalogueClick(ev))return;
  ev.preventDefault();jumpToNoteRevisions(ev.currentTarget.hash.slice(9),true);
 });
 const homePlaystyle=document.querySelector(HOME_PLAYSTYLE_ACTION);
 const playstyleOrigin=link=>({link,from:location.hash,y:scrollY});
 homePlaystyle?.addEventListener('keydown',ev=>{
  if(!ev.isTrusted||ev.key!=='Enter'||ev.isComposing||ev.defaultPrevented||
     ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey||document.activeElement!==homePlaystyle)return;
  ev.preventDefault();
  if(!ev.repeat)showClassesFromHash(true,true,playstyleOrigin(homePlaystyle));
 });
 document.addEventListener('click',ev=>{
  const playstyle=ev.target.closest?.('#page-overview a[href="#home-playstyle-paths"], #classes-playstyle-ideas');
  if(!playstyle||!plainGemCatalogueClick(ev))return;
  const deliberate=playstyle===homePlaystyle&&ev.isTrusted&&ev.detail===0&&document.activeElement===playstyle;
  ev.preventDefault();showClassesFromHash(true,true,deliberate?playstyleOrigin(playstyle):null);
 });
}
function focusHomePatchHeading(){
 const heading=guidePageHeading('p100');
 if(!heading)return;
 // This explicit keyboard landing must not leave the heading behind sticky chrome.
 window.scrollTo({top:0,behavior:'instant'});
 heading.tabIndex=-1;
 heading.focus({preventScroll:true});
 revealGuideFocus(heading);
}
function restoreHomePatchOrigin(event){
 const visit=history.state?.homePatchOrigin;
 if(!event?.oldURL||visit?.documentTime!==performance.timeOrigin||currentPage!=='p100'||
    renderedHomePatchVisit!==visit.key||visit.from!==location.hash||new URL(event.oldURL).hash!==visit.hash)return false;
 routeToGuideView('overview',()=>{
  goPageReady('overview',false,true);
  window.scrollTo({top:visit.y,behavior:'instant'});
  const link=document.getElementById(visit.linkId||'hero-patch-action');
  link?.focus({preventScroll:true});
  revealGuideFocus(link);
  if(visit.linkId==='home-latest-amendments'){
   // Native fragment travel can apply its own scroll after focus restoration.
   const stillReturning=itemArrival(visit.from);
   requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(!stillReturning()||currentPage!=='overview'||link!==document.activeElement)return;
    window.scrollTo({top:visit.y,behavior:'instant'});
    revealGuideFocus(link);
   }));
  }
 });
 return true;
}
function restoreHomePatchForward(event,version){
 const visit=history.state?.homePatchVisit;
 if(!event?.oldURL||visit?.documentTime!==performance.timeOrigin||currentPage!=='overview'||
    visit.hash!==location.hash||new URL(event.oldURL).hash!==visit.from)return false;
 routeToGuideView('p100',()=>{
  if(renderedHomePatchVisit===visit.key)goPageReady('p100',false,true,true);
  else{
   jumpToPatchVersionReady(version,false);
   renderedHomePatchVisit=visit.key;
  }
  focusHomePatchHeading();
 });
 return true;
}
function restoreHomePlaystyleOrigin(event){
 const visit=history.state?.homePlaystyleOrigin;
 if(!event?.oldURL||visit?.documentTime!==performance.timeOrigin||currentPage!=='classes'||
    activeHomePlaystyleVisit!==visit.key||visit.from!==location.hash||
    new URL(event.oldURL).hash!=='#home-playstyle-paths')return false;
 routeToGuideView('overview',()=>{
  goPageReady('overview',false,true);
  window.scrollTo({top:visit.y,behavior:'instant'});
  const trigger=document.querySelector(HOME_PLAYSTYLE_ACTION);
  trigger?.focus({preventScroll:true});
  revealGuideFocus(trigger);
 });
 return true;
}
function restoreWitchPlannerBookmark(){
 if(location.hash!=='#cls-witch'||initializedGuideViews.has('classes')||
    performance.getEntriesByType('navigation')[0]?.type!=='back_forward')return false;
 try{
  const saved=history.state?.witchPlannerOrigin;
  const paired=JSON.parse(sessionStorage.getItem('koc-witch-planner-v2')||'null');
  const nav=window.navigation,entry=nav?.currentEntry,arrival=nav?.activation,previous=arrival?.from;
  if(!saved||!paired?.arrived||saved.from!==location.href||paired.from!==saved.from||
     paired.dest!==saved.dest||paired.token!==saved.token||arrival?.navigationType!=='traverse'||
     !entry||entry.key!==paired.sourceKey||entry.url!==saved.from||
     !previous||previous.key!==paired.destKey||previous.getState()?.witchPlannerReceipt!==saved.token||previous.url!==saved.dest||
     previous.index!==entry.index+1||
     typeof saved.search!=='string'||!Array.isArray(saved.lanes)||!Array.isArray(saved.witchAsc)||!Number.isFinite(saved.y))return false;
  routeToGuideView('classes',()=>{
   if(location.href!==saved.from||history.state?.witchPlannerOrigin?.token!==saved.token)return;
   goPageReady('classes',false);
   const search=document.getElementById('classSearch');
   if(search)search.value=saved.search;
   classFilter=[...document.querySelectorAll('#classFilterChips button')].some(b=>b.dataset.cfilter===saved.classFilter)?saved.classFilter:'ALL';
   renderClasses();
   [...document.querySelectorAll('#starter-filters button')].find(b=>b.dataset.goal===saved.goal)?.click();
   for(const lane of document.querySelectorAll('[data-starter-lane]'))lane.open=saved.lanes.includes(lane.dataset.starterLane);
   for(const box of document.querySelectorAll('#cls-witch .asc-box')){
    const id=box.querySelector('.asc-head')?.getAttribute('aria-controls');
    if(id)setAscendancyOpen(box,saved.witchAsc.includes(id));
   }
   const opener=document.querySelector('#page-classes a[href="./passive-map/"]');
   opener?.focus({preventScroll:true});
   window.scrollTo({top:saved.y,behavior:'instant'});
   revealGuideFocus(opener);
  });
  return true;
 }catch{return false;}
}
function showClassesFromHash(focusPlaystyle=false,push=false,homeTrigger=null){
 // Browser Back can recreate Classes from scratch after a visit to the standalone planner.
 const saved=history.state?.classPlannerOrigin;
 const fromPlanner=!push&&!initializedGuideViews.has('classes')&&saved?.hash===location.hash&&
  performance.getEntriesByType('navigation')[0]?.type==='back_forward';
 const origin=history.state?.homeStarterClassOrigin;
 const restore=currentPage==='classes'&&origin?.documentId===homeStarterClassDocumentId;
 routeToGuideView('classes',()=>{
  if(push&&location.hash!=='#home-playstyle-paths'){
   const visit=currentPage==='overview'&&homeTrigger?.from===location.hash&&homeTrigger.link===document.activeElement
    ?{documentTime:performance.timeOrigin,key:++homePlaystyleSequence,from:homeTrigger.from,y:homeTrigger.y}:null;
   if(visit)history.replaceState({...history.state,homePlaystyleOrigin:visit},'');
   history.pushState(visit?{homePlaystyleVisit:visit}:null,'','#home-playstyle-paths');
  }
  const visit=history.state?.homePlaystyleVisit;
  activeHomePlaystyleVisit=visit?.documentTime===performance.timeOrigin?visit.key:null;
  const keyboardPlaystyle=activeHomePlaystyleVisit!==null&&currentPage==='overview';
  goPageReady('classes',false);
  if(fromPlanner){
   const planner=document.querySelector('#page-classes a[href="./passive-map/"]');
   document.querySelectorAll('[data-starter-lane]').forEach(el=>el.open=saved.lanes.includes(el.dataset.starterLane));
   [...document.querySelectorAll('#starter-filters button')].find(el=>el.dataset.goal===saved.goal)?.click();
   planner.focus({preventScroll:true});
   planner.scrollIntoView({behavior:'instant',block:'center'});
   return;
  }
  const paths=document.getElementById('home-playstyle-paths');
  const link=restore&&[...document.querySelectorAll('#starter-grid [data-starter-class]')].find(a=>a.dataset.starterClass===origin.id);
  if(link||focusPlaystyle||keyboardPlaystyle)(link||paths)?.focus({preventScroll:true});
  if(keyboardPlaystyle&&paths&&!link){
   // The desktop ribbon can be taller than the section's static scroll margin.
   window.scrollBy({top:paths.getBoundingClientRect().top-globalSearchViewportTop()-12,behavior:'instant'});
  }else if(link||focusPlaystyle||location.hash==='#home-playstyle-paths'){
   (link||paths)?.scrollIntoView({behavior:'auto',block:link?'center':'start'});
  }
 });
}
function openStarterMinionGuides(){
 routeToGuideView('classes',()=>{
  goPageReady('classes',false,true);
  const group=document.getElementById('starter-minion-routes');
  if(!group)return;
  group.open=true;
  const summary=group.querySelector('summary');
  summary?.focus({preventScroll:true});
  summary?.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
 });
}
function restoreStarterMinionGuidesOrigin(event){
 const origin=history.state?.starterMinionOrigin;
 if(!event?.oldURL||origin?.visit!==performance.timeOrigin||origin.from!==location.hash||new URL(event.oldURL).hash!==STARTER_MINION_HASH)return false;
 routeToGuideView('classes',()=>{
  goPageReady('classes',false,true);
  const group=document.getElementById('starter-minion-routes');
  if(group)group.open=origin.open;
  const card=[...document.querySelectorAll('#starter-grid [data-starter-class]')].find(a=>a.dataset.starterClass===origin.id)?.closest('.starter-card');
  const link=card?.querySelector(STARTER_MINION_LINK);
  window.scrollTo({top:origin.y,behavior:'instant'});
  link?.focus({preventScroll:true});
  revealGuideFocus(link);
 });
 return true;
}
function showHomeFromHash(event){
 const nativeOwner=homePagesNativeReturn;
 const pagesToggle=document.getElementById('mobile-pages-toggle');
 const departed=event?.oldURL&&new URL(event.oldURL).hash==='#page=media'&&currentPage==='media'
  ?mediaVisits.get(activeMediaVisit)?.homePagesOrigin:null;
 const pagesOrigin=departed?.from===location.hash&&(!departed.entryKey||departed.entryKey===window.navigation?.currentEntry?.key)&&
  Number.isFinite(departed.y)&&pagesToggle?.getClientRects().length?departed:null;
 const nativeInstant=Boolean(pagesOrigin&&nativeOwner?.visit===activeMediaVisit&&nativeOwner.receipt===pagesOrigin);
 const restore=['p100','search-roadmap'].includes(currentPage)&&homeSearchReturnToken!==null&&history.state?.homeSearchOrigin===homeSearchReturnToken;
 const restoreSynergy=currentPage==='p100'&&skillSynergyReturnToken!==null&&history.state?.skillSynergyOrigin===skillSynergyReturnToken;
 if(restoreSynergy)skillSynergyReturnToken=null;
 const classOrigin=history.state?.homeStarterClassOrigin;
 const classReturn=currentPage==='classes'&&classOrigin?.documentId===homeStarterClassDocumentId?classOrigin.id:'';
 const watchOrigin=history.state?.watchlistHomeOrigin;
 const watchReturn=currentPage==='p100'&&watchOrigin?.documentTime===performance.timeOrigin?watchOrigin.id:'';
 routeToGuideView('overview',()=>{
  const keepPosition=restoreSynergy&&document.documentElement.clientWidth<=640;
  goPageReady('overview',false,keepPosition);
  if(pagesOrigin&&document.activeElement===pagesToggle){
   const displaced=scrollY!==pagesOrigin.y;
   const restore=()=>{if(scrollY!==pagesOrigin.y)window.scrollTo({top:pagesOrigin.y,behavior:'instant'});};
   restore();
   // The exact native return was instant. No stale frame may pull the next
   // reading position back after this synchronous ownership has completed.
   // Retain the older guarded fallback only for an actual displaced return
   // where no exact native motion scope was available.
   if(!nativeInstant&&displaced){
    const seq=guideViewSequence,allowed=itemArrival(pagesOrigin.from,true);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
     if(allowed()&&seq===guideViewSequence&&currentPage==='overview'&&pagesToggle.getClientRects().length&&document.activeElement===pagesToggle)restore();
    }));
   }
  }
  // Native restoration of the Home entry has completed before hashchange.
  // Any necessary explicit correction above uses instant behavior independently.
  clearHomePagesNativeReturn(nativeOwner);
  const returnToWatch=watchReturn&&!restoreSynergy&&!restore;
  const target=restoreSynergy?document.getElementById('home-skill-synergy'):restore?document.getElementById('home-build-query'):returnToWatch?document.getElementById(watchReturn):
   classReturn?[...document.querySelectorAll('#starter-grid a[data-starter-class]')].find(a=>a.dataset.starterClass===classReturn):null;
  target?.focus({preventScroll:true});
  if(!keepPosition)target?.scrollIntoView({block:returnToWatch||classReturn?'center':'nearest',behavior:classReturn?'auto':'instant'});
 });
}
function focusGuideTop(){
 const target=document.querySelector('main.content > .page-view.active h2')||document.querySelector('main.content');
 if(target){
  if(!target.hasAttribute('tabindex'))target.tabIndex=-1;
  target.focus({preventScroll:true});
 }
 window.scrollTo({top:0,behavior:'instant'});
}
function skipToGuideContent(event){
 if(!plainGemCatalogueClick(event))return;
 const target=document.querySelector('main.content > .page-view.active h2')||document.getElementById('guide-content');
 if(!target)return;
 event.preventDefault();
 target.tabIndex=-1;
 target.focus({preventScroll:true});
 target.scrollIntoView({block:'start',behavior:'instant'});
 const bars=[...document.querySelectorAll('.top-chrome,.mobile-bar')];
 const align=()=>{
  if(document.activeElement!==target)return;
  const edge=Math.max(0,...bars.filter(node=>node.offsetHeight&&getComputedStyle(node).position==='sticky').map(node=>node.getBoundingClientRect().bottom));
  const top=target.getBoundingClientRect().top;
  if(top<edge+8)window.scrollBy({top:top-edge-8,behavior:'instant'});
 };
 align();
 requestAnimationFrame(align);
}
function jumpToPatchResults(){
 const results=document.getElementById('container-p100');
 if(!results)return;
 results.focus({preventScroll:true});
 results.scrollIntoView({block:'start',behavior:'instant'});
 // Desktop and phone use different sticky controls. Measure their visible
 // lower edge after the initial scroll; avoid counting a hidden bar.
 const align=()=>{
  if(document.activeElement!==results)return;
  const safeEdge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
   .filter(node=>node.offsetHeight&&getComputedStyle(node).position==='sticky')
   .map(node=>node.getBoundingClientRect().bottom));
  const gap=8,targetTop=results.getBoundingClientRect().top;
  if(targetTop<safeEdge+gap)window.scrollBy({top:targetTop-safeEdge-gap,behavior:'instant'});
 };
 align();
 requestAnimationFrame(align);
}
const homeExactSearchMedia=matchMedia('(max-width:680px)');
function firstGlobalSearchResult(){
 const results=document.getElementById('container-global');
 const scope=document.querySelector('#page-search-roadmap [data-item-scope] button[value="patch"]');
 if(!results||results.hidden||scope?.getAttribute('aria-pressed')!=='true')return null;
 return results.querySelector('.entry-row .toggle-label,.asc-point a');
}
function syncGlobalResultsJump(rawQuery,compact=false){
 const jump=document.getElementById('global-results-jump');
 const target=homeExactSearchMedia.matches&&currentPage==='search-roadmap'&&
  normalizeLedgerSearch(rawQuery)&&!compact?firstGlobalSearchResult():null;
 // Keep the action stable as typing or the keyboard changes the viewport.
 // The single promoted Home result already sits beside the search field.
 jump.hidden=!target;
}
function layoutHomeExactSearch(){
 const results=document.getElementById('container-global');
 const summary=document.getElementById('global-scope-summary');
 if(!results||!summary)return false;
 const toolbar=summary.parentElement;
 // Keep one live count, and put the existing query-preserving action beside Reset.
 const count=document.getElementById('count-global');
 const reset=document.getElementById('global-reset');
 const chips=toolbar.querySelector('[data-vgroup="global"]');
 const phone=homeExactSearchMedia.matches;
 const rawQuery=document.getElementById('search-global').value;
 const compactCopy=phone&&results.classList.contains('plain-typed-patch-query')&&normalizeLedgerSearch(rawQuery)&&!homeSearchReturnToken;
 summary.firstElementChild.textContent=compactCopy?'Patch notes and 1.0 game-file records are labeled separately.':summary.dataset.fullCopy||'';
 if(phone&&count.parentElement===chips)reset.before(count);
 if(!phone&&count.parentElement!==chips)chips.append(count);
 if(phone&&results.querySelector('.filtered-search-miss')){
  if(results.parentElement!==reset.parentElement)reset.before(results);
  syncGlobalResultsJump(rawQuery);
  return false;
 }
 const list=results.querySelector('.entry-list');
 const row=list?.firstElementChild;
 let compact=false;
 if(homeExactSearchMedia.matches&&currentPage==='search-roadmap'&&
    history.state?.globalSearchFocus===performance.timeOrigin&&row&&
    !row.nextElementSibling&&!results.querySelector('.result-pager,.patch-block + .patch-block')){
  const entry=DATA.entries.find(e=>e.id===row.dataset.eid)||steamSearchRows.get(row.dataset.eid)||currentSupportSearchRows.get(row.dataset.eid);
  const raw=document.getElementById('search-global').value;
  const version=ledgerSearchVersionToken(raw);
  const name=version?raw.slice(0,version.index)+version[1]+raw.slice(version.index+version[0].length):raw;
  const point=row.querySelector('.asc-point strong');
  compact=Boolean(point?normalizeLedgerSearch(point.textContent)===normalizeLedgerSearch(name):entry&&searchLedgerRecord(entry).canonical===normalizeLedgerSearch(name));
 }
 // Put the exact row before the summary and secondary filters in keyboard order.
 if(compact){
  if(results.parentElement!==toolbar)summary.before(results);
  if(list.previousElementSibling)list.parentElement.prepend(list);
  // Keep the artwork attribution visible after the exact match so a short
  // phone can reach the real Details button and its editable search together.
  const credit=results.querySelector(':scope > .card-art-credit');
  if(credit&&credit.nextElementSibling)results.append(credit);
 }else if(toolbar.contains(results)){
  toolbar.after(results);
  if(list&&!list.previousElementSibling)list.parentElement.append(list);
 }
 syncGlobalResultsJump(rawQuery,compact);
 return compact;
}
// Home uses the existing global keyword search.
// Only unmistakable whole-category queries from Home bypass patch changes.
// Keep this finite list in the same plain slot vocabulary as the catalogue.
function homeUniqueSlotIntent(query){
 const normalized=String(query||'').trim().toLowerCase().replace(/[-\s]+/g,' ');
 return /^unique (?:rings?|gloves?|boots?|helmets?|helms?|body armou?rs?|shields?|maces?|amulets?|belts?|bows?|spears?|focus|foci|focuses|cross ?bows?|jewels?|wands?|talismans?|staff|staffs|staves|(?:one|two) hand(?:ed)? (?:swords?|maces?)|charms?|warstaffs?|quivers?|scep(?:tre|ter)s?|tablets?|daggers?|flasks?|sanctum relics?|quarterstaffs?|bucklers?)$/.test(normalized);
}
function initHomeBuildSearch(){
 const form=document.getElementById('home-build-search'),input=document.getElementById('home-build-query');
 if(!form||!input)return;
 let keyboardSearch=false;
 const markKeyboardSearch=()=>{
  keyboardSearch=true;
  requestAnimationFrame(()=>{keyboardSearch=false;});
 };
 form.addEventListener('keydown',event=>{
  if(event.isTrusted&&event.key==='Enter'&&event.target===input)markKeyboardSearch();
 });
 form.addEventListener('click',event=>{
  // A real keyboard or assistive activation of the submit button is a non-pointer click.
  const button=event.target.closest('button[type="submit"]');
  if(event.isTrusted&&event.detail===0&&button?.form===form)markKeyboardSearch();
 });
 form.addEventListener('submit',event=>{
  event.preventDefault();
  const keyboardEntry=event.isTrusted&&keyboardSearch;
  keyboardSearch=false;
  const query=input.value.trim();
  if(!normalizeLedgerSearch(query)){input.focus();return;}
  routeToGuideView('search-roadmap',()=>{
   const search=document.getElementById('search-global');
   if(!search)return;
   resetPageFilters('global',false);
   search.value=query;
   delete rowPages.global;
   const previousState=history.state;
   const remember=currentPage==='overview'&&location.hash!=='#page=search-roadmap';
   if(remember){
    homeSearchReturnToken=performance.timeOrigin+':'+(++homeSearchSequence);
    history.replaceState({...previousState,homeSearchOrigin:homeSearchReturnToken},'');
   }
   if(remember)homeCatalogueReturnToken=null;
   if(remember&&homeUniqueSlotIntent(query)){
    homeCatalogueReturnToken=homeSearchReturnToken;
    // A deliberate Home category search owns one catalogue entry. Manual
    // Patch changes searches and ordinary names/mechanics never take this path.
    history.pushState({itemCatalogueQuery:query,itemCataloguePage:1,itemCatalogueOpen:true,
     itemCatalogueVersion:'current',homeCatalogueOrigin:{token:homeSearchReturnToken,from:location.hash}},'','#items');
    routeItemCatalogue({focusSearch:true});
    return;
   }
   goPageReady('search-roadmap');
   // The destination must not inherit the marker written to the origin entry.
   if(remember)history.replaceState({...previousState,globalSearchFocus:performance.timeOrigin},'');
   search.focus({preventScroll:true});
   const opener=layoutHomeExactSearch()?document.querySelector('#container-global .toggle-label,#container-global .asc-point a'):null;
   const height=window.visualViewport?.height||innerHeight;
   const fit=opener&&opener.getBoundingClientRect().bottom-search.getBoundingClientRect().top+8<=height-globalSearchViewportTop();
   // Keep the editable field visible when larger text leaves room for only one target.
   const miss=document.querySelector('#container-global .search-miss');
   const target=fit?opener:miss||search;
   target.scrollIntoView({block:opener&&!fit?'center':'nearest',behavior:'instant'});
   if(keyboardEntry&&homeExactSearchMedia.matches&&target===miss){
    const label=miss.querySelector('strong');
    if(label){
     label.tabIndex=-1;
     label.focus({preventScroll:true});
     revealGuideFocus(label);
    }
   }else if(!keyboardEntry&&homeExactSearchMedia.matches&&target===miss){
    // A touch miss still focuses the editable field. A 320px screen can show
    // both targets, but centering the miss can clip the field under the header.
    const cancel=new AbortController();
    for(const type of ['pointerdown','touchstart','wheel','keydown'])
     window.addEventListener(type,event=>{if(event.isTrusted)cancel.abort();},{capture:true,passive:true,signal:cancel.signal});
    const alignTouchMiss=()=>{
     if(cancel.signal.aborted||document.activeElement!==search||!miss.isConnected||
       currentPage!=='search-roadmap'||location.hash!=='#page=search-roadmap')return;
     const top=globalSearchViewportTop()+6,bottom=(window.visualViewport?.height||innerHeight)-4;
     const field=search.getBoundingClientRect();
     const action=miss.querySelector('[data-search-items]')?.getBoundingClientRect();
     const shift=Math.max(0,Math.ceil(top-field.top));
     if(shift&&action&&action.bottom+shift<=bottom&&field.bottom+shift<=bottom){
      window.scrollBy({top:-shift,behavior:'instant'});
     }else if(field.top<top||field.bottom>bottom){
      // With larger type, keep the one focused control visible when both cannot fit.
      search.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
     }
    };
    alignTouchMiss();
    // The mobile viewport and sticky bar can finish laying out after navigation.
    requestAnimationFrame(()=>{alignTouchMiss();requestAnimationFrame(()=>{alignTouchMiss();cancel.abort();});});
   }
  });
 });
}
// Only the Classes shortcut inside an open 1.x result owns a return target.
const entryClassesDocumentId=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
let entryClassesSerial=0,activeEntryClassesArrival=null;
function openClassesFromEntry(link,event){
 const row=link.closest('.entry-row');
 const fromResults=currentPage==='p100'&&location.hash==='#page=p100'&&row?.classList.contains('open');
 if(!fromResults||!event?.isTrusted){goPage('classes');return;}
 routeToGuideView('classes',()=>{
  if(currentPage!=='p100'||location.hash!=='#page=p100'){goPageReady('classes');return;}
  const previousState=history.state;
  const {entryClassesOrigin:_previous,entryClassesArrival:_arrival,...destination}=previousState||{};
  // timeOrigin remains a diagnostic, not an identity: its reported precision
  // can differ within one document. Pair only this exact result and departure.
  const origin={documentId:entryClassesDocumentId,serial:++entryClassesSerial,documentTime:performance.timeOrigin,
   id:row.dataset.eid,homeToken:homeSearchReturnToken,from:'#page=p100',to:'#page=classes'};
  history.replaceState({...destination,entryClassesOrigin:origin},'');
  goPageReady('classes');
  const arrival={documentId:origin.documentId,serial:origin.serial,id:origin.id,from:origin.from,to:origin.to};
  activeEntryClassesArrival=arrival;
  history.replaceState({...destination,entryClassesArrival:arrival},'');
 });
}
function restoreEntryClassesOrigin(event,departed){
 const origin=history.state?.entryClassesOrigin;
 if(currentPage!=='classes'||!event?.oldURL||location.hash!=='#page=p100'||
    new URL(event.oldURL).hash!=='#page=classes'||origin?.documentId!==entryClassesDocumentId||
    departed?.documentId!==entryClassesDocumentId||!Number.isInteger(origin.serial)||origin.serial!==departed.serial||
    origin.id!==departed.id||origin.from!==location.hash||origin.to!==new URL(event.oldURL).hash||
    departed.from!==origin.from||departed.to!==origin.to)return false;
 routeToGuideView('p100',()=>{
  goPageReady('p100',false);
  homeSearchReturnToken=origin.homeToken;
  const row=[...document.querySelectorAll('#page-p100.active .entry-row[data-eid]')].find(entry=>entry.dataset.eid===origin.id);
  const link=row?.querySelector('[data-entry-classes-link]');
  if(!link)return;
  setEntryOpen(row,true,true);
  link.focus({preventScroll:true});
  link.scrollIntoView({block:'center',behavior:'instant'});
 });
 return true;
}
const entryAnalyticsDocumentId=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
let entryAnalyticsEnter=null,searchEntryAnalyticsSerial=0,activeSearchEntryAnalyticsArrival=null;
function entryAnalyticsLink(event){
 const selector=location.hash==='#page=p100'&&currentPage==='p100'
  ?'#page-p100.active .entry-row.open [data-entry-analytics-link]'
  :location.hash==='#page=search-roadmap'&&currentPage==='search-roadmap'
   ?'#page-search-roadmap.active #container-global .entry-row.open [data-entry-analytics-link]':null;
 const link=selector&&event.target.closest?.(selector);
 return link?.hash==='#page=analytics'?link:null;
}
document.addEventListener('keydown',event=>{
 entryAnalyticsEnter=null;
 const link=entryAnalyticsLink(event);
 if(link&&event.isTrusted&&event.key==='Enter'&&!event.repeat&&!event.isComposing&&
    !event.defaultPrevented&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey&&
    document.activeElement===link)entryAnalyticsEnter=link;
},true);
document.addEventListener('click',event=>{
 const sawEnter=entryAnalyticsEnter;entryAnalyticsEnter=null;
 const link=entryAnalyticsLink(event);
 if(!link||!event.isTrusted||event.button!==0||!plainGemCatalogueClick(event))return;
 const keyboard=document.activeElement===link&&(sawEnter===link||event.detail===0);
 const search=location.hash==='#page=search-roadmap';
 if(search&&keyboard&&history.state?.globalSearchVisit)rememberGlobalSearchVisit();
 const state={...history.state};
 const receiptKey=search?'searchEntryAnalyticsOrigin':'entryAnalyticsOrigin';
 if(keyboard){
  const row=link.closest('.entry-row');
  const origin={documentId:entryAnalyticsDocumentId,id:row.dataset.eid,y:scrollY};
  if(search)Object.assign(origin,{
   from:location.hash,key:++searchEntryAnalyticsSerial,values:GLOBAL_SEARCH_FILTERS.map(id=>document.getElementById(id).value),
   verdict:pageVerdicts.global,page:rowPages.global,homeToken:homeSearchReturnToken,
   openNumbers:searchNumberDrawers(row).map(drawer=>drawer.open),
   railScroll:row.querySelector('.entry-detail')?.scrollTop
  });
  history.replaceState({...state,[receiptKey]:origin},'');
  if(search){
   // One keyboard-owned navigation entry, paired to its own source receipt.
   // Commit it before a rapid native Back can beat the fragment handler.
   const oldURL=location.href;
   event.preventDefault();
   history.pushState({searchEntryAnalyticsArrival:{documentId:origin.documentId,key:origin.key,id:origin.id}},'',link.hash);
   handleHashRoute({oldURL});
  }
 }else if(Object.hasOwn(state,receiptKey)){
  delete state[receiptKey];history.replaceState(state,'');
 }
},true);
document.addEventListener('pointerdown',()=>{entryAnalyticsEnter=null;},true);
for(const type of ['keyup','focusout'])
 document.addEventListener(type,()=>{if(location.hash==='#page=search-roadmap')entryAnalyticsEnter=null;},true);
function restoreEntryAnalyticsOrigin(event){
 const origin=history.state?.entryAnalyticsOrigin;
 if(currentPage!=='analytics'||origin?.documentId!==entryAnalyticsDocumentId||!Number.isFinite(origin.y)||
    !event?.oldURL||new URL(event.oldURL).hash!=='#page=analytics')return false;
 routeToGuideView('p100',()=>{
  goPageReady('p100',false);
  const row=[...document.querySelectorAll('#page-p100.active .entry-row[data-eid]')].find(item=>item.dataset.eid===origin.id);
  const link=row?.querySelector('[data-entry-analytics-link]');
  if(!link)return;
  setEntryOpen(row,true,true);
  link.focus({preventScroll:true});
  const seq=guideViewSequence,repair=new AbortController(),{signal}=repair;
  const stop=()=>repair.abort();
  for(const type of ['pointerdown','wheel','touchstart','keydown','hashchange'])
   window.addEventListener(type,stop,{capture:true,passive:true,signal});
  const place=()=>{
   if(signal.aborted||seq!==guideViewSequence||location.hash!=='#page=p100'||!link.isConnected||
      document.activeElement!==link){stop();return;}
   const r=link.getBoundingClientRect(),top=globalSearchViewportTop()+4,bottom=(visualViewport?.height||innerHeight)-4;
   if(r.top<top||r.bottom>bottom)window.scrollBy({top:r.top<top?r.top-top:r.bottom-bottom,behavior:'instant'});
  };
  window.scrollTo({top:origin.y,behavior:'instant'});
  place();requestAnimationFrame(()=>requestAnimationFrame(place));setTimeout(place,75);
  setTimeout(()=>{place();stop();},180);
 });
 return true;
}
// Historical Search cards can be inline and have no selected-rail visit.
// Only an exact trusted keyboard exit owns this nested-link return.
function restoreSearchEntryAnalyticsOrigin(event,departed){
 const origin=history.state?.searchEntryAnalyticsOrigin;
 const owned=receipt=>receipt?.documentId===entryAnalyticsDocumentId&&receipt.from==='#page=search-roadmap';
 if(currentPage!=='analytics'||location.hash!=='#page=search-roadmap'||!owned(origin)||
    departed?.documentId!==entryAnalyticsDocumentId||departed.key!==origin.key||departed.id!==origin.id||
    !Number.isInteger(origin.key)||typeof origin.id!=='string'||!Number.isFinite(origin.y)||
    !Array.isArray(origin.values)||origin.values.length!==GLOBAL_SEARCH_FILTERS.length||
    !origin.values.every(value=>typeof value==='string')||!Array.isArray(origin.openNumbers)||
    !event?.oldURL||new URL(event.oldURL).hash!=='#page=analytics')return false;
 routeToGuideView('search-roadmap',()=>{
  if(location.hash!==origin.from||!owned(history.state?.searchEntryAnalyticsOrigin))return;
  GLOBAL_SEARCH_FILTERS.forEach((id,i)=>{document.getElementById(id).value=origin.values[i];});
  pageVerdicts.global=origin.verdict;
  rowPages.global=origin.page;
  homeSearchReturnToken=origin.homeToken;
  goPageReady('search-roadmap',false,true);
  const row=[...document.querySelectorAll('#page-search-roadmap.active #container-global .entry-row[data-eid]')].find(item=>item.dataset.eid===origin.id);
  const link=row?.querySelector('[data-entry-analytics-link][href="#page=analytics"]');
  if(!link)return;
  setEntryOpen(row,true,true);
  searchNumberDrawers(row).forEach((drawer,index)=>{
   if(!origin.openNumbers[index])return;
   drawer.open=true;
   if(drawer.matches('.client-numeric'))loadClientNumbers(drawer);
  });
  const detail=row.querySelector('.entry-detail');
  if(detail&&Number.isFinite(origin.railScroll))detail.scrollTop=origin.railScroll;
  link.focus({preventScroll:true});
  const seq=guideViewSequence,repair=new AbortController(),{signal}=repair;
  const stop=()=>repair.abort();
  for(const type of ['pointerdown','wheel','touchstart','keydown','hashchange'])
   window.addEventListener(type,e=>{if(e.isTrusted)stop();},{capture:true,passive:true,signal});
  const place=()=>{
   const current=history.state?.searchEntryAnalyticsOrigin;
   if(signal.aborted||seq!==guideViewSequence||location.hash!==origin.from||!owned(current)||
      current.id!==origin.id||current.key!==origin.key||!link.isConnected||document.activeElement!==link){stop();return;}
   if(Math.abs(window.scrollY-origin.y)>1)window.scrollTo({top:origin.y,behavior:'instant'});
   if(detail&&Number.isFinite(origin.railScroll)&&Math.abs(detail.scrollTop-origin.railScroll)>1)detail.scrollTop=origin.railScroll;
   const r=link.getBoundingClientRect(),top=globalSearchViewportTop()+4,bottom=(visualViewport?.height||innerHeight)-4;
   if(r.top<top||r.bottom>bottom||!link.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)))
    link.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
  };
  window.scrollTo({top:origin.y,behavior:'instant'});
  place();requestAnimationFrame(()=>requestAnimationFrame(place));setTimeout(place,75);
  setTimeout(()=>{place();stop();},180);
 });
 return true;
}
// A keyboard departure from the ordinary Search sidebar has a different
// return target from a nested result. Pointer navigation keeps its reading Y.
let searchSidebarAnalyticsEnter=null,searchSidebarAnalyticsButton=null,searchSidebarAnalyticsSerial=0;
let activeSearchSidebarAnalyticsArrival=null;
function searchSidebarAnalyticsControl(event){
 return currentPage==='search-roadmap'&&location.hash==='#page=search-roadmap'
  ?event.target.closest?.('#sidebar .nav-link[data-page="analytics"]'):null;
}
document.addEventListener('keydown',event=>{
 searchSidebarAnalyticsEnter=null;
 const button=searchSidebarAnalyticsControl(event);
 if(button&&document.activeElement===button&&event.isTrusted&&event.key==='Enter'&&!event.repeat&&!event.isComposing&&
    !event.defaultPrevented&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey)
  searchSidebarAnalyticsEnter=button;
},true);
for(const type of ['keyup','focusout','pointerdown'])
 document.addEventListener(type,()=>{searchSidebarAnalyticsEnter=null;},true);
document.addEventListener('click',event=>{
 const enter=searchSidebarAnalyticsEnter;searchSidebarAnalyticsEnter=null;
 const button=searchSidebarAnalyticsControl(event);
 searchSidebarAnalyticsButton=button&&document.activeElement===button&&event.isTrusted&&plainGemCatalogueClick(event)&&
  (event.detail===0||enter===button)?button:null;
},true);
function goPage(pageId,updateHash=true){
 const searchFieldButton=pageId==='analytics'?searchSidebarAnalyticsButton:null;
 searchSidebarAnalyticsButton=null;
 // A failed edit was never committed; do not persist its visible draft as an
 // optional Pages return receipt nor leave its Retry capable of rerouting us.
 const choice=pendingItemCatalogueHistory?null:cataloguePagesChoice;
 cataloguePagesChoice=null;
 if(pendingItemCatalogueHistory)clearItemCatalogueHistoryError();
 routeToGuideView(pageId,()=>{
  if(choice){
   const {allowed,button,...origin}=choice;
   if(allowed()&&updateHash&&origin.to==='#page='+pageId&&document.activeElement===button)
    history.replaceState({...history.state,...lookupSearchState(),itemCatalogueQuery:document.getElementById('search-global').value,cataloguePagesReturn:origin},'');
  }
  goPageReady(pageId,updateHash,false,false,searchFieldButton);
 });
}

// The browser entry carries the return path across reload. Failed artwork stays local.
const globalSearchVisits=new Map();
let globalSearchVisitSequence=0,cancelSearchEdit,searchEditDelay=75;
const GLOBAL_SEARCH_FILTERS=['search-global','cat-global','source-global'];
let globalSearchFocusedNumber=null,globalSearchMenuNumber=null;
function globalSearchViewportTop(){
 return Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
  .filter(node=>node.offsetHeight&&getComputedStyle(node).position==='sticky')
  .map(node=>node.getBoundingClientRect().bottom));
}
function visibleGlobalSearchNumber(summary){
 if(currentPage!=='search-roadmap'||location.hash!=='#page=search-roadmap'||
   !summary?.matches('#page-search-roadmap.active #container-global .entry-rail-selected.open :is(.gem-number-drawer,.client-observation)[open] > summary'))return null;
 const bounds=summary.getBoundingClientRect();
 const height=window.visualViewport?.height||innerHeight;
 if(!bounds.height||bounds.top<globalSearchViewportTop()-.5||bounds.bottom>height+.5)return null;
 const rail=entryRailMedia.matches?summary.closest('.entry-detail'):null;
 if(rail&&(bounds.top<rail.querySelector('.entry-rail-header').getBoundingClientRect().bottom-.5||
   bounds.bottom>rail.getBoundingClientRect().bottom+.5))return null;
 return {summary,top:bounds.top};
}

function searchNumberDrawers(row){
 const drawers=[...(row?.querySelectorAll('.gem-number-drawer,.client-observation')??[])];
 // Existing history entries index skill drawers with the current client last.
 // Keep those indices stable even though the reading and tab order now start with current.
 if(row&&!row.hasAttribute('data-support-entry')){
  const current=drawers.findIndex(drawer=>drawer.dataset.clientBuild==='1.0.0.2');
  if(current>=0)drawers.push(...drawers.splice(current,1));
  const steam=drawers.findIndex(drawer=>drawer.dataset.clientBuild==='27351993');
  if(steam>=0)drawers.push(...drawers.splice(steam,1));
 }
 return drawers;
}
function toggleGuideResult(row,open=!row.classList.contains('open')){
 if(!row.matches('#container-global [data-entry-rail]')||location.hash!=='#page=search-roadmap'){
  setEntryOpen(row,open,true);return;
 }
 const visit=history.state?.globalSearchVisit;
 const parent=visit?.parent;
 if(!open){
  if(parent&&row.classList.contains('entry-rail-selected'))history.back();
  else setEntryOpen(row,false);
  return;
 }
 // Switching the selected result replaces the detail, retaining one return target.
 rememberGlobalSearchVisit(row);
 if(!parent){
  const {globalSearchVisit,...rest}=history.state;
  history.pushState({...rest,globalSearchVisit:{parent:globalSearchVisit.key,key:globalSearchVisit.key+':details'}},'');
 }
 setEntryOpen(row,true,true);
 rememberGlobalSearchVisit();
}
// Two visits to this same URL don't produce a hashchange.
window.addEventListener('popstate',()=>{
 const historyError=pendingItemCatalogueHistory;
 if(historyError){
  clearItemCatalogueHistoryError();
  if(location.hash===historyError.hash&&itemCatalogueHash()){routeItemCatalogue({preserveScroll:true});return;}
 }
 if(currentPage==='search-roadmap'&&location.hash==='#page=search-roadmap'&&
    document.querySelector('[data-item-scope] [value=patch][aria-pressed=true]'))restoreGlobalSearchVisit();
 // Searching from page 2 replaces its URL with #items, leaving two distinct #items entries.
 else if(currentPage==='search-roadmap'&&location.hash==='#items'&&itemCatalogueRouteHash===location.hash)
  routeItemCatalogue({preserveScroll:true});
});
// Measure the opener in its settled position even during the Search fade-in.
function searchOpenerTop(button){
 const transform=getComputedStyle(button.closest('.page-view')).transform;
 return button.getBoundingClientRect().top-(transform==='none'?0:new DOMMatrixReadOnly(transform).m42);
}
function savedSearchVisit(marker){
 const edit=window.navigation?.currentEntry?.getState()?.searchEdit;
 return marker&&edit?.key===marker.key?edit.saved:marker?.saved;
}
function rememberGlobalSearchVisit(opener,pager){
 if(currentPage!=='search-roadmap'||location.hash!=='#page=search-roadmap')return;
 const previous=history.state?.globalSearchVisit;
 const key=(opener&&previous?.parent)||previous?.key||performance.timeOrigin+':'+(++globalSearchVisitSequence);
 const row=opener?null:document.querySelector('#page-search-roadmap.active .entry-rail-selected.open');
 // Use stable snapshot indices even if the visible disclosure order changes.
 const drawers=searchNumberDrawers(row);
 const numberOrigin=visibleGlobalSearchNumber(document.activeElement)||globalSearchMenuNumber||
  (document.activeElement.closest('#sidebar')?visibleGlobalSearchNumber(globalSearchFocusedNumber):null);
 let state={
  values:GLOBAL_SEARCH_FILTERS.map(id=>document.getElementById(id).value),
  verdict:pageVerdicts.global,page:rowPages.global,scrollY:window.scrollY,
  pager,opener:opener?.dataset.eid,openerTop:opener&&searchOpenerTop(opener.querySelector('.toggle-label,.asc-point a')),
  id:row?.dataset.eid,openNumbers:drawers.map(el=>el.open),
  numberIndex:drawers.indexOf(numberOrigin?.summary.parentElement),numberTop:numberOrigin?.top,
  railScroll:row?.querySelector('.entry-detail')?.scrollTop,
  artFallback:row?.hasAttribute('data-support-entry')||numberOrigin?row?.querySelector('[data-entry-art-fallback]')?.cloneNode(true):null,
  homeToken:homeSearchReturnToken
 };
 const local=globalSearchVisits.get(key);
 const queryChanged=local?.values[0]!==state.values[0];
 cancelSearchEdit?.();
 if(!opener&&!row&&!pager&&previous){
  // Leaving through Pages must not replace a restored opener or pager with the search field.
  // The page key includes category, source and verdict. Check the raw query and offset too.
  const sameList=visit=>visit&&!visit.id&&visit.values[0]===state.values[0]&&
   visit.page?.key===state.page?.key&&visit.page?.offset===state.page?.offset;
  const durable=savedSearchVisit(previous);
  if(sameList(local)&&(local.opener||local.pager))state=local;
  if(sameList(durable)&&(durable.opener||durable.pager)&&(!state.opener||state.opener===durable.opener)){
   const nav=durable.pager&&document.querySelector('#container-global .result-pager');
   if(!nav){globalSearchVisits.set(key,durable);return;}
   // Page changes save before the pager has scrolled into view. Measure it on departure.
   state={...durable,openerTop:searchOpenerTop(nav),scrollY:window.scrollY};
  }
 }
 globalSearchVisits.set(key,state);
 if(opener&&previous?.parent)return; // A switch updates the list without navigating to it.
 const {artFallback,...saved}=state;
 if(queryChanged&&!opener&&!row&&!pager&&previous?.saved){
  const active=()=>location.hash==='#page=search-roadmap'&&history.state?.globalSearchVisit?.key===key&&globalSearchVisits.get(key)===state;
  const commit=()=>{if(active())rememberGlobalSearchVisit();};
  // Replacing history during Back would cancel it. Attach the edit to the departing entry.
  const leave=event=>{
   const entry=window.navigation.currentEntry;
   if(!active()||!entry||(!event.hashChange&&event.navigationType!=='traverse'))return;
   window.navigation.updateCurrentEntry({state:{...entry.getState(),searchEdit:{key,saved}}});
   cancelSearchEdit();
  };
  // Keep the first pause responsive. Sustained typing otherwise exhausts WebKit's history budget.
  const timer=setTimeout(()=>{
   if(!active()){cancelSearchEdit();return;}
   rememberGlobalSearchVisit();
   searchEditDelay=200;
  },searchEditDelay);
  window.addEventListener('beforeunload',commit);
  window.navigation?.addEventListener('navigate',leave);
  cancelSearchEdit=()=>{
   clearTimeout(timer);
   window.removeEventListener('beforeunload',commit);
   window.navigation?.removeEventListener('navigate',leave);
   cancelSearchEdit=null;
  };
  return;
 }
 searchEditDelay=75;
 const parent=previous?.parent;
 // The current entry alone can be replaced. A switched result needs its own return point.
 const returnTop=parent&&globalSearchVisits.get(parent)?.openerTop;
 history.replaceState({...history.state,globalSearchVisit:{key,parent,saved,returnTop}},'');
}

// Nested numbers belong to this detail, with no extra history step.
document.addEventListener('toggle',event=>{
 const drawer=event.target;
 if(!drawer.matches?.('#container-global .entry-rail-selected.open :is(.gem-number-drawer,.client-observation)'))return;
 const visit=history.state?.globalSearchVisit;
 const snapshot=visit?.parent&&globalSearchVisits.get(visit.key);
 const row=drawer.closest('.entry-row');
 if(snapshot&&snapshot.id===row.dataset.eid&&snapshot.openNumbers[searchNumberDrawers(row).indexOf(drawer)]!==drawer.open)
  rememberGlobalSearchVisit();
},true);

const SEARCH_FILTER_NOTES_LINK='#page-search-roadmap a[href="#item-filter-1-0"]';
function restoreSearchFilterNotesOrigin(event){
 const origin=history.state?.searchFilterNotesOrigin;
 if(currentPage!=='p100'||new URL(event?.oldURL||location.href).hash!=='#item-filter-1-0'||
    origin?.documentTime!==performance.timeOrigin||!Number.isFinite(origin.y))return false;
 routeToGuideView('search-roadmap',()=>{
  goPageReady('search-roadmap',false,true);
  const link=document.querySelector(SEARCH_FILTER_NOTES_LINK);
  if(!link)return;
  window.scrollTo({top:origin.y,behavior:'instant'});
  link.focus({preventScroll:true});
  const seq=guideViewSequence, repair=new AbortController(),{signal}=repair;
  const stop=()=>repair.abort();
  for(const type of ['pointerdown','wheel','touchstart','keydown','hashchange'])
   window.addEventListener(type,stop,{capture:true,passive:true,signal});
  const place=()=>{
   if(signal.aborted||seq!==guideViewSequence||location.hash!=='#page=search-roadmap'||
      document.activeElement!==link){stop();return;}
   const r=link.getBoundingClientRect(),top=globalSearchViewportTop()+4,bottom=(visualViewport?.height||innerHeight)-4;
   if(r.top<top||r.bottom>bottom)window.scrollBy({top:r.top<top?r.top-top:r.bottom-bottom,behavior:'instant'});
  };
  place();requestAnimationFrame(()=>requestAnimationFrame(place));
  setTimeout(()=>{place();stop();},160);
 });
 return true;
}
let patchStatsEnter=null, pendingPatchStatsArrival=null;
function exactPatchStatsOrigin(event){
 const anchor=event.target.closest?.('#container-global .entry-row.open [data-patch-stats-link]');
 return currentPage==='search-roadmap'&&location.hash==='#page=search-roadmap'&&anchor?.hash===MOLTEN_TENET_STATS_HASH&&
   anchor.closest('.entry-row')?.dataset.eid===MOLTEN_TENET_PATCH_ID?anchor:null;
}
document.addEventListener('keydown',event=>{
 patchStatsEnter=null;
 if(event.key!=='Enter'||!event.isTrusted||event.isComposing||event.repeat||event.defaultPrevented||
    event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
 const link=exactPatchStatsOrigin(event);
 if(link&&link===document.activeElement)patchStatsEnter=link;
},true);
for(const signal of ['pointerdown','keyup','focusout'])
 document.addEventListener(signal,()=>{patchStatsEnter=null;},true);
document.addEventListener('click',event=>{
 const enter=patchStatsEnter;patchStatsEnter=null;
 const link=exactPatchStatsOrigin(event);
 if(!link||!event.isTrusted||!plainGemCatalogueClick(event))return;
 rememberGlobalSearchVisit();
 const {patchStatsOrigin:old,...state}=history.state||{};
 if(link===document.activeElement&&(event.detail===0||enter===link)){
  pendingPatchStatsArrival={from:location.hash,to:link.hash};
  history.replaceState({...state,patchStatsOrigin:{visit:performance.timeOrigin,to:link.hash}},'');
 }else{
  pendingPatchStatsArrival=null;
  if(old)history.replaceState(state,'');
 }
},true);
function restoreGlobalSearchVisit(event,skill101Origin=null,sidebarArrival=null){
 const marker=history.state?.globalSearchVisit;
 const origin=history.state?.patchStatsOrigin;
 const exactReturn=!!event?.oldURL&&new URL(event.oldURL).hash===MOLTEN_TENET_STATS_HASH&&
   origin?.visit===performance.timeOrigin&&origin.to===MOLTEN_TENET_STATS_HASH;
 const local=marker&&globalSearchVisits.get(marker.key);
 const state=local||savedSearchVisit(marker);
 if(!state)return false;
 const keyboardSidebarField=!!(sidebarArrival?.documentId===entryAnalyticsDocumentId&&
  Number.isInteger(sidebarArrival.key)&&sidebarArrival.visitKey===marker.key&&
  currentPage==='analytics'&&location.hash==='#page=search-roadmap'&&
  event?.oldURL&&new URL(event.oldURL).hash==='#page=analytics'&&
  !state.id&&!state.opener&&!state.pager&&Number.isFinite(state.scrollY));
 globalSearchVisits.set(marker.key,state);
 if(marker.parent&&state.id&&Number.isFinite(marker.returnTop)&&!globalSearchVisits.has(marker.parent)){
  const {values,verdict,page,homeToken}=state;
  globalSearchVisits.set(marker.parent,{values,verdict,page,homeToken,opener:state.id,openerTop:marker.returnTop});
 }
 routeToGuideView('search-roadmap',()=>{
  GLOBAL_SEARCH_FILTERS.forEach((id,i)=>{document.getElementById(id).value=state.values[i];});
  pageVerdicts.global=state.verdict;
  rowPages.global=state.page;
  homeSearchReturnToken=state.homeToken;
  // Closing the selected detail leaves the rendered list and its measured rows intact.
  const selected=state.opener&&document.querySelector('#page-search-roadmap.active #container-global .entry-rail-selected.open');
  if(selected&&selected.dataset.eid===state.opener)setEntryOpen(selected,false);
  else goPageReady('search-roadmap',false);
  const row=state.id?[...document.querySelectorAll('#container-global .entry-row')].find(el=>el.dataset.eid===state.id):null;
  let numberTarget=null,pagerTarget=null,fieldTarget=null,statsTarget=null;
  if(row){
   const figure=state.artFallback&&row.querySelector('[data-entry-art]');
   if(figure){
    // Recreate an already failed image's fallback before measuring the reading point.
    figure.setAttribute('data-art-unavailable','');
    figure.after(state.artFallback.cloneNode(true));
   }
   setEntryOpen(row,true,true);
   searchNumberDrawers(row).forEach((drawer,index)=>{
    if(!state.openNumbers[index])return;
    drawer.open=true;
    // Restore cached content above the reading point before measuring it.
    if(drawer.matches('.client-numeric'))loadClientNumbers(drawer);
    if(index===state.numberIndex)numberTarget=drawer.querySelector(':scope > summary');
   });
   if(exactReturn&&row.dataset.eid===MOLTEN_TENET_PATCH_ID)statsTarget=row.querySelector('[data-patch-stats-link]');
   (statsTarget||numberTarget||row.querySelector('.toggle-label'))?.focus({preventScroll:true});
  }else{
   const opener=state.opener&&[...document.querySelectorAll('#container-global .entry-row')].find(el=>el.dataset.eid===state.opener);
   if(state.pager){
    const nav=document.querySelector('#container-global .result-pager');
    pagerTarget=nav?.querySelector(state.pager==='next'?'button:last-child:enabled':'button:first-child:enabled')||nav?.querySelector('button:enabled');
   }
   const target=opener?.querySelector('.toggle-label,.asc-point a')||pagerTarget||document.getElementById('search-global');
   target.focus({preventScroll:true});
   if(!state.id&&!state.opener&&!state.pager&&Number.isFinite(state.scrollY))fieldTarget=target;
  }
  if(skill101Origin){
   const selector=rolloutSelector('search-roadmap',skill101Origin.to,skill101Origin.openerId);
   const target=selector&&document.querySelector(selector);
   if(target){
    const detail=target.closest('.entry-detail'),owner=target.closest('.entry-row');
    if(detail&&!owner.classList.contains('open'))setEntryOpen(owner,true,true);
    target.focus({preventScroll:true});
    const scroll=()=>window.scrollTo({top:skill101Origin.y,behavior:'instant'});
    const seq=guideViewSequence,repair=new AbortController(),{signal}=repair;
    const stop=()=>repair.abort();
    for(const type of ['pointerdown','wheel','touchstart','keydown','hashchange'])
     window.addEventListener(type,stop,{capture:true,passive:true,signal});
    const place=()=>{
     if(signal.aborted||seq!==guideViewSequence||location.hash!==skill101Origin.from||document.activeElement!==target){stop();return;}
     scroll();
     if(detail&&Number.isFinite(state.railScroll))detail.scrollTop=state.railScroll;
     revealGuideFocus(target);
    };
    place();requestAnimationFrame(()=>requestAnimationFrame(place));
    setTimeout(place,75);setTimeout(()=>{place();stop();},180);
    return;
   }
  }
  const seq=guideViewSequence;
  const sameSearch=()=>seq===guideViewSequence&&currentPage==='search-roadmap';
  const rail=entryRailMedia.matches?row?.querySelector('.entry-detail'):null;
  const alignNumber=()=>{
   if(!sameSearch()||document.activeElement!==numberTarget)return;
   const box=numberTarget.getBoundingClientRect();
   const headingBottom=rail?.querySelector('.entry-rail-header')?.getBoundingClientRect().bottom||0;
   const top=Math.max(globalSearchViewportTop(),headingBottom);
   const bottom=Math.min(window.visualViewport?.height||innerHeight,rail?.getBoundingClientRect().bottom??Infinity)-box.height;
   const target=Math.max(top,Math.min(state.numberTop,bottom));
   const offset=box.top-target;
   if(Math.abs(offset)<1)return;
   if(rail)rail.scrollTop+=offset;
   else window.scrollBy({top:offset,behavior:'instant'});
  };
  const settleRound=fieldTarget||(pagerTarget&&Number.isFinite(state.openerTop))?new AbortController():null;
  if(settleRound){
   const onInput=event=>{if(event.isTrusted)settleRound.abort();};
   for(const type of keyboardSidebarField?['pointerdown','wheel','keydown','touchstart','hashchange']:['pointerdown','wheel','keydown'])
    window.addEventListener(type,onInput,{capture:true,passive:true,signal:settleRound.signal});
  }
  // Recheck after the browser settles the viewport, unless the player has taken over.
  const settleAgain=align=>{
   if(!settleRound||settleRound.signal.aborted)return;
   requestAnimationFrame(()=>{
    if(!settleRound.signal.aborted&&sameSearch())align();
    settleRound.abort();
   });
  };
  requestAnimationFrame(()=>{
   if(!sameSearch()){settleRound?.abort();return;}
   if(pagerTarget){
    const alignPager=()=>{
     if(settleRound?.signal.aborted||!sameSearch()||document.activeElement!==pagerTarget)return;
     const nav=pagerTarget.closest('nav'),top=globalSearchViewportTop();
     const y=Number.isFinite(state.openerTop)?Math.max(top,Math.min(state.openerTop,innerHeight-nav.offsetHeight)):top+8;
     const offset=Math.round(searchOpenerTop(nav)-y);
     if(offset)window.scrollBy({top:offset,behavior:'instant'});
    };
    alignPager();
    settleAgain(alignPager);
    return;
   }
   if(numberTarget?.closest('.gem-number-drawer')&&!rail){
    alignNumber();
    return;
   }
   // On reload WebKit may have saved the position before revealing a keyboard opener.
   const origin=state.opener?state.openerTop:!local&&row&&!numberTarget?marker.returnTop:null;
   if(Number.isFinite(origin)){
    const button=document.activeElement;
    if(!button.matches('.toggle-label,.asc-point a')||button.closest('.entry-row')?.dataset.eid!==(state.opener||state.id))return;
    const align=()=>{
     if(!sameSearch()||document.activeElement!==button)return;
     const bottom=(window.visualViewport?.height||innerHeight)-button.offsetHeight;
     const target=Math.max(globalSearchViewportTop(),Math.min(origin,bottom));
     const offset=Math.round(searchOpenerTop(button)-target);
     if(Math.abs(offset)>=1)window.scrollBy({top:offset,behavior:'instant'});
    };
    align();
    // Remounting can replace intrinsic row heights after the first layout.
    if(!selected)requestAnimationFrame(align);
    return;
   }
   if(fieldTarget&&settleRound.signal.aborted)return;
   const restoreY=()=>window.scrollTo({top:state.scrollY,behavior:'instant'});
   restoreY();
   if(rail&&Number.isFinite(state.railScroll))rail.scrollTop=state.railScroll;
   // Moving the viewport remeasures result rows that were skipped while offscreen.
   if(statsTarget){
    const revealStats=()=>{
     if(sameSearch()&&document.activeElement===statsTarget)revealGuideFocus(statsTarget);
    };
    revealStats();requestAnimationFrame(revealStats);
   }else if(numberTarget)requestAnimationFrame(alignNumber);
   if(fieldTarget&&keyboardSidebarField){
    // Keep the saved reading position if it leaves the keyboard target
    // visible. Otherwise reveal only this input, never another result.
    const placeField=()=>{
     if(settleRound.signal.aborted||!sameSearch()||location.hash!=='#page=search-roadmap'||
        history.state?.globalSearchVisit?.key!==marker.key||document.activeElement!==fieldTarget||
        !fieldTarget.isConnected){settleRound.abort();return;}
     if(Math.abs(window.scrollY-state.scrollY)>1)restoreY();
     const r=fieldTarget.getBoundingClientRect(),top=globalSearchViewportTop()+4,bottom=(visualViewport?.height||innerHeight)-4;
     if(r.top<top||r.bottom>bottom)window.scrollBy({top:r.top<top?r.top-top:r.bottom-bottom,behavior:'instant'});
    };
    placeField();
    requestAnimationFrame(()=>requestAnimationFrame(placeField));
    setTimeout(placeField,75);setTimeout(()=>{placeField();settleRound.abort();},180);
   }else if(fieldTarget)settleAgain(()=>{
    if(location.hash==='#page=search-roadmap'&&history.state?.globalSearchVisit?.key===marker.key&&
      document.activeElement===fieldTarget&&window.scrollY!==state.scrollY)restoreY();
   });
  });
 });
 return true;
}

// Media history is scoped to this document and to one exact history entry.
// A document's timeOrigin can be rounded differently across native history events.
const mediaVisits=new Map();
const mediaDocumentId=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
let mediaVisitSequence=0,activeMediaVisit=null,activeMediaRouteHash=null,mediaRestoringReference=null;
let pendingMediaShadowPointer=false;
let homePagesNativeReturn=null;
function clearHomePagesNativeReturn(owner=homePagesNativeReturn){
 if(!owner||homePagesNativeReturn!==owner)return;
 homePagesNativeReturn=null;
 document.documentElement.removeAttribute('data-home-pages-native-return');
}
// popstate precedes the native restoration of the destination entry. Make
// just this exact Pages return instant, so it cannot animate after our restore.
window.addEventListener('popstate',event=>{
 clearHomePagesNativeReturn();
 const receipt=mediaVisits.get(activeMediaVisit)?.homePagesOrigin;
 if(!event.isTrusted||currentPage!=='media'||activeMediaRouteHash!=='#page=media'||!receipt||receipt.from!==location.hash||
    (receipt.entryKey&&receipt.entryKey!==window.navigation?.currentEntry?.key)||
    !Number.isFinite(receipt.y)||!document.getElementById('mobile-pages-toggle')?.getClientRects().length)return;
 const owner={visit:activeMediaVisit,receipt};
 homePagesNativeReturn=owner;
 document.documentElement.setAttribute('data-home-pages-native-return','');
 // The matching hashchange normally consumes this synchronously; a missed
 // or superseded route must not leave a permanent motion override.
 requestAnimationFrame(()=>requestAnimationFrame(()=>clearHomePagesNativeReturn(owner)));
},{capture:true});
for(const type of ['pointerdown','touchstart','wheel','keydown','input','pagehide'])
 window.addEventListener(type,event=>{if(event.isTrusted)clearHomePagesNativeReturn();},{capture:true,passive:true});
function isMediaRoute(hash=location.hash){
 return ['#page=media','#official-media','#trailer-gallery','#media-castle-event-24689'].includes(hash);
}
function mediaVisitMarker(){
 const marker=history.state?.mediaVisit;
 return marker?.documentId===mediaDocumentId?marker:null;
}
function mediaVisitRails(){
 return [...document.querySelectorAll('#page-media.active .media-strip')];
}
// Native focus can leave the next keyboard link beneath a rail's clipped edge.
document.addEventListener('focusin',event=>{
 const link=event.target.closest?.('#page-media.active .media-strip a');
 if(!link||link===mediaRestoringReference||!link.matches(':focus-visible'))return;
 const rail=link.closest('.media-strip');
 const stillFocused=()=>document.activeElement===link&&currentPage==='media'&&link.matches(':focus-visible');
 const visibleX=()=>{
  const left=rail.getBoundingClientRect().left+rail.clientLeft;
  return [left+3,left+rail.clientWidth-3];
 };
 const clipped=()=>{
  const [left,right]=visibleX(),box=link.getBoundingClientRect();
  return box.left<left?box.left-left:box.right>right?box.right-right:0;
 };
 requestAnimationFrame(()=>{
  if(!stillFocused())return;
  // A unified video can be taller than the viewport: reveal its name.
  // Plain reference links also need to clear the sticky bar at large text.
  const target=link.querySelector('.media-video-title')||link;
  const box=target.getBoundingClientRect(),top=globalSearchViewportTop()+4;
  const bottom=(window.visualViewport?.height||innerHeight)-4;
  const dy=box.top<top?box.top-top:box.bottom>bottom?box.bottom-bottom:0;
  if(Math.abs(dy)>1)window.scrollBy({top:dy,behavior:'instant'});
  const dx=clipped();
  if(Math.abs(dx)<1)return;
  rail.scrollBy({left:dx,top:0,behavior:'instant'});
  // If scroll snapping settles back on the prior card, use this card's snap edge.
  requestAnimationFrame(()=>{
   if(!stillFocused()||Math.abs(clipped())<1)return;
   const card=link.closest('.media-card');
   if(card)rail.scrollBy({left:card.getBoundingClientRect().left-visibleX()[0],top:0,behavior:'instant'});
  });
 });
});
function rememberMediaVisit(){
 if(activeMediaVisit===null||currentPage!=='media'||!isMediaRoute()||
   mediaVisitMarker()?.key!==activeMediaVisit)return;
 mediaVisits.set(activeMediaVisit,{...mediaVisits.get(activeMediaVisit),y:scrollY,rails:mediaVisitRails().map(rail=>rail.scrollLeft)});
}
function startMediaVisit(){
 if(currentPage!=='media'||!isMediaRoute())return;
 const oldMarker=mediaVisitMarker(),marker=oldMarker||{documentId:mediaDocumentId,key:++mediaVisitSequence};
 if(!oldMarker)history.replaceState({...history.state,mediaVisit:marker},'');
 activeMediaVisit=marker.key;activeMediaRouteHash=location.hash;
 rememberMediaVisit();
}
// Scroll events capture a visit before native history can switch its current entry.
window.addEventListener('scroll',event=>{
 if(currentPage==='media'&&(event.target===document||event.target?.matches?.('#page-media.active .media-strip')))rememberMediaVisit();
},{capture:true,passive:true});
function restoreMediaVisit(event){
 const marker=mediaVisitMarker(),state=marker&&mediaVisits.get(marker.key);
 if(!state)return false;
 routeToGuideView('media',()=>{
  goPageReady('media',false,true);
  const seq=guideViewSequence;
  requestAnimationFrame(()=>{
   if(seq!==guideViewSequence||currentPage!=='media'||!isMediaRoute()||
     mediaVisitMarker()?.key!==marker.key)return;
   const departure=event.oldURL?new URL(event.oldURL).hash:'';
   if(departure==='#twitch-drops')state.dropsOpener?.focus({preventScroll:true});
   if(departure==='#history-upcoming-11223')state.coopOpener?.focus({preventScroll:true});
   const reference=state.referenceOpener?.hash===departure?state.referenceOpener:null;
   const pointerReference=state.referencePointerOpener?.hash===departure?state.referencePointerOpener:null;
   if(reference){
    // History owns this focus handoff. The Tab-only reveal must not replace
    // the exact rail position from which the reader activated the link.
    mediaRestoringReference=reference;
    try{reference.focus({preventScroll:true});}finally{mediaRestoringReference=null;}
   }
   const rails=mediaVisitRails();
   rails.forEach((rail,i)=>rail.scrollTo({left:state.rails[i]||0,behavior:'instant'}));
   window.scrollTo({top:state.y,behavior:'instant'});
   activeMediaVisit=marker.key;activeMediaRouteHash=location.hash;
   rememberMediaVisit();
   const index=rails.indexOf((reference||pointerReference)?.closest('.media-strip')),savedLeft=state.rails[index];
   const keyboardReference=reference&&index>=0&&Number.isFinite(savedLeft)&&document.activeElement===reference;
   if(!keyboardReference&&!pointerReference)return;
   const cancel=new AbortController(),rail=rails[index];
   const newerIntent=input=>{if(input.isTrusted)cancel.abort();};
   for(const type of ['wheel','pointerdown','touchstart','keydown'])
    window.addEventListener(type,newerIntent,{capture:true,passive:true,signal:cancel.signal});
   // Native focus/scroll settling can run after the first history frame.
   // Correct only this rail, and only while this exact return still owns focus.
   let frames=2;
   const settleReference=()=>{
    if(cancel.signal.aborted||seq!==guideViewSequence||currentPage!=='media'||!isMediaRoute()||mediaVisitMarker()?.key!==marker.key){
     cancel.abort();return;
    }
    if(pointerReference){
     // WebKit can refocus the last pointer-activated link on native Back.
     // A pointer visit must not replay the keyboard handoff.
     if(document.activeElement===pointerReference)pointerReference.blur();
    }else if(document.activeElement!==reference||!rail?.isConnected){cancel.abort();return;}
    // Pointer history can perform a native rail scroll after its focus is blurred.
    // Use the saved position only on the activating rail for this short return.
    if(rail?.isConnected&&Number.isFinite(savedLeft)&&Math.abs(rail.scrollLeft-savedLeft)>1)
     rail.scrollTo({left:savedLeft,behavior:'instant'});
    if(--frames>0)requestAnimationFrame(settleReference);
    else{
     // A Stats link on the next card can be reachable at an unsnapped
     // keyboard position. CSS snap may move its saved position back to
     // the previous card; keep the exact focused link reachable instead.
     if(keyboardReference&&reference.hash.startsWith('#asc-historical-')&&rail?.isConnected){
      const r=reference.getBoundingClientRect(),left=rail.getBoundingClientRect().left+rail.clientLeft;
      const right=left+rail.clientWidth,card=reference.closest('.media-card');
      if(card&&(r.left<left||r.right>right))
       rail.scrollBy({left:card.getBoundingClientRect().left-left,top:0,behavior:'instant'});
     }
     cancel.abort();rememberMediaVisit();
    }
   };
   if(pointerReference&&document.activeElement===pointerReference)pointerReference.blur();
   requestAnimationFrame(settleReference);
  });
 });
 return true;
}

function goPageReady(pageId, updateHash = true, preserveScroll = false, preserveHomePatch = false, searchFieldButton = null) {
 if(pageId!=='search-roadmap'||!itemCatalogueHash())clearItemCatalogueHistoryError();
  const idx = PAGES.findIndex(p => p.id === pageId);
  if (idx === -1) return;
  if(pageId!=='search-roadmap'||updateHash||!filterRecordHash())
   document.getElementById('page-search-roadmap')?.removeAttribute('data-filter-record-return');
  if(updateHash&&pageId!=='media')rememberMediaVisit();
  const homeToMedia=updateHash&&pageId==='media'&&currentPage==='overview';
  const homePagesOrigin=homeToMedia&&['','#page=overview'].includes(location.hash)
   ?{from:location.hash,y:scrollY,entryKey:window.navigation?.currentEntry?.key||null}:null;
  const backToHomePages=pageId==='overview'&&!updateHash&&currentPage==='media'&&mediaVisits.get(activeMediaVisit)?.homePages;
  activeMediaVisit=null;activeMediaRouteHash=null;
  if(updateHash&&pageId!=='search-roadmap')rememberGlobalSearchVisit();
  // Pair the existing destination push with the exact saved Search history
  // entry. A selected result, pager or opener already owns a better target.
  const fieldMarker=searchFieldButton&&history.state?.globalSearchVisit;
  const fieldState=fieldMarker&&(globalSearchVisits.get(fieldMarker.key)||savedSearchVisit(fieldMarker));
  const sidebarFieldArrival=updateHash&&pageId==='analytics'&&currentPage==='search-roadmap'&&
   location.hash==='#page=search-roadmap'&&searchFieldButton&&document.activeElement===searchFieldButton&&
   fieldState&&!fieldState.id&&!fieldState.opener&&!fieldState.pager&&Number.isFinite(fieldState.scrollY)
   ?{documentId:entryAnalyticsDocumentId,key:++searchSidebarAnalyticsSerial,visitKey:fieldMarker.key}:null;
  // Native Firefox Back starts while the Archive document is still showing. For a saved
  // Search result opener or pager, don't let its smooth restoration compete with Search alignment.
  const searchReturn=pageId==='archive'&&updateHash&&currentPage==='search-roadmap'&&
   location.hash==='#page=search-roadmap'&&savedSearchVisit(history.state?.globalSearchVisit);
  const archiveFromSearchOpener=Boolean(searchReturn?.opener||searchReturn?.pager&&Number.isFinite(searchReturn.openerTop));
  if(!['p100','search-roadmap'].includes(pageId))homeSearchReturnToken=null;
  if(pageId==='archive'&&(updateHash||location.hash==='#page=archive')&&
    document.getElementById('ver-archive')?.value==='LEGACY050')resetPageFilters('archive',false);
  currentPage = pageId;
  if(pageId==='p100'&&!preserveHomePatch){
   renderedHomePatchVisit=null;
   renderPatchPage('p100');
  }else if(pageId==='archive')renderPatchPage('archive');
  else if(pageId==="search-roadmap"&&(updateHash||(!itemCatalogueHash()&&!filterRecordHash()))){
   ++itemCatalogueSequence;
   const page=document.getElementById('page-search-roadmap');
   const search=document.getElementById('search-global');
   const q=search.value;
   page.querySelector('[data-filter-records]').hidden=true;
   if(itemCatalogueController)itemCatalogueController.apply({scope:'patch',q});
   else{
    page.querySelector('[data-item-results]').hidden=true;
    page.querySelectorAll('[data-item-scope] button').forEach(button=>button.setAttribute('aria-pressed',String(button.value==='patch')));
    page.querySelectorAll('[data-global-patch-only],#cat-global,#source-global').forEach(x=>{x.hidden=false;});
    search.value=q;
    search.setAttribute('aria-label','Search patch changes');
    search.placeholder='Search names, Ascendancy points or mechanics…';
    renderPatchPage("global");
   }
  }

  document.querySelectorAll('.page-view').forEach(v => v.classList.toggle('active', v.id === 'page-' + pageId));
  document.documentElement.removeAttribute('data-guide-boot-home');
  if(pageId==='p100')openGearRecipeArt();
  document.querySelectorAll('.nav-link[data-page], .page-tab[data-page]').forEach(btn => {
    const active=btn.dataset.page===pageId;
    btn.classList.toggle('active',active);
    if(active)btn.setAttribute('aria-current','page');
    else btn.removeAttribute('aria-current');
  });

  document.getElementById('pagerInfo').textContent = `Page ${idx + 1} of ${PAGES.length} — ${PAGES[idx].label}`;
  document.getElementById('btnPrevPage').disabled = (idx === 0);
  document.getElementById('btnNextPage').disabled = (idx === PAGES.length - 1);

  const sidebar=document.getElementById('sidebar'),pagesToggle=document.getElementById('mobile-pages-toggle');
  // WebKit can leave focus on body when a player taps Media in Pages.
  const mediaTap=pageId==='media'&&updateHash&&document.activeElement===document.body;
  const restoreFocus=sidebar.classList.contains('open')&&(sidebar.contains(document.activeElement)||mediaTap)&&pagesToggle.getClientRects().length;
  setMobilePagesOpen(false);
  if(restoreFocus){
   const pageHeading=guidePageHeading(pageId);
   if(pageHeading){pageHeading.tabIndex=-1;pageHeading.focus({preventScroll:true});}
   else pagesToggle.focus({preventScroll:true});
  }else if(backToHomePages){
   if(pagesToggle.getClientRects().length)pagesToggle.focus({preventScroll:true});
   return; // Leave the browser's restored Home scroll position intact.
  }
  const nextHash='#page='+pageId;
  if(updateHash&&location.hash!==nextHash){
   activeSearchEntryAnalyticsArrival=null;
   activeSearchSidebarAnalyticsArrival=null;
   activeEntryClassesArrival=null;
   let nextState=history.state;
   if(nextState?.searchSidebarAnalyticsArrival){
    const {searchSidebarAnalyticsArrival:_sidebarField,...rest}=nextState;
    nextState=rest;
   }
   // Only the exact nested keyboard link may pair these two history entries.
   // An ordinary page button must not inherit either side of an older pair.
   if(nextState?.searchEntryAnalyticsOrigin||nextState?.searchEntryAnalyticsArrival){
    const {searchEntryAnalyticsOrigin:_from,searchEntryAnalyticsArrival:_arrived,...rest}=nextState;
    nextState=rest;
   }
   if(nextState?.globalSearchVisit||nextState?.mediaVisit||nextState?.classPlannerOrigin||nextState?.rolloutOrigin||nextState?.rolloutArrival||nextState?.cataloguePagesReturn||
      nextState?.classesPatchHistoryOrigin||nextState?.classesPatchHistoryLanding||nextState?.entryClassesOrigin||nextState?.entryClassesArrival){
    const {globalSearchVisit:_searchFrom,mediaVisit:_mediaFrom,classPlannerOrigin:_treeFrom,rolloutOrigin:_rolloutFrom,rolloutArrival:_rolloutTo,cataloguePagesReturn:_cataloguePagesFrom,
     classesPatchHistoryOrigin:_historyFrom,classesPatchHistoryLanding:_historyTo,entryClassesOrigin:_entryClassesFrom,entryClassesArrival:_entryClassesTo,...rest}=nextState;
    nextState=rest;
   }
   if(archiveFromSearchOpener)nextState={...nextState,archiveFromSearchOpener:true};
   else if(nextState?.archiveFromSearchOpener){
    const {archiveFromSearchOpener:_archive,...rest}=nextState;
    nextState=rest;
   }
   if(sidebarFieldArrival){
    nextState={...nextState,searchSidebarAnalyticsArrival:sidebarFieldArrival};
    activeSearchSidebarAnalyticsArrival=sidebarFieldArrival;
   }
   history.pushState(nextState,'',nextHash);
  }
  document.documentElement.toggleAttribute('data-archive-search-opener-return',pageId==='archive'&&history.state?.archiveFromSearchOpener===true);
  if(!preserveScroll){
   // A Pages-owned mobile Home→Media transition must finish moving before
   // the user can return. Do not leave an outgoing smooth scroll running.
   const exactPagesMedia=homeToMedia&&homePagesOrigin&&restoreFocus&&pagesToggle.getClientRects().length;
   window.scrollTo({top:0,behavior:exactPagesMedia?'instant':'auto'});
   if(pageId==='media')startMediaVisit();
  }
  if(homeToMedia&&activeMediaVisit!==null&&(restoreFocus||!pagesToggle.getClientRects().length)){
   const visit=mediaVisits.get(activeMediaVisit);
   visit.homePages=true;
   if(restoreFocus&&homePagesOrigin&&pagesToggle.getClientRects().length)visit.homePagesOrigin=homePagesOrigin;
  }
}

// Use auto for ordinary scrolling so the CSS motion preference controls animation.
function stepPage(delta,event) {
  const idx = PAGES.findIndex(p => p.id === currentPage);
  const next = idx + delta;
  if(next<0||next>=PAGES.length)return;
  const id=PAGES[next].id;
  const trigger=event?.currentTarget;
  const keyboard=event?.isTrusted&&event.detail===0&&trigger===document.activeElement;
  routeToGuideView(id,()=>{
   const moveFocus=keyboard&&trigger===document.activeElement;
   goPageReady(id);
   if(moveFocus){
    const heading=guidePageHeading(id);
    if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
   }
  },trigger);
}

const PUBLIC_GUIDE_URL = 'https://kingofcasuals.github.io/';
function cleanShareLink(id) {
  return PUBLIC_GUIDE_URL + '#' + encodeURIComponent(id);
}
function cleanIncomingLocation() {
  if (window.location.search) {
    history.replaceState(history.state, '', window.location.pathname + window.location.hash);
  }
}
function copyDeepLink(id, ev) {
  if (ev) ev.stopPropagation();
  const url = cleanShareLink(id);
  history.replaceState(history.state, '', window.location.pathname + '#' + encodeURIComponent(id));
  const manualCopy = () => window.prompt('Copy this direct link:', url);
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(() => showToast('Direct link copied: #' + id))
      .catch(manualCopy);
  } else {
    manualCopy();
  }
}

function findPageForEntry(entryId) {
  const e = DATA.entries.find(x => x.id === entryId);
  if (!e) return null;
  return guidePatchPage(e.ver);
}

function jumpToEntry(entryId) {
  entryId=DATA.entry_aliases?.[entryId]||entryId;
  if(DATA.withdrawn_entries?.[entryId]){routeToGuideView('p100',()=>{goPageReady('p100');showToast('This uncorroborated draft entry was withdrawn.');});return;}
  const targetPage = findPageForEntry(entryId);
  if (!targetPage) return;
  routeToGuideView(targetPage,()=>jumpToEntryReady(entryId,targetPage));
}

function jumpToEntryReady(entryId,targetPage){
  resetPageFilters(targetPage);
  const e=DATA.entries.find(x=>x.id===entryId);
  const versionSelect=document.getElementById('ver-'+targetPage);
  if([...versionSelect.options].some(o=>o.value===e.ver))versionSelect.value=e.ver;
  goPageReady(targetPage, false);
  renderPatchPage(targetPage,{targetId:entryId});
  // Preserve only the matching nested class-patch arrival for its native Forward/Back pair.
  const saved=history.state?.rolloutArrival;
  const classPatchArrival=saved?.document===rolloutDocument&&Number.isInteger(saved.key)&&
   saved.key===rolloutArrival?.key&&saved.to===rolloutArrival.to&&saved.to==='#'+entryId&&
   saved.classPatchOpener===rolloutArrival.classPatchOpener&&
   classPatchChangeRolloutSelector(saved.classPatchOpener,saved.to)?saved:null;
  if(classPatchArrival){
   if(location.hash!==classPatchArrival.to||Object.keys(history.state).length!==1)
    history.replaceState({rolloutArrival:classPatchArrival},'',classPatchArrival.to);
  }else if(location.hash!=='#'+entryId||history.state!==null)history.replaceState(null,'','#'+entryId);
  const seq=guideViewSequence;
  requestAnimationFrame(() => {
    if(seq!==guideViewSequence||currentPage!==targetPage||location.hash!==('#'+entryId))return;
    document.querySelectorAll('.entry-row.highlight').forEach(r => r.classList.remove('highlight'));
    const el = document.querySelector(`#page-${targetPage} [data-eid="${entryId}"]`);
    if (el) {
      setEntryOpen(el,true,true);
      el.classList.add('highlight');
      const control=el.querySelector('.toggle-label');
      control?.focus({preventScroll:true});
      (control||el).scrollIntoView({behavior:'instant',block:'center',inline:'nearest'});
    }
  });
}

function jumpToClass(clsId,fromStarter=false,mediaActivation=null){
 routeToGuideView('classes',()=>jumpToClassReady(clsId,fromStarter,mediaActivation));
}
function jumpToClassReady(clsId,fromStarter=false,mediaActivation=null) {
  if(fromStarter&&currentPage==='classes'&&location.hash!=='#'+clsId){
    const starterClass={documentId:homeStarterClassDocumentId,id:clsId};
    history.replaceState({...history.state,homeStarterClassOrigin:starterClass},'');
    history.pushState({homeStarterClassDestination:starterClass},'','#'+clsId);
  }
  const starterClass=history.state?.homeStarterClassDestination;
  const focusClass=starterClass?.documentId===homeStarterClassDocumentId&&starterClass.id===clsId;
  classFilter = 'ALL';
  document.getElementById('classSearch').value = '';
  renderClasses();
  goPageReady('classes', false);
  if(!focusClass&&(!mediaActivation||history.state?.mediaShadowDestination?.documentTime!==performance.timeOrigin))
    history.replaceState(mediaActivation?{mediaShadowDestination:{documentTime:performance.timeOrigin,activation:mediaActivation}}:null,'','#'+clsId);
  const seq=guideViewSequence;
  setTimeout(() => {
    if(seq!==guideViewSequence||currentPage!=='classes'||location.hash!=='#'+clsId)return;
    document.querySelectorAll('.class-card.highlight').forEach(c => c.classList.remove('highlight'));
    const el = document.getElementById(clsId);
    if (el) {
      el.classList.add('highlight');
      el.querySelectorAll('.asc-box').forEach(box=>setAscendancyOpen(box,true));
      const heading=(focusClass||mediaActivation)&&el.querySelector('.class-name');
      if(heading&&(focusClass||mediaActivation==='keyboard')){
        heading.tabIndex=-1;
        heading.focus({preventScroll:true});
      }
      (heading||el).scrollIntoView({ behavior: 'auto', block: 'center' });
    }
  }, 80);
}

function guidePatchPage(ver){return isFullReleaseVersion(ver)?'p100':'archive';}
function jumpToPatchVersion(ver,updateHistory=true){
 const target=guidePatchPage(ver);
 routeToGuideView(target,()=>jumpToPatchVersionReady(ver,updateHistory));
}
function jumpToPatchVersionReady(ver,updateHistory=true){
 if(!DATA.patches.some(p=>p.ver===ver))return;
 const target=guidePatchPage(ver), selector=document.getElementById('ver-'+target);
 resetPageFilters(target,false);
 if([...selector.options].some(o=>o.value===ver))selector.value=ver;
 goPageReady(target,false);
 if(updateHistory){
  const hash='#patch='+encodeURIComponent(ver);
  if(target==='archive'){
   if(location.hash!==hash)history.pushState(null,'',hash);
  }else history.replaceState(null,'',hash);
 }
}

function setArchiveFilter(ver) {
  document.getElementById('ver-archive').value = ver;
  renderPatchPage('archive');
  document.getElementById('container-archive').scrollIntoView({ behavior: 'auto' });
}

function setAscendancyOpen(box,open=!box.classList.contains('open')){
 const toggle=box.querySelector('.asc-head');
 const panel=box.querySelector('.asc-body');
 if(!open&&panel?.contains(document.activeElement))toggle?.focus({preventScroll:true});
 box.classList.toggle('open',open);
 toggle?.setAttribute('aria-expanded',String(open));
}
function toggleCurrentPageRolls(open) {
  const pageEl = document.getElementById('page-' + currentPage);
  if (!pageEl) return;
  pageEl.querySelectorAll('.entry-row').forEach(r => setEntryOpen(r,open));
  pageEl.querySelectorAll('.asc-box').forEach(box=>setAscendancyOpen(box,open));
  pageEl.querySelectorAll('details').forEach(d => {
    // Native named details are mutually exclusive; bulk open must not choose a different class.
    if(open&&currentPage==='classes'&&d.matches('#classes-ascendancy-roster details[name="ascendancy-roster-class"]'))return;
    d.open = open;
  });
}

function toggleAllAscendancies(open) {
  document.querySelectorAll('#class-grid-container .asc-box').forEach(box=>setAscendancyOpen(box,open));
  document.querySelectorAll('#class-grid-container details.core-roll').forEach(d => { d.open = open; });
}

function setClassFilter(val) {
  classFilter = val;
  renderClasses();
}

const ASCENDANCY_TREE_FILE = "data/ascendancy-trees-0.5.5.16c47926f39195997f4596f9fcddd32f2545a5ff5519793d54702992f4c74092.json";
const ASCENDANCY_HISTORICAL_ART = {"Acolyte of Chayula":"assets/ascendancy-0.5.5/acolyte-of-chayula.2000461a6cab896f52635285af17f887e4a5981548457080f51981426395c099.webp","Amazon":"assets/ascendancy-0.5.5/amazon.aa372c461f6949268b84da3752f05436257d3c1e45a6e401d61d6126382cf17e.webp","Blood Mage":"assets/ascendancy-0.5.5/blood-mage.d873ebe47102d63f76769644559b5b07f708cca128058a0ac61ba45382c333f1.webp","Chronomancer":"assets/ascendancy-0.5.5/chronomancer.f11aa8f2c1a3e5543e653675e143c4de44ac1756ff4498e86101ea642296d3fd.webp","Deadeye":"assets/ascendancy-0.5.5/deadeye.718ee533219692e3c11eed297a29c4c2a90c23c582c2253ad69be0ecb74c55dd.webp","Disciple of Varashta":"assets/ascendancy-0.5.5/disciple-of-varashta.dcd81a33eb1b6d5e977b809ea140b8308d881198dfa3974f4c489d5aa827828e.webp","Gemling Legionnaire":"assets/ascendancy-0.5.5/gemling-legionnaire.757f87969711daf03c19a9950c0500e8499dfda60b3f6f955f1f6056a8d542d1.webp","Infernalist":"assets/ascendancy-0.5.5/infernalist.5dc5ad375c4a857cd7cc11d4452c57ce714222ce73086be04450cb846bfae1e2.webp","Invoker":"assets/ascendancy-0.5.5/invoker.6d12008f40f2d3ebe7ed14153f467b2cc1446b697a53ba697695d9d79cca1b6e.webp","Lich":"assets/ascendancy-0.5.5/lich.48bba9e81c6554f4fd91e25987278b8700c8d623f43cf13b3b201a17a5586f2e.webp","Martial Artist":"assets/ascendancy-0.5.5/martial-artist.f23fde6269708b697e942fa1daff970c3d655e127cc2c64ebe0c8dd2c2d1f66d.webp","Oracle":"assets/ascendancy-0.5.5/oracle.37bc5928acc3aee8a5d3bf22a5688bb6e6ca09a9cc7a0cf96edaaece924cbec3.webp","Pathfinder":"assets/ascendancy-0.5.5/pathfinder.7238e05f07e7ee6470b7fb40cacf225bc6d24da8772afd3eff0963c7b64abcc5.webp","Ritualist":"assets/ascendancy-0.5.5/ritualist.8cddea7ca90b65f6cd77f26ab972d23ec67a071732050ecda4239f4550f5758e.webp","Shaman":"assets/ascendancy-0.5.5/shaman.27da6b6bee7761c8728e2e62b612483d678e7a0c3dcf8f6993d7362d2a286279.webp","Smith of Kitava":"assets/ascendancy-0.5.5/smith-of-kitava.9b874821e038dca2f1bc3c3c89cc7a712dbb3441dda07436f2468dc65ec57ccb.webp","Spirit Walker":"assets/ascendancy-0.5.5/spirit-walker.e07378956655a5816a1f0afee4f238113ae16347f2812bd75806d2dd0964d865.webp","Stormweaver":"assets/ascendancy-0.5.5/stormweaver.7625991bc93c23df99a7e869cdb3a08ebff39bb6437e9dfa5ca7726b934ec057.webp","Tactician":"assets/ascendancy-0.5.5/tactician.9a332152e9ee94a2694826c9128461b38f371beea245f11951ea4c20ff7006c2.webp","Titan":"assets/ascendancy-0.5.5/titan.f5bf6140b0f652492792303c0667f1cc973c35f24734aa0d2fc3c40d13a4c594.webp","Warbringer":"assets/ascendancy-0.5.5/warbringer.34e829aa94abf23d4a3e6fb12b6b99e52847cee779fa3bff5b081d9b006b5a4b.webp","Witchhunter":"assets/ascendancy-0.5.5/witchhunter.ca66b6be43fd1e27f4c9021e1651bc361f804c0a05d4a5b7d43ac67ef854bda2.webp"};
const ASCENDANCY_ORIGINAL_REVEALS = {"Blood Mage":{"image":"https://web.poecdn.com/public/news/2024-12-04/Bloodmage.png","source":"https://www.pathofexile.com/forum/view-thread/3592012","edition":"Original Early Access reveal (2024)","changes":[["Vitality Siphon","10% of Spell Damage leeched as Life.","20% of Spell Damage leeched as Life."],["Gore Spike","1% increased Critical Damage Bonus per 40 Life.","1% increased Critical Damage Bonus per 50 current Life."]]},"Infernalist":{"image":"https://web.poecdn.com/public/news/2024-12-04/INFERNALIST.jpg","source":"https://www.pathofexile.com/forum/view-thread/3592012","edition":"Original Early Access reveal (2024)","changes":[["Mastered Darkness","Maximum 10 Demonflame.","No maximum Demonflame."],["Pyromantic Pact · maximum","Maximum Mana is replaced by Maximum Infernal Flame.","Maximum Mana is replaced by twice as much Maximum Infernal Flame."],["Pyromantic Pact · decay","Lose 10% of Infernal Flame per second after 2 seconds without gaining it.","Lose 25% of Infernal Flame per second after 2 seconds without gaining it."],["Grinning Immolation","30% more Critical Damage Bonus.","50% more Critical Damage Bonus."]]},"Titan":{"image":"https://web.poecdn.com/public/news/2024-12-04/Titan.png","source":"https://www.pathofexile.com/forum/view-thread/3592012","edition":"Original Early Access reveal (2024)","changes":[["Damage against Heavy Stunned enemies","Surprising Strength gave 40% more Damage against Heavy Stunned Enemies.","Crushing Impacts gives 25% more Damage against Heavy Stunned Enemies."]]},"Warbringer":{"image":"https://web.poecdn.com/public/news/2024-12-04/Warbringer.png","source":"https://www.pathofexile.com/forum/view-thread/3592012","edition":"Original Early Access reveal (2024)","changes":[["Base Block from your equipped Shield","40% base Block replaces the equipped Shield’s own value.","35% base Block replaces the equipped Shield’s own value."]]},"Deadeye":{"image":"https://web.poecdn.com/public/news/2024-12-04/DEADEYE.jpg","source":"https://www.pathofexile.com/forum/view-thread/3592012","edition":"Original Early Access reveal (2024)","changes":[["Frenzy Charge gain","30% chance to fill your Frenzy Charges when you would gain them.","50% chance to gain one extra Frenzy Charge when you gain a Frenzy Charge."]]},"Pathfinder":{"image":"https://web.poecdn.com/public/news/2024-12-04/PATHFINDER.jpg","source":"https://www.pathofexile.com/forum/view-thread/3592012","edition":"Original Early Access reveal (2024)","changes":[["Heavy Stun while sprinting","The reveal card only lists reduced movement penalty when using skills while moving.","Adds immunity to Heavy Stun while Sprinting."]]},"Stormweaver":{"image":"https://web.poecdn.com/public/news/2024-12-04/Stormweaver.png","source":"https://www.pathofexile.com/forum/view-thread/3592012","edition":"Original Early Access reveal (2024)","changes":[],"effects":[["Constant Gale","You have Arcane Surge"],["Strike Twice","Targets can be affected by two of your Shocks at the same time; 25% less Magnitude of Shock you inflict"]]},"Chronomancer":{"image":"https://web.poecdn.com/public/news/2024-12-04/Chronomancer.png","source":"https://www.pathofexile.com/forum/view-thread/3592012","edition":"Original Early Access reveal (2024)","changes":[],"effects":[["Apex of the Moment","Enemies in your Presence are Slowed by 20%"],["Quicksand Hourglass","Grants Sands of Time"]]},"Witchhunter":{"image":"https://web.poecdn.com/public/news/2024-12-04/Witchhunter.png","source":"https://www.pathofexile.com/forum/view-thread/3592012","edition":"Original Early Access reveal (2024)","changes":[["Weapon Set Skill Points","20 Passive Skill Points become Weapon Set Skill Points.","100 Passive Skill Points become Weapon Set Skill Points."]]},"Gemling Legionnaire":{"image":"https://web.poecdn.com/public/news/2024-12-04/GemlingLegionnaire.png","source":"https://www.pathofexile.com/forum/view-thread/3592012","edition":"Original Early Access reveal (2024)","changes":[],"effects":[["Enhanced Effectiveness","20% less Attributes; Inherent bonuses gained from Attributes are doubled"]]},"Invoker":{"image":"https://web.poecdn.com/public/news/2024-12-04/INVOKER.jpg","source":"https://www.pathofexile.com/forum/view-thread/3592012","edition":"Original Early Access reveal (2024)","changes":[],"effects":[["I am the Thunder...","Gain 10% of Damage as Extra Lightning Damage; 25% chance on Shocking Enemies to created Shocked Ground"],["...and I Shall Rage","Grants Skill: Unbound Avatar"]]},"Acolyte of Chayula":{"image":"https://web.poecdn.com/public/news/2024-12-04/CHAYULA.jpg","source":"https://www.pathofexile.com/forum/view-thread/3592012","edition":"Original Early Access reveal (2024)","changes":[["Darkness reservation","10 seconds.","5 seconds."],["Maximum Darkness per level","+5 per level.","+10 per level."]]},"Oracle":{"image":"https://i.redd.it/yirh5ekuhm6g1.jpg","source":"https://www.reddit.com/r/PathOfExile2/comments/1pk5x8t/check_out_the_updated_oracle_and_shaman/","edition":"The Last of the Druids reveal (0.4.0)","changes":[],"effects":[["The Unseen Path","Walk the Paths Not Taken"],["The Lesser Harm","Enemy Critical Hit Chance against you is Unlucky; Damage of Enemies Hitting you is Unlucky"]]},"Shaman":{"image":"https://i.redd.it/cxkezdkuhm6g1.jpg","source":"https://www.reddit.com/r/PathOfExile2/comments/1pk5x8t/check_out_the_updated_oracle_and_shaman/","edition":"The Last of the Druids reveal (0.4.0)","changes":[],"effects":[["Sacred Flow","+40 to Spirit for each of your empty Charm slots"],["Wisdom of the Maji","Gain the benefits of Bonded modifiers on Runes and Idols"]]},"Amazon":{"image":"./assets/ascendancy-reveals/amazon.3f100e24f59df674800039e890d0574a6a63f00fb31b3519d904525f6eb94eec.webp","source":"https://web.poecdn.com/public/news/2025-03-25/Livestream/PoE2_DoTH_PressKit.zip","edition":"Dawn of the Hunt reveal (0.2.0)","changes":[],"effects":[["Penetrate","Attacks using your Weapons have Added Physical Damage equal\nto 25% of the Accuracy Rating on the Weapon"],["Predatory Instinct","Reveal Weaknesses against Rare and Unique enemies; 50% more damage against enemies with an Open Weakness"]]},"Ritualist":{"image":"./assets/ascendancy-reveals/ritualist.9057422aa55b7862a82f16a4472bc1b205030e168fec32d1d3e9bc525a50843c.webp","source":"https://web.poecdn.com/public/news/2025-03-25/Livestream/PoE2_DoTH_PressKit.zip","edition":"Dawn of the Hunt reveal (0.2.0)","changes":[],"effects":[["Unfurled Finger","+1 Ring Slot"],["Mystic Attunement","25% increased bonuses gained from Equipped Rings and Amulets"]]},"Lich":{"image":"./assets/ascendancy-reveals/lich.18f57ac98512ccff81ccb03c396a21ab073dec392ea2e3273bd0edd20b19b84c.webp","source":"https://web.poecdn.com/public/news/2025-03-25/Livestream/PoE2_DoTH_PressKit.zip","edition":"Dawn of the Hunt reveal (0.2.0)","changes":[],"effects":[["Price of Power","Spells consume a Power Charge if able to deal 40% more Damage"]]},"Smith of Kitava":{"image":"./assets/ascendancy-reveals/smith-of-kitava.9c157954e6572f25c25b62b1fb89a7c79233c6c4983cf5b2968bd658cfb823d3.webp","source":"https://web.poecdn.com/public/news/2025-03-25/Livestream/PoE2_DoTH_PressKit.zip","edition":"Dawn of the Hunt reveal (0.2.0)","changes":[],"effects":[["Smith's Masterwork","Can only use a Normal Body Armour; +200 to Armour for each Connected Notable Passive Skill Allocated"],["Coal Stoker","Modifiers to Fire Resistance also grant Cold and Lightning Resistance at 50% of their value"]]},"Tactician":{"image":"./assets/ascendancy-reveals/tactician.3f40bc5848eb698ee06fcaf79e998d9fea9142f24c2a5849dde7511b7f4812b6.webp","source":"https://web.poecdn.com/public/news/2025-03-25/Livestream/PoE2_DoTH_PressKit.zip","edition":"Dawn of the Hunt reveal (0.2.0)","changes":[],"effects":[["Watch How I Do It","Allies in your Presence gain added Attack Damage equal\nto 25% of your main hand Weapon's damage"],["Whoever Pays Best","Banners gain 5 Glory per second; There is no Limit on the number of Banners you can place"]]},"Martial Artist":{"image":"https://i.redd.it/y387lzbuvwzg1.png","source":"https://www.reddit.com/r/pathofexile2builds/comments/1t77bqb/martial_artist_ascendancy_tree/","edition":"Community-annotated historical reference","credit":"u/Eohire","width":3069,"height":2091,"changes":[["Martial Adept","Left ? between Runic Meridians and Stonefist.","Gain 1 additional Combo when you gain Combo. Your current Energy Shield recharge delay is reduced by 0.2 seconds per Combo spent to use skills."],["Martial Master","Right ? between Runic Meridians and Stonefist.","You can build and retain Combo across weapon sets. All attack hits grant Combo."],["Way of the Mountain","200% chance per enemy Power.","100% Surpassing chance per enemy Power to gain Mountain’s Teachings when you immobilise an enemy."],["Way of the Stonefist","The glove requirement effect is missing.","Ignore attribute requirements to equip gloves."]],"patchNotes":"You can’t gain Power Charges while using Hollow Form.","patchText":"You cannot gain Power Charges while using this Skill"},"Spirit Walker":{"image":"https://i.redd.it/qw3smrbjowzg1.png","source":"https://www.reddit.com/r/pathofexile2builds/comments/1t76amn/spirit_walker_ascendancy_tree/","edition":"Community-annotated historical reference","credit":"u/Eohire","width":3076,"height":2254,"changes":[["Vivid Wisp","A Vivid Wisp every 20 metres.","A Vivid Wisp every 10 metres."],["Vivid Stampede","Two granted-skill effects are missing.","50% more chance to Shock. Stags that travel their maximum distance leave Shocked Ground for 4 seconds."]],"previewNotes":"The Mórrigan’s Guidance is The Catha’s Guidance in the preview. The Catha’s Balance is The Mórrigan’s Balance. Two small 12% Critical Chance passives instead grant 12% Projectile Damage.","patchNotes":"Primal Bounty gives empowered skills 20–25% increased Projectile Speed at gem levels 1–20 (was 30–68%) and 5–8% of damage as extra Cold Damage. At 20% quality it gives 20% increased Projectile Speed (was 30%).","patchText":"The Primal Bounty Skill","patchExtra":[["Mhacha’s Gift + Olroth’s Conviction","Primal Bounty tracks remaining skill empowerments separately for each Owl Feather spent, instead of always removing the buff after three empowerments.","tracks the number of skill empowerments remaining separately"],["The Natural Order","You can now tame The Vermin Lord and Siro, the Tortured Beast. Tamed Ashar, Akthi and Karash deal added Chaos Damage instead of inflicting Impale. Tamed Chetza and Scourge of the Skies deal more Physical Damage instead of inflicting Corrupted Blood.","Added two new Unique Tamed Beast companions"]]}};
const ASCENDANCY_PREVIEWS = {
  "Knight": [
    "2026-12-08/Knight1.png",
    "2026-12-08/Knight2.png"
  ],
  "Master at Arms": [
    "2026-12-10/Master1.png",
    "2026-12-10/Master2.png",
    "2026-12-10/Master3.png",
    "2026-12-10/Master4.png",
    "2026-12-10/Master5.png"
  ],
  "Assassin": [
    "2026-12-08/Assassin_Tree_Part1.png",
    "2026-12-08/Assassin_Tree_Part2.png"
  ],
  "Infiltrator": [
    "2026-12-08/Infiltrator_Part1.png",
    "2026-12-08/Infiltrator_Part2.png"
  ]
};

let ascendancyTreeData;
function getAscendancyTrees(){
 if(!ascendancyTreeData)ascendancyTreeData=fetch(ASCENDANCY_TREE_FILE).then(response=>{
  if(!response.ok)throw Error('Tree unavailable');
  return response.json();
 }).then(data=>{
  if(data.version!=='0.5.5'||Object.keys(data.trees||{}).length!==22)throw Error('Tree data unavailable');
  return data;
 }).catch(error=>{ascendancyTreeData=null;throw error});
 return ascendancyTreeData;
}
const ascendancySlug=name=>name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const ascPreviewId=name=>'asc-preview-'+ascendancySlug(name);
const ascHistoricalId=name=>'asc-historical-'+ascendancySlug(name);
function renderOfficialAscendancyPreview(section){
 const box=section.querySelector('.asc-art');
 if(box.dataset.ready)return;
 box.dataset.ready='true';
 const name=section.dataset.previewTree;
 for(const [index,path] of ASCENDANCY_PREVIEWS[name].entries()){
  const url='https://web.poecdn.com/public/news/'+path;
  const figure=document.createElement('figure'),link=document.createElement('a'),image=document.createElement('img'),caption=document.createElement('span'),status=document.createElement('p');
  link.href=url;link.target='_blank';link.rel='noopener noreferrer';
  image.alt=name+' official 1.0 preview, panel '+(index+1);
  image.loading='lazy';image.decoding='async';
  caption.textContent='Grinding Gear Games · Open full-size panel '+(index+1)+' ↗';
  status.hidden=true;status.textContent='Image could not load here. Use the full-size link to try it directly.';
  image.addEventListener('error',()=>{image.hidden=true;status.hidden=false;},{once:true});
  link.append(image,caption);figure.append(link,status);box.append(figure);
  image.src=url;
 }
}
function classCurrentTreeOpenerId(cls,asc){
 return 'class-current-tree-'+cls.id+'-'+asc.name.toLowerCase().replace(/[^a-z0-9]+/g,'-');
}
function classCurrentTreeMarkup(cls,asc){
 return '<a id="'+esc(classCurrentTreeOpenerId(cls,asc))+'" class="asc-evidence-link" data-class-current-tree-link href="#passive-export-viewer-101">Current 1.0.1 tree</a>';
}
function classCurrentTreeRolloutSelector(openerId){
 for(const cls of DATA.classes){
  if(cls.id==='cls-unreleased'||cls.status==='ROADMAP')continue;
  for(const asc of cls.ascendancies){
   if(asc.name.includes('TBD')||openerId!==classCurrentTreeOpenerId(cls,asc))continue;
   return '#page-classes #'+cls.id+' .asc-box.open .asc-body[id="'+ascendancyHistoryPanelId(cls.id,asc.name)+'"] #'+openerId+'[data-class-current-tree-link][href="#passive-export-viewer-101"]';
  }
 }
 return null;
}
function classPatchChangeOpenerId(cls,asc,row){
 return 'class-patch-change-'+cls.id+'-'+ascendancySlug(asc.name)+'-'+row.id;
}
function classPatchChangeRows(){
 return DATA.entries.filter(row=>isFullReleaseVersion(row.ver)&&row.cat==='Classes & Ascendancies'&&
  isChecked(row)&&!row.id.startsWith('p100-gemling-quality-'));
}
function classPatchChangeOwner(asc){return (asc.name==='Witchhunter'?'Witch Hunter':asc.name)+' — ';}
function classPatchChangeRolloutSelector(openerId,to){
 if(!/^#p[0-9]+-[a-z0-9-]+$/.test(to||'')||!/^class-patch-change-[a-z0-9-]+$/.test(openerId||''))return null;
 const row=classPatchChangeRows().find(row=>'#'+row.id===to);
 if(!row)return null;
 for(const cls of DATA.classes){
  if(cls.id==='cls-unreleased'||cls.status==='ROADMAP')continue;
  for(const asc of cls.ascendancies){
   if(asc.name.includes('TBD')||Object.hasOwn(ASCENDANCY_PREVIEWS,asc.name)||openerId!==classPatchChangeOpenerId(cls,asc,row)||
      (!row.entity.startsWith(classPatchChangeOwner(asc))&&!(asc.name==='Lich'&&row.entity.startsWith('Abyssal Lich — '))))continue;
   return '#page-classes #'+cls.id+' .asc-box.open .asc-body[id="'+ascendancyHistoryPanelId(cls.id,asc.name)+'"] .asc-tree-nodes a#'+openerId+'[data-class-patch-change-link][href="'+to+'"]';
  }
 }
 return null;
}
function ascendancyTreeMarkup(cls,asc){
 const name=asc.name;
 if(cls.status==='ROADMAP'||name.includes('TBD'))return '';
 if(Object.hasOwn(ASCENDANCY_PREVIEWS,name))return '<p><a class="asc-evidence-link" href="#'+ascPreviewId(name)+'">Open official 1.0 preview panels</a> · '+classCurrentTreeMarkup(cls,asc)+'</p>';
 const prefix=classPatchChangeOwner(asc);
 const checkedChanges=classPatchChangeRows();
 const renderChanges=owner=>checkedChanges.filter(row=>row.entity.startsWith(owner)).map(row=>
  '<li><a id="'+esc(classPatchChangeOpenerId(cls,asc,row))+'" data-class-patch-change-link href="#'+esc(row.id)+'">'+esc(row.entity.slice(owner.length))+'</a>: '+esc(row.delta)+'</li>').join('');
 const changes=renderChanges(prefix);
 const variantChanges=name==='Lich'?renderChanges('Abyssal Lich — '):'';
 return '<div class="asc-current-note"><p><strong>Ascendancy changes</strong> · '+classCurrentTreeMarkup(cls,asc)+'</p>'+
  (changes?'<ul class="asc-tree-nodes">'+changes+'</ul>':cls.id==='cls-sorceress'&&name==='Chronomancer'?'<p>The 1.0 Temporal Rift bug fix is listed in the patch history below.</p>':'<p>Read the patch history below.</p>')+
  (variantChanges?'<p><strong>Abyssal Lich variant · 1.0 changes</strong></p><ul class="asc-tree-nodes">'+variantChanges+'</ul>':'')+
  '<p><a class="asc-evidence-link" href="#'+ascHistoricalId(name)+'">'+(ASCENDANCY_ORIGINAL_REVEALS[name]?.credit?'Open the annotated card and 0.5.5 node stats':'Open the original reveal and 0.5.5 node stats')+'</a></p></div>';
}
// Checked Sorceress history links are scoped by exact class, Ascendancy and version.
function sorceressTimelineSources(cls,asc,step){
 if(cls.id!=='cls-sorceress'||!['Stormweaver','Chronomancer','Disciple of Varashta'].includes(asc.name))return '';
 const ver=step[0],base='https://pathofexile2.com/community/post/',tree='https://github.com/grindinggear/poe2-skilltree-export/blob/';
 const refs=[];
 if(ver==='1.0.0'){
  const fragments={'Stormweaver':'The Elemental Storm skill granted by the Tempest Caller','Chronomancer':"Fixed a bug where the Chronomancer's Temporal Rift",'Disciple of Varashta':"The Kelari's Malediction Skill granted by"};
  refs.push(['GGG 1.0 notes',base+'683#:~:text='+encodeURIComponent(fragments[asc.name])]);
  if(asc.name!=='Disciple of Varashta')refs.push(['0.5.5 tree',tree+'bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json'],['1.0 preview tree',tree+'73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json']);
 }else if(ver==='1.0.0c'&&asc.name==='Disciple of Varashta'){
  refs.push(['GGG 1.0.0c notes',base+'12865']);
 }else if(ver==='1.0.1'){
  if(asc.name!=='Chronomancer')refs.push(['GGG 1.0.1 notes',base+'24252']);
  refs.push(['GGG 1.0.1 tree',tree+'1a72b08b75823aae3110523a81f164a99511e7e7/data.json']);
 }
 return refs.length?' <span class="source-tag" data-sorceress-history-sources>'+refs.map(([label,url])=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' ↗</a>').join(' · ')+'</span>':'';
}
// Exact source links for current class history; older and current trees stay separate.
const CURRENT_CLASS_HISTORY_SOURCES=Object.freeze({"cls-duelist":{"Knight":{"1.0.0":[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]],"1.0.1":[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG hotfix","https://pathofexile2.com/community/post/25208"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]},"Master at Arms":{"1.0.0":[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["GGG hotfix","https://pathofexile2.com/community/post/2895"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]],"1.0.0b":[["GGG 1.0.0b notes","https://pathofexile2.com/community/post/8442"],["GGG hotfix","https://pathofexile2.com/community/post/9380"]],"1.0.0c":[["GGG 1.0.0c notes","https://pathofexile2.com/community/post/12865"]],"1.0.1":[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG hotfix","https://pathofexile2.com/community/post/25208"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]}},"cls-shadow":{"Assassin":{"1.0.0":[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]],"1.0.0b":[["GGG 1.0.0b notes","https://pathofexile2.com/community/post/8442"]],"1.0.1":[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]},"Infiltrator":{"1.0.0":[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]],"1.0.0b":[["GGG 1.0.0b notes","https://pathofexile2.com/community/post/8442"]],"1.0.1":[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]}},"cls-witch":{"Infernalist":{"1.0.0":[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]],"1.0.0c":[["GGG 1.0.0c notes","https://pathofexile2.com/community/post/12865"]],"1.0.1":[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]},"Blood Mage":{"1.0.0":[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]],"1.0.0c":[["GGG 1.0.0c notes","https://pathofexile2.com/community/post/12865"]],"1.0.1":[["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]},"Lich":{"1.0.0":[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]],"1.0.0c":[["GGG 1.0.0c notes","https://pathofexile2.com/community/post/12865"]],"1.0.1":[["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]}},"cls-monk":{"Invoker":{"1.0.0":[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]],"1.0.1":[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]},"Acolyte of Chayula":{"1.0.0":[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]],"1.0.1":[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]},"Martial Artist":{"1.0.0":[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]],"1.0.1":[["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]}},"cls-mercenary":{"Witchhunter":{"1.0.0":[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]],"1.0.1":[["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]},"Gemling Legionnaire":{"1.0.0":[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]],"1.0.1":[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]},"Tactician":{"1.0.0":[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]],"1.0.1":[["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]}},"cls-warrior":{"Titan":{"1.0.0":[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]],"1.0.1":[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]},"Warbringer":{"1.0.0":[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]],"1.0.1":[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]},"Smith of Kitava":{"1.0.0":[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]],"1.0.1":[["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]}},"cls-ranger":{"Deadeye":{"1.0.0":[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]],"1.0.1":[["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]},"Pathfinder":{"1.0.0":[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]],"1.0.1":[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]}},"cls-huntress":{"Amazon":{"1.0.0":[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]],"1.0.1":[["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]},"Ritualist":{"1.0.0":[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]],"1.0.1":[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]},"Spirit Walker":{"1.0.0":[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]],"1.0.1":[["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]}},"cls-druid":{"Oracle":{"1.0.0":[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683/comment/1494"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]],"1.0.1":[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]},"Shaman":{"1.0.0":[["GGG 1.0.0 notes","https://pathofexile2.com/community/post/683"],["0.5.5 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36/data.json"],["1.0 preview tree","https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json"]],"1.0.1":[["GGG 1.0.1 notes","https://pathofexile2.com/community/post/24252"],["GGG 1.0.1 tree","https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json"]]}}});
function currentClassTimelineSources(cls,asc,step){
 const old=sorceressTimelineSources(cls,asc,step);if(old)return old;
 const group=Object.hasOwn(CURRENT_CLASS_HISTORY_SOURCES,cls.id)?CURRENT_CLASS_HISTORY_SOURCES[cls.id]:null;
 const history=group&&Object.hasOwn(group,asc.name)?group[asc.name]:null;
 const refs=history&&Object.hasOwn(history,step[0])?history[step[0]]:[];
 return refs.length?' <span class="source-tag" data-current-class-history-sources>'+refs.map(([label,url])=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' ↗</a>').join(' · ')+'</span>':'';
}
function ascendancyHistoryPanelId(classId,name){return 'asc-history-'+classId+'-'+encodeURIComponent(name);}
function routeAscendancyEvidence(id){
 routeToGuideView('classes',()=>{
  goPageReady('classes',false);
  let target=document.getElementById(id);
  if(!target&&id.startsWith('asc-history-')){
   classFilter='ALL';
   document.getElementById('classSearch').value='';
   renderClasses();
   target=document.getElementById(id);
  }
  if(!target)return;
  const parent=target.closest('.asc-body');
  if(parent)setAscendancyOpen(parent.closest('.asc-box'),true);
  if(target instanceof HTMLDetailsElement){
   target.open=true;
   if(target.hasAttribute('data-historical-tree'))showAscendancyTree(target);
  }
  const stats=target.matches('.historical-ascendancy-card')?target.querySelector('[data-historical-tree]'):null;
  if(stats){stats.open=true;showAscendancyTree(stats);}
  const focus=(target.matches('.asc-body')&&target.closest('.asc-box')?.querySelector('.asc-head'))||
   target.querySelector('h2, h3, summary')||target.closest('.asc-box')?.querySelector('.asc-head');
  focus?.focus({preventScroll:true});
  (focus||target).scrollIntoView({block:'center',behavior:'instant'});
 });
}
function showAscendancyTree(details){
 const box=details.querySelector('.asc-tree-content');
 if(!box||box.dataset.state==='ready'||box.dataset.state==='loading')return;
 box.dataset.state='loading';box.textContent='Loading tree…';
 getAscendancyTrees().then(data=>{
  if(!details.isConnected)return;
  const name=details.dataset.historicalTree;
  if(!Object.hasOwn(data.trees,name))throw Error('Tree unavailable');
  const [nodes]=data.trees[name];
  const displayStat=stat=>stat.replace(/<underline>\{([^}]+)\}/g,'$1').replace(/\[([^\]|]+)(?:\|([^\]]+))?\]/g,(_,name,label)=>label||name);
  const renderStats=(title,kind)=>{
   const rows=nodes.filter(n=>n[3]===kind&&n[4].length).map(([label,,,,effects])=>
    '<div class="asc-stat-node"><dt>'+esc(displayStat(label))+'</dt><dd><ul>'+effects.map(stat=>'<li>'+esc(displayStat(stat))+'</li>').join('')+'</ul></dd></div>').join('');
   return rows?'<h4>'+title+'</h4><dl>'+rows+'</dl>':'';
  };
  box.innerHTML=renderStats('Notable passives',1)+renderStats('Small passives',0)+renderStats('Starting node effects',2);
  box.dataset.state='ready';
 }).catch(()=>{
  if(!details.isConnected)return;
  box.dataset.state='failed';box.textContent='Tree could not load. ';
  const retry=document.createElement('button');retry.type='button';retry.className='btn';retry.textContent='Retry tree';retry.onclick=()=>showAscendancyTree(details);box.append(retry);
 });
}
// Native horizontal keyboard scrolling differs across engines. Handle arrows
// only when a gallery rail itself, not one of its links, has keyboard focus.
document.addEventListener('keydown',event=>{
 const rail=event.target;
 if(event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||
    !(rail instanceof Element)||!rail.matches('#page-media.active .media-strip')||
    !['ArrowLeft','ArrowRight'].includes(event.key)||rail.scrollWidth<=rail.clientWidth)return;
 event.preventDefault();
 rail.scrollBy({left:(event.key==='ArrowRight'?1:-1)*Math.round(rail.clientWidth*.7),behavior:'instant'});
});
document.addEventListener('toggle',event=>{
 const details=event.target;
 if(!(details instanceof HTMLDetailsElement)||!details.open)return;
 if(details.hasAttribute('data-historical-tree'))showAscendancyTree(details);
},true);

document.addEventListener('click',event=>{
 const button=event.target.closest?.('#page-classes [data-asc-back-top]');
 if(!button)return;
 const roster=document.getElementById('classes-ascendancy-roster-title');
 if(!roster)return;
 roster.focus({preventScroll:true});
 roster.scrollIntoView({block:'start',behavior:'instant'});
});

function rememberAscendancyEvidenceOrigin(event){
 const link=event.target.closest?.('.asc-roster-classes a[href^="#asc-"], .asc-body .asc-evidence-link:not([data-class-current-tree-link])');
 if(!link||event.defaultPrevented||event.button!==0||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
 const state={...history.state};
 // Firefox can send detail=1 for Enter. A non-pointer click has pointerId -1.
 if((event.detail===0||event.pointerId===-1)&&document.activeElement===link){
  state.ascendancyEvidenceReturn={visit:performance.timeOrigin,from:location.hash,to:link.hash,y:scrollY,panel:link.closest('.asc-body')?.id};
 }else if(!Object.hasOwn(state,'ascendancyEvidenceReturn'))return;
 else delete state.ascendancyEvidenceReturn;
 history.replaceState(state,'',location.href);
}
function restoreAscendancyEvidenceOrigin(event){
 const back=history.state?.ascendancyEvidenceReturn;
 if(!event?.oldURL||back?.visit!==performance.timeOrigin||back.from!==location.hash||back.to!==new URL(event.oldURL).hash)return false;
 routeToGuideView('classes',()=>{
  goPageReady('classes',false);
  const panel=back.panel?document.getElementById(back.panel):null;
  const links=back.panel?panel?.querySelectorAll('.asc-evidence-link'):
   document.querySelectorAll('#classes-ascendancy-roster .asc-roster-classes a[href^="#asc-"]');
  const link=links&&Array.from(links).find(a=>a.hash===back.to);
  if(link){
   if(panel)setAscendancyOpen(panel.closest('.asc-box'),true);
   else link.closest('details').open=true;
  }
  window.scrollTo({top:back.y,behavior:'instant'});
  if(link){
   link.focus({preventScroll:true});
   link.scrollIntoView({block:panel?'center':'nearest',inline:'nearest',behavior:'instant'});
  }
 });
 return true;
}

const VARASHTA_REVEAL_PANELS = [{"name":"Varashta","image":"https://static.wixstatic.com/media/1ccc58_8a0959fe44344e69941720ff726e0f73~mv2.png","width":3759,"height":2040,"stats":[["Varashta's Intuition","100% of Elemental Damage is taken from Mana before Life"],["Instruments of Power","You can equip a Focus while wielding a Staff; 50% reduced bonuses gained from Equipped Focus"],["Baryanic Leylines","Non-Unique Time-Lost Jewels have 40% increased radius"],["The Fourth Teaching","-1 second to base Energy Shield Recharge delay; 40% more Energy Shield Recharge Rate while on Low Energy Shield"],["Sacred Rituals","60% of your current Energy Shield is added to your Armour for determining your Physical Damage Reduction from Armour"]]},{"name":"Ruzhan","image":"https://static.wixstatic.com/media/1ccc58_76a4f9df8532401db06d711eb9c70aa2~mv2.png","width":3984,"height":2040,"stats":[["Barya of Ruzhan","Grants Skill: Ruzhan, the Blazing Sword"],["Ruzhan's Trap","Grants Skill: Ruzhan's Trap"],["Ruzhan's Reckoning","Grants Skill: Ruzhan's Reckoning"],["Ruzhan's Fury","Grants Skill: Ruzhan's Fury"]]},{"name":"Kelari","image":"https://static.wixstatic.com/media/1ccc58_219c1c6c04e142e9a5253a4df89d937f~mv2.png","width":3925,"height":2103,"stats":[["Barya of Kelari","Grants Skill: Kelari, the Tainted Sands"],["Kelari's Deception","Grants Skill: Kelari's Deception"],["Kelari's Judgment","Grants Skill: Kelari's Judgment"],["Kelari's Malediction","Grants Skill: Kelari's Malediction"]]},{"name":"Navira","image":"https://static.wixstatic.com/media/1ccc58_556215990f354294a4cd324381e2f4f6~mv2.png","width":3984,"height":2040,"stats":[["Barya of Navira","Grants Skill: Navira, the Last Mirage"],["Navira's Fracturing","Grants Skill: Navira's Fracturing"],["Navira's Well","Grants Skill: Navira's Well"],["Navira's Oasis","Grants Skill: Navira's Oasis"]]}];
const MAY_ASCENDANCY_SHOWCASES = {
 'Spirit Walker':['https://www.youtube.com/watch?v=86MS6GHBAOg&t=150s','Watch GGG’s May 12 showcase · passives at 2:30 ↗'],
 'Martial Artist':['https://www.youtube.com/watch?v=cOZJcWgntiM&t=131s','Watch GGG’s May 22 showcase · passives at 2:11 ↗']
};
function varashtaRevealMarkup(patchSource){
 const photos=VARASHTA_REVEAL_PANELS.map(p=>{
  const alt=p.name+' December 2025 reveal panel';
  return '<div class="asc-reveal-comparison" data-varashta-panel="'+esc(p.name)+'"><figure class="asc-reveal-figure"><h4>'+esc(p.name)+' · December 2025 reveal</h4><a href="'+esc(p.image)+'" target="_blank" rel="noopener noreferrer"><img loading="lazy" decoding="async" width="'+p.width+'" height="'+p.height+'" src="'+esc(p.image)+'" alt="'+esc(alt)+'"><span>Open full-size '+esc(p.name)+' panel ↗</span></a><figcaption>Artwork: Grinding Gear Games · <a href="https://www.poebuilds.net/post/poe2-disciple-of-varashta-ascendancy" target="_blank" rel="noopener noreferrer">Image source: PoE Builds ↗</a></figcaption></figure><details class="asc-reveal-corrections"><summary>'+esc(p.name)+' · Verified 0.5.5 passives</summary><p>Reveal tooltips are historical. The values below are the 0.5.5 passive effects, not the Djinn skill’s full numbers.</p><dl class="asc-reveal-changes">'+p.stats.map(([label,value])=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd></div>').join('')+'</dl></details></div>';
 }).join('');
 return '<p><a href="https://www.pathofexile.com/forum/view-thread/3885168" target="_blank" rel="noopener noreferrer">GGG’s original Varashta showcase ↗</a> · <a href="'+patchSource+'" target="_blank" rel="noopener noreferrer">Original 0.5.5 data ↗</a></p>'+photos;
}
function historicalRevealMarkup(name){
 const card=ASCENDANCY_ORIGINAL_REVEALS[name],video=MAY_ASCENDANCY_SHOWCASES[name];
 const patchSource='https://github.com/grindinggear/poe2-skilltree-export/commit/bd87e6512c92b868542eddfb1ba4ea8b6dc2da36';
 if(name==='Disciple of Varashta')return varashtaRevealMarkup(patchSource);
 if(!card){
  return '<p class="asc-reveal-note">No original card here. Read the 0.5.5 node stats below.</p>'+(video?'<p><a href="'+esc(video[0])+'" target="_blank" rel="noopener noreferrer">'+esc(video[1])+'</a> · Return of the Ancients, 0.5.0 reveal</p>':'');
 }
 const credit=card.credit
  ? '<a href="'+esc(card.source)+'" target="_blank" rel="noopener noreferrer">Annotations: '+esc(card.credit)+' · Reddit post ↗</a> · Artwork: Grinding Gear Games'+(video?' · <a href="'+esc(video[0])+'" target="_blank" rel="noopener noreferrer">'+esc(video[1])+'</a>':'')
  : '<a href="'+esc(card.source)+'" target="_blank" rel="noopener noreferrer">Grinding Gear Games reveal source ↗</a>';
 const alt=name+(card.credit?' community-annotated historical reference':' original Grinding Gear Games reveal card');
 const image='<figure class="asc-reveal-figure"><h4>'+esc(card.edition)+'</h4><a href="'+esc(card.image)+'" target="_blank" rel="noopener noreferrer"><img loading="lazy" decoding="async" width="'+(card.width||3840)+'" height="'+(card.height||2160)+'" src="'+esc(card.image)+'" alt="'+esc(alt)+'"><span>'+ (card.credit?'Open full-size Reddit image ↗':'Open full-size reveal ↗') +'</span></a><figcaption>'+credit+'</figcaption></figure>';
 const changes=card.changes.length?'<dl class="asc-reveal-changes">'+card.changes.map(([label,reveal,verified])=>'<div><dt>'+esc(label)+'</dt><dd><strong>0.5.5:</strong> '+esc(verified)+'</dd><dd class="asc-reveal-before"><strong>'+ (card.credit?'On the annotated card:':'On the reveal:') +'</strong> '+esc(reveal)+'</dd></div>').join('')+ '</dl>':((card.effects||[]).length?'<dl class="asc-reveal-changes">'+card.effects.map(([label,value])=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd></div>').join('')+'</dl>':'');
 const notes=card.credit?'<details class="asc-reveal-corrections"><summary>Separate 1.0 notes</summary>'+ (card.previewNotes?'<p><strong>1.0 preview only:</strong> '+esc(card.previewNotes)+' <a href="https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/data.json" target="_blank" rel="noopener noreferrer">GGG preview export ↗</a></p>':'') +'<p><strong>Official 1.0 patch notes:</strong> '+esc(card.patchNotes)+' <a href="https://pathofexile2.com/community/post/683/comment/1831#:~:text='+esc(encodeURIComponent(card.patchText))+'" target="_blank" rel="noopener noreferrer">Read patch notes ↗</a></p>'+ (card.patchExtra||[]).map(([label,note,anchor])=>'<p><strong>'+esc(label)+':</strong> '+esc(note)+' <a href="https://pathofexile2.com/community/post/683/comment/1831#:~:text='+esc(encodeURIComponent(anchor))+'" target="_blank" rel="noopener noreferrer">Read patch notes ↗</a></p>').join('') +'</details>':'';
 if(!changes)return '<div class="asc-reveal-comparison">'+image+'</div>';
 const disclosure='<details class="asc-reveal-corrections"><summary>'+ (card.changes.length?'Verified 0.5.5 corrections':'Verified 0.5.5 node effects') + '</summary>'+changes+'<p>'+(card.credit?'For small passives and every node, use Read all 0.5.5 node stats below. ':'')+'<a href="'+patchSource+'" target="_blank" rel="noopener noreferrer">Original 0.5.5 data ↗</a></p></details>';
 return '<div class="asc-reveal-comparison">'+image+(card.credit?'<div>'+disclosure+notes+'</div>':disclosure)+'</div>';
}

const OFFICIAL_PREVIEW_STATS_FILES={"Infernalist":"ascendancy-preview-1.0-Witch1.fc4ea1ca085f4ea599f514eb2c1ad616e714ff29aa6242979f75cc1e37a435fb.json","Blood Mage":"ascendancy-preview-1.0-Witch2.7acd980c0d47d9287fba68e4867a88d422a719b2bf1dc7a1c49ee7bf3eb17fa9.json","Lich":"ascendancy-preview-1.0-Witch3.7aa37c5690ca071c723e9fe8301b04a4811129d180fbc0bb0b659c44c67fc4b5.json","Deadeye":"ascendancy-preview-1.0-Ranger1.7dcdff7d1d977cda13878f4842e6ea5fb06f15505fac1374fb3db858f5ce7af2.json","Pathfinder":"ascendancy-preview-1.0-Ranger3.cbfe1f0dcfaafc3fbf7fc829c3b8ae052aefdb3e7377618306e424cfc6878471.json","Master at Arms":"ascendancy-preview-1.0-Duelist1.32c6f440c4e19e0aa994e4a7023e09dccb48ab8e321310880ada81deeab64a74.json","Knight":"ascendancy-preview-1.0-Duelist2.125355c7392f73e33dc41e9336da0819dbae1f1c64611a9b90d2859c3a6fbd9e.json","Assassin":"ascendancy-preview-1.0-Shadow1.244ad78656a2955f17b6049360388f8e9f9228d82a86532acbfa854b953b5581.json","Infiltrator":"ascendancy-preview-1.0-Shadow2.9a84af0ec033eac63be7fe4989a963381c29b4a1aa2b932a6677689bb5147a74.json","Titan":"ascendancy-preview-1.0-Warrior1.0bfe22ba9a2fe04921ad42fa6a8a7cf8c93037ed790beebbf8227af909e96cf7.json","Warbringer":"ascendancy-preview-1.0-Warrior2.25dfeb717800cd83702925da08030602ff1fba50838b7d3005afbc926efccf0c.json","Smith of Kitava":"ascendancy-preview-1.0-Warrior3.2e4bf0858f7a8f3c0a21036736c77f0c468b315b5937e6579290b264cce50242.json","Stormweaver":"ascendancy-preview-1.0-Sorceress1.96de3aa83b59807757be045e20a78af103c1e924fe771eb901a8133b817a9d88.json","Chronomancer":"ascendancy-preview-1.0-Sorceress2.1cd89b275e3de4272c41826c68645666a683aa8dabc8e2a1c2b01a74c9aece37.json","Disciple of Varashta":"ascendancy-preview-1.0-Sorceress3.4dd4cb5478b6a8d07e5ba16b946cc4e136537c76249ec9ddc18576c7a336ba18.json","Amazon":"ascendancy-preview-1.0-Huntress1.39c926ba3d7518c2a322c3d35337fd1291cbd249c32c285d4aba924729539f74.json","Spirit Walker":"ascendancy-preview-1.0-Huntress2.adde2050735a53b3c4f61f217193e01b60581cb0fc38f9f05b248d4e94f06f48.json","Ritualist":"ascendancy-preview-1.0-Huntress3.cf26965d38a8d669c0c966206df575683eb17baa8b0daea04aecc3a7bbae2f82.json","Tactician":"ascendancy-preview-1.0-Mercenary1.e0a185752ec2f309a996ab45d5b4d935b18e59fe2e5f5ff2ef5d1f6bd094145d.json","Witchhunter":"ascendancy-preview-1.0-Mercenary2.4f71b833418636b65cef55dd9e37238d1b7a5778d62aec85d5e19d2a7f492a5b.json","Gemling Legionnaire":"ascendancy-preview-1.0-Mercenary3.b547d87de5fe14260da587bd80162b4ff771cce34fc1536228d27f865b6af22c.json","Martial Artist":"ascendancy-preview-1.0-Monk1.77a8f203a2209ff940c189772a76d4910ff07e346e61321ed520379b9309f597.json","Invoker":"ascendancy-preview-1.0-Monk2.ccf4ed00f46fb65a0addab56c5e0f5196909edd31fcd095ebebcf868d5046f05.json","Acolyte of Chayula":"ascendancy-preview-1.0-Monk3.d7086ffa79eaf6f3e47d7428c42d9326cdc861f7a88a4fc82b298e43005682cd.json","Oracle":"ascendancy-preview-1.0-Druid1.395df2966729838a2f13604d570c0aee36fcf82d2a3ed4209419e78b551cd9b3.json","Shaman":"ascendancy-preview-1.0-Druid2.5b619f39054098f44e5625ad05ee9b10860b679e7a2cae754bb93e30b2117402.json"};
const OFFICIAL_PREVIEW_OPTIONS={"60287":["AscendancyMercenary3Notable2",[[32952,["+2 to Level of all Skills with a [Strength] requirement"],false],[63259,["+2 to Level of all Skills with a [Dexterity] requirement"],false],[37397,["+2 to Level of all Skills with an [Intelligence] requirement"],false]]],"36189":["AscendancyDuelist2Notable6",[[20710,["Grants Skill: <underline>{Maraketh Standard}"],true],[21650,["Grants Skill: <underline>{Karui Standard}"],true],[44073,["Grants Skill: <underline>{Vaal Standard}"],true],[55212,["Grants Skill: <underline>{Ezomyte Standard}"],true],[4106,["Grants Skill: <underline>{Kalguuran Standard}"],true]]],"18158":["AscendancyWitch1Notable8",[[60556,["Grants Skill: <underline>{Covenant of Beidat}"],true],[14424,["Grants Skill: <underline>{Covenant of Ghorr}"],true],[10155,["Grants Skill: <underline>{Covenant of K'Tash}"],true]]],"57008":["AscendancyDuelist1Style3Choice2Notable3",[[60964,["Prevent 0.5% of Life Loss from [Hit|Hits] per [Rage], up to a maximum of 50%, then lose\nthat much Life over 4 seconds","30% less effects of [Rage]"],false],[14514,["[LifeLeech|Life Leech] can [Overflow|Overflow] maximum Life","80% less amount of [LifeLeech|Life Leeched] while on Full Life"],false],[25284,["[Deflect] [Hit|Hits] you take if you haven't [Deflect|Deflected] [Recently]","[Deflect|Deflecting] grants a Frenzy [Charges|Charge] if you haven't [Deflect|Deflected] [Recently]"],false]]],"42151":["AscendancyShadow2Notable4",[[15108,["Grants Item: <underline>{Maligaro's Perfection}"],true],[42117,["Grants Skill: <underline>{Izaro's Prototype}"],true],[54955,["Grants Skill: <underline>{Cadigan's Masterwork}"],true]]],"42416":["AscendancyRanger1Notable2_Choice",[[59542,["[Projectile|Projectiles] deal 0% more [Hit] damage to targets in the first 3.5 metres of their movement, scaling up with distance travelled to reach 20% after 7 metres"],false],[41875,["[Projectile|Projectiles] deal 20% more [Hit] damage to targets in the first 3.5 metres of their movement, scaling down with distance travelled to reach 0% after 7 metres"],false]]],"57141":["AscendancyRanger3Notable7_Choice",[[38004,["Grants Skill: <underline>{Explosive Concoction}"],true],[18940,["Grants Skill: <underline>{Shattering Concoction}"],true],[56618,["Grants Skill: <underline>{Fulminating Concoction}"],true],[58379,["Grants Skill: <underline>{Acidic Concoction}"],true],[9710,["Grants Skill: <underline>{Bleeding Concoction}"],true]]],"16433":["AscendancyRanger3Notable8_Choice_",[[12795,["Can Allocate Passive Skills from the Sorceress's starting point"],false],[57253,["Can Allocate Passive Skills from the Warrior's starting point"],false]]],"3781":["AscendancyMonk3Notable2",[[63530,["[Chaos] Damage from [Hit|Hits] also [Contributes|Contributes] to [Flammability] and [Ignite] [BuffMagnitude|Magnitudes]"],false],[48096,["[Chaos] Damage from [Hit|Hits] also [Contributes|Contributes] to [Freeze] Buildup"],false],[53592,["[Chaos] Damage from [Hit|Hits] also [Contributes|Contributes] to [Shock] Chance"],false],[42427,["Grants [UnravellingBuff|Unravelling]"],false]]]};
const OFFICIAL_PREVIEW_STATS_FILES_101={"Oracle":"ascendancy-preview-1.0.1-Druid1.d251adb4898a2bb42ae00ec17c8f04b713a0c982915ecd3bab42f7d7b14ebfdb.json","Shaman":"ascendancy-preview-1.0.1-Druid2.f50d2afc30db3ef2d6353410d0e74b976769f0a4a7ed6ba62584e76e5dded703.json","Master at Arms":"ascendancy-preview-1.0.1-Duelist1.8ee62ddcf5e4d210b777d0e6a0affc52b21268f1717ab6ce2d71a6b9fe62ef46.json","Knight":"ascendancy-preview-1.0.1-Duelist2.0609b37c722f55813f725979881b33850a6fc57b1719a52d2af9a76dcc6bbf60.json","Amazon":"ascendancy-preview-1.0.1-Huntress1.742aac6d24313933e91bc1ade34bd20cf01ec9b98271da47930c492ed2da7c96.json","Spirit Walker":"ascendancy-preview-1.0.1-Huntress2.af87572922e2af388efb43a63ae6f75d340ba5900b831b1c04ecc98ff21bf4d9.json","Ritualist":"ascendancy-preview-1.0.1-Huntress3.e5fc3ecd8215e588c8cd0992ba1e554bd1e419701a0509f6513e38a9ae5f4976.json","Tactician":"ascendancy-preview-1.0.1-Mercenary1.d2c2957dcafce7fdb1b6b2ea6040b0d6fefe8de0c5d9cb9967c0ff7138b9f94c.json","Witchhunter":"ascendancy-preview-1.0.1-Mercenary2.17c180f7a5899ca94fdcb5dea7c37968d30ed521c1dc69cd33f3876ddb728250.json","Gemling Legionnaire":"ascendancy-preview-1.0.1-Mercenary3.268ebfb47e8bf6d9f5750e8a2550a43e403c1a5c614c4581f3c8335177d60dd0.json","Martial Artist":"ascendancy-preview-1.0.1-Monk1.bc5297270826921f96d5400d3586436d978ed1378f96ade31d6895b8bcfcd456.json","Invoker":"ascendancy-preview-1.0.1-Monk2.19b2eeeb5fff4d2dc92ede20f975c32e4236eecabbe5951136255e9ea0976c54.json","Acolyte of Chayula":"ascendancy-preview-1.0.1-Monk3.c1d0d4cbc93397d52a7549f31493fb17c5b7f49c307d264039ac20cd3ec32b08.json","Deadeye":"ascendancy-preview-1.0.1-Ranger1.47aeb6a4c7ccdb472b46e1fc804dd55781379a57a0f74292c198f733e8a29588.json","Pathfinder":"ascendancy-preview-1.0.1-Ranger3.cd9d3c0c25b99507156ca7ce7d8468832a0cdd9ae66b2cc1911d818f084db282.json","Assassin":"ascendancy-preview-1.0.1-Shadow1.844afa4fe440a7a53a57445f8de5a717843d4523c79695e689a7ffdfa6be8aac.json","Infiltrator":"ascendancy-preview-1.0.1-Shadow2.762336ee4045bc0866919551fa8b62281f82cf8cc03c7cd69dc5f445e5cae36b.json","Stormweaver":"ascendancy-preview-1.0.1-Sorceress1.6600ab6cf350a7bb0f66dc33204272d01f9075a755a03f3b4b49fde9cf756812.json","Chronomancer":"ascendancy-preview-1.0.1-Sorceress2.194c15c8f9d5111f9309bf17e45e74bc38c0ff6f264fcbe69038bab0ac27e1fd.json","Disciple of Varashta":"ascendancy-preview-1.0.1-Sorceress3.ea73ef0b9c1c84e301ce563457a2a1665d6584eaaaca5a30852aee60e657a1f6.json","Titan":"ascendancy-preview-1.0.1-Warrior1.aa05f828dbcf82aa24701a3159de5b6b3072cf8ff1ac437958c339128837e7da.json","Warbringer":"ascendancy-preview-1.0.1-Warrior2.aa4c33c7973b06af4bbd9ef52fb991b2e7ef10720f305220f4ca31cf4b3d170a.json","Smith of Kitava":"ascendancy-preview-1.0.1-Warrior3.ba82692a9cdefad30eb455b4b8c05407a12d4587052dc2513e17804e0fbb05b5.json","Infernalist":"ascendancy-preview-1.0.1-Witch1.508da03bb783433eec967c9b78824699941f9d28c68a5bc67fecaeceb4494949.json","Blood Mage":"ascendancy-preview-1.0.1-Witch2.43f058813042ae8c264e56148dea2ff763873aef64989b745aebe378fdba7298.json","Lich":"ascendancy-preview-1.0.1-Witch3.31ea56f52e6aa0f1a7167de73662159c9e3f7e8d9d8af7906104b89e537ae731.json"};
const OFFICIAL_PREVIEW_OPTIONS_101={"60287":["AscendancyMercenary3Notable2",[[32952,["+2 to Level of all Skills with a [Strength] requirement"],false],[63259,["+2 to Level of all Skills with a [Dexterity] requirement"],false],[37397,["+2 to Level of all Skills with an [Intelligence] requirement"],false]]],"36189":["AscendancyDuelist2Notable6",[[20710,["Grants Skill: <underline>{Maraketh Standard}"],true],[21650,["Grants Skill: <underline>{Karui Standard}"],true],[44073,["Grants Skill: <underline>{Vaal Standard}"],true],[55212,["Grants Skill: <underline>{Ezomyte Standard}"],true],[4106,["Grants Skill: <underline>{Kalguuran Standard}"],true]]],"18158":["AscendancyWitch1Notable8",[[60556,["Grants Skill: <underline>{Covenant of Beidat}"],true],[14424,["Grants Skill: <underline>{Covenant of Ghorr}"],true],[10155,["Grants Skill: <underline>{Covenant of K'Tash}"],true]]],"57008":["AscendancyDuelist1Style3Choice2Notable3",[[60964,["Prevent 0.5% of Life Loss from [Hit|Hits] per [Rage], up to a maximum of 50%, then lose\nthat much Life over 4 seconds","30% less effects of [Rage]"],false],[14514,["[LifeLeech|Life Leech] can [Overflow|Overflow] maximum Life","80% less amount of [LifeLeech|Life Leeched] while on Full Life"],false],[25284,["[Deflect] [Hit|Hits] you take if you haven't [Deflect|Deflected] [Recently]","[Deflect|Deflecting] grants a Frenzy [Charges|Charge] if you haven't [Deflect|Deflected] [Recently]"],false]]],"42151":["AscendancyShadow2Notable4",[[15108,["Grants Item: <underline>{Maligaro's Perfection}"],true],[42117,["Grants Skill: <underline>{Izaro's Prototype}"],true],[54955,["Grants Skill: <underline>{Cadigan's Masterwork}"],true]]],"42416":["AscendancyRanger1Notable2_Choice",[[59542,["[Projectile|Projectiles] deal 0% more [Hit] damage to targets in the first 3.5 metres of their movement, scaling up with distance travelled to reach 20% after 7 metres"],false],[41875,["[Projectile|Projectiles] deal 20% more [Hit] damage to targets in the first 3.5 metres of their movement, scaling down with distance travelled to reach 0% after 7 metres"],false]]],"57141":["AscendancyRanger3Notable7_Choice",[[38004,["Grants Skill: <underline>{Explosive Concoction}"],true],[18940,["Grants Skill: <underline>{Shattering Concoction}"],true],[56618,["Grants Skill: <underline>{Fulminating Concoction}"],true],[58379,["Grants Skill: <underline>{Acidic Concoction}"],true],[9710,["Grants Skill: <underline>{Bleeding Concoction}"],true]]],"16433":["AscendancyRanger3Notable8_Choice_",[[12795,["Can Allocate Passive Skills from the Sorceress's starting point","Grants 4 Passive Skill Points"],false],[57253,["Can Allocate Passive Skills from the Warrior's starting point","Grants 4 Passive Skill Points"],false]]],"3781":["AscendancyMonk3Notable2",[[63530,["[Chaos] Damage from [Hit|Hits] also [Contributes|Contributes] to [Flammability] and [Ignite] [BuffMagnitude|Magnitudes]"],false],[48096,["[Chaos] Damage from [Hit|Hits] also [Contributes|Contributes] to [Freeze] Buildup"],false],[53592,["[Chaos] Damage from [Hit|Hits] also [Contributes|Contributes] to [Shock] Chance"],false],[42427,["Grants [UnravellingBuff|Unravelling]"],false]]]};
function appendStonefistBaseNote(parent,make){
 const note=make('p');note.dataset.stonefistBaseStats='';
 const detail=make('a','Fists of Stone item data ↗');detail.href='https://poe2db.tw/Fists_of_Stone';detail.target='_blank';detail.rel='noopener noreferrer';
 const check=make('a','1.0 item data ↗');check.href='https://pathofmuffins.com/items/fists-of-stone';check.target='_blank';check.rel='noopener noreferrer';
 note.append(make('strong','Current 1.0 item data, separate from the tree preview: '),
  'While equipped through Way of the Stonefist, the Fists of Stone base has +3 Evasion Rating and +1 maximum Energy Shield per 2 player levels. These are the stats of the transformed gloves. ',detail,' · ',check);
 parent.append(note);
}
function appendOfficialPreviewOptions(parent,nodeId,make,clean,records=OFFICIAL_PREVIEW_OPTIONS,version="1.0 preview"){
 const options=records[nodeId]?.[1];if(!options)return false;
 const box=make('details');box.dataset.previewOptionCount=options.length;
 box.append(make('summary','View '+options.length+' choices · GGG '+version));
 const list=make('ol');
 for(const [id,lines,grant] of options){
  const item=make('li');item.dataset.previewOptionId=id;const effects=make('ul');
  for(const line of lines)effects.append(make('li',clean(line).replace(/\s+/g,' ')));
  item.append(effects);
  if(String(nodeId)==='42151'&&id===15108&&grant){
   const note=make('p');note.dataset.maligaroPerfectionItem='';
   const source=(label,href)=>{const a=make('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;};
   note.append(make('strong','Current 1.0 item data, separate from the tree preview: '),
    'This class-granted Transcendent Arm lets you extract up to one additional Impale on hit. ',
    source('Named item data ↗','https://poe2db.tw/us/Maligaros_Perfection'),' · ',
    source('Second 1.0 item source ↗','https://proexile.com/database/items/transcendent-arm/maligaros-perfection'));
   item.append(note);
  }else if(grant)item.append(make('p','Full item or skill details are not shown in this preview.'));
  list.append(item);
 }
 box.append(list);parent.append(box);return true;
}
function addOfficialPreviewStats(current=false) {
 const files=current?OFFICIAL_PREVIEW_STATS_FILES_101:OFFICIAL_PREVIEW_STATS_FILES,options=current?OFFICIAL_PREVIEW_OPTIONS_101:OFFICIAL_PREVIEW_OPTIONS;
 const source='https://github.com/grindinggear/poe2-skilltree-export/blob/'+(current?'1a72b08b75823aae3110523a81f164a99511e7e7':'73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18')+'/data.json';
 const make=(tag,value)=>{const el=document.createElement(tag);if(value)el.textContent=value;return el;};
 const display=line=>line.replace(/\[([^\]|]+)(?:\|([^\]]+))?\]/g,(_,id,alias)=>alias||id).replace(/<(underline)>\{([^{}]+)\}(?:<\/\1>)?/g,(_,tag,value)=>value);
 document.querySelectorAll('#ascendancy-preview-list > section,#historical-ascendancy-list > article').forEach(card=>{
   const name=card.dataset.previewTree||card.querySelector('h3')?.textContent.split(' · ')[0];
   if(!Object.hasOwn(files,name))return;
   const file=files[name];
   const details=make('details');details.className='asc-tree-view '+(current?'asc-preview-stats-current':'asc-preview-stats');
   const summary=make('summary',current?'Official 1.0.1 node stats':'Official 1.0 preview node stats');details.append(summary);
   const body=make('div');body.className='asc-tree-content';details.append(body);
   const report=make('p');report.setAttribute('role','status');body.append(report);
   body.append(make('p',current?'GGG’s official 1.0.1 tree export. These are Ascendancy nodes, not gem or gear stats.':'GGG’s 1.0 passive tree preview, not final launch data. These are Ascendancy node stats, not gem or gear stats. The linked export has the granted-skill details that aren’t shown here.'));
   const link=make('a',current?'GGG’s 1.0.1 tree export':'GGG’s 1.0 preview export');link.href=source;const cite=make('p');cite.append(link);body.append(cite);
   if(!current&&card.closest('#ascendancy-preview-list')){
     if(name==='Master at Arms'){
       const p=make('p','GGG fixed a game crash tied to Conduit of the Stormy Seas. ');p.dataset.hotfix100b='';
       const a=make('a','1.0.0b Hotfix ↗');a.href=HOTFIX_100B_SOURCE;a.target='_blank';a.rel='noopener noreferrer';
       p.append(a);body.append(p);
     }
     const update=name==='Master at Arms'?'GGG fixed a bug that blocked refunding Manifold Master.':name==='Titan'?'Hulking Form no longer increases campaign character bonuses.':null;
     if(update){
       const p=make('p',update+' ');p.dataset.ascendancyLaunchFix='';
       const a=make('a','1.0.0 Hotfix 4 ↗');a.href='https://pathofexile2.com/community/post/2895';a.target='_blank';a.rel='noopener noreferrer';
       p.append(a);body.append(p);
     }
   }
   let started=false;
   const load=async()=>{
     if(started)return;started=true;report.replaceChildren('Loading preview node stats…');
     try {
       const response=await fetch('./data/'+file);if(!response.ok)throw new Error('Preview data unavailable');
       const bytes=await response.arrayBuffer();
       const expected=file.match(/\.([a-f0-9]{64})\.json$/)?.[1];
       const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
       if(!expected||actual!==expected)throw new Error('Preview data fingerprint mismatch');
       const entry=JSON.parse(new TextDecoder().decode(bytes));if(entry.name!==name||!Array.isArray(entry.nodes))throw new Error('Preview identity mismatch');
       const stats=make('div');
       for(const [title,notable] of [['Notable nodes',true],['Minor nodes',false]]) {
         const choicesFor=n=>Object.keys(options).find(key=>options[key][0]===n.id);
         const nodes=entry.nodes.filter(n=>!n.start&&Boolean(n.notable)===notable&&(n.stats?.length||choicesFor(n)));
         if(!nodes.length)continue;
         stats.append(make('h4',title));const list=make('dl');
         for(const n of nodes){
           const term=make('dt',n.name);term.dataset.previewNodeId=n.id;
           const desc=make('dd'),lines=make('ul');for(const line of n.stats)lines.append(make('li',display(line)));
           if(n.stats.length)desc.append(lines);
           appendOfficialPreviewOptions(desc,choicesFor(n),make,display,options,current?'1.0.1 export':'1.0 preview');
           if(entry.id==='Monk1'&&n.id==='AscendancyMonk1Notable8'&&n.name==='Way of the Stonefist')appendStonefistBaseNote(desc,make);
           list.append(term,desc);
         }
         stats.append(list);
       }
       const missing=[...new Set(entry.nodes.filter(n=>n.missingText&&!n.start&&!Object.values(options).some(row=>row[0]===n.id)).map(n=>n.name))];
       if(missing.length)stats.append(make('p','Exact stat text not supplied for: '+missing.join(', ')+'.'));
       if(entry.id==='Witch3')stats.append(make('h4','Abyssal Lich variant'),make('p','The data shows overrides for this Lich variant, not a separate standard tree. These stats are for Lich.'));
       body.append(stats);report.textContent='Preview node stats loaded.';
     } catch {
       started=false;report.textContent='Preview node stats couldn’t load.';const retry=make('button','Retry');retry.type='button';retry.className='btn';retry.addEventListener('click',()=>{summary.focus();load();});report.append(' ',retry);
     }
   };
   details.addEventListener('toggle',()=>{if(details.open)load();});
   const back=card.querySelector('[data-asc-back-top]');
   if(back)back.before(details);else card.append(details);
 });
}

function renderAscendancyRoster(){
  const root=document.getElementById('classes-ascendancy-roster');
  if(!root||root.dataset.ready)return;
  let count=0;
  const groups=DATA.classes.filter(cls=>cls.id!=='cls-unreleased'&&cls.status!=='ROADMAP').map(cls=>{
    const rows=cls.ascendancies.filter(asc=>!asc.name.includes('TBD')).map(asc=>{
      count++;
      const preview=Object.hasOwn(ASCENDANCY_PREVIEWS,asc.name);
      const target=preview?ascPreviewId(asc.name):'asc-history-'+cls.id+'-'+encodeURIComponent(asc.name);
      const annotated=Boolean(ASCENDANCY_ORIGINAL_REVEALS[asc.name]?.credit);
      const historical=preview?'':' · <a href="#'+ascHistoricalId(asc.name)+'" aria-label="'+esc(asc.name)+': '+(annotated?'annotated card':'original reveal')+' and 0.5.5 stats">'+(annotated?'Card':'Reveal')+' &amp; 0.5.5</a>';
      return '<li><strong>'+esc(asc.name)+'</strong> · '+(preview?'<a href="#'+esc(ascendancyHistoryPanelId(cls.id,asc.name))+'" aria-label="'+esc(asc.name)+': patch changes">Changes</a> · ':'')+'<a href="#'+esc(target)+'" aria-label="'+esc(asc.name)+': '+(preview?'official 1.0 preview':'patch changes')+'">'+(preview?'1.0 preview':'Changes')+'</a>'+historical+'</li>';
    }).join('');
    return rows?`<details name="ascendancy-roster-class"><summary>${esc(cls.name)}</summary><ul>${rows}</ul></details>`:'';
  }).join('');
  if(!count)return;
  root.innerHTML=`<h3 id="classes-ascendancy-roster-title" tabindex="-1">All ${count} announced Ascendancies</h3><p>Choose a class for changes, artwork and current 1.0.1 stats. <a href="#home-playstyle-paths">Skip to the playstyle picker</a> · <a href="#historical-ascendancy-trees">Historical cards &amp; 0.5.5 stats</a>.</p><div class="asc-roster-classes">${groups}</div>`;
  const backToTop='<button type="button" class="btn asc-back-top" data-asc-back-top>↑ Back to top</button>';
  const previewList=document.getElementById('ascendancy-preview-list');
  previewList.innerHTML=Object.keys(ASCENDANCY_PREVIEWS).map(name=>'<section class="asc-preview-group" id="'+ascPreviewId(name)+'" data-preview-tree="'+esc(name)+'" aria-labelledby="'+ascPreviewId(name)+'-title"><h3 id="'+ascPreviewId(name)+'-title" tabindex="-1">'+esc(name)+' · Official 1.0 preview</h3><div class="asc-art"></div>'+backToTop+'</section>').join('');
  previewList.querySelectorAll('[data-preview-tree]').forEach(renderOfficialAscendancyPreview);
  const historicalList=document.getElementById('historical-ascendancy-list');
  historicalList.innerHTML=DATA.classes.filter(cls=>cls.id!=='cls-unreleased'&&cls.status!=='ROADMAP').flatMap(cls=>{
    return cls.ascendancies.filter(asc=>!asc.name.includes('TBD')&&!Object.hasOwn(ASCENDANCY_PREVIEWS,asc.name)).map(asc=>
     '<article class="historical-ascendancy-card" id="'+ascHistoricalId(asc.name)+'"><h3 tabindex="-1">'+esc(asc.name)+' · 0.5.5 historical</h3><p class="historical-ascendancy-base">'+esc(cls.name)+'</p>'+historicalRevealMarkup(asc.name)+'<details class="asc-tree-view" data-historical-tree="'+esc(asc.name)+'"><summary>Read all 0.5.5 node stats</summary><div class="asc-tree-content" aria-live="polite"></div></details>'+backToTop+'</article>');
  }).join('');
  addOfficialPreviewStats(true);
  addOfficialPreviewStats();
  root.closest('#page-classes').addEventListener('click',rememberAscendancyEvidenceOrigin);
  root.dataset.ready='true';
}

// Render Classes — Every Ascendancy box & Core Mechanics strip starts ROLLED UP
const PASSIVE_EXPORT_FILE='passive-tree-1.0.0.3e11016c0c906fecfab3b3583c3b078e204a838d14eb5bb9f8f89d23e1fcf219.json';
const PASSIVE_ICON_ATLASES=[["./assets/passive-icons-normal.776d36e936e8b4fc2583b6a35376d24aeed3abc2dcc8b2c0dd7321b1d00d0e06.webp",[1176,1606]],["./assets/passive-icons-muted.956193a05ea890aa977395abd1fbb1d34c7300eed8757e21e28fbbd045ba69f0.webp",[1176,1606]]];
const PASSIVE_EXPORT_FILE_101="passive-tree-1.0.1.376c73fa227bc23bc3a333273009a4fb5fec5ecedab4df04c6dca6170d7704a0.json";
function initPassiveExportViewer(current=false){
 const file=current?PASSIVE_EXPORT_FILE_101:PASSIVE_EXPORT_FILE,commit=current?"1a72b08b75823aae3110523a81f164a99511e7e7":"73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18",rawCount=current?5630:5593;
 const options=current?OFFICIAL_PREVIEW_OPTIONS_101:OFFICIAL_PREVIEW_OPTIONS,prefix=current?"#passive-node-101=":"#passive-node=";
 const panel=document.getElementById(current?'passive-export-viewer-101':'passive-export-viewer');
 if(!panel||panel.dataset.ready)return;
 panel.dataset.ready='true';
 const by=key=>panel.querySelector('[data-export-'+key+']');
 const status=by('status'),retry=by('retry'),controls=by('controls'),query=by('query'),category=by('category'),out=by('results'),detail=by('detail'),count=by('count'),prev=by('prev'),next=by('next');
 const add=(tag,txt)=>{const e=document.createElement(tag);if(txt)e.textContent=txt;return e;};
 const display=line=>line.replace(/\[([^\]|]+)(?:\|([^\]]+))?\]/g,(_,id,alias)=>alias||id).replace(/<(underline)>\{([^{}]+)\}(?:<\/\1>)?/g,(_,tag,value)=>value);
 const normalized=t=>t.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'');
 const labels={standard:'Passive tree',ascendancy:'Ascendancy',special:'Special passive'};
 const ascClasses=new Map(DATA.classes.flatMap(cls=>(cls.ascendancies||[]).map(asc=>[asc.name,cls.name])));
 const publishedAsc=asc=>ascClasses.has(asc)?asc:'';
 const context=(cat,asc)=>publishedAsc(asc)?[ascClasses.get(asc),asc].join(' · '):labels[cat];
 const showable=([name,stats,cat,asc])=>!!name&&stats.length>0&&(cat!=='ascendancy'||!!publishedAsc(asc));
 const info=([,stats,cat,asc])=>[context(cat,asc),stats[0]&&display(stats[0])].filter(Boolean);
 const mutedArtwork=by('muted-art');
 const layout=detail.parentElement,phone=window.matchMedia('(max-width:760px)');
 function placeDetail(){
  const choice=[...out.querySelectorAll('[data-export-choice]')].find(node=>node.dataset.exportChoice===selected);
  const destination=phone.matches&&choice?choice.parentElement:layout;
  if(detail.parentElement!==destination)destination.append(detail);
 }
 phone.addEventListener('change',()=>placeDetail());
 mutedArtwork.addEventListener('change',()=>{
  out.querySelectorAll('[data-export-icon]').forEach(node=>paint(node,node.dataset.exportIcon,true));
  detail.querySelectorAll('[data-export-icon]').forEach(node=>paint(node,node.dataset.exportIcon,false));
 });
 const pageSize=10;
 let started=false,hadError=false,data,searchIndex,structuralNames,offset=0,selected=null,pendingID=null;
 function paint(pict,id,compact){
  const index=mutedArtwork.checked?1:0;
  const [url,[atlasWidth,atlasHeight]]=PASSIVE_ICON_ATLASES[index];
  const [x,y,width,height]=data.icons[id][index];
  const scale=compact?Math.min(1,28/Math.max(width,height)):1;
  pict.style.backgroundImage='url("'+url+'")';
  pict.style.backgroundSize=atlasWidth*scale+'px '+atlasHeight*scale+'px';
  pict.style.backgroundPosition=-x*scale+'px '+-y*scale+'px';
  pict.style.width=width*scale+'px';pict.style.height=height*scale+'px';
 }
 function icon(id,compact){
  if(!data.icons?.[id])return null;
  const pict=add('span');pict.className='export-tree-icon';pict.dataset.exportIcon=id;pict.setAttribute('aria-hidden','true');paint(pict,id,compact);return pict;
 }
 function button(label,handler){
  const b=add('button',label);b.className='btn';b.type='button';b.addEventListener('click',handler);return b;
 }
 function show(id){
  if(!Object.hasOwn(data.rows,id)){
   selected=null;detail.hidden=true;detail.replaceChildren();out.querySelectorAll('[aria-current]').forEach(el=>el.removeAttribute('aria-current'));
   status.textContent=current?'This record is not in the 1.0.1 tree.':'This record is not in the archived 1.0 preview.';
   status.tabIndex=-1;status.focus({preventScroll:true});status.scrollIntoView({block:'nearest',behavior:'instant'});return;
  }
  status.textContent='';
  selected=id;
  out.querySelectorAll('[data-export-choice]').forEach(node=>{if(node.dataset.exportChoice===selected)node.setAttribute('aria-current','true');else node.removeAttribute('aria-current');});
  detail.hidden=false;placeDetail();
  const [name,stats,cat,asc,neighbors]=data.rows[id];
  const heading=add('div');heading.className='export-tree-icon-wrap';
  const title=add('h3',name||'Tree connector');title.tabIndex=-1;
  const pict=icon(id,false);if(pict)heading.append(pict);heading.append(title);
  detail.replaceChildren(heading,add('p',context(cat,asc)));
  if(stats.length){
   const list=add('ul');for(const line of stats)list.append(add('li',display(line)));detail.append(list);
  }else if(!Object.hasOwn(options,id))detail.append(add('p','No standalone stat text in this index.'));
  appendOfficialPreviewOptions(detail,id,add,display,options,current?'1.0.1 export':'1.0 preview');
  if(current&&['16433','12795','57253'].includes(id))detail.append(add('p','These special starting-point choices are shown from the export. The planner does not allocate them automatically.'));
  if(id==='39595'&&asc==='Martial Artist'&&name==='Way of the Stonefist')appendStonefistBaseNote(detail,add);
  const connected=neighbors.filter(key=>Object.hasOwn(data.rows,key));
  const named=connected.filter(key=>showable(data.rows[key]));
  if(named.length){
   detail.append(add('h4','Connected passives in the preview'));
   const list=add('ul');for(const key of named){const row=add('li');row.append(button(data.rows[key][0],()=>show(key)));list.append(row);}
   detail.append(list,add('p','These connections don’t show what your character can allocate.'));
  }
  const technical=add('details');technical.append(add('summary','Technical details'),add('p','Export node '+id+(asc&&!publishedAsc(asc)?' · Export class key '+asc:'')));
  const link=add('a',current?'Link to this 1.0.1 passive':'Link to this preview record');link.href=prefix+encodeURIComponent(id);technical.append(link);
  for(const key of connected.filter(key=>!named.includes(key)))technical.append(button('Export connection '+key,()=>show(key)));
  detail.append(technical);
  title.focus({preventScroll:true});
  if(currentPage==='classes'&&homeExactSearchMedia.matches&&location.hash===prefix+encodeURIComponent(id)){
   // On a phone, leave room to read the stats, not just the linked point's title.
   window.scrollBy({top:title.getBoundingClientRect().top-globalSearchViewportTop()-12,behavior:'instant'});
  }else{
   const rect=title.getBoundingClientRect(),top=globalSearchViewportTop()+8;
   const bottom=(window.visualViewport?.height||window.innerHeight)-8;
   if(rect.top<top)window.scrollBy({top:rect.top-top,behavior:'instant'});
   else if(rect.bottom>bottom)window.scrollBy({top:rect.bottom-bottom,behavior:'instant'});
  }
 }
 function list(){
  if(!searchIndex)return;
  const term=normalized(query.value.trim()),words=term.split(/\s+/).filter(Boolean);
  const exact=term.replace(/^#/,''),exactRow=Object.hasOwn(data.rows,exact)?data.rows[exact]:null;
  let hits=exactRow?[{id:exact,name:exactRow[0]}]:searchIndex.filter(n=>(category.value==='all'||category.value===n.cat)&&words.every(word=>n.search.includes(word)));
  if(term&&!exactRow){
   const hiddenExact=structuralNames.get(term)||[];
   hits=[...hits,...hiddenExact.filter(n=>category.value==='all'||category.value===n.cat)];
  }
  if(!term){
   // On the first browse page, avoid repeating identical names while keeping
   // every distinct graph record in the following results and exact search.
   const first=[],rest=[],names=new Set();
   for(const hit of hits){
    if(first.length===pageSize||names.has(hit.normal)){rest.push(hit);continue;}
    first.push(hit);names.add(hit.normal);
   }
   hits=[...first,...rest];
  }
  if(term&&!exactRow)hits=hits.sort((a,b)=>Number(b.normal===term)-Number(a.normal===term)||Number(b.normal.startsWith(term))-Number(a.normal.startsWith(term)));
  offset=Math.min(offset,Math.max(0,Math.floor((hits.length-1)/pageSize)*pageSize));
  count.textContent=hits.length?(offset+1)+'–'+Math.min(offset+pageSize,hits.length)+' of '+hits.length+' '+(exactRow?'matching export record.':'matching passives.'):'No matching passives. Try another name, effect or category.';
  layout.append(detail);
  out.replaceChildren(...hits.slice(offset,offset+pageSize).map(({id,name})=>{
   const li=add('li'),card=button('',()=>show(id));card.dataset.exportChoice=id;
   if(id===selected)card.setAttribute('aria-current','true');
   const [label,stat]=info(data.rows[id]),stack=add('span');
   const title=add('strong',name||'Tree connector'),meta=add('small',label);
   stack.append(title,meta);if(stat)stack.append(add('span',stat));const pict=icon(id,true);if(pict)card.append(pict);card.append(stack);
   li.append(card);return li;
  }));
  placeDetail();
  prev.disabled=offset===0;next.disabled=offset+pageSize>=hits.length;
 }
 async function load(){
  if(started)return;started=true;retry.hidden=true;status.textContent=current?'Loading the 1.0.1 passive tree…':'Loading passive-tree preview…';
  try{
   const res=await fetch('./data/'+file,{cache:hadError?'reload':'default'});
   if(!res.ok)throw Error('Tree unavailable');
   const bytes=await res.arrayBuffer();
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
   if(!file.endsWith('.'+hash+'.json'))throw Error('Tree digest mismatch');
   data=JSON.parse(new TextDecoder().decode(bytes));
   if(data.commit!==commit||data.rawCount!==rawCount||Object.keys(data.rows).length!==rawCount)throw Error('Tree identity mismatch');
   searchIndex=Object.entries(data.rows).filter(([,row])=>showable(row)).map(([id,[name,stats,cat,asc]])=>({id,name,cat,normal:normalized(name),search:normalized([name,context(cat,asc),...stats.map(display)].join(' '))})).sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
   structuralNames=new Map();
   for(const [id,row] of Object.entries(data.rows)){
    const [name,,cat]=row;if(!name||showable(row))continue;
    const normal=normalized(name);
    if(!structuralNames.has(normal))structuralNames.set(normal,[]);
    structuralNames.get(normal).push({id,name,cat,normal});
   }
   controls.hidden=false;status.textContent='';list();
   if(pendingID){const pending=pendingID;pendingID=null;if(currentPage==='classes'&&panel.open&&location.hash===pending.hash)show(pending.id);}
  }catch{
   started=false;hadError=true;status.textContent=current?'Couldn’t load the 1.0.1 passive tree.':'The passive-tree preview couldn’t load.';retry.hidden=false;
  }
 }
 const refine=()=>{status.textContent='';offset=0;selected=null;detail.hidden=true;detail.replaceChildren();list();};
 query.addEventListener('input',refine);category.addEventListener('change',refine);
 panel.openPreviewRecord=id=>{document.getElementById(current?'passive-export-viewer':'passive-export-viewer-101').open=false;panel.open=true;if(data)show(id);else{pendingID={id,hash:prefix+encodeURIComponent(id)};load();}};
 // A manual version switch owns the view even while the other export is loading.
 panel.querySelector(':scope > summary').addEventListener('click',event=>{
  if(event.isTrusted&&!event.defaultPrevented&&!panel.open)document.getElementById(current?'passive-export-viewer':'passive-export-viewer-101').open=false;
 });
 function changeResultPage(delta,event){
  offset+=delta;list();
  const choices=[...out.querySelectorAll('[data-export-choice]')];
  // The currently displayed record must belong to the new result page.
  if(selected&&!choices.some(choice=>choice.dataset.exportChoice===selected)){
   selected=null;detail.hidden=true;detail.replaceChildren();
  }
  if(!event.isTrusted)return;
  const first=choices[0];
  if(!first)return;
  first.focus({preventScroll:true});
  const rect=first.getBoundingClientRect(),start=Math.min(rect.top,count.getBoundingClientRect().top);
  const top=globalSearchViewportTop()+8,bottom=(window.visualViewport?.height||window.innerHeight)-8;
  if(start<top)window.scrollBy({top:start-top,behavior:'instant'});
  else if(rect.bottom>bottom)window.scrollBy({top:rect.bottom-bottom,behavior:'instant'});
 }
 prev.addEventListener('click',event=>changeResultPage(-pageSize,event));
 next.addEventListener('click',event=>changeResultPage(pageSize,event));
 retry.addEventListener('click',()=>{panel.querySelector('summary').focus();load();});
 panel.addEventListener('toggle',()=>{if(panel.open)load();});
}
function renderClasses() {
  initPassiveExportViewer(true);
  initPassiveExportViewer();
  renderAscendancyRoster();
  document.querySelectorAll('#classFilterChips button').forEach(button=>{
    const active=button.dataset.cfilter===classFilter;
    button.classList.toggle('active',active);
    button.setAttribute('aria-pressed',String(active));
  });
  const container = document.getElementById('class-grid-container');
  const q=normalizeLedgerSearch(document.getElementById('classSearch')?.value || '');
  const tokens=ledgerWords(q);

  const matching = DATA.classes.filter(cls => {
    if (q) {
      const blob=normalizeLedgerSearch(cls.name + ' ' + cls.weapons + ' ' + cls.overview + ' ' + JSON.stringify(cls.casual||{}) + ' ' + cls.core_mechanics + ' ' + cls.ascendancies.map(a=>a.name+' '+a.timeline.map(t=>t[2]).join(' ')).join(' '));
      const words=ledgerWords(blob);
      if(!tokens.every(t=>searchTokenMatches(words,blob,t)))return false;
    }
    return true;
  });

  const filtered=classFilter==='ALL'?matching:matching.filter(cls=>cls.status===classFilter);
  const count=document.getElementById('classResultCount');
  const shown=`Showing ${filtered.length} / ${DATA.classes.length} class groups`;
  if(count.textContent!==shown)count.textContent=shown;
  if(!filtered.length){
    const canClearFilter=classFilter!=='ALL'&&matching.length>0;
    const empty=document.createElement('section'),note=document.createElement('p');
    empty.className='class-search-empty';
    note.textContent=canClearFilter?'Your search matches classes outside this filter. Choose All classes to see them.':'No classes match your search.';
    empty.append(note);
    if(canClearFilter||(q&&!matching.length)){
      const clear=document.createElement('button');clear.type='button';clear.className='btn';
      clear.textContent=canClearFilter?'Clear class filter':'Clear search';
      clear.addEventListener('click',event=>{
        const input=document.getElementById('classSearch');
        if(canClearFilter)setClassFilter('ALL');
        else{input.value='';renderClasses();}
        if(event.isTrusted&&(event.detail===0||event.pointerId===-1)){
          input.focus({preventScroll:true});
          const box=input.getBoundingClientRect(),edge=globalSearchViewportTop()+8;
          const bottom=(window.visualViewport?.height||innerHeight)-8;
          const dy=box.top<edge?box.top-edge:box.bottom>bottom?box.bottom-bottom:0;
          if(Math.abs(dy)>1)window.scrollBy({top:dy,behavior:'instant'});
        }
      });
      empty.append(clear);
    }
    container.replaceChildren(empty);
    return;
  }

  container.innerHTML = filtered.map(cls => {
    const ascHtml = cls.ascendancies.map(asc => {
      const panelId=ascendancyHistoryPanelId(cls.id,asc.name);
      const abyssalMatch=cls.id==='cls-witch'&&asc.name==='Lich'&&
        tokens.some(t=>t.length>=3&&'abyssal'.startsWith(t))&&
        tokens.every(t=>t.length>=2&&('abyssal'.startsWith(t)||'lich'.startsWith(t)));
      const steps = asc.timeline.map(st => `
        <div class="asc-step">
          <span class="p-tag">[${esc(st[0])}]</span>
          <span class="badge b-${esc(st[1])}" style="margin-right:5px;">${esc(st[1])}</span>
          <span>${linkedNames(st[2])}${currentClassTimelineSources(cls,asc,st)}</span>
        </div>
      `).join('');
      return `
        <div class="asc-box">
          <button type="button" class="asc-head" aria-label="History for ${esc(asc.name)}" aria-expanded="false" aria-controls="${esc(panelId)}"${abyssalMatch?' aria-describedby="class-abyssal-lich-match"':''} onclick="setAscendancyOpen(this.parentElement)">
            <span>
              <strong>${esc(asc.name)}</strong>
              ${abyssalMatch?'<span id="class-abyssal-lich-match" class="source-tag">Matches Abyssal Lich, a Lich variant</span>':''}
              <span style="font-size:11px; color:var(--text-muted); margin-left:6px;">Since ${esc(asc.introduced)}</span>
            </span>
            <span style="display:flex; align-items:center; gap:6px;">
              <span class="badge b-${esc(asc.verdict)}">${esc(asc.verdict)}</span>
              <span class="asc-cue">Patch history ▾</span>
            </span>
          </button>
          <div class="asc-body" id="${esc(panelId)}">
            ${ascendancyTreeMarkup(cls,asc)}
            <div class="asc-timeline">${steps}</div>
          </div>
        </div>
      `;
    }).join('');

    return `
      <article class="class-card" id="${esc(cls.id)}">
        <div class="class-top${CLASS_BACKGROUNDS[cls.id]?' class-top--illustrated':''}">
          ${CLASS_BACKGROUNDS[cls.id]?`<img class="class-background" src="${esc(CLASS_BACKGROUNDS[cls.id])}" alt="" loading="lazy" decoding="async" width="2400" height="1180" referrerpolicy="no-referrer">`:''}
          <div class="class-card-title">
            <div class="class-name" role="heading" aria-level="3">${esc(cls.name)}</div>
            <div class="class-meta">${esc(cls.attr)} · ${esc(cls.weapons)} · Introduced: ${esc(cls.introduced)}</div>
          </div>
          <div class="class-card-actions">
            <span class="badge b-${esc(cls.status)}">${esc(cls.status)}</span>
            <button type="button" class="icon-btn class-copy-link" aria-label="Copy link to ${esc(cls.name)}" onclick="copyDeepLink('${esc(cls.id)}', event)">Copy link</button>
          </div>
        </div>
        ${CLASS_BACKGROUNDS[cls.id]?`<p class="class-art-credit"><a href="https://pathofexile2.com/about">Class artwork: Grinding Gear Games</a> · <a href="${esc(CLASS_BACKGROUNDS[cls.id])}" class="class-art-source" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" aria-label="Image source for ${esc(cls.name)}">Image source</a></p>`:''}
        <p class="class-overview">${linkedNames(cls.overview)}</p>${renderEntityReferences(cls.weapon_refs)}${renderReviewedProperties(cls)}
        ${cls.casual?`<div class="class-guide"><div><strong>Playstyle:</strong> ${esc(cls.casual.style)} · ${esc(cls.casual.effort)}</div><div><strong>Which Ascendancy?</strong> ${linkedNames(cls.casual.choices)}</div><div><strong>First night:</strong> ${linkedNames(cls.casual.first_session)}</div><div><strong>What to watch for:</strong> ${linkedNames(cls.casual.watch)}</div></div>`:''}
        ${ascHtml}
        <details class="core-roll" data-class-core-kit>
          <summary>Core kit &amp; synergy</summary>
          <p>${linkedNames(cls.core_mechanics)}</p>
        </details>
      </article>
    `;
  }).join('') || `<div style="padding:30px; text-align:center; color:var(--text-muted); background:var(--bg-panel); border-radius:10px; border:1px solid var(--border-dim);">No classes match that search.</div>`;
  container.querySelectorAll('.class-background').forEach(image=>{
    const reveal=()=>{if(image.naturalWidth>0)image.classList.add('artwork-ready');};
    image.addEventListener('load',reveal,{once:true});
    reveal();
  });
}

function setVerdictChip(viewKey, verdict, el) {
  pageVerdicts[viewKey] = verdict;
  document.querySelectorAll(`[data-vgroup="${viewKey}"] .chip`).forEach(c => c.classList.remove('active'));
  if (el) el.classList.add('active');
  renderPatchPage(viewKey);
}

function resetPageFilters(viewKey, render = true) {
  pageVerdicts[viewKey] = 'ALL';
  if(viewKey==='p100')watchOnly=false;
  const s = document.getElementById('search-' + viewKey);
  if (s) s.value = '';
  const c = document.getElementById('cat-' + viewKey);
  if (c) c.value = 'ALL';
  const source = document.getElementById('source-' + viewKey); if(source)source.value='ALL';
  const checkedGems=document.getElementById('checked-gems-'+viewKey);if(checkedGems)checkedGems.checked=false;
  const gf=document.getElementById('weapon-family-'+viewKey);if(gf)gf.value='ALL';
 if(viewKey==='p100')document.querySelectorAll('#release-facets-p100 select').forEach(select=>{select.value='';});
  const v = document.getElementById('ver-' + viewKey);
  if (v) v.value = viewKey==='p100'?latestFullReleaseVersion():'ALL';
  document.querySelectorAll(`[data-vgroup="${viewKey}"] .chip`).forEach((ch, i) => ch.classList.toggle('active', i === 0));
  if(render)renderPatchPage(viewKey);
}

function resetEmptyResults(viewKey,{keepQuery=false}={}){
 const search=document.getElementById('search-'+viewKey);
 const query=keepQuery?search?.value||'':'';
 resetPageFilters(viewKey,!keepQuery);
 if(keepQuery&&search){
  search.value=query;
  renderPatchPage(viewKey);
 }
 search?.focus({preventScroll:true});
 search?.scrollIntoView({block:'center',behavior:'instant'});
}


function weaponRelated(e){return e.cat==="Weapons"||(e.cat==="Unique Items"&&Array.isArray(e.weapon_family)&&e.weapon_family.length>0);}
function matchesLedgerCategory(e,cat){return cat==="ALL"||(cat==="Weapons"?weaponRelated(e):e.cat===cat||(e.related_cats||[]).includes(cat));}
function gearSummary(view,cat,allowed){
 if(view!=="p100")return;
 const panel=document.getElementById("gear-scope-p100"),sel=document.getElementById("weapon-family-p100");if(!panel||!sel)return;
 const weaponMode=cat==="Weapons",uniqueMode=cat==="Unique Items";sel.hidden=!weaponMode;panel.hidden=!(weaponMode||uniqueMode);if(!(weaponMode||uniqueMode))return;
 const rows=DATA.entries.filter(e=>allowed.includes(e.ver)&&matchesLedgerCategory(e,cat)),checked=rows.filter(isChecked),newItems=checked.filter(e=>e.verdict==="NEW").length;
 const listed=checked.filter(e=>e.verdict==='LISTED').length;
 const counts=listed?(newItems+listed)+' launch listings ('+newItems+' new, '+listed+' unconfirmed)':newItems+' new';
 panel.innerHTML='<div class="gear-counts">'+checked.length+' documented records · '+counts+' · '+(checked.length-newItems-listed)+' changed/removed</div><strong>'+(weaponMode?'Check your weapon before copying an old build.':'Unique items: new finds vs changes to existing gear.')+'</strong> '+(weaponMode?'Check attack speed, crit, reload, built-in mods and level requirements for your weapon. A speed change alone doesn’t tell you the damage change. Unique weapons are also listed under Uniques.':'Open Details for item changes, old-copy rules and source links. New-item announcements may not list all stats; database rolls may be from before launch.')+' Check the patch version before using these values.';
 if(weaponMode){const current=sel.value||"ALL",names=[...new Set(rows.flatMap(e=>Array.isArray(e.weapon_family)?e.weapon_family:[]))].sort();sel.innerHTML='<option value="ALL">All weapon families</option>'+names.map(n=>'<option value="'+esc(n)+'">'+esc(n)+'</option>').join("");sel.value=names.includes(current)?current:"ALL";}
}

const ROW_LIMIT=25;
const rowPages=Object.create(null);
const amendmentDateLabel=date=>releaseDay({release_date:date})+(date==='2026-12-11'?' NZT':'');
function renderHomePatchStatus(){
 const pm=getFullReleasePatches().find(p=>p.ver===latestFullReleaseVersion()),panel=document.getElementById("home-patch-status");
 if(!pm)return;
 const latestRows=DATA.entries.filter(e=>e.ver===pm.ver),checked=latestRows.filter(isChecked).length;
 const revised=DATA.entries.filter(e=>isFullReleaseVersion(e.ver)&&e.notes_revision?.date).sort((a,b)=>b.notes_revision.date.localeCompare(a.notes_revision.date)||comparePatchVersions(a,b));
 const top=revised[0],n=top?revised.filter(e=>e.ver===top.ver&&e.notes_revision.date===top.notes_revision.date).length:0;
 const noteText=top?`Latest patch note updates: ${esc(top.ver)} · ${esc(amendmentDateLabel(top.notes_revision.date))} · ${n} ${n===1?"record":"records"}`:"No dated updates listed here yet. Check the original notes for more.";
 if(panel)panel.innerHTML=`<div class="release-current"><div><span class="release-eyebrow">INDEXED PATCH NOTES</span><h3>${esc(pm.ver)} · ${esc(pm.name)}</h3><div class="release-date">${esc(releaseDateLabel(pm))}</div><div class="release-notes">${esc(noteText)}</div></div><div class="home-update-actions"><a class="btn btn-gold" href="#patch=${esc(pm.ver)}">Read patch changes →</a>${top?`<a class="btn" href="#updates=${esc(top.ver)}" data-home-amendments>Latest patch note updates →</a>`:""}<a class="btn" href="#watchlist" id="home-watchlist-link">My build watchlist →</a></div></div>`;
 panel?.querySelector('[data-home-amendments]')?.addEventListener('click',ev=>{
  if(ev.defaultPrevented||ev.button!==0||ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;
  ev.preventDefault();jumpToNoteRevisions(top.ver,true);
 });
 refreshHomeWatchlistLink();
 const quickAmendments=document.getElementById('home-latest-amendments');
 if(quickAmendments){quickAmendments.hidden=!top;if(top)quickAmendments.href='#updates='+encodeURIComponent(top.ver);}
 const quickDate=document.getElementById('home-latest-amendments-date');
 if(quickDate){quickDate.hidden=!top;quickDate.textContent=top?amendmentDateLabel(top.notes_revision.date):'';}
 const hero=document.getElementById("hero-patch-action");if(hero){hero.textContent=pm.ver==="1.0.0"?"Browse 1.0.0 launch changes →":`Browse ${pm.ver} changes →`;hero.href="#patch="+encodeURIComponent(pm.ver);}
 const title=document.getElementById("latest-highlight-title");if(title)title.textContent=`${pm.ver} changes worth knowing`;
 const launchLabel=document.getElementById("original-launch-label");
 if(launchLabel)launchLabel.textContent=pm.ver==="1.0.0"?"1.0 launch information":"Original 1.0 launch information (historical)";
 const notice=document.getElementById("home-coverage-notice");
 const source=pm.official_notes_url||pm.source_url;
 if(notice)notice.innerHTML=`<strong>What’s indexed:</strong> For ${esc(pm.ver)}, we checked ${checked} entries against official sources or labeled copies; ${latestRows.length-checked} are drafts. ${latestRows.filter(isPendingProperties).length?`${latestRows.filter(isPendingProperties).length} announced entries still don’t have full stats. `:''} ${pm.release_status==="scheduled"?"The release is scheduled; details may change before launch. ":""}If something isn’t listed, it may still have changed.${DATA.patch_tracker_updated?` Archive updated ${esc(releaseDay({release_date:DATA.patch_tracker_updated}))}.`:""} ${source?`<a href="${esc(source)}" target="_blank" rel="noopener noreferrer">${pm.official_notes_url?"Official patch notes":"Patch-note source"} ↗</a>`:""}${pm.release_source_url?` · <a href="${esc(pm.release_source_url)}" target="_blank" rel="noopener noreferrer">Release details ↗</a>`:""}`;
}
function renderNoteRevisions(pm){
 const dated=DATA.entries.filter(e=>e.ver===pm.ver&&e.notes_revision?.date);
 if(!dated.length)return "";
 const dates=[...new Set(dated.map(e=>e.notes_revision.date))].sort().reverse();
 const src=(pm.notes_revision_sources||[]).map(r=>`<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.name)} ↗</a>`).join(" · ");
 return `<details class="patch-summary-roll note-revision-roll" id="note-revisions-${esc(pm.ver)}"><summary><span>What changed since the original notes — ${esc(pm.ver)}</span><span class="summary-date">${esc(amendmentDateLabel(dates[0]))} · ${dated.length} ${dated.length===1?"record":"records"}</span></summary><p>These updates are to the notes for the same patch. Open a change for the numbers, where we found them, and a link you can share. You can still search for old names.</p>${dates.map(date=>`<p><strong>${esc(amendmentDateLabel(date))}</strong></p>${date==='2026-12-11'?'<p><a href="#caster-modifiers-1-0">Caster modifier ranges and Focus prefixes →</a> · <a href="#items">Search updated item records →</a></p>':''}<ul class="cheat-list">${dated.filter(e=>e.notes_revision.date===date).map(e=>`<li><a href="#${esc(e.id)}" data-amendment-entry="${esc(e.id)}"><strong>${esc(e.entity)}:</strong> ${esc(e.aliases?.length?"formerly "+e.aliases[0]:(e.plain||e.delta))}</a></li>`).join("")}</ul>`).join("")}<p class="source-line">Check each entry's source status and revision date. ${src}</p></details>`;
}
function renderRevisionPanel(patches){
 const panel=document.getElementById("patch-note-revisions");if(!panel)return;
 const key=patches.map(p=>p.ver).join("|");
 if(panel.dataset.scope===key)return;
 const html=patches.map(renderNoteRevisions).join("");
 panel.dataset.scope=key;panel.innerHTML=html;panel.hidden=!html;
 panel.onclick=ev=>{
  if(ev.defaultPrevented||ev.button!==0||ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;
  if(!location.hash.startsWith('#updates='))return;
  const link=ev.target.closest?.('a[data-amendment-entry]');
  const list=link?.closest('.note-revision-roll');
  if(!list||list.id!=='note-revisions-'+location.hash.slice(9))return;
  // Store only the public entry ID on its amendment-list history entry.
  // Native fragment navigation still owns the destination and Back/Forward.
  history.replaceState({...history.state,amendmentReturnEntry:link.dataset.amendmentEntry},'');
 };
}
let restoredAmendmentLink=null;
function jumpToNoteRevisions(ver,moveFocus=false,returnEntry=null){
 if(!getFullReleasePatches().some(p=>p.ver===ver))return;
 const focusOrigin=document.activeElement;
 routeToGuideView('p100',()=>jumpToNoteRevisionsReady(ver,moveFocus,focusOrigin===document.activeElement?returnEntry:null));
}
function jumpToNoteRevisionsReady(ver,moveFocus,returnEntry){
 jumpToPatchVersionReady(ver,false);
 const hash="#updates="+encodeURIComponent(ver);
 if(location.hash!==hash){
  if(moveFocus)history.pushState(null,"",hash);
  else history.replaceState(null,"",hash);
 }
 const el=document.getElementById("note-revisions-"+ver);
 if(el){
  el.open=true;
  const origin=returnEntry&&[...el.querySelectorAll('[data-amendment-entry]')].find(link=>link.dataset.amendmentEntry===returnEntry);
  if(origin){
   restoredAmendmentLink=origin;
   origin.focus({preventScroll:true});
   origin.scrollIntoView({block:'center',behavior:'instant'});
   return;
  }
  if(moveFocus)el.querySelector("summary")?.focus({preventScroll:true});
  const seq=guideViewSequence;
  setTimeout(()=>{
   if(seq!==guideViewSequence||currentPage!=='p100'||location.hash!==hash||!el.isConnected||!el.open)return;
   const header=document.querySelector('.top-chrome');
   if(header&&getComputedStyle(header).position==='sticky'){
    const top=window.scrollY+el.getBoundingClientRect().top-header.getBoundingClientRect().height-8;
    window.scrollTo({top,behavior:'auto'});
   }else el.scrollIntoView({behavior:'auto',block:'start'});
  },80);
 }
}
function renderCurrentHighlights(pm){
 const container=document.querySelector("#page-p100 .cheat-grid");if(!container||!pm)return;
 const labels={NEW:"New things to try",BUFF:"Changes that may help you",NERF:"Changes to watch out for",REWORK:"Things that work differently",MIXED:"Changes with tradeoffs",REMOVED:"Things no longer available"};
 const preferred={NEW:["Acts 5 & 6","Duelist","Shadow","Conquerors of Wraeclast League"],BUFF:["Poison duration","Bleeding magnitude","Gas Arrow","Charm slots"],NERF:["Muster Support","Witch Hunter — Obsessive Rituals","Critical Weakness","Totem skill costs"],REWORK:["Corrupted Blood","Passive skill tree","Infernalist — Pyromantic Pact","Channelled skill interruptions"]};
 const groups=Object.keys(labels).map(v=>{
  const rows=DATA.entries.filter(e=>e.ver===pm.ver&&e.verdict===v&&isChecked(e)),picked=[];
  if(pm.ver==="1.0.0")for(const name of preferred[v]||[]){const e=rows.find(r=>r.entity.startsWith(name));if(e&&!picked.includes(e))picked.push(e);}
  for(const e of [...rows].sort((a,b)=>Number(!!b.plain)-Number(!!a.plain))){if(picked.length>=2)break;if(!picked.includes(e))picked.push(e);}
  if(!picked.length)return "";
  return `<div class="cheat-card c-${v.toLowerCase()}"><h3>${v==="NEW"&&pm.ver!=="1.0.0"?"Introductions in this patch":labels[v]} <span class="badge b-${v}">${esc(v==="NEW"?ledgerVerdictLabel(picked[0]):v)}</span></h3><ul class="cheat-list">${picked.slice(0,2).map(e=>`<li><a href="#${esc(e.id)}"><strong>${esc(e.entity)}:</strong> ${esc(e.plain||e.delta)}</a></li>`).join("")}</ul></div>`;
 }).filter(Boolean).slice(0,4);
 container.innerHTML=groups.join("")||`<p class="release-notes">No checked highlights for this patch yet. <a href="#patch=${esc(pm.ver)}" onclick="jumpToPatchVersion('${esc(pm.ver)}');return false">Open its patch history →</a></p>`;
}
const ITEM_GEAR_PREVIEWS={
 "p100-uni-2-hand-of-weeping-black":{
  setup:"Equip Hand of Weeping Black and unlock and slot Raise Zombie separately. The unique sceptre grants Skeletal Warrior, not Raise Zombie.",
  effect:"The preview tooltip says Raise Zombie needs no corpse or Power Charge with this sceptre. The zombies are empowered and have no duration timer. The sceptre grants no Spirit, and you take Physical Damage each time you cast Raise Zombie. Try one raise in a clear spot before you stack zombies.",
  sources:[["PoE2DB: preview tooltip for this sceptre","https://poe2db.tw/Spirit#:~:text=Raise%20Zombie%20does%20not%20Consume%20a%20Corpse%20or%20Power%20Charge"],["PoE2DB: Raise Zombie skill card","https://poe2db.tw/us/Raise_Zombie"],["PoE2DB: exact item page","https://poe2db.tw/us/Hand_of_Weeping_Black"]]
 }
};
const MOLTEN_TENET_PATCH_ID='p100-gear-unique-infernoclasp';
const MOLTEN_TENET_ITEM_ID='unique:molten-tenet:regular';
const MOLTEN_TENET_STATS_HASH='#item='+encodeURIComponent(MOLTEN_TENET_ITEM_ID);
function renderExactPatchStatsLink(row,view){
 if(view!=='global'||row.id!==MOLTEN_TENET_PATCH_ID||row.entity!=='Molten Tenet'||
    row.ver!=='1.0.0'||row.cat!=='Unique Items'||!isChecked(row))return '';
 return '<p><a class="btn" data-patch-stats-link href="'+MOLTEN_TENET_STATS_HASH+'">Open the 1.0 Molten Tenet card →</a></p>';
}
function renderItemGearPreview(r){
 const preview=Object.hasOwn(ITEM_GEAR_PREVIEWS,r.id)?ITEM_GEAR_PREVIEWS[r.id]:null;
 if(!preview)return "";
 const sources=preview.sources.map(([label,url])=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`).join(" · ");
 return `<details class="roll-box" data-item-gear-preview><summary><span>Gear setup (preview)</span><span class="roll-cue"></span></summary><div class="roll-body"><p>GGG announced the item by name. This setup comes from a third-party tooltip, not verified final item data.</p><p>${esc(preview.setup)}</p><p>${esc(preview.effect)}</p><p class="release-notes">${sources}</p></div></details>`;
}
function renderNoteRevisionDetail(r){
 if(!r.notes_revision)return '';
 const n=r.notes_revision;
 const prior=(r.revision_history||[]).map(h=>`<p><strong>Earlier indexed name and values:</strong> ${esc(h.previous_entity)} — ${esc(h.previous_delta)}. ${esc(h.previous_detail)}</p>`).join('');
 return `<div class="source-line"><strong>Note revision:</strong> ${esc(n.date)} · ${esc(n.section)} · <a href="${esc(n.official_url)}" target="_blank" rel="noopener noreferrer">Official update section ↗</a>. Expand the dated dropdown. ${n.primary_verified?'Verified official passage':'Mirror passage'}: ${esc(n.passage)}.</div>${prior}`;
}
// Local search: normalized names, aliases and familiar PoE abbreviations.
// No external requests, dependencies, user tracking or search history.
const ledgerSearchIndex = new WeakMap();
const LEDGER_ABBREVIATIONS=Object.freeze({aoe:"area of effect",cdr:"cooldown recovery",dot:"damage over time",dps:"damage per second",es:"energy shield",xp:"experience",qol:"quality of life"});
function normalizeLedgerSearch(value){
 return String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/['‘’]/g,'').replace(/\barmor(s)?\b/g,'armour$1').replace(/\bscep(?:tre|ter)s?\b/g,'sceptre').replace(/[^a-z0-9]+/g,' ').trim();
}
function ledgerWords(value){return [...new Set(value.split(' ').filter(Boolean))];}
function searchTokenMatches(words,text,token){
 if(words.includes(token))return true;
 if(token.length>=2&&words.some(w=>w.startsWith(token)))return true;
 const expanded=LEDGER_ABBREVIATIONS[token];
 return Boolean(expanded&&(" "+text+" ").includes(" "+expanded+" "));
}
function searchLedgerRecord(e){
 if(!ledgerSearchIndex.has(e)){
  const canonical=normalizeLedgerSearch(e.entity);
  const exact=[...new Set([e.entity,...(e.aliases||[])].flatMap(n=>[n,...String(n).split('→')]).map(normalizeLedgerSearch).filter(Boolean))];
  const name=exact.join(' ');
  const all=normalizeLedgerSearch([e.entity,e.cat,e.delta,e.detail,ledgerVerdict(e),e.ver,...(e.aliases||[]),e.plain,e.source_section,e.source_passage,...(e.related_cats||[]),...(e.weapon_family||[]),e.gear_kind,e.notes_revision?.date,e.notes_revision?.section].filter(Boolean).join(' '));
  ledgerSearchIndex.set(e,{canonical,name,all,exact,nameWords:ledgerWords(name),allWords:ledgerWords(all)});
 }
 return ledgerSearchIndex.get(e);
}
// One insertion, deletion, substitution or adjacent transposition.
// Used on names only, and only after normal matching returns nothing.
function oneNameTypo(a,b){
 if(a===b||Math.abs(a.length-b.length)>1)return false;
 if(a.length===b.length){
  const mismatches=[];for(let i=0;i<a.length;i++)if(a[i]!==b[i]){mismatches.push(i);if(mismatches.length>2)return false;}
  return mismatches.length===1||(mismatches.length===2&&mismatches[1]===mismatches[0]+1&&a[mismatches[0]]===b[mismatches[1]]&&a[mismatches[1]]===b[mismatches[0]]);
 }
 const shorter=a.length<b.length?a:b,longer=a.length<b.length?b:a;
 let i=0,k=0,skipped=false;
 while(i<shorter.length&&k<longer.length){if(shorter[i]===longer[k]){i++;k++;}else{if(skipped)return false;skipped=true;k++;}}
 return true;
}
// Exact current support lookups use existing verified family/rank cards.
// Search-only spellings: no mutation of authored names, tier values,
// source status, aliases displayed as former names or watchlist matching.
const CURRENT_SUPPORT_SEARCH_ALIASES=Object.freeze({
 "p100-support-review-armour-demolish-i":["Armour Demolish I",["Armour Demolisher I"]],
 "p100-support-review-armour-demolish-ii":["Armour Demolish II",["Armour Demolisher II"]],
 "p100-sk-10":["Corrupting Cry",["Corrupting Cry I","Corrupting Cry II"]],
 "p100-support-review-mark-for-death":["Mark for Death",["Mark for Death I"]],
 "p100-sup-11-long-fuse":["Long Fuse",["Long Fuse I","Long Fuse II"]],
 "p100-support-review-jagged-ground-i":["Jagged Ground I",["Jagged Ground"]],
 "p100-sup-1":["Muster Support",["Muster"]],
 "p100-support-review-practical-magic-i":["Practical Magic I",["Practical Magic"]],
 "p100-sup-11":["Projectile Acceleration I",["Projectile Acceleration"]],
 "p100-sup-remnant-potency-i":["Remnant Potency I",["Remnant Potency"]]
});
function currentSupportSearchAliases(e){
 const pin=Object.hasOwn(CURRENT_SUPPORT_SEARCH_ALIASES,e.id)?CURRENT_SUPPORT_SEARCH_ALIASES[e.id]:null;
 return pin&&e.ver==='1.0.0'&&e.cat==='Support Gems'&&!e.steamOnly&&e.verdict!=='REMOVED'&&e.entity===pin[0]?pin[1].map(normalizeLedgerSearch):[];
}
function ledgerSearchScore(e,q,tokens,allowTypo=false){
 const index=searchLedgerRecord(e);
 if(currentSupportSearchAliases(e).includes(q))return index.canonical===q?1000:950;
 const missing=tokens.filter(t=>!searchTokenMatches(index.allWords,index.all,t));
 if(missing.length){
  if(!allowTypo||missing.length!==1)return -1;
  const t=missing[0],min=tokens.length>1?3:4;
  if(t.length<min||! /^[a-z]+$/.test(t)||!index.nameWords.some(w=>w.length>=3&&oneNameTypo(t,w)))return -1;
  // Other words must match normally. Give priority to matches in the name.
  return 100+tokens.filter(x=>x!==t&&searchTokenMatches(index.nameWords,index.name,x)).length*20;
 }
 if(index.canonical===q)return 1000;
 if(index.exact.includes(q))return 950;
 if(index.exact.some(n=>n.startsWith(q)))return 700;
 if(index.exact.some(n=>(" "+n+" ").includes(" "+q+" ")))return 600;
 if(tokens.every(t=>searchTokenMatches(index.nameWords,index.name,t)))return 400+tokens.filter(t=>index.nameWords.includes(t)).length*5;
 return tokens.filter(t=>searchTokenMatches(index.nameWords,index.name,t)).length*20;
}

const SUPPORT_ORDINALS=Object.freeze({'1':'i','2':'ii','3':'iii','4':'iv','5':'v',i:'i',ii:'ii',iii:'iii',iv:'iv',v:'v'});
const SUPPORT_TIER_NAMES=new Set(Object.values(SUPPORT_ORDINALS));
function ledgerSearchVersionToken(raw){
 return String(raw||'').match(/(^|[\s(])v?(\d+\.\d+\.\d+[a-z0-9]*|1\.0)(?=$|[\s),:])/i);
}
function explicitLedgerSearchVersion(raw){
 const token=ledgerSearchVersionToken(raw)?.[2]?.toLowerCase()||'';
 return token==='1.0'?'1.0.0':token;
}
function exactSupportVariantQuery(q,scope){
 const words=q.split(' ');if(words.length<2)return null;
 for(const [token,rest] of [[words.at(-1),words.slice(0,-1)],[words[0],words.slice(1)]]){
  const ordinal=SUPPORT_ORDINALS[token];
  if(!ordinal&&!/^\d{1,2}$/.test(token))continue;
  const family=rest.join(' '),wanted=family+' '+(ordinal||token);
  let exists=false,known=false;
  for(const e of scope){
   if(e.cat!=='Support Gems')continue;
   for(const name of [...searchLedgerRecord(e).exact,...currentSupportSearchAliases(e)]){
    if(name===wanted)exists=true;
    if(name.startsWith(family+' ')&&SUPPORT_TIER_NAMES.has(name.slice(family.length+1)))known=true;
   }
  }
  if(exists||(known&&rest.length>=2))return {wanted,family,exists};
 }
 return null;
}
function scoresForLedgerSearch(eligible,q,variantScope=eligible,rawQuery=''){
 const scores=new Map();
 if(!q)return {scores,typoFallback:false};
 const version=explicitLedgerSearchVersion(rawQuery);
 if(version){
  // Only full versions and unambiguous 1.0 launch shorthand narrow the selected scope.
  const token=ledgerSearchVersionToken(rawQuery);
  q=normalizeLedgerSearch(rawQuery.slice(0,token.index)+token[1]+rawQuery.slice(token.index+token[0].length));
  eligible=eligible.filter(e=>e.ver.toLowerCase()===version);
  variantScope=variantScope.filter(e=>e.ver.toLowerCase()===version);
  if(!q){for(const e of eligible)scores.set(e.id,0);return {scores,typoFallback:false};}
 }
 const exact=exactSupportVariantQuery(q,variantScope);
 if(exact){
  const {wanted,family,exists}=exact;
  if(!exists)return {scores,typoFallback:false};
  const tokens=ledgerWords(wanted);
  for(const e of eligible){
   if(e.cat!=='Support Gems')continue;
   const index=searchLedgerRecord(e),names=[...index.exact,...currentSupportSearchAliases(e)];
   if(names.includes(wanted))scores.set(e.id,index.canonical===wanted?1000:950);
   else if(names.includes(family)&&![...SUPPORT_TIER_NAMES].some(s=>names.includes(family+' '+s))&&ledgerSearchScore(e,wanted,tokens)>=0)scores.set(e.id,600);
  }
  return {scores,typoFallback:false};
 }
 const tokens=ledgerWords(q);
 for(const e of eligible){const score=ledgerSearchScore(e,q,tokens);if(score>=0)scores.set(e.id,score);}
 if(scores.size)return {scores,typoFallback:false};
 for(const e of eligible){const score=ledgerSearchScore(e,q,tokens,true);if(score>=0)scores.set(e.id,score);}
 return {scores,typoFallback:scores.size>0};
}

// A watchlist is a private, local topic filter, not a build recommendation engine.
// Stable entry IDs are resolved on load/match to preserve renamed and consolidated items.
const WATCHLIST_KEY="emp1241-poe2-watchlist-v1";
const WATCHLIST_LIMIT=20;
let watchTopics=[],watchOnly=false,watchStorageOK=true,watchEpoch=0;
let watchCompiled=[],watchMatchCache=new WeakMap();
function watchResolveEntry(id){
 if(typeof id!=="string")return null;
 const seen=new Set();
 while(DATA.entry_aliases?.[id]&&!seen.has(id)){seen.add(id);id=DATA.entry_aliases[id];}
 return DATA.entries.find(e=>e.id===id)||null;
}
function cleanWatchTopic(value){
 if(typeof value!=="string")return "";
 const clean=value.trim().replace(/\s+/g," ").slice(0,120);
 return /[a-z]{2}/i.test(normalizeLedgerSearch(clean))?clean:"";
}
function watchTopicTerms(topic){
 const e=watchResolveEntry(topic.entryId);
 const current=[topic.label,e?.entity,...(e?.aliases||[])].filter(Boolean);
 return [...new Set(current.map(normalizeLedgerSearch).filter(Boolean))];
}
function rebuildWatchlistIndex(){
 watchEpoch++;
 watchMatchCache=new WeakMap();
 watchCompiled=watchTopics.map(t=>({terms:watchTopicTerms(t).map(ledgerWords).filter(a=>a.length)}));
}
function loadWatchlist(){
 watchTopics=[];watchOnly=false;
 try{
  const raw=localStorage.getItem(WATCHLIST_KEY),parsed=raw?JSON.parse(raw):[];
  if(Array.isArray(parsed)){
   const labels=new Set();
   for(const item of parsed){
    if(!item||typeof item!=="object")continue;
    const label=cleanWatchTopic(item.label),key=normalizeLedgerSearch(label);
    if(!label||labels.has(key))continue;
    const entryId=typeof item.entryId==="string"&&/^[a-z0-9-]+$/.test(item.entryId)?item.entryId:"";
    labels.add(key);watchTopics.push({label,entryId});
    if(watchTopics.length>=WATCHLIST_LIMIT)break;
   }
  }
  watchStorageOK=true;
 }catch(e){watchTopics=[];watchStorageOK=false;}
 rebuildWatchlistIndex();
}
function storeWatchlist(){
 try{localStorage.setItem(WATCHLIST_KEY,JSON.stringify(watchTopics));watchStorageOK=true;}
 catch(e){watchStorageOK=false;}
}
function watchWordMatches(index,t){
 if(index.allWords.includes(t))return true;
 const expanded=LEDGER_ABBREVIATIONS[t];
 if(expanded&&(" "+index.all+" ").includes(" "+expanded+" "))return true;
 // Singular/plural weapon and item names; do not fuzzy-match short names such as Arc.
 if(t.length>3&&/^[a-z]+$/.test(t)){
  if(index.allWords.includes(t+"s")||index.allWords.includes(t+"es"))return true;
  if(t.endsWith("s")&&index.allWords.includes(t.slice(0,-1)))return true;
  if(t.endsWith("es")&&index.allWords.includes(t.slice(0,-2)))return true;
 }
 return false;
}
function watchMatchesEntry(e){
 if(!watchCompiled.length)return false;
 if(watchMatchCache.has(e))return watchMatchCache.get(e);
 const index=searchLedgerRecord(e);
 const matched=watchCompiled.some(t=>t.terms.some(words=>words.every(w=>watchWordMatches(index,w))));
 watchMatchCache.set(e,matched);
 return matched;
}
function watchedEntryIndex(e){
 const names=[e.entity,...(e.aliases||[])].map(normalizeLedgerSearch);
 return watchTopics.findIndex(t=>watchResolveEntry(t.entryId)?.id===e.id||names.includes(normalizeLedgerSearch(t.label)));
}
function refreshHomeWatchlistLink(){
 const link=document.getElementById("home-watchlist-link");
 if(link)link.textContent=watchTopics.length?"My build watchlist ("+watchTopics.length+") →":"My build watchlist →";
}
function refreshWatchButtons(){
 document.querySelectorAll("[data-watch-entry]").forEach(b=>{
  const e=watchResolveEntry(b.dataset.watchEntry);
  const saved=!!e&&watchedEntryIndex(e)>=0;
  b.setAttribute("aria-pressed",String(saved));b.textContent=saved?"Remove from watchlist":"Add to watchlist";
 });
}
function drawWatchTopics(){
 const el=document.getElementById("watchlist-topics");
 if(el)el.innerHTML=watchTopics.length?watchTopics.map((t,i)=>'<button type="button" class="btn" aria-label="Remove '+esc(t.label)+' from watchlist" onclick="removeWatchTopic('+i+',true)">'+esc(t.label)+' <span aria-hidden="true">×</span></button>').join(""):'<span class="release-notes">Nothing saved yet. Add a name here, or select Add to watchlist inside any patch entry.</span>';
 const store=document.getElementById("watchlist-storage");
 if(store)store.textContent=watchStorageOK?"Saved on this browser only. No account or tracking.":"Browser storage unavailable. Your watchlist works for this visit, but may not survive a refresh.";
 refreshHomeWatchlistLink();refreshWatchButtons();
}
function renderWatchlistPanel(versions){
 const summary=document.getElementById("watchlist-summary"),count=document.getElementById("watchlist-count"),toggle=document.getElementById("watchlist-filter"),clear=document.getElementById("watchlist-clear");
 if(!summary||!count||!toggle||!clear)return;
 if(!watchTopics.length)watchOnly=false;
 const matches=watchTopics.length?DATA.entries.filter(e=>versions.includes(e.ver)&&watchMatchesEntry(e)):[];
 const checked=matches.filter(isChecked).length,scope=versions.length===1?versions[0]:"selected 1.x patches";
 summary.textContent=watchTopics.length?"· "+watchTopics.length+" saved · "+matches.length+" matches":"· Save your build topics";
 count.textContent=watchTopics.length?matches.length+" indexed matches in "+scope+" ("+checked+" documented, "+(matches.length-checked)+" draft). Other filters may narrow the results.":"Save a topic to see matches in the selected patch.";
 toggle.disabled=!watchTopics.length;toggle.setAttribute("aria-pressed",String(watchOnly));
 clear.disabled=!watchTopics.length;
}
function setWatchStatus(msg){const el=document.getElementById("watchlist-status");if(el)el.textContent=msg;}
function watchStatusScope(){
 const selected=document.getElementById("ver-p100")?.value||latestFullReleaseVersion();
 return getFullReleasePatches().filter(p=>selected==="ALL"||p.ver===selected).map(p=>p.ver);
}
function watchlistChanged(msg){
 rebuildWatchlistIndex();storeWatchlist();drawWatchTopics();setWatchStatus(msg);
 renderAmendmentReviews();
 if(!watchTopics.length)watchOnly=false;
 if(currentPage==="p100"&&watchOnly)renderPatchPage("p100",{offset:0});else renderWatchlistPanel(watchStatusScope());
}
function addWatchTopic(label,entryId=""){
 const clean=cleanWatchTopic(label);
 if(!clean){setWatchStatus("Enter a skill, item, weapon family or Ascendancy name.");return false;}
 const key=normalizeLedgerSearch(clean);
 const entry=watchResolveEntry(entryId);
 if(watchTopics.some(t=>normalizeLedgerSearch(t.label)===key||(entry&&watchResolveEntry(t.entryId)?.id===entry.id))){
  setWatchStatus("Already on your watchlist.");return false;
 }
 if(watchTopics.length>=WATCHLIST_LIMIT){setWatchStatus("You've saved 20 topics. Remove one before adding another.");return false;}
 watchTopics.push({label:clean,entryId:entry?.id||""});
 watchlistChanged("Added "+clean+".");return true;
}
function restoreWatchControl(index){
 const buttons=document.querySelectorAll('#watchlist-topics button');
 const target=buttons[Math.min(index,buttons.length-1)]||document.querySelector('#build-watchlist > summary');
 if(target?.closest('#build-watchlist[open]')){
  target.focus({preventScroll:true});
  target.scrollIntoView({block:'center',behavior:'instant'});
 }
}
function removeWatchTopic(i,fromTopic=false){
 if(!Number.isInteger(i)||i<0||i>=watchTopics.length)return;
 const removed=watchTopics.splice(i,1)[0];
 watchlistChanged("Removed "+removed.label+".");
 // If the last topic was removed while filtering, restore the unfiltered results.
 if(currentPage==="p100"&&!watchTopics.length)renderPatchPage("p100",{offset:0});
 if(fromTopic)restoreWatchControl(i);
}
function clearWatchlist(){
 if(!watchTopics.length)return;
 watchTopics=[];watchOnly=false;
 watchlistChanged("Watchlist cleared.");
 if(currentPage==="p100")renderPatchPage("p100",{offset:0});
 restoreWatchControl(0);
}
function toggleWatchFilter(){
 if(!watchTopics.length)return;
 watchOnly=!watchOnly;renderPatchPage("p100",{offset:0});
}
function watchResultFeedback(message){
 showToast(message);
 const shell=document.getElementById('watch-result-announcement');
 if(!shell)return;
 // The open History watchlist already owns status updates. Elsewhere, preserve
 // the pressed result's focus and announce the same outcome as its visual toast.
 const historyStatus=document.getElementById('watchlist-status');
 if(currentPage==='p100'&&historyStatus?.getClientRects().length){shell.replaceChildren();return;}
 shell.replaceChildren(document.createTextNode(message));
}
function toggleWatchEntry(id,ev){
 ev?.stopPropagation();
 const e=watchResolveEntry(id);if(!e)return;
 const i=watchedEntryIndex(e);
 if(i>=0){
  const opener=ev?.currentTarget;
  const keyboard=ev?.isTrusted&&plainGemCatalogueClick(ev)&&(ev.detail===0||ev.pointerId===-1)&&
   opener===document.activeElement&&opener.closest('#container-p100');
  removeWatchTopic(i);watchResultFeedback("Removed from watchlist.");
  // The filtered list can replace the pressed button; do not leave keyboard focus on the document.
  if(keyboard&&!opener.isConnected&&document.activeElement===document.body)jumpToPatchResults();
 }
 else if(addWatchTopic(e.entity,e.id)){watchResultFeedback("Saved to your build watchlist.");}
 else {watchResultFeedback(watchTopics.length>=WATCHLIST_LIMIT?"Watchlist is full (20 topics). Remove one before adding another.":"Already on your watchlist.");}
}
// Keep temporarily selected filters in this document, without adding history entries
// or persisting queries. History holds only an opaque key for an explicit visit.
const watchlistRouteStates=new Map();
let watchlistRouteSequence=0;
const WATCHLIST_PRIMARY_FILTERS=['search-p100','ver-p100','cat-p100','source-p100'];
const WATCHLIST_SECONDARY_FILTERS=['weapon-family-p100','facet-tag-p100','facet-weapon-p100','facet-level-p100'];
function watchlistRouteKey(){
 return location.hash==='#watchlist'&&history.state?.watchlistFocus===performance.timeOrigin?history.state.watchlistRouteKey:null;
}
function rememberWatchlistFilters(){
 const key=watchlistRouteKey();
 if(!key||currentPage!=='p100')return;
 const values=Object.fromEntries([...WATCHLIST_PRIMARY_FILTERS,...WATCHLIST_SECONDARY_FILTERS]
  .map(id=>[id,document.getElementById(id)?.value]).filter(([,value])=>value!==undefined));
 const onlyCheckedGems=document.getElementById('checked-gems-p100')?.checked??false;
 watchlistRouteStates.set(key,{values,verdict:pageVerdicts.p100,watchOnly,onlyCheckedGems,page:rowPages.p100});
}
function applyWatchlistFilters(state){
 const set=ids=>ids.forEach(id=>{const node=document.getElementById(id);if(node&&Object.hasOwn(state.values,id))node.value=state.values[id];});
 set(WATCHLIST_PRIMARY_FILTERS);
 const ver=document.getElementById('ver-p100')?.value||'ALL';
 const cat=document.getElementById('cat-p100')?.value||'ALL';
 const allowed=getFullReleasePatches().filter(p=>ver==='ALL'||p.ver===ver).map(p=>p.ver);
 gearSummary('p100',cat,allowed);
 drawReleaseFacetControls('p100',cat,DATA.entries.filter(e=>allowed.includes(e.ver)));
 set(WATCHLIST_SECONDARY_FILTERS);
 pageVerdicts.p100=state.verdict||'ALL';
 watchOnly=state.watchOnly&&watchTopics.length>0;
 document.getElementById('checked-gems-p100').checked=Boolean(state.onlyCheckedGems);
 rowPages.p100=state.page;
}
function initHomeWatchlistLinks(){
 const view=document.getElementById('page-overview');
 view?.addEventListener('click',event=>{
  const link=event.target.closest('a[href="#watchlist"]');
  if(!link?.id||event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  jumpToWatchlist(link.id);
 });
}
function jumpToWatchlist(origin=''){
 routeToGuideView("p100",()=>jumpToWatchlistReady(origin));
}
function jumpToWatchlistReady(origin){
 const panel=document.getElementById("build-watchlist");
 if(!panel)return;
 if(origin&&currentPage==='overview'&&location.hash!=='#watchlist'){
  history.replaceState({...history.state,watchlistHomeOrigin:{documentTime:performance.timeOrigin,id:origin}},'');
  history.pushState({watchlistFocus:performance.timeOrigin,watchlistRouteKey:++watchlistRouteSequence},'','#watchlist');
 }
 const previous=watchlistRouteStates.get(watchlistRouteKey());
 resetPageFilters("p100",false);
 if(previous)applyWatchlistFilters(previous);
 else watchOnly=watchTopics.length>0;
 goPageReady("p100",false);
 panel.open=true;
 const summary=panel.querySelector('summary');
 if(history.state?.watchlistFocus===performance.timeOrigin)summary?.focus({preventScroll:true});
 // Route landing is immediate: CSS smooth scrolling can move the form during its first tap.
 panel.scrollIntoView({behavior:'instant',block:'start'});
 // The desktop sticky bar can cover the focused heading at larger text sizes.
 const watchKey=watchlistRouteKey();
 const ownsWatchlistHeading=()=>watchKey&&watchlistRouteKey()===watchKey&&currentPage==='p100'&&
  document.activeElement===summary&&summary?.matches(':focus-visible');
 if(ownsWatchlistHeading()){
  const reveal=()=>{const lift=summary.getBoundingClientRect().top-globalSearchViewportTop()-8;
   if(lift<-.5)window.scrollBy({top:lift,behavior:'instant'});};
  reveal();
  // Some native history/focus scrolling settles after the first paint.
  const pending=new AbortController(),cancelOnInput=e=>{if(e.isTrusted)pending.abort();};
  for(const type of ['wheel','touchstart','pointerdown','keydown'])
   window.addEventListener(type,cancelOnInput,{capture:true,passive:true,signal:pending.signal});
  let frames=4;
  const verify=()=>{
   if(pending.signal.aborted||!ownsWatchlistHeading()){pending.abort();return;}
   reveal();
   if(--frames>0)requestAnimationFrame(verify);else pending.abort();
  };
  requestAnimationFrame(verify);
 }
}
const AMENDMENT_REVIEW_KEY="emp1241-poe2-amendment-review-v1";
function reviewedAmendmentRows(entries){
 return entries.filter(e=>e.notes_revision?.date&&isFullReleaseVersion(e.ver)&&isChecked(e))
 .sort((a,b)=>b.notes_revision.date.localeCompare(a.notes_revision.date)||comparePatchVersions(a,b)||a.id.localeCompare(b.id)).slice(0,512);
}
function reviewedAmendmentSignature(e){
 return JSON.stringify([e.ver,e.notes_revision.date,e.entity,e.notes_revision.passage,e.delta,e.detail]);
}
function parseAmendmentReviews(raw){
 const map=new Map();
 if(!raw)return map;
 let rows;
 try{rows=JSON.parse(raw);}catch(e){return map;}
 if(Array.isArray(rows))for(const row of rows.slice(0,512)){
  if(Array.isArray(row)&&row.length===2&&typeof row[0]==="string"&&typeof row[1]==="string")map.set(row[0],row[1]);
 }
 return map;
}
function pendingAmendmentReviews(rows,reviewed){
 return rows.filter(e=>reviewed.get(e.id)!==reviewedAmendmentSignature(e));
}
let amendmentReviews=new Map(),amendmentReviewStorageOK=true;
function renderAmendmentReviews(){
 const panel=document.getElementById("reviewed-amendments");if(!panel)return;
 const rows=reviewedAmendmentRows(DATA.entries);
 panel.hidden=!rows.length;
 if(!rows.length)return;
 const pending=pendingAmendmentReviews(rows,amendmentReviews);
 const watched=pending.filter(watchMatchesEntry);
 const priority=new Set(watched.map(e=>e.id));
 const order=[...watched,...pending.filter(e=>!priority.has(e.id))];
 document.getElementById("reviewed-amendments-summary").textContent=pending.length
   ?pending.length+" verified "+(pending.length===1?"amendment":"amendments")+" to review"+(watched.length?" · "+watched.length+" on your watchlist":"")+"."
   :"You’re caught up on the verified note amendments.";
 const list=document.getElementById("reviewed-amendments-list");
 list.replaceChildren();
 for(const e of order.slice(0,5)){
  const li=document.createElement("li"),link=document.createElement("a");
  link.href="#"+e.id;
  link.textContent=e.entity+(priority.has(e.id)?" (on your watchlist)":"");
   li.append(link);list.append(li);
 }
 const all=document.getElementById("reviewed-amendments-all");
 all.href="#updates="+encodeURIComponent(rows[0].ver);
 all.onclick=ev=>{if(!ev.metaKey&&!ev.ctrlKey&&!ev.shiftKey&&!ev.altKey){ev.preventDefault();jumpToNoteRevisions(rows[0].ver,true);}};
 const storage=document.getElementById("reviewed-amendments-storage");
 storage.textContent=amendmentReviewStorageOK?"Saved on this browser only. No account needed.":"This browser didn’t save your review history. You can still open the amendments.";
 document.getElementById("reviewed-amendments-mark").setAttribute("aria-disabled",String(!pending.length||!amendmentReviewStorageOK));
 document.getElementById("reviewed-amendments-reset").setAttribute("aria-disabled",String(!amendmentReviews.size||!amendmentReviewStorageOK));
}
function initAmendmentReviews(){
 try{amendmentReviews=parseAmendmentReviews(localStorage.getItem(AMENDMENT_REVIEW_KEY));}
 catch(e){amendmentReviewStorageOK=false;}
 function save(next){
  try{localStorage.setItem(AMENDMENT_REVIEW_KEY,JSON.stringify([...next]));amendmentReviews=next;}
  catch(e){amendmentReviewStorageOK=false;}
  renderAmendmentReviews();
 }
 document.getElementById("reviewed-amendments-mark").addEventListener("click",ev=>{
  if(ev.currentTarget.getAttribute("aria-disabled")==="true")return;
  save(new Map(reviewedAmendmentRows(DATA.entries).map(e=>[e.id,reviewedAmendmentSignature(e)])));
 });
 document.getElementById("reviewed-amendments-reset").addEventListener("click",ev=>{
  if(ev.currentTarget.getAttribute("aria-disabled")==="true")return;
  save(new Map());
 });
 renderAmendmentReviews();
}

function initWatchlist(){
 drawWatchTopics();renderWatchlistPanel(watchStatusScope());
 document.getElementById("watchlist-form")?.addEventListener("submit",ev=>{
  ev.preventDefault();
  const input=document.getElementById("watchlist-input");
  if(input&&addWatchTopic(input.value)){input.value="";input.focus();}
 });
 document.getElementById("watchlist-filter")?.addEventListener("click",toggleWatchFilter);
 document.getElementById("watchlist-clear")?.addEventListener("click",clearWatchlist);
}

// Explicit single-version evidence only. A missing fact never means "no requirement".
const RELEASE_FACET_FIELDS={
 tag:['tags','Skill tag','Any recorded skill tag'],
 weapon:['weapons','Weapon requirement (preview)','Any recorded weapon requirement'],
 level:['equip_level','Equip level at or below','Any recorded equip level'],
};
function releaseFacetEvidence(e){
 const f=DATA.release_facets?.[e.id];
 return isChecked(e)&&f?.version===e.ver ? f : null;
}
function getReleaseFacetChoices(kind,rows){
 const field=RELEASE_FACET_FIELDS[kind][0];
 const values=new Set();
 for(const e of rows){
  const f=releaseFacetEvidence(e);if(!f||f[field]==null)continue;
  for(const v of [].concat(f[field]))values.add(v);
 }
 return Array.from(values).sort((a,b)=>kind==='level'?a-b:String(a).localeCompare(String(b)));
}
function matchesReleaseFacets(e,choices){
 const f=releaseFacetEvidence(e);
 return Object.entries(choices).every(([kind,v])=>{
  if(!v)return true;
  const observed=f?.[RELEASE_FACET_FIELDS[kind][0]];
  if(observed==null)return false;
  return kind==='level'?Number.isInteger(observed)&&observed<=Number(v):Array.isArray(observed)&&observed.includes(v);
 });
}
function drawReleaseFacetControls(view,cat,scope){
 if(view!=='p100')return {};
 const group=document.getElementById('release-facets-p100');if(!group)return {};
 const params={};
 const kinds=cat==='Skills'?['tag','weapon']:cat==='Weapons'?['level']:[];
 const rows=scope.filter(e=>matchesLedgerCategory(e,cat));
 for(const [kind,[_field,label,empty]] of Object.entries(RELEASE_FACET_FIELDS)){
  const select=document.getElementById('facet-'+kind+'-p100');const wrapper=select.closest('label');
  const values=kinds.includes(kind)?getReleaseFacetChoices(kind,rows):[];
  wrapper.hidden=!values.length;
  if(!values.length){select.value='';select.dataset.options='';select.replaceChildren();continue;}
  const signature=JSON.stringify(values);
  if(select.dataset.options!==signature){
   const previous=select.value;
   select.replaceChildren(new Option(empty,''),...values.map(v=>new Option(kind==='level'?'Level '+v:String(v),String(v))));
   select.value=values.map(String).includes(previous)?previous:'';
   select.dataset.options=signature;
  }
  if(!select.getAttribute('aria-label'))select.setAttribute('aria-label',label);
  params[kind]=select.value;
 }
 group.hidden=!kinds.some(k=>!document.getElementById('facet-'+k+'-p100').closest('label').hidden);
 return params;
}
// Launch fixes are separate from the original balance notes and their amendments.
const launchFixes=new Map([
 ['p100-sk-sys3-earthquake','If your Aftershocks hit for zero at launch, try Earthquake again. GGG fixed the missing damage.'],
 ['p100-rev1210-ravenous-swarm','Moving too far from a swarm could turn the skill off. GGG fixed that bug, so you can move on to the next pack.'],
 ['p100-lg-1','In a party? You can leave a Conqueror mission during preparation. The Commander spoils window now closes when you take everything. GGG also fixed Atlas auto-navigation for castle faction influence.']
]);
const dec12LaunchFixes=new Map([
 ['p100-sk-new-shroud','Shroud temporarily cannot kill enemies with Hits or inflict damaging ailments.'],
 ['p100-rev1210-fairgraves-curse','Spectral Fire from this bow can no longer Ignite. The magnitude modifiers shown here are unchanged.']
]);
const hotfix9Notes=new Map([
 ["Blazing Vortex","Returning projectiles copied by Blazing Vortex dealt no damage in this hotfix."],
 ["Tornado Shot","Returning projectiles copied by Tornado Shot’s tornadoes dealt no damage in this hotfix."],
 ["Fragmentation Rounds","Fixed extra explosions when Fragmentation Rounds consumes Freeze."]
]);
function renderHotfix9(name){
 const hotfix=hotfix9Notes.get(name);
 return hotfix?'<p class="launch-fix" data-hotfix-9><a class="entity-link" href="https://pathofexile2.com/community/post/7232" target="_blank" rel="noopener noreferrer">1.0.0 Hotfix 9 ↗</a> '+esc(hotfix)+'</p>':'';
}
const HOTFIX_100B_2_SOURCE='https://pathofexile2.com/community/post/9380';
const HOTFIX_100B_SOURCE='https://pathofexile2.com/community/post/8957';
const PATCH_100B_SOURCE='https://pathofexile2.com/community/post/8442';
const patch100bNotes=new Map([
 ['p100-mech-6','The Festering Wounds debuff from extracting Impale from a Poisoned enemy lasts 8 seconds now. The 4-second duration below is from the launch patch.'],
 ['p100-lg-1','Varric can give the missing Act 3 missions, the Troops slider works when you have recruits, and you can re-enter Conquerors battles. See the patch for the full list.'],
 ['p100-sk-sys3-forge-hammer','Fissure Aftershocks no longer use the first hit’s damage. The intended Aftershock damage penalty now applies.'],
 ['p100-sk-new-viper-s-bite','Viper’s Bite now costs Mana. The patch notes do not list the amount.'],
 ['p100-sk-new-eclipse','The Assassin’s Dark Fortune Darkness Regeneration now gives Eclipse Glory.'],
 ['p100-sk-sys6-parry','Parrying immediately after using a skill from Ready Stance no longer prevents the stance benefit.'],
 ['p100-keystone-embrace-the-night','Embrace the Night no longer prevents Honour loss in the Trial of the Sekhemas.'],
 ['sg-54597f30b9898a9e','Break Posture is no longer deleted when you change areas.'],
 ['p100-rev1210-ravenous-swarm','Ravenous Swarm keeps attacking when your weapon grants extra gem levels.']
]);
const patch100bItemNotes=new Map([
 ["unique:atsak-s-sight:regular",["Atsak's Sight","Removed an unintended granted skill. At the time, GGG planned to change Poison from Critical Hits to Ambushing Hits."]],
 ['unique:prism-of-belief:regular',['Prism of Belief','Fixed skills added in 1.0 and Rhoa Mount not being able to roll on this Unique Jewel.']],
 ['base:crimson-amulet:regular',['Crimson Amulet','Fixed amulets from the Forged in Blood quest encounter only dropping at Normal rarity.']]
]);
const hotfix100b2Notes=new Map([
 ['p100-lg-1','Vampiric now only works on Conquerors Troops in your army.'],
 ['p100-end-1','Fixed missing Atlas Passive Skill Points after kills of the Arbiter of Divinity and the Arbiter of Ash.'],
 ['p100-sup-new-skitterbots','Fixed a crash involving Skitterbots.'],
 ['p100-uni-2-the-hallowed-monarch','Fixed a crash when using the Holyflame Link skill granted by this helmet.']
]);
function findItemPatch100b(id,name){
 if(id==='unique:the-hallowed-monarch:regular'&&name==='The Hallowed Monarch')
  return {text:hotfix100b2Notes.get('p100-uni-2-the-hallowed-monarch'),url:HOTFIX_100B_2_SOURCE,label:'1.0.0b Hotfix 2 ↗'};
 const note=patch100bItemNotes.get(id);
 return note?.[0]===name?{text:note[1],url:PATCH_100B_SOURCE}:null;
}
function renderLaunchFix(id,name,version){
 if(version==='1.0.0'&&id==='p100-sk-new-cyclone'&&name==='Cyclone')
  return '<p class="launch-fix" data-hotfix-100c-4><a class="entity-link" href="https://pathofexile2.com/community/post/15301" target="_blank" rel="noopener noreferrer">1.0.0c Hotfix 4 ↗</a> Cyclone no longer ignores chilled ground. GGG also fixed missing visual effects.</p>';
 if(version==='1.0.0'&&id==='p100-sk-new-eviscerate'&&name==='Eviscerate')
  return '<p class="launch-fix" data-hotfix100b><a class="entity-link" href="'+HOTFIX_100B_SOURCE+'" target="_blank" rel="noopener noreferrer">1.0.0b Hotfix ↗</a> GGG fixed a game crash when using Eviscerate.</p>';
 const patch=version==='1.0.0'?patch100bNotes.get(id):null;
 const latestPatch=patch?'<p class="launch-fix" data-patch-100b><a class="entity-link" href="'+PATCH_100B_SOURCE+'" target="_blank" rel="noopener noreferrer">1.0.0b patch ↗</a> '+esc(patch)+'</p>':'';
 const fix=version==='1.0.0'?hotfix100b2Notes.get(id):null;
 const latestFix=fix?'<p class="launch-fix" data-hotfix-100b-2><a class="entity-link" href="'+HOTFIX_100B_2_SOURCE+'" target="_blank" rel="noopener noreferrer">1.0.0b Hotfix 2 ↗</a> '+esc(fix)+'</p>':'';
 return latestFix+latestPatch+renderPriorLaunchFix(id,name,version);
}
function renderPriorLaunchFix(id,name,version){
 const latest=version==='1.0.0'?renderHotfix9(name):'';
 if(latest)return latest;
 if(id==='p100-gear-unique-igniferis')return '<p class="launch-fix"><a class="entity-link" href="https://pathofexile2.com/community/post/2941#:~:text=Igniferis%20now%20once%20again" target="_blank" rel="noopener noreferrer">1.0.0 Hotfix 5 ↗</a> Temporary Hotfix 5: Every 4 seconds, recover 1 Life for every 0.2 Life Recovery per second from Regeneration. This was the temporary rate before 1.0.0c.</p>';
 const recent=dec12LaunchFixes.get(id);
 if(recent)return '<p class="launch-fix"><a class="entity-link" href="https://pathofexile2.com/community/post/2895" target="_blank" rel="noopener noreferrer">1.0.0 Hotfix 4 ↗</a> '+esc(recent)+'</p>';
 const text=launchFixes.get(id);
 return text?'<p class="launch-fix" data-hotfix-3><a class="entity-link" href="https://pathofexile2.com/community/post/2591" target="_blank" rel="noopener noreferrer">1.0.0 Hotfix 3 ↗</a> '+esc(text)+'</p>':'';
}

function renderReleaseFacetEvidence(e){
 // Tornado already has a Search-only card. Show its patch-confirmed tags there
 // without adding it to the patch table, facets, or Gemling's alternate quality row.
 const tornado=e.id==='sg-5c4d7b110c76e093'&&e.entity==='Tornado'&&e.ver==='1.0.0'&&e.cat==='Skills'&&e.steamOnly===true;
 const f=tornado?{tags:['Fire','Cold','Lightning'],source_kind:'official-notes',url:'https://pathofexile2.com/community/post/683/comment/1831#:~:text=Now%20has%20Fire%2C%20Cold%20and%20Lightning%20tags'}:releaseFacetEvidence(e);
 if(!f)return '';
 let values=[];
 if(f.tags?.length)values.push((f.tags.length===1?'Recorded tag: ':'Recorded tags: ')+f.tags.join(', '));
 if(f.weapons?.length)values.push('Weapon requirement: '+f.weapons.join(' or '));
 if(Number.isInteger(f.equip_level))values.push('Equip level: '+f.equip_level);
 if(!values.length)return '';
 const source=f.source_kind==='preview-card'?'Prelaunch gem card':f.source_kind==='official-notes'?'GGG’s 1.0 patch notes':'English 1.0 patch mirror';
 return '<p class="source-line">'+esc(values.join(' · '))+' · <a href="'+esc(f.url)+'" target="_blank" rel="noopener noreferrer">'+esc(source)+' ↗</a></p>';
}

// Patch CSV export: uses the current filters, not the current page of results.
function csvCell(value){
 const val=String(value??'');
 // Quoting alone does not prevent formula execution in spreadsheets.
 const safe=/^[\s\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]*[=+\-@＝＋－＠]/u.test(val)||/^[\t\r\n]/.test(val)?"'"+val:val;
 return '"'+safe.replaceAll('"','""')+'"';
}
function safePatchExportUrl(value){
 if(typeof value!=='string'||/[\u0000-\u0020\u007f]/.test(value))return '';
 try{
  const parsed=new URL(value);
  if(parsed.protocol!=='https:'||parsed.username||parsed.password||parsed.port)return '';
  if(parsed.hostname==='kingofcasuals.github.io'&&parsed.pathname==='/'&&!parsed.search&&parsed.hash)return parsed.href;
  if(parsed.hostname==='poe2db.tw'&&/^\/us\/Version_/.test(parsed.pathname))return parsed.href;
  if((parsed.hostname==='pathofexile2.com'||parsed.hostname==='www.pathofexile2.com')&&/^\/community\/post\/\d+\/?$/.test(parsed.pathname))return parsed.href;
  if(parsed.hostname==='www.pathofexile.com'&&/^\/forum\/view-thread\/\d+/.test(parsed.pathname))return parsed.href;
  if(parsed.hostname==='store.steampowered.com'&&/^\/news\/app\/2694490\/view\/\d+/.test(parsed.pathname))return parsed.href;
 }catch{}
 return '';
}
function patchExportCoverage(row){
 const coverage=numericCoverage(row);
 if(coverage==='complete')return 'Full properties indexed';
 if(coverage==='partial')return 'Partial properties indexed';
 if(isPendingProperties(row))return 'Name checked; full properties pending';
 return 'Patch note only';
}
function makePatchCsv(rows){
 const header=['patch','category','entity','verdict','source_status','properties_coverage','guide_url','patch_notes_url'];
 const values=rows.filter(isChecked).map(row=>[row.ver,row.cat,row.entity,ledgerVerdict(row),row.source_status,
  patchExportCoverage(row),safePatchExportUrl(cleanShareLink(row.id)),
  safePatchExportUrl(row.notes_revision?.primary_verified?row.notes_revision.official_url:row.source_url)]);
 return '\ufeff'+[header,...values].map(record=>record.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
function updatePatchExport(rows){
 const button=document.getElementById('export-checked-p100'),help=document.getElementById('export-help-p100');
 if(!button||!help)return;
 const checked=rows.filter(isChecked);
 button.disabled=!checked.length;
 help.textContent=checked.length
  ? `${checked.length} documented ${checked.length===1?'result':'results'} across all pages. Sources include English mirrors; gem stat tables and drafts are excluded.`
  : 'No documented results match.';
 button.onclick=checked.length?()=>{
  const link=document.createElement('a');
  const url=URL.createObjectURL(new Blob([makePatchCsv(checked)],{type:'text/csv;charset=utf-8'}));
  link.href=url;
  link.download='king-of-casuals-1x-checked-patch-matches.csv';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 }:null;
}

function updateQuickPatchCategories(selected){
 document.querySelectorAll('#p100-category-tabs button').forEach(button=>{
  const active=button.dataset.category===selected;
  button.classList.toggle('active',active);
  button.setAttribute('aria-pressed',String(active));
 });
}
const ascendancyPointIndexes=new Map();
function matchingAscendancyPoints(raw){
 const version=explicitLedgerSearchVersion(raw);
 if(version&&!['1.0.0','1.0.1'].includes(version))return [];
 const current=version!=='1.0.0';
 const token=version&&ledgerSearchVersionToken(raw);
 const query=normalizeLedgerSearch(token?raw.slice(0,token.index)+token[1]+raw.slice(token.index+token[0].length):raw);
 if(!query)return [];
 if(!ascendancyPointIndexes.has(current)){
  const index=document.getElementById(current?'ascendancy-search':'ascendancy-search-archive').content.textContent;
  ascendancyPointIndexes.set(current,JSON.parse(index).flatMap(([base,asc,points])=>points.map(([id,name,stats])=>{
   const title=normalizeLedgerSearch(name),group=normalizeLedgerSearch(base+' '+asc);
   const terms=title+' '+group,words=ledgerWords(terms);
   return {id,name,stats,base,asc,title,group,terms,words,current};
  })));
 }
 const ascendancyPoints=ascendancyPointIndexes.get(current);
 const tokens=ledgerWords(query.replace(/\bpassive skill points?\b/g,'passive points'));
 const groupQuery=query.replace(/\b(?:ascendan(?:cy|cies)|ascenden(?:cy|cies)|passives?|points?|nodes?)\b/g,' ').replace(/\s+/g,' ').trim();
 const hits=ascendancyPoints.filter(p=>p.id===query||tokens.every(t=>searchTokenMatches(p.words,p.terms,t)));
 if(!hits.length&&groupQuery!==query&&(groupQuery||/\bascend[ae]n/.test(query))){
  for(const p of ascendancyPoints)if(!groupQuery||[normalizeLedgerSearch(p.base),normalizeLedgerSearch(p.asc),p.group].includes(groupQuery))hits.push(p);
 }
 const rank=p=>p.id===query||p.title===query||query.endsWith(' '+p.title)?0:p.title.startsWith(query)?1:p.base==='Shadow'||p.base==='Duelist'?2:3;
 return hits.sort((a,b)=>rank(a)-rank(b)||a.asc.localeCompare(b.asc)||a.name.localeCompare(b.name));
}
function pointResults(points){
 const clean=line=>line.replace(/\[([^\]|]+)(?:\|([^\]]+))?\]/g,(_,id,alias)=>alias||id).replace(/<(underline)>\{([^{}]+)\}(?:<\/\1>)?/g,(_,tag,value)=>value);
 const current=points[0]?.current!==false;
 const label=current?'GGG 1.0.1 tree export':'GGG archived 1.0 preview';
 return '<section class="patch-block"><div class="patch-header"><h3>Ascendancy points · '+label+'</h3></div><div class="entry-list asc-points">'+points.map(({id,name,base,asc,stats})=>{
  const choices=(current?OFFICIAL_PREVIEW_OPTIONS_101:OFFICIAL_PREVIEW_OPTIONS)[id]?.[1].length;
  const text=choices?'View '+choices+' choices':stats.map(clean).join(' · ');
  return `<div class="entry-row" data-eid="point-${id}"><div class="asc-point">
   <div><strong>${esc(name)}</strong><div class="source-tag">${esc(base)} · ${esc(asc)} · #${id}</div>
   <div>${esc(text)}</div></div>
   <a class="btn" href="#passive-node${current?'-101':''}=${id}" aria-label="View ${esc(name)} · ${esc(asc)} · #${id}">View point →</a>
  </div></div>`;
 }).join('')+'</div></section>';
}

const HISTORY_SKILL_NOTES=Object.freeze({
 'wardbound minions':['history-1-0-wardbound-minions','Wardbound Minions'],
 'archon of chayula':['history-1-0-archon-of-chayula','Archon of Chayula']
});
// Exact shortcuts to official History notes, not extra ledger or catalogue entries.
const HISTORY_HOTFIX_NOTES=Object.freeze({
 'grip of kulemak':['history-grip-of-kulemak-100c','Grip of Kulemak','Unique Items','1.0.0c patch',['1.0.0c']],
 'mutable star':['history-100b-mutable-star','The Mutable Star','Unique Items','1.0.0b Hotfix'],
 'conduit of the stormy seas':['history-100b-stormy-seas','Conduit of the Stormy Seas','Classes & Ascendancies','1.0.0b Hotfix'],
 'conquerors battles':['history-100b-conqueror-retry','Conquerors battles','Endgame & League','1.0.0b Hotfix'],
 'vampiric':['history-100b-vampiric','Vampiric (Conquerors Troops)','Endgame & League','1.0.0b Hotfix 2'],
 'third weapon set':['history-100b-third-weapon-set','third weapon set passives','Core Mechanics & Tree','1.0.0b Hotfix 2'],
 'trialmaster':['history-100b-trialmaster','The Trialmaster','Endgame & League','1.0.0b Hotfix 2'],
 'holyflame link':['history-100b-holyflame-link','Holyflame Link','Skills','1.0.0b Hotfix 2'],
 'burning monolith':['history-100b-burning-monolith','The Burning Monolith','Endgame & League','1.0.0b Hotfix 3']
});
// Official issue shortcuts are informational, not patch or catalogue profiles.
const HISTORY_KNOWN_ISSUES=Object.freeze({
 'upcoming changes':['history-upcoming-11223','Upcoming changes'],
 'upcoming path of exile 2 changes':['history-upcoming-11223','Upcoming changes'],
 'path of exile 2 full release what we are working on':['history-upcoming-11223','Upcoming changes'],
 'ps5 couch co op':['history-upcoming-11223','PS5 couch co-op'],
 'ps5 couch coop':['history-upcoming-11223','PS5 couch co-op'],
 'ps5 dual account couch co op':['history-upcoming-11223','PS5 couch co-op'],
 'known issues':['history-known-issues-11087','all five issues'],
 'sevira':['history-known-sevira-reaper','Sevira and The Reaper'],
 'sevira sovereign of silas':['history-known-sevira-reaper','Sevira and The Reaper'],
 'the reaper':['history-known-sevira-reaper','Sevira and The Reaper'],
 'the reaper challenge':['history-known-sevira-reaper','Sevira and The Reaper'],
 'flotsam':['history-known-flotsam','Flotsam Map'],
 'flotsam map':['history-known-flotsam','Flotsam Map'],
 'logbook':['history-known-logbooks','Logbooks'],
 'logbooks':['history-known-logbooks','Logbooks'],
 'demon magus':['history-known-demon-magus','Demon Magus and Raging Spirits'],
 'raging spirits':['history-known-demon-magus','Demon Magus and Raging Spirits'],
 'the natural order':['history-known-natural-order','The Natural Order'],
 'natural order':['history-known-natural-order','The Natural Order']
});
const HISTORY_100C_FIXES=Object.freeze({
 'history-upcoming-11223':'history-100c-ps5-coop',
 'history-known-sevira-reaper':'history-100c-sevira',
 'history-known-demon-magus':'history-100c-demon-magus'
});
function renderLedgerPatchExplanation(row,skillPatchScope){
 if(skillPatchScope)return renderSkillPatchScope(skillPatchScope);
 const gear=row.cat==='Weapons'||row.cat==='Unique Items';
 const take=row.plain?(gear?row.plain:playerEvidenceCopy(row.delta)):'';
 const intro=take?'<div class="plain-take"><strong>'+(gear?'What it means:':'Exact change:')+'</strong> '+linkedNames(take,row.entity)+'</div>':'';
 if(wasNameOnly(row)&&numericCoverage(row))return intro+'New announcement; see the indexed properties below.';
 const detail=playerEvidenceCopy(row.detail);
 // Keep every distinct follow-up, including unknown fields and limits of the evidence.
 // The preview outside this panel remains intact for someone who never opens Details.
 return intro+(take.trim()&&take.trim()===detail.trim()?'':linkedNames(detail,row.entity));
}
function renderPatchPage(viewKey,opts={}) {
  const container = document.getElementById('container-' + viewKey);
  const rawQuery = document.getElementById('search-' + viewKey)?.value || '';
  const q = normalizeLedgerSearch(rawQuery);
  const catSel = document.getElementById('cat-' + viewKey)?.value || 'ALL';
  const verSel = document.getElementById('ver-' + viewKey)?.value || 'ALL';
  const vFilter = pageVerdicts[viewKey] || 'ALL';
  document.querySelectorAll(`[data-vgroup="${viewKey}"] button.chip`).forEach(chip=>{
   chip.classList.toggle('active',chip.dataset.v===vFilter);
   chip.setAttribute('aria-pressed',String(chip.dataset.v===vFilter));
  });
  if(viewKey==='p100')updateQuickPatchCategories(catSel);

  let allowedPatches = [];
  if (viewKey === 'p100') allowedPatches = getFullReleasePatches().filter(p=>verSel==='ALL'||p.ver===verSel).map(p=>p.ver);
  else if (viewKey === 'archive') allowedPatches = verSel==='LEGACY050' ? ['0.5.5','0.5.0'] : DATA.patches.filter(p=>!isFullReleaseVersion(p.ver)&&(verSel==='ALL'||p.ver===verSel)).map(p=>p.ver);
  else allowedPatches = DATA.patches.map(p => p.ver);

  const sortedPatches=DATA.patches.filter(p=>allowedPatches.includes(p.ver)).sort(comparePatchVersions);
  if(viewKey==='p100'){renderRevisionPanel(sortedPatches);renderWatchlistPanel(allowedPatches);}
  gearSummary(viewKey,catSel,allowedPatches);
  const gearFamily=viewKey==='p100'&&catSel==='Weapons'?(document.getElementById('weapon-family-p100')?.value||'ALL'):'ALL';
  const sourceFilter=document.getElementById('source-'+viewKey)?.value||'ALL';
  const onlyCheckedGems=viewKey==='global'?sourceFilter==='NUMERIC':(document.getElementById('checked-gems-'+viewKey)?.checked??false);
  const activeWatch=viewKey==='p100'&&watchOnly&&watchTopics.length>0;
  const patchScope=DATA.entries.filter(e=>allowedPatches.includes(e.ver));
  const releaseFacets=drawReleaseFacetControls(viewKey,catSel,patchScope);
  const filterKey=JSON.stringify([q,explicitLedgerSearchVersion(rawQuery),catSel,verSel,vFilter,gearFamily,releaseFacets,sourceFilter,onlyCheckedGems,activeWatch,activeWatch?watchEpoch:0]);
  // Keep patch totals, patch browsing and the official-only scope ledger-based.
  const clientRows=viewKey==='global'&&allowedPatches.includes('1.0.0')?[...steamSearchRows.values()]:[];
  const gemCategory=catSel==='Skills'||catSel==='Support Gems';
  const includeClient=(catSel==='ALL'||gemCategory)&&vFilter==='ALL'&&
   (sourceFilter==='ALL_NUMBERS'||(sourceFilter==='ALL'&&(q||gemCategory)));
  const currentSupportRows=currentSupportRowsForSearch(viewKey,catSel,vFilter,sourceFilter,q);
  const searchScope=(includeClient&&clientRows.length?patchScope.concat(clientRows):patchScope).concat(currentSupportRows);
  const eligible=searchScope.filter(e=>{
    if(activeWatch&&!watchMatchesEntry(e))return false;
    if(sourceFilter==='CHECKED'&&!isChecked(e))return false;
    if(sourceFilter==='DRAFT'&&isChecked(e))return false;
    if(sourceFilter==='PENDING'&&!isPendingProperties(e))return false;
    if(onlyCheckedGems&&!checkedGemNumbers(e))return false;
    if(sourceFilter==='ALL_NUMBERS'&&!anyVersionGemNumbers(e)&&!currentSupportHasNumbers(e))return false;
    if(!matchesLedgerCategory(e,catSel)||!matchesReleaseFacets(e,releaseFacets))return false;
    if(gearFamily!=='ALL'&&!(e.weapon_family||[]).includes(gearFamily)&&!((e.weapon_family||[]).includes('All martial weapons')&&["One-hand maces","Two-hand maces","Spears","Quarterstaves","Crossbows","Bows","Daggers","Swords","Traps","Talismans"].includes(gearFamily)))return false;
    return ledgerMatchesVerdict(e,vFilter,viewKey);
  });
  const eligibleIds=new Set(eligible.map(e=>e.id));
  // A release notice is not a patch ledger row: leave counts, sorting and history unchanged.
  const atlasHotfix=viewKey==='global'&&vFilter==='ALL'&&
    (catSel==='ALL'||catSel==='Endgame & League')&&(sourceFilter==='ALL'||sourceFilter==='CHECKED')&&
    /^(?:arbiter of (?:divinity|ash)|missing atlas passive skill points)$/.test(q)
    ?renderLaunchFix('p100-end-1','Main Atlas Passive Tree Overhaul','1.0.0'):'';
  const noteVersion=viewKey==='global'&&explicitLedgerSearchVersion(rawQuery);
  const noteVersionToken=noteVersion&&ledgerSearchVersionToken(rawQuery);
  const noteQuery=noteVersionToken
   ?normalizeLedgerSearch(rawQuery.slice(0,noteVersionToken.index)+noteVersionToken[1]+rawQuery.slice(noteVersionToken.index+noteVersionToken[0].length))
   :q;
  const noteKey=noteQuery==='chayula archon'?'archon of chayula':noteQuery;
  const historySkillNote=viewKey==='global'&&vFilter==='ALL'&&(!noteVersion||noteVersion==='1.0.0')&&
   (catSel==='ALL'||catSel==='Skills')&&(sourceFilter==='ALL'||sourceFilter==='CHECKED')&&
   Object.hasOwn(HISTORY_SKILL_NOTES,noteKey)?HISTORY_SKILL_NOTES[noteKey]:null;
  const hotfixKey=noteQuery.replace(/^the /,'');
  const hotfixRecord=Object.hasOwn(HISTORY_HOTFIX_NOTES,hotfixKey)?HISTORY_HOTFIX_NOTES[hotfixKey]:null;
  const historyHotfixNote=viewKey==='global'&&hotfixRecord&&vFilter==='ALL'&&
    (!noteVersion||(hotfixRecord[4]||['1.0.0','1.0.0b']).includes(noteVersion))&&(catSel==='ALL'||catSel===hotfixRecord[2])&&
    (sourceFilter==='ALL'||sourceFilter==='CHECKED')?hotfixRecord:null;
  const issueRecord=Object.hasOwn(HISTORY_KNOWN_ISSUES,noteQuery)?HISTORY_KNOWN_ISSUES[noteQuery]:null;
  const currentIssueTarget=issueRecord&&(issueRecord[0]!=='history-upcoming-11223'||issueRecord[1]==='PS5 couch co-op')?HISTORY_100C_FIXES[issueRecord[0]]:null;
  const knownIssue=viewKey==='global'&&issueRecord&&vFilter==='ALL'&&
   (!noteVersion||noteVersion==='1.0.0'||noteVersion==='1.0.0b'||(noteVersion==='1.0.0c'&&currentIssueTarget))&&
   catSel==='ALL'&&(sourceFilter==='ALL'||sourceFilter==='CHECKED')?issueRecord:null;
  const {scores,typoFallback}=scoresForLedgerSearch(eligible,q,searchScope,rawQuery);
  // Distinguish same-name gem results without changing the visible card.
  const isGem=e=>e.cat==='Skills'||e.cat==='Support Gems';
  const resultSource=e=>e.steamOnly||e.currentSupportOnly?sourceTagLabel(e):'Patch '+e.ver;
  const gemResultSources=new Map();
  if(viewKey==='global')for(const e of eligible){
    if(!isGem(e)||(q&&!scores.has(e.id)))continue;
    if(!gemResultSources.has(e.entity))gemResultSources.set(e.entity,new Set());
    gemResultSources.get(e.entity).add(resultSource(e));
  }
  const saved=rowPages[viewKey];
  let offset=opts.offset??(saved?.key===filterKey?saved.offset:0);
  if(opts.targetId){const ordered=sortedPatches.flatMap(pm=>DATA.entries.filter(e=>e.ver===pm.ver));const idx=ordered.findIndex(e=>e.id===opts.targetId);if(idx>=0)offset=Math.floor(idx/ROW_LIMIT)*ROW_LIMIT;}
  offset=Math.max(0,offset);rowPages[viewKey]={key:filterKey,offset};
  let shown = 0;
  let totalInScope = 0;
  const exportMatches = [];

  // A tree node is not a patch change. Give it its own heading but share the pager.
  const points=viewKey==='global'&&q&&vFilter==='ALL'&&sourceFilter==='ALL'&&
    (catSel==='ALL'||catSel==='Classes & Ascendancies')?matchingAscendancyPoints(rawQuery):[];
  if(points.length&&typoFallback)scores.clear();
  const sections=sortedPatches.slice();
  if(currentSupportRows.length)sections.unshift({ver:'1.0.1',currentSupportRoster:true});
  if(points.length){
    const exactPatch=eligible.some(e=>scores.get(e.id)===1000);
    if(exactPatch&&points[0].title!==q&&!points.some(p=>normalizeLedgerSearch(p.asc)===q||normalizeLedgerSearch(p.base)===q))sections.push(null);
    else sections.unshift(null);
  }
  const blocksHtml = sections.map(pm => {
    if(!pm){
      const page=points.slice(Math.max(0,offset-shown),Math.max(0,offset+ROW_LIMIT-shown));
      shown+=points.length;
      return page.length?pointResults(page):'';
    }
    const scopeRows = searchScope.filter(e => e.ver === pm.ver&&Boolean(e.currentSupportOnly)===Boolean(pm.currentSupportRoster));
    totalInScope += scopeRows.length;

    const matched = scopeRows.filter(e=>eligibleIds.has(e.id)&&(!q||scores.has(e.id)));
    if(catSel==='Weapons'||catSel==='Unique Items')matched.sort((a,b)=>(Number(a.verdict==='NEW')-Number(b.verdict==='NEW'))||(catSel==='Weapons'?String(a.weapon_family?.[0]||'').localeCompare(String(b.weapon_family?.[0]||'')):0)||a.entity.localeCompare(b.entity));
    if(q)matched.sort((a,b)=>scores.get(b.id)-scores.get(a.id));
    if(viewKey==='p100')for(const row of matched)exportMatches.push(row);
    const rows=matched.slice(Math.max(0,offset-shown),Math.max(0,offset+ROW_LIMIT-shown));
    shown += matched.length;
    if (rows.length === 0) return '';

    const rowsHtml = rows.map(raw => {
      const r=skillLookupDisplay(raw);
      const detailSource=isGem(r)&&gemResultSources.get(r.entity)?.size>1?', '+resultSource(r):'';
      const skillPatchScope=exactSkillPatchScope(r);
      const supportCardReference=renderSupportCardReference(r)+renderSupportIconLink(r);
      // The old Projectile Acceleration URL is still the artwork's pinned evidence, not a live player lookup.
      const detailReferences=r.id==="p100-sup-11"&&supportCardReference
        ?r.references?.filter(ref=>ref.kind!=="verified"||ref.url!=="https://poe2db.tw/us/Projectile_Acceleration_I")
        :r.id==="p100-sup-1"?r.references?.filter((ref,i,refs)=>ref.kind!=="verified"||
          refs.findIndex(other=>other.kind==="verified"&&other.url===ref.url)===i):r.references;
      const exactMaceArt=r.ver==='1.0.0'&&r.cat==='Weapons'&&isChecked(r)?
        (r.id==='p100-gear-weapon-torment-club'&&r.entity==='Torment Club'?'https://poe2db.tw/us/Torment_Club':
         r.id==='p100-gear-weapon-execratus-hammer'&&r.entity==='Execratus Hammer'?'https://poe2db.tw/us/Execratus_Hammer':''):'';
      const hasExactGear = r.cat==='Uniques & Items' &&
        (['base','unique','socketable'].includes(r.gear_kind) || /^p100-gear-(rune|item)-/.test(r.id));
      const hasExactSkill = r.cat==='Skills' &&
        (Object.hasOwn(GUIDE_ENTRY_ART_IDS,r.id) || Boolean(numericCoverage(r)) ||
         (!onlyCheckedGems&&CLIENT_NUMERIC_ROUTES.get(r.id)?.some(route=>route.build==='27351993')));
      const hasMappedItem = r.cat==='Uniques & Items' &&
        Object.hasOwn(GUIDE_ENTRY_ART_IDS,r.id);
      const rail = r.steamOnly || r.currentSupportOnly || ['p100','global'].includes(viewKey) && isChecked(r) &&
        (['Unique Items','Weapons','Support Gems'].includes(r.cat) || hasExactGear || hasMappedItem || hasExactSkill);
      const publishedMain=renderPublishedSkillDelta101(r,viewKey);
      const earlierSummary=esc(r.currentSupportOnly?r.delta:r.steamOnly?r.delta.replace('partial client properties','some stats').replace('Partial client properties','Some stats'):skillPatchScope?playerEvidenceCopy(skillPatchScope.preview):playerEvidenceCopy((r.cat==='Weapons'||r.cat==='Unique Items')?(r.verdict==='NEW'&&r.ver!=='1.0.0'&&/^new unique item$/i.test(r.delta)?'Unique item added in '+r.ver:r.delta):r.plain||r.delta));
      return `
      <div class="entry-row" data-eid="${esc(r.id)}"${r.cat==='Support Gems'?' data-support-entry':''}${rail?' data-entry-rail':''}>
        <div class="entry-main" onclick="if(!event.target.closest('button,a'))toggleGuideResult(this.parentElement)">
          <div class="e-cat">${esc(r.cat)}${r.weapon_family?.length?`<div class="source-tag">${esc(r.weapon_family.join(' / '))}</div>`:''}</div>
          <div class="e-ent"${!r.steamOnly&&Object.hasOwn(GUIDE_ENTRY_ART_IDS,r.id)?' data-has-card-thumb':''}>${!r.steamOnly&&Object.hasOwn(GUIDE_ENTRY_ART_IDS,r.id)?'<span class="card-art-thumb" data-entry-card-art="'+esc(r.id)+'"></span><div class="card-title-text">':''}${renderEntryTitle(r)}${renderReferenceHint(r)}<div class="source-tag ${r.steamOnly?'':isChecked(r)?'checked':'draft'}">${esc(sourceTagLabel(r))}</div>${!r.steamOnly&&Object.hasOwn(GUIDE_ENTRY_ART_IDS,r.id)?'</div>':''}</div>
          <div><span class="badge b-${esc(ledgerVerdict(r))}">${esc(r.currentSupportOnly?'Current data':r.steamOnly?'Game files':ledgerVerdictLabel(r))}</span></div>
          <div class="e-delta">${publishedMain||earlierSummary}</div>
          <div class="e-actions">
            ${r.steamOnly||r.currentSupportOnly?'':`<button class="icon-btn" onclick="copyDeepLink('${esc(r.id)}', event)" title="Copy direct Discord link" aria-label="Copy link to ${esc(r.entity)}">#</button>`}
            <button type="button" class="icon-btn toggle-label" aria-label="Details for ${esc(r.entity+detailSource)}" aria-expanded="false" aria-controls="entry-details-${viewKey}-${esc(r.id)}" onclick="toggleGuideResult(this.closest('.entry-row'))"></button>
          </div>
        </div>
        <div class="entry-detail" id="entry-details-${viewKey}-${esc(r.id)}"${rail?' role="region" aria-label="'+(r.cat==='Support Gems'?'Support gem details: ':r.cat==='Skills'?'Skill details: ':'Item details: ')+esc(r.entity)+'" onkeydown="handleEntryRailKey(event)"':''}>
          <div class="entry-detail-inner">
            ${rail?`<header class="entry-rail-header"><div><p>${r.currentSupportOnly?'Current support · 1.0.1':r.steamOnly?'1.0 game files':'Patch '+esc(r.ver)}</p><h3>${esc(r.entity)}</h3></div><button type="button" class="btn entry-rail-close" aria-label="Close details for ${esc(r.entity)}" onclick="toggleGuideResult(this.closest('.entry-row'),false)">Close</button></header>`:''}
            ${renderPublishedSkillDelta101(r,viewKey,"detail")}
            ${publishedMain?'<p data-skill-101-earlier-summary><strong>Earlier 1.0.0 summary:</strong> '+earlierSummary+'</p>':''}
            ${renderAnnouncedGemPatch100c(r)}
            ${r.currentSupportOnly?renderCurrentSupportRosterDetails(r):r.steamOnly?renderSteamSearchDetails(r):`${renderEntryArt(r.id)}
            ${renderLaunchFix(r.id,r.entity,r.ver)}
            ${renderExactPatchStatsLink(r,viewKey)}
            ${renderLedgerPatchExplanation(r,skillPatchScope)}${renderReleaseFacetEvidence(r)}${renderGemDetails(r)}${renderClientNumbers(r,!onlyCheckedGems)}${renderNoteRevisionDetail(r)}${renderItemGearPreview(r)}${renderEntityReferences(detailReferences,onlyCheckedGems?'':databaseGemNote(r),exactMaceArt)}${supportCardReference}${renderSkillLookup(r)}
             <div class="source-line"><strong>Source:</strong> ${esc(playerSourceStatusLabel(r.source_status))}${r.source_section?` · ${esc(r.source_section)}`:""}${r.source_passage?` · Find: ${esc(r.source_passage)}`:""} · <a href="${esc(r.source_url)}" target="_blank" rel="noopener">Source for this change ↗</a></div>
            <div style="margin-top:8px; display:flex; flex-wrap:wrap; gap:12px; font-size:11.2px;">
              <button type="button" class="btn watchlist-save" data-watch-entry="${esc(r.id)}" aria-pressed="${watchedEntryIndex(r)>=0?'true':'false'}" onclick="toggleWatchEntry('${esc(r.id)}',event)">${watchedEntryIndex(r)>=0?'Remove from watchlist':'Add to watchlist'}</button>
              <a href="#page=classes" onclick="if(plainGemCatalogueClick(event)){event.preventDefault();openClassesFromEntry(this,event)}" data-entry-classes-link style="color:var(--gold); text-decoration:none; font-weight:700;">Classes Page →</a>
              <a href="#page=analytics" data-entry-analytics-link style="color:var(--text-secondary); text-decoration:none;">Patch Analysis →</a>
              <span style="color:var(--text-muted); font-family:var(--mono); margin-left:auto;">EMP1241 · Patch ${esc(r.ver)} · #${esc(r.id)}</span>
            </div>`}
            ${renderSupportSocketReference(r)}
            ${!onlyCheckedGems&&r.ver==='1.0.0'&&(r.cat==='Skills'||r.cat==='Support Gems')?`<p hidden class="source-line" data-current-gem-engraving="${esc(r.entity)}"></p>`:''}
          </div>
        </div>
      </div>
      `;
    }).join('');

    return `
      <section class="patch-block">
        ${pm.currentSupportRoster?'<div class="patch-header" data-current-support-roster-heading><h3>Current support gems · 1.0.1</h3></div>':rows.every(r=>r.steamOnly)?'<div class="patch-header"><h3>From the 1.0 game files</h3></div>':`<div class="patch-header">
          <div class="patch-title-wrap">
            <h3>
              <span class="ver-pill">${esc(pm.ver)}</span>
              <span>${esc(pm.name)}</span>
              <span class="tier-pill">${esc(pm.tier)}</span>
              <span class="emp-mini-stamp">EMP1241</span>
            </h3>
            <div style="font-size:11.8px; color:var(--text-muted); margin-top:3px;"><span class="release-date">${esc(releaseDateLabel(pm))}</span>${notesDateLabel(pm)?`<span class="release-notes">${esc(notesDateLabel(pm))} · </span>`:""}${rows.length} displayed entries</div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px">${pm.official_notes_url?`<a class="btn" href="${esc(pm.official_notes_url)}" target="_blank" rel="noopener noreferrer">Official notes ↗</a>`:""}<a class="btn" href="${esc(pm.source_url)}" target="_blank" rel="noopener noreferrer">${pm.official_notes_url?"English mirror":"Source notes"} ↗</a></div>
        </div>
        <details class="patch-summary-roll">
          <summary><span>Patch ${esc(pm.ver)} Executive Overview</span><span class="summary-date">${esc(releaseDateLabel(pm))}</span></summary>
          <p>${esc(pm.summary)}</p>
        </details>`}
        <div class="entry-cols-head">
          <div>Category</div>
           ${rows.some(r=>r.steamOnly||r.currentSupportOnly)?'<div>Name</div><div>Record</div><div>Details</div>':'<div>What Changed</div><div>Verdict</div><div>Key change (old → new)</div>'}
          <div style="text-align:right;">Link / Details</div>
        </div>
        <div class="entry-list">${rowsHtml}</div>
      </section>
    `;
  }).join('');

  const page=Math.floor(offset/ROW_LIMIT)+1,pages=Math.max(1,Math.ceil(shown/ROW_LIMIT));
  const pager=(atEnd=false)=>pages>1?`<nav class="result-pager"${atEnd?"":" tabindex=\"-1\""} aria-label="Result pages${atEnd?" at end":""}: Page ${page} of ${pages}"><button class="btn" type="button" ${page===1?'disabled':''} onclick="changeResultPage('${viewKey}',${offset-ROW_LIMIT})">← Previous${viewKey==='global'?' results':''}</button><span>Page ${page} of ${pages} · ${shown} matches</span><button class="btn" type="button" ${page>=pages?'disabled':''} onclick="changeResultPage('${viewKey}',${offset+ROW_LIMIT})">Next${viewKey==='global'?' results':''} →</button></nav>`:'';
  const noMatchQuery=viewKey==='global'?rawQuery.trim():'';
  const defaultArchiveSearch=viewKey==='archive'&&location.hash==='#page=archive'&&Boolean(q)&&
    verSel==='ALL'&&catSel==='ALL'&&vFilter==='ALL';
  const clearArchiveSearchFilters=viewKey==='archive'&&location.hash==='#page=archive'&&Boolean(q)&&
    (verSel!=='ALL'||catSel!=='ALL'||vFilter!=='ALL');
  const clearSearchFilters=clearArchiveSearchFilters||Boolean(noMatchQuery&&(catSel!=='ALL'||vFilter!=='ALL'||sourceFilter!=='ALL'||onlyCheckedGems));
  const searchOut=(label,scope='')=>'<a class="btn" target="_blank" rel="noopener noreferrer" href="https://www.google.com/search?q='+encodeURIComponent((scope?'site:'+scope+' ':'')+noMatchQuery)+'">'+label+' ↗</a>';
  const uniqueDaggers=viewKey==='global'&&/^(?:(?:uniq|unique)s? daggers?|daggers? (?:uniq|unique)s?)$/.test(q);
  const daggerLink='<button class="btn btn-gold" type="button" data-search-items>View Unique daggers in Item catalogue</button>';
  if(blocksHtml)container.innerHTML=(uniqueDaggers?'<div class="guide-empty-links">'+daggerLink+'</div>':'')+pager()+blocksHtml+pager(true);
  else if(uniqueDaggers||noMatchQuery&&!clearSearchFilters){
    container.innerHTML=`<div class="guide-empty-results search-miss">
      <strong>${atlasHotfix||historySkillNote||historyHotfixNote||knownIssue?'No other matching patch records.':'No matching patch changes.'}</strong>
      <div class="guide-empty-links">
        ${uniqueDaggers?daggerLink:'<button class="btn btn-gold" type="button" data-search-items>Search all items</button>'}
        <button class="btn" type="button" onclick="resetEmptyResults('global')">Reset</button>
      </div>
      ${atlasHotfix||historySkillNote||historyHotfixNote||knownIssue?'':'<p class="release-notes" data-search-coverage-note>This guide may not cover every change.</p>'}
      ${!uniqueDaggers&&!atlasHotfix&&!historySkillNote&&!historyHotfixNote&&!knownIssue&&(!noteVersion||noteVersion==='1.0.1')?'<p>Looking for a passive? <a class="btn" id="global-current-tree-link" href="#passive-export-viewer-101">Browse the current tree</a></p>':''}
      <details><summary>Search other sites</summary>
        <div class="guide-empty-links">${searchOut('Search PoE2DB','poe2db.tw')}${searchOut('Search Icy Veins','icy-veins.com')}${searchOut('Search Google')}</div>
      </details>
    </div>`;
  }else{
    const message=historySkillNote||historyHotfixNote||knownIssue?'No other matching patch records.':clearArchiveSearchFilters?'No archived changes match this search with these filters.':clearSearchFilters?'No patch changes match this search with these filters.':defaultArchiveSearch?'No archived changes match this search. This archive covers selected Early Access changes.':'No patch entries match these filters. Clear them to search the full archive.';
    container.innerHTML=`<div class="guide-empty-results${clearSearchFilters?' filtered-search-miss':''}"><span>${message}</span> <button class="btn btn-gold" type="button">${clearSearchFilters?'Clear filters':'Reset'}</button></div>`;
    container.querySelector('button').onclick=()=>resetEmptyResults(viewKey,{keepQuery:clearSearchFilters});
  }
  if(container.querySelector('[data-entry-card-art]')){
   container.insertAdjacentHTML('afterbegin','<p class="card-art-credit">Artwork: Grinding Gear Games · Sources and versions in Details.</p>');
   observeEntryCardArt(container);
  }else pruneCardArt();
  if(atlasHotfix)container.insertAdjacentHTML('afterbegin',atlasHotfix);
  if(historySkillNote){
   const [id,name]=historySkillNote;
   container.insertAdjacentHTML('afterbegin','<p class="launch-fix" data-history-skill-note><a class="entity-link" href="#'+id+'">See the 1.0 patch note for '+name+' →</a></p>');
  }
  if(historyHotfixNote){
   const [id,name,,patch]=historyHotfixNote;
   container.insertAdjacentHTML('afterbegin','<p class="launch-fix" data-history-hotfix-note><a class="entity-link" href="#'+esc(id)+'">See the '+esc(patch)+' note for '+esc(name)+' →</a></p>');
  }
  if(knownIssue){
   const [id,name]=knownIssue;
   const current=(!noteVersion||noteVersion==='1.0.0c')?currentIssueTarget:null;
   const label=current?'Fixed in 1.0.0c: ':id==='history-upcoming-11223'?'Announced, not confirmed live: ':'Known issue: ';
   container.insertAdjacentHTML('afterbegin','<p class="launch-fix" data-history-known-issue><a class="entity-link" href="#'+esc(current||id)+'">'+label+esc(name)+' →</a></p>');
  }
  const catalogueLink=container.querySelector('[data-search-items]');
  if(catalogueLink)catalogueLink.onclick=()=>{
    const search=document.getElementById('search-global');
    changeItemCatalogue({scope:'items',q:search.value,version:uniqueDaggers?'current':'all'});
    search.focus();
  };
  if(catalogueLink&&viewKey==='global'&&!blocksHtml&&!uniqueDaggers&&!clearSearchFilters&&
     !atlasHotfix&&!historySkillNote&&!historyHotfixNote&&!knownIssue&&!noteVersion)
   showExactCatalogueHint(catalogueLink,rawQuery);
  if(viewKey==='p100'){updatePatchExport(exportMatches);rememberWatchlistFilters();}
  if(viewKey==='global'){
   // Keep edits on either side of Back/Forward. An unchanged restoration must keep its opener.
   if(location.hash==='#page=search-roadmap'&&history.state?.currentSupportEditedSearch&&!history.state.globalSearchVisit)
    rememberGlobalSearchVisit();
   const visit=history.state?.globalSearchVisit;
   const snapshot=visit&&globalSearchVisits.get(visit.key);
   if(snapshot&&(snapshot.values[0]!==rawQuery||snapshot.page?.key!==filterKey||snapshot.page?.offset!==offset))
    rememberGlobalSearchVisit(null,opts.offset==null?null:offset>snapshot.page.offset?'next':'previous');
   const summary=document.getElementById('global-scope-summary');
   const numbers=patchScope.filter(checkedGemNumbers);
   const complete=numbers.filter(e=>numericCoverage(e)==='complete').length;
   const anyNumbers=sourceFilter==='ALL_NUMBERS';
   const allNumeric=patchScope.filter(anyVersionGemNumbers).length+clientRows.length+[...currentSupportSearchRows.values()].filter(currentSupportHasNumbers).length;
   container.classList.toggle('plain-typed-patch-query',Boolean(q)&&catSel==='ALL'&&vFilter==='ALL'&&sourceFilter==='ALL'&&!explicitLedgerSearchVersion(rawQuery));
   summary.dataset.fullCopy=patchScope.length+' patch records total · '+patchScope.filter(isChecked).length+' documented · '+numbers.length+' gems with GGG patch-note values · '+allNumeric+' gem records with numbers from any version.'+
    (includeClient&&clientRows.length?' The total with numbers includes '+clientRows.length+' gems from the 1.0 game files, separate from the patch notes.':'')+
    (' '+currentSupportSearchRows.size+' additional current 1.0.1 support references are separate from patch records. Choose Support Gems to browse.')+
    (onlyCheckedGems?' Patch notes include earlier versions: '+(numbers.length-complete)+' partial, '+complete+' complete. For numbers from the game files, choose “Gems with numbers (any version).” '+(shown?'Open Details, then the patch-note numbers.':'Show documented records to include other categories.'):'')+
    (anyNumbers?' Includes numbers from patch notes and game files. Open Details to check the version. Older files don’t tell you the 1.0 values.':'');
   summary.lastElementChild.hidden=!onlyCheckedGems&&!anyNumbers;
   layoutHomeExactSearch();
  }
  const gemsStatus=document.getElementById('checked-gems-status-'+viewKey);
  if(gemsStatus){
   gemsStatus.hidden=!onlyCheckedGems;
   if(onlyCheckedGems){
    const rows=patchScope.filter(checkedGemNumbers);
    const complete=rows.filter(e=>numericCoverage(e)==='complete').length;
    const singlePatch=allowedPatches.length===1;
    const selected=singlePatch?'Patch '+allowedPatches[0]+(isFullReleaseVersion(allowedPatches[0])?'':' (historical)'):'Selected patches';
    const scope=singlePatch?'in this patch':'across these patches';
    const coverage=rows.length?rows.length+(rows.length===1?' gem':' gems')+' with numbers from patch notes ('+(rows.length-complete)+' partial, '+complete+' complete) '+scope:'No gems with numbers from patch notes '+scope;
    const narrowed=Boolean(rawQuery.trim()||catSel!=='ALL'||vFilter!=='ALL'||gearFamily!=='ALL'||!['ALL','CHECKED'].includes(sourceFilter)||activeWatch||Object.values(releaseFacets).some(Boolean));
    const result=narrowed?' Current filters: '+shown+(shown===1?' matching gem.':' matching gems.'):'';
    const hint=shown?' Open Details, then the patch-note numbers.':rows.length?' Clear a filter to see other gems.':' Uncheck the filter to see the other patch entries.';
    const evidence=rows.length?' A record may show just one number, such as a tier, a cost or an older value.':'';
    gemsStatus.textContent=selected+': '+coverage+'.'+evidence+result+hint;
   }
  }
  const countEl = document.getElementById('count-' + viewKey);
  if (countEl) countEl.textContent = shown?`Showing ${offset+1}–${Math.min(offset+ROW_LIMIT,shown)} of ${shown} matches${activeWatch?' · My watchlist':''}${typoFallback&&!points.length?' · Close names (possible typo)':''}`:activeWatch?'0 matches · My watchlist':'0 matches';
}

function changeResultPage(key,offset){
 renderPatchPage(key,{offset});
 const results=document.getElementById('container-'+key);
 // Rendering replaced the activated pager button; resume at the new page controls.
 results?.querySelector('.result-pager[tabindex="-1"]')?.focus({preventScroll:true});
 if(!results)return;
 // The sticky bar can change before ResizeObserver updates scroll-padding.
 const top=window.scrollY+results.getBoundingClientRect().top-globalSearchViewportTop()-8;
 window.scrollTo({top,behavior:'auto'});
}

function renderUntouched() {
  document.getElementById('untouched-grid').innerHTML = DATA.untouched.map(u => `
    <div class="untouched-card">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
        <span style="font-size:11px; color:var(--gold); font-family:var(--mono); font-weight:700;">${esc(u.cat)}</span>
        <span class="badge b-UNTOUCHED">NOTE</span>
      </div>
      <h4>${esc(u.name)}</h4>
      <p>${esc(u.note)}</p>
    </div>
  `).join('');
}

function patchChartHistory() {
  return DATA.patches.filter(p=>!p.archive_only).sort(comparePatchVersions).reverse();
}
let pinnedPatchCoverageVersion=null;
function renderPatchCoverageChart() {
  const host=document.getElementById('chart-volatility');
  const scaleNote=document.getElementById('patch-chart-scale');
  if(!host||!scaleNote)return;
  const chrono=patchChartHistory();
  const verdicts=['NEW','BUFF','REWORK','MIXED','NERF','REMOVED','LISTED'];
  const colors={NEW:'#38bdf8',BUFF:'#22c55e',REWORK:'#f59e0b',MIXED:'#fb923c',NERF:'#ef4444',REMOVED:'#c084fc',LISTED:'#94a3b8'};
  const fmt=new Intl.NumberFormat('en-US');
  const bars=chrono.map(({ver})=>{
    const counts=DATA.patch_verdicts[ver]||{};
    return {ver,counts,total:verdicts.reduce((n,v)=>n+(counts[v]||0),0)};
  });
  const max=Math.max(1,...bars.map(b=>b.total));
  const smallMax=Math.max(0,...bars.filter(b=>b.total<200).map(b=>b.total));
  const lowEnd=Math.max(40,Math.ceil(smallMax/10)*10);
  const broke=max>=400&&lowEnd<200;
  const step=max>=400?200*Math.max(1,Math.ceil(max/1600)):Math.max(10,Math.ceil(max/50)*10);
  const ceiling=Math.ceil(max/step)*step;
  const W=560,L=51,R=14,T=22,plotW=W-L-R;
  const barSlot=plotW/Math.max(1,bars.length),barW=Math.min(50,barSlot*.66);
  // Keep the original plot area and native hit-slot widths. Only add room
  // beneath the bars so complete version labels remain readable even on phones.
  const labelPitch=42;
  const longestVersion=Math.max(5,...bars.map(bar=>bar.ver.length));
  const labelRows=Math.max(2,Math.ceil((longestVersion*15+12)/barSlot));
  const B=18+labelRows*labelPitch,H=311+B;
  const base=H-B,lowTop=base-155,highBottom=lowTop-30;
  const y=v=>broke?(v<=lowEnd?base-155*v/lowEnd:highBottom-(highBottom-T)*(v-200)/(ceiling-200)):
    base-(base-T)*v/ceiling;
  const lowStep=Math.max(10,Math.ceil(lowEnd/50)*10);
  // The exact lower endpoint marks the axis break. Skip only a regular
  // tick too close to that endpoint for its 16px SVG label to fit.
  const lowerTicks=[lowEnd,...Array.from({length:Math.floor(lowEnd/lowStep)+1},(_,i)=>i*lowStep)
    .filter(v=>v<lowEnd&&(v===0||155*(lowEnd-v)/lowEnd>=24)).reverse()];
  const ticks=broke?[...Array.from({length:Math.floor(ceiling/step)},(_,i)=>ceiling-i*step)
    .filter(v=>v>200),200,...lowerTicks]:
    Array.from({length:ceiling/step+1},(_,i)=>ceiling-i*step);
  const axisLabel=broke?`Scale break: ${fmt.format(lowEnd+1)}–199 are skipped. Read exact totals on the bars.`:
    `Scale: 0–${fmt.format(ceiling)} documented records.`;
  scaleNote.textContent=axisLabel;
  let svg=`<svg aria-hidden="true" viewBox="0 0 ${W} ${H}" class="patch-plot-svg">`;
  for(const v of ticks){
    const py=y(v);
    svg+=`<line x1="${L}" y1="${py}" x2="${W-R}" y2="${py}" class="patch-plot-gridline"/><text x="${L-5}" y="${py+4}" text-anchor="end" class="patch-plot-axis" data-axis-tick="${v}">${fmt.format(v)}</text>`;
  }
  svg+=broke?`<path d="M${L},${T} V${highBottom} M${L},${lowTop} V${base}" class="patch-plot-axis-stroke" fill="none"/><path d="M${L-9},${highBottom+16} l4,-5 5,8 5,-8 4,5" class="patch-plot-break" fill="none" data-axis-break="${lowEnd}-200"/>`:
    `<path d="M${L},${T} V${base}" class="patch-plot-axis-stroke" fill="none"/>`;
  bars.forEach((bar,i)=>{
    const x=L+i*barSlot+(barSlot-barW)/2;
    let cum=0;
    for(const v of verdicts){
      const n=bar.counts[v]||0;
      if(!n)continue;
      const end=cum+n;
      const slices=broke?[[cum,Math.min(end,lowEnd)],[Math.max(cum,200),end]]:[[cum,end]];
      for(const [lo,hi] of slices)if(hi>lo){
        const yy=hi===200&&broke?highBottom:y(hi);
        const bottom=lo===200&&broke?highBottom:y(lo);
        svg+=`<rect data-segment-version="${esc(bar.ver)}" data-verdict="${v}" data-value="${n}" data-from="${lo}" data-to="${hi}" x="${x}" y="${yy}" width="${barW}" height="${bottom-yy}" rx="1" fill="${colors[v]}"/>`;
      }
      cum=end;
    }
    if(broke&&bar.total>=200){
      const cy=(lowTop+highBottom)/2;
      svg+=`<path d="M${x},${cy+2} l${barW/4},-5 ${barW/4},7 ${barW/4},-7 ${barW/4},5" class="patch-plot-break patch-plot-break-segment" fill="none"/>`;
    }
    const middle=x+barW/2;
    const labelY=base+labelPitch*(1+i%labelRows);
    svg+=`<text x="${middle}" y="${y(bar.total)-5}" text-anchor="middle" class="patch-plot-total">${fmt.format(bar.total)}</text><line x1="${middle}" y1="${base+3}" x2="${middle}" y2="${labelY-25}" class="patch-plot-version-guide"/><text x="${middle}" y="${labelY}" text-anchor="middle" class="patch-plot-version" data-patch-version="${esc(bar.ver)}">${esc(bar.ver)}</text>`;
  });
  svg+='</svg>';
  const buttons=bars.map((bar,i)=>`<button type="button" class="patch-plot-hit" style="inset-inline-start:${(L+i*barSlot)/W*100}%;width:${barSlot/W*100}%" data-patch-plot="${esc(bar.ver)}" aria-controls="patch-plot-tooltip" aria-pressed="false" aria-label="Patch ${esc(bar.ver)}, ${fmt.format(bar.total)} checked entries. Show counts by change type"></button>`);
  host.innerHTML=`<div class="patch-plot">${svg}${buttons.join('')}<div class="patch-plot-popup" id="patch-plot-tooltip" hidden><div class="patch-plot-popup-body" role="status" aria-live="polite"></div><a class="patch-plot-open" hidden>Open patch notes →</a></div></div>`;
  const plot=host.querySelector('.patch-plot');
  const popup=plot.querySelector('.patch-plot-popup');
  const popupBody=popup.querySelector('.patch-plot-popup-body');
  const open=popup.querySelector('.patch-plot-open');
  open.addEventListener('click',event=>{
    if(!event.isTrusted||!plainGemCatalogueClick(event)||location.hash!=='#page=analytics')return;
    const state={...history.state};
    if(document.activeElement===open&&(event.detail===0||event.pointerId===-1)){
      state.analyticsPatchOrigin={document:performance.timeOrigin,to:open.hash};
      document.documentElement.dataset.analyticsPatchReturn=open.hash;
    }else{
      delete document.documentElement.dataset.analyticsPatchReturn;
      if(!Object.hasOwn(state,'analyticsPatchOrigin'))return;
      delete state.analyticsPatchOrigin;
    }
    history.replaceState(state,'');
  });
  open.addEventListener('focus',()=>{
    if(!open.matches(':focus-visible'))return;
    const reveal=()=>{
      if(document.activeElement!==open||open.hidden||currentPage!=='analytics'||!open.matches(':focus-visible'))return false;
      const rect=open.getBoundingClientRect(),top=globalSearchViewportTop()+3;
      const bottom=(window.visualViewport?.height||innerHeight)-3;
      const dy=rect.top<top?rect.top-top:rect.bottom>bottom?rect.bottom-bottom:0;
      if(Math.abs(dy)>1)window.scrollBy({top:dy,behavior:'instant'});
      return true;
    };
    requestAnimationFrame(()=>{
      if(!reveal())return;
      const y=scrollY;
      // The sticky chrome can finish resizing one frame after the focus handoff.
      requestAnimationFrame(()=>{if(Math.abs(scrollY-y)<1)reveal();});
    });
  });
  const hits=[...plot.querySelectorAll('.patch-plot-hit')];
  let visible=null,hoverDismissed=false,point=null;
  const pinnedLinkOwnsFocus=()=>document.activeElement===open&&!open.hidden&&visible===pinnedPatchCoverageVersion;
  const show=(bar,idx)=>{
    const pinned=pinnedPatchCoverageVersion===bar.ver;
    hits.forEach((hit,k)=>{
      hit.setAttribute('aria-pressed',String(pinnedPatchCoverageVersion===bars[k].ver));
      hit.classList.toggle('active',k===idx);
    });
    if(visible!==bar.ver){
      visible=bar.ver;
      popupBody.innerHTML=`<strong>Patch ${esc(bar.ver)} · ${fmt.format(bar.total)} checked</strong><div class="patch-plot-counts">${verdicts.map(v=>`<span><i style="background:${colors[v]}" aria-hidden="true"></i>${esc(v==="NEW"?(bar.ver==="1.0.0"?"New in 1.0":"Introduced"):v)} ${fmt.format(bar.counts[v]||0)}</span>`).join('')}</div>`;
    }
    open.hidden=!pinned;
    open.href=`#patch=${esc(bar.ver)}`;
    popup.hidden=false;
    const barMid=(L+(idx+.5)*barSlot)/W*100;
    const mid=bar.total>=200&&broke&&barMid>58?barMid-36:barMid;
    popup.style.setProperty('--patch-tooltip-center',mid+'%');
  };
  const restore=()=>{
    const idx=bars.findIndex(bar=>bar.ver===pinnedPatchCoverageVersion);
    if(idx>=0){show(bars[idx],idx);return;}
    visible=null;popup.hidden=true;
    hits.forEach(hit=>{hit.classList.remove('active');hit.setAttribute('aria-pressed','false');});
  };
  host.restoreKeyboardPatchOrigin=hash=>{
    const idx=bars.findIndex(bar=>'#patch='+bar.ver===hash);
    if(idx<0)return false;
    pinnedPatchCoverageVersion=bars[idx].ver;
    // A stationary pointer may get pointerenter when the chart returns.
    // Keep the keyboard origin until the user actually moves the pointer.
    hoverDismissed=true;
    restore();
    return true;
  };
  hits.forEach((hit,i)=>{
    const bar=bars[i];
    hit.addEventListener('pointerenter',event=>{if(event.pointerType!=='touch'&&!hoverDismissed&&!pinnedLinkOwnsFocus())show(bar,i);});
    hit.addEventListener('pointerleave',event=>{if(event.pointerType!=='touch'&&!hoverDismissed)restore();});
    hit.addEventListener('focus',()=>show(bar,i));
    hit.addEventListener('blur',()=>restore());
    hit.addEventListener('click',event=>{
      hoverDismissed=false;
      pinnedPatchCoverageVersion=pinnedPatchCoverageVersion===bar.ver?null:bar.ver;
      if(pinnedPatchCoverageVersion){show(bar,i);if(event.detail===0)open.focus({preventScroll:true});}
      else restore();
    });
  });
  plot.addEventListener('pointermove',event=>{
    if(event.pointerType==='touch')return;
    const at=event.clientX+':'+event.clientY;
    if(hoverDismissed&&point!==at){
      hoverDismissed=false;
      const i=hits.indexOf(event.target.closest('.patch-plot-hit'));
      if(i>=0&&!pinnedLinkOwnsFocus())show(bars[i],i);
    }
    point=at;
  });
  plot.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||popup.hidden)return;
    const idx=bars.findIndex(bar=>bar.ver===visible);
    if(event.target===open&&idx>=0)hits[idx].focus();
    hoverDismissed=true;pinnedPatchCoverageVersion=null;restore();event.stopPropagation();
  });
  restore();
}

const chartDataNarrow=matchMedia('(max-width: 680px)');
const responsiveChartTables={'chart-ascendancy':'momentum-score-table','chart-growth':'growth-data-table'};
function placeResponsiveChartTable(chart,disclosure){
  if(!chart||!disclosure)return;
  const narrow=chartDataNarrow.matches;
  if(narrow?disclosure.nextElementSibling===chart:chart.nextElementSibling===disclosure)return;
  const focus=disclosure.contains(document.activeElement)?document.activeElement:null;
  if(narrow)chart.before(disclosure);
  else chart.after(disclosure);
  if(focus&&document.activeElement!==focus)focus.focus({preventScroll:true});
}
chartDataNarrow.addEventListener('change',()=>{
  for(const [chart,table] of Object.entries(responsiveChartTables))
    placeResponsiveChartTable(document.getElementById(chart),document.getElementById(table));
});
function renderAccessibleChartData(chart, label, headers, rows) {
  const tableId=responsiveChartTables[chart.id];
  let disclosure=tableId?document.getElementById(tableId):chart.nextElementSibling;
  if(!disclosure?.matches('details.chart-data-fallback')){
    disclosure=document.createElement('details');
    disclosure.className='chart-data-fallback';
    const summary=document.createElement('summary');
    summary.textContent=label;
    disclosure.append(summary,document.createElement('div'));
    if(tableId)disclosure.id=tableId;
    chart.after(disclosure);
  }
  if(tableId)placeResponsiveChartTable(chart,disclosure);
  const table=document.createElement('table');
  table.createCaption().textContent=label;
  const head=table.createTHead().insertRow();
  for(const label of headers){
    const th=document.createElement('th');
    th.scope='col';th.textContent=label;head.append(th);
  }
  const body=table.createTBody();
  for(const [name,...values] of rows){
    const row=body.insertRow();
    const th=document.createElement('th');
    th.scope='row';th.textContent=name;row.append(th);
    for(const value of values)row.insertCell().textContent=value;
  }
  disclosure.lastElementChild.replaceChildren(table);
}

function renderStaticCharts() {
  renderPatchCoverageChart();
  // Expansion ends at the last full indexed release; selected patch-note entries
  // belong in coverage above, not an unverified expansion point.
  const chrono=patchChartHistory().filter(p=>!p.partial_index),padL=34,padB=34,padT=22,padR=14;
  const W2 = 500, H2 = 232, maxVal2 = 28;
  const cw2 = W2 - padL - padR, ch2 = H2 - padT - padB;
  const xPos = idx => padL + (idx / Math.max(1, chrono.length - 1)) * cw2;
  const yPos = v => padT + ch2 - (v / maxVal2) * ch2;

  let svg2 = `<svg viewBox="0 0 ${W2} ${H2}" style="width:100%; height:auto; display:block;">`;
  [0, 7, 14, 21, 28].forEach(v => {
    const y = yPos(v);
    svg2 += `<line x1="${padL}" y1="${y}" x2="${W2-padR}" y2="${y}" stroke="#1e2433" stroke-dasharray="3,3"/>`;
    svg2 += `<text x="${padL-6}" y="${y+4}" text-anchor="end" fill="#68728a" font-size="10" font-family="monospace">${v}</text>`;
  });
  [
    { key: 'ascendancies', color: '#d4a646', label: 'Ascendancies' },
    { key: 'classes', color: '#38bdf8', label: 'Classes' },
    { key: 'acts', color: '#22c55e', label: 'Acts' }
  ].forEach(s => {
    let points = [], markers = '';
    const drawRun = () => {
      if (points.length > 1) svg2 += `<polyline fill="none" stroke="${s.color}" stroke-width="2.6" points="${points.join(' ')}"/>`;
      points = [];
    };
    chrono.forEach((p, i) => {
      const value = p[s.key];
      if (!Number.isFinite(value)) { drawRun(); return; }
      const x = xPos(i), y = yPos(value);
      points.push(`${x},${y}`);
      markers += `<circle cx="${x}" cy="${y}" r="4" fill="${s.color}" stroke="#0a0c11" stroke-width="1.5"><title>${p.ver} — ${s.label}: ${value}</title></circle>`;
    });
    drawRun();
    svg2 += markers;
  });
  chrono.forEach((p, i) => {
    svg2 += `<text x="${xPos(i)}" y="${H2-12}" text-anchor="middle" fill="#9aa3b8" font-size="10" font-family="monospace">${p.ver}</text>`;
  });
  svg2 += `</svg>`;
  document.getElementById('chart-growth').innerHTML = svg2;
  renderAccessibleChartData(document.getElementById('chart-growth'),'View expansion chart data',
    ['Patch','Ascendancies','Classes','Acts'],
    chrono.map(p=>[p.ver,...['ascendancies','classes','acts'].map(k=>Number.isFinite(p[k])?p[k]:'Unverified')]));

}

function renderMomentumChanges() {
 const groups = [
  ['New in 1.0', 'NEW'], ['Buffed', 'BUFF'], ['Nerfed', 'NERF'],
  ['Reworked', 'REWORK'], ['Mixed changes', 'MIXED'], ['No direct change noted', 'UNTOUCHED']
 ];
 const entries=DATA.classes.filter(c=>c.id!=='cls-unreleased').flatMap(c=>c.ascendancies.map(asc=>({
  name:asc.name, classId:c.id, change:asc.timeline.find(step=>step[0]==='1.0.0')
 })).filter(row=>row.change));
 const group=(label,verdict)=>{
  const rows=entries.filter(row=>row.change[1]===verdict).sort((a,b)=>a.name.localeCompare(b.name));
  if(!rows.length)return '';
  const cards=rows.map(row=>`<li><p><strong>${esc(row.name)}</strong> · <a href="#${esc(ascendancyHistoryPanelId(row.classId,row.name))}" data-momentum-change="${esc(row.name)}">${esc(row.name)} patch history</a></p><p>${linkedNames(row.change[2])}</p></li>`).join('');
  const names=rows.map(row=>esc(row.name)).join(', ');
  return `<details class="roll-box momentum-change-group"><summary><span><strong>${esc(label)}</strong><small>${names}</small></span><span class="roll-cue"></span></summary><ul>${cards}</ul></details>`;
 };
 document.getElementById('momentum-changes-list').innerHTML=groups.map(row=>group(...row)).join('');
}

let momentumRestoringScoreLink=null,momentumRestoringChangeLink=null;
function revealMomentumScoreFocus(event){
 const row=event.target.closest?.('#chart-ascendancy svg a');
 if(!row||row===momentumRestoringScoreLink||!row.matches(':focus-visible'))return;
 requestAnimationFrame(()=>{
  if(document.activeElement!==row||currentPage!=='analytics'||!row.matches(':focus-visible'))return;
  const box=row.getBoundingClientRect(),top=globalSearchViewportTop(),bottom=window.visualViewport?.height||innerHeight;
  if(box.top<top||box.bottom>bottom)window.scrollBy({top:(box.top+box.bottom-top-bottom)/2,behavior:'instant'});
 });
}

// Native Tab can leave a wrapped change-history link behind sticky mobile navigation.
function revealMomentumChangeFocus(event){
 const link=event.target.closest?.('#momentum-changes-list a[data-momentum-change]');
 if(!link||link===momentumRestoringChangeLink||!link.matches(':focus-visible'))return;
 const controller=new AbortController();
 for(const type of ['keydown','pointerdown','touchstart','wheel'])
  window.addEventListener(type,e=>{if(e.isTrusted)controller.abort();},{capture:true,passive:true,signal:controller.signal});
 const reveal=()=>{
  if(controller.signal.aborted||currentPage!=='analytics'||document.activeElement!==link||
     !link.isConnected||!link.matches(':focus-visible')||!link.closest('details[open]'))return;
  const top=globalSearchViewportTop(),bottom=visualViewport?.height||innerHeight;
  const rects=[...link.getClientRects()].filter(r=>r.width&&r.height);
  const fit=rects.some(r=>r.top>=top&&r.bottom<=bottom&&link.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)));
  const r=rects.find(r=>r.height<=bottom-top);
  if(!fit&&r)window.scrollBy({top:(r.top+r.bottom-top-bottom)/2,behavior:'instant'});
 };
 requestAnimationFrame(()=>{
  reveal();
  requestAnimationFrame(()=>{reveal();controller.abort();});
 });
}

function renderAscendancyChart() {
  const ascFlat = [];
  DATA.classes.forEach(c => {
    if (c.id === 'cls-unreleased') return;
    c.ascendancies.filter(a=>a.introduced!=='1.0.0').forEach(a => {
      const mom = computeAscendancyMomentum(a);
      ascFlat.push({ name: a.name, cls: c.name, clsId: c.id, score: mom.score, equation: mom.equation });
    });
  });
  ascFlat.sort((a, b) => (b.score - a.score) || a.name.localeCompare(b.name));

  const rowH = 22, topPad = 24, leftLabel = 192, rightPad = 94, W3 = 960;
  const H3 = topPad + ascFlat.length * rowH + 20;
  const maxBarW = W3 - leftLabel - rightPad;
  const midX = leftLabel + (0.5 * maxBarW);

  let svg3 = `<svg viewBox="0 0 ${W3} ${H3}" style="width:100%; height:auto; display:block;">`;
  svg3 += `<text x="${W3-12}" y="12" text-anchor="end" fill="#d4a646" opacity="0.75" font-size="10" font-family="monospace" font-weight="700">EMP1241 · twitch.tv/emp1241 · @EMP1241onTTV · @EMPTTV</text>`;
  svg3 += `<line x1="${midX}" y1="${topPad-4}" x2="${midX}" y2="${H3-16}" stroke="#d4a646" stroke-width="1.2" stroke-dasharray="4,4" opacity="0.6"/>`;
  svg3 += `<text x="${midX}" y="${H3-4}" text-anchor="middle" fill="#d4a646" font-size="9.8" font-family="monospace" font-weight="700">50 = Net zero points</text>`;

  ascFlat.forEach((a, i) => {
    const y = topPad + i * rowH;
    const bw = (a.score / 100) * maxBarW;
    const col = a.score > 50 ? '#22c55e' : (a.score < 50 ? '#ef4444' : '#94a3b8');
    const tag = a.score > 50 ? ('+' + (a.score - 50)) : (a.score < 50 ? String(a.score - 50) : '0 NET');
    svg3 += `<a href="#${esc(a.clsId)}" tabindex="0" data-momentum-ascendancy="${esc(a.name)}" aria-label="${esc(a.name)} patch history; score ${a.score} out of 100">`;
    svg3 += `<text x="${leftLabel - 10}" y="${y + 13}" text-anchor="end" fill="#e2e6f0" font-size="11.5" font-weight="600">${esc(a.name)} <tspan fill="#707b96" font-size="10">(${esc(a.cls)})</tspan></text>`;
    svg3 += `<rect x="${leftLabel}" y="${y + 3}" width="${maxBarW}" height="13" fill="#141926" rx="3"/>`;
    svg3 += `<rect x="${leftLabel}" y="${y + 3}" width="${bw}" height="13" fill="${col}" rx="3" opacity="0.88"><title>${esc(a.name)} (${esc(a.cls)}): ${esc(a.equation)}</title></rect>`;
    svg3 += `<text x="${leftLabel + bw + 8}" y="${y + 13}" fill="${col}" font-size="10.8" font-family="monospace" font-weight="700">${a.score} (${tag})</text>`;
    svg3 += `</a>`;
  });
  svg3 += `</svg>`;
  document.getElementById('chart-ascendancy').innerHTML = svg3;
  renderAccessibleChartData(document.getElementById('chart-ascendancy'),'View Ascendancy score calculations',
    ['Ascendancy','Class','Score','Calculation'],
    ascFlat.map(a=>[a.name,a.cls,a.score,a.equation]));

}


function refreshDerivedData(){
 const {totals:verdictTotals,byPatch}=tallyLedgerVerdicts(DATA.entries,DATA.patches);
 DATA.total_verdicts=verdictTotals; DATA.patch_verdicts=byPatch;
 const cnt=versions=>DATA.entries.filter(e=>versions.includes(e.ver)).length;
 const fullPatches=getFullReleasePatches();const n100=cnt(fullPatches.map(p=>p.ver)),nArchive=DATA.entries.length-n100;
 const totals={p100:n100,archive:nArchive,'search-roadmap':DATA.entries.length};
 for(const [page,n] of Object.entries(totals)){const el=document.querySelector(`.nav-link[data-page="${page}"] .nav-pill`);if(el)el.textContent=n;}
 const scope100=document.getElementById('scope-p100'),scopeGlobal=document.getElementById('scope-global');
 if(scope100)scope100.textContent=`${fullPatches.length} full-release patch${fullPatches.length===1?'':'es'} · ${n100} entries in the archive`;
 if(scopeGlobal)scopeGlobal.textContent=`Search ${DATA.entries.length} indexed records`;

 const current=fullPatches[0],rosterPatch=fullPatches.find(p=>!p.partial_index),oldest=[...DATA.patches].sort(comparePatchVersions).at(-1);
 const kpis=document.querySelectorAll('#page-analytics .coverage-drawer .kpi');
 if(kpis.length>=6){
 kpis[0].querySelector('.kpi-val').textContent=DATA.patches.length;
 kpis[0].querySelector('.kpi-sub').textContent=oldest.ver+' → '+(current?.ver||'not indexed');
 kpis[1].querySelector('.kpi-val').textContent=Number.isFinite(rosterPatch?.classes)?oldest.classes+' → '+rosterPatch.classes:'Not confirmed';
 kpis[1].querySelector('.kpi-sub').textContent=Number.isFinite(rosterPatch?.ascendancies)?rosterPatch.ascendancies+' Ascendancies · '+rosterPatch.ver:'Latest roster not confirmed';
 const launchCampaign=DATA.patches.find(p=>p.ver==='1.0.0');
 const hasCampaignSpan=Number.isFinite(oldest?.acts)&&Number.isFinite(launchCampaign?.acts);
 kpis[2].querySelector('.kpi-val').textContent=hasCampaignSpan?oldest.acts+' → '+launchCampaign.acts+' Acts':'Not confirmed';
 kpis[2].querySelector('.kpi-sub').textContent=hasCampaignSpan?'Early Access '+oldest.ver+' → 1.0.0 launch':'Early Access to full release';
 kpis[3].querySelector('.kpi-val').textContent=DATA.entries.length;
 kpis[3].querySelector('.kpi-sub').textContent=n100+' in 1.x · '+nArchive+' in Early Access';
 kpis[4].querySelector('.kpi-label').textContent='Checked entries';kpis[4].querySelector('.kpi-val').textContent=DATA.entries.filter(isChecked).length;
 kpis[4].querySelector('.kpi-sub').textContent='Official sources or labeled copies';
 kpis[5].querySelector('.kpi-label').textContent='Draft records';kpis[5].querySelector('.kpi-val').textContent=DATA.entries.filter(e=>!isChecked(e)).length;kpis[5].querySelector('.kpi-sub').textContent='Unconfirmed drafts';
 }
 renderHomePatchStatus();renderCurrentHighlights(rosterPatch);
 const sel=document.getElementById('cat-p100');
 if(n100>0&&sel&&!document.getElementById('p100-category-tabs')){
  const tabs=document.createElement('div');
  tabs.className='category-tabs';
  tabs.id='p100-category-tabs';
  tabs.setAttribute('role','group');
  tabs.setAttribute('aria-label','Quick patch category');
  for(const opt of sel.options){
   const button=document.createElement('button');
   button.type='button';
   button.className='btn';
   button.textContent=opt.value==='ALL'?'All':opt.textContent;
   button.dataset.category=opt.value;
   button.onclick=()=>{sel.value=opt.value;renderPatchPage('p100');};
   tabs.append(button);
  }
  // Keep category choices ahead of the filters whose labels can wrap.
  sel.before(tabs);
  sel.closest('.toolbar-row').after(document.getElementById('weapon-family-p100'));
  updateQuickPatchCategories(sel.value);
 }
}


// Conquerors of Wraeclast launch: GGG's 1.0 Full Release FAQ (Dec 11, 2026).
const LEAGUE_CLOCK={name:"Conquerors of Wraeclast",start:Date.parse("2026-12-11T19:00:00Z"),startLabel:"Dec 11 · 1 p.m. CT"};
const STREAM_WEEK_ZONE="America/Chicago";
// These UTC date keys represent Central calendar dates, not stream instants.
const STREAM_RETURN_FIRST=Date.UTC(2026,11,14),STREAM_RETURN_LAST=Date.UTC(2026,11,20);
const STREAM_REGULAR_FIRST=Date.UTC(2026,11,22);
// Dec 24 remains the earlier unresolved holiday schedule. Regular hours resumed Dec 25.
const STREAM_HOLIDAYS=new Map([[Date.UTC(2026,11,24),null]]);
const STREAM_STANDARD_HOURS={start:[19,0],end:[3,0]};
const STREAM_WALL=new Intl.DateTimeFormat("en-US",{timeZone:STREAM_WEEK_ZONE,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});
const STREAM_DAY=new Intl.DateTimeFormat("en-US",{timeZone:STREAM_WEEK_ZONE,weekday:"short",hour:"numeric",minute:"2-digit"});
const LAUNCH_LOCAL=new Intl.DateTimeFormat(undefined,{weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"});
const DAY_MS=86400000;
function wallParts(stamp){
 const p={};
 for(const {type,value} of STREAM_WALL.formatToParts(stamp))if(type!=="literal")p[type]=Number(value);
 return p;
}
function wallStamp(p){return Date.UTC(p.year,p.month-1,p.day,p.hour||0,p.minute||0,p.second||0);}
function centralHour(dateKey,hour,minute=0){
 const target=dateKey+(hour*60+minute)*60000;
 let guess=target;
 for(let tries=0;tries<4;tries++){
  const delta=target-wallStamp(wallParts(guess));
  if(!delta)return guess;
  guess+=delta;
 }
 throw new Error("Unresolved Central stream time");
}
function scheduledStream(now){
 const {year,month,day}=wallParts(now);
 const dateKey=Math.max(Date.UTC(year,month-1,day),STREAM_RETURN_FIRST);
 let pendingUntil;
 for(let step=-1;step<9;step++){
  const key=dateKey+step*DAY_MS;
  const weekday=new Date(key).getUTCDay();
  const returnWeek=key>=STREAM_RETURN_FIRST&&key<=STREAM_RETURN_LAST;
  if(!returnWeek&&(key<STREAM_REGULAR_FIRST||weekday<2||weekday>6))continue;
  const hours=STREAM_HOLIDAYS.has(key)?STREAM_HOLIDAYS.get(key):STREAM_STANDARD_HOURS;
  if(hours===null){
   const stop=centralHour(key+DAY_MS,0);
   if(now<stop)pendingUntil??=stop;
   continue;
  }
  const [startHour,startMinute]=hours.start,[endHour,endMinute]=hours.end;
  const start=centralHour(key,startHour,startMinute);
  const endNextDay=endHour*60+endMinute<=startHour*60+startMinute;
  const end=centralHour(key+(endNextDay?DAY_MS:0),endHour,endMinute);
  if(now<end)return pendingUntil?{holiday:true,nextStart:start,until:pendingUntil}:{start,end,inWindow:now>=start,returnWeek};
 }
 throw new Error("No scheduled stream");
}
function centralClockLabel(stamp){
 const p={};
 for(const {type,value} of STREAM_DAY.formatToParts(stamp))if(type!=="literal")p[type]=value;
 const period=p.dayPeriod==="AM"?"a.m.":"p.m.";
 return p.weekday+" · "+p.hour+(p.minute==="00"?"":":"+p.minute)+" "+period+" CT";
}
function clockParts(seconds){
 return [Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60];
}
function clockText(element,text){if(element&&element.textContent!==text)element.textContent=text;}
function paintClock(box,seconds,label){
 if(box.getAttribute("aria-label")!==label)box.setAttribute("aria-label",label);
 const parts=seconds===null?["--","--","--","--"]:clockParts(seconds);
 box.querySelectorAll("[data-part]").forEach((el,i)=>clockText(el,String(parts[i]).padStart(2,"0")));
}
let eventClockInterval,streamClockWindow;
function renderClocks(now=Date.now()){
 const game=document.getElementById("game-countdown"),stream=document.getElementById("comeback-countdown");
 if(game){
  const elapsed=now>=LEAGUE_CLOCK.start;
  const launchConfirmed=DATA.patches.some(p=>p.ver==="1.0.0"&&p.release_status==="released"&&p.release_source_url);
  paintClock(game,elapsed?Math.floor((now-LEAGUE_CLOCK.start)/1000):Math.ceil((LEAGUE_CLOCK.start-now)/1000),elapsed?(launchConfirmed?"Time since the start of the Conquerors of Wraeclast league":"Time since the scheduled start of the Conquerors of Wraeclast league"):"Time until the scheduled Path of Exile 2 launch");
  clockText(document.getElementById("game-clock-label"),elapsed?LEAGUE_CLOCK.name:"PoE 2 · 1.0 Launch");
  clockText(document.getElementById("local-launch"),elapsed?LEAGUE_CLOCK.startLabel:LAUNCH_LOCAL.format(LEAGUE_CLOCK.start));
  clockText(document.getElementById("game-clock-status"),elapsed?(launchConfirmed?"Since launch":"Since scheduled launch"):"Until scheduled launch · free-to-play");
 }
 if(stream){
  if(!streamClockWindow||now<streamClockWindow.from||now>=streamClockWindow.until){
   const window=scheduledStream(now);
   streamClockWindow={window,from:now,until:window.holiday?window.until:window.inWindow?window.end:window.start};
  }
  const {start,end,inWindow,returnWeek,holiday,nextStart}=streamClockWindow.window;
  if(holiday){
   const nextLabel="Next regular: "+centralClockLabel(nextStart);
   paintClock(stream,null,"Holiday stream hours to be announced. "+nextLabel);
   clockText(document.getElementById("comeback-local"),"Holiday hours TBD");
   clockText(document.getElementById("comeback-clock-status"),nextLabel);
  }else{
   paintClock(stream,Math.ceil(((inWindow?end:start)-now)/1000),inWindow?"Time until the approximate end of the scheduled EMP1241 stream window":"Time until the next scheduled EMP1241 Twitch stream");
   const endParts=wallParts(end),endLabel=endParts.hour===3&&endParts.minute===0?"Scheduled to ~3 a.m. CT":"Scheduled to ~"+centralClockLabel(end);
   clockText(document.getElementById("comeback-local"),inWindow?endLabel:centralClockLabel(start));
   clockText(document.getElementById("comeback-clock-status"),inWindow?"Scheduled window · check Twitch":returnWeek?"Return week · planned":"Next scheduled stream");
  }
 }
}
function initEventClocks(){
 renderClocks();
 if(eventClockInterval===undefined)eventClockInterval=setInterval(renderClocks,1000);
}
const PLAN_KEY="emp1241-poe2-launch-plan-v1";
let planClass="";
let planChecks=[];
let renderedStarterClass, starterCopyToken=0;
function planOptions(){return DATA.classes.filter(c=>!!c.casual)}
function loadPlan(){
 try{const saved=JSON.parse(localStorage.getItem(PLAN_KEY)||"{}");planClass=planOptions().some(c=>c.id===saved.starter)?saved.starter:"";planChecks=Array.isArray(saved.checks)?saved.checks.filter(x=>typeof x==="string"):[];}
 catch(e){planClass="";planChecks=[];}
}
function storePlan(){try{localStorage.setItem(PLAN_KEY,JSON.stringify({starter:planClass,checks:planChecks}));return true;}catch(e){return false;}}
function starterPlanText(id){const c=planOptions().find(c=>c.id===id);return c?"My PoE 2 starter: "+c.name+" | "+c.casual.style+"\nKing of Casuals guide: https://kingofcasuals.github.io/#"+c.id:"";}
function drawPlan(){
 const choice=document.getElementById("starter-choice"),result=document.getElementById("starter-picked"),copy=document.getElementById("starter-copy"),manual=document.getElementById("starter-share-fallback");
 if(renderedStarterClass!==planClass){
  renderedStarterClass=planClass;
  ++starterCopyToken;
  document.getElementById("plan-status").textContent="";
 }
 const c=planOptions().find(c=>c.id===planClass);
 choice.value=c?c.id:"";
 result.innerHTML=c?'<strong>'+esc(c.name)+'</strong> · '+esc(c.casual.style)+'<p>'+esc(c.casual.watch)+'</p><a href="#'+esc(c.id)+'">Class guide ↗</a>':"Pick a class to see the playstyle and what to watch out for.";
 copy.disabled=!c;manual.hidden=true;
 const checks=Array.from(document.querySelectorAll("#launch-checklist input"));
 for(const cb of checks)cb.checked=planChecks.includes(cb.value);
 document.getElementById("check-progress").textContent=checks.filter(cb=>cb.checked).length+" / "+checks.length;
}
function persistAndDraw(){const ok=storePlan();drawPlan();document.getElementById("plan-storage").textContent=ok?"Saved in this browser only. No sign-in or public vote count.":"Browser storage unavailable; choices last for this visit.";}
function chooseStarter(id){
 routeToGuideView('tips',()=>{
  if(location.hash!=='#launch-plan')history.pushState(null,'','#launch-plan');
  goPageReady('tips',false);
  planClass=planOptions().some(c=>c.id===id)?id:'';persistAndDraw();
  document.getElementById('plan-status').textContent=planClass?'Starter saved.':'No starter selected.';
  const plan=document.getElementById('launch-plan');plan.open=true;
  const summary=plan.querySelector('summary');
  summary.focus({preventScroll:true});
  const top=window.scrollY+summary.getBoundingClientRect().top-globalSearchViewportTop()-8;
  window.scrollTo({top,behavior:'instant'});
 });
}
async function copyStarter(event){
 const content=starterPlanText(planClass);if(!content)return;
 const origin=event?.currentTarget,token=++starterCopyToken,status=document.getElementById("plan-status");
 // An older clipboard request cannot describe or replace the currently selected starter.
 try{
  if(!navigator.clipboard)throw Error("Clipboard unavailable");
  await navigator.clipboard.writeText(content);
  if(token===starterCopyToken)status.textContent="Copied. Paste it in Discord!";
 }catch{
  if(token!==starterCopyToken)return;
  const manual=document.getElementById("starter-share-fallback");
  manual.value=content;manual.hidden=false;
  if(document.activeElement===origin&&origin?.closest("#page-tips.active #launch-plan[open]")){
   manual.focus();manual.select();
  }
  status.textContent="Select and copy the text below.";
 }
}
// This note is separate from Support a Streamer and the launch cosmetics signup.
function initDiscordPlayQuestTip(){
 const note=document.getElementById('tip-discord-play-quest');
 if(!note)return;
 const start=Date.parse(note.dataset.questStart),end=Date.parse(note.querySelector('time')?.dateTime);
 if(!Number.isFinite(start)||!Number.isFinite(end)||start>=end)return;
 let timer;
 function sync(){
  clearTimeout(timer);
  const now=Date.now(),active=now>=start&&now<end;
  if(!active&&note.contains(document.activeElement))document.querySelector('#launch-plan > summary')?.focus({preventScroll:true});
  note.hidden=!active;
  if(now<end)timer=setTimeout(sync,Math.min(86400000,(now<start?start:end)-now));
 }
 document.addEventListener('visibilitychange',sync);
 window.addEventListener('pageshow',sync);
 sync();
}
function initLaunchPlan(){
 loadPlan();drawPlan();
 document.getElementById("starter-choice").addEventListener("change",e=>{planClass=e.target.value;persistAndDraw();});
 document.getElementById("starter-surprise").addEventListener("click",()=>{const pool=planOptions().filter(c=>c.id!==planClass);if(pool.length){planClass=pool[Math.floor(Math.random()*pool.length)].id;persistAndDraw();document.getElementById("plan-status").textContent="Random pick — not a power ranking.";}});
 document.getElementById("starter-copy").addEventListener("click",copyStarter);
 document.getElementById("starter-picked").addEventListener("click",event=>{
  const link=event.target.closest('a');
  if(!link||!event.isTrusted||!plainGemCatalogueClick(event)||location.hash!=='#launch-plan'||link.hash!=='#'+planClass)return;
  const state={...history.state};
  if(document.activeElement===link&&(event.detail===0||event.pointerId===-1)){
   state.tipsClassGuideOrigin={at:performance.timeOrigin,to:link.hash,y:scrollY};
  }else{
   if(!Object.hasOwn(state,'tipsClassGuideOrigin'))return;
   delete state.tipsClassGuideOrigin;
  }
  history.replaceState(state,'');
 });
 document.getElementById("launch-checklist").addEventListener("change",()=>{planChecks=Array.from(document.querySelectorAll("#launch-checklist input:checked")).map(cb=>cb.value);persistAndDraw();});
 document.getElementById("reset-plan").addEventListener("click",()=>{planClass="";planChecks=[];persistAndDraw();document.getElementById("plan-status").textContent="Plan reset.";});
}

// Keep the shell honest if the pinned startup data failed to load.
if(guideDataReady){
 cleanIncomingLocation();
 initMobilePages();
 loadWatchlist();
 refreshDerivedData();
}else{
 window.guideColdHome?.controller.abort();
 const status=document.getElementById('guide-view-status');
 const retry=document.getElementById('guide-view-retry');
 document.getElementById('guide-view-message').textContent='The archive didn’t load.';
 for(const node of document.querySelectorAll('#sidebar, #mobile-pages-toggle, .top-chrome, .pager-bar'))node.inert=true;
 status.hidden=false;
 retry.hidden=false;
 retry.onclick=()=>{retry.disabled=true;location.reload();};
 retry.focus({preventScroll:true});
}

// Only the existing History Hotfix 7 item link owns this return position.
function restoreHotfixItemOrigin(event){
 const from=history.state?.hotfixItemOrigin;
 if(!from||!event?.oldURL||location.hash!==from.from||new URL(event.oldURL).hash!==from.to||!Number.isFinite(from.y))return false;
 routeToGuideView('p100',()=>{
  goPageReady('p100',false,true);
  const link=document.getElementById('history-hotfix-7-prospero-coin');
  if(!link||link.hash!==from.to)return;
  link.focus({preventScroll:true});
  const seq=guideViewSequence;
  // Let the browser finish the hash transition before restoring this exact opener.
  requestAnimationFrame(()=>{
   if(seq!==guideViewSequence||location.hash!==from.from||document.activeElement!==link)return;
   window.scrollTo({top:from.y,behavior:'instant'});
  });
 });
 return true;
}
function restoreHistoryGemTipOrigin(event){
 const origin=history.state?.historyGemTipOrigin;
 if(!event?.oldURL||origin?.visit!==HISTORY_GEM_TIP_VISIT||
    origin.from!==location.hash||new URL(event.oldURL).hash!=='#gem-reshaping-tip')return false;
 routeToGuideView('p100',()=>{
  // Keep the mounted History filters instead of applying the hash's default filters.
  goPageReady('p100',false,true);
  const link=document.querySelector(HISTORY_GEM_TIP_LINK);
  if(!link)return;
  link.focus({preventScroll:true});
  const seq=guideViewSequence;
  requestAnimationFrame(()=>{
   if(seq!==guideViewSequence||location.hash!==origin.from||document.activeElement!==link)return;
   window.scrollTo({top:origin.y,behavior:'instant'});
  });
 });
 return true;
}
const MOMENTUM_CLASS_LINKS=[
 ['momentumClassOrigin','#chart-ascendancy a[data-momentum-ascendancy]','momentumAscendancy','#momentum-lab[open]'],
 ['momentumChangeOrigin','#momentum-changes-list a[data-momentum-change]','momentumChange','details[open]']
];
const MOMENTUM_CLASS_VISIT=performance.timeOrigin;
function rememberMomentumClassOrigin(event){
 const link=event.target.closest?.('a[data-momentum-ascendancy],a[data-momentum-change]');
 if(!link||!event.isTrusted||!plainGemCatalogueClick(event)||location.hash!=='#page=analytics')return;
 const state={...history.state};
 const keyboard=document.activeElement===link&&(event.detail===0||event.pointerId===-1);
 let updated=false;
 for(const [key,selector,dataName] of MOMENTUM_CLASS_LINKS){
  if(keyboard&&link.matches(selector)){
   state[key]={visit:MOMENTUM_CLASS_VISIT,name:link.dataset[dataName],to:link.getAttribute('href'),y:scrollY};
   updated=true;
  }else if(Object.hasOwn(state,key)){delete state[key];updated=true;}
 }
 if(updated)history.replaceState(state,'');
}
function restoreMomentumClassOrigin(event){
 if(location.hash!=='#page=analytics'||!event?.oldURL)return false;
 const to=new URL(event.oldURL).hash;
 const matched=MOMENTUM_CLASS_LINKS.find(([key])=>{
  const origin=history.state?.[key];
  return origin?.visit===MOMENTUM_CLASS_VISIT&&origin.to===to&&Number.isFinite(origin.y);
 });
 if(!matched)return false;
 const [key,selector,dataName,disclosure]=matched,origin=history.state[key];
 routeToGuideView('analytics',()=>{
  goPageReady('analytics',false,true);
  const link=[...document.querySelectorAll(selector)].find(a=>
   a.dataset[dataName]===origin.name&&a.getAttribute('href')===origin.to);
  if(!link||!link.closest(disclosure))return;
  const seq=guideViewSequence;
  requestAnimationFrame(()=>{
   if(seq!==guideViewSequence||location.hash!=='#page=analytics')return;
   const score=key==='momentumClassOrigin';
   if(score)momentumRestoringScoreLink=link;
   else momentumRestoringChangeLink=link;
   try{link.focus({preventScroll:true});}finally{
    if(score)momentumRestoringScoreLink=null;
    else momentumRestoringChangeLink=null;
   }
   window.scrollTo({top:origin.y,behavior:'instant'});
   const fit=()=>{
    const top=globalSearchViewportTop(),bottom=visualViewport?.height||innerHeight;
    const hit=r=>r.width&&r.height&&link.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    // A score row that can still be clicked at its center does not need
    // recentering. For wrapped text links, keep one complete line readable.
    if(score){
     const r=link.getBoundingClientRect(),center=r.top+r.height/2;
     return center>=top&&center<bottom&&hit(r);
    }
    return [...link.getClientRects()].some(r=>r.top>=top&&r.bottom<=bottom&&hit(r));
   };
   if(!fit())link.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
   else{
    // Safari can settle native history scroll a frame later. Correct it once
    // while this exact link still owns focus and the reader has not acted.
    const cancel=new AbortController();
    for(const type of ['keydown','pointerdown','touchstart','wheel'])
     window.addEventListener(type,e=>{if(e.isTrusted)cancel.abort();},{capture:true,passive:true,signal:cancel.signal});
    requestAnimationFrame(()=>{
     if(!cancel.signal.aborted&&seq===guideViewSequence&&location.hash==='#page=analytics'&&document.activeElement===link&&
        history.state?.[key]?.to===origin.to&&Math.abs(scrollY-origin.y)>=1){
      window.scrollTo({top:origin.y,behavior:'instant'});
      if(!fit())link.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
     }
     cancel.abort();
    });
   }
  });
 });
 return true;
}
function restoreAnalyticsPatchOrigin(event){
 const origin=history.state?.analyticsPatchOrigin;
 if(location.hash!=='#page=analytics'||origin?.document!==performance.timeOrigin||
    !event?.oldURL||new URL(event.oldURL).hash!==origin.to||!origin.to.startsWith('#patch='))return false;
 const departingFocus=document.activeElement;
 const fromHistory=departingFocus?.closest('#page-p100.active')===document.getElementById('page-p100');
 routeToGuideView('analytics',()=>{
  goPageReady('analytics',false,true);
  const chart=document.querySelector('#page-analytics #chart-volatility');
  if(!chart?.restoreKeyboardPatchOrigin?.(origin.to))return;
  const link=chart.querySelector('.patch-plot-open');
  if(!link||link.hidden||link.hash!==origin.to||!link.getClientRects().length)return;
  const controller=new AbortController(),seq=guideViewSequence;
  const cancel=()=>{
   if(document.documentElement.dataset.analyticsPatchReturn===origin.to)
    delete document.documentElement.dataset.analyticsPatchReturn;
   controller.abort();
  };
  for(const type of ['pointerdown','touchstart','wheel','keydown']){
   window.addEventListener(type,cancel,{capture:true,passive:true,signal:controller.signal});
  }
  const exactBar=chart.querySelector('[data-patch-plot="'+CSS.escape(origin.to.slice(7))+'"]');
  const routeOwnsFocus=()=>document.activeElement===link||document.activeElement===document.body||
   (fromHistory&&document.activeElement===departingFocus&&!departingFocus.getClientRects().length)||
   document.activeElement===exactBar;
  const restore=()=>{
   if(controller.signal.aborted||seq!==guideViewSequence||location.hash!=='#page=analytics'||link.hidden||
      link.hash!==origin.to||!routeOwnsFocus()){cancel();return;}
   if(document.activeElement!==link)link.focus({preventScroll:true});
   const r=link.getBoundingClientRect(),top=globalSearchViewportTop()+3;
   const bottom=(window.visualViewport?.height||innerHeight)-3;
   if(r.top<top||r.bottom>bottom)window.scrollBy({top:r.top<top?r.top-top:r.bottom-bottom,behavior:'instant'});
  };
  let queued=false;
  const queueRestore=()=>{
   if(queued||controller.signal.aborted)return;
   queued=true;
   requestAnimationFrame(()=>{queued=false;restore();});
  };
  // Firefox can perform its native history scroll after the first focus reveal.
  // Watch only this return, and stop immediately when a reader takes over.
  for(const type of ['scroll','resize']){
   window.addEventListener(type,queueRestore,{passive:true,signal:controller.signal});
  }
  // Claim the exact keyboard return before the browser's delayed native focus/scroll.
  // The hidden departing control and the same patch bar are the only extra owners.
  restore();
  requestAnimationFrame(()=>requestAnimationFrame(restore));
  setTimeout(restore,75);
  setTimeout(()=>{restore();cancel();},650);
 });
 return true;
}
// Only these exact History links own keyboard Back restoration.
const rolloutOriginSelectors={
 classes:null,
 overview:'#page-overview section[aria-labelledby="home-upcoming-title"] a[href="#history-upcoming-11223"]',
 tips:'#page-tips section[aria-labelledby="tips-upcoming-title"] a[href="#history-upcoming-11223"]',
 p100:'#page-p100 section[aria-labelledby="history-upcoming-11223"] a[href="#hotfix-100b-3-title"]'
};
const topHistoryShortcuts={
 '#history-hotfix-101-26966':'history-101-hotfix5-jump',
 '#history-hotfix-101-25389':'history-101-hotfix4-jump',
 '#history-hotfix-101-25208':'history-101-hotfix3-jump',
 '#history-hotfix-101-24659':'history-101-hotfix2-jump',
 '#history-hotfix-101-24401':'history-101-hotfix-jump',
 '#history-patch-101-24252':'history-current-patch-jump',
 '#history-patch-100c-12865':'history-100c-patch-jump',
 '#history-hotfix-100c-15409':'history-latest-hotfix-jump'
};
function rolloutSelector(page,to,openerId){
 if(page==='classes'&&to==='#passive-export-viewer-101')return classCurrentTreeRolloutSelector(openerId);
 if(page==='classes'&&openerId?.startsWith('class-patch-change-'))return classPatchChangeRolloutSelector(openerId,to);
 if(page==='overview'&&to==='#media-castle-event-24689'&&openerId==='home-castle-event-media')
  return '#page-overview #home-castle-event-media[href="#media-castle-event-24689"]';
 if(page==='search-roadmap'&&to==='#passive-export-viewer-101'&&openerId==='global-current-tree-link')
  return '#page-search-roadmap #container-global .search-miss #global-current-tree-link[href="#passive-export-viewer-101"]';
 if(page==='search-roadmap'&&to==='#history-patch-101-24252'){
  const match=/^skill-101-(main|detail)-([a-z0-9-]+)$/.exec(openerId);
  if(match&&Object.hasOwn(publishedSkillDeltas101,match[2]))
   return '#page-search-roadmap #container-global [data-eid="'+match[2]+'"] .entry-'+match[1]+' #'+openerId+'[data-skill-101-history="'+match[1]+'"][href="#history-patch-101-24252"]';
 }
 if(page==='classes'&&to==='#history-patch-101-24252'&&openerId==='classes-101-tree-link')
  return '#page-classes #classes-101-tree-notice #classes-101-tree-link[href="#history-patch-101-24252"]';
 if(page==='classes'&&to==='#history-patch-101-24252'&&openerId==='classes-101-text-history-link')
  return '#page-classes #passive-export-viewer-101[open] #classes-101-text-history-link[href="#history-patch-101-24252"]';
 if(page==='overview'&&to==='#history-hotfix-101-26966'&&['home-latest-patch-notes','home-101-hotfix5-link'].includes(openerId))
  return '#page-overview #'+openerId+'[href="#history-hotfix-101-26966"]';
 if(page==='overview'&&to==='#history-hotfix-101-25389'&&openerId==='home-101-hotfix4-link')
  return '#page-overview #'+openerId+'[href="#history-hotfix-101-25389"]';
 if(page==='p100'&&to==='#history-hotfix-101-26966'&&openerId==='history-secrets-hotfix5-link')
  return '#page-p100 #history-101-general-2[open] #history-secrets-hotfix5-link[href="#history-hotfix-101-26966"]';
 if(page==='overview'&&to==='#history-hotfix-101-25208'&&openerId==='home-101-hotfix3-link')
  return '#page-overview #'+openerId+'[href="#history-hotfix-101-25208"]';
 if(page==='overview'&&to==='#history-hotfix-101-24659'&&openerId==='home-101-hotfix2-link')
  return '#page-overview #'+openerId+'[href="#history-hotfix-101-24659"]';
 if(page==='overview'&&to==='#history-hotfix-101-24401'&&openerId==='home-101-hotfix-link')
  return '#page-overview #'+openerId+'[href="#history-hotfix-101-24401"]';
 if(page==='overview'&&to==='#history-patch-101-24252'&&openerId==='home-101-notice-link')
  return '#page-overview #'+openerId+'[href="#history-patch-101-24252"]';
 if(page==='p100'&&to==='#p100-sk-lightning-arrow'&&openerId==='synergy-lightning-arrow-patch')
  return '#page-p100 #skill-synergy-picker[open] #synergy-result #synergy-lightning-arrow-patch[href="#p100-sk-lightning-arrow"]';
 if(page==='p100'&&Object.hasOwn(topHistoryShortcuts,to)&&topHistoryShortcuts[to]===openerId)
  return '#page-p100 #'+openerId+'[href="'+to+'"]';
 if(page==='p100'&&to==='#history-patch-100c-12865'&&openerId==='history-known-sevira-current')
  return '#page-p100 #history-known-sevira-current[href="#history-patch-100c-12865"]';
 if(page==='p100'&&to==='#history-patch-100c-12865')
  return '#page-p100 #release-100b-details a[href="#history-patch-100c-12865"]';
 if(page==='tips'&&to==='#item-filter-1-0')
  return '#page-tips #tip-custom-shield-filters a[href="#item-filter-1-0"]';
 if(to==='#history-hotfix-100c-15409'&&page==='overview')return '#page-overview [data-patch-100c-hotfix-link][href="#history-hotfix-100c-15409"]';
 if(to==='#history-patch-100c-12865'&&['overview','tips'].includes(page))
  return '#page-'+page+' [data-patch-100c-link][href="#history-patch-100c-12865"]';
 return rolloutOriginSelectors[page];
}
// Native keyboard focus can be geometrically in the viewport while covered by
// the desktop sticky social ribbon. Only exact Home History links own this reveal.
function homeRolloutLink(link){
 const selector=link?.matches?.('a[href]')&&rolloutSelector('overview',link.hash,link.id);
 return !!selector&&link.matches(selector)&&!!link.closest('#page-overview.active');
}
function revealHomeRolloutLink(link){
 if(currentPage!=='overview'||document.activeElement!==link||!link.isConnected||!homeRolloutLink(link))return;
 const v=window.visualViewport;
 const top=Math.max(v?.offsetTop||0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
  .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
 const bottom=(v?.offsetTop||0)+(v?.height||innerHeight);
 const fragments=[...link.getClientRects()].filter(r=>r.height&&r.width);
 if(fragments.length&&fragments.some(r=>r.top<top-.5||r.bottom>bottom+.5))
  link.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
}
// This inline Atlas status owns the same keyboard-restoration boundary in
// History, including narrow landscape where the sticky bar can cover a focused
// fragment. No other History links are affected.
function atlasHotfixRolloutLink(link){
 return !!link?.matches?.('#page-p100.active #history-101-general-2[open] #history-secrets-hotfix5-link[href="#history-hotfix-101-26966"]');
}
function revealAtlasHotfixRolloutLink(link){
 if(currentPage!=='p100'||document.activeElement!==link||!link.isConnected||!atlasHotfixRolloutLink(link))return;
 const v=window.visualViewport;
 const top=Math.max(v?.offsetTop||0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
  .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
 const bottom=(v?.offsetTop||0)+(v?.height||innerHeight);
 const rs=[...link.getClientRects()].filter(r=>r.height&&r.width);
 if(!rs.length||bottom<=top)return;
 const first=Math.min(...rs.map(r=>r.top)),last=Math.max(...rs.map(r=>r.bottom));
 if(first<top-.5||last>bottom+.5){
  // Center the full link envelope in the actual unoccluded viewport, not
  // the layout viewport's midpoint behind the sticky chrome.
  const target=last-first<=bottom-top?(top+bottom)/2-(first+last)/2:top-first;
  window.scrollBy({top:-target,behavior:'instant'});
 }
}
function classCurrentTreeRolloutLink(link){
 const selector=link?.matches?.('a[data-class-current-tree-link][href="#passive-export-viewer-101"]')&&classCurrentTreeRolloutSelector(link.id);
 return !!selector&&link.matches(selector)&&!!link.closest('#page-classes.active');
}
function classPatchChangeRolloutLink(link){
 const selector=link?.matches?.('a[data-class-patch-change-link][href]')&&classPatchChangeRolloutSelector(link.id,link.hash);
 return !!selector&&link.matches(selector)&&!!link.closest('#page-classes.active');
}
function revealClassCurrentTreeRolloutLink(link){
 if(currentPage!=='classes'||document.activeElement!==link||!link.isConnected||
    !(classCurrentTreeRolloutLink(link)||classPatchChangeRolloutLink(link)))return;
 const v=window.visualViewport;
 const top=Math.max(v?.offsetTop||0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')]
  .filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
 const bottom=(v?.offsetTop||0)+(v?.height||innerHeight);
 const fragments=[...link.getClientRects()].filter(r=>r.height&&r.width);
 if(fragments.length&&fragments.some(r=>r.top<top-.5||r.bottom>bottom+.5))
  link.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
}
function revealExactRolloutLink(link){
 revealClassCurrentTreeRolloutLink(link);
 revealHomeRolloutLink(link);
 revealAtlasHotfixRolloutLink(link);
}
document.addEventListener('focusin',event=>{
 const link=event.target;
 if(!event.isTrusted||!(homeRolloutLink(link)||atlasHotfixRolloutLink(link)||classCurrentTreeRolloutLink(link)||classPatchChangeRolloutLink(link))||!link.matches(':focus-visible'))return;
 const seq=guideViewSequence,hash=location.hash,guard=new AbortController();
 const cancel=e=>{if(e.isTrusted)guard.abort();};
 for(const type of ['pointerdown','touchstart','wheel','keydown','input','pagehide','popstate','hashchange'])
  window.addEventListener(type,cancel,{capture:true,passive:true,signal:guard.signal});
 const reveal=()=>{
  if(!guard.signal.aborted&&seq===guideViewSequence&&location.hash===hash&&link.matches(':focus-visible'))
   revealExactRolloutLink(link);
 };
 reveal();
 requestAnimationFrame(()=>{reveal();guard.abort();});
});
const rolloutDocument=performance.timeOrigin;
let rolloutSequence=0,rolloutEnter=null,rolloutPending=null,rolloutArrival=null;
let homeEventNativeForward=null;
function clearHomeEventNativeForward(owner=homeEventNativeForward){
 if(!owner||homeEventNativeForward!==owner)return;
 homeEventNativeForward=null;
 document.documentElement.removeAttribute('data-home-event-native-forward');
}
// Native traversal can restore a saved scroll position after popstate and
// before hashchange. Only the paired Home event Forward owns instant motion.
window.addEventListener('popstate',event=>{
 clearHomeEventNativeForward();
 const arrival=history.state?.rolloutArrival;
 if(!event.isTrusted||currentPage!=='overview'||location.hash!=='#media-castle-event-24689'||
    arrival?.document!==rolloutDocument||arrival.to!==location.hash||!Number.isInteger(arrival.key))return;
 const owner={key:arrival.key};
 homeEventNativeForward=owner;
 document.documentElement.setAttribute('data-home-event-native-forward','');
 requestAnimationFrame(()=>requestAnimationFrame(()=>clearHomeEventNativeForward(owner)));
},{capture:true});
for(const type of ['pointerdown','touchstart','wheel','keydown','input','pagehide'])
 window.addEventListener(type,event=>{if(event.isTrusted)clearHomeEventNativeForward();},{capture:true,passive:true});

function rolloutOpenerLink(event){
 const opener=event.target.closest?.("a[href]");
 const selector=opener&&rolloutSelector(currentPage,opener.hash,opener.id);
 const link=selector&&opener.matches(selector)&&opener;
 return link&&link.closest('.page-view.active')&&document.activeElement===link?link:null;
}
document.addEventListener('keydown',event=>{
 rolloutEnter=null;
 if(!event.isTrusted||event.defaultPrevented||event.key!=='Enter'||event.isComposing||event.repeat||
  event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
 rolloutEnter=rolloutOpenerLink(event);
});
for(const type of ['pointerdown','keyup','focusout'])
 document.addEventListener(type,()=>{rolloutEnter=null;},true);
document.addEventListener('click',event=>{
 const enter=rolloutEnter;rolloutEnter=null;rolloutPending=null;
 if(!event.isTrusted||!plainGemCatalogueClick(event))return;
 const link=rolloutOpenerLink(event);
 // Firefox can give the trusted click synthesized by Enter a nonzero detail.
 if(!link||(event.detail!==0&&link!==enter)||link.hash===location.hash)return;
 if(currentPage==='search-roadmap'){
  if(location.hash!=='#page=search-roadmap')return;
  rememberGlobalSearchVisit();
 }
 const origin={document:rolloutDocument,key:++rolloutSequence,page:currentPage,from:location.hash,to:link.hash,openerId:link.id,y:scrollY};
 if(classPatchChangeRolloutLink(link))origin.classPatchOpener=link.id;
 history.replaceState({...history.state,rolloutOrigin:origin},'');
 rolloutPending=origin;
 // Commit this keyboard-owned fragment before Chromium can traverse Back ahead of hashchange.
 const oldURL=location.href;
 event.preventDefault();
 history.pushState(null,'',link.hash);
 handleHashRoute({oldURL});
});
function restoreRolloutOrigin(event){
 const from=event?.oldURL?new URL(event.oldURL).hash:null;
 const departed=rolloutArrival,pending=rolloutPending;
 rolloutPending=null;
 rolloutArrival=history.state?.rolloutArrival;
 if(pending?.from===from&&pending.to===location.hash){
  rolloutArrival={document:rolloutDocument,key:pending.key,to:pending.to};
  if(pending.classPatchOpener)rolloutArrival.classPatchOpener=pending.classPatchOpener;
  history.replaceState({...history.state,rolloutArrival},'');
 }
 const origin=history.state?.rolloutOrigin;
 if(!departed||!origin||departed.document!==rolloutDocument||origin.document!==rolloutDocument||
  departed.key!==origin.key||from!==origin.to||departed.to!==origin.to||
  location.hash!==origin.from||!Number.isFinite(origin.y)||(!Object.hasOwn(rolloutOriginSelectors,origin.page)&&origin.page!=='search-roadmap'))return false;
 if(origin.classPatchOpener&&
    (origin.page!=='classes'||origin.classPatchOpener!==origin.openerId||departed.classPatchOpener!==origin.classPatchOpener||
     !classPatchChangeRolloutSelector(origin.classPatchOpener,origin.to)))return false;
 if(origin.page==='search-roadmap'){
  if(origin.from!=='#page=search-roadmap'||!rolloutSelector(origin.page,origin.to,origin.openerId))return false;
  return restoreGlobalSearchVisit(event,origin);
 }
 routeToGuideView(origin.page,()=>{
  goPageReady(origin.page,false,true);
  const link=document.querySelector(rolloutSelector(origin.page,origin.to,origin.openerId));
  if(!link?.getClientRects().length)return;
  link.focus({preventScroll:true});
  window.scrollTo({top:origin.y,behavior:'instant'});
  revealExactRolloutLink(link);
  const seq=guideViewSequence,allowed=itemArrival(origin.from);
  // A later native fragment scroll can otherwise undo the first restoration.
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
   if(!allowed()||seq!==guideViewSequence||document.activeElement!==link)return;
   window.scrollTo({top:origin.y,behavior:'instant'});
   revealExactRolloutLink(link);
  }));
 });
 return true;
}
// Route initial hash (supports #page=analytics, #cls-witch, or #p100-sup-1)
function handleHashRoute(event) {
 const departedEntryClassesArrival=activeEntryClassesArrival;
 const entryClassesArrival=history.state?.entryClassesArrival;
 activeEntryClassesArrival=location.hash==='#page=classes'&&
  event?.oldURL&&new URL(event.oldURL).hash==='#page=p100'&&
  entryClassesArrival?.documentId===entryClassesDocumentId&&Number.isInteger(entryClassesArrival.serial)&&
  entryClassesArrival.from==='#page=p100'&&entryClassesArrival.to==='#page=classes'?entryClassesArrival:null;
 const departedSidebarAnalyticsArrival=activeSearchSidebarAnalyticsArrival;
 const sidebarArrival=history.state?.searchSidebarAnalyticsArrival;
 activeSearchSidebarAnalyticsArrival=location.hash==='#page=analytics'&&
  event?.oldURL&&new URL(event.oldURL).hash==='#page=search-roadmap'&&
  sidebarArrival?.documentId===entryAnalyticsDocumentId&&Number.isInteger(sidebarArrival.key)?sidebarArrival:null;
 const departedSearchEntryAnalyticsArrival=activeSearchEntryAnalyticsArrival;
 const arrival=history.state?.searchEntryAnalyticsArrival;
 activeSearchEntryAnalyticsArrival=location.hash==='#page=analytics'&&
  event?.oldURL&&new URL(event.oldURL).hash==='#page=search-roadmap'&&
  arrival?.documentId===entryAnalyticsDocumentId&&Number.isInteger(arrival.key)?arrival:null;
 const nativeOwner=homePagesNativeReturn;
 if(nativeOwner&&(!event?.oldURL||new URL(event.oldURL).hash!=='#page=media'||
   nativeOwner.visit!==activeMediaVisit||nativeOwner.receipt.from!==location.hash))clearHomePagesNativeReturn(nativeOwner);
 const previousNamedUpgrade=activeNamedUpgradeReceipt;activeNamedUpgradeReceipt=null;
 const mediaShadowPointer=pendingMediaShadowPointer;pendingMediaShadowPointer=false;
 const patchStatsArrival=pendingPatchStatsArrival;pendingPatchStatsArrival=null;
 if(!event&&restoreHomePlannerBack())return;
  const filterArrival=filterItemArrival;filterItemArrival=null;
  const h = window.location.hash.slice(1);
  if(h!=='media-castle-event-24689')clearHomeEventNativeForward();
  const analyticsReturn=document.documentElement.dataset.analyticsPatchReturn;
  if(analyticsReturn&&location.hash!==analyticsReturn&&
     !(h==='page=analytics'&&event?.oldURL&&new URL(event.oldURL).hash===analyticsReturn&&
       history.state?.analyticsPatchOrigin?.document===performance.timeOrigin&&history.state.analyticsPatchOrigin.to===analyticsReturn))
   delete document.documentElement.dataset.analyticsPatchReturn;
  if(restoreRolloutOrigin(event))return;
  if(restoreClassesPatchHistoryPair(event))return;
  if(restoreCurrentSupportBrowseOrigin(event))return;
  const browseArrival=history.state?.currentSupportBrowseArrival;
  activeCurrentSupportBrowse=location.hash==='#page=search-roadmap'&&browseArrival?.document===CURRENT_SUPPORT_BROWSE_DOCUMENT?browseArrival:null;
  if(restoreSkillSynergyItemOrigin(event)||restoreSkillSynergyBrowseOrigin(event)||restoreClassesSkillSynergyOrigin(event)||restoreMomentumClassOrigin(event))return;
  if(restoreAscendancyEvidenceOrigin(event)||restoreStarterMinionGuidesOrigin(event))return;
  if(restoreHotfixItemOrigin(event)||restoreHistoryGemTipOrigin(event)||restoreHomePatchOrigin(event)||restoreHomePlaystyleOrigin(event))return;
  if (!h) {
    // WebKit can retain focus on a now-hidden element and revive it on Forward.
    if(restoredAmendmentLink===document.activeElement)restoredAmendmentLink.blur();
    restoredAmendmentLink=null;
    showHomeFromHash(event);return;
  }
  if(filterRecordHash()){routeFilterRecords(event);return;}
  if(itemCatalogueHash()){
   const was=event?.oldURL?new URL(event.oldURL).hash:'';
   const returning=itemCatalogueHash(was);
   const here=catalogueItemFromHash(location.hash);
   const hotfixItem=was&&currentPage==='p100'&&here==='coin:prospero-s-coin:regular';
   const synergyItem=here===SYNERGY_LIMINAL_ITEM_ID&&pendingSynergyItem?.visit===performance.timeOrigin&&was===pendingSynergyItem.from;
   pendingSynergyItem=null;
   const cold=here&&!event&&performance.getEntriesByType('navigation')[0]?.type==='navigate'&&document.activeElement===document.body;
   const patchStatsItem=here===MOLTEN_TENET_ITEM_ID&&was===patchStatsArrival?.from&&location.hash===patchStatsArrival.to;
   const arrival=(cold||synergyItem||patchStatsItem)?itemArrival(location.hash):was==='#filter-records'?filterArrival:null;
   const origin=history.state?.itemPatchOrigin;
   const renameReturn=returning&&here===origin?.id&&was===origin.hash&&Number.isFinite(origin.y)
     ? {hash:was,y:origin.y,allowed:itemArrival(location.hash)} : null;
   const upgradeOrigin=history.state?.namedUpgradeOrigin,upgradeTarget=history.state?.namedUpgradeTarget;
   const lookup=lookupSearchState();
   const namedUpgradeReturn=returning&&previousNamedUpgrade?.visit===ITEM_CATALOGUE_HISTORY_VISIT&&
    upgradeOrigin?.serial===previousNamedUpgrade.serial&&upgradeOrigin.visit===previousNamedUpgrade.visit&&
    upgradeOrigin.from===location.hash&&upgradeOrigin.to===was&&upgradeOrigin.q===lookup.itemCatalogueQuery&&
    upgradeOrigin.version===lookup.itemCatalogueVersion&&upgradeOrigin.page===lookup.itemCataloguePage&&Number.isFinite(upgradeOrigin.y)
    ?{id:upgradeOrigin.id,to:upgradeOrigin.to,y:upgradeOrigin.y,allowed:itemArrival(location.hash,true)}:null;
   if(returning&&upgradeTarget?.visit===ITEM_CATALOGUE_HISTORY_VISIT&&
      upgradeTarget.from===was&&upgradeTarget.to===location.hash)activeNamedUpgradeReceipt=upgradeTarget;
   const focusId=returning?(here||catalogueItemFromHash(was)):hotfixItem?here:null;
   const focusPatch=!returning&&!!event?.oldURL&&was===origin?.hash;
   const {cataloguePagesReturn:pagesOrigin,...withoutPagesReturn}=history.state||{};
   const returnFromPages=!here&&!returning&&pagesOrigin?.documentTime===performance.timeOrigin&&
    pagesOrigin.from===location.hash&&pagesOrigin.to===was&&Number.isFinite(pagesOrigin.y);
   if(returnFromPages)history.replaceState(withoutPagesReturn,'');
   const pagesReturn=returnFromPages&&document.getElementById('mobile-pages-toggle')?.getClientRects().length
    ?{y:pagesOrigin.y,allowed:itemArrival(location.hash)}:null;
   const homeCategory=history.state?.homeCatalogueOrigin;
   const forwardHomeCategory=!!event?.oldURL&&location.hash==='#items'&&currentPage==='overview'&&
    homeCatalogueReturnToken!==null&&homeCategory?.token===homeCatalogueReturnToken&&homeCategory.from===was;
   if(forwardHomeCategory)homeSearchReturnToken=homeCatalogueReturnToken;
   routeItemCatalogue({focusSearch:forwardHomeCategory,focusId:renameReturn||namedUpgradeReturn?null:focusPatch?origin.id:focusId,focusPatch,focusPager:returning&&!focusId&&!namedUpgradeReturn,
    focusItemBlock:cold&&matchMedia('(max-width: 600px)').matches?'start':hotfixItem?'center':undefined,
    arrival,renameReturn,namedUpgradeReturn,pagesReturn,preserveScroll:!!(renameReturn||namedUpgradeReturn||pagesReturn)});return;
  }
  if(h==='passive-export-viewer-101'){
   routeToGuideView('classes',()=>{
    goPageReady('classes',false,true);
    const current=document.getElementById('passive-export-viewer-101'),archive=document.getElementById('passive-export-viewer');
    if(!current||!archive)return;
    archive.open=false;current.open=true;
    const summary=current.querySelector(':scope > summary');
    summary.focus({preventScroll:true});
    window.scrollBy({top:summary.getBoundingClientRect().top-globalSearchViewportTop()-8,behavior:'instant'});
    revealGuideFocus(summary);
   });
   return;
  }
  if(/^passive-node-101=[a-z0-9:_-]{1,90}$/i.test(h)){
   routeToGuideView('classes',()=>{goPageReady('classes',false);document.getElementById('passive-export-viewer-101')?.openPreviewRecord?.(h.slice('passive-node-101='.length));});return;
  }
  if(/^passive-node=[a-z0-9:_-]{1,90}$/i.test(h)){
   routeToGuideView('classes',()=>{goPageReady('classes',false);document.getElementById('passive-export-viewer')?.openPreviewRecord?.(h.slice(13));});return;
  }
  if(h==='historical-ascendancy-trees'||/^asc-(preview|historical|history)-/.test(h)){routeAscendancyEvidence(h);return;}
  if(location.hash===STARTER_MINION_HASH){openStarterMinionGuides();return;}
  if(/^home-(?:hotfix-[6-9]|dec12-(?:day2-)?launch-fix)$/.test(h)){
   routeToGuideView('overview',()=>{
    goPageReady('overview',false);
    const target=document.getElementById(h);
    const earlier=target?.closest('[data-home-earlier-hotfixes]');
    if(!earlier)return;
    earlier.open=true;
    target.tabIndex=-1;
    target.focus({preventScroll:true});
    window.scrollBy({top:target.getBoundingClientRect().top-globalSearchViewportTop()-8,behavior:'instant'});
   });
   return;
  }
  if(h==='classes-ascendancy-roster'){
   routeToGuideView('classes',()=>{
    goPageReady('classes',false);
    const title=document.getElementById('classes-ascendancy-roster-title');
    title?.focus({preventScroll:true});
    title?.scrollIntoView({block:'start',behavior:'instant'});
   });
   return;
  }
  if(h==='home-playstyle-paths')showClassesFromHash();
  else if(h==='media-castle-event-24689'&&(!event||currentPage==='overview'||!mediaVisitMarker())){
   routeToGuideView('media',()=>{
    goPageReady('media',false,true);
    const title=document.getElementById('media-castle-event-title');
    if(!title)return;
    title.focus({preventScroll:true});
    const align=()=>window.scrollBy({top:title.getBoundingClientRect().top-globalSearchViewportTop()-12,behavior:'instant'});
    align();
    startMediaVisit();
    const seq=guideViewSequence,allowed=itemArrival('#media-castle-event-24689');
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
     if(!allowed()||seq!==guideViewSequence||document.activeElement!==title)return;
     const r=title.getBoundingClientRect(),top=globalSearchViewportTop();
     const bottom=window.visualViewport?.height||innerHeight;
     if(r.top<top+4||r.bottom>bottom-4){align();rememberMediaVisit();}
    }));
   });
  }
  else if(isMediaRoute()&&event&&restoreMediaVisit(event))return;
  else if(h==='official-media'||h==='trailer-gallery'){
   routeToGuideView('media',()=>{
    goPageReady('media',false);
    const heading=document.getElementById('official-media');
    heading.tabIndex=-1;heading.focus({preventScroll:true});
   });
  }
  else if(h==='tip-ps5-dual-couch'){
   routeToGuideView('tips',()=>{
    goPageReady('tips',false);
    const tip=document.getElementById(h);
    if(!tip)return;
    tip.focus({preventScroll:true});
    window.scrollBy({top:tip.getBoundingClientRect().top-globalSearchViewportTop()-8,behavior:'instant'});
   });
  }
  else if(h==='tips-death-recap'||h==='tip-active-pause'){
   routeToGuideView('tips',()=>{
    goPageReady('tips',false);
    const heading=document.getElementById(h);
    if(!heading)return;
    heading.closest('details').open=true;
    heading.focus({preventScroll:true});
    heading.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
   });
  }
  else if(h==='launch-plan'||h==='gem-reshaping-tip'||h==='twitch-drops'){
   const saved=h==='launch-plan'&&history.state?.tipsClassGuideOrigin;
   const keyboardBack=event?.oldURL&&saved?.at===performance.timeOrigin&&saved.to===new URL(event.oldURL).hash&&
    saved.to==='#'+planClass&&Number.isFinite(saved.y)&&currentPage==='classes';
   const beforeLoad=document.activeElement;
   routeToGuideView('tips',()=>{
    const sameMove=document.activeElement===beforeLoad||document.activeElement===document.body;
    goPageReady('tips',false);
    // Keep the public gem bookmark separate so a late native fragment jump cannot override focus.
    const tip=document.getElementById(h==='gem-reshaping-tip'?'gem-reshaping-details':h);
    tip.closest('details').open=true;
    if(h==='twitch-drops')tip.focus({preventScroll:true});
    if(h==='gem-reshaping-tip')tip.querySelector('summary').focus({preventScroll:true});
    if(keyboardBack&&sameMove&&location.hash==='#launch-plan'){
     const source=tip.querySelector('#starter-picked a');
     if(source?.hash===saved.to){
      window.scrollTo({top:saved.y,behavior:'instant'});
      source.focus({preventScroll:true});
      const edge=globalSearchViewportTop()+8,rect=source.getBoundingClientRect();
      const bottom=(window.visualViewport?.height||innerHeight)-8;
      const move=rect.top<edge?rect.top-edge:rect.bottom>bottom?rect.bottom-bottom:0;
      if(Math.abs(move)>1)window.scrollBy({top:move,behavior:'instant'});
      return;
     }
    }
    const top=window.scrollY+tip.getBoundingClientRect().top-globalSearchViewportTop()-8;
    window.scrollTo({top,behavior:'instant'});
   });
  }else if(/^gear-recipe-[a-z0-9-]{1,64}$/.test(h)){
   routeToGuideView('p100',()=>{
    goPageReady('p100',false);
    const recipe=document.getElementById(h);
    const group=recipe?.closest('details#advanced-gear-setups');
    const title=recipe?.querySelector('h3');
    if(!group||!title)return;
    group.open=true;
    title.tabIndex=-1;
    title.focus({preventScroll:true});
    const owner=guideViewSequence;
    const align=()=>{
     const top=globalSearchViewportTop()+8;
     window.scrollBy({top:title.getBoundingClientRect().top-top,behavior:'instant'});
    };
    align();
    // Lazy artwork above the deep link can resize after the fragment has mounted.
    // Keep the still-focused heading in view briefly, without overriding user input.
    const controller=new AbortController();
    const observer=new ResizeObserver(ensureVisible);
    let timer;
    function stop(){
     observer.disconnect();controller.abort();clearTimeout(timer);
    }
    function ensureVisible(){
     if(controller.signal.aborted)return;
     if(location.hash!=='#'+h||owner!==guideViewSequence){stop();return;}
     // Native fragment scrolling can put focus back on body even after lazy mount.
     if(document.activeElement===document.body)title.focus({preventScroll:true});
     if(document.activeElement!==title){stop();return;}
     const r=title.getBoundingClientRect();
     if(r.top<globalSearchViewportTop()||r.bottom>innerHeight)align();
    }
    observer.observe(group);observer.observe(document.body);
    for(const key of ['pointerdown','wheel','touchstart','keydown'])
     window.addEventListener(key,stop,{capture:true,passive:true,signal:controller.signal});
    timer=setTimeout(stop,620);
    requestAnimationFrame(()=>requestAnimationFrame(ensureVisible));
    for(const delay of [100,250,450])setTimeout(ensureVisible,delay);
   });
  }else if(h==='item-filter-1-0'||h==='build-guide-information-1-0'||h==='caster-modifiers-1-0'||
    h==='history-hotfix-101-26966'||h==='history-hotfix-101-25389'||h==='history-hotfix-101-25208'||h==='history-hotfix-101-24659'||h==='history-hotfix-101-24401'||h==='history-patch-101-24252'||h==='history-hotfix-100c-15409'||h==='history-hotfix-100c-15301'||h==='history-hotfix-100c-13854'||h==='history-hotfix-100c-13417'||h==='history-hotfix-100c-13080'||h==='history-patch-100c-12865'||h==='hotfix-100b-3-title'||Object.values(HISTORY_100C_FIXES).includes(h)||[HISTORY_SKILL_NOTES,HISTORY_HOTFIX_NOTES,HISTORY_KNOWN_ISSUES].some(notes=>Object.values(notes).some(([id])=>id===h))){
   routeToGuideView('p100',()=>{
    goPageReady('p100',false);
    const ref=document.getElementById(h);
    if(!ref)return;
    if(ref.matches('details')){
     ref.open=true;
     ref.querySelector('summary')?.focus({preventScroll:true});
     ref.scrollIntoView({block:'start',behavior:'instant'});
     if(['item-filter-1-0','caster-modifiers-1-0','build-guide-information-1-0'].includes(h)&&matchMedia('(min-width:1081px)').matches){
      const summary=ref.querySelector(':scope > summary'),owner=guideViewSequence;
      const repair=new AbortController(),{signal}=repair;
      const stop=()=>repair.abort();
      for(const type of ['pointerdown','wheel','touchstart','keydown','hashchange'])
       window.addEventListener(type,stop,{capture:true,passive:true,signal});
      const reveal=()=>{
       if(signal.aborted||owner!==guideViewSequence||location.hash!=='#'+h||
          !summary||document.activeElement!==summary){stop();return;}
       const top=globalSearchViewportTop()+8,rect=summary.getBoundingClientRect();
       if(rect.top<top)window.scrollBy({top:rect.top-top,behavior:'instant'});
      };
      reveal();
      requestAnimationFrame(()=>requestAnimationFrame(()=>{reveal();stop();}));
     }
    }else{
     for(let group=ref.closest('details');group;group=group.parentElement.closest('details'))group.open=true;
     ref.focus({preventScroll:true});
     window.scrollBy({top:ref.getBoundingClientRect().top-globalSearchViewportTop()-8,behavior:'instant'});
    }
   });
  }else if(h==='reviewed-amendments'){
   routeToGuideView('p100',()=>{goPageReady('p100',false);document.getElementById(h)?.scrollIntoView({block:'start',behavior:'auto'});});
  }else if (h.startsWith('page=')) {
    const id=h.slice(5);
    if(id==='classes'){showClassesFromHash();return;}
    if(id==='analytics'&&restoreAnalyticsPatchOrigin(event))return;
    if(id==='search-roadmap'&&restoreSearchEntryAnalyticsOrigin(event,departedSearchEntryAnalyticsArrival))return;
    if(id==='search-roadmap'&&restoreSearchFilterNotesOrigin(event))return;
    if(id==='search-roadmap'&&restoreGlobalSearchVisit(event,null,departedSidebarAnalyticsArrival))return;
    if(id==='search-roadmap'&&event&&(history.state?.globalSearchFocus===performance.timeOrigin||(event.oldURL&&itemCatalogueHash(new URL(event.oldURL).hash)))){
      routeToGuideView(id,()=>{
        goPageReady(id,false);
        const search=document.getElementById('search-global');
        search?.focus({preventScroll:true});
        search?.scrollIntoView({block:'nearest',behavior:'instant'});
      });
      return;
    }
    if(id==='p050'){
      routeToGuideView('archive',()=>{
        resetPageFilters('archive',false);
        document.getElementById('ver-archive').value='LEGACY050';
        document.getElementById('source-archive').value='CHECKED';
        goPageReady('archive',false);
      });
      return;
    }
    if(id==='p100'&&(restoreEntryAnalyticsOrigin(event)||restoreEntryClassesOrigin(event,departedEntryClassesArrival)))return;
    if(id!=='overview'&&PAGES.some(p=>p.id===id))goPage(id,false);else showHomeFromHash(event);
  } else if (h.startsWith('patch=')) {
    const ver=h.slice(6);
    if(DATA.patches.some(p=>p.ver===ver)){
      if(!restoreHomePatchForward(event,ver))jumpToPatchVersion(ver,false);
    }else goPage('p100',false);
  } else if (h.startsWith('updates=')) {
    const ver=h.slice(8), returnEntry=history.state?.amendmentReturnEntry;
    const returning=returnEntry&&event?.oldURL&&new URL(event.oldURL).hash==='#'+returnEntry;
    const visit=history.state?.homePatchVisit;
    const keyboardHome=event?.oldURL&&currentPage==='overview'&&visit?.documentTime===performance.timeOrigin&&
     visit.linkId==='home-latest-amendments'&&visit.hash===location.hash&&new URL(event.oldURL).hash===visit.from;
    if(!getFullReleasePatches().some(p=>p.ver===ver))goPage('p100',false);
    else if(keyboardHome)routeToGuideView('p100',()=>{
     jumpToNoteRevisionsReady(ver,true,null);
     renderedHomePatchVisit=visit.key;
    });
    else jumpToNoteRevisions(ver,false,returning?returnEntry:null);
  } else if (h==='gem-catalogue'||h.startsWith('gem-catalogue=')) {
    openCheckedGemPatch(h.slice('gem-catalogue='.length));
  } else if (h==='skill-synergy') {
    const landing=history.state?.classesSkillSynergyLanding;
    const keyboardReturn=Boolean(event?.oldURL&&landing?.visit===performance.timeOrigin&&landing.from===new URL(event.oldURL).hash);
    openSkillSynergy(keyboardReturn);
  } else if (h==='watchlist') {
    jumpToWatchlist();
  } else if (h.startsWith('cls-')) {
    if(!event&&restoreWitchPlannerBookmark())return;
    let mediaActivation=null;
    if(h==='cls-shadow'&&event){
      const destination=history.state?.mediaShadowDestination;
      if(destination?.documentTime===performance.timeOrigin)mediaActivation=destination.activation;
      else if(currentPage==='media'&&event.oldURL&&isMediaRoute(new URL(event.oldURL).hash)){
        const opener=mediaVisits.get(activeMediaVisit)?.referenceOpener;
        if(opener?.hash==='#cls-shadow'&&document.activeElement===opener)mediaActivation='keyboard';
        else if(mediaShadowPointer)mediaActivation='pointer';
      }
    }
    if(DATA.classes.some(c=>c.id===h))jumpToClass(h,false,mediaActivation);else goPage('classes',false);
  } else if(h==='current-support-catalogue'||currentSupportSearchRows.has(h)){
    const support=currentSupportSearchRows.get(h);
    routeToGuideView('search-roadmap',()=>{
      resetPageFilters('global',false);
      const field=document.getElementById('search-global');
      field.value=support?support.entity+' 1.0.1':'1.0.1';
      document.getElementById('cat-global').value='Support Gems';
      goPageReady('search-roadmap',false);
      const destination=support?'#'+h:'#page=search-roadmap';
      if(!support){
       const receipt=pendingCurrentSupportBrowse;
       pendingCurrentSupportBrowse=null;
       const exact=receipt?.document===CURRENT_SUPPORT_BROWSE_DOCUMENT&&event?.oldURL&&new URL(event.oldURL).hash===receipt.from;
       activeCurrentSupportBrowse=exact?receipt:null;
       history.replaceState(exact?{currentSupportBrowseArrival:receipt}:null,'',destination);rememberGlobalSearchVisit();
      }
      const seq=guideViewSequence;
      requestAnimationFrame(()=>{
        if(seq!==guideViewSequence||currentPage!=='search-roadmap'||location.hash!==destination)return;
        if(!support){field.focus({preventScroll:true});revealGuideFocus(field);return;}
        const row=document.querySelector('#container-global [data-eid="'+h+'"]');
        if(!row)return;
        setEntryOpen(row,true,true);
        const button=row.querySelector('.toggle-label');
        button?.focus({preventScroll:true});revealGuideFocus(button);
      });
    });
  } else if (DATA.entries.some(e => e.id === h)||DATA.entry_aliases?.[h]||DATA.withdrawn_entries?.[h]) {
    jumpToEntry(h);
  } else {
    showHomeFromHash();
  }
}
if(guideDataReady){
 handleHashRoute();
 window.addEventListener('hashchange', handleHashRoute);
}

function initReleaseStreamerPromo(){
 const template=document.getElementById('release-streamer-promo-template');
 if(!template)return;
 const displayStart=Date.parse('2026-12-11T18:00:00Z');
 const eligibilityStart=Date.parse('2026-12-11T19:00:00Z'),end=Date.parse('2026-12-26T10:59:00Z');
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 // Match the sidebar's mobile-drawer breakpoint. The planner has no sidebar.
 const sidebar=document.getElementById('sidebar');
 const narrow=sidebar&&matchMedia('(max-width: 1080px)');
 let card=null, observer=null, timer=null, media=null, paused=false,promoFocus=null;
 function stopMedia(){
  if(media?.tagName==='VIDEO'){media.pause();media.removeAttribute('src');media.load();}
  media=null;
 }
 function fillMedia(){
  if(!card||Date.now()>=end)return;
  const box=card.querySelector('.release-streamer-promo-media');
  const toggle=card.querySelector('.release-streamer-promo-toggle');
  stopMedia();box.replaceChildren();toggle.hidden=true;
  function still(){
   stopMedia();toggle.hidden=true;
   media=document.createElement('img');media.alt='';media.width=400;media.height=300;
   media.src=template.dataset.poster;box.replaceChildren(media);
  }
  if(motion.matches){still();return;}
  const video=document.createElement('video');
  media=video;video.muted=true;video.defaultMuted=true;video.loop=true;video.playsInline=true;
  video.width=400;video.height=300;video.poster=template.dataset.poster;video.setAttribute('aria-hidden','true');
  video.addEventListener('error',()=>{if(media===video)still();},{once:true});
  const showState=()=>{if(media!==video||!card?.isConnected)return;toggle.hidden=false;toggle.textContent=video.paused?'Play animation':'Pause animation';};
  video.addEventListener('play',showState);
  video.addEventListener('playing',showState);video.addEventListener('pause',showState);
  toggle.onclick=()=>{
   paused=!video.paused;
   if(paused){
    video.pause();
    // Some players render frames before metadata and keep moving after pause.
    // Unload that stream to show the poster until the user restarts it.
    if(video.readyState===video.HAVE_NOTHING){
     video.removeAttribute('src');video.load();
    }
   }else{
    if(!video.hasAttribute('src'))video.src=template.dataset.video;
    video.play().catch(showState);
   }
   showState();
  };
  box.append(video);video.src=template.dataset.video;
  if(!paused)video.play().catch(showState);else showState();
 }
 function placeCard(){
  if(!card)return;
  const inSidebar=sidebar&&!narrow.matches;
  const parent=inSidebar?sidebar:template.parentElement;
  if(card.parentElement===parent)return;
  const before=inSidebar?null:template.nextSibling;
  const active=document.activeElement;
  // The mobile CSS can hide the sidebar and blur its focused child before
  // the media-query change callback. Do not steal a new focus target.
  const focused=card.contains(active)?active:active===document.body?promoFocus:null;
  if(card.isConnected&&typeof parent.moveBefore==='function')parent.moveBefore(card,before);
  else parent.insertBefore(card,before);
  if(focused&&document.activeElement===document.body)focused.focus({preventScroll:true});
 }
 function refresh(){
  clearTimeout(timer);
  const now=Date.now(),active=now>=displayStart&&now<end;
  if(!active&&card){
   if(card.contains(document.activeElement)){
    const currentPage=sidebar&&card.parentElement===sidebar&&sidebar.querySelector('.nav-link.active');
    const fallback=currentPage||document.querySelector('.pager-bar button:not([disabled])');
    fallback?.focus({preventScroll:true});
    if(currentPage)currentPage.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
   }
   observer?.disconnect();observer=null;stopMedia();card.remove();card=null;promoFocus=null;
  }
  if(now>=end)return;
  if(active&&!card){
   card=template.content.firstElementChild.cloneNode(true);
   card.addEventListener('focusin',event=>{promoFocus=event.target;});
   card.addEventListener('focusout',event=>{
    const movingOutOfSidebar=sidebar&&card?.parentElement===sidebar&&narrow.matches;
    if(!card?.contains(event.relatedTarget)&&(event.relatedTarget||!movingOutOfSidebar))promoFocus=null;
   });
   placeCard();
   if('IntersectionObserver'in window){
    observer=new IntersectionObserver(entries=>{
     if(entries.some(entry=>entry.isIntersecting)){observer?.disconnect();observer=null;fillMedia();}
    });
    observer.observe(card);
   }else fillMedia();
  }
  if(card)card.querySelector('[data-promo-start]').hidden=now>=eligibilityStart;
  const next=now<displayStart?displayStart:now<eligibilityStart?eligibilityStart:end;
  timer=setTimeout(refresh,Math.min(86400000,next-now));
 }
 narrow?.addEventListener('change',placeCard);
 motion.addEventListener('change',()=>{if(media)fillMedia();});
 document.addEventListener('visibilitychange',refresh);
 window.addEventListener('pageshow',refresh);
 refresh();
}
initReleaseStreamerPromo();
