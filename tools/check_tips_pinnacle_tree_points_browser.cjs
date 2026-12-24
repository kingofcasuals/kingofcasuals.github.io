'use strict';
const A=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),base=new URL('/',process.argv[2]).href;
const leagueCopy='Running a League Pinnacle Boss for points? Budget three points for that league’s Atlas tree, not six. This change doesn’t apply to Expedition.';
const coreCopy='It takes 75 points to fill the Core Atlas tree in 1.0. Get them from marked Fortress maps or Atlas quest objectives. There are more points available than you need, so you can leave most Fortress maps for later. The old automatic Fortress completion mechanic is gone.';
const ggg='https://pathofexile2.com/community/post/683#:~:text=Defeating%20League%20Pinnacle%20Bosses%20now%20award';
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const [width,height] of [[320,568],[390,780],[1920,1080]]){
  const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});
  try{
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#page=tips');
   if(width<400)await p.addStyleTag({content:'html{font-size:200%!important}'});
   const tips=p.locator('#page-tips.active');
   const card=tips.locator('.starter-card').filter({has:p.getByRole('heading',{name:'Budget three points, not six',exact:true,includeHidden:true})});
   const section=card.locator('xpath=ancestor::details[1]'),summary=section.locator('summary');
   await summary.press('Enter');
   await card.locator('p').first().waitFor();
   A.equal((await card.locator('p').first().innerText()).trim(),leagueCopy);
   const previous=card.locator('xpath=preceding-sibling::article[1]');
   A.equal((await previous.locator('p').first().innerText()).trim(),coreCopy);
   A.equal(await card.getByRole('link').getAttribute('href'),ggg);
   const hideout=p.locator('#tip-101-hideout-restart');
   await hideout.waitFor();
   A.match(await hideout.innerText(),/Can’t load into your hideout after 1[.]0[.]1[?] Restart the game[.] GGG confirmed the fix on Dec[.] 23[.]/);
   const support=hideout.getByRole('link',{name:'GGG support update ↗',exact:true});
   A.equal(await support.getAttribute('href'),'https://www.reddit.com/r/PathOfExile2/comments/1ys4y16/comment/19uktttaeqc5g/?context=3');
   A.equal(await support.getAttribute('target'),'_blank');
   A.equal(await support.getAttribute('rel'),'noopener noreferrer');
   A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   console.log('PASS',engine,width,'Tips keyboard disclosure, distinct league points, unchanged Core Atlas and exact source');
  }finally{await p.close();}
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
