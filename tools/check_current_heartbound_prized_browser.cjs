'use strict';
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
    ['heartbound-loop','Heartbound Loop','Pearl Ring','Who takes the damage','You take the physical damage when your minion dies. The ring does not add that damage to the minion’s attacks.','Self-damage modifier ↗','Heartbound_Loop#:~:text=300%20Physical%20Damage%20taken%20on%20Minion%20Death','0.2.0','3740562#:~:text=Fixed%20a%20bug%20where%20you%20would%20take%20damage%20from%20the%20Heartbound%20Loop','Fixed self-damage on unsocketing a minion gem or when a minion simply expires. Neither is the ring’s minion-death trigger.',/300 Physical Damage taken on Minion Death/,/200–300 Physical Damage|1–1000 Physical Damage/],
    ['prized-pain','Prized Pain','Iron Ring','What triggers your Thorns','Your melee attack hit rolls the chance. It does not need to stun. The ring deals your Thorns damage to the enemy you hit, not extra attack damage.','Melee hit modifier ↗','Prized_Pain#:~:text=melee%20attack%20deal%20thorns%20damage%20chance','0.5.0','3932540#:~:text=The%20Prized%20Pain%20Unique%20Ring%20no%20longer','Older copies that already had the stun-trigger modifier were unaffected when new copies switched to a chance on melee hit. Check the wording on your copy.',/Chance to deal your Thorns damage to enemies you hit with melee attacks: 15–25%/i,/0–50% chance|35–53/]
   ]){
    const pane=await open('unique:'+slug+':regular',name);
    const now=pane.locator('[data-current-accessory-base]');
    await now.waitFor();
    assert.ok((await now.innerText()).startsWith('Base: '+base));
    assert.equal(await now.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/'+slug.replaceAll('-','_')+'/');
    const detail=now.getByText(label,{exact:true}).locator('+ dd');
    assert.equal(await detail.evaluate(el=>el.firstChild.textContent),expected);
    assert.equal(await detail.getByRole('link',{name:itemLinkLabel,exact:true}).getAttribute('href'),'https://poe2db.tw/us/'+itemAnchor);
    const past=now.locator('[data-accessory-earlier-patch]');
    assert.equal(await past.getAttribute('open'),null);
    await past.getByText('Earlier patch changes',{exact:true}).click();
    assert.match(await past.innerText(),new RegExp(history.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
    assert.equal(await past.getByRole('link',{name:'GGG '+version+' notes ↗',exact:true}).getAttribute('href'),'https://www.pathofexile.com/forum/view-thread/'+official);
    const all=await pane.innerText();
    assert.match(all,untouched);
    assert.doesNotMatch(all,notNative);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   const ordinary=await open('base:iron-ring:regular','Iron Ring');
   assert.equal(await ordinary.locator('[data-current-accessory-base]').count(),0);
   assert.doesNotMatch(await ordinary.innerText(),/What triggers your Thorns/);
   await page.close();
   console.log('PASS',engine,width,'Heartbound self-damage and Prized Pain hit/thorns triggers, historic links, current rolls and regular Iron Ring control');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
