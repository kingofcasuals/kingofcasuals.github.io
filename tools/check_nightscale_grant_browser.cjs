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
   const card=await open('unique:nightscale:regular','Nightscale');
   const stats=card.locator('[data-current-armour-next]');
   const selector='[data-item-reported-grant-level="siren-scales"]';
   const rank=stats.locator(selector);
   await rank.waitFor();
   a.match(await rank.innerText(),/^Named item tooltips show Level 11 Siren's Scales\./);
   a.deepEqual(await rank.getByRole('link').evaluateAll(xs=>xs.map(x=>x.href)),[
    'https://poe2db.tw/us/Gloves#:~:text=Nightscale%20Pauascale%20Gloves','https://exile.codex-wiki.com/uniques/nightscale/']);
   a.equal(await stats.getByText('Pauascale Gloves · Requires: Level 45, 56 Int',{exact:true}).count(),1);
   a.equal(await stats.getByText("Grants Skill: Siren's Scales",{exact:true}).count(),1);
   a.match(await stats.locator('[data-current-glove-skill-payoff]').innerText(),/continuously drains Mana and reduces Physical and Cold damage/);
   const patch=await card.locator('[data-item-official-changes]').innerText();
   a.match(patch,/A Divine Orb can update those rolls on older copies/i);a.doesNotMatch(patch,/Level 11/);
   for(const [id,name] of [['base:pauascale-gloves:regular','Pauascale Gloves'],['unique:candlemaker:regular','Candlemaker']]){
    const other=await open(id,name);a.equal(await other.locator(selector).count(),0,id);
   }
   console.log('PASS',e,width,'Nightscale sampled rank, exact equip/source, payoff, official scope and two negatives');
  }finally{await p.close();}
 }}finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
