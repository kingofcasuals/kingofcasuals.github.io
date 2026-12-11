const a=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const options=[
 ['atziris-rule','picker-mirror-of-refraction','Mirror of Refraction','Atziri’s Rule','other',/shattering its mirrors no longer creates extra projectiles/],
 ['twisted-empyrean','picker-starborn-onslaught','Starborn Onslaught','Twisted Empyrean','mace',/adds 1\.5 seconds to the attack time[\s\S]*not its total/],
 ['the-last-lament','picker-requiem','Requiem','The Last Lament','crossbow',/no longer costs mana[\s\S]*does not make your other Crossbow attacks free/]
];
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});try{
 for(const width of [390,1280]){
  const p=await b.newPage({viewport:{width,height:850}});p.setDefaultTimeout(8000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.goto(base+'#skill-synergy');await p.locator('#skill-synergy-picker[open]').waitFor();
  const sel=id=>p.locator('#synergy-'+id),m=sel('weapon'),s=sel('swap'),k=sel('skill'),r=sel('result'),status=sel('status');
  for(const [item,skill,name,label,generic,mechanic] of options){
   const choice=k.locator('option[value="'+skill+'"]');
   await s.selectOption('');await m.selectOption(generic);
   a.equal(await choice.count(),0);
   await m.selectOption(item);a.equal(await choice.textContent(),name);
   await k.selectOption(skill);a.match(await r.innerText(),mechanic);
   a.match(await r.innerText(),/Reviewed item skill only\. No combo tested or recommended here/);
   a.match(await r.locator('[data-weapon-result]').innerText(),/^Set 1/);
   a.match(await r.getByRole('link',{name:'GGG 1.0 patch notes ↗',exact:true}).getAttribute('href'),/^https:\/\/pathofexile2\.com\/community\/post\/683/);
   await s.selectOption(item);await m.selectOption(generic);
   a.equal(await k.inputValue(),skill);a.equal(await choice.textContent(),name+' (Set 2 needed)');
   a.match(await r.locator('[data-weapon-result]').innerText(),/^Set 2: switch to/);
   a.match(await status.innerText(),/Set 2/);
   await s.selectOption('');a.equal(await choice.count(),0);a.equal(await k.inputValue(),'');
   a.ok((await status.innerText()).includes(label));
  }
  await m.selectOption('whispering-ice');await k.selectOption('picker-icestorm');a.match(await r.innerText(),/Chill enemies → fuel Icestorm/);
  await m.selectOption('adonias-ego');await k.selectOption('picker-pinnacle-of-power');a.match(await r.innerText(),/Cull enemies → spend maximum Power Charges/);
  console.log('PASS '+width+'px three exact-item choices, Set 1/Set 2 swapping, generic negatives and both existing Unique recipes');
  await p.close();
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
