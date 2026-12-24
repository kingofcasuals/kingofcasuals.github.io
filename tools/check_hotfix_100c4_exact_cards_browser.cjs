'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const driver=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const link='https://pathofexile2.com/community/post/15301';
(async()=>{const browser=await driver.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE, ...(engine==='chromium'?{args:['--blink-settings=minimumFontSize=25,minimumLogicalFontSize=25']}:engine==='firefox'?{firefoxUserPrefs:{'font.minimum-size.x-western':25}}:{})});
try{
 for(const [width,height] of [[320,568],[390,844],[1920,1080]]){
  const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});p.setDefaultTimeout(14000);
  try {
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   if(engine==='webkit')await p.addInitScript(()=>addEventListener('DOMContentLoaded',()=>document.documentElement.style.fontSize='200%',{once:true}));
   const key='#item='+encodeURIComponent('unique:cradle-of-blood:regular');
   await p.goto(base+key,{waitUntil:'commit'});
   const cradle=p.getByRole('region',{name:'Cradle of Blood item details',exact:true});
   const followup=cradle.locator('[data-item-official-followup="15301"]');
   await followup.waitFor();
   assert.equal(await followup.innerText(),'1.0.0c Hotfix 4: You can use Cradle of Blood at most once per second. GGG’s hotfix notes ↗');
   assert.doesNotMatch(await followup.innerText(),/next restart patch|will show the limit/);
   assert.match(await cradle.innerText(),/8[–-]12 seconds/i);
   assert.equal(await followup.locator('a').getAttribute('href'),link);
   await p.goto(base+'#item='+encodeURIComponent('flask:anemic-flask:regular'),{waitUntil:'commit'});
   const anemic=p.getByRole('region',{name:'Anemic Flask item details',exact:true});
   await anemic.waitFor();await anemic.getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});
   assert.equal(await anemic.locator('[data-item-official-followup="15301"]').count(),0);
   await p.goto(base+'#page=p100',{waitUntil:'commit'});
   const history=p.locator('#page-p100.active');
   await history.locator('#cat-p100').selectOption('Skills');
   await p.getByLabel('Weapon requirement (preview)',{exact:true}).selectOption('Dual swords');
   const cyclone=history.locator('[data-eid="p100-sk-new-cyclone"]');
   await cyclone.waitFor();
   await cyclone.getByRole('button',{name:'Details for Cyclone',exact:true}).click();
   const note=cyclone.locator('[data-hotfix-100c-4]');
   await note.waitFor();assert.equal(await note.locator('a').getAttribute('href'),link);
   assert.match(await note.innerText(),/no longer ignores chilled ground.*fixed missing visual effects/);
   assert.equal(await p.locator('.page-view.active [data-hotfix-100c-4]').count(),1);
   await p.goto(base+'#page=tips',{waitUntil:'commit'});
   const tips=p.locator('#page-tips.active'),tip=tips.locator('#tip-100c-hotfix-4');
   await tip.waitFor();assert.equal(await tip.locator('a').getAttribute('href'),link);
   assert.equal(await tips.locator('#tip-100c-hotfix-3 a').getAttribute('href'),'https://pathofexile2.com/community/post/13854');
   console.log('PASS',engine,width,'exact Cradle and Cyclone scope, ordinary Flask negative, separate earlier Tips note');
  }finally{await p.close();}
 }
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
