const assert=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await pw.chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{for(const [w,h] of [[390,844],[1920,1080],[2560,1440]]){
 const p=await b.newPage({viewport:{width:w,height:h},hasTouch:w===390});const q=id=>p.locator('#'+id);
 await p.goto(new URL('/passive-map/',process.argv[2]).href);await q('planner-class').selectOption('2');await q('planner-apply').click();
 await q('planner-summary').waitFor();
 const picked=q('planner-summary').locator('[data-key=picked]'),totals=q('planner-summary').locator('[data-key=totals]');
 assert(await totals.evaluate(e=>e.open));assert(!(await picked.evaluate(e=>e.open)));
 await q('query').fill('56651');await q('query').press('Enter');await q('results').locator('button').first().press('Enter');
 assert(await q('planner-passive-details').evaluate(e=>e.open));await q('planner-allocate').press('Enter');
 await totals.getByText('10% increased Projectile Damage',{exact:true}).waitFor();
 await q('query').fill('35234');await q('query').press('Enter');await q('results').locator('button').first().press('Enter');await q('planner-allocate').press('Enter');
 await totals.getByText('20% increased Projectile Damage',{exact:true}).waitFor();
 assert(!(await picked.evaluate(e=>e.open)));
 assert(await q('planner-summary').evaluate(e=>e.nextElementSibling.id==='planner-passive-details'));
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const screen=await q('map').evaluate(e=>getComputedStyle(e.closest('.screen')).backgroundImage);
 assert.match(screen,/ggg-shadow\.[a-f0-9]{64}\.webp/);
 let backdrop=(await p.request.get(new URL(screen.match(/https?:[^"')]+ggg-shadow[^"')]+/)[0]).href));assert(backdrop.ok());
 const map=q('map'),box=await map.boundingBox();assert(w===390?box.width>=350:box.width>w*.7);
 if(w!==390){
  await map.focus();const zoom=q('zoom-level'),baseline=await zoom.textContent();
  const prevented=await map.evaluate(c=>{
   const dispatch=(event)=>!c.dispatchEvent(event);
   const key=(key,mods)=>dispatch(new KeyboardEvent('keydown',{key,...mods,cancelable:true,bubbles:true}));
   const wheel=(mods)=>dispatch(new WheelEvent('wheel',{deltaY:-120,...mods,cancelable:true,bubbles:true}));
   return [key('=',{ctrlKey:true}),key('-', {metaKey:true}),key('ArrowLeft',{altKey:true}),wheel({ctrlKey:true}),wheel({metaKey:true})];
  });
  assert.deepEqual(prevented,[false,false,false,false,false]);
  assert.equal(await zoom.textContent(),baseline);
  assert(await map.evaluate(c=>!c.dispatchEvent(new WheelEvent('wheel',{deltaY:-240,cancelable:true,bubbles:true}))));
  await p.waitForFunction(before=>document.querySelector('#zoom-level').textContent!==before,baseline);
 }
 const clicks=async n=>{for(let i=0;i<n;i++)await map.press('+');};
 await clicks(18);await p.waitForTimeout(100);const max=parseFloat(await q('zoom-level').textContent());
 assert(max>5);await clicks(4);assert.equal(parseFloat(await q('zoom-level').textContent()),max);
 // A center pixel crop can stay empty at maximum zoom even when the camera moves.
 // Recenter a known node and measure the actual selected-node circle in canvas coordinates.
 await map.evaluate(c=>{
  const ctx=c.getContext('2d'),arc=ctx.arc;
  ctx.arc=function(x,y,r,...rest){
   // Selected ordinary frame at the cap is 29 px plus its 5 px halo.
   if(r===34)c.dataset.qaSelectedNode=JSON.stringify([x,y]);
   return arc.call(this,x,y,r,...rest);
  };
 });
 await q('query').fill('35234');await q('query').press('Enter');
 await q('results').locator('button').first().press('Enter');
 const center=await p.waitForFunction(()=>{
  const c=document.querySelector('#map'),[x,y]=JSON.parse(c.dataset.qaSelectedNode||'[]'),r=c.getBoundingClientRect();
  return Math.abs(x-r.width/2)<1&&Math.abs(y-r.height/2)<1?[x,y]:null;
 }).then(h=>h.jsonValue());
 await map.press('ArrowRight');
 await p.waitForFunction(([x,y])=>{
  const [nx,ny]=JSON.parse(document.querySelector('#map').dataset.qaSelectedNode||'[]');
  return Math.abs(nx-(x-70))<1&&Math.abs(ny-y)<1;
 },center);
 console.log('PASS',w,h,'canvas',Math.round(box.width),Math.round(box.height),'max',max);await p.close();
 }}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
