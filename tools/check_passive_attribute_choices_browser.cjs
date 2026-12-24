async function checkVersion(archive){
const a=require('node:assert/strict'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
// Synthetic Shadow branch used by the desktop/phone gesture tests. It is not a player build.
const [rootPick,interior,leaf,otherStart,otherAttribute]=['52980','44343','55276','10364','55342'];
const synthetic=['4',null,null,[interior,rootPick,leaf],[[interior,'i'],[leaf,'i']],'i'];
const link='#build=2.'+(archive?'367fdb33de88dbc23712f27d787c1f716a5d7813d4e86d26bcfc126e880587d5':'e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a')+'.'+Buffer.from(JSON.stringify(synthetic)).toString('base64url');
return (async()=>{const b=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
for(const width of [390,1280]){
 const touch=width===390,p=await b.newPage({viewport:{width,height:touch?640:850},isMobile:touch,hasTouch:touch});
 const q=id=>p.locator('#'+id),url=new URL(archive?'passive-map/'+'preview-1.0.0.html':'passive-map/',process.argv[2]).href;
 await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async v=>{window.rawBuild=v;}}}));
 await p.goto(url+link);await q('planner-summary').getByText('Shadow',{exact:true}).waitFor();
 const select=async id=>{await q('query').fill(id);await q('query').press('Enter');await q('results').locator('[data-node-id="'+id+'"]').press('Enter');};
 const attr=()=>p.locator('.planner-attribute-choice').getAttribute('data-attribute');
 const expect=async (key,used)=>{await p.waitForFunction(({key,used})=>document.querySelector('.planner-attribute-choice')?.dataset.attribute===key&&document.querySelectorAll('#planner-summary .planner-pick').length===used,{key,used});a.equal(await attr(),key);};
 const centerTap=async()=>{await q('map').scrollIntoViewIfNeeded();await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));const g=await q('map').boundingBox(),x=g.x+g.width/2,y=g.y+g.height/2;if(touch)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);};
 const choose=async key=>{const target=p.locator('[data-attribute-pick="'+key+'"]');if(touch)await target.tap();else{await target.focus();await p.keyboard.press('Enter');}a.equal(await target.getAttribute('aria-pressed'),'true');a.ok(await target.evaluate(el=>el===document.activeElement));};
 await select(leaf);await expect('i',3);
 for(const [key,used] of [['',2],['s',3],['d',3],['i',3],['',2]]){await centerTap();await expect(key,used);}
 a.equal(await q('planner-allocate').textContent(),'Allocate Strength');
 await select(rootPick);await select(leaf);a.equal(await q('planner-allocate').textContent(),'Allocate Intelligence','moving away ends the same-leaf cycle');
 await choose('d');await expect('d',3);
 await select(interior);a.ok(await q('planner-refund').isDisabled());await choose('s');await expect('s',3);a.ok(await q('planner-refund').isDisabled());
 await q('planner-copy-build').click();const copied=await p.evaluate(()=>window.rawBuild);
 const actual=JSON.parse(Buffer.from(new URL(copied).hash.split('.')[2],'base64url').toString());
 a.deepEqual(actual,['4',null,null,[interior,rootPick,leaf],[[interior,'s'],[leaf,'d']],'s']);
 await p.goto(url+link);await select(leaf);await expect('i',3);await centerTap();await expect('',2);
 await p.reload();await q('planner-summary').getByText('Shadow',{exact:true}).waitFor();await select(leaf);a.equal(await q('planner-allocate').textContent(),'Allocate Intelligence','reload clears ephemeral cycle resume');
 await select(otherStart);await q('planner-allocate').click();await select(otherAttribute);a.equal(await q('planner-allocate').textContent(),'Allocate Intelligence','another new node retains global default');
 await centerTap();await expect('i',4);
 await select('722');for(const key of ['s','d','i'])a.ok(await p.locator('[data-attribute-pick="'+key+'"]').isDisabled(),'no direct auto-add to disconnected node');
 console.log('PASS',width,'synthetic leaf I→blank→S→D→I, selection/reload reset, other node defaults I, atomic copyable choice, connected internal guard');
 await p.close();
}
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});

}
(async()=>{for(const archive of [true,false]){console.log("Planner version",archive?"1.0 archive":"1.0.1 current");await checkVersion(archive);if(process.exitCode)break;}})().catch(e=>{console.error(e);process.exitCode=1;});
