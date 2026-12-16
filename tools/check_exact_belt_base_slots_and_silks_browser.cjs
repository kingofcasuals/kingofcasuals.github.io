'use strict';
const assert=require('node:assert/strict'),exe=process.env.GUIDE_BROWSER_EXECUTABLE;
const home=new URL('/',process.argv[2]).href,e=process.env.GUIDE_BROWSER||'chromium';
(async()=>{
 const b=await require(process.env.PLAYWRIGHT_MODULE||'playwright')[e].launch(exe?{executablePath:exe}:{});
 try{for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:850}});
  await p.route('**/*',r=>r.request().url().startsWith(home)?r.continue():r.abort());
  const open=async id=>{
   await p.goto(home+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const pane=p.locator('[id="item-panel-'+id+'"]');await pane.waitFor();
   await pane.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});return pane;
  };
  for(const base of ['double','utility','fine','long','wide','heavy','linen','rawhide','mail','ornate','plate','loaded']){
   const q=await open('base:'+base+'-belt:regular'), note=q.locator('[data-item-exact-base-charm-slots]');
   assert.equal(await note.count(),1,base);
   assert.match(await note.innerText(),base==='loaded'?/^Built-in Charm Slots: 1–2 on this base reference\./:/^Built-in Charm Slots: 1–2\./);
   assert.equal(await note.locator('a').getAttribute('href'),'https://vaal.tools/items/belt_'+base+'_belt/');
   assert.equal(await q.locator('[data-current-named-belt-slots]').count(),0);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,base);
  }
  for(const base of ['stalking','invoking','forking','sinew']){
   const q=await open('base:'+base+'-belt:regular');
   assert.equal(await q.locator('[data-item-exact-base-charm-slots]').count(),0,base);
   assert.match(await q.innerText(),/Has 1 Charm Slot/,base);
  }
  for(const id of ['unique:belmund-s-bandolier:regular','unique:waistgate:regular','base:heavy-belt-runic-ward-overflow:runemastered']){
   const q=await open(id);assert.equal(await q.locator('[data-item-exact-base-charm-slots]').count(),0,id);
  }
  const q=await open('unique:silks-of-veneration:regular');
  const old=q.locator('[data-item-historical-source-block]').filter({hasText:'GGG 0.4.0 notes'});
  assert.equal(await old.count(),1);
  assert.match(await old.innerText(),/newly obtained copies gained 150–200% increased Energy Shield and lost \+10–20% to all Elemental Resistances[\s\S]*already owned kept the old Resistance bonus and did not gain the Energy Shield modifier/);
  assert.equal(await old.getByRole('link').getAttribute('href'),'https://www.pathofexile.com/forum/view-thread/3883495#:~:text=Silks%20of%20Veneration%20now');
  assert.equal(await q.locator('[data-item-exact-base-charm-slots],[data-current-projected-tooltip],[data-item-weapon-native]').count(),0);
  assert.doesNotMatch(await q.innerText(),/Arcane Surge|[Ee]lemental [Ii]nfusion|Requires Level (67|73)/);
  for(const id of ['forbidden-gaze','the-deepest-tower','the-wailing-wall']){
   const card=await open('unique:'+id+':regular'),note=card.locator('[data-historical-withdrawal]');
   const url='https://www.pathofexile.com/forum/view-thread/3826682#:~:text=The%20following%20Uniques%20can%20no%20longer%20drop';
   assert.equal(await note.count(),1,id);
   assert.match(await note.innerText(),/^GGG stopped this item from dropping in 0\.3\.0\. This older record does not establish 1\.0 availability\./);
   assert.equal(await note.locator('a').getAttribute('href'),url);
   assert.equal(await card.locator('[data-current-projected-tooltip],[data-item-weapon-native]').count(),0,id);
  }
  for(const id of ['blessed-bonds','merit-of-service','thunderstep','the-fallen-formation']){
   const card=await open('unique:'+id+':regular');
   assert.equal(await card.locator('[data-historical-withdrawal]').count(),0,id);
  }
  const road=await open('unique:the-road-warrior:regular');
  assert.match(await road.locator('[data-historical-withdrawal]').innerText(),/stopped new acquisition in 0\.5\.0/);
  await p.close();console.log('PASS',e,width,'12 exact Belt bases, seven scope controls, historical Silks');
 }}finally{await b.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
