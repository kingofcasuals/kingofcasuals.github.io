const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]);
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
// Permanent real-image framing contract: keep the right artwork independent
// of document/page height and preserve the intended scene/crop at each width.
const firstBackdropScene={"overview":["assets/backdrops/ggg-oriath-harbour.3a381f022e373fe5b9588f7d63b010d4a4211a73050fa535ab56370bf1b1e44a.webp","57% 50%"],"analytics":["assets/backdrops/ggg-pantheon-a.b0e9c523c356d5b8f2f1742b338acd51825866a5f417ebcb79e9e0b99bddcc28.webp","50% 50%"],"classes":["assets/backdrops/ggg-shadow.7d6fb99d955327e86602ab87d9de9f122016de50fd1e8e9accaf545cd0b05281.webp","50% 50%"],"p100":["assets/backdrops/ggg-plaza.bad8a6be428c553c84226c05bcba8f6819dc65e5dd89d56588a5022621a78c9b.webp","51% 50%"],"tips":["assets/backdrops/ggg-gardens.c4f09a6f39538ac2188506a16e37586ae44d0d370a9194e9434ac02620d53a4b.webp","44% 50%"],"archive":["assets/backdrops/ggg-slums.97417860f7237af3b1496730aa8cf9152c47e9d34514cbe5b115eede074a6658.webp","50% 50%"],"search-roadmap":["assets/backdrops/ggg-cradle.f844b1573ed70cbe9e0340bf7dac20d3ad7850b113914c22c48a3946d26a1d21.webp","50% 50%"],"media":["assets/backdrops/ggg-oriath-harbour.3a381f022e373fe5b9588f7d63b010d4a4211a73050fa535ab56370bf1b1e44a.webp","57% 50%"]};
async function frameBackdrop(p,page){
 const [src,position]=firstBackdropScene[page];
 await p.waitForFunction(({page,src})=>{
  const stage=document.getElementById('guide-backdrop'),image=stage?.querySelector('img[src]');
  return stage?.dataset.view===page&&!stage.hidden&&image?.getAttribute('src')===src&&
   image.complete&&image.naturalWidth===1920&&image.naturalHeight===1080;
 },{page,src});
 const s=await p.evaluate(()=>{
  const stage=document.getElementById('guide-backdrop'),image=stage.querySelector('img[src]'),r=stage.getBoundingClientRect(),i=image.getBoundingClientRect(),parent=stage.parentElement.getBoundingClientRect(),css=getComputedStyle(stage),art=getComputedStyle(image);
  const scale=Math.max(i.width/image.naturalWidth,i.height/image.naturalHeight),w=i.width/(image.naturalWidth*scale),h=i.height/(image.naturalHeight*scale);
  const [x,y]=art.objectPosition.split(' ').map(Number.parseFloat);
  return {view:stage.dataset.view,width:innerWidth,height:innerHeight,client:document.documentElement.clientWidth,clientHeight:document.documentElement.clientHeight,
   scroll:scrollY,doc:document.documentElement.scrollHeight,viewHeight:document.querySelector('.page-view.active').getBoundingClientRect().height,
   parent:[parent.left,parent.top,parent.width,parent.height],stage:[r.left,r.top,r.width,r.height],image:[i.left,i.top,i.width,i.height],
   positioning:css.position,pointer:css.pointerEvents,mask:css.maskImage||css.webkitMaskImage,aria:stage.getAttribute('aria-hidden'),
   count:stage.querySelectorAll('img[src]').length,src:image.getAttribute('src'),natural:[image.naturalWidth,image.naturalHeight],
   fit:art.objectFit,position:art.objectPosition,opacity:art.opacity,crop:[(1-w)*x/100,(1-h)*y/100,w,h],
   shade:getComputedStyle(stage,'::after').backgroundColor};
 });
 const near=(a,b)=>Math.abs(a-b)<=1.5;
 const info=JSON.stringify({page,s});
 assert.deepEqual([s.view,s.src,s.natural,s.fit,s.position,s.count,s.aria,s.pointer,s.opacity],[page,src,[1920,1080],'cover',position,1,'true','none','1'],info);
 // The decorative tint is a separate layer; the image/crop/opacity
 // and all prior per-view real-image geometry assertions stay exact.
 const shade=s.shade.match(/^rgba\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*\)$/);
 assert.ok(shade,info);
 const [red,green,blue,alpha]=shade.slice(1).map(Number);
 if(page==='search-roadmap'){
  assert.deepEqual([red,green,blue],[14,17,23],info);
  assert.ok(Math.abs(alpha-.65)<=.002,info);
 }else assert.equal(alpha,0,info);
 assert.ok(s.stage.every((v,j)=>near(v,s.image[j])),info);
 assert.ok(s.crop.every(Number.isFinite)&&s.crop.every(v=>v>=-.00001&&v<=1.00001)&&s.crop[2]>0&&s.crop[3]>0,info);
 if(s.width<=740){
  assert.ok(page==='overview'||page==='media',info);assert.equal(s.positioning,'absolute',info);
  assert.equal(s.mask,'none',info);
  const phoneHeight=page==='overview'?Math.min(s.height*.64,530):Math.min(s.height*.42,300);
  assert.ok(near(s.stage[0],s.parent[0])&&near(s.stage[1],s.parent[1])&&near(s.stage[2],s.parent[2])&&near(s.stage[3],phoneHeight),info);
  if(page==='media'){
   assert.deepEqual([s.width,s.height],[390,844],info);
   // For the real 1920x1080 Harbour original at this phone width, cover
   // preserves full image height and crops the sides at the pinned 57%.
   const visibleWidth=s.parent[2]/(1920*phoneHeight/1080);
   assert.ok(visibleWidth>0&&visibleWidth<1,info);
   assert.ok(s.crop.every((v,j)=>Math.abs(v-[(1-visibleWidth)*.57,0,visibleWidth,1][j])<.002),info);
  }
 }else{
  const desktopHome=page==='overview'&&s.width>=1081,top=desktopHome?24:0,bottom=desktopHome?20:0;
  assert.equal(s.positioning,'fixed',info);
  assert.notEqual(s.mask,'none',info);
  assert.ok(near(s.stage[1],top)&&near(s.stage[0]+s.stage[2],s.client)&&near(s.stage[2],Math.min(s.width*.48,790))&&near(s.stage[3],s.clientHeight-top-bottom),info);
  assert.ok(s.stage[3]<=s.height&&s.stage[0]>=-1,info);
 }
 return s;
}
async function checkPhoneBackdropHidden(p,page){
 await p.waitForFunction(page=>{
  const stage=document.getElementById('guide-backdrop');
  return document.querySelector('.page-view.active')?.id==='page-'+page&&stage?.hidden&&
   !stage.querySelector('img[src]')&&!window.backdropGeometryWitness.active.length;
 },page);
 const s=await p.evaluate(()=>{
  const stage=document.getElementById('guide-backdrop'),r=stage.getBoundingClientRect();
  return {view:document.querySelector('.page-view.active').id,viewport:[innerWidth,innerHeight],
   hidden:stage.hidden,display:getComputedStyle(stage).display,rect:[r.width,r.height],
   images:stage.querySelectorAll('img[src]').length,observed:window.backdropGeometryWitness.active};
 });
 assert.deepEqual(s,{view:'page-'+page,viewport:[390,844],hidden:true,display:'none',rect:[0,0],images:0,observed:[]},JSON.stringify({page,s}));
}
async function checkBackdropGrowth(p,page){
 await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
 const before=await frameBackdrop(p,page);
 const previous=await p.evaluate(()=>{
  const v=document.querySelector('.page-view.active'),key='min-height',style=v.style;
  const old=[style.getPropertyValue(key),style.getPropertyPriority(key)];
  style.setProperty(key,Math.ceil(v.getBoundingClientRect().height+innerHeight*1.5)+'px');
  return old;
 });
 try{
  await p.evaluate(()=>window.scrollTo({top:Math.round(innerHeight*.75),behavior:'instant'}));
  await p.waitForFunction(before=>document.querySelector('.page-view.active').getBoundingClientRect().height>=before.viewHeight+innerHeight&&scrollY>=innerHeight*.5,before);
  const after=await frameBackdrop(p,page);
  assert.ok(after.viewHeight>before.viewHeight&&after.scroll>before.scroll,JSON.stringify({page,before,after}));
  assert.ok(before.stage.every((v,j)=>Math.abs(v-after.stage[j])<=1.5)&&before.crop.every((v,j)=>Math.abs(v-after.crop[j])<.002),JSON.stringify({page,before,after}));
 }finally{
  await p.evaluate(old=>{
   const style=document.querySelector('.page-view.active').style;
   if(old[0])style.setProperty('min-height',old[0],old[1]);else style.removeProperty('min-height');
   window.scrollTo({top:0,behavior:'instant'});
  },previous);
 }
}
(async()=>{const b=await browser.launch({executablePath});try{
 for(const [width,height] of [[1920,1080],[390,844]]){
  const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});p.setDefaultTimeout(7000);
  await p.route('**/*',r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
   const Base=window.ResizeObserver, targets=new Map(), witness=window.backdropGeometryWitness={deliveries:0,active:[],analyticsEntryHeight:null};
   const update=()=>{witness.active=[...targets.values()].flatMap(set=>[...set].filter(e=>e.matches('.page-view')).map(e=>e.id)).sort();};
   window.ResizeObserver=class extends Base{
    constructor(callback){super((entries,observer)=>{
     if(entries.some(en=>en.target.matches('.page-view')))witness.deliveries++;
     for(const entry of entries)if(entry.target.id==='page-analytics')witness.analyticsEntryHeight=entry.contentRect.height;
     return callback(entries,observer);
    });targets.set(this,new Set());}
    observe(target,options){const result=super.observe(target,options);targets.get(this).add(target);update();return result;}
    unobserve(target){const result=super.unobserve(target);targets.get(this).delete(target);update();return result;}
    disconnect(){const result=super.disconnect();targets.get(this).clear();update();return result;}
   };
  });
  await p.goto(base.href,{waitUntil:'domcontentloaded'});
  await p.locator('#page-overview.active #home-build-query').waitFor();
  assert.equal(await p.locator('#home-legacy-resources').count(),0);
  const art=p.locator('#guide-backdrop');await art.waitFor({state:'attached'});
  await p.waitForFunction(()=>document.querySelector('#guide-backdrop')?.dataset.view==='overview');
  assert.equal(await art.locator('img[src]').count(),1);
  assert.deepEqual(await p.evaluate(()=>window.backdropGeometryWitness.active),[],'single static Home scene has no active-page observer');
  await frameBackdrop(p,'overview');
  await p.getByRole('link',{name:'Pick a playstyle →'}).click();
  await p.waitForURL('**/#home-playstyle-paths');
  const cards=p.locator('#page-classes.active #starter-grid');
  if(width===390)await checkPhoneBackdropHidden(p,'classes');
  await cards.getByRole('button',{name:'Save as my starter'}).first().click();
  await p.waitForURL('**/#launch-plan');
  const plan=p.locator('#page-tips.active #launch-plan');
  await plan.waitFor();
  assert.notEqual(await plan.getAttribute('open'),null);
  assert.notEqual(await p.locator('#starter-choice').inputValue(),'');
  if(width===390)await checkPhoneBackdropHidden(p,'tips');
  const choice=await p.locator('#starter-choice').inputValue();
  await p.reload({waitUntil:'domcontentloaded'});await plan.waitFor();assert.equal(await p.locator('#starter-choice').inputValue(),choice);
  await p.goto(new URL('#reviewed-amendments',base).href);
  await p.locator('#page-p100.active #reviewed-amendments').waitFor();
  if(width===390)await checkPhoneBackdropHidden(p,'p100');
  await p.goto(new URL('#page=analytics',base).href);
  await p.locator('#page-analytics.active .coverage-drawer').waitFor();
  if(width<741){await art.waitFor({state:'hidden'});await checkPhoneBackdropHidden(p,'analytics');}else await p.waitForFunction(()=>document.querySelector('#guide-backdrop')?.dataset.view==='analytics');
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.deepEqual(await p.evaluate(()=>window.backdropGeometryWitness.active),[],'hidden or reduced-motion Analytics has no active-page observer');
  await p.goto(base.href);
  await p.locator('#page-overview.active #home-build-query').fill('Feeding Frenzy II');
  await p.locator('#home-build-query').press('Enter');
  await p.locator('#page-search-roadmap.active [data-eid="p100-sup-12-feeding-frenzy-ii"]').first().waitFor();
  if(width===390)await checkPhoneBackdropHidden(p,'search-roadmap');
  await p.goto(new URL('#page=archive',base).href);
  await p.locator('#page-archive.active').waitFor();
  if(width===390)await checkPhoneBackdropHidden(p,'archive');
  await p.goBack();
  await p.waitForFunction(()=>document.activeElement?.id==='search-global');
  assert.equal(await p.locator('#search-global').inputValue(),'Feeding Frenzy II');
  const cold=await b.newPage();
  await cold.route('**/*',r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
  await cold.goto(new URL('#page=search-roadmap',base).href);
  await cold.locator('#page-search-roadmap.active').waitFor();
  assert.notEqual(await cold.evaluate(()=>document.activeElement.id),'search-global');
  await cold.close();

  if(width===390){
   // The ordinary motion-enabled phone still shows Media's static, unmasked
   // first scene. Reuse this page and then restore the original motion setting.
   await p.emulateMedia({reducedMotion:'no-preference'});
   await p.goto(new URL('#page=media',base).href);
   await p.locator('#page-media.active #official-media').waitFor();
   await frameBackdrop(p,'media');
   assert.deepEqual(await p.evaluate(()=>window.backdropGeometryWitness.active),[],'phone Media has one scene and no active-page observer');
   await p.emulateMedia({reducedMotion:'reduce'});
  }

  // Keep the existing routes and actual static artwork checks above. In the
  // same native page, exercise live matching width/motion/route transitions.
  await p.goto(new URL('#page=analytics',base).href);
  await p.locator('#page-analytics.active .coverage-drawer').waitFor();
  if(width===390)await checkPhoneBackdropHidden(p,'analytics'); // Clear the visible Media original.
  await p.setViewportSize({width:1000,height});
  const original=await p.evaluate(()=>{const view=document.getElementById('page-analytics'),style=view.style;const old=['height','min-height'].map(key=>[key,style.getPropertyValue(key),style.getPropertyPriority(key)]);style.setProperty('min-height','0px');style.setProperty('height','120px');return old;});
  await p.emulateMedia({reducedMotion:'no-preference'});
  await p.waitForFunction(()=>window.backdropGeometryWitness.active.join(',')==='page-analytics'&&document.querySelector('#guide-backdrop')?.dataset.view==='analytics');
  await p.waitForFunction(()=>window.backdropGeometryWitness.analyticsEntryHeight!==null&&window.backdropGeometryWitness.analyticsEntryHeight<innerHeight*.65+48);
  const before=await p.evaluate(()=>({height:document.getElementById('page-analytics').getBoundingClientRect().height,viewport:innerHeight,deliveries:window.backdropGeometryWitness.deliveries}));
  assert.ok(before.height<before.viewport*.65+48,'short multi-scene view is observed before sufficient blend range exists');
  await p.evaluate(()=>{document.getElementById('page-analytics').style.height=Math.ceil(innerHeight*.65+160)+'px';});
  await p.waitForFunction(before=>window.backdropGeometryWitness.deliveries>before.deliveries&&window.backdropGeometryWitness.analyticsEntryHeight>innerHeight*.65+100&&document.getElementById('page-analytics').getBoundingClientRect().height>innerHeight*.65+100,before);
  assert.ok(await art.locator('img[src]').count()>=1,'motion-enabled multi-scene artwork remains rendered when active view grows');
  await p.evaluate(old=>{const style=document.getElementById('page-analytics').style;for(const [key,value,priority] of old){if(value)style.setProperty(key,value,priority);else style.removeProperty(key);}},original);
  // This middle width uses the closed mobile Pages drawer (sidebar hides at <=1080px).
  // Open the actual visible control, follow the in-document route, and let it close.
  const pages=p.locator('#mobile-pages-toggle');
  async function choosePage(id){
   assert.equal(await pages.getAttribute('aria-expanded'),'false');
   await pages.click();
   assert.equal(await pages.getAttribute('aria-expanded'),'true');
   const link=p.locator('#sidebar.open .nav-link[data-page="'+id+'"]');
   await link.waitFor({state:'visible'});
   await link.click();
   await p.locator('#page-'+id+'.active').waitFor();
   assert.equal(await pages.getAttribute('aria-expanded'),'false');
  }
  await choosePage('overview');await p.locator('#page-overview.active #home-build-query').waitFor();
  await p.waitForFunction(()=>document.querySelector('#guide-backdrop')?.dataset.view==='overview'&&!window.backdropGeometryWitness.active.length);
  await frameBackdrop(p,'overview');
  if(width===1920)await checkBackdropGrowth(p,'overview');
  await choosePage('classes');await p.locator('#page-classes.active').waitFor();
  await p.waitForFunction(()=>window.backdropGeometryWitness.active.join(',')==='page-classes');
  await p.setViewportSize({width:390,height});
  await p.waitForFunction(()=>document.querySelector('#guide-backdrop').hidden&&!window.backdropGeometryWitness.active.length);
  await p.setViewportSize({width:1000,height});
  await p.waitForFunction(()=>!document.querySelector('#guide-backdrop').hidden&&window.backdropGeometryWitness.active.join(',')==='page-classes');
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.waitForFunction(()=>!document.querySelector('#guide-backdrop').hidden&&!window.backdropGeometryWitness.active.length);
  assert.equal(await art.locator('img[src]').count(),1);
  await p.emulateMedia({reducedMotion:'no-preference'});
  await p.waitForFunction(()=>window.backdropGeometryWitness.active.join(',')==='page-classes');
  if(width===1920){
   // Reuse the same native page and existing launch. Reduced motion pins
   // each published first scene while testing every route at all desk widths.
   await p.emulateMedia({reducedMotion:'reduce'});
   for(const id of Object.keys(firstBackdropScene)){
    await p.setViewportSize({width:1920,height:1080});
    await p.goto(new URL('#page='+id,base).href);
    await p.locator('#page-'+id+'.active').waitFor();
    await frameBackdrop(p,id);await checkBackdropGrowth(p,id);
    for(const [w,h] of [[1363,936],[2560,1440]]){
     await p.setViewportSize({width:w,height:h});
     await frameBackdrop(p,id);
    }
   }
  }
  assert.deepEqual(errors,[]);

  console.log('PASS',width,'Home, Classes, Tips persistence, amendments, Analytics, exact search, still-art routing');
  await p.close();
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
