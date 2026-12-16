'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const home=new URL('/',process.argv[2]).href, pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [390,1920]){
  const p=await b.newPage({viewport:{width,height:850}});p.setDefaultTimeout(14000);
  await p.route('**/*',r=>r.request().url().startsWith(home)?r.continue():r.abort());
  await p.goto(home+'#item='+encodeURIComponent('unique:the-auspex:regular'),{waitUntil:'commit'});
  const card=p.getByRole('region',{name:'The Auspex item details',exact:true}), current=card.locator('[data-current-armour-variant="raven-touched-exquisite-vest"]');
  const mechanic=current.locator('[data-named-auspex-mist-raven]');await mechanic.waitFor();
  assert.match(await current.innerText(),/226 Dexterity requirement is for this observed Raven-Touched copy/);
  assert.match(await mechanic.innerText(),/^Mist Raven uses your Culling Strike threshold and gives you one Frenzy Charge for each enemy it culls/);
  assert.deepEqual(await mechanic.locator('a').evaluateAll(as=>as.map(a=>a.href)),[
   'https://vaal.tools/skills/mist_raven/#:~:text=The%20raven%20grants%20you','https://poe2db.tw/us/Mist_Raven#:~:text=The%20raven%20grants%20you']);
  assert.match(await card.locator('[data-item-official-changes]').innerText(),/prioritizes enemies it can cull more reliably/);
  assert.equal(await card.locator('[data-item-historical-source-block] [data-named-auspex-mist-raven]').count(),0);
  assert.doesNotMatch(await mechanic.innerText(),/level|20%|all copies/i);
  await p.goto(home+'#item='+encodeURIComponent('unique:horror-s-flight:regular'),{waitUntil:'commit'});
  const other=p.getByRole('region',{name:"Horror's Flight item details",exact:true});
  await other.locator('[data-named-horror-fear]').waitFor();
  assert.equal(await other.locator('[data-named-auspex-mist-raven]').count(),0);
  await p.close();console.log('PASS',e,width,'exact Auspex Raven-Touched skill, distinct official history, other Raven-Touched grant unchanged');
 }}finally{await b.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
