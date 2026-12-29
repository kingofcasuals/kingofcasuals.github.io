'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE;
const minimumFont=process.env.CATALOGUE_SCOPE_MIN_FONT?Number(process.env.CATALOGUE_SCOPE_MIN_FONT):0;
const base=new URL('/',process.argv[2]).href;
const catalogue='#page-search-roadmap.active [data-item-results]';
const scopeChips='#page-search-roadmap.active [data-item-scope] button[value]';
const chip=scopeChips+'[value="items"]';
const filterChip=scopeChips+'[value="filters"]';
const filterPanel='#page-search-roadmap.active [data-filter-records]';
const oldItem='unique:forbidden-gaze:regular';
const oldQuery='Forbidden Gaze';
const exactItem='unique:original-sin:regular';
const itemButton=id=>catalogue+' button[data-item-id="'+id+'"]';
const viewports=[[320,568],[390,844],[430,932],[1920,1080]].filter(([w])=>
 process.env.CATALOGUE_SCOPE_WIDTHS?process.env.CATALOGUE_SCOPE_WIDTHS.split(',').includes(String(w)):!minimumFont||w<=390);
const settle=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));

async function install(page){
 await page.addInitScript(({catalogue,scopeChips,filterPanel})=>{
  const focus=()=>{
   const active=document.activeElement;
   return active.id||active.getAttribute('aria-label')||(active.matches(scopeChips)?active.value+'-scope-chip':active.tagName);
  };
  window.catalogueScopeSample=()=>{
   const shared={url:location.hash,depth:history.length,state:history.state,scrollY,focus:focus(),
    query:document.getElementById('search-global').value};
   if(location.hash==='#filter-records'){
    const records=document.querySelector(filterPanel);
    return {...shared,status:records.querySelector('[role=status]').textContent,
     rows:[...records.querySelectorAll('li')].map(row=>[row.textContent,row.querySelector('a')?.hash??null]),
     more:!records.querySelector('[data-filter-more]').hidden};
   }
   const panel=document.querySelector(catalogue);
   const selector=panel.querySelector('label > select');
   return {...shared,version:selector.value,
    status:panel.querySelector('[data-item-status]').textContent,
    disclosure:panel.querySelector('button[aria-controls="item-catalogue-list"]').getAttribute('aria-expanded'),
    rows:[...panel.querySelectorAll('button[data-item-id]')].map(button=>[button.dataset.itemId,button.getAttribute('aria-expanded')]),
    pager:[...panel.querySelectorAll('.item-catalogue-pager span')].map(status=>status.textContent)};
  };
  window.catalogueScopeEvents=[];
  for(const type of ['pointerdown','mousedown','focusin','click']){
   document.addEventListener(type,event=>{
    const scope=event.target.closest(scopeChips)?.value;
    if(scope||type==='focusin')window.catalogueScopeEvents.push({
     type,trusted:event.isTrusted,scope,focus:focus(),
     url:location.hash,scrollY
    });
   },true);
  }
 },{catalogue,scopeChips,filterPanel});
}

async function sample(page){
 return page.evaluate(()=>window.catalogueScopeSample());
}

async function activateSameScope(page,method,focusSelector,chipSelector=chip){
 const activeChip=page.locator(chipSelector);
 const scope=await activeChip.getAttribute('value');
 assert.equal(await activeChip.getAttribute('aria-pressed'),'true');
 await page.locator(focusSelector).focus();
 await activeChip.scrollIntoViewIfNeeded();
 await activeChip.evaluate(element=>{
  const y=element.getBoundingClientRect().top,header=document.querySelector('.mobile-bar');
  if(y>(header?.getBoundingClientRect().bottom||0)+30)window.scrollBy(0,24);
 });
 await settle(page);
 assert.equal(await page.locator(focusSelector).evaluate(el=>el===document.activeElement),true);
 const before=await sample(page);
 await page.evaluate(()=>{window.catalogueScopeEvents.length=0;});
 if(method!=='keyboard'){
  const point=await activeChip.evaluate(element=>{
   const box=element.getBoundingClientRect();
   const x=box.x+box.width/2,y=box.y+box.height/2,v=visualViewport;
   return {x:x-v.offsetLeft,y:y-v.offsetTop,width:v.width,height:v.height,
    hit:element.contains(document.elementFromPoint(x,y))};
  });
  assert.ok(point.hit&&point.x>=0&&point.x<point.width&&point.y>=0&&point.y<point.height,JSON.stringify(point));
  if(method==='touch')await page.touchscreen.tap(point.x,point.y);
  else await page.mouse.click(point.x,point.y);
 }else await page.keyboard.press('Enter');
 await settle(page);
 const after=await sample(page);
 const events=await page.evaluate(()=>window.catalogueScopeEvents);
 assert.ok(events.some(event=>event.type==='click'&&event.scope===scope&&event.trusted),JSON.stringify(events));
 if(process.env.CATALOGUE_SCOPE_TRACE==='1')console.log(JSON.stringify({scope,method,before,after,events}));
 assert.deepEqual(after,before,'Active '+scope+' scope changed the lookup, history, scroll, or focus');
}

async function historical(page,focusTouch){
 await page.goto(base+'#items');
 await page.getByRole('button',{name:'Show items',exact:true}).waitFor();
 const query=page.locator('#search-global');
 // Loreweave now has a verified current item profile; retain it as a current-side witness.
 await query.fill('Loreweave');
 await page.locator(itemButton('unique:loreweave:regular')).waitFor();
 assert.equal((await sample(page)).version,'current');
 assert.equal(await page.getByRole('button',{name:'Show older matches',exact:true}).count(),0);
 await query.fill(oldQuery);
 await page.getByRole('button',{name:'Show older matches',exact:true}).press('Enter');
 await page.locator(itemButton(oldItem)).waitFor();
 const old=await sample(page);
 assert.equal(old.version,'historic');
 assert.match(old.status,/Showing 1–1 of 1 matching item\./);
 assert.deepEqual(old.rows.map(row=>row[0]),[oldItem]);
 if(focusTouch)await activateSameScope(page,'touch','#search-global');
 await activateSameScope(page,'keyboard',chip);
 await page.getByRole('button',{name:'Patch changes',exact:true}).press('Enter');
 await page.getByRole('combobox',{name:'Search patch changes'}).waitFor();
 assert.equal(await page.locator('#item-query-clear').isVisible(),false,'nonempty patch query has its existing Reset only');
 assert.equal(new URL(page.url()).hash,'#page=search-roadmap');
 assert.equal(await query.inputValue(),oldQuery);
 await page.getByRole('button',{name:'Item catalogue',exact:true}).press('Enter');
 await page.getByRole('button',{name:'Show older matches',exact:true}).waitFor();
 assert.equal(new URL(page.url()).hash,'#items');
 assert.equal(await query.inputValue(),oldQuery);
 // Clearing a literal item search is not Reset: keep the chosen older version,
 // replace the existing search entry, preserve native input focus and reopen all.
 await page.getByRole('button',{name:'Show older matches',exact:true}).press('Enter');
 await page.locator(itemButton(oldItem)).waitFor();
 const beforeClear=await sample(page),clear=page.getByRole('button',{name:'Clear item search',exact:true});
 assert.equal(beforeClear.version,'historic');
 assert.deepEqual(await query.evaluate(el=>[el.spellcheck,el.getAttribute('autocorrect'),el.getAttribute('autocapitalize')]),[false,'off','none']);
 await clear.scrollIntoViewIfNeeded();
 if(!focusTouch){
  await query.focus();await page.keyboard.press('Tab');
  assert.equal(await clear.evaluate(el=>el===document.activeElement),true);
 }
 await settle(page);
 const target=await clear.evaluate(el=>{
  const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
  return {w:r.width,h:r.height,hit:el.contains(document.elementFromPoint(x,y)),bounded:r.left>=0&&r.right<=innerWidth};
 });
 assert.ok(target.w>=44&&target.h>=44&&target.hit&&target.bounded,JSON.stringify(target));
 if(focusTouch)await clear.tap();else await page.keyboard.press('Enter');
 await page.waitForFunction(()=>{const s=window.catalogueScopeSample();return s.url==='#items'&&s.query===''&&s.version==='historic'&&s.rows.length>1&&s.status.startsWith('Showing 1–');});
 await settle(page);
 const cleared=await sample(page);
 assert.equal(cleared.url,'#items');assert.equal(cleared.depth,beforeClear.depth);
 assert.equal(cleared.query,'');assert.equal(cleared.version,'historic');
 assert.equal(cleared.focus,'search-global');
 const count=cleared.status.match(/^Showing 1–([0-9]+) of ([0-9]+) matching items\.$/);
 assert.ok(count,cleared.status);const shown=Number(count[1]),total=Number(count[2]);
 assert.equal(shown,Math.min(25,total));assert.equal(cleared.rows.length,shown);assert.ok(total>1);
 const pageOne=page.getByRole('navigation',{name:/^Item catalogue pages: Page 1 of [0-9]+$/});
 assert.equal(await pageOne.isVisible(),total>25);
 assert.equal(await clear.isVisible(),false);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
}

async function filterRecords(page,mobile){
 await page.goto(base+'#items');
 const query=page.locator('#search-global');
 await page.locator(chip+'[aria-pressed="true"]').waitFor();
 await query.fill('a');
 await page.locator(filterChip).press('Enter');
 const records=page.locator(filterPanel);
 await records.getByText(/^Showing 35 of [0-9]+ filter records[.]$/).waitFor();
 assert.equal(await query.inputValue(),'a');
 const open=await sample(page);
 assert.equal(open.url,'#filter-records');
 assert.equal(await page.locator('#item-query-clear').isVisible(),false,'nonempty filter records query does not use item Clear');
 assert.equal(open.rows.length,35);
 await records.getByRole('button',{name:'Show 35 more records'}).press('Enter');
 await records.getByText(/^Showing 70 of [0-9]+ filter records[.]$/).waitFor();
 const expanded=await sample(page);
 assert.equal(expanded.state.filterRecordLimit,70);
 assert.equal(expanded.rows.length,70);
 assert.deepEqual(expanded.rows.slice(0,35),open.rows);
 await activateSameScope(page,mobile?'touch':'mouse','#search-global',filterChip);
 await activateSameScope(page,'keyboard',filterChip,filterChip);
 await page.locator(chip).press('Enter');
 await page.locator(chip+'[aria-pressed="true"]').waitFor();
 assert.equal(new URL(page.url()).hash,'#items');
 assert.equal(await query.inputValue(),'a');
 assert.equal(await page.evaluate(()=>history.length),expanded.depth+1);
 await page.goBack();
 await records.getByText(/^Showing 70 of [0-9]+ filter records[.]$/).waitFor();
 const returned=await sample(page);
 for(const key of ['url','state','query','status','rows','more'])assert.deepEqual(returned[key],expanded[key],key);
}

async function inspectLink(page,hash,ready){
 await page.goto(base+hash);
 await ready();
 const before=await sample(page);
 assert.equal(before.url,hash);
 assert.equal(before.disclosure,'true');
 if(hash==='#items=2'){
  assert.match(before.pager.join(' '),/Page 2 of /);
  assert.equal(before.rows.length,25);
 }else assert.deepEqual(before.rows.find(row=>row[0]===exactItem),[exactItem,'true']);
 await activateSameScope(page,'keyboard',chip);
}

(async()=>{
 assert.ok(viewports.length,'No viewport selected');
 assert.ok(!minimumFont||engine==='chromium','The native minimum-font control uses Chrome');
 const browser=minimumFont?null:await browserType.launch({executablePath});
 try{
  for(const [width,height] of viewports){
   const mobile=width<600&&engine!=='firefox';
   const settings={viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'};
   let context,profile;
   try{
    if(minimumFont){
     profile=fs.mkdtempSync(path.join(os.tmpdir(),'koc-catalogue-font-'));
     fs.mkdirSync(path.join(profile,'Default'));
     fs.writeFileSync(path.join(profile,'Default','Preferences'),JSON.stringify({webkit:{webprefs:{minimum_font_size:minimumFont}}}));
     context=await browserType.launchPersistentContext(profile,{...settings,...(executablePath?{executablePath}:{channel:process.env.GUIDE_REQUIRED_FULL==='1'?'chromium':'chrome'})});
    }else context=await browser.newContext(settings);
    const page=context.pages()[0]||await context.newPage(),errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await context.route('**/*',request=>request.request().url().startsWith(base)?request.continue():request.abort());
    await install(page);
    await historical(page,mobile);
    await filterRecords(page,mobile);
    if(minimumFont)assert.equal(await page.locator('#search-global').evaluate(node=>getComputedStyle(node).fontSize),minimumFont+'px');
    await inspectLink(page,'#items=2',()=>page.getByRole('navigation',{name:/Item catalogue pages: Page 2 of /}).first().waitFor());
    await inspectLink(page,'#item='+encodeURIComponent(exactItem),()=>page.getByText('Your existing copy',{exact:true}).waitFor());
    assert.deepEqual(errors,[]);
    console.log(`PASS ${engine} ${context.browser().version()} ${width}x${height} min=${minimumFont} catalogue and expanded filter records, ${mobile?'touch':'mouse'} and keyboard, scope switch + Back, page 2, exact item URL`);
   }finally{
    await context?.close();
    if(profile)fs.rmSync(profile,{recursive:true,force:true,maxRetries:3});
   }
  }
 }finally{await browser?.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
