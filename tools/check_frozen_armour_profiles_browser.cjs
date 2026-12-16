'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const base=new URL('/',process.argv[2]).href,dir=require('node:path').resolve(__dirname,'..'), engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:io }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const B=JSON.parse(fs.readFileSync(dir+'/docs/poe2/data/item-current-armour-bridges-v2.json'));
const C=JSON.parse(fs.readFileSync(dir+'/docs/poe2/data/item-current-armour-coexist-v2.json'));
const O=JSON.parse(fs.readFileSync(dir+'/docs/poe2/data/item-current-armour-profiles-v2.json'));
const examples=[...Object.keys(B),...Object.keys(C),'unique:assailum:regular','unique:crown-of-the-victor:regular','unique:headhunter:regular'];
(async()=>{
 const browser=await io.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
   page.setDefaultTimeout(13000);
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   for(const k of examples){
    const path=base+'#item='+encodeURIComponent(k);
    await page.goto('about:blank');
    await page.goto(path,{waitUntil:'domcontentloaded'});
    const name=O[k]?.identity.name||C[k]?.profile.name||(k.includes('crown')?'Crown of the Victor':'Headhunter');
    const pane=page.getByRole('region',{name:name+' item details',exact:true});
    const current=pane.locator('[data-current-unique-profile]');
    await current.waitFor();
    if(C[k]){
     const patch=pane.locator('[data-item-official-changes]');
     assert.equal(await current.getAttribute('data-current-armour-coexist'),'');
     assert.ok((await current.innerText()).includes(C[k].requirements),k);
     await patch.waitFor();
     assert.ok(await patch.getByRole('link',{name:'Read official source ↗'}).count(),k+' official routes');
     if(C[k].protected_official_fields.some(x=>x.includes('copy_policy')))assert.ok(/cop(y|ies)/i.test(await patch.innerText()),k+' copy policy');
     if(k.includes('beetlebite'))assert.ok((await patch.innerText()).includes('Thorns'),k+' removed thorns separated');
     assert.ok(await current.evaluate(el=>el.compareDocumentPosition(el.parentNode.querySelector('[data-item-official-changes]')) & Node.DOCUMENT_POSITION_FOLLOWING),k+' patch after current');
    }else if(B[k]){
     const line=current.locator('[data-armour-bridge-line]');
     await line.waitFor();
     const fact=B[k].approved_projection;
     assert.equal(await line.getAttribute('data-armour-bridge-line'),fact.text,k);
     assert.equal(await line.getAttribute('data-unique-modifier-kind'),fact.kind,k);
     assert.equal(await line.getByRole('link',{name:'Named item source ↗'}).getAttribute('href'),fact.current_source,k);
     assert.equal(await line.getByRole('link',{name:'Path of Building reference ↗'}).getAttribute('href'),fact.reference_source,k);
     assert.equal(await pane.locator('[data-unique-verified-modifiers]').count(),0,k+' duplicate');
    }else if(k.includes('assailum')){
     assert.ok((await pane.innerText()).includes('Kosis'),k+' reviewed acquisition');
     assert.ok((await current.innerText()).includes('Perfect Timing'),k+' modifier');
    }else assert.equal(await pane.locator('[data-current-armour-v2],[data-current-armour-coexist]').count(),0,k+' old lane');
    assert.equal(new URL(page.url()).hash,'#item='+encodeURIComponent(k));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),k+' overflows '+width);
   }
   await page.close();
   console.log('PASS',engine,width,examples.length);
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
