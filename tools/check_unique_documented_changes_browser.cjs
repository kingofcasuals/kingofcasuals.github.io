const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['molten-tenet','Molten Tenet','p100-gear-unique-infernoclasp',/obtainable again as Molten Tenet[\s\S]*Existing Infernoclasp copies do not receive the rework[\s\S]*Listed in 0\.5\.5 as Infernoclasp/],
 ['the-fallen-formation','The Fallen Formation','p100-rev1210-fallen-formation',/re-enabled and reworked[\s\S]*Existing copies are unchanged[\s\S]*0\.5\.5 source listed this item as no longer obtainable/],
 ['thunderstep','Thunderstep','p100-gear-unique-thunderstep',/Thunderstep can be obtained again[\s\S]*existing copies can be updated to the new values with a Divine Orb/],
 ['redblade-banner','Redblade Banner','p100-rev1210-redblade-banner',/does not verify a complete stat profile[\s\S]*0\.5\.5 game data/]
];
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});try{
 for(const width of [390,1280]){
  const p=await b.newPage({viewport:{width,height:850}});p.setDefaultTimeout(8000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  for(const [id,name,patch,expected] of cases){
   await p.goto(base+'#item='+encodeURIComponent('unique:'+id+':regular'));
   const panel=p.getByRole('region',{name:name+' item details',exact:true});
   await panel.getByText('Documented change',{exact:true}).waitFor();
   assert.match(await panel.innerText(),expected);
   assert.equal(await panel.getByText('Availability in the patch notes',{exact:true}).count(),id==='redblade-banner'?0:1);
   const source=panel.getByRole('link',{name:'Read official source ↗'}).first();
   assert.match(await source.getAttribute('href'),/^https:\/\/pathofexile2\.com\/community\/post\/683/);
   assert.equal(await p.locator('article').filter({has:p.getByRole('button',{name:'Details for '+name,exact:true})}).getByText('Patch notes',{exact:false}).first().isVisible(),true);
   assert.ok(await p.locator('a[href="#'+patch+'"]').first().isVisible());
  }
  const q=p.getByRole('textbox',{name:'Search item catalogue'});await q.fill('Infernoclasp');
  await p.getByRole('button',{name:'Details for Molten Tenet',exact:true}).waitFor();
  console.log('PASS '+width+'px four exact current/detail/source/Archive cases and preserved old-name search');
  await p.close();
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
