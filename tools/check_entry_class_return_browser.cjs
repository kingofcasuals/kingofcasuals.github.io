const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const id='p100-sup-12-feeding-frenzy-ii', row='#page-p100.active [data-eid="'+id+'"]', link=row+' [data-entry-classes-link]';
(async()=>{
 // Isolate the two actual browser-level popup tests: closing a previous
 // context/process must not leave the next opener in a background target.
 for(const width of [320,1280]){
  const b=await browser.launch({executablePath});try{
  const c=await b.newContext({viewport:{width,height:800},reducedMotion:'reduce'});
  try{
   await c.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   // Give the actual modifier-click its own cold History visit. This avoids
   // carrying transient Home transition state into the separate-tab witness.
   const source=await c.newPage();
   await source.goto(base+'#page=p100');
   await source.locator('#search-p100').fill('Feeding Frenzy II');
   const sourceToggle=source.locator(row+' .toggle-label');
   await sourceToggle.press('Enter');
   const newTabLink=source.locator(link);
   assert.equal(await newTabLink.getAttribute('href'),'#page=classes');
   // A modified click uses the native link, and Shift requests foreground
   // inspection in Chromium/Firefox rather than a suspended background tab.
   await source.bringToFront();
   await source.evaluate(()=>document.addEventListener('click',ev=>{
    if(ev.target.closest('[data-entry-classes-link]'))window.__classesGesture={trusted:ev.isTrusted,button:ev.button,ctrl:ev.ctrlKey,shift:ev.shiftKey,blocked:ev.defaultPrevented,href:ev.target.closest('a').href};
   }));
   const pending=c.waitForEvent('page',{timeout:12000}).catch(()=>null);
   await newTabLink.click({modifiers:['Control','Shift']});
   const gesture=await source.evaluate(()=>window.__classesGesture);
   assert.deepEqual(gesture,{trusted:true,button:0,ctrl:true,shift:true,blocked:false,href:base+'#page=classes'});
   const tab=await pending; assert.ok(tab,'Native modified click did not create a page; trusted hyperlink was not prevented');
   await tab.bringToFront();
   await tab.waitForURL(base+'#page=classes',{waitUntil:'commit'});
   await tab.locator('#page-classes.active').waitFor();
   assert.equal(new URL(tab.url()).hash,'#page=classes');
   assert.equal(new URL(source.url()).hash,'#page=p100');
   assert.equal(await source.locator('#search-p100').inputValue(),'Feeding Frenzy II');
   assert.equal(await sourceToggle.getAttribute('aria-expanded'),'true');
   await tab.close();
   await source.close();
   const p=await c.newPage();
   const focused=selector=>p.waitForFunction(s=>document.activeElement?.matches(s),selector);
   await p.goto(base);const count=await p.evaluate(()=>history.length);
   const result=p.locator(row),toggle=result.locator('.toggle-label');
   // Enter History through its real Home link. The specific patch shortcut
   // goes to #patch=1.0.0, not to the result-list origin being tested.
   const historyLink=p.locator('#home-live-patch a[href="#page=p100"]');
   await historyLink.press('Enter');
   await p.waitForURL(base+'#page=p100');
   await p.locator('#page-p100.active').waitFor();
   await p.locator('#search-p100').fill('Feeding Frenzy II');
   await toggle.press('Enter');
   const classLink=result.getByRole('link',{name:/Classes Page/});
   assert.equal(await classLink.getAttribute('href'),'#page=classes');
   assert.equal(new URL(p.url()).hash,'#page=p100');
   await classLink.press('Enter');
   await p.locator('#page-classes.active').waitFor();
   assert.equal(new URL(p.url()).hash,'#page=classes');
   assert.equal(await p.evaluate(()=>history.state?.entryClassesOrigin),undefined);
   await p.goBack();await focused(link);
   assert.equal(new URL(p.url()).hash,'#page=p100');
   assert.equal(await p.locator('#search-p100').inputValue(),'Feeding Frenzy II');
   assert.equal(await toggle.getAttribute('aria-expanded'),'true');
   assert.ok(await p.locator(link).evaluate(el=>el.contains(document.elementFromPoint(el.getBoundingClientRect().left+1,el.getBoundingClientRect().top+1))));
   await p.goForward();await p.locator('#page-classes.active').waitFor();
   await p.goBack();await focused(link);
   await p.goBack();await p.locator('#page-overview.active').waitFor();
   assert.equal(p.url(),base);
   assert.equal(await p.evaluate(()=>history.length),count+2);
   assert.doesNotMatch(await p.evaluate(()=>JSON.stringify(history.state)),/Feeding Frenzy/i,'does not store query text');
   const cold=await c.newPage();
   await cold.goto(base+'#'+id);await cold.locator(row+'.highlight .toggle-label').waitFor();
   assert.equal(await cold.locator(row+'.highlight .toggle-label').getAttribute('aria-expanded'),'true');
   assert.equal(new URL(cold.url()).hash,'#'+id);
   await cold.locator(row).getByRole('link',{name:/Classes Page/}).press('Enter');
   await cold.locator('#page-classes.active').waitFor();
   assert.equal(await cold.evaluate(()=>history.state?.entryClassesOrigin),undefined);
   await cold.goBack();await cold.locator(row+'.highlight .toggle-label').waitFor();
   assert.equal(new URL(cold.url()).hash,'#'+id);
   assert.equal(await cold.locator(row+'.highlight .toggle-label').getAttribute('aria-expanded'),'true');
   console.log('PASS '+engine+' '+width+'px: Back restores exact patch row and then Home; no extra history or altered cold exact links');
  }finally{await c.close();}
  }finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exit(1)});
