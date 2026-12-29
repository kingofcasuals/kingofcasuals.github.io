'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const id='p100-item-temple-tablet',selector='[data-eid="'+id+'"]';
const exact='https://poe2db.tw/us/Temple_Tablet';
const official="https://pathofexile2.com/community/post/683/comment/1831#:~:text=Fixed%20a%20bug%20where%20monsters%20guarding%20an%20Ancient%20Beacon%20could%20not%20drop%20Temple%20Tablets.";
(async()=>{
 const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   page.setDefaultTimeout(10000);
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await page.goto(base+'#page=search-roadmap');
   const search=page.getByRole('combobox',{name:'Search patch changes',exact:true});
   const result=page.locator('#container-global '+selector);
   for(const q of ['Temple Tablet','Ancient Beacon','Temple Tablets']){
    await search.fill(q);
    await result.waitFor();
    assert.equal(await result.count(),1);
   }
   const verify=async row=>{
    await row.waitFor();
    const detail=row.locator('.entry-detail-inner');
    await detail.waitFor();
    assert.ok((await detail.evaluate(el=>[...el.childNodes].filter(node=>node.nodeType===Node.TEXT_NODE)
      .map(node=>node.textContent.trim()))).includes('Ancient Beacon guards can drop Temple Tablets.'));
    const db=detail.getByRole('link',{name:'Temple Tablet on PoE2DB',exact:true});
    const patch=detail.getByRole('link',{name:'Find this change in the patch notes',exact:true});
    assert.equal(await db.getAttribute('href'),exact);
    assert.equal(await patch.getAttribute('href'),official);
    assert.equal(await db.getAttribute('target'),'_blank');
    assert.equal(await patch.getAttribute('target'),'_blank');
    assert.doesNotMatch(await row.innerText(),/Type unconfirmed|guaranteed|always drops|drop level|level 65|1\.0\.0b/i);
   };
   await result.getByRole('button',{name:/^Details for Temple Tablet/}).press('Enter');
   await verify(result);
   await page.goto(base+'#'+id);
   const history=page.locator('#page-p100.active .entry-row.open'+selector);
   await verify(history);
   await page.reload();
   await verify(history);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   console.log('PASS',engine,width,'launch acquisition, exact database link, three queries and 1.0 History deep link');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
