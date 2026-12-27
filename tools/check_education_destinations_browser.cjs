const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]);
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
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
  await p.getByRole('link',{name:'Pick a playstyle →'}).click();
  await p.waitForURL('**/#home-playstyle-paths');
  const cards=p.locator('#page-classes.active #starter-grid');
  await cards.getByRole('button',{name:'Save as my starter'}).first().click();
  await p.waitForURL('**/#launch-plan');
  const plan=p.locator('#page-tips.active #launch-plan');
  await plan.waitFor();
  assert.notEqual(await plan.getAttribute('open'),null);
  assert.notEqual(await p.locator('#starter-choice').inputValue(),'');
  const choice=await p.locator('#starter-choice').inputValue();
  await p.reload({waitUntil:'domcontentloaded'});await plan.waitFor();assert.equal(await p.locator('#starter-choice').inputValue(),choice);
  await p.goto(new URL('#reviewed-amendments',base).href);
  await p.locator('#page-p100.active #reviewed-amendments').waitFor();
  await p.goto(new URL('#page=analytics',base).href);
  await p.locator('#page-analytics.active .coverage-drawer').waitFor();
  if(width<741)await art.waitFor({state:'hidden'});else await p.waitForFunction(()=>document.querySelector('#guide-backdrop')?.dataset.view==='analytics');
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.deepEqual(await p.evaluate(()=>window.backdropGeometryWitness.active),[],'hidden or reduced-motion Analytics has no active-page observer');
  await p.goto(base.href);
  await p.locator('#page-overview.active #home-build-query').fill('Feeding Frenzy II');
  await p.locator('#home-build-query').press('Enter');
  await p.locator('#page-search-roadmap.active [data-eid="p100-sup-12-feeding-frenzy-ii"]').first().waitFor();
  await p.goto(new URL('#page=archive',base).href);
  await p.locator('#page-archive.active').waitFor();
  await p.goBack();
  await p.waitForFunction(()=>document.activeElement?.id==='search-global');
  assert.equal(await p.locator('#search-global').inputValue(),'Feeding Frenzy II');
  const cold=await b.newPage();
  await cold.route('**/*',r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
  await cold.goto(new URL('#page=search-roadmap',base).href);
  await cold.locator('#page-search-roadmap.active').waitFor();
  assert.notEqual(await cold.evaluate(()=>document.activeElement.id),'search-global');
  await cold.close();

  // Keep the existing routes and actual static artwork checks above. In the
  // same native page, exercise live matching width/motion/route transitions.
  await p.goto(new URL('#page=analytics',base).href);
  await p.locator('#page-analytics.active .coverage-drawer').waitFor();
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
  assert.deepEqual(errors,[]);

  console.log('PASS',width,'Home, Classes, Tips persistence, amendments, Analytics, exact search, still-art routing');
  await p.close();
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
