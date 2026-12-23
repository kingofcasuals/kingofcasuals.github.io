const a=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
if(!process.argv[2])throw Error('Usage: node tools/check_support_card_links_browser.cjs PREVIEW_URL');
const base=new URL('/',process.argv[2]).href;
const allowed=new Set(Object.values(require('../docs/poe2/entry-art.json')).map(v=>v[0]));
const rows=[
 ['p100-support-review-armour-demolish-i','Armour Demolisher I','Armour_Demolisher_I'],
 ['p100-support-review-armour-demolish-ii','Armour Demolisher II','Armour_Demolisher_II'],
 ['p100-sup-new-inner-rage','Inner Rage','Inner_Rage'],
 ['p100-sup-new-elemental-penetration','Elemental Penetration','https://vaal.tools/gems/elemental_penetration_4/','Vaal Tools']
];
(async()=>{const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of [390,1920]){
  const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});page.setDefaultTimeout(9000);
  let outbound=0;
  await page.route('**/*',route=>{const req=route.request();if(req.url().startsWith(base))return route.continue();if(req.resourceType()!=='image'||req.headers().referer!==undefined||!allowed.has(req.url()))outbound++;return route.abort();});
  for(const [id,name,ref,provider="PoE2DB"] of rows){
   await page.goto(base+'#'+id);
   const row=page.locator('[data-eid="'+id+'"].highlight');
   const ledger=require('../docs/poe2/ledger.json').entries.find(entry=>entry.id===id);
   const block=row.locator('[data-support-card-reference]');
   const link=block.getByRole('link',{name:name+' card on '+provider,exact:true});
   await link.waitFor();
   a.equal(await link.getAttribute('href'),provider==='PoE2DB'?'https://poe2db.tw/us/'+ref:ref);
   a.equal(await link.getAttribute('target'),'_blank');
   a.match(await link.getAttribute('rel'),/\bnoopener\b/);
   a.doesNotMatch(await row.innerText(),/Reference only|This link does not verify|Patch links try to jump/);
   a.equal(await block.locator('small').count(),name===ledger.entity?0:1);
   await link.focus();a.ok(await link.evaluate(el=>document.activeElement===el&&el.tabIndex>=0));
   const promoted=['p100-sup-new-inner-rage','p100-sup-new-elemental-penetration'].includes(id);
   if(promoted){
    const art=require('../docs/poe2/entry-art.json')[id];
    const thumb=row.locator('[data-entry-card-art="'+id+'"]');
    a.equal(await thumb.count(),1,id);
    // This fixture deliberately aborts image bytes; preserve the source on the visible fallback.
    const fallback=row.locator('[data-entry-art-fallback]');
    await fallback.waitFor();
    a.equal(await fallback.count(),1,id);
    a.match(await fallback.innerText(),/Artwork from the exact support card.*Artwork: Grinding Gear Games/);
    a.equal(await fallback.getByRole('link').getAttribute('href'),art[3].card,id);
   }else a.equal(await row.locator('[data-entry-art],[data-entry-card-art]').count(),0);

   const icon=row.locator('[data-support-icon]');
   a.match(await icon.innerText(),/Artwork: Grinding Gear Games/);
   const artwork=icon.getByRole('link',{name:'View skill icon for '+ledger.entity+' on PoE2DB',exact:true});
   const image=id.endsWith('inner-rage')?'deathsfurysupport':id.endsWith('elemental-penetration')?'coldpenetrationsupport':'increasedarmourbreaksupport';
   a.equal(await artwork.getAttribute('href'),'https://cdn.poe2db.tw/image/art/2dart/skillicons/support/4k/'+image+'.webp');
   a.equal(await artwork.getAttribute('rel'),'noopener noreferrer');
   a.ok(await artwork.evaluate(el=>el.offsetHeight>=44&&el.offsetWidth>=44));
   await artwork.focus();a.ok(await artwork.evaluate(el=>document.activeElement===el));
   if(id==='p100-sup-new-elemental-penetration'){
    a.equal(await row.getByText('Full 1.0 stats pending verification.',{exact:true}).count(),0);
    a.match(await row.innerText(),/Name checked · stats pending/);
    a.match(await row.innerText(),/The patch notes don’t list all the stats/);
    a.match(await row.innerText(),/Source status: Checked against English PoE2DB notes/);
    a.equal(await row.getByText('Exact database link pending verification.',{exact:true}).count(),0);
    a.ok(!ledger.references.some(x=>x.url==='https://poe2db.tw/us/Elemental_Penetration'));
    a.equal(await row.locator('[data-support-card-reference] a[href="https://poe2db.tw/us/Elemental_Penetration"]').count(),0);
    a.equal(await row.locator('[data-entry-art-fallback] a[href="https://poe2db.tw/us/Elemental_Penetration"]').count(),1);
    a.equal(await row.locator('.entity-refs a[href="https://poe2db.tw/us/Elemental_Penetration"]').count(),0);
    a.ok(!ledger.references.some(ref=>ref.kind==='verified'));
   }else a.equal(await row.getByText('Full 1.0 stats pending verification.',{exact:true}).count(),0);
   if(id.endsWith('demolish-i')||id.endsWith('demolish-ii'))a.match(await block.innerText(),/Listed as/);
   a.equal(await row.getByRole('link',{name:/^Source for this change/}).getAttribute('href'),ledger.source_url,id);
   if(id!=='p100-sup-new-inner-rage')a.equal(await row.getByRole('link',{name:/Find this change in the patch notes/}).count(),1,id);
  }
  for(const id of ['p100-sup-rem-rapid-attacks-iii','p100-sup-rem-cold-penetration','p100-sup-rem-fire-penetration','p100-sup-rem-lightning-penetration','p100-sup-rem-armour-break-i']){
   await page.goto(base+'#'+id);
   const row=page.locator('[data-eid="'+id+'"].highlight');await row.waitFor();
   a.equal(await row.locator('[data-support-card-reference], [data-support-icon]').count(),0);
   a.equal(await row.locator('a[href="https://poe2db.tw/us/Elemental_Penetration"]').count(),0);
   a.equal(await row.getByText('Full 1.0 stats pending verification.',{exact:true}).count(),0);
   a.doesNotMatch(await row.innerText(),/Exact database link pending verification|Patch links try to jump/);
   if(id==='p100-sup-rem-rapid-attacks-iii'){
    const refs=require('../docs/poe2/ledger.json').entries.find(e=>e.id===id).references.filter(r=>r.kind==='patch');
    a.equal(refs.length,2);
    for(const ref of refs)a.equal(await row.getByRole('link',{name:ref.name,exact:true}).getAttribute('href'),ref.url);
    a.match(await row.innerText(),/original English GGG 1\.0 notes contain both removal and rename lines/);
   }
   a.equal(await row.locator('[data-entry-art],[data-entry-card-art]').count(),0);
  }
  const official='https://pathofexile2.com/community/post/683/comment/1831';
  for(const [id,name,scope] of [
   ['p100-sup-rem-branching-fissures','Branching Fissures',/The notes do not specify deletion or conversion of existing copies/],
   ['p100-sup-rem-fire-penetration','Fire Penetration',/existing copies convert to Elemental Penetration/]
  ]){
   await page.goto(base+'#'+id);
   const row=page.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
   const change=row.getByRole('link',{name:'Find this change in the patch notes',exact:true});
   await change.waitFor();
   a.equal(await change.getAttribute('href'),official+'#:~:text='+encodeURIComponent(name+': Can no longer be obtained'),id);
   a.equal(await row.getByRole('link',{name:/^Source for this change/}).getAttribute('href'),official,id);
   a.equal(await change.getAttribute('target'),'_blank');
   a.equal(await change.getAttribute('rel'),'noopener noreferrer');
   await change.focus();a.ok(await change.evaluate(el=>document.activeElement===el&&el.tabIndex>=0));
   a.match(await row.locator('.source-line').filter({hasText:'Source status:'}).innerText(),/official English 1\.0 patch notes/);
   a.match(await row.innerText(),scope,id);
   a.equal(await row.locator('[data-support-card-reference], [data-entry-art], [data-entry-card-art], details[data-gem-version="1.0.0"]').count(),0,id);
   a.equal(await row.locator('a[href="https://poe2db.tw/us/Fire_Penetration"], a[href*="/us/Version_1.0.0"]').count(),0,id);
  }
  a.equal(outbound,0,'no unapproved external asset or artwork referrer');
  const found=[
   ['p100-sup-11','Projectile Acceleration I','Projectile Acceleration','Projectile_Acceleration','https://poe2db.tw/us/Version_1.0.0#:~:text=Projectile%20Acceleration%20I%3A'],
   ['p100-sup-remnant-potency-i','Remnant Potency I','Remnant Potency','Remnant_Potency',official+'#:~:text=Remnant%20Potency%20I%3A%20Now%20grants'],
   ['p100-sup-remnant-resonance','Remnant Resonance','Remnant Resonance','Remnant_Resonance',official+'#:~:text=Remnant%20Potency%20II%3A%20Has%20been%20renamed']
  ];
  const cardTargets=found.map(([, , ,slug])=>'https://poe2db.tw/us/'+slug);
  for(const [i,[id,entity,name,,patch]] of found.entries()){
   await page.goto(base+'#'+id);
   const row=page.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
   await row.waitFor();
   a.equal(await row.locator('.e-ent').evaluate(el=>(el.querySelector('.card-title-text')||el).firstChild.textContent),entity,id);
   const lookup=row.locator('[data-support-card-reference]');
   const link=lookup.getByRole('link',{name:name+' card on PoE2DB',exact:true});
   a.equal(await link.count(),1,id);
   a.equal(await link.getAttribute('href'),cardTargets[i],id);
   a.equal(await link.getAttribute('target'),'_blank');
   a.equal(await link.getAttribute('rel'),'noopener noreferrer');
   a.doesNotMatch(await lookup.innerText(),/Reference only|This link does not verify/);
   a.equal(await lookup.locator('small').count(),name===entity?0:1);
   if(name!==entity)a.ok((await lookup.innerText()).includes('Listed as “'+name+'” on PoE2DB.'));
   await link.focus();a.ok(await link.evaluate(el=>document.activeElement===el&&el.tabIndex>=0));
   a.equal(await row.getByRole('link',{name:'Find this change in the patch notes',exact:true}).getAttribute('href'),patch,id);
   for(const target of cardTargets.filter((_,j)=>j!==i))a.equal(await row.locator('a[href="'+target+'"]').count(),0,id);
   if(i===0){
    const old='a[href="https://poe2db.tw/us/Projectile_Acceleration_I"]';
    a.equal(await row.locator('.entity-refs '+old).count(),0,'the 404 is no longer a gem lookup');
    await row.locator('[data-entry-art-fallback] '+old).waitFor({state:'visible'});
    a.equal(await row.locator('[data-entry-art-fallback] a').getAttribute('href'),'https://poe2db.tw/us/Projectile_Acceleration_I','preserve original artwork provenance, not the current lookup');
   }else a.equal(await row.locator('[data-entry-art],[data-entry-card-art]').count(),0,id);
  }
  for(const id of ['p100-sup-11-projectile-acceleration-ii-phasing','p100-sup-rem-projectile-acceleration-iii','p100-sup-rem-remnant-potency-iii']){
   await page.goto(base+'#'+id);
   const row=page.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
   await row.waitFor();
   a.equal(await row.locator('[data-support-card-reference]').count(),0,id);
   for(const target of cardTargets)a.equal(await row.locator('a[href="'+target+'"]').count(),0,id);
  }
  for(const [id,card,slug] of [["p100-checked-olroth-s-conviction", "Olroth's Conviction", "Olroths_Conviction"], ["p100-support-review-amanamu-s-tithe", "Amanamu's Tithe", "Amanamus_Tithe"], ["p100-support-review-jagged-ground-i", "Jagged Ground", "Jagged_Ground"], ["p100-support-review-uul-netol-s-embrace", "Uul-Netol's Embrace", "Uul-Netols_Embrace"]]){
   await page.evaluate(value=>{location.hash=value},id);
   const row=page.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
   const lookup=row.locator('[data-support-card-reference]');
   const link=lookup.getByRole('link',{name:card+' card on PoE2DB',exact:true});
   await link.waitFor();
   a.equal(await link.getAttribute('href'),'https://poe2db.tw/us/'+slug);
   const ledger=require('../docs/poe2/ledger.json').entries.find(e=>e.id===id);
   a.equal(await row.getByRole('link',{name:'Find this change in the patch notes',exact:true}).getAttribute('href'),ledger.references.find(r=>r.kind==='patch').url);
   a.equal(await lookup.locator('small').count(),card===ledger.entity?0:1);
   if(card==="Uul-Netol's Embrace"){
    const icon=row.locator('[data-support-icon]');
    a.equal(await icon.getByRole('link',{name:/View gem icon/}).getAttribute('href'),'https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/Lineage/LineageUulNetol.webp');
    a.match(await icon.innerText(),/Artwork: Grinding Gear Games/);
   }
  }
  const currentNames=["Behead I","Blinding Potency","Chaos Attunement","Charged Sparks","Cold Exposure","Crescendo II","Encroaching Ground","Enduring Impact I","Enduring Impact II","Gambleshot","Heightened Charges","Holy Descent","Polar Sparks","Practical Magic I","Punch Through","Pursuit III","Rapid Attacks II","Rearm I","Rearm II","Retaliate I","Retaliate II","Retreat III","Rip","Rising Tempest","Searing Flame I","Searing Flame II","Spectral Volley","Splinter Totem I","Splinter Totem II","Stoicism I","Stoicism II","Stomping Ground","Stormfire","Streamlined Rounds","Subjugation","Supercritical","Swift Affliction I","Swift Affliction II","Tectonic Slams","Thrill of the Kill I","Thrill of the Kill II","Vanguard I","Vanguard II","Volcanic Eruption","Volt","Window of Opportunity II","Withering Touch"];
  const ledgerEntries=require('../docs/poe2/ledger.json').entries;
  for(const name of currentNames){
   const id='p100-support-review-'+name.toLowerCase().replaceAll(' ','-');
   const source=ledgerEntries.find(e=>e.id===id);
   a.equal(source.entity,name);a.equal(source.ver,'1.0.0');a.equal(source.cat,'Support Gems');
   const card=name==='Practical Magic I'?'Practical Magic':name;
   const target='https://poe2db.tw/us/'+card.replaceAll(' ','_');
   await page.evaluate(value=>{location.hash=value},id);
   const row=page.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
   const link=row.getByRole('link',{name:card+' card on PoE2DB',exact:true});
   await link.waitFor();
   a.equal(await link.getAttribute('href'),target,id);
   a.equal(await link.getAttribute('target'),'_blank');
   a.equal(await link.getAttribute('rel'),'noopener noreferrer');
   a.equal(await row.locator('a[href="'+target+'"]').count(),1,id);
   a.equal(await row.getByRole('link',{name:'Find this change in the patch notes',exact:true}).getAttribute('href'),source.source_url,id);
   a.equal(await row.getByRole('link',{name:/^Source for this change/}).getAttribute('href'),source.source_url,id);
   if(['Searing Flame I','Searing Flame II','Spectral Volley'].includes(name)){
    const file=name==='Spectral Volley'?'SpectralArrowsSupportGem':'SearingFlameSupportGem';
    const icon='https://cdn.poe2db.tw/image/Art/2DItems/Gems/New/NewSupport/'+file+'.webp';
    const fallback=row.locator('[data-entry-art-fallback]');
    await fallback.waitFor();
    a.equal(await fallback.locator('a').getAttribute('href'),icon);
    a.match(await fallback.innerText(),/Shared support artwork.*Artwork: Grinding Gear Games/);
    a.equal(await row.locator('a[href="'+target+'"]:visible').count(),1,id);
   }else a.equal(await row.locator('[data-entry-art],[data-entry-card-art]').count(),0,id);
   if(card!==name)a.match(await row.locator('[data-support-card-reference] small').innerText(),/without a rank.*1\.0 history names Practical Magic I/);
  }
  a.equal(outbound,0,'no unapproved external asset or artwork referrer throughout the fixture');
  console.log('PASS',engine,width,'47 exact Support references with original GGG anchors');
  await page.close();console.log('PASS',engine,width,'four scoped card anchors, exact official Branching Fissures/Fire Penetration notes, keyboard focus, three exact renamed Support lookups and art/link holds');
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
