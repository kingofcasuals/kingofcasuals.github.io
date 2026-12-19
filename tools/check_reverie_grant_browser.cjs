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
    const card=await open('unique:reverie:regular','Reverie');
    const stats=card.locator('[data-current-armour-next]');
    const note=stats.locator('[data-item-reported-grant-level="rite-of-restoration"]');
    await note.waitFor();
    a.match(await note.innerText(),/^Named item tooltips show Level 8 Rite of Restoration\./);
    a.deepEqual(await note.getByRole('link').evaluateAll(xs=>xs.map(x=>x.href)),
      ['https://poe2db.tw/us/Reverie','https://mobalytics.gg/poe-2/database/armours/reverie']);
    a.equal(await stats.getByText('Shaman Mantle · Requires: Level 28, 26 Str, 26 Int',{exact:true}).count(),1);
    a.equal(await stats.getByText('Grants Skill: Rite of Restoration',{exact:true}).count(),1);
    a.match(await card.innerText(),/Rite of Restoration puts down a sigil/);
    const official=await card.locator('[data-item-official-changes]').innerText();
    a.match(official,/existing|older|divine/i); a.doesNotMatch(official,/Level 8/);
    for(const [id,name] of [['base:shaman-mantle:regular','Shaman Mantle'],['unique:husk-of-dreams:regular','Husk of Dreams']]){
     await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
     await p.locator('[id^="item-panel-"]:visible').first().waitFor({timeout:20000});
     a.equal(await p.locator('[data-item-reported-grant-level="rite-of-restoration"]').count(),0,id+' '+name);
    }
    console.log('PASS',e,width,'Reverie exact grant, sources, equip and two negative item routes');
   }finally{await p.close();}
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
