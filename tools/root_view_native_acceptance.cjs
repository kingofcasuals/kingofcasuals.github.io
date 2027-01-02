'use strict';
// Supplemental root-bound acceptance on the existing same-origin native preview.
// Fixture contains exact previously published bytes, never a simulated app.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const configProof=require('./current_gem_config_native_acceptance.cjs');
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const sri=b=>'sha256-'+crypto.createHash('sha256').update(b).digest('base64');
const VIEW_NAMES=['overview','analytics','classes','p100','tips','archive','search-roadmap','media'];
const viewPath=(name,hex)=>'/views/'+name+'.'+hex+'.html';
const assetPath=/^\/assets\/(?:guide|ledger)\.[0-9a-f]{64}\.js$/;
const exactOnce=(s,a,b)=>{A.equal(s.split(a).length,2);return s.replace(a,b);};
const oldPrefix=path.join(__dirname,'fixtures','root-view-prior-638');
function readRegular(root,rel){
 A.ok(typeof rel==='string'&&!rel.startsWith('/')&&!rel.includes('\\')&&!rel.split('/').some(x=>!x||x==='.'||x==='..'));
 let p=root;for(const k of rel.split('/')){p=path.join(p,k);A.equal(fs.lstatSync(p).isSymbolicLink(),false);}
 A.ok(fs.lstatSync(p).isFile());return fs.readFileSync(p);
}
function optionalRegular(root,rel){
 A.ok(typeof rel==='string'&&!rel.startsWith('/')&&!rel.includes('\\')&&!rel.split('/').some(x=>!x||x==='.'||x==='..'));
 let p=root,st;
 for(const k of rel.split('/')){
  p=path.join(p,k);
  try{st=fs.lstatSync(p);}catch(e){if(e.code==='ENOENT')return null;throw e;}
  A.equal(st.isSymbolicLink(),false);
 }
 A.ok(st.isFile());return fs.readFileSync(p);
}
function unpackClosure(m,data,bz){
 A.deepEqual(m.pack,{"compressed":"closure-65.concat.gz","compressedSize":971941,"compressedSha":"509e48c327574b1c29be0bdadb65d09427688a8981a7375b77deeee65659cd52","bytes":5327211,"sha":"fe7d6e0a26d5dc522f8364f2d0b4d91f29fab98cab1005c20357da7cbd4b4916","members":65});
 A.equal(m.closure.length,69);A.equal(new Set(m.closure.map(r=>r.path)).size,69);
 A.equal(digest(Buffer.from(JSON.stringify(m.closure))),'490c268ed032d105debd71d3d402d7144e4662d2eebcfd6233591b82c48dfa77');
 A.equal(bz.length,m.pack.compressedSize);A.equal(digest(bz),m.pack.compressedSha);
 const unpacked=zlib.gunzipSync(bz,{maxOutputLength:m.pack.bytes});
 A.equal(unpacked.length,m.pack.bytes);A.equal(digest(unpacked),m.pack.sha);
 let offset=0,members=0;
 for(const r of m.closure){
  A.deepEqual(Object.keys(r),['path','bytes','sha']);
  A.match(r.path,/^(?:assets|data|views)\/[A-Za-z0-9._/-]+$/);
  A.ok(!r.path.split('/').some(x=>!x||x==='.'||x==='..'));
  A.match(r.sha,/^[a-f0-9]{64}$/);A.ok(r.path.includes(r.sha));
  A.ok(Number.isSafeInteger(r.bytes)&&r.bytes>0&&r.bytes<=2097152);
  if(data.has(r.path)){const b=data.get(r.path);A.equal(b.length,r.bytes);A.equal(digest(b),r.sha);continue;}
  A.ok(offset+r.bytes<=unpacked.length);
  const b=unpacked.subarray(offset,offset+r.bytes);offset+=r.bytes;members++;
  A.equal(digest(b),r.sha);data.set(r.path,b);
 }
 A.equal(offset,unpacked.length);A.equal(members,m.pack.members);
 A.deepEqual([...data.keys()].filter(k=>k!=='index.html').sort(),m.closure.map(r=>r.path).sort());
 return data;
}
function readPins(){
 const m=JSON.parse(readRegular(oldPrefix,'manifest.json').toString('utf8'));
 A.equal(m.version,'638-v2-public');A.equal(m.product,'017fa9192160f4cc742b766031fa961b142c812f6d94fbe35f8e0c098983fca8');
 A.equal(m.main,'e83561c9457300e258e49f3a56a676d06bcce31e');
 A.deepEqual(Object.keys(m.files),['index.html','assets/guide.ad6ba3c4c4295abc928404c59d41264a2681b8f6d91c577856fcfc9be6728cc3.js','views/tips.a713b697130f99ebbe406ac907f2a43bb6cec9e42294a5a1d7eda9b7f92f3330.html','assets/guide.2a2d6feaf67e3cb26b49c72f4c1623ee3d006971e74ae801fb972bf18fc1a53e.css','views/overview.deaaf9ca1e6f6ced6098b1578efe3c1360c4e39847345c9f1f000b2c47feb0c3.html']);
 A.deepEqual(Array.from(fs.readdirSync(oldPrefix)).sort(),['closure-65.concat.gz','guide.css.gz','guide.js.gz','index.html.gz','manifest.json','overview.html.gz','tips.html.gz']);
 A.equal(m.files['index.html'].sha,'4b4d2dc5ce90bc4e3ce84e062a83a4d9455eab87980e2e024fd3414e92ca1489');
 A.equal(m.files['index.html'].bytes,14455);
 const oldCss=m.files['assets/guide.2a2d6feaf67e3cb26b49c72f4c1623ee3d006971e74ae801fb972bf18fc1a53e.css'];
 A.equal(oldCss.compressed,'guide.css.gz');A.equal(oldCss.compressedSize,30172);A.equal(oldCss.compressedSha,'97ed6cdfdc2843a3e346ba619e7a97e74cc37176a03354c1fa462e9551229db5');
 A.equal(oldCss.bytes,144486);A.equal(oldCss.sha,'2a2d6feaf67e3cb26b49c72f4c1623ee3d006971e74ae801fb972bf18fc1a53e');
 const oldOverview='views/overview.deaaf9ca1e6f6ced6098b1578efe3c1360c4e39847345c9f1f000b2c47feb0c3.html',home=m.files[oldOverview];
 A.equal(m.views.overview,'deaaf9ca1e6f6ced6098b1578efe3c1360c4e39847345c9f1f000b2c47feb0c3');
 A.equal(home.compressed,'overview.html.gz');A.equal(home.compressedSize,4851);A.equal(home.compressedSha,'7526280ebe7f4801f45461c3278247a6203de363e26fdb6735c6dceae56283c6');
 A.equal(home.bytes,15396);A.equal(home.sha,'deaaf9ca1e6f6ced6098b1578efe3c1360c4e39847345c9f1f000b2c47feb0c3');
 A.equal(home.git,'8bcbe9832516380dc572df1b1a6a72032a9be869');
 A.equal(m.closure.length,69);A.equal(new Set(m.closure.map(r=>r.path)).size,69);
 const data=new Map();
 for(const [rel,f] of Object.entries(m.files)){
  const bz=readRegular(oldPrefix,f.compressed);
  A.equal(bz.length,f.compressedSize);A.equal(digest(bz),f.compressedSha);
  const b=zlib.gunzipSync(bz,{maxOutputLength:f.bytes});A.equal(b.length,f.bytes);A.equal(digest(b),f.sha);
  if(rel!=='index.html')A.ok(rel.includes(f.sha));
  data.set(rel,b);
 }
 unpackClosure(m,data,readRegular(oldPrefix,'closure-65.concat.gz'));
 return {m,data};
}
function rootStyle(text,bytesFor){
 const tags=Array.from(text.matchAll(/<link\b[^>]*>/g),m=>m[0]).filter(t=>/\bhref="\.\/assets\/guide\.[0-9a-f]{64}\.css"/.test(t));
 A.equal(tags.length,1,'exact hashed guide stylesheet link');
 const t=tags[0],href=Array.from(t.matchAll(/\bhref="([^"]+)"/g),m=>m[1]),integrity=Array.from(t.matchAll(/\bintegrity="([^"]+)"/g),m=>m[1]);
 A.equal(href.length,1);A.equal(integrity.length,1);A.match(t,/\brel="stylesheet"/);
 const match=/^\.\/assets\/guide\.([0-9a-f]{64})\.css$/.exec(href[0]);A.ok(match);
 const b=bytesFor(href[0].slice(2));A.equal(digest(b),match[1]);A.equal(sri(b),integrity[0]);
 return {path:'/'+href[0].slice(2),sri:integrity[0]};
}
function startupScripts(text,bytesFor){
 const list=Array.from(text.matchAll(/<script defer src="(\.\/assets\/(?:guide|ledger)\.[0-9a-f]{64}\.js)" integrity="(sha256-[A-Za-z0-9+/=]+)"><\/script>/g),m=>[m[1],m[2]]);
 A.equal(list.length,2);A.match(list[0][0],/^\.\/assets\/ledger\.[0-9a-f]{64}\.js$/);A.match(list[1][0],/^\.\/assets\/guide\.[0-9a-f]{64}\.js$/);
 for(const [url,i] of list){const b=bytesFor(url.slice(2));A.equal(sri(b),i);A.ok(url.includes(digest(b)));}
 return list;
}
function entryArtPaths(app,bytesFor){
 const found=Array.from(app.toString('utf8').matchAll(/^const GUIDE_ENTRY_ART_ASSET=(\{[^\n]*\});$/gm),m=>m[1]);
 A.equal(found.length,1);const map=JSON.parse(found[0]);A.equal(JSON.stringify(map),found[0]);
 A.ok(map&&typeof map==='object'&&!Array.isArray(map));
 const paths=new Set();
 for(const hex of Object.values(map)){
  A.match(hex,/^[a-f0-9]{64}$/);const rel='assets/entry-art.'+hex+'.js';
  A.equal(digest(bytesFor(rel)),hex);paths.add('/'+rel);
 }
 return paths;
}
function loadCurrent(old,raw=process.env.GUIDE_PREVIEW_DIR,profile=null){
 A.ok(raw,'exact immutable preview directory required');
 A.equal(fs.lstatSync(raw).isDirectory(),true);const root=fs.realpathSync(raw);
 const currentBytes=rel=>profile?profile.read(rel):readRegular(root,rel);
 const currentOptional=rel=>profile?(profile.has(rel)?profile.read(rel):null):optionalRegular(root,rel);
 const bytes=currentBytes('index.html'),text=bytes.toString('utf8');
 const marker=/\<script id="guide-view-bootstrap" data-guide-view-v1='([^']+)'>[\s\S]*?<\/script>\n/.exec(text);
 A.ok(marker);A.equal(text.split(marker[0]).length,2);
 const map=JSON.parse(marker[1]);A.equal(JSON.stringify(map),marker[1]);A.deepEqual(Object.keys(map),['app','sri','views']);
 A.deepEqual(Object.keys(map.views),VIEW_NAMES);A.ok(/^\.\/assets\/guide\.[0-9a-f]{64}\.js$/.test(map.app));

 const oldText=old.data.get('index.html').toString('utf8'),oldBytes=rel=>{const b=old.data.get(rel);A.ok(b);return b;};
 const oldStyle=rootStyle(oldText,oldBytes);
 const oldStartup=startupScripts(oldText,oldBytes);
 A.equal(oldStartup[0][0],old.m.ledger);A.deepEqual(oldStartup[1],[old.m.oldApp,old.m.oldSri]);
 const oldApp=oldBytes(old.m.oldApp.slice(2)),legacyViews=Array.from(oldApp.toString('utf8').matchAll(/^const GUIDE_VIEW_ASSETS=(\{[^\n]*\});$/gm),m=>m[1]);
 A.equal(legacyViews.length,1);A.deepEqual(JSON.parse(legacyViews[0]),old.m.views);
 A.deepEqual(Object.keys(old.m.views),VIEW_NAMES);
 for(const [name,hex] of Object.entries(old.m.views)){A.match(hex,/^[a-f0-9]{64}$/);A.equal(digest(oldBytes(viewPath(name,hex).slice(1))),hex);}
 const oldArt=entryArtPaths(oldApp,oldBytes);
 A.deepEqual([...oldArt].sort(),old.m.closure.filter(r=>/^assets\/entry-art\.[0-9a-f]{64}\.js$/.test(r.path)).map(r=>'/'+r.path).sort());
 const style=rootStyle(text,currentBytes);
 A.notEqual(style.path,oldStyle.path,'actual new stylesheet required for this extension');
 const app=currentBytes(map.app.slice(2));A.equal(sri(app),map.sri);A.ok(map.app.includes(digest(app)));
 // Unlike response interception, these are local reads of the actual immutable preview.
 const startup=startupScripts(text,currentBytes);
 A.equal(startup[1][0],map.app);A.equal(startup[1][1],map.sri);
 const currentArt=entryArtPaths(app,currentBytes);
 for(const [name,hex] of Object.entries(map.views)){A.match(hex,/^[a-f0-9]{64}$/);A.equal(digest(currentBytes(viewPath(name,hex).slice(1))),hex);}
 const oldOnly=new Set();
 for(const r of old.m.closure){
  const fixture=old.data.get(r.path);A.ok(fixture);A.equal(digest(fixture),r.sha);A.equal(fixture.length,r.bytes);
  const b=currentOptional(r.path);
  if(b===null){oldOnly.add('/'+r.path);continue;}
  A.equal(digest(b),r.sha,'old shared immutable dependency '+r.path);A.equal(b.length,r.bytes);
 }
 A.notEqual(old.m.oldApp,map.app);A.notEqual(old.m.views.tips,map.views.tips);
 A.notEqual(old.m.views.overview,map.views.overview);
 for(const rel of ['tools/root_view_native_acceptance.cjs','tools/fixtures/root-view-prior-638/manifest.json','tools/fixtures/root-view-prior-638/closure-65.concat.gz',...Object.values(old.m.files).map(f=>'tools/fixtures/root-view-prior-638/'+f.compressed)])
  A.equal(fs.existsSync(path.join(root,rel)),false,'test-only file in compiled Pages output');
 return {text,bytes,map,marker,root,profile,startup,oldStartup,oldOnly,oldArt,currentArt,oldStyle,style,overview:viewPath('overview',map.views.overview),tips:viewPath('tips',map.views.tips)};
}
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {resolve,promise};};
async function bounded(p,label){let timer;try{return await Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label)),5000);})]);}finally{clearTimeout(timer);}}
const requestPath=r=>new URL(r.url()).pathname;
const exactRoot=(r,base)=>r.isNavigationRequest()&&new URL(r.url()).origin===new URL(base).origin&&new URL(r.url()).pathname==='/'&&!new URL(r.url()).search;
function tracker(page,base){
 const rows=[],errors=[];let unsafeAppAttempts=0;
 page.on('request',r=>{
  const u=new URL(r.url());
  if(u.hostname==='invalid.example')unsafeAppAttempts++;
  if(u.origin===new URL(base).origin)rows.push({path:u.pathname,type:r.resourceType()});
 });
 page.on('pageerror',e=>errors.push(e.message));
 return {rows,errors,views:()=>rows.filter(r=>r.path.startsWith('/views/')).map(r=>r.path),
  scripts:()=>rows.filter(r=>assetPath.test(r.path)||r.type==='script'||/\.m?js$/i.test(r.path)).map(r=>r.path),
  reads:()=>rows.filter(r=>r.path.startsWith('/views/')||r.type==='fetch'||r.type==='xhr').map(r=>r.path),
  unsafe:()=>unsafeAppAttempts,roots:()=>rows.filter(r=>r.path==='/'&&r.type==='document').length};
}
const activeHome='#page-overview.active #home-build-query',activeSearch='#page-search-roadmap.active #search-global';
async function ready(page,target){await page.locator(target).waitFor();A.equal(await page.locator('#guide-view-retry').isVisible(),false);}
async function fullHit(page,selector){await page.waitForFunction(sel=>{
 const t=document.querySelector(sel),r=t?.getBoundingClientRect(),v=window.visualViewport;
 if(!r||!r.width||!r.height||document.activeElement!==t)return false;
 const top=Math.max(v?.offsetTop||0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
 const bottom=(v?.offsetTop||0)+(v?.height||innerHeight),left=v?.offsetLeft||0,right=left+(v?.width||innerWidth);
 return r.top>=top&&r.bottom<=bottom&&r.left>=left&&r.right<=right&&t.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
 },selector);}
module.exports=async function rootViewAcceptance(browser,engine,base){
 const old=readPins(),raw=process.env.GUIDE_PREVIEW_DIR;
 const split=readRegular(raw,'index.html').toString('utf8').includes('data-guide-view-v2=');
 const profiles=split?configProof.readProfiles(raw):null,cur=loadCurrent(old,raw,profiles?.prior['683']||null);
 const origin=new URL(base).origin,appURL=new URL(cur.map.app,base).pathname,ledgerURL=new URL(cur.startup[0][0],base).pathname;
 const oldLedgerURL=new URL(cur.oldStartup[0][0],base).pathname;
 const oldApp=new URL(old.m.oldApp,base).pathname,oldTips=viewPath('tips',old.m.views.tips),oldOverview=viewPath('overview',old.m.views.overview);
 // Verify each generation's actual exact startup and art module identities.
 function scripts(t,application=appURL,allowArt=false,ledgers=[ledgerURL]){
  const seen=[...new Set(t.scripts())],required=[application,...new Set(ledgers)];
  const art=application===oldApp?cur.oldArt:cur.currentArt;
  A.ok(required.every(k=>seen.includes(k)));
  A.ok(seen.every(k=>required.includes(k)||(allowArt&&art.has(k))),'unexpected same-origin script request');
  A.equal(t.unsafe(),0,'unsafe external application URL attempted');
  A.deepEqual(seen.filter(k=>/^\/assets\/ledger\.[0-9a-f]{64}\.js$/.test(k)),[...new Set(ledgers)],'exact ledger generation order');
 }
 function currentOnly(rows){A.ok(rows.every(r=>!cur.oldOnly.has(r.path)),'old-only immutable request in current document');}
 function mime(k){
  const ext=k.split('.').at(-1);
  A.ok(['js','html','css','json'].includes(ext));
  return {js:'application/javascript; charset=utf-8',html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',json:'application/json; charset=utf-8'}[ext];
 }
 function oldImmutable(r,k){
  A.ok(cur.oldOnly.has(k));const u=new URL(r.request().url());A.equal(u.pathname,k);A.equal(u.search,'');A.equal(u.origin,origin);
  const bytes=old.data.get(k.slice(1));A.ok(bytes);
  return r.fulfill({status:200,contentType:mime(k),body:bytes});
 }
 const contextFor=width=>browser.newContext({viewport:{width,height:844},isMobile:width<500&&engine!=='firefox',hasTouch:width<500,reducedMotion:'reduce'});
 async function allow(context,handle){
  await context.route('**/*',async r=>{
   if(new URL(r.request().url()).origin!==origin)return r.abort();
   if(!cur.profile)return handle(r);
   // Retain exact v1 native actions and assertions; only the test-only profile response source changes.
   const legacyRoute={request:()=>r.request(),fulfill:opts=>r.fulfill(opts),abort:()=>r.abort(),continue:()=>configProof.servePrior(r,cur.profile,base)};
   return handle(legacyRoute);
  });
 }
 const sendRoot=(r,body)=>r.fulfill({status:200,contentType:'text/html; charset=utf-8',body});
 // Valid native early timing in all three engines; phone hint during ledger block,
 // desktop and direct-hash no hint. All exact paths, no synthetic app/data.
 for(const [width,hash,wantsEarly,target,view] of [[390,'',true,activeHome,cur.overview],[1280,'',false,activeHome,cur.overview],[390,'#page=search-roadmap',false,activeSearch,viewPath('search-roadmap',cur.map.views['search-roadmap'])]]){
  const c=await contextFor(width),p=await c.newPage();p.setDefaultTimeout(11000);
  const t=tracker(p,base),ledgerSeen=deferred(),released=deferred(),earlySeen=deferred();let hold=true;
  try{
   await allow(c,async r=>{
    const k=requestPath(r.request());
    if(k===ledgerURL&&hold){ledgerSeen.resolve();await released.promise;try{return await r.continue();}catch{return;}}
    if(k===cur.overview)earlySeen.resolve();
    return r.continue();
   });
   await p.goto(base+hash,{waitUntil:'commit'});await bounded(ledgerSeen.promise,'ledger did not start');
   await p.waitForFunction(()=>!!window.guideViewBoot);
   A.equal(await p.evaluate(()=>window.isSecureContext),true);
   if(wantsEarly)await bounded(earlySeen.promise,'one early overview must overlap blocked ledger');
   A.equal(await p.evaluate(()=>!!window.guideColdHome),wantsEarly);
   A.deepEqual(t.views(),wantsEarly?[cur.overview]:[]);A.deepEqual(t.reads(),wantsEarly?[cur.overview]:[]);
   A.ok(t.scripts().every(k=>k===appURL||k===ledgerURL));A.equal(t.unsafe(),0);
   hold=false;released.resolve();await ready(p,target);
   A.deepEqual(t.views(),[view]);scripts(t,appURL,hash==='#page=search-roadmap');
   A.equal(t.roots(),1);A.deepEqual(t.errors,[]);currentOnly(t.rows);
   A.equal(await p.locator('script').count(),3);
   console.log('PASS',engine,width,hash||'Home','root binding native hint',wantsEarly?1:0);
  }finally{hold=false;released.resolve();await c.close();}
 }
 const setMap=fn=>exactOnce(cur.text,cur.marker[1],fn(cur.marker[1]));
 const alter=fn=>setMap(raw=>JSON.stringify(fn(JSON.parse(raw))));
 const badHex='0'.repeat(64);
 const differentApp={app:old.m.oldApp,sri:old.m.oldSri};
 A.notEqual(differentApp.app,cur.map.app);
 const cases=[
  ['malformed',setMap(()=>'{'),false,false,false],
  ['duplicate-key',setMap(raw=>raw.replace('{"app":','{"app":null,"app":')),false,false,false],
  ['missing-view',alter(b=>{delete b.views.overview;return b;}),false,false,false],
  ['extra-view',alter(b=>{b.views.extra=badHex;return b;}),false,false,false],
  ['invalid-digest',alter(b=>{b.views.overview='not-a-digest';return b;}),false,false,false],
  ['unsafe-app-path',alter(b=>{b.app='//invalid.example/guide.js';return b;}),false,false,false],
  ['binding-sri',alter(b=>{b.sri=old.m.oldSri;return b;}),false,false,false],
  ['missing-marker',exactOnce(cur.text,cur.marker[0],''),false,false,false],
  ['late-app-binding',alter(b=>({...b,...differentApp})),true,true,false],
  ['late-marker',exactOnce(cur.text,'</body>','<div data-guide-view-v1="invalid"></div></body>'),true,true,false],
  ['late-early-path',exactOnce(cur.text,'window.guideColdHome={path,controller,response};','window.guideColdHome={path:"invalid",controller,response};'),true,true,false],
  ['missing-early-object',exactOnce(cur.text,'window.guideColdHome={path,controller,response};','window.guideColdHome={path,controller,response};delete window.guideColdHome;'),true,false,false],
  ['legacy-root-new-app',exactOnce(exactOnce(old.data.get('index.html').toString('utf8'),old.m.oldApp,cur.map.app),old.m.oldSri,cur.map.sri),true,true,false],
  ['wrong-actual-app-sri',exactOnce(cur.text,'src="'+cur.map.app+'" integrity="'+cur.map.sri+'"','src="'+cur.map.app+'" integrity="'+old.m.oldSri+'"'),true,false,true]
 ];
 // Each mutation is applied only to the first root response, never the app or
 // immutable bytes. The old-style root/new app arm uses the real old root.
 for(const [name,body,hinted,reachable,blockedScript] of cases){
  const c=await contextFor(390),p=await c.newPage();p.setDefaultTimeout(11000);
  const t=tracker(p,base),appSeen=deferred(),earlySeen=deferred(),releaseApp=deferred(),releaseHint=deferred();
  const hintPath=name==='legacy-root-new-app'?oldOverview:cur.overview;
  let first=true,hold=true,controller,legacyCssServed=0,legacyOverviewHeld=0;
  async function legacyStyle(expected,paths){
   A.deepEqual(t.rows.filter(r=>r.type==='stylesheet'||/^\/(?:assets\/)?guide(?:\.[^/]*)?\.css$/.test(r.path)),paths.map(path=>({path,type:'stylesheet'})));
   A.equal(await p.evaluate(({path,sri})=>{
    const links=[...document.querySelectorAll('link[rel="stylesheet"]')].filter(l=>/^\/assets\/guide\.[0-9a-f]{64}\.css$/.test(new URL(l.href).pathname));
    if(links.length!==1)return false;
    const l=links[0];return new URL(l.href).pathname===path&&l.getAttribute('integrity')===sri&&!!l.sheet&&new URL(l.sheet.href).pathname===path&&l.sheet.cssRules.length>0;
   },expected),true,'exact legacy rejection/reload stylesheet applied');
  }
  try{
   await allow(c,async r=>{
    const req=r.request(),k=requestPath(req);
    if(exactRoot(req,base)&&first){first=false;return sendRoot(r,body);}
    if(name==='legacy-root-new-app'&&hold&&k===cur.oldStyle.path){
     const b=old.data.get(k.slice(1));A.ok(b);legacyCssServed++;
     return r.fulfill({status:200,contentType:'text/css; charset=utf-8',body:b});
    }
    if(name==='legacy-root-new-app'&&hold&&k===oldLedgerURL&&cur.oldOnly.has(k))return oldImmutable(r,k);
    if(hold&&k===appURL){appSeen.resolve();await releaseApp.promise;try{return await r.continue();}catch{return;}}
    if(hold&&k===hintPath){
     const legacy=name==='legacy-root-new-app';
     const b=legacy?old.data.get(k.slice(1)):null;
     if(legacy){A.ok(b);legacyOverviewHeld++;}
     earlySeen.resolve();await releaseHint.promise;
     try{return legacy?await r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:b}):await r.continue();}catch{return;}
    }
    return r.continue();
   });
   await p.goto(base,{waitUntil:'commit'});await bounded(appSeen.promise,name+' executing app request did not start');
   if(hinted)await bounded(earlySeen.promise,name+' original safe hint must precede deferred reader');
   if(reachable){
    await p.waitForFunction(()=>window.guideColdHome?.controller instanceof AbortController);
    controller=await p.evaluateHandle(()=>window.guideColdHome.controller);
    A.equal(await controller.evaluate(c=>c.signal.aborted),false);
   }
   releaseApp.resolve();await p.waitForLoadState('domcontentloaded');
   if(blockedScript){
    // Browser SRI prevented execution. No app-generated Retry promise.
    A.equal(await p.evaluate(()=>typeof GUIDE_VIEW_ASSETS),'undefined');
    A.equal(await p.locator('.page-view.active').count(),0);
    A.deepEqual(t.views(),[cur.overview]);A.deepEqual(t.reads(),[cur.overview]);A.equal(t.roots(),1);scripts(t);currentOnly(t.rows);
    releaseHint.resolve();console.log('PASS',engine,'root binding',name,'SRI blocked reader; no route mounted');continue;
   }
   const retry=p.getByRole('button',{name:'Try again',exact:true});await retry.waitFor();
   A.equal(await p.locator('#guide-view-message[role=status]').innerText(),'The guide files didn’t match. Try again to reload.');
   A.equal(await p.locator('.page-view.active').count(),0);A.equal(await p.locator('#home-build-query').count(),0);
   A.ok(await p.locator('#mobile-pages-toggle').evaluate(e=>e.inert));A.ok(await p.locator('.pager-bar').evaluate(e=>e.inert));
   A.equal(await p.evaluate(()=>Object.hasOwn(window,'guideColdHome')),false);
   if(reachable)A.equal(await controller.evaluate(c=>c.signal.aborted),true);
   A.deepEqual(t.views(),hinted?[hintPath]:[]);A.deepEqual(t.reads(),hinted?[hintPath]:[]);A.equal(t.roots(),1);scripts(t,appURL,false,[name==='legacy-root-new-app'?oldLedgerURL:ledgerURL]);
   if(name==='legacy-root-new-app'){
    A.equal(legacyCssServed,1);A.equal(legacyOverviewHeld,1);await legacyStyle(cur.oldStyle,[cur.oldStyle.path]);
    A.ok(t.rows.filter(r=>cur.oldOnly.has(r.path)).every(r=>[cur.oldStyle.path,oldOverview,oldLedgerURL].includes(r.path)));
   }
   if(name!=='legacy-root-new-app')currentOnly(t.rows);
   await fullHit(p,'#guide-view-retry');
   // Let the held request finish/cancel before a genuine native same-URL Retry.
   const retryStart=t.rows.length;hold=false;releaseHint.resolve();
   const nav=p.waitForEvent('domcontentloaded');await retry.tap();await nav;await ready(p,activeHome);
   A.equal(p.url(),base);A.equal(t.roots(),2);A.deepEqual(t.views(),hinted?[hintPath,cur.overview]:[cur.overview]);
   A.deepEqual(t.errors,[]);A.equal(await p.locator('.pager-bar').evaluate(e=>e.inert),false);scripts(t,appURL,false,name==='legacy-root-new-app'?[oldLedgerURL,ledgerURL]:[ledgerURL]);currentOnly(t.rows.slice(retryStart));
   if(name==='legacy-root-new-app'){
    A.equal(legacyCssServed,1);A.equal(legacyOverviewHeld,1);await legacyStyle(cur.style,[cur.oldStyle.path,cur.style.path]);
    console.log('PASS',engine,'root binding legacy rejection exact old CSS, same-root Retry exact new CSS');
   }
   console.log('PASS',engine,'root binding',name,'exact native rejection and same-root Retry');
  }finally{hold=false;releaseApp.resolve();releaseHint.resolve();if(controller)await controller.dispose();await c.close();}
 }
 // A syntactically coherent but absent digest is a safe immutable path,
 // not a handshake error. Ordinary Retry repeats only that pinned path.
 {
  const c=await contextFor(390),p=await c.newPage();p.setDefaultTimeout(11000);
  const t=tracker(p,base),wrongView=viewPath('overview',badHex);
  let first=true;
  const wrong=alter(b=>{b.views.overview=badHex;return b;});
  A.notEqual(wrongView,cur.overview);A.equal(fs.existsSync(path.join(cur.root,wrongView.slice(1))),false);
  try{
   await allow(c,r=>{if(exactRoot(r.request(),base)&&first){first=false;return sendRoot(r,wrong);}return r.continue();});
   await p.goto(base,{waitUntil:'domcontentloaded'});
   const retry=p.getByRole('button',{name:'Try again',exact:true});
   await retry.waitFor();A.match(await p.locator('#guide-view-message[role=status]').innerText(),/^Couldn’t load Home\./);
   A.deepEqual(t.views(),[wrongView]);A.deepEqual(t.reads(),[wrongView]);scripts(t);A.equal(await p.locator('#home-build-query').count(),0);
   await retry.tap();await p.waitForFunction(()=>document.getElementById('guide-view-message')?.innerText.startsWith('Couldn’t load Home.'));
   A.deepEqual(t.views(),[wrongView,wrongView]);A.deepEqual(t.reads(),[wrongView,wrongView]);scripts(t);A.equal(t.roots(),1);A.equal(await p.locator('#home-build-query').count(),0);
   // Explicit ordinary reload receives the legitimate root; there is no fallback
   // to current aliases while the coherent old map is still in use.
   await p.reload();await ready(p,activeHome);A.deepEqual(t.views(),[wrongView,wrongView,cur.overview]);
   A.equal(t.roots(),2);A.deepEqual(t.errors,[]);scripts(t);currentOnly(t.rows);
   console.log('PASS',engine,'root binding coherent absent digest: safe exact path and ordinary route Retry, no fallback');
  }finally{await c.close();}
 }
 // Actual old pinned root + app + lazily mounted old view under their original
 // paths; the root selector changes only document bytes, not either immutable
 // generation. Both tabs stay open and perform ordinary native Back/Forward.
 const c=await contextFor(390);let generation='old';
 const oldIndex=old.data.get('index.html');
 const oldPages=new Set();
 try{
  await allow(c,async r=>{
   const req=r.request(),k=requestPath(req);
   if(exactRoot(req,base)&&generation==='old')return sendRoot(r,oldIndex);
   if(cur.oldOnly.has(k)&&oldPages.has(req.frame().page()))return oldImmutable(r,k);
   return r.continue();
  });
  async function exactStyle(p,t,isOld){
   const expected=isOld?cur.oldStyle:cur.style;
   const requests=t.rows.filter(r=>r.type==='stylesheet'||/^\/(?:assets\/)?guide(?:\.[^/]*)?\.css$/.test(r.path));
   A.deepEqual(requests,[{path:expected.path,type:'stylesheet'}],'exact generation CSS request without fallback');
   A.equal(await p.evaluate(({path,sri})=>{
    const links=[...document.querySelectorAll('link[rel="stylesheet"]')].filter(l=>/^\/assets\/guide\.[0-9a-f]{64}\.css$/.test(new URL(l.href).pathname));
    if(links.length!==1)return false;
    const l=links[0];return new URL(l.href).pathname===path&&l.getAttribute('integrity')===sri&&!!l.sheet&&new URL(l.sheet.href).pathname===path&&l.sheet.cssRules.length>0;
   },expected),true,'actual matching stylesheet applied');
  }
  async function openHome(isOld){
   const p=await c.newPage();p.setDefaultTimeout(11000);const t=tracker(p,base);
   if(isOld)oldPages.add(p);
   await p.goto(base);await ready(p,activeHome);
   A.deepEqual(t.views(),[isOld?oldOverview:cur.overview]);scripts(t,isOld?oldApp:appURL,false,[isOld?oldLedgerURL:ledgerURL]);if(!isOld)currentOnly(t.rows);
   A.equal(await p.locator('#guide-view-bootstrap').count(),isOld?0:1);
   await exactStyle(p,t,isOld);
   return {p,t,isOld};
  }
  const existing=await openHome(true);generation='new';
  const newcomer=await openHome(false);
  async function journey({p,t,isOld}){
   const link=p.locator('#page-overview.active #home-short-session-30');
   await link.scrollIntoViewIfNeeded();await link.focus();await fullHit(p,'#page-overview.active #home-short-session-30');
   const depth=await p.evaluate(()=>history.length);await p.keyboard.press('Enter');
   const choice='#page-tips.active #short-session-choice-30';
   await p.locator(choice).waitFor();
   A.equal(new URL(p.url()).hash,'#short-session-tip-30');
   A.equal(await p.locator(choice).innerText(),isOld?'30 minutes: get to the next checkpoint or town, check your weapon and flasks, and call it a night when you need to.':'30 minutes: pick up your loot, unlock a waypoint or return to town, and check your weapon and flasks.');
   if(isOld)A.equal(await p.locator('#short-session-stop-note').count(),0);
   else A.equal(await p.locator('#short-session-stop-note').innerText(),'Checkpoints are local. Portals, cleared areas and active Waystone maps can expire.');
   await fullHit(p,choice);A.equal(await p.evaluate(()=>history.length),depth+1);
   A.deepEqual(t.views(),[isOld?oldOverview:cur.overview,isOld?oldTips:cur.tips]);
   await p.goBack();await ready(p,activeHome);await fullHit(p,'#page-overview.active #home-short-session-30');
   A.equal(p.url(),base);
   await p.goForward();await p.locator(choice).waitFor();await fullHit(p,choice);
   A.equal(new URL(p.url()).hash,'#short-session-tip-30');A.equal(await p.evaluate(()=>history.length),depth+1);
   A.deepEqual(t.views(),[isOld?oldOverview:cur.overview,isOld?oldTips:cur.tips]);A.equal(t.roots(),1);A.deepEqual(t.errors,[]);scripts(t,isOld?oldApp:appURL,true,[isOld?oldLedgerURL:ledgerURL]);if(!isOld)currentOnly(t.rows);
  }
  await journey(existing);await exactStyle(existing.p,existing.t,true);
  generation='old'; // rollback shell, immutable routes remain available
  await journey(newcomer);await exactStyle(newcomer.p,newcomer.t,false);
  const rollback=await openHome(true);await journey(rollback);await exactStyle(rollback.p,rollback.t,true);
  console.log('PASS',engine,'root binding exact old/new/rollback stylesheet request and applied SRI');
 }finally{await c.close();}
 console.log('PASS',engine,'root binding: native exact startup, rejected mismatches and reload, old/new open tabs and immutable rollback');
 if(profiles)await configProof.nativeConfig(browser,engine,base,profiles);
};

// The same exact closure validation runs after the ordinary local/hosted build,
// before any browser qualification. It cannot substitute for the native suite.
if(require.main===module){
 A.equal(process.argv.length,4);A.equal(process.argv[2],'--preflight');A.ok(process.argv[3]);
 const raw=process.argv[3],split=readRegular(raw,'index.html').toString('utf8').includes('data-guide-view-v2=');
 const profiles=split?configProof.readProfiles(raw):null;
 loadCurrent(readPins(),raw,profiles?.prior['684']||null);
 require("./current_gem_generation_native_acceptance.cjs").preflight(process.argv[3]);
 console.log('PASS exact prior/current root-view closure preflight (static only; native still required)');
}
