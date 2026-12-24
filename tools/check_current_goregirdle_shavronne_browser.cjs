'use strict';
const {assertNamedBeltProfile}=require('./named_belt_profile_witness.cjs');
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:type}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=new URL('/',process.argv[2]).href;
(async()=>{
 const browser=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   const open=async(id,name)=>{
    await page.goto(url+'#item='+encodeURIComponent(id));
    const pane=page.getByRole('region',{name:name+' item details',exact:true});
    await pane.locator('[aria-live="polite"]').getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});
    return pane;
   };
   for(const [slug,name,base,label,expected,itemLinkLabel,itemAnchor,version,official,history,untouched,notNative] of [
    ['goregirdle','Goregirdle','Plate Belt','Armour versus the physical damage cap','The belt uses twice your Armour when calculating how much a hit is reduced. The separate 50% cap means it cannot guarantee that every physical hit is cut in half.','Armour mechanic ↗','https://vaal.tools/mechanics/armour/','','','',/Defend with 200% of Armour[\s\S]*Maximum Physical Damage Reduction is 50%|Maximum Physical Damage Reduction is 50%[\s\S]*Defend with 200% of Armour/i,/Always take 50% less|100–140 to Armour/],
    ['shavronne-s-satchel',"Shavronne's Satchel",'Fine Belt','What the Flask recovers','Life recovery from a Flask still applies to Life and also applies to Energy Shield. The belt slows that Life Flask recovery. It does not make Mana Flasks recover Energy Shield.','Named Flask recovery modifier ↗','https://poe2db.tw/us/Shavronnes_Satchel#:~:text=Life%20Recovery%20from%20Flasks%20also%20applies','','','',/20–30% reduced Flask Life Recovery rate/i,/Required level:? 61|Requires:? Level 61|recovers 20–30% less Life/i]
   ]){
    const pane=await open('unique:'+slug+':regular',name);
    const now=pane.locator('[data-current-accessory-base]');
    await now.waitFor();
    const current=await assertNamedBeltProfile(pane,'unique:'+slug+':regular');
    assert.match(await current.locator('p').first().innerText(),new RegExp(base));
    const detail=now.getByText(label,{exact:true}).locator('+ dd');
    assert.equal(await detail.evaluate(el=>el.firstChild.textContent),expected);
    assert.equal(await detail.getByRole('link',{name:itemLinkLabel,exact:true}).getAttribute('href'),itemAnchor);
    assert.equal(await now.locator('[data-accessory-earlier-patch]').getAttribute('open'),null);
    const all=await pane.innerText();
    assert.match(all,untouched);
    assert.doesNotMatch(all,notNative);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   const ordinary=await open('base:fine-belt:regular','Fine Belt');
   assert.equal(await ordinary.locator('[data-current-accessory-base]').count(),0);
   assert.equal(await ordinary.locator('[data-named-belt-equip-hold]').count(),0);
   assert.equal(await ordinary.locator('[data-shavronne-equip101]').count(),0);
   assert.doesNotMatch(await ordinary.innerText(),/What the Flask recovers|Level 62 to equip|Requires level 62/i);
   await page.close();
   console.log('PASS',engine,width,'Goregirdle separate Armour cap and Shavronne Flask recovery/resource scope, confirmed named equip and ordinary Fine Belt guard');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
