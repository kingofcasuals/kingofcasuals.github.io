'use strict';
const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),base=new URL('/',process.argv[2]).href;
const hash='#p100-rev1211-dance-with-death';
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const [w,h] of [[320,568],[1920,1080]]){
  const p=await b.newPage({viewport:{width:w,height:h},reducedMotion:'reduce'});
  try{
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#page=classes');
   const cue=p.locator('#page-classes.active #classes-101-tree-notice');
   const topLink=cue.getByRole('link',{name:'Read the 1.0.1 changes ↗',exact:true});
   await topLink.waitFor();
   a.match(await cue.innerText(),/1[.]0[.]1 passive map available[.] Text viewer still uses the 1[.]0 preview[.]/);
   a.equal(await topLink.getAttribute('href'),'#history-patch-101-24252');
   await topLink.focus();
   await topLink.press('Enter');
   const target=p.locator('#page-p100.active #history-patch-101-24252');
   await target.waitFor();
   await p.waitForFunction(()=>document.activeElement?.id==='history-patch-101-24252');
   a.equal(new URL(p.url()).hash,'#history-patch-101-24252');
   await p.goBack();
   await topLink.waitFor();
   await p.waitForFunction(()=>document.activeElement?.id==='classes-101-tree-link');
   a.equal(new URL(p.url()).hash,'#page=classes');
   a.ok(await topLink.evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))}));
   const viewer=p.locator('#page-classes.active #passive-export-viewer');
   await viewer.locator(':scope > summary').press('Enter');
   const note=viewer.locator('[data-passive-preview-scope]');await note.waitFor();
   a.match(await note.innerText(),/GGG’s 1[.]0 preview, not the final tree[.].*Dance with Death or Parry[.]/);
   const updated=viewer.locator('[data-passive-preview-101]');await updated.waitFor();
   a.match(await updated.innerText(),/published the new 1[.]0[.]1 tree. This viewer still uses GGG’s 1[.]0 preview/);
   a.equal(await updated.getByRole('link').count(),0);
   const about=viewer.locator('details').filter({has:p.getByText('About this preview',{exact:true})});
   await about.locator('summary').waitFor();a.equal(await about.getAttribute('open'),null);
   const link=note.getByRole('link',{name:'Dec. 11 correction',exact:true});
   a.equal(await link.getAttribute('href'),hash);
   const search=viewer.locator('[data-export-query]');await search.fill('Bleeding');
   await viewer.locator('[data-export-results] li').first().waitFor();
   await about.locator('summary').press('Enter');
   await about.getByText(/removed Dance with Death and withdrew its announced Parry rework/).waitFor();
   a.match(await about.getByRole('link',{name:/preview tree data/}).getAttribute('href'),/73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18/);
   await link.press('Enter');
   await p.locator('#page-p100.active [data-eid="p100-rev1211-dance-with-death"].highlight').waitFor();
   a.equal(new URL(p.url()).hash,hash);
   await p.goto(base+'passive-map/');
   const planner=p.locator('.preview-source'),plannerLink=planner.getByRole('link',{name:'Read 1.0.1 passive and Ascendancy changes',exact:true});
   await plannerLink.waitFor();
   a.match(await planner.innerText(),/Official 1[.]0[.]1 tree export[.].*earlier 1[.]0 eight-point Ascendancy planning budget is not a verified 1[.]0[.]1 limit/);
   a.equal(await plannerLink.getAttribute('href'),'../#history-patch-101-24252');
   const dialog=p.locator('#planner-identity');
   const routeTrace=[];
   p.on('framenavigated',frame=>{if(frame===p.mainFrame()&&routeTrace.length<8)routeTrace.push(['commit',frame.url()]);});
   let phase='cold chooser';
   try{
    // The cold planner automatically opens a modal after importing its controller.
    // A visible background link can still be inert until the real chooser closes.
    await p.locator('#planner-identity[open] #planner-class').waitFor();
    await p.waitForFunction(()=>document.activeElement?.id==='planner-class');
    const cancel=dialog.getByRole('button',{name:'Cancel',exact:true});
    await cancel.focus();
    a.ok(await cancel.evaluate(el=>document.activeElement===el));
    await p.keyboard.press('Enter');
    await p.locator('#planner-identity[open]').waitFor({state:'hidden'});
    phase='source link focus';
    await plannerLink.focus();
    a.ok(await plannerLink.evaluate(el=>document.activeElement===el&&!document.querySelector('dialog[open]')));
    const destination=new URL('../#history-patch-101-24252',p.url()).href;
    a.equal(await plannerLink.evaluate(el=>el.href),destination);
    phase='native link navigation';
    await Promise.all([p.waitForURL(destination,{waitUntil:'commit'}),p.keyboard.press('Enter')]);
    phase='exact history target';
    const history=p.locator('#page-p100.active #history-patch-101-24252');
    await history.waitFor();
    a.equal(new URL(p.url()).hash,'#history-patch-101-24252');
    a.match(await history.innerText(),/^1[.]0[.]1 Patch Notes$/);
    const source=p.locator('#page-p100.active section[aria-labelledby="history-patch-101-24252"] a[href="https://pathofexile2.com/community/post/24252"]');
    a.equal(await source.count(),1);
    await source.waitFor();
   }catch(err){
    const state=await p.evaluate(()=>({url:location.href,focused:document.activeElement?.id||document.activeElement?.outerHTML?.slice(0,200),dialogOpen:!!document.querySelector('#planner-identity[open]'),launch:document.querySelector('#planner-launch-status')?.textContent,activePages:[...document.querySelectorAll('.page-view.active')].map(el=>el.id),historyExists:!!document.querySelector('#history-patch-101-24252')})).catch(e=>({inspectionError:String(e)}));
    console.error('Planner history navigation failure',JSON.stringify({engine,w,h,phase,routeTrace,state}));
    throw err;
   }
   console.log('PASS',engine,w,'visible preview scope, exact current correction, pinned source in optional details and working search');
  }finally{await p.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
