// Use Chrome's actual font floor. Measure rendered text, not accessible names.
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;

async function check(p) {
 const rows=await p.evaluate(async()=>{
  const side=document.querySelector('#sidebar');
  await Promise.allSettled(side.getAnimations({subtree:true}).map(a=>a.finished));
  const edge=side.getBoundingClientRect().left+side.clientLeft;
  return [...side.querySelectorAll('.nav-link[data-page]')].map(button=>{
   const name=button.firstElementChild, box=button.getBoundingClientRect();
   const range=document.createRange();
   range.selectNodeContents(name);
   const lines=[...range.getClientRects()].filter(r=>r.width>0);
   const left=Math.max(edge,box.left), right=Math.min(edge+side.clientWidth,box.right);
   return {page:button.dataset.page,text:name.textContent,font:getComputedStyle(name).fontSize,
    fits:lines.length>0 && lines.every(r=>r.left>=left-.5 && r.right<=right+.5)};
  });
 });
 assert.equal(rows.length,8);
 assert.ok(rows.every(r=>r.font==='25px'),'Chrome did not apply the native 25px preference');
 return rows.filter(r=>!r.fits);
}

(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'koc-labels-'));
 let ctx;
 try{
  fs.mkdirSync(path.join(dir,'Default'));
  fs.writeFileSync(path.join(dir,'Default','Preferences'),JSON.stringify({webkit:{webprefs:{minimum_font_size:25}}}));
  ctx=await chromium.launchPersistentContext(dir,{executablePath:process.env.CHROMIUM_EXECUTABLE || (process.env.CI ? chromium.executablePath() : undefined), ...(!process.env.CHROMIUM_EXECUTABLE && !process.env.CI ? {channel:'chrome'} : {}),headless:true,hasTouch:true,reducedMotion:'reduce'});
  await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const failures=[];
  for(const [width,height] of [[320,600],[390,640]]){
   const p=await ctx.newPage();
   await p.setViewportSize({width,height});
   await p.goto(base+'#items');
   await p.getByRole('combobox',{name:'Version'}).waitFor();
   for(const active of ['search-roadmap','overview','analytics']){
    await p.locator('#mobile-pages-toggle').press('Enter');
    await p.waitForFunction(id=>document.activeElement.dataset.page===id,active);
    for(const row of await check(p))failures.push({width,active,...row});
    if(active==='analytics')break;
    const next=active==='search-roadmap'?'overview':'analytics';
    await p.locator('#sidebar [data-page="'+next+'"]').press('Enter');
    await p.locator('#page-'+next+'.active').waitFor();
   }
   await p.close();
  }
  assert.deepEqual(failures,[],'Clipped names: '+JSON.stringify(failures));
  console.log('PASS 8 page names × 3 active states × 2 native 25px viewports');
 } finally {
  if(ctx)await ctx.close();
  fs.rmSync(dir,{recursive:true,force:true,maxRetries:3});
 }
})().catch(e=>{console.error(e);process.exitCode=1});
