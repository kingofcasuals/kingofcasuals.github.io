'use strict';
const assert=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),base=new URL('/',process.argv[2]).href;
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const [w,h] of [[320,568],[1920,1080]]){
  const p=await b.newPage({viewport:{width:w,height:h},hasTouch:w===320,isMobile:w===320&&engine!=='firefox',reducedMotion:'reduce'});p.setDefaultTimeout(10000);
  try{
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const page='#page-media.active',source=p.locator(page);
   const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
   const pos=()=>p.evaluate(()=>[scrollY,...Array.from(document.querySelectorAll('#page-media.active .media-strip'),x=>x.scrollLeft)]);
   const media=async()=>{await p.goto(base+'#page=media');await source.waitFor();if(w===320)await p.addStyleTag({content:'html{font-size:200%!important}'});};
   await media();
   for(const label of ['spirit-walker','martial-artist']){
    const id='asc-historical-'+label,hash='#'+id,link=source.locator('#media-'+label+'-showcase a[href="'+hash+'"]');
    const heading=p.locator('#page-classes.active article[id="'+id+'"] > h3');
    const visible=()=>link.evaluate(e=>{
     const r=e.getBoundingClientRect();
     return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    });
    const card=source.locator('#media-'+label+'-showcase');
    const previous=label==='spirit-walker'?card.getByRole('link',{name:'Spirit Walker forum post ↗',exact:true}):
     card.getByRole('link',{name:'0.5.0: Martial Artist Showcase ↗',exact:true});
    await previous.press('Tab');
    assert.equal(await link.evaluate(e=>e===document.activeElement),true,label+' native Tab order');
    const initial=await link.evaluate(async e=>{
     // Wait for real painted frames, including on a throttled hosted browser.
     const rail=e.closest('.media-strip'),rect=r=>[r.x,r.y,r.width,r.height],until=performance.now()+3500;
     let streak=0;const tail=[];
     do{
      await new Promise(requestAnimationFrame);
      const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
      const ready=document.activeElement===e&&e.contains(hit);
      streak=ready?streak+1:0;
      tail.push({r:rect(r),fragments:Array.from(e.getClientRects(),rect),rail:rect(rail.getBoundingClientRect()),
       railX:rail.scrollLeft,railWidth:rail.scrollWidth,snap:getComputedStyle(rail).scrollSnapType,
       stickyEdge:Math.max(0,...Array.from(document.querySelectorAll('.mobile-bar,.top-chrome'))
        .filter(x=>x.offsetHeight&&getComputedStyle(x).position==='sticky').map(x=>x.getBoundingClientRect().bottom)),
       hit:hit?.tagName+' '+hit?.className,focus:document.activeElement===e});
      if(tail.length>3)tail.shift();
     }while(streak<2&&(tail.length<2||performance.now()<until));
     return {ready:streak===2,tail};
    });
    assert.equal(initial.ready,true,JSON.stringify({label,width:w,engine,geometry:initial.tail}));
    const before=await pos();assert.equal(before.length,4);
    await p.keyboard.press('Enter');await heading.waitFor();assert.equal(new URL(p.url()).hash,hash);
    assert.equal(await heading.evaluate(e=>e===document.activeElement),true);
    await p.goBack({waitUntil:'commit'});await source.waitFor();
    await p.waitForFunction(s=>document.activeElement?.matches(s),page+' #media-'+label+'-showcase a[href="'+hash+'"]');
    await settle();
    const after=await pos();
    assert.equal(await visible(),true);
    assert.equal(after.length,before.length);
    const primaryRail=await link.evaluate(e=>1+[...document.querySelectorAll('#page-media.active .media-strip')].indexOf(e.closest('.media-strip')));
    assert.ok(primaryRail>0);
    assert.ok(after.every((x,i)=>i===primaryRail||Math.abs(x-before[i])<=1.5),JSON.stringify({label,before,after}));
    if(Math.abs(after[primaryRail]-before[primaryRail])>1.5){
     const originCard=await link.evaluate(e=>{
      const rail=e.closest('.media-strip'),card=e.closest('.media-card'),r=rail.getBoundingClientRect(),c=card.getBoundingClientRect();
      return {overlap:Math.min(r.right,c.right)-Math.max(r.left,c.left),width:Math.min(r.width,c.width)};
     });
     assert.ok(originCard.overlap>=originCard.width*.7,'If snap shifts the rail back, return to the exact activating card, not its neighbor');
    }
    if(w===320)await link.tap();else await link.click();
    await heading.waitFor();assert.equal(new URL(p.url()).hash,hash);
    await p.goBack({waitUntil:'commit'});await source.waitFor();await settle();
    assert.equal(await link.evaluate(e=>e===document.activeElement),false,'Pointer must not replay keyboard focus');
   }
   const cold=await b.newPage();try{
    await cold.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await cold.goto(base+'#asc-historical-spirit-walker');
    await cold.locator('#page-classes.active #asc-historical-spirit-walker h3').waitFor();
    assert.equal(await cold.locator('#page-media.active').count(),0);
   }finally{await cold.close();}
   console.log('PASS',engine,w,'Spirit Walker and Martial Artist exact archived stats links, Back focus and rails, pointer and cold negatives');
  }finally{await p.close()}
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
