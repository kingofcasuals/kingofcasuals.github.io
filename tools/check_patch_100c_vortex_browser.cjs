const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const driver=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const GGG='https://pathofexile2.com/community/post/12865';
(async()=>{const b=await driver.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,...(engine==='chromium'&&process.env.GUIDE_NATIVE_SHM==='1'?{ignoreDefaultArgs:['--disable-dev-shm-usage']}:{})});try{
 for(const width of [320,1920]){
 const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(10000);
 try{
 await p.route('**/*',r=>r.request().url().startsWith(base)&&r.request().resourceType()!=='image'?r.continue():r.abort());
 await p.goto(base+'#patch=1.0.0');await p.locator('#skill-synergy-picker > summary').press('Enter');
 const w=p.locator('#synergy-weapon'),s=p.locator('#synergy-skill'),r=p.locator('#synergy-result');
 for(const [weapon,skill] of [['bow','picker-tornado-shot'],['the-flame-of-hope','picker-blazing-vortex']]){
  await w.selectOption(weapon);await s.selectOption(skill);
  const n=r.locator('[data-announced-picker-patch="'+skill+'"]');
  await n.waitFor();a.equal(await r.locator('[data-announced-picker-patch]').count(),1);
  a.match(await n.innerText(),/cannot copy Returning Projectiles in 1\.0\.0c.*earlier hotfix/);
  a.equal(await n.getByRole('link').getAttribute('href'),GGG);
  const hotfix=r.locator('[data-tornado-hotfix101="'+skill+'"]');
  a.equal(await hotfix.count(),1);a.match(await hotfix.innerText(),/Chaining projectiles can be copied again.*Restart your client.*Returning projectiles still cannot be copied/);
  a.equal(await hotfix.getByRole('link').getAttribute('href'),'https://pathofexile2.com/community/post/25208');
  if(skill==='picker-tornado-shot')a.equal(await r.locator('[data-hotfix-9] a').getAttribute('href'),'https://pathofexile2.com/community/post/7232');
 }
 await w.selectOption('crossbow');await s.selectOption('picker-glacial-bolt');
 a.equal(await r.locator('[data-announced-picker-patch],[data-tornado-hotfix101]').count(),0);
 await p.goto(base+'#item='+encodeURIComponent('unique:the-flame-of-hope:regular'));
 const item=p.getByRole('region',{name:'The Flame of Hope item details',exact:true});
 const note=item.locator('[data-item-patch-announcement="1.0.0c"]');await note.waitFor();
 a.equal(await note.count(),1);a.match(await note.innerText(),/Blazing Vortex cannot copy Returning Projectiles/);
 a.equal(await note.getByRole('link').getAttribute('href'),GGG);
 const hotfix=item.locator('[data-tornado-hotfix101="item"]');
 a.equal(await hotfix.count(),1);a.match(await hotfix.innerText(),/Chaining projectiles can be copied again.*Restart your client.*Returning projectiles still cannot be copied/);
 a.equal(await hotfix.getByRole('link').getAttribute('href'),'https://pathofexile2.com/community/post/25208');
 const older=item.locator('[data-item-manual-weapon-skill="blazing_vortex"]');
 a.match(await older.innerText(),/up to 6 m.*up to 15 seconds/);
 a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 console.log('PASS',engine,width,'two announced Picker routes, historical reference, unaffected Crossbow, exact Flame skill notes');
 }finally{await p.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
