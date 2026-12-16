'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const home=new URL('/',process.argv[2]).href,pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const families=[['Automation','Totem Skill Gems'],['Malediction','Curse Skills'],['Targeting','Mark Skills'],['Rallying','Warcry Skill Gems'],['Radiance','Herald Skill Gems'],['Severing','Strike Skill Gems'],['Rippling','Nova Skill Gems'],['Quaking','Slam Skill Gems'],['Munitions','Grenade Skill Gems'],['Snares','Hazard Skill Gems'],['Abundance','Plant Skill Gems'],['Squalls','Wind Skill Gems'],['Thundering','Storm Skill Gems']];
(async()=>{
 const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [390,1920]){
  const p=await b.newPage({viewport:{width,height:850}});p.setDefaultTimeout(15000);
  await p.route('**/*',r=>r.request().url().startsWith(home)?r.continue():r.abort());
  const open=async(id,name)=>{
   await p.goto(home+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const pane=p.getByRole('region',{name:name+' item details',exact:true});await pane.waitFor();return pane;
  };
  for(const [suffix,which] of families){
   const card=await open('socketable:jiquani-s-soul-core-of-'+suffix.toLowerCase()+':regular',"Jiquani's Soul Core of "+suffix);
   const f=card.getByText('Martial or Caster Weapon',{exact:true}).locator('xpath=following-sibling::dd[1]');
   assert.ok((await f.innerText()).startsWith('+1 to Level of all '+which+'.'),suffix);
   assert.equal(await f.getByRole('link',{name:'PoE2DB ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Jiquanis_Soul_Core_of_'+suffix);
   assert.equal(await card.getByText(/Bonded|Required level|New in 1.0|How to get it/).count(),0,suffix);
  }
  const vow=await open('unique:vow-of-noama:regular','Vow of Noama'), current=vow.locator('[data-current-armour-variant="vow-naoma-named"]');
  const note=current.locator('[data-named-vow-mirages]');
  assert.match(await note.innerText(),/every 0\.25 seconds, up to 16[.] Cast it to return to the oldest afterimage/);
  assert.deepEqual(await note.locator('a').evaluateAll(as=>as.map(a=>a.href)),[
   'https://vaal.tools/skills/dancing_mirages/#:~:text=oldest%20mirage','https://poe2db.tw/us/Dancing_Mirages#:~:text=oldest%20mirage']);
  assert.match(await vow.locator('[data-item-official-changes]').innerText(),/10 Tailwind/);
  assert.equal(await vow.locator('[data-item-historical-source-block] [data-named-vow-mirages]').count(),0);
  await p.close();console.log('PASS',e,width,'13 individual ordinary weapon Soul Core roles and the exact named Vow skill');
 }}finally{await b.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
