async function checkVersion(archive){
const a=require('node:assert/strict'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {observePlannerNativeTap,reportPlannerNativeTap}=require('./observe_planner_native_tap.cjs');
return (async()=>{const b=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{for(const touch of [false,true]){
 const p=await b.newPage({viewport:{width:touch?390:1280,height:900},hasTouch:touch,isMobile:touch});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const measured=[];await observePlannerNativeTap(p);try{
 const base=new URL(archive?'passive-map/'+'preview-1.0.0.html':'passive-map/',process.argv[2]).href, box=p.getByRole('dialog',{name:'Choose your class'});
 const q=id=>p.locator('#'+id), pane=q('node');
 const picks=()=>q('planner-summary').locator('.planner-pick').count();
 await p.goto(base);await box.waitFor();
 a.equal(await p.evaluate(()=>document.activeElement.id),'planner-class');
 a.equal(await q('planner-base-budget').count(),0);a.equal(await q('planner-asc-budget').count(),0);
 await p.keyboard.press('Escape');a.ok(!await box.isVisible());
 await p.waitForFunction(()=>document.activeElement.id==='planner-choose');
 await q('planner-choose').press('Enter');await box.waitFor();
 await q('planner-class').selectOption('1');await q('planner-ascendancy').selectOption('Witch2');await q('planner-apply').press('Enter');
 a.ok(!await box.isVisible());a.equal(await pane.locator('h2').textContent(),'Witch starting point');
 a.equal(await pane.getByRole('button',{name:'Blood Mage',exact:true}).count(),0,'do not display main-to-Ascendancy layout tether');
 a.equal(await pane.getByRole('button',{name:'Energy Shield',exact:true}).count(),1);
 a.ok(!(await p.getByText('Sources: Path of Building and PoE2DB glossary.',{exact:true}).count()));
 const show=async id=>{await q('query').fill(String(id));await q('query').press('Enter');await q('results').locator('button').first().press('Enter');};
 const click=async()=>{await q('map').scrollIntoViewIfNeeded();const r=await q('map').boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;measured.push({x,y,rect:r});if(measured.length>24)measured.shift();
   if(touch)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);};
 await show(44871);await click();a.equal(await picks(),1);
 await show(56216);a.equal(await pane.locator('h2').textContent(),'Attribute');
 await pane.getByText('+5 to any Attribute',{exact:true}).waitFor();
 const chooser=(touch?q('planner-map-attribute'):pane).locator('#planner-attribute-chooser');
 const checkAttribute=async (key,caption)=>{
  const status=chooser.locator('[data-attribute]');
  await status.and(p.getByText(caption,{exact:true})).waitFor();
  a.equal(await q('planner-attribute-chooser').count(),1);
  a.equal(await p.locator('[data-attribute]').count(),1);
  a.equal(await status.getAttribute('data-attribute'),key);
  const group=chooser.getByRole('group',{name:'Choose Attribute',exact:true});
  a.equal(await p.locator('[data-attribute-pick]').count(),3);
  for(const [code,name] of [['s','Strength'],['d','Dexterity'],['i','Intelligence']]){
   const button=group.getByRole('button',{name,exact:true});
   a.ok(await button.isVisible());
   a.equal(await button.getAttribute('data-attribute-pick'),code);
   a.equal(await button.getAttribute('aria-pressed'),String(code===key));
  }
 };
 await checkAttribute('','Unallocated · next pick: Strength');
 await click();a.equal(await picks(),2);await pane.getByText('+5 to Strength',{exact:true}).waitFor();
 await checkAttribute('s','Selected: Strength');
 await click();a.equal(await picks(),2);await pane.getByText('+5 to Dexterity',{exact:true}).waitFor();
 await checkAttribute('d','Selected: Dexterity');
 await click();a.equal(await picks(),2);await pane.getByText('+5 to Intelligence',{exact:true}).waitFor();
 await checkAttribute('i','Selected: Intelligence');
 await show(9485);await click();a.equal(await picks(),3);await pane.getByText('+5 to Intelligence',{exact:true}).waitFor();
 await show(56216);await click();a.equal(await picks(),3);await pane.getByText('+5 to Strength',{exact:true}).waitFor();a.match(await q('planner-action-status').textContent(),/stays allocated/);
 await click();await click();await pane.getByText('+5 to Intelligence',{exact:true}).waitFor();
 await show(9485);await click();await show(56216);await click();a.equal(await picks(),1);
 await show(9485);await q('planner-preview-route').press('Enter');a.equal(await picks(),1);
 a.deepEqual(await q('planner-route-steps').locator('li').allTextContents(),['Attribute · +5 Intelligence','Attribute · +5 Intelligence']);
 await q('planner-confirm-route').press('Enter');a.equal(await picks(),3);
 await q('planner-asc-start').press('Enter');a.equal(await pane.locator('h2').textContent(),'Blood Mage starting point');
 a.equal(await pane.getByRole('button',{name:'WITCH',exact:true}).count(),0);
 a.match(await q('planner-summary').innerText(),/3 used/);
 a.match(await q('planner-summary').innerText(),(archive?/0 \/ 8 · preview cap/:/0 \/ 8 · 1\.0 planning budget/));
 const digest=''+(archive?'367fdb33de88dbc23712f27d787c1f716a5d7813d4e86d26bcfc126e880587d5':'e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a')+'';
 // Keep regular allocation and exact color while dropping both types of old Ascendancy pick.
 await show(8415);await q('planner-allocate').click();await show(3165);await q('planner-allocate').click();a.equal(await picks(),5);
 await q('planner-choose').click();await q('planner-ascendancy').selectOption('Witch1');
 await q('planner-choice-status').getByText(/refunds your Ascendancy picks/).waitFor();
 await q('planner-choose-cancel').click();a.equal(await picks(),5);
 await q('planner-choose').click();await q('planner-ascendancy').selectOption('Witch1');await q('planner-apply').click();
 a.equal(await picks(),3);a.equal(await pane.locator('h2').textContent(),'Witch starting point');
 a.match(await q('planner-summary').innerText(),(archive?/0 \/ 8 · preview cap/:/0 \/ 8 · 1\.0 planning budget/));
 await show(56216);await pane.getByText('+5 to Intelligence',{exact:true}).waitFor();
 await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async x=>{window.sharedURL=x}},configurable:true}));
 await q('planner-copy-build').click();await p.waitForFunction(()=>Boolean(window.sharedURL));
 const url=await p.evaluate(()=>window.sharedURL),fresh=await b.newPage({viewport:{width:touch?390:1280,height:900},hasTouch:touch,isMobile:touch});
 await fresh.goto(url);await fresh.getByText((archive?'Linked build loaded · GGG 1.0 preview.':'Linked build loaded · GGG 1.0.1 tree export.'),{exact:true}).waitFor();
 a.equal(await fresh.locator('#planner-summary .planner-pick').count(),3);
 await fresh.locator('#planner-summary details[data-key=picked] summary').press('Enter');
 for(const id of [56216,9485]){
  const button=fresh.locator('#planner-summary .planner-pick [data-planner-focus="node:'+id+'"]');
  a.equal(await button.getAttribute('aria-label'),'Highlight Attribute · Intelligence (node '+id+') on map');
  a.match(await button.locator('xpath=ancestor::li[1]').innerText(),/\+5 to Intelligence/);
 }
 await fresh.close();
 await q('planner-choose').click();await q('planner-ascendancy').selectOption('');await q('planner-apply').click();a.equal(await picks(),3);
 await q('planner-choose').click();await q('planner-ascendancy').selectOption('Witch2');await q('planner-apply').click();a.equal(await picks(),3);
 const v1='#build=1.'+digest+'.'+Buffer.from(JSON.stringify(['1','Witch2',1,['44871']])).toString('base64url');
 await p.goto(base+'?legacy=1'+v1);await p.getByText((archive?'Linked build loaded · GGG 1.0 preview.':'Linked build loaded · GGG 1.0.1 tree export.'),{exact:true}).waitFor();
 a.ok(!await box.isVisible());a.equal(await picks(),1);
 await show(56216);await click();a.equal(await picks(),2,'legacy budget must not impose old limit on ordinary allocations');
 a.deepEqual(errors,[]);
 await p.close();console.log('PASS '+(touch?'390px touch':'1280px mouse')+' native chooser cancel/keyboard, exact start, no tethers, Witch Attribute direct add/refund/route, cap, legacy build');
 }catch(error){await reportPlannerNativeTap(p,measured);throw error;}
 }}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});

}
(async()=>{for(const archive of [true,false]){console.log("Planner version",archive?"1.0 archive":"1.0.1 current");await checkVersion(archive);if(process.exitCode)break;}})().catch(e=>{console.error(e);process.exitCode=1;});
