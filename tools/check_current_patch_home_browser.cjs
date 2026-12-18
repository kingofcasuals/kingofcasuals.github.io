'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]);
const options={executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)};
if(engine==='chromium'){
 options.args=['--blink-settings=minimumFontSize=25,minimumLogicalFontSize=25'];
 if(process.env.USE_DEV_SHM==='1')options.ignoreDefaultArgs=['--disable-dev-shm-usage'];
}
if(engine==='firefox')options.firefoxUserPrefs={'font.minimum-size.x-western':25};
const routes=[
 ['.home-start-header [data-patch-100c-link]','#history-patch-100c-12865','https://pathofexile2.com/community/post/12865',/Current patch:\s*1\.0\.0c/i],
 ['#home-live-patch [data-patch-100c-hotfix-link]','#history-hotfix-100c-15301','https://pathofexile2.com/community/post/15301',/1\.0\.0c Hotfix 4/i]
];
const paint=p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const visible=loc=>loc.evaluate(n=>{
 const vv=window.visualViewport,top=vv?.offsetTop||0,right=vv?.width||innerWidth,bottom=top+(vv?.height||innerHeight);
 const rs=[...n.getClientRects()].filter(r=>r.width>0&&r.height>0);
 return rs.length>0&&rs.every(r=>r.top>=top&&r.bottom<=bottom&&r.left>=0&&r.right<=right&&n.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)));
});
(async()=>{
 const b=await browserType.launch(options);
 try{
  for(const [width,height]of [[320,568],[390,844],[568,320],[667,375],[1920,900]]){
   const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce',serviceWorkers:'block'});
   p.setDefaultTimeout(12000);
   try{
    await p.route('**/*',r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
    if(engine==='webkit')await p.addInitScript(()=>window.addEventListener('DOMContentLoaded',()=>{document.documentElement.style.fontSize='200%';},{once:true}));
    await p.bringToFront();
    await p.goto(base.href,{waitUntil:'commit'});
    const home=p.locator('#page-overview.active');
    await home.locator('#home-build-query').waitFor();
    await paint(p);
    const primary=home.locator(routes[0][0]);
    assert.equal(await p.evaluate(()=>scrollY),0);
    assert(await visible(primary),'current patch direct link on first screen, not only visible in DOM');
    assert.equal(await home.locator('[data-patch-100c-link]').count(),1);
    assert.equal(await home.locator('[data-patch-100c-hotfix-link]').count(),1);
    assert.equal(await home.locator('#hero-patch-action').getAttribute('href'),'#patch=1.0.0','indexed browse route stays separate');
    assert.equal(await home.locator('#hero-patch-action').innerText(),'Browse 1.0.0 launch changes →','the launch index is not the current patch');
    assert.equal(await home.locator('section[aria-labelledby="home-upcoming-title"] a[href="#history-upcoming-11223"]').count(),1);
    assert(await home.evaluate(root=>{
     const list=['#home-build-search','#home-play-title','#home-change-title','#home-upcoming-title'].map(s=>root.querySelector(s));
     return list.slice(1).every((node,i)=>list[i].compareDocumentPosition(node)&Node.DOCUMENT_POSITION_FOLLOWING)
      &&document.documentElement.scrollWidth===document.documentElement.clientWidth;
    }));
    for(const [selector,hash,source,label]of routes){
     const link=home.locator(selector);
     assert.match(await link.innerText(),label);
     assert.equal(await link.getAttribute('href'),hash);
     await link.focus();
     await paint(p);
     assert(await visible(link),`trusted keyboard opener ${selector} is in view at ${width}x${height}: ${JSON.stringify(await link.evaluate(e=>({rects:[...e.getClientRects()].map(r=>[r.left,r.top,r.right,r.bottom,document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.outerHTML.slice(0,90)]),height:innerHeight,focused:document.activeElement===e,scroll:scrollY})))}`);
     await p.keyboard.press('Enter');
     const anchor=p.locator('#page-p100.active '+hash);
     await anchor.waitFor();
     await p.waitForFunction(sel=>document.activeElement?.matches(sel),hash);
     await paint(p);
     assert.equal(new URL(p.url()).hash,hash);
     assert(await visible(anchor),'exact History heading not behind sticky controls');
     if(hash==='#history-hotfix-100c-15301')assert.equal(await p.locator('#page-p100.active section[aria-labelledby="history-hotfix-100c-15301"] .release-eyebrow').innerText(),'LATEST HOTFIX');
     await p.keyboard.press('Tab');
     const official=p.locator('#page-p100.active section[aria-labelledby="'+hash.slice(1)+'"] a[href="'+source+'"]');
     assert(await official.evaluate(node=>node===document.activeElement));
     await p.goBack({waitUntil:'commit'});
     await home.waitFor();
     await p.waitForFunction(sel=>document.activeElement?.matches(sel),selector);
     await paint(p);
     assert(await visible(link),'Back restores the same visible link');
    }
    console.log(engine,width,height,'first-screen patch + exact latest Hotfix + trusted Back passed');
   }finally{await p.close();}
  }
 }finally{await b.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
