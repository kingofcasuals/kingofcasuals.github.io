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
 const h='history-hotfix-100c-15301';
 await p.waitForFunction(id=>document.activeElement?.id===id,h);
 const v=p.locator('#page-p100.active'),n=v.locator('section[aria-labelledby="'+h+'"]');
 const latest=await n.innerText();
 a.match(latest,/Cradle of Blood: You can use this Unique Flask at most once per second/);
 a.match(latest,/in-game tooltip will show the limit in the next restart patch/);
 a.doesNotMatch(latest,/Restart the game to get the client changes/);
 a.match(latest,/Cyclone: It no longer ignores chilled ground/);
 a.match(latest,/The Vermin Lord: Fixed a bug/);
 a.match(latest,/Act 6 finale: The fight now grants Flask Charges between phases/);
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
 a.equal(await p.evaluate(()=>document.activeElement.href),'https://pathofexile2.com/community/post/15301');
 a.ok(await p.evaluate(()=>{const l=document.activeElement,b=l.getBoundingClientRect(),y=Math.max(0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));return b.top>=y-.5&&b.bottom<=innerHeight+.5&&l.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2));}),'official link visible');
 a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),'no History overflow');
 await p.goBack();await p.waitForFunction(()=>document.activeElement?.hasAttribute('data-patch-100c-hotfix-link'));
 await p.goForward();await p.waitForFunction(id=>document.activeElement?.id===id,h);
 a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),'no History overflow after Forward');
 console.log('PASS',engine,width,height,'exact Hotfix 4, earlier Hotfix 3 and Hotfix 2, and original crash-only note/no overflow, source visible, Back/Forward and dated patch separation');
 }finally{await p.close();}
}}finally{await b.close();}})().catch(err=>{console.error(err);process.exitCode=1;});
