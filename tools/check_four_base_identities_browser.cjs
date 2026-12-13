'use strict';
// Base names are the only evidence taken from these Unique notes.
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const type=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['threaded-shoes','Threaded Shoes','Beetlebite',[['Dexterity required','14'],['Intelligence required','14'],['Base Evasion','35'],['Base Energy Shield','15']]],
 ['knight-armour','Knight Armour','Irongrasp',[['Strength required','41'],['Dexterity required','41'],['Base Armour','195'],['Base Evasion','176']]],
 ['buckled-wraps','Buckled Wraps','Killjoy',[['Dexterity required','32'],['Intelligence required','32'],['Base Evasion','58'],['Base Energy Shield','19']]],
 ['totemic-greatclub','Totemic Greatclub','Marohi Erqi',[['Strength required','89'],['Base Physical Damage','71–96'],['Base Critical Hit Chance','5%'],['Attacks per second','1.10'],['Fixed implicit','Warcries Empower one additional Attack.']]]
];
(async()=>{
 const browser=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
 try{
  for(const width of [320,390]){
   const page=await browser.newPage({viewport:{width,height:780},hasTouch:true,isMobile:engine!=='firefox',reducedMotion:'reduce'});
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   for(const [slug,name,subject,points]of cases){
    const id='base:'+slug+':regular';
    await page.goto(base+'#item='+encodeURIComponent(id));
    const row=page.locator('button[data-item-id="'+id+'"]').locator('..');
    const panel=page.getByRole('region',{name:name+' item details',exact:true});
    const identity=panel.locator('[data-base-identity]');
    await identity.waitFor();
    assert.match(await row.locator(':scope > p').first().innerText(),/1\.0 · Partial properties$/);
    assert.equal(await row.locator('[data-patch-origin],[data-reviewed-properties] a').count(),0);
    assert.equal(await identity.innerText(),'GGG 1.0 · Base named for '+subject+' ↗ Ordinary acquisition not verified.');
    const link=identity.locator('a');
    assert.equal(await link.innerText(),'GGG 1.0 · Base named for '+subject+' ↗');
    const url=new URL(await link.getAttribute('href'));
    assert.equal(url.origin,'https://pathofexile2.com');
    assert.match(url.pathname,/^\/community\/post\/683(?:\/comment\/1831)?$/);
    assert.ok(decodeURIComponent(url.hash).includes(subject));
    assert.match(await panel.locator('[data-reviewed-properties] h4').innerText(),/Steam Windows build 27351993$/);
    assert.deepEqual(await panel.locator('dt').evaluateAll(ds=>ds.map(d=>[d.textContent,d.nextElementSibling.textContent])),points);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   assert.deepEqual(errors,[]);await page.close();
   console.log('PASS',engine,width,'four ordinary identities and seven separate Steam attributes');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
