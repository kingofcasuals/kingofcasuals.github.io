// Legacy catalogue URLs are now shortcuts into the ordinary patch search.
const assert=require('node:assert/strict');
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright').chromium;
const base=new URL('/',process.argv[2]).href, manifest=require('../docs/poe2/numeric-manifest.json');
(async()=>{
 const b=await browserType.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});
 try{
  for(const width of [390,1280]){
   const ctx=await b.newContext({viewport:{width,height:850}});
   await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const p=await ctx.newPage();p.setDefaultTimeout(10000);
   const fetched=[];p.on('request',r=>{if(r.url().includes('/data/gem-profile-assets/'))fetched.push(r.url());});
   const active=()=>p.locator('.page-view.active');
   const search=()=>active().getByRole('textbox',{name:'Search patch changes',exact:true});
   const checked=()=>active().getByRole('checkbox',{name:'Only gems with GGG-verified stats',exact:true});
   const ids=()=>active().locator('.entry-row[data-eid]').evaluateAll(rows=>rows.map(row=>row.dataset.eid).sort());
   const status=()=>active().locator('[id^="checked-gems-status-"]');
   await p.goto(base+'#patch=1.0.0',{waitUntil:'domcontentloaded'});
   await checked().waitFor();
   assert.equal(await search().count(),1);
   assert.equal(await p.locator('#gem-catalogue').count(),0);
   assert.equal(await checked().isChecked(),false,'normal patch results remain broad');
   await checked().check();
   assert.match(await status().textContent(),/Patch 1\.0\.0: 4 gems with GGG-verified stats \(4 partial, 0 complete\)/);
   assert.deepEqual(await ids(),Object.keys(manifest['1.0.0'].records).sort());
   await search().fill('feeding frenzy ii');
   await active().locator('[data-eid="p100-sup-12-feeding-frenzy-ii"]').waitFor();
   assert.deepEqual(await ids(),['p100-sup-12-feeding-frenzy-ii']);
   assert.equal(fetched.length,0,'typing and filtering must not fetch numbers');
   await checked().uncheck();
   assert.equal(await search().inputValue(),'feeding frenzy ii');
   assert.ok((await ids()).includes('p100-sup-12-feeding-frenzy-ii'));
   await p.goto(base+'#gem-catalogue=0.2.0',{waitUntil:'domcontentloaded'});
   await p.locator('#page-archive.active').waitFor();
   assert.equal(await checked().isChecked(),true);
   assert.equal(await active().getByRole('combobox',{name:'Patch version'}).inputValue(),'0.2.0');
   const olderCount=Object.keys(manifest['0.2.0'].records).length;
   assert.ok(olderCount>0,'published 0.2.0 profiles are present');
   assert.ok((await status().textContent()).includes('Patch 0.2.0 (historical): '+olderCount+' gems with GGG-verified stats'));
   assert.deepEqual(await ids(),Object.keys(manifest['0.2.0'].records).sort());
   await search().fill('spark');
   const row=active().locator('[data-eid="p020-sk-spark"]');
   await row.getByRole('button',{name:'Details for Spark',exact:true}).click();
   const drawer=row.locator('details[data-gem-version="0.2.0"]');
   assert.equal(fetched.length,0,'ordinary details do not load the numerical profile');
   await drawer.locator('summary').click();
   await drawer.locator('tbody tr').first().waitFor();
   assert.deepEqual(await drawer.getByLabel('Published gem level').locator('option').evaluateAll(opts=>opts.map(o=>o.value)),['all','1','20']);
   const sources=drawer.getByRole('link',{name:/^Read source ↗: Official · Spark · patch 0\.2\.0/});
   assert.equal(await sources.count(),2);
   assert.equal(await sources.filter({hasText:'Read source'}).count(),2);
   const projectileSource=drawer.getByRole('link',{name:/Projectile counts at gem levels 1 and 20/});
   assert.equal(await projectileSource.getAttribute('href'),'https://www.pathofexile.com/forum/view-thread/3740562#:~:text=Spark%20now%20fires');
   const qualitySource=drawer.getByRole('link',{name:/published 0–30% increased Projectile Speed/});
   assert.equal(await qualitySource.getAttribute('href'),'https://www.pathofexile.com/forum/view-thread/3740562#:~:text=Quality%20now%20provides%200%2D30%25%20increased%20Projectile%20Speed');
   assert.equal(fetched.length,1);
   assert.match(new URL(fetched[0]).pathname,/0\.2\.0\/r\d+\/p020-sk-spark\./);
   await p.goto(base+'#gem-catalogue=0.5.5',{waitUntil:'domcontentloaded'});
   await p.locator('#page-archive.active').waitFor();
   assert.match(await status().textContent(),/Patch 0\.5\.5 \(historical\): No gems with GGG-verified stats/);
   await checked().uncheck();assert.ok((await ids()).length>0);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   console.log('PASS '+width+'px: one search, checked gem filter, legacy patch routing, lazy historical numbers and no-profile recovery');
   await ctx.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
