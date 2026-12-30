'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browser=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
const cases=[
 {id:'p051-skill-conductive-runes',query:'Conductive Runes',patch:'archive',
  take:'Conductive Runes has 7% base critical strike chance. The prior value was not published.',
  source:'https://www.pathofexile.com/forum/view-thread/3949197#:~:text=Conductive%20Runes%20now%20has',
  status:'partial historical values',unique:true},
 {id:'p100-mech-7-pin-consumption',query:'Pin consumption',patch:'p100',
  take:'Normal/Magic: 1; Rare: 2; Unique: 3 consumptions',
  source:'https://poe2db.tw/us/Version_1.0.0',status:'prelaunch mirror',unique:true,
  preview:'Any Pin immunity from consuming it kicks in after the last use removes the Pin.'},
 {id:'p100-gear-unique-everlasting-gaze',query:'Everlasting Gaze',patch:'p100',
  take:'An old copy won’t gain the skill.',followup:'Old items unchanged.',
  source:'https://poe2db.tw/us/Version_1.0.0',status:'prelaunch mirror'},
 {id:'p100-sup-rem-rapid-attacks-iii',query:'Rapid Attacks III',patch:'p100',draft:true,
  take:'Availability unclear; notes also name Frantic Rapid Attacks',
  followup:'the note does not establish legacy-copy treatment or current availability by itself.',
  source:'https://pathofexile2.com/community/post/683#support-gem-changes',
  status:'both removal and rename lines'},
 {id:'p100-sk-16',query:'Killing Palm',patch:'p100',splitSources:true,
  take:'2–4 additional valid targets at gem levels 1–20 (previously uncapped).',
  followup:'It disagrees with the published patch-note cap. We haven’t verified which applies in play.',
  source:'https://poe2db.tw/us/Version_1.0.0',status:'prelaunch mirror; reviewed Dec 8'},
 {"id":"p100-mech-1","query":"Corrupted Blood","patch":"p100","search":true,"take":"Damage over time → stored extra Life loss; default cap 50% max Life","beforeExample":"Damage that causes Life loss consumes an equal amount of stored Corrupted Blood, causing additional Life loss up to the stored amount. Excess recovery removes the debuff. The applying hit cannot also consume it.","followup":"Example: suppose an enemy with enough Life has 100 Corrupted Blood stored within its cap. Neither of the next two hits applies more, and the enemy does not recover Life. The first hit causes 60 Life loss before Corrupted Blood, plus 60 extra (120 total; 40 stored left). The next causes 50 Life loss before Corrupted Blood, plus only 40 extra (90 total; none stored).","source":"https://poe2db.tw/us/Version_1.0.0","officialSource":"https://pathofexile2.com/community/post/683#:~:text=The%20Corrupted%20Blood%20mechanic","status":"prelaunch mirror","unique":true,"preview":"Apply Corrupted Blood, then land a hit that doesn’t apply more. That hit can cause extra Life loss, but only up to the amount you’ve stored. Corrupted Blood doesn’t tick on its own."},
];
(async()=>{
 const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:850},hasTouch:width<500,reducedMotion:'reduce'});
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  p.setDefaultTimeout(16000);
  for(const [index,t] of cases.entries()){
   // Cold entries keep the patch and search result paths independent.
   await p.goto('about:blank');
   const search=index%2===0||t.draft||t.search===true;
   await p.goto(base+(search?'#page=search-roadmap':'#'+t.id),{waitUntil:'domcontentloaded'});
   const active=p.locator('#page-'+(search?'search-roadmap':t.patch)+'.active');
   const row=active.locator('[data-eid="'+t.id+'"]');
   if(search){
    const input=active.getByRole('combobox',{name:'Search patch changes',exact:true});
    await input.fill(t.query);
    if(t.draft)await active.locator('#source-global').selectOption('DRAFT');
   }
   const opener=row.locator('.toggle-label');
   await opener.waitFor();
   if(await opener.getAttribute('aria-expanded')!=='true')await opener.press('Enter');
   const detail=row.locator('.entry-detail');
   await detail.waitFor();
   const primary=detail.locator('.plain-take');
   if(!search){
    // The direct hash can mark the row open before its content is rendered.
    await row.scrollIntoViewIfNeeded();
    await p.waitForFunction(function explanationRendered({id,patch,take,preview}){
     const row=document.querySelector('#page-'+patch+'.active .entry-row[data-eid="'+id+'"]');
     const primary=row?.querySelector('.entry-detail .plain-take'),rect=primary?.getBoundingClientRect();
     if(!rect||rect.width<=0||rect.height<=0||!primary.innerText.includes(take))return false;
     if(!preview)return true;
     const delta=row.querySelector('.e-delta'),r=delta?.getBoundingClientRect();
     return !!r&&r.width>0&&r.height>0&&delta.innerText.includes(preview);
    },
     {id:t.id,patch:t.patch,take:t.take,preview:t.preview||null});
   }
   assert.ok((await primary.innerText()).includes(t.take),t.id);
   const prose=await detail.innerText();
   if(t.unique)assert.equal(prose.split(t.take).length-1,1,t.id+' duplicate detail');
   if(t.followup)assert.ok(prose.includes(t.followup),t.id+' lost distinct evidence/condition');
   if(t.preview)assert.ok((await row.locator('.e-delta').innerText()).includes(t.preview),t.id+' lost collapsed preview');
   if(t.officialSource){
    assert.ok(prose.includes(t.beforeExample),t.id+' original exact rule');
    assert.equal(prose.split(t.followup).length-1,1,t.id+' one clearly hypothetical worked example');
    assert.doesNotMatch(await row.locator('.e-delta').innerText(),/Example:/,t.id+' keep the closed practical summary short');
    assert.ok(prose.includes('Patch 1.0.0'),t.id+' launch mechanic version');
    const direct=detail.locator('.entity-refs a[href="'+t.officialSource+'"]');
    assert.equal(await direct.count(),1,t.id+' actual direct official source');
    assert.equal(await direct.getAttribute('target'),'_blank');
    assert.equal(await direct.getAttribute('rel'),'noopener noreferrer');
   }
   if(t.splitSources){
    const evidence=detail.locator('.skill-patch-scope');
    assert.deepEqual(await evidence.locator('strong').allTextContents(),['From the 1.0 patch notes:','From the 1.0.0.2 game files:']);
    assert.match(await evidence.innerText(),/3–5 additional cullable targets/);
    assert.equal(await evidence.getByRole('link',{name:'Official notes ↗',exact:true}).getAttribute('href'),'https://pathofexile2.com/community/post/683');
   }
   const source=detail.locator('.source-line').filter({hasText:'Source:'});
   assert.ok((await source.innerText()).includes(t.status),t.id+' lost source context');
   const link=source.getByRole('link',{name:'Source for this change ↗',exact:true});
   assert.equal(await link.getAttribute('href'),t.source);
   assert.equal(await link.getAttribute('target'),'_blank');
   if(t.draft)assert.match(await row.locator('.source-tag.draft').innerText(),/Draft/);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),t.id+' overflow');
  }
  console.log('PASS',engine,width,'exact duplicate details once, unknown/change/copy-state controls and unchanged patch sources');
  await p.close();
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
