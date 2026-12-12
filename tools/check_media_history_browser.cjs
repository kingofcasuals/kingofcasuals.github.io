const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const engine=process.env.GUIDE_BROWSER||'chromium';
const widths=process.env.GUIDE_TEST_WIDTHS?.split(',').map(Number)||[320,390,1280];
const near=(actual,expected,message)=>assert.ok(Math.abs(actual-expected)<=8,`${message}: ${actual}, expected ${expected} ±8px`);

(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{for(const width of widths){
  const mobile=width<=390;
  const p=await browser.newPage({viewport:{width,height:810},isMobile:mobile,hasTouch:mobile,reducedMotion:width===390?'no-preference':'reduce'});
  p.setDefaultTimeout(10000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const c=engine==='chromium'?await p.context().newCDPSession(p):null;
  const index=async()=>c?(await c.send('Page.getNavigationHistory')).currentIndex:null;
  const media=p.locator('#page-media.active'),search=p.locator('#page-search-roadmap.active');
  const pos=()=>p.evaluate(()=>({y:scrollY,rails:[...document.querySelectorAll('#page-media.active .media-strip')].map(rail=>rail.scrollLeft),origin:performance.timeOrigin,hash:location.hash}));
  const move=(y,steps)=>media.evaluate((view,{y,steps})=>{
   [...view.querySelectorAll('.media-strip')].forEach((rail,i)=>rail.scrollTo({left:rail.children[steps[i]].offsetLeft-rail.children[0].offsetLeft,behavior:'instant'}));
   window.scrollTo({top:y,behavior:'instant'});
  },{y,steps});
  async function loadPage(id){
   const link=p.locator('#sidebar [data-page="'+id+'"]');
   if(mobile){
    // Locator.tap() can scroll sticky controls into view and change the reading
    // position before navigation. Tap the actual visible coordinates instead.
    const tap=async target=>{
     const origin=await p.waitForFunction(el=>{
      const box=el.getBoundingClientRect();
      for(const relY of [.5,.3,.7])for(const relX of [.3,.5,.15,.7,.9]){
       const x=Math.round(box.x+box.width*relX),y=Math.round(box.y+box.height*relY);
       if(el.contains(document.elementFromPoint(x,y)))return {x,y};
      }
      return null;
     },await target.elementHandle());
     const {x,y}=await origin.jsonValue();await origin.dispose();
     await p.touchscreen.tap(x,y);
    };
    await tap(p.locator('#mobile-pages-toggle'));
    await p.locator('#sidebar.open').waitFor();
    // The sidebar transition must finish before reading the button coordinates.
    await p.waitForFunction(()=>Math.abs(document.getElementById('sidebar').getBoundingClientRect().left)<1);
    await tap(link);
   }else await link.click();
   await p.locator('#page-'+id+'.active').waitFor();
  }
  async function settle(){await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(done)))));await p.waitForTimeout(230);}
  async function history(expectIndex,view,direction){
   await p[direction==='back'?'goBack':'goForward']({waitUntil:'commit'});
   await view.waitFor();
   await settle();
   if(c)assert.equal(await index(),expectIndex,'traversed the existing browser history entry');
  }
  function compare(got,want,point){
   assert.equal(got.hash,'#page=media');assert.equal(got.origin,want.origin,'same document');
   near(got.y,want.y,point+' document scroll');
   assert.equal(got.rails.length,3);
   got.rails.forEach((x,i)=>near(x,want.rails[i],point+' rail '+(i+1)));
  }
  await p.goto(base+'#page=media',{waitUntil:'domcontentloaded'});
  await media.waitFor();await settle();
  near((await pos()).y,0,'cold Media route starts at top');
  const firstIndex=await index();
  await move(650,[2,3,1]);await settle();
  const first=await pos();
  near(first.y,650,'first Media visit is genuinely scrolled');
  assert.ok(first.rails.every(x=>x>100));
  await loadPage('search-roadmap');await settle();
  if(c)assert.equal(await index(),firstIndex+1);
  const searchInput=search.locator('#search-global');
  await searchInput.fill('Rapid Attacks');
  await history(firstIndex,media,'back');
  compare(await pos(),first,'Back to first Media visit');

  await history(firstIndex+1,search,'forward');
  assert.equal(await searchInput.inputValue(),'Rapid Attacks','Search text stays unchanged');
  await loadPage('media');await settle();
  near((await pos()).y,0,'explicit new Media visit starts at top');
  if(mobile)assert.ok(await media.locator('#official-media').evaluate(el=>document.activeElement===el),'mobile menu keeps its heading focus behavior');
  const secondIndex=await index();
  if(c)assert.equal(secondIndex,firstIndex+2);
  await move(865,[1,2,2]);await settle();
  const second=await pos();
  near(second.y,865,'second Media visit is genuinely scrolled');
  assert.notDeepEqual(second.rails,first.rails);
  await history(firstIndex+1,search,'back');
  assert.equal(await searchInput.inputValue(),'Rapid Attacks');
  await history(secondIndex,media,'forward');
  compare(await pos(),second,'Forward to second Media visit');
  await history(firstIndex+1,search,'back');
  await history(firstIndex,media,'back');
  compare(await pos(),first,'Back to first visit after a distinct Media visit');
  console.log('PASS',engine,width,'real Media Back/Forward visit positions, three rails, fresh navigation, Search text and mobile heading focus');
  await p.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
