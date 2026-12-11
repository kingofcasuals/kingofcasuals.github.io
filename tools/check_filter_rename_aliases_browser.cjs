const assert=require('node:assert/strict'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const aliases=[
 ['Bounty I','Bounty','p100-p1-bounty'],
 ['Flamepierce',"Innocence's Ambition",'p100-sup-new-innocence-s-ambition'],
 ['Freezefork',"Sin's Lament",'p100-rev1210-sin-s-lament'],
];
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});try{for(const width of [390,1280]){
 const p=await b.newPage({viewport:{width,height:880}});p.setDefaultTimeout(7000);
 await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 await p.goto(base+'#page=search-roadmap');const search=p.locator('#search-global'),list=p.locator('#container-global');await search.waitFor();
 await p.locator('#cat-global').selectOption('Support Gems');
 for(const [old,canonical,id] of aliases){const row=list.locator('[data-eid="'+id+'"]');
  for(const term of [old,canonical]){await search.fill(term);await row.waitFor({state:'visible'});await p.waitForFunction(({id,canonical})=>document.querySelector('#container-global [data-eid='+JSON.stringify(id)+'] .e-ent')?.textContent.trim().replaceAll('’',"'").startsWith(canonical),{id,canonical});}
  await p.goto(base+'#'+id);const active=p.locator('[data-eid="'+id+'"].highlight');await active.waitFor();
  assert.match(await active.innerText(),/1\.0\.0/);
  const source=active.locator('a[href="https://pathofexile2.com/news/1420#renamed-items"]');assert.equal(await source.count(),1);
  assert((await source.textContent()).replaceAll("’", "'").includes(old+' → '+canonical));
  await p.goto(base+'#page=search-roadmap');await search.waitFor();await p.locator('#cat-global').selectOption('Support Gems');
 }
 await search.fill('Overcharge');await list.locator('[data-eid="p100-support-review-overamplification"]').waitFor();
 await search.fill('Jagged Ground I');assert.equal(await list.locator('[data-eid="p100-checked-jagged-ground"]:visible').count(),0);
 console.log('PASS',width,'three exact old/canonical names typed 1.0 Support Gems, original GGG links, existing Overcharge alias and Jagged hold');await p.close();
}}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
