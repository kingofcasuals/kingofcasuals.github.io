'use strict';
const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const baseline=process.env.GUIDE_TOUCH_BASELINE;
const engine=process.env.GUIDE_BROWSER||'chromium';
const widths=process.env.GUIDE_TEST_WIDTHS?.split(',').map(Number)||[280,320,390,1920];
(async()=>{for(const width of widths){
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{
 const touch=width<400,p=await browser.newPage({viewport:{width,height:touch?844:1080},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
 const allowed=[base,...(baseline?[new URL('/',baseline).href]:[])];
 await p.route('**/*',r=>allowed.some(x=>r.request().url().startsWith(x))?r.continue():r.abort());
 p.setDefaultTimeout(24000);
 const measure=summary=>summary.evaluate(e=>{
  const r=e.getBoundingClientRect(),s=getComputedStyle(e);
  return {w:r.width,h:r.height,display:s.display,marker:getComputedStyle(e,'::marker').content,list:s.listStyleType};
 });
 async function test(details,expected,video=false){
  const summary=details.locator(':scope > summary');
  const before=await measure(summary);
  if(touch)assert.ok(before.h>=44,JSON.stringify(before));
  if(expected){
   assert.equal(before.display,expected.display);
   assert.equal(before.marker,expected.marker);
   assert.equal(before.list,expected.list);
   if(!touch)assert.deepEqual(before,expected,'desktop native summary geometry unchanged');
  }
  if(await details.evaluate(e=>e.open))await summary.press('Enter');
  if(touch){
   await summary.scrollIntoViewIfNeeded();
   const q=await summary.evaluate(e=>{
    const r=e.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.bottom-3);
    return e.contains(document.elementFromPoint(x,y))?{x,y}:null;
   });
   assert.ok(q,'touch hit target includes lower padded edge');await p.touchscreen.tap(q.x,q.y);
  }else await summary.press('Enter');
  assert.equal(await details.evaluate(e=>e.open),true);
  if(video){
   assert.equal(await details.locator('video').count(),0,'opening disclosure neither mounts nor autoplays the clip');
   await p.evaluate(()=>{HTMLMediaElement.prototype.play=function(){
    this.dataset.explicitPlay='yes';return Promise.resolve();
   };});
   await details.getByRole('button',{name:'Play clip',exact:true}).press('Enter');
   const player=details.locator('video');
   await player.waitFor();
   assert.equal(await player.getAttribute('data-explicit-play'),'yes');
   await player.evaluate(e=>{const pause=e.pause.bind(e);e.pause=()=>{e.dataset.collapsePause='yes';pause();};});
  }
  await summary.press('Enter');
  assert.equal(await details.evaluate(e=>e.open),false);
  assert.equal(await summary.evaluate(e=>e===document.activeElement),true);
  if(video){
   const player=details.locator('video');
   await p.waitForFunction(e=>e.dataset.collapsePause==='yes',await player.elementHandle());
   assert.equal(await player.evaluate(e=>e.paused&&!e.autoplay&&e.preload==='none'),true);
  }
  await p.keyboard.press('Shift+Tab');await p.keyboard.press('Tab');
  assert.equal(await summary.evaluate(e=>e===document.activeElement&&e.matches(':focus-visible')),true);
  await p.keyboard.press('Space');
  assert.equal(await details.evaluate(e=>e.open),true);
  await p.keyboard.press('Space');
  assert.equal(await details.evaluate(e=>e.open),false);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  return before.h;
 }
 async function tips(url){
  await p.goto(new URL('#page=tips',url).href,{waitUntil:'domcontentloaded'});
  const page=p.locator('#page-tips.active');await page.waitFor();
  const group=page.locator('details.roll-box').filter({has:p.locator('#campaign-bonus-clip')});
  if(!(await group.evaluate(e=>e.open)))await group.locator(':scope > summary').press('Enter');
  return [page.locator('#campaign-bonus-clip'),page.locator('.published-work .reading-grid details').filter({hasText:'Older work (archive)'})];
 }
 if(width>280){
  const prior=baseline?await Promise.all((await tips(baseline)).map(e=>measure(e.locator(':scope > summary')))):[];
  const [clip,archive]=await tips(base);
  console.log('PASS',engine,width,'Tips clip and archive',await test(clip,prior[0],true),await test(archive,prior[1]));
 }
 async function planner(url){
  await p.goto(new URL('passive-map/',url).href,{waitUntil:'domcontentloaded'});
  await p.locator('#planner-class').selectOption({label:'Ranger'});
  await p.locator('#planner-apply').press('Enter');
  return p.locator('#planner-passive-details');
 }
 const old=baseline?await measure((await planner(baseline)).locator(':scope > summary')):null;
 const actions=await planner(base);
 console.log('PASS',engine,width,'Planner Actions',await test(actions,old));
 await p.locator('#query').fill('56651');
 await p.locator('#query').press('Enter');
 await p.locator('#results button').first().press('Enter');
 const allocate=p.locator('#planner-allocate');
 for(let i=0;i<12&&!(await allocate.evaluate(e=>e===document.activeElement));i++)await p.keyboard.press('Tab');
 assert.equal(await allocate.evaluate(e=>e===document.activeElement&&!e.disabled),true);
 await p.keyboard.press('Enter');
 await p.locator('#planner-summary').getByText('10% increased Projectile Damage',{exact:true}).first().waitFor();
 }finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1});
