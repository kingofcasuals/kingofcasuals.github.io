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
    await p.goto(base+'#item='+encodeURIComponent('unique:alpha-s-howl:regular'),{waitUntil:'commit'});
    const card=p.getByRole('region',{name:"Alpha's Howl item details",exact:true});
    const stats=card.locator('[data-current-armour-next]');
    const note=stats.locator('[data-item-reported-grant-level="werewolf-pack"]');
    await note.waitFor({timeout:20000});
    a.match(await note.innerText(),/^1\.0 item references report Level 14 Werewolf Pack\./);
    a.equal(await note.getByRole('link').count(),2);
    a.equal(await stats.getByText('Plumed Cap · Requires: Level 61, 86 Dex',{exact:true}).count(),1);
    a.equal(await stats.getByText('Grants Skill: Werewolf Pack',{exact:true}).count(),1);
    const official=await card.locator('[data-item-official-changes]').innerText();
    a.match(official,/New copies grant Werewolf Pack/i);
    a.match(official,/If your old Alpha’s Howl has \+100 Spirit, keep it as-is.*A Divine Orb changes it to \+60 Spirit; it won’t add Werewolf Pack/i);
    a.doesNotMatch(official,/Level 14/);
    await p.goto(base+'#item='+encodeURIComponent('unique:the-hallowed-monarch:regular'),{waitUntil:'commit'});
    const other=p.getByRole('region',{name:'The Hallowed Monarch item details',exact:true});
    await other.locator('[data-current-projected-tooltip]').waitFor({timeout:20000});
    a.equal(await other.locator('[data-item-reported-grant-level="werewolf-pack"]').count(),0);
    console.log('PASS',e,width,'Alpha’s Howl source/requires/old-copy split and unrelated helmet');
   }finally{await p.close();}
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
