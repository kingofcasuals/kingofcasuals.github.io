'use strict';
const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const official='https://pathofexile2.com/community/post/683/comment/1831#:~:text=';
const facts={
 lightning:['p100-checked-lightning-conduit','Lightning Conduit','Recorded tag: Payoff','Added%20the%20Payoff%20tag'],
 maul:['p100-gear-weapon-giant-maul','Giant Maul','Equip level: 61','The%20following%20base%20types%20now%20have%20a%20level%20requirement%20of%2061'],
 tornado:['sg-5c4d7b110c76e093','Tornado','Recorded tags: Fire, Cold, Lightning','Now%20has%20Fire%2C%20Cold%20and%20Lightning%20tags'],
};
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
 try{for(const width of [390,1920]){
  const p=await b.newPage({viewport:{width,height:850},hasTouch:width===390,reducedMotion:'reduce'});
  p.setDefaultTimeout(12000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  async function press(button){
   if(width!==390){await button.press('Enter');return;}
   // Scroll the result into the reading area before the touch tap.
   await button.evaluate(el=>{
    if(document.activeElement instanceof HTMLInputElement)document.activeElement.blur();
    window.scrollBy({top:el.getBoundingClientRect().top-innerHeight/2,behavior:'instant'});
   });
   await button.tap();
  }
  const row=(container,id)=>p.locator(container+' .entry-row[data-eid="'+id+'"]');
  async function check(container,[id,name,label,fragment]){
   const r=row(container,id);
   await r.waitFor();
   A.equal(await r.count(),1,id);
   if(!await r.locator('.source-line a[href="'+official+fragment+'"]').isVisible())
    await press(r.getByRole('button',{name:'Details for '+name,exact:true}));
   const note=r.locator('.source-line').filter({hasText:label});
   await note.waitFor();
   A.equal(await note.count(),1,id);
   const link=note.getByRole('link',{name:'GGG’s 1.0 patch notes ↗',exact:true});
   A.equal(await link.getAttribute('href'),official+fragment);
   await link.focus();
   A.equal(await link.evaluate(a=>a===document.activeElement),true);
   return r;
  }
  await p.goto(base+'#patch=1.0.0');
  const patch='#container-p100', patchRows=p.locator(patch+' .entry-row');
  const cat=p.locator('#cat-p100'),tag=p.locator('#facet-tag-p100'),level=p.locator('#facet-level-p100');
  const patchQuery=p.locator('#search-p100');
  await cat.selectOption('Skills');
  await tag.selectOption('Payoff'); await check(patch,facts.lightning);
  A.deepEqual(await patchRows.evaluateAll(rows=>rows.map(x=>x.dataset.eid)),[facts.lightning[0]]);
  await tag.selectOption('Fire');
  await row(patch,'p100-sk-19-mountain-s-fury').waitFor();
  A.deepEqual(await patchRows.evaluateAll(rows=>rows.map(x=>x.dataset.eid)),['p100-sk-19-mountain-s-fury']);
  // Tornado is not a new patch entry and does not change the Fire tag results.
  A.equal(await row(patch,facts.tornado[0]).count(),0);
  await cat.selectOption('Weapons');
  await patchQuery.fill('Giant Maul');
  await level.selectOption('61');await check(patch,facts.maul);
  await level.selectOption('58');
  await row(patch,facts.maul[0]).waitFor({state:'detached'});
  await level.selectOption('61');
  await row(patch,facts.maul[0]).waitFor();

  await p.goto(base+'#page=search-roadmap');
  const search='#container-global', query=p.locator('#search-global');
  await query.fill('1.0.0 Tornado');
  await p.locator('#cat-global').selectOption('Skills');
  await p.locator('#source-global').selectOption('ALL_NUMBERS');
  const tornado=await check(search,facts.tornado);
  A.ok(await tornado.locator('[data-client-build="27351993"]').count());
  await query.fill('1.0.0 Tornado Shot');
  const shot=p.locator(search+' .entry-row').filter({has:p.getByRole('button',{name:'Details for Tornado Shot',exact:true})});
  await press(shot.getByRole('button',{name:'Details for Tornado Shot',exact:true}));
  A.equal(await shot.getByText('Recorded tags: Fire, Cold, Lightning',{exact:false}).count(),0);
  await p.goto(base+'#p100-gemling-quality-tornado');
  const gemling=row(patch,'p100-gemling-quality-tornado');
  await gemling.waitFor();
  A.equal(await gemling.getByText('Recorded tags: Fire, Cold, Lightning',{exact:false}).count(),0);
  A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  A.deepEqual(errors,[]);
  console.log('PASS',engine,width,'Payoff, Giant Maul 61/58, exact Search-only Tornado tags and no inherited tags');
  await p.close();
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
