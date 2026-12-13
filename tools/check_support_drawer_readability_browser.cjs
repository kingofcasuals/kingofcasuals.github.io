'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browser=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;
const current='1.0.0.2', historical='0.5.5.10';
const brutality='p100-sup-3', armour='p100-sup-rem-armour-break-iii', rapid='p100-sup-rem-rapid-attacks-iii';
const explosion='p100-sup-2', burstNova='p100-checked-nova-projectiles-ii-burst-nova';
const held='p100-sup-new-shattering-parry';

function bounds(el){
 const rect=el.getBoundingClientRect(), x=rect.left+rect.width/2, y=rect.top+rect.height/2;
 const visibleAt=(hitY)=>el.contains(document.elementFromPoint(x,hitY));
 const rail=el.closest('.entry-detail');
 return {
  x,y,top:rect.top,height:rect.height,
  width:rect.width,hit:visibleAt(y),edges:visibleAt(rect.top+2)&&visibleAt(rect.bottom-2),
  focused:document.activeElement===el,
  pageScroll:scrollY,railScroll:rail?.scrollTop??0,
  railFixed:rail&&getComputedStyle(rail).position==='fixed'
 };
}

(async()=>{
 const b=await browser.launch({executablePath});
 try{
  for(const [width,height] of [[320,720],[390,850],[430,900],[1920,1080]]){
   const phone=width<900;
   const context=await b.newContext({
    viewport:{width,height},hasTouch:phone,isMobile:phone,reducedMotion:'reduce'
   });
   const p=await context.newPage();
   const requests=[], errors=[];
   p.on('request',req=>{if(req.url().includes('/data/client-numerics/'))requests.push(req.url());});
   p.on('pageerror',err=>errors.push(err.message));
   await p.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
   p.setDefaultTimeout(12000);
   const row=id=>p.locator('.page-view.active .entry-row[data-eid="'+id+'"]');
   const drawer=(card,build)=>card.locator('details.client-numeric[data-client-build="'+build+'"]');
   const summaries=card=>card.locator('.entry-detail-inner > .client-observation > summary');
   const summary=d=>d.locator(':scope > summary');
   let phase='initial';
   const active=async id=>{
    await p.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
    const card=row(id);
    await card.locator('.toggle-label[aria-expanded="true"]').waitFor();
    return card;
   };
   const prepare=async target=>{
    await target.waitFor();
    await target.evaluate(el=>el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));
    const box=await target.evaluate(bounds);
    assert.ok(box.hit,JSON.stringify(box));
    return box;
   };
   const activate=async target=>{
    await target.waitFor();
    const point=await target.evaluate(async el=>{
     let last, stable=0;
     for(let frame=0;frame<40;frame++){
      await new Promise(resolve=>requestAnimationFrame(resolve));
      const rect=el.getBoundingClientRect(), x=rect.left+rect.width/2, y=rect.top+rect.height/2;
      const hit=el.contains(document.elementFromPoint(x,y));
      stable=hit&&last?.hit&&Math.abs(last.x-x)+Math.abs(last.y-y)<.5?stable+1:0;
      last={x,y,hit};
      if(stable>=2)return last;
     }
     return {...last,unstable:true};
    });
    assert.ok(point.hit&&!point.unstable,JSON.stringify(point));
    if(phone)await p.touchscreen.tap(point.x,point.y);
    else await p.mouse.click(point.x,point.y);
   };
   const loaded=d=>d.locator('[data-client-content] li').first().waitFor();
   const isOpen=d=>d.evaluate(el=>el.open);
   const near=(actual,expected,tolerance,label)=>{
    assert.ok(Math.abs(actual-expected)<=tolerance,label+' expected '+expected+', got '+actual);
   };
   try{
    phase='lazy order, exact values and native disclosure';
    let card=await active(brutality);
    const now=drawer(card,current), old=drawer(card,historical);
    const labels=await summaries(card).allTextContents();
    assert.deepEqual(labels,['Client numbers (1.0.0.2)','Historical client numbers (0.5.5.10)']);
    assert.deepEqual(await Promise.all([isOpen(now),isOpen(old)]),[false,false]);
    const first=await prepare(summary(now)), second=await summary(old).evaluate(bounds);
    assert.ok(first.top<second.top,'visual order follows DOM order');
    assert.ok(first.height>=44&&second.height>=44&&first.edges&&second.edges,JSON.stringify([first,second]));
    assert.deepEqual(requests,[]);
    await activate(summary(now));
    await loaded(now);
    assert.match(await now.innerText(),/25% of Damage as extra Physical Damage.*50% less Elemental Damage/s);
    assert.match(await now.getByRole('link',{name:'English gem descriptions'}).getAttribute('href'),/\/1\.0\.0\.2\//);
    assert.equal(await isOpen(old),false);
    assert.equal(requests.length,1);
    assert.ok(requests[0].includes('/1.0.0.2-'));
    await prepare(summary(old));
    await summary(old).press('Enter');
    await loaded(old);
    assert.equal(await summary(old).evaluate(el=>document.activeElement===el),true);
    assert.match(await old.innerText(),/not 1\.0 values.*25% more Physical damage; they deal no Chaos or Elemental damage/s);
    assert.match(await old.getByRole('link',{name:'Numerical data'}).getAttribute('href'),/1905f2adc28e07848cb925605c24e2c8bbf82197\/data\/skills\.json$/);
    assert.equal(requests.length,2);
    assert.ok(requests[1].includes('/0.5.5.10-'));
    await summary(old).press('Enter');
    assert.equal(await isOpen(old),false);
    await summary(old).press('Enter');
    await loaded(old);
    assert.equal(requests.length,2,'reopening an exact drawer reuses its data');

    phase='new dual-version Armour Explosion and current-only Burst Nova';
    card=await active(explosion);
    assert.deepEqual(await summaries(card).allTextContents(),['Client numbers (1.0.0.2)','Historical client numbers (0.5.5.10)']);
    const explosionNow=drawer(card,current), explosionOld=drawer(card,historical);
    assert.deepEqual(await Promise.all([isOpen(explosionNow),isOpen(explosionOld)]),[false,false]);
    await summary(explosionNow).press('Enter');
    await loaded(explosionNow);
    const currentExplosion=await explosionNow.innerText();
    assert.match(currentExplosion,/Fiery Explosion converts 100% of its Physical Damage to Fire/);
    assert.doesNotMatch(currentExplosion,/1\.[46][ -]metre|\b(?:30|145)%/);
    assert.match(await explosionNow.getByRole('link',{name:'English triggered skill description',exact:true}).getAttribute('href'),/\/1\.0\.0\.2\/.+\/2C\/statdescriptions\.bundle\.bin$/i);
    assert.equal(await isOpen(explosionOld),false);
    await summary(explosionOld).press('Enter');
    await loaded(explosionOld);
    assert.match(await explosionOld.innerText(),/1\.4-metre base radius.*30% of Default Attack Damage/s);
    card=await active(burstNova);
    assert.deepEqual(await summaries(card).allTextContents(),['Client numbers (1.0.0.2)']);
    await summary(drawer(card,current)).press('Enter');
    await loaded(drawer(card,current));
    assert.match(await drawer(card,current).innerText(),/6 additional projectiles in a circle and deal 50% less damage/);
    assert.match(await card.locator('.entry-detail').innerText(),/cooldown 8s → 4s/);

    phase='older inline order, historical-only and held controls';
    card=await active(rapid);
    assert.deepEqual(await summaries(card).allTextContents(),[
     'Observed in client build 1.0.0.2','Observed in historical client build 0.5.5.10'
    ]);
    await summaries(card).first().press('Enter');
    assert.match(await card.innerText(),/Frantic Rapid Attacks.*availability and legacy copies unverified/s);
    card=await active(armour);
    assert.deepEqual(await summaries(card).allTextContents(),['Historical client numbers (0.5.5.10)']);
    await summary(drawer(card,historical)).press('Enter');
    await loaded(drawer(card,historical));
    assert.match(await drawer(card,historical).innerText(),/equal to 20% of Physical Damage dealt.*20% chance to grant an Endurance Charge/s);
    card=await active(held);
    assert.equal(await summaries(card).count(),0);
    assert.equal(await card.locator('.gem-number-drawer').count(),0);
    assert.match(await card.locator('.entry-detail').innerText(),/individual properties are not supplied/);

    const search=p.locator('#page-search-roadmap.active');
    const query=search.locator('#search-global'), category=search.locator('#cat-global'), source=search.locator('#source-global');
    // The longer Electromagnetism details exercise scroll inside the desktop rail.
    const term=phone?'Armour Explosion':'Electromagnetism';
    const searchId=phone?explosion:'p100-sup-sys1-electromagnetism';
    const targetRow=search.locator('[data-eid="'+searchId+'"]');
    const toggle=targetRow.locator('.toggle-label');
    const newDrawer=drawer(targetRow,current), oldDrawer=drawer(targetRow,historical);

    async function backTo(target,expectNew,expectOld){
     await prepare(target);
     // Keep the originating disclosure focused while the real menu/sidebar
     // action navigates away. WebKit pointer navigation can leave focus there.
     await target.focus();
     const art=targetRow.locator('[data-entry-art]');
     const unavailable=targetRow.locator('[data-entry-art-fallback]');
     if(await art.count())await unavailable.waitFor();
     const snapshot=await target.evaluate(bounds);
     assert.ok(snapshot.focused&&snapshot.hit,JSON.stringify(snapshot));
     if(phone)await activate(p.locator('#mobile-pages-toggle'));
     await activate(p.locator('#sidebar [data-page="archive"]'));
     await p.locator('#page-archive.active').waitFor();
     await p.goBack({waitUntil:'commit'});
     await search.waitFor();
     assert.equal(await query.inputValue(),term);
     assert.equal(await category.inputValue(),'Support Gems');
     assert.equal(await source.inputValue(),'ALL_NUMBERS');
     assert.equal(await toggle.getAttribute('aria-expanded'),'true');
     assert.equal(await isOpen(newDrawer),expectNew);
     assert.equal(await isOpen(oldDrawer),expectOld);
     if(await art.count())assert.equal(await unavailable.isVisible(),true,'Back preserves the known unavailable artwork fallback');
     if(expectNew)await loaded(newDrawer);
     if(expectOld)await loaded(oldDrawer);
     if(!phone){
      await p.waitForFunction(prev=>Math.abs(scrollY-prev)<=3,snapshot.pageScroll);
     }
     await p.evaluate(async()=>{
      for(let frame=0;frame<4;frame++)await new Promise(resolve=>requestAnimationFrame(resolve));
     });
     const after=await target.evaluate(bounds);
     assert.ok(after.focused&&after.hit,JSON.stringify({snapshot,after}));
     near(after.top,snapshot.top,8,'visible reading position after Back');
     if(!phone&&snapshot.railFixed)near(after.railScroll,snapshot.railScroll,3,'desktop rail scroll after Back');
     return snapshot;
    }

    phase='Search Back from ordinary Details';
    await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
    await query.fill(term);
    await category.selectOption('Support Gems');
    await source.selectOption('ALL_NUMBERS');
    const historyBefore=await p.evaluate(()=>history.length);
    await prepare(toggle);
    await activate(toggle);
    assert.equal(await p.evaluate(()=>history.length),historyBefore+1,'opening selected Search details adds exactly one entry');
    await backTo(toggle,false,false);

    phase='Search Back from 1.0.0.2 summary';
    const newDrawerLength=await p.evaluate(()=>history.length);
    await prepare(summary(newDrawer));
    await summary(newDrawer).press('Enter');
    await loaded(newDrawer);
    assert.equal(await p.evaluate(()=>history.length),newDrawerLength,'nested Support numbers add no history entry');
    const nowBack=await backTo(summary(newDrawer),true,false);

    phase='Search Back from historical summary with current drawer open';
    const oldDrawerLength=await p.evaluate(()=>history.length);
    await prepare(summary(oldDrawer));
    await summary(oldDrawer).press('Enter');
    await loaded(oldDrawer);
    assert.equal(await p.evaluate(()=>history.length),oldDrawerLength,'nested Support numbers add no history entry');
    const oldBack=await backTo(summary(oldDrawer),true,true);
    if(!phone){
     assert.ok(nowBack.railFixed&&oldBack.railFixed,'desktop fixture uses the fixed details rail');
     assert.ok(oldBack.railScroll>0,'desktop fixture exercises nonzero rail scroll');
    }
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    assert.deepEqual(errors,[]);
    console.log('PASS',engine,width+'×'+height,'support drawer order, lazy loads, independent disclosures and Search Back focus/scroll',oldBack.railScroll);
   }catch(err){
    throw new Error(engine+' '+width+'×'+height+' '+phase,{cause:err});
   }finally{await context.close();}
  }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
