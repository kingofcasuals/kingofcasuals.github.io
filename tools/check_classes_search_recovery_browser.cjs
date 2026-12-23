'use strict';
const assert=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),base=new URL('/',process.argv[2]).href;
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const [width,height] of [[320,700],[568,360],[720,820],[1920,1080]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<900,isMobile:width<900&&engine!=='firefox',reducedMotion:'reduce'});
  await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
  await page.goto(base+'#page=classes');
  const classes=page.locator('#page-classes.active'),search=classes.getByRole('textbox',{name:'Search classes and ascendancies'});
  const count=classes.locator('#classResultCount'),grid=classes.locator('#class-grid-container');
  const clear=grid.getByRole('button',{name:'Clear class filter',exact:true});
  await search.waitFor();
  await page.evaluate(()=>document.documentElement.style.zoom='2');
  await search.fill('Infernalist');
  const witch=grid.locator('#cls-witch');
  await witch.waitFor();
  const history=await page.evaluate(()=>history.length);
  const filter=classes.getByRole('button',{name:'New in 1.0',exact:true});
  await filter.press('Enter');
  await grid.getByText('Your search matches classes outside this filter. Choose All classes to see them.',{exact:true}).waitFor();
  assert.equal(await count.getAttribute('role'),'status');assert.equal(await count.getAttribute('aria-atomic'),'true');
  assert.match(await count.innerText(),/Showing 0 /);
  assert.equal(await filter.getAttribute('aria-pressed'),'true');
  for(let i=0;i<10&&!await clear.evaluate(x=>x===document.activeElement);i++)await page.keyboard.press('Tab');
  assert.ok(await clear.evaluate(x=>x===document.activeElement));
  await page.keyboard.press('Enter');
  await witch.waitFor();
  assert.equal(await clear.count(),0);
  assert.equal(await search.inputValue(),'Infernalist');
  assert.ok(await search.evaluate(x=>{const r=x.getBoundingClientRect();return x===document.activeElement&&x.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}));
  assert.equal(await classes.getByRole('button',{name:'All classes',exact:true}).getAttribute('aria-pressed'),'true');
  assert.equal(await page.evaluate(()=>history.length),history);
  assert.equal(new URL(page.url()).hash,'#page=classes');
  await search.fill('zznotaclass314159');
  await grid.getByText('No classes match your search.',{exact:true}).waitFor();
  assert.equal(await clear.count(),0);
  assert.equal(await grid.locator('.class-card').count(),0);
  const clearSearch=grid.getByRole('button',{name:'Clear search',exact:true});
  await clearSearch.waitFor();
  await filter.press('Enter');
  assert.equal(await filter.getAttribute('aria-pressed'),'true');
  assert.equal(await search.inputValue(),'zznotaclass314159');
  await clearSearch.waitFor();
  if(width===320){
   await clearSearch.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
   const point=await clearSearch.evaluate(el=>{
    const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
    return {x,y,hit:el.contains(document.elementFromPoint(x,y))};
   });
   assert.ok(point.hit,JSON.stringify(point));
   await page.touchscreen.tap(point.x,point.y);
   assert.equal(await search.evaluate(el=>document.activeElement===el),false,'touch recovery must not open the keyboard');
  }else{
   for(let i=0;i<10&&!await clearSearch.evaluate(el=>el===document.activeElement);i++)await page.keyboard.press('Tab');
   assert.ok(await clearSearch.evaluate(el=>el===document.activeElement));
   await page.keyboard.press('Enter');
   assert.ok(await search.evaluate(el=>{const r=el.getBoundingClientRect();return el===document.activeElement&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}));
  }
  assert.equal(await search.inputValue(),'');
  assert.equal(await clearSearch.count(),0);
  assert.equal(await filter.getAttribute('aria-pressed'),'true','clearing search keeps the selected chip');
  assert.ok(await grid.locator('.class-card').count()>0);
  assert.equal(await page.evaluate(()=>history.length),history);
  assert.equal(new URL(page.url()).hash,'#page=classes');
  await classes.getByRole('button',{name:'All classes',exact:true}).press('Enter');
  await search.fill('Knight');
  await grid.getByRole('button',{name:'History for Knight',exact:true}).waitFor();
  const layout=await page.evaluate(()=>{
   const root=document.documentElement;
   const controls=[...document.querySelectorAll('.classes-roster-toolbar .toolbar-row .btn')].map(x=>{
    const r=x.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(x);
    const lines=[...range.getClientRects()];
    return {label:x.textContent.trim(),width:r.width,height:r.height,contained:lines.every(t=>t.left>=r.left-1&&t.right<=r.right+1)};
   });
   return {vw:root.clientWidth,scroll:root.scrollWidth,controls};
  });
  assert.ok(layout.scroll<=layout.vw+1,JSON.stringify({width,...layout}));
  assert.deepEqual(layout.controls.map(x=>x.label),['Expand All Ascendancies','Collapse all Ascendancies']);
  assert.ok(layout.controls.every(x=>x.height>=44&&x.width>0&&x.contained),JSON.stringify({width,...layout}));
  console.log('PASS',engine,width,'clear only masking filter, keyboard focus, query/history and no-results distinction at 200%');
  await page.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
