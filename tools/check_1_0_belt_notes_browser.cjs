const a=require("node:assert/strict"), fs=require("node:fs"), path=require("node:path");
const engine=process.env.GUIDE_BROWSER||"chromium", pw=require(process.env.PLAYWRIGHT_MODULE||"playwright")[engine],base=process.argv[2];
const ledger=JSON.parse(fs.readFileSync(path.join(__dirname,"../docs/poe2/ledger.json"))).entries;
(async()=>{const browser=await pw.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
try{for(const width of [390,1920]){
 const p=await browser.newPage({viewport:{width,height:850},hasTouch:width===390,reducedMotion:'reduce'});p.setDefaultTimeout(8000);
 await p.route("**/*",r=>r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
 const errors=[];p.on("pageerror",e=>errors.push(e.message));
 for(const slug of ['meginord-s-girdle','umbilicus-immortalis','siegebreaker','byrnabas','keelhaul','midnight-braid','coward-s-legacy']){
  const id=(slug==='siegebreaker'?'p100-uni-2-':'p100-gear-unique-')+slug;
  const item='unique:'+slug+':regular';
  await p.goto(base+'#item='+encodeURIComponent(item),{waitUntil:'commit'});
  const n=p.locator('[data-belt-note="'+id+'"]');await n.waitFor();
  a.equal(await n.count(),1);a.equal(await n.textContent(),ledger.find(e=>e.id===id).plain);
  a.equal(await n.evaluate(x=>x.scrollWidth<=x.clientWidth+1),true);
  a.ok(await n.locator('a[href^="https://poe2db.tw/us/"]').count());
  console.log(width,slug,'OK');
 }
 await p.goto(base+'#item='+encodeURIComponent('unique:redbeak:regular'),{waitUntil:'commit'});
 await p.locator('[data-current-item-reference]').waitFor();a.equal(await p.locator('[data-belt-note]').count(),0);
 await p.goto(base+'#p100-gear-unique-meginord-s-girdle',{waitUntil:'commit'});
 const t=p.locator('.entry-row[data-eid="p100-gear-unique-meginord-s-girdle"] .plain-take:visible').first();await t.waitFor();
 a.match(await t.innerText(),/GGG.*during.*PoE2DB.*Recently/);a.deepEqual(errors,[]);await p.close();
}}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
