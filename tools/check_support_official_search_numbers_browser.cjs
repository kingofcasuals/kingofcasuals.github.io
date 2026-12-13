const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browser=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const url=new URL('/',process.argv[2]).href;
const manifest=require('../docs/poe2/numeric-manifest.json');
const ledger=require('../docs/poe2/ledger.json');
const rows=ledger.entries.filter(e=>e.ver==='1.0.0'&&e.cat==='Support Gems'&&Object.hasOwn(manifest['1.0.0'].records,e.id));
const lookup=new Map(rows.map(e=>[e.id,e]));
const scopedOld='p010e-sup-withering-touch';
const prefix='p100-support-review-';
const representative=new Map(Object.entries({
 'blinding-potency':{q:'Blind II',expected:[['20%','40%']]},
 'rearm-i':{expected:[['Not supplied','25%'],['20%','Removed']]},
 'rearm-ii':{expected:[['Not supplied','35%'],['30%','Removed']]},
 'searing-flame-ii':{expected:[['30%','20%'],['100%','75%']]},
 'uhtred-s-rite':{expected:[['Not supplied','20%'],['Not supplied','20%'],['Not supplied','8 seconds']]},
 'volcanic-eruption':{expected:[['Not supplied','20–62%'],['20%','Removed']],level:'20'},
 'withering-touch':{expected:[['25%','Removed']]},
 'xibaqua-s-rending':{expected:[['6%','10%'],['1.5 metres','2 metres']]},
}));
const core=[...representative].map(([suffix,data])=>[prefix+suffix,data]);
const cases=process.env.SUPPORT_FULL_PROOF_FILE
 ?Object.entries(JSON.parse(readFileSync(process.env.SUPPORT_FULL_PROOF_FILE)).new_profiles)
    .map(([id,p])=>[id,{...representative.get(id.slice(prefix.length)),profile:p.profile}])
 :core;
const value=(n,u)=>n===null?'Not supplied':(Array.isArray(n)?n.join('–'):String(n))+(u==='%'?'%':u==='number'?'':' '+u);
function expectedRows(p){
 return p.stats.map(s=>[s.previous===null&&s.state==='newly_disclosed'?'Not established':value(s.previous,s.unit),
   s.current===null&&s.state==='removed'?'Removed':value(s.current,s.unit)]);
}
(async()=>{const b=await browser.launch({executablePath});try{
 assert.ok(cases.every(([id])=>lookup.has(id)),'all exact expected new current card IDs in authored patch manifest');
 for(const width of [390,1440]){
  const p=await b.newPage({viewport:{width,height:850},hasTouch:width===390,reducedMotion:'reduce'});
  p.setDefaultTimeout(12000);
  try{
   await p.route('**/*',r=>r.request().url().startsWith(url)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
   const enter=async (n,phoneTouch=false)=>{
    if(phoneTouch&&width===390)await n.tap();
    else await n.press('Enter');
   };
   await p.goto(url+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
   const page=p.locator('#page-search-roadmap.active'),scope=page.locator('#source-global'),q=page.locator('#search-global');
   await scope.waitFor();await page.locator('#cat-global').selectOption('Support Gems');await scope.selectOption('NUMERIC');
   const exact=(id)=>page.locator('.entry-row[data-eid="'+id+'"]');
   const old=exact(scopedOld);
   for(const [id,data] of cases){
    const rec=lookup.get(id);
    await q.fill('1.0.0 '+(data.q||rec.entity));
    const result=exact(id);
    await result.waitFor();
    if(id===prefix+'withering-touch')assert.equal(await old.count(),0,'an exact 1.0 query excludes the earlier Withering Touch record');
    await enter(result.locator('.toggle-label'),id===prefix+'rearm-i');
    const current=result.locator('details[data-gem-id="'+id+'"][data-gem-version="1.0.0"]');
    const sum=current.locator('summary');
    assert.equal(await sum.innerText(),'Numerical details (partial / patch-note values)');
    await enter(sum,id===prefix+'rearm-i');
    const table=current.getByRole('table',{name:'Gem stat comparison for '+rec.entity+' in patch 1.0.0',exact:true});
    await table.waitFor();
    const got=await table.locator('tbody tr').evaluateAll(es=>es.map(e=>[...e.querySelectorAll('td')].slice(0,2).map(c=>c.textContent)));
    assert.deepEqual(got,data.expected||expectedRows(data.profile),id);
    assert.equal(await current.locator('.gem-number-source a').getAttribute('href'),rec.source_url,id+' direct GGG text fragment');
    assert.ok(rec.source_url.startsWith('https://pathofexile2.com/community/post/683/comment/1831#:~:text='));
    assert.equal(await result.locator('details[data-client-build="1.0.0.2"]').count(),0,id+' not mislabeled as a tested client stat');
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,id+' no horizontal page overflow');
    if(data.level){
     const level=current.getByLabel('Published gem level');
     assert.deepEqual(await level.locator('option').evaluateAll(nodes=>nodes.map(n=>n.value)),['all',data.level]);
    }
    if(id===prefix+'uhtred-s-rite'){
     const t=await table.innerText();
     assert.match(t,/Used a Life Flask in the past 8 seconds, whether or not its effect is still active/);
     assert.match(t,/Used Mana Flask in past eight seconds/);
     assert.doesNotMatch(t,/not currently under flask effect/);
    }
    if(id===prefix+'withering-touch')assert.match(await current.innerText(),/no replacement numeric value/);
   }
   for(const [suffix,name] of [['cold-exposure','Cold Exposure'],['enduring-impact-i','Enduring Impact I'],['enduring-impact-ii','Enduring Impact II']]){
    await q.fill('1.0.0 '+name);
    const row=exact(prefix+suffix);
    await row.locator('.badge.b-REWORK').waitFor();
    assert.equal(await row.locator('.badge.b-BUFF').count(),0,'No unsupported comparative buff claim for '+name);
   }
   await q.fill('0.1.0e Withering Touch');
   assert.equal(await exact(prefix+'withering-touch').count(),0);
   await enter(old.locator('.toggle-label'));
   const historical=old.locator('details[data-gem-id="'+scopedOld+'"][data-gem-version="0.1.0e"]');
   await enter(historical.locator('summary'));
   await historical.getByRole('table',{name:'Gem stat comparison for Withering Touch in patch 0.1.0e',exact:true}).waitFor();
   const oldBounds=await historical.locator('tbody tr td').allTextContents();
   assert.ok(oldBounds.includes('25% less'),oldBounds.join(' / '));
   assert.match(await historical.innerText(),/0\.1\.0e/);
   await q.fill('1.0.0 Hexbloom');
   assert.equal(await exact(prefix+'hexbloom').count(),0,'no fake effect records from tier-only sources');
   await p.goto(url+'#patch=1.0.0',{waitUntil:'domcontentloaded'});
   const patch=p.locator('#page-p100.active');
   await patch.getByRole('combobox',{name:'Patch category',exact:true}).selectOption('Support Gems');
   await patch.locator('#checked-gems-p100').check();
   const count=patch.locator('#checked-gems-status-p100');
   assert.match(await count.innerText(),new RegExp('Current filters: '+rows.length+' matching gems'));
   console.log('PASS',engine,width,cases.length,'1.0 GGG support variants and exact values; tier/legacy kept separate; current-only Patch Analysis shows',rows.length);
  }finally{await p.close();}
 }
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
