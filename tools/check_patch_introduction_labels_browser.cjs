const assert = require('node:assert/strict');
const { [process.env.GUIDE_BROWSER || 'chromium']: engine } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;
const old = [['Facebreaker','p050-uni-1-facebreaker'],["Brutus' Lead Sprinkler",'p050-uni-1-brutus-lead-sprinkler']];
(async()=>{
 const browser=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try {
  for (const width of [390,1440]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await page.route('**/*',r=>r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
   await page.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
   const view=page.locator('#page-search-roadmap.active');
   const search=view.locator('#search-global');
   const chip=label=>view.getByRole('button',{name:label,exact:true});
   const row=id=>view.locator('[data-eid="'+id+'"]');
   const badge=async(id,label)=>{await row(id).getByText(label,{exact:true}).waitFor();assert.equal(await row(id).locator('.entry-main .badge').textContent(),label);};
   for (const [name,id] of old){
    await chip('ALL').click();await search.fill(name);
    await badge(id,'Introduced in 0.5.0');
    assert.match(await row(id).locator('.e-delta').textContent(),/added in 0\.5\.0/);
    await chip('New in 1.0').click();await row(id).waitFor({state:'detached'});
    await chip('Introduced earlier').click();await badge(id,'Introduced in 0.5.0');
   }
   const gate='p100-uni-2-gatecrasher';
   await chip('ALL').click();await search.fill('Gatecrasher');
   await row(gate).waitFor();
   assert.equal(await row(gate).locator('.entry-main .badge').textContent(),'LISTED');
   assert.match(await row(gate).locator('.e-delta').textContent(),/First availability unconfirmed/);
   for(const filter of ['New in 1.0','Introduced earlier','Reworks & fixes']){
    await chip(filter).click();await row(gate).waitFor({state:'detached'});
   }
   await chip('New in 1.0').click();await search.fill('Hand of Weeping Black');
   await badge('p100-uni-2-hand-of-weeping-black','New in 1.0');
   await chip('Introduced earlier').click();await row('p100-uni-2-hand-of-weeping-black').waitFor({state:'detached'});
   await chip('ALL').click();await search.fill("Fairgraves' Curse");
   await badge('p100-rev1210-fairgraves-curse','BUFF');
   for(const [query,id,label] of [
    ['Client crashes 1.0.1','p101-hf4-client-crashes','Bug fix'],
    ['Shadow Illusion tooltip 1.0.1','p101-hf3-shadow-illusion-tooltip','Tooltip fix']
   ]){
    const revealFixBadge=async()=>{
     const card=row(id),opener=card.locator('.toggle-label');
     await card.waitFor();await card.scrollIntoViewIfNeeded();await opener.waitFor();await opener.focus();
     await page.waitForFunction(({id,label})=>{
      const card=document.querySelector('#page-search-roadmap.active #container-global [data-eid="'+id+'"]');
      const button=card?.querySelector('.toggle-label'),badge=card?.querySelector('.entry-main .badge.b-REWORK');
      // The shared badge CSS renders uppercase; retain both semantic and painted text.
      return button===document.activeElement&&badge?.textContent===label&&badge.innerText===label.toUpperCase()&&getComputedStyle(badge).textTransform==='uppercase';
     },{id,label});
     await badge(id,label);assert.equal(await card.locator('.entry-main .badge.b-REWORK').innerText(),label.toUpperCase());
    };
    await chip('ALL').click();await search.fill(query);await revealFixBadge();
    const reworks=chip('Reworks & fixes');
    await reworks.click();assert.equal(await reworks.getAttribute('aria-pressed'),'true');
    await revealFixBadge();
    assert.equal(await row(id).locator('.entry-main .badge.b-REWORK').count(),1);
    assert.equal(await row(id).locator('.entry-main .e-delta').innerText(),({"p101-hf4-client-crashes":"GGG fixed two client crashes.","p101-hf3-shadow-illusion-tooltip":"GGG corrected the tooltip of Shadow Illusion granted by Gloomform. This is a wording fix, not a gameplay change."}[id]));
    await chip('New in 1.0').click();await row(id).waitFor({state:'detached'});
   }
   // Exact current fix labels only; keep the same existing category/filter identity.
   for(const [query,id,label,plain,source] of [
 [
  "Hotfix 9 instance crash 1.0.1",
  "p101-hf9-instance-crash",
  "Bug fix",
  "GGG fixed one instance crash.",
  "https://pathofexile2.com/community/post/36526"
 ],
 [
  "Zalatl's Ire login crash 1.0.1",
  "p101-hf7-zalatl-s-ire-login-crash",
  "Bug fix",
  "GGG fixed a bug that could crash the game on login for characters with a corrupted Zalatl’s Ire.",
  "https://pathofexile2.com/community/post/33665"
 ],
 [
  "Instance crash 1.0.1",
  "p101-hf3-instance-crash",
  "Bug fix",
  "GGG fixed one instance crash.",
  "https://pathofexile2.com/community/post/25208"
 ],
 [
  "Controller gemcutting skill gem popups 1.0.1",
  "p101-hf8-controller-gemcutting-popups",
  "Display fix",
  "Skill gem popups in the gemcutting interface no longer appear partially offscreen when playing with a controller.",
  "https://pathofexile2.com/community/post/35082"
 ],
 [
  "Maligaro’s Extraction 1.0.1",
  "p101-index-fix-maligaro-extraction",
  "Display fix",
  "Display fix only: level 1 shown on passive screen was a display bug only.",
  "https://pathofexile2.com/community/post/24252"
 ],
 [
  "Viper’s Bite 1.0.1",
  "p101-index-fix-viper-bite",
  "Description fix",
  "Description fix only: quality bonus no longer appears in Strike tab where it had no effect.",
  "https://pathofexile2.com/community/post/24252"
 ],
 [
  "Refraction I/II and Subjugation 1.0.1",
  "p101-index-fix-banner-descriptions",
  "Description fix",
  "Description fix only: effects require a placed Supported Banner.",
  "https://pathofexile2.com/community/post/24252"
 ]
]){
    const reveal=async()=>{
     const card=row(id),opener=card.locator('.toggle-label');
     await card.waitFor();await card.scrollIntoViewIfNeeded();await opener.waitFor();await opener.focus();
     await page.waitForFunction(({id,label})=>{
      const card=document.querySelector('#page-search-roadmap.active #container-global [data-eid="'+id+'"]');
      const button=card?.querySelector('.toggle-label'),tag=card?.querySelector('.entry-main .badge.b-REWORK');
      return button===document.activeElement&&tag?.textContent===label&&tag.innerText===label.toUpperCase()&&getComputedStyle(tag).textTransform==='uppercase';
     },{id,label});
     await badge(id,label);
     assert.equal(await card.locator('.entry-main .badge.b-REWORK').count(),1);
     assert.equal(await card.locator('.entry-main .e-delta').innerText(),plain);
     assert.equal(await card.locator('.source-line a[href="'+source+'"]').last().getAttribute('href'),source);
    };
    await chip('ALL').click();await search.fill(query);await reveal();
    await chip('Reworks & fixes').click();await reveal();
    assert.equal(await chip('Reworks & fixes').getAttribute('aria-pressed'),'true');
    await chip('New in 1.0').click();await row(id).waitFor({state:'detached'});
   }
   // A real mechanical bug remains a REWORK record; do not infer display-only scope.
   await chip('ALL').click();await search.fill('Cataclysm 1.0.1');
   {const card=row('p101-index-fix-molten-fissure-cadence');await card.waitFor();await card.scrollIntoViewIfNeeded();await card.locator('.toggle-label').focus();await badge('p101-index-fix-molten-fissure-cadence','REWORK');}
   for(const [,id] of old){
    await page.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
    const archive=page.locator('#page-archive.active [data-eid="'+id+'"]');
    await archive.getByText('Introduced in 0.5.0',{exact:true}).waitFor();
   }
   await page.goto(base+'#item=unique%3Agatecrasher%3Aregular');
   const detail=page.getByRole('region',{name:'Gatecrasher item details'});
   await detail.getByText(/First availability unconfirmed/).waitFor();
   await page.locator('a[data-patch-origin="unique:gatecrasher:regular"][href="#'+gate+'"]').click();
   const history=page.locator('#page-p100.active [data-eid="'+gate+'"].open');
   await history.waitFor();
   for(const source of ['https://www.pathofexile.com/forum/view-thread/3932540','https://pathofexile2.com/community/post/683']){
    assert.equal(await history.locator('.entity-refs a[href^="'+source+'"][href$="Gatecrasher"]').count(),1);
   }
   await page.locator('#cat-p100').selectOption('Unique Items');
   assert.match(await page.locator('#gear-scope-p100 .gear-counts').innerText(),/^187 documented records .*67 launch listings [(]66 new, 1 unconfirmed[)] .*120 changed[/]removed$/);
   await page.goto(base+'#page=archive');
   const archive=page.locator('#page-archive.active');
   await archive.locator('#ver-archive').selectOption('0.5.5');
   await archive.locator('#cat-archive').selectOption('Uniques & Items');
   const historicalCores=[
    ["p055-item-1","Jiquani's Soul Core of Abundance","Weapon: +1 to Level of all Plant Skill Gems.","Metadata/Items/SoulCores/SoulCoreSpecial26"],
    ["p055-item-1-jiquani-s-soul-core-of-automation","Jiquani's Soul Core of Automation","Weapon: +1 to Level of all Totem Skill Gems.","Metadata/Items/SoulCores/SoulCoreSpecial16"],
    ["p055-item-1-jiquani-s-soul-core-of-malediction","Jiquani's Soul Core of Malediction","Weapon: +1 to Level of all Curse Skills.","Metadata/Items/SoulCores/SoulCoreSpecial17"],
    ["p055-item-1-jiquani-s-soul-core-of-munitions","Jiquani's Soul Core of Munitions","Weapon: +1 to Level of all Grenade Skill Gems.","Metadata/Items/SoulCores/SoulCoreSpecial24"],
    ["p055-item-1-jiquani-s-soul-core-of-quaking","Jiquani's Soul Core of Quaking","Weapon: +1 to Level of all Slam Skill Gems.","Metadata/Items/SoulCores/SoulCoreSpecial23"],
    ["p055-item-1-jiquani-s-soul-core-of-radiance","Jiquani's Soul Core of Radiance","Weapon: +1 to Level of all Herald Skill Gems.","Metadata/Items/SoulCores/SoulCoreSpecial20"],
    ["p055-item-1-jiquani-s-soul-core-of-rallying","Jiquani's Soul Core of Rallying","Weapon: +1 to Level of all Warcry Skill Gems.","Metadata/Items/SoulCores/SoulCoreSpecial19"],
    ["p055-item-1-jiquani-s-soul-core-of-rippling","Jiquani's Soul Core of Rippling","Weapon: +1 to Level of all Nova Skill Gems.","Metadata/Items/SoulCores/SoulCoreSpecial22"],
    ["p055-item-1-jiquani-s-soul-core-of-severing","Jiquani's Soul Core of Severing","Weapon: +1 to Level of all Strike Skill Gems.","Metadata/Items/SoulCores/SoulCoreSpecial21"],
    ["p055-item-1-jiquani-s-soul-core-of-snares","Jiquani's Soul Core of Snares","Weapon: +1 to Level of all Hazard Skill Gems.","Metadata/Items/SoulCores/SoulCoreSpecial25"],
    ["p055-item-1-jiquani-s-soul-core-of-squalls","Jiquani's Soul Core of Squalls","Weapon: +1 to Level of all Wind Skill Gems.","Metadata/Items/SoulCores/SoulCoreSpecial27"],
    ["p055-item-1-jiquani-s-soul-core-of-targeting","Jiquani's Soul Core of Targeting","Weapon: +1 to Level of all Mark Skills.","Metadata/Items/SoulCores/SoulCoreSpecial18"],
    ["p055-item-1-jiquani-s-soul-core-of-thundering","Jiquani's Soul Core of Thundering","Weapon: +1 to Level of all Storm Skill Gems.","Metadata/Items/SoulCores/SoulCoreSpecial28"],
    ["p055-item-1-atziri-s-soul-core-of-devotion","Atziri's Soul Core of Devotion","Helmet: Corrupting will always result in change. 1% increased Spirit for each Corrupted Item Equipped.","Metadata/Items/SoulCores/SoulCoreSpecial29"],
    ["p055-item-1-atziri-s-soul-core-of-alacrity","Atziri's Soul Core of Alacrity","Gloves: Corrupting will always result in change. 1% increased Skill Speed for each Corrupted Item Equipped.","Metadata/Items/SoulCores/SoulCoreSpecial31"],
    ["p055-item-1-atziri-s-soul-core-of-inoculation","Atziri's Soul Core of Inoculation","Boots: Corrupting will always result in change. +2% to Chaos Resistance for each Corrupted Item Equipped.","Metadata/Items/SoulCores/SoulCoreSpecial32"],
    ["p055-item-1-atziri-s-soul-core-of-vitality","Atziri's Soul Core of Vitality","Body Armour: Corrupting will always result in change. 1% increased Maximum Life for each Corrupted Item Equipped.","Metadata/Items/SoulCores/SoulCoreSpecial30"],
   ];
   for(const family of ['Jiquani','Atziri']){
    await archive.locator('#search-archive').fill(family);
    const members=historicalCores.filter(([,name])=>name.startsWith(family));
    assert.equal(members.length,family==='Jiquani'?13:4);
    for(const [id,name,effect,metadata] of members){
     const card=archive.locator('[data-eid="'+id+'"]');
     const opener=card.locator('.toggle-label'),text='Older 0.5.5.10: '+effect;
     try{
      // Bring the content-visibility row into view, then reveal its existing
      // real keyboard target before checking the descendant's rendered text.
      await card.waitFor();
      await card.scrollIntoViewIfNeeded();
      await opener.waitFor();await opener.focus();
      await page.waitForFunction(({id,text})=>{
       const row=document.querySelector('#page-archive.active [data-eid="'+id+'"]');
       const button=row?.querySelector('.toggle-label'),delta=row?.querySelector('.entry-main .e-delta');
       return !!button&&button===document.activeElement&&button.getAttribute('aria-expanded')==='false'&&
        delta?.getBoundingClientRect().height>0&&delta.innerText===text;
      },{id,text});
     }catch(error){
      // Failure-only bounded observation. No further reveal, focus, or retry.
      try{
       let timer;
       try{
        const actual=await Promise.race([page.evaluate(({id,text})=>{
         const row=document.querySelector('#page-archive.active [data-eid="'+id+'"]');
         const button=row?.querySelector('.toggle-label'),delta=row?.querySelector('.entry-main .e-delta'),list=row?.closest('.entry-list');
         const num=n=>Number.isFinite(n)&&Math.abs(n)<=1e8?n:null;
         const measure=el=>{
          if(!el)return null;
          const r=el.getBoundingClientRect(),style=getComputedStyle(el),cv=style.contentVisibility;
          let visibility=null;
          try{if(typeof el.checkVisibility==='function')visibility=el.checkVisibility({contentVisibilityAuto:true})===true;}catch{}
          return {rect:[r.x,r.y,r.width,r.height].map(num),contentVisibility:['auto','visible','hidden'].includes(cv)?cv:null,checkVisibility:visibility,
           hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),focused:el===document.activeElement};
         };
         const root=document.scrollingElement,v=window.visualViewport;
         return {row:measure(row),delta:measure(delta),list:measure(list),opener:measure(button),
          semanticExact:delta?.textContent===text,renderedExact:delta?.innerText===text,
          closed:button?.getAttribute('aria-expanded')==='false',exactFocus:!!button&&button===document.activeElement,
          scrollY:num(window.scrollY),rootScroll:num(root?.scrollTop),rootHeight:num(root?.scrollHeight),rootClient:num(root?.clientHeight),
          viewport:[window.innerWidth,window.innerHeight].map(num),
          visual:[v?.offsetTop,v?.height,v?.scale].map(num)};
        },{id,text}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('historical core geometry deadline')),1000);})]);
        console.error('HISTORICAL_CORE_RENDER_FAILURE '+JSON.stringify({width,family,id,actual}));
       }finally{clearTimeout(timer);}
      }catch{console.error('HISTORICAL_CORE_RENDER_DIAGNOSTIC_UNAVAILABLE');}
      throw error;
     }
     assert.equal(await card.locator('.entry-main .badge').textContent(),'Introduced in 0.5.5');
     assert.equal(await card.locator('.entry-main .e-delta').innerText(),'Older 0.5.5.10: '+effect);
     assert.equal(await card.locator('.toggle-label').getAttribute('aria-expanded'),'false');
     const body=card.locator('.entry-detail'),detail=await body.textContent();
     assert.ok(detail.includes(effect+' Requires level 50; limit 1.'),name);
     assert.equal(await body.locator('.source-line a').filter({hasText:'Source for this change ↗'}).getAttribute('href'),'https://www.pathofexile.com/forum/view-thread/4000864');
     const pin='https://github.com/repoe-fork/poe2/blob/1905f2adc28e07848cb925605c24e2c8bbf82197/data/';
     for(const path of ['base_items/SoulCore.json','augments.json']){
      assert.equal(await body.locator('a[href='+JSON.stringify(pin+path+'#:~:text='+metadata)+']').count(),1);
     }
    }
    const first=archive.locator('[data-eid="'+members[0][0]+'"]');
    await first.locator('.toggle-label').press('Enter');
    await first.locator('.entry-detail').waitFor();
    assert.ok((await first.locator('.entry-detail').innerText()).includes('Requires level 50; limit 1.'));
    await first.locator('.toggle-label').press('Enter');
    assert.equal(await first.locator('.toggle-label').getAttribute('aria-expanded'),'false');
   }
   await page.goto(base+'#p051-skill-conductive-runes');
   const oldSource=page.locator('#page-archive.active [data-eid="p051-skill-conductive-runes"].open .entry-detail');
   const sameOlderURL='https://www.pathofexile.com/forum/view-thread/3949197#:~:text=Conductive%20Runes%20now%20has';
   await oldSource.waitFor();
   assert.equal(await oldSource.locator('.entity-refs a[href='+JSON.stringify(sameOlderURL)+']').count(),1);
   assert.equal(await oldSource.locator('.source-line a[href='+JSON.stringify(sameOlderURL)+']').count(),1);
   await page.close();
  }
  console.log('PASS historical Unique labels, split introduction filters, true 1.0 new and an existing-item change at phone and desktop.');
 } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
