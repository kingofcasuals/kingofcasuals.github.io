'use strict';
const a=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium',root=new URL('/',process.argv[2]).href;
const {[e]:engine}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 const p=await b.newPage({viewport:{width:390,height:850},reducedMotion:'reduce'});
 p.setDefaultTimeout(15000);
 await p.route('**/*',r=>r.request().url().startsWith(root)?r.continue():r.abort());
 for(const [id,name,hook,match,open] of [
  ['base:flowing-raiment:regular','Flowing Raiment','[data-flowing-raiment-runeforged]',/30–40% increased Runic Ward Regeneration Rate.*isn’t on the regular base/s,true],
  ["unique:kaom-s-heart:regular","Kaom's Heart",'[data-named-armour-forge-outcomes]',/Runeforged.*keeps the same Intimidate built-in/s,true],
  ["unique:mahuxotl-s-machination:regular","Mahuxotl's Machination",'[data-mahuxotl-everlasting-sacrifice]',/full Energy Shield.*all of it.*\+5%.*maximum Resistances for 4 seconds/s],
  ['unique:thunderfist:regular','Thunderfist','[data-current-glove-skill-payoff="crackling_palm"]',/Unarmed melee hits.*five times every 0\.5 seconds/],
  ['unique:nightscale:regular','Nightscale','[data-current-glove-skill-payoff="siren_s_scales"]',/Physical and Cold damage taken from Hits/],
  ['unique:the-everlasting-gaze:regular','The Everlasting Gaze','[data-blessing-of-lunaris-timing]',/10-second buff.*Cold spell hits.*20-second base cooldown.*2\.5-second base cooldown/],
 ]){
  await p.goto(root+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
  const pane=p.getByRole('region',{name:name+' item details',exact:true}),target=pane.locator(hook);
  await target.waitFor();
  if(open){a.equal(await target.getAttribute('open'),null);await target.locator('summary').press('Enter');}
  a.match(await target.innerText(),match,id);
  a.equal(await target.locator('a').count(),id==='unique:nightscale:regular'?3:2,id+' exact sources');
  a.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
 }
 await p.close();console.log('PASS',e,'six exact next-batch controls');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
