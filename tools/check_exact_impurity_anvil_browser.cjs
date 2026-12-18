'use strict';
const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium',type=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine],base=new URL('/',process.argv[2]).href;
(async()=>{const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:width<400?740:1000},reducedMotion:'reduce'});
  try{
   p.setDefaultTimeout(13000);
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const open=async(id,n)=>{await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});const d=p.getByRole('region',{name:n+' item details',exact:true});await d.waitFor();await d.getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});return d;};
   const palm=await open('unique:palm-of-the-dreamer:regular','Palm of the Dreamer');
   const effect=palm.locator('[data-exact-impurity-note]');await effect.waitFor();
   a.match(await effect.innerText(),/aura raises Chaos Resistance for you and allies in your Presence/);
   a.doesNotMatch(await effect.innerText(),/Level 7|Purity of Fire|free aura/);
   a.equal(await effect.locator('a').getAttribute('href'),'https://poe2db.tw/us/Impurity');
   a.equal(await palm.locator('[data-item-dreamer-gloom-shrine]').count(),1);
   const other=await open('unique:the-dark-defiler:regular','The Dark Defiler');
   a.equal(await other.locator('[data-exact-impurity-note]').count(),0);
   const anvil=await open('unique:the-anvil:regular','The Anvil');
   const earlier=anvil.locator('[data-older-named-unique-note]');await earlier.waitFor();
   a.match(await earlier.innerText(),/Early Access 0\.4\.0:.*maximum Block Chance bonus rose from \+3–5% to \+5–10%.*Divine Orb.*separate from the 25% increased Block Chance/);
   a.match(await anvil.innerText(),/25% increased Block chance/i);
   a.match(await earlier.locator('a').getAttribute('href'),/3883495#.*Anvil/);
   const ungil=await open('unique:ungil-s-harmony:regular',"Ungil's Harmony");
   const ungilNote=ungil.locator('[data-older-named-unique-note]');await ungilNote.waitFor();
   a.match(await ungilNote.innerText(),/Early Access 0\.1\.1:.*flat 100% to a 100–200% roll.*Divine Orb/);
   a.match(await ungilNote.locator('a').getAttribute('href'),/3696353#.*Ungil/);
   a.match(await ungil.innerText(),/no Critical Damage Bonus/);
   const defiance=await open('unique:defiance-of-destiny:regular','Defiance of Destiny');
   const defianceNote=defiance.locator('[data-older-named-unique-note]');await defianceNote.waitFor();
   a.match(await defianceNote.innerText(),/0\.2\.1.*flat 10% of missing Life to a 10–20% roll.*older copies for that change.*0\.4\.0.*20–30%.*didn’t say/);
   a.deepEqual(await defianceNote.locator('a').evaluateAll(as=>as.map(a=>new URL(a.href).pathname)),
     ['/forum/view-thread/3787044','/forum/view-thread/3883495']);
   const xoph=await open('unique:xoph-s-blood:regular',"Xoph's Blood");
   const xophNote=xoph.locator('[data-older-named-unique-note]');await xophNote.waitFor();
   a.match(await xophNote.innerText(),/Early Access 0\.4\.0:.*\+30–40% to \+50–100%.*enemies in your Presence went from −10% to −25%/);
   a.doesNotMatch(await xophNote.innerText(),/Divine|existing copies|Non-Fire/);
   a.match(await xophNote.locator('a').getAttribute('href'),/3883495#.*Xoph/);
   a.match(await xoph.innerText(),/Non-Fire Damage is taken as Fire damage/i);
   await p.goto(base);
   const h=p.locator('#page-overview.active #home-live-patch');await h.waitFor();
   a.match(await h.innerText(),/don’t respawn if you die fighting the map boss.*Endgame enemy army power can’t go below 1,800/);
   a.equal(await h.locator('a').getAttribute('href'),'#history-hotfix-100c-15409');
   console.log('PASS',engine,width,'Impurity source and scope, distinct Shrine effect and other weapon negative, dated Anvil range, exact Home summary');
  }finally{await p.close();}
 }
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
