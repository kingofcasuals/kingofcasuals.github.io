'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browser=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
const ids=['sg-685a83709397df1f','sg-5732a0e425e360e7','p100-sup-rem-persistent-ground-iii'];
const qFamily='Persistent Ground';
const noteSel='[data-persistent-ground-engraving-conflict]';
const official='https://pathofexile2.com/community/post/683/comment/1831#:~:text=Persistent%20Ground%20I%3A%20Is%20now%20a%20Tier%203%20Support';
(async()=>{
 const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const [width,height] of [[390,844],[1920,1080]]){
   const p=await b.newPage({viewport:{width,height},isMobile:width<900&&engine!=='firefox',hasTouch:width<900,reducedMotion:'reduce'});
   const errors=[],requests=[];
   p.on('pageerror',error=>errors.push(error.message));
   p.on('request',r=>{if(r.url().includes('/data/client-numerics/'))requests.push(r.url());});
   try{
    await p.route('**/*',r=>r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
    await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
    const rows=p.locator('#container-global .entry-row');
    const row=id=>p.locator('#container-global .entry-row[data-eid="'+id+'"]');
    const q=p.locator('#search-global'),cat=p.locator('#cat-global'),scope=p.locator('#source-global');
    await cat.selectOption('Support Gems');await scope.selectOption('ALL');await q.fill(qFamily);
    for(const id of ids)await row(id).waitFor();
    for(const id of ids)assert.equal(await row(id).count(),1,'one exact identity: '+id);
    assert.equal(await p.locator(noteSel+':visible').count(),0,'no result-level label');
    assert.equal(requests.length,0,'no eager native numeric request');
    async function open(n,expected){
     const r=row(ids[n]);const opener=r.getByRole('button',{name:'Details for '+expected,exact:true});
     await opener.press('Enter');await r.locator('.entry-detail').waitFor({state:'visible'});
     return {r,opener};
    }
    const i=await open(0,'Persistent Ground I');
    const note=i.r.locator(noteSel);await note.waitFor({state:'visible'});
    assert.equal(await note.count(),1);assert.equal(await note.locator('a').getAttribute('href'),official);
    const txt=(await note.innerText()).replace(/\s+/g,' ');
    assert.match(txt,/Engraving tier:.*GGG’s 1\.0 patch notes.* list tier 3 \(was 2\)\./);
    assert.match(txt,/Windows Steam build 27351993 lists tier 2\. The current in-game tier is unverified\./);
    assert.equal(await i.r.locator('.gem-number-drawer').count(),0,'no numeric profile from conflict prose');
    assert.equal(await note.evaluate(e=>e.closest('details')===null),true,'no extra disclosure or box');
    assert.equal(requests.length,0,'opening the provenance note does not fetch Steam numbers');
    const lazy='details[data-client-build="27351993"]';
    const nativeI=i.r.locator(lazy);assert.equal(await nativeI.count(),1);
    await nativeI.locator('summary').press('Enter');
    const duration=nativeI.locator('[data-steam-field="SG868.GE1217.effect.19905"]');await duration.waitFor();
    assert.match(await duration.innerText(),/50% increased duration of Ground Surfaces/);
    assert.doesNotMatch(await nativeI.innerText(),/lists tier 3|only end when their duration expires/);
    await p.goBack({waitUntil:'commit'});
    await note.waitFor({state:'hidden'});
    assert.equal(await q.inputValue(),qFamily,'Back preserves the family query');
    const ii=await open(1,'Persistent Ground II');
    assert.equal(await ii.r.locator(noteSel).count(),0,'no conflict note on rank II even when another lane adds exact engraving evidence');
    const nativeII=ii.r.locator(lazy);await nativeII.locator('summary').press('Enter');
    await nativeII.getByText('Ground Surfaces created by Supported Skills only end when their duration expires.',{exact:true}).waitFor();
    assert.equal(await nativeII.locator('[data-steam-field="SG869.GE1218.effect.19905"]').count(),1);
    await p.goBack({waitUntil:'commit'});await ii.r.locator('.entry-detail').waitFor({state:'hidden'});
    const iii=await open(2,'Persistent Ground III');
    assert.equal(await iii.r.locator(noteSel).count(),0,'no conflict note on removed rank');
    assert.match(await iii.r.locator('.entry-detail').innerText(),/No longer obtainable/);
    assert.equal(await iii.r.locator(lazy).count(),0,'no current Native details for rank III');
    await p.goBack({waitUntil:'commit'});await iii.r.locator('.entry-detail').waitFor({state:'hidden'});
    await scope.selectOption('NUMERIC');
    assert.equal(await rows.and(p.locator('[data-eid="'+ids[0]+'"],[data-eid="'+ids[1]+'"]')).count(),0,
     'no official numeric filter admission from source prose');
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    assert.deepEqual(errors,[]);
    console.log('PASS',engine,width,'Persistent Ground I sourced tier disagreement, II distinct, III removed, untouched numeric gates');
   }finally{await p.close();}
  }
 }finally{await b.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
