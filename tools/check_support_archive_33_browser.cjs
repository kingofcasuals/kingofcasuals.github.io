const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['p100-sup-sys1-electromagnetism','Electromagnetism', [/at least 3 Shocked enemies within 4 metres/,/2-metre radius and a 2.5-metre pull radius/,/0.85 seconds, up to 5 times/]],
 ['p100-sup-4','Combo Finisher I', [/require 3 Combo.*25% more damage/,/4 seconds without generating any/]],
 ['p100-sup-4-combo-finisher-ii','Combo Finisher II', [/require 5 Combo.*40% more damage/,/4 seconds without generating any/]],
 ['p100-sup-6-biting-frost-ii','Biting Frost II', [/consume Freeze to deal 40% more damage/,/20% more damage against Frozen Unique enemies/]],
 ['p100-sup-8-infernal-legion-iii','Infernal Legion III', [/10% of their maximum Life as Fire damage each second.*20% Fire Resistance/,/within 2 metres.*10% of the minion’s maximum Life/]],
 ['p100-sup-12-lightning-mastery','Innervate', [/killing a Shocked enemy.*25% of damage as Lightning damage for 5 seconds/]],
 ['p100-p1-break-endurance','Break Endurance', [/40% chance.*Endurance Charge when they fully break Armour/]],
 ['p100-support-review-double-barrel-i','Double Barrel I', [/30% less Reload Speed/]],
 ['p100-support-review-double-barrel-ii','Double Barrel II', [/20% less Reload Speed/]]
];
(async()=>{const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of (process.env.GUIDE_TEST_WIDTHS||'390,1440').split(',').map(Number)){
  const shards=[];
  async function openCold(){
   const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});page.setDefaultTimeout(15000);
   await page.route('**/*',r=>r.request().url().startsWith(base)&& !['image','media','font'].includes(r.request().resourceType())?r.continue():r.abort());
   page.on('response',r=>{if(r.url().includes('/data/client-numerics/'))shards.push([r.url(),r.status()]);});
   return page;
  }
  for(const [id,name,values] of cases){
   const p=await openCold();
   try{
   await p.goto(base+'#'+id);
   const row=p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');await row.waitFor();
   const trigger=row.getByRole('button',{name:'Details for '+name,exact:true});
   const el=await trigger.elementHandle();
   await p.waitForFunction(el=>document.activeElement===el&&el.getAttribute('aria-expanded')==='true',el);
   const h=row.locator('details[data-client-build="0.5.5.10"]');
   await h.locator('summary').press('Enter');
   assert.equal(await h.evaluate(el=>el.open),true);
   const target=await h.elementHandle();
   await p.waitForFunction(el=>['loaded','error','stale'].includes(el.dataset.loadState),target);
   if(await h.getAttribute('data-load-state')==='error'){
    console.log('Retrying transient local transport failure',engine,width,id);
    await h.getByRole('button',{name:'Try client numbers again'}).press('Enter');
   }
   await p.waitForFunction(el=>el.dataset.loadState==='loaded',target);
   for(const v of values)await h.getByText(v).first().waitFor();
   assert.match(await h.innerText(),/not 1\.0 values/);
   assert.match(await h.getByRole('link',{name:'Numerical data'}).getAttribute('href'),/1905f2adc28e07848cb925605c24e2c8bbf82197\/data\/skills\.json$/);
   assert.notEqual(await row.locator('details[data-client-build="1.0.0.2"] summary').count(),0,'current matched release remains separately accessible');
   }finally{await p.close();}
  }
  assert.ok(shards.length>0&&shards.every(([u,s])=>/\/0\.5\.5\.10-[a-f0-9]\.[a-f0-9]{64}\.json$/.test(u)&&s===200),JSON.stringify(shards));
  const p=await openCold();
  try{
   await p.goto(base+'#page=search-roadmap');
   const g=p.locator('#page-search-roadmap.active'), q=g.locator('#search-global'), f=g.locator('#source-global');
   const row=id=>g.locator('.entry-row[data-eid="'+id+'"]');
   const client=(r,build)=>r.locator('details[data-client-build="'+build+'"]');
   await q.fill('Double Barrel II');await f.selectOption('NUMERIC');
   const clientOnly=row('p100-support-review-double-barrel-ii');
   assert.equal(await clientOnly.count(),0,'client-only Double Barrel II must not count as a GGG patch-note profile');
   await f.selectOption('ALL_NUMBERS');
   assert.equal(await clientOnly.count(),1,'exact client-only tier remains visible under Any numbers');
   await clientOnly.getByRole('button',{name:'Details for Double Barrel II',exact:true}).press('Enter');
   assert.equal(await clientOnly.locator('details[data-gem-id]').count(),0);
   assert.equal(await client(clientOnly,'0.5.5.10').count(),1);
   const current=client(clientOnly,'1.0.0.2');
   await current.locator('summary').press('Enter');
   await current.getByText(/Supported skills load 1 additional bolt/).waitFor();

   await q.fill('Combo Finisher II');await f.selectOption('NUMERIC');
   const combo=row('p100-sup-4-combo-finisher-ii');
   assert.equal(await combo.count(),1,'Combo Finisher II now has an official partial 1.0 profile');
   await combo.getByRole('button',{name:'Details for Combo Finisher II',exact:true}).press('Enter');
   const official=combo.locator('details[data-gem-version="1.0.0"]');
   const history=client(combo,'0.5.5.10');
   assert.equal(await official.locator('summary').innerText(),'Numerical details (partial / patch-note values)');
   assert.equal(await history.evaluate(el=>el.open),false);
   await official.locator('summary').press('Enter');
   const table=official.getByRole('table',{name:'Gem stat comparison for Combo Finisher II in patch 1.0.0',exact:true});
   await table.waitFor();
   assert.equal(await table.locator('tbody tr').count(),2);
   for(const [label,prior,now] of [
    ['Supported skill damage','40% more','50% more'],['Combo required to use the skill','5 Combo','8 Combo']
   ]){
    const amounts=table.getByRole('rowheader',{name:new RegExp('^'+label)}).locator('..').getByRole('cell');
    assert.deepEqual((await amounts.allTextContents()).slice(0,2),[prior,now]);
   }
   assert.match(await official.innerText(),/does not state a Combo-loss interval for this variant/);
   assert.equal(await official.locator('.gem-number-source a').getAttribute('href'),'https://pathofexile2.com/community/post/683/comment/1831#:~:text=Combo%20Finisher%20II%3A');
   assert.equal(await history.evaluate(el=>el.open),false);
   await history.locator('summary').press('Enter');
   await history.getByText(/4 seconds without generating any/).waitFor();
   assert.match(await history.innerText(),/require 5 Combo.*40% more damage/);
   assert.match(await history.innerText(),/not 1\.0 values/);
   console.log('PASS',engine,width,'nine archived examples, pinned source, client-only exclusion and separate official Combo Finisher II');
  }finally{await p.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
