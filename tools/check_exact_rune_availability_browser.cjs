'use strict';
const assert=require('node:assert/strict'), engine=process.env.GUIDE_BROWSER||'chromium';
const home=new URL('/',process.argv[2]).href, pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:850}});
  await p.route('**/*',r=>r.request().url().startsWith(home)?r.continue():r.abort());
  const open=async id=>{
   await p.goto(home+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const q=p.locator('[id="item-panel-'+id+'"]');await q.waitFor();
   await q.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});return q;
  };
  for(const [id,effect,change] of [
   ['warding-rune-of-equinox',/Mana Recovery from Regeneration also applies to Runic Ward[\s\S]*20% increased Runic Ward Regeneration Rate if you’ve dealt a Critical Hit Recently/,/from 40% less to 60% less/],
   ['astrid-s-creativity',/Can have 1 additional Crafted Modifier/,/Now Socket-Bound/],
   ['thrud-s-might',/Can roll Destruction modifiers/,/No longer increases the magnitude of Speed or Critical modifiers/]
  ]){
   const q=await open('socketable:'+id+':regular');
   assert.match(await q.locator('[data-reviewed-properties]').innerText(),effect,id);
   const note=q.getByText('Documented change',{exact:true}).locator('xpath=following-sibling::dd[1]');
   assert.match(await note.innerText(),change,id);
   assert.match(await note.getByRole('link').getAttribute('href'),/^https:\/\/pathofexile2\.com\/community\/post\/683\/comment\/1494/);
   assert.equal(await q.locator('[data-perfect-vision-removal]').count(),0);
  }
  const perfect=await open('socketable:perfect-vision-rune:regular');
  const note=perfect.locator('[data-perfect-vision-removal]');
  assert.match(await note.innerText(),/can no longer be obtained in 1\.0/);
  assert.match(await note.locator('a').getAttribute('href'),/\/community\/post\/683\/comment\/1494#:/);
  const old=perfect.locator('[data-item-historical-ranges]');
  assert.equal(await old.locator('summary').innerText(),'Older socket effects (0.5.5.10)');
  assert.equal(await old.getAttribute('open'),null);
  assert.equal(await perfect.locator('[data-reviewed-properties],[data-item-current-socket-effects]').count(),0);
  for(const prefix of ['greater-','lesser-','']){
   const q=await open('unclassified:'+prefix+'vision-rune:regular');
   const filter=q.getByRole('link',{name:'Read GGG filter notice ↗',exact:true});
   await filter.waitFor();
   assert.match(await q.innerText(),/Name removed from the 1\.0 loot filter\./);
   assert.match(await filter.getAttribute('href'),/^https:\/\/pathofexile2\.com\/news\/1420(?:#|$)/);
   assert.equal(await q.locator('[data-perfect-vision-removal],[data-item-current-socket-effects]').count(),0);
  }
  const merit=await open('unique:merit-of-service:regular');
  const history=merit.locator('[data-item-historical-source-block]').filter({hasText:'fell from 30–50%'});
  assert.match(await history.innerText(),/In 0\.3\.0, increased Block Chance fell from 30–50% to 20–25%\. Existing copies could be updated with a Divine Orb/);
  assert.equal(await merit.locator('[data-historical-withdrawal],[data-current-projected-tooltip]').count(),0);
  await p.close();console.log('PASS',engine,width,'three exact current Runes, all four Vision tiers and historical Merit only');
 }}finally{await b.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
