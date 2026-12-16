'use strict';
const {assertSocketRingProfile}=require('./named_socket_ring_witness.cjs');
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const {[e]:engine}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href,width=Number(process.argv[3])||390;
const {rows}=require('../docs/poe2/data/item-named-ring-jewel-sockets3.json');
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const [id,proof] of [...Object.entries(rows),...['cold','fire','lightning'].map(x=>['unique:sekhema-s-resolve-'+x+':regular',null])]){
   const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   try{
    await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    const pane=page.locator('[role=region][id^="item-panel-"]');
    const block=pane.locator('[data-current-named-ring-socket]');
    if(proof){
     await assertSocketRingProfile(pane,id);
     const history=pane.locator('[data-socket-ring-history]');
     await history.locator('summary').press('Enter');
     const older=history.locator('a[href^="#item="]');
     await older.press('Enter');
     const archived=page.locator('[id="item-panel-'+proof.namedProfile.archiveId+'"]');
     await archived.locator('[data-historical-rename-link]').waitFor();
     assert.equal(await archived.locator('[data-current-named-ring-socket],[data-current-socket-ring-native],[data-item-acquisition]').count(),0,id);
     const newer=archived.locator('[data-historical-rename-link] a[href^="#item="]');
     await newer.press('Enter');
     await assertSocketRingProfile(pane,id);
     const ordinary='base:'+proof.jewel.toLowerCase()+'-ring:regular';
     await page.goto(base+'#item='+encodeURIComponent(ordinary),{waitUntil:'commit'});
     const normal=page.locator('[id="item-panel-'+ordinary+'"]');await normal.waitFor();
     await normal.getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});
     assert.equal(await normal.locator('[data-current-named-ring-socket],[data-current-socket-ring-native],[data-socket-ring-history],[data-item-acquisition]').count(),0);
     assert.doesNotMatch(await normal.innerText(),/Jewels only|per equipped item with a/i);
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    }else{
     await pane.getByRole('heading',{name:/Sekhema.?s Resolve/i}).first().waitFor({timeout:24000});
     assert.equal(await block.count(),0);
    }
    console.log('PASS',e,width,id);
   }finally{await page.close();}
  }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
