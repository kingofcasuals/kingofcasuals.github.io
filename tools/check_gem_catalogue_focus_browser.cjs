const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await browserType.launch({executablePath});
 try{
  for(const width of [360,390,412]){
   const ctx=await b.newContext({viewport:{width,height:700},reducedMotion:'reduce'});
   await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const p=await ctx.newPage();p.setDefaultTimeout(10000);
   await p.goto(base+'#page=p100',{waitUntil:'domcontentloaded'});
   const view=p.locator('#page-p100.active'), box=view.getByRole('checkbox',{name:'Only gems with numbers from patch notes',exact:true});
   await box.waitFor();
   const search=view.getByRole('textbox',{name:'Search patch changes'});
   await search.fill('feeding frenzy ii');
   await box.focus();await p.keyboard.press('Space');
   assert.equal(await box.isChecked(),true);
   assert.ok(await box.evaluate(el=>document.activeElement===el));
   assert.equal(await search.inputValue(),'feeding frenzy ii');
   const entry=view.locator('[data-eid="p100-sup-12-feeding-frenzy-ii"] .toggle-label');
   await entry.focus();await p.keyboard.press('Enter');
   assert.equal(await entry.getAttribute('aria-expanded'),'true');
   assert.ok(await entry.evaluate(el=>document.activeElement===el));
   await p.evaluate(()=>location.hash='#gem-catalogue=0.5.0');
   await p.locator('#page-archive.active #checked-gems-archive:checked').waitFor();
   await p.goBack();await view.waitFor();
   assert.equal(await search.inputValue(),'feeding frenzy ii');
   assert.equal(await box.isChecked(),true);
   await p.goForward();
   await p.locator('#page-archive.active #checked-gems-archive:checked').waitFor();
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   // A generic 1.x visit retains its deliberate scope, while a legacy
   // catalogue link still explicitly requests the named patch's numbers.
   await p.goBack();await view.waitFor();
   assert.equal(new URL(p.url()).hash,'#page=p100');
   assert.equal(await view.locator('#ver-p100').inputValue(),'ALL');
   assert.equal(await view.locator('#source-p100').inputValue(),'CHECKED');
   assert.ok(await box.isChecked());
   const category=view.locator('#cat-p100');
   await category.selectOption('Weapons');
   assert.equal(await box.isChecked(),false);assert.ok(await box.isDisabled());
   assert.equal(await search.inputValue(),'feeding frenzy ii');
   await search.fill('');
   const fullWeapons=require('../docs/poe2/ledger.json').entries.filter(e=>e.ver.startsWith('1.')&&/^(Checked|Confirmed)/.test(e.source_status)&&(e.cat==='Weapons'||e.cat==='Unique Items'&&e.weapon_family?.length)).length;
   assert.equal(await view.locator('#count-p100').innerText(),'Showing 1–'+Math.min(25,fullWeapons)+' of '+fullWeapons+' matches');
   await search.fill('The Last Lament');
   const weapon=view.locator('[data-eid="p100-gear-unique-the-last-lament"]');
   await weapon.waitFor({state:'attached'});
   await p.goForward();await p.locator('#page-archive.active #checked-gems-archive:checked').waitFor();
   assert.ok(await p.locator('#checked-gems-archive').isEnabled());
   assert.equal(await p.locator('#ver-archive').inputValue(),'0.5.0');
   await p.goBack();await view.waitFor();await weapon.waitFor({state:'attached'});
   assert.equal(new URL(p.url()).hash,'#page=p100');
   assert.equal(await search.inputValue(),'The Last Lament');
   assert.equal(await category.inputValue(),'Weapons');
   assert.equal(await view.locator('#ver-p100').inputValue(),'ALL');
   assert.equal(await view.locator('#source-p100').inputValue(),'CHECKED');
   assert.equal(await box.isChecked(),false);assert.ok(await box.isDisabled());
   assert.ok(await view.locator('#checked-gems-status-p100').isVisible());
   console.log('PASS '+engine+' '+width+'px: keyboard focus, retained query and native Back/Forward; incompatible generic filter and explicit older catalogue preserved');
   await ctx.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
