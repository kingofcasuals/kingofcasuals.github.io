const a=require('node:assert/strict'), {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [390,1440]){
  const p=await browser.newPage({viewport:{width,height:900},hasTouch:width===390});
  // Outside the limited-time campaign; its own unrelated art is tested separately.
  await p.clock.setFixedTime(new Date('2026-12-26T12:00:00Z'));
  const imageUrls=[], atlasRe=/\/passive-icons-normal\.[a-f0-9]{64}\.webp$/;
  p.on('request',req=>{if(req.resourceType()==='image')imageUrls.push(new URL(req.url()).pathname);});
  const sheet=p.waitForResponse(r=>atlasRe.test(new URL(r.url()).pathname)&&r.ok());
  await p.goto(new URL('/passive-map/',process.argv[2]).href);
  const res=await sheet;a.equal(await res.finished(),null);a.match(res.headers()['content-type'],/image\/webp/);
  const classBox=p.locator('#planner-class');await classBox.selectOption({label:'Shadow'});
  await p.locator('#planner-apply').click();
  const q=p.locator('#query');await q.fill('42857');await q.press('Enter');
  await p.locator('#results button').first().press('Enter');
  const c=p.locator('#map');await c.press('+');await c.press('ArrowRight');
  await p.locator('#zoom-level').getByText(/× fit/).waitFor();
  const portraitSheets=imageUrls.filter(path=>/\/passive-map\/portraits\.[a-f0-9]{64}\.webp$/.test(path));
  a.equal(portraitSheets.length,1,JSON.stringify(imageUrls));
  const sheets=imageUrls.filter(path=>!path.includes('/assets/backdrops/')&&!portraitSheets.includes(path));
  a.equal(sheets.length,1,JSON.stringify(imageUrls));a.match(sheets[0],atlasRe);
  await p.close();console.log('PASS',width,'one successful node-art atlas, no art per node or disabled-art duplicate');
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
