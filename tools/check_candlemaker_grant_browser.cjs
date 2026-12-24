'use strict';
const a=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const { [e]:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const browser=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [320,1920]){
  const p=await browser.newPage({viewport:{width,height:850}});
  try{
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const open=async(id,name)=>{
    await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    const c=p.getByRole('region',{name:name+' item details',exact:true});
    await c.locator('h4').first().waitFor({timeout:20000});return c;
   };
   const card=await open('unique:candlemaker:regular','Candlemaker');
   const stats=card.locator('[data-current-armour-next]');
   const selector='[data-item-reported-grant-level="candlemaker-incinerate"]';
   const rank=stats.locator(selector);
   await rank.waitFor();
   a.match(await rank.innerText(),/^Named item tooltips show Level 4 Candlemaker's Incinerate\./);
   a.deepEqual(await rank.getByRole('link').evaluateAll(xs=>xs.map(x=>x.href)),[
    'https://poe2db.tw/us/Sombre_Gloves#:~:text=Candlemaker%20Sombre%20Gloves','https://mobalytics.gg/poe-2/database/armours/candlemaker']);
   a.equal(await stats.getByText('Sombre Gloves · Requires: Level 12, 17 Int',{exact:true}).count(),1);
   a.equal(await stats.getByText("Grants Skill: Candlemaker's Incinerate",{exact:true}).count(),1);
   a.match(await stats.locator('[data-current-glove-skill-payoff]').innerText(),/consume a Fire Infusion/);
   const current=stats.locator('[data-item-granted-skill-101="candlemaker-incinerate"]');
   await current.waitFor();
   a.equal(await current.count(),1);
   a.match(await current.innerText(),/Candlemaker’s granted Incinerate now builds one stage every 0[.]25 seconds while channelling[.]/);
   a.deepEqual(await current.getByRole('link').evaluateAll(xs=>xs.map(x=>x.href)),['https://vaal.tools/skills/candlemaker_s_incinerate/','https://pathofexile2.com/community/post/24252']);
   a.doesNotMatch(await current.innerText(),/50% movement|Level 4|maximum stages/);
   const patch=await card.locator('[data-item-official-changes]').innerText();
   a.match(patch,/existing|older/i);a.doesNotMatch(patch,/Level 4/);
   for(const [id,name] of [['base:sombre-gloves:regular','Sombre Gloves'],['socketable:legacy-of-candlemaker:regular','Legacy of Candlemaker']]){
    const other=await open(id,name);a.equal(await other.locator(selector).count(),0,id);a.equal(await other.locator('[data-item-granted-skill-101]').count(),0,id);
   }
   console.log('PASS',e,width,'Candlemaker sampled rank, exact equip/source, payoff, official scope and two negatives');
  }finally{await p.close();}
 }}finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
