const assert=require('node:assert/strict'), {createHash}=require('node:crypto');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
const pairs=[
 ['Legacy of Horns of Bynden','Legacy of Horns of Brynden','socketable:legacy-of-horns-of-brynden:regular'],
 ['Armoured Cap','Plumed Cap','base:plumed-cap:regular'],
 ['Armoured Vest','Adorned Coat','base:adorned-coat:regular'],
 ['Wyrm Quarterstaff','Aeonic Quarterstaff','base:aeonic-quarterstaff:regular'],
 ['Plated Raiment',"Scholar's Raiment",'base:scholar-s-raiment:regular'],
];
const oldArt='https://cdn.poe2db.tw/image/Art/2DItems/Weapons/TwoHandWeapons/WarStaves/Warstaff01.webp';
const currentArt=oldArt.replace('Warstaff01','Warstaff13');
const warstaffFixture='<svg xmlns="http://www.w3.org/2000/svg" width="12" height="42"><rect width="12" height="42" fill="green"/></svg>';
const wyrmPatch='#p100-gear-weapon-wyrm-quarterstaff';
const wyrmLevelSource='https://pathofexile2.com/community/post/683/comment/1831#:~:text=The%20following%20base%20types%20now%20have%20a%20level%20requirement%20of%2061';
const pins={
 class:[47,'aa5ebe2a6eb455f07334cadaab5af335758e9a0043688cd06791a74f22af7457'],
 new:[394,'a81ecc7ff65f00f3d0e12e7209e66e8c5a6165fb53b12fb3f65a80767e0152c8'],
 renamed:[59,'64a4fba047d57cc971c11d3152949f4af8e4a6c04c03828da1baa9a094df64eb'],
 removed:[91,'d86555c0dbe09f2db42ea0d1d40946144f0ee160fab757fc366b8bc5316a4d1c'],
};
function compare(rows){
 for(const [kind,[count,hash]] of Object.entries(pins)){
  const group=rows.filter(s=>s.startsWith(kind+'|')).sort();
  assert.equal(group.length,count,kind);
  assert.equal(createHash('sha256').update(group.join('\n')).digest('hex'),hash,kind);
 }
 assert.equal(rows.length,591);
}
(async()=>{
 for(const width of (process.env.GUIDE_WIDTHS||'390,1920').split(',').map(Number)){
  const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
  try{
  const p=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
  p.setDefaultTimeout(8000);
  const artworkRequests=[];
  await p.route('**/*',r=>{
   const url=r.request().url();
   if(url.startsWith(base))return r.continue();
   if(url===currentArt||url===oldArt){artworkRequests.push(url);return r.fulfill({status:200,contentType:'image/svg+xml',body:warstaffFixture});}
   return r.abort();
  });
  await p.goto(base+'#page=p100');
  const staticRows=p.locator('#item-filter-1-0 [data-filter-group] li');
  await staticRows.first().waitFor({state:'attached'});
  compare(await staticRows.evaluateAll(nodes=>nodes.map(el=>{
   const g=el.closest('[data-filter-group]').dataset.filterGroup,n=el.textContent.trim();
   if(g==='Renamed Items'){
    const [former,name]=n.split(' → ');return ['renamed',name,former].join('|');
   }
   if(g==='Removed Items')return ['removed',n,''].join('|');
   const [group,cl]=g.split(': ');return [group==='New'?'new':'class',n,cl].join('|');
  })));
  await p.goto(base+'#filter-records');
  const list=p.locator('[data-filter-records] ul>li'),more=p.locator('[data-filter-more]');
  await list.first().waitFor();
  for(let n=35;n<591;n+=35){
   await more.press('Enter');
   await list.nth(Math.min(n+34,590)).waitFor({state:'attached'});
  }
  assert.equal(await more.getAttribute('hidden'),'');
  compare(await list.evaluateAll(nodes=>nodes.map(el=>{
   const label=el.querySelector('div').textContent,n=el.querySelector('strong').textContent;
   if(label==='Renamed'){
    const [former,name]=n.split(' → ');return ['renamed',name,former].join('|');
   }
   if(label==='Listed as removed')return ['removed',n,''].join('|');
   const [group,cl]=label.split(' · ');return [group==='New filter name'?'new':'class',n,cl].join('|');
  })));
  const filter=p.getByRole('combobox',{name:'Search item filter records'});
  const panel=p.locator('[data-filter-records]');
  const shared=panel.getByText('not what happens to items you already own.',{exact:false});
  assert.equal(await shared.count(),1);
  assert.ok(await shared.isVisible());
  assert.match(await shared.innerText(),/This list tracks item names and types, not what happens to items you already own\./);
  assert.equal(await shared.getByRole('link',{name:'GGG’s 1.0 item filter notice ↗',exact:true}).getAttribute('href'),'https://pathofexile2.com/news/1420');
  await filter.fill('focus');
  for(const name of ['Arrayed Focus','Cultist Focus','Hallowed Focus']){
   const row=list.filter({has:p.getByText(name,{exact:true})});
   await row.waitFor();
   assert.equal(await row.locator('div').innerText(),'Listed as removed');
   const id='unclassified:'+name.toLowerCase().replaceAll(' ','-')+':regular';
   assert.equal(await row.locator(':scope > strong').textContent(),name);
   const exact=row.getByRole('link',{name:'Open exact catalogue entry: '+name,exact:true});
   assert.equal(await exact.getAttribute('href'),'#item='+encodeURIComponent(id));
   assert.equal(await exact.textContent(),'Open exact catalogue entry');
  }

  for(const [former,name,id] of pairs){
   for(const term of [former,name]){
    await filter.fill(term);
    const row=list.filter({hasText:former+' → '+name});
    await row.waitFor();
    assert.equal(await row.getByRole('link').getAttribute('href'),'#item='+encodeURIComponent(id));
    assert(!/New filter name/.test(await row.innerText()));
   }
  }
  await filter.fill('Studded Boots');
  await list.getByText('Studded Sandals',{exact:true}).waitFor();
  assert.equal(await list.getByText('Studded Boots',{exact:true}).count(),0);
  // Prove the detached item warning in a cold document, not in the 591-row filter visit.
  const proof=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
  try{
   await proof.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await proof.goto(base+'#item='+encodeURIComponent('unclassified:arrayed-focus:regular'),{waitUntil:'domcontentloaded'});
   const removedItem=proof.getByRole('region',{name:'Arrayed Focus item details',exact:true});
   const removal=removedItem.locator('p').filter({hasText:/^Name removed from the 1\.0 loot filter\./});
   await removal.waitFor(); assert.equal(await removal.count(),1);
   assert.equal(await removal.getByRole('link',{name:'Read GGG filter notice ↗',exact:true}).getAttribute('href'),'https://pathofexile2.com/news/1420#:~:text=Arrayed%20Focus');
   assert.doesNotMatch(await removedItem.innerText(),/happens to copies you (already )?own|no longer drops/i);
   assert.equal(await removedItem.locator('[data-reviewed-properties],[data-item-base-observation]').count(),0);
   await proof.goto(base+'#item='+encodeURIComponent('base:ancestor-tower-shield:regular'));
   const shield=proof.getByRole('region',{name:'Ancestor Tower Shield item details',exact:true});
   const reclass=shield.locator('p').filter({hasText:/^1\.0 loot-filter class: Tower Shields\./});
   await reclass.waitFor(); assert.equal(await reclass.count(),1);
   assert.equal(await reclass.getByRole('link',{name:'Read GGG filter notice ↗',exact:true}).getAttribute('href'),'https://pathofexile2.com/news/1420#:~:text=Ancestor%20Tower%20Shield');
   assert.doesNotMatch(await reclass.innerText(),/drop|require|assignment/i);
  }finally{await proof.close();}
  await p.goto(base+'#items');
  const search=p.getByRole('combobox',{name:'Search item catalogue'});
  await search.waitFor();
  for(const [former,name,id] of pairs){
   const button=p.locator('[data-item-id='+JSON.stringify(id)+']');
   for(const term of [former,name]){
    await search.fill(term);
    await button.waitFor();
    const labels=(await button.locator('..').innerText());
    assert.match(labels,/Renamed in filter notice/);
    assert.doesNotMatch(labels,/New filter name/);
    if(former==='Wyrm Quarterstaff')
     assert.equal(await p.locator('[data-item-id]').first().getAttribute('data-item-id'),id);
   }
  }
  await search.fill('Legacy of a Worthy Foe Rune');
  const runeId='unclassified:legacy-of-eyes-of-the-runefather:regular';
  const runeOpener=p.locator('[data-item-id='+JSON.stringify(runeId)+']');
  await runeOpener.waitFor();
  assert.equal(await p.locator('[data-item-id="unique:eyes-of-the-runefather:regular"]').count(),0);
  await runeOpener.press('Enter');
  await p.getByRole('region',{name:'Legacy of Eyes of the Runefather item details',exact:true}).waitFor();
  const runePatch=p.locator('[data-patch-origin='+JSON.stringify(runeId)+']');
  await runePatch.waitFor();
  assert.equal(await runePatch.getAttribute('href'),'#p100-gear-rune-eyes-of-the-runefather');
  const announced=[
   ["Keeper's Oblation", "Benevolence", "unique:benevolence:regular", "https://pathofexile2.com/community/post/683/comment/1831#:~:text=New%20Unique%20item%3A%20Benevolence.%20%28previously%20Keeper%27s%20Oblation%29"],
   ["Dead Ringer", "Graveturn Bell", "unique:graveturn-bell:regular", "https://pathofexile2.com/community/post/683/comment/1831#:~:text=New%20Unique%20item%3A%20Graveturn%20Bell.%20%28previously%20Dead%20Ringer%29"],
   ["Rod of Enervation", "Sable Edge", "unique:sable-edge:regular", "https://pathofexile2.com/community/post/683/comment/1831#:~:text=New%20Unique%20item%3A%20Sable%20Edge.%20%28previously%20Rod%20of%20Enervation%29"],
   ["Feast of Entropy", "Vile Communion", "unique:vile-communion:regular", "https://pathofexile2.com/community/post/683/comment/1831#:~:text=New%20Unique%20item%3A%20Vile%20Communion.%20%28previously%20Feast%20of%20Entropy%29"],
   ["Iter Exilium", "Echo of Kalandra", "unique:echo-of-kalandra:regular", "https://pathofexile2.com/community/post/683#:~:text=New%20Unique%20item%3A%20Echo%20of%20Kalandra.%20%28previously%20Iter%20Exilium%29"],
   ["Domhan's Despair", "Silver Wolves Heirloom", "unique:silver-wolves-heirloom:regular", "https://pathofexile2.com/community/post/683#:~:text=New%20Unique%20item%3A%20Silver%20Wolves%20Heirloom.%20%28previously%20Domhan%27s%20Despair%29"],
  ];
  const sourcedRolls={
   "unique:benevolence:regular":/Rally: 10–12% of weapon damage/,
   "unique:sable-edge:regular":/Physical damage: 250–350% increased/,
   "unique:vile-communion:regular":/Intelligence \+10–15/,
  };
  for(const [former,name,id,href] of announced){
   await search.fill(former);
   const exact=p.locator('[data-item-id='+JSON.stringify(id)+']');
   await exact.waitFor();
   if(await exact.getAttribute('aria-expanded')!=='true')await exact.press('Enter');
   const details=p.getByRole('region',{name:name+' item details',exact:true});
   const announcement=details.getByText('Announcement',{exact:true}).locator('+ dd');
   const link=announcement.getByRole('link',{name:'Read official source ↗',exact:true});
   await link.waitFor();
   assert.equal(await link.getAttribute('href'),href,id);
   const rolls=details.locator('[data-unique-roll-source]');
   if(Object.hasOwn(sourcedRolls,id)){
    assert.match(await announcement.innerText(),/^GGG announced this Unique in 1\.0\. Read official source ↗$/);
    assert.equal(await announcement.locator('[data-unique-roll-source]').count(),0);
    assert.equal(await rolls.getByRole('link',{name:'Selected 1.0 rolls · PoE2DB ↗',exact:true}).getAttribute('href'),
     'https://poe2db.tw/us/Conquerors_of_Wraeclast_uniques#:~:text='+encodeURIComponent(name));
    assert.match(await rolls.innerText(),sourcedRolls[id]);
   }else if(id==='unique:echo-of-kalandra:regular'){
    const note=announcement.locator('[data-echo-availability101]');
    assert.equal(await note.count(),1);
    assert.equal(await announcement.innerText(),'Not obtainable yet. GGG hasn’t enabled this sword because of crashes. Wait for their availability announcement. GGG’s Dec. 24 update ↗ Read official source ↗');
    assert.equal(await note.getByRole('link').getAttribute('href'),'https://www.reddit.com/r/PathOfExile2/comments/1yo2f7m/comment/19ul86r0e5p1h/');
    assert.equal(await rolls.count(),0,'disputed Echo rolls are withheld');
    assert.equal(await details.locator('[data-current-weapon-tooltip],[data-item-acquisition]').count(),0);
    assert.doesNotMatch(await details.innerText(),/All Attributes \+10–15|Physical damage: 150–200% increased|Sword Skill Gem levels \+5–10/);
   }else{
    assert.equal(await rolls.count(),0,id);
    assert.equal(await announcement.innerText(),'GGG’s 1.0 notes: name only. Read official source ↗');
    assert.equal(await details.locator('[data-current-weapon-tooltip],[data-item-current-named101],[data-item-acquisition]').count(),0,id);
   }
  }
  await p.goto(base+'#item=base%3Awyrm-quarterstaff%3Aregular');
  const old=p.getByRole('region',{name:'Wyrm Quarterstaff item details'});
  const newCard=old.getByRole('link',{name:'Aeonic Quarterstaff item details',exact:true});
  await newCard.waitFor();
  assert.equal(await newCard.getAttribute('href'),'#item=base%3Aaeonic-quarterstaff%3Aregular');
  const catalogueFact=async (panel,label)=>panel.getByText(label,{exact:true}).locator('+ dd').textContent();
  const history=old.locator('[data-item-historical-ranges]');
  await history.locator('summary').press('Enter');
  assert.deepEqual(await Promise.all(['Base physical damage','Attacks per second','Base critical hit chance',
   'Dexterity requirement','Intelligence requirement'].map(label=>catalogueFact(history,label))),['57–94','1.4','10%','89','36']);
  assert.match(await history.innerText(),/These records don’t establish 1\.0 stats or availability/);
  assert.equal(await old.getByText('Required level',{exact:true}).count(),0);
  assert.equal(await old.locator('[data-item-base-observation],[data-item-current-implicits],img').count(),0);
  const oldPatch=p.locator('[data-patch-origin="base:wyrm-quarterstaff:regular"]');
  assert.equal(await oldPatch.getAttribute('href'),wyrmPatch);
  assert.match(await oldPatch.innerText(),/1\.0 patch notes/);
  assert.equal(await p.getByRole('button',{name:'Details for Wyrm Quarterstaff',exact:true}).locator('..').locator('[data-item-card-art]').count(),0);
  assert.ok(!artworkRequests.includes(oldArt),'historical identity must not request the held old artwork');
  await newCard.press('Enter');
  const current=p.getByRole('region',{name:'Aeonic Quarterstaff item details'});
  const rename=current.locator('p').filter({hasText:/^Former filter name: Wyrm Quarterstaff\./});
  await rename.waitFor(); assert.equal(await rename.count(),1);
  assert.equal(await rename.getByRole('link',{name:'Read GGG filter notice ↗',exact:true}).getAttribute('href'),'https://pathofexile2.com/news/1420#:~:text=Wyrm%20Quarterstaff');
  await current.getByText('You can apply one additional Curse.',{exact:true}).waitFor();
  const requiredLevel=current.getByText('Required level',{exact:true}).locator('+ dd');
  assert.equal(await requiredLevel.textContent(),'61 Read official source ↗');
  assert.equal(await requiredLevel.getByRole('link').getAttribute('href'),wyrmLevelSource);
  const observed=current.locator('[data-item-base-observation]');
  await observed.getByText('Base stats from the 1.0.0.2 game files',{exact:true}).waitFor();
  assert.deepEqual(await Promise.all(['Base physical damage','Attacks per second','Base critical hit chance',
   'Dexterity requirement','Intelligence requirement'].map(label=>catalogueFact(observed,label))),['49–82','1.3','10%','84','34']);
  assert.equal(await current.locator('[data-item-historical-ranges]').count(),0);
  assert.doesNotMatch(await current.innerText(),/New filter name|droppable|can drop|drop level|existing copies (?:retain|change)/i);
  const figure=current.locator('figure[data-catalogue-art]');
  await figure.waitFor();
  assert.equal(await figure.locator('img').getAttribute('src'),currentArt);
  assert.equal(await figure.getByRole('link',{name:'Exact item on PoE2DB'}).getAttribute('href'),'https://poe2db.tw/us/Aeonic_Quarterstaff');
  assert.match(await figure.innerText(),/Artwork: Grinding Gear Games/);
  await figure.locator('img').evaluate(img=>img.decode());
  assert.ok(artworkRequests.includes(currentArt));
  assert.ok(!artworkRequests.includes(oldArt));
  await p.goto(base+'#item=base%3Awyrm-quarterstaff%3Aregular');
  await oldPatch.press('Enter');
  const ledger=p.locator('[data-eid="p100-gear-weapon-wyrm-quarterstaff"].highlight');
  await ledger.waitFor();
  const ref=ledger.locator('a[href="https://pathofexile2.com/news/1420#renamed-items"]');
  await ref.waitFor({state:'attached'});
  assert.match(await ref.textContent(),/Wyrm Quarterstaff → Aeonic Quarterstaff/);
  assert.match(await ledger.innerText(),/Required level 65 → 61/);
  assert.equal(await ledger.locator('a[href="https://poe2db.tw/us/Aeonic_Quarterstaff"]').count(),1);
  assert.equal(await ledger.locator('a[href="https://poe2db.tw/us/Wyrm_Quarterstaff"]').count(),0);
  assert.equal(await ledger.locator('a[href='+JSON.stringify(wyrmLevelSource)+']').count(),1);
  assert.equal(await ledger.locator('figure[data-entry-art],img').count(),0);
  assert.ok(artworkRequests.includes(currentArt));
  assert.ok(!artworkRequests.includes(oldArt));
  await p.goto(base+'#item=unclassified%3Astudded-boots%3Aregular');
  const studded=p.getByRole('region',{name:'Studded Boots item details'});
  await studded.getByText(/Its 1.0 availability is not verified/).waitFor();
  assert.doesNotMatch(await studded.innerText(),/listed as removed|introduc|new filter name|base stats|drops|can be obtained/i);
  assert.equal(await studded.locator('img, dl').count(),0);
  // The original full semantic and navigation checks above are retained unchanged.
  async function checkFilterPresentation(){
   await p.goto(base+'#filter-records');
   await filter.waitFor();
   const status=panel.getByRole('status');
   const headings=list.locator('[data-filter-class-heading]'), repeats=list.locator('[data-filter-class-repeat]');
   const tokens=list.locator('code[data-filter-exact-name]'), cues=list.locator('[data-filter-exact-name-cue]');
   const query=async (text,count)=>{
    await filter.fill(text);
    if(count)await status.and(panel.getByText('Showing '+count+' of '+count+' filter records.',{exact:true})).waitFor();
    else await status.getByText(/No matches in GGG’s loot-filter changes\./).waitFor();
    assert.equal(await list.count(),count,text);
    assert.ok(await panel.evaluate(el=>document.documentElement.scrollWidth<=innerWidth+1),text+' document width');
   };
   for(const [name,total,n] of [['Tower Shields',20,17],['Targes',18,15],['Crest Shields',18,15]]){
    await query(name,total);
    assert.equal(await headings.count(),1,name);
    assert.equal(await headings.first().getAttribute('role'),'heading');
    assert.equal(await headings.first().getAttribute('aria-level'),'3');
    assert.equal(await headings.first().innerText(),'Shield class · '+name);
    assert.ok(await headings.first().isVisible());
    assert.equal(await repeats.count(),n-1);
    const clipped=await repeats.evaluateAll(nodes=>nodes.every(el=>{
     const style=getComputedStyle(el),rect=el.getBoundingClientRect();
     return el.textContent.startsWith('Shield class · ')&&style.position==='absolute'&&
      style.display!=='none'&&style.visibility!=='hidden'&&style.overflow==='hidden'&&
      style.clipPath==='inset(50%)'&&rect.width===1&&rect.height===1&&
      !el.closest('[aria-hidden="true"]')&&!el.hidden;
    }));
    assert.equal(clipped,true,name);
    assert.equal(await list.locator('div').filter({hasText:'New filter name · '+name}).count(),3);
    assert.equal(await tokens.count(),0);
    assert.equal(await cues.count(),0);
   }
   // A filter whose first visible class row was not originally first still has a heading.
   await query('Ancestor Tower Shield',1);
   assert.equal(await headings.count(),1);assert.equal(await repeats.count(),0);
   assert.equal(await headings.first().innerText(),'Shield class · Tower Shields');
   for(const [former,name,id] of [['Ancient Greatblade','Chieftain Sword','unclassified:chieftain-sword:regular'],
     ['Sword Spear','Bladed Spear','base:bladed-spear:regular']]){
    for(const term of [former,name]){
     await query(term,1);
     assert.equal(await tokens.count(),1);await tokens.waitFor();
     assert.equal(await tokens.textContent(),name);
     assert.equal(await list.locator('strong').textContent(),former+' → '+name);
     assert.equal(await cues.innerText(),'Use the exact replacement name above.');
     assert.equal(await list.getByRole('link').getAttribute('href'),'#item='+encodeURIComponent(id));
     assert.equal(await list.getByRole('button').count(),0);
     assert.equal(await list.locator('a[href],button,[tabindex]').count(),1);
     assert.equal(await tokens.evaluate(el=>getComputedStyle(el).userSelect),'text');
     const fit=await tokens.evaluate(el=>{
      const r=el.getBoundingClientRect(),outer=el.closest('li').getBoundingClientRect();
      return r.width>0&&r.height>0&&r.left>=outer.left-.5&&r.right<=outer.right+.5;
     });
     assert.equal(fit,true,term);
    }
   }
   for(const [term,count] of [['Ancient Greatblad',1],['Blade',32],['Arrayed Focus',1],
     ['Stoic Crest Shield',2],['Crimson Iron',1],['zznomatch987654',0]]){
    await query(term,count);assert.equal(await tokens.count(),0,term);assert.equal(await cues.count(),0,term);
   }
   // The actual default list still has the original first batch and no per-row copy controls.
   await filter.fill('');
   await status.and(panel.getByText('Showing 35 of 591 filter records.',{exact:true})).waitFor();
   assert.equal(await list.count(),35);assert.equal(await tokens.count(),0);
   assert.equal(await headings.count(),3);assert.equal(await repeats.count(),32);
   assert.equal(await list.getByRole('link').count(),35);
   assert.equal(await list.getByRole('button').count(),0);
  }
  await checkFilterPresentation();
  if(width===390){
   await p.setViewportSize({width:320,height:900});
   await checkFilterPresentation();
   await p.setViewportSize({width,height:900});
  }
  for(const [former,name,id,underlying,method] of [
   ['Ancient Greatblade','Chieftain Sword','unclassified:chieftain-sword:regular',12,'pointer'],
   ['Sword Spear','Bladed Spear','base:bladed-spear:regular',7,'keyboard']
  ]){
   // Independent fresh source entries avoid reusing or truncating the previous Forward branch.
   await p.goto('about:blank');await p.goto(base+'#filter-records');await filter.waitFor();
   await filter.fill(former);
   const hash='#item='+encodeURIComponent(id),link=list.locator('a[href='+JSON.stringify(hash)+']');
   await link.waitFor();assert.equal(await link.count(),1);assert.equal(await list.count(),1);
   await link.evaluate(e=>e.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));
   const visibleHit=e=>{const r=e.getBoundingClientRect(),edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));return r.width>0&&r.height>0&&r.top>=edge-.5&&r.bottom<=innerHeight+.5&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));};
   await p.waitForFunction(visibleHit,await link.elementHandle());
   if(method==='keyboard'){await link.focus();assert.ok(await link.evaluate(e=>document.activeElement===e));}
   await p.waitForFunction(visibleHit,await link.elementHandle());
   const origin=await p.evaluate(()=>({y:scrollY,length:history.length}));
   if(method==='keyboard')await p.keyboard.press('Enter');else await link.click();
   await p.waitForURL('**/'+hash);
   const pane=p.getByRole('region',{name:name+' item details',exact:true});
   const rows=p.locator('[data-item-list] button[data-item-id]'),pager=p.locator('.item-catalogue-pager');
   const ready=async()=>{
    await pane.locator('p').filter({hasText:new RegExp('Former filter name: '+former)}).first().waitFor();
    assert.deepEqual(await rows.evaluateAll(nodes=>nodes.map(n=>n.dataset.itemId)),[id]);
    assert.equal(await pager.isVisible(),false);
    assert.equal(await pager.getAttribute('aria-label'),'Item catalogue pages: Page '+underlying+' of 90');
    assert.equal(await p.locator('[data-item-status]').innerText(),'Showing the requested item. Close details to browse the catalogue.');
    assert.equal(await p.locator('#search-global').inputValue(),'');
    assert.equal(await p.getByRole('combobox',{name:'Version',exact:true}).inputValue(),'current');
   };
   await ready();assert.equal(await p.evaluate(()=>history.length),origin.length+1);
   await p.goBack();await p.waitForURL('**/#filter-records');
   await p.waitForFunction(h=>document.activeElement?.getAttribute('href')===h,hash);
   assert.equal(await filter.inputValue(),former);assert.equal(await list.count(),1);
   await p.waitForFunction(visibleHit,await link.elementHandle());
   await p.waitForFunction(y=>Math.abs(scrollY-y)<=8,origin.y);
   assert.ok(await link.evaluate(visibleHit));assert.ok(Math.abs(await p.evaluate(()=>scrollY)-origin.y)<=8);
   await p.goForward();await ready();
   const close=pane.getByRole('button',{name:'Close item details',exact:true});
   await close.press('Enter');await p.waitForURL('**/#items='+underlying);
   await p.locator('[data-item-list] button[data-item-id='+JSON.stringify(id)+'][aria-expanded=false]').waitFor();
   assert.equal(await rows.count(),25);assert.equal(await pager.isVisible(),true);
   assert.equal(await pager.getAttribute('aria-label'),'Item catalogue pages: Page '+underlying+' of 90');
   assert.equal(await p.evaluate(()=>history.length),origin.length+2);
   await p.goBack();await ready();
   await p.goBack();await p.waitForURL('**/#filter-records');await link.waitFor();
   assert.equal(await filter.inputValue(),former);
  }
  console.log('PASS',engine,width,'static and dynamic GGG list digests, ten exact searches in both scopes, old URLs, former-name priority, no dropped-status inference, scoped headings and selectable exact replacement names');
  await p.close();
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
