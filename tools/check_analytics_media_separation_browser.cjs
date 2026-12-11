const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try {
  for(const width of [390,1440]){
   const page=await browser.newPage({viewport:{width,height:900}});
   const base=process.argv[2];
   await page.goto(new URL('#page=analytics',base).href);
   const analysis=page.locator('#page-analytics.active');
   await analysis.waitFor();
   assert.equal(await analysis.getByText('CLICKABLE MEDIA',{exact:true}).count(),0);
   assert.equal(await analysis.getByRole('heading',{name:/Developer Deep-Dives/}).count(),0);
   await analysis.locator('.coverage-drawer summary').waitFor();
   assert.equal(await analysis.locator('#chart-ascendancy').count(),1);
   await page.goto(new URL('#page=media',base).href);
   const media=page.locator('#page-media.active');
   await media.locator('#official-media').waitFor();
   const official=media.getByRole('link',{name:/The Fall of Innocence.*1.0 Release Cinematic/}).filter({hasText:/The Fall of Innocence/});
   assert.equal(await official.getAttribute('href'),'https://www.youtube.com/watch?v=OMZWxGkBE2w');
   assert.equal(await page.locator('.guide-end').count(),1);
   console.log('PASS',width,'Analysis keeps stats, no empty media heading; Media and shared footer intact');
   await page.close();
  }
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
