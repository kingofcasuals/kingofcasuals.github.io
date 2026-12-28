'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium',driver=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine],base=new URL('/',process.argv[2]).href;
const options={executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)};
if(engine==='chromium'){
 options.args=['--blink-settings=minimumFontSize=25,minimumLogicalFontSize=25'];
 if(process.env.USE_DEV_SHM==='1')options.ignoreDefaultArgs=['--disable-dev-shm-usage'];
}
if(engine==='firefox')options.firefoxUserPrefs={'font.minimum-size.x-western':25};
const media='#page-media.active';
const league=media+' .media-foot-links a[href="#p100-lg-1"]';
const campaign=media+' .media-foot-links a[href="#p100-camp-1"]';
const coop=media+' #media-couch-coop a[href="#history-100c-ps5-coop"]';
const active=(p,s)=>p.waitForFunction(selector=>document.activeElement.matches(selector),s);
const snapshot=(p,selector)=>p.evaluate(async selector=>{
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 const node=document.querySelector(selector);
 const vv=visualViewport,edge=Math.max(vv?.offsetTop||0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom)),floor=(vv?.offsetTop||0)+(vv?.height||innerHeight);
 const fragments=[...node.getClientRects()].filter(r=>r.width&&r.height);
 const visible=fragments.length>0&&fragments.every(r=>r.top>=edge-.5&&r.bottom<=floor+.5&&node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
 const r=node.getBoundingClientRect();
 return {y:scrollY,rails:[...document.querySelectorAll('#page-media.active .media-strip')].map(r=>r.scrollLeft),rect:[r.x,r.top,r.width,r.bottom],
  visible,focus:node===document.activeElement,overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth};
},selector);
function samePosition(a,b){
 assert(Math.abs(a.y-b.y)<=.5,'same document scroll within CSS-pixel quantization');
 assert.equal(a.rails.length,b.rails.length);
 a.rails.forEach((v,i)=>assert(Math.abs(v-b.rails[i])<=1,'same rail position'));
 a.rect.forEach((v,i)=>assert(Math.abs(v-b.rect[i])<=1,'same link reading position'));
}
async function exactRow(p,id){
 await p.waitForURL(new RegExp('#'+id+'$'));
 const row=p.locator('#page-p100.active [data-eid="'+id+'"].open.highlight');
 await row.waitFor();
 await active(p,'#page-p100.active [data-eid="'+id+'"].open.highlight .toggle-label');
}
(async()=>{const b=await driver.launch(options);try{
 for(const [width,height] of [[320,568],[568,320],[1920,900]]){
  const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce',serviceWorkers:'block'});
  p.setDefaultTimeout(15000);
  try{
   await p.route('**/*',r=>r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
   if(engine==='webkit')await p.addInitScript(()=>window.addEventListener('DOMContentLoaded',()=>document.documentElement.style.fontSize='200%',{once:true}));
   await p.bringToFront();
   await p.goto(base+'#page=media',{waitUntil:'commit'});
   const opener=p.locator(league);
   await opener.waitFor();
   await opener.locator('xpath=preceding-sibling::a[1]').focus();
   await p.keyboard.press('Tab');
   await active(p,league);
   // Let native focus scrolling and the rail's snap correction settle.
   // The original visibility and geometry assertions still have to hold.
   let before;
   for(let frame=0;frame<8;frame++){
    before=await snapshot(p,league);
    if(before.focus&&before.visible&&!before.overflow)break;
   }
   assert(before.focus&&before.visible&&!before.overflow,JSON.stringify({engine,width,height,before}));
   await p.keyboard.press('Enter');
   await exactRow(p,'p100-lg-1');
   assert.match(await p.locator('#page-p100.active [data-eid="p100-lg-1"]').innerText(),/Conquerors of Wraeclast League/);
   await p.goBack({waitUntil:'commit'});
   await active(p,league);
   const returned=await snapshot(p,league);
   assert(returned.focus&&returned.visible&&!returned.overflow);
   samePosition(before,returned);
   await p.goForward({waitUntil:'commit'});
   await exactRow(p,'p100-lg-1');
   await p.goBack({waitUntil:'commit'});
   await active(p,league);
   samePosition(before,await snapshot(p,league));
   await p.keyboard.press('Tab');
   await active(p,media+' #media-conquerors-challenge-rewards a.media-title-link');
   await opener.click();
   await exactRow(p,'p100-lg-1');
   await p.goBack({waitUntil:'commit'});
   await opener.waitFor();
   assert(!(await snapshot(p,league)).focus,'no keyboard focus replay after plain pointer activation');
   await p.locator(campaign).press('Enter');
   await exactRow(p,'p100-camp-1');
   await p.goBack({waitUntil:'commit'});
   await active(p,campaign);
   await p.locator(coop).press('Enter');
   await active(p,'#page-p100.active #history-100c-ps5-coop');
   assert.equal(new URL(p.url()).hash,'#history-100c-ps5-coop');
   const coOpFix=p.locator('#page-p100.active #history-100c-ps5-coop');
   assert.match(await coOpFix.innerText(),/two separate accounts on one console again/);
   assert.equal(await coOpFix.getByRole('link',{name:/GGG/}).getAttribute('href'),'https://pathofexile2.com/en/community/post/12865#:~:text=Reenabled%20the%20ability');
   await p.goBack({waitUntil:'commit'});
   await active(p,coop);
   console.log(engine,width,height,'League exact Back/Forward, focus, scroll, rail, Tab, pointer, campaign and Co-op passed');
  }finally{await p.close();}
 }
}finally{await b.close();}})().catch(error=>{console.error(error);process.exitCode=1;});
