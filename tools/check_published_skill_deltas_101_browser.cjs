const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const driver=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const notes=[
 ['Galvanic Rounds','p100-sk-3',/approximately 62%/],
 ['Fire Trap','p100-sk-new-fire-trap',/158–398% → 160–449%/],
 ['Multitrap','p100-sup-new-multitrap',/lose one stored cooldown use/],
 ['Living Bomb','p100-checked-living-bomb',/30% more Ignite Magnitude/],
 ['Herald of Plague','sg-5a45db264b0e9df0',/3–5 enemies/],
 ['Refraction I','sg-f1256ae143e16c45',/placed Supported Banner/]
];
(async()=>{const b=await driver.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,...(engine==='chromium'&&process.env.GUIDE_NATIVE_SHM==='1'?{ignoreDefaultArgs:['--disable-dev-shm-usage']}:{})});
try{for(const width of [320,1920]){
 const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(10000);
 try{
  await p.route('**/*',r=>r.request().url().startsWith(base)&&r.request().resourceType()!=='image'?r.continue():r.abort());
  const search=p.locator('#search-global');
  async function rowFor(name,id){await p.goto(base+'#page=search-roadmap');await search.fill(name);return p.locator('#page-search-roadmap.active [data-eid="'+id+'"]');}
  // The compact main note is an inline span. An offscreen/skipped inline can
  // report no painted text or a zero client rect in WebKit even after a row scroll.
  // Reveal the actual keyboard-accessible link and sample its visible note together.
  async function paintedNote(row,name,id,position){
   const note=row.locator('.entry-'+position+' [data-published-skill-patch="1.0.1"]');
   const link=note.getByRole('link');
   await note.waitFor({state:'attached'});
   await row.scrollIntoViewIfNeeded();
   await link.scrollIntoViewIfNeeded();
   await link.focus();
   const state=({name,id,position})=>{
    const query=document.querySelector('#page-search-roadmap.active #search-global')?.value;
    const rows=[...document.querySelectorAll('#page-search-roadmap.active #container-global [data-eid]')].filter(r=>r.dataset.eid===id);
    const notes=rows[0]?.querySelectorAll('.entry-'+position+' [data-published-skill-patch="1.0.1"]')||[];
    const note=notes[0],link=note?.querySelector('a'),text=note?.innerText||'';
    const rects=link?[...link.getClientRects()].map(r=>({height:r.height,width:r.width,top:r.top,bottom:r.bottom})):[],height=visualViewport?.height||innerHeight;
    return {query,rowCount:rows.length,noteCount:notes.length,text,rects,height,focused:link===document.activeElement,
      actualId:link?.id,ok:query===name&&rows.length===1&&notes.length===1&&link?.id==='skill-101-'+position+'-'+id&&link===document.activeElement&&
       rects.some(r=>r.width>0&&r.height>0&&r.bottom>0&&r.top<height)&&!!text.trim()};
   };
   const args={name,id,position};
   // Sampling the link after focus reveals its containing auto-visibility row.
   // Poll only for the actual rendered state, not the expected answer text.
   try{
    const witness=await p.waitForFunction(({args})=>{
     const query=document.querySelector('#page-search-roadmap.active #search-global')?.value;
     const rows=[...document.querySelectorAll('#page-search-roadmap.active #container-global [data-eid]')].filter(r=>r.dataset.eid===args.id);
     const notes=rows[0]?.querySelectorAll('.entry-'+args.position+' [data-published-skill-patch="1.0.1"]')||[];
     const note=notes[0],link=note?.querySelector('a'),text=note?.innerText||'';
     const rects=link?[...link.getClientRects()]:[],height=visualViewport?.height||innerHeight;
     return query===args.name&&rows.length===1&&notes.length===1&&link?.id==='skill-101-'+args.position+'-'+args.id&&
       link===document.activeElement&&rects.some(r=>r.width>0&&r.height>0&&r.bottom>0&&r.top<height)&&text.trim()?text:false;
    },{args});
    a.equal(await note.count(),1,name);
    return {note,text:await witness.jsonValue()};
   }catch(error){
    console.error('Exact skill note paint failure',name,id,position,JSON.stringify(await p.evaluate(state,args)));
    throw error;
   }
  }
  for(const [name,id,effect] of notes){
   const row=await rowFor(name,id),{note,text}=await paintedNote(row,name,id,'main');
   a.match(text,/1[.]0[.]1 changes in Details/,name);a.doesNotMatch(text,effect,name+' closed card stays compact');
   const title=await row.locator('.e-ent').innerText();
   const link=note.getByRole('link');
   a.equal(await link.getAttribute('href'),'#history-patch-101-24252');
   a.equal(await link.getAttribute('aria-label'),'Read 1.0.1 History for '+name+' (main card)',title);
   a.equal(await link.getAttribute('id'),'skill-101-main-'+id);
   a.equal(await row.locator('.entry-main [data-skill-101-earlier-summary]').count(),0);
   await row.locator('.toggle-label').press('Enter');
   const {note:detail,text:detailText}=await paintedNote(row,name,id,'detail');a.match(detailText,effect,name);
   a.match(detailText,/published notes/);a.match(detailText,/earlier patches/);
   const earlier=row.locator('.entry-detail [data-skill-101-earlier-summary]');
   await earlier.waitFor({state:'attached'});
   a.match(await earlier.textContent(),/^Earlier 1[.]0[.]0 summary: .+/);
   a.equal(await detail.getByRole('link').getAttribute('aria-label'),'Read 1.0.1 History for '+name+' (Details)');
   a.equal(await detail.getByRole('link').getAttribute('id'),'skill-101-detail-'+id);
   if(name==='Living Bomb')a.equal(await row.locator('[data-announced-gem-patch="1.0.0c"]').count(),1);
   a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name);
  }
  const unrelated=await rowFor('Tornado','sg-5c4d7b110c76e093');await unrelated.waitFor();a.equal(await unrelated.locator('[data-published-skill-patch]').count(),0);
  async function roundtrip(position){
   const id='p100-sk-3',name='Galvanic Rounds',row=await rowFor(name,id);
   if(position==='detail')await row.locator('.toggle-label').press('Enter');
   const link=p.locator('#page-search-roadmap.active #skill-101-'+position+'-'+id);
   // The same content-visibility:auto row paint guard is needed for
   // measuring the origin, not just for reading the main card note.
   await paintedNote(row,name,id,position);
   const selector='#page-search-roadmap.active #skill-101-'+position+'-'+id;
   const visible=sel=>p.waitForFunction(s=>{
    const el=document.querySelector(s),r=el?.getBoundingClientRect();
    const top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));
    const rail=el?.closest('.entry-detail'),header=rail&&getComputedStyle(rail).position==='fixed'?rail.querySelector('.entry-rail-header')?.getBoundingClientRect().bottom||0:0;
    return r&&r.height>0&&r.top>=Math.max(top,header)-1&&r.bottom<=(visualViewport?.height||innerHeight)+1;
   },sel);
   // An actually focused link must be exposed below the sticky chrome before
   // recording scrollY; an immediate focus() may still be settling in WebKit.
   await link.evaluate(el=>{
    const r=el.getBoundingClientRect(),top=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));
    if(r.top<top||r.bottom>(visualViewport?.height||innerHeight))el.scrollIntoView({block:'center',behavior:'instant'});
   });
   await visible(selector);
   const sample=sel=>{
    const el=document.querySelector(sel),r=el?.getBoundingClientRect();
    const chrome=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(e=>e.offsetHeight&&getComputedStyle(e).position==='sticky').map(e=>e.getBoundingClientRect().bottom));
    return {y:scrollY,top:r?.top,bottom:r?.bottom,chrome,height:visualViewport?.height||innerHeight,scrollHeight:document.documentElement.scrollHeight,focus:document.activeElement?.id,receipt:history.state?.rolloutOrigin?.y,hash:location.hash};
   };
   await p.waitForFunction(s=>{
    const el=document.querySelector(s),r=el?.getBoundingClientRect();
    if(!r||!r.height||document.activeElement!==el)return false;
    const current=[scrollY,r.top,r.bottom,document.documentElement.scrollHeight];
    const prior=window.__skill101OriginPaint;
    window.__skill101OriginPaint={selector:s,current,count:prior?.selector===s&&prior.current.every((n,i)=>Math.abs(n-current[i])<=1)?prior.count+1:1};
    return window.__skill101OriginPaint.count>=3;
   },selector,{polling:'raf'});
   const before=await p.evaluate(sample,selector),start=before.y;
   a.equal(before.focus,'skill-101-'+position+'-'+id);
   await p.keyboard.press('Enter');
   await p.waitForFunction(()=>location.hash==='#history-patch-101-24252'&&document.activeElement.id==='history-patch-101-24252'&&document.activeElement.closest('#page-p100.active'));
   await visible('#page-p100.active #history-patch-101-24252');
   a.equal(await p.locator('#page-p100.active [data-published-skill-patch]').count(),0);
   await p.goBack();
   await p.waitForFunction(id=>location.hash==='#page=search-roadmap'&&document.activeElement.id===id,'skill-101-'+position+'-'+id);
   a.equal(await search.inputValue(),name);
   await visible(selector);
   if(position==='main'){
    // Give the existing guarded restoration (native Back, rAF and 75/180ms
    // corrections) the same bounded readiness opportunity as focus/paint.
    try{
     await p.waitForFunction(({selector,start})=>document.activeElement===document.querySelector(selector)&&Math.abs(scrollY-start)<=96,{selector,start});
     await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
     const after=await p.evaluate(sample,selector);
     a.ok(Math.abs(after.y-start)<=96,'main card scroll restored near exact origin');
    }catch(error){
     console.error('Exact skill History Back geometry',JSON.stringify({engine,width,position,before,after:await p.evaluate(sample,selector)}));
     throw error;
    }
   }else a.equal(await row.locator('.toggle-label').getAttribute('aria-expanded'),'true');
  }
  await roundtrip('main');await roundtrip('detail');
  console.log('PASS',engine,width,'exact published changes, retained earlier summaries and older patch note, unrelated and history negatives');
 }finally{await p.close();}
}}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
