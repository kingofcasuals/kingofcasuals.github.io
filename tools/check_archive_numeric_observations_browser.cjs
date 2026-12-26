'use strict';
const a=require('node:assert/strict'), {createHash}=require('node:crypto');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const start=new URL('/',process.argv[2]).href;
const old=process.env.KOC_ARCHIVE_BASELINE==='1';
const textOnly=[
 'p050-sup-1','p050-sup-1-expand','p050-sup-1-rage-i','p050-sup-1-rage-ii','p050-sup-1-rage-iii',
 'p050-sup-1-advancing-storm','p050-sup-1-morgana-s-tempest','p050-sup-1-minion-splash-i','p050-sup-1-minion-splash-ii',
 'p050-uni-1','p050-uni-1-eonyr-s-thunder','p050-uni-1-medved-s-felling','p050-uni-1-m-rrigan-s-insight',
 'p050-uni-1-uhtred-s-rite','p050-uni-1-vruun-s-inevitability'
].sort();
const numericOld=[
 'p050-sup-2-infernal-legion-iii','p050-sup-2-overextend','p050-sup-2-shock-conduction-ii','p050-sk-2-pounce',
 'p050-sk-2-lightning-arrow','p050-sk-1-spell-totem','p050-sk-1-mirage-archer','p050-sk-1-mirage-deadeye',
 'p050-uni-1-uhtred-s-constellation'
].sort();
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
(async()=>{
 const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const [w,h] of [[390,844],[1920,1080]]){
   const p=await b.newPage({viewport:{width:w,height:h},isMobile:w<900&&engine!=='firefox',hasTouch:w<900,reducedMotion:'reduce'});
   const pageErrors=[];
   p.on('pageerror',err=>pageErrors.push(err.message));
   try{
    await p.route('**/*',r=>r.request().url().startsWith(start)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
    await p.goto(start+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
    const q=p.locator('#search-global'),scope=p.locator('#source-global'),cat=p.locator('#cat-global');
    const id=(x)=>p.locator('#container-global .entry-row[data-eid="'+x+'"]');
    await cat.selectOption('Support Gems');
    await q.fill('Advancing Storm');
    const counts=await p.evaluate(()=>{
      const rows=DATA.entries, all=rows.map(r=>r.id).sort(), official=rows.filter(checkedGemNumbers).map(r=>r.id).sort();
      const supported=rows.concat([...steamSearchRows.values()]).filter(r=>r.ver==='1.0.0'&&['Skills','Support Gems'].includes(r.cat));
      const any=rows.filter(anyVersionGemNumbers).map(r=>r.id).sort();
      const cohort=rows.filter(r=>r.ver==='0.5.0'&&Object.hasOwn(OBSERVED_CLIENT_050,r.id));
      return {all,official,any,exactCurrent:supported.map(r=>[r.id,Boolean(checkedGemNumbers(r)),Boolean(anyVersionGemNumbers(r))]).sort(),
       cohort:cohort.map(r=>r.id).sort(),admitted:cohort.filter(anyVersionGemNumbers).map(r=>r.id).sort()};
    });
    a.deepEqual(counts.cohort,[...numericOld,...textOnly].sort());
    a.deepEqual(counts.admitted,old?counts.cohort:numericOld,'old prose-only observations are not numbers');
    const adv=id('p050-sup-1-advancing-storm');
    a.equal(await adv.count(),1,'normal Search retains Advancing Storm');
    const opener=adv.getByRole('button',{name:'Details for Advancing Storm, Patch 0.5.0',exact:true});
    a.equal(await id('cs101-advancing-storm').getByRole('button',{name:'Details for Advancing Storm, From 1.0.1 game data',exact:true}).count(),1);
    await opener.press('Enter');
    const details=adv.locator('.entry-detail');
    const fromOld=details.locator('details').filter({hasText:'From the May 30 game files'});
    await fromOld.locator('summary').press('Enter');
    a.match(await fromOld.innerText(),/A supported storm starts at the user and moves toward the target; rate not stated/);
    await p.goBack({waitUntil:'commit'});
    await details.waitFor({state:'hidden'});
    await p.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Details for Advancing Storm, Patch 0.5.0');
    a.equal(await q.inputValue(),'Advancing Storm');
    await scope.selectOption('ALL_NUMBERS');
    a.equal(await adv.count(),Number(old),'real Any version route matches the data rule');
    await scope.selectOption('NUMERIC');
    a.equal(await adv.count(),0,'not an official number');
    await scope.selectOption('ALL_NUMBERS');
    await q.fill("Uhtred's Constellation");
    const con=id('p050-uni-1-uhtred-s-constellation');
    a.equal(await con.count(),1,'real quantity in historical prose remains discoverable');
    await con.locator('.toggle-label').press('Enter');
    await con.getByText('From the May 30 game files',{exact:true}).press('Enter');
    a.match(await con.locator('.entry-detail').innerText(),/gain 2 additional cooldown uses/);
    await p.goBack({waitUntil:'commit'});
    await con.locator('.entry-detail').waitFor({state:'hidden'});
    await cat.selectOption('Skills');await scope.selectOption('NUMERIC');await q.fill('Pounce');
    const pounce=id('p050-sk-2-pounce');
    a.equal(await pounce.count(),1,'official 0.5.0 profile still independently qualifies');
    await scope.selectOption('ALL_NUMBERS');
    a.equal(await pounce.count(),1,'official Pounce remains in Any version');
    a.deepEqual(pageErrors,[]);
    const report={engine,w,all:digest(counts.all),official:digest(counts.official),current:digest(counts.exactCurrent),any:counts.any,admitted:counts.admitted};
    console.log(JSON.stringify(report));
    console.log('PASS',engine,w,old?'existing Any-version issue reproduced':'15 archive prose-only entries excluded; normal Search, Uhtred, Pounce, Back/focus preserved');
   }finally{await p.close();}
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
