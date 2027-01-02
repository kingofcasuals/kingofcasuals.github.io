// Dependency-free guide-specific syntax and numerical regression checks.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
// Mirror the independent Shell job's exact fixed-file checksum gates locally before build.
function verifyShellFixturePins(workflowText,readFixture){
 const expected=['tools/check_classes_patch_history_focus_browser.cjs','tools/check_exact_patch_stats_handoff_browser.cjs','tools/native_popup_observer.cjs','tools/prepare_native_popup_preview.py'];
 const strictChecks=workflowText.match(/sha256sum --check --strict/g)||[];
 assert.equal(strictChecks.length,2,'Shell fixed fixture checksum gates');
 const blocks=[...workflowText.matchAll(/^          printf '%s  %s\\n' ([\s\S]*?) \| sha256sum --check --strict$/gm)];
 assert.equal(blocks.length,2,'Shell exact checksum declarations');
 const pins=blocks.flatMap(block=>block[1].replace(/\\\n[ ]+/g,' ').trim().split(/\s+/));
 assert.equal(pins.length,expected.length*2,'Shell exact pin count');
 for(let i=0;i<expected.length;i++){
  const [digest,file]=pins.slice(i*2,i*2+2);
  assert.equal(file,expected[i],'Shell exact ordered fixture identity');
  assert.match(digest,/^[a-f0-9]{64}$/,'Shell exact SHA256 syntax');
  assert.equal(require('node:crypto').createHash('sha256').update(readFixture(file)).digest('hex'),digest,'Shell fixture checksum: '+file);
 }
}
const shellWorkflow=fs.readFileSync(path.join(__dirname,'../.github/workflows/guide-shell-diagnostic.yml'),'utf8');
const shellRead=file=>fs.readFileSync(path.join(__dirname,'..',file));
verifyShellFixturePins(shellWorkflow,shellRead);
const shellFirst='tools/check_classes_patch_history_focus_browser.cjs';
for(const bad of [
 ()=>verifyShellFixturePins(shellWorkflow,file=>file===shellFirst?Buffer.concat([shellRead(file),Buffer.from('altered')]):shellRead(file)),
 ()=>verifyShellFixturePins(shellWorkflow,file=>{if(file===shellFirst)throw new Error('missing fixture');return shellRead(file);}),
 ()=>verifyShellFixturePins(shellWorkflow.replace(shellFirst,'tools/not-the-reviewed-fixture.cjs'),shellRead),
 ()=>verifyShellFixturePins(shellWorkflow.replace(/([a-f0-9]{64})( tools\/check_classes_patch_history_focus_browser\.cjs)/,'0'.repeat(64)+'$2'),shellRead),
 ()=>verifyShellFixturePins(shellWorkflow.replace('sha256sum --check --strict','sha256sum --check'),shellRead)
]) assert.throws(bad,undefined,'Shell pin oracle must reject changed/missing/wrong fixture, digest or gate');
console.log('PASS: exact four Shell fixture SHA256 gates; five negative cases rejected.');
const root=path.join(__dirname,'../docs/poe2'),html=require('./read_guide.cjs')(process.argv[2]);
const scripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)];
assert.equal(scripts.length,1);
const code=scripts[0][1];new vm.Script(code,{filename:'poe2/index.html'});
const data=JSON.parse(code.match(/^const DATA = (\{.*\});$/m)[1]),manifest=JSON.parse(code.match(/^const NUMERIC_DETAILS = (\{.*\});$/m)[1]);
assert.equal(new Set(data.entries.map(e=>e.id)).size,data.entries.length);
const pageIds=[...code.matchAll(/\{ id: '([^']+)',\s+label:/g)].map(match=>match[1]);
assert.deepEqual(pageIds,['overview','analytics','classes','p100','tips','archive','search-roadmap','media']);
// The sidebar retains buttons; the top tabs are real destinations with the guarded ordinary click.
const topPageTabs=html.match(/<nav class="page-tabs-bar" aria-label="Site pages">([\s\S]*?)<\/nav>/)[1];
for(const id of pageIds){
 const shortcut=id==='search-roadmap'?' aria-keyshortcuts="/" title="Global Search (press /)"':'';
 const sidebarButton='<button class="nav-link'+(id==='overview'?' active':'')+'" data-page="'+id+'"'+shortcut+' onclick="goPage(\''+id+'\')">';
 const topAnchor='<a class="page-tab'+(id==='overview'?' active':'')+'" data-page="'+id+'"'+shortcut+' href="#page='+id+'" style="font-family:Arial,sans-serif;line-height:normal;text-decoration:none" onclick="if(plainGemCatalogueClick(event)){event.preventDefault();goPage(\''+id+'\')}">';
 assert.equal(html.split(sidebarButton).length-1,1,id+' exact sidebar button');
 assert.equal(topPageTabs.split(topAnchor).length-1,1,id+' exact native top destination and guarded ordinary click');
 if(id==='search-roadmap'){
  assert.equal(html.split(sidebarButton+'<span>7. Global Search</span><kbd class="search-shortcut-hint" aria-hidden="true">/</kbd></button>').length-1,1,'exact optional nonfocusable sidebar Search hint');
  assert.equal(topPageTabs.split(topAnchor+'<span class="pt-num">P7</span> Global Search</a>').length-1,1,'unchanged native top Search label');
  assert.equal(html.split('<kbd class="search-shortcut-hint" aria-hidden="true">/</kbd>').length-1,1);
  assert.equal((topPageTabs.match(/search-shortcut-hint/g)||[]).length,0,'no duplicate top Search hint');
 }
 assert.equal([...html.matchAll(/<(?:a|button)\b[^>]*\bdata-page="([^"]+)"/g)].filter(m=>m[1]===id).length,2,id+' is present exactly once in sidebar and page tabs');
}
assert.equal([...topPageTabs.matchAll(/<a\b[^>]*\bdata-page="([^"]+)"/g)].map(m=>m[1]).join(','),pageIds.join(','),'native top page order');
assert.equal((topPageTabs.match(/<button\b/g)||[]).length,0,'top page destinations are native links');
assert.match(html,/id="page-media"/);
assert.match(code,/const ROW_LIMIT=25;/);
assert.match(code,/Key change \(old → new\)/);
assert.doesNotMatch(code,/Key Delta/i);
assert.match(code,/sourceFilter==='PENDING'&&!isPendingProperties\(e\)/);
assert.match(code,/onlyCheckedGems&&!checkedGemNumbers\(e\)/);
assert.match(code,/renderGemDetails\(r\)/);
assert.match(code,/function jumpToEntry\(entryId\)/);
const esc=code.slice(code.indexOf('function esc(s)'),code.indexOf('const REFERENCE_KIND_LABELS'));
const coverage=code.slice(code.indexOf('function isChecked(e)'),code.indexOf('function initCasualGuide()'));
const numerical=code.slice(code.indexOf('const numericBundleCache'),code.indexOf('function renderEntryTitle(r)'));
const ctx=vm.createContext({DATA:data,NUMERIC_DETAILS:manifest});
vm.runInContext(esc+coverage+numerical,ctx);
const call=(name,...args)=>ctx[name](...args);
for(const [state,previous,current,expected] of [
 ['changed',10,11,'Higher value'],['changed',11,10,'Lower value'],
 ['changed',[2,39],[3,59],'Higher range'],['changed',[3,59],[2,39],'Lower range'],
 ['changed',[2,60],[3,59],'Changed'],['changed',null,47,'Changed'],
 ['newly_disclosed',null,47,'Newly disclosed / no prior value'],
 ['reworked',12,21,'Reworked; not a direct comparison']
]) assert.equal(call('gemStatStateLabel',{state,previous,current}),expected);
const pending=data.entries.filter(e=>call('isPendingProperties',e));
assert.equal(pending.length,data.entries.filter(e=>call('awaitsFullProperties',e)&&manifest[e.ver]?.records?.[e.id]!=='complete').length);
const entries=new Map(data.entries.map(e=>[e.id,e]));
// Every playable Ascendancy badge has an exact supporting historical step.
const badgeScopeCode=code.slice(code.indexOf('function ascendancyBadgePatch('),code.indexOf('function renderClasses()'));
const badgeScopeCtx=vm.createContext({});vm.runInContext(badgeScopeCode,badgeScopeCtx);
const badgeScopes=data.classes.filter(c=>c.id!=='cls-unreleased').flatMap(c=>c.ascendancies.map(a=>[c,a,badgeScopeCtx.ascendancyBadgePatch(c,a)]));
assert.equal(badgeScopes.length,26);
assert.equal(badgeScopes.filter(([c,a,patch])=>patch==='1.0.0').length,25);
for(const [cls,a,patch] of badgeScopes){
 assert.equal(patch,cls.id==='cls-witch'&&a.name==='Lich'?'1.0.0c':'1.0.0',a.name);
 assert.ok(a.timeline.some(st=>st[0]===patch&&st[1]===a.verdict),a.name);
}
const lichBadge=badgeScopes.find(([c,a])=>c.id==='cls-witch'&&a.name==='Lich');
assert.equal(lichBadge[1].verdict,'NERF');
assert.deepEqual(lichBadge[1].timeline.filter(st=>st[0].startsWith('1.')).map(st=>st.slice(0,2)),[['1.0.0','UNTOUCHED'],['1.0.0c','NERF'],['1.0.1','UNTOUCHED']]);
for(const c of data.classes.filter(c=>c.id==='cls-unreleased'))for(const a of c.ascendancies)assert.equal(badgeScopeCtx.ascendancyBadgePatch(c,a),'');
assert.equal(badgeScopeCtx.ascendancyBadgePatch({id:'cls-witch'},{verdict:'BUFF',timeline:[['1.0.0','NERF','x']]}),'');

// Casual wording belongs only to these exact 1.0 patch cards, not to other ranks
// or historical/current-client number tables.
for(const [id,name,category,delta,detail,source] of [
 ["p100-sk-6-elemental-sundering","Elemental Sundering","Skills","Base attack-speed multiplier 55% → 80%; removed 50% more Cold Pulse damage from unique enemies","The attack swings faster, but Cold Pulses that start from a Unique enemy no longer get the extra 50% more damage.","https://poe2db.tw/us/Version_1.0.0"],
 ["p100-sk-11","Magma Barrier","Skills","Full charge 8s → 4s; cooldown recovery modifies the interval","Base full charge now takes 4 seconds instead of 8. Cooldown Recovery Rate affects how quickly it charges; the notes clarify that interaction.","https://poe2db.tw/us/Version_1.0.0"],
 ["p100-sk-12","Charge Regulation","Skills","Power Charge: 24–26% more → 27–30% increased critical chance; Frenzy: 24–25% → 18–19% increased skill speed","At gem levels 14–20, the Power Charge bonus adds to other increases in Critical Hit Chance instead of multiplying separately. The Frenzy Charge bonus is to Skill Speed, not just Attack Speed.","https://poe2db.tw/us/Version_1.0.0"],
 ["p100-sk-17-overwhelming-presence","Overwhelming Presence","Skills","Threshold modifier becomes less rather than reduced: ailments 18–24%; stun 19–25%","At gem levels 8–20, it takes less buildup to inflict elemental ailments (18–24% less threshold) and Stun enemies (19–25% less threshold) within your Presence. These multiply separately rather than adding to other reductions. The notes do not give the old numeric range.","https://poe2db.tw/us/Version_1.0.0"],
 ["p100-sup-5-cooldown-recovery-i","Cooldown Recovery I","Support Gems","25% → 30% increased cooldown recovery rate","The skill recharges faster; the new 30% is recovery rate, not 30% off the cooldown timer.","https://pathofexile2.com/community/post/683/comment/1831#:~:text=Cooldown%20Recovery%20I%3A"],
 ["p100-sup-5-cooldown-recovery-ii","Cooldown Recovery II","Support Gems","30% → 40% increased cooldown recovery rate","The skill recharges faster; the new 40% is recovery rate, not 40% off the cooldown timer.","https://pathofexile2.com/community/post/683/comment/1831#:~:text=Cooldown%20Recovery%20II%3A"],
 ["p100-sup-11","Projectile Acceleration I","Support Gems","40% more → 40% increased projectile speed","The 40% now adds to other increases in Projectile Speed instead of multiplying your speed separately. How much speed you gain now depends on your other Projectile Speed bonuses.","https://poe2db.tw/us/Version_1.0.0"],
 ]){
 const row=entries.get(id);
 assert.deepEqual([row.entity,row.cat,row.ver,row.delta,row.detail,row.source_url],[name,category,'1.0.0',delta,detail,source],id+' exact casual detail, version, original change and source');
}
for(const [id,slug] of [['p100-uni-2','Abyssus'],['p100-uni-2-siegebreaker','Siegebreaker']]){
 const row=entries.get(id);
 assert.ok(row.references.some(ref=>ref.kind==='verified'&&ref.url==='https://poe2db.tw/us/'+slug));
 assert.equal(call('isPendingProperties',row),true,'external identity matches do not establish gem or item numbers');
}

for(const [id,destination] of [['p100-sk-19','Essence_Drain'],['p100-rev1208-contagion','Contagion']]){
 const row=entries.get(id);
 assert.ok(row.references.some(ref=>ref.kind==='verified'&&ref.url==='https://poe2db.tw/us/'+destination));
 assert.notEqual(row.source_url,'https://poe2db.tw/us/'+destination);
}

// Validate both directions: each advertised profile must exist in the matching
// bundle, and a bundled profile must never be absent from the manifest.
const publishedProfiles=new Map();
let checked=0;
for(const [version,spec] of Object.entries(manifest)){
 const bundle=JSON.parse(fs.readFileSync(path.join(root,spec.file),'utf8'));
 assert.equal(bundle.schema_version,1);assert.equal(bundle.version,version);assert.equal(bundle.revision,spec.revision);
 assert.deepEqual(Object.keys(spec.records).sort(),Object.keys(bundle.records).sort(),version+' manifest/bundle IDs');
 for(const [id,r] of Object.entries(bundle.records)){
  const row=entries.get(id);
  assert.ok(row,id+' must identify a stable ledger row');
  assert.equal(row.ver,version,id);
  assert.equal(r.entity,row.entity,id);
  assert.equal(r.category,row.cat,id);
  assert.ok(['partial','complete'].includes(r.coverage),id+' coverage must be supported');
  assert.equal(spec.records[id],r.coverage,id+' manifest/bundle coverage');
  assert.equal(call('numericCoverage',row),r.coverage,id+' exact runtime coverage');
  assert.ok(Array.isArray(r.stats)&&Array.isArray(r.properties)&&(r.stats.length||r.properties.length),id+' needs cited values or properties');
  assert.ok(Array.isArray(r.sources)&&r.sources.length,id+' needs evidence');
  assert.match(call('renderGemDetails',row),/ontoggle="if\(this.open\)loadGemDetails\(this\)"/);
  const statTable=call('gemStatTable',r,version);
  assert.match(statTable,/Property|No exact/);
  if(r.stats.length){
   assert.ok(statTable.includes(version.startsWith('0.')?'Before '+version+'*':'Previous*'),id);
   assert.ok(statTable.includes(version.startsWith('0.')?'In '+version:'This patch'),id);
  }
  assert.equal(call('visibleGemStats',r).length,r.stats.length,id+' runtime stat count');
  for(const l of call('gemLevels',r))assert.ok(call('visibleGemStats',r,String(l)).every(s=>s.level===null||s.level===l));
  assert.ok(!publishedProfiles.has(id),id+' cannot occur in multiple bundles');
  publishedProfiles.set(id,r);
  checked++;
 }
}
assert.equal(checked,Object.values(manifest).reduce((n,spec)=>n+Object.keys(spec.records).length,0));
// Keep 0.2.0 endpoints, thresholds and patch identity separate from live stats.
const skill020=id=>publishedProfiles.get('p020-sk-'+id);
const stat020=(id,key)=>skill020(id).stats.filter(s=>s.key===key);
for(const [name,key,old,newValue] of [
 ['explosive','ignite-magnitude',100,200],['poisonous','poison-magnitude',100,200],
 ['bleeding','bleed-magnitude',100,200],['fulminating','shock-chance',100,200],['shattering','freeze-buildup',100,200],
]){
 const id=name+'-concoction',r=skill020(id);
 const [a]=stat020(id,key),[c]=stat020(id,'mana-flask-charges-per-use');
 assert.deepEqual([a.previous,a.current,a.modifier,c.previous,c.current,c.unit],[old,newValue,'more',3,5,'charges'],id);
 assert.ok(r.properties.some(p=>p.text.includes('unarmed weapon set')&&p.text.includes('not your base unarmed damage')),id);
}
const ranges020=(id,key)=>stat020(id,key).map(s=>[s.level,s.previous,s.current,s.unit]);
assert.deepEqual(ranges020('voltaic-grenade','explosion-radius'),[[1,1.8,2,'metres'],[20,2.4,2.4,'metres']]);
assert.deepEqual(ranges020('permafrost-bolts','freeze-buildup'),[[20,80,186,'%']]);
assert.deepEqual(ranges020('shard-scavenger','minimum-reload-trigger-interval'),[[8,9.3,7.3,'seconds'],[20,8.2,6.1,'seconds']]);
assert.deepEqual(ranges020('barrage','repeat-damage'),[[5,23,50,'%'],[20,15,50,'%']]);
assert.deepEqual(ranges020('barrage','skill-attack-time-added-to-cooldown'),[[5,1440,560,'%'],[20,1215,410,'%']]);
assert.deepEqual(ranges020('barrage','cooldown-cap'),[[null,null,30,'seconds']]);
assert.deepEqual(ranges020('ice-shards','bonus-damage-age'),[[null,1,0.5,'seconds']]);
assert.equal(stat020('stormblast-bolts','reload-speed-penalty')[0].state,'removed');
assert.equal(stat020('stormblast-bolts','reload-speed-penalty')[0].current,null);
assert.equal(stat020('cluster-grenade','mini-explosion-radius')[0].component,'Mini Grenades');
assert.equal(skill020('galvanic-shards').entity,'Galvanic Shards');
assert.match(entries.get('p100-sk-4').entity,/Shockburst Shards/);
assert.ok(publishedProfiles.get('p010e-sk-barrage').sources.every(s=>s.version==='0.1.0e'));
assert.ok(publishedProfiles.get('p100-rev1211-permafrost-bolts').sources.every(s=>s.version==='1.0.0'));
assert.ok(!manifest['1.0.0'].records['p020-sk-barrage']);
console.log('PASS: 0.2.0 skill scopes, Concoction charge costs, Barrage endpoints, and historical/live isolation.');
// 1.0 official numerical addendum: do not spread a granted effect to its supported skill.
const profile100=id=>publishedProfiles.get('p100-'+id);
const stat100=(id,key)=>profile100(id).stats.filter(s=>s.key===key);
const endpoints100=(id,key)=>stat100(id,key).map(s=>[s.level,s.previous,s.current]);
assert.deepEqual(endpoints100('sup-creeping-chill','cold-damage-per-second'),[[1,null,9.7],[20,null,469.6]]);
assert.ok(profile100('sup-creeping-chill').stats.every(s=>s.component==='Creeping Chill'&&s.condition.includes('supported skill level')));
assert.deepEqual(endpoints100('sup-deadly-resolve','attack-damage'),[[1,90,90],[20,367,438]]);
assert.ok(profile100('sup-deadly-resolve').stats.every(s=>s.component==='Deadly Resolve'));
assert.match(stat100('sup-delayed-reaction','hazard-base-duration')[0].condition,/no duration/);
assert.deepEqual(endpoints100('sup-harmonic-remnants-i','remnant-pickup-reach'),[[null,35,40]]);
assert.deepEqual(endpoints100('sup-harmonic-remnants-ii','remnant-pickup-reach'),[[null,35,60]]);
assert.deepEqual(endpoints100('sup-harmonic-remnants-ii','extra-remnant-chance'),[[null,20,null]]);
assert.deepEqual(endpoints100('sup-skittering-stone-i','minion-duration'),[[null,10,20]]);
assert.deepEqual(endpoints100('sup-skittering-stone-ii','minions-per-trigger'),[[null,2,1]]);
assert.equal(stat100('sk-skeletal-brute','shattering-roar-cold-damage')[0].component,'Command: Shattering Roar');
assert.equal(stat100('sk-profane-ritual','decay-per-second')[0].unit,'Decay/second');
assert.ok(!manifest['0.3.0'].records['p100-sk-spark']);
console.log('PASS: exact 1.0 support identities, granted-effect scope, prior values and historical isolation.');
function checkOptionalProfile(row){
 const r=publishedProfiles.get(row.id);
 if(!r){
  assert.equal(manifest[row.ver]?.records?.[row.id],undefined,row.id+' cannot advertise an absent profile');
  assert.equal(call('numericCoverage',row),'',row.id+' absent coverage');
  assert.doesNotMatch(call('renderGemDetails',row),/gem-number-drawer/,row.id+' absent drawer');
  return '';
 }
 assert.equal(call('numericCoverage',row),r.coverage,row.id);
 assert.ok(call('renderGemDetails',row).includes('<summary>From the '+(row.ver==='1.0.0'?'1.0':row.ver)+' patch notes'+(r.coverage==='complete'?'':' (partial)')+'</summary>'),row.id+' drawer version and coverage label');
 return r.coverage;
}
function checkPendingIndexRow(row){
 assert.ok(call('awaitsFullProperties',row),row.id+' retains its incomplete-announcement marker');
 const level=checkOptionalProfile(row);
 assert.equal(call('isPendingProperties',row),level!=='complete',row.id);
 assert.equal(call('sourceTagLabel',row),level==='complete'?'All listed patch stats':level==='partial'?'Some patch stats':call('wasNameOnly',row)?'Name listed · stats pending':'Stats pending',row.id);
}
const partialUniques=['p100-uni-2-ashcaller','p100-uni-2-hiltless','p100-uni-2-redbeak'];
for(const id of partialUniques){
 const row=entries.get(id);
 assert.ok(row?.properties_pending,id+' retains its pending source marker');
 checkPendingIndexRow(row);
}
const essenceDrain=entries.get('p100-sk-19');
assert.ok(call('isChecked',essenceDrain));
assert.ok(checkOptionalProfile(essenceDrain),essenceDrain.id+' already has a reviewed numerical profile');
assert.ok(!call('isChecked',entries.get('p100-sup-rem-rapid-attacks-iii')));
assert.ok(data.entries.filter(e=>e.notes_revision?.date==='2026-12-08').every(e=>e.notes_revision.primary_verified));

assert.equal(call('formatGemValue',[2,39],'damage','base'),'2–39 damage');
assert.equal(call('formatGemValue',35,'%','more'),'35% more');
assert.equal(call('formatGemValue',null,'%','more'),'Not supplied');
assert.ok(call('formatGemValue',0,'number','flat')==='0');
if(pending.length)assert.match(call('renderGemDetails',pending.find(e=>!call('numericCoverage',e))||pending[0]),/patch notes don’t list all the stats|From the .* patch notes/);
const future={id:'future-test',ver:'1.1.0',entity:'Synthetic fixture only',cat:'Skills',source_status:'Checked fixture',verdict:'NEW',delta:'Introduced in 1.1.0',detail:'Fixture'};
assert.equal(call('numericCoverage',future),'');
console.log('PASS: guide JS syntax, '+pageIds.length+' pages, pagination 25, stable IDs, pending and numerical filters, '+checked+' linked profiles, exact level filtering, numeric formatting and future-version fallback.');

(async function publicationFetchesOnlyTheSelectedProfile(){
 const [ver,spec]=Object.entries(manifest)[0]||[];
 if(!spec)return;
 const bundle=JSON.parse(fs.readFileSync(path.join(root,spec.file),'utf8'));
 const [id,record]=Object.entries(bundle.records)[0]||[];
 if(!record)return;
 const {createHash,webcrypto}=require('node:crypto');
 const envelope=(revision,extra={})=>Buffer.from(JSON.stringify({schema_version:1,version:ver,revision,id,record,...extra}));
 const good=envelope(spec.revision), future=envelope(spec.revision+1);
 const hash=buf=>createHash('sha256').update(buf).digest('hex');
 const configure=(rev,declared)=>({[ver]:{...spec,revision:rev,assets:{[id]:hash(declared)}}});
 function loader(version,declared,changes){
  const calls=[],navigation=[];
  const win={location:{href:'https://example.invalid/docs/poe2/?x=y',replace(url){navigation.push(url);}}};
  const sandbox=vm.createContext({NUMERIC_PROFILE_ASSETS:true, DATA:data, NUMERIC_DETAILS:configure(version,declared),
   crypto:webcrypto, TextDecoder, URL, window:win,
   fetch:async url=>{calls.push(url);const payload=changes(calls.length);return typeof payload==='number'
    ?{ok:false,status:payload}:{ok:true,arrayBuffer:async()=>payload};}});
  vm.runInContext(esc+coverage+numerical,sandbox);
  return {calls, navigation, sandbox, load:()=>sandbox.loadNumericProfile(ver,id)};
 }
 const transient=loader(spec.revision,good,n=>n===1?503:good);
 assert.equal(transient.calls.length,0);
 await assert.rejects(transient.load(),/HTTP 503/);
 assert.deepEqual(JSON.parse(JSON.stringify(await Promise.all([transient.load(),transient.load()]))),[record,record]);
 assert.equal(transient.calls.length,2);
 assert.equal(transient.calls[0],'./data/gem-profile-assets/'+ver+'/r'+spec.revision+'/'+id+'.'+hash(good)+'.json');
 const stale=loader(spec.revision,good,()=>404);
 for(let i=0;i<2;i++)await assert.rejects(stale.load(),e=>e.stale&&e.message==='Profile unavailable');
 assert.equal(stale.calls.length,1);
 stale.sandbox.refreshGuideForGem(id);
 assert.equal(new URL(stale.navigation[0]).hash,'#'+id);
 assert.equal(new URL(stale.navigation[0]).searchParams.has('_guide_refresh'),true);
 const changed=loader(spec.revision,good,()=>future);
 await assert.rejects(changed.load(),/Profile digest mismatch/);
 const fresh=loader(spec.revision+1,future,()=>future);
 assert.deepEqual(JSON.parse(JSON.stringify(await fresh.load())),record);
 assert.notEqual(fresh.calls[0],stale.calls[0]);
 const impostor=envelope(spec.revision,{record:{...record,entity:'Wrong entity'}});
 const nested=loader(spec.revision,impostor,()=>impostor);
 await assert.rejects(nested.load(),/Record not matched/);
 await assert.rejects(nested.load(),/Record not matched/);
 assert.equal(nested.calls.length,1);
 const wrong=envelope(spec.revision,{id:'incorrect-id'});
 await assert.rejects(loader(spec.revision,wrong,()=>wrong).load(),/Mismatched profile asset/);
 console.log('PASS: content-addressed profiles, same-shard concurrency, stale classification, exact refresh, identity and transient retry.');
})().catch(err=>{ console.error(err);process.exitCode=1; });

// Historical patch summaries are validated as notes, not as full numerical profiles.
const historicalSummaries = {
 'p050-sk-2-snipe': ['MIXED', /913% to 764%.*3062% to 3067%/],
 'p050-sup-2-volt': ['MIXED', /2 Voltaic Charge per metre instead of 3.*1%.*5% per ten/],
 'p050-sk-1-wing-blast': ['BUFF', /shockwave.*not say it applies to the whole skill/],
 'p050-sk-2-rolling-slam': ['MIXED', /1\.5 to 1 second/],
 'p050-sup-2-culmination-ii': ['MIXED', /6 seconds.*up from 4/],
 'p050-sk-1-gathering-storm': ['REWORK', /Shocked Ground.*Tempest Shockwave/],
 'p050-sk-1-tame-beast': ['BUFF', /tame a new beast.*enough Spirit/],
 'p050-sk-2-poisonburst-arrow': ['NERF', /20% more Poison magnitude to 10% more/],
 'p050-sup-2': ['MIXED', /Self-damage.*20% to 10%.*enemy Ignite/s],
 'p050-sup-2-infernal-legion-ii': ['MIXED', /Self-damage.*enemy Ignite.*within 2 metres/s],
 'p050-sup-2-infernal-legion-iii': ['REMOVED', /no longer be obtained.*existing copies/],
 'p050-sup-2-shock-conduction-ii': ['REMOVED', /no longer be obtained.*existing copies/]
};
for(const [id,[verdict,detail]] of Object.entries(historicalSummaries)){
 const row=entries.get(id);
 assert.equal(row.ver,'0.5.0',id);
 assert.equal(row.verdict,verdict,id);
 assert.match(row.detail,detail,id);
 if(id==='p050-sup-2-infernal-legion-ii')assert.match(row.delta,/20% Fire Resistance/);
 assert.ok(row.references.some(r=>r.kind==='patch'&&r.url.startsWith('https://www.pathofexile.com/forum/view-thread/3932540#:~:text=')),id);
}
const exactReferences = {
  'p100-sk-new-blade-vortex':'https://poe2db.tw/us/Blade_Vortex',
  'p100-sk-new-viper-strike':'https://poe2db.tw/us/Viper_Strike',
  'p100-sk-new-whirling-blades':'https://poe2db.tw/us/Whirling_Blades',
  'p100-sk-sys6-parry':'https://poe2db.tw/us/Parry',
  'p100-sk-sys6-raise-shield':'https://poe2db.tw/us/Raise_Shield',
  'p100-sk-new-blade-plunge':'https://poe2db.tw/us/Blade_Plunge',
  'p100-sk-new-bloodied-blade':'https://poe2db.tw/us/Bloodied_Blade',
  'p100-sk-new-charged-slash':'https://poe2db.tw/us/Charged_Slash',
  'p100-sk-new-worldcutter':'https://poe2db.tw/us/Worldcutter',
  'p100-sk-new-electrocution-trap':'https://poe2db.tw/us/Electrocution_Trap',
  'p100-sk-new-poison-trap':'https://poe2db.tw/us/Poison_Trap',
  'p100-sk-new-blade-conduit':'https://poe2db.tw/us/Blade_Conduit',
  'p100-sk-new-intimidate':'https://poe2db.tw/us/Intimidate',
  'p100-sk-new-earthrend':'https://poe2db.tw/us/Earthrend',
  'p100-sk-new-engage':'https://poe2db.tw/us/Engage',
  'p100-sup-sys1-catalysing-elements':'https://poe2db.tw/us/Catalysing_Elements',
  'p100-sup-sys1-electromagnetism':'https://poe2db.tw/us/Electromagnetism',
  'p100-sup-sys1-fan-the-flames-ii':'https://poe2db.tw/us/Fan_The_Flames_II',
  'p100-sup-sys1-living-lightning-ii':'https://poe2db.tw/us/Living_Lightning_II',
  'p100-sup-sys1-mana-flare':'https://poe2db.tw/us/Mana_Flare',
  'p100-sup-sys1-static-shocks':'https://poe2db.tw/us/Static_Shocks',
  'p100-checked-arc':'https://poe2db.tw/us/Arc',
  'p100-sup-12-feeding-frenzy-ii':'https://poe2db.tw/us/Feeding_Frenzy_II'
};
for (const [id, url] of Object.entries(exactReferences)) {
  const row = entries.get(id);
  assert.ok(row.references.some(r => r.kind === 'verified' && r.name === row.entity && r.url === url));
}
for (const id of ['p100-sk-new-cobra-lash','p100-sk-new-fire-trap','p100-sk-new-blood-rage','p100-sk-new','p100-sk-new-echoing-strikes','p100-sk-new-detonate','p100-sk-new-contingency-plan','p100-sk-new-grim-bargain']) {
  const row = entries.get(id);
  assert.ok(row, id);
  assert.ok(!row.references.some(r => r.kind === 'verified'), id + ' has no verified player-facing gem card');
}
for (const [id, name, slug, cardTitle=name] of [
 ['p100-sup-sys1','Accelerated Growth','Accelerated_Growth'],
 ['p100-sup-sys1-fan-the-flames-i','Fan the Flames','Fan_The_Flames_I','Fan the Flames I'],
 ['p100-sup-sys1-living-lightning-i','Living Lightning','Living_Lightning_I','Living Lightning I']
]) {
 const row=entries.get(id);
 assert.ok(row, id);
 assert.equal(row.entity,name+' I',id);
 const verified=row.references.filter(r=>r.kind==='verified');
 assert.deepEqual(verified,[{name:cardTitle+' (card may predate 1.0)',url:'https://poe2db.tw/us/'+slug,kind:'verified'}],id);
 assert.ok(!verified.some(r=>r.name===row.entity),'Art-only reference cannot act as a current stat source');
}
assert.doesNotMatch(code, /Exact database link pending verification|Full 1\.0 stats pending verification|Patch links try to jump|This link does not verify 1\.0 stats/);
assert.doesNotMatch(code, /candidates\.map\(r=>entityAnchor/);
assert.match(code, /r\.kind==='verified'&&r\.name===entry\.entity/);
console.log('PASS: sample drawers have exact verified PoE2DB destinations; guessed catalogue links are not clickable.');

const namedCopy = code.slice(code.indexOf('function esc(s)'),code.indexOf('// Versioned, on-demand'));
const literalNames = ['Future Gem (Test)', 'Arc + Lightning', 'Future Gem.Name', "Rogue's Mark"];
const literalRefs = Object.fromEntries(literalNames.map((name, i) =>
 [name, {name, kind:'verified', url:'https://poe2db.tw/us/Synthetic_' + i}]));
const literalCtx = vm.createContext({DATA:{reference_names:literalRefs}});
vm.runInContext(namedCopy, literalCtx);
for (const [suffix, slug] of [
 ['ratha-s-assault','Rathas_Assault'], ['styrn-s-mountain','Styrns_Mountain'],
 ['tasalio-s-rhythm','Tasalios_Rhythm'], ['uhtred-s-rite','Uhtreds_Rite'],
 ['vorana-s-siege','Voranas_Siege'], ['xibaqua-s-rending','Xibaquas_Rending']
]) {
 const id='p100-support-review-'+suffix;
 const row=entries.get(id);
 assert.match(literalCtx.renderSupportCardReference(row), /card on PoE2DB/);
 assert.ok(literalCtx.renderSupportCardReference(row).includes('href="https://poe2db.tw/us/'+slug+'"'),id);
 for (const altered of [{ver:'0.5.0'},{entity:row.entity+' II'},{cat:'Skill Gems'},{id:'unmatched'}])
  assert.equal(literalCtx.renderSupportCardReference({...row,...altered}),'',id);
}

const makeReference = (kind,url) => ({kind,url,name:'Test reference'});
const renderRefs = literalCtx.renderEntityReferences;
for (const host of ['https://poecaddy.com/', 'https://store.steampowered.com/', 'https://poe2db.tw.example/']) {
 assert.equal(renderRefs([makeReference('patch',host),makeReference('verified',host)]),'');
}
const datedLegacyRefs = [...entries.values()].filter(row => row.notes_revision?.primary_verified &&
 (row.references||[]).some(r=>r.kind==='patch' && /^https:\/\/(?:www\.)?poecaddy\.com\//.test(r.url)));
assert.ok(datedLegacyRefs.some(r=>r.id==='p100-rev1208-gemling-snap'));
for (const row of datedLegacyRefs) {
 assert.doesNotMatch(renderRefs(row.references), /Find this change|Patch links try to jump|poecaddy\.com/, row.id);
}
const validPatch = 'https://pathofexile2.com/community/post/683#updated-patch-notes';
// The verified dated dropdown and the two exact integrated passages are different links.
for (const [id, section, passage, exact] of [
 ['p100-rev1208-supercharged-slam-stages','Bug Fixes — Skill Gems','Supercharged Slam was gaining stages three times as fast as intended','https://pathofexile2.com/community/post/683/comment/1831#bug-fixes-skill-gems:~:text=Fixed%20a%20bug%20where%20Supercharged%20Slam%20was%20gaining%20stages'],
 ['p100-rev1208-contagion','Occult Skill Changes','Spreading behaviour for other Chaos damage over time debuffs is unchanged','https://pathofexile2.com/community/post/683/comment/1831#occult-skill-changes:~:text=Contagion%3A%20Now%20spreads%20each%20Poison%20affecting%20the%20killed%20target']
]) {
 const row=entries.get(id);
 const {date,section:actualSection,passage:actualPassage,official_url,primary_verified}=row.notes_revision;
 assert.deepEqual([date,actualSection,actualPassage,official_url,primary_verified],['2026-12-08',section,passage,validPatch,true],id);
 assert.deepEqual(row.references.filter(r=>r.kind==='patch').map(r=>r.url),[exact],id);
 const rendered=renderRefs(row.references);
 assert.ok(rendered.includes('href="'+exact+'"'),id);
 assert.match(rendered,/Find this change in the patch notes/);
 assert.doesNotMatch(rendered,/Patch links try to jump|Browser support and source wording/);
 assert.doesNotMatch(rendered,/poecaddy\.com|#updated-patch-notes/,id);
}
const slamFix=entries.get('p100-rev1208-supercharged-slam-stages');
assert.match(slamFix.detail,/Absolute charge timing and overall damage are not stated\. The separate ability to charge while moving is not affected by this correction\./);
assert.equal(publishedProfiles.has(slamFix.id),false,'The bug fix is not a GGG numeric stat profile');
const contagion=publishedProfiles.get('p100-rev1208-contagion');
assert.deepEqual(contagion.stats.map(s=>[s.key,s.level,s.previous,s.current]),[['decay',1,null,1],['decay',20,null,47]]);
assert.deepEqual(contagion.sources.map(s=>[s.url,s.observed]),[[validPatch+':~:text=Now%20has%20Inflicts%201-47%20Decay%20per%20second','2026-12-08']],
 'Current poison behavior is not the dated source for the Decay endpoints');
assert.ok(renderRefs([makeReference('patch',validPatch),makeReference('patch','https://poecaddy.com/')])
 .includes('href="'+validPatch+'"'));
assert.match(renderRefs(entries.get('p100-checked-arc').references), /href="https:\/\/poe2db\.tw\/us\/Arc"/);
const historicalLookupReferences={"p040-sk-comet":"Comet","p040-sk-lightning-arrow":"Lightning_Arrow","p020-sk-lightning-arrow":"Lightning_Arrow","p040-sk-spark":"Spark","p020-sk-spark":"Spark","p040-sk-tempest-bell":"Tempest_Bell","p030-sk-arc":"Arc","p030-sk-fireball":"Fireball","p030-sk-frost-bomb":"Frost_Bomb","p030-sk-rolling-slam":"Rolling_Slam","p020-sk-rolling-slam":"Rolling_Slam","p011-mech-1-supercharged-slam":"Supercharged_Slam","p011-mech-1-scavenged-plating":"Scavenged_Plating","p050-sup-2-overextend":"Overextend"};
for(const [id,slug] of Object.entries(historicalLookupReferences)){
 const row=entries.get(id);
 const url="https://poe2db.tw/us/"+slug;
 assert.ok(row.ver!=="1.0.0"&&row.references.some(ref=>ref.kind==="verified"&&ref.url===url),id);
 assert.ok(renderRefs(row.references).includes("Listed stats may not match the patch"),id);
 assert.notEqual(row.source_url,url,id);
}
const creditedArtReferences={"p100-sk-new-ethereal-knives":"Ethereal_Knives","p100-sk-new-sand-scour":"Sand_Scour","p100-sk-new-concussive-trap":"Concussive_Trap","p100-sk-new-perforate":"Perforate","p100-sk-new-shroud":"Shroud","p100-gear-unique-everlasting-gaze":"The_Everlasting_Gaze","p100-gear-unique-olroth-s-resolve":"Olroths_Resolve","p100-gear-unique-against-the-darkness":"Against_the_Darkness"};
for(const [id,slug] of Object.entries(creditedArtReferences)){
 const row=entries.get(id);
 const link='https://poe2db.tw/us/'+slug;
 assert.ok(row.references.some(ref=>ref.kind==='verified'&&ref.url===link),id);
 assert.ok(renderRefs(row.references).includes('href="'+link+'"'),id);
 assert.ok(renderRefs(row.references).includes(' on PoE2DB'),id);
 assert.notEqual(row.source_url,link,id+' retains its separate patch source');
}

const versionNote=/PoE2DB stats may not match this patch\./g;
const oneDatabase=makeReference('verified','https://poe2db.tw/us/Arc');
const twoDatabase={...oneDatabase,url:'https://poe2db.tw/us/Spark'};
assert.equal((renderRefs([oneDatabase,twoDatabase,makeReference('patch',validPatch)]).match(versionNote)||[]).length,1);
for(const refs of [
 [makeReference('family','https://poe2db.tw/us/Quivers')],
 [makeReference('verified',validPatch)],
 [makeReference('patch','https://poe2db.tw/us/Version_1.0.0')],
 [makeReference('history','https://poe2db.tw/us/Unverified')],
 [makeReference('catalog','https://poe2db.tw/us/Unverified')],
 [makeReference('verified','https://poe2db.tw.example/us/Arc')],
]) assert.ok(!renderRefs(refs).match(versionNote));
for(const kind of ['history','catalog']){
 const held=makeReference(kind,'https://poe2db.tw/us/Unverified');
 assert.equal(renderRefs([held]),'','held links alone render no empty wrapper');
 assert.equal(renderRefs([held,makeReference('patch',validPatch)]),renderRefs([makeReference('patch',validPatch)]));
}
const soleraiVaal={kind:'verified',name:'Solerai’s Spite – 1.0.1 community gem data',url:'https://vaal.tools/gems/solerai_s_spite/'};
const solerai=entries.get('p100-sup-new-solerai-s-spite');
assert.ok(solerai.references.some(ref=>ref.kind===soleraiVaal.kind&&ref.name===soleraiVaal.name&&ref.url===soleraiVaal.url));
assert.ok(renderRefs(solerai.references).includes('href="'+soleraiVaal.url+'"'));
for(const bad of [{...soleraiVaal,name:'Other gem – 1.0.1 community gem data'},{...soleraiVaal,url:'https://vaal.tools/gems/other/'},{...soleraiVaal,kind:'history'},{...soleraiVaal,url:'https://vaal.tools.example/gems/solerai_s_spite/'}]){
 assert.equal(renderRefs([bad]),'','unapproved Vaal ref must not render');
}
console.log('PASS: only approved anchors render; held references add no text or links.');
for (const [i,name] of literalNames.entries()) {
 assert.ok(literalCtx.linkedNames('Try ' + name + ' tonight.').includes('href="https://poe2db.tw/us/Synthetic_' + i + '"'), name);
 assert.doesNotMatch(literalCtx.linkedNames('Try ' + name,name), /<a /);
}
for (const text of ['Future GemTest', 'Arc Lightning', 'Future GemXName', 'OtherFuture Gem.Name']) {
 assert.doesNotMatch(literalCtx.linkedNames(text), /<a /, text);
}
console.log('PASS: punctuation in future item names is matched literally; nearby wrong matches are not linked.');

const playable = data.classes.filter(c=>c.casual);
assert.equal(playable.length,10);
assert.equal(new Set(playable.map(c=>c.casual.first_session)).size,10);
assert.ok(playable.every(c=>c.casual.first_session && c.casual.first_session.length<180));
const shadowCoach=playable.find(c=>c.id==='cls-shadow');
assert.equal(shadowCoach.casual.first_session,"Using a dagger? Once both gems are usable, poison an enemy with Viper Strike, then spread it with Cobra Lash (level 5 Uncut Skill Gem). Prefer traps? Start with one trap.");
assert.deepEqual(shadowCoach.casual.first_session_sources,[{"kind":"community_game_data","version":"1.0.1","url":"https://vaal.tools/skills/viper_strike/","identity":"Metadata/Items/Gems/SkillGemViperStrike","facts":{"weapon_req":"Dagger","crafting_level":1,"hits_inflict":"Poison"}},{"kind":"community_game_data","version":"1.0.1","url":"https://vaal.tools/skills/cobra_lash/","identity":"Metadata/Items/Gems/SkillGemCobraLash","facts":{"weapon_req":"Dagger","crafting_level":5,"spreads":"regular Poison from the first poisoned target to subsequent targets hit"}},{"kind":"community_game_data","version":"1.0.1.2.2","url":"https://lockit.gg/poe2/wiki/gem/cobra-lash/","facts":{"weapon_req":"Dagger","uncut_skill_gem_level":5}},{"kind":"community_game_data","version":"1.0.1","steam_build":27643583,"build_date":"2026-12-24","url":"https://pathofmuffins.com/gems/viper-strike","facts":{"hits_inflict":"Poison"}},{"kind":"community_game_data","version":"1.0.1","steam_build":27643583,"build_date":"2026-12-24","url":"https://pathofmuffins.com/gems/cobra-lash","facts":{"spreads":"regular Poison from the first poisoned target to subsequent targets hit"}},{"kind":"official_patch","version":"1.0.1","url":"https://pathofexile2.com/community/post/24252","facts":{"spreads":"regular Poison from the first poisoned target to subsequent targets hit"}}]);
const witchCoach=playable.find(c=>c.id==='cls-witch');
assert.equal(witchCoach.casual.first_session,"Once both gems are usable, cast Contagion on an enemy, then hit it with Essence Drain. If it dies with both active, they spread nearby. Minions? Try one setup; check Spirit.");
assert.deepEqual(witchCoach.casual.first_session_sources,[{"kind":"community_game_data","version":"1.0.1","url":"https://vaal.tools/skills/contagion/","identity":"Metadata/Items/Gems/SkillGemContagion","facts":{"spread_condition":"target dies while affected by Contagion","spreads":"Contagion and other Chaos damage-over-time debuffs on the target to nearby enemies"}},{"kind":"community_game_data","version":"1.0.1","url":"https://vaal.tools/skills/essence_drain/","facts":{"hit_effect":"projectile applies a Chaos damage-over-time debuff to enemies it hits"}},{"kind":"community_game_data","version":"1.0.1","steam_build":27643583,"build_date":"2026-12-24","url":"https://pathofmuffins.com/gems/contagion","facts":{"spread_condition":"target dies while affected by Contagion","spreads":"Contagion and other Chaos damage-over-time debuffs on the target to nearby enemies"}},{"kind":"community_game_data","version":"1.0.1","steam_build":27643583,"build_date":"2026-12-24","url":"https://pathofmuffins.com/gems/essence-drain","facts":{"hit_effect":"projectile applies a Chaos damage-over-time debuff to enemies it hits"}}]);
const monkCoach=playable.find(c=>c.id==='cls-monk');
assert.equal(monkCoach.casual.first_session,"Using a quarterstaff? Once both gems are usable, place a crystal with Frozen Locus, then aim the final spike of Glacial Cascade at it. Prefer unarmed? Look at Martial Artist.");
assert.deepEqual(monkCoach.casual.first_session_sources,[{"kind":"community_game_data","version":"1.0.1","observed_updated":"2026-12-27","url":"https://raiddex.com/en/path-of-exile-2/gems/frozen-locus","facts":{"gemcutting_category":"Quarterstaff","creates":"Ice Crystal that explodes when destroyed"}},{"kind":"community_game_data","version":"1.0.1","observed_updated":"2026-12-27","url":"https://raiddex.com/en/path-of-exile-2/gems/glacial-cascade","facts":{"gemcutting_category":"Quarterstaff","final_spike":"Ice Crystals hit by the final spike explode"}},{"kind":"community_game_data","version":"1.0.1","url":"https://pathofmuffins.com/gems/frozen-locus","facts":{"creates":"Ice Crystal that explodes when destroyed"}},{"kind":"community_game_data","version":"1.0.1","url":"https://proexile.com/database/skills/glacial-cascade/","facts":{"final_spike":"Ice Crystals hit by the final spike explode"}},{"kind":"community_build_guide","version":"1.0.1","url":"https://detourgaming.com/path-of-exile-2/builds/monk-crystals/","facts":{"example":"Quarterstaff setup; aim Glacial Cascade through the Frozen Locus crystal"}}]);
assert.deepEqual(playable.filter(c=>Object.hasOwn(c.casual,'first_session_sources')).map(c=>c.id),['cls-shadow','cls-witch','cls-monk']);
assert.equal(data.reference_names['Frozen Locus'],undefined);assert.deepEqual(data.reference_names['Glacial Cascade'],{"name":"Glacial Cascade","url":"https://poe2db.tw/us/Glacial_Cascade","kind":"verified"});
assert.equal(data.reference_names.Contagion,undefined);assert.equal(data.reference_names['Essence Drain'].kind,'patch');
assert.equal(data.reference_names['Viper Strike'].kind,'catalog');assert.equal(data.reference_names['Cobra Lash'].kind,'catalog');
assert.doesNotMatch(code,/first_session_sources\s*[.\[]/,'evidence metadata is not a rendered control');
assert.match(code,/linkedNames\(c\.casual\.overview\)/);
assert.doesNotMatch(code,/linkedNames\(c\.casual\.(?:first_session|watch)\)/);
assert.match(code,/linkedNames\(cls\.casual\.first_session\)/);
assert.match(code,/linkedNames\(cls\.casual\.watch\)/);
const gemAvailabilityNote='<p>Some stats only. The listed levels don’t tell you whether you can get the gem.</p>';
for(const cls of playable){
 const normal=call('renderReviewedProperties',cls),attributes=call('renderReviewedProperties',cls,false,true);
 assert.ok(normal.includes(gemAvailabilityNote),cls.id+' caveat retained outside explicit class context');
 assert.equal(attributes,normal.replace(gemAvailabilityNote,''),cls.id+' only the irrelevant note is removed');
 assert.equal(call('renderReviewedProperties',cls,true,true),call('renderReviewedProperties',cls,true),cls.id+' list-only evidence unchanged');
 const mixed={...cls,reviewed:[[...cls.reviewed[0]],[...cls.reviewed[1]],['Gem level','1','steam-27351993']]};
 assert.ok(call('renderReviewedProperties',mixed,false,true).includes(gemAvailabilityNote),'non-attribute evidence keeps the caveat');
}
const choices={stats:[
 {level:5,quality:0,condition:''},
 {level:5,quality:20,condition:'Infused'},
 {level:20,quality:20,condition:''},
 {level:null,quality:null,condition:''},
 {level:5,quality:20,condition:'all'}
]};
assert.equal(call('visibleGemStats',choices,'5','20','condition:Infused').length,1);
assert.equal(call('visibleGemStats',choices,'5','0','all').length,1);
assert.equal(call('visibleGemStats',choices,'all','20','condition:all').length,1);
assert.equal(call('visibleGemStats',choices,'20','0','all').length,0);
assert.equal(call('visibleGemStats',choices,'all','0','all')[0].quality,0);
assert.match(call('gemFilterControls',choices),/Gem quality/);
assert.match(call('gemFilterControls',choices),/condition:Infused/);
assert.doesNotMatch(call('gemFilterControls',{stats:[{level:5,quality:null,condition:''}]}),/Gem quality|Condition/);
console.log('PASS: ten first-session guides and exact quality/condition controls, including zero and unknown quality.');

const searchCode=code.slice(code.indexOf('const ledgerSearchIndex'),code.indexOf('// A watchlist is a private'));
const searchCtx=vm.createContext({});
vm.runInContext(coverage+searchCode,searchCtx);
const eligibleSearch=data.entries.filter(e=>e.ver==='1.0.0');
const actualSearch=q=>{
 const {scores,typoFallback}=searchCtx.scoresForLedgerSearch(eligibleSearch,searchCtx.normalizeLedgerSearch(q));
 return {typoFallback,names:eligibleSearch.filter(e=>scores.has(e.id)).sort((a,b)=>scores.get(b.id)-scores.get(a.id)).map(e=>e.entity)};
};
for(const [q,name] of Object.entries({"Projectile Acceleration II":"Phasing","Projectile Deceleration II":"Heavy Projectiles II","Bleed 2":"Bleed II","Armor Break 1":"Armour Break I","1 Armour Break":"Armour Break I","Ice Bite 2":"Ice Bite II","Impaling Blade II":"Impaling Blade II","Impaling Blade 2":"Impaling Blade II"})) {
 assert.deepEqual(actualSearch(q),{typoFallback:false,names:[name]},q);
}
assert.ok(actualSearch('Fan the Flames').names.includes('Fan the Flames I'));
assert.ok(actualSearch('Fan the Flames').names.includes('Fan the Flames II'));
assert.ok(actualSearch('Shockburst Rounds').names.includes('Galvanic Rounds'));
assert.ok(actualSearch('Gemling Ark').typoFallback);
assert.ok(actualSearch('Frost Wlal').typoFallback);
console.log('PASS: old names, exact support variants, numeric shorthand and generic/fuzzy search remain distinct.');
const directScores=q=>searchCtx.scoresForLedgerSearch(data.entries,searchCtx.normalizeLedgerSearch(q),data.entries,q).scores;
const exactCurrentDeltas=[["p101-index-sk-fragmentation-rounds","Fragmentation Rounds","Skills","Mana cost reduced by approximately 10%.","Mana cost reduced by approximately 10%.","p100-sk-6-fragmentation-rounds"],["p101-index-sk-ice-shards","Ice Shards","Skills","Mana cost reduced by approximately 33%.","Mana cost reduced by approximately 33%.","p100-rev1211-ice-shards"],["p101-index-sk-rapid-shot","Rapid Shot","Skills","Mana cost reduced by approximately 50%.","Mana cost reduced by approximately 50%.","p100-sk-18-rapid-shot"],["p101-index-sk-galvanic-rounds","Galvanic Rounds","Skills","Mana cost reduced by approximately 62%.","Mana cost reduced by approximately 62%.","p100-sk-3"],["p101-index-sk-armour-piercing-rounds","Armour Piercing Rounds","Skills","Mana cost reduced by approximately 59%.","Mana cost reduced by approximately 59%.","p100-rev1211-armour-piercing-rounds"],["p101-index-sk-shockburst-shards","Shockburst Shards","Skills","Mana cost reduced by approximately 20%.","Mana cost reduced by approximately 20%.","p100-sk-4"],["p101-index-sk-fire-trap","Fire Trap","Skills","At gem levels 5–20, Attack Damage 158–398% → 160–449%.","Higher attack damage at the published gem levels 5 and 20.","p100-sk-new-fire-trap"],["p101-index-active-trap-limit","Active Trap limit","Core Mechanics & Tree","Default active trap limit 5 → 7.","You can have two more traps active by default. This is not extra stored cooldown uses.",null]];
assert.equal(data.entries.filter(e=>e.ver==='1.0.1').length,78);
const hf10Row={"id":"p101-hf10-enemy-veteran-elite-bonuses","ver":"1.0.1","cat":"Endgame & League","entity":"Enemy Veteran and Elite troop bonuses","aliases":["Enemy Veteran","Enemy Elite","Enemy Power","Hotfix 10"],"verdict":"NERF","delta":"Enemy Veteran 5% more Damage and Life; Elite 10%. Client still shows 50% and 100%.","detail":"Enemy Veteran troops now have 5% more Damage and Life; Elite troops have 10% more. The client still shows 50% and 100% respectively, and displayed Enemy Power still excludes these bonuses. GGG says this omission made equal-sized armies lose more often than expected.","plain":"Enemy Veteran troops now have 5% more Damage and Life; Elite troops have 10% more. The client still shows 50% and 100% respectively, and displayed Enemy Power still excludes these bonuses. GGG says this omission made equal-sized armies lose more often than expected.","source_status":"Checked against GGG’s 1.0.1 Hotfix 10 notes","source_url":"https://pathofexile2.com/community/post/39171","references":[{"name":"Official 1.0.1 Hotfix 10 notes","url":"https://pathofexile2.com/community/post/39171","kind":"patch"}]};
assert.deepEqual(entries.get(hf10Row.id),hf10Row);
assert.equal(call('numericCoverage',hf10Row),'');assert.equal(call('isPendingProperties',hf10Row),false);assert.equal(call('sourceTagLabel',hf10Row),'Patch record');
assert.equal(hf10Row.gear_kind,undefined);assert.equal(publishedProfiles.has(hf10Row.id),false);
assert.ok(directScores(hf10Row.entity+' 1.0.1').has(hf10Row.id));assert.equal(directScores(hf10Row.entity+' 1.0.0').has(hf10Row.id),false);
const hf9Rows=[{"id":"p101-hf9-execratus-poleaxe-revive","ver":"1.0.1","cat":"Endgame & League","entity":"Execratus Poleaxe troop revive","aliases":["Execratus Poleaxe"],"verdict":"NERF","delta":"Revive chance in battle 100% → 80%.","detail":"The Execratus Poleaxe troop now has an 80% chance to revive if slain in battle (was 100%). GGG announced more changes to this troop and Conquerors balance in an upcoming patch.","plain":"The Execratus Poleaxe troop now has an 80% chance to revive if slain in battle (was 100%). GGG announced more changes to this troop and Conquerors balance in an upcoming patch.","source_status":"Checked against GGG’s 1.0.1 Hotfix 9 notes","source_url":"https://pathofexile2.com/community/post/36526","references":[{"name":"Official 1.0.1 Hotfix 9 notes","url":"https://pathofexile2.com/community/post/36526","kind":"patch"}]},{"id":"p101-hf9-bloodbound-archer-siphoning-shot","ver":"1.0.1","cat":"Endgame & League","entity":"Bloodbound Archer Siphoning Shot","aliases":["Bloodbound Archer","Siphoning Shot"],"verdict":"NERF","delta":"One Archer can no longer affect all aligned enemy units.","detail":"A single Bloodbound Archer can no longer apply Siphoning Shot to all aligned enemy units in a battle.","plain":"A single Bloodbound Archer can no longer apply Siphoning Shot to all aligned enemy units in a battle.","source_status":"Checked against GGG’s 1.0.1 Hotfix 9 notes","source_url":"https://pathofexile2.com/community/post/36526","references":[{"name":"Official 1.0.1 Hotfix 9 notes","url":"https://pathofexile2.com/community/post/36526","kind":"patch"}]},{"id":"p101-hf9-minion-impale-extraction","ver":"1.0.1","cat":"Monsters & QoL","entity":"Minion impale extraction","aliases":["minion impales"],"verdict":"REWORK","delta":"Owner extraction after minion death fixed.","detail":"Fixed a bug where the owner could fail to extract impales applied by minions if those minions died.","plain":"Fixed a bug where the owner could fail to extract impales applied by minions if those minions died.","source_status":"Checked against GGG’s 1.0.1 Hotfix 9 notes","source_url":"https://pathofexile2.com/community/post/36526","references":[{"name":"Official 1.0.1 Hotfix 9 notes","url":"https://pathofexile2.com/community/post/36526","kind":"patch"}]},{"id":"p101-hf9-instance-crash","ver":"1.0.1","cat":"Monsters & QoL","entity":"Hotfix 9 instance crash","aliases":[],"verdict":"REWORK","delta":"One instance crash fixed.","detail":"GGG fixed one instance crash.","plain":"GGG fixed one instance crash.","source_status":"Checked against GGG’s 1.0.1 Hotfix 9 notes","source_url":"https://pathofexile2.com/community/post/36526","references":[{"name":"Official 1.0.1 Hotfix 9 notes","url":"https://pathofexile2.com/community/post/36526","kind":"patch"}]}];
for(const e of hf9Rows){
 assert.deepEqual(entries.get(e.id),e);
 assert.equal(call('numericCoverage',e),'');assert.equal(call('isPendingProperties',e),false);assert.equal(call('sourceTagLabel',e),'Patch record');
 assert.equal(e.gear_kind,undefined);assert.equal(publishedProfiles.has(e.id),false);
 assert.ok(directScores(e.entity+' 1.0.1').has(e.id));assert.equal(directScores(e.entity+' 1.0.0').has(e.id),false);
}
const hf8Rows=[{"id":"p101-hf8-sevira-first-kill-level","ver":"1.0.1","cat":"Monsters & QoL","entity":"Sevira, Sovereign of Silas level","aliases":["Sevira, Sovereign of Silas","Sevira"],"verdict":"REWORK","delta":"Boss level correctly rises by 1 after first kill.","detail":"Sevira’s level now correctly increases by 1 after your first kill.","plain":"Sevira’s level now correctly increases by 1 after your first kill.","source_status":"Checked against GGG’s 1.0.1 Hotfix 8 notes","source_url":"https://pathofexile2.com/community/post/35082","references":[{"name":"Official 1.0.1 Hotfix 8 notes","url":"https://pathofexile2.com/community/post/35082","kind":"patch"}]},{"id":"p101-hf8-oriana-eldra-fight-damage","ver":"1.0.1","cat":"Monsters & QoL","entity":"Oriana and Eldra fight damage","aliases":["Oriana, the Fractured","Eldra, Warlord of Rathmire"],"verdict":"REWORK","delta":"Damage adjusted in both fights.","detail":"GGG adjusted the damage in the Oriana, the Fractured and Eldra, Warlord of Rathmire fights.","plain":"GGG adjusted the damage in the Oriana, the Fractured and Eldra, Warlord of Rathmire fights.","source_status":"Checked against GGG’s 1.0.1 Hotfix 8 notes","source_url":"https://pathofexile2.com/community/post/35082","references":[{"name":"Official 1.0.1 Hotfix 8 notes","url":"https://pathofexile2.com/community/post/35082","kind":"patch"}]},{"id":"p101-hf8-augment-stash-search","ver":"1.0.1","cat":"Monsters & QoL","entity":"Augment Stash Tab search","aliases":["Augment Stash Tab"],"verdict":"REWORK","delta":"Stash search applies to Augment Stash Tab items again.","detail":"The stash search bar works on items in the Augment Stash Tab again.","plain":"The stash search bar works on items in the Augment Stash Tab again.","source_status":"Checked against GGG’s 1.0.1 Hotfix 8 notes","source_url":"https://pathofexile2.com/community/post/35082","references":[{"name":"Official 1.0.1 Hotfix 8 notes","url":"https://pathofexile2.com/community/post/35082","kind":"patch"}]},{"id":"p101-hf8-dreamers-wrath-controller-set","ver":"1.0.1","cat":"Skills","entity":"Dreamer's Wrath controller weapon set","aliases":["Dreamer's Wrath"],"verdict":"REWORK","delta":"Controller weapon-set assignment fixed.","detail":"On a controller, you can now assign Dreamer’s Wrath to a specific weapon set.","plain":"On a controller, you can now assign Dreamer’s Wrath to a specific weapon set.","source_status":"Checked against GGG’s 1.0.1 Hotfix 8 notes","source_url":"https://pathofexile2.com/community/post/35082","references":[{"name":"Official 1.0.1 Hotfix 8 notes","url":"https://pathofexile2.com/community/post/35082","kind":"patch"}]},{"id":"p101-hf8-controller-gemcutting-popups","ver":"1.0.1","cat":"Monsters & QoL","entity":"Controller gemcutting skill gem popups","aliases":["gemcutting interface"],"verdict":"REWORK","delta":"Partially offscreen gem popups fixed.","detail":"Skill gem popups in the gemcutting interface no longer appear partially offscreen when playing with a controller.","plain":"Skill gem popups in the gemcutting interface no longer appear partially offscreen when playing with a controller.","source_status":"Checked against GGG’s 1.0.1 Hotfix 8 notes","source_url":"https://pathofexile2.com/community/post/35082","references":[{"name":"Official 1.0.1 Hotfix 8 notes","url":"https://pathofexile2.com/community/post/35082","kind":"patch"}]},{"id":"p101-hf8-disabled-skills-weapon-sets","ver":"1.0.1","cat":"Monsters & QoL","entity":"Disabled skills in all weapon sets","aliases":["Skills panel"],"verdict":"REWORK","delta":"Missing re-enable option fixed.","detail":"GGG fixed an issue where disabling certain skills in all weapon sets left no option in the Skills panel to re-enable them, permanently losing access.","plain":"GGG fixed an issue where disabling certain skills in all weapon sets left no option in the Skills panel to re-enable them, permanently losing access.","source_status":"Checked against GGG’s 1.0.1 Hotfix 8 notes","source_url":"https://pathofexile2.com/community/post/35082","references":[{"name":"Official 1.0.1 Hotfix 8 notes","url":"https://pathofexile2.com/community/post/35082","kind":"patch"}]}];
for(const e of hf8Rows){
 assert.deepEqual(entries.get(e.id),e);
 assert.equal(call('numericCoverage',e),'');assert.equal(call('isPendingProperties',e),false);assert.equal(call('sourceTagLabel',e),'Patch record');
 assert.equal(e.gear_kind,undefined);assert.equal(publishedProfiles.has(e.id),false);
 assert.ok(directScores(e.entity+' 1.0.1').has(e.id));assert.equal(directScores(e.entity+' 1.0.0').has(e.id),false);
}
const zalatlHotfix=entries.get('p101-hf7-zalatl-s-ire-login-crash');
assert.deepEqual([zalatlHotfix.ver,zalatlHotfix.cat,zalatlHotfix.entity,zalatlHotfix.verdict,zalatlHotfix.source_url],['1.0.1','Monsters & QoL',"Zalatl's Ire login crash",'REWORK','https://pathofexile2.com/community/post/33665']);
assert.equal(zalatlHotfix.detail,'GGG fixed a bug that could crash the game on login for characters with a corrupted Zalatl’s Ire.');
assert.equal(call('numericCoverage',zalatlHotfix),'');assert.equal(call('isPendingProperties',zalatlHotfix),false);assert.equal(call('sourceTagLabel',zalatlHotfix),'Patch record');
assert.equal(zalatlHotfix.gear_kind,undefined);assert.equal(publishedProfiles.has(zalatlHotfix.id),false);
assert.deepEqual(zalatlHotfix.references,[{name:'Official 1.0.1 Hotfix 7 notes',url:zalatlHotfix.source_url,kind:'patch'}]);
for(const [q,expected] of [["Zalatl's Ire",[zalatlHotfix.id,'p100-uni-2-zalatl-s-ire']],["Zalatl’s Ire",[zalatlHotfix.id,'p100-uni-2-zalatl-s-ire']],["Zalatls Ire 1.0.1",[zalatlHotfix.id]],["Zalatl's Ire 1.0.1",[zalatlHotfix.id]],["Zalatl's Ire login crash",[zalatlHotfix.id]],["Zalatl's Ire 1.0.0",['p100-uni-2-zalatl-s-ire']],["Zalatl's Ire 0.5.5",[]],["Soul Core of Zalatl 1.0.1",[]],["Soul Core of Zalatl 0.5.5",['p055-final-zalatl']],["corrupted items 1.0.1",[]]]){
 assert.deepEqual([...directScores(q).keys()],expected,q);
}
const ritualHotfix=entries.get('p101-hf6-ritual-couch-coop-reroll');
assert.deepEqual([ritualHotfix.ver,ritualHotfix.cat,ritualHotfix.entity,ritualHotfix.verdict,ritualHotfix.source_url],['1.0.1','Endgame & League','Ritual reward rerolls in couch co-op','REWORK','https://pathofexile2.com/community/post/33477']);
assert.equal(call('numericCoverage',ritualHotfix),'');assert.equal(call('isPendingProperties',ritualHotfix),false);assert.equal(call('sourceTagLabel',ritualHotfix),'Patch record');
assert.deepEqual([...directScores('Ritual reward rerolls in couch co-op 1.0.1').keys()],['p101-hf6-ritual-couch-coop-reroll']);
assert.ok(!directScores('Ritual reward rerolls in couch co-op 1.0.0').has('p101-hf6-ritual-couch-coop-reroll'));
for(const [id,name,cat,delta,detail,oldId] of exactCurrentDeltas){
 const row=entries.get(id);assert.ok(row,id);
 assert.deepEqual([row.entity,row.cat,row.ver,row.verdict,row.delta,row.detail,row.source_url],[name,cat,'1.0.1','BUFF',delta,detail,'https://pathofexile2.com/community/post/24252']);
 assert.equal(call('numericCoverage',row),'');assert.equal(call('isPendingProperties',row),false);assert.equal(call('sourceTagLabel',row),'Patch record');
 assert.deepEqual([...directScores(name+' 1.0.1').keys()],[id]);
 assert.ok(!directScores(name+' 1.0.0').has(id));if(oldId)assert.ok(directScores(name+' 1.0.0').has(oldId));else assert.equal(directScores(name+' 1.0.0').size,0);
}


const remainingCurrentDeltas=[["p101-index-sk-cyclone","Cyclone","Skills","BUFF","Minimum channel and post-channel action delay significantly shorter; approximately 28% more base damage at all levels.","You can stop spinning and act sooner.","p100-sk-new-cyclone",[]],["p101-index-sk-herald-of-plague","Herald of Plague","Skills","BUFF","Poison on enemies you kill spreads to 3–5 enemies at gem levels 8–20 (was 1).","More nearby enemies can be poisoned when you kill a poisoned enemy.",null,[]],["p101-index-sk-contagion","Contagion","Skills","BUFF","Poison spreads to 3–5 enemies at gem levels 1–20 (was 1).","Poison spreads to more enemies.","p100-rev1208-contagion",[]],["p101-index-sk-concussive-trap","Concussive Trap","Skills","REWORK","Ignited-target cone replaced by explosive projectiles; same damage and Ignited Ground, with explosion at the target location.","Ignite the target first to get the explosive projectile payoff.","p100-sk-new-concussive-trap",[]],["p101-index-sk-contingency-plan","Contingency Plan","Skills","BUFF","Additional traps thrown +1 → +2.","Additional traps thrown +1 → +2.","p100-sk-new-contingency-plan",[]],["p101-index-sk-cluster-trap","Cluster Trap","Skills","BUFF","Bomb projectiles can be detonated immediately.","No need to wait for the former detonation window.","p100-sk-new-cluster-trap",[]],["p101-index-sk-freezing-trap","Freezing Trap","Skills","BUFF","Creates an additional Ice Fragment per additional Impale extracted by the hit.","Creates an additional Ice Fragment per additional Impale extracted by the hit.","p100-sk-new-freezing-trap",[]],["p101-index-sk-poison-trap","Poison Trap","Skills","BUFF","Gas Explosion inflicts 100% more Flammability Magnitude.","The gas explosion adds more Flammability, which helps Ignite chance rather than Ignite damage.","p100-sk-new-poison-trap",[]],["p101-index-sk-detonate","Detonate","Skills","REWORK","Now Spell; triggers traps within a large radius of target location instead of every trap.","Aim near the traps you want to trigger; it no longer activates every trap everywhere.","p100-sk-new-detonate",[]],["p101-index-sk-cobra-lash","Cobra Lash","Skills","REWORK","Spreads regular Poison from first poisoned target, instead of removing it or inflicting necrotic Poison. Chains on hitting a poisoned target, not from Stealth. Prioritizes non-poisoned targets after the first poisoned hit.","Poison an enemy first, then use Cobra Lash to spread the poison to others.","p100-sk-new-cobra-lash",[]],["p101-index-sk-blade-vortex","Blade Vortex","Skills","BUFF","Channel movement penalty 70% → 35%; blades last one extra hit at all levels and disintegrate 85% slower vs Normal/Magic enemies (was 65% slower).","You can move more freely while channelling and blades last longer against weaker enemies.","p100-sk-new-blade-vortex",[]],["p101-index-sk-shadow-extraction","Shadow Extraction","Skills","BUFF","Backstab Attack Damage at gem levels 7–20: 147–281% → 197–374%.","Backstabs hit harder at the published gem levels 7 and 20.","p100-sk-new-shadow-extraction",[]],["p101-index-sk-intimidate","Intimidate","Skills","BUFF","Shockwaves 70% more → 100% more Stun Buildup; 7 shockwaves at level 20, previously 5 all levels.","More stun buildup and more shockwaves at gem level 20.","p100-sk-new-intimidate",[]],["p101-index-sk-worldcutter","Worldcutter","Skills","BUFF","15% more damage all levels; Blood Enhanced Blood Pools deal 40% more damage all levels.","Worldcutter and its Blood Enhanced pool payoff hit harder.","p100-sk-new-worldcutter",[]],["p101-index-sk-sword-slash","Sword Slash","Skills","BUFF","Sand Disk damage effectiveness unchanged at level 1; level 20 78% → 91%.","At level 20 the Sand Disk component is stronger, not every sword attack.",null,[]],["p101-index-sk-living-bomb","Living Bomb","Skills","MIXED","Quality grants 30% more Ignite Magnitude instead of 20% more Flammability Magnitude.","Quality now helps Ignite damage rather than Ignite application chance.","p100-checked-living-bomb",[]],["p101-index-sup-streamlined-rounds","Streamlined Rounds","Support Gems","BUFF","Mana cost multiplier removed (was 120%).","This support no longer increases Mana cost through its former multiplier.","p100-support-review-streamlined-rounds",[]],["p101-index-sup-multitrap","Multitrap","Support Gems","MIXED","Additional traps +1 → +2; damage penalty 30% less → 20% less; new −1 cooldown count.","More traps and less damage penalty, but one fewer stored cooldown; a supported skill can become unusable with no cooldowns left.","p100-sup-new-multitrap",[]],["p101-index-crossbow-passive-reload","Crossbow passive reload","Core Mechanics & Tree","REWORK","Ammo skill icons show passive reload progress.","Check the ammo icon to see when the inactive ammo has reloaded.",null,[]],["p101-index-molten-fissure-aftershocks","Molten Fissure Aftershocks","Core Mechanics & Tree","BUFF","Aftershocks for skills that create Molten Fissures deal 40% less damage, down from 70% less.","Fissure Aftershocks hit harder. This is not a blanket buff to all Aftershocks.",null,[]],["p101-index-ancestral-boost-placement","Ancestral Boost","Core Mechanics & Tree","REWORK","Spirits use Echoing Strikes placement behaviour.","Spirits should be less likely to appear where they cannot hit enemies.","p100-sk-sys4",[]],["p101-index-trap-throw-cooldown","Multiple Trap throws","Core Mechanics & Tree","REWORK","Throwing multiple traps at once consumes one cooldown rather than one per trap; arc spread with minimum landing separation. Weaver’s Trap excluded.","Extra traps in a single throw now cost one cooldown, but spread out. Weaver’s Trap still uses each trap skill’s cooldown and throws them clustered.",null,[]],["p101-index-trap-rearm-sequence","Rearmed Traps","Core Mechanics & Tree","REWORK","Rearmed traps explode immediately when triggered instead of entering a concurrent sequence. Izaro’s Prototype rearm is excluded.","Your rearmed traps can detonate immediately; the Izaro exception stays separate.",null,[]],["p101-index-buried-blades-limit","Buried Blades","Core Mechanics & Tree","BUFF","Default limit 10 → 12.","You can have two more buried blades by default.",null,[]],["p101-index-fix-swarm-support","Azmerian Swarm and Ravenous Swarm","Skills","REWORK","Support gems now count both as undamageable minions.","Support gems now count both as undamageable minions.",null,["Azmerian Swarm","Ravenous Swarm"]],["p101-index-fix-archon-stealth","Archon of Chayula","Skills","REWORK","Tornadoes from an Archon cast before entering Stealth no longer break it.","Tornadoes cast before Stealth no longer break Stealth.",null,[]],["p101-index-fix-echo-boost","Echoing Strikes and Ancestral Boost","Skills","REWORK","No longer waste the empowerment on a skill that cannot be echoed.","The empowerment is no longer wasted on a skill that cannot be echoed.",null,["Echoing Strikes","Ancestral Boost"]],["p101-index-fix-incinerate","Incinerate","Skills","REWORK","Movement penalty corrected; exact value not published.","The movement penalty was corrected.","p100-checked-incinerate",[]],["p101-index-fix-maligaro-extraction","Maligaro’s Extraction","Skills","REWORK","Display fix only: level 1 shown on passive screen was a display bug only.","The passive screen was showing the wrong information, not a change to skill levels.",null,[]],["p101-index-fix-viper-bite","Viper’s Bite","Skills","REWORK","Description fix only: quality bonus no longer appears in Strike tab where it had no effect.","Only the description changed; the quality bonus had no effect in the Strike tab.","p100-sk-new-viper-s-bite",[]],["p101-index-fix-molten-fissure-cadence","Cataclysm","Skills","REWORK","Molten Fissures no longer aftershock more often than once per 4 seconds due to this bug.","The bug allowing more frequent aftershocks has been fixed.",null,[]],["p101-index-fix-feral-shapeshift","Feral weapon damage","Skills","REWORK","Feral weapon damage now counts with a non-martial offhand.","Feral weapon damage now counts with a non-martial offhand.",null,[]],["p101-index-fix-spell-totem","Spell Totem","Skills","REWORK","Can use Flameblast and correctly consumes Power Charges.","Spell Totem can use Flameblast and consumes Power Charges correctly.","p100-sk-spell-totem",[]],["p101-index-fix-accelerated-growth","Accelerated Growth","Skills","REWORK","Skill granted by modifiers uses its own stats instead of Malignant Growth’s.","The skill granted by modifiers uses its own stats, not Malignant Growth’s.",null,[]],["p101-index-fix-ice-fragments","Ice Fragments","Skills","REWORK","Range bug fixed; some compensatory spread adjustments were made to preserve previous behaviour.","Ice Fragment range was fixed, with adjusted spread to preserve earlier behaviour.",null,[]],["p101-index-fix-triggered-movement","Triggered skills","Skills","REWORK","Triggering specific skills no longer removes the movement penalty of an ongoing skill.","Triggering those skills no longer cancels the ongoing skill’s movement penalty.",null,[]],["p101-index-fix-wolf-pack","Wolf Pack","Skills","REWORK","Toggle-off bug fixed when another Pack Companion skill is active.","Wolf Pack can now be toggled off when another Pack Companion skill is active.",null,[]],["p101-index-fix-banner-descriptions","Refraction I/II and Subjugation","Support Gems","REWORK","Description fix only: effects require a placed Supported Banner.","The description now makes clear that these effects require a placed Supported Banner.",null,["Refraction I","Refraction II","Subjugation"]]];
for(const [id,name,cat,verdict,delta,detail,oldId,otherNames] of remainingCurrentDeltas){
 const row=entries.get(id);assert.ok(row,id);
 assert.deepEqual([row.entity,row.cat,row.ver,row.verdict,row.delta,row.detail,row.source_url],[name,cat,'1.0.1',verdict,delta,detail,'https://pathofexile2.com/community/post/24252']);
 assert.equal(call('numericCoverage',row),'');assert.equal(call('isPendingProperties',row),false);assert.equal(call('sourceTagLabel',row),'Patch record');
 for(const q of [name,...otherNames]){
  const current=directScores(q+' 1.0.1'),older=directScores(q+' 1.0.0');
  assert.ok(current.has(id),[id,q]);assert.ok([...current.keys()].every(k=>entries.get(k)?.ver==='1.0.1'));
  assert.ok(!older.has(id));assert.ok([...older.keys()].every(k=>entries.get(k)?.ver==='1.0.0'));
  if(oldId&&q===name)assert.ok(older.has(oldId),oldId);
 }
}
assert.ok(!directScores('Shapeshift 1.0.1').has('p101-index-fix-feral-shapeshift'));
assert.ok(!directScores('Feral Invocation 1.0.1').has('p101-index-fix-feral-shapeshift'));
const bannerDescriptionId='p101-index-fix-banner-descriptions';
for(const [q,expected] of [["Refraction I",["p101-index-fix-banner-descriptions","p050-sup-1-refraction-i"]],["Refraction I 1.0.1",["p101-index-fix-banner-descriptions"]],["Refraction I 1.0.0",[]],["Refraction I 0.5.0",["p050-sup-1-refraction-i"]],["I Refraction",["p101-index-fix-banner-descriptions","p050-sup-1-refraction-i"]],["I Refraction 1.0.1",["p101-index-fix-banner-descriptions"]],["I Refraction 1.0.0",[]],["I Refraction 0.5.0",["p050-sup-1-refraction-i"]],["Refraction 1",["p101-index-fix-banner-descriptions","p050-sup-1-refraction-i"]],["Refraction 1 1.0.1",["p101-index-fix-banner-descriptions"]],["Refraction 1 1.0.0",[]],["Refraction 1 0.5.0",["p050-sup-1-refraction-i"]],["1 Refraction",["p101-index-fix-banner-descriptions","p050-sup-1-refraction-i"]],["1 Refraction 1.0.1",["p101-index-fix-banner-descriptions"]],["1 Refraction 1.0.0",[]],["1 Refraction 0.5.0",["p050-sup-1-refraction-i"]],["Refraction II",["p101-index-fix-banner-descriptions","p050-sup-1-refraction-ii"]],["Refraction II 1.0.1",["p101-index-fix-banner-descriptions"]],["Refraction II 1.0.0",[]],["Refraction II 0.5.0",["p050-sup-1-refraction-ii"]],["II Refraction",["p101-index-fix-banner-descriptions","p050-sup-1-refraction-ii"]],["II Refraction 1.0.1",["p101-index-fix-banner-descriptions"]],["II Refraction 1.0.0",[]],["II Refraction 0.5.0",["p050-sup-1-refraction-ii"]],["Refraction 2",["p101-index-fix-banner-descriptions","p050-sup-1-refraction-ii"]],["Refraction 2 1.0.1",["p101-index-fix-banner-descriptions"]],["Refraction 2 1.0.0",[]],["Refraction 2 0.5.0",["p050-sup-1-refraction-ii"]],["2 Refraction",["p101-index-fix-banner-descriptions","p050-sup-1-refraction-ii"]],["2 Refraction 1.0.1",["p101-index-fix-banner-descriptions"]],["2 Refraction 1.0.0",[]],["2 Refraction 0.5.0",["p050-sup-1-refraction-ii"]],["Subjugation",["p101-index-fix-banner-descriptions","p100-support-review-subjugation"]],["Subjugation 1.0.1",["p101-index-fix-banner-descriptions"]],["Subjugation 1.0.0",["p100-support-review-subjugation"]],["Refraction I/II and Subjugation 1.0.1",["p101-index-fix-banner-descriptions"]],["Subjugation I 1.0.1",[]],["I Subjugation 1.0.1",[]],["Subjugation II 1.0.1",[]],["II Subjugation 1.0.1",[]],["Subjugation 1 1.0.1",[]],["1 Subjugation 1.0.1",[]],["Subjugation 2 1.0.1",[]],["2 Subjugation 1.0.1",[]],["Subjugation III 1.0.1",[]],["III Subjugation 1.0.1",[]],["Subjugation 3 1.0.1",[]],["3 Subjugation 1.0.1",[]],["Subjugation V 1.0.1",[]],["V Subjugation 1.0.1",[]],["Subjugation 5 1.0.1",[]],["5 Subjugation 1.0.1",[]],["Subjugation VI 1.0.1",[]],["VI Subjugation 1.0.1",[]],["Subjugation 6 1.0.1",[]],["6 Subjugation 1.0.1",[]],["Refraction III 1.0.1",[]],["III Refraction 1.0.1",[]],["Refraction 3 1.0.1",[]],["3 Refraction 1.0.1",[]],["Refraction IV 1.0.1",[]],["IV Refraction 1.0.1",[]],["Refraction 4 1.0.1",[]],["4 Refraction 1.0.1",[]],["Refraction V 1.0.1",[]],["V Refraction 1.0.1",[]],["Refraction 5 1.0.1",[]],["5 Refraction 1.0.1",[]],["Refraction VI 1.0.1",[]],["VI Refraction 1.0.1",[]],["Refraction 6 1.0.1",[]],["6 Refraction 1.0.1",[]],["Refraction III",["p100-support-review-subjugation"]],["Refraction 3",["p100-support-review-subjugation"]],["Refraction III 1.0.0",["p100-support-review-subjugation"]],["Subjugation II",["p100-support-review-subjugation"]],["Subjugation II 1.0.0",["p100-support-review-subjugation"]]]){
 const scores=directScores(q);assert.equal(scores.has(bannerDescriptionId),expected.includes(bannerDescriptionId),q);
 for(const id of expected)assert.ok(scores.has(id),q+' '+id);
}
// Soundness: no grouped alias for a different source/version/identity.
const bannerDescription=entries.get(bannerDescriptionId);
assert.deepEqual(Array.from(searchCtx.currentSupportSearchAliases(bannerDescription)),['refraction i','refraction ii','subjugation']);
for(const bad of [{...bannerDescription,id:'wrong'},{...bannerDescription,ver:'1.0.0'},{...bannerDescription,entity:'Subjugation'},{...bannerDescription,source_url:'https://example.com/'},{...bannerDescription,cat:'Skills'},{...bannerDescription,verdict:'BUFF'},{...bannerDescription,steamOnly:true},{...bannerDescription,currentSupportOnly:true}]){
 assert.equal(searchCtx.currentSupportSearchAliases(bad).length,0);
}

assert.equal(directScores('Armor Break 4').size,0,'do not substitute an unrelated item for a missing support tier');
const versioned=directScores('1.0.0 Arc');
assert.ok(versioned.has('p100-checked-arc'));
assert.equal(versioned.get('p100-checked-arc'),Math.max(...versioned.values()));
assert.ok([...versioned.keys()].every(id=>data.entries.find(e=>e.id===id).ver==='1.0.0'));
const facetIds=Object.keys(data.release_facets??{});
assert.ok(facetIds.length>=3);
for(const id of facetIds){
 const f=data.release_facets[id],row=data.entries.find(e=>e.id===id);
 assert.ok(row&&/^(Checked|Confirmed)/.test(row.source_status),id+' must identify a checked row');
 assert.equal(row.ver,f.version);
 const link=new URL(f.url);
 assert.equal(link.protocol,'https:');
 if(f.source_kind==='official-notes'){
  assert.equal(f.version,'1.0.0');
  assert.equal(link.hostname,'pathofexile2.com');
  assert.equal(link.pathname,'/community/post/683/comment/1831');
  assert.ok(link.hash.startsWith('#:~:text='));
  assert.ok(!f.weapons);
  assert.ok(row.cat==='Weapons'&&Number.isInteger(f.equip_level)&&!f.tags||
   row.cat==='Skills'&&f.tags?.length&&!f.equip_level);
  continue;
 }
 assert.equal(link.hostname,'poe2db.tw');
 if(f.source_kind==='patch-mirror'){
  assert.equal(link.pathname,'/us/Version_'+row.ver);
  assert.ok(link.hash.startsWith('#:~:text='));
  assert.ok(Number.isInteger(f.equip_level)||f.tags?.length);
  assert.ok(!f.weapons,'do not turn a preview card into verified patch evidence');
 }else{
  assert.equal(f.source_kind,'preview-card');
  assert.notEqual(link.pathname,'/us/Version_'+row.ver);
  assert.ok(f.weapons?.length);
  assert.ok(!f.equip_level&&!f.tags);
 }
}
for (const q of ['1.0 Comet', 'v1.0 Comet', '(1.0) Comet', 'Comet, v1.0', '1.0: Comet']) {
 assert.equal(searchCtx.explicitLedgerSearchVersion(q),'1.0.0',q);
 const {scores}=searchCtx.scoresForLedgerSearch(data.entries,searchCtx.normalizeLedgerSearch(q),data.entries,q);
 assert.equal(scores.has('p100-checked-comet'),true,q);
 assert.equal(scores.has('p050-sk-2'),false,q);
 assert.equal(scores.has('p040-sk-comet'),false,q);
}
assert.equal(searchCtx.scoresForLedgerSearch(data.entries,'v1 0 arc',data.entries,'v1.0 Arc').scores.get('p100-checked-arc'),1000);
assert.deepEqual(actualSearch('Obern‘s Bastion').names,actualSearch("Obern's Bastion").names);
assert.equal(searchCtx.explicitLedgerSearchVersion('v1.0.1 Arc'),'1.0.1');
assert.equal(searchCtx.explicitLedgerSearchVersion('0.5 Comet'),'');
console.log('PASS: explicit version and missing-tier search; every displayed facet has same-version source labeling.');


assert.deepEqual(actualSearch('Fan the Flames 2').names,['Fan the Flames II','Fan the Flames — cooldown charges']);
// An exact tier stays exact with a verdict/category filter; never fall back to a sibling tier.
const filteredSearch=(q,keep,scope=eligibleSearch)=>{
 const filtered=scope.filter(keep);
 const {scores,typoFallback}=searchCtx.scoresForLedgerSearch(filtered,searchCtx.normalizeLedgerSearch(q),scope);
 return {typoFallback,names:filtered.filter(e=>scores.has(e.id)).sort((a,b)=>scores.get(b.id)-scores.get(a.id)).map(e=>e.entity)};
};
assert.deepEqual(filteredSearch('Projectile Acceleration II',e=>e.verdict==='REMOVED'),{typoFallback:false,names:[]});
assert.deepEqual(filteredSearch('Projectile Acceleration 2',e=>e.verdict==='REWORK'),{typoFallback:false,names:['Phasing']});
assert.ok(!filteredSearch('Impaling Blade II',e=>e.entity!=='Impaling Blade II').names.includes('Impaling Blade III'));
assert.deepEqual(filteredSearch('Fan the Flames II',e=>e.verdict==='BUFF'),{typoFallback:false,names:['Fan the Flames II','Fan the Flames — cooldown charges']});


for (const [q,id] of Object.entries({"Infernoclasp":"p100-gear-unique-infernoclasp","Kingsguard":"p100-gear-unique-kingsguard","Rune of Acrobatics":"p100-checked-rune-of-liberation","Ruzhan’s Trap":"p100-new-ruzhans-gambit","Ruzhan’s Gambit":"p100-new-ruzhans-gambit"})) {
 const {scores}=searchCtx.scoresForLedgerSearch(eligibleSearch,searchCtx.normalizeLedgerSearch(q));
 assert.equal(scores.get(id),950,q);
}

for (const [q,id] of Object.entries({"Molten Tenet":"p100-gear-unique-infernoclasp","The Biting Gale":"p100-gear-unique-kingsguard","Marohi Erqi":"p100-gear-unique-marohi-erqi"})) {
 const {scores}=searchCtx.scoresForLedgerSearch(eligibleSearch,searchCtx.normalizeLedgerSearch(q));
 assert.equal(scores.get(id),1000,q);
 assert.equal(entries.get(id).entity,q);
}

assert.equal(entries.get('p100-support-review-overamplification').delta,'Renamed from Overcharge');
assert.match(entries.get('p100-mech-10').detail,/immediately after you free the Hooded One/);
checkPendingIndexRow(entries.get('p100-sup-new-elemental-penetration'));
assert.ok(!entries.get('p100-sup-new-elemental-penetration').references.some(r=>r.kind==='verified'));

const exactSupportCardSlugs={
 'p100-sup-11-long-fuse':['Long_Fuse_I','Long_Fuse_II'],
 'p100-sup-12-fan-the-flames':['Fan_The_Flames_I','Fan_The_Flames_II'],
 'p100-sup-11-fresh-clip-ii-rapid-clip':['Rapid_Clip'],
 'p100-sup-7':['Derange'],
 'p100-support-review-mark-for-death':['Mark_for_Death_I']
};
for(const [id,slugs] of Object.entries(exactSupportCardSlugs)){
 const {references}=entries.get(id);
 assert.deepEqual(references.filter(x=>x.kind==='verified').map(x=>x.url),slugs.map(s=>'https://poe2db.tw/us/'+s),id);
 assert.ok(references.some(x=>x.kind==='patch'),id+' still links to patch evidence');
 assert.ok(!references.some(x=>['history','catalog'].includes(x.kind)),id+' no longer carries the unresolved card URL');
}
console.log('PASS: corrected patch details; missing full support properties stay pending and passive record is not linked.');

const globalVerdicts=html.slice(html.indexOf('<div class="chip-row" data-vgroup="global"'),html.indexOf('id="count-global"'));
assert.equal((globalVerdicts.match(/<button type="button" class="chip/g)||[]).length,8);
assert.equal((globalVerdicts.match(/aria-pressed="true"/g)||[]).length,1);
assert.match(html,/<select id="cat-global" aria-label="Patch category"/);
assert.ok(code.includes("chip.setAttribute('aria-pressed',String(chip.dataset.v===vFilter))"));
console.log('PASS: eight native search verdict buttons, one selected state, named Patch category.');

const verdictTally=call('tallyLedgerVerdicts',data.entries,data.patches);
const fullVersion=data.entries.filter(r=>r.ver==='1.0.0');
// Exact, already-reviewed item amendments must survive the default checked-only
// view. The source-status prefix also controls the CSV and amendment review.
for(const slug of ['blackfire-crossbow','bleak-crossbow','construct-crossbow','desolate-crossbow',
                   'stout-crossbow','engraved-crossbow','varnished-crossbow','trarthan-cannon']){
 const row=entries.get('p100-gear-weapon-'+slug);
 assert.equal(row.ver,'1.0.0');
 assert.equal(row.cat,'Weapons');
 assert.deepEqual(row.notes_revision,{date:'2026-12-11',section:'Item Changes',passage:row.entity,
  official_url:'https://pathofexile2.com/community/post/683#updated-patch-notes',primary_verified:true});
 assert.equal(call('isChecked',row),true,row.id);
 assert.equal(call('ledgerVerdict',row),row.verdict);
 assert.equal(call('sourceTagLabel',row),'Patch record');
 assert.equal(call('isChecked',{...row,source_status:'Draft'}),false);
}
const knownSourceCopy={"Checked against English PoE2DB notes (prelaunch mirror)": "PoE2DB English notes (prelaunch mirror)", "Checked against English PoE2DB notes (prelaunch mirror; December 8 review)": "PoE2DB English notes (prelaunch mirror; reviewed Dec 8)", "Checked against original English GGG 1.0 patch notes; partial figures": "GGG 1.0 patch notes (partial stats)", "Checked against original English GGG 1.0 patch notes; partial effect values": "GGG 1.0 patch notes (partial effect stats)", "Checked against original English GGG 1.0 patch notes (prelaunch)": "GGG 1.0 patch notes (prelaunch)", "Checked against original GGG 0.5.0 patch notes; partial historical values, not 1.0": "GGG 0.5.0 patch notes (partial older stats)", "Checked against original GGG historical patch notes; partial values only": "Older GGG patch notes (partial stats)", "Checked against GGG’s 1.0 item filter information (name and identity only)": "GGG 1.0 item filter (name and identity only)", "Checked against original English GGG December 11 NZT amendment (prelaunch)": "GGG Dec 11 NZT amendment (prelaunch)", "Checked against original English GGG December 10 NZT amendment (prelaunch)": "GGG Dec 10 NZT amendment (prelaunch)", "Confirmed in official GGG patch notes": "GGG patch notes", "Checked against the official English 1.0 patch notes": "GGG 1.0 patch notes", "Checked against original GGG 0.2.0 patch notes; historical, not 1.0": "GGG 0.2.0 patch notes (older)", "Checked against original GGG 0.3.0 patch notes; historical, not 1.0": "GGG 0.3.0 patch notes (older)", "Checked against original GGG 0.4.0 patch notes; historical, not 1.0": "GGG 0.4.0 patch notes (older)", "Checked against original GGG 0.5.0 patch notes; historical, not 1.0": "GGG 0.5.0 patch notes (older)", "Checked against original GGG 0.5.1 patch notes; historical, not 1.0": "GGG 0.5.1 patch notes (older)"};
for(const [raw,display] of Object.entries(knownSourceCopy)){assert.equal(call('playerSourceStatusLabel',raw),display);}
for(const raw of ['Draft — original English GGG 1.0 notes contain both removal and rename lines','Checked against original English GGG 1.0 patch notes; partial figures and conflicting game data','__proto__','constructor'])assert.equal(call('playerSourceStatusLabel',raw),raw);
assert.equal(call('sourceTagLabel',{currentSupportOnly:true}),'From 1.0.1 game data');
assert.equal(call('sourceTagLabel',{steamOnly:true}),'From the 1.0 game files');
assert.equal(call('sourceTagLabel',{source_status:'Draft'}),'Draft');
const unresolved=fullVersion.filter(r=>!call('isChecked',r));
assert.ok(unresolved.length>0);
for(const r of unresolved){
 assert.equal(call('ledgerVerdict',r),'DRAFT');
 assert.equal(call('ledgerMatchesVerdict',r,r.verdict),false);
 assert.equal(call('ledgerMatchesVerdict',r,'ALL'),true);
}
assert.equal(verdictTally.byPatch['1.0.0'].DRAFT,unresolved.length);
assert.equal(Object.values(verdictTally.byPatch['1.0.0']).reduce((a,b)=>a+b),fullVersion.length);
assert.equal(verdictTally.byPatch['1.0.0'].REMOVED,fullVersion.filter(r=>call('isChecked',r)&&r.verdict==='REMOVED').length);

// Stable IDs for the explicitly audited archive batch. Evidence stays historical;
// an approved patch-note label must never imply a complete gem stat table.
const historicalVerdictReceipt=[
 ...Object.entries(historicalSummaries).map(([id,[verdict]])=>[id,'0.5.0',verdict]),
 ['p020-cls-1','0.2.0','NEW'],
 ['p020-cls-1-amazon','0.2.0','NEW'],
 ['p020-cls-1-ritualist','0.2.0','NEW'],
 ['p020-cls-1-smith-of-kitava','0.2.0','NEW'],
 ['p020-cls-1-tactician','0.2.0','NEW'],
 ['p020-cls-1-lich','0.2.0','NEW'],
 ['p020-end-1','0.2.0','REWORK'],
 ['p020-end-2','0.2.0','MIXED'],
 ['p020-asc-1','0.2.0','BUFF'],
 ['p020-asc-1-titan-earthbreaker','0.2.0','BUFF'],
 ['p020-asc-1-warbringer-warcaller-s-bellow','0.2.0','REWORK'],
 ['p010-base-1','0.1.0','NEW'],
 ['p010-base-1-monk','0.1.0','NEW'],
 ['p010-base-1-mercenary','0.1.0','NEW'],
 ['p010-base-1-sorceress','0.1.0','NEW'],
 ['p010-base-1-warrior','0.1.0','NEW'],
 ['p010-base-1-ranger','0.1.0','NEW'],
 ['p010-base-1-infernalist','0.1.0','NEW'],
 ['p010-base-1-blood-mage','0.1.0','NEW'],
 ['p010-base-1-invoker','0.1.0','NEW'],
 ['p010-base-1-acolyte-of-chayula','0.1.0','NEW'],
 ['p010-base-1-witchhunter','0.1.0','NEW'],
 ['p010-base-1-gemling-legionnaire','0.1.0','NEW'],
 ['p010-base-1-stormweaver','0.1.0','NEW'],
 ['p010-base-1-chronomancer','0.1.0','NEW'],
 ['p010-base-1-titan','0.1.0','NEW'],
 ['p010-base-1-warbringer','0.1.0','NEW'],
 ['p010-base-1-deadeye','0.1.0','NEW'],
 ['p010-base-1-pathfinder','0.1.0','NEW'],
 ['p010-base-1-early-access-launch','0.1.0','NEW'],
];
assert.equal(new Set(historicalVerdictReceipt.map(([id])=>id)).size,42);
for(const [id,version,verdict] of historicalVerdictReceipt){
 const row=entries.get(id);
 assert.ok(row,id+' stable row exists');
 assert.equal(row.ver,version,id+' original patch only');
 assert.equal(call('ledgerVerdict',row),verdict,id+' verified verdict');
 assert.match(row.source_status,/^Checked.*historical, not 1[.]0$/,id+' source status');
 assert.ok(row.references.some(ref=>ref.kind==='patch'&&ref.url===row.source_url),id+' primary source reference');
 assert.match(row.source_url,/^https:\/\/(?:www[.]pathofexile[.]com\/forum\/view-thread\/(?:3592012|3740562|3932540)|blog[.]playstation[.]com\/2024\/12\/06\/path-of-exile-2-early-access-available-today-on-ps5\/)#:~:text=/,id+' exact historical source anchor');
 assert.notEqual(manifest[version]?.records?.[id],'complete',id+' no full-property promotion');
}
assert.equal(call('ledgerVerdict',entries.get('p100-sup-8-infernal-legion-iii')),'DRAFT','historical evidence must not promote a 1.0 hold');
console.log('PASS: 42 exact historical verdicts retain primary evidence and do not imply full gem properties.');

assert.equal(call('ledgerVerdict',entries.get('p100-checked-arc')),'MIXED');
assert.ok(actualSearch('Frantic Rapid Attacks').names.some(n=>/Rapid Attacks/.test(n)));
console.log('PASS: unresolved records keep their IDs and search aliases, but are excluded from directional filters and chart totals.');

for (const family of ['Chain','Double Barrel']) {
 for (const [i,roman] of ['I','II','III'].entries()){
  const name=family+' '+roman;
  assert.deepEqual(actualSearch(name),{typoFallback:false,names:[name]});
  assert.deepEqual(actualSearch(family+' '+String(i+1)),{typoFallback:false,names:[name]});
  const id='p100-support-review-'+family.toLowerCase().replace(' ','-')+'-'+roman.toLowerCase();
  const row=entries.get(id);
  assert.ok(row&&row.ver==='1.0.0'&&row.cat==='Support Gems'&&row.entity===name&&call('isChecked',row),id);
  assert.ok(row.references.some(r=>r.kind==='patch'),id+' retains its patch reference');
  checkOptionalProfile(row);
 }
}
console.log('PASS: six stable Chain and Double Barrel tiers retain patch references and only validated numerical coverage.');

const discloseScript=code.slice(code.indexOf('const GUIDE_ENTRY_ART_ASSET='),code.indexOf('function setMobilePagesOpen'));
const flag={}, classes=new Set();
let focused=0;
const focusNode={};
const toggle={setAttribute(k,v){flag[k]=v;},focus(){focused++;}};
const panel={contains(node){return node===focusNode;}};
const legacyDrawer={open:false},currentDrawer={open:false},queried=[],loaded=[];
const row={querySelector(sel){return sel==='.toggle-label'?toggle:sel==='.entry-detail'?panel:null;},
 querySelectorAll(sel){
  queried.push(sel);
  if(sel==='.client-numeric[open]')return legacyDrawer.open?[legacyDrawer]:[];
  assert.equal(sel,'[data-current-gem-owner][open]');
  return currentDrawer.open?[currentDrawer]:[];
 },
 classList:{contains(n){return classes.has(n);},remove(n){classes.delete(n);},toggle(n,on){if(on)classes.add(n);else classes.delete(n);}}};
// This isolated disclosure fixture represents inline/mobile. Wide rail and resize behavior are checked in a real browser.
const disclosureWindowListeners=new Map(),clearedPagehideTimers=[];
let pagehideAborts=0;
const pagehideOwner={unboundTimer:41,guard:{abort(){pagehideAborts++;}}};
const toggleVM=vm.createContext({
 window:{addEventListener(type,callback,options){
  assert.ok(type==='resize'||type==='pagehide','exact disclosure source window listener');
  assert.equal(typeof callback,'function');assert.equal(disclosureWindowListeners.has(type),false);
  if(type==='resize')assert.equal(options,undefined);
  else {assert.equal(options?.capture,true);assert.equal(Object.keys(options).join(','),'capture');}
  disclosureWindowListeners.set(type,callback);
 }},
 clearTimeout(timer){assert.equal(timer,pagehideOwner.unboundTimer);clearedPagehideTimers.push(timer);},
 pagehideOwner,
 document:{activeElement:focusNode,addEventListener(type,callback){assert.equal(type,'focusin');assert.equal(typeof callback,'function');}},
 loadClientNumbers(drawer){assert.equal(drawer,legacyDrawer);assert.equal(drawer.open,true);assert.equal(classes.has('open'),true);loaded.push('legacy');},
 loadCurrentGemNumbers(drawer){assert.equal(drawer,currentDrawer);assert.equal(drawer.open,true);assert.equal(classes.has('open'),true);loaded.push('current');},
 matchMedia(query){assert.equal(query,'(min-width: 900px) and (hover: hover) and (pointer: fine)');return {matches:false,addEventListener(type,callback){assert.equal(type,'change');assert.equal(typeof callback,'function');}};},
});
vm.runInContext(discloseScript,toggleVM);
assert.deepEqual([...disclosureWindowListeners.keys()],['resize','pagehide']);
assert.throws(()=>toggleVM.window.addEventListener('hashchange',()=>{}));
assert.throws(()=>toggleVM.window.addEventListener('resize',()=>{}));
const pagehide=disclosureWindowListeners.get('pagehide');
pagehide();assert.equal(pagehideAborts,0);assert.deepEqual(clearedPagehideTimers,[]);
vm.runInContext('cataloguePagesPending=pagehideOwner;cataloguePagesChoice=pagehideOwner;cataloguePagesArrival={origin:{serial:1}};',toggleVM);
pagehide();assert.equal(pagehideAborts,1);assert.deepEqual(clearedPagehideTimers,[41]);
assert.equal(vm.runInContext('cataloguePagesPending===null&&cataloguePagesChoice===null&&cataloguePagesArrival===null',toggleVM),true);
pagehide();assert.equal(pagehideAborts,1);assert.deepEqual(clearedPagehideTimers,[41]);
toggleVM.setEntryOpen(row,true);assert.equal(classes.has('open'),true);assert.equal(flag['aria-expanded'],'true');
toggleVM.setEntryOpen(row,false);assert.equal(classes.has('open'),false);assert.equal(flag['aria-expanded'],'false');assert.equal(focused,1);
const wantedQueries=['.client-numeric[open]','[data-current-gem-owner][open]'];
assert.deepEqual(queried,wantedQueries);assert.deepEqual(loaded,[]);
for(const [legacy,current,expected] of [[true,false,['legacy']],[false,true,['current']],[true,true,['legacy','current']]]){
 legacyDrawer.open=legacy;currentDrawer.open=current;queried.length=loaded.length=0;
 const beforeFocus=focused;
 toggleVM.setEntryOpen(row,true);
 assert.equal(classes.has('open'),true);assert.equal(flag['aria-expanded'],'true');
 assert.deepEqual(queried,wantedQueries);assert.deepEqual(loaded,expected);assert.equal(focused,beforeFocus);
 toggleVM.setEntryOpen(row,false);
 assert.equal(classes.has('open'),false);assert.equal(flag['aria-expanded'],'false');assert.equal(focused,beforeFocus+1);
 assert.deepEqual(queried,wantedQueries);assert.deepEqual(loaded,expected);
}
assert.doesNotMatch(html,/<div class="entry-main" tabindex=/);
assert.match(html,/aria-controls="entry-details-\$\{viewKey\}-\$\{esc\(r\.id\)\}"/);
assert.match(html,/id="mobile-pages-toggle"[^>]+aria-controls="sidebar" aria-expanded="false"/);
assert.match(html,/aside\.sidebar\s*\{ visibility:hidden;/);
assert.match(html,/scroll-padding-top: calc\(var\(--mobile-bar-height/);
console.log('PASS: single native disclosure, matching expanded state, focus recovery, mobile sidebar and sticky offset markup.');
