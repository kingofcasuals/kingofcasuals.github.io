'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const {[e]:engine}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href,width=Number(process.argv[3])||390;
const {rows}=require('../docs/poe2/data/item-named-ring-jewel-sockets3.json');
const card=(page,id)=>page.locator('[id="item-panel-'+id+'"]');
const href=id=>'#item='+encodeURIComponent(id);
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const [id,proof] of Object.entries(rows)){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   p.setDefaultTimeout(10000);
   try{
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await p.goto(base+href(id),{waitUntil:'commit'});
    const history=card(p,id).locator('[data-socket-ring-history]'),summary=history.locator('summary');
    await summary.waitFor();
    assert.equal(await history.getAttribute('open'),null,'cold bookmark must not pre-open archive comparison');
    await summary.press('Enter');
    const older=history.locator('a[href="#item='+encodeURIComponent(proof.namedProfile.archiveId)+'"]');
    await older.press('Enter');
    const archived=card(p,proof.namedProfile.archiveId).locator('[data-historical-rename-link]');
    await archived.waitFor();
    await p.goBack();
    await p.waitForURL(base+href(id));
    await history.waitFor();
    const exact=await older.elementHandle({timeout:4000});
    await p.waitForFunction(link=>{
     const sticky=Math.max(0,...[...document.querySelectorAll('.mobile-bar,.top-chrome')]
      .filter(el=>el.offsetHeight&&getComputedStyle(el).position==='sticky').map(el=>el.getBoundingClientRect().bottom));
     const rect=link.getBoundingClientRect();
     return document.activeElement===link&&link.closest('details')?.open&&rect.bottom<=innerHeight&&rect.top>=sticky;
    },exact,{timeout:4500});
    await p.goForward();await archived.waitFor();
    assert.equal(new URL(p.url()).hash,href(proof.namedProfile.archiveId));
    // Reuse the same current history entry: an earlier keyboard receipt must
    // not be replayed after the very same link is later opened with a pointer.
    await p.goBack();await older.waitFor();
    await older.click();await archived.waitFor();
    await p.goBack();await history.waitFor();
    assert.equal(await history.getAttribute('open'),null,'pointer Back must not force the drawer open');
    assert.equal(await older.evaluate(link=>document.activeElement===link),false);
    console.log('PASS',e,width,id,'keyboard archive Back, then Forward');
   }finally{await p.close();}
  }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
