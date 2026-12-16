'use strict';
const {assertNamedBeltProfile}=require('./named_belt_profile_witness.cjs');
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium',url=new URL('/',process.argv[2]).href;
const {[engine]:type}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const browser=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   const open=async(id,name)=>{
    await page.goto(url+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    const pane=page.getByRole('region',{name:name+' item details',exact:true});
    await pane.waitFor();
    await pane.locator('[aria-live="polite"]').getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});
    return pane;
   };
   const note=async(pane,base,source,label,value,href)=>{
    const box=pane.locator('[data-current-accessory-base]');
    await box.waitFor();
    const profile=pane.locator('[data-named-ring-native]');
    assert.equal(await profile.locator('p').first().innerText(),base);
    assert.equal(await profile.getByRole('link',{name:'Named 1.0 item data ↗',exact:true}).getAttribute('href'),source);
    assert.equal(await box.locator(':scope > p').count(),0);
    assert.deepEqual(await box.locator('dt').allTextContents(),[label]);
    const dd=box.getByText(label,{exact:true}).locator('+ dd');
    assert.equal(await dd.evaluate(el=>el.firstChild.textContent),value);
    assert.equal(await dd.locator('a').getAttribute('href'),href);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    return box;
   };
   const buckle=await open('unique:birthright-buckle:regular','Birthright Buckle');
   const current=await assertNamedBeltProfile(buckle,'unique:birthright-buckle:regular');
   const box=buckle.locator('[data-current-accessory-base]');
   const low=box.getByText('When each flask counts as low',{exact:true}).locator('+ dd');
   assert.equal(await low.evaluate(el=>el.firstChild.textContent),
    'Check the resource that the flask restores: 35% of maximum Life or less for a Life Flask, or 35% of maximum Mana or less for a Mana Flask. Being low on one does not activate the other flask’s instant recovery.');
   assert.equal(await low.locator('a').getAttribute('href'),'https://poe2k.com/db/uniques/birthright-buckle#reference');
   for(const role of ['implicit','native'])
    assert.equal(await current.locator('[data-item-weapon-'+role+'] li').getByText('20–30% increased Flask Charges gained',{exact:true}).count(),1);

   const veno=await open('unique:venopuncture:regular','Venopuncture');
   const v=await note(veno,'Iron Ring','https://vaal.tools/uniques/venopuncture/','What happens to the corpse',
    'A bleeding enemy you finish with a hit leaves no corpse for corpse skills. If bleeding damage over time lands the kill, this ring’s Shatter modifier does not trigger.',
    'https://poe2db.tw/us/Shatter#:~:text=destroying%20their%20corpse');
   assert.doesNotMatch(await v.innerText(),/explodes|chance to Bleed|requires an enemy to be Frozen/i);
   const profile=veno.locator('[data-named-ring-native]');
   assert.equal(await profile.locator('.item-detail-requirements').textContent(),'Equip requirements: level 36');
   assert.equal(await profile.getByRole('link',{name:'Equip requirement source ↗',exact:true}).getAttribute('href'),
    'https://poe2db.tw/us/Venopuncture#:~:text=ChilledWhileBleeding');
   assert.deepEqual(await profile.locator('ul').first().locator('li').allTextContents(),['Adds 1 to 4 Physical Damage to Attacks']);
   assert.deepEqual(await profile.locator('ul').last().locator('li').allTextContents(),[
    'Adds (5–7) to (9–13) Physical Damage to Attacks','+20–30 to Strength','15–25% increased Magnitude of Bleeding you inflict',
    'All Damage taken from Hits while Bleeding Contributes to Magnitude of Chill on you',
    'All Damage from Hits against Bleeding targets Contributes to Chill Magnitude',
    'Bleeding Enemies you Kill with Hits Shatter',
   ]);
   const kill=veno.getByText('Bleeding kill effect',{exact:true}).locator('+ dd');
   assert.equal(await kill.evaluate(el=>el.firstChild.textContent),'Bleeding enemies you kill with Hits Shatter.');
   assert.equal(await kill.getByRole('link',{name:'Read official source ↗',exact:true}).getAttribute('href'),
    'https://pathofexile2.com/community/post/683/comment/1831#:~:text=Rebalanced%20Unique%20item%3A%20Venopuncture');
   const patch=veno.locator('[data-item-official-changes]');
   assert.match(await patch.innerText(),/What needs a new copy[\s\S]*Existing copies are unaffected/i);
   const before=veno.locator('[data-item-before-comparison]');
   assert.equal(await before.getAttribute('open'),null);
   await before.locator('summary').focus(); await page.keyboard.press('Enter');
   assert.match(await before.innerText(),/Bleeding on hit chance[\s\S]*10–20%/i);
   assert.equal(await before.getByRole('link',{name:'GGG patch comparison ↗'}).getAttribute('href'),'https://pathofexile2.com/community/post/683#:~:text=Venopuncture');

   for(const [id,name] of [['base:wide-belt:regular','Wide Belt'],['base:iron-ring:regular','Iron Ring']]){
    const generic=await open(id,name);
    assert.equal(await generic.locator('[data-current-accessory-base],[data-named-ring-native]').count(),0);
    assert.doesNotMatch(await generic.innerText(),/When each flask counts as low|What happens to the corpse/);
   }
   console.log('PASS',engine,width,'matching 35% flask thresholds, Venopuncture corpse and historical hold, and two ordinary base controls');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
