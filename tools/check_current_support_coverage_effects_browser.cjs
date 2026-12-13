const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href,official='https://pathofexile2.com/community/post/683/comment/1831#:~:text=';
const cases=[
 ['p100-sup-1','Muster Support','Muster: No longer grants',[['7% more','Removed'],['Not established','7% more']],/only reviving Undead types now count/],
 ['p100-sup-11','Projectile Acceleration I','Projectile Acceleration I: No longer grants',[['40% more','Removed'],['Not established','40% increased']],/not an unchanged multiplier/],
 ['p100-sup-7-mysticism-i','Mysticism I','Mysticism I: Has been reworked',[['Not established','15% more']],/full Energy Shield/],
 ['p100-support-review-arcane-surge-support','Arcane Surge Support','Arcane Surge: Now grants you Arcane Surge',[['100%','40%'],['10 seconds','8 seconds']],/not a cost multiplier/],
 ['p100-support-review-mark-for-death','Mark for Death','Mark for Death: Now grants',[['10%','Removed'],['Not established','30% increased']],/not Mark for Death II/],
 ['p100-support-review-adhesive-grenades-i','Adhesive Grenades I','Adhesive Grenades I: No longer has',[['10% less','Removed']],/do not give a replacement numerical value/],
 ['p100-support-review-astral-projection','Astral Projection','Astral Projection: No longer has',[['25% less','Removed']],/do not give a replacement numerical value/],
 ['p100-sup-9-atziri-s-allure',"Atziri's Allure","Atziri's Allure: No longer has",[['20% less','Removed']],/do not give a replacement numerical value/]
];
const holds=[
 ['p100-sup-12','Electrocute'],['p100-rev1210-sand-and-death','Sand and Death'],
 ['p100-rev1211-compound-fracture','Compound Fracture'],['p100-sup-12-fan-the-flames','Fan the Flames']
];
(async()=>{const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of [390,1440]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(12000);
  try{
   await p.route('**/*',r=>r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
   const row=id=>p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
   for(const [id,name,anchor,expected,scope] of cases){
    await p.goto(base+'#'+id,{waitUntil:'domcontentloaded'});const r=row(id);
    const d=r.locator('details[data-gem-id="'+id+'"][data-gem-version="1.0.0"]');
    await r.waitFor();a.equal(await d.count(),1,id+' exact 1.0 patch-note drawer');
    const summary=d.locator('summary');
    a.equal(await summary.innerText(),'Numerical details (partial / patch-note values)');
    await summary.press('Enter');a.equal(await summary.evaluate(e=>e===document.activeElement),true);
    const t=d.getByRole('table',{name:'Gem stat comparison for '+name+' in patch 1.0.0',exact:true});
    await t.waitFor();
    const bounds=await t.locator('tbody tr').evaluateAll(es=>es.map(e=>[...e.querySelectorAll('td')].slice(0,2).map(c=>c.textContent)));
    a.deepEqual(bounds,expected,id);
    a.match(await d.innerText(),scope,id);
    a.equal(await d.locator('.gem-number-source a').getAttribute('href'),official+encodeURIComponent(anchor).replaceAll("'",'%27'));
    a.equal(await d.getByLabel('Published gem level').count(),0,id+' unreported levels not invented');
    a.equal(await d.getByLabel('Gem quality').count(),0,id+' unreported quality not invented');
    if(id==='p100-sup-11'){
     const h=r.locator('details[data-client-build="0.5.5.10"]');
     a.equal(await h.locator('summary').innerText(),'Historical client numbers (0.5.5.10)');
     await h.locator('summary').press('Enter');
     await h.getByText(/40% more Projectile Speed/).waitFor();
     a.match(await h.innerText(),/not 1\.0 values/);
    }
   }
   await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
   const g=p.locator('#page-search-roadmap.active'),q=g.locator('#search-global');
   await q.waitFor();await g.locator('#source-global').selectOption('NUMERIC');
   for(const [id,name] of cases){await q.fill(name);await g.locator('.entry-row[data-eid="'+id+'"]').waitFor();}
   for(const [id,name] of holds){await q.fill(name);a.equal(await g.locator('.entry-row[data-eid="'+id+'"]').count(),0,id+' no invented numerical profile');}
   console.log('PASS',engine,width,'eight exact GGG profiles, current vs removed modifiers, historical isolation, four holds');
  }finally{await p.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
