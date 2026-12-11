const a=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=new URL('/#skill-synergy',process.argv[2]).href;
const rows=[
 ['atziris-contempt','shattering-spite','spear','Shattering Spite',/cannot|does not lodge its own lances/i,/0\.45 seconds added to attack time/],
 ['the-ordained','righteous-descent','spear','Righteous Descent',/consume a nearby Fragment of Divinity/,/2\.5 seconds added to attack time/],
 ['fury-of-the-king','molten-crash','talisman','Molten Crash',/consumes Rage to make additional fissures/,/0\.65 seconds added to attack time/],
 ['nightfall','soaring-midnight','armoured-shield','Soaring Midnight',/While the shield is in flight, the skill becomes Embrace the Fall/,/1\.5 seconds base attack time for Embrace the Fall/]
];
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});try{
 for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:850}});page.setDefaultTimeout(8000);
  await page.route('**/*',r=>r.request().url().startsWith(new URL('/',url).href)?r.continue():r.abort());
  await page.goto(url);await page.locator('#skill-synergy-picker[open]').waitFor();
  const q=id=>page.locator('#synergy-'+id), m=q('weapon'),s=q('swap'),k=q('skill'),r=q('result');
  for(const [item,key,generic,skill,...proofs] of rows){
   const option=k.locator('option[value="picker-'+key+'"]');
   await m.selectOption(generic);a.equal(await option.count(),0);
   await m.selectOption(item);a.equal(await option.textContent(),skill);
   await k.selectOption('picker-'+key);
   for(const proof of proofs)a.match(await r.innerText(),proof);
   a.ok(await r.getByRole('link',{name:'Skill card (PoE2DB) ↗',exact:true}).isVisible());
   a.ok(await r.getByRole('link',{name:'GGG 1.0 patch notes ↗',exact:true}).isVisible());
   a.match(await r.locator('[data-weapon-result]').innerText(),/^Set 1/);
   await s.selectOption(item);await m.selectOption(generic);
   a.equal(await option.textContent(),skill+' (Set 2 needed)');a.equal(await k.inputValue(),'picker-'+key);
   a.match(await q('status').innerText(),/Set 2: switch to/);
   await s.selectOption('');a.equal(await option.count(),0);a.equal(await k.inputValue(),'');
  }
  a.equal(await k.locator('option[value="picker-embrace-the-fall"]').count(),0);
  console.log('PASS '+width+'px four exact item-only options, generic negatives, swap, stage qualification and source links');
  await page.close();
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
