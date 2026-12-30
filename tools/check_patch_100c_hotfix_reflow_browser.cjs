const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const driver=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const extra=engine==='chromium'?{args:['--blink-settings=minimumFontSize=25,minimumLogicalFontSize=25']}:
 engine==='firefox'?{firefoxUserPrefs:{'font.minimum-size.x-western':25}}:{};
(async()=>{const b=await driver.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,...extra});
try{for(const [width,height] of [[320,568],[568,320],[1920,900]]){
 const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});p.setDefaultTimeout(60000);
 try{
 await p.goto(base,{waitUntil:'commit'});
 const opener=p.locator('#page-overview.active [data-patch-100c-hotfix-link]');
 await opener.press('Enter');
 const h='history-hotfix-100c-15409';
 await p.waitForFunction(id=>document.activeElement?.id===id,h);
 const v=p.locator('#page-p100.active'),n=v.locator('section[aria-labelledby="'+h+'"]');
 const latest=await n.innerText();
 a.match(latest,/Civil Contentment: If you die fighting the map boss/);
 a.match(latest,/Enemy army power: In endgame, enemy army power can’t go below 1,800/);
 a.doesNotMatch(latest,/Cradle of Blood|Restart/);
 const hf4=v.locator('section[aria-labelledby="history-hotfix-100c-15301"]');
 const earlier=await hf4.innerText();
 a.equal(await hf4.locator('a[href="https://pathofexile2.com/community/post/15301"]').count(),1);
 a.match(earlier,/Cradle of Blood: You can use this Unique Flask at most once per second/);
 a.match(earlier,/In its Dec[.] 17 notice, GGG said the tooltip would show the limit in the next restart patch[.]/);
 a.doesNotMatch(earlier,/The in-game tooltip will show the limit|even before the in-game tooltip/);
 a.doesNotMatch(latest,/Restart the game to get the client changes/);
 a.match(earlier,/Cyclone: It no longer ignores chilled ground/);
 a.match(earlier,/The Vermin Lord: Fixed a bug/);
 a.match(earlier,/Act 6 finale: The fight now grants Flask Charges between phases/);
 const hotfix=await v.locator('section[aria-labelledby="history-hotfix-100c-13854"]').innerText();
 a.match(hotfix,/Textures: Fixed a bug that could unload textures on consoles and lower-end PCs/);
 a.match(hotfix,/Crashes: Fixed an instance crash/);
 a.match(hotfix,/Restart the game to get the client changes/);
 a.equal(await v.locator('.release-eyebrow').filter({hasText:'LATEST HOTFIX'}).count(),1);
 const older=v.locator('section[aria-labelledby="history-hotfix-100c-13417"]');
 const hotfixTwo=await older.innerText();
 a.equal(await older.locator('a[href="https://pathofexile2.com/community/post/13417"]').count(),1);
 a.doesNotMatch(hotfixTwo,/Restart the game/);
 a.match(hotfixTwo,/Melting Maelstrom: Fixed a bug that let you block the flask’s self-damage/);
 a.match(hotfixTwo,/The Vermin Lord: Fixed a bug that let players damage the boss earlier than intended/);
 a.match(hotfixTwo,/two instance crashes, including one when viewing the endgame map after migrating/);
 const previous=v.locator('section[aria-labelledby="history-hotfix-100c-13080"]');
 a.match(await previous.innerText(),/instance crash introduced in 1\.0\.0c/);
 a.equal(await previous.locator('a[href="https://pathofexile2.com/community/post/13080"]').count(),1);
 a.equal(await v.locator('section[aria-labelledby="history-patch-100c-12865"] a[href="https://pathofexile2.com/community/post/12865"]').count(),1);
 a.equal(await v.locator('section[aria-labelledby="history-patch-100c-12865"] code').innerText(),'/recheck_achievements');
 a.equal(await v.locator('section[aria-labelledby="history-patch-100c-12865"] code').evaluate(e=>getComputedStyle(e).overflowWrap),'anywhere');
 await p.keyboard.press('Tab');
 a.equal(await p.evaluate(()=>document.activeElement.href),'https://pathofexile2.com/community/post/15409');
 a.ok(await p.evaluate(()=>{const l=document.activeElement,b=l.getBoundingClientRect(),y=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));return b.top>=y-.5&&b.bottom<=innerHeight+.5&&l.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2));}),'official link visible');
 const checkHistoryLayout=async stage=>{
  const layout=await p.evaluate(()=>{
   const root=document.documentElement,card=document.querySelector('#page-p100.active .cheat-card.c-rework'),
    heading=card?.querySelector(':scope > h3'),badge=heading?.querySelector(':scope > .badge.b-REWORK');
   const rect=el=>el?.getBoundingClientRect(),cr=rect(card),hr=rect(heading),br=rect(badge);
   const inside=(r,outer)=>!!r&&!!outer&&r.width>0&&r.height>0&&r.left>=outer.left-1&&r.right<=outer.right+1&&r.top>=outer.top-1&&r.bottom<=outer.bottom+1;
   const title=heading&&[...heading.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim()).flatMap(n=>{
    const range=document.createRange();range.selectNodeContents(n);return [...range.getClientRects()].filter(r=>r.width&&r.height);
   });
   const fits=inside(hr,cr)&&inside(br,hr)&&title?.length>0&&title.every(r=>r.left>=hr.left-1&&r.right<=hr.right+1)&&heading.scrollWidth<=heading.clientWidth+1&&badge.scrollWidth<=badge.clientWidth+1;
   const pageFits=root.scrollWidth<=root.clientWidth+1;
   if(pageFits&&fits)return {pageFits,fits};
   const measure=el=>{if(!el)return null;const r=el.getBoundingClientRect(),c=getComputedStyle(el);return {
    tag:el.tagName,id:el.id||null,classes:String(el.className).slice(0,180),rect:[r.left,r.top,r.right,r.bottom,r.width,r.height],
    client:[el.clientWidth,el.clientHeight],scroll:[el.scrollWidth,el.scrollHeight],font:c.fontSize,family:c.fontFamily,
    whiteSpace:c.whiteSpace,wrap:c.flexWrap,overflowWrap:c.overflowWrap,minInlineSize:c.minInlineSize,position:c.position};};
   const offenders=[];
   for(const el of [...document.querySelectorAll('#page-p100.active *')].slice(0,3000)){
    if(offenders.length>=20)break;
    const r=el.getBoundingClientRect();if(r.width&&r.height&&(r.left< -1||r.right>root.clientWidth+1||el.scrollWidth>el.clientWidth+1))offenders.push(measure(el));
   }
   return {pageFits,fits,root:[root.clientWidth,root.scrollWidth],viewport:[innerWidth,innerHeight],scroll:[scrollX,scrollY],
    card:measure(card),heading:measure(heading),badge:measure(badge),title:title?.slice(0,12).map(r=>[r.left,r.top,r.right,r.bottom]),offenders};
  });
  if(!layout.pageFits||!layout.fits)console.error('HISTORY_REFLOW',JSON.stringify({engine,width,height,stage,minFontPreference:engine==='webkit'?null:25,layout}));
  a.ok(layout.pageFits,stage==='Forward'?'no History overflow after Forward':'no History overflow');
  a.ok(layout.fits,'exact reworks highlight heading and badge fit within their card');
 };
 await checkHistoryLayout('source');
 await p.goBack();await p.waitForFunction(()=>document.activeElement?.hasAttribute('data-patch-100c-hotfix-link'));
 await p.goForward();await p.waitForFunction(id=>document.activeElement?.id===id,h);
 await checkHistoryLayout('Forward');
 console.log('PASS',engine,width,height,'exact Hotfix 5, earlier Hotfixes 4, 3 and 2, and original crash-only note/no overflow, source visible, Back/Forward and dated patch separation');
 }finally{await p.close();}
}}finally{await b.close();}})().catch(err=>{console.error(err);process.exitCode=1;});
