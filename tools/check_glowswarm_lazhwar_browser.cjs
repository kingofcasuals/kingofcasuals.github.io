'use strict';
const assert=require('node:assert/strict');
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
   const old=async(pane,expected,href)=>{
    const past=pane.locator('details[data-item-before-comparison]');
    assert.equal(await past.evaluate(el=>el.open),false);
    await past.locator('summary').focus(); await page.keyboard.press('Enter');
    assert.equal(await past.evaluate(el=>el.open),true);
    assert.deepEqual(await past.locator('dd').evaluateAll(dd=>dd.map(x=>x.firstChild.textContent)),[expected]);
    assert.equal(await past.getByRole('link',{name:'GGG patch comparison ↗'}).getAttribute('href'),href);
   };
   const glow=await open('glowswarm','Glowswarm');
   const glowBase=glow.locator('[data-current-accessory-base]');
   assert.equal(await glowBase.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/glowswarm/');
   assert.match(await glowBase.innerText(),/^Base: Lazuli Ring/);
   const stats=glow.locator('[data-unique-verified-facts]');
   assert.deepEqual(await stats.locator('[data-unique-verified-base-implicits] li').allTextContents(),['+(20–30) to maximum Mana']);
   assert.deepEqual(await stats.locator('[data-unique-verified-modifiers] li').allTextContents(),[
    '+(40–60) to maximum Mana','(20–30)% increased Flask Mana Recovery rate','Mana Flasks gain (0.3–0.5) charges per Second',
    "Using a Mana Flask grants Guard equal to 100% of Flask's recovery amount for 4 seconds"
   ]);
   assert.doesNotMatch(await glow.innerText(),/Required level|no (?:level|equip) requirement/i);
   assert.doesNotMatch(await stats.innerText(),/0\.17|Old|Divine Orb/i);
   assert.match(await glow.locator('[data-item-official-changes]').innerText(),/A Divine Orb can update the roll on older copies/);
   await old(glow,'0.17–0.25 charges per second','https://pathofexile2.com/community/post/683#:~:text=Glowswarm');
   const added=glowBase.locator('details[data-accessory-earlier-patch]');
   assert.equal(await added.count(),1);
   assert.equal(await added.evaluate(el=>el.open),false);
   await added.locator('summary').focus(); await page.keyboard.press('Enter');
   assert.equal(await added.evaluate(el=>el.open),true);
   assert.match(await added.innerText(),/added in 0[.]5[.]0[.] It did not apply to copies that already existed then[.] The 1[.]0 Divine Orb update is for the charge-generation roll, not for adding Guard[.]/);
   assert.equal(await added.locator('a').getAttribute('href'),'https://www.pathofexile.com/forum/view-thread/3932540#:~:text=The%20Glowswarm%20Unique%20Ring%20now%20has');

   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   const stone=await open('stone-of-lazhwar','Stone of Lazhwar');
   const current=stone.locator('[data-current-accessory-base]');
   assert.match(await current.innerText(),/^Base: Lapis Amulet/);
   for(const [label,wording,link,href] of [
    ['Mana Cost Efficiency','20–30% increased Mana Cost Efficiency.','Named item tooltip ↗','https://vaal.tools/uniques/stone_of_lazhwar/'],
    ['Block from remaining Mana','+5% chance to Block per 10% of maximum Mana you have.','Named item modifiers ↗','https://poe2db.tw/us/Stone_of_Lazhwar'],
    ['Mana lost on block · Source conflict','GGG’s 1.0 notes say 5% of maximum Mana, but the named PoE2DB and Poe2k item entries show 10%. The current amount is not confirmed.','Alternate item tooltip ↗','https://poe2k.com/db/uniques/stone-of-lazhwar']
   ]){
    const row=current.getByText(label,{exact:true}).locator('+ dd');
    assert.equal(await row.evaluate(el=>el.firstChild.textContent),wording);
    assert.equal(await row.getByRole('link',{name:link,exact:true}).getAttribute('href'),href);
   }
   assert.doesNotMatch(await stone.locator('[data-unique-verified-facts]').innerText(),/Lose (?:5|10)%|Focus/);
   const patch=stone.locator('[data-item-official-changes]');
   assert.match(await patch.innerText(),/lose 5% of Maximum Mana on block\. Existing copies are unaffected/i);
   assert.equal(await patch.getByRole('link',{name:'Read official source ↗'}).getAttribute('href'),
    'https://pathofexile2.com/community/post/683/comment/1831#unique-items:~:text=Reworked%20Unique%20Item%3A%20Stone%20of%20Lazhwar');
   await old(stone,'15–25%','https://pathofexile2.com/community/post/683#:~:text=Stone%20of%20Lazhwar');
   assert.match(await stone.locator('details[data-item-before-comparison]').innerText(),/while holding a Focus/);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   console.log('PASS',engine,width,'Glowswarm and Stone of Lazhwar, current/older/source conflict scopes');
   await page.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
