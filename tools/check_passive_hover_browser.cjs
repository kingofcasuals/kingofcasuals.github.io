const a=require('node:assert/strict'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{for(const touch of [false,true]){
 const c=await b.newContext({viewport:{width:touch?390:1280,height:900},hasTouch:touch,isMobile:touch}),p=await c.newPage(),errors=[],req=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>req.push(r.url()));
 await p.goto(new URL('passive-map/',process.argv[2]).href);
 const hover=p.locator('#planner-node-hover'), sidebar=p.locator('#node');
 const place=async id=>{await p.locator('#query').fill(String(id));await p.locator('#query').press('Enter');await p.locator('#results button').first().press('Enter');};
 const xy=async()=>{await p.locator('#map').scrollIntoViewIfNeeded();await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));const b=await p.locator('#map').boundingBox();return [b.x+b.width/2,b.y+b.height/2];};
 const start=async (id,{change=false}={})=>{if(change)await p.locator('#planner-choose').click();await p.getByRole('dialog',{name:'Choose your class'}).waitFor();await p.locator('#planner-class').selectOption(id);await p.locator('#planner-apply').press('Enter');await place(4739);};
 const count=()=>p.locator('#planner-summary .planner-pick').count();
 await start('1');a.equal(await count(),0);
 const [x,y]=await xy();
 if(touch){
  await p.touchscreen.tap(x,y);
  a.equal(await count(),1);a.ok(!await hover.isVisible());
 }else{
  const before=await sidebar.innerHTML(), headingFocus=await p.evaluate(()=>document.activeElement.outerHTML);
  const requests=req.length;
  await p.mouse.move(x,y);await hover.getByText('Spell and Minion Damage',{exact:true}).waitFor();
  await hover.getByText('10% increased Spell Damage',{exact:true}).waitFor();
  await hover.getByText('Minions deal 10% increased Damage',{exact:true}).waitFor();
  a.equal(await sidebar.innerHTML(),before);a.equal(await count(),0);
  a.equal(await p.evaluate(()=>document.activeElement.outerHTML),headingFocus);
  a.equal(req.length,requests);
  a.equal(await p.locator('canvas').count(),1);
  await p.mouse.down();a.ok(!await hover.isVisible());
  await p.mouse.move(x+40,y+31,{steps:5});await p.mouse.up();a.ok(!await hover.isVisible());a.equal(await count(),0);
  await start('7',{change:true});const [i,j]=await xy();await p.mouse.move(i,j);
  await hover.getByText('Spell Damage',{exact:true}).waitFor();
  a.equal(await hover.getByText('Minions deal 10% increased Damage',{exact:true}).count(),0);
  await p.mouse.move(0,0);a.ok(!await hover.isVisible());
  a.equal(await count(),0);
  // Same graph remains interactive; selecting once still allocates the selected Witch passive.
  await start('1',{change:true});const [k,l]=await xy();await p.mouse.click(k,l);a.equal(await count(),1);
  a.ok(!await hover.isVisible());a.match(await sidebar.innerText(),/Minions deal 10% increased Damage/);
 }
 await place('33904');
 const note='Mastery marker · No selectable effect in this preview.';
 await sidebar.getByText(note,{exact:true}).waitFor();
 a.ok(!await p.locator('#planner-allocate').isVisible());
 const previous=await count(),[mx,my]=await xy();
 if(touch)await p.touchscreen.tap(mx,my);
 else{await p.mouse.move(mx,my);await hover.getByText(note,{exact:true}).waitFor();await p.mouse.click(mx,my);}
 a.equal(await count(),previous);
 a.deepEqual(errors,[]);await c.close();console.log('PASS '+(touch?'390px touch no-hover':'1280px projected hover, no request/focus/spend, pan/click'));
 }}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
