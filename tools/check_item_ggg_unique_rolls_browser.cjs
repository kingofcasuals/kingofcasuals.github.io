'use strict';
const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{
 for(const width of [390,1920]){
  const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  page.setDefaultTimeout(10000);
  const open=async(key,name,expected)=>{
   await page.goto(base+'#item='+encodeURIComponent('unique:'+key+':regular'));
   const pane=page.getByRole('region',{name:name+' item details',exact:true});
   const value=pane.getByText(/^1\.0 patch notes: /).first();
   await value.waitFor();
   assert.match(await value.innerText(),expected);
   assert.match(await value.getByRole('link',{name:'Read official source ↗',exact:true}).getAttribute('href'),/^https:\/\/pathofexile2\.com\/community\/post\/683#:~:text=/);
   assert.equal(await pane.locator('[data-item-base-observation]').count(),0);
   return pane;
  };
  await page.goto(base+'#item='+encodeURIComponent('unique:headhunter:regular'));
  const head=page.getByRole('region',{name:'Headhunter item details',exact:true});
  await head.locator('[data-current-unique-patch] > summary').press('Enter');
  assert.equal(await head.locator('[data-item-base-observation]').count(),0);
  await head.getByText(/lower rolls to older copies/).waitFor();
  const corruption=head.getByText(/^Corrupting Headhunter can grant an enchantment that swaps one specific stolen modifier for another\./);
  await corruption.waitFor();
  assert.equal(await corruption.getByRole('link',{name:'Read official source ↗',exact:true}).getAttribute('href'),'https://pathofexile2.com/community/post/683#:~:text=Rebalanced%20Unique%20item%3A%20Headhunter');
  assert.doesNotMatch(await corruption.innerText(),/Divine Orb|drop rate/i);
  assert.equal(await head.getByText(/^A Divine Orb can apply the new, lower rolls to older copies\./).count(),1);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const archive=head.locator('[data-item-before-comparison]');
  assert.equal(await archive.getAttribute('open'),null);
  await archive.locator('summary').press('Enter');
  assert.match(await archive.getByText('Strength',{exact:true}).locator('+ dd').innerText(),/^20–40 points/);
  await open('briskwrap','Briskwrap',/60–100% increased Evasion.*25% chance to gain a Frenzy Charge/);
  await open('pragmatism','Pragmatism',/\+1–3 Charm Slots.*prevents normal Charm use/);
  const the=await open('the-adorned','The Adorned',/13–127%.*Corrupted Magic Jewels; 3–29%.*Corrupted Rare Jewels/);
  assert.equal(await the.locator('[data-item-historical-ranges]').count(),0);
  const variant=the.locator('[data-adorned-variant-scope]');await variant.waitFor();
  assert.match(await variant.innerText(),/^The Magic Jewel range is the regular roll[.] The Rare Jewel range belongs to a separate Cultivated outcome, not a second regular modifier[.]/);
  assert.deepEqual(await variant.locator('a').evaluateAll(links=>links.map(link=>link.href)),
   ['https://vaal.tools/uniques/the_adorned/','https://poe2db.tw/us/The_Adorned']);
  assert.equal(await the.getByText(/^A Divine Orb can update those rolls on older copies[.]/).count(),1);
  assert.doesNotMatch(await variant.innerText(),/Divine Orb|guaranteed/);
  for(const other of [head])assert.equal(await other.locator('[data-adorned-variant-scope]').count(),0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.close();
 }
 }finally{await browser.close();}
 console.log('PASS',engine,'390 and 1920: current official Unique stats, copy policy, exact source and separate former values');
})().catch(e=>{console.error(e);process.exitCode=1;});
