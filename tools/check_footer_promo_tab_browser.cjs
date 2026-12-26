'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium',browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
const opts=engine==='chromium'?{args:['--blink-settings=minimumFontSize=25,minimumLogicalFontSize=25']}:engine==='firefox'?{firefoxUserPrefs:{'font.minimum-size.x-western':25}}:{};
const nextFrame=p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const state=p=>p.evaluate(()=>{
 const a=document.activeElement, v=visualViewport;
 const top=Math.max(v?.offsetTop||0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
 const bottom=(v?.offsetTop||0)+(v?.height||innerHeight);
 const fragments=[...a.getClientRects()].filter(r=>r.height&&r.width);
 const visible=fragments.length>0&&fragments.every(r=>r.top>=top-.5&&r.bottom<=bottom+.5&&a.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
 return {name:a.textContent.trim(), visible, focus:a.matches(':focus-visible'), scroll:getComputedStyle(document.documentElement).scrollBehavior,
  viewport:{top,bottom,width:v?.width||innerWidth,scrollY,maxScroll:document.documentElement.scrollHeight-innerHeight},
  fragments:fragments.map(r=>({left:r.left,right:r.right,top:r.top,bottom:r.bottom,
   hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML.slice(0,160)})),
  sticky:[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>[n.className,n.getBoundingClientRect().bottom])};
});
(async()=>{const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||undefined,...opts});try{
 for(const [width,height] of [[320,568],[390,844]]){
  const p=await b.newPage({viewport:{width,height},hasTouch:true,isMobile:engine!=='firefox',reducedMotion:'no-preference'});
  try{
   const promoRequests=[];
   p.on('request',r=>{if(/\/assets\/promos\/support-a-streamer\.[0-9a-f]{64}\.(?:png|webm)$/.test(new URL(r.url()).pathname))promoRequests.push(r.url());});
   await p.clock.setFixedTime(new Date('2026-12-18T02:30:00Z'));
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   if(engine==='webkit')await p.addInitScript(()=>addEventListener('DOMContentLoaded',()=>document.documentElement.style.fontSize='200%',{once:true}));
   await p.goto(base+'#page=media');
   await p.locator('#page-media.active .media-reference-jump').waitFor();
   assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).scrollBehavior),'smooth','normal non-footer navigation remains smooth');
   assert.equal(await p.locator('#release-streamer-promo-template,.release-streamer-promo').count(),0);
   await p.locator('#btnPrevPage').focus();
   let seen=[];
   const important=['Twitch','YouTube','X','Discord','PoE 2 artwork © Grinding Gear Games'];
   for(let i=0;i<12&&seen.length<important.length;i++){
    await p.keyboard.press('Tab');await nextFrame(p);
    const a=await state(p);
    if(important.includes(a.name)){
     assert(a.focus&&a.visible&&a.scroll==='auto',JSON.stringify({engine,width,i,...a}));
     seen.push(a.name);
    }
   }
   assert.deepEqual(seen,important);
   assert.equal(await p.locator('#release-streamer-promo-template,.release-streamer-promo').count(),0);
   assert.deepEqual(promoRequests,[]);
   console.log('PASS',engine,width,'native footer Tab visible after two frames; all credit fragments hit; paid promo retired');
  }finally{await p.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
