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
    const open=async(id,name)=>{
     await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
     const card=p.getByRole('region',{name:name+' item details',exact:true});
     await card.locator('h4').first().waitFor({timeout:20000});
     return card;
    };
    const card=await open('unique:forgotten-warden:regular','Forgotten Warden');
    const stats=card.locator('[data-current-armour-next]');
    const note=stats.locator('[data-item-reported-grant-level="spirit-vessel"]');
    await note.waitFor();
    a.match(await note.innerText(),/^Named item tooltips show Level 16 Spirit Vessel\./);
    a.deepEqual(await note.getByRole('link').evaluateAll(xs=>xs.map(x=>x.href)),
      ['https://poe2db.tw/us/Forgotten_Warden','https://mobalytics.gg/poe-2/database/armours/forgotten-warden']);
    a.equal(await stats.getByText('Primal Markings · Requires: Level 70, 67 Dex, 67 Int',{exact:true}).count(),1);
    a.equal(await stats.getByText('Grants Skill: Spirit Vessel',{exact:true}).count(),1);
    a.match(await card.innerText(),/Spirit Vessel/);
    const official=await card.locator('[data-item-official-changes]').innerText();
    a.match(official,/existing|older|divine/i); a.doesNotMatch(official,/Level 16/);
    a.doesNotMatch(await stats.innerText(),/Requires: Level 80/);
    for(const [id,name] of [['base:primal-markings:regular','Primal Markings'],['unique:reverie:regular','Reverie']]){
     await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
     await p.locator('[id^="item-panel-"]:visible').first().waitFor({timeout:20000});
     a.equal(await p.locator('[data-item-reported-grant-level="spirit-vessel"]').count(),0,id+' '+name);
    }
    console.log('PASS',e,width,'Forgotten Warden exact grant, sources, equip and two negative item routes');
   }finally{await p.close();}
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
