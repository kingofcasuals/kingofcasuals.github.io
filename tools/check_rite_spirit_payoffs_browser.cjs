'use strict';
const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:type}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=new URL('/',process.argv[2]).href;
(async()=>{const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 const p=await b.newPage({viewport:{width:390,height:850},reducedMotion:'reduce'});
 await p.route('**/*',r=>r.request().url().startsWith(root)?r.continue():r.abort());
 await p.goto(root+'#item='+encodeURIComponent('unique:rite-of-passage:regular'),{waitUntil:'domcontentloaded'});
 const item=p.getByRole('region',{name:'Rite of Passage item details',exact:true}),v=item.locator('[data-rite-spirit-payoffs]');
 await v.waitFor({timeout:30000});a.equal(await v.getAttribute('open'),null);await v.locator('summary').press('Enter');
 a.deepEqual((await v.locator('dt').allTextContents()).sort(),['Bear','Boar','Cat','Owl','Ox','Primate','Serpent','Stag','Wolf']);
 for(const [name,ref] of [['Cat',/60% increased Evasion.*30% increased Critical Hit.*flurry/],['Owl',/25% increased Energy Shield Recharge Rate.*20% of Damage as extra Cold.*tornado/],['Wolf',/10% of hit damage dealt.*Maims/]])a.match(await v.getByText(name,{exact:true}).locator('+ dd').innerText(),ref);
 a.match(await v.innerText(),/separate from the Charm’s short item rarity bonus/);
 a.doesNotMatch(await v.innerText(),/required level|per second|roll chance/i);
 a.deepEqual(await v.locator('a').evaluateAll(a=>a.map(x=>x.getAttribute('href'))),['https://pathofexile2.com/community/post/683#:~:text=The%20Spirit%20buffs%20granted%20by%20Rite','https://poe2k.com/db/uniques/rite-of-passage']);
 console.log('PASS',engine,'all nine Rite possession choices; wearer buffs stay separate from Charm effect');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
