'use strict';
const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{
 for(const width of [390,1920]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  p.setDefaultTimeout(8000);
  const urls=[];
  await p.route('**/*',r=>{
   if(!r.request().url().startsWith(base))return r.abort();
   urls.push(r.request().url().slice(base.length));return r.continue();
  });
  await p.goto(base,{waitUntil:'networkidle'});
  assert.ok(!urls.some(s=>s.startsWith('data/item-catalogue/')));
  const open=async(id,name)=>{
   await p.goto(base+'#item='+encodeURIComponent(id));
   const panel=p.getByRole('region',{name:name+' item details',exact:true});
   await panel.waitFor();
   return panel;
  };
  const label='Older stats named in the 1.0 patch notes';
  const comparison=async(panel)=>{
   const box=panel.locator('[data-item-before-comparison]');
   await box.getByText(label,{exact:true}).waitFor();
   assert.equal(await box.getAttribute('open'),null);
   await box.locator('summary').click();
   const a=box.getByRole('link',{name:'GGG patch comparison ↗',exact:true});
   await a.waitFor();
   assert.match(await a.getAttribute('href'),/^https:\/\/pathofexile2\.com\/community\/post\/683#:~:text=/);
   return box;
  };
  const head=await open('unique:headhunter:regular','Headhunter');
  await head.locator('[data-current-unique-patch] > summary').press('Enter');
  const old=await comparison(head);
  for(const name of ['Strength','Dexterity']){
   assert.match(await old.getByText(name,{exact:true}).locator('+ dd').innerText(),/^20–40 points/);
  }
  assert.equal(await head.locator('[data-item-historical-ranges],[data-item-base-observation]').count(),0);
  const dome=await comparison(await open('unique:the-brass-dome:regular','The Brass Dome'));
  await dome.getByText(/−5–−1%/).waitFor();
  const beetle=await open('unique:beetlebite:regular','Beetlebite');
  await beetle.getByText(/^16 Read official source/).first().waitFor();
  const beetleOld=await comparison(beetle);
  assert.match(await beetleOld.getByText('Required level',{exact:true}).locator('+ dd').innerText(),/^52 character level/);
  await beetleOld.getByText(/^100%/).waitFor();
  const radiant=await comparison(await open('unique:radiant-grief:regular','Radiant Grief'));
  await radiant.getByText(/^15–25%/).waitFor();
  assert.doesNotMatch(await radiant.innerText(),/30–50%/);
  const sun=await open('unique:sunsplinter:regular','Sunsplinter');
  const copy=sun.locator('[data-item-weapon-by-copy] li');
  await copy.first().waitFor();
  assert.deepEqual(await copy.allTextContents(),[
   'Fire, Cold and Lightning Skills receive +2/+1/+1 levels at random, one bonus per element.',
   'Maximum Fire, Cold and Lightning Resistances receive +1%, +2% and +3%, one value per element.'
  ]);
  assert.doesNotMatch(await sun.innerText(),/\+3\/\+2\/\+1/);
  const sunNotes=sun.locator('[data-item-official-changes]');
  await sunNotes.getByText(/GGG rebalanced how the three Skill level bonuses are distributed/).waitFor();
  assert.doesNotMatch(await sunNotes.innerText(),/\+2\/\+1\/\+1/);
  const sunOld=await comparison(sun);
  assert.equal(await sunOld.getByRole('link').getAttribute('href'),'https://pathofexile2.com/community/post/683#:~:text=Sunsplinter');
  assert.match(await sunOld.innerText(),/\+3\/\+2\/\+1 levels/);
  assert.doesNotMatch(await sunOld.innerText(),/\+2\/\+1\/\+1|Resistances receive/);
  const spear=await open('base:bladed-spear:regular','Bladed Spear');
  assert.equal(await spear.locator('[data-item-before-comparison]').count(),0);
  await spear.getByRole('heading',{name:'Base stats from the 1.0.0.2 game files'}).waitFor();
  await spear.getByText('Older base stats (0.5.5.10)',{exact:true}).waitFor();
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.ok(urls.some(s=>/^data\/item-catalogue\/unique--headhunter--regular\.[a-f0-9]{64}\.json$/.test(s)));
  assert.ok(!urls.some(s=>s.includes('item-before-1.0-comparisons.json')));
  await p.close();
  console.log('PASS',engine,width,'GGG before-1.0 values, exact identity, source, cutoff, and separation from both builds');
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
