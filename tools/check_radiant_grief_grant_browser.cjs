'use strict';
const a=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const { [e]:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const browser=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,1920]){
   const p=await browser.newPage({viewport:{width,height:850}});
   try{
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await p.goto(base+'#item='+encodeURIComponent('unique:radiant-grief:regular'),{waitUntil:'commit'});
    const card=p.getByRole('region',{name:"Radiant Grief item details",exact:true});
    const stats=card.locator('[data-current-armour-next]');
    const note=stats.locator('[data-item-reported-grant-level="radiance"]');
    await note.waitFor({timeout:20000});
    a.match(await note.innerText(),/^1\.0 item references report Level 5 Radiance\./);
    a.equal(await note.getByRole('link').count(),2);
    a.equal(await stats.getByText('Lace Hood · Requires: Level 16, 25 Dex',{exact:true}).count(),1);
    a.equal(await stats.getByText('Grants Skill: Radiance',{exact:true}).count(),1);
    const official=await card.locator('[data-item-official-changes]').innerText();
    a.match(official,/Radiance ignites enemies in an area/i);
    a.match(official,/A Divine Orb can update the Fire Resistance roll on existing copies\./i);
    a.doesNotMatch(official,/Level 5/);
    a.match(await card.innerText(),/New upgrades no longer grant 30–50% increased Ignite Magnitude\. Existing upgrades keep that bonus\./i);
    await p.goto(base+'#item='+encodeURIComponent('unique:the-hallowed-monarch:regular'),{waitUntil:'commit'});
    const other=p.getByRole('region',{name:'The Hallowed Monarch item details',exact:true});
    await other.locator('[data-current-projected-tooltip]').waitFor({timeout:20000});
    a.equal(await other.locator('[data-item-reported-grant-level="radiance"]').count(),0);
    console.log('PASS',e,width,'Radiant Grief source/requires/old-copy split and unrelated helmet');
   }finally{await p.close();}
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
