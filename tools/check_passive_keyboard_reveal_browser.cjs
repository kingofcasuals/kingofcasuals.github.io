const a=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await pw[process.env.GUIDE_BROWSER||'chromium'].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const method of ['keyboard','pointer']){
  // Each case starts on a fresh visit with no saved history entry.
  const p=await b.newPage({viewport:{width:1440,height:650}}),q=id=>p.locator('#'+id);
  const visibleFocus=async id=>{
   await p.waitForFunction(id=>{const el=document.getElementById(id);return el===document.activeElement&&el.getBoundingClientRect().top<innerHeight&&el.getBoundingClientRect().bottom>0;},id,{timeout:5000});
  };
  await p.goto(new URL('/passive-map/',process.argv[2]).href);
  await q('planner-class').waitFor();
  await q('planner-class').press('r');
  if(method==='keyboard'){
   await q('planner-apply').press('Enter');await visibleFocus('map');
  }else{
   await q('planner-apply').click();
   a.equal(await p.evaluate(()=>scrollY),0,'pointer Apply does not jump');
  }
  await q('query').fill('35234');await q('query').press('Enter');
  await q('results').locator('button').first().press('Enter');
  const button=q('planner-preview-route'); await button.scrollIntoViewIfNeeded();
  if(method==='keyboard'){
   await button.press('Enter');await visibleFocus('planner-confirm-route');
  }else{
   // The test runner may scroll nested containers before it sends pointerdown.
   // Check the input event's actual viewport against the settled app response.
   await button.evaluate(el=>el.addEventListener('pointerdown',()=>{window.previewPointerScroll=scrollY;},{once:true}));
   await button.click();
   const [atPointer,after]=await p.evaluate(()=>[window.previewPointerScroll,scrollY]);
   a.ok(Number.isFinite(atPointer),'pointer event reached Preview');
   a.equal(after,atPointer,'pointer Preview does not jump');
  }
  await q('planner-confirm-route').press('Enter');
  a.equal(await q('planner-summary').locator('.planner-pick').count(),2);
  await p.close();
 }
 console.log('PASS 1440×650 keyboard Apply and Preview reveal focus; pointer preserves viewport; route confirms');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
