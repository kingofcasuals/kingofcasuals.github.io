'use strict';
const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium',root=new URL('/',process.argv[2]).href;
const {[engine]:type}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const browser=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const [width,height,zoom] of [[320,568,2],[1920,900,1]]){
  let page,media=0;
  async function show(){
   await page?.close();
   page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
   page.setDefaultTimeout(12000);
   await page.route('**/*',r=>{
    const url=r.request().url();
    // Playback is deferred by the controlled media promise below. Don't also
    // start a platform decoder every time this fixture remounts the clip.
    if(url.endsWith('.mp4')){media++;return r.abort();}
    return url.startsWith(root)?r.continue():r.abort();
   });
   await page.addInitScript(()=>{
    const state={calls:0,pauses:0};
    window.__campaignClipFixture=state;
    HTMLMediaElement.prototype.play=function(){
     state.calls++;
     return new Promise((resolve,reject)=>{state.resolve=resolve;state.reject=reject;});
    };
    HTMLMediaElement.prototype.pause=function(){state.pauses++;};
   });
    await page.goto(root+'#page=tips');
    await page.evaluate(zoom=>{document.documentElement.style.fontSize=(100*zoom)+'%';},zoom);
    const requestsBefore=media;
    const clip=page.locator('#campaign-bonus-clip'),outer=page.locator('#quick-1-0-tips > details').filter({has:clip});
    await outer.locator(':scope > summary').press('Enter');
    await clip.locator(':scope > summary').press('Enter');
    const demo=page.getByRole('link',{name:'GGG’s demonstration ↗',exact:true});
    await demo.waitFor();
    a.equal(await clip.locator('video').count(),0,'video mounts only on Play');
    a.equal(media,requestsBefore,'opening either disclosure does not request media');
    const play=clip.getByRole('button',{name:'Play clip',exact:true});
    await play.press('Enter');
    await page.waitForFunction(()=>window.__campaignClipFixture.calls===1);
    return {outer,clip,play,demo,video:clip.locator('video')};
   }
   const active=el=>el.evaluate(e=>e===document.activeElement);
   const settle=async(success)=>{await page.evaluate(success=>{
    const state=window.__campaignClipFixture;
    if(success)state.resolve();else state.reject(new DOMException('fixture failure','NotSupportedError'));
   },success);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));};
   try{
   a.equal(media,0);
   let controls=await show();
   await page.keyboard.press('Shift+Tab');await page.keyboard.press('Shift+Tab');
   a.equal(await active(controls.demo),true,'trusted tab moves away before playback resolves');
   await settle(true);
   a.equal(await active(controls.demo),true,'delayed success must not take focus back');
   controls=await show();await settle(true);
   a.equal(await active(controls.video),true,'still on Play: focus the successful video');
   controls=await show();await settle(false);
   a.equal(await active(controls.play),true,'failed playback keeps focus at Play');
   a.match(await controls.clip.getByRole('status').innerText(),/video couldn’t play.*GGG’s demonstration/);
   a.match(await controls.clip.getByRole('link',{name:'GGG’s demonstration'}).getAttribute('href'),/campaign_character_bonus_respec/);
   await controls.play.press('Enter');await page.waitForFunction(()=>window.__campaignClipFixture.calls===2);await settle(true);
   a.equal(await active(controls.video),true,'Retry remains available and can succeed');
   controls=await show();await page.keyboard.press('Shift+Tab');await page.keyboard.press('Shift+Tab');await settle(false);
   a.equal(await active(controls.demo),true,'delayed failure must not take focus back');
   controls=await show();const outerSummary=controls.outer.locator(':scope > summary');
   await outerSummary.press('Enter');await page.waitForFunction(()=>window.__campaignClipFixture.pauses>0);await settle(true);
   a.equal(await active(outerSummary),true,'closed ancestor keeps its focus after delayed media');
   console.log('PASS',engine,width,height,zoom,'lazy video, delayed focus, retry and collapse');
  }finally{await page?.close();}
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
