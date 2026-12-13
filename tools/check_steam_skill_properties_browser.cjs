'use strict';
// Exact identities and independent expected values from the reviewed Steam 27351993 packet.
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;
const steam='details[data-client-build="27351993"]';
const rowSelector=id=>'#container-global .entry-row[data-eid="'+id+'"]';
async function tabTo(page,control){
 for(let n=0;n<30;n++){
  if(await control.evaluate(el=>el===document.activeElement))return;
  await page.keyboard.press('Tab');
 }
 throw Error('Not reachable with Tab: '+control);
}
async function geometry(control,requireFocus=true){
 return control.evaluate(async (el,requireFocus)=>{
  const read=()=>{
   const r=el.getBoundingClientRect(), x=r.left+r.width/2,y=r.top+r.height/2;
   const hit=document.elementFromPoint(x,y),bar=document.querySelector('.mobile-bar');
   return {x,y,focused:document.activeElement===el,hit:el.contains(hit),top:r.top,bottom:r.bottom,
    bar:Math.max(0,bar?.getBoundingClientRect().bottom||0),height:innerHeight,scrollY};
  };
  let before=read(),stable=0;
  for(let i=0;i<60;i++){
   await new Promise(requestAnimationFrame);
   const next=read();
   stable=next.top===before.top&&next.scrollY===before.scrollY&&(!requireFocus||next.focused)&&next.hit?stable+1:0;
   if(stable>=3)return next;
   before=next;
  }
  throw Error('Focus or hit target not settled: '+JSON.stringify(before));
 },requireFocus);
}
async function journey(browser,width){
 const phone=width<600;
 const context=await browser.newContext({viewport:{width,height:phone?720:1080},reducedMotion:'reduce',hasTouch:phone,isMobile:phone&&engine!=='firefox'});
 const p=await context.newPage(),errors=[],requests=[];
 p.setDefaultTimeout(10000);
 p.on('pageerror',e=>errors.push(e.message));
 await context.route('**/*',r=>{
  const url=r.request().url();
  if(!url.startsWith(base))return r.abort();
  if(url.includes('/data/client-numerics/'))requests.push(url);
  return r.continue();
 });
 try{
  await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
  const scope=p.locator('#source-global'),category=p.locator('#cat-global'),query=p.locator('#search-global');
  const row=id=>p.locator(rowSelector(id));
  const checkWidth=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page width '+width);
  await category.selectOption('Skills');
  async function find(name,id,official=false){
   await scope.selectOption('ALL');
   await query.fill('1.0.0 '+name);
   const card=row(id);
   await card.waitFor();
   assert.equal(await card.locator(steam).count(),1,name+' in general search');
   await scope.selectOption('NUMERIC');
   assert.equal(await card.count(),Number(official),name+' GGG numerical profile');
   assert.equal(await card.locator(steam).count(),0,name+' keeps new Steam data outside official-only scope');
   await scope.selectOption('ALL_NUMBERS');
   await card.waitFor();
   assert.equal(await card.locator(steam).count(),1,name+' exact Steam drawer');
   assert.equal(await card.locator('details[data-gem-version="1.0.0"]').count(),Number(official),name+' existing GGG drawer');
   return card;
  }
  async function open(card,build='27351993'){
   const drawer=card.locator('details[data-client-build="'+build+'"]');
   const summary=drawer.locator(':scope > summary');
   if(phone)await summary.tap();else await summary.click();
   await drawer.locator('[data-client-content]').waitFor();
   await checkWidth();
   return drawer;
  }
  // The reviewed crosswalk uses ledger rows only on sources with the official profiles.
  const boundIds=['p100-sk-volcano','p100-sk-ancestral-warrior-totem','p100-sk-spell-totem','p100-sk-twister'];
  const bound=await p.evaluate(ids=>ids.map(id=>DATA.entries.some(e=>e.id===id&&e.ver==='1.0.0'&&e.cat==='Skills')),boundIds);
  const signed=bound[0];
  assert.ok(bound.every(b=>b===signed),'partial official crosswalk');
  const view=async(name,id,officialId,ggg)=>{
   const attached=Boolean(officialId&&signed);
   const card=await find(name,attached?officialId:id,attached);
   if(officialId)assert.equal(await row(attached?id:officialId).count(),0,'duplicate binding '+name);
   const button=card.locator('.toggle-label');
   if(phone)await button.tap();else await button.click();
   if(attached){
    const official=card.locator('details[data-gem-version="1.0.0"]');
    await official.locator(':scope > summary').click();
    const table=official.locator('.gem-number-results table');
    await table.waitFor();
    assert.match((await table.innerText()).replace(/\s+/g,' '),ggg,name+' exact GGG fact');
    await official.locator(':scope > summary').click();
   }
   return open(card);
  };

  // New definition, real keyboard entry, one native Back, same filtered opener.
  const ice=await find('Ice Nova','sg-504428b12bf3ba1a');
  const button=ice.getByRole('button',{name:'Details for Ice Nova',exact:true});
  await query.fill('Ice Nova');
  await tabTo(p,button);
  const start=await geometry(button);
  const history=()=>p.evaluate(()=>window.history.length);
  const before=await history();
  await p.keyboard.press('Enter');
  const drawer=ice.locator(steam);
  const summary=drawer.locator(':scope > summary');
  await summary.waitFor();
  await tabTo(p,summary);
  assert.equal(requests.length,0,'opening the search row must not fetch its numeric data');
  await p.keyboard.press('Enter');
  await drawer.locator('[data-client-content]').waitFor();
  await checkWidth();
  assert.equal(await history(),before+1,'one detail, no history entry for its numbers');

  const field=(d,k)=>d.locator('li[data-steam-field="'+k+'"]');
  const keys=async(d,expected)=>assert.deepEqual((await d.locator('li[data-steam-field]').evaluateAll(list=>list.map(e=>e.dataset.steamField))).sort(),expected.slice().sort());
  async function levels(d,k,first,last){
   const series=field(d,k);
   await series.locator('summary').click();
   const rows=series.locator('li[data-level]');
   assert.deepEqual(await rows.evaluateAll(list=>list.map(e=>Number(e.dataset.level))),Array.from({length:20},(_,i)=>i+1));
   assert.match(await rows.first().innerText(),first);
   assert.match(await rows.last().innerText(),last);
   await checkWidth();
  }
  assert.equal(await summary.innerText(),'From the 1.0 game files');
  assert.equal(await drawer.getAttribute('data-client-build'),'27351993');
  assert.equal(requests.length,1,'only the exact bound client shard was fetched');
  assert.doesNotMatch(await drawer.innerText(),/1\.0\.0\.2|0\.5\.5\.10/);
  await keys(drawer,['mana','cast','effect.17076','effect.1460','effect.17767','effect.16123']);
  assert.match(await field(drawer,'effect.17076').innerText(),/Nova radius is 3\.2 metres/);
  await levels(drawer,'mana',/\b7 Mana\b/,/\b74 Mana\b/);
  await levels(drawer,'effect.1460',/Deals 6 to 8 Cold Damage/,/Deals 131 to 196 Cold Damage/);
  assert.equal(await history(),before+1,'nested series must not add history');

  await p.goBack();
  await p.locator(rowSelector('sg-504428b12bf3ba1a')+' .toggle-label[aria-expanded="false"]:focus').waitFor();
  const end=await geometry(button);
  assert.equal(await query.inputValue(),'Ice Nova');
  assert.equal(await scope.inputValue(),'ALL_NUMBERS');
  assert.equal(await category.inputValue(),'Skills');
  assert.ok(end.top>=end.bar-1&&end.bottom<=end.height+1,'visible opener '+JSON.stringify(end));
  assert.ok(Math.abs(start.top-end.top)<=4,'restored position '+JSON.stringify({start,end}));
  await p.goForward();
  await ice.locator(steam+'[open] [data-client-content]').waitFor();
  assert.equal(requests.length,1,'reused one client request on Forward');

  // Same-name historical row must remain independent of today's impact value.
  await query.fill('Earthquake');
  const old=row('p050-sk-1-earthquake');
  await old.waitFor();
  assert.equal(await old.locator(steam).count(),0);
  // Scrolling to the older release can materialize skipped rows above the button.
  // Require a stable, hit-tested center and send one real press at that point.
  const priorButton=old.locator('.toggle-label');
  await priorButton.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  const point=await geometry(priorButton,false);
  await priorButton.evaluate(el=>el.addEventListener('click',event=>{
   if(event.isTrusted)el.dataset.nativeClick='yes';
  },{once:true}));
  if(phone)await p.touchscreen.tap(point.x,point.y);
  else await p.mouse.click(point.x,point.y);
  await old.locator('.toggle-label[data-native-click="yes"][aria-expanded="true"]').waitFor();
  const archive=await open(old,'0.5.5.10');
  assert.equal(await archive.locator(':scope > summary').innerText(),'From older game files (0.5.5.10)');
  assert.equal(await archive.getByText('These numbers are from the 0.5.5.10 game files, not from 1.0 or this card’s patch notes.',{exact:true}).count(),1);
  const current=await find('Earthquake','p100-sk-sys3-earthquake',true);
  await current.locator('.toggle-label').click();
  assert.equal(await current.locator('details[data-reviewed-properties]').count(),1);
  const prior=await open(current,'1.0.0.2');
  const rows=prior.getByRole('table',{name:/Base Mana cost/}).locator('tbody tr');
  assert.deepEqual(await rows.first().locator('th,td').allTextContents(),['1','8']);
  assert.deepEqual(await rows.last().locator('th,td').allTextContents(),['20','56']);
  assert.equal(await current.locator(steam+'[data-reviewed-properties]').count(),1,'one merged properties drawer');
  const impact=await open(current);
  assert.match(await impact.innerText(),/Minimum level.*1/i);
  assert.match(await impact.innerText(),/Engraving tier.*1/i);

  await keys(impact,['attack']);
  assert.match(await field(impact,'attack').innerText(),/Impact/);
  await levels(impact,'attack',/Attack Damage 40% of base/,/Attack Damage 125% of base/);

  // Same skill, distinct costs. No published endpoints in the Steam-only drawer.
  const volcano=await view('Volcano','sg-562c68aea050e414',boundIds[0],/Eruption.*Gem level 1.*2–6 Fire Damage.*Projectile.*Gem level 20.*99–149 Fire Damage/);
  await keys(volcano,['mana','manaRate','cast','effect.346','effect.16954','effect.16955','effect.17652','effect.17076']);
  await levels(volcano,'mana',/\b7 Mana\b/,/\b73 Mana\b/);
  await levels(volcano,'manaRate',/\b6 Mana per second\b/,/\b61\.3 Mana per second\b/);

  const curse=await view('Blasphemy','sg-3402913fa41c5473');
  await keys(curse,['spiritPerCurse','effect.1141.16093','quality20.8850.13581']);
  assert.match(await field(curse,'spiritPerCurse').innerText(),/per socketed Curse.*60 Spirit/is);
  await levels(curse,'effect.1141.16093',/50% less Curse magnitude/,/41% less Curse magnitude/);
  const capture=await view('Bind Spectre','sg-f70a65e503375bc6');
  await keys(capture,['mana','cast','quality20.384.641']);
  assert.match(await field(capture,'cast').innerText(),/capture.*3 seconds/is);
  await levels(capture,'mana',/\b22 Mana\b/,/\b99 Mana\b/);
  assert.match(await field(capture,'quality20.384.641').innerText(),/Summoned Spectre at 20% ordinary quality.*20% more damage/);
  const summon=await view('Skeletal Arsonist','sg-305748cc2f91f5ce');
  await keys(summon,['spirit','effect.402.17903']);
  assert.match(await field(summon,'spirit').innerText(),/per minion/i);
  await levels(summon,'spirit',/\b90 Spirit\b/,/\b39 Spirit\b/);
  await levels(summon,'effect.402.17903',/29 Life or less/,/1379 Life or less/);
  for(const [name,id,charges,condition,officialId,ggg] of [
   ['Ancestral Warrior Totem','sg-01c343e05efd4bed','3 Endurance Charges',/socketed Mace skill is separate/i,boundIds[1],/Mana cost to place the Totem.*0 Mana/],
   ['Spell Totem','sg-f7585af45f101ad6','3 Power or Endurance Charges',/socketed Spell is separate/i,boundIds[2],/Socketed damage per Power Charge consumed.*20% more damage/]
  ]){
   const totem=await view(name,id,officialId,ggg);
   assert.ok((await field(totem,'placementCharge').innerText()).includes(charges));
   assert.match(await totem.innerText(),condition);
   assert.equal(await totem.locator('[data-steam-field*="mana" i],[data-steam-field="socketedDamage"]').count(),0);
  }

  // Each parent has a reservation. Its special action or triggered skill is a separate effect.
  for(const [name,id,amount,condition,additional] of [
   ['Projected Mirage','sg-895f02353e8abcd1',60,/socketed attacks are separate/,['effect.570.346','effect.569.22440','quality20.570.346']],
   ['Blink','sg-89f20a3ea76a7dbc',60,/dodge action has a separate cooldown/,['effect.536.18460','quality20.536.3194']],
   ['Convalescence','sg-6823645557f422ef',30,/active recharge skill is separate/,['effect.622.346','quality20.622.346']],
   ['Lingering Illusion','sg-97324b99d210d709',30,/spawned copy is separate/,['effect.382.346','effect.382.18432','effect.382.20484','effect.382.22685','quality20.382.22685']]
  ]){
   const reservation=await view(name,id);
   await keys(reservation,['spirit',...additional]);
   assert.match(await reservation.innerText(),condition);
   assert.ok((await field(reservation,'spirit').innerText()).endsWith(amount+' Spirit'));
  }
  // The reviewed binding uses one canonical card; GGG's triggered count is not a Steam reservation.
  const trailId='p100-sk-trail-of-caltrops',formerTrail='sg-338dd73f08cbc61b';
  const trail=await find('Trail of Caltrops',trailId,true);
  assert.equal(await trail.count(),1,'one canonical Trail of Caltrops search card');
  assert.equal(await row(formerTrail).count(),0,'no duplicate Trail of Caltrops lookup-only card');
  await scope.selectOption('ALL');
  assert.equal(await trail.count(),1,'one canonical Trail of Caltrops in all results');
  assert.equal(await row(formerTrail).count(),0,'former lookup-only card stays absent in all results');
  await scope.selectOption('ALL_NUMBERS');
  const trailButton=trail.locator('.toggle-label');
  if(phone)await trailButton.tap();else await trailButton.click();
  const officialTrail=trail.locator('details[data-gem-id="'+trailId+'"][data-gem-version="1.0.0"]');
  await officialTrail.locator(':scope > summary').press('Enter');
  const trailStat=officialTrail.locator('tbody tr');
  await trailStat.first().waitFor();
  assert.equal(await trailStat.count(),1,'one 1.0 GGG Caltrops effect');
  assert.equal(await trailStat.locator('td').nth(0).innerText(),'Not supplied','no previous count was published');
  assert.match((await trailStat.innerText()).replace(/\s+/g,' '),/When you Dodge or use a Travel Skill.*3 Caltrops/);
  assert.equal(await officialTrail.getByRole('link',{name:/Read source/}).getAttribute('href'),
   'https://pathofexile2.com/community/post/683#spirit-skill-changes:~:text=Trail%20of%20Caltrops%3A%20Now%20creates%203%20Caltrops');
  const trailSteam=await open(trail);
  await keys(trailSteam,['spirit']);
  assert.match(await trailSteam.innerText(),/Triggered Caltrops are separate/);
  assert.ok((await field(trailSteam,'spirit').innerText()).endsWith('30 Spirit'));
  const grim=await view('Grim Feast','sg-4f581206453e88dd');
  const spirit=field(grim,'spirit');
  await spirit.locator('summary').click();
  assert.equal(await spirit.locator('[data-level="1"]').count(),0,'missing is not free');
  assert.match(await spirit.locator('[data-level="2"]').innerText(),/30 Spirit/);
  const salvo=await view('Freezing Salvo','sg-a28f6cd2bb7106f3');
  assert.equal(await field(salvo,'effect.26569').count(),0,'unverified repeats per Seal');

  const twister=await view('Twister','sg-2774940f2530b967',boundIds[3],/Gem level 1.*65%.*Gem level 20.*171%.*Same-volley hit interval.*1 s/);
  assert.equal(await field(twister,'effect.21080').count(),signed?0:1,'same-volley interval appears in one source');
  await levels(twister,'attack',/65% of base/,/171% of base/);
  assert.match(await field(twister,'attack').locator('[data-level="10"]').innerText(),/119% of base/);

  await checkWidth();
  assert.deepEqual(errors,[]);
  console.log('PASS',engine,browser.version(),width,'px',JSON.stringify({signed,openerTop:start.top,restoredTop:end.top,hit:end.hit,focused:end.focused}));
 }finally{await context.close();}
}
(async()=>{
 const browser=await browserType.launch({executablePath});
 try{for(const width of [320,390,1920])await journey(browser,width);}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
