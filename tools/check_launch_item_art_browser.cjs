'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['Sanguine Iron','Sanguine_Iron'],['Sovereign Iron','Sovereign_Iron'],['Crimson Copper','Crimson_Copper'],
 ['Incurable Hide','Incurable_Hide'],['Undying Hide','Undying_Hide'],['Crimson Leather','Crimson_Leather'],
 ['Auric Gold','Auric_Gold'],['Eternal Gold','Eternal_Gold'],['Crimson Silver','Crimson_Silver'],
 ['Raw Bloodstone','Raw_Bloodstone'],['Bloodvial of Sevira','Bloodvial_of_Sevira'],['Mark of Silas','Mark_of_Silas'],
 ["Sevira's First Signet",'Seviras_First_Signet'],["Sevira's Second Signet",'Seviras_Second_Signet'],["Sevira's Third Signet",'Seviras_Third_Signet']
].map(([name,page],i)=>[name,page,(i<12?'currency:':'fragment:')+name.toLowerCase().replace(/[ ']/g,'-')+':regular']);
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,1920]){
   const p=await b.newPage({viewport:{width,height:820},reducedMotion:'reduce'});
   p.setDefaultTimeout(10000);
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const open=async(name,id)=>{
    await p.goto(base+'#item='+encodeURIComponent(id));
    const panel=p.getByRole('region',{name:name+' item details',exact:true});
    await panel.waitFor();
    return panel;
   };
   for(const [name,page,id] of cases){
    const panel=await open(name,id);
    const art=panel.locator('[data-item-icon-links]');
    const link=art.getByRole('link',{name:name+' artwork on PoE2DB',exact:true});
    await link.waitFor();
    const href='https://poe2db.tw/us/'+page;
    assert.equal(await link.getAttribute('href'),href,name);
    assert.equal(await panel.locator('a[href="'+href+'"]').count(),1,name+' duplicated');
    assert.match(await art.innerText(),/Artwork: Grinding Gear Games/,name);
    assert.equal(await art.locator('img').count(),0,name);
    await link.focus();
    assert.equal(await link.evaluate(el=>el===document.activeElement),true,name+' keyboard focus');
   }
   for(const [name,id] of [["Prospero's Coin",'coin:prospero-s-coin:regular'],['Gatecrasher','unique:gatecrasher:regular']]){
    const panel=await open(name,id);
    await panel.locator('dl').first().waitFor({state:'attached'});
    assert.equal(await panel.locator('[data-item-icon-links]').count(),0,name+' held art');
   }
   await p.close();
  }
 }finally{await b.close();}
 console.log('PASS:',engine,'all 15 launch artwork links at phone and desktop widths; both held cases excluded.');
})().catch(e=>{console.error(e);process.exitCode=1;});
