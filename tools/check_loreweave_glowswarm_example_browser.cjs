'use strict';
const assert=require('node:assert/strict'), name=process.env.GUIDE_BROWSER||'chromium';
const {[name]:engine}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
   try{
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    const open=async(id,label,selector)=>{
     await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
     const pane=p.getByRole('region',{name:label+' item details',exact:true});await pane.locator(selector).waitFor();return pane;
    };
    const area=await open('unique:loreweave:regular','Loreweave','[data-current-armour-variant]');
    const now=area.locator('[data-current-armour-variant]');
    const req=now.locator('[data-item-armour-named-requirements]');
    assert.deepEqual(await req.locator('dt').allTextContents(),['Strength required','Intelligence required']);
    assert.deepEqual(await req.locator('dd').allTextContents(),['45','45']);
    assert.match(await now.innerText(),/level 43.*raw 1.0.0b data.*drop level/i);
    assert.match(await area.innerText(),/0.5.5/);
    const ex=now.locator('[data-named-loreweave-ring-example]');
    assert.equal(await ex.getAttribute('open'),null);
    await ex.getByText('Ring-derived example: Glowswarm',{exact:true}).press('Enter');
    const text=await ex.innerText();
    assert.match(text,/Mana Flask can grant Guard for 4 seconds.*not guaranteed/);
    assert.match(text,/In 0.5.3.*differs from Glowswarm’s fixed 100%/);
    assert.doesNotMatch(text,/1.200%|10 Mods|60 rings/);
    assert.equal(await ex.getByRole('link',{name:'GGG 0.5.3 note ↗'}).getAttribute('href'),'https://www.pathofexile.com/forum/view-thread/3968601#:~:text=is%20possible%20when%20found%20on%20the%20Loreweave');
    const other=await open('unique:glowswarm:regular','Glowswarm','[data-current-accessory-base]');
    assert.equal(await other.locator('[data-named-loreweave-ring-example]').count(),0);
    assert.match(await other.innerText(),/100%.*Flask.*4 seconds/i);
    console.log('PASS',name,width,'Loreweave ring-derived example, dated fix, equip hold and older context; Glowswarm separate');
   }finally{await p.close();}
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
