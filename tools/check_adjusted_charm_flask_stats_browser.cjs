'use strict';
const assert=require('node:assert/strict');
const {assertNamedCharmProfile}=require('./named_charm_profile_witness.cjs');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:type}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   const open=async(slug,name)=>{
    await page.goto(url+'#item='+encodeURIComponent('unique:'+slug+':regular'));
    const pane=page.getByRole('region',{name:name+' item details',exact:true});
    await pane.locator('[data-current-accessory-base]').waitFor();
    return pane;
   };
   const detail=async(scope,label,text,link,href)=>{
    const row=scope.getByText(label,{exact:true}).locator('+ dd');
    assert.equal(await row.evaluate(el=>el.firstChild.textContent),text);
    assert.equal(await row.getByRole('link',{name:link,exact:true}).getAttribute('href'),href);
   };
   await page.goto(url+'#item='+encodeURIComponent('unique:ngamahu-s-chosen:regular'),{waitUntil:'commit'});
   const charm=page.getByRole('region',{name:"Ngamahu's Chosen item details",exact:true});
   await assertNamedCharmProfile(charm,'unique:ngamahu-s-chosen:regular');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   const flask=await open('opportunity','Opportunity'),fc=flask.locator('[data-current-accessory-base]');
   assert.match(await fc.innerText(),/^Base: Ultimate Life Flask/);
   await detail(fc,'Recovery after this Flask’s own modifiers','Recovers 1,840–2,300 Life over 4–6 seconds.',
    'Adjusted item tooltip ↗','https://vaal.tools/uniques/opportunity/');
   await detail(fc,'Charges after this Flask’s own modifiers','Consumes 2–5 of 75 Charges on use.',
    'Second adjusted item tooltip ↗','https://poe2k.com/db/uniques/opportunity');
   await detail(fc,'Base charge cost before this Flask’s modifiers','The unadjusted item entry shows 10 of 75 Charges per use.',
    'Unadjusted item reference ↗','https://poe2db.tw/us/Opportunity');
   const patch=flask.locator('[data-unique-verified-facts]');
   const hold=patch.locator('[data-current-flask-equip-hold]');
   await hold.waitFor();
   assert.match(await hold.innerText(),/^Item tooltips show level 60[.] The actual equip level isn’t independently verified[.]/);
   assert.equal(await hold.locator('a').getAttribute('href'),'https://poe2k.com/db/uniques/opportunity');
   assert.doesNotMatch(await flask.innerText(),/Required level|Requires: level|no (?:level|equip) requirement/i);
   assert.match(await patch.innerText(),/Cannot be Used manually[\s\S]*Used when you release a skill with Perfect Timing/);
   assert.equal(await flask.locator('[data-item-acquisition] a').getAttribute('href'),'https://poe2db.tw/us/Opportunity#:~:text=Dropped%20by');
   assert.match(await flask.locator('[data-item-acquisition]').innerText(),/Can drop from The Arbiter of Divinity/);
   assert.equal(await fc.locator('[data-accessory-earlier-patch]').count(),0);
   assert.doesNotMatch(await fc.innerText(),/Blood of the Warrior|Divine Orb|Existing copies/i);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   console.log('PASS',engine,width,'Ngamahu’s Chosen and Opportunity: unadjusted versus effective, conditions and exact sources');
   await page.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
