'use strict';
const {fixtures:conditionals,assertConditionalAmulet}=require('./named_conditional_amulet_witness.cjs');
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
    ['idol-of-uldurn','Idol of Uldurn','Crimson Amulet','What +1 to Limit does','If the skill has a Limit on how many of its effects can be active, this raises that limit by one. For example, a trap skill with a limit of five can keep six of its traps active. It does not give you an extra skill slot.','Skill Limit mechanic ↗','https://vaal.tools/mechanics/limit/','0.5.0','3932540#:~:text=The%20Idol%20of%20Uldurn%20Unique%20Amulet%20now%20also','GGG added the reduced Presence area and increased Spirit modifiers in 0.5.0. Neither makes this a new 1.0 Unique.',/Skills have [+]1 to Limit/i,/New Unique item: Idol|Divine Orb/i]
   ]){
    const pane=await open('unique:'+slug+':regular',name);
    const now=pane.locator('[data-current-accessory-base]');
    await now.waitFor();
    const stats=await assertConditionalAmulet(pane,'unique:'+slug+':regular');
    assert.equal(await stats.locator('p').first().innerText(),base);
    assert.equal(await now.locator(':scope > p').count(),0);
    assert.equal(await stats.getByRole('link',{name:'Named 1.0 item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/'+slug.replaceAll('-','_')+'/');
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
   const ordinary=await open('base:crimson-amulet:regular','Crimson Amulet');
   assert.equal(await ordinary.locator('[data-current-accessory-base]').count(),0);
   assert.doesNotMatch(await ordinary.innerText(),/What [+]1 to Limit does/);
   await page.close();
   console.log('PASS',engine,width,'Idol of Uldurn active-effect Limit, separate official history, ordinary Crimson Amulet guard');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
