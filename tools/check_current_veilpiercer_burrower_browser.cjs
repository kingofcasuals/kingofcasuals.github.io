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
    ['veilpiercer','Veilpiercer','Amethyst Ring','What Dark Whispers do','Each stack gives your curses 4% increased magnitude, up to 10 stacks. Gaining a stack refreshes the 8-second timer. When the stacks expire, you lose 3% each of Life, Mana and Energy Shield per stack over 4 seconds.','Dark Whispers mechanic ↗','https://vaal.tools/mechanics/dark_whispers/','0.5.0','3932540#:~:text=New%20Unique%20item%3A%20Veilpiercer','Veilpiercer was introduced in 0.5.0, before full release.',/Gain 1 Dark Whisper every second there is a Cursed Enemy in your Presence/i,/per Cursed Enemy|hit damage on expiration/i],
    ['the-burrower','The Burrower','Topaz Ring','Which damage is rolled twice','When an enemy hits you, its Lightning damage is rolled twice and the lower result is used. This does not make other damage types or damage over time Unlucky.','Unlucky mechanic ↗','https://vaal.tools/mechanics/unlucky/','0.1.1','3696353#:~:text=The%20Burrower%20Unique%20Ring%20now%20has','Older copies could have −15% to −10% Cold Resistance and 25–35% increased Mana Regeneration Rate. GGG said a Divine Orb can update those modifiers.',/Mana regeneration rate: 30–50% increased/i,/All Damage of Enemies Hitting you is Unlucky/i]
   ]){
    const pane=await open('unique:'+slug+':regular',name);
    const now=pane.locator('[data-current-accessory-base]');
    await now.waitFor();
    assert.ok((await now.innerText()).startsWith('Base: '+base));
    assert.equal(await now.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/'+slug.replaceAll('-','_')+'/');
    const detail=now.getByText(label,{exact:true}).locator('+ dd');
    assert.equal(await detail.evaluate(el=>el.firstChild.textContent),expected);
    assert.equal(await detail.getByRole('link',{name:itemLinkLabel,exact:true}).getAttribute('href'),itemAnchor);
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
   const ordinary=await open('base:amethyst-ring:regular','Amethyst Ring');
   assert.equal(await ordinary.locator('[data-current-accessory-base]').count(),0);
   assert.doesNotMatch(await ordinary.innerText(),/What Dark Whispers do/);
   await page.close();
   console.log('PASS',engine,width,'Veilpiercer Dark Whispers and Burrower Lightning Unlucky, separate official history, ordinary Amethyst Ring guard');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
