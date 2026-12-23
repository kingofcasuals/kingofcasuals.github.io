'use strict';
// Verify successful launch receipts AND actual Playwright launcher debug output.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
function verify(log,fixture,expected){
 const lines=log.split(/\r?\n/);
 const marker='GUIDE_FULL_LAUNCH_OK ';
 const receipts=lines.filter(line=>line.startsWith(marker)).map(line=>JSON.parse(line.slice(marker.length)));
 const launches=lines.filter(line=>line.includes('pw:browser')&&line.includes('<launching> '));
 assert.ok(receipts.length>0,'Fixture reported no successful full Chromium launch: '+fixture);
 assert.ok(launches.length>=receipts.length,'Missing actual launcher debug output: '+fixture);
 for(const receipt of receipts){
  assert.equal(receipt.fixture,path.resolve(fixture));
  assert.equal(receipt.channel,'chromium');
  assert.equal(receipt.executable,expected);
  assert.ok(['launch','launchPersistentContext'].includes(receipt.method));
 }
 for(const line of launches){
  const command=line.slice(line.indexOf('<launching> ')+'<launching> '.length);
  assert.ok(command===expected||command.startsWith(expected+' '),'Unexpected actual browser executable: '+command);
 }
 return {receipts:receipts.length,launches:launches.length};
}
if(require.main===module){
 const [log,fixture,executable]=process.argv.slice(2);
 const result=verify(fs.readFileSync(log,'utf8'),fixture,fs.realpathSync(executable));
 console.log('Verified full Chromium '+fixture+': '+result.receipts+' successful launch(es), '+result.launches+' actual process launch(es)');
}
module.exports={verify};
