'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const {verify}=require('./verify_required_full_launch.cjs');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'guide-full-unit-'));
try{
 const exe=path.join(tmp,'chrome');fs.writeFileSync(exe,'');
 const mock=path.join(tmp,'mock.cjs');
 fs.writeFileSync(mock,`const assert=require('node:assert/strict');
 const chromium={executablePath:()=>process.env.GUIDE_FULL_EXECUTABLE,
 launch:async o=>{assert.deepEqual(o,{headless:true,channel:'chromium',args:['--test-flag']});return {ok:true}},
 launchPersistentContext:async (dir,o)=>{assert.equal(dir,'profile');assert.deepEqual(o,{viewport:{width:320,height:700},channel:'chromium',headless:true});return {persistent:true}}
 };module.exports={chromium,devices:{example:1}}`);
 const script=path.join(tmp,'fixture.cjs');
 fs.writeFileSync(script,`const assert=require('node:assert/strict');const p=require(${JSON.stringify(path.resolve(__dirname,'required_full_chromium.cjs'))});
 (async()=>{
  assert.equal(p.devices.example,1);
  assert.equal((await p.chromium.launch({executablePath:process.env.GUIDE_FULL_EXECUTABLE,args:['--test-flag']})).ok,true);
  assert.equal((await p.chromium.launchPersistentContext('profile',{viewport:{width:320,height:700}})).persistent,true);
  await assert.rejects(()=>p.chromium.launch({channel:'chrome'}),/Unexpected browser channel/);
  await assert.rejects(()=>p.chromium.launch({headless:false}),/new headless/);
  await assert.rejects(()=>p.chromium.launch({executablePath:__filename}),/Unexpected Chromium executable/);
  assert.throws(()=>p.chromium.connect(),/Unsupported/);
  const {firefox,webkit}=p;assert.throws(()=>firefox.launch(),/Unexpected engine/);assert.throws(()=>webkit.launchPersistentContext('profile'),/Unexpected engine/);
 })().catch(e=>{console.error(e);process.exitCode=1})`);
 const r=spawnSync(process.execPath,[script],{encoding:'utf8',env:{...process.env,GUIDE_REQUIRED_FULL:'1',GUIDE_FULL_EXECUTABLE:exe,GUIDE_RAW_PLAYWRIGHT_MODULE:mock}});
 assert.equal(r.status,0,r.stderr);
 const launch='2026-01-01T00:00:00Z pw:browser <launching> '+exe+' --headless';
 const combined=r.stdout+launch+'\n'+launch+'\n';
 assert.deepEqual(verify(combined,script,exe),{receipts:2,launches:2});
 assert.throws(()=>verify(r.stdout,script,exe),/Missing actual/);
 assert.throws(()=>verify(launch,script,exe),/no successful/);
 assert.throws(()=>verify(combined+'\npw:browser <launching> /bad/chrome-headless-shell --headless',script,exe),/Unexpected actual/);
 assert.throws(()=>verify(combined,'other.cjs',exe),/Expected values/);
 console.log('PASS full Chromium runner: normal and persistent options, profile, flags, binary/channel rejection, actual launch receipts and missing-launch rejection');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
