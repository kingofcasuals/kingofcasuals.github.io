const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const {CURRENT,HISTORICAL,TOTAL,assertFixedUpgradeIndex}=require('./named_upgrade_catalogue_scope.cjs');
assert.equal(CURRENT+HISTORICAL,TOTAL);
// Compare the exact production matcher with its pre-optimization baseline.
function assertBlankCatalogueParity(index,source){
 const guideSource=require('node:fs').readFileSync(require('node:path').join(__dirname,'../docs/poe2/guide.js'),'utf8');
 const extract=(s,a,b)=>{const start=s.indexOf(a),end=s.indexOf(b,start+a.length);assert.ok(start>=0&&end>start);return s.slice(start,end);};
 const context=new Function(extract(guideSource,'function directCurrentItemContext(','function routeItemCatalogue(')+'return directCurrentItemContext;')();
 const display=new Function(extract(source,' function displayRequestedCurrentItem(',' async function render(')+'return displayRequestedCurrentItem;')();
 const hashFor=id=>'#item='+encodeURIComponent(id);
 for(const row of index){
  const eligible=row.variant==='regular'&&!row.historical_identity&&!row.archive_variant_qualifier&&!row.named_upgrade_of&&!row.renamed_to&&!row.withdrawn_filter_notice&&!row.filter_statuses?.includes('removed');
  assert.equal(display(context(hashFor(row.id),row.id,{}),row,0,'','current'),eligible,row.id+' direct display');
  assert.equal(display(context(hashFor(row.id),row.id,{itemCatalogueQuery:'',itemCataloguePage:1}),row,0,'','current'),false,row.id+' saved browse');
  for(const version of ['historic','all'])assert.equal(display(true,row,0,'',version),false);
  assert.equal(display(true,row,-1,'','current'),false);
  assert.equal(display(true,row,0,row.name,'current'),false);
 }
 for(const id of ['unclassified:chieftain-sword:regular','base:bladed-spear:regular','unique:lifesprig:regular']){
  const row=index.find(r=>r.id===id);assert.ok(row);
  assert.equal(display(context(hashFor(id),id,{itemCatalogueOpen:false,itemCatalogueVersion:'current'}),row,0,'','current'),true);
  for(const state of [{itemCataloguePage:0},{itemCatalogueQuery:undefined},{itemCatalogueVersion:'historic'},{itemCatalogueVersion:'all'}])assert.equal(context(hashFor(id),id,state),false);
  for(const hash of ['#items','#item='+id,hashFor(id)+'&q=x',hashFor(id).toLowerCase()])assert.equal(context(hash,id,{}),false);
 }
 assert.equal(display(true,null,-1,'','current'),false);
 const slice=(a,b)=>{const l=source.indexOf(a),r=source.indexOf(b,l+a.length);assert.ok(l>=0&&r>l,[a,b]);return source.slice(l,r);};
 const match=slice('  const literal=','  const exact=openId');
 const fast='   if(!tokens.length)return true; // An empty query matches every row in scope.\n';
 assert.equal(match.split(fast).length,2,'one empty-token optimization');
 const browseSlot="  const exactBrowseSlots={charm:'Charm','life flask':'Life Flask',ring:'Ring',rune:'Rune',dagger:'Dagger'},exactBrowseSlot=Object.hasOwn(exactBrowseSlots,normalized)?exactBrowseSlots[normalized]:'';\n";
 const browseRank="   if(exactBrowseSlot&&r.slot===exactBrowseSlot)return 1;\n";
 assert.equal(match.split(browseSlot).length,2,'one exact item-type lookup');
 assert.equal(match.split(browseRank).length,2,'one exact item-type rank');
 // The reviewed selected-effect aliases are an intentional addition, not
 // part of the pre-optimization matcher. Strip only that exact fallback.
 const selectedEffect='||matchesSelectedItemEffect(r,normalized)';
 assert.equal(match.split(selectedEffect).length,2,'one selected-effect fallback');
 // The existing-copy lookup is one exact additional query, not a rewrite
 // of general matching or rank. Recover and pin the complete previous
 // matcher before applying the original pre-optimization inverse.
 const existingCopyBranch='   if(literal===EXISTING_UNIQUE_COPY_QUERY)return !!exactExistingUniqueCopyCue(r);\n';
 assert.equal(match.split(existingCopyBranch).length,2,'one exact existing-copy query branch');
 const priorMatch=match.replace(existingCopyBranch,'');
 const hash=s=>require('node:crypto').createHash('sha256').update(s).digest('hex');
 assert.equal(hash(priorMatch),'e05d4c9b7c4e6d0d1a378f48c4b76d1c60f2a93e06bd76e1c69b63c87e1cfa2f','complete prior catalogue matcher/rank source');
 // Extract just the pinned query/predicate, never the DOM click listener.
 const copyHelper=slice(' const EXISTING_UNIQUE_COPY_QUERY=',' existingCopyButton?.addEventListener');
 assert.equal(hash(copyHelper),'e44bd0a5e155fb4aa1c6cc6fc31a3e16959b707fb1518d6657af7592b4a6d803','exact finite existing-copy predicate');
 const legacy=priorMatch.replace(fast,'').replace(browseSlot,'').replace(browseRank,'').replace(selectedEffect,'');
 assert.equal(require('node:crypto').createHash('sha256').update(legacy).digest('hex'),'78bcbad7649d19d62b3b328711e81d730b4b6ae509619f58e94990584be6ef16','pre-optimization matching/rank source');
 const normalization=slice(' const trim =',' const create =').replace('const trim = x =>','const normalizeText = x =>')
  .replace(' // Only normalize slot spellings',' const trim=x=>{trimCalls++;return normalizeText(x);};\n // Only normalize slot spellings');
 const order=block=>new Function('index','committedQuery','committedVersion',
  'let trimCalls=0;\n'+slice(' const kindLabels=',' const status =')+normalization+
  copyHelper+slice(' const patch100cCurrencyNames=',' function exactCurrentAtsak')+
  slice(' function exactCardEffectHint(row){','function renderNamedUpgrade(')+block+
  'return {ordered,trimCalls};');
 const old=order(legacy),current=order(match),priorCopy=order(priorMatch);
 const copyQuery='existing unique copies';
 const copyIds=['unique:bloodbarrier:regular','unique:igniferis:regular','unique:thunderstep:regular'];
 const ids=result=>result.ordered.map(r=>r.id);
 for(const version of ['current','historic','all']){
  assert.deepEqual(ids(priorCopy(index,copyQuery,version)),[],'previous exact group was absent');
  assert.deepEqual(ids(current(index,copyQuery,version)),version==='historic'?[]:copyIds,'finite exact existing-copy scope '+version);
  for(const query of ['existing','unique copies','existing copy changes','existing unique copies?','existing unique copies x','Bloodbarrier','Igniferis','Thunderstep','Runemastered Bloodbarrier','Runemastered Thunderstep']){
   const before=priorCopy(index,query,version),after=current(index,query,version);
   assert.deepEqual(ids(after),ids(before),'ordinary/near-match query preserved '+version+' '+query);
   assert.equal(after.trimCalls,before.trimCalls,'normalization unchanged '+query);
  }
 }
 const copyRows=copyIds.map(id=>index.find(r=>r.id===id));
 assert.ok(copyRows.every(Boolean));
 const copyMutations=[
  {name:'Wrong identity'},{slot:'Wrong slot'},{kind:'base'},{variant:'runemastered'},{change_evidence:'unknown'},
  {ledger_ids:[]},{ledger_ids:['wrong']},{detail:{sha256:'0'.repeat(64)}},{historical_identity:true},
  {archive_variant_qualifier:'older'},{named_upgrade_of:'other'},{renamed_to:'other'},{withdrawn_filter_notice:true},{filter_statuses:['removed']}
 ];
 for(const row of copyRows)for(const mutation of copyMutations)
  assert.deepEqual(ids(current([{...row,...mutation}],copyQuery,'all')),[],'no copy cue inherited '+row.id+' '+Object.keys(mutation)[0]);
 const routeBlock=slice('  const exact=openId','  if(!results.length');
 const hiddenRule="  const crossbowBrowse=committedVersion==='current'&&['crossbow','crossbows'].includes(literal);\n"+
  "  const browseOrdered=crossbowBrowse?ordered.filter(r=>!r.filter_statuses?.includes('removed')):ordered;\n";
 const maceRule="  const crossbowBrowse=committedVersion==='current'&&['crossbow','crossbows'].includes(literal);\n  const maceBrowse=committedVersion==='current'&&['mace','maces','one hand mace','one hand maces'].includes(literal);\n  const removedMacePins={\n   'base:bandit-mace:regular':['Bandit Mace','6363f087fd097a4a3594737a92376861c683bde1854148d5788957e39dd896f7'],\n   'base:marching-mace:regular':['Marching Mace','917b5f4efde53bce766821e771f854a170474dadae9b79746ea4b28788d84634'],\n   'base:structured-hammer:regular':['Structured Hammer','5b84d22b6f121ad2ca82a7d39b3f46bcf7827ca47bd7159f7e7ba8d5a8756b6e']\n  };\n  const removedMace=r=>Object.hasOwn(removedMacePins,r.id)&&r.kind==='base'&&r.slot==='One Hand Mace'&&\n   r.variant==='regular'&&!r.historical_identity&&r.name===removedMacePins[r.id][0]&&r.detail?.sha256===removedMacePins[r.id][1]&&\n   r.filter_statuses?.includes('removed')===true;\n  const browseOrdered=crossbowBrowse?ordered.filter(r=>!r.filter_statuses?.includes('removed')):maceBrowse?ordered.filter(r=>!removedMace(r)):ordered;\n";
 assert.equal(routeBlock.split(maceRule).length,2,'one exact combined broad projection');
 const restoredCrossbow=routeBlock.replace(maceRule,hiddenRule);
 assert.equal(restoredCrossbow.split(hiddenRule).length,2,'one exact crossbow browse projection');
 const originalRouteBlock=restoredCrossbow.replace(hiddenRule,'').replaceAll('browseOrdered','ordered');
 const literalDeclaration=match.split(', loose=')[0]+';\n';
 const routeFor=block=>new Function('index','ordered','openId','requestedPage','committedQuery','committedVersion',
  "const PAGE_SIZE=25,arrival=false;let trimCalls=0,focusId,focusItemBlock='nearest';\n"+normalization+
  literalDeclaration+block+slice('  const pageCount=','  refreshItemCount=')+
  'return {exactIndex,unfiltered,pageCount,page,shown:shown.map(r=>r.id)};');
 const route=routeFor(routeBlock),oldRoute=routeFor(originalRouteBlock);
 for(const [id,page] of [['unclassified:chieftain-sword:regular',12],['base:bladed-spear:regular',7],['unique:lifesprig:regular',40]]){
  const ordered=current(index,'','current').ordered;
  const original=oldRoute(index,ordered,id,1,'','current'),now=route(index,ordered,id,1,'','current');
  assert.deepEqual(now,original);assert.equal(now.page,page);assert.equal(now.pageCount,90);assert.equal(now.shown.length,25);
 }
 assert.equal(index.length,TOTAL);
 const hiddenIds=['base:bleak-crossbow:regular','unclassified:cannonade-crossbow:regular','unclassified:twin-crossbow:regular'];
 const returned=(ordered,q,version,test=route)=>Array.from({length:test(index,ordered,null,1,q,version).pageCount},(_,i)=>test(index,ordered,null,i+1,q,version).shown).flat();
 for(const [q,total,excluded] of [['Crossbow',52,hiddenIds],['cross-bow',52,hiddenIds],['cross bow',52,hiddenIds],['Crossbows',50,hiddenIds.slice(0,1)],['cross-bows',50,hiddenIds.slice(0,1)],['cross bows',50,hiddenIds.slice(0,1)]]){
  const a=current(index,q,'current').ordered,all=current(index,q,'all').ordered;
  assert.equal(a.length,total);assert.deepEqual(a.filter(r=>r.filter_statuses?.includes('removed')).map(r=>r.id).sort(),excluded.slice().sort());
  assert.deepEqual(returned(a,q,'current',oldRoute),a.map(r=>r.id));
  const visible=returned(a,q,'current');
  assert.equal(visible.length,49);assert.deepEqual(visible,a.filter(r=>!excluded.includes(r.id)).map(r=>r.id));
  assert.ok(visible.includes('base:stout-crossbow:regular'),'do not infer removal or availability');
  assert.deepEqual(returned(all,q,'all'),all.map(r=>r.id));assert.equal(all.length,total);
  assert.deepEqual(returned(current(index,q,'historic').ordered,q,'historic'),[]);
  for(const id of hiddenIds){
   const direct=route(index,a,id,1,q,'current');
   assert.equal(direct.unfiltered,true);assert.deepEqual(direct.shown,[id],'direct link still opens exact removed item');
  }
 }
 for(const id of hiddenIds){
  const r=index.find(r=>r.id===id),a=current(index,r.name,'current').ordered;
  assert.deepEqual(returned(a,r.name,'current'),[id],'exact removed item search is retained');
 }
 // Three exact regular current maces are only omitted for the four broad queries.
 const maceHidden=['base:bandit-mace:regular','base:marching-mace:regular','base:structured-hammer:regular'];
 const maceExpected={};
 for(const [q,total] of [['mace',109],['maces',109],['one hand mace',34],['one hand maces',34]]){
  maceExpected[q]={};
  for(const version of ['current','historic','all']){
   const ordered=current(index,q,version).ordered;
   const prior=returned(ordered,q,version,oldRoute);
   assert.deepEqual(prior,ordered.map(r=>r.id));
   if(version==='current'){
    assert.equal(prior.length,total);
    assert.deepEqual(ordered.filter(r=>r.filter_statuses?.includes('removed')).map(r=>r.id).sort(),maceHidden.slice().sort());
   }
   const after=returned(ordered,q,version);
   assert.deepEqual(after,version==='current'?prior.filter(id=>!maceHidden.includes(id)):prior);
   if(version==='current'){
    assert.equal(after.length,total-3);
    assert.ok(after.includes('base:marching-mace:runeforged'));
    for(const id of maceHidden){const direct=route(index,ordered,id,1,q,version);assert.equal(direct.unfiltered,true);assert.deepEqual(direct.shown,[id]);}
   }
   maceExpected[q][version]=after;
  }
 }
 for(const version of ['current','historic','all'])for(const q of ['Bandit Mace','Marching Mace','Structured Hammer','Runeforged Marching Mace','unique maces','two hand mace','mace weapon','one-handed mace','maul','']){
  const ordered=current(index,q,version).ordered;
  assert.deepEqual(returned(ordered,q,version),returned(ordered,q,version,oldRoute),q+' '+version);
 }
 for(const id of maceHidden){
  const row=index.find(r=>r.id===id);assert.ok(row);
  const single=current(index,row.name,'current').ordered;
  assert.ok(returned(single,row.name,'current').includes(id));
  for(const bad of [{kind:'unique'},{slot:'Two Hand Mace'},{variant:'runeforged'},{historical_identity:true},{name:'other'},{detail:{sha256:'0'.repeat(64)}},{filter_statuses:[]},{id:'base:other:regular'}]){
   const mutated={...row,...bad};
   assert.deepEqual(returned([mutated],'mace','current'),[mutated.id],'unproven removed identity retained');
  }
 }
 const typeCases=[['Charm','Charm',26,0,25,0],['Life Flask','Life Flask',10,0,9,0],['Ring','Ring',104,3,65,3],['Rune','Rune',557,1,195,1],['Dagger','Dagger',30,0,29,0]];
 for(const version of ['current','historic','all']){
  for(const [q,slot,live,older,liveTyped,olderTyped] of typeCases){
   const before=old(index,q,version).ordered,after=current(index,q,version).ordered;
   const typed=before.filter(r=>r.slot===slot),related=before.filter(r=>r.slot!==slot);
   assert.equal(before.length,version==='current'?live:version==='historic'?older:live+older,q+' '+version+' old total');
   assert.equal(typed.length,version==='current'?liveTyped:version==='historic'?olderTyped:liveTyped+olderTyped,q+' '+version+' exact slot count');
   assert.deepEqual(after.map(r=>r.id),typed.concat(related).map(r=>r.id),q+' '+version+' exact type first, all related retained in their old order');
  }
  for(const q of ['','  ','\u0027\u0027','Broad Spear','Unique Spears','uniques two handed swords','Berek’s Grip','Runemastered Goldrim','Sanguar Resin','Iron Ring','zzzz-no-match','Charmed Shoes','Runemastered Heavy Belt Life Flask Recovery to Runic Ward','Daggerfoot Shoes','Prism Rune','Ruby Charm','Ultimate Life Flask','Unique Rings','Rapid Attacks','Crossbow','Crossbows','constructor']){
   const a=old(index,q,version),b=current(index,q,version);
   assert.deepEqual(b.ordered.map(r=>r.id),a.ordered.map(r=>r.id),version+' '+JSON.stringify(q)+' full order');
   const blank=!q.trim().replace(/'/g,'');
   assert.equal(a.trimCalls-b.trimCalls,blank?2*a.ordered.length:0,version+' '+JSON.stringify(q)+' normalization calls');
   if(q===''){
    // Every immutable identity must land on the same page, including
    // explicit links outside the selected evidence scope.
    for(const row of index){
     const before=oldRoute(index,a.ordered,row.id,1,q,version),after=route(index,b.ordered,row.id,1,q,version);
     assert.deepEqual(after,before,version+' '+row.id+' cold direct route');
     assert.ok(after.shown.includes(row.id),version+' '+row.id+' direct item is shown');
    }
   }
  }
 }
 return maceExpected;
}
(async()=>{const index=(await (await fetch(base+'data/item-catalogue/index.json')).json()).items;assertFixedUpgradeIndex(index);const maceExpected=assertBlankCatalogueParity(index,require('node:fs').readFileSync(require('node:path').join(__dirname,'../docs/poe2/item-catalogue.mjs'),'utf8'));const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});try{
for(const width of [320,390,1280,1920]){
 const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
 p.setDefaultTimeout(7000);
 const stale=process.env.STALE_CATALOGUE_INDEX;
 let legacy=0,immutable=0,comparisonDetailRequests=0;
 await p.route('**/*',r=>{
  const url=r.request().url();
  if(!url.startsWith(base))return r.abort();
  if(url===base+'data/item-catalogue/index.json'){
   ++legacy;
   if(stale)return r.fulfill({path:stale,contentType:'application/json'});
  }
  if(/^data\/item-catalogue\/index\.[a-f0-9]{64}\.json$/.test(url.slice(base.length)))++immutable;
  if(/^data\/item-catalogue\/(?!index[.])[^/]+\.[a-f0-9]{64}\.json$/.test(url.slice(base.length)))++comparisonDetailRequests;
  return r.continue();
 });
 await p.goto(base);
 await p.getByText("King of Casuals", {exact:false}).first().waitFor({state:"attached"});
 assert.equal(immutable+legacy,0,'cold Home requested an index');
 await p.goto(base+'#items');
 const status=p.locator('[data-item-status]');
 const search=p.getByRole('combobox',{name:'Search item catalogue'});
 const scope=p.getByRole('combobox',{name:'Version'});
 await scope.waitFor();
 assert.deepEqual(await scope.locator('option').evaluateAll(options=>options.map(o=>[o.value,o.textContent])),[['current','1.0 items'],['historic','Older items'],['all','All items']]);
 const help=p.locator('#page-search-roadmap.active .item-catalogue-help');
 const helpSummary=help.getByText('Finding old items',{exact:true});
 await helpSummary.press('Enter');
 const wording=help.locator('p');
 await wording.waitFor({state:'visible'});
 assert.equal(await wording.innerText(),'Choose Older items for earlier versions. Open Details for stats and patch changes. Item stats alone don’t tell you where an item drops or whether your old copy changes.');
 assert.equal(await scope.locator('option[value="historic"]').innerText(),'Older items');
 await helpSummary.press('Space');
 const subtitle=name=>details(name).locator('..').locator(':scope > p').first();
 const counts=async(n)=>status.getByText('Showing 1–'+Math.min(n,25)+' of '+n+(n===1?' matching item.':' matching items.'),{exact:true}).waitFor();
 const details=(name)=>p.getByRole('button',{name:'Details for '+name,exact:true});
 const panel=(name)=>p.getByRole('region',{name:name+' item details',exact:true});
 const exactCasterGrant=async(section,skill,level,source)=>{
  const allowed=section.locator('dt').filter({hasText:/^Granted skill$/}).locator('xpath=following-sibling::dd[1]');
  const dd=allowed.filter({has:p.locator('[data-item-caster-grant-baseline]')});
  await dd.waitFor();
  assert.equal(await dd.count(),1);
  assert.equal(await dd.evaluate(el=>el.firstChild?.textContent.trim()),skill);
  const note=dd.locator('[data-item-caster-grant-baseline]');
  assert.equal(await note.count(),1);
  assert.equal(await note.innerText(),'Base skill level: '+level+' · 1.0.0c game files ↗');
  assert.equal(await note.getByRole('link').getAttribute('href'),source);
 };
 const propertyLabels=dl=>dl.locator('dt,dd').evaluateAll(fields=>fields.map(field=>
  field.tagName==='DD'&&field.previousElementSibling?.textContent==='Granted skill'
   ? field.firstChild?.textContent : field.textContent));
 await status.getByText(CURRENT+' matching items.',{exact:true}).waitFor();
 await p.getByRole('button',{name:'Show items',exact:true}).press('Enter');
 await counts(CURRENT);
 await p.getByRole('button',{name:'Hide items',exact:true}).press('Enter');
 assert.equal(await p.getByRole('button',{name:'Show items',exact:true}).getAttribute('aria-expanded'),'false');
 const itemResults=p.locator('#item-catalogue-list'),itemToggle=p.locator('button[aria-controls="item-catalogue-list"]');
 const activeLookup=async(hasRows=true)=>{
  assert.deepEqual(await itemToggle.evaluate(el=>[el.hidden,el.inert,el.getAttribute('aria-expanded'),getComputedStyle(el).display]),[true,false,'true','none']);
  assert.equal(await itemToggle.isVisible(),false,'no Hide/Show control during a committed query');
  assert.deepEqual(await itemResults.evaluate(el=>[el.hidden,el.inert]),[false,false]);
  if(hasRows)assert.ok(await itemResults.isVisible());
  else assert.ok(await status.isVisible(),'zero-match query retains truthful visible feedback');
 };
 if(width===320||width===390||width===1920){
  const compare=itemResults.locator('[data-crossbow-reload-comparison]'),toggle=compare.locator(':scope > summary');
  const expected=[["base:alloy-crossbow:regular","Alloy Crossbow · 0.70 s"],["base:conscripted-instrument:regular","Conscripted Instrument · 0.70 s"],["base:intricate-crossbow:regular","Intricate Crossbow · 0.70 s"],["base:bombard-crossbow:regular","Bombard Crossbow · 0.75 s"],["base:robust-crossbow:regular","Robust Crossbow · 0.75 s"],["base:siege-crossbow:regular","Siege Crossbow · 0.75 s"],["base:sturdy-crossbow:regular","Sturdy Crossbow · 0.75 s"],["base:blackfire-crossbow:regular","Blackfire Crossbow · 0.85 s"],["base:dedalian-crossbow:regular","Dedalian Crossbow · 0.85 s"],["base:elegant-crossbow:regular","Elegant Crossbow · 0.85 s"],["base:flexed-crossbow:regular","Flexed Crossbow · 0.85 s"],["base:infernal-crossbow:regular","Infernal Crossbow · 0.85 s"],["base:piercing-crossbow:regular","Piercing Crossbow · 0.85 s"],["base:tense-crossbow:regular","Tense Crossbow · 0.85 s"],["base:cumbrous-crossbow:regular","Cumbrous Crossbow · 0.90 s"],["base:esoteric-crossbow:regular","Esoteric Crossbow · 0.95 s"],["base:extravagant-crossbow:regular","Extravagant Crossbow · 0.95 s"],["base:construct-crossbow:regular","Construct Crossbow · 1.00 s"]];
  const detailsBefore=comparisonDetailRequests;
  const hidden=itemResults.locator('[data-crossbow-removed-hidden]');
  for(const query of ['Crossbow','Crossbows']){
   const priorToggle=await toggle.count()?await toggle.elementHandle():null;
   await search.fill(query);
   // Both current broad queries now have the same count; require the actual new render.
   if(priorToggle){await p.waitForFunction(el=>!el.isConnected,priorToggle);await priorToggle.dispose();}
   await counts(49);await toggle.waitFor();
   assert.equal(await hidden.innerText(),'Removed items hidden. Choose All items to see them.');
   assert.ok(await hidden.isVisible());
   assert.equal(await compare.getAttribute('open'),null);
   const rowsBefore=await itemResults.locator('button[data-item-id]').evaluateAll(es=>es.map(e=>e.dataset.itemId));
   const routeBefore=await p.evaluate(()=>[location.hash,history.length]);
   await toggle.press('Enter');
   assert.equal(await compare.getAttribute('open'),'');
   assert.ok(await toggle.evaluate(el=>{const r=el.getBoundingClientRect();return el===document.activeElement&&r.width>=44&&r.height>=44;}));
   assert.equal(await toggle.innerText(),'Compare base reload times · 1.0.0.2');
   assert.deepEqual(await compare.locator('[data-crossbow-reload-id]').evaluateAll(es=>es.map(e=>[e.dataset.crossbowReloadId,e.innerText])),expected);
   assert.match(await compare.innerText(),/18 of 28 standard crossbow entries/);
   assert.match(await compare.innerText(),/Not a 1\.0\.1 stat table/);
   assert.equal(await compare.locator('[data-crossbow-reload-missing]').innerText(),'Not compared: Bleak Crossbow, Desolate Crossbow, Dyad Crossbow, Engraved Crossbow, Gemini Crossbow, Makeshift Crossbow, Painted Crossbow, Stout Crossbow, Trarthan Cannon, Varnished Crossbow. No reload value in this set; some entries are no longer obtainable.');
   assert.deepEqual(await itemResults.locator('button[data-item-id]').evaluateAll(es=>es.map(e=>e.dataset.itemId)),rowsBefore);
   assert.deepEqual(await p.evaluate(()=>[location.hash,history.length]),routeBefore);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await toggle.press('Space');assert.equal(await compare.getAttribute('open'),null);
  }
  await scope.selectOption('historic');await status.getByText('No match in the item catalogue.',{exact:true}).waitFor();
  assert.equal(await compare.isVisible(),false);assert.equal(await toggle.count(),0);assert.equal(await hidden.isVisible(),false);
  await scope.selectOption('all');await counts(50);assert.equal(await compare.isVisible(),false);assert.equal(await hidden.isVisible(),false);
  await search.fill('Crossbow');await counts(52);assert.equal(await hidden.isVisible(),false);
  await search.fill('Crossbows');await counts(50);
  await scope.selectOption('current');await counts(49);await toggle.waitFor();assert.ok(await hidden.isVisible());
  for(const [name,id] of [['Bleak Crossbow','base:bleak-crossbow:regular'],['Cannonade Crossbow','unclassified:cannonade-crossbow:regular'],['Twin Crossbow','unclassified:twin-crossbow:regular']]){
   await search.fill(name);await counts(1);await details(name).waitFor();
   assert.deepEqual(await itemResults.locator('button[data-item-id]').evaluateAll(es=>es.map(e=>e.dataset.itemId)),[id]);
   assert.equal(await hidden.isVisible(),false);assert.equal(await compare.isVisible(),false);
  }
  await search.fill('Blackfire Crossbow');await counts(1);await details('Blackfire Crossbow').waitFor();
  assert.deepEqual(await itemResults.locator('button[data-item-id]').evaluateAll(es=>es.map(e=>e.dataset.itemId)),['base:blackfire-crossbow:regular']);
  assert.equal(await compare.isVisible(),false);assert.equal(await hidden.isVisible(),false);
  await search.fill('');await p.waitForFunction(total=>document.querySelector('[data-item-status]').textContent===total+' matching items.'||document.querySelector('[data-item-status]').textContent==='Showing 1–25 of '+total+' matching items.',CURRENT);
  assert.equal(await compare.isVisible(),false);assert.equal(await hidden.isVisible(),false);assert.equal(comparisonDetailRequests,detailsBefore,'comparison never requests item details');
 }
 if(width===390||width===1920){
  const rendered=itemResults.locator('button[data-item-id]');
  const rowSlots=new Map(index.map(r=>[r.id,r.slot]));
  for(const [query,slot,total,typed] of [['Life Flask','Life Flask',10,9],['Rune','Rune',557,195],['Ring','Ring',104,65],['Dagger','Dagger',30,29],['Charm','Charm',26,25]]){
   await search.fill(query);await counts(total);
   const ids=await rendered.evaluateAll(es=>es.map(e=>e.dataset.itemId));
   assert.equal(ids.length,Math.min(total,25),query);
   assert.equal(ids.slice(0,Math.min(typed,25)).every(id=>rowSlots.get(id)===slot),true,query+' exact item type before related results');
   if(query==='Life Flask')assert.equal(ids.at(-1),'base:heavy-belt-life-flask-recovery-to-runic-ward:runemastered');
   await activeLookup();
  }
  await p.getByRole('button',{name:'Next results',exact:true}).press('Enter');
  await p.waitForURL(/#items=2$/);
  const related=details('Charmed Shoes');
  await related.waitFor();assert.deepEqual(await rendered.evaluateAll(es=>es.map(e=>e.dataset.itemId)),['base:charmed-shoes:regular']);
  await status.getByText('Showing 26–26 of 26 matching items.',{exact:true}).waitFor();
  await related.press('Enter');await panel('Charmed Shoes').waitFor();
  await p.goBack({waitUntil:'commit'});await p.waitForURL(/#items=2$/);await related.waitFor();
  await p.waitForFunction(()=>document.activeElement?.dataset.itemId==='base:charmed-shoes:regular');
  assert.equal(await search.inputValue(),'Charm');assert.equal(await scope.inputValue(),'current');
  assert.equal(await related.getAttribute('aria-expanded'),'false');
  assert.deepEqual(await rendered.evaluateAll(es=>es.map(e=>e.dataset.itemId)),['base:charmed-shoes:regular']);
  await scope.selectOption('historic');await search.fill('Ring');await counts(3);
  assert.equal((await rendered.evaluateAll(es=>es.map(e=>e.dataset.itemId))).every(id=>rowSlots.get(id)==='Ring'),true);
  await scope.selectOption('all');await counts(107);
  assert.equal((await rendered.evaluateAll(es=>es.map(e=>e.dataset.itemId))).every(id=>rowSlots.get(id)==='Ring'),true);
  await scope.selectOption('current');
 }
 // A spelling recovery is a separate explicit query action, not a match
 // or automatic substitution. It uses the existing same-entry edit route.
 const spelling=itemResults.locator('button[data-item-spelling-choice]');
 await search.fill('Golderim');
 await itemResults.getByRole('button',{name:'Search Goldrim instead',exact:true}).waitFor();
 assert.equal(await spelling.count(),1);assert.equal(await search.inputValue(),'Golderim');
 assert.equal(await status.innerText(),'No match in the item catalogue.');
 assert.equal(await itemResults.locator('button[data-item-id]').count(),0);await activeLookup(false);
 const spellEntry=await p.evaluate(()=>[location.hash,history.length]);
 await spelling.scrollIntoViewIfNeeded();
 assert.ok(await spelling.evaluate(el=>el.getBoundingClientRect().height>=44),'spelling recovery native hit target');
 if(width===320||width===1920)await spelling.press('Enter');else await spelling.click();
 await counts(2);await details('Goldrim').waitFor();
 if(width===320||width===1920)await p.waitForFunction(()=>{
  const el=document.querySelector('#search-global');if(document.activeElement!==el)return false;
  const r=el.getBoundingClientRect(),edge=Math.max(0,...[...document.querySelectorAll('.mobile-bar,.top-chrome')]
   .filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));
  return r.width>0&&r.height>0&&r.top>=edge&&r.bottom<=(window.visualViewport?.height||innerHeight)&&
   el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
 });
 assert.equal(await search.inputValue(),'Goldrim');assert.equal(await scope.inputValue(),'current');
 assert.deepEqual(await p.evaluate(()=>[location.hash,history.length]),spellEntry);
 assert.equal(await spelling.count(),0);
 assert.deepEqual(await itemResults.locator('button[data-item-id]').evaluateAll(es=>es.map(e=>e.dataset.itemId)),['unique:goldrim:regular','unique:goldrim:runemastered']);
 await details('Goldrim').press('Enter');await p.waitForURL(/#item=/);await panel('Goldrim').waitFor();
 await p.goBack({waitUntil:'commit'});await p.waitForURL(/#items$/);await counts(2);await details('Goldrim').waitFor();
 assert.equal(await search.inputValue(),'Goldrim');assert.equal(await scope.inputValue(),'current');assert.equal(await spelling.count(),0);
 await p.waitForFunction(()=>document.activeElement?.dataset.itemId==='unique:goldrim:regular');
 await p.goForward({waitUntil:'commit'});await p.waitForURL(/#item=/);await panel('Goldrim').waitFor();
 assert.equal(await search.inputValue(),'Goldrim');assert.equal(await scope.inputValue(),'current');
 await p.goBack({waitUntil:'commit'});await p.waitForURL(/#items$/);await counts(2);await details('Goldrim').waitFor();
 await search.fill('Golderim');await spelling.waitFor();
 await scope.selectOption('historic');await spelling.waitFor({state:'detached'});
 assert.equal(await search.inputValue(),'Golderim');assert.equal(await scope.inputValue(),'historic');
 await scope.selectOption('all');await status.getByText('No match in the item catalogue.',{exact:true}).waitFor();
 assert.equal(await spelling.count(),0);assert.equal(await scope.inputValue(),'all');
 await scope.selectOption('current');await spelling.waitFor();
 for(const q of ['riged buckler','zzzz-no-match','Runemastered Golderim','Golderim 1.0.1','gld']){
  await search.fill(q);await spelling.waitFor({state:'detached'});await status.getByText('No match in the item catalogue.',{exact:true}).waitFor();
  await p.waitForFunction(q=>lookupSearchState().itemCatalogueQuery===q&&lookupSearchState().itemCatalogueVersion==='current',q);
  assert.equal(await spelling.count(),0,q);assert.equal(await search.inputValue(),q);
 }
 await search.fill('');await counts(CURRENT);
 assert.equal(await spelling.count(),0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 const lesser=details("Lesser Jeweller's Orb");
 await search.fill("Lesser Jeweller's Orb");await lesser.waitFor();
 assert.equal(await lesser.getAttribute('data-item-id'),'currency:lesser-jeweller-s-orb:regular');
 assert.equal(await status.innerText(),'Showing 1–1 of 1 matching item.');
 assert.equal(await itemResults.locator('button[data-item-id]').count(),1);
 await activeLookup();
 await scope.selectOption('historic');
 await status.getByText('No match in the item catalogue.',{exact:true}).waitFor();
 assert.equal(await lesser.count(),0);await activeLookup(false);
 await scope.selectOption('all');await lesser.waitFor();
 assert.equal(await status.innerText(),'Showing 1–1 of 1 matching item.');await activeLookup();
 await scope.selectOption('current');await search.fill('');
 await counts(CURRENT);
 assert.equal(await itemToggle.isVisible(),true,'blank browse keeps its existing disclosure');
 await p.getByRole('button',{name:'Hide items',exact:true}).press('Enter');
 assert.equal(await p.getByRole('button',{name:'Show items',exact:true}).getAttribute('aria-expanded'),'false');
 assert.equal(await itemResults.isVisible(),false);
 if(width===390||width===1920){
  for(const [grant,name,id,level,source] of [['Heart of Ice','Clasped Sceptre','base:clasped-sceptre:regular',9,'https://vaal.tools/items/sceptre_clasped_sceptre/'],['Transience','Chronal Sceptre','base:chronal-sceptre:regular',13,'https://vaal.tools/items/sceptre_chronal_sceptre/']]){
   await search.fill(grant);
   await details(name).waitFor();
   assert.equal(await details(name).getAttribute('data-item-id'),id);
   assert.equal(await details(name).innerText(),'Details');
   assert.equal(await details(name).getAttribute('aria-label'),'Details for '+name);
   await details(name).press('Enter');
   await exactCasterGrant(panel(name).locator('[data-reviewed-properties]'),grant,level,source);
   await scope.selectOption('historic');
   await details(name).waitFor({state:'detached'});
   await scope.selectOption('current');
   await details(name).waitFor();
  }
 }
 if(width===390){
  // One regular Shrine family, three alternate grants. Impurity belongs to a Unique.
  for(const grant of ['Purity of Fire','Purity of Ice','Purity of Lightning']){
   await search.fill(grant);
   await details('Shrine Sceptre').waitFor();
   assert.equal(await details('Shrine Sceptre').getAttribute('data-item-id'),'base:shrine-sceptre:regular');
  }
  await details('Shrine Sceptre').press('Enter');
  const shrine=panel('Shrine Sceptre').locator('[data-reviewed-properties] dl');
  await shrine.waitFor();
  assert.equal(await panel('Shrine Sceptre').getByText('Not verified for 1.0',{exact:true}).count(),0);
  assert.equal(await p.getByText(/Item stats alone don’t tell you where an item drops or whether your old copy changes\./).count(),1);
  assert.deepEqual(await propertyLabels(shrine),[
   'Granted skill','Purity of Fire, Purity of Ice or Purity of Lightning (one per variant)',
   'Strength required','17','Intelligence required','38','Base Spirit','100']);
  const shrineGrant=shrine.locator('[data-shrine-ordinary-grant-level]');
  assert.equal(await shrineGrant.count(),1);
  assert.equal(await shrineGrant.evaluate(n=>n.firstChild.textContent),'Base skill level: 7 on each variant · 1.0.1 game files: ');
  assert.deepEqual(await shrineGrant.locator('a').evaluateAll(as=>as.map(a=>[a.innerText,a.href])),
   ['Fire','Ice','Lightning'].map((s,i)=>['Purity of '+s+' ↗','https://vaal.tools/items/sceptre_shrine_sceptre_'+(2250+i)+'/']));
  // The earlier 1.0.0c witness is retained in source, not offered as a current link.
  for(const oldId of [2247,2248,2249])assert.equal(await shrineGrant.locator('a[href="https://vaal.tools/items/sceptre_shrine_sceptre_'+oldId+'/"]').count(),0);
  assert.equal(await shrineGrant.locator('a[href*="sceptre_shrine_sceptre_2260"]').count(),0);
  assert.doesNotMatch(await shrineGrant.innerText(),/Impurity|Required level/i);
  await search.fill('Impurity');
  await details('Shrine Sceptre').waitFor({state:'detached'});
  await search.fill('Rattling Sceptre');await details('Rattling Sceptre').press('Enter');
  const rattling=panel('Rattling Sceptre').locator('[data-reviewed-properties] dl');
  await rattling.waitFor();
  assert.equal(await panel('Rattling Sceptre').getByText('Not verified for 1.0',{exact:true}).count(),0);
  assert.deepEqual(await propertyLabels(rattling),['Granted skill','Skeletal Warrior','Base Spirit','100']);
  await exactCasterGrant(rattling,'Skeletal Warrior',1,'https://vaal.tools/items/sceptre_rattling_sceptre/');
 }
 await search.fill('Rending Staff');await details('Rending Staff').press('Enter');
 assert.equal(await subtitle('Rending Staff').innerText(),'Staff · 1.0 · Patch notes');
 await activeLookup();
 const staff=panel('Rending Staff');
 await staff.getByText('Granted skill',{exact:true}).waitFor();
 await exactCasterGrant(staff,'Soul Rend',9,'https://vaal.tools/items/staff_rending_staff/');
 assert.equal(await staff.getByRole('link',{name:'Read official source ↗'}).first().getAttribute('href'),'https://pathofexile2.com/community/post/683#:~:text=New%20Skill%3A%20Soul%20Rend');
 assert.doesNotMatch(await staff.textContent(),/Not verified for 1.0/);
 assert.equal(await staff.locator('dt').filter({hasText:/^(Armour|Evasion|Energy Shield|Runic Ward)$/}).count(),0);
 assert.match(await staff.innerText(),/Staff/);
 assert.ok(await staff.locator('a[href*="news/1420"][href*="Rending%20Staff"]').count(),'missing exact GGG Rending Staff source');
 // These partial weapon profiles must resolve exact base variants and only cite known figures.
 for (const [name, facts] of [
  ['Blackfire Crossbow', [/1\.5/, /6–36/, /20% more Ignite Duration/]],
  ['Gothic Quarterstaff', [/1\.3/, /13%/]],
  ['Runeforged Forge Maul', [/1\.1/]],
 ]) {
  await search.fill(name);await details(name).press('Enter');
  assert.match(await subtitle(name).innerText(),/1\.0 · Patch notes$/);
  for (const fact of facts) await panel(name).getByText(fact).first().waitFor();
  await panel(name).getByRole('link',{name:'Read official source ↗'}).first().waitFor();
  assert.doesNotMatch(await panel(name).textContent(),/Not verified for 1.0/);
 }
 for(const [name,expected,notExpected] of [
 ['Original Sin',/Chaos Resistance of Enemies in your Presence is 0/,/No 1.0 properties verified/],
 ['Sunsplinter',/Fire, Cold and Lightning Skills receive \+2\/\+1\/\+1 levels at random/,/to Minion Skills/],
 ['Stout Crossbow',/No longer obtainable/,/1\.45/],
 ['Blackfire Crossbow',/20% more Ignite Duration/,/increased Ignite Magnitude/]
 ]){
  await search.fill(name);await details(name).press('Enter');await panel(name).getByText(expected).first().waitFor();
  assert.doesNotMatch(await panel(name).innerText(),notExpected);
  if(name!=='Sunsplinter') assert.equal(await panel(name).getByRole('link',{name:'Read official source ↗'}).first().getAttribute('href').then(u=>new URL(u).host),'pathofexile2.com');
  else {
   const notes=panel(name).locator('[data-item-official-changes]');
   assert.equal(await notes.getByRole('link',{name:'Read official source ↗'}).getAttribute('href'),'https://pathofexile2.com/community/post/683#:~:text=Sunsplinter');
  }
 }
 for(const [name,facts] of [
 ['Crescent Quarterstaff',[/Freeze can be consumed one additional time/]],
 ['Tribal Bow',[/Poison target limit/,/1\.15/]],
 ['Cultist Bow',[/6\.5%/]],
 ['Bleak Crossbow',[/15–25% increased Cooldown Recovery Rate/,/removed/i]],
 ['Varnished Crossbow',[/Loads an additional bolt/,/0\.6 s/]],
 ['Trarthan Cannon',[/Additional implicit: 25–35% increased Cooldown Recovery Rate/]],
 ['Forked Spear',[/Final Strikes can be performed twice/,/Existing copies do not gain this new implicit/]],
 ['Pronged Spear',[/Final Strikes can be performed twice/,/Existing copies do not gain this new implicit/]],
 ['Helix Spear',[/Physical Damage with Hits is Lucky/,/1\.45/]],
 ['Flexed Crossbow',[/^67 /]],
 ]){
  await search.fill(name);await details(name).press('Enter');
  for(const fact of facts) await panel(name).getByText(fact).first().waitFor();
 }
 for(const [name,level] of [['Hardwood Targe',null],['Stratified Targe',45]]){
  await search.fill(name);await details(name).press('Enter');
  await panel(name).getByText('Granted skill',{exact:true}).waitFor();
  await panel(name).getByText(/^Parry /).waitFor();
  await panel(name).getByRole('link',{name:'Read official source ↗'}).filter({hasNotText:'missing'}).first().waitFor();
  if(level!==null) await panel(name).getByText(/^45 /).waitFor();
 }
 for(const [prior,name] of [['Fire','Heart'],['Cold','Eye'],['Lightning','Mind']]){
  await search.fill('Guiding Palm ('+prior+')');
  await details('Guiding Palm of the '+name).waitFor();
  assert.equal(await p.getByRole('button',{name:/^Details for Guiding Palm of the /}).count(),1);
 }
 await search.fill('Dead Ringer');await details('Graveturn Bell').press('Enter');
 await panel('Graveturn Bell').getByText('GGG’s 1.0 notes: name only.',{exact:false}).waitFor();
 assert.doesNotMatch(await panel('Graveturn Bell').textContent(),/Not verified for 1.0/);
 assert.equal(await panel('Graveturn Bell').getByText('Announcement',{exact:true}).locator('+ dd').innerText(),'GGG’s 1.0 notes: name only. Read official source ↗');
 assert.equal(await panel('Graveturn Bell').locator('[data-current-weapon-tooltip],[data-item-current-named101],[data-unique-use],[data-unique-roll-source],[data-item-acquisition]').count(),0);
 assert.match(await panel('Graveturn Bell').getByRole('link',{name:'Read official source ↗'}).getAttribute('href'),/^https:\/\/pathofexile2.com\/community\/post\/683/);
 // The former 0.5.5 name is an alias for a documented current rework.
 await search.fill('Infernoclasp');await details('Molten Tenet').press('Enter');
 assert.match(await subtitle('Molten Tenet').innerText(),/1\.0 · Patch notes$/);
 await panel('Molten Tenet').getByText(/Existing Infernoclasp copies do not receive the rework/).waitFor();
 // Current classification is from the named GGG 1.0 change, not archive numbers.
 await search.fill('Headhunter');await details('Headhunter').press('Enter');
 assert.match(await subtitle('Headhunter').innerText(),/1\.0 · Patch notes$/);
 await panel('Headhunter').getByRole('heading',{name:'Current stats',exact:true}).waitFor();
 await panel('Headhunter').locator('[data-current-unique-patch] > summary').press('Enter');
 await panel('Headhunter').getByText('Older stats named in the 1.0 patch notes',{exact:true}).waitFor();
 await scope.selectOption('historic');await status.getByText('No match in the item catalogue.').waitFor();
 await scope.selectOption('current');
 for(const [name,id,link] of [
  ['Grip of Kulemak','unique:grip-of-kulemak:regular','https://poe2db.tw/us/Grip_of_Kulemak#:~:text=Drops%20from%20Vessel%20of%20Kulemak'],
  ['Undying Hate','unique:undying-hate:regular','https://poe2db.tw/us/Vessel_of_Kulemak#:~:text=Undying%20Hate']
 ]){
  await search.fill(name);
  assert.equal(await details(name).getAttribute('data-item-id'),id);
  await details(name).press('Enter');
  const item=panel(name);
  const source=item.locator('[data-item-acquisition]');
  await source.getByText(/Can drop from Vessel of Kulemak/).waitFor();
  assert.equal(await source.getByRole('link').getAttribute('href'),link);
  assert.equal(await item.locator('[data-current-unique-profile]').count(),0);
  const selected=item.locator('[data-unique-roll-source]');
  if(id==='unique:grip-of-kulemak:regular'){
   assert.equal(await selected.getAttribute('data-unique-roll-source'),'https://poe2db.tw/us/Grip_of_Kulemak');
   assert.deepEqual(await selected.locator('li').allTextContents(),[
    'Abyssal Wasting (built-in): Inflict Abyssal Wasting on Hit',
    'Presence Area of Effect: 20–30% reduced','Light Radius: 20–30% reduced'
   ]);
   const copyEffects=item.getByRole('heading',{name:'Base effect and copy differences',exact:true}).locator('..');
   await copyEffects.getByText(/Reduces the target’s Life Regeneration Rate by 50% for 6 seconds/).waitFor();
   await copyEffects.getByText(/0–4, depending on the copy/).waitFor();
   assert.doesNotMatch(await item.innerText(),/Required level/);
  }else{
   assert.equal(await selected.count(),0);
   await item.getByText('Passive conversion radius (Historic Jewel)',{exact:true}).waitFor();
   const tribute=item.locator('[data-current-accessory-base]').getByText('Souls in tribute (displayed range)',{exact:true}).locator('+ dd');
   assert.equal(await tribute.count(),1,id+' exact named tribute row');
   assert.equal(await tribute.evaluate(el=>el.firstChild.textContent),'79–30,977 souls for the lineage shown on the jewel.');
   assert.equal(await tribute.getByRole('link',{name:'Game data ↗'}).getAttribute('href'),'https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/mods.json#L452670-L452719');
   assert.doesNotMatch(await item.innerText(),/79\s*[–-]\s*30977|100\s*[–-]\s*8[,.]?000|Required level/);
  }
  await scope.selectOption('historic');
  await status.getByText('No match in the item catalogue.').waitFor();
  assert.equal(await details(name).count(),0);
  await scope.selectOption('current');
  assert.equal(await details(name).getAttribute('data-item-id'),id);
 }
 await search.fill('Font of Power');await details('Font of Power').press('Enter');
 assert.equal(await scope.inputValue(),'current');
 assert.match(await subtitle('Font of Power').innerText(),/1\.0 · Item reference$/);
 await panel('Font of Power').locator('[data-current-item-reference]').getByRole('link',{name:'Malice ↗'}).waitFor();
 await panel('Font of Power').getByText(/^0\.5\.5 reference\.$/).waitFor();
 assert.match(await panel('Font of Power').getByRole('link',{name:'Historical item record ↗',exact:true}).getAttribute('href'),/exiledb\.com\/uniques\/font-of-power/);
 assert.match(await panel('Font of Power').getByRole('link',{name:'Second 0.5.5 item record ↗',exact:true}).getAttribute('href'),/pathofmuffins\.com\/uniques\/font-of-power/);
 assert.doesNotMatch(await panel('Font of Power').innerText(),/Read official source/);
 await search.fill(''); await scope.selectOption('historic');await counts(HISTORICAL);
 await search.fill('Font of Power');await status.getByText('No match in the item catalogue.').waitFor();
 await search.fill('Infernoclasp'); await status.getByText('No match in the item catalogue.').waitFor();
 assert.equal(await details('Molten Tenet').count(),0);
 await search.fill(''); await scope.selectOption('all');await counts(TOTAL);
 await search.fill('Jaw Trap');await details('Jaw Trap').press('Enter');
 const trap=panel('Jaw Trap');
 await trap.getByText('39–73',{exact:true}).waitFor();
 await trap.getByText('Physical Damage is Pinning',{exact:true}).waitFor();
 assert.doesNotMatch(await trap.innerText(),/Not verified for 1.0|Gameplay stats aren’t listed here/);
 assert.match(await trap.getByRole('link',{name:'Read GGG filter notice ↗'}).getAttribute('href'),/^https:\/\/pathofexile2\.com\/news\/1420/);
 if(width===390){
  await search.fill('Loaded Belt');await details('Loaded Belt').press('Enter');
  const belt=panel('Loaded Belt');
  await belt.getByText('2 × 1 cells',{exact:true}).waitFor();
  await belt.getByText(/100–150% increased number of bolts/).waitFor();
  const plain=belt.locator('[data-item-plain-base-availability]');
  await plain.waitFor();
  assert.equal(await plain.innerText(),"Vaal Tools lists this base only as Belmund's Bandolier, not as a regular drop. Vaal 1.0.1 item data ↗");
  assert.equal(await plain.getByRole('link',{name:'Vaal 1.0.1 item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/items/classes/belt/');
  assert.doesNotMatch(await belt.innerText(),/Not verified for 1.0|Gameplay stats aren’t listed here/);
  await search.fill('Clasped Sceptre');await details('Clasped Sceptre').press('Enter');
  const clasped=panel('Clasped Sceptre');
  await exactCasterGrant(clasped,'Heart of Ice',9,'https://vaal.tools/items/sceptre_clasped_sceptre/');
  assert.doesNotMatch(await clasped.innerText(),/Not verified for 1.0|Gameplay stats aren’t listed here/);
 }
 for(const [name,id,label,value] of [
  ['Featherweight Boots','base:featherweight-boots:regular','Some stats','2 × 2 cells'],
  ['Crimson Copper','currency:crimson-copper:regular','Inventory size only','1 cell'],
  ['Abyssal Cuirass','base:abyssal-cuirass:regular','Some stats','570'],
  ['Amber Amulet','base:amber-amulet:regular','Some stats','+10–15 Strength.']
 ]){
  if(name==='Crimson Copper')await scope.selectOption('historic');
  await search.fill(name);await details(name).press('Enter');
  assert.equal(await details(name).getAttribute('data-item-id'),id);
  assert.ok((await subtitle(name).innerText()).endsWith(name==='Crimson Copper'?' · Older version':' · 1.0 · '+label));
  const item=panel(name);
  await item.getByText(value,{exact:true}).first().waitFor();
  assert.equal(await item.getByText('Gameplay stats aren’t listed here.',{exact:true}).count(),Number(label==='Inventory size only'));
  if(name==='Featherweight Boots'){
   const proof=item.locator('[data-base-reference]');
   assert.equal(await proof.innerText(),'Requires level 1 · PoE2Way ↗');
   assert.equal(await proof.getByRole('link').getAttribute('href'),'https://www.poe2way.com/db/item/featherweight-boots/en');
   assert.doesNotMatch(await item.innerText(),/40% increased Movement Speed|drops from/i);
  }
  if(label==='Inventory size only'||name==='Featherweight Boots'){
   assert.deepEqual(await item.locator('[data-reviewed-properties] dl').locator('dt,dd').allTextContents(),['Inventory size',value]);
   assert.equal(await item.getByText('Not verified for 1.0',{exact:true}).count(),0);
  }
  if(name==='Crimson Copper')await scope.selectOption('all');
 }
 await search.fill('Sword Spear');await details('Bladed Spear').waitFor();
 await search.fill('Marching Mace');await details('Marching Mace').press('Enter');
 assert.equal(await details('Marching Mace').locator('..').getByText('Listed as removed',{exact:true}).count(),1);
 await panel('Marching Mace').getByText(/removed/i).first().waitFor();
 await search.fill('Splinter of Loratta');await details('The Splinter of Lorrata').waitFor();
 await search.fill('Splinter of Lorrata');await details('The Splinter of Lorrata').waitFor();
 await search.fill('Vow of Naoma');await details('Vow of Noama').waitFor();
 await search.fill('Runemastered Vow of Naoma');await details('Runemastered Vow of Noama').waitFor();
 await search.fill('The Road Warrior');await details('The Road Warrior').press('Enter');
 const road=panel('The Road Warrior').locator('[data-historical-withdrawal]');
 assert.match(await road.innerText(),/GGG stopped new acquisition in 0[.]5[.]0[.] This older record does not establish 1[.]0 availability[.]/);
 assert.equal(await road.getByRole('link',{name:'GGG 0.5.0 notes ↗'}).getAttribute('href'),
  'https://www.pathofexile.com/forum/view-thread/3932540#:~:text=The%20Road%20Warrior%20Unique%20Body%20Armour%20can%20no%20longer%20be%20obtained');
 assert.equal(await panel('The Road Warrior').locator('[data-current-weapon-tooltip]').count(),0);
 for(const [id,name,label,match] of [
  ['base:studded-greatclub:runemastered','Runemastered Studded Greatclub','Attacks per second',/^1[.]15 /],
  ['unique:the-mutable-star:regular','The Mutable Star','Documented change',/^1[.]0[.]0b Hotfix: The Mutable Star no longer gives too much effective Armour/]
 ]){
  await p.goto(base+'#item='+encodeURIComponent(id));
  const body=panel(name).locator('.entry-detail-inner > [aria-live="polite"]');
  await body.getByText(label,{exact:true}).first().waitFor();
  assert.equal(await body.locator('dt').first().innerText(),label);
  const first=body.locator('dd').first();
  assert.match(await first.innerText(),match);
  assert.doesNotMatch(await body.textContent(),/Not verified for 1[.]0/);
  assert.equal(await body.locator('dt').filter({hasText:/^(Armour|Energy Shield|Runic Ward|Evasion)$/}).count(),0);
  if(id.startsWith('base:')){
   assert.deepEqual(await body.locator('[data-item-base-observation] dd').allTextContents(),['5%','97']);
   assert.equal(await body.locator('[data-item-historical-ranges]').getAttribute('open'),null);
  }else{
   assert.equal(await first.getByRole('link').getAttribute('href'),'https://pathofexile2.com/community/post/8957');
   assert.match(await body.innerText(),/0[.]5[.]5/);
  }
 }
 // Official 1.0.1 item-note overlay: keep older stats and exact identity boundaries.
 await p.goto(base+'#items');
 await search.fill('Ruby Ring');
 const rubyButton=details('Ruby Ring');await rubyButton.waitFor();
 assert.equal(await rubyButton.locator('..').locator('[data-item-patch101-cue]').count(),1);
 assert.equal(await rubyButton.getAttribute('aria-expanded'),'false');
 await rubyButton.press('Enter');
 const ruby=panel('Ruby Ring'),rubyPatch=ruby.locator('[data-item-patch101]');
 await rubyPatch.waitFor();
 assert.equal(await rubyPatch.getByRole('heading',{name:'1.0.1 patch notes',exact:true}).count(),1);
 const patchDisclosure=rubyPatch.locator('details');
 assert.equal(await patchDisclosure.getAttribute('open'),null);
 await patchDisclosure.getByText('Patch details',{exact:true}).press('Enter');
 assert.notEqual(await patchDisclosure.getAttribute('open'),null);
 assert.match(await rubyPatch.innerText(),/8–12%, 13–17%, 18–22%, 23–28% to 12–14%, 15–18%, 19–23%, 24–28%/);
 assert.match(await rubyPatch.innerText(),/Existing items can be updated with a Divine Orb/);
 assert.match(await rubyPatch.innerText(),/not this base’s built-in effects/);
 assert.equal(await rubyPatch.getByRole('link',{name:'GGG’s note for The Searing Modifier on Rings',exact:true}).getAttribute('href'),
  'https://pathofexile2.com/community/post/24252#:~:text=The%20Searing%20Modifier%20on%20Rings');
 assert.equal(await rubyPatch.getByRole('link',{name:'Full 1.0.1 History ↗',exact:true}).getAttribute('href'),'#history-patch-101-24252');
 assert.match(await ruby.locator('.entry-detail-inner [aria-live="polite"]').innerText(),/Fire Resistance/);
 if(width===390||width===1920){
  const cases=[
   ['base:amber-amulet:regular','Amber Amulet',/42–48%/,/\+10–15 Strength/],
   ['base:clasped-sceptre:regular','Clasped Sceptre',/two Puppet Master modifiers/i,/Heart of Ice/],
   ['base:colosseum-plate:regular','Colosseum Plate',/roughly 8% lower/,/Requires level 54/i],
   ['currency:bloodvial-of-eldra:regular','Bloodvial of Eldra',/Shield, Focus and Buckler/,/20/]
  ];
  for(const [id,name,patchText,oldText] of cases){
   await p.goto(base+'#item='+encodeURIComponent(id));
   const pane=panel(name),overlay=pane.locator('[data-item-patch101]');
   await overlay.waitFor();
   await overlay.getByText('Patch details',{exact:true}).press('Enter');
   assert.match(await overlay.innerText(),patchText,id);
   assert.match(await pane.innerText(),oldText,id);
   if(id==='base:clasped-sceptre:regular'){
    assert.equal(await overlay.getByText('Crafting mods only, not built-in skills or Spirit.',{exact:true}).count(),1);
    assert.equal(await overlay.getByRole('link',{name:'GGG’s note for Enabled two Puppet Master mods',exact:true}).getAttribute('href'),'https://pathofexile2.com/community/post/24252#:~:text=Enabled%20two%20Puppet%20Master%20mods');
    assert.match(await overlay.innerText(),/Two new Puppet Master modifiers can roll on Sceptres[.] Roll values aren’t listed[.]/);
   }
   if(id==='base:colosseum-plate:regular'){
    assert.equal(await overlay.getByText('Older stats below. Check the requirement on your item.',{exact:true}).count(),1);
    assert.match(await overlay.innerText(),/About 8% lower attribute requirements on level 54 body armour; exact new values weren’t listed[.]/);
    assert.equal(await overlay.getByRole('link',{name:'GGG’s note for Lowered the attribute requirements of level 54 Body Armours',exact:true}).getAttribute('href'),'https://pathofexile2.com/community/post/24252#:~:text=Lowered%20the%20attribute%20requirements%20of%20level%2054%20Body%20Armours');
   }
  }
  for(const [id,scope,anchor,text] of [
   ['base:lead-trap:regular','Earlier data (1.0.0.2): 4 seconds to rearm. This fix changes detonation, not initial arming or rearm time.','Traps that have rearmed now always explode immediately when triggered','Once triggered again, a rearmed trap explodes immediately. Izaro’s Prototype rearm is excluded.'],
   ['base:masterwork-trap:regular','This base adds one active trap, not an extra stored use. Other limit modifiers still apply.','The base limit for active traps is now 7','Default active trap limit rises from 5 to 7.']
  ]){
   await p.goto(base+'#item='+encodeURIComponent(id));
   const pane=p.locator('[id="item-panel-'+id+'"]'),overlay=pane.locator('[data-item-patch101]');
   await overlay.waitFor();
   assert.equal(await overlay.getByText(scope,{exact:true}).count(),1,id);
   await overlay.getByText('Patch details',{exact:true}).press('Enter');
   assert.ok((await overlay.locator('li').first().innerText()).startsWith(text),id);
   assert.equal(await overlay.getByRole('link',{name:'GGG’s note for '+anchor,exact:true}).getAttribute('href'),'https://pathofexile2.com/community/post/24252#:~:text='+encodeURIComponent(anchor),id);
   assert.equal(await overlay.getByRole('link',{name:'Full 1.0.1 History ↗',exact:true}).getAttribute('href'),'#history-patch-101-24252',id);
  }
  // Current raw base defence observations belong to the named Runemastered upgrade only.
  for(const [id,values,source] of [
   ['unique:irongrasp:regular','175 Armour · 159 Evasion · 130 Runic Ward','https://vaal.tools/uniques/irongrasp/'],
   ['unique:pragmatism:regular','232 Armour · 211 Evasion · 193 Runic Ward','https://vaal.tools/uniques/pragmatism/']
  ]){
   await p.goto(base+'#item='+encodeURIComponent(id));
   const pane=p.locator('[id="item-panel-'+id+'"]'),obs=pane.locator('[data-item-runemastered-base101]');
   await obs.waitFor();assert.equal(await obs.innerText(),'Runemastered base only: '+values+'. Before quality and modifiers. Vaal Tools · 1.0.1 base data ↗');
   assert.equal(await obs.getByRole('link').getAttribute('href'),source);
   assert.equal(await pane.locator('[data-item-patch101] [data-item-runemastered-base101]').count(),1);
  }
  for(const id of ['base:knight-armour:regular','base:maji-platemail:regular']){
   await p.goto(base+'#item='+encodeURIComponent(id));
   const pane=p.locator('[id="item-panel-'+id+'"]');
   await p.waitForFunction(id=>{const n=document.getElementById('item-panel-'+id)?.querySelector('[aria-live="polite"]');return !!n?.innerText.trim()&&!/Loading item details|Unable to load item details/.test(n.innerText)},id);
   assert.equal(await pane.locator('[data-item-runemastered-base101]').count(),0,id);
  }
  // New exact 1.0.1 residual scope. Static witness covers all eight Tablet identities.
  for(const [id,summary,prior] of [
   ['base:abyss-tablet:regular',/explicit-modifier effect now round up/,/Adds Abysses to a Map/],
   ['base:exquisite-vest:runeforged',/340 Evasion [(]was 187[)]/,/Runeforging no longer incorrectly adds Energy Shield/]
  ]){
   await p.goto(base+'#item='+encodeURIComponent(id));
   const pane=p.locator('[id="item-panel-'+id+'"]'),note=pane.locator('[data-item-patch101]');
   await note.waitFor();assert.match(await note.innerText(),summary,id);
   assert.match(await pane.innerText(),prior,id);
   if(id==='base:exquisite-vest:runeforged'){
    const native=pane.locator('[data-item-current-native101]');
    await native.waitFor();
    assert.match(await native.innerText(),/142 base Runic Ward before quality and modifiers/);
    assert.match(await native.innerText(),/Ignores movement penalties from armour/);
    assert.equal(await native.locator('a').getAttribute('href'),'https://vaal.tools/items/body_armour_runeforged_exquisite_vest/');
   }
   await note.getByText('Patch details',{exact:true}).press('Enter');
   assert.equal(await note.getByRole('link',{name:'Full 1.0.1 History ↗',exact:true}).getAttribute('href'),'#history-patch-101-24252');
   assert.ok(await note.locator('a[href^="https://pathofexile2.com/community/post/24252#:~:text="]').count(),id);
  }
  for(const [id,text] of [
   ['base:enriched-crimson-amulet:regular',/New amulet in 1[.]0[.]1/],
   ['base:enriched-bloodstone-amulet:regular',/New amulet in 1[.]0[.]1/],
   ['socketable:bat-idol:regular',/New Hunting Grounds reward/],
   ['crafting:essence-of-the-sanguar:regular',/New Sanguar-exclusive Essence/],
   ['crafting:bloodbound-essence:regular',/New Sanguar-exclusive Essence/]
  ]){
   await p.goto(base+'#item='+encodeURIComponent(id));
   const pane=p.locator('[id="item-panel-'+id+'"]');
   await pane.getByText(text).waitFor();
   assert.ok(await pane.locator('a[href^="https://pathofexile2.com/community/post/24252"]').count(),id);
   assert.equal(await pane.locator('[data-item-patch101]').count(),0,id);
   const native=pane.locator('[data-item-current-native101]');
   const evidence={
    'base:enriched-crimson-amulet:regular':[/Regenerates 1[.]5–3% of maximum Life every second/,'amulet_enriched_crimson_amulet'],
    'base:enriched-bloodstone-amulet:regular':[/5–7% increased maximum Life/,'amulet_enriched_bloodstone_amulet']
   }[id];
   if(evidence){
    await native.waitFor();assert.match(await native.innerText(),evidence[0],id);
    assert.equal(await native.locator('a').getAttribute('href'),'https://vaal.tools/items/'+evidence[1]+'/',id);
    assert.doesNotMatch(await native.innerText(),/Requires|Level 65/,id);
   }else assert.equal(await native.count(),0,id);
   const utility=pane.locator('[data-item-current-utility101]');
   const utilityExpected={
    'socketable:bat-idol:regular':['bat_idol','Bat_Idol',[/Requires level 50 · Limit 1/,/Boots: While moving, leave Blood Ground.*25% of your maximum Life per second as Physical Damage/,/Bonded · Boots: Regenerate 2% of maximum Life per second while Sprinting/,/Sceptre: Minions leech 8% of Physical Attack Damage as Life/,/Bonded · Sceptre: When your minions leech Life from Hits, you also leech 25% of that amount/]],
    'crafting:essence-of-the-sanguar:regular':['essence_of_the_sanguar','Essence_of_the_Sanguar',[/Rare Staff or Wand/,/Empowered Spells inflict Corrupted Blood on Hit equal to 20–30% of damage dealt/,/Maximum stack size: 10/]],
    'crafting:bloodbound-essence:regular':['bloodbound_essence','Bloodbound_Essence',[/Rare martial weapon/,/Critical Hits with this weapon inflict Corrupted Blood on Hit equal to 21–27% of damage dealt/,/Maximum stack size: 10/]]
   }[id];
   if(utilityExpected){
    await utility.waitFor();
    assert.equal(await utility.count(),1,id);
    const copy=await utility.innerText();
    for(const expected of utilityExpected[2])assert.match(copy,expected,id);
    assert.equal(await utility.getByRole('link',{name:'Vaal Tools · 1.0.1 item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/currency/'+utilityExpected[0]+'/',id);
    assert.equal(await utility.getByRole('link',{name:'PoE2DB · exact item ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/'+utilityExpected[1],id);
    assert.doesNotMatch(copy,id==='socketable:bat-idol:regular'?/Belt|Level 65|drop level/i:/Requires level|Drop level|Elemental Damage|Guaranteed roll/i,id);
   }else assert.equal(await utility.count(),0,id);
  }
  // Old essence and historical sibling Idol must not inherit the new exact item effects.
  for(const id of ['crafting:essence-of-the-breach:regular','crafting:celestial-alloy:regular','socketable:primate-idol:regular']){
   await p.goto(base+'#item='+encodeURIComponent(id));
   const pane=p.locator('[id="item-panel-'+id+'"]');
   await p.waitForFunction(id=>{const n=document.getElementById('item-panel-'+id)?.querySelector('[aria-live="polite"]');return !!n?.innerText.trim()&&!/Loading item details|Unable to load item details/.test(n.innerText)},id);
   assert.equal(await pane.locator('[data-item-current-utility101]').count(),0,id);
  }
  for(const [id,name] of [
   ['base:refined-breach-ring:regular','Refined Breach Ring'],
   ['base:exquisite-vest:regular','Exquisite Vest'],
   ['base:veridical-chain-cold-skill-levels:runemastered','Runemastered Veridical Chain (Cold Skill Levels)'],
  ]){
   await p.goto(base+'#item='+encodeURIComponent(id));
   const pane=p.locator('[id="item-panel-'+id+'"]');
   await pane.locator('[aria-live="polite"]').waitFor();
   await p.waitForFunction(id=>{const n=document.getElementById('item-panel-'+id)?.querySelector('[aria-live="polite"]');return !!n?.innerText.trim()&&!/Loading item details|Unable to load item details/.test(n.innerText)},id);
   assert.equal(await pane.locator('[data-item-patch101]').count(),0,id);
   assert.equal(await pane.locator('[data-item-current-native101]').count(),0,id);
   assert.equal(await p.locator('[data-item-id='+JSON.stringify(id)+']').locator('..').locator('[data-item-patch101-cue]').count(),0,name);
  }
 }
 if(width===390||width===1920){
  for(const [id,name,summary,detail] of [
   ['unique:gloomform:regular','Gloomform',/no cooldown[.] Tooltip corrected/,/Before Hotfix 3:.*incorrectly show one second/],
   ["unique:winter-s-bite:regular","Winter's Bite",/guaranteed Freeze once per enemy/,/not limited to the upgrade/],
   ["coin:prospero-s-coin:regular","Prospero's Coin",/68 changed new-coin rolls; Hulking Form updates older coins/,/updates existing coins automatically/],
   ['unique:gatecrasher:regular','Gatecrasher',/Drop enabled in 1[.]0[.]1/,/Exact drop location is unconfirmed/],
  ]){
   await p.goto(base+'#item='+encodeURIComponent(id));
   const pane=panel(name),patch=pane.locator('[data-item-patch101]');
   await patch.waitFor();assert.match(await patch.innerText(),summary,id);
   const disclosure=patch.locator('details');
   assert.equal(await disclosure.getAttribute('open'),null,id);
   await disclosure.locator('summary').press('Enter');
   assert.match(await patch.innerText(),detail,id);
   const officialLinks=await disclosure.getByRole('link').evaluateAll(as=>as.map(a=>a.getAttribute('href')));
   for(const url of officialLinks)
    assert.ok(url==='#history-patch-101-24252'||url.startsWith('https://pathofexile2.com/community/post/24252#:~:text='),id);
   const exactForgeLinks=id==='unique:winter-s-bite:regular'?[
     'https://vaal.tools/items/stackable_currency_verisium/',
     'https://vaal.tools/items/stackable_currency_olroth_s_crest_of_the_sun/',
     'https://vaal.tools/uniques/winter_s_bite/'
    ]:[];
   if(exactForgeLinks.length){
    const forge=patch.locator('[data-item-runeforged-weapon101]');
    assert.equal(await forge.count(),1,id);
    assert.deepEqual(await forge.getByRole('link').evaluateAll(as=>as.map(a=>a.getAttribute('href'))),exactForgeLinks,id);
   }
   const hotfix=patch.locator('[data-gloomform-hotfix101]');
   const hotfixLinks=id==='unique:gloomform:regular'?['https://pathofexile2.com/community/post/25208']:[];
   assert.equal(await hotfix.count(),hotfixLinks.length,id);
   if(hotfixLinks.length){
    assert.match(await hotfix.innerText(),/removed the misleading Shadow Illusion tooltip information.*works the same/);
    assert.equal(await hotfix.getByRole('link').getAttribute('href'),hotfixLinks[0]);
   }
   const grant=patch.locator('[data-named-granted-effect101]');
   const grantLinks=id==='unique:gloomform:regular'?[
    'https://vaal.tools/skills/shadow_illusion/',
    'https://poe2db.tw/us/Shadow_Illusion'
   ]:[];
   assert.equal(await grant.count(),grantLinks.length?1:0,id);
   if(grantLinks.length){
    assert.equal(await grant.getAttribute('data-named-granted-effect101'),'shadow_illusion',id);
    assert.deepEqual(await grant.getByRole('link').evaluateAll(as=>as.map(a=>a.getAttribute('href'))),grantLinks,id);
   }
   assert.deepEqual(await patch.getByRole('link').evaluateAll(as=>as.map(a=>a.getAttribute('href'))),[...hotfixLinks,...grantLinks,...exactForgeLinks,...officialLinks],id);
   if(id==='coin:prospero-s-coin:regular')assert.match(await pane.innerText(),/1[.]0[.]0c patch notes/);
  }
  for(const [id,c] of Object.entries({"unique:goldshaper:regular":{"name":"Goldshaper","requirements":{"level":36,"str":65},"base":"Construct Hammer","lines":["25% chance for Slam Skills to create Jagged Ground.","125–150% increased Physical Damage.","Attacks gain 10–20% of Damage as Extra Physical Damage.","Attacks gain 10–20% of Damage as Extra Fire Damage.","+300 Armour.","+30–40% Fire Resistance.","40–50% increased Stun Buildup.","Inflicts Molten Gold on Hit if you Heavy Stunned a target in the past 10 seconds.","Unaffected by Ignite."],"links":["https://poe2db.tw/us/Goldshaper","https://exilenexus.com/poe2/uniques/goldshaper"]},"unique:gatecrasher:regular":{"name":"Gatecrasher","requirements":{"level":10,"str":13,"dex":13},"base":"Sturdy Crossbow","lines":["Grants Kinetic Overload.","Adds 1 to 41–52 Physical Damage.","7–14% increased Reload speed.","Loads 1–3 additional bolts.","+25% Block chance.","Physical Damage from Hits also contributes to Shock Chance."],"links":["https://poe2db.tw/us/Gatecrasher","https://exilenexus.com/poe2/uniques/gatecrasher"]},"unique:zalatl-s-ire:regular":{"name":"Zalatl's Ire","requirements":{"level":61,"str":69,"int":49},"base":"Condemned Talisman","lines":["Grants Stormhunt.","10–20% increased effect of Mark Skills.","Adds 1–7 to 931–1117 Lightning Damage.","11–18% increased Attack Speed.","Lightning damage from Hits contributes to Electrocution Buildup.","Skills treat Electrocuted targets as though Frozen.","Can consume Electrocution from targets as though it was Freeze.","100% of Damage with Werewolf and Ice Fragment Skills converted to Lightning."],"links":["https://poe2db.tw/us/Zalatls_Ire","https://exilenexus.com/poe2/uniques/zalatls-ire"]},"unique:caged-mammoth:regular":{"name":"Caged Mammoth","requirements":{"level":54,"str":67},"base":"Titan Mitts","lines":["80–110% increased Armour.","Adds 10 to 15 Physical Damage to Attacks.","Slam Aftershocks have a 10–20% chance to create Jagged Ground.","20–30% increased Glory generation.","Melee Skills have 25–75% reduced Detonation Time.","10% Surpassing chance for Slam Skills you use yourself to cause an Aftershock."],"links":["https://poe2db.tw/us/Caged_Mammoth","https://exilenexus.com/poe2/uniques/caged-mammoth"],"transformed":["15–20% more Global Evasion Rating and Energy Shield.","Attacks gain 10–20% of Damage as Extra Physical Damage.","Gain 3–5 Rage on Melee Hit.","50% less Rage effect.","Gain 15–25 Glory on reaching maximum Rage.","Lose all Rage on reaching maximum Rage."]}})){
   await p.goto(base+'#item='+encodeURIComponent(id));
   const pane=panel(c.name),section=pane.locator('[data-item-current-named101]');
   await section.waitFor();assert.equal(await section.count(),1,id);
   assert.equal(await section.getByRole('heading',{name:'1.0.1 item stats · community data',exact:true}).count(),1,id);
   assert.deepEqual(await section.locator('[data-item-named101-regular] li').allTextContents(),c.lines,id);
   const req=['Level '+c.requirements.level,...['str','dex','int'].filter(k=>k in c.requirements).map(k=>c.requirements[k]+' '+({str:'Str',dex:'Dex',int:'Int'})[k])].join(' · ');
   assert.ok((await section.innerText()).includes(c.base+' · Reported requirements: '+req),id);
   const links=await section.getByRole('link').evaluateAll(xs=>xs.map(a=>a.href));
   for(const url of c.links)assert.equal(links.filter(u=>u===url).length,1,id);
   const transform=section.locator('[data-item-named101-transformed]');
   if(c.transformed){
    assert.deepEqual(await transform.locator('li').allTextContents(),c.transformed,id);
    assert.match(await transform.innerText(),/while equipped[\s\S]*replace the regular ones/);
    assert.match(await section.innerText(),/137 base Armour before quality and modifiers/);
    assert.doesNotMatch(await section.innerText(),/295|296|345/);
   }else assert.equal(await transform.count(),0,id);
   if(id==='unique:gatecrasher:regular'){
    assert.equal(await section.getByText('Loads 1–3 additional bolts.',{exact:true}).count(),1,id);
    assert.doesNotMatch(await section.innerText(),/Level (4|1–20) Kinetic Overload|Loads an additional bolt|Loads 1 additional bolt(?:s)?\.|exact roll unconfirmed/);
   }
   const storm=section.locator('[data-item-named101-stormhunt]');
   const stormLink=section.locator('[data-item-named101-regular]').getByRole('link',{name:'Stormhunt',exact:true});
   if(id==='unique:zalatl-s-ire:regular'){
    assert.doesNotMatch(await section.innerText(),/Level (14|1–20) Stormhunt/);
    assert.equal(await storm.count(),1,id);
    assert.equal(await stormLink.count(),1,id);
    assert.equal(await stormLink.getAttribute('href'),'https://poe2db.tw/us/Stormhunt');
    assert.equal(await stormLink.getAttribute('target'),'_blank');
    assert.equal(await stormLink.getAttribute('rel'),'noopener noreferrer');
    assert.equal(await storm.innerText(),"Channel and release with Perfect Timing to create a Stormshroud where you land. Miss the timing and Stormhunt goes on cooldown. Vaal Tools \u00b7 skill data \u2197");
    assert.equal(await storm.getByRole('link').getAttribute('href'),'https://vaal.tools/skills/stormhunt/');
   }else{assert.equal(await storm.count(),0,id);assert.equal(await stormLink.count(),0,id);}
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id);
  }
  for(const [id,name] of [['base:construct-hammer:regular','Construct Hammer'],['base:sturdy-crossbow:regular','Sturdy Crossbow'],['base:condemned-talisman:regular','Condemned Talisman'],['base:titan-mitts:regular','Titan Mitts']]){
   await p.goto(base+'#item='+encodeURIComponent(id));
   const pane=panel(name);
   await p.waitForFunction(id=>{const n=document.getElementById('item-panel-'+id)?.querySelector('[aria-live="polite"]');return !!n?.innerText.trim()&&!/Loading item details|Unable to load item details/.test(n.innerText)},id);
   assert.equal(await pane.locator('[data-item-current-named101]').count(),0,id);
    assert.equal(await pane.locator('[data-item-named101-stormhunt], a[href="https://poe2db.tw/us/Stormhunt"]').count(),0,id);
  }
  const legacyId='socketable:legacy-of-seske-s-spoon:regular';
  await p.goto(base+'#item='+encodeURIComponent(legacyId));
  const legacyPane=p.locator('[id="item-panel-'+legacyId+'"]');
  await p.waitForFunction(id=>{const n=document.getElementById('item-panel-'+id)?.querySelector('[aria-live="polite"]');return !!n?.innerText.trim()&&!/Loading item details|Unable to load item details/.test(n.innerText)},legacyId);
  assert.equal(await legacyPane.locator('[data-item-patch101]').count(),0);
 }
 await p.goto(base+'#item=unique%3Asylvan-s-effigy%3Aregular');
 const sylvan=panel("Sylvan's Effigy");
 await sylvan.locator('[data-current-item-reference]').getByRole('link',{name:'Azmerian Wolf ↗'}).waitFor();
 await sylvan.getByText(/^0\.5\.5 reference\.$/).waitFor();
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
 assert.ok(immutable>0);assert.equal(legacy,0,'pinned guide requested mutable index');
 console.log('PASS',engine,width,`current ${CURRENT}, historical ${HISTORICAL}, all ${TOTAL}, exact Rending Staff, version-scoped alias, Sceptre, held, exact provenance, direct link and overflow`);
 await p.close();
}
// Fresh pages in this same existing browser; no extra browser launch or shared history quota.
for(const width of [390,1920]){
 const macePage=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
 macePage.setDefaultTimeout(7000);
 try{
  await macePage.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await macePage.goto(base+'#items');
  const field=macePage.getByRole('combobox',{name:'Search item catalogue'}),scope=macePage.getByRole('combobox',{name:'Version'});
  const rows=macePage.locator('#item-catalogue-list button[data-item-id]'),status=macePage.locator('[data-item-status]');
  const note=macePage.locator('[data-crossbow-removed-hidden]'),compare=macePage.locator('[data-crossbow-reload-comparison]');
  const ids=()=>rows.evaluateAll(es=>es.map(e=>e.dataset.itemId));
  const stage=async(q,version,expect,page)=>{
   const first=(page-1)*25+1,last=Math.min(page*25,expect.length);
   await macePage.waitForFunction(({q,version,page,first,last,n})=>{
    const s=lookupSearchState(),t=document.querySelector('[data-item-status]')?.textContent;
    return s.itemCatalogueQuery===q&&s.itemCatalogueVersion===version&&s.itemCataloguePage===page&&
     t===(n?'Showing '+first+'–'+last+' of '+n+(n===1?' matching item.':' matching items.'):'No match in the item catalogue.');
   },{q,version,page,first,last,n:expect.length});
   assert.deepEqual(await ids(),expect.slice(first-1,last),q+' '+version+' page '+page);
  };
  for(const [q,versions] of Object.entries(maceExpected)){
   // Exact all ordered pages in each literal current query and an All counterpart for each broad family.
   for(const version of (q==='mace'||q==='one hand mace'?['historic','all','current']:['current'])){
    await scope.selectOption(version);await field.fill(q);
    const expect=versions[version];
    await stage(q,version,expect,1);
    assert.equal(await note.isVisible(),version==='current');
    if(version==='current')assert.equal(await note.innerText(),'Removed items hidden. Choose All items to see them.');
    assert.equal(await compare.isVisible(),false);
    for(let page=2;page<=Math.ceil(expect.length/25);page++){
     await macePage.getByRole('button',{name:'Next results',exact:true}).first().press('Enter');
     await stage(q,version,expect,page);
    }
    if(expect.length>25)assert.equal(await macePage.getByRole('button',{name:'Next results',exact:true}).first().isEnabled(),false);
    assert.equal(await field.inputValue(),q);assert.equal(await scope.inputValue(),version);
   }
  }
  for(const [name,id] of [['Bandit Mace','base:bandit-mace:regular'],['Structured Hammer','base:structured-hammer:regular'],['Marching Mace','base:marching-mace:regular']]){
   await field.fill(name);
   await macePage.waitForFunction(q=>lookupSearchState().itemCatalogueQuery===q&&lookupSearchState().itemCataloguePage===1,name);
   const item=macePage.locator('button[data-item-id='+JSON.stringify(id)+']');
   await item.waitFor();assert.equal(await note.isVisible(),false);
   if(name==='Marching Mace')await macePage.locator('button[data-item-id="base:marching-mace:runeforged"]').waitFor();
   if(name!=='Marching Mace')continue;
   const before=await macePage.evaluate(()=>[location.hash,history.length]);
   const pane=macePage.getByRole('region',{name:name+' item details',exact:true});
   await item.press('Enter');await macePage.waitForURL('**/#item='+encodeURIComponent(id));
   await pane.locator('a[href="https://pathofexile2.com/news/1420#:~:text='+encodeURIComponent(name)+'"]').waitFor({state:'attached'});
   const returned=async()=>{
    await macePage.goBack();await macePage.waitForFunction(id=>document.activeElement?.dataset.itemId===id,id);
    assert.deepEqual(await macePage.evaluate(()=>[location.hash,history.length]),[before[0],before[1]+1]);
    assert.equal(await field.inputValue(),name);assert.equal(await scope.inputValue(),'current');assert.equal(await item.getAttribute('aria-expanded'),'false');
    assert.ok(await item.evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}));
   };
   await returned();await macePage.goForward();await macePage.waitForURL('**/#item='+encodeURIComponent(id));await pane.waitFor();await returned();
  }
  await field.fill('one hand mace');await stage('one hand mace','current',maceExpected['one hand mace'].current,1);
  const direct='base:marching-mace:regular';
  await macePage.goto(base+'#item='+encodeURIComponent(direct));
  await macePage.locator('button[data-item-id='+JSON.stringify(direct)+']').waitFor();
  await macePage.getByRole('region',{name:'Marching Mace item details',exact:true}).waitFor();
  await macePage.goBack();await stage('one hand mace','current',maceExpected['one hand mace'].current,1);
  assert.ok(await note.isVisible());assert.equal(await compare.isVisible(),false);
  await macePage.goForward();await macePage.getByRole('region',{name:'Marching Mace item details',exact:true}).waitFor();
  assert.ok(await macePage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 }finally{await macePage.close();}
}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
