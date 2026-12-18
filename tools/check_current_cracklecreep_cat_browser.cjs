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
    await page.goto(url+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
    const pane=page.getByRole('region',{name:name+' item details',exact:true});
    await pane.locator('[aria-live="polite"]').getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});
    return pane;
   };
   for(const [slug,name,base,label,expected,itemLinkLabel,itemAnchor,version,official,history,untouched,notNative] of [
    ['cracklecreep','Cracklecreep','Ruby Ring','How to read the spread timer','The half-second is how long another enemy must stay close to an ignited enemy for your Ignite to spread. It is not the duration of the Ignite.','Named Ignite modifier ↗','Cracklecreep#:~:text=stay%20within%201.5%20metres','0.2.0e','3754474#:~:text=Spreading%20ignites%2C%20such%20as%20from%20Wildfire%20Support','GGG shortened the spread delay from two seconds to one in this older patch. The current ring tooltip is the source for the half-second gate.',/within 1[.]5 metres for 0[.]5 seconds/i,/0[.]5-second Ignite duration/],
    ['cat-o-nine-tails',"Cat O' Nine Tails",'Utility Belt','Where the recovery limit applies','Ordinary non-flask recovery, including the belt’s after-hit regeneration, cannot take you above Low Life. Life Flasks can heal above that line. Checkpoints, healing wells and levelling up are exceptions too.','Named recovery modifier ↗','Cat_O_Nine_Tails#:~:text=Life%20Recovery%20other%20than%20Flasks','0.5.2','3960375#:~:text=Effects%20that%20prevent%20players%20from%20recovering%20Life','GGG exempted checkpoint, healing well and level-up recovery from this kind of restriction. Changing areas no longer removes resources on account of the restriction.',/Regenerate 5% of maximum Life per second if you have been Hit Recently/i,/Required level: 54|Requires:? Level 54/i]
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
    if(slug==='cat-o-nine-tails')assert.equal(await pane.locator('[data-unique-verified-level]').filter({hasText:'Required level: 55'}).count(),1);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   const ordinary=await open('base:ruby-ring:regular','Ruby Ring');
   assert.equal(await ordinary.locator('[data-current-accessory-base]').count(),0);
   assert.doesNotMatch(await ordinary.innerText(),/How to read the spread timer/);
   await page.close();
   console.log('PASS',engine,width,'Cracklecreep trigger/duration and Cat O’ Nine Tails exceptions, history, verified equip level and ordinary Ruby Ring control');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
