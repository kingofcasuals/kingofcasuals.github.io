const A=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium',type=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine],base=new URL('/',process.argv[2]).href;
(async()=>{const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
try{for(const width of [320,390,1920]){
 const p=await b.newPage({viewport:{width,height:width<400?700:950},reducedMotion:'reduce'});
 try{
  p.setDefaultTimeout(13000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const open=async(id,name)=>{
   await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const detail=p.getByRole('region',{name:name+' item details',exact:true});await detail.waitFor();
   await detail.getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});
   return detail;
  };
  const hand=await open('unique:hand-of-weeping-black:regular','Hand of Weeping Black');
  const skill=hand.locator('[data-exact-current-item-note="weeping-black-zombies"]');
  await skill.waitFor();
  A.match(await skill.innerText(),/Raise Zombie gem separately.*30% less damage.*25% more movement speed/);
  A.equal(await skill.evaluate(e=>e.firstChild.textContent.trim()),'Equip your Raise Zombie gem separately. At base, Empowered Zombies take 30% less damage and have 25% more movement speed. At Raise Zombie gem levels 5–20, Empowered Zombies deal 122–253% more damage with Hits before quality and other modifiers.');
  A.deepEqual(await skill.locator('a').evaluateAll(a=>a.map(n=>n.getAttribute('href'))),['https://vaal.tools/skills/raise_zombie/','https://poe2db.tw/us/Raise_Zombie']);
  A.doesNotMatch(await skill.innerText(),/extra zombies|grants Raise Zombie/i);
  A.match(await hand.innerText(),/Skeletal Warrior/);
  const other=await open('unique:the-dark-defiler:regular','The Dark Defiler');
  A.equal(await other.locator('[data-exact-current-item-note="weeping-black-zombies"]').count(),0);
  const ordinary=await open('base:rattling-sceptre:regular','Rattling Sceptre');
  A.equal(await ordinary.locator('[data-exact-current-item-note="weeping-black-zombies"]').count(),0);
  const ring=await open('unique:dream-fragments:regular','Dream Fragments');
  const history=ring.locator('[data-older-named-unique-note]');await history.waitFor();
  A.match(await history.innerText(),/0\.2\.0.*20% to 10%.*0\.4\.0.*10% to a 10–15% roll.*Divine Orb/);
  A.equal(await history.locator('a[href*="3740562"]').count(),1);A.equal(await history.locator('a[href*="3883495"]').count(),1);
  A.match(await ring.innerText(),/cannot be Chilled or Frozen/i);
  await p.goto(base+'#page=tips',{waitUntil:'commit'});
  const tip=p.locator('#page-tips.active').getByText('Atlas maps and league bosses',{exact:true});
  await tip.waitFor();
  const disclosure=tip.locator('xpath=ancestor::details[1]');
  A.equal(await disclosure.evaluate(d=>d.open),false);
  await tip.locator('xpath=ancestor::summary[1]').press('Enter');
  A.equal(await disclosure.evaluate(d=>d.open),true);
  await disclosure.getByRole('heading',{name:'League Pinnacle Boss: three Atlas points',exact:true}).waitFor();
  A.equal(await p.locator('#page-tips.active #tip-100c-hotfix-4').count(),0);
  A.equal(await p.locator('#page-tips.active a[href="https://pathofexile2.com/community/post/15301"]').count(),0);
  console.log('PASS',engine,width,'exact Raise Zombie skill scope, dated Dream Fragments notes, Atlas Tips disclosure without duplicate Cradle warning');
 }finally{await p.close();}
}}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
