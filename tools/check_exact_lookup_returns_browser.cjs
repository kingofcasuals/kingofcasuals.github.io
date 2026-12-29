const assert=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await pw.chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{for(const width of [390,1920]){
 const p=await b.newPage({viewport:{width,height:900}});p.setDefaultTimeout(6500);
 const base=new URL('/',process.argv[2]).href;await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 await p.goto(base+'#items');const search=p.getByRole('combobox',{name:'Search item catalogue'});
 await search.fill('Conqueror Plate');
 const link=p.locator('[data-patch-origin]').first();await link.waitFor();
 const id=await link.getAttribute('data-patch-origin');await link.press('Enter');
 await p.locator('#page-p100.active').waitFor();await p.goBack();
 await p.waitForFunction(id=>document.activeElement?.dataset.patchOrigin===id,id);
 assert.equal(await search.inputValue(),'Conqueror Plate');
 await p.goto(base+'#page=media');await p.locator('#page-media.active').waitFor();
 assert.equal(await p.locator('.nav-link[data-page=media][aria-current=page]').count(),1);
 const checked=await p.locator('#page-media .media-card').evaluateAll(cards=>cards.flatMap(c=>{
 const a=c.querySelector('a.media-img-link'),b=c.querySelector('a.media-title-link');
 if(b?.matches('.media-unified-video')&&b.querySelector('.media-img-link'))return [Number(b.tabIndex>=0)];
 return a&&b&&a.href===b.href?[Number(a.tabIndex>=0)+Number(b.tabIndex>=0)]:[];
 }));
 assert(checked.length>=30);assert(checked.every(n=>n===1));
 console.log('PASS',width,'restore exact catalogue patch link, current page and unique trailer stop',checked.length);
 }}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});
