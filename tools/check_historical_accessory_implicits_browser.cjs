const assert=require('node:assert/strict'), engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]: browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=new URL('/',process.argv[2]).href;
const cases=[
 ['fine-belt','Fine Belt','Flasks gain 0.17 charges per Second',/0\.25–0\.33 flask charges per second/i],
 ['rawhide-belt','Rawhide Belt','20–30% increased Life Recovery from Flasks',/30–40% increased Life recovery from Flasks/i],
 ['linen-belt','Linen Belt','20–30% increased Mana Recovery from Flasks',/30–40% increased Mana recovery from Flasks/i],
 ['absent-amulet','Absent Amulet','-1 Prefix Modifier allowed',null],
];
const negatives=[
 ['corona-amulet','Corona Amulet'],['scarlet-pendant','Scarlet Pendant'],['loaded-belt','Loaded Belt']
];
(async()=>{
 const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [390,1440]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(17000);
   await p.route('**/*',r=>r.request().url().startsWith(url)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
   const open=async(slug,name,first=false)=>{
    const hash='item='+encodeURIComponent('base:'+slug+':regular');
    if(first)await p.goto(url+'#'+hash,{waitUntil:'domcontentloaded'});else await p.evaluate(h=>{location.hash=h},hash);
    const r=p.getByRole('region',{name:name+' item details',exact:true});
    await r.locator('[aria-live="polite"] dl').first().waitFor();
    return r;
   };
   for(const [i,[slug,name,value,current]] of cases.entries()){
    const r=await open(slug,name,i===0);
    const details=r.locator('details[data-item-historical-ranges]');
    const summary=details.getByText('Older built-in modifiers (0.5.5.10)',{exact:true});
    await summary.waitFor();
    assert.equal(await details.count(),1);
    const line=details.getByText(value,{exact:true});
    assert.equal(await details.getAttribute('open'),null);assert.equal(await line.isVisible(),false);
    if(current)assert.match(await r.innerText(),current);
    await summary.press('Enter');await line.waitFor();
    assert.match(await details.innerText(),/These numbers are from older game files.*don’t tell you the 1\.0 stats or if you can get the item/);
    const link=await details.getByRole('link',{name:'Source for the older stats ↗'}).getAttribute('href');
    assert.equal(link,'https://github.com/repoe-fork/poe2/commit/1905f2adc28e07848cb925605c24e2c8bbf82197');
    const observed=r.locator('[data-reviewed-properties]');
    assert.equal(await observed.getByText('Implicit',{exact:true}).count(),0);
    await observed.getByText(slug==='absent-amulet'?'1 cell':'2 × 1 cells',{exact:true}).waitFor();
    if(slug==='absent-amulet')await details.getByText('-1 Suffix Modifier allowed',{exact:true}).waitFor();
    if(current)assert.match(await r.innerText(),current);
   }
   for(const [slug,name] of negatives){
    const r=await open(slug,name);assert.equal(await r.getByText('Older built-in modifiers (0.5.5.10)',{exact:true}).count(),0);
   }
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   console.log('PASS',engine,width,'four exact folded archive cases + three holds, current separate, historic pinned link'); await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
