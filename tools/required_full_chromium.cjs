'use strict';
// Required E2E lane only: use Playwright's pinned bundled full Chromium,
// not chrome-headless-shell or a machine's branded Chrome. Never modify the
// fixture's context, resource routes, launch flags, assertions or click actions.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

assert.equal(process.env.GUIDE_REQUIRED_FULL,'1','Full runner is required-lane only');
const raw=require(process.env.GUIDE_RAW_PLAYWRIGHT_MODULE);
const expected=fs.realpathSync(process.env.GUIDE_FULL_EXECUTABLE);
assert.equal(fs.realpathSync(raw.chromium.executablePath()),expected,'Expected pinned Chromium binary');
assert.match(path.basename(expected),/^chrome(?:\.exe)?$/i);
assert.ok(!/headless.shell/i.test(expected),'Headless Shell is not the full browser');

function optionsForFull(input={}){
 assert.ok(!input.channel||input.channel==='chromium','Unexpected browser channel: '+input.channel);
 assert.notEqual(input.headless,false,'Required full Chromium uses new headless mode');
 if(input.executablePath)assert.equal(fs.realpathSync(input.executablePath),expected,'Unexpected Chromium executable');
 const updated={...input,channel:'chromium',headless:true};
 // The exact bundled path was verified above; select it through Playwright's
 // supported full-browser channel instead of overriding executable resolution.
 delete updated.executablePath;
 return updated;
}
const methods={
 async launch(options){
  const result=await raw.chromium.launch(optionsForFull(options));
  console.log('GUIDE_FULL_LAUNCH_OK '+JSON.stringify({fixture:path.resolve(process.argv[1]),method:'launch',channel:'chromium',executable:expected}));
  return result;
 },
 async launchPersistentContext(userDataDir,options){
  const result=await raw.chromium.launchPersistentContext(userDataDir,optionsForFull(options));
  console.log('GUIDE_FULL_LAUNCH_OK '+JSON.stringify({fixture:path.resolve(process.argv[1]),method:'launchPersistentContext',channel:'chromium',executable:expected}));
  return result;
 }
};
const browser=new Proxy(raw.chromium,{get(target,prop){
 if(Object.hasOwn(methods,prop))return methods[prop];
 if(['launchServer','connect','connectOverCDP'].includes(prop))return ()=>{throw new Error('Unsupported required-lane Chromium method: '+prop)};
 const value=Reflect.get(target,prop,target);
 return typeof value==='function'?value.bind(target):value;
}});
// Some fixtures destructure all engine handles before selecting GUIDE_BROWSER.
const unavailableEngine=(name)=>new Proxy({}, {get(_target,method){
 return ()=>{throw new Error('Unexpected engine in required Chromium lane: '+name+'.'+String(method))};
}});
const disabled={firefox:unavailableEngine('firefox'),webkit:unavailableEngine('webkit')};
module.exports=new Proxy(raw,{get(target,prop){
 if(prop==='chromium')return browser;
 if(Object.hasOwn(disabled,prop))return disabled[prop];
 return Reflect.get(target,prop,target);
}});
