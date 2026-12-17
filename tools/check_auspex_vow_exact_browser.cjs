'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const {[e]:engine}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href,width=Number(process.argv[3])||390;
const ids=['unique:the-auspex:regular','unique:vow-of-noama:regular','unique:foxshade:regular','unique:the-sands-of-time:regular','unique:zerphi-s-serape:regular'];
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const id of ids){
   const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   try{
    await page.route('**/*',r=>r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
    await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
    const pane=page.locator('[role=region][id^="item-panel-"]'),block=pane.locator('[data-current-armour-variant]');
    if(id.includes('sands')||id.includes('zerphi')){
     await pane.getByText(id.includes('sands')?/Sand Blink has 3 cooldown uses/:/Torment Jacket base/).first().waitFor({timeout:24000});
     assert.equal(await block.count(),0);
    }else{
     await block.waitFor({timeout:24000});
     const text=await block.innerText();
     assert.doesNotMatch(text,/Required level\s*(?:61|28|1|15)/);
     if(id.includes('auspex')){
      assert.equal(await block.getByText('(210–240)% increased Evasion Rating',{exact:true}).count(),1);
      assert.equal(await block.getByText('+(70–120) to maximum Life',{exact:true}).count(),1);
      assert.match(text,/Raven-Touched/);assert.match(text,/Dexterity required\s*226/);
      assert.match(text,/Mist Raven/);assert.match(text,/Do not apply it to Base or Runemastered copies/);
      assert.ok(await block.locator('a[href="https://poe2db.tw/us/The_Auspex"]').count());
     }else if(id.includes('vow')){
      assert.equal(await block.getByText('+(20–30)% to Lightning Resistance',{exact:true}).count(),1);
      assert.match(text,/Dancing Mirages/);assert.match(text,/Dexterity required\s*26/);assert.match(text,/Intelligence required\s*26/);
      assert.match(text,/GGG calls it Vow of Noama/);
     }else{
      assert.match(text,/1\.0\.0b · Quilted Vest/);
      assert.equal(await block.getByText('The named card shows 10 Dexterity. No equip level is verified.',{exact:true}).count(),1);
      assert.deepEqual(await block.locator('[data-item-armour-named-requirements] > *').allTextContents(),['Dexterity required','10']);
      assert.match(text,/Evasion Rating\s*49/);
      assert.match(text,/Movement speed modifier\s*-3%/);
      for(const line of ['+(80–120) to Evasion Rating','+(20–30) to Dexterity','20% increased Movement Speed when on Full Life','100% increased Evasion Rating when on Full Life'])
       assert.equal(await block.getByText(line,{exact:true}).count(),1,line);
      assert.equal(await block.locator('a[href="https://vaal.tools/uniques/foxshade/"]').count(),1);
      assert.equal(await block.locator('a[href="https://poe2db.tw/us/Foxshade"]').count(),1);
      assert.doesNotMatch(text,/38|61 Dexterity|named sources disagree|Divine Orb/);
      const separate=pane.locator('[aria-live="polite"] > :not([data-current-armour-variant])');
      assert.match((await separate.allTextContents()).join(' '),/Divine(?: Orb)?/i);
     }
    }
    console.log('PASS',e,width,id);
   }finally{await page.close();}
  }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
