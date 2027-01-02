const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const base=new URL("/",process.argv[2]);
const at=Date.parse;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});
 try{
  for(const [width,height,timezoneId] of [[320,640,"Pacific/Honolulu"],[1366,768,"Europe/Paris"]]){
   const p=await browser.newPage({viewport:{width,height},timezoneId});
   try{
    await p.route("**/*",route=>new URL(route.request().url()).origin===base.origin?route.continue():route.abort());
    const before="2026-12-11T18:59:59.000Z";
    await p.clock.install({time:new Date(before)});
    await p.clock.pauseAt(new Date(before));
    await p.goto(base.href,{waitUntil:"domcontentloaded"});
    await p.locator("#page-overview.active").waitFor();
    const state=()=>p.evaluate(()=>({
     game:Array.from(document.querySelectorAll("#game-countdown [data-part]"),n=>n.textContent).join(":"),
     gameHidden:document.querySelector("#game-countdown").hidden,
     gameDisplay:getComputedStyle(document.querySelector("#game-countdown")).display,
     gameRects:document.querySelector("#game-countdown").getClientRects().length,
     stream:Array.from(document.querySelectorAll("#comeback-countdown [data-part]"),n=>n.textContent).join(":"),
     league:document.querySelector("#game-clock-label").textContent,
     gameStatus:document.querySelector("#game-clock-status").textContent,
     gameLocal:document.querySelector("#local-launch").textContent,
     gameAria:document.querySelector("#game-countdown").getAttribute("aria-label"),
     streamLabel:document.querySelector("#comeback-local").textContent,
     streamStatus:document.querySelector("#comeback-clock-status").textContent,
     streamAria:document.querySelector("#comeback-countdown").getAttribute("aria-label"),
     live:[...document.querySelectorAll(".clock-digits[role=timer]")].map(n=>n.getAttribute("aria-live")),
     bottom:document.querySelector(".home-entry-box:nth-child(2)").getBoundingClientRect().bottom,
     pageWidth:document.documentElement.scrollWidth,
    }));
    let a=await state();
    assert.equal(a.game,"00:00:00:01");
    assert.equal(a.gameHidden,false);assert.equal(a.gameDisplay,"grid");assert.ok(a.gameRects>0);
    assert.equal(a.league,"PoE 2 · 1.0 Launch");
    assert.equal(a.gameStatus,"Until scheduled launch · free-to-play");
    assert.match(a.gameAria,/until the scheduled/i);
    assert.equal(a.streamLabel,"Mon · 7 p.m. CT");
    assert.equal(a.streamStatus,"Return week · planned");
    assert.deepEqual(a.live,["off","off"]);
    assert.ok(a.bottom<=height&&a.pageWidth<=width+1,JSON.stringify(a));
    await p.clock.runFor(1000);
    a=await state();
    assert.equal(a.game,"00:00:00:01",'elapsed clock does not advance at the launch boundary');
    assert.equal(a.gameHidden,true);assert.equal(a.gameDisplay,"none");assert.equal(a.gameRects,0);
    assert.equal(a.league,"Conquerors of Wraeclast");
    assert.equal(a.gameStatus,"Launched");
    assert.equal(a.gameLocal,"Dec 11 · 1 p.m. CT");
    assert.match(a.gameAria,/until the scheduled/i);
    await p.clock.runFor(1000);
    a=await state();
    assert.equal(a.game,"00:00:00:01");assert.equal(a.gameHidden,true);assert.equal(a.gameDisplay,"none");assert.equal(a.gameRects,0);
    assert.equal(a.league,"Conquerors of Wraeclast");assert.equal(a.gameStatus,"Launched");assert.equal(a.gameLocal,"Dec 11 · 1 p.m. CT");
    const probes=[
     ["2026-12-15T00:59:59Z","2026-12-15T01:00:00Z","2026-12-15T09:00:00Z",false,true], // Monday opening night
     ["2026-12-15T01:00:00Z","2026-12-15T01:00:00Z","2026-12-15T09:00:00Z",true,true],
     ["2026-12-20T08:59:59Z","2026-12-20T01:00:00Z","2026-12-20T09:00:00Z",true,true],
     ["2026-12-20T09:00:00Z","2026-12-21T01:00:00Z","2026-12-21T09:00:00Z",false,true], // Return-week Sunday is planned
     ["2026-12-21T08:59:59Z","2026-12-21T01:00:00Z","2026-12-21T09:00:00Z",true,true],
     ["2026-12-21T09:00:00Z","2026-12-23T01:00:00Z","2026-12-23T09:00:00Z",false,false], // Monday off, next Tue
     ["2026-12-24T08:59:59Z","2026-12-24T01:00:00Z","2026-12-24T09:00:00Z",true,false], // Wed into Thu before holiday hours
     ["2026-12-25T06:00:00Z","2026-12-26T01:00:00Z","2026-12-26T09:00:00Z",false,false], // Friday regular schedule
     ["2026-12-26T00:59:59Z","2026-12-26T01:00:00Z","2026-12-26T09:00:00Z",false,false],
     ["2026-12-26T01:00:00Z","2026-12-26T01:00:00Z","2026-12-26T09:00:00Z",true,false],
     ["2026-12-26T02:51:00Z","2026-12-26T01:00:00Z","2026-12-26T09:00:00Z",true,false], // Dec 25 8:51 p.m. Central
     ["2026-12-26T05:59:59Z","2026-12-26T01:00:00Z","2026-12-26T09:00:00Z",true,false],
     ["2026-12-26T06:00:00Z","2026-12-26T01:00:00Z","2026-12-26T09:00:00Z",true,false], // Friday continues after midnight Central
     ["2026-12-26T09:00:00Z","2026-12-27T01:00:00Z","2026-12-27T09:00:00Z",false,false],
     ["2026-12-27T08:59:59Z","2026-12-27T01:00:00Z","2026-12-27T09:00:00Z",true,false], // Saturday into Sunday
     ["2026-12-27T09:00:00Z","2026-12-30T01:00:00Z","2026-12-30T09:00:00Z",false,false], // Sunday/Monday off
     ["2027-03-14T07:59:59Z","2027-03-14T01:00:00Z","2027-03-14T08:00:00Z",true,false], // Spring gap makes window seven hours
     ["2027-03-14T08:00:00Z","2027-03-17T00:00:00Z","2027-03-17T08:00:00Z",false,false],
     ["2027-11-07T08:59:59Z","2027-11-07T00:00:00Z","2027-11-07T09:00:00Z",true,false], // Fall fold makes window nine hours
     ["2027-11-07T09:00:00Z","2027-11-10T01:00:00Z","2027-11-10T09:00:00Z",false,false],
    ];
    for(const [time,start,end,inWindow,returnWeek] of probes){
     const now=at(time);
     assert.deepEqual(await p.evaluate(now=>scheduledStream(now),now),{start:at(start),end:at(end),inWindow,returnWeek},time);
     await p.evaluate(now=>renderClocks(now),now);
     const b=await state();
     assert.equal(b.gameHidden,true,time);assert.equal(b.gameDisplay,"none",time);assert.equal(b.gameRects,0,time);assert.equal(b.game,"00:00:00:01",time);
     assert.equal(b.gameStatus,"Launched",time);assert.equal(b.gameLocal,"Dec 11 · 1 p.m. CT",time);
     assert.equal(b.streamStatus,inWindow?"Scheduled window · check Twitch":returnWeek?"Return week · planned":"Next scheduled stream",time);
     assert.match(b.streamAria,inWindow?/approximate end/:/next scheduled/);
     if(time==="2026-12-26T02:51:00Z"){
      assert.equal(b.streamLabel,"Scheduled to ~3 a.m. CT");
      assert.equal(b.stream,"00:06:09:00");
      assert.deepEqual(b.live,["off","off"]);
     }
     assert.ok(b.bottom<=height&&b.pageWidth<=width+1,JSON.stringify({time,width,height,...b}));
    }
    for(const [time,until] of [["2026-12-24T09:00:00Z","2026-12-25T06:00:00Z"],["2026-12-25T05:59:59Z","2026-12-25T06:00:00Z"]]){
     const now=at(time);
     assert.deepEqual(await p.evaluate(now=>scheduledStream(now),now),{holiday:true,nextStart:at("2026-12-26T01:00:00Z"),until:at(until)});
     await p.evaluate(now=>renderClocks(now),now);
     const b=await state();
     assert.equal(b.gameHidden,true,time);assert.equal(b.gameDisplay,"none",time);assert.equal(b.gameRects,0,time);assert.equal(b.game,"00:00:00:01",time);
     assert.equal(b.gameStatus,"Launched",time);assert.equal(b.gameLocal,"Dec 11 · 1 p.m. CT",time);
     assert.equal(b.streamLabel,"Holiday hours TBD");
     assert.equal(b.stream,"--:--:--:--");
     assert.equal(b.streamStatus,"Next regular: Fri · 7 p.m. CT");
     assert.match(b.streamAria,/Holiday stream hours to be announced/);
     assert.ok(b.bottom<=height&&b.pageWidth<=width+1,JSON.stringify({time,width,height,...b}));
    }
    const streamInfo=p.locator(".home-stream-details");
    await streamInfo.locator("summary").click();
    assert.match(await streamInfo.innerText(),/Tuesday–Saturday, 7 p\.m\. to around 3 a\.m\. Central/);
    assert.match(await streamInfo.innerText(),/Check Twitch to see if I’m on/);
    assert.equal(await streamInfo.locator('a[href*="20261215T010000Z"]').count(),0,"Opening-night reminder has expired");
    assert.doesNotMatch(await streamInfo.innerText(),/Holiday hours TBD|December 24 and 25|still to be announced/i);
    assert.equal(await streamInfo.getByRole("link",{name:/Watch \/ follow/}).getAttribute("href"),"https://www.twitch.tv/emp1241");
    await p.goto(base.href+"#page=tips");
    const tips=p.locator("#page-tips.active #original-launch-reference");
    await tips.waitFor();
    assert.match(await tips.textContent(),/Free to play at 1.0. No Early Access purchase needed/);
    assert.match(await tips.textContent(),/Dec 19 at 4:59 a.m./);
    assert.match(await tips.textContent(),/Dec 26 at 4:59 a.m./);
    await tips.locator(":scope > summary").press("Enter");
    const signup=tips.locator("#tip-launch-cosmetic-signup");
    await signup.waitFor({state:"visible"});
    const launchCosmetics=await signup.innerText();
    assert.match(launchCosmetics,/Registration has closed\. If you signed up and confirmed your email, watch for one code for both cosmetics\. On Dec 23 \(Central\), GGG staff said reward emails were going out in batches\./);
    assert.doesNotMatch(launchCosmetics,/hasn’t announced|everyone (?:is eligible|has received)|guaranteed|already redeemed|all (?:codes|emails) (?:have been sent|are delivered)/i);
    const existing=signup.getByRole("link",{name:"GGG’s launch update ↗",exact:true});
    const staff=signup.getByRole("link",{name:"GGG staff update ↗",exact:true});
    assert.equal(await existing.getAttribute("href"),"https://store.steampowered.com/news/app/2694490/view/561424071056687771");
    assert.equal(await staff.getAttribute("href"),"https://www.reddit.com/r/PathOfExile2/comments/1ys8768/comment/19ukxci1he3mo/");
    assert.equal(await staff.getAttribute("target"),"_blank");
    assert.equal(await staff.getAttribute("rel"),"noopener noreferrer");
    for(const url of ["https://pathofexile2.com/community/post/93","https://pathofexile2.com/community/post/995","https://www.twitch.tv/drops/inventory"]){
     assert.equal(await tips.locator('a[href="'+url+'"]').count(),1,url);
    }
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await p.goto(base.href+"#patch=1.0.0");
    const current=p.locator("#page-p100.active");
    const timeline=current.locator("#release-timeline"),newest=timeline.locator(".release-current"),patch=current.locator("#ver-p100");
    await newest.getByRole("heading",{name:/^1[.]0[.]1 ·/}).waitFor();
    assert.equal(await newest.locator(".release-date").innerText(),"Released: Dec 23, 2026");
    assert.equal(await patch.inputValue(),"1.0.0");
    const previous=timeline.locator(".release-previous");
    await previous.locator("summary").press("Enter");
    const launch=previous.getByRole("button",{name:/1[.]0[.]0 · Full Release/});
    await launch.waitFor();
    assert.match(await launch.innerText(),/Released: Dec 11, 2026/);
    assert.equal(await launch.getByText("English copy dated: Dec 7, 2026",{exact:true}).count(),1);
    await newest.getByRole("button",{name:"View newest patch",exact:true}).press("Enter");
    assert.equal(await patch.inputValue(),"1.0.1");
    assert.equal(new URL(p.url()).hash,"#patch=1.0.1");
    const currentRows=current.locator('#container-p100 .entry-row');
    await currentRows.first().waitFor();
    assert.equal(await currentRows.first().getAttribute('data-eid'),'p101-hf10-enemy-veteran-elite-bonuses');
    const currentPager=current.locator('#container-p100 .result-pager').first();
    await currentPager.getByRole('button',{name:'Next →',exact:true}).press('Enter');
    await current.locator('[data-eid="p101-sup-new-toxic-residue"]').waitFor();
    assert.equal(await currentRows.first().getAttribute('data-eid'),'p101-hf3-instance-crash');
    await currentPager.getByRole('button',{name:'← Previous',exact:true}).press('Enter');
    assert.equal(await currentRows.first().getAttribute('data-eid'),'p101-hf10-enemy-veteran-elite-bonuses');
    await launch.press("Enter");
    assert.equal(await patch.inputValue(),"1.0.0");
    assert.equal(new URL(p.url()).hash,"#patch=1.0.0");
    const notice=current.locator("#home-coverage-notice");
    assert.doesNotMatch(await notice.textContent(),/indexed release is scheduled/);
    assert.equal(await notice.getByRole("link",{name:"Release details ↗"}).getAttribute("href"),"https://pathofexile2.com/news/1758");
    console.log("PASS event clocks, official release, and 1.0 logistics",width,height,timezoneId);
   }finally{await p.close();}
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
