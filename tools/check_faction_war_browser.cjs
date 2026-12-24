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
former.flags={};delete former.weapon_ready_at;other.flags={HasWeapon:true,WeaponPreparing:true};
other.weapon_ready_at=initialWeapon.weapon_ready_at;
other.faction=other.faction==='Karui'?'Maraketh':'Karui';
const counts=s=>Object.fromEntries(['Karui','Ezomyte','Maraketh'].map(f=>[f,s.data.filter(c=>c.faction===f).length]));
const history=[earlier,first,second].map(s=>({at:s.meta.last_update,total:s.data.length,counts:counts(s)}));
const apiEndpoint='https://war-cache.example.test/api';
const staticEndpoint='https://raw.githubusercontent.com/kingofcasuals/kingofcasuals.github.io/faction-cache';
const json=(route,value,status=200,contentType='application/json')=>route.fulfill({status,contentType,headers:{'Access-Control-Allow-Origin':origin,'Cache-Control':'no-store'},body:JSON.stringify(value)});
async function noOverflow(p){const pair=await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]);assert.ok(pair[1]<=pair[0]+1,JSON.stringify(pair));}
async function waitText(p,selector,expected){await p.waitForFunction(([s,v])=>document.querySelector(s)?.textContent.includes(v),[selector,expected]);}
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
   await page.getByRole('button',{name:'Find weapon castle'}).click();
   await waitText(page,'#details','Castle #'+initialWeapon.index);
   assert.equal(await page.locator('#castle-select').inputValue(),String(initialWeapon.index));
   assert.equal(await page.locator('#castle-select').evaluate(e=>e===document.activeElement),true);
   await page.locator('#filters button[data-faction="Maraketh"]').click();
   assert.ok(await page.locator('#castle-select option').count()<first.data.length+1);
   assert.ok(await page.locator('#castle-select option[value="'+initialWeapon.index+'"]').count());
   await page.locator('#filters button[data-faction="all"]').click();
   await page.locator('#castle-select').selectOption(String(other.index));
   await waitText(page,'#details','Castle #'+other.index);
   await page.getByRole('button',{name:'Zoom in'}).click();await page.getByRole('button',{name:'Fit map'}).click();
   await page.locator('#map').focus();await page.keyboard.press('ArrowRight');await page.keyboard.press('+');
   await page.locator('#commanders').check();await page.locator('#frontiers').uncheck();
   await noOverflow(page);
   assert.ok(await page.locator('#map').evaluate(canvas=>canvas.width>0&&canvas.height>0&&canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some((x,i)=>i%4===3&&x>0)));
   if(width===1440){
    current=second;
    await page.clock.fastForward(301000);
    await waitText(page,'#event-status','Castle #'+other.index);
    assert.ok(latestCalls>=2,'automatic refresh did not fetch latest');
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
    fail=true;await page.clock.fastForward(16*60*1000);
    await waitText(page,'#status','Stale data');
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
