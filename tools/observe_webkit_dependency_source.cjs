'use strict';
/*
 * Evidence-only: inspect the exact already observed public Playwright 1.64.1
 * installed JS. No browser/Apt/GPG/cache/privilege or source changes. No eval.
 * Unknown input hash/shape stops; log only bounded package source observations.
 */
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const assert=require('node:assert/strict');
const EXPECTED={
 version:'1.64.1',
 bundle:'829521b67ed7be90c7d6d6098ff39f2241562d47e4ad7ccab13710924a56001d',
 browsers:'2cfd419f71ac6475d81e1301fa86c34cf2a2a6bae2a0da4b5a2b18310216b6bf',
 webkitRevision:'2370',webkitVersion:'27.2'
};
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const byteLen=x=>Buffer.byteLength(x,'utf8');
const normalize=x=>x.trim().split(/\r?\n/).map(line=>line.trim()).join('\n');
function need(ok,error){if(!ok)throw new Error(error);}
function count(haystack,needle){return haystack.split(needle).length-1;}
function emit(kind,fields){
 const msg=JSON.stringify({kind,...fields});
 need(byteLen(msg)<=40000,'observation exceeds fixed output bound');
 console.log('KOC_PW_SOURCE '+msg);
}
function groupArray(block,name){
 need(name==='webkit'||name==='tools','unsupported group name');
 const matches=Array.from(block.matchAll(new RegExp('\\b'+name+':\\s*(\\[[\\s\\S]*?\\])','g')));
 need(matches.length===1,'missing or ambiguous named dependency array');
 const raw=matches[0][1];
 need(byteLen(raw)<=8192,'dependency array exceeds fixed bound');
 let parsed;
 try{parsed=JSON.parse(raw);}catch{emit('array_parse_hold',{name,raw,raw_sha256:sha(raw)});throw new Error('exact dependency array is not JSON literal');}
 need(Array.isArray(parsed)&&parsed.length<=160,'unsupported array length');
 const tags=parsed.map((value,index)=>({index,type:value===null?'null':Array.isArray(value)?'array':typeof value,value,validPackageToken:typeof value==='string'&&/^[a-z0-9][a-z0-9+.-]*$/.test(value)}));
 const indexes=new Map();
 for(const row of tags){
  const key=JSON.stringify([row.type,row.value]);
  if(!indexes.has(key))indexes.set(key,{type:row.type,value:row.value,indexes:[]});
  indexes.get(key).indexes.push(row.index);
 }
 return {name,raw,raw_bytes:byteLen(raw),raw_sha256:sha(raw),length:parsed.length,entries:tags,duplicates:[...indexes.values()].filter(x=>x.indexes.length>1),empty:parsed.length===0,invalidTokenCount:tags.filter(x=>!x.validPackageToken).length,uniqueValueCount:indexes.size,parsed};
}
function sourceSlice(bundle,start,end){
 need(count(bundle,start)===1,'missing or ambiguous dependency function beginning');
 const tail=bundle.split(start)[1];need(tail.includes(end),'unknown audited function end');
 const raw=tail.split(end)[0];need(byteLen(raw)<=16384,'audited function exceeds bound');
 return {raw,raw_sha256:sha(raw),normalized:normalize(raw),normalized_sha256:sha(normalize(raw))};
}
function methodSource(fn){
 need(typeof fn==='function','expected actual registry method missing');
 const raw=String(fn);need(byteLen(raw)<=16384,'registry method exceeds bound');
 return {raw,raw_sha256:sha(raw),normalized:normalize(raw),normalized_sha256:sha(normalize(raw))};
}
function observe(core){
 need(path.isAbsolute(core),'pinned package path must be absolute');
 const raw=fs.readFileSync(path.join(core,'lib/coreBundle.js')),br=fs.readFileSync(path.join(core,'browsers.json'));
 const pkg=JSON.parse(fs.readFileSync(path.join(core,'package.json'),'utf8'));
 need(raw.length<=32*1024*1024&&br.length<=1024*1024,'public package files exceed bound');
 emit('package_identity',{version:pkg.version===EXPECTED.version?pkg.version:'<unsupported>',bundle_sha256:sha(raw),browsers_sha256:sha(br)});
 need(pkg.version===EXPECTED.version&&sha(raw)===EXPECTED.bundle&&sha(br)===EXPECTED.browsers,'installed bytes differ from exact held probe');
 const browser=JSON.parse(br.toString('utf8')).browsers.filter(x=>x.name==='webkit');
 need(browser.length===1&&browser[0].revision===EXPECTED.webkitRevision&&browser[0].browserVersion===EXPECTED.webkitVersion,'unexpected exact WebKit descriptor');
 emit('browser_descriptor',{revision:browser[0].revision,browserVersion:browser[0].browserVersion,ubuntuNobleOverride:browser[0].revisionOverrides?.['ubuntu24.04-x64']??null});
 const bundle=raw.toString('utf8'),tag='"ubuntu24.04-x64": {';
 need(count(bundle,tag)===1,'unsupported dependency table marker');
 const tail=bundle.split(tag)[1];need(tail.includes('lib2package:'),'unsupported dependency table end');const block=tail.split('lib2package:')[0];need(byteLen(block)<=40000,'dependency table exceeds bound');
 const groups=['webkit','tools'].map(name=>groupArray(block,name));
 for(const g of groups){const {parsed,...rest}=g;emit('dependency_group',rest);}
 if(groups.every(g=>g.parsed.every(x=>typeof x==='string'))){
  const list=Array.from(new Set(groups.flatMap(g=>g.parsed)));
  emit('observed_ordered_dedup',{order:['webkit','tools'],count:list.length,values:list,sha256:sha(JSON.stringify(list)),allPackageTokens:list.every(x=>/^[a-z0-9][a-z0-9+.-]*$/.test(x)),candidateOnly:true});
 }
 // Actual installed registry selection, not a simulated or patched installer.
 // Merely resolves descriptors; no browser install/dependency install/launch.
 const registry=require(path.join(core,'lib/coreBundle.js')).registry.registry;
 const selected=registry.resolveBrowsers(['webkit'],{});
 const names=selected.map(x=>x.name),selectedGroups=selected.map(x=>x._dependencyGroup);
 need(names.length<=12&&selectedGroups.length===names.length&&[...names,...selectedGroups].every(x=>typeof x==='string'&&/^[a-z0-9-]{1,50}$/.test(x)),'unexpected registry descriptor shape');
 emit('registry_selection',{names,groups:selectedGroups,installDeps:methodSource(registry.installDeps),resolveBrowsers:methodSource(registry.resolveBrowsers)});
 const native=sourceSlice(bundle,'async function installDependenciesLinux(targets, dryRun) {','async function reportMissingDependenciesLinux');
 emit('native_dependency_function',native);
 emit('PASS_SOURCE_OBSERVATION',{actualBundleExact:true,actualApt:false,actualGpg:false,engineInstall:false,engineLaunch:false,persistentCacheWrite:false,preventionProven:false});
}
function synthetic(){
 const sample='tools: ["xvfb","fonts-liberation"], webkit: ["foo","foo","foo:amd64",null,1],';
 const a=groupArray(sample,'webkit'), b=groupArray(sample,'tools');
 assert.equal(a.length,5);assert.equal(a.duplicates.length,1);assert.deepEqual(a.duplicates[0].indexes,[0,1]);assert.equal(a.invalidTokenCount,3);assert.equal(a.entries[3].type,'null');assert.equal(a.entries[4].type,'number');assert.equal(b.invalidTokenCount,0);assert.equal(b.raw,'["xvfb","fonts-liberation"]');
 assert.throws(()=>groupArray('no group','webkit'));assert.throws(()=>groupArray('webkit: ["a"], webkit: ["b"]','webkit'));
 const s=sourceSlice('async function installDependenciesLinux(targets, dryRun) {\n  x("apt-get update");\n}\nasync function reportMissingDependenciesLinux','async function installDependenciesLinux(targets, dryRun) {','async function reportMissingDependenciesLinux');
 assert.equal(s.normalized,'x("apt-get update");\n}');assert.equal(s.normalized_sha256,sha(s.normalized));
 console.log('KOC_PW_SOURCE '+JSON.stringify({kind:'SYNTHETIC_PASS',assertions:12,actualApt:false,actualEngine:false}));
}
try{
 if(process.argv.length===3&&process.argv[2]==='--self-test')synthetic();
 else {need(process.argv.length===3,'one exact package root required');observe(process.argv[2]);}
}catch(e){
 // The only emitted reason is the bounded observer-specific static error.
 const messages=['observation exceeds fixed output bound','unsupported group name','missing or ambiguous named dependency array','dependency array exceeds fixed bound','exact dependency array is not JSON literal','unsupported array length','missing or ambiguous dependency function beginning','unknown audited function end','audited function exceeds bound','expected actual registry method missing','registry method exceeds bound','pinned package path must be absolute','public package files exceed bound','installed bytes differ from exact held probe','unexpected exact WebKit descriptor','unsupported dependency table marker','unsupported dependency table end','dependency table exceeds bound','unexpected registry descriptor shape','one exact package root required'];
 console.log('KOC_PW_SOURCE '+JSON.stringify({kind:'HOLD',reason:messages.includes(e?.message)?e.message:'unsupported installed package observation',actualApt:false,actualEngine:false}));
 process.exitCode=1;
}
