const a=require('node:assert/strict'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
for(const [width,near] of [[390,true],[390,false],[1280,false]])for(const focus of [false,true]){
 const p=await b.newPage({viewport:{width,height:width===390?640:900},isMobile:width===390,hasTouch:width===390});
 const q=id=>p.locator('#'+id),map=near?'planner-map-':'planner-',
  prev=near?map+'preview':map+'preview-route',confirm=near?map+'confirm':map+'confirm-route',cancel=near?map+'cancel':map+'cancel-route';
 // Isolate the route's scroll assertions from the independently displayed seasonal footer.
 // The dedicated promo test runs this same planner with the footer before/after its official times.
 await p.clock.setFixedTime(new Date('2026-12-11T17:59:59Z'));
 await p.goto(new URL('passive-map/',process.argv[2]).href);
 await q('planner-class').waitFor();await q('planner-class').focus();await p.keyboard.press('r');await p.keyboard.press('Tab');await p.keyboard.press('Tab');await p.keyboard.press('Enter');
 await q('planner-summary').getByText('Ranger',{exact:true}).waitFor();
 if(focus)await q('planner-focus').press('Enter');
 await q('query').fill('35234');await q('query').press('Enter');await q('results').locator('[data-node-id="35234"]').press('Enter');
 const state=()=>p.evaluate(()=>({focus:document.activeElement.id,scroll:scrollY,mode:document.getElementById('planner-focus').getAttribute('aria-pressed'),zoom:document.getElementById('zoom-level').textContent,link:document.querySelector('#node a[href*="passive-node"]').getAttribute('href'),picks:document.querySelectorAll('#planner-summary .planner-pick').length,draft:localStorage.getItem('kingofcasuals.passive-planner.draft.v1.e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a')}));
 await q(prev).press('Enter');await q(confirm).waitFor();a.equal((await state()).focus,confirm);
 if(!near){await p.keyboard.press('Tab');a.equal((await state()).focus,cancel);}
 await p.waitForTimeout(70);const before=await state();await p.keyboard.press('Escape');await p.waitForTimeout(70);const after=await state();
 console.log(width,near?'near':'details',focus?'Focus':'standard',JSON.stringify({before,after,confirmStillVisible:await q(confirm).isVisible()}));
 if(process.argv[3]==='baseline'){await p.close();continue;}
 a.ok(!await q(confirm).isVisible());a.ok(!await q(near?'planner-confirm-route':'planner-map-confirm').isVisible());
 const maxScroll=await p.evaluate(()=>document.scrollingElement.scrollHeight-innerHeight);
 a.deepEqual(after,{...before,focus:prev,scroll:Math.min(before.scroll,maxScroll)});
 if(focus){await p.keyboard.press('Escape');a.equal((await state()).mode,'false');a.equal((await state()).focus,'planner-focus');}
 await p.close();
}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
