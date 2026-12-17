'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const {[e]:engine}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href,width=Number(process.argv[3])||390;
const ids=['unique:the-vertex:regular','unique:atziri-s-splendour:regular','unique:the-fallen-formation:regular','unique:morior-invictus:regular'];
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const id of ids){
   const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   try{
    await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    const pane=page.locator('[role=region][id^="item-panel-"]'),block=pane.locator('[data-current-armour-variant]');
    await block.waitFor({timeout:24000});
    const text=await block.innerText();
    if(id.includes('vertex')){
     assert.match(text,/Skill Gems have no Attribute Requirements/);
     assert.match(text,/Item attribute requirements\s*None/);
     assert.doesNotMatch(text,/Required level|Equipment has no Attribute Requirements/);
     await block.getByText('Other identified variants',{exact:true}).click();
     const alternative=block.locator('[data-named-vertex-equipment]');
     assert.equal(await alternative.innerText(),'Equipment has no Attribute Requirements');
     assert.match(await alternative.locator('..').innerText(),/Alternative current copy only/);
     assert.ok(await block.locator('a[href="https://poe2db.tw/us/The_Vertex"]').count());
    }else if(id.includes('atziri')){
     assert.equal(await block.locator('[data-named-armour-socket-count]').innerText(),'6 built-in Augment Sockets');
     assert.match(text,/Only Soul Cores can be socketed/);
     assert.match(text,/Helmet, Gloves, Boots, or Shield/);
     assert.match(text,/Item attribute requirements\s*None/);
     assert.doesNotMatch(text,/Required level/);
     assert.ok(await block.locator('a[href="https://poe2db.tw/us/Atziris_Splendour"]').count());
    }else if(id.includes('morior')){
     const sockets=block.locator('[data-named-armour-socket-count]');
     assert.match(await sockets.innerText(),/^4 built-in Augment Sockets/);
     assert.equal(await sockets.locator('a[href="https://poe2db.tw/Augment#:~:text=Morior%20Invictus%20Grand%20Regalia"]').count(),1);
     assert.match(text,/Rolls three random socket modifiers/);
     const req=block.locator('[data-item-armour-named-requirements]');
     assert.deepEqual(await req.locator('dt').allTextContents(),['Strength required','Dexterity required','Intelligence required']);
     assert.deepEqual(await req.locator('dd').allTextContents(),['41','41','41']);
     assert.equal(await block.locator('[data-named-armour-equip-hold]').innerText(),'Equip level not verified. Level 65 is confirmed only as the base armour’s drop level in the 1.0.0b data.');
     assert.doesNotMatch(text,/Required level/);
    }else{
     assert.equal(await block.locator('[data-named-armour-socket-count],[data-named-vertex-equipment],[data-named-armour-equip-hold]').count(),0);
     assert.match(text,/Enduring Legacy/);
    }
    console.log('PASS',e,width,id);
   }finally{await page.close();}
  }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
