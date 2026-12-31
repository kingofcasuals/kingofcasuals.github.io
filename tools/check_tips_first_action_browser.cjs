'use strict';
const a=require('node:assert/strict'), name=process.env.GUIDE_BROWSER||'chromium';
const {[name]:engine}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:568},reducedMotion:'reduce'});
   try{
    await p.context().route('**/*',r=>{
     const url=r.request().url();
     if(url.startsWith(base))return r.continue();
     if(r.request().isNavigationRequest()&&url.split('#')[0]==='https://pathofexile2.com/community/post/683')return r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>Fixture only</title><main id="general-changes-and-improvements">Una reference fixture</main>'});
     return r.abort();
    });
    await p.goto(base+'#page=tips',{waitUntil:'domcontentloaded'});
    const section=p.locator('#quick-1-0-tips');
    const summary=section.locator(':scope > details').first().locator(':scope > summary');
    const returning=section.locator('#tips-returning-player'),returnSummary=returning.locator(':scope > summary');
    a.equal(await returning.getAttribute('open'),null);
    const rollout=p.locator('#page-tips [aria-labelledby="tips-upcoming-title"] a[href="#history-upcoming-11223"]');
    await summary.waitFor();
    a.equal(await p.title(),'Tips | King of Casuals | PoE 2 Companion');
    const heights=[];
    for(const size of [100,200]){
     await p.evaluate(z=>{document.documentElement.style.fontSize=z+'%'},size);
     a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
     const q=await summary.boundingBox();a.ok(q);
     heights.push(Math.round(q.y+q.height));
     if(width<400)a.ok(q.y+q.height<=568,JSON.stringify({width,size,q}));
    }
    a.ok(await section.getByRole('heading',{name:'Start here'}).evaluate(e=>!!(e.compareDocumentPosition(document.getElementById('tips-upcoming-title'))&4)));
    const supply=section.locator('#tip-supply-caches');
    a.equal(await supply.count(),1);
    a.ok(!(await supply.isVisible()));
    const act=section.getByRole('heading',{name:'Act 1: when to talk to Renly and Una'});
    await summary.press('Enter'); a.ok(await act.isVisible());
    // Existing Varric guidance remains, with the conditional current multi-chest fix.
    a.ok(await supply.getByRole('heading',{name:'Pass a supply cache? Grab it for Varric',exact:true}).isVisible());
    a.deepEqual(await supply.locator('p:not(.release-notes)').allTextContents(),[
     'In Conquerors of Wraeclast, clear the monsters guarding a campaign supply cache, grab the supplies and take them back to Varric to plan the next battle. Start with the caches you pass on your campaign route.',
     'If a Supplies objective lists several chests, collect the remaining required chests. Since 1.0.1, the first chest alone no longer completes it.'
    ]);
    a.deepEqual(await supply.locator('a').evaluateAll(es=>es.map(e=>[e.innerText,e.getAttribute('href'),e.target,e.rel])),[
     ['GGG: campaign supply caches ↗','https://pathofexile2.com/community/post/683#:~:text=small%20caches%20of%20supplies','_blank','noopener noreferrer'],
     ['GGG: 1.0.1 supplies fix ↗','https://pathofexile2.com/community/post/24252','_blank','noopener noreferrer']
    ]);
    const quest=act.locator('..');
    a.match(await quest.locator('p').first().innerText(),/After you heal the Hooded One in Clearfell, talk to Renly to start Finding the Forge\. Later, when you free the Hooded One from the Tree of Souls, summon Una right there in the Grim Tangle\. For Una, you don’t need to go back to Clearfell\.$/);
    a.deepEqual(await quest.locator('a').evaluateAll(links=>links.map(link=>[link.href,link.target])),[
     ['https://pathofexile2.com/community/post/683#quest-changes','_blank'],
     ['https://pathofexile2.com/community/post/683#general-changes-and-improvements','_blank']
    ]);
    if(width===320){
     const focused=()=>p.evaluate(()=>document.activeElement?.textContent.trim());
     const current=await p.evaluate(()=>[location.hash,history.length]);
     const [renly,una]=await quest.locator('a').all();
     for(const link of [renly,una]){
      await p.keyboard.press('Tab');
      a.ok(await link.evaluate(e=>e===document.activeElement));
      // A focused multi-line link must have a reachable line below the fixed header.
      a.ok(await link.evaluate(e=>[...e.getClientRects()].some(r=>r.y>=document.querySelector('.mobile-bar').getBoundingClientRect().bottom&&r.bottom<=innerHeight&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))));
     }
     const [child]=await Promise.all([p.context().waitForEvent('page'),p.keyboard.press('Enter')]);
     await child.waitForURL('https://pathofexile2.com/community/post/683#general-changes-and-improvements');
     await child.getByText('Una reference fixture').waitFor();
     a.deepEqual(await child.evaluate(()=>[window.opener,document.referrer]),[null,'']);
     await child.close();
     a.deepEqual(await p.evaluate(()=>[location.hash,history.length]),current);
     a.ok(await act.isVisible());
     a.equal(await focused(),'GGG: Una ↗');
     const instance=section.locator('#tip-fresh-campaign-instance').getByRole('link',{name:'Instance Manager walkthrough ↗',exact:true});
     a.equal(await instance.count(),1);
     await p.keyboard.press('Tab');
     a.deepEqual(await instance.evaluate(e=>[e===document.activeElement,e.href,e.target,e.rel]),[true,'https://allthings.how/path-of-exile-2-how-to-reset-instance/','_blank','noopener noreferrer']);
     a.ok(await instance.evaluate(e=>[...e.getClientRects()].some(r=>r.y>=document.querySelector('.mobile-bar').getBoundingClientRect().bottom&&r.bottom<=innerHeight&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))));
     a.deepEqual(await p.evaluate(()=>[location.hash,history.length]),current);
     await p.keyboard.press('Tab');
     a.equal(await focused(),'GGG: English item names ↗');
     for(const link of [instance,una,renly]){
      await p.keyboard.press('Shift+Tab');
      a.ok(await link.evaluate(e=>e===document.activeElement));
     }
     await p.keyboard.press('Shift+Tab');
     console.log('PASS '+name+' 320px, 200%: native source focus/new-tab/unchanged Tips history');
    }
    a.ok(await summary.evaluate(el=>el===document.activeElement));
    await p.keyboard.press('Space'); a.ok(!(await act.isVisible()));
    a.ok(!(await supply.isVisible()));
    await p.keyboard.press('Tab');a.ok(await returnSummary.evaluate(e=>e===document.activeElement));
    await p.keyboard.press('Enter');a.equal(await returning.getAttribute('open'),'');
    a.ok(!(await act.isVisible()));a.ok(await returning.locator('#tip-old-campaign-checklist').isVisible());
    const returningFAQ=returning.getByRole('link',{name:'GGG: returning character FAQ ↗',exact:true});
    await p.keyboard.press('Tab');a.ok(await returningFAQ.evaluate(e=>e===document.activeElement));
    a.equal(await returningFAQ.getAttribute('href'),'https://store.steampowered.com/news/app/2694490/view/698783137904199598');
    await p.keyboard.press('Shift+Tab');a.ok(await returnSummary.evaluate(e=>e===document.activeElement));
    await p.keyboard.press('Space');a.equal(await returning.getAttribute('open'),null);
    const original=p.locator('#original-launch-reference'), originalSummary=original.locator(':scope > summary');
    const calendar=original.getByRole('link',{name:'Original launch calendar event ↗',exact:true});
    a.ok(!(await calendar.isVisible()));
    await originalSummary.press('Enter');a.ok(await calendar.isVisible());
    const template=new URL(await calendar.getAttribute('href'));
    a.equal(template.origin+template.pathname,'https://calendar.google.com/calendar/render');
    a.equal(template.searchParams.get('action'),'TEMPLATE');
    a.equal(template.searchParams.get('text'),'PoE 2 full release');
    a.equal(template.searchParams.get('dates'),'20261211T190000Z/20261211T191500Z');
    await originalSummary.press('Enter');a.ok(!(await calendar.isVisible()));

    a.equal(await p.locator('#tips-upcoming-title').innerText(),'Earlier 1.0 rollout plans');
    a.equal(await rollout.locator('..').innerText(),'See GGG’s earlier rollout plans and what was later addressed in 1.0.0c.');
    const plan=p.locator('#page-tips.active #launch-plan'), planSummary=plan.locator(':scope > summary');
    a.equal(await planSummary.locator('span').first().innerText(),'My starter plan & checklist');
    a.equal(await plan.getAttribute('open'),null);
    await planSummary.press('Enter');
    a.ok(await plan.locator('#launch-plan-title').isVisible());
    a.equal(await plan.locator('#launch-plan-title').innerText(),'My starter plan');
    a.equal(await plan.locator('.check-top strong').innerText(),'First-night checklist');
    const checklist=plan.locator('#launch-checklist');
    a.deepEqual(await checklist.locator('input').evaluateAll(es=>es.map(e=>e.value)),['space','account','league','class','gear','drops']);
    a.equal(await checklist.locator('label').filter({has:p.locator('input[value="space"]')}).innerText(),'Check your disk space and make sure the game is up to date before you play.');
    a.equal(await checklist.locator('label').filter({has:p.locator('input[value="drops"]')}).innerText(),'If you want Twitch Drops, check for an active campaign and link the correct account.');
    a.doesNotMatch(await checklist.innerText(),/Dec 11|opens at launch|pre-download/i);
    a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await planSummary.press('Enter');a.equal(await plan.getAttribute('open'),null);

    // Attack vs Spell: the exact 1.0 examples remain in the existing optional glossary.
    const glossary=p.locator('#page-tips.active details:has(> .glossary)'),glossarySummary=glossary.locator(':scope > summary');
    const attackOrSpell=glossary.locator('#tip-attack-or-spell');
    const spiritExample=glossary.locator('#tip-witch-spirit-example');
    a.equal(await glossary.count(),1);a.equal(await glossary.getAttribute('open'),null);
    a.equal(await glossarySummary.locator('span').first().innerText(),'New to PoE? A few terms that will help');
    a.ok(!(await attackOrSpell.isVisible()));
    a.equal(await spiritExample.count(),1);a.ok(!(await spiritExample.isVisible()));
    await glossarySummary.press('Enter');a.equal(await glossary.getAttribute('open'),'');
    a.ok(await attackOrSpell.isVisible());
    a.equal(await attackOrSpell.innerText(),'Attack or Spell? Check the skill’s tags before spending points. In 1.0, Invoker’s Elemental Expression became an Attack with physical damage converted to elemental damage. Scale the attack and weapon, not Spell Damage. Arc is tagged Spell in the 1.0 game data, so don’t choose Attack Damage just because both look elemental.');
    a.deepEqual(await attackOrSpell.locator('a').evaluateAll(as=>as.map(x=>[x.innerText,x.getAttribute('href'),x.target,x.rel])),[
     ['Invoker’s Elemental Expression','https://poe2db.tw/us/Version_1.0.0','_blank','noopener noreferrer'],
     ['Arc','https://poe2db.tw/us/Arc','_blank','noopener noreferrer']
    ]);
    const mana=glossary.locator('#tip-mana-sustain');
    a.equal(await mana.count(),1);a.equal(await mana.evaluate(el=>el.previousElementSibling?.id),'tip-attack-or-spell');
    a.equal(await mana.innerText(),'Running out of Mana? Check what the skill costs and how you recover Mana. For leech, check that something grants Mana Leech, whether your skill hits, and what damage type the leech uses. Lifetap spends Life instead of Mana; it cannot support a Spirit-reserving skill, so check that you can afford the Life cost. Oisín’s Oath is a Lineage support that changes Mana Leech from Physical to Elemental damage for supported hitting skills; it does not grant leech by itself.');
    a.deepEqual(await mana.locator('a').evaluateAll(as=>as.map(x=>[x.innerText,x.getAttribute('href'),x.target])),[['Lifetap','#cs101-lifetap',''],['Oisín’s Oath','#cs101-ois-n-s-oath','']]);
    a.deepEqual(await glossary.locator('.glossary > p').evaluateAll(xs=>xs.map(x=>x.querySelector('strong').innerText)),['Ascendancy:','Skill / support gem:','Attack or Spell?','Running out of Mana?','Buff / nerf / rework:','Increased vs. more:','DoT:','Witch Spirit example (1.0.1):','Unique:']);
    a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    // Diagnostic only: exact synthetic native Mana links, no product ownership.
    // Event samples read DOM/entry state without geometry; geometry is sampled
    // only at the three already-established fixture milestones per link.
    const manaObservationCalls=[];
    const observeMana=async(action,id=null)=>{
     let timer,status='error';
     try{
      const out=await Promise.race([
       p.evaluate(({action,id})=>{
        if(action!=='install')return window.__kocManaTrace?.(action,id)||null;
        const channels=['cs101-lifetap','cs101-ois-n-s-oath'];
        const records=Object.fromEntries(channels.map(id=>[id,[]])),dropped=Object.fromEntries(channels.map(id=>[id,0]));
        const anchor=id=>document.querySelector('#page-tips #tip-mana-sustain a[href="#'+id+'"]');
        const anchorId=node=>node?channels.find(id=>anchor(id)===node)||null:null;
        const route=value=>{
         if(typeof value!=='string'||!value)return 'unavailable';
         try{const u=new URL(value,location.href);return u.origin===location.origin&&u.pathname===location.pathname&&u.search===location.search?
          (u.hash==='#page=tips'?'tips':channels.find(id=>u.hash==='#'+id)||'other'):'other';}catch{return 'unavailable';}
        };
        const keys=new Map();let issue=null,intent=null,sequence=0;
        const key=value=>{
         if(typeof value!=='string'||!value)return null;
         if(!keys.has(value)){if(keys.size>=24)return null;keys.set(value,keys.size+1);}
         return keys.get(value);
        };
        const entry=e=>e?[route(e.url),Number.isInteger(e.index)?e.index:null,key(e.key),typeof e.sameDocument==='boolean'?e.sameDocument:null]:null;
        const nav=window.navigation,available=Boolean(nav&&typeof nav.entries==='function');
        const row=()=>document.querySelector('#page-search-roadmap.active [data-eid="'+intent+'"]');
        const detail=()=>row()?.querySelector('[data-current-support-roster-detail="1.0.1"]');
        const focus=node=>node===document.body?'body':anchorId(node)|| (node&&row()?.querySelector('.toggle-label')===node?'support-toggle':'other');
        const snapshot=()=>{
         let entries=null;
         if(available){
          try{const current=nav.currentEntry,all=nav.entries();entries=current?[entry(current),entry(all[current.index-1]),entry(all[current.index+1])]:null;}
          catch{issue='entry-read-unavailable';}
         }
         return {route:route(location.href),focus:focus(document.activeElement),entries,
          tips:!!document.querySelector('#page-tips.active'),search:!!document.querySelector('#page-search-roadmap.active'),
          glossary:!!document.querySelector('#page-tips.active details[open]:has(> .glossary) #tip-mana-sustain'),
          row:!!row(),open:!!row()?.classList.contains('open'),detail:!!detail()};
        };
        const record=(phase,event,extra={})=>{
         if(!intent)return;
         if(records[intent].length>=40){dropped[intent]=Math.min(1000,dropped[intent]+1);return;}
         try{records[intent].push({sequence:++sequence,phase,trusted:event?.isTrusted===true,...snapshot(),extra});}
         catch{issue='event-read-unavailable';}
        };
        const geometry=()=>{
         const el=anchor(intent),d=detail(),r=row(),active=document.activeElement;
         const sticky=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
         const boxes=node=>node?[...node.getClientRects()].slice(0,8).map(b=>({
          x:b.x,y:b.y,w:b.width,h:b.height,docTop:b.top+scrollY,
          hit:!!(b.width&&b.height&&b.top>=sticky-.5&&b.bottom<=innerHeight+.5&&b.left>=0&&b.right<=innerWidth&&node.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)))
         })):[];
         return {scrollY,sticky,width:innerWidth,height:innerHeight,anchor:boxes(el),detail:boxes(d),toggle:boxes(r?.querySelector('.toggle-label')),active:active===el||active===r?.querySelector('.toggle-label')};
        };
        const guard=new AbortController(),options={capture:true,passive:true,signal:guard.signal};
        window.addEventListener('keydown',event=>{
         const id=anchorId(event.target);
         if(event.key==='Enter'&&id){intent=id;record('keydown',event,{exactAnchor:document.activeElement===anchor(id),prevented:event.defaultPrevented});}
        },options);
        window.addEventListener('click',event=>{
         if(!intent)return;
         record('click',event,{exactAnchor:event.target===anchor(intent),detail:Number.isInteger(event.detail)?event.detail:null,prevented:event.defaultPrevented});
        },options);
        if(available){
         nav.addEventListener('navigate',event=>{
          const type=['push','replace','reload','traverse'].includes(event.navigationType)?event.navigationType:'unavailable';
          record('navigate',event,{type,sameDocument:typeof event.destination?.sameDocument==='boolean'?event.destination.sameDocument:null,
           hashChange:typeof event.hashChange==='boolean'?event.hashChange:null,exactSource:!!event.sourceElement&&event.sourceElement===anchor(intent),
           source:event.sourceElement==null?'none':anchorId(event.sourceElement)||'other',target:route(event.destination?.url),
           prevented:event.defaultPrevented,destinationKey:key(event.destination?.key),destinationIndex:Number.isInteger(event.destination?.index)?event.destination.index:null});
         },options);
         nav.addEventListener('currententrychange',event=>record('currententrychange',event,{
          type:['push','replace','reload','traverse'].includes(event.navigationType)?event.navigationType:'unavailable',from:entry(event.from)}),options);
        }
        for(const type of ['popstate','hashchange']){
         const extra=event=>type==='hashchange'?{oldRoute:route(event.oldURL),newRoute:route(event.newURL)}:{};
         window.addEventListener(type,event=>record(type+'-capture',event,extra(event)),options);
         window.addEventListener(type,event=>record(type+'-bubble',event,extra(event)),{...options,capture:false});
        }
        for(const type of ['focusin','focusout'])window.addEventListener(type,event=>record(type,event,{target:focus(event.target)}),options);
        window.__kocManaTrace=(phase,id)=>{
         if(phase==='finish'){
          guard.abort();delete window.__kocManaTrace;return {available,issue,records,dropped};
         }
         if(!channels.includes(id)||!['before-enter','detail-ready','tips-returned'].includes(phase))return null;
         if(phase==='before-enter')intent=id;
         if(intent!==id){issue='intent-mismatch';return null;}
         try{record(phase,null,geometry());}catch{issue='geometry-unavailable';}
         if(phase==='tips-returned')intent=null;
         return true;
        };
        return true;
       },{action,id}).then(value=>({status:value==null?'unavailable':'completed',value}),()=>({status:'error',value:null})),
       new Promise(resolve=>{timer=setTimeout(()=>resolve({status:'timeout',value:null}),1000);})
      ]);
      status=out.status;
      return out.value;
     }catch{return null;}finally{
      clearTimeout(timer);
      // A timed-out evaluate is not canceled by the race and may still finish.
      // Keep host-call provenance separate from the page's eventual trace.
      if(manaObservationCalls.length<8)manaObservationCalls.push({action,id,status});
     }
    };
    await observeMana('install');
    try{
    for(const [id,entity,slug,detailPattern] of [
     ['cs101-lifetap','Lifetap','lifetap',/Spend Life instead of Mana.*Spirit-reserving/s],
     ['cs101-ois-n-s-oath',"Oisín's Oath",'ois_n_s_oath',/Mana Leech on Elemental rather than Physical damage/]
    ]){
     const link=mana.locator('a[href="#'+id+'"]');
     await link.scrollIntoViewIfNeeded();await link.focus();
     await p.waitForFunction(id=>{
      const el=document.querySelector('#page-tips.active #tip-mana-sustain a[href="#'+id+'"]');
      if(!el||el!==document.activeElement)return false;
      const top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
      return [...el.getClientRects()].some(r=>r.width&&r.height&&r.top>=top-.5&&r.bottom<=innerHeight+.5&&r.left>=0&&r.right<=innerWidth&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
     },id);
     await observeMana('before-enter',id);
     // Keep the actual source node through the same-document hash navigation.
     // The Tips-active locator cannot resolve while Search owns the page.
     const originLink=await link.elementHandle();a.ok(originLink);
     await originLink.evaluate((el,id)=>{
      el.addEventListener('click',event=>{
       const entry=window.navigation?.currentEntry;
       const top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
       const fragments=[...el.getClientRects()],fragment=fragments.findIndex(r=>r.width>0&&r.height>0&&r.top>=top-.5&&r.bottom<=(visualViewport?.height||innerHeight)+.5&&r.left>=0&&r.right<=innerWidth&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)));
       el.kocManaOrigin=entry?.key&&entry.url===location.href&&Number.isInteger(entry.index)&&fragment>=0?
        {trusted:event.isTrusted,exact:event.target===el&&document.activeElement===el&&el.getAttribute('href')==='#'+id,
         key:entry.key,index:entry.index,from:entry.url,to:el.href,y:scrollY,fragment,docTop:fragments[fragment].top+scrollY}:null;
      },{capture:true,once:true});
     },id);
     await link.press('Enter');
     await p.waitForFunction(id=>location.hash==='#'+id&&!!document.querySelector('#page-search-roadmap.active [data-eid="'+id+'"] [data-current-support-roster-detail="1.0.1"]'),id);
     const row=p.locator('#page-search-roadmap.active [data-eid="'+id+'"]'),detail=row.locator('[data-current-support-roster-detail="1.0.1"]');
     a.equal(await row.count(),1);await detail.scrollIntoViewIfNeeded();
     await p.waitForFunction(({id,pattern})=>{
      const el=document.querySelector('#page-search-roadmap.active [data-eid="'+id+'"] [data-current-support-roster-detail="1.0.1"]');
      return !!el&&new RegExp(pattern,'s').test(el.innerText);
     },{id,pattern:detailPattern.source});
     a.match(await detail.innerText(),detailPattern);
     a.equal(await p.locator('#search-global').inputValue(),entity+' 1.0.1');
     a.equal(await p.locator('#cat-global').inputValue(),'Support Gems');
     a.equal(await detail.locator('a[href="https://vaal.tools/gems/'+slug+'/"]').count(),1);
     await observeMana('detail-ready',id);
     const origin=await originLink.evaluate(el=>el.kocManaOrigin);
     a.ok(origin?.trusted&&origin.exact&&origin.key&&Number.isInteger(origin.index),'Exact native visible source entry at Enter');
     const destination=await p.evaluate(({origin,id})=>{
      const nav=window.navigation,entry=nav?.currentEntry,previous=entry&&nav.entries()[entry.index-1];
      const row=document.querySelector('#page-search-roadmap.active #container-global [data-eid="'+id+'"]'),button=row?.querySelector('.toggle-label');
      return entry?.url===origin.to&&entry.key!==origin.key&&entry.index===origin.index+1&&
       previous?.key===origin.key&&previous.index===origin.index&&previous.url===origin.from&&
       row?.classList.contains('open')&&button?.getAttribute('aria-expanded')==='true'&&document.activeElement===button?entry.key:null;
     },{origin,id});
     a.ok(destination,'Exact adjacent native support entry and focused open row');
     await p.goBack();
     await p.waitForFunction(({id,origin,destination})=>{
      if(location.hash!=='#page=tips'||!document.querySelector('#page-tips.active details[open]:has(> .glossary) #tip-mana-sustain'))return false;
      const nav=window.navigation,entry=nav?.currentEntry,next=entry&&nav.entries()[entry.index+1];
      const el=document.querySelector('#page-tips.active details[open]:has(> .glossary) #tip-mana-sustain a[href="#'+id+'"]');
      if(!el||document.activeElement!==el||entry?.key!==origin.key||entry.index!==origin.index||entry.url!==origin.from||
       next?.key!==destination||next.index!==origin.index+1||next.url!==origin.to||Math.abs(scrollY-origin.y)>8)return false;
      const r=el.getClientRects()[origin.fragment],top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
      return !!r&&r.width>0&&r.height>0&&r.top>=top-.5&&r.bottom<=(visualViewport?.height||innerHeight)+.5&&r.left>=0&&r.right<=innerWidth&&
       Math.abs(r.top+scrollY-origin.docTop)<=8&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
     },{id,origin,destination});
     a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
     await observeMana('tips-returned',id);
    }
    }finally{
     const trace=await observeMana('finish');
     const timingUsable=manaObservationCalls.length===8&&manaObservationCalls.every(call=>call.status==='completed');
     console.log('MANA-NATIVE-OBSERVATION',JSON.stringify({engine:name,width,timingUsable,calls:manaObservationCalls,trace}));
    }
    // Only the new worked example: reveal the actual text after the existing Mana return checks.
    await spiritExample.scrollIntoViewIfNeeded();
    await p.waitForFunction(text=>{const el=document.querySelector("#page-tips.active details[open]:has(> .glossary) #tip-witch-spirit-example");return !!el&&el.getBoundingClientRect().height>0&&el.innerText===text;},"Witch Spirit example (1.0.1): Suppose you have 100 Spirit available in your active weapon set, with no reservation modifiers or other active reservations. Once both skills are unlocked and at gem level 3, one Skeletal Sniper (tier 1) and one Skeletal Arsonist (tier 3) reserve 50 Spirit each: 100/100, with no room for another. Short on Spirit? Free up another reservation or reduce active summons. Recheck Skills after changing gear, gems, supports or weapon sets. Spirit reference ↗");
    a.ok(await spiritExample.isVisible());a.equal(await spiritExample.innerText(),"Witch Spirit example (1.0.1): Suppose you have 100 Spirit available in your active weapon set, with no reservation modifiers or other active reservations. Once both skills are unlocked and at gem level 3, one Skeletal Sniper (tier 1) and one Skeletal Arsonist (tier 3) reserve 50 Spirit each: 100/100, with no room for another. Short on Spirit? Free up another reservation or reduce active summons. Recheck Skills after changing gear, gems, supports or weapon sets. Spirit reference ↗");
    a.equal(await spiritExample.evaluate(el=>[...el.previousElementSibling.querySelectorAll('strong')].at(-1)?.innerText),'Spirit:');
    a.deepEqual(await spiritExample.locator('a').evaluateAll(as=>as.map(x=>[x.innerText,x.getAttribute('href'),x.target,x.rel])),[
     ['Skeletal Sniper','https://pathofmuffins.com/gems/skeletal-sniper','_blank','noopener noreferrer'],
     ['Skeletal Arsonist','https://pathofmuffins.com/gems/skeletal-arsonist','_blank','noopener noreferrer'],
     ['Spirit reference ↗','https://pathofmuffins.com/mechanics/spirit','_blank','noopener noreferrer']
    ]);
    a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await glossarySummary.press('Enter');a.equal(await glossary.getAttribute('open'),null);a.ok(!(await attackOrSpell.isVisible()));
    a.ok(!(await spiritExample.isVisible()));

    await rollout.press('Enter');await p.waitForFunction(()=>document.activeElement?.id==='history-upcoming-11223');
    await p.goBack();await p.waitForFunction(()=>document.activeElement?.matches('#page-tips [aria-labelledby="tips-upcoming-title"] a[href="#history-upcoming-11223"]'));

    // First weapon currency choices: exact current item destinations, not patch-history lookalikes.
    const crafting=p.locator('#page-tips.active #tip-first-weapon-crafting');
    await crafting.waitFor();
    a.equal(await crafting.getByRole('heading',{name:'A better weapon without wasting an orb',exact:true}).count(),1);
    a.equal(await crafting.evaluate(e=>e.previousElementSibling?.querySelector('h3')?.innerText),'Stay alive');
    const steps=crafting.locator(':scope > ol > li'),risks=crafting.locator(':scope > ul > li');
    a.equal(await steps.count(),4);a.equal(await risks.count(),3);
    a.deepEqual(await steps.locator(':scope > strong').allInnerTexts(),['White (Normal):','Blue (Magic), want another roll?','Blue (Magic), like the rolls?','Yellow (Rare), want another roll?']);
    a.deepEqual(await risks.locator(':scope > strong').allInnerTexts(),['White or blue, willing to replace the rolls?','Yellow, willing to lose a modifier?','Want different numbers?']);
    a.match((await steps.allInnerTexts()).join(' '),/white \(Normal\) weapon.*blue \(Magic\) with one modifier.*adds one random modifier if there’s room.*yellow \(Rare\) and keeps them, adding one more.*adds one random modifier to a Rare item if there’s room\./s);
    a.match((await risks.allInnerTexts()).join(' '),/four random modifiers, replacing the existing rolls.*replaces one random Rare modifier, so you could lose a good roll.*rerolls the numbers on existing modifiers, which can make them worse\./s);
    a.deepEqual(await crafting.locator(':scope > p').allInnerTexts(),["Before spending an orb, compare the weapons you own. Trade league? Open the in-game Market and search for a ready-made upgrade. Check the league, exact item, requirements and total price before confirming. Solo Self-Found (no player trade)? Check a town vendor for a weapon you can equip and afford with gold. Save your orbs for a base worth improving.",'Think before you reroll: You could lose a good roll.']);
    a.deepEqual(await crafting.evaluate(n=>[...n.children].map(x=>x.tagName)),['H3','P','OL','P','UL']);
    a.deepEqual(await crafting.locator('a').evaluateAll(anchors=>anchors.map(e=>[e.innerText,e.getAttribute('href'),e.target])),[["Orb of Transmutation","#item=currency%3Aorb-of-transmutation%3Aregular",""],["Orb of Augmentation","#item=currency%3Aorb-of-augmentation%3Aregular",""],["Regal Orb","#item=currency%3Aregal-orb%3Aregular",""],["Exalted Orb","#item=currency%3Aexalted-orb%3Aregular",""],["Orb of Alchemy","#item=currency%3Aorb-of-alchemy%3Aregular",""],["Chaos Orb","#item=currency%3Achaos-orb%3Aregular",""],["Divine Orb","#item=currency%3Adivine-orb%3Aregular",""]]);
    a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    const transmute=crafting.getByRole('link',{name:'Orb of Transmutation',exact:true});
    const craftingOrigin=await p.evaluate(()=>location.hash);
    const craftingOriginReceipt=()=>p.evaluate(()=>history.state?.rolloutOrigin);
    const craftingLinkVisible=id=>{
      const el=document.getElementById(id);
      if(!el||el!==document.activeElement||!el.closest('#page-tips.active #tip-first-weapon-crafting'))return false;
      const top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
      return [...el.getClientRects()].some(r=>r.width&&r.height&&r.top>=top-.5&&r.bottom<=innerHeight+.5&&r.left>=0&&r.right<=innerWidth&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
    };
    const focusCraftingLink=async link=>{
     const id=await link.getAttribute('id');
     await p.waitForFunction(craftingLinkVisible,id);
    };
    await transmute.press('Enter');
    const currency=p.getByRole('region',{name:'Orb of Transmutation item details',exact:true}).locator('[data-current-basic-currency101]');
    await currency.waitFor();
    a.equal(await p.evaluate(()=>location.hash),'#item=currency%3Aorb-of-transmutation%3Aregular');
    a.equal(await currency.getByRole('heading',{name:'What it does · 1.0.1',exact:true}).count(),1);
    a.equal(await currency.locator('p').first().innerText(),'Turn a Normal (white) item into a Magic (blue) item with one modifier. Use it to start crafting a plain item.');
    a.equal(await currency.locator('p').nth(1).innerText(),'Maximum stack size: 40.');
    await p.goBack();await crafting.waitFor();
    a.equal(await p.evaluate(()=>location.hash),craftingOrigin);
    a.ok(await transmute.isVisible());
    await focusCraftingLink(transmute);
    const pair=await craftingOriginReceipt();a.equal(pair?.page,'tips');a.equal(pair?.from,craftingOrigin);a.equal(pair?.openerId,'tip-crafting-orb-of-transmutation');
    await p.goForward();await currency.waitFor();a.deepEqual(await p.evaluate(()=>history.state?.rolloutArrival),{document:pair.document,key:pair.key,to:pair.to});
    a.equal(await p.evaluate(()=>location.hash),'#item=currency%3Aorb-of-transmutation%3Aregular');
    await p.goBack();await crafting.waitFor();
    a.equal(await p.evaluate(()=>location.hash),craftingOrigin);
    await focusCraftingLink(transmute);
    for(const [choice,name,slug,effect] of [
     [steps.nth(2),'Regal Orb','regal-orb',/keep|retain/i],
     [risks.nth(0),'Orb of Alchemy','orb-of-alchemy',/replac/i]
    ]){
     const exact=choice.getByRole('link',{name,exact:true});
     await exact.press('Enter');
     const selected=p.getByRole('region',{name:name+' item details',exact:true}).locator('[data-current-basic-currency101]');
     await selected.waitFor();a.equal(await p.evaluate(()=>location.hash),'#item=currency%3A'+slug+'%3Aregular');
     a.match(await selected.locator('p').first().innerText(),effect);
     a.equal(await selected.locator('p').nth(1).innerText(),'Maximum stack size: 20.');
     await p.goBack();await crafting.waitFor();a.equal(await p.evaluate(()=>location.hash),craftingOrigin);
     await focusCraftingLink(exact);
    }
    const chaos=crafting.getByRole('link',{name:'Chaos Orb',exact:true});
    const chaosDetail=p.getByRole('region',{name:'Chaos Orb item details',exact:true}).locator('[data-current-basic-currency101]');
    await chaos.press('Enter');await chaosDetail.waitFor();
    a.equal(await p.evaluate(()=>location.hash),'#item=currency%3Achaos-orb%3Aregular');
    a.equal(await chaosDetail.locator('p').nth(1).innerText(),'Maximum stack size: 20.');
    await p.goBack();await crafting.waitFor();
    a.equal(await p.evaluate(()=>location.hash),craftingOrigin);
    await focusCraftingLink(chaos);
    // Finish the preceding keyboard Back's owned two-frame restoration
    // before deliberate programmatic scrolling for the first native pointer.
    const chaosBackReceipt=await craftingOriginReceipt();
    a.equal(chaosBackReceipt?.page,'tips');a.equal(chaosBackReceipt?.from,craftingOrigin);
    a.equal(chaosBackReceipt?.to,'#item=currency%3Achaos-orb%3Aregular');
    a.equal(chaosBackReceipt?.openerId,'tip-crafting-chaos-orb');
    a.ok(Number.isInteger(chaosBackReceipt?.key)&&Number.isFinite(chaosBackReceipt?.y));
    a.equal(chaosBackReceipt?.pointerCrafting,undefined);
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    a.equal(await p.evaluate(()=>location.hash),craftingOrigin);
    a.ok(await p.evaluate(craftingLinkVisible,'tip-crafting-chaos-orb'),'exact crafting keyboard Back focus/hit after deferred restoration');
    a.deepEqual(await craftingOriginReceipt(),chaosBackReceipt);
    // The exact crafting card now owns a distinct native pointer receipt.
    for(const [link,slug,detail] of [
     [chaos,'chaos-orb',chaosDetail],
     [steps.nth(2).getByRole('link',{name:'Regal Orb',exact:true}),'regal-orb',p.getByRole('region',{name:'Regal Orb item details',exact:true}).locator('[data-current-basic-currency101]')],
     [risks.nth(0).getByRole('link',{name:'Orb of Alchemy',exact:true}),'orb-of-alchemy',p.getByRole('region',{name:'Orb of Alchemy item details',exact:true}).locator('[data-current-basic-currency101]')]
    ]){
     const id=await link.getAttribute('id'),hash='#item=currency%3A'+slug+'%3Aregular';
     const scrollAttempt=await link.evaluate(el=>{
      const before=scrollY;el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});return {before,after:scrollY};
     });
     const sampled=await link.evaluate(el=>{
      const edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
      const fragments=[...el.getClientRects()];
      const r=fragments.find(r=>r.width&&r.height&&r.top>=edge-.5&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
      if(!r){
       // No pointer has been sent. Snapshot the failed pre-click predicate in
       // this same evaluation; retain the assertion and do not scroll or wait again.
       const active=document.activeElement,v=window.visualViewport,root=document.scrollingElement;
       const node=n=>n&&{tag:n.tagName,id:n.id||null,anchor:n.closest?.('a[href]')?.id||null,href:n.closest?.('a[href]')?.hash||null};
       const marker=m=>m&&{key:m.key,from:m.from,to:m.to,page:m.page,openerId:m.openerId,pointerCrafting:m.pointerCrafting,y:m.y};
       const rect=q=>[q.left,q.top,q.right,q.bottom,q.width,q.height];
       return {originMissing:true,diagnostic:{
        hash:location.hash,view:document.querySelector('.page-view.active')?.id,connected:el.isConnected,active:node(active),
        expected:node(el),activeTips:!!el.closest('#page-tips.active'),y:scrollY,edge,
        viewport:[innerWidth,innerHeight,v?.offsetTop,v?.height,v?.pageTop],scroll:[root?.scrollTop,root?.scrollHeight,root?.clientHeight],
        font:[getComputedStyle(document.documentElement).fontSize,getComputedStyle(el).fontSize],entry:navigation.currentEntry?.key,index:navigation.currentEntry?.index,
        origin:marker(history.state?.rolloutOrigin),arrival:marker(history.state?.rolloutArrival),
        sticky:[...document.querySelectorAll('.top-chrome,.mobile-bar')].slice(0,8).map(n=>({id:n.id||null,classes:String(n.className),position:getComputedStyle(n).position,height:n.offsetHeight,rect:rect(n.getBoundingClientRect())})),
        fragmentCount:fragments.length,fragments:fragments.slice(0,16).map(q=>{
         const hit=document.elementFromPoint(q.x+q.width/2,q.y+q.height/2);
         return {rect:rect(q),size:!!(q.width&&q.height),top:q.top>=edge-.5,bottom:q.bottom<=innerHeight,left:q.left>=0,right:q.right<=innerWidth,
          hit:el.contains(hit),hitNode:node(hit)};
        })
       }};
      }
      if(r){
       // Test-only bounded observation. Capture the actual pointer target and
       // route/receipt instead of inferring why the unchanged detail wait failed.
       const point={x:r.x+r.width/2,y:r.y+r.height/2};
       const stop=new AbortController(),events=[];
       const node=n=>n&&{tag:n.tagName,id:n.id||null,anchor:n.closest?.('a[href]')?.id||null,href:n.closest?.('a[href]')?.hash||null};
       const rects=n=>[...(n?.getClientRects()||[])].slice(0,8).map(q=>[q.left,q.top,q.right,q.bottom]);
       const marker=m=>m&&{key:m.key,from:m.from,to:m.to,page:m.page,openerId:m.openerId,pointerCrafting:m.pointerCrafting,y:m.y};
       const state=()=>({hash:location.hash,y:scrollY,active:node(document.activeElement),
        view:document.querySelector('.page-view.active')?.id,entry:navigation.currentEntry?.key,index:navigation.currentEntry?.index,
        origin:marker(history.state?.rolloutOrigin),arrival:marker(history.state?.rolloutArrival)});
       const geometry=()=>({expectedConnected:el.isConnected,expectedRects:rects(el),hit:node(document.elementFromPoint(point.x,point.y)),
        edge:Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom)),
        viewport:[innerWidth,innerHeight,window.visualViewport?.offsetTop,window.visualViewport?.height]});
       const capture=(phase,e)=>{
        const row={phase,type:e.type,t:performance.now(),trusted:e.isTrusted,prevented:e.defaultPrevented,
         target:node(e.target),detail:e.detail,xy:Number.isFinite(e.clientX)?[e.clientX,e.clientY]:null,...state()};
        if(e.type.startsWith('pointer')||e.type==='click')row.geometry=geometry();
        if(events.length===64)events.splice(24,1); // Retain the early pointer events and latest state.
        events.push(row);
       };
       for(const type of ['pointerdown','pointerup','click','scroll','focusin','popstate','hashchange'])
        window.addEventListener(type,e=>capture('capture',e),{capture:true,passive:true,signal:stop.signal});
       window.addEventListener('click',e=>capture('bubble',e),{passive:true,signal:stop.signal});
       window.__kocCraftingPointerWaitDiagnostic={stop:()=>stop.abort(),snapshot:()=>{
        const panels=[...document.querySelectorAll('[role="region"][aria-label$=" item details"]')].slice(0,8).map(n=>({
         label:n.getAttribute('aria-label'),visible:!!n.getClientRects().length,current:n.querySelectorAll('[data-current-basic-currency101]').length,
         loading:n.textContent.includes('Loading item details…'),retry:n.textContent.includes('Item details couldn’t load.')}));
        return {state:state(),geometry:geometry(),events:events.slice(),panels};
       }};
      }
      return r&&{x:r.x+r.width/2,y:r.y+r.height/2,top:r.top,scroll:scrollY,index:navigation.currentEntry.index,key:navigation.currentEntry.key};
     });
     const source=sampled?.originMissing?undefined:sampled;
     if(sampled?.originMissing)console.error('TIPS_CRAFTING_POINTER_ORIGIN',JSON.stringify({width,id,hash,scrollAttempt,snapshot:sampled.diagnostic}));
     a.ok(source,id);
     // Observe only fixture-local catalogue module/index and the three exact
     // selected currency envelopes; no requests are initiated by the trace.
     const network=[],pageErrors=[];
     const noteNetwork=(phase,url,extra)=>{
      const u=new URL(url);
      if(u.origin!==new URL(base).origin||!(/^\/assets\/item-catalogue\.[a-f0-9]{64}\.js$/.test(u.pathname)||
         /^\/data\/item-catalogue\/(?:index(?:\.[a-f0-9]{64})?|currency--(?:chaos-orb|regal-orb|orb-of-alchemy)--regular\.[a-f0-9]{64})\.json$/.test(u.pathname)))return;
      if(network.length===32)network.shift();
      network.push({phase,path:u.pathname,...extra});
     };
     const requested=r=>noteNetwork('request',r.url(),{});
     const responded=r=>noteNetwork('response',r.url(),{status:r.status()});
     const failed=r=>noteNetwork('requestfailed',r.url(),{error:r.failure()?.errorText?.slice(0,160)});
     const pageError=e=>{if(pageErrors.length===8)pageErrors.shift();pageErrors.push(String(e.message).slice(0,160));};
     p.on('request',requested);p.on('response',responded);p.on('requestfailed',failed);p.on('pageerror',pageError);
     try{
      await p.mouse.click(source.x,source.y);
      await detail.waitFor();
     }catch(error){
      // The original action and wait have already failed. A diagnostic-only
      // snapshot has its own bounded deadline and cannot change the verdict.
      const snapshot=await Promise.race([
       p.evaluate(()=>{const d=window.__kocCraftingPointerWaitDiagnostic;
        if(!d)return {hash:location.hash,y:scrollY,focus:document.activeElement?.id||document.activeElement?.tagName};
        const s=d.snapshot();d.stop();delete window.__kocCraftingPointerWaitDiagnostic;return s;
       }).catch(e=>({unavailable:String(e.message).slice(0,160)})),
       new Promise(resolve=>setTimeout(()=>resolve({unavailable:'snapshot timed out'}),1000))
      ]);
      console.error('TIPS_CRAFTING_POINTER_WAIT',JSON.stringify({width,id,hash,source,network,pageErrors,snapshot}));
      throw error;
     }finally{
      p.off('request',requested);p.off('response',responded);p.off('requestfailed',failed);p.off('pageerror',pageError);
     }
     a.equal(await p.evaluate(()=>location.hash),hash);
     a.equal(await detail.locator('p').nth(1).innerText(),'Maximum stack size: 20.');
     const arrival=await p.evaluate(()=>{
      window.__kocCraftingPointerWaitDiagnostic?.stop();delete window.__kocCraftingPointerWaitDiagnostic;
      return {marker:history.state?.rolloutArrival,index:navigation.currentEntry.index,previous:navigation.entries()[navigation.currentEntry.index-1]?.key};
     });
     a.equal(arrival.marker?.pointerCrafting,true);a.equal(arrival.marker?.to,hash);a.equal(arrival.index,source.index+1);a.equal(arrival.previous,source.key);
     for(let visit=0;visit<2;visit++){
      await p.goBack();await crafting.waitFor();a.equal(await p.evaluate(()=>location.hash),craftingOrigin);
      await focusCraftingLink(link);
      const pointerBackAtOrigin=({id,source})=>{
       const el=document.getElementById(id),m=history.state?.rolloutOrigin;
       return navigation.currentEntry.key===source.key&&m?.pointerCrafting===true&&m.openerId===id&&Math.abs(scrollY-source.scroll)<=8&&
        [...el.getClientRects()].some(r=>Math.abs(r.top-source.top)<=8);
      };
      await p.waitForFunction(pointerBackAtOrigin,{id,source});
      // The immediate witness can precede restoreRolloutOrigin's two-frame
      // correction. Complete that same owned restoration before a new
      // programmatic scroll; do not cancel it or weaken either exact witness.
      await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      a.equal(await p.evaluate(()=>location.hash),craftingOrigin);
      a.ok(await p.evaluate(craftingLinkVisible,id),'exact crafting pointer Back focus/hit after deferred restoration');
      a.ok(await p.evaluate(pointerBackAtOrigin,{id,source}),'exact crafting pointer Back receipt/position after deferred restoration');
      if(!visit){await p.goForward();await detail.waitFor();a.deepEqual(await p.evaluate(()=>history.state?.rolloutArrival),arrival.marker);}
     }
    }
    a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    const reshape=p.locator('#page-tips.active #gem-reshaping-details'),reshapeSummary=reshape.locator(':scope > summary');
    a.match(await reshapeSummary.innerText(),/Added support sockets reset to two\./);
    await reshapeSummary.press('Enter');
    const warning=reshape.getByRole('link',{name:'GGG: 1.0.0c socket warning ↗',exact:true});
    const oldInstruction=reshape.getByRole('link',{name:'Read the official 1.0 patch note ↗',exact:true});
    a.ok(await warning.evaluate(e=>!!(e.compareDocumentPosition(e.closest('details').querySelector('a[href*="/community/post/683"]'))&4)),'socket warning precedes gold instruction');
    a.ok(await oldInstruction.isVisible());
    const socketNote=reshape.locator('#tip-gem-sockets');
    a.match(await socketNote.innerText(),/sets a Skill Gem to three.*to four.*to five.*totals, not extra sockets.*straight from two to five with Perfect/s);
    a.deepEqual(await socketNote.locator('a').evaluateAll(es=>es.map(e=>[e.innerText,e.getAttribute('href')])), [["Lesser Jeweller's Orb","#item=currency%3Alesser-jeweller-s-orb%3Aregular"],["Greater Jeweller's Orb","#item=currency%3Agreater-jeweller-s-orb%3Aregular"],["Perfect Jeweller's Orb","#item=currency%3Aperfect-jeweller-s-orb%3Aregular"],["GGG’s socket rule (0.2.0) ↗","https://www.pathofexile.com/forum/view-thread/3740562#:~:text=Jeweller%27s%20Orbs%20now%20set"]]);
    const gemLink=socketNote.getByRole('link',{name:"Perfect Jeweller's Orb",exact:true}),gemHash='#item=currency%3Aperfect-jeweller-s-orb%3Aregular';
    const gemOrigin=await p.evaluate(()=>location.hash);
    await gemLink.press('Enter');
    const gemPane=p.getByRole('region',{name:"Perfect Jeweller's Orb item details",exact:true}).locator('[data-current-basic-currency101]');
    await gemPane.waitFor();
    a.equal(await p.evaluate(()=>location.hash),gemHash);
    a.equal(await gemPane.locator('p').first().innerText(),'Set a Skill Gem to 5 support sockets total. Use it only on a gem with fewer than 5 support sockets. Right-click the orb, then left-click the Skill Gem.');
    await p.goBack();await socketNote.waitFor();
    a.equal(await p.evaluate(()=>location.hash),gemOrigin);
    a.equal(await reshape.getAttribute('open'),'');
    const gemBackVisible=()=>{
     const el=document.querySelector('#page-tips.active #gem-reshaping-details[open] #tip-crafting-perfect-jeweller-s-orb');
     if(!el||document.activeElement!==el)return false;
     const top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
     return [...el.getClientRects()].some(r=>r.width&&r.height&&r.top>=top-.5&&r.bottom<=innerHeight+.5&&r.left>=0&&r.right<=innerWidth&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
    };
    await p.waitForFunction(gemBackVisible);
    // Preserve the original exact Back witness and require it again after
    // the existing two-frame guarded restoration has had a chance to finish.
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    a.ok(await p.evaluate(gemBackVisible),'exact Perfect Jeweller Back focus/hit after deferred restoration');
    a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    // The exact Back restoration above is already proven. A reader can
    // continue naturally to the next source link, relinquishing the former
    // link's guarded deferred restoration before a separate card-layout check.
    const socketRule=socketNote.getByRole('link',{name:'GGG’s socket rule (0.2.0) ↗',exact:true});
    const beforeNextLink=await p.evaluate(()=>[location.hash,history.length]);
    await p.keyboard.press('Tab');
    a.ok(await socketRule.evaluate(e=>e===document.activeElement),'native next source-link focus after returning from Perfect Jeweller');
    a.deepEqual(await p.evaluate(()=>[location.hash,history.length]),beforeNextLink);
    a.equal(await reshape.getAttribute('open'),'');
    // Current source-checked sockets/quality links stay inside their own optional Gear disclosure.
    const qualitySummary=section.locator(':scope > details > summary').filter({hasText:'Gear and passive tree checks'});
    const qualityGroup=qualitySummary.locator('xpath=..'),qualityNote=qualityGroup.locator('#tip-sockets-quality-currency');
    a.equal(await qualityGroup.getAttribute('open'),null);
    await qualitySummary.press('Enter');await qualityNote.waitFor();
    a.deepEqual(await qualityNote.locator('a').evaluateAll(es=>es.map(e=>[e.innerText,e.getAttribute('href'),e.target,e.rel])),[["Artificer’s Orb","#item=currency%3Aartificer-s-orb%3Aregular","",""],["Gemcutter’s Prism","#item=currency%3Agemcutter-s-prism%3Aregular","",""],["Blacksmith’s Whetstone","#item=currency%3Ablacksmith-s-whetstone%3Aregular","",""],["1.0.1 currency data ↗","https://vaal.tools/crafting/?tab=soulcores","_blank","noopener noreferrer"]]);
    const qualityLink=qualityNote.getByRole('link',{name:'Artificer’s Orb',exact:true}),qualityHash='#item=currency%3Aartificer-s-orb%3Aregular';
    const qualityOrigin=await p.evaluate(()=>location.hash);
    await qualityLink.press('Enter');
    const qualityPane=p.getByRole('region',{name:"Artificer's Orb item details",exact:true}).locator('[data-current-basic-currency101]');
    await qualityPane.waitFor();
    a.equal(await p.evaluate(()=>location.hash),qualityHash);
    a.equal(await qualityPane.locator('p').first().innerText(),'Add an Augment Socket to a martial weapon, wand, staff or armour.');
    const qualityBackVisible=()=>{
     const el=document.querySelector('#page-tips.active #quick-1-0-tips > details[open] #tip-sockets-quality-currency #tip-crafting-artificer-s-orb');
     if(!el||document.activeElement!==el)return false;
     const top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
     return [...el.getClientRects()].some(r=>r.width&&r.height&&r.top>=top-.5&&r.bottom<=innerHeight+.5&&r.left>=0&&r.right<=innerWidth&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
    };
    await p.goBack();await qualityNote.waitFor();
    a.equal(await p.evaluate(()=>location.hash),qualityOrigin);
    a.equal(await qualityGroup.getAttribute('open'),'');
    await p.waitForFunction(qualityBackVisible);
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    a.ok(await p.evaluate(qualityBackVisible),'Artificer exact Back focus/hit after deferred restoration');
    const qualityPair=await craftingOriginReceipt();a.equal(qualityPair?.openerId,'tip-crafting-artificer-s-orb');a.equal(qualityPair?.page,'tips');a.equal(qualityPair?.from,qualityOrigin);
    // Move actual keyboard focus to the next link, then close only this disclosure.
    await p.keyboard.press('Tab');a.ok(await qualityNote.getByRole('link',{name:'Gemcutter’s Prism',exact:true}).evaluate(e=>e===document.activeElement));
    await qualitySummary.press('Space');a.equal(await qualityGroup.getAttribute('open'),null);
    // First Ascendancy: the readable quest sequence is a normal visible card, not a disclosure.
    const firstAsc=p.locator('#page-tips.active .starter-grid > #tip-first-ascendancy');
    await firstAsc.waitFor();
    a.equal(await firstAsc.getByRole('heading',{name:'Unlock your first Ascendancy',exact:true}).count(),1);
    a.equal(await firstAsc.locator('p').first().innerText(),'In Act 2, defeat Balbala, the Traitor in Traitor’s Passage and pick up Balbala’s Barya for Ascent to Power. Open the Halani Gates, return to the Ardura Caravan and speak to Zarka. Use the Desert Map to travel to the Trial of the Sekhemas.');
    a.equal(await firstAsc.locator('p').nth(1).innerText(),'Talk to Balbala, place the Barya in the Relic Altar and start the trial. Keep your Honour bar from running out or the trial ends. Defeat Rattlecage on the first floor, then use the Altar of Ascendancy to choose your subclass and get your first two Ascendancy points.');
    a.deepEqual(await firstAsc.locator('a').evaluateAll(es=>es.map(e=>[e.innerText,e.getAttribute('href'),e.target,e.rel])),[
     ['Quest steps ↗','https://poe2db.tw/us/Ascent_to_Power','_blank','noopener noreferrer'],
     ['1.0.1 walkthrough ↗','https://allthings.how/path-of-exile-2-trial-of-the-sekhemas/','_blank','noopener noreferrer'],
     ['Ascendancy guide ↗','https://mobalytics.gg/poe-2/guides/how-to-ascend','_blank','noopener noreferrer']
    ]);
    for(const size of [100,200]){
     await p.evaluate(z=>{document.documentElement.style.fontSize=z+'%'},size);
     const geometry=await firstAsc.evaluate(async el=>{
      await document.fonts.ready;
      const heading=el.querySelector('h3'),trace=[];
      // Observe, rather than retry, any scroll/geometry displacement. This
      // trace is reported by the existing assertion only if its oracle fails.
      const note=phase=>{
       const r=heading.getBoundingClientRect(),active=document.activeElement,v=window.visualViewport;
       trace.push({phase,t:performance.now(),y:scrollY,scrollTop:document.scrollingElement?.scrollTop,
        heading:[r.top,r.bottom],docHeading:scrollY+r.top,focus:active?.id||active?.getAttribute('href')||active?.tagName,
        viewport:v?[v.offsetTop,v.height]:null});
      };
      const event=e=>note(e.type+':'+e.isTrusted);
      for(const type of ['scroll','focusin','resize'])window.addEventListener(type,event,{capture:true,passive:true});
      try{
       const motion=getComputedStyle(document.documentElement).scrollBehavior,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
       note('before');heading.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});note('immediate');
       await new Promise(resolve=>requestAnimationFrame(()=>{note('raf1');requestAnimationFrame(()=>{note('raf2');resolve();});}));
       const box=el.getBoundingClientRect(),r=heading.getBoundingClientRect();
       const top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
       const overlaps=[...el.parentElement.children].filter(n=>n!==el).some(n=>{const s=n.getBoundingClientRect();return Math.min(box.right,s.right)-Math.max(box.left,s.left)>.5&&Math.min(box.bottom,s.bottom)-Math.max(box.top,s.top)>.5;});
       return {scrollWidth:document.documentElement.scrollWidth,viewport:innerWidth,box:[box.left,box.right],heading:[r.top,r.bottom],top,height:innerHeight,overlaps,hit:heading.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),diagnostic:{motion,reduced,trace}};
      }finally{for(const type of ['scroll','focusin','resize'])window.removeEventListener(type,event,true);}
     });
     a.ok(geometry.scrollWidth<=width+1&&geometry.box[0]>=-.5&&geometry.box[1]<=width+.5&&geometry.heading[0]>=geometry.top-.5&&geometry.heading[1]<=geometry.height+.5&&!geometry.overlaps&&geometry.hit,JSON.stringify({width,size,geometry}));
    }
    // Exact authored Home Returning link: native arrival/Back/Forward and independent cold route.
    await p.goto(base);const returningHome=p.locator('#page-overview.active #home-returning-player');
    await returningHome.waitFor();
    a.equal(await returningHome.innerText(),'Returning to PoE2? →');
    a.equal(await returningHome.getAttribute('href'),'#returning-player-tips');
    const returnTripOrigin=await p.evaluate(()=>[location.hash,history.length]);
    const focusReturningHit=id=>p.waitForFunction(id=>{
     const el=document.querySelector(id);if(!el||document.activeElement!==el)return false;
     const r=el.getBoundingClientRect(),top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
     return r.height>=44&&r.width>=44&&r.top>=top-.5&&r.bottom<=innerHeight+.5&&r.left>=0&&r.right<=innerWidth+.5&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))&&document.documentElement.scrollWidth<=innerWidth+1;
    },id);
    if(width===390)await returningHome.click();else await returningHome.press('Enter');
    const exactReturningAnswer=async()=>{
     await focusReturningHit('#page-tips.active #tips-returning-summary');
     a.equal(await p.evaluate(()=>location.hash),'#returning-player-tips');
     a.equal(await returning.getAttribute('open'),'');
     a.equal(await section.locator('#tips-first-session').getAttribute('open'),null);
     a.ok(await returning.locator('#tip-old-campaign-checklist').isVisible());
     a.ok(await returning.locator('#tip-ascendancy-reselection').isVisible());
     a.ok(!(await act.isVisible()));
    };
    await exactReturningAnswer();a.equal(await p.evaluate(()=>history.length),returnTripOrigin[1]+1);
    await p.goBack();await focusReturningHit('#page-overview.active #home-returning-player');
    a.equal(await p.evaluate(()=>location.hash),returnTripOrigin[0]);
    await p.goForward();await exactReturningAnswer();
    await p.goBack();await focusReturningHit('#page-overview.active #home-returning-player');
    a.deepEqual(await p.evaluate(()=>[location.hash,history.length]),[returnTripOrigin[0],returnTripOrigin[1]+1]);
    await p.goto('about:blank');await p.goto(base+'#returning-player-tips',{waitUntil:'domcontentloaded'});
    await exactReturningAnswer();a.ok(await p.evaluate(()=>history.state?.rolloutArrival==null&&history.state?.rolloutOrigin==null));
    // The original Home tagline now opens the existing short-session advice.
    await p.goto(base);
    const sessionHome=p.locator('#page-overview.active #home-short-session');
    await sessionHome.waitFor();
    a.equal(await sessionHome.innerText(),'For that hour after the kids go to bed. Plan tonight →');
    a.equal(await sessionHome.getAttribute('href'),'#short-session-tip');
    const sessionChoices=[['30','30 min','30 minutes: pick up your loot, unlock a waypoint or return to town, and check your weapon and flasks.'],['60','1 hour','One hour: try one new skill or support, finish a quest, and upgrade something that is actually holding you back.'],['120','2 hours',"Two hours: push the campaign or explore a league encounter; don't feel obligated to keep pace with streamers."]];
    a.deepEqual(await p.locator('#page-overview.active .home-entry-tagline a').evaluateAll(nodes=>nodes.map(n=>[n.id,n.getAttribute('href'),n.textContent])),[
     ['home-short-session','#short-session-tip','For that hour after the kids go to bed. Plan tonight →'],
     ...sessionChoices.map(([n,label])=>['home-short-session-'+n,'#short-session-tip-'+n,label])]);
    const sessionOrigin=await p.evaluate(()=>[location.hash,history.length]);
    const homeSessionArt=async()=>{
     await p.waitForFunction(()=>{
      const s=document.querySelector('#guide-backdrop[data-view="overview"]'),im=s?.querySelector('img[src]');
      return s&&!s.hidden&&im?.getAttribute('src')==='assets/backdrops/ggg-oriath-harbour.3a381f022e373fe5b9588f7d63b010d4a4211a73050fa535ab56370bf1b1e44a.webp'&&im.complete&&im.naturalWidth===1920&&im.naturalHeight===1080;
     });
     return p.evaluate(()=>{
      const stage=document.querySelector('#guide-backdrop'),im=stage.querySelector('img[src]'),r=stage.getBoundingClientRect(),i=im.getBoundingClientRect(),css=getComputedStyle(im);
      return {stage:[r.x,r.y,r.width,r.height],image:[i.x,i.y,i.width,i.height],fit:css.objectFit,position:css.objectPosition,stagePosition:getComputedStyle(stage).position,overflow:document.documentElement.scrollWidth>innerWidth+1};
     });
    };
    const homeBeforeArt=await homeSessionArt();
    a.equal(homeBeforeArt.fit,'cover');a.equal(homeBeforeArt.position,'57% 50%');a.equal(homeBeforeArt.overflow,false);
    a.equal(homeBeforeArt.stagePosition,width<741?'absolute':'fixed');
    a.ok(homeBeforeArt.stage.every((v,i)=>Math.abs(v-homeBeforeArt.image[i])<=1.5),JSON.stringify(homeBeforeArt));
    if(width===390)await sessionHome.click();else await sessionHome.press('Enter');
    const sessionSummary='#page-tips.active #launch-plan[open] #tips-short-session[open] > summary';
    const exactSessionAnswer=async()=>{
     await focusReturningHit(sessionSummary);
     a.equal(await p.evaluate(()=>location.hash),'#short-session-tip');
     a.equal(await p.locator(sessionSummary+' > span').first().innerText(),'Got 30 minutes? Got two hours?');
     a.equal(await section.locator('#tips-first-session').getAttribute('open'),null);
     a.equal(await returning.getAttribute('open'),null);
     const advice=p.locator('#page-tips.active #tips-short-session[open] > .roll-body > p');
     a.deepEqual((await advice.allTextContents()).slice(0,4),[
      '30 minutes: pick up your loot, unlock a waypoint or return to town, and check your weapon and flasks.',
      'Checkpoints are local. Portals, cleared areas and active Waystone maps can expire.',
      'One hour: try one new skill or support, finish a quest, and upgrade something that is actually holding you back.',
      "Two hours: push the campaign or explore a league encounter; don't feel obligated to keep pace with streamers."
     ]);
     a.deepEqual(await advice.evaluateAll(nodes=>nodes.slice(0,4).map(n=>n.id)),
      ['short-session-choice-30','short-session-stop-note','short-session-choice-60','short-session-choice-120']);
     for(let i=0;i<4;i++)a.ok(await advice.nth(i).isVisible());
     const stopNote=advice.nth(1);
     a.equal(await stopNote.getAttribute('tabindex'),null);
     a.equal(await stopNote.locator('a,button,input,select,textarea,[tabindex],[contenteditable]').count(),0);
    };
    const exactSessionReturn=async()=>{
     await sessionHome.waitFor();
     // Inline text links can wrap at 320px. Require actual hit/visibility of
     // every fragment under the sticky bar, rather than empty bounding-box gaps.
     await p.waitForFunction(()=>{
      const el=document.querySelector('#page-overview.active #home-short-session');
      if(!el||document.activeElement!==el)return false;
      const top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
      const boxes=[...el.getClientRects()].filter(r=>r.width&&r.height);
      return boxes.length>0&&boxes.every(r=>r.top>=top-.5&&r.bottom<=innerHeight+.5&&r.left>=0&&r.right<=innerWidth+.5&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))&&document.documentElement.scrollWidth<=innerWidth+1;
     });
     a.deepEqual(await p.evaluate(()=>[location.hash,history.length]),[sessionOrigin[0],sessionOrigin[1]+1]);
     const art=await homeSessionArt();
     a.equal(art.fit,'cover');a.equal(art.position,'57% 50%');a.equal(art.overflow,false);
     a.equal(art.stagePosition,homeBeforeArt.stagePosition);
     a.ok(art.stage.every((v,i)=>Math.abs(v-art.image[i])<=1.5),JSON.stringify(art));
     if(width>=741)a.ok(art.stage.every((v,i)=>Math.abs(v-homeBeforeArt.stage[i])<=1.5),JSON.stringify({before:homeBeforeArt,after:art}));
    };
    await exactSessionAnswer();a.equal(await p.evaluate(()=>history.length),sessionOrigin[1]+1);
    await p.goBack();await exactSessionReturn();await p.goForward();await exactSessionAnswer();await p.goBack();await exactSessionReturn();
    await p.goto('about:blank');await p.goto(base+'#short-session-tip',{waitUntil:'domcontentloaded'});
    await exactSessionAnswer();a.ok(await p.evaluate(()=>history.state?.rolloutArrival==null&&history.state?.rolloutOrigin==null));
    // Keep each finite choice on the same native Home return contract.
    const choiceFocusHit=selector=>p.waitForFunction(selector=>{
     const el=document.querySelector(selector);if(!el||document.activeElement!==el)return false;
     const edge=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
     const rs=[...el.getClientRects()].filter(r=>r.width&&r.height);
     return rs.length>0&&rs.every(r=>r.top>=edge-.5&&r.bottom<=innerHeight+.5&&r.left>=0&&r.right<=innerWidth+.5&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))&&document.documentElement.scrollWidth<=innerWidth+1;
    },selector);
    for(const [n,label,advice] of sessionChoices){
     await p.goto(base);
     const source='#page-overview.active #home-short-session-'+n;
     const target='#page-tips.active #launch-plan[open] #tips-short-session[open] #short-session-choice-'+n;
     const to='#short-session-tip-'+n,link=p.locator(source);
     const checkChoice=async()=>{
      await choiceFocusHit(target);a.equal(await p.evaluate(()=>location.hash),to);
      a.equal(await p.locator(target).innerText(),advice);
      if(n==='30'){
       const note=p.locator('#page-tips.active #tips-short-session[open] #short-session-stop-note');
       a.equal(await note.innerText(),'Checkpoints are local. Portals, cleared areas and active Waystone maps can expire.');
       a.ok(await note.isVisible());
       a.equal(await note.evaluate(el=>el.previousElementSibling?.id),'short-session-choice-30');
      }
      a.equal(await section.locator('#tips-first-session').getAttribute('open'),null);
      a.equal(await returning.getAttribute('open'),null);
     };
     await link.waitFor();a.equal(await link.innerText(),label);await homeSessionArt();
     await sessionHome.press('Tab');
     if(n!=='30')await p.keyboard.press('Tab');
     if(n==='120')await p.keyboard.press('Tab');
     await choiceFocusHit(source);
     const before=await p.evaluate(()=>[location.hash,history.length]);
     if(width===390){
      const hit=await link.evaluate(async el=>{
       const sample=()=>{const r=el.getClientRects()[0],x=r.x+r.width/2,y=r.y+r.height/2;return {x,y,ok:el===document.activeElement&&el.contains(document.elementFromPoint(x,y))};};
       const a=sample();await new Promise(requestAnimationFrame);const b=sample();await new Promise(requestAnimationFrame);const c=sample();
       return {x:c.x,y:c.y,settled:a.ok&&b.ok&&c.ok&&a.x===b.x&&b.x===c.x&&a.y===b.y&&b.y===c.y};
      });a.ok(hit.settled,'native choice origin hit and stable for three frames');await p.mouse.click(hit.x,hit.y);
     }
     else await p.keyboard.press('Enter');
     await checkChoice();a.equal(await p.evaluate(()=>history.length),before[1]+1);
     await p.goBack();await choiceFocusHit(source);a.deepEqual(await p.evaluate(()=>[location.hash,history.length]),[before[0],before[1]+1]);
     const art=await homeSessionArt();a.equal(art.fit,'cover');a.equal(art.position,'57% 50%');a.equal(art.overflow,false);
     a.equal(art.stagePosition,homeBeforeArt.stagePosition);
     a.ok(art.stage.every((v,i)=>Math.abs(v-art.image[i])<=1.5),JSON.stringify(art));
     if(width>=741)a.ok(art.stage.every((v,i)=>Math.abs(v-homeBeforeArt.stage[i])<=1.5),JSON.stringify({before:homeBeforeArt,after:art}));
     await p.goForward();await checkChoice();await p.goBack();await choiceFocusHit(source);
     await p.goto('about:blank');await p.goto(base+to,{waitUntil:'domcontentloaded'});
     await checkChoice();a.ok(await p.evaluate(()=>history.state?.rolloutArrival==null&&history.state?.rolloutOrigin==null));
    }
    // Direct cold item navigation must not fabricate a prior Tips owner.
    await p.goto('about:blank');
    await p.goto(base+'#item=currency%3Achaos-orb%3Aregular',{waitUntil:'domcontentloaded'});
    await chaosDetail.waitFor();
    a.equal(await p.evaluate(()=>location.hash),'#item=currency%3Achaos-orb%3Aregular');
    a.ok(await p.evaluate(()=>history.state?.rolloutArrival==null&&history.state?.rolloutOrigin==null));
    console.log('PASS',name,width,heights,'tips-first, no horizontal overflow, exact rollout and Back');
   }finally{await p.close();}
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
