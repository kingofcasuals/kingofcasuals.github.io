const assert=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {assertSnipeHerald}=require('./snipe_herald_numeric_assertions.cjs');
const base=new URL('/',process.argv[2]).href, eng=process.env.GUIDE_BROWSER||'chromium';
const cases=[
 ['p100-sk-16','Killing Palm',/2–4 additional valid targets/,/3–5 additional cullable targets/,/Additional cullable targets/,['1','3'],['20','5']],
 ['p100-sk-3','Galvanic Rounds',/30–190% projectile/,/projectile damage in the 1\.0\.0\.2 game files disagrees at level 20/,/Base Mana to fire/,['1','2'],['20','18']],
 ['p100-sk-18','Stormblast Bolts',/267–632% explosion/,/only lists firing Mana.*does not list explosion damage/,/Base Mana to fire/,['1','7'],['20','53']],
 ['p100-sk-15','Herald of Blood',/10–29% increased Bleeding Magnitude/,/26% at gem level 20/,/Explosion base Physical Damage/,['1','4','6'],['20','107','160']],
 ['p100-sk-15-herald-of-ash','Herald of Ash',/30–49% of overkill damage as Fire damage at gem levels 4–20/,/At gem level 4, the game files show 33% of overkill damage, but the patch notes give 30%\. Both give 49% at level 20\. No full range from the game files is shown\./],
 ['p100-sk-5','Snipe',/484–2337% Attack Damage/,/separate game-file components.*gives their radii, not their damage/]
];
const exactPartial=new Set(['p100-sk-15-herald-of-ash','p100-sk-5']);
async function assertSources(row,patch,client){
 const sc=row.locator('.skill-patch-scope'); await sc.waitFor();
 assert.match(await sc.locator('.plain-take').innerText(),/From the 1\.0 patch notes:/);
 assert.match(await sc.locator('.plain-take').innerText(),patch);
 assert.match(await sc.locator('p').innerText(),/From the 1\.0\.0\.2 game files:/);
 assert.match(await sc.locator('p').innerText(),client);
 assert.equal(await sc.getByRole('link',{name:/Official notes/}).getAttribute('href'),'https://pathofexile2.com/community/post/683');
 assert.equal(await row.getByText('Exact change:',{exact:true}).count(),0);
}
(async()=>{const b=await pw[eng].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
try{
 for(const width of [390,1440]){
  for(const [id,name,patch,client,table,first,last] of cases){
   const ctx=await b.newContext({viewport:{width,height:850},reducedMotion:'reduce'}),p=await ctx.newPage();
   try{
    const req=[];await p.route('**/*',r=>{const url=r.request().url();if(!url.startsWith(base))return r.abort();if(url.includes('/data/client-numerics/'))req.push(url);return r.continue();});
    await p.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
    const row=p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
    await assertSources(row,patch,client);assert.deepEqual(req,[]);
    const d=row.locator('details[data-client-build="1.0.0.2"]');
    if(table){
     assert.equal(await d.getAttribute('open'),null);
     await d.locator('summary').press('Enter');
     const tr=d.getByRole('table',{name:table}).locator('tbody tr');
     await tr.last().waitFor();
     assert.equal(await tr.count(),20);
     assert.deepEqual(await tr.first().locator('th, td').allTextContents(),first);
     assert.deepEqual(await tr.last().locator('th, td').allTextContents(),last);
     assert.equal(req.length,1);
     if(id!=='p100-sk-16') assert.equal(await d.getByRole('table').count(),1);
     if(id==='p100-sk-3'||id==='p100-sk-18') assert.doesNotMatch(await d.innerText(),/Attack Damage|164%|347%|109%|190%|632%/i);
     if(id==='p100-sk-15') assert.doesNotMatch(await d.innerText(),/Bleeding Magnitude/i);
    }else if(exactPartial.has(id)){
     assert.equal(await d.count(),1);
     assert.equal(await d.getAttribute('open'),null);
     await d.locator('summary').press('Enter');
     await d.getByText(/Selected stats from the 1\.0\.0\.2 game files\./).waitFor();
     await assertSnipeHerald(d,id);
     assert.equal(req.length,1);
    }else assert.equal(await d.count(),0);
    // Start from Home and use the ordinary search workflow, not a direct hash.
    await p.goto(base,{waitUntil:'domcontentloaded'});
    const home=p.locator('#home-build-query'); await home.fill(name);await home.press('Enter');
    const search=p.locator('#page-search-roadmap.active');
    const target=search.locator('[data-eid="'+id+'"]');
    const control=target.locator('.toggle-label');
    await control.focus();await control.press('Enter');
    await assertSources(target,patch,client);
    // Any numeric fetch seen so far had to be from the manual interaction above.
    assert.equal(req.length,(table||exactPartial.has(id))?1:0);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }finally{await ctx.close();}
  }
  console.log('PASS',eng,width,'official/client labels on six cold hashes and global search detail paths');
 }
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
