'use strict';
// Real CORS/HTTPS browser smoke; deliberately not part of offline fixtures.
const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cache='https://raw.githubusercontent.com/kingofcasuals/kingofcasuals.github.io/faction-cache';
(async()=>{
 const browser=await pw.chromium.launch({channel:'chromium'});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  // No response mocking: all archive responses are the actual public GitHub URL.
  const response=page.waitForResponse(r=>r.url()===cache+'/latest.json');
  await page.goto(base+'faction-war/');
  const latest=await response;assert.equal(latest.status(),200);
  assert.equal(latest.headers()['access-control-allow-origin'],'*');
  const frame=JSON.parse(await latest.text());
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('GitHub cache'));
  assert.ok(!((await page.locator('#status').innerText()).includes('Refresh failed')));
  assert.equal(await page.locator('#castle-select option').count(),frame.data.length+1);
  const history=page.waitForResponse(r=>r.url()===cache+'/history.json');
  await page.locator('#load-history').click();
  const archive=await history;assert.equal(archive.status(),200);
  const entries=JSON.parse(await archive.text());
  assert.ok(entries.length>=1);
  await page.waitForFunction(()=>document.querySelector('#history-status').textContent.includes('Shared source observations'));
  assert.deepEqual(errors,[]);
  console.log('PASS: real HTTPS browser cache/CORS, '+frame.data.length+' castles, '+entries.length+' indexed source observations; source updated '+frame.meta.last_update);
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
