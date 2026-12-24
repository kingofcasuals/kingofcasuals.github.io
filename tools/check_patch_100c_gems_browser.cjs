const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const driver=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const notes=[
 ['Explosive Shot','p100-rev1211-explosive-shot',/0–20% more Reload Speed.*0–30% more Ignite Magnitude/],
 ['Living Bomb','p100-checked-living-bomb',/Spell Cascade.*explode even if its target dies/],
 ['Whispers of the Damned','p100-sk-new-whispers-of-the-damned',/empower triggered attacks/],
 ['Shroud','p100-sk-new-shroud',/own damage killing an enemy.*removed the temporary Hotfix 4/],
 ['Eviscerate','p100-sk-new-eviscerate',/dual-wielding.*wording only/],
 ['Trinity','sg-9bf0be640ca4f3ca',/missing Quality description.*did not list a new Quality value/],
 ['Tornado Shot','sg-daa0f95c4f696aea',/cannot copy Returning Projectiles/],
];
(async()=>{const b=await driver.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,...(engine==='chromium'&&process.env.GUIDE_NATIVE_SHM==='1'?{ignoreDefaultArgs:['--disable-dev-shm-usage']}:{})});
try{for(const width of [320,1920]){
 const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(10000);
 try{
  await p.route('**/*',r=>r.request().url().startsWith(base)&&r.request().resourceType()!=='image'?r.continue():r.abort());
  const search=p.locator('#search-global');
  async function open(name,id){
   await p.goto(base+'#page=search-roadmap');await search.fill(name);
   const row=p.locator('#page-search-roadmap.active [data-eid="'+id+'"]');
   const control=row.locator('.toggle-label');
   await control.press('Enter');a.equal(await control.getAttribute('aria-expanded'),'true',name);
   return row;
  }
  for(const [name,id,effect] of notes){
   const row=await open(name,id),note=row.locator('[data-announced-gem-patch="1.0.0c"]');
   await note.waitFor();a.equal(await note.count(),1,name);a.match(await note.innerText(),effect,name);
   a.match(await note.innerText(),/1\.0\.0c notes/);
   a.equal(await note.getByRole('link').getAttribute('href'),'https://pathofexile2.com/community/post/12865');
   a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name);
   const hotfix=row.locator('[data-tornado-hotfix101="gem"]');
   if(name==='Tornado Shot'){
    a.equal(await hotfix.count(),1);a.match(await hotfix.innerText(),/Chaining projectiles can be copied again.*Restart your client.*Returning projectiles still cannot be copied/);
    a.equal(await hotfix.getByRole('link').getAttribute('href'),'https://pathofexile2.com/community/post/25208');
   }else a.equal(await hotfix.count(),0);
   if(name==='Shroud')a.equal(await row.locator('[data-first-hotfix]').count()<=1,true);
  }
  const tornado=await open('Tornado','sg-5c4d7b110c76e093');
  a.equal(await tornado.locator('[data-announced-gem-patch],[data-tornado-hotfix101]').count(),0);
  await p.goto(base+'#history-patch-100c-12865');
  await p.getByText('More skill and Atlas changes in 1.0.0c',{exact:true}).press('Enter');
  const panel=p.locator('section[aria-labelledby="history-patch-100c-12865"]');
  await panel.getByText(/Ruzhan’s Brand Command/).waitFor();
  a.equal(await panel.getByText(/Ruzhan’s Gambit/).count(),0);
  console.log('PASS',engine,width,'seven exact announced skills and unchanged base Tornado');
 }finally{await p.close();}
}}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
