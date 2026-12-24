'use strict';
const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs');
const path=require('node:path');
const engine=process.env.GUIDE_BROWSER||'chromium';
const base=new URL('/',process.argv[2]).href;
const origin=new URL(base).origin;
const raw=JSON.parse(fs.readFileSync(path.join(__dirname,'../docs/poe2/faction-war/snapshot.json'),'utf8'));
const first=structuredClone(raw),second=structuredClone(raw),earlier=structuredClone(raw);
earlier.meta.last_update=new Date(Date.parse(first.meta.last_update)-1000).toISOString();
const initialWeapon=first.data.find(c=>c.flags.HasWeapon),other=second.data.find(c=>c.index!==initialWeapon.index);
const initialTime=Date.parse(first.meta.last_update)+1000;
second.meta.last_update=new Date(initialTime+300000).toISOString();
const former=second.data.find(c=>c.index===initialWeapon.index);
former.flags={};delete former.weapon_ready_at;other.flags={WeaponPrepared:true};
other.weapon_ready_at=initialWeapon.weapon_ready_at;
other.faction=other.faction==='Karui'?'Maraketh':'Karui';
const counts=s=>Object.fromEntries(['Karui','Ezomyte','Maraketh'].map(f=>[f,s.data.filter(c=>c.faction===f).length]));
const history=[earlier,first,second].map(s=>({at:s.meta.last_update,total:s.data.length,counts:counts(s)}));
const apiEndpoint='https://war-cache.example.test/api';
const staticEndpoint='https://raw.githubusercontent.com/kingofcasuals/kingofcasuals.github.io/faction-cache';
const json=(route,value,status=200,contentType='application/json')=>route.fulfill({status,contentType,headers:{'Access-Control-Allow-Origin':origin,'Cache-Control':'no-store'},body:JSON.stringify(value)});
async function noOverflow(p){const pair=await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]);assert.ok(pair[1]<=pair[0]+1,JSON.stringify(pair));}
async function waitText(p,selector,expected){await p.waitForFunction(([s,v])=>document.querySelector(s)?.textContent.includes(v),[selector,expected]);}
async function fitPoint(p,snapshot,id){
 const c=snapshot.data.find(x=>x.index===id),xs=snapshot.data.map(x=>x.block_x),ys=snapshot.data.map(x=>x.block_y);
 assert.ok(c,id);
 const bounds={minX:Math.min(...xs),maxX:Math.max(...xs),minY:Math.min(...ys),maxY:Math.max(...ys)};
 await p.waitForFunction(()=>{const n=document.querySelector('#map'),r=n.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);return n.width===Math.max(1,Math.round(r.width*d))&&n.height===Math.max(1,Math.round(r.height*d));});
 return p.locator('#map').evaluate((canvas,{c,bounds})=>{
  const rect=canvas.getBoundingClientRect(),{minX,maxX,minY,maxY}=bounds;
  const scale=Math.max(1,Math.min((rect.width-42)/Math.max(1,maxX-minX),(rect.height-42)/Math.max(1,maxY-minY)));
  const x=rect.width/2+(c.block_x-(minX+maxX)/2)*scale,y=rect.height/2-(c.block_y-(minY+maxY)/2)*scale;
  const radius=(document.querySelector('#commanders').checked?Math.min(19,5+Math.log2(1+c.commanders)):6)+5;
  const dpr=Math.min(devicePixelRatio||1,2),ctx=canvas.getContext('2d');
  const sx=Math.max(0,Math.floor((x-radius-3)*dpr)),sy=Math.max(0,Math.floor((y-radius-3)*dpr));
  const ex=Math.min(canvas.width,Math.ceil((x+radius+3)*dpr)),ey=Math.min(canvas.height,Math.ceil((y+radius+3)*dpr));
  if(ex<=sx||ey<=sy)return {x:rect.left+x,y:rect.top+y,pixels:0,radius,inside:false};
  const im=ctx.getImageData(sx,sy,ex-sx,ey-sy);let pixels=0;
  for(let i=0;i<im.data.length;i+=4){
   const px=sx+(i/4)%im.width+.5,py=sy+Math.floor(i/4/im.width)+.5;
   if(Math.abs(Math.hypot(px/dpr-x,py/dpr-y)-radius)>2.5)continue;
   if(im.data[i]>=245&&im.data[i+1]>=210&&im.data[i+1]<=235&&im.data[i+2]>=140&&im.data[i+2]<=170&&im.data[i+3]>=250)pixels++;
  }
  return {x:rect.left+x,y:rect.top+y,pixels,radius,inside:x>=0&&x<=rect.width&&y>=0&&y<=rect.height};
 },{c,bounds});
}
async function fullscreenInspection(p,other,alternate,width){
 const fullscreen=p.getByRole('button',{name:'Fullscreen',exact:true});
 const supported=await p.evaluate(()=>document.fullscreenEnabled);
 if(!supported){assert.equal(await fullscreen.isVisible(),false);console.log('Fullscreen unsupported',engine,width);return;}
 await fullscreen.click();
 await p.waitForFunction(()=>!!document.fullscreenElement?.classList.contains('map-layout'));
 assert.ok(await p.evaluate(()=>['map','details','castle-select'].every(id=>document.fullscreenElement.contains(document.getElementById(id)))));
 await p.locator('#castle-select').selectOption(String(alternate.index));
 await waitText(p,'#details h3','Castle #'+alternate.index);
 assert.equal(await p.locator('#castle-select').inputValue(),String(alternate.index));
 await p.locator('#castle-select').selectOption(String(other.index));
 await waitText(p,'#details h3','Castle #'+other.index);
 const heading=p.locator('#details h3').first();await heading.scrollIntoViewIfNeeded();
 assert.ok(await heading.evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));}),'selected detail heading reachable inside fullscreen');
 assert.ok(await p.evaluate(()=>document.fullscreenElement.scrollWidth<=document.fullscreenElement.clientWidth+1));
 await p.getByRole('button',{name:'Exit fullscreen',exact:true}).click();
 await p.waitForFunction(()=>document.fullscreenElement===null);
 assert.equal(await p.locator('#castle-select').inputValue(),String(other.index));
 assert.equal(await heading.innerText(),'Castle #'+other.index+' · '+other.faction);
 console.log('Fullscreen inspection passed',engine,width);
 return true;
}
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE||undefined});
 try{
  for(const width of [320,390,1440]){
   const page=await browser.newPage({viewport:{width,height:width<400?844:1000},hasTouch:width<400,reducedMotion:'reduce'});
   const staticMode=width!==320,endpoint=staticMode?staticEndpoint:apiEndpoint;
   const type=staticMode?'text/plain; charset=utf-8':'application/json';
   let current=first,fail=false,latestCalls=0,archiveCalls=0;const errors=[],requests=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
   await page.route('**/*',r=>{
    const u=r.request().url();
    if(u===base+'faction-war/runtime.json')return json(r,staticMode?{endpoint,transport:'github-static'}:{endpoint});
    if(u===endpoint+(staticMode?'/latest.json':'/latest')){latestCalls++;return json(r,fail?{error:'unavailable'}:current,fail?503:200,type);}
    if(u===endpoint+(staticMode?'/history.json':'/history'))return json(r,history,200,type);
    if(staticMode&&u.startsWith(endpoint+'/snapshots/')){archiveCalls++;const frame=[earlier,first,second].find(s=>u===endpoint+'/snapshots/'+s.meta.last_update.replaceAll(':','-')+'.json');return json(r,frame||{},frame?200:404,type);}
    if(u.startsWith(endpoint+'/snapshot?at=')){const at=new URL(u).searchParams.get('at');const frame=[earlier,first,second].find(s=>s.meta.last_update===at);return json(r,frame||{},frame?200:404);}
    return u.startsWith(base)?r.continue():r.abort();
   });
   await page.clock.install({time:new Date(initialTime)});
   await page.goto(base+'faction-war/',{waitUntil:'domcontentloaded'});
   await waitText(page,'#status','Latest cached GGG data');
   assert.equal(latestCalls,1);
   await noOverflow(page);
   assert.equal(await page.locator('#stats .stat').count(),3);
   assert.equal(await page.locator('#castle-select option').count(),first.data.length+1);
   await page.getByRole('button',{name:'Fit map'}).click();
   const initialRing=await fitPoint(page,first,initialWeapon.index);
   assert.ok(initialRing.pixels>=4,JSON.stringify({width,phase:'initial weapon',initialRing}));
   await page.getByRole('button',{name:'Find weapon castle'}).click();
   await waitText(page,'#details','Castle #'+initialWeapon.index);
   assert.equal(await page.locator('#castle-select').inputValue(),String(initialWeapon.index));
   assert.equal(await page.locator('#castle-select').evaluate(e=>e===document.activeElement),true);
   await page.locator('#filters button[data-faction="Maraketh"]').click();
   assert.ok(await page.locator('#castle-select option').count()<first.data.length+1);
   assert.ok(await page.locator('#castle-select option[value="'+initialWeapon.index+'"]').count());
   await page.getByRole('button',{name:'Fit map'}).click();
   const filteredRing=await fitPoint(page,first,initialWeapon.index);
   assert.ok(filteredRing.pixels>=4,JSON.stringify({width,phase:'filtered weapon',filteredRing}));
   await page.locator('#filters button[data-faction="all"]').click();
   await page.getByRole('button',{name:'Fit map'}).click();
   await page.locator('#map').scrollIntoViewIfNeeded();
   const point=await fitPoint(page,first,other.index);
   assert.ok(point.inside&&point.x>=0&&point.x<width&&point.y>=0&&point.y<(width<400?844:1000),JSON.stringify({width,point}));
   if(width<400)await page.touchscreen.tap(point.x,point.y);else await page.mouse.click(point.x,point.y);
   await waitText(page,'#details h3','Castle #'+other.index);
   assert.equal(await page.locator('#castle-select').inputValue(),String(other.index),'native map pointer selects exact castle');
   await page.locator('#castle-select').selectOption(String(initialWeapon.index));
   await waitText(page,'#details h3','Castle #'+initialWeapon.index);
   assert.equal(await page.locator('#castle-select').inputValue(),String(initialWeapon.index));
   await page.locator('#castle-select').selectOption(String(other.index));
   await waitText(page,'#details','Castle #'+other.index);
   await page.getByRole('button',{name:'Zoom in'}).click();await page.getByRole('button',{name:'Fit map'}).click();
   await page.locator('#map').focus();await page.keyboard.press('ArrowRight');await page.keyboard.press('+');
   await page.locator('#commanders').check();await page.locator('#frontiers').uncheck();
   await noOverflow(page);
   assert.ok(await page.locator('#map').evaluate(canvas=>canvas.width>0&&canvas.height>0&&canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some((x,i)=>i%4===3&&x>0)));
   const fullscreenPassed=await fullscreenInspection(page,first.data.find(c=>c.index===other.index),first.data.find(c=>c.index===initialWeapon.index),width);
   if(width===1440){
    if(engine==='chromium')assert.equal(fullscreenPassed,true,'full Chromium must exercise actual fullscreen inspection');
    const neighborId=first.data.find(c=>c.index===other.index).adjacent_castle_indices[0];
    const neighbor=page.locator('#details button[data-castle-neighbor="'+neighborId+'"]');
    await neighbor.focus();await neighbor.scrollIntoViewIfNeeded();
    assert.ok(await neighbor.evaluate(el=>document.activeElement===el),'exact neighbor focused before auto refresh');
    current=second;
    await page.clock.fastForward(301000);
    await waitText(page,'#event-status','Castle #'+other.index);
    await waitText(page,'#event-status','prepared (source flag)');
    assert.ok(latestCalls>=2,'automatic refresh did not fetch latest');
    await waitText(page,'#details h3','Castle #'+other.index+' · '+other.faction);
    assert.equal(await page.locator('#castle-select').inputValue(),String(other.index));
    assert.ok(await neighbor.evaluate(el=>{const r=el.getBoundingClientRect();return document.activeElement===el&&r.top>=0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));}),'auto refresh retains exact visible neighbor focus');
    await page.getByRole('button',{name:'Fit map'}).click();
    const movedRing=await fitPoint(page,second,other.index),formerRing=await fitPoint(page,second,initialWeapon.index);
    assert.ok(Math.hypot(movedRing.x-formerRing.x,movedRing.y-formerRing.y)>movedRing.radius+formerRing.radius+6,JSON.stringify({movedRing,formerRing}));
    assert.ok(movedRing.pixels>=4&&formerRing.pixels===0,JSON.stringify({width,phase:'relocated weapon',movedRing,formerRing}));
    await page.getByRole('button',{name:'Find weapon castle'}).click();
    await waitText(page,'#details',other.faction);
    await page.locator('#load-history').click();
    await waitText(page,'#history-status','Shared source observations');
    await page.locator('#history-select').selectOption(earlier.meta.last_update);
    await waitText(page,'#view-label','Historical observation');
    assert.equal(archiveCalls,1,'shared historical file must be fetched when absent locally');
    await page.locator('#history-select').selectOption(first.meta.last_update);
    await page.waitForFunction(at=>document.querySelector('#history-select').value===at,first.meta.last_update);
    await page.locator('#live').click();await waitText(page,'#view-label','Latest available');
    await waitText(page,'#changes','Observed ownership changes');
    // Distinct event time: generic source weapon remains inspectable, but no false December 26 match.
    const wrong=structuredClone(second);wrong.meta.last_update=new Date(Date.parse(second.meta.last_update)+300000).toISOString();
    wrong.data.find(c=>c.index===other.index).weapon_ready_at='2026-12-27T19:00:00Z';
    current=wrong;await page.clock.fastForward(301000);await waitText(page,'#event-status','Featured castle not yet identified');
    assert.equal(await page.locator('#find-weapon').isEnabled(),false);
    await page.locator('#castle-select').selectOption(String(other.index));await waitText(page,'#details','Weapon flag present');
    const ruined=structuredClone(second);ruined.meta.last_update=new Date(Date.parse(wrong.meta.last_update)+300000).toISOString();
    ruined.data.find(c=>c.index===other.index).flags.Destroyed=true;
    current=ruined;await page.clock.fastForward(301000);await waitText(page,'#stats','1 destroyed');
    assert.equal(await page.locator('#find-weapon').isEnabled(),false);
    await page.locator('#castle-select').selectOption(String(other.index));await waitText(page,'#details','Destroyed');
    assert.ok(!(await page.locator('#details').innerText()).includes('Weapon flag present'));
    const restored=structuredClone(second);restored.meta.last_update=new Date(Date.parse(ruined.meta.last_update)+300000).toISOString();
    current=restored;await page.clock.fastForward(301000);await waitText(page,'#event-status','Castle #'+other.index);
    fail=true;await page.clock.fastForward(16*60*1000);
    await waitText(page,'#status','Stale data');
    await waitText(page,'#event-status','current control unconfirmed');
    assert.equal(await page.locator('#find-weapon').isEnabled(),false);
    await waitText(page,'#status','Refresh failed');
    await waitText(page,'#event-status','Castle #'+other.index);
    assert.ok(!requests.some(u=>/\/assets\/(?:ledger|guide)\./.test(u)),'standalone page fetched guide ledger');
    await page.reload({waitUntil:'domcontentloaded'});await waitText(page,'#status','Refresh failed');
    await waitText(page,'#event-status','Castle #'+other.index); // retained local latest, not earlier bundled seed.
   }
   assert.deepEqual(errors,[]);await page.close();
  }
  const nav=await browser.newPage({viewport:{width:1280,height:900}});
  await nav.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await nav.goto(base,{waitUntil:'domcontentloaded'});
  const home=nav.locator('#page-overview.active a[href="./faction-war/"]');await home.waitFor();await home.click();
  await nav.getByRole('heading',{name:'Faction War',exact:true}).waitFor();
  await waitText(nav,'#status','Refresh failed');
  await waitText(nav,'#status','Scheduled cache');
  await nav.goto(base+'#page=media',{waitUntil:'domcontentloaded'});
  await nav.locator('#page-media.active a[href="./faction-war/"]').waitFor();
  await nav.close();
  console.log('PASS: faction map at 320/390/1440px, keyboard, filters, weapon relocation, automatic ownership refresh, history, failed/stale cache, reload persistence, and Home/Media links.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
