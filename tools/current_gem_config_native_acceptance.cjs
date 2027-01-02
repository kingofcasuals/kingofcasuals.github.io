'use strict';
// Authenticated conventional old profiles and native config-first proof. Test-only.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const spec={"manifest":{"bytes":590188,"git":"103e5b096f313c0d1f705fdf4f90591359170c06","sha256":"4fecb36ada3d6b7d688e933702f37041237e46e2123532d0767a35993960d7c0"},"pack":{"bytes":2178197,"git":"dc34804b43240306b7a1399fbf1df1ef6a0144a8","sha256":"55cf26fe3d14ae05df568fc78a681f415d1ea0aacf13eb1e35d23cdaf4cb465f"},"members":47,"rawBytes":10667199,"profiles":{"682":"05edf50acd24964d69d7301b09cb938f455832ec565ccdb4bcbacd3f5616938c","683":"41bac2f80ac802279ba70fb81dfd3a1e63732e1e3d7f1237530f6db27f872746","684":"c998a5d6ee7e516198d31066fb7fc449f480a69dde13ec6c010462cbc7c19c8a"},"common":2884};
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),sri=b=>'sha256-'+crypto.createHash('sha256').update(b).digest('base64');
const views=['overview','analytics','classes','p100','tips','archive','search-roadmap','media'];
const baseDir=path.join(__dirname,'fixtures','current-gem-config-prior-v1');
function read(root,rel){A.ok(typeof rel==='string'&&!rel.startsWith('/')&&!rel.includes('\\')&&!rel.split('/').some(x=>!x||x==='.'||x==='..'));let p=root;for(const part of rel.split('/')){p=path.join(p,part);A.equal(fs.lstatSync(p).isSymbolicLink(),false)}A.ok(fs.lstatSync(p).isFile());return fs.readFileSync(p)}
function pinned(b,p){A.equal(b.length,p.bytes);A.equal(sha(b),p.sha256)}
function borrow678(rel,pin){
 const d=path.join(__dirname,'fixtures','current-gems-prior-678'),m=JSON.parse(read(d,'manifest.json')),pack=read(d,'root-and-closure.concat.gz');
 A.equal(m.product,'a202ca1a51bb147ff548373f8f61d45f16c51e788f96d6ded5fa9010109bf5a2');A.equal(rel,'assets/ledger.5528bd9b13bf86e68c65f78b600200b64ebb921981cb3dc081258141bbd486bc.js');
 A.equal(pack.length,m.pack.compressedBytes);A.equal(sha(pack),m.pack.compressedSha256);
 const bytes=zlib.gunzipSync(pack,{maxOutputLength:m.pack.bytes});A.equal(bytes.length,m.pack.bytes);A.equal(sha(bytes),m.pack.sha256);
 let offset=0,found=null;for(const [p,n,h] of m.members){A.ok(Number.isSafeInteger(n)&&n>0&&offset+n<=bytes.length);const b=bytes.subarray(offset,offset+n);offset+=n;A.equal(sha(b),h);if(p===rel){A.equal(found,null);A.deepEqual([n,h],pin);found=b}}
 A.equal(offset,bytes.length);A.ok(found);return found;
}
const marker=(text,v)=>{const re=new RegExp('<script id="guide-view-bootstrap" data-guide-view-v'+v+"='([^']+)'>[\\s\\S]*?</script>\\n",'g'),m=[...text.matchAll(re)];A.equal(m.length,1);const b=JSON.parse(m[0][1]);A.equal(JSON.stringify(b),m[0][1]);A.deepEqual(Object.keys(b.views),views);return {full:m[0][0],raw:m[0][1],map:b}};
const tags=text=>[...text.matchAll(/<script defer src="(\.\/assets\/(?:guide|ledger|current-gems)\.[a-f0-9]{64}\.js)" integrity="(sha256-[A-Za-z0-9+/=]+)"><\/script>/g)].map(x=>[x[1],x[2]]);
const exactTag=(p,s)=>'<script defer src="'+p+'" integrity="'+s+'"></script>';
function profileStartup(p){
 const t=p.read('index.html').toString('utf8'),m=marker(t,1),ss=tags(t);A.equal(ss.length,2);A.deepEqual(Object.keys(m.map),['app','sri','views']);A.deepEqual(ss[1],[m.map.app,m.map.sri]);
 for(const [u,i] of ss){const b=p.read(u.slice(2));A.equal(sri(b),i);A.ok(u.includes(sha(b)));}
 return {text:t,map:m.map,start:ss};
}
function readProfiles(root){
 const mf=read(baseDir,'manifest.json'),packed=read(baseDir,'closure.concat.gz');pinned(mf,spec.manifest);pinned(packed,spec.pack);A.deepEqual(fs.readdirSync(baseDir).sort(),['closure.concat.gz','manifest.json']);
 const m=JSON.parse(mf);A.equal(m.schema,1);A.deepEqual(Object.keys(m.profiles),['682','683','684']);A.equal(Object.keys(m.shared).length,2884);A.equal(m.members.length,spec.members);A.equal(packed.length,m.pack.compressedBytes);A.equal(sha(packed),m.pack.compressedSha256);
 const raw=zlib.gunzipSync(packed,{maxOutputLength:m.pack.bytes});A.equal(raw.length,m.pack.bytes);A.equal(sha(raw),m.pack.sha256);
 const members=new Map();let off=0;for(const [k,n,h] of m.members){A.ok(!members.has(k)&&Number.isSafeInteger(n)&&n>0&&off+n<=raw.length);A.match(k,/^(?:(?:682|683|684)\/index\.html|assets\/(?:guide|ledger|current-gems)\.[0-9a-f]{64}\.js|data\/current-gems\/(?:manifest|[0-3]|[45][01]|[6-9a-f])\.[0-9a-f]{64}\.json)$/);const b=raw.subarray(off,off+n);off+=n;A.equal(sha(b),h);if(!k.endsWith('index.html'))A.ok(k.includes(h));members.set(k,b)}
 A.equal(off,raw.length);
 const shared={};for(const [k,[n,h]] of Object.entries(m.shared)){const b=read(root,k);A.equal(b.length,n);A.equal(sha(b),h);shared[k]=[n,h]}
 const used=new Set(),out={};
 for(const [id,p] of Object.entries(m.profiles)){
  A.equal(p.artifact,spec.profiles[id]);A.equal(p.files,2906);const inventory={...shared},local=new Map();
  for(const [k,member] of Object.entries(p.packed)){A.ok(!Object.hasOwn(inventory,k)&&members.has(member));A.equal(member,k==='index.html'?id+'/index.html':k);const b=members.get(member);local.set(k,b);inventory[k]=[b.length,sha(b)];used.add(member)}
  for(const [k,pin] of Object.entries(p.borrowed)){A.ok(!Object.hasOwn(inventory,k));const b=borrow678(k,pin);local.set(k,b);inventory[k]=pin}
  for(const [k,[n,h]] of Object.entries(p.sharedExact)){A.ok(!Object.hasOwn(inventory,k));const b=read(root,k);A.equal(b.length,n);A.equal(sha(b),h);inventory[k]=[n,h]}
  A.equal(Object.keys(inventory).length,p.files);A.equal(sha(Buffer.from(JSON.stringify(Object.keys(inventory).sort().map(k=>[k,inventory[k][1]])))),p.artifact);
  const reader={id,inventory,local,has:k=>Object.hasOwn(inventory,k),read(k){A.ok(Object.hasOwn(inventory,k),'prior profile path not authenticated '+k);const b=local.get(k)||read(root,k);A.deepEqual([b.length,sha(b)],inventory[k]);return b}};
  out[id]={...reader,...profileStartup(reader)};
 }
 const mixed=m.mixedConfig;A.equal(Object.keys(mixed).join(','),'path,sri');A.ok(members.has(mixed.path));const mixedBytes=members.get(mixed.path);A.equal(sri(mixedBytes),mixed.sri);A.ok(mixed.path.includes(sha(mixedBytes)));A.equal(fs.existsSync(path.join(root,mixed.path)),false);used.add(mixed.path);
 A.equal(used.size,members.size);
 const currentText=read(root,'index.html').toString('utf8'),currentMarker=marker(currentText,2),cur=currentMarker.map,ss=tags(currentText);
 A.deepEqual(Object.keys(cur),['app','sri','ledger','ledgerSri','config','configSri','gemManifest','views']);A.deepEqual(ss,[[cur.config,cur.configSri],[cur.ledger,cur.ledgerSri],[cur.app,cur.sri]]);
 const scriptCount=[...currentText.matchAll(/<script(?:\s|>)/g)].length;A.equal(scriptCount,4);A.ok(currentText.includes(exactTag(cur.config,cur.configSri)+'\n'+exactTag(cur.ledger,cur.ledgerSri)+'\n'+exactTag(cur.app,cur.sri)));
 for(const [u,i] of ss){const b=read(root,u.slice(2));A.equal(sri(b),i);A.ok(u.includes(sha(b)))}
 const config=read(root,cur.config.slice(2)),app=read(root,cur.app.slice(2));A.ok(config.length<=512*1024);A.ok(config.toString().startsWith('(()=>{\nconst GUIDE_CURRENT_GEM_BINDINGS='));A.ok(app.toString().includes('const guideGemExports=window.guideGemBoot?.exports||null;'));A.ok(app.toString().includes('const GUIDE_CURRENT_GEM_BINDINGS=guideGemExports?.bindings||Object.freeze({});'));
 for(const p of Object.values(out)){A.notEqual(cur.app,p.map.app);A.equal(fs.existsSync(path.join(root,p.map.app.slice(2))),false,'test-only prior app absent clean product')}
 const man=read(root,'data/current-gems/manifest.'+cur.gemManifest.sha256+'.json');A.equal(man.length,cur.gemManifest.bytes);A.equal(sha(man),cur.gemManifest.sha256);
 for(const [k,v] of Object.entries(cur.views))A.equal(sha(read(root,'views/'+k+'.'+v+'.html')),v);
 for(const rel of ['tools/current_gem_config_native_acceptance.cjs','tools/fixtures/current-gem-config-prior-v1/manifest.json','tools/fixtures/current-gem-config-prior-v1/closure.concat.gz'])A.equal(fs.existsSync(path.join(root,rel)),false);
 const v2=readV2Profile(root),v2next=readNextV2Profile(root,v2),v2688=read688V2Profile(root,v2next),v2690=read690V2Profile(root,v2688),v2691=read691V2Profile(root,v2690),v2692=read692V2Profile(root,v2691),v2693=read693V2Profile(root,v2692),v2694=read694V2Profile(root,v2693),v2695=read695V2Profile(root,v2694);
 return {prior:out,v2,v2next,v2688,v2690,v2691,v2692,v2693,v2694,v2695,current:{text:currentText,...currentMarker,manifest:JSON.parse(man),config,app},mixed:{...mixed,bytes:mixedBytes},root};
}
function mime(rel){if(rel==='index.html'||rel.endsWith('.html'))return 'text/html; charset=utf-8';if(rel.endsWith('.js'))return 'application/javascript; charset=utf-8';if(rel.endsWith('.json'))return 'application/json; charset=utf-8';throw Error('unsupported prior packed MIME '+rel)}
function servePrior(r,profile,base){
 const u=new URL(r.request().url());A.equal(u.origin,new URL(base).origin);
 const rel=u.pathname==='/'?'index.html':u.pathname.slice(1);if(u.search||!profile.has(rel))return r.fulfill({status:404,body:''});
 if(profile.local.has(rel))return r.fulfill({status:200,contentType:mime(rel),body:profile.read(rel)});
 // Shared bytes were authenticated by full fixture inventory; no current fallback for a different path.
 profile.read(rel);return r.continue();
}
const bounded=async(p,label)=>{let t;try{return await Promise.race([p,new Promise((_,reject)=>{t=setTimeout(()=>reject(Error(label)),5000)})])}finally{clearTimeout(t)}};
const defer=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}};
const routePath=r=>new URL(r.url()).pathname.slice(1);
const rootRequest=(r,base)=>r.isNavigationRequest()&&new URL(r.url()).origin===new URL(base).origin&&['/','/index.html'].includes(new URL(r.url()).pathname);
const exactOnce=(s,a,b)=>{A.equal(s.split(a).length,2);return s.replace(a,b)};
const changeMap=(p,fn)=>exactOnce(p.text,p.raw,JSON.stringify(fn(JSON.parse(p.raw))));
const home='.page-view.active #home-build-query',search='.page-view.active #search-global';
function track(p,base){const q=[],errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{const u=new URL(r.url());if(u.origin===new URL(base).origin)q.push({path:routePath(r),navigation:r.isNavigationRequest()})});return {q,errors,views:()=>q.filter(x=>x.path.startsWith('views/')).map(x=>x.path),data:()=>q.filter(x=>x.path.startsWith('data/current-gems/')).map(x=>x.path),roots:()=>q.filter(x=>x.navigation&&['','index.html'].includes(x.path)).length}}
async function ready(p,target){await p.locator(target).waitFor();A.equal(await p.locator('#guide-view-retry').isVisible(),false)}
async function retryReady(p,message){const button=p.getByRole('button',{name:'Try again',exact:true});await button.waitFor();A.equal(await p.locator('#guide-view-message[role=status]').innerText(),message);A.equal(await p.locator('.page-view.active').count(),0);A.ok(await p.locator('#mobile-pages-toggle').evaluate(e=>e.inert));A.ok(await p.locator('.pager-bar').evaluate(e=>e.inert));A.ok(await button.evaluate(e=>{const r=e.getBoundingClientRect();return document.activeElement===e&&r.top>=0&&r.bottom<=innerHeight&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}));return button}

function assert694Current(profiles){
 const old=profiles.v2694,cur=profiles.v2695;
 A.equal(cur.id,"695");
 A.equal(old.id,'694');A.equal(old.map.app,'./assets/guide.3eca3e1e10e92e996ebf4d554c99f086064cd564876fb1376f9435fe27e851b2.js');
 A.ok(old.local.has(old.map.app.slice(2)));A.equal(old.read(old.map.app.slice(2)).length,1370917);
 for(const p of [profiles.v2,profiles.v2next,profiles.v2688,profiles.v2690,profiles.v2691,profiles.v2692,profiles.v2693]){
  A.equal(p.map.app,old.map.app);A.equal(p.map.sri,old.map.sri);
 }
 A.equal(cur.map.app,'./assets/guide.c1dbdba43096794842eb584e16ad2fa8bbe63a226aad33426711b6f63f814c7d.js');
 A.equal(cur.map.sri,'sha256-wdvbpDCWeUhC61hOFq0vqLvmOiJqrTNCZxG29j+BTH0=');A.equal(cur.read(cur.map.app.slice(2)).length,1372987);A.equal(sri(cur.read(cur.map.app.slice(2))),cur.map.sri);
 A.equal(cur.map.config,'./assets/current-gems.1e77599d6715f0e6ee6c54928e458573465da3786ecea3488bd3f2bf2107f3cf.js');
 A.equal(cur.map.configSri,'sha256-HndZnWcV8ObubFSSjkWFc0Zdo3huzqNIi9PyvyEH888=');A.equal(cur.read(cur.map.config.slice(2)).length,487966);A.equal(sri(cur.read(cur.map.config.slice(2))),cur.map.configSri);
 A.equal(sha(Buffer.from(cur.text)),'e54a45f53a8b1b26e1ec5dc05bb22a1ffb6b54a9a618e61b355946561aafbaf2');
 A.notEqual(old.map.app,cur.map.app);A.notEqual(old.map.sri,cur.map.sri);A.notEqual(old.map.config,cur.map.config);A.notEqual(old.map.configSri,cur.map.configSri);
 A.equal(fs.existsSync(path.join(profiles.root,old.map.app.slice(2))),false);A.equal(fs.existsSync(path.join(profiles.root,old.map.config.slice(2))),false);
 A.equal(old.map.ledger,cur.map.ledger);A.equal(old.map.ledgerSri,cur.map.ledgerSri);A.deepEqual(old.map.views,cur.map.views);
 A.deepEqual(old.map.gemManifest,cur.map.gemManifest);A.deepEqual(old.manifest,cur.manifest);
 A.equal(cur.map.gemManifest.sha256,'a1cc8ec3dac64522bb93a2780261e8dd7a62ea61982a01a1b63993140df1b837');
 A.equal(cur.map.gemManifest.bytes,105871);
 for(const rel of ['tools/fixtures/current-gem-config-prior-v2-694/manifest.json','tools/fixtures/current-gem-config-prior-v2-694/closure.concat.gz'])A.equal(fs.existsSync(path.join(profiles.root,rel)),false);
}


function assert695Current(profiles){
 const old=profiles.v2695,cur=profiles.current;
 A.equal(old.id,'695');A.equal(old.map.app,cur.map.app);A.equal(old.map.sri,cur.map.sri);A.equal(old.map.app,'./assets/guide.c1dbdba43096794842eb584e16ad2fa8bbe63a226aad33426711b6f63f814c7d.js');
 A.equal(cur.app.length,1372987);A.equal(sha(cur.app),'c1dbdba43096794842eb584e16ad2fa8bbe63a226aad33426711b6f63f814c7d');
 A.equal(old.map.ledger,cur.map.ledger);A.equal(old.map.ledgerSri,cur.map.ledgerSri);A.deepEqual(old.map.views,cur.map.views);
 A.notEqual(old.map.config,cur.map.config);A.notEqual(old.map.configSri,cur.map.configSri);
 A.equal(cur.map.config,'./assets/current-gems.54cc2d164e7d7e1f60d80053920d61543aa055775909a9417533e163273f62f8.js');A.equal(cur.config.length,498592);A.equal(sri(cur.config),cur.map.configSri);
 A.equal(sha(Buffer.from(cur.text)),'5aaa1c2e4a35e1dc3d82476a2c964d792e28e7f67cdf691e95f34bd095e09e5d');
 A.equal(cur.map.gemManifest.sha256,'7531f0f2e96320ab3b1dfedd83c727c895c64e125ecda14a14c2492e1861bc40');A.equal(cur.map.gemManifest.bytes,106021);
 A.equal(cur.manifest.groups['8'].sha256,'df26b6cd0fb62d0e26dd81c7f5223ffa45af70208d6b77199a0c83f90b4f067e');
 A.notEqual(old.manifest.groups['8'].sha256,cur.manifest.groups['8'].sha256);
 A.equal(fs.existsSync(path.join(profiles.root,old.map.config.slice(2))),false);
}

async function nativeConfig(browser,engine,base,profiles){
 assert694Current(profiles);assert695Current(profiles);
 const cur=profiles.current,configPath=cur.map.config.slice(2),ledgerPath=cur.map.ledger.slice(2),appPath=cur.map.app.slice(2),overview='views/overview.'+cur.map.views.overview+'.html';
 const context=width=>browser.newContext({viewport:{width,height:844},isMobile:width<500&&engine!=='firefox',hasTouch:width<500,reducedMotion:'reduce'});
 const allow=(c,fn)=>c.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?fn(r):r.abort());
 // Preserve exact prior cold-hint overlap semantics in the new actual parser/defer order.
 for(const [width,hash,wants,target,view] of [[390,'',true,home,overview],[1280,'',false,home,overview],[390,'#page=search-roadmap',false,search,'views/search-roadmap.'+cur.map.views['search-roadmap']+'.html']]){
  const c=await context(width),p=await c.newPage(),t=track(p,base),seen=defer(),release=defer(),hint=defer();let hold=true;
  try{await allow(c,async r=>{const k=routePath(r.request());if(k===ledgerPath&&hold){seen.resolve();await release.promise;return r.continue()}if(k===overview)hint.resolve();return r.continue()});
   p.setDefaultTimeout(11000);await p.goto(base+hash,{waitUntil:'commit'});await bounded(seen.promise,'current ledger request not started');
   await p.waitForFunction(()=>!!window.guideGemBoot);A.equal(await p.evaluate(()=>typeof DATA==='undefined'&&typeof GUIDE_VIEW_ASSETS==='undefined'),true);
   if(wants)await bounded(hint.promise,'config-first Home hint must overlap blocked ledger');
   A.equal(await p.evaluate(()=>!!window.guideColdHome),wants);A.deepEqual(t.views(),wants?[overview]:[]);A.deepEqual(t.data(),[]);
   A.equal(await p.locator('script').count(),4);hold=false;release.resolve();await ready(p,target);
   A.deepEqual(t.views(),[view]);A.equal(t.roots(),1);A.deepEqual(t.errors,[]);A.deepEqual([...new Set(t.q.filter(x=>/^assets\/(?:current-gems|ledger|guide)\.[0-9a-f]{64}\.js$/.test(x.path)).map(x=>x.path))].sort(),[configPath,ledgerPath,appPath].sort());
  }finally{hold=false;release.resolve();await c.close()}
 }
 // Actual missing/failed/mixed configuration rejects before hint and only same-URL explicit recovery.
 const oldGems=profiles.prior['682'];const oldManifestPath=Object.keys(oldGems.inventory).find(k=>k.startsWith('data/current-gems/manifest.'));
 A.ok(oldManifestPath);const oldManifestBytes=oldGems.read(oldManifestPath);
 const badRoots=[
 ['missing-config-tag',exactOnce(cur.text,exactTag(cur.map.config,cur.map.configSri)+'\n',''),null],
 ['invalid-config-sri',exactOnce(cur.text,exactTag(cur.map.config,cur.map.configSri),exactTag(cur.map.config,cur.map.sri)),null],
 ['mixed-older-gem-pin',changeMap(cur,b=>({...b,gemManifest:{bytes:oldManifestBytes.length,sha256:sha(oldManifestBytes)}})),null],
 ['mixed-valid-older-config',exactOnce(changeMap(cur,b=>({...b,config:'./'+profiles.mixed.path,configSri:profiles.mixed.sri})),exactTag(cur.map.config,cur.map.configSri),exactTag('./'+profiles.mixed.path,profiles.mixed.sri)),'mixed'],
 ['swapped-config-ledger',exactOnce(cur.text,exactTag(cur.map.config,cur.map.configSri)+'\n'+exactTag(cur.map.ledger,cur.map.ledgerSri),exactTag(cur.map.ledger,cur.map.ledgerSri)+'\n'+exactTag(cur.map.config,cur.map.configSri)),null],
 ['late-marker',exactOnce(cur.text,'</body>','<div data-guide-view-v1="invalid"></div></body>'),null],
 ['duplicate-config',exactOnce(cur.text,exactTag(cur.map.config,cur.map.configSri),exactTag(cur.map.config,cur.map.configSri)+'\n'+exactTag(cur.map.config,cur.map.configSri)),null],
 ['config-503',cur.text,503],['config-wrong-bytes',cur.text,200]
 ];
 for(const [name,text,fail] of badRoots){
  const c=await context(390),p=await c.newPage(),t=track(p,base);let first=true,broken=true;
  try{await allow(c,r=>{if(rootRequest(r.request(),base)&&first){first=false;return r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:text})}if(broken&&fail==='mixed'&&routePath(r.request())===profiles.mixed.path)return r.fulfill({status:200,contentType:'application/javascript',body:profiles.mixed.bytes});if(broken&&typeof fail==='number'&&routePath(r.request())===configPath)return r.fulfill({status:fail,contentType:'application/javascript',body:'window.badCurrentGemConfigExecuted=true;'});return r.continue()});
   p.setDefaultTimeout(11000);await p.goto(base,{waitUntil:'domcontentloaded'});const retry=await retryReady(p,'The guide files didn’t match. Try again to reload.');
   A.equal(await p.evaluate(()=>window.badCurrentGemConfigExecuted),undefined);A.deepEqual(t.views(),[]);A.deepEqual(t.data(),[]);A.deepEqual(t.errors,[]);A.equal(t.roots(),1);
   broken=false;const next=p.waitForEvent('domcontentloaded');await retry.tap();await next;await ready(p,home);A.equal(p.url(),base);A.equal(t.roots(),2);A.deepEqual(t.views(),[overview]);A.deepEqual(t.errors,[]);
  }finally{await c.close()}
 }

 // Both reverse profile mixes use genuine authenticated classic scripts. Never accept lexical errors.
 {const prior=profiles.prior['684'],oldMark=marker(prior.text,1),oldApp=prior.map.app,oldSri=prior.map.sri;
  const [oldLedger,oldLedgerSri]=prior.start[0],oldLedgerBytes=prior.read(oldLedger.slice(2));A.equal(sri(oldLedgerBytes),oldLedgerSri);A.ok(oldLedger.includes(sha(oldLedgerBytes)));
  const oldRoot=exactOnce(exactOnce(prior.text,oldMark.raw,JSON.stringify({...oldMark.map,app:cur.map.app,sri:cur.map.sri})),exactTag(oldApp,oldSri),exactTag(cur.map.app,cur.map.sri));
  const reverse=exactOnce(changeMap(cur,b=>({...b,app:oldApp,sri:oldSri})),exactTag(cur.map.app,cur.map.sri),exactTag(oldApp,oldSri));
  for(const [name,text,hash,wantsHint] of [['v1-root-stable-direct',oldRoot,'#page=search-roadmap',false],['v1-root-stable-cold',oldRoot,'',true],['v2-root-conventional',reverse,'',false]]){
   const c=await context(390),p=await c.newPage(),t=track(p,base);let first=true,broken=true;const seen=defer(),release=defer();
   const oldProfile=name.startsWith('v1-root-stable-'),expectedLedger=oldProfile?oldLedger:cur.map.ledger,expectedLedgerSri=oldProfile?oldLedgerSri:cur.map.ledgerSri,ledgerResponses=[];
   p.on('response',response=>{const req=response.request();if(req.resourceType()==='script'&&new URL(req.url()).origin===new URL(base).origin&&/^assets\/ledger\.[a-f0-9]{64}\.js$/.test(routePath(req)))ledgerResponses.push([routePath(req),response.status()])});
   try{
    await allow(c,async r=>{if(first&&rootRequest(r.request(),base)){first=false;return r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:text})}
     const k=routePath(r.request());if(broken&&oldProfile&&k===oldLedger.slice(2))return r.fulfill({status:200,contentType:'application/javascript',body:oldLedgerBytes});
     if(broken&&k===oldApp.slice(2))return r.fulfill({status:200,contentType:'application/javascript',body:prior.read(k)});
     if(broken&&wantsHint&&k===overview){seen.resolve();await release.promise;return r.abort()}
     return r.continue()});
    p.setDefaultTimeout(11000);await p.goto(base+hash,{waitUntil:'domcontentloaded'});
    if(wantsHint)await bounded(seen.promise,'authentic v1 cold hint did not start');
    const retry=await retryReady(p,'The guide files didn’t match. Try again to reload.');
    A.deepEqual(ledgerResponses,[[expectedLedger.slice(2),200]]);A.equal(await p.locator('script[src="'+expectedLedger+'"][integrity="'+expectedLedgerSri+'"]').count(),1);
    A.equal(await p.evaluate(()=>typeof DATA==='object'&&DATA!==null&&Array.isArray(DATA.classes)&&DATA.classes.length>0&&typeof guideDataReady!=='undefined'&&guideDataReady),true,'authenticated expected ledger actually executed before mixed-root rejection');
    A.equal(await p.evaluate(()=>typeof window.guideColdHome), 'undefined');A.deepEqual(t.views(),wantsHint?[overview]:[]);A.deepEqual(t.data(),[]);A.deepEqual(t.errors,[]);A.equal(t.roots(),1);
    broken=false;release.resolve();const next=p.waitForEvent('domcontentloaded');await retry.tap();await next;await ready(p,hash?search:home);
    A.equal(p.url(),base+hash);A.equal(t.roots(),2);A.deepEqual(ledgerResponses,[[expectedLedger.slice(2),200],[ledgerPath,200]]);A.equal(await p.locator('script[src="'+cur.map.ledger+'"][integrity="'+cur.map.ledgerSri+'"]').count(),1);
    A.deepEqual(t.views(),[...(wantsHint?[overview]:[]),hash?'views/search-roadmap.'+cur.map.views['search-roadmap']+'.html':overview]);A.deepEqual(t.errors,[]);
   }finally{broken=false;release.resolve();await c.close()}
  }
 }
 // Genuine current split Home→Tips native history, exact stylesheet and focus/hit at both widths.
 for(const width of [320,1280]){
  const c=await context(width),p=await c.newPage(),t=track(p,base),tips='views/tips.'+cur.map.views.tips+'.html';
  const styles=[...cur.text.matchAll(/<link[^>]+href="(\.\/assets\/guide\.[a-f0-9]{64}\.css)"[^>]+integrity="([^"]+)"[^>]*>/g)];
  A.equal(styles.length,1);const css=styles[0][1],integrity=styles[0][2];A.equal(sri(read(profiles.root,css.slice(2))),integrity);
  async function fullHit(selector){await p.waitForFunction(sel=>{const el=document.querySelector(sel),r=el?.getBoundingClientRect(),v=window.visualViewport;if(!r||!r.width||!r.height||document.activeElement!==el)return false;const top=Math.max(v?.offsetTop||0,...[...document.querySelectorAll('.top-chrome,.mobile-bar')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));const bottom=(v?.offsetTop||0)+(v?.height||innerHeight),left=v?.offsetLeft||0,right=left+(v?.width||innerWidth);return r.top>=top&&r.bottom<=bottom&&r.left>=left&&r.right<=right&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));},selector)}
  async function checkCSS(){A.deepEqual(t.q.filter(x=>/^assets\/guide\.[a-f0-9]{64}\.css$/.test(x.path)).map(x=>x.path),[css.slice(2)]);A.equal(await p.evaluate(({css,integrity})=>{const links=[...document.querySelectorAll('link[rel="stylesheet"]')].filter(l=>/\/assets\/guide\.[0-9a-f]{64}\.css$/.test(new URL(l.href).pathname));if(links.length!==1)return false;const l=links[0];return l.getAttribute('href')===css&&l.getAttribute('integrity')===integrity&&!!l.sheet&&l.sheet.href===l.href&&l.sheet.cssRules.length>0;},{css,integrity}),true)}
  try{await allow(c,r=>r.continue());p.setDefaultTimeout(11000);await p.goto(base);await ready(p,home);await checkCSS();A.deepEqual(t.views(),[overview]);const source='#page-overview.active #home-short-session-30',choice='#page-tips.active #short-session-choice-30',link=p.locator(source);await link.scrollIntoViewIfNeeded();await link.focus();await fullHit(source);const depth=await p.evaluate(()=>history.length);await p.keyboard.press('Enter');await p.locator(choice).waitFor();A.equal(new URL(p.url()).hash,'#short-session-tip-30');A.equal(await p.locator(choice).innerText(),'30 minutes: pick up your loot, unlock a waypoint or return to town, and check your weapon and flasks.');A.equal(await p.locator('#short-session-stop-note').innerText(),'Checkpoints are local. Portals, cleared areas and active Waystone maps can expire.');await fullHit(choice);A.equal(await p.evaluate(()=>history.length),depth+1);A.deepEqual(t.views(),[overview,tips]);await p.goBack();await ready(p,home);await fullHit(source);A.equal(p.url(),base);await p.goForward();await p.locator(choice).waitFor();await fullHit(choice);A.equal(new URL(p.url()).hash,'#short-session-tip-30');A.equal(await p.evaluate(()=>history.length),depth+1);A.deepEqual(t.views(),[overview,tips]);A.equal(t.roots(),1);A.deepEqual(t.errors,[]);await checkCSS();A.deepEqual(t.data(),[]);
  }finally{await c.close()}
 }
 // Browser SRI on the actual stable application: config may validly start its hint, but invalid app bytes never mount.
 {const c=await context(390),p=await c.newPage(),t=track(p,base);let broken=true;
  try{await allow(c,r=>broken&&routePath(r.request())===appPath?r.fulfill({status:200,contentType:'application/javascript',body:'window.badStableAppExecuted=true;'}):r.continue());
   p.setDefaultTimeout(11000);await p.goto(base,{waitUntil:'domcontentloaded'});A.equal(await p.evaluate(()=>typeof GUIDE_VIEW_ASSETS==='undefined'&&window.badStableAppExecuted===undefined),true);
   A.equal(await p.locator('.page-view.active').count(),0);A.deepEqual(t.views(),[overview]);A.equal(t.roots(),1);A.deepEqual(t.errors,[]);
   broken=false;await p.reload();await ready(p,home);A.equal(t.roots(),2);A.deepEqual(t.views(),[overview,overview]);A.deepEqual(t.errors,[]);
  }finally{await c.close()}}

 // Real old bytes at the newly pinned app path are not a compatible fallback.
 {const c=await context(390),p=await c.newPage(),t=track(p,base),old=profiles.v2694,historic=profiles.v2695;let broken=true,served=0;
  try{await allow(c,r=>{if(broken&&routePath(r.request())===appPath){served++;return r.fulfill({status:200,contentType:'application/javascript',body:old.read(old.map.app.slice(2))})}return servePrior(r,historic,base)});
   p.setDefaultTimeout(11000);await p.goto(base,{waitUntil:'domcontentloaded'});A.equal(served,1);
   A.equal(await p.evaluate(()=>typeof GUIDE_VIEW_ASSETS==='undefined'),true);A.equal(await p.locator('.page-view.active').count(),0);
   A.deepEqual(t.views(),[overview]);A.deepEqual(t.data(),[]);A.equal(t.roots(),1);A.deepEqual(t.errors,[]);
   broken=false;await p.reload();await ready(p,home);A.equal(served,1);A.equal(t.roots(),2);A.deepEqual(t.views(),[overview,overview]);A.deepEqual(t.data(),[]);A.deepEqual(t.errors,[]);
  }finally{await c.close()}}

 // Coherent safe missing view remains ordinary path Retry, not startup reload.
 {const c=await context(390),p=await c.newPage(),t=track(p,base),wrong='views/overview.'+'0'.repeat(64)+'.html';let first=true;
  try{A.equal(fs.existsSync(path.join(profiles.root,wrong)),false);await allow(c,r=>{if(rootRequest(r.request(),base)&&first){first=false;return r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:changeMap(cur,b=>({...b,views:{...b.views,overview:'0'.repeat(64)}}))})}return r.continue()});
   p.setDefaultTimeout(11000);await p.goto(base,{waitUntil:'domcontentloaded'});const retry=p.getByRole('button',{name:'Try again',exact:true});await retry.waitFor();A.match(await p.locator('#guide-view-message').innerText(),/^Couldn’t load Home\./);A.deepEqual(t.views(),[wrong]);
   await retry.tap();await p.waitForFunction(()=>document.getElementById('guide-view-message')?.innerText.startsWith('Couldn’t load Home.'));A.deepEqual(t.views(),[wrong,wrong]);A.equal(t.roots(),1);A.equal(await p.locator('.page-view.active').count(),0);await p.reload();await ready(p,home);A.deepEqual(t.views(),[wrong,wrong,overview]);A.equal(t.roots(),2);A.deepEqual(t.errors,[]);
  }finally{await c.close()}}
 // Both actual conventional generations opened before new-root use. Same origin, no old path fallback into current.
 for(const width of [320,1280]){
  const c=await context(width),assign=new Map();const page=async(profile)=>{const p=await c.newPage();if(profile)assign.set(p,profile);p.setDefaultTimeout(11000);return {p,t:track(p,base),profile}};
  const ids=[['p100-sk-lightning-arrow','Lightning Arrow',6],['p100-sk-furious-slam','Furious Slam',10]];
  function dataPaths(pr){const rel=Object.keys(pr.inventory).find(k=>k.startsWith('data/current-gems/manifest.'));A.ok(rel);const m=JSON.parse(pr.read(rel));return [rel,...ids.map(([owner])=>{const rid=owner==='p100-sk-lightning-arrow'?'rg101-c55540efd64d24b01fb15258':'rg101-d019aadf0bd0ffa48b594a73';const row=m.roster.find(x=>x.id===rid);A.ok(row);return 'data/current-gems/'+row.bucket+'.'+m.groups[row.bucket].sha256+'.json'})]}
  const currentPaths=['data/current-gems/manifest.'+cur.map.gemManifest.sha256+'.json',...ids.map(([owner])=>{const rid=owner==='p100-sk-lightning-arrow'?'rg101-c55540efd64d24b01fb15258':'rg101-d019aadf0bd0ffa48b594a73';const row=cur.manifest.roster.find(x=>x.id===rid);A.ok(row);return 'data/current-gems/'+row.bucket+'.'+cur.manifest.groups[row.bucket].sha256+'.json'})];
  const drawer=(p,id)=>p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"] details[data-current-gem-owner="'+id+'"]');
  const enter=async(h,[id,name,amount])=>{const d=drawer(h.p,id);await d.waitFor();A.equal(await d.evaluate(n=>!n.open),true);const summary=d.locator(':scope > summary');await summary.scrollIntoViewIfNeeded();await summary.press('Enter');const table=d.getByRole('table',{name:name+' current gem stats · 1.0.1',exact:true});await table.waitFor();A.equal(await table.getByRole('rowheader',{name:'Mana cost',exact:true}).locator('..').getByRole('cell').innerText(),amount+' Mana');A.equal(await d.getByRole('link',{name:'RePoE 1.0.1.2.3 ↗',exact:true}).count(),1);A.ok(await h.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))};
  try{await allow(c,r=>{const pr=assign.get(r.request().frame().page());if(pr)return servePrior(r,pr,base);const rel=routePath(r.request());if([...Object.values(profiles.prior),profiles.v2,profiles.v2next,profiles.v2688,profiles.v2690,profiles.v2691,profiles.v2692,profiles.v2693,profiles.v2694,profiles.v2695].some(p=>p.local.has(rel))&&!fs.existsSync(path.join(profiles.root,rel)))return r.abort();return r.continue()});
   const oldA=await page(profiles.prior['682']),oldB=await page(profiles.prior['683']),oldC=await page(profiles.prior['684']);
   for(const h of [oldA,oldB,oldC]){await h.p.goto(base+'#'+ids[0][0]);await drawer(h.p,ids[0][0]).waitFor();A.deepEqual(h.t.data(),[]);A.equal(await h.p.locator('script[src="'+h.profile.map.app+'"]').count(),1)}
   const oldV2=await page(profiles.v2),charged='p100-support-review-charged-sparks';
   const chargedDrawer=h=>drawer(h.p,charged);
   await oldV2.p.goto(base+'#'+charged);await chargedDrawer(oldV2).waitFor();A.deepEqual(oldV2.t.data(),[]);A.equal(await oldV2.p.locator('script[src="'+profiles.v2.map.config+'"][integrity="'+profiles.v2.map.configSri+'"]').count(),1);
   const oldNext=await page(profiles.v2next),chill='p100-sup-creeping-chill',chillDrawer=h=>drawer(h.p,chill);
   await oldNext.p.goto(base+'#'+chill);await chillDrawer(oldNext).waitFor();A.deepEqual(oldNext.t.data(),[]);A.equal(await oldNext.p.locator('script[src="'+profiles.v2next.map.config+'"][integrity="'+profiles.v2next.map.configSri+'"]').count(),1);
   const old688=await page(profiles.v2688),waveOwner='sg-62953b9783014e47',waveName='Wave of Frost',waveRoute='#page=search-roadmap';
   const waveCard=h=>h.p.locator('#page-search-roadmap.active #container-global [data-eid="'+waveOwner+'"]');
   const waveOpener=h=>waveCard(h).locator('.toggle-label');
   const waveDrawer=h=>drawer(h.p,waveOwner);
   const waveFilters=async h=>{
    A.equal(new URL(h.p.url()).hash,waveRoute);
    A.equal(await h.p.locator('#search-global').inputValue(),waveName);
    A.equal(await h.p.locator('#cat-global').inputValue(),'ALL');
    A.equal(await h.p.locator('#source-global').inputValue(),'ALL_NUMBERS');
   };
   const openWaveSearch=async(h,map)=>{
    await h.p.goto(base+waveRoute);await h.p.locator('#page-search-roadmap.active').waitFor();
    await h.p.locator('#cat-global').selectOption('ALL');await h.p.locator('#source-global').selectOption('ALL_NUMBERS');await h.p.locator('#search-global').fill(waveName);
    const opener=waveOpener(h);await opener.waitFor();await waveFilters(h);
    A.equal(await waveCard(h).count(),1);A.equal(await opener.getAttribute('aria-expanded'),'false');A.deepEqual(h.t.data(),[]);
    for(const [src,sri] of [[map.config,map.configSri],[map.ledger,map.ledgerSri],[map.app,map.sri]])
     A.equal(await h.p.locator('script[src="'+src+'"][integrity="'+sri+'"]').count(),1);
    await opener.press('Enter');await waveDrawer(h).waitFor();await waveFilters(h);
    A.equal(await opener.getAttribute('aria-expanded'),'true');A.equal(await waveDrawer(h).evaluate(n=>!n.open),true);
    A.deepEqual(h.t.data(),[]);A.deepEqual(h.t.errors,[]);
   };
   const backWaveSearch=async(h,expectedPaths)=>{
    await h.p.goBack();const opener=waveOpener(h);await opener.waitFor();
    await h.p.waitForFunction(n=>document.activeElement===n,await opener.elementHandle());await waveFilters(h);
    A.equal(await waveCard(h).count(),1);A.equal(await opener.getAttribute('aria-expanded'),'false');
    A.equal(await waveDrawer(h).count(),0);A.deepEqual(h.t.data(),expectedPaths);A.deepEqual(h.t.errors,[]);
   };
   await openWaveSearch(old688,profiles.v2688.map);
   const old690=await page(profiles.v2690),arcticOwner='sg-28d872fdd6921885',arcticName='Arctic Howl',arcticRoute='#page=search-roadmap';
   const arcticCard=h=>h.p.locator('#page-search-roadmap.active #container-global [data-eid="'+arcticOwner+'"]');
   const arcticOpener=h=>arcticCard(h).locator('.toggle-label');
   const arcticDrawer=h=>drawer(h.p,arcticOwner);
   const arcticFilters=async h=>{
    A.equal(new URL(h.p.url()).hash,arcticRoute);
    A.equal(await h.p.locator('#search-global').inputValue(),arcticName);
    A.equal(await h.p.locator('#cat-global').inputValue(),'ALL');
    A.equal(await h.p.locator('#source-global').inputValue(),'ALL_NUMBERS');
   };
   const openArcticSearch=async(h,map)=>{
    await h.p.goto(base+arcticRoute);await h.p.locator('#page-search-roadmap.active').waitFor();
    await h.p.locator('#cat-global').selectOption('ALL');await h.p.locator('#source-global').selectOption('ALL_NUMBERS');await h.p.locator('#search-global').fill(arcticName);
    const opener=arcticOpener(h);await opener.waitFor();await arcticFilters(h);
    A.equal(await arcticCard(h).count(),1);A.equal(await opener.getAttribute('aria-expanded'),'false');A.deepEqual(h.t.data(),[]);
    for(const [src,sri] of [[map.config,map.configSri],[map.ledger,map.ledgerSri],[map.app,map.sri]])
     A.equal(await h.p.locator('script[src="'+src+'"][integrity="'+sri+'"]').count(),1);
    await opener.press('Enter');await arcticDrawer(h).waitFor();await arcticFilters(h);
    A.equal(await opener.evaluate(e=>document.activeElement===e),true);
    A.equal(await opener.getAttribute('aria-expanded'),'true');A.equal(await arcticDrawer(h).evaluate(n=>!n.open),true);
    A.deepEqual(h.t.data(),[]);A.deepEqual(h.t.errors,[]);
   };
   const backArcticSearch=async(h,expectedPaths)=>{
    await h.p.goBack();const opener=arcticOpener(h);await opener.waitFor();
    await h.p.waitForFunction(n=>document.activeElement===n,await opener.elementHandle());await arcticFilters(h);
    A.equal(await arcticCard(h).count(),1);A.equal(await opener.getAttribute('aria-expanded'),'false');
    A.equal(await arcticDrawer(h).count(),0);A.deepEqual(h.t.data(),expectedPaths);A.deepEqual(h.t.errors,[]);
   };
   await openArcticSearch(old690,profiles.v2690.map);
   const old691=await page(profiles.v2691),thunderOwner='p100-sk-thunderstorm',thunderName='Thunderstorm',thunderRoute='#page=search-roadmap';
   const thunderCard=h=>h.p.locator('#page-search-roadmap.active #container-global [data-eid="'+thunderOwner+'"]');
   const thunderOpener=h=>thunderCard(h).locator('.toggle-label');
   const thunderDrawer=h=>drawer(h.p,thunderOwner);
   const thunderFilters=async h=>{
    A.equal(new URL(h.p.url()).hash,thunderRoute);
    A.equal(await h.p.locator('#search-global').inputValue(),thunderName);
    A.equal(await h.p.locator('#cat-global').inputValue(),'ALL');
    A.equal(await h.p.locator('#source-global').inputValue(),'ALL_NUMBERS');
   };
   const openThunderSearch=async(h,map)=>{
    await h.p.goto(base+thunderRoute);await h.p.locator('#page-search-roadmap.active').waitFor();
    await h.p.locator('#cat-global').selectOption('ALL');await h.p.locator('#source-global').selectOption('ALL_NUMBERS');await h.p.locator('#search-global').fill(thunderName);
    const opener=thunderOpener(h);await opener.waitFor();await thunderFilters(h);
    A.equal(await thunderCard(h).count(),1);A.equal(await opener.getAttribute('aria-expanded'),'false');A.deepEqual(h.t.data(),[]);
    for(const [src,sri] of [[map.config,map.configSri],[map.ledger,map.ledgerSri],[map.app,map.sri]])
     A.equal(await h.p.locator('script[src="'+src+'"][integrity="'+sri+'"]').count(),1);
    await opener.press('Enter');await thunderDrawer(h).waitFor();await thunderFilters(h);
    A.equal(await opener.evaluate(e=>document.activeElement===e),true);
    A.equal(await opener.getAttribute('aria-expanded'),'true');A.equal(await thunderDrawer(h).evaluate(n=>!n.open),true);
    A.deepEqual(h.t.data(),[]);A.deepEqual(h.t.errors,[]);
   };
   const backThunderSearch=async(h,expectedPaths)=>{
    await h.p.goBack();const opener=thunderOpener(h);await opener.waitFor();
    await h.p.waitForFunction(n=>document.activeElement===n,await opener.elementHandle());await thunderFilters(h);
    A.equal(await thunderCard(h).count(),1);A.equal(await opener.getAttribute('aria-expanded'),'false');
    A.equal(await thunderDrawer(h).count(),0);A.deepEqual(h.t.data(),expectedPaths);A.deepEqual(h.t.errors,[]);
   };
   await openThunderSearch(old691,profiles.v2691.map);
   const old692=await page(profiles.v2692),enfeebleOwner='p100-sk-enfeeble',enfeebleName='Enfeeble',enfeebleRoute='#page=search-roadmap';
   const enfeebleCard=h=>h.p.locator('#page-search-roadmap.active #container-global [data-eid="'+enfeebleOwner+'"]');
   const enfeebleOpener=h=>enfeebleCard(h).locator('.toggle-label');
   const enfeebleDrawer=h=>drawer(h.p,enfeebleOwner);
   const enfeebleFilters=async h=>{
    A.equal(new URL(h.p.url()).hash,enfeebleRoute);
    A.equal(await h.p.locator('#search-global').inputValue(),enfeebleName);
    A.equal(await h.p.locator('#cat-global').inputValue(),'ALL');
    A.equal(await h.p.locator('#source-global').inputValue(),'ALL_NUMBERS');
   };
   const openEnfeebleSearch=async(h,map)=>{
    await h.p.goto(base+enfeebleRoute);await h.p.locator('#page-search-roadmap.active').waitFor();
    await h.p.locator('#cat-global').selectOption('ALL');await h.p.locator('#source-global').selectOption('ALL_NUMBERS');await h.p.locator('#search-global').fill(enfeebleName);
    const opener=enfeebleOpener(h);await opener.waitFor();await enfeebleFilters(h);
    A.equal(await enfeebleCard(h).count(),1);A.equal(await opener.getAttribute('aria-expanded'),'false');A.deepEqual(h.t.data(),[]);
    for(const [src,sri] of [[map.config,map.configSri],[map.ledger,map.ledgerSri],[map.app,map.sri]])
     A.equal(await h.p.locator('script[src="'+src+'"][integrity="'+sri+'"]').count(),1);
    await opener.press('Enter');await enfeebleDrawer(h).waitFor();await enfeebleFilters(h);
    A.equal(await opener.evaluate(e=>document.activeElement===e),true);
    A.equal(await opener.getAttribute('aria-expanded'),'true');A.equal(await enfeebleDrawer(h).evaluate(n=>!n.open),true);
    A.deepEqual(h.t.data(),[]);A.deepEqual(h.t.errors,[]);
   };
   const backEnfeebleSearch=async(h,expectedPaths)=>{
    await h.p.goBack();const opener=enfeebleOpener(h);await opener.waitFor();
    await h.p.waitForFunction(n=>document.activeElement===n,await opener.elementHandle());await enfeebleFilters(h);
    A.equal(await enfeebleCard(h).count(),1);A.equal(await opener.getAttribute('aria-expanded'),'false');
    A.equal(await enfeebleDrawer(h).count(),0);A.deepEqual(h.t.data(),expectedPaths);A.deepEqual(h.t.errors,[]);
   };
   await openEnfeebleSearch(old692,profiles.v2692.map);

   // Authentic #693 opens without new cohort binding, while same-identity compact witnesses survive.
   const old693=await page(profiles.v2693);
   const support693=[
    {owner:'p100-support-review-rapid-attacks-ii',rid:'rg101-ccfd3a20722f9d1fe9007020',name:'Rapid Attacks II',scope:'ALL',cost:'100%',effects:[['Increased attack speed','20%','Supported Attacks; excludes Herald skills and skills without attack or cast time.']]},
    {owner:'sg-89b68b4c5810d288',rid:'rg101-89b68b4c5810d288555d6b34',name:'Meat Shield II',scope:'ALL_NUMBERS',cost:'100%',effects:[['Less damage dealt','40%','Damageable Minions created by supported skills'],['Less damage taken','40%','Damageable Minions created by supported skills']]},
    {owner:'p100-support-review-rip',rid:'rg101-91bbb59da39396f76674655a',name:'Rip',scope:'ALL_NUMBERS',cost:'110%',effects:[
     ['Blood Remnant duration','8 s','Supported Melee Attacks you use or Trigger yourself that Hit create a Blood Remnant on killing a Bleeding enemy. Collect it for the regeneration buff, capped at 100% increased Life regeneration rate.'],
     ['Remnant creation radius','1.5 metres','Supported Melee Attacks you use or Trigger yourself that Hit create a Blood Remnant on killing a Bleeding enemy. Collect it for the regeneration buff, capped at 100% increased Life regeneration rate.'],
     ['Increased Life regeneration rate per Remnant','10%','Supported Melee Attacks you use or Trigger yourself that Hit create a Blood Remnant on killing a Bleeding enemy. Collect it for the regeneration buff, capped at 100% increased Life regeneration rate.'],
     ['Life regeneration buff duration','8 s','Supported Melee Attacks you use or Trigger yourself that Hit create a Blood Remnant on killing a Bleeding enemy. Collect it for the regeneration buff, capped at 100% increased Life regeneration rate.']]}
   ];
   const card693=(h,w)=>h.p.locator('#page-search-roadmap.active #container-global [data-eid="'+w.owner+'"]');
   const opener693=(h,w)=>card693(h,w).locator('.toggle-label');
   const filters693=async(h,w)=>{
    A.equal(new URL(h.p.url()).hash,'#page=search-roadmap');
    A.equal(await h.p.locator('#search-global').inputValue(),w.name);
    A.equal(await h.p.locator('#cat-global').inputValue(),'ALL');
    A.equal(await h.p.locator('#source-global').inputValue(),w.scope);
   };
   const boot693=async(h,map)=>{
    await h.p.goto(base);await ready(h.p,home);A.deepEqual(h.t.data(),[]);
    for(const [src,sri] of [[map.config,map.configSri],[map.ledger,map.ledgerSri],[map.app,map.sri]])
     A.equal(await h.p.locator('script[src="'+src+'"][integrity="'+sri+'"]').count(),1);
    await h.p.goto(base+'#page=search-roadmap');await h.p.locator('#page-search-roadmap.active').waitFor();
    A.deepEqual(h.t.data(),[]);A.deepEqual(h.t.errors,[]);
   };
   const open693=async(h,w,absent,priorPaths)=>{
    await h.p.locator('#cat-global').selectOption('ALL');await h.p.locator('#source-global').selectOption(w.scope);await h.p.locator('#search-global').fill(w.name);
    const opener=opener693(h,w);await opener.waitFor();await filters693(h,w);
    A.equal(await card693(h,w).count(),1);A.equal(await opener.getAttribute('aria-expanded'),'false');A.deepEqual(h.t.data(),priorPaths);
    await opener.press('Enter');
    const d=drawer(h.p,w.owner);if(absent){const region=h.p.getByRole('region',{name:'Support gem details: '+w.name,exact:true});await region.waitFor();A.equal(await d.count(),0);A.equal(await region.getByText('From the 1.0 patch notes (partial)',{exact:true}).count(),1)}
    else{await d.waitFor();A.equal(await d.evaluate(n=>!n.open),true)}
    A.equal(await opener.getAttribute('aria-expanded'),'true');
    A.equal(await opener.evaluate(e=>document.activeElement===e),true);await filters693(h,w);
    A.deepEqual(h.t.data(),priorPaths);A.deepEqual(h.t.errors,[]);
   };
   const values693=async(h,w,profile,priorPaths)=>{
    const m=profile?profile.manifest:cur.manifest,map=profile?profile.map:cur.map,row=m.roster.find(x=>x.id===w.rid);A.ok(row&&row.has_numbers);
    const wanted=['data/current-gems/manifest.'+map.gemManifest.sha256+'.json','data/current-gems/'+row.bucket+'.'+m.groups[row.bucket].sha256+'.json'];
    const expected=[...new Set([...priorPaths,...wanted])],d=drawer(h.p,w.owner);
    const summary=d.locator(':scope > summary');await summary.scrollIntoViewIfNeeded();await summary.press('Enter');A.equal(await summary.evaluate(e=>document.activeElement===e),true);
    const table=d.getByRole('table',{name:w.name+' current gem stats · 1.0.1',exact:true});await table.waitFor();
    A.equal(await d.getByRole('combobox',{name:'Gem level',exact:true}).count(),0);A.equal(await table.locator('tbody tr').count(),1+w.effects.length);
    const all=[['Cost multiplier',w.cost,null],...w.effects];
    for(const [label,want,condition] of all){
     const headers=table.getByRole('rowheader'),r=headers.and(table.locator('xpath=.//th[@scope="row" and text()[1]="'+label+'"]'));
     A.equal(await r.count(),1);A.deepEqual(await r.locator('.source-tag').allTextContents(),condition?[condition,'No level specified']:['No level specified']);
     A.equal(await r.locator('..').getByRole('cell').innerText(),want);
    }
    A.equal(await d.getByRole('link',{name:'RePoE 1.0.1.2.3 ↗',exact:true}).count(),1);A.ok(await h.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    A.deepEqual(h.t.data(),expected);A.deepEqual(h.t.errors,[]);return expected;
   };
   const back693=async(h,w,paths)=>{
    await h.p.goBack();const opener=opener693(h,w);await opener.waitFor();await h.p.waitForFunction(n=>document.activeElement===n,await opener.elementHandle());await filters693(h,w);
    A.equal(await card693(h,w).count(),1);A.equal(await opener.getAttribute('aria-expanded'),'false');A.equal(await drawer(h.p,w.owner).count(),0);A.deepEqual(h.t.data(),paths);A.deepEqual(h.t.errors,[]);
   };
   await boot693(old693,profiles.v2693.map);await open693(old693,support693[0],true,[]);

   // New app generation: old #694 genuinely booted first; no gem fetch in UI-only journey.
   const old694=await page(profiles.v2694);
   const cue694='Gas Grenade uses a level 5 Uncut Skill Gem; Explosive Grenade uses level 1.';
   const url694='https://pathofexile2.com/community/post/683/comment/1831#:~:text=Enfeeble%3A%20Now%20has%20a%20Duration';
   const boot694=async(h,map)=>{
    await h.p.goto(base);await ready(h.p,home);
    for(const [src,sri] of [[map.config,map.configSri],[map.ledger,map.ledgerSri],[map.app,map.sri]]) A.equal(await h.p.locator('script[src="'+src+'"][integrity="'+sri+'"]').count(),1);
    A.deepEqual(h.t.views(),['views/overview.'+map.views.overview+'.html']);A.deepEqual(h.t.data(),[]);A.deepEqual(h.t.errors,[]);
   };
   const picker694=async(h,changed)=>{
    const opener=h.p.locator('#page-overview.active #home-skill-synergy');A.equal(await opener.getAttribute('href'),'#skill-synergy');await opener.press('Enter');
    const panel=h.p.locator('#page-p100.active #skill-synergy-picker[open]');await panel.waitFor();A.equal(new URL(h.p.url()).hash,'#skill-synergy');
    await panel.locator('#synergy-weapon').selectOption('crossbow');await panel.locator('#synergy-swap').selectOption('');await panel.locator('#synergy-skill').selectOption('p100-sk-2');
    const result=panel.locator('#synergy-result'),card=result.locator('section').filter({has:h.p.getByText('Make a Poison cloud → detonate it',{exact:true})});
    A.equal(await card.count(),1);A.deepEqual(await card.locator('li strong').allTextContents(),['Gas Grenade · Make a Poison cloud','Explosive Grenade · Detonate the cloud']);
    A.deepEqual(await card.locator('li a').evaluateAll(xs=>xs.map(a=>a.href)),['https://poe2db.tw/us/Gas_Grenade','https://poe2db.tw/us/Explosive_Grenade']);
    A.equal((await card.innerText()).split(cue694).length-1,changed?1:0);
    A.match(await card.innerText(),/already Ignited enemy touching the cloud no longer detonates it/);
    A.deepEqual(h.t.data(),[]);A.deepEqual(h.t.errors,[]);
    await h.p.goBack();await ready(h.p,home);await h.p.waitForFunction(n=>document.activeElement===n,await opener.elementHandle());A.equal(h.p.url(),base);
    A.deepEqual(h.t.views(),['views/overview.'+cur.map.views.overview+'.html','views/p100.'+cur.map.views.p100+'.html']);A.deepEqual(h.t.data(),[]);
   };
   const enfeebleLinks694=async(h,changed)=>{
    const card=enfeebleCard(h),ref=card.locator('.entity-refs a[href="'+url694+'"]'),source=card.locator('.source-line').filter({hasText:'GGG 1.0 patch notes (partial stats)'});
    A.equal(await source.count(),1);A.equal(await ref.count(),1);A.equal(await ref.getAttribute('target'),'_blank');A.equal(await ref.getAttribute('rel'),'noopener noreferrer');
    A.equal(await ref.innerText(),'Find this change in the patch notes ↗');A.equal(await card.locator('a[href="'+url694+'"]').count(),changed?1:2);
    A.equal(await source.locator('a[href="'+url694+'"]').count(),changed?0:1);A.deepEqual(h.t.data(),[]);A.deepEqual(h.t.errors,[]);
   };
   await boot694(old694,profiles.v2694.map);await picker694(old694,false);
   await openEnfeebleSearch(old694,profiles.v2694.map);await enfeebleLinks694(old694,false);

   const old695=await page(profiles.v2695);
   const warp695={owner:'p100-checked-lightning-warp',rid:'rg101-9aad9e0e47b15a8c66d11a45',name:'Lightning Warp',scope:'ALL_NUMBERS'};
   const mark695={owner:'sg-a4f1eee3a5b9dbf6',rid:'rg101-a4f1eee3a5b9dbf6de7b4405',name:'Charged Mark',scope:'ALL_NUMBERS'};
   const card695=(h,w)=>h.p.locator('#page-search-roadmap.active #container-global [data-eid="'+w.owner+'"]');
   const opener695=(h,w)=>card695(h,w).locator('.toggle-label');
   const paths695=(map,manifest)=>['data/current-gems/manifest.'+map.gemManifest.sha256+'.json','data/current-gems/8.'+manifest.groups['8'].sha256+'.json'];
   const checkValues695=async(h,w,profile,old,priorPaths)=>{
    const map=profile?profile.map:cur.map,m=profile?profile.manifest:cur.manifest,row=m.roster.find(x=>x.id===w.rid);A.ok(row&&row.has_numbers);A.equal(row.bucket,'8');
    const wanted=paths695(map,m),expected=[...new Set([...priorPaths,...wanted])],d=drawer(h.p,w.owner);
    A.equal(await d.evaluate(n=>!n.open),true);const summary=d.locator(':scope > summary');await summary.scrollIntoViewIfNeeded();await summary.press('Enter');A.equal(await summary.evaluate(e=>document.activeElement===e),true);
    const table=d.getByRole('table',{name:w.name+' current gem stats · 1.0.1',exact:true});await table.waitFor();
    const rowHead=label=>table.getByRole('rowheader').and(table.locator('xpath=.//th[@scope="row" and text()[1]="'+label+'"]'));
    const value=async r=>{A.equal(await r.count(),1);return r.locator('..').getByRole('cell').innerText()};
    const levels=d.getByRole('combobox',{name:'Gem level',exact:true});
    const historical=await card695(h,w).locator('details:not([data-current-gem-owner])').evaluateAll(xs=>xs.map(n=>[n.querySelector(':scope > summary')?.textContent.trim(),n.open]));
    const expectedHistory=w===warp695?['From the 1.0 patch notes (partial)','From the 1.0 game files','From the 1.0.0.2 game files']:['From the 1.0 game files'];
    for(const name of expectedHistory)A.deepEqual(historical.filter(x=>x[0]===name),[[name,false]]);

    if(w===warp695){
     A.equal(await levels.count(),1);A.deepEqual(await levels.locator('option').allTextContents(),Array.from({length:20},(_,i)=>String(i+1)));
     for(const [lv,cost] of [['1','8 Mana'],['10','28 Mana'],['20','83 Mana']]){
      await levels.selectOption(lv);A.equal(await value(rowHead('Mana cost')),cost);
      const effect=rowHead('Debuff duration');if(old)A.equal(await effect.count(),0);else{A.equal(await value(effect),'6 s');A.equal(await effect.locator('.source-tag').first().innerText(),'Debuff applied by Lightning Warp.')}
      A.equal(await table.locator('tbody tr').count(),old?1:2);
     }
    }else{
     A.equal(await levels.count(),0);A.equal(await value(rowHead('Cost multiplier')),'100%');
     const effect=rowHead('Shocked Ground duration · Charged Mark');if(old)A.equal(await effect.count(),0);else{A.equal(await value(effect),'6 s');A.equal(await effect.locator('.source-tag').first().innerText(),'Creates Shocked Ground at the target when a supported Mark activates.')}
     A.equal(await table.locator('tbody tr').count(),old?1:2);
     A.equal(await d.locator('[data-current-gem-description]').innerText(),'Current game-file description: When a supported Mark activates, it triggers Charged Mark, creating Shocked Ground at the target.');
    }
    const source=d.getByRole('link',{name:'RePoE 1.0.1.2.3 ↗',exact:true});A.equal(await source.count(),1);A.equal(await source.getAttribute('href'),'https://github.com/repoe-fork/poe2/tree/2f27d8a1646f35eb5160a4469fecce9e4214fd35');A.ok(await h.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));A.deepEqual(h.t.data(),expected);A.deepEqual(h.t.errors,[]);return expected;
   };
   await boot693(old695,profiles.v2695.map);await open693(old695,warp695,false,[]);



   const fresh=await page(null);await fresh.p.goto(base+'#'+ids[0][0]);await drawer(fresh.p,ids[0][0]).waitFor();A.deepEqual(fresh.t.data(),[]);A.equal(await fresh.p.locator('script[src="'+cur.map.config+'"]').count(),1);
   for(const h of [oldA,oldB,oldC,fresh]){await enter(h,ids[0]);await h.p.goto(base+'#'+ids[1][0]);await enter(h,ids[1]);A.deepEqual(h.t.data(),h.profile?dataPaths(h.profile):currentPaths);await h.p.goBack();await drawer(h.p,ids[0][0]).waitFor();A.equal(new URL(h.p.url()).hash,'#'+ids[0][0]);A.deepEqual(h.t.errors,[])}
   // Both V2 documents coexist before first numeric fetch; exact historical and new paths stay separate.
   const freshV2=await page(null);await freshV2.p.goto(base+'#'+charged);await chargedDrawer(freshV2).waitFor();A.deepEqual(freshV2.t.data(),[]);
   A.equal(await freshV2.p.locator('script[src="'+cur.map.config+'"][integrity="'+cur.map.configSri+'"]').count(),1);
   const oldPaths=await chargedSparks(oldV2,profiles.v2,cur,true),newPaths=await chargedSparks(freshV2,null,cur,false);A.notEqual(oldPaths[0],newPaths[0]);A.notEqual(oldPaths[1],newPaths[1]);
   A.deepEqual(oldV2.t.data(),oldPaths);A.deepEqual(freshV2.t.data(),newPaths);
   for(const h of [oldV2,freshV2]){await h.p.goto(base+'#'+ids[0][0]);await drawer(h.p,ids[0][0]).waitFor();await h.p.goBack();await chargedDrawer(h).waitFor();A.equal(new URL(h.p.url()).hash,'#'+charged);A.deepEqual(h.t.errors,[])}
   const rollbackV2=await page(profiles.v2);await rollbackV2.p.goto(base+'#'+charged);await chargedDrawer(rollbackV2).waitFor();A.deepEqual(rollbackV2.t.data(),[]);A.deepEqual(await chargedSparks(rollbackV2,profiles.v2,cur,true),oldPaths);A.deepEqual(rollbackV2.t.data(),oldPaths);A.deepEqual(rollbackV2.t.errors,[]);
   A.deepEqual(oldV2.t.errors,[]);A.deepEqual(freshV2.t.errors,[]);
   // The next authentic V2 profile is a separate coherent generation, not a mutable fallback.
   const freshNext=await page(null);await freshNext.p.goto(base+'#'+chill);await chillDrawer(freshNext).waitFor();A.deepEqual(freshNext.t.data(),[]);
   A.equal(await freshNext.p.locator('script[src="'+cur.map.config+'"][integrity="'+cur.map.configSri+'"]').count(),1);
   const nextOldPaths=await creepingChill(oldNext,profiles.v2next,cur,true),nextNewPaths=await creepingChill(freshNext,null,cur,false);
   A.notEqual(nextOldPaths[0],nextNewPaths[0]);A.notEqual(nextOldPaths[1],nextNewPaths[1]);A.deepEqual(oldNext.t.data(),nextOldPaths);A.deepEqual(freshNext.t.data(),nextNewPaths);
   for(const h of [oldNext,freshNext]){await h.p.goto(base+'#'+ids[0][0]);await drawer(h.p,ids[0][0]).waitFor();await h.p.goBack();await chillDrawer(h).waitFor();A.equal(new URL(h.p.url()).hash,'#'+chill);A.deepEqual(h.t.errors,[])}
   const rollbackNext=await page(profiles.v2next);await rollbackNext.p.goto(base+'#'+chill);await chillDrawer(rollbackNext).waitFor();A.deepEqual(rollbackNext.t.data(),[]);A.deepEqual(await creepingChill(rollbackNext,profiles.v2next,cur,true),nextOldPaths);A.deepEqual(rollbackNext.t.data(),nextOldPaths);A.deepEqual(rollbackNext.t.errors,[]);
   A.deepEqual(oldNext.t.errors,[]);A.deepEqual(freshNext.t.errors,[]);
   // Actual #688 shares only the stable app/ledger, never its old config/manifest.
   A.equal(profiles.v2688.map.app,profiles.v2694.map.app);A.equal(profiles.v2688.map.sri,profiles.v2694.map.sri);A.equal(profiles.v2688.map.ledger,cur.map.ledger);A.equal(profiles.v2688.map.ledgerSri,cur.map.ledgerSri);
   A.notEqual(profiles.v2688.map.config,cur.map.config);A.notDeepEqual(profiles.v2688.map.gemManifest,cur.map.gemManifest);
   const fresh688=await page(null);await openWaveSearch(fresh688,cur.map);
   const waveOld=await waveOfFrost(old688,profiles.v2688,cur,true),waveNew=await waveOfFrost(fresh688,null,cur,false);
   A.notEqual(waveOld[0],waveNew[0]);A.notEqual(waveOld[1],waveNew[1]);A.deepEqual(old688.t.data(),waveOld);A.deepEqual(fresh688.t.data(),waveNew);
   await backWaveSearch(old688,waveOld);await backWaveSearch(fresh688,waveNew);
   const rollback688=await page(profiles.v2688);await openWaveSearch(rollback688,profiles.v2688.map);
   A.deepEqual(await waveOfFrost(rollback688,profiles.v2688,cur,true),waveOld);A.deepEqual(rollback688.t.data(),waveOld);A.deepEqual(rollback688.t.errors,[]);
   await backWaveSearch(rollback688,waveOld);
   A.deepEqual(old688.t.errors,[]);A.deepEqual(fresh688.t.errors,[]);
   // Actual #690 data-only successor keeps application, ledger and CSS byte-identical.
   A.equal(profiles.v2690.map.app,profiles.v2694.map.app);A.equal(profiles.v2690.map.sri,profiles.v2694.map.sri);A.equal(profiles.v2690.map.ledger,cur.map.ledger);A.equal(profiles.v2690.map.ledgerSri,cur.map.ledgerSri);
   const cssPins=text=>[...text.matchAll(/<link[^>]+href="(\.\/assets\/guide\.[a-f0-9]{64}\.css)"[^>]+integrity="([^"]+)"[^>]*>/g)].map(x=>[x[1],x[2]]);
   const cssNew=cssPins(cur.text),cssOld=cssPins(profiles.v2690.text);A.equal(cssNew.length,1);A.deepEqual(cssOld,cssNew);const [cssPath,cssSri]=cssNew[0];A.equal(sri(profiles.v2690.read(cssPath.slice(2))),cssSri);A.equal(sri(read(profiles.root,cssPath.slice(2))),cssSri);
   A.notEqual(profiles.v2690.map.config,cur.map.config);A.notDeepEqual(profiles.v2690.map.gemManifest,cur.map.gemManifest);
   const fresh690=await page(null);await openArcticSearch(fresh690,cur.map);
   const arcticOld=await arcticHowl(old690,profiles.v2690,cur,true),arcticNew=await arcticHowl(fresh690,null,cur,false);
   A.notEqual(arcticOld[0],arcticNew[0]);A.notEqual(arcticOld[1],arcticNew[1]);A.deepEqual(old690.t.data(),arcticOld);A.deepEqual(fresh690.t.data(),arcticNew);
   await backArcticSearch(old690,arcticOld);await backArcticSearch(fresh690,arcticNew);
   const rollback690=await page(profiles.v2690);await openArcticSearch(rollback690,profiles.v2690.map);
   A.deepEqual(await arcticHowl(rollback690,profiles.v2690,cur,true),arcticOld);A.deepEqual(rollback690.t.data(),arcticOld);await backArcticSearch(rollback690,arcticOld);
   A.deepEqual(old690.t.errors,[]);A.deepEqual(fresh690.t.errors,[]);A.deepEqual(rollback690.t.errors,[]);
   // Actual #691 data-only successor must retain the exact stable application, ledger and CSS.
   A.equal(profiles.v2691.map.app,profiles.v2694.map.app);A.equal(profiles.v2691.map.sri,profiles.v2694.map.sri);A.equal(profiles.v2691.map.ledger,cur.map.ledger);A.equal(profiles.v2691.map.ledgerSri,cur.map.ledgerSri);
   A.deepEqual(cssPins(profiles.v2691.text),cssNew);A.equal(sri(profiles.v2691.read(cssPath.slice(2))),cssSri);
   A.notEqual(profiles.v2691.map.config,cur.map.config);A.notDeepEqual(profiles.v2691.map.gemManifest,cur.map.gemManifest);
   const fresh691=await page(null);await openThunderSearch(fresh691,cur.map);
   const thunderOld=await thunderstorm(old691,profiles.v2691,cur,true),thunderNew=await thunderstorm(fresh691,null,cur,false);
   A.notEqual(thunderOld[0],thunderNew[0]);A.notEqual(thunderOld[1],thunderNew[1]);A.deepEqual(old691.t.data(),thunderOld);A.deepEqual(fresh691.t.data(),thunderNew);
   await backThunderSearch(old691,thunderOld);await backThunderSearch(fresh691,thunderNew);
   const rollback691=await page(profiles.v2691);await openThunderSearch(rollback691,profiles.v2691.map);
   A.deepEqual(await thunderstorm(rollback691,profiles.v2691,cur,true),thunderOld);A.deepEqual(rollback691.t.data(),thunderOld);await backThunderSearch(rollback691,thunderOld);
   A.deepEqual(old691.t.errors,[]);A.deepEqual(fresh691.t.errors,[]);A.deepEqual(rollback691.t.errors,[]);
   // Actual #692 data-only successor must retain the exact stable application, ledger and CSS.
   A.equal(profiles.v2692.map.app,profiles.v2694.map.app);A.equal(profiles.v2692.map.sri,profiles.v2694.map.sri);A.equal(profiles.v2692.map.ledger,cur.map.ledger);A.equal(profiles.v2692.map.ledgerSri,cur.map.ledgerSri);
   A.deepEqual(cssPins(profiles.v2692.text),cssNew);A.equal(sri(profiles.v2692.read(cssPath.slice(2))),cssSri);
   A.notEqual(profiles.v2692.map.config,cur.map.config);A.notDeepEqual(profiles.v2692.map.gemManifest,cur.map.gemManifest);
   const fresh692=await page(null);await openEnfeebleSearch(fresh692,cur.map);
   const enfeebleOld=await enfeeble(old692,profiles.v2692,cur,true),enfeebleNew=await enfeeble(fresh692,null,cur,false);
   A.notEqual(enfeebleOld[0],enfeebleNew[0]);A.notEqual(enfeebleOld[1],enfeebleNew[1]);A.deepEqual(old692.t.data(),enfeebleOld);A.deepEqual(fresh692.t.data(),enfeebleNew);
   await backEnfeebleSearch(old692,enfeebleOld);await backEnfeebleSearch(fresh692,enfeebleNew);
   const rollback692=await page(profiles.v2692);await openEnfeebleSearch(rollback692,profiles.v2692.map);
   A.deepEqual(await enfeeble(rollback692,profiles.v2692,cur,true),enfeebleOld);A.deepEqual(rollback692.t.data(),enfeebleOld);await backEnfeebleSearch(rollback692,enfeebleOld);
   A.deepEqual(old692.t.errors,[]);A.deepEqual(fresh692.t.errors,[]);A.deepEqual(rollback692.t.errors,[]);

   A.equal(profiles.v2693.map.app,profiles.v2694.map.app);A.equal(profiles.v2693.map.sri,profiles.v2694.map.sri);A.equal(profiles.v2693.map.ledger,cur.map.ledger);A.equal(profiles.v2693.map.ledgerSri,cur.map.ledgerSri);
   A.deepEqual(cssPins(profiles.v2693.text),cssNew);A.equal(sri(profiles.v2693.read(cssPath.slice(2))),cssSri);
   A.notEqual(profiles.v2693.map.config,cur.map.config);A.notDeepEqual(profiles.v2693.map.gemManifest,cur.map.gemManifest);
   const fresh693=await page(null);await boot693(fresh693,cur.map);await open693(fresh693,support693[0],false,[]);
   let oldPaths693=[],newPaths693=await values693(fresh693,support693[0],null,[]),rollbackPaths693=[];
   // Existing old Rapid tab stays old while new exact stats and a fresh rollback root are open.
   A.equal(await drawer(old693.p,support693[0].owner).count(),0);A.deepEqual(old693.t.data(),[]);
   const rollback693=await page(profiles.v2693);await boot693(rollback693,profiles.v2693.map);await open693(rollback693,support693[0],true,[]);
   A.equal(await drawer(fresh693.p,support693[0].owner).getByRole('table',{name:'Rapid Attacks II current gem stats · 1.0.1',exact:true}).count(),1);
   await back693(old693,support693[0],oldPaths693);await back693(fresh693,support693[0],newPaths693);await back693(rollback693,support693[0],rollbackPaths693);
   for(const w of support693.slice(1)){
    await open693(old693,w,false,oldPaths693);await open693(fresh693,w,false,newPaths693);await open693(rollback693,w,false,rollbackPaths693);
    oldPaths693=await values693(old693,w,profiles.v2693,oldPaths693);newPaths693=await values693(fresh693,w,null,newPaths693);rollbackPaths693=await values693(rollback693,w,profiles.v2693,rollbackPaths693);
    A.deepEqual(oldPaths693,rollbackPaths693);A.notEqual(oldPaths693[0],newPaths693[0]);
    await back693(old693,w,oldPaths693);await back693(fresh693,w,newPaths693);await back693(rollback693,w,rollbackPaths693);
   }
   A.deepEqual(old693.t.errors,[]);A.deepEqual(fresh693.t.errors,[]);A.deepEqual(rollback693.t.errors,[]);

   // Genuine old and new app remain concurrently open, then a separate rollback.
   const fresh694=await page(profiles.v2695);await boot694(fresh694,profiles.v2695.map);await picker694(fresh694,true);
   await openEnfeebleSearch(fresh694,profiles.v2695.map);await enfeebleLinks694(fresh694,true);await enfeebleLinks694(old694,false);
   const rollback694=await page(profiles.v2694);await boot694(rollback694,profiles.v2694.map);await picker694(rollback694,false);
   await openEnfeebleSearch(rollback694,profiles.v2694.map);await enfeebleLinks694(rollback694,false);await enfeebleLinks694(fresh694,true);
   for(const h of [old694,fresh694,rollback694]){await backEnfeebleSearch(h,[]);A.deepEqual(h.t.errors,[]);}

   const fresh695=await page(null);await boot693(fresh695,cur.map);await open693(fresh695,warp695,false,[]);
   let op695=await checkValues695(old695,warp695,profiles.v2695,true,[]),np695=await checkValues695(fresh695,warp695,null,false,[]);
   A.notEqual(op695[0],np695[0]);A.notEqual(op695[1],np695[1]);
   const rollback695=await page(profiles.v2695);await boot693(rollback695,profiles.v2695.map);await open693(rollback695,warp695,false,[]);
   let rp695=await checkValues695(rollback695,warp695,profiles.v2695,true,[]);A.deepEqual(rp695,op695);
   for(const [h,paths] of [[old695,op695],[fresh695,np695],[rollback695,rp695]])await back693(h,warp695,paths);
   for(const [h,profile,old,paths] of [[old695,profiles.v2695,true,op695],[fresh695,null,false,np695],[rollback695,profiles.v2695,true,rp695]]){
    await open693(h,mark695,false,paths);A.deepEqual(await checkValues695(h,mark695,profile,old,paths),paths);await back693(h,mark695,paths);
    A.deepEqual(h.t.errors,[]);
   }
   const rollback=await page(profiles.prior['684']);await rollback.p.goto(base+'#'+ids[1][0]);await enter(rollback,ids[1]);A.deepEqual(rollback.t.data(),[dataPaths(rollback.profile)[0],dataPaths(rollback.profile)[2]]);A.equal(await rollback.p.locator('script[src="'+rollback.profile.map.app+'"]').count(),1);A.deepEqual(rollback.t.errors,[]);
   await fresh.p.goto(base+'#'+ids[1][0]);await enter(fresh,ids[1]);A.deepEqual(fresh.t.data(),currentPaths);A.deepEqual(fresh.t.errors,[]);
  }finally{await c.close()}
 }
 await nativeV2Mixed(browser,engine,base,profiles);
 await nativeV2Mixed(browser,engine,base,profiles,profiles.v2next);
 await native693Mixed(browser,engine,base,profiles);
 await native694Mixed(browser,engine,base,profiles);
 await native695Mixed(browser,engine,base,profiles);
 console.log('PASS',engine,'actual config-first cold, invalid-config Retry, pinned absent view, conventional 682/683/684 old tabs and rollback');
}
const V2SPEC={"artifact":"b0ada3a9b597f7d8f46d1207536dabc020bd036f68e081054568a08cfe175e5e","manifest":{"bytes":4039,"sha256":"1cf5b5344b62b8e6fe08d40295319d8c065db0c49965f28fc47382c8cec4f078","git":"c244fe5f9a1a14979c99ec2c1f5d336fcccc4b57"},"pack":{"bytes":771049,"sha256":"75eb7dc41a946622a1f87cf934c8edee9aaf3c068b32368344342cc933e22d63","git":"e481705cebf478a8f0422d518e849c1bb9ac7ac0"},"raw":{"bytes":3808436,"sha256":"6eef66e981655f1a57cc6cfa69c3569bceceec77d788ba168e1c86b998bcf012","git":"7e07e4d41695ebd0b66ddb7350df573177cadf94"}};
function readV2Profile(root){
 const d=path.join(__dirname,'fixtures','current-gem-config-prior-v2');
 const mf=read(d,'manifest.json'),packed=read(d,'closure.concat.gz');pinned(mf,V2SPEC.manifest);pinned(packed,V2SPEC.pack);A.deepEqual(fs.readdirSync(d).sort(),['closure.concat.gz','manifest.json']);
 const m=JSON.parse(mf);A.equal(m.schema,2);A.equal(m.artifact,V2SPEC.artifact);A.equal(m.files,2907);A.equal(m.members.length,11);A.equal(Object.keys(m.borrowed).length,12);
 const v1mf=read(baseDir,'manifest.json'),v1packed=read(baseDir,'closure.concat.gz');pinned(v1mf,spec.manifest);pinned(v1packed,spec.pack);const v1=JSON.parse(v1mf);
 A.equal(Object.keys(v1.shared).length,2884);
 const raw=zlib.gunzipSync(packed,{maxOutputLength:m.pack.bytes}),oldRaw=zlib.gunzipSync(v1packed,{maxOutputLength:v1.pack.bytes});
 pinned(raw,V2SPEC.raw);A.equal(oldRaw.length,v1.pack.bytes);A.equal(sha(oldRaw),v1.pack.sha256);
 const inventory={},local=new Map(),oldMembers=new Map();
 function add(k,b,p,stored){A.ok(!Object.hasOwn(inventory,k));A.deepEqual([b.length,sha(b)],p);if(k!=='index.html'&&stored)A.ok(k.includes(p[1]));inventory[k]=p;if(stored)local.set(k,b)}
 let off=0;
 for(const [k,n,h] of v1.members){A.ok(!oldMembers.has(k)&&Number.isSafeInteger(n)&&n>0&&off+n<=oldRaw.length);const b=oldRaw.subarray(off,off+n);off+=n;A.equal(sha(b),h);oldMembers.set(k,b)}
 A.equal(off,oldRaw.length);
 for(const [k,p] of Object.entries(v1.shared))add(k,read(root,k),p,false);
 for(const [k,p] of Object.entries(m.borrowed)){A.ok(oldMembers.has(k));add(k,oldMembers.get(k),p,true)}
 off=0;for(const [k,n,h] of m.members){A.ok(Number.isSafeInteger(n)&&n>0&&off+n<=raw.length);A.match(k,/^(?:index\.html|assets\/(?:guide|ledger|current-gems)\.[0-9a-f]{64}\.js|data\/current-gems\/(?:manifest|[0-3]|[45][01]|[6-9a-f])\.[0-9a-f]{64}\.json)$/);const b=raw.subarray(off,off+n);off+=n;add(k,b,[n,h],true)}
 A.equal(off,raw.length);A.equal(Object.keys(inventory).length,m.files);A.equal(sha(Buffer.from(JSON.stringify(Object.keys(inventory).sort().map(k=>[k,inventory[k][1]])))),m.artifact);
 const p={id:'685',inventory,local,has:k=>Object.hasOwn(inventory,k),read(k){A.ok(Object.hasOwn(inventory,k));const b=local.get(k)||read(root,k);A.deepEqual([b.length,sha(b)],inventory[k]);return b}};
 const t=p.read('index.html').toString('utf8'),mk=marker(t,2),ss=tags(t),b=mk.map;A.deepEqual(Object.keys(b),['app','sri','ledger','ledgerSri','config','configSri','gemManifest','views']);A.deepEqual(ss,[[b.config,b.configSri],[b.ledger,b.ledgerSri],[b.app,b.sri]]);A.equal([...t.matchAll(/<script(?:\s|>)/g)].length,4);
 for(const [u,i] of ss){const bytes=p.read(u.slice(2));A.equal(sri(bytes),i);A.ok(u.includes(sha(bytes)))}
 const man=p.read('data/current-gems/manifest.'+b.gemManifest.sha256+'.json');A.equal(man.length,b.gemManifest.bytes);A.equal(sha(man),b.gemManifest.sha256);
 for(const [k,v] of Object.entries(b.views))A.equal(sha(p.read('views/'+k+'.'+v+'.html')),v);
 for(const rel of ['tools/fixtures/current-gem-config-prior-v2/manifest.json','tools/fixtures/current-gem-config-prior-v2/closure.concat.gz'])A.equal(fs.existsSync(path.join(root,rel)),false);
 return {...p,text:t,...mk,start:ss,manifest:JSON.parse(man)};
}
async function nativeV2Mixed(browser,engine,base,profiles,old=profiles.v2){
 const cur=profiles.current;
 A.notEqual(old.map.config,cur.map.config);A.notEqual(old.map.ledger,cur.map.ledger);A.notDeepEqual(old.map.gemManifest,cur.map.gemManifest);
 const rawOf=(p,fn)=>exactOnce(p.text,p.raw,JSON.stringify(fn(JSON.parse(p.raw))));
 const replaceTag=(text,from,to,key,sriKey)=>exactOnce(text,exactTag(from.map[key],from.map[sriKey]),exactTag(to.map[key],to.map[sriKey]));
 const tests=[
  ['old-config-current-tuple',replaceTag(rawOf(cur,b=>({...b,config:old.map.config,configSri:old.map.configSri})),cur,old,'config','configSri'),cur,old,cur],
  ['old-ledger-current-config',replaceTag(rawOf(cur,b=>({...b,ledger:old.map.ledger,ledgerSri:old.map.ledgerSri})),cur,old,'ledger','ledgerSri'),cur,cur,old],
  ['new-config-old-tuple',replaceTag(rawOf(old,b=>({...b,config:cur.map.config,configSri:cur.map.configSri})),old,cur,'config','configSri'),old,cur,old]
 ];
 for(const [name,text,tuple,cfg,led] of tests){
  const c=await browser.newContext({viewport:{width:390,height:844},isMobile:engine!=='firefox',hasTouch:true,reducedMotion:'reduce'}),p=await c.newPage(),t=track(p,base),responses=[];let broken=true,first=true;
  const expected=[tuple.map.app,cfg.map.config,led.map.ledger].map(k=>k.slice(2));
  p.on('response',response=>{const req=response.request();if(req.resourceType()==='script'&&new URL(req.url()).origin===new URL(base).origin&&/^assets\/(?:guide|ledger|current-gems)\.[a-f0-9]{64}\.js$/.test(routePath(req)))responses.push([routePath(req),response.status()])});
  try{
   await c.route('**/*',r=>{const req=r.request(),u=new URL(req.url()),k=routePath(req);if(u.origin!==new URL(base).origin)return r.abort();
    if(first&&rootRequest(req,base)){first=false;return r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:text})}
    if(broken){for(const [profile,key] of [[tuple,'app'],[cfg,'config'],[led,'ledger']])if(profile===old&&k===profile.map[key].slice(2))return r.fulfill({status:200,contentType:'application/javascript',body:profile.read(k)})}
    return r.continue()});
   p.setDefaultTimeout(11000);await p.goto(base,{waitUntil:'domcontentloaded'});const retry=await retryReady(p,'The guide files didn’t match. Try again to reload.');
   A.deepEqual(responses.map(x=>x[0]).sort(),expected.slice().sort(),name);A.ok(responses.every(x=>x[1]===200));
   A.equal(await p.locator('script[src="'+led.map.ledger+'"][integrity="'+led.map.ledgerSri+'"]').count(),1);
   A.equal(await p.evaluate(()=>typeof DATA==='object'&&DATA!==null&&Array.isArray(DATA.classes)&&DATA.classes.length>0&&typeof guideDataReady!=='undefined'&&guideDataReady),true);
   A.equal(await p.evaluate(()=>window.guideGemBoot===null&&typeof window.guideColdHome==='undefined'),true);
   A.deepEqual(t.views(),[]);A.deepEqual(t.data(),[]);A.deepEqual(t.errors,[]);A.equal(t.roots(),1);
   broken=false;const next=p.waitForEvent('domcontentloaded');await retry.tap();await next;await ready(p,home);
   A.equal(p.url(),base);A.equal(t.roots(),2);A.deepEqual(responses.slice(3).map(x=>x[0]).sort(),[cur.map.config,cur.map.ledger,cur.map.app].map(x=>x.slice(2)).sort());A.ok(responses.every(x=>x[1]===200));A.deepEqual(t.views(),['views/overview.'+cur.map.views.overview+'.html']);A.deepEqual(t.data(),[]);A.deepEqual(t.errors,[]);
  }finally{await c.close()}
 }
}
async function native693Mixed(browser,engine,base,profiles,old=profiles.v2693){
 const cur=profiles.current;
 A.notEqual(old.map.config,cur.map.config);A.equal(old.map.ledger,cur.map.ledger);A.equal(old.map.app,profiles.v2694.map.app);A.equal(old.map.sri,profiles.v2694.map.sri);A.notEqual(old.map.app,cur.map.app);A.notDeepEqual(old.map.gemManifest,cur.map.gemManifest);
 const rawOf=(p,fn)=>exactOnce(p.text,p.raw,JSON.stringify(fn(JSON.parse(p.raw))));
 const replaceTag=(text,from,to,key,sriKey)=>exactOnce(text,exactTag(from.map[key],from.map[sriKey]),exactTag(to.map[key],to.map[sriKey]));
 const tests=[
  ['old-config-current-tuple',replaceTag(rawOf(cur,b=>({...b,config:old.map.config,configSri:old.map.configSri})),cur,old,'config','configSri'),cur,old,cur],
  ['new-config-old-tuple',replaceTag(rawOf(old,b=>({...b,config:cur.map.config,configSri:cur.map.configSri})),old,cur,'config','configSri'),old,cur,old]
 ];
 for(const [name,text,tuple,cfg,led] of tests){
  const c=await browser.newContext({viewport:{width:390,height:844},isMobile:engine!=='firefox',hasTouch:true,reducedMotion:'reduce'}),p=await c.newPage(),t=track(p,base),responses=[];let broken=true,first=true;
  const expected=[tuple.map.app,cfg.map.config,led.map.ledger].map(k=>k.slice(2));
  p.on('response',response=>{const req=response.request();if(req.resourceType()==='script'&&new URL(req.url()).origin===new URL(base).origin&&/^assets\/(?:guide|ledger|current-gems)\.[a-f0-9]{64}\.js$/.test(routePath(req)))responses.push([routePath(req),response.status()])});
  try{
   await c.route('**/*',r=>{const req=r.request(),u=new URL(req.url()),k=routePath(req);if(u.origin!==new URL(base).origin)return r.abort();
    if(first&&rootRequest(req,base)){first=false;return r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:text})}
    if(broken){for(const [profile,key] of [[tuple,'app'],[cfg,'config'],[led,'ledger']])if(profile===old&&k===profile.map[key].slice(2))return r.fulfill({status:200,contentType:'application/javascript',body:profile.read(k)})}
    return r.continue()});
   p.setDefaultTimeout(11000);await p.goto(base,{waitUntil:'domcontentloaded'});const retry=await retryReady(p,'The guide files didn’t match. Try again to reload.');
   A.deepEqual(responses.map(x=>x[0]).sort(),expected.slice().sort(),name);A.ok(responses.every(x=>x[1]===200));
   A.equal(await p.locator('script[src="'+led.map.ledger+'"][integrity="'+led.map.ledgerSri+'"]').count(),1);
   A.equal(await p.evaluate(()=>typeof DATA==='object'&&DATA!==null&&Array.isArray(DATA.classes)&&DATA.classes.length>0&&typeof guideDataReady!=='undefined'&&guideDataReady),true);
   A.equal(await p.evaluate(()=>window.guideGemBoot===null&&typeof window.guideColdHome==='undefined'),true);
   A.deepEqual(t.views(),[]);A.deepEqual(t.data(),[]);A.deepEqual(t.errors,[]);A.equal(t.roots(),1);
   broken=false;const next=p.waitForEvent('domcontentloaded');await retry.tap();await next;await ready(p,home);
   A.equal(p.url(),base);A.equal(t.roots(),2);A.deepEqual(responses.slice(3).map(x=>x[0]).sort(),[cur.map.config,cur.map.ledger,cur.map.app].map(x=>x.slice(2)).sort());A.ok(responses.every(x=>x[1]===200));A.deepEqual(t.views(),['views/overview.'+cur.map.views.overview+'.html']);A.deepEqual(t.data(),[]);A.deepEqual(t.errors,[]);
  }finally{await c.close()}
 }
}
async function native694Mixed(browser,engine,base,profiles,old=profiles.v2694){
 const cur=profiles.v2695;
 A.notEqual(old.map.config,cur.map.config);A.equal(old.map.ledger,cur.map.ledger);A.notEqual(old.map.app,cur.map.app);A.notEqual(old.map.sri,cur.map.sri);A.deepEqual(old.map.gemManifest,cur.map.gemManifest);
 const rawOf=(p,fn)=>exactOnce(p.text,p.raw,JSON.stringify(fn(JSON.parse(p.raw))));
 const replaceTag=(text,from,to,key,sriKey)=>exactOnce(text,exactTag(from.map[key],from.map[sriKey]),exactTag(to.map[key],to.map[sriKey]));
 const tests=[
  ['old-config-current-tuple',replaceTag(rawOf(cur,b=>({...b,config:old.map.config,configSri:old.map.configSri})),cur,old,'config','configSri'),cur,old,cur],
  ['new-config-old-tuple',replaceTag(rawOf(old,b=>({...b,config:cur.map.config,configSri:cur.map.configSri})),old,cur,'config','configSri'),old,cur,old],
  ['old-app-current-tuple',replaceTag(rawOf(cur,b=>({...b,app:old.map.app,sri:old.map.sri})),cur,old,'app','sri'),old,cur,cur],
  ['new-app-old-tuple',replaceTag(rawOf(old,b=>({...b,app:cur.map.app,sri:cur.map.sri})),old,cur,'app','sri'),cur,old,old]
 ];
 for(const [name,text,tuple,cfg,led] of tests){
  const c=await browser.newContext({viewport:{width:390,height:844},isMobile:engine!=='firefox',hasTouch:true,reducedMotion:'reduce'}),p=await c.newPage(),t=track(p,base),responses=[];let broken=true,first=true;
  const expected=[tuple.map.app,cfg.map.config,led.map.ledger].map(k=>k.slice(2));
  p.on('response',response=>{const req=response.request();if(req.resourceType()==='script'&&new URL(req.url()).origin===new URL(base).origin&&/^assets\/(?:guide|ledger|current-gems)\.[a-f0-9]{64}\.js$/.test(routePath(req)))responses.push([routePath(req),response.status()])});
  try{
   await c.route('**/*',r=>{const req=r.request(),u=new URL(req.url()),k=routePath(req);if(u.origin!==new URL(base).origin)return r.abort();
    if(first&&rootRequest(req,base)){first=false;return r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:text})}
    if(broken){for(const [profile,key] of [[tuple,'app'],[cfg,'config'],[led,'ledger']])if(k===profile.map[key].slice(2))return servePrior(r,profile,base)}
    return servePrior(r,cur,base)});
   p.setDefaultTimeout(11000);await p.goto(base,{waitUntil:'domcontentloaded'});const retry=await retryReady(p,'The guide files didn’t match. Try again to reload.');
   A.deepEqual(responses.map(x=>x[0]).sort(),expected.slice().sort(),name);A.ok(responses.every(x=>x[1]===200));
   A.equal(await p.locator('script[src="'+led.map.ledger+'"][integrity="'+led.map.ledgerSri+'"]').count(),1);
   for(const [src,sri] of [[tuple.map.app,tuple.map.sri],[cfg.map.config,cfg.map.configSri]])A.equal(await p.locator('script[src="'+src+'"][integrity="'+sri+'"]').count(),1);
   A.equal(await p.evaluate(()=>typeof DATA==='object'&&DATA!==null&&Array.isArray(DATA.classes)&&DATA.classes.length>0&&typeof guideDataReady!=='undefined'&&guideDataReady),true);
   A.equal(await p.evaluate(()=>window.guideGemBoot===null&&typeof window.guideColdHome==='undefined'),true);
   A.deepEqual(t.views(),[]);A.deepEqual(t.data(),[]);A.deepEqual(t.errors,[]);A.equal(t.roots(),1);
   broken=false;const next=p.waitForEvent('domcontentloaded');await retry.tap();await next;await ready(p,home);
   A.equal(p.url(),base);A.equal(t.roots(),2);A.deepEqual(responses.slice(3).map(x=>x[0]).sort(),[cur.map.config,cur.map.ledger,cur.map.app].map(x=>x.slice(2)).sort());A.ok(responses.every(x=>x[1]===200));A.deepEqual(t.views(),['views/overview.'+cur.map.views.overview+'.html']);A.deepEqual(t.data(),[]);A.deepEqual(t.errors,[]);
  }finally{await c.close()}
 }
}
async function native695Mixed(browser,engine,base,profiles,old=profiles.v2695){
 const cur=profiles.current;
 A.notEqual(old.map.config,cur.map.config);A.equal(old.map.ledger,cur.map.ledger);A.equal(old.map.app,cur.map.app);A.equal(old.map.sri,cur.map.sri);A.notDeepEqual(old.map.gemManifest,cur.map.gemManifest);
 const rawOf=(p,fn)=>exactOnce(p.text,p.raw,JSON.stringify(fn(JSON.parse(p.raw))));
 const replaceTag=(text,from,to,key,sriKey)=>exactOnce(text,exactTag(from.map[key],from.map[sriKey]),exactTag(to.map[key],to.map[sriKey]));
 const tests=[
  ['old-config-current-tuple',replaceTag(rawOf(cur,b=>({...b,config:old.map.config,configSri:old.map.configSri})),cur,old,'config','configSri'),cur,old,cur],
  ['new-config-old-tuple',replaceTag(rawOf(old,b=>({...b,config:cur.map.config,configSri:cur.map.configSri})),old,cur,'config','configSri'),old,cur,old]
 ];
 for(const [name,text,tuple,cfg,led] of tests){
  const c=await browser.newContext({viewport:{width:390,height:844},isMobile:engine!=='firefox',hasTouch:true,reducedMotion:'reduce'}),p=await c.newPage(),t=track(p,base),responses=[];let broken=true,first=true;
  const expected=[tuple.map.app,cfg.map.config,led.map.ledger].map(k=>k.slice(2));
  p.on('response',response=>{const req=response.request();if(req.resourceType()==='script'&&new URL(req.url()).origin===new URL(base).origin&&/^assets\/(?:guide|ledger|current-gems)\.[a-f0-9]{64}\.js$/.test(routePath(req)))responses.push([routePath(req),response.status()])});
  try{
   await c.route('**/*',r=>{const req=r.request(),u=new URL(req.url()),k=routePath(req);if(u.origin!==new URL(base).origin)return r.abort();
    if(first&&rootRequest(req,base)){first=false;return r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:text})}
    if(broken){for(const [profile,key] of [[tuple,'app'],[cfg,'config'],[led,'ledger']])if(profile===old&&k===profile.map[key].slice(2))return r.fulfill({status:200,contentType:'application/javascript',body:profile.read(k)})}
    return r.continue()});
   p.setDefaultTimeout(11000);await p.goto(base,{waitUntil:'domcontentloaded'});const retry=await retryReady(p,'The guide files didn’t match. Try again to reload.');
   A.deepEqual(responses.map(x=>x[0]).sort(),expected.slice().sort(),name);A.ok(responses.every(x=>x[1]===200));
   A.equal(await p.locator('script[src="'+led.map.ledger+'"][integrity="'+led.map.ledgerSri+'"]').count(),1);
   for(const [src,sri] of [[tuple.map.app,tuple.map.sri],[cfg.map.config,cfg.map.configSri]])A.equal(await p.locator('script[src="'+src+'"][integrity="'+sri+'"]').count(),1);
   A.equal(await p.evaluate(()=>typeof DATA==='object'&&DATA!==null&&Array.isArray(DATA.classes)&&DATA.classes.length>0&&typeof guideDataReady!=='undefined'&&guideDataReady),true);
   A.equal(await p.evaluate(()=>window.guideGemBoot===null&&typeof window.guideColdHome==='undefined'),true);
   A.deepEqual(t.views(),[]);A.deepEqual(t.data(),[]);A.deepEqual(t.errors,[]);A.equal(t.roots(),1);
   broken=false;const next=p.waitForEvent('domcontentloaded');await retry.tap();await next;await ready(p,home);
   A.equal(p.url(),base);A.equal(t.roots(),2);A.deepEqual(responses.slice(3).map(x=>x[0]).sort(),[cur.map.config,cur.map.ledger,cur.map.app].map(x=>x.slice(2)).sort());A.ok(responses.every(x=>x[1]===200));A.deepEqual(t.views(),['views/overview.'+cur.map.views.overview+'.html']);A.deepEqual(t.data(),[]);A.deepEqual(t.errors,[]);
  }finally{await c.close()}
 }
}
async function chargedSparks(h,profile,cur,old){
 const owner='p100-support-review-charged-sparks',rid='rg101-ea417efab0f52076160747a1',label='Spell casts that trigger Charged Sparks',condition='Generating a Power Charge with a supported skill grants a buff: your next spell casts trigger Charged Sparks.';
 const m=profile?profile.manifest:cur.manifest,map=profile?profile.map:cur.map,row=m.roster.find(x=>x.id===rid);A.ok(row);
 const paths=['data/current-gems/manifest.'+map.gemManifest.sha256+'.json','data/current-gems/'+row.bucket+'.'+m.groups[row.bucket].sha256+'.json'];
 const d=h.p.locator('.page-view.active .entry-row.open[data-eid="'+owner+'"] details[data-current-gem-owner="'+owner+'"]');await d.waitFor();
 A.equal(await d.evaluate(n=>!n.open),true);const summary=d.locator(':scope > summary');await summary.scrollIntoViewIfNeeded();await summary.press('Enter');
 A.equal(await summary.evaluate(e=>document.activeElement===e),true);
 const table=d.getByRole('table',{name:'Charged Sparks current gem stats · 1.0.1',exact:true});await table.waitFor();
 const cost=table.getByRole('rowheader',{name:/^Cost multiplier(?:\s|$)/});A.equal(await cost.count(),1);A.equal(await cost.locator('..').getByRole('cell').innerText(),'100%');
 const effect=table.getByRole('rowheader',{name:new RegExp('^'+label+'(?:\\s|$)')});
 if(old){A.equal(await effect.count(),0);A.equal(await table.locator('tbody tr').count(),1)}
 else{A.equal(await effect.count(),1);A.ok((await effect.innerText()).includes(condition));A.equal(await effect.locator('..').getByRole('cell').innerText(),'3');A.equal(await table.locator('tbody tr').count(),2)}
 A.equal(await d.getByRole('link',{name:'RePoE 1.0.1.2.3 ↗',exact:true}).count(),1);A.ok(await h.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 return paths;
}
const V2NEXT={"artifact":"4c9e53b04995a700e8412de2cfc962579c2a4f88e23aeb16f3fef84b56141c58","manifest":{"bytes":4039,"sha256":"6bd8dee9890c8336aef6dff6572baf7c09403fa3c7d56c54d991dc852959b187","git":"d87518beaf0e8e7aed3e5e1cf9742f387def451d"},"pack":{"bytes":393494,"sha256":"f2e7b9950e3efb361dc114b9f9459978705865f0c7de3b83dfcd097ec78efa5b","git":"e67b3128657fe81ef4c181edaabae9411b1963df"},"raw":{"bytes":2388074,"sha256":"58bdc12659f41d11bde46e74c43a62f72310d9f6e0b847c2f570647eacfcecf4","git":"eb5bb5f130903d3f258311dd10449d6f382da7a4"}};
function readNextV2Profile(root,previous){
 const d=path.join(__dirname,'fixtures','current-gem-config-prior-v2-686'),mf=read(d,'manifest.json'),packed=read(d,'closure.concat.gz');
 pinned(mf,V2NEXT.manifest);pinned(packed,V2NEXT.pack);A.deepEqual(fs.readdirSync(d).sort(),['closure.concat.gz','manifest.json']);
 const m=JSON.parse(mf);A.equal(m.schema,2);A.equal(m.artifact,V2NEXT.artifact);A.equal(m.files,2907);A.equal(m.members.length,8);A.equal(Object.keys(m.borrowed).length,15);A.equal(previous.id,'685');A.equal(previous.local.size,23);
 const raw=zlib.gunzipSync(packed,{maxOutputLength:m.pack.bytes});pinned(raw,V2NEXT.raw);
 const inventory={},local=new Map();
 function add(k,b,p,stored){A.ok(!Object.hasOwn(inventory,k));A.deepEqual([b.length,sha(b)],p);if(k!=='index.html'&&stored)A.ok(k.includes(p[1]));inventory[k]=p;if(stored)local.set(k,b)}
 for(const [k,p] of Object.entries(previous.inventory))if(!previous.local.has(k))add(k,previous.read(k),p,false);
 A.equal(Object.keys(inventory).length,2884);
 for(const [k,p] of Object.entries(m.borrowed)){A.ok(previous.local.has(k));add(k,previous.read(k),p,true)}
 let off=0;
 for(const [k,n,h] of m.members){A.ok(Number.isSafeInteger(n)&&n>0&&off+n<=raw.length);A.match(k,/^(?:index\.html|assets\/(?:guide|ledger|current-gems)\.[0-9a-f]{64}\.js|data\/current-gems\/(?:manifest|[0-3]|[45][01]|[6-9a-f])\.[0-9a-f]{64}\.json)$/);const b=raw.subarray(off,off+n);off+=n;add(k,b,[n,h],true)}
 A.equal(off,raw.length);A.equal(Object.keys(inventory).length,m.files);A.equal(sha(Buffer.from(JSON.stringify(Object.keys(inventory).sort().map(k=>[k,inventory[k][1]])))),m.artifact);
 const p={id:'686',inventory,local,has:k=>Object.hasOwn(inventory,k),read(k){A.ok(Object.hasOwn(inventory,k));const b=local.get(k)||read(root,k);A.deepEqual([b.length,sha(b)],inventory[k]);return b}};
 const t=p.read('index.html').toString('utf8'),mk=marker(t,2),ss=tags(t),b=mk.map;A.deepEqual(Object.keys(b),['app','sri','ledger','ledgerSri','config','configSri','gemManifest','views']);A.deepEqual(ss,[[b.config,b.configSri],[b.ledger,b.ledgerSri],[b.app,b.sri]]);A.equal([...t.matchAll(/<script(?:\s|>)/g)].length,4);
 for(const [u,i] of ss){const bytes=p.read(u.slice(2));A.equal(sri(bytes),i);A.ok(u.includes(sha(bytes)))}
 const man=p.read('data/current-gems/manifest.'+b.gemManifest.sha256+'.json');A.equal(man.length,b.gemManifest.bytes);A.equal(sha(man),b.gemManifest.sha256);
 for(const [k,v] of Object.entries(b.views))A.equal(sha(p.read('views/'+k+'.'+v+'.html')),v);
 for(const rel of ['tools/fixtures/current-gem-config-prior-v2-686/manifest.json','tools/fixtures/current-gem-config-prior-v2-686/closure.concat.gz'])A.equal(fs.existsSync(path.join(root,rel)),false);
 return {...p,text:t,...mk,start:ss,manifest:JSON.parse(man)};
}
async function creepingChill(h,profile,cur,old){
 const owner='p100-sup-creeping-chill',rid='rg101-453966256305cccde8cbb6df',label='Power Charges consumed to trigger Creeping Chill',condition='When a supported skill creates an Ice Crystal, it consumes a Power Charge if possible to trigger Creeping Chill on that Crystal. Cannot support skills that already consume Power Charges.';
 const m=profile?profile.manifest:cur.manifest,map=profile?profile.map:cur.map,row=m.roster.find(x=>x.id===rid);A.ok(row);
 const paths=['data/current-gems/manifest.'+map.gemManifest.sha256+'.json','data/current-gems/'+row.bucket+'.'+m.groups[row.bucket].sha256+'.json'];
 const d=h.p.locator('.page-view.active .entry-row.open[data-eid="'+owner+'"] details[data-current-gem-owner="'+owner+'"]');await d.waitFor();
 A.equal(await d.evaluate(n=>!n.open),true);const summary=d.locator(':scope > summary');await summary.scrollIntoViewIfNeeded();await summary.press('Enter');
 A.equal(await summary.evaluate(e=>document.activeElement===e),true);
 const table=d.getByRole('table',{name:'Creeping Chill current gem stats · 1.0.1',exact:true});await table.waitFor();
 const cost=table.getByRole('rowheader',{name:/^Cost multiplier(?:\s|$)/});A.equal(await cost.count(),1);A.equal(await cost.locator('..').getByRole('cell').innerText(),'100%');
 const effect=table.getByRole('rowheader',{name:new RegExp('^'+label+'(?:\\s|$)')});
 if(old){A.equal(await effect.count(),0);A.equal(await table.locator('tbody tr').count(),1)}
 else{A.equal(await effect.count(),1);A.ok((await effect.innerText()).includes(condition));A.equal(await effect.locator('..').getByRole('cell').innerText(),'1');A.equal(await table.locator('tbody tr').count(),2)}
 A.equal(await d.getByRole('link',{name:'RePoE 1.0.1.2.3 ↗',exact:true}).count(),1);A.ok(await h.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 return paths;
}
const V2688={"artifact":"b31236346e522dd9d533e43ab90995f5bfb209ae51571267037551e8514e5535","manifest":{"bytes":4039,"sha256":"9a41db3fc7be91547a1823b546b7ec8a3494e329953bd82d190977561fb1f0a9","git":"4a346405ddf11dab2bb0cf5d1b1dcb703b8b4791"},"pack":{"bytes":423583,"sha256":"62e66265f80af760f0158b82cad1aa217b1bdac59a94fc0bf64c51f1aa5090f5","git":"9bcd8a56afbb9eedccb5112799223b2a9b04965f"},"raw":{"bytes":2576312,"sha256":"9238a7e964395fd73cbf5062312f550a99480bf1ff15366cf9994206513f2400","git":"773d7e2c142b66df080878c4d5302086ae3e0768"}};
function read688V2Profile(root,previous){
 const d=path.join(__dirname,'fixtures','current-gem-config-prior-v2-688'),mf=read(d,'manifest.json'),packed=read(d,'closure.concat.gz');
 pinned(mf,V2688.manifest);pinned(packed,V2688.pack);A.deepEqual(fs.readdirSync(d).sort(),['closure.concat.gz','manifest.json']);
 const m=JSON.parse(mf);A.equal(m.schema,2);A.equal(m.artifact,V2688.artifact);A.equal(m.files,2907);A.equal(m.members.length,12);A.equal(Object.keys(m.borrowed).length,11);A.equal(previous.id,'686');A.equal(previous.local.size,23);
 const raw=zlib.gunzipSync(packed,{maxOutputLength:m.pack.bytes});pinned(raw,V2688.raw);
 const inventory={},local=new Map();
 function add(k,b,p,stored){A.ok(!Object.hasOwn(inventory,k));A.deepEqual([b.length,sha(b)],p);if(k!=='index.html'&&stored)A.ok(k.includes(p[1]));inventory[k]=p;if(stored)local.set(k,b)}
 for(const [k,p] of Object.entries(previous.inventory))if(!previous.local.has(k))add(k,previous.read(k),p,false);
 A.equal(Object.keys(inventory).length,2884);
 for(const [k,p] of Object.entries(m.borrowed)){A.ok(previous.local.has(k));add(k,previous.read(k),p,true)}
 let off=0;
 for(const [k,n,h] of m.members){A.ok(Number.isSafeInteger(n)&&n>0&&off+n<=raw.length);A.match(k,/^(?:index\.html|assets\/(?:guide|ledger|current-gems)\.[0-9a-f]{64}\.js|data\/current-gems\/(?:manifest|[0-3]|[45][01]|[6-9a-f])\.[0-9a-f]{64}\.json)$/);const b=raw.subarray(off,off+n);off+=n;add(k,b,[n,h],true)}
 A.equal(off,raw.length);A.equal(Object.keys(inventory).length,m.files);A.equal(sha(Buffer.from(JSON.stringify(Object.keys(inventory).sort().map(k=>[k,inventory[k][1]])))),m.artifact);
 const p={id:'688',inventory,local,has:k=>Object.hasOwn(inventory,k),read(k){A.ok(Object.hasOwn(inventory,k));const b=local.get(k)||read(root,k);A.deepEqual([b.length,sha(b)],inventory[k]);return b}};
 const t=p.read('index.html').toString('utf8'),mk=marker(t,2),ss=tags(t),b=mk.map;A.deepEqual(Object.keys(b),['app','sri','ledger','ledgerSri','config','configSri','gemManifest','views']);A.deepEqual(ss,[[b.config,b.configSri],[b.ledger,b.ledgerSri],[b.app,b.sri]]);A.equal([...t.matchAll(/<script(?:\s|>)/g)].length,4);
 for(const [u,i] of ss){const bytes=p.read(u.slice(2));A.equal(sri(bytes),i);A.ok(u.includes(sha(bytes)))}
 const man=p.read('data/current-gems/manifest.'+b.gemManifest.sha256+'.json');A.equal(man.length,b.gemManifest.bytes);A.equal(sha(man),b.gemManifest.sha256);
 for(const [k,v] of Object.entries(b.views))A.equal(sha(p.read('views/'+k+'.'+v+'.html')),v);
 for(const rel of ['tools/fixtures/current-gem-config-prior-v2-688/manifest.json','tools/fixtures/current-gem-config-prior-v2-688/closure.concat.gz'])A.equal(fs.existsSync(path.join(root,rel)),false);
 return {...p,text:t,...mk,start:ss,manifest:JSON.parse(man)};
}

async function waveOfFrost(h,profile,cur,old){
 const owner='sg-62953b9783014e47',rid='rg101-62953b9783014e474dd090e1',m=profile?profile.manifest:cur.manifest,map=profile?profile.map:cur.map,row=m.roster.find(x=>x.id===rid);A.ok(row);
 const paths=['data/current-gems/manifest.'+map.gemManifest.sha256+'.json','data/current-gems/'+row.bucket+'.'+m.groups[row.bucket].sha256+'.json'];
 const d=h.p.locator('.page-view.active .entry-row.open[data-eid="'+owner+'"] details[data-current-gem-owner="'+owner+'"]');await d.waitFor();
 A.equal(await d.evaluate(n=>!n.open),true);const summary=d.locator(':scope > summary');await summary.scrollIntoViewIfNeeded();await summary.press('Enter');A.equal(await summary.evaluate(e=>document.activeElement===e),true);
 const table=d.getByRole('table',{name:'Wave of Frost current gem stats · 1.0.1',exact:true});await table.waitFor();
 const level=d.getByRole('combobox',{name:'Gem level',exact:true});A.equal(await level.count(),1);A.deepEqual(await level.locator('option').allTextContents(),Array.from({length:20},(_,i)=>String(i+1)));
 const mana=table.getByRole('rowheader',{name:'Mana cost',exact:true}),attack=table.getByRole('rowheader',{name:/^Attack damage multiplier(?:\s|$)/});
 const effect=(label)=>table.getByRole('rowheader',{name:new RegExp('^'+label+'(?:\\s|$)')});
 const value=async(r)=>{A.equal(await r.count(),1);return r.locator('..').getByRole('cell').innerText()};
 for(const [lv,cost,damage,bonus] of [['1','14 Mana','75%','250%'],['10','42 Mana','148%','385%'],['20','100 Mana','272%','535%']]){
  await level.selectOption(lv);A.equal(await value(mana),cost);A.equal(await value(attack),damage);A.equal(await table.locator('tbody tr').count(),old?2:5);
  for(const [label,want,condition] of [['Wave length','6 metres','Primary wave.'],['More Freeze buildup',bonus,'Primary wave hits.'],['More Chill magnitude',bonus,'Chill inflicted by primary wave hits.']]){
   const r=effect(label);if(old)A.equal(await r.count(),0);else{A.equal(await value(r),want);A.equal(await r.locator('.source-tag').first().innerText(),condition)}
  }
 }
 A.equal(await d.getByRole('link',{name:'RePoE 1.0.1.2.3 ↗',exact:true}).count(),1);A.ok(await h.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 return paths;
}

const V2690={"artifact":"dcc5313410faa21925af8cc193ae7c93f259504fc68dfaee525ed791b0f6cafe","manifest":{"bytes":4038,"sha256":"65a7a5f7538c1b1ba0042b320d14761becc36b1fce2806fe63aaa69dd6600518","git":"32f40b96e8804d0c5430e059272b0cd434f8fcb0"},"pack":{"bytes":171557,"sha256":"c7ea41b23555d8985ddcd1f663a842efbf73d04b7ecfcc7b29e090a67df23e9a","git":"43d1b17faed04cb0fc4503bf6adea5a0d00a294d"},"raw":{"bytes":939647,"sha256":"cceb40806be6a5390605192c014baf29aa0986212b3b2e4fc13ddc39fbaf7648","git":"e639fae3a4bd4ce872ecbc68b3637d4511dae8d3"}};
function read690V2Profile(root,previous){
 const d=path.join(__dirname,'fixtures','current-gem-config-prior-v2-690'),mf=read(d,'manifest.json'),packed=read(d,'closure.concat.gz');
 pinned(mf,V2690.manifest);pinned(packed,V2690.pack);A.deepEqual(fs.readdirSync(d).sort(),['closure.concat.gz','manifest.json']);
 const m=JSON.parse(mf);A.equal(m.schema,2);A.equal(m.artifact,V2690.artifact);A.equal(m.files,2907);A.equal(m.members.length,11);A.equal(Object.keys(m.borrowed).length,12);A.equal(previous.id,'688');A.equal(previous.local.size,23);
 const raw=zlib.gunzipSync(packed,{maxOutputLength:m.pack.bytes});pinned(raw,V2690.raw);
 const inventory={},local=new Map();
 function add(k,b,p,stored){A.ok(!Object.hasOwn(inventory,k));A.deepEqual([b.length,sha(b)],p);if(k!=='index.html'&&stored)A.ok(k.includes(p[1]));inventory[k]=p;if(stored)local.set(k,b)}
 for(const [k,p] of Object.entries(previous.inventory))if(!previous.local.has(k))add(k,previous.read(k),p,false);
 A.equal(Object.keys(inventory).length,2884);
 for(const [k,p] of Object.entries(m.borrowed)){A.ok(previous.local.has(k));add(k,previous.read(k),p,true)}
 let off=0;
 for(const [k,n,h] of m.members){A.ok(Number.isSafeInteger(n)&&n>0&&off+n<=raw.length);A.match(k,/^(?:index\.html|assets\/(?:guide|ledger|current-gems)\.[0-9a-f]{64}\.js|data\/current-gems\/(?:manifest|[0-3]|[45][01]|[6-9a-f])\.[0-9a-f]{64}\.json)$/);const b=raw.subarray(off,off+n);off+=n;add(k,b,[n,h],true)}
 A.equal(off,raw.length);A.equal(Object.keys(inventory).length,m.files);A.equal(sha(Buffer.from(JSON.stringify(Object.keys(inventory).sort().map(k=>[k,inventory[k][1]])))),m.artifact);
 const p={id:'690',inventory,local,has:k=>Object.hasOwn(inventory,k),read(k){A.ok(Object.hasOwn(inventory,k));const b=local.get(k)||read(root,k);A.deepEqual([b.length,sha(b)],inventory[k]);return b}};
 const t=p.read('index.html').toString('utf8'),mk=marker(t,2),ss=tags(t),b=mk.map;A.deepEqual(Object.keys(b),['app','sri','ledger','ledgerSri','config','configSri','gemManifest','views']);A.deepEqual(ss,[[b.config,b.configSri],[b.ledger,b.ledgerSri],[b.app,b.sri]]);A.equal([...t.matchAll(/<script(?:\s|>)/g)].length,4);
 for(const [u,i] of ss){const bytes=p.read(u.slice(2));A.equal(sri(bytes),i);A.ok(u.includes(sha(bytes)))}
 const man=p.read('data/current-gems/manifest.'+b.gemManifest.sha256+'.json');A.equal(man.length,b.gemManifest.bytes);A.equal(sha(man),b.gemManifest.sha256);
 for(const [k,v] of Object.entries(b.views))A.equal(sha(p.read('views/'+k+'.'+v+'.html')),v);
 for(const rel of ['tools/fixtures/current-gem-config-prior-v2-690/manifest.json','tools/fixtures/current-gem-config-prior-v2-690/closure.concat.gz'])A.equal(fs.existsSync(path.join(root,rel)),false);
 return {...p,text:t,...mk,start:ss,manifest:JSON.parse(man)};
}


async function arcticHowl(h,profile,cur,old){
 const owner='sg-28d872fdd6921885',rid='rg101-28d872fdd6921885fe9fec3b',m=profile?profile.manifest:cur.manifest,map=profile?profile.map:cur.map,row=m.roster.find(x=>x.id===rid);A.ok(row);
 const paths=['data/current-gems/manifest.'+map.gemManifest.sha256+'.json','data/current-gems/'+row.bucket+'.'+m.groups[row.bucket].sha256+'.json'];
 const d=h.p.locator('.page-view.active .entry-row.open[data-eid="'+owner+'"] details[data-current-gem-owner="'+owner+'"]');await d.waitFor();
 A.equal(await d.evaluate(n=>!n.open),true);const summary=d.locator(':scope > summary');await summary.scrollIntoViewIfNeeded();await summary.press('Enter');A.equal(await summary.evaluate(e=>document.activeElement===e),true);
 const table=d.getByRole('table',{name:'Arctic Howl current gem stats · 1.0.1',exact:true});await table.waitFor();
 const level=d.getByRole('combobox',{name:'Gem level',exact:true});A.equal(await level.count(),1);A.deepEqual(await level.locator('option').allTextContents(),Array.from({length:20},(_,i)=>String(i+1)));
 const effect=(label)=>table.getByRole('rowheader',{name:new RegExp('^'+label+'(?:\\s|$)')});
 const value=async(r)=>{A.equal(await r.count(),1);return r.locator('..').getByRole('cell').innerText()};
 for(const [lv,cost,min,max] of [['1','19 Mana','5 Cold damage','8 Cold damage'],['10','46 Mana','43 Cold damage','64 Cold damage'],['20','85 Mana','186 Cold damage','279 Cold damage']]){
  await level.selectOption(lv);A.equal(await value(table.getByRole('rowheader',{name:'Mana cost',exact:true})),cost);
  A.equal(await value(effect('Base Warcry time')),'0.8 s');A.equal(await value(effect('Base cooldown')),'8 s');
  A.equal(await effect('Base cooldown').locator('.source-tag').first().innerText(),'Spend one Endurance Charge to bypass the cooldown.');
  A.equal(await table.locator('tbody tr').count(),old?3:7);
  for(const [label,want,condition] of [['Warcry radius','5.5 metres','Werewolf howl.'],['Allied buff duration','8 s','If this howl Freezes an enemy or hits a Frozen enemy.'],['Minimum Cold damage of the howl',min,'The damaging howl itself; can Freeze Primed enemies but cannot cause Freeze buildup.'],['Maximum Cold damage of the howl',max,'The damaging howl itself; can Freeze Primed enemies but cannot cause Freeze buildup.']]){
   const r=effect(label);if(old)A.equal(await r.count(),0);else{A.equal(await value(r),want);A.equal(await r.locator('.source-tag').first().innerText(),condition)}
  }
 }
 A.equal(await d.getByRole('link',{name:'RePoE 1.0.1.2.3 ↗',exact:true}).count(),1);A.ok(await h.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 return paths;
}

const V2691={"artifact":"c059f106c2d7e2b2a5a4b6378068598e3de6c56695c78bfb89101e83d598e7ce","manifest":{"bytes":4038,"sha256":"77ef849092a438ccf842d40094122cfd51e9d233fabe85f601c8f13023e4fe89","git":"4944f956d75abcddbb3e0c8ccb2ccddee02064a4"},"pack":{"bytes":140229,"sha256":"96f26711963b4c2c3114484f1d5f7597477eb37b4cd060ff911c3eac99e9de37","git":"911396676e0d2cdbfa3359d6416d399aaa9a93ae"},"raw":{"bytes":742575,"sha256":"ef609c4b9ff9530ff8f671e7b2daa46481129018f46dcc3291d86bb2eb02ba1a","git":"bf3d45644f0707a5ce262dd129a25944a0846962"}};
function read691V2Profile(root,previous){
 const d=path.join(__dirname,'fixtures','current-gem-config-prior-v2-691'),mf=read(d,'manifest.json'),packed=read(d,'closure.concat.gz');
 pinned(mf,V2691.manifest);pinned(packed,V2691.pack);A.deepEqual(fs.readdirSync(d).sort(),['closure.concat.gz','manifest.json']);
 const m=JSON.parse(mf);A.equal(m.schema,2);A.equal(m.artifact,V2691.artifact);A.equal(m.files,2907);A.equal(m.members.length,6);A.equal(Object.keys(m.borrowed).length,17);A.equal(previous.id,'690');A.equal(previous.local.size,23);
 const raw=zlib.gunzipSync(packed,{maxOutputLength:m.pack.bytes});pinned(raw,V2691.raw);
 const inventory={},local=new Map();
 function add(k,b,p,stored){A.ok(!Object.hasOwn(inventory,k));A.deepEqual([b.length,sha(b)],p);if(k!=='index.html'&&stored)A.ok(k.includes(p[1]));inventory[k]=p;if(stored)local.set(k,b)}
 for(const [k,p] of Object.entries(previous.inventory))if(!previous.local.has(k))add(k,previous.read(k),p,false);
 A.equal(Object.keys(inventory).length,2884);
 for(const [k,p] of Object.entries(m.borrowed)){A.ok(previous.local.has(k));add(k,previous.read(k),p,true)}
 let off=0;
 for(const [k,n,h] of m.members){A.ok(Number.isSafeInteger(n)&&n>0&&off+n<=raw.length);A.match(k,/^(?:index\.html|assets\/(?:guide|ledger|current-gems)\.[0-9a-f]{64}\.js|data\/current-gems\/(?:manifest|[0-3]|[45][01]|[6-9a-f])\.[0-9a-f]{64}\.json)$/);const b=raw.subarray(off,off+n);off+=n;add(k,b,[n,h],true)}
 A.equal(off,raw.length);A.equal(Object.keys(inventory).length,m.files);A.equal(sha(Buffer.from(JSON.stringify(Object.keys(inventory).sort().map(k=>[k,inventory[k][1]])))),m.artifact);
 const p={id:'691',inventory,local,has:k=>Object.hasOwn(inventory,k),read(k){A.ok(Object.hasOwn(inventory,k));const b=local.get(k)||read(root,k);A.deepEqual([b.length,sha(b)],inventory[k]);return b}};
 const t=p.read('index.html').toString('utf8'),mk=marker(t,2),ss=tags(t),b=mk.map;A.deepEqual(Object.keys(b),['app','sri','ledger','ledgerSri','config','configSri','gemManifest','views']);A.deepEqual(ss,[[b.config,b.configSri],[b.ledger,b.ledgerSri],[b.app,b.sri]]);A.equal([...t.matchAll(/<script(?:\s|>)/g)].length,4);
 for(const [u,i] of ss){const bytes=p.read(u.slice(2));A.equal(sri(bytes),i);A.ok(u.includes(sha(bytes)))}
 const man=p.read('data/current-gems/manifest.'+b.gemManifest.sha256+'.json');A.equal(man.length,b.gemManifest.bytes);A.equal(sha(man),b.gemManifest.sha256);
 for(const [k,v] of Object.entries(b.views))A.equal(sha(p.read('views/'+k+'.'+v+'.html')),v);
 for(const rel of ['tools/fixtures/current-gem-config-prior-v2-691/manifest.json','tools/fixtures/current-gem-config-prior-v2-691/closure.concat.gz'])A.equal(fs.existsSync(path.join(root,rel)),false);
 return {...p,text:t,...mk,start:ss,manifest:JSON.parse(man)};
}



async function thunderstorm(h,profile,cur,old){
 const owner='p100-sk-thunderstorm',rid='rg101-182c1e518ae4862886121d67',m=profile?profile.manifest:cur.manifest,map=profile?profile.map:cur.map,row=m.roster.find(x=>x.id===rid);A.ok(row);
 const paths=['data/current-gems/manifest.'+map.gemManifest.sha256+'.json','data/current-gems/'+row.bucket+'.'+m.groups[row.bucket].sha256+'.json'];
 const d=h.p.locator('.page-view.active .entry-row.open[data-eid="'+owner+'"] details[data-current-gem-owner="'+owner+'"]');await d.waitFor();
 A.equal(await d.evaluate(n=>!n.open),true);const summary=d.locator(':scope > summary');await summary.scrollIntoViewIfNeeded();await summary.press('Enter');A.equal(await summary.evaluate(e=>document.activeElement===e),true);
 const table=d.getByRole('table',{name:'Thunderstorm current gem stats · 1.0.1',exact:true});await table.waitFor();
 const level=d.getByRole('combobox',{name:'Gem level',exact:true});A.equal(await level.count(),1);A.deepEqual(await level.locator('option').allTextContents(),Array.from({length:20},(_,i)=>String(i+1)));
 const effect=(label)=>table.getByRole('rowheader',{name:new RegExp('^'+label+'(?:\\s|$)')});
 const value=async(r)=>{A.equal(await r.count(),1);return r.locator('..').getByRole('cell').innerText()};
 for(const [lv,cost,min,max,enemy] of [['1','12 Mana','1 Lightning damage','5 Lightning damage','20'],['10','44 Mana','1 Lightning damage','41 Lightning damage','52'],['17','95 Mana','3 Lightning damage','117 Lightning damage','78'],['18','105 Mana','3 Lightning damage','135 Lightning damage','Not supplied'],['20','129 Mana','5 Lightning damage','179 Lightning damage','Not supplied']]){
  await level.selectOption(lv);A.equal(await value(table.getByRole('rowheader',{name:'Mana cost',exact:true})),cost);
  A.equal(await value(effect('Minimum base Lightning damage')),min);A.equal(await value(effect('Maximum base Lightning damage')),max);
  A.equal(await table.locator('tbody tr').count(),old?3:11);
  for(const [label,want,condition] of [['Storm radius','2.3 metres','Area covered by the storm.'],['Lightning impact radius','0.8 metres','Each lightning strike.'],['Maximum Thunderstorms','1','Base skill limit.'],['Listed storm strike interval','0.35 s','One target per strike.'],['Storm duration','12 s','Base storm duration.'],['Drenched linger duration','2 s','On targets affected by Drenched.'],['Minimum same-target hit interval','0.5 s','A single enemy cannot be hit more frequently.'],['Maximum enemy level for Drenched',enemy,'Drenched cannot apply above this enemy level.']]){
   const r=effect(label);if(old)A.equal(await r.count(),0);else{A.equal(await value(r),want);A.equal(await r.locator('.source-tag').first().innerText(),condition)}
  }
 }
 A.equal(await d.getByRole('link',{name:'RePoE 1.0.1.2.3 ↗',exact:true}).count(),1);A.ok(await h.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 return paths;
}

const V2692={"artifact":"d4c8e0282fd69c3455315b0b673cc24a8ceb33c040eb608a65665f8ea8bf95c8","manifest":{"bytes":4038,"sha256":"84c2663f3262fe30e5af3f6bbc783ba2d4786e539e5a626453fdeb8ed34ffa7f","git":"fe72ca74867b771170ddc1680f5bec09f2cedfbe"},"pack":{"bytes":145395,"sha256":"1ba91d0629103e398a8d8ebbf53e36515d4a6689d5eb691637fd67a088d906b9","git":"63bdcf57d71ce5e9ae3aa77e1585d2f4020b1307"},"raw":{"bytes":779430,"sha256":"ec9aa451080bbb5b06af9e73c48ae13cbb24684e49843452203c3cba19cb545a","git":"3d809c90186d317b0192890fc160ff68d79ea64c"}};
function read692V2Profile(root,previous){
 const d=path.join(__dirname,'fixtures','current-gem-config-prior-v2-692'),mf=read(d,'manifest.json'),packed=read(d,'closure.concat.gz');
 pinned(mf,V2692.manifest);pinned(packed,V2692.pack);A.deepEqual(fs.readdirSync(d).sort(),['closure.concat.gz','manifest.json']);
 const m=JSON.parse(mf);A.equal(m.schema,2);A.equal(m.artifact,V2692.artifact);A.equal(m.files,2907);A.equal(m.members.length,6);A.equal(Object.keys(m.borrowed).length,17);A.equal(previous.id,'691');A.equal(previous.local.size,23);
 const raw=zlib.gunzipSync(packed,{maxOutputLength:m.pack.bytes});pinned(raw,V2692.raw);
 const inventory={},local=new Map();
 function add(k,b,p,stored){A.ok(!Object.hasOwn(inventory,k));A.deepEqual([b.length,sha(b)],p);if(k!=='index.html'&&stored)A.ok(k.includes(p[1]));inventory[k]=p;if(stored)local.set(k,b)}
 for(const [k,p] of Object.entries(previous.inventory))if(!previous.local.has(k))add(k,previous.read(k),p,false);
 A.equal(Object.keys(inventory).length,2884);
 for(const [k,p] of Object.entries(m.borrowed)){A.ok(previous.local.has(k));add(k,previous.read(k),p,true)}
 let off=0;
 for(const [k,n,h] of m.members){A.ok(Number.isSafeInteger(n)&&n>0&&off+n<=raw.length);A.match(k,/^(?:index\.html|assets\/(?:guide|ledger|current-gems)\.[0-9a-f]{64}\.js|data\/current-gems\/(?:manifest|[0-3]|[45][01]|[6-9a-f])\.[0-9a-f]{64}\.json)$/);const b=raw.subarray(off,off+n);off+=n;add(k,b,[n,h],true)}
 A.equal(off,raw.length);A.equal(Object.keys(inventory).length,m.files);A.equal(sha(Buffer.from(JSON.stringify(Object.keys(inventory).sort().map(k=>[k,inventory[k][1]])))),m.artifact);
 const p={id:'692',inventory,local,has:k=>Object.hasOwn(inventory,k),read(k){A.ok(Object.hasOwn(inventory,k));const b=local.get(k)||read(root,k);A.deepEqual([b.length,sha(b)],inventory[k]);return b}};
 const t=p.read('index.html').toString('utf8'),mk=marker(t,2),ss=tags(t),b=mk.map;A.deepEqual(Object.keys(b),['app','sri','ledger','ledgerSri','config','configSri','gemManifest','views']);A.deepEqual(ss,[[b.config,b.configSri],[b.ledger,b.ledgerSri],[b.app,b.sri]]);A.equal([...t.matchAll(/<script(?:\s|>)/g)].length,4);
 for(const [u,i] of ss){const bytes=p.read(u.slice(2));A.equal(sri(bytes),i);A.ok(u.includes(sha(bytes)))}
 const man=p.read('data/current-gems/manifest.'+b.gemManifest.sha256+'.json');A.equal(man.length,b.gemManifest.bytes);A.equal(sha(man),b.gemManifest.sha256);
 for(const [k,v] of Object.entries(b.views))A.equal(sha(p.read('views/'+k+'.'+v+'.html')),v);
 for(const rel of ['tools/fixtures/current-gem-config-prior-v2-692/manifest.json','tools/fixtures/current-gem-config-prior-v2-692/closure.concat.gz'])A.equal(fs.existsSync(path.join(root,rel)),false);
 return {...p,text:t,...mk,start:ss,manifest:JSON.parse(man)};
}




async function enfeeble(h,profile,cur,old){
 const owner='p100-sk-enfeeble',rid='rg101-18beffd3deca9ec908ae805f',m=profile?profile.manifest:cur.manifest,map=profile?profile.map:cur.map,row=m.roster.find(x=>x.id===rid);A.ok(row);
 const paths=['data/current-gems/manifest.'+map.gemManifest.sha256+'.json','data/current-gems/'+row.bucket+'.'+m.groups[row.bucket].sha256+'.json'];
 const d=h.p.locator('.page-view.active .entry-row.open[data-eid="'+owner+'"] details[data-current-gem-owner="'+owner+'"]');await d.waitFor();
 A.equal(await d.evaluate(n=>!n.open),true);const summary=d.locator(':scope > summary');await summary.scrollIntoViewIfNeeded();await summary.press('Enter');A.equal(await summary.evaluate(e=>document.activeElement===e),true);
 const table=d.getByRole('table',{name:'Enfeeble current gem stats · 1.0.1',exact:true});await table.waitFor();
 const level=d.getByRole('combobox',{name:'Gem level',exact:true});A.equal(await level.count(),1);A.deepEqual(await level.locator('option').allTextContents(),Array.from({length:20},(_,i)=>String(i+1)));
 const effect=(label)=>table.getByRole('rowheader',{name:new RegExp('^'+label+'(?:\\s|$)')});
 const value=async(r)=>{A.equal(await r.count(),1);return r.locator('..').getByRole('cell').innerText()};
 for(const [lv,cost,dur,radius,less,enemy] of [['1','41 Mana','8 s','1.5 metres','20%','20'],['10','96 Mana','8.4 s','2.3 metres','24%','52'],['17','151 Mana','8.8 s','2.8 metres','28%','78'],['18','160 Mana','9 s','2.9 metres','28%','Not supplied'],['19','169 Mana','9 s','3 metres','29%','Not supplied'],['20','178 Mana','9 s','3.1 metres','29%','Not supplied']]){
  await level.selectOption(lv);A.equal(await value(table.getByRole('rowheader',{name:'Mana cost',exact:true})),cost);
  A.equal(await table.locator('tbody tr').count(),old?1:6);
  for(const [label,want,condition] of [['Delay before Curse applies','1.5 s','After casting the Curse.'],['Curse duration',dur,'After the Curse takes effect.'],['Curse radius',radius,'Area cursed.'],['Less damage dealt by cursed enemies',less,'While affected by Enfeeble.'],['Maximum enemy level for Curse',enemy,'Enfeeble cannot apply above this enemy level.']]){
   const r=effect(label);if(old)A.equal(await r.count(),0);else{A.equal(await value(r),want);A.equal(await r.locator('.source-tag').first().innerText(),condition)}
  }
 }
 A.equal(await d.getByRole('link',{name:'RePoE 1.0.1.2.3 ↗',exact:true}).count(),1);A.ok(await h.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 return paths;
}

const V2693={"artifact":"20ffcaa309d1f319fc6885b015914dd1ccd689d301b36247a6ee42a8b41b4fc7","manifest":{"bytes":4038,"sha256":"a841d1643e7ff5fb0dd251f0582c52472f4dcddeec1f6244eb2d10a65b8b3548","git":"4b6501126035481490b8272ce3c06fad1b8cbf8c"},"pack":{"bytes":143627,"sha256":"02b280030df2f952d47422e51a91660f95b33f4363c5a4442bb063f644db6deb","git":"77e348a8432845a634aeecdc9b4a0c5406facb47"},"raw":{"bytes":766158,"sha256":"a0fa5d168ac744de72b0fb6d28a4876c2835eb29d3e3387c73a382deb0322990","git":"10ab7326fed57f1900d2285d2fb28acf20e291ba"}};
function read693V2Profile(root,previous){
 const d=path.join(__dirname,'fixtures','current-gem-config-prior-v2-693'),mf=read(d,'manifest.json'),packed=read(d,'closure.concat.gz');
 pinned(mf,V2693.manifest);pinned(packed,V2693.pack);A.deepEqual(fs.readdirSync(d).sort(),['closure.concat.gz','manifest.json']);
 const m=JSON.parse(mf);A.equal(m.schema,2);A.equal(m.artifact,V2693.artifact);A.equal(m.files,2907);A.equal(m.members.length,6);A.equal(Object.keys(m.borrowed).length,17);A.equal(previous.id,'692');A.equal(previous.local.size,23);
 const raw=zlib.gunzipSync(packed,{maxOutputLength:m.pack.bytes});pinned(raw,V2693.raw);
 const inventory={},local=new Map();
 function add(k,b,p,stored){A.ok(!Object.hasOwn(inventory,k));A.deepEqual([b.length,sha(b)],p);if(k!=='index.html'&&stored)A.ok(k.includes(p[1]));inventory[k]=p;if(stored)local.set(k,b)}
 for(const [k,p] of Object.entries(previous.inventory))if(!previous.local.has(k))add(k,previous.read(k),p,false);
 A.equal(Object.keys(inventory).length,2884);
 for(const [k,p] of Object.entries(m.borrowed)){A.ok(previous.local.has(k));add(k,previous.read(k),p,true)}
 let off=0;
 for(const [k,n,h] of m.members){A.ok(Number.isSafeInteger(n)&&n>0&&off+n<=raw.length);A.match(k,/^(?:index\.html|assets\/(?:guide|ledger|current-gems)\.[0-9a-f]{64}\.js|data\/current-gems\/(?:manifest|[0-3]|[45][01]|[6-9a-f])\.[0-9a-f]{64}\.json)$/);const b=raw.subarray(off,off+n);off+=n;add(k,b,[n,h],true)}
 A.equal(off,raw.length);A.equal(Object.keys(inventory).length,m.files);A.equal(sha(Buffer.from(JSON.stringify(Object.keys(inventory).sort().map(k=>[k,inventory[k][1]])))),m.artifact);
 const p={id:'693',inventory,local,has:k=>Object.hasOwn(inventory,k),read(k){A.ok(Object.hasOwn(inventory,k));const b=local.get(k)||read(root,k);A.deepEqual([b.length,sha(b)],inventory[k]);return b}};
 const t=p.read('index.html').toString('utf8'),mk=marker(t,2),ss=tags(t),b=mk.map;A.deepEqual(Object.keys(b),['app','sri','ledger','ledgerSri','config','configSri','gemManifest','views']);A.deepEqual(ss,[[b.config,b.configSri],[b.ledger,b.ledgerSri],[b.app,b.sri]]);A.equal([...t.matchAll(/<script(?:\s|>)/g)].length,4);
 for(const [u,i] of ss){const bytes=p.read(u.slice(2));A.equal(sri(bytes),i);A.ok(u.includes(sha(bytes)))}
 const man=p.read('data/current-gems/manifest.'+b.gemManifest.sha256+'.json');A.equal(man.length,b.gemManifest.bytes);A.equal(sha(man),b.gemManifest.sha256);
 for(const [k,v] of Object.entries(b.views))A.equal(sha(p.read('views/'+k+'.'+v+'.html')),v);
 for(const rel of ['tools/fixtures/current-gem-config-prior-v2-693/manifest.json','tools/fixtures/current-gem-config-prior-v2-693/closure.concat.gz'])A.equal(fs.existsSync(path.join(root,rel)),false);
 return {...p,text:t,...mk,start:ss,manifest:JSON.parse(man)};
}





const V2694={"artifact":"4a871078b515288179108da4fd91c8d4ef97d300500d9a4a0578821269935a4d","manifest":{"bytes":4038,"sha256":"41ee35f54b0c74554fe93cce46aab5f5d83feeb5bb7fa2c3f5bfdbfe9e55dde2","git":"4df3d91ad527a897558e5e26b49739af4dd59e9a"},"pack":{"bytes":164554,"sha256":"70ad9c9e86d9601fa86fd6a15b7210a935596cb7a95a3b7718a9ea3f3a7d6db2","git":"f4a9a30832ddecd23d48c920c22da4d62c7378f0"},"raw":{"bytes":872550,"sha256":"00eb332821e883542d946748f2d9f5ce11e6a944df54b941912ff9bb52ed0e3d","git":"d585f29e1457ffb0417979690c9a5d186b507b00"}};
function read694V2Profile(root,previous){
 const d=path.join(__dirname,'fixtures','current-gem-config-prior-v2-694'),mf=read(d,'manifest.json'),packed=read(d,'closure.concat.gz');
 pinned(mf,V2694.manifest);pinned(packed,V2694.pack);A.deepEqual(fs.readdirSync(d).sort(),['closure.concat.gz','manifest.json']);
 const m=JSON.parse(mf);A.equal(m.schema,2);A.equal(m.artifact,V2694.artifact);A.equal(m.files,2907);A.equal(m.members.length,10);A.equal(Object.keys(m.borrowed).length,13);A.equal(previous.id,'693');A.equal(previous.local.size,23);
 const raw=zlib.gunzipSync(packed,{maxOutputLength:m.pack.bytes});pinned(raw,V2694.raw);
 const inventory={},local=new Map();
 function add(k,b,p,stored){A.ok(!Object.hasOwn(inventory,k));A.deepEqual([b.length,sha(b)],p);if(k!=='index.html'&&stored)A.ok(k.includes(p[1]));inventory[k]=p;if(stored)local.set(k,b)}
 for(const [k,p] of Object.entries(previous.inventory))if(!previous.local.has(k))add(k,previous.read(k),p,false);
 A.equal(Object.keys(inventory).length,2884);
 for(const [k,p] of Object.entries(m.borrowed)){A.ok(previous.local.has(k));add(k,previous.read(k),p,true)}
 let off=0;
 for(const [k,n,h] of m.members){A.ok(Number.isSafeInteger(n)&&n>0&&off+n<=raw.length);A.match(k,/^(?:index\.html|assets\/(?:guide|ledger|current-gems)\.[0-9a-f]{64}\.js|data\/current-gems\/(?:manifest|[0-3]|[45][01]|[6-9a-f])\.[0-9a-f]{64}\.json)$/);const b=raw.subarray(off,off+n);off+=n;add(k,b,[n,h],true)}
 A.equal(off,raw.length);A.equal(Object.keys(inventory).length,m.files);A.equal(sha(Buffer.from(JSON.stringify(Object.keys(inventory).sort().map(k=>[k,inventory[k][1]])))),m.artifact);
 const p={id:'694',inventory,local,has:k=>Object.hasOwn(inventory,k),read(k){A.ok(Object.hasOwn(inventory,k));const b=local.get(k)||read(root,k);A.deepEqual([b.length,sha(b)],inventory[k]);return b}};
 const t=p.read('index.html').toString('utf8'),mk=marker(t,2),ss=tags(t),b=mk.map;A.deepEqual(Object.keys(b),['app','sri','ledger','ledgerSri','config','configSri','gemManifest','views']);A.deepEqual(ss,[[b.config,b.configSri],[b.ledger,b.ledgerSri],[b.app,b.sri]]);A.equal([...t.matchAll(/<script(?:\s|>)/g)].length,4);
 for(const [u,i] of ss){const bytes=p.read(u.slice(2));A.equal(sri(bytes),i);A.ok(u.includes(sha(bytes)))}
 const man=p.read('data/current-gems/manifest.'+b.gemManifest.sha256+'.json');A.equal(man.length,b.gemManifest.bytes);A.equal(sha(man),b.gemManifest.sha256);
 for(const [k,v] of Object.entries(b.views))A.equal(sha(p.read('views/'+k+'.'+v+'.html')),v);
 for(const rel of ['tools/fixtures/current-gem-config-prior-v2-694/manifest.json','tools/fixtures/current-gem-config-prior-v2-694/closure.concat.gz'])A.equal(fs.existsSync(path.join(root,rel)),false);
 return {...p,text:t,...mk,start:ss,manifest:JSON.parse(man)};
}
const V2695={"artifact":"0e2f011436ac93b2889632a8f29050d247ade0eed26cfedca5e1fb553d3902c4","manifest":{"bytes":4054,"sha256":"69b63b18ff117b5ba308db59f8ef2ace9f13dea55f12d74105b3b312e9646c91","git":"8006194ca5da155cf7faf07c3accbfd0a6983a60"},"pack":{"bytes":96215,"sha256":"2edbb897fbb92c882dc86823a5935b6c308d7c675991060c1c78d119b9be0fc8","git":"fb878733b79c3a2bb89399ab07fa220e355eb399"},"raw":{"bytes":506620,"sha256":"1acea1397d4cffeaf0b9d264e0a9b08271f0649a3de398f64a36bda7ab93b9a8","git":"883ea31090ce8e9a4ca448c273dcb1bdf3ceedbd"}};
function read695V2Profile(root,previous){
 const d=path.join(__dirname,'fixtures','current-gem-config-prior-v2-695'),mf=read(d,'manifest.json'),packed=read(d,'closure.concat.gz');
 pinned(mf,V2695.manifest);pinned(packed,V2695.pack);A.deepEqual(fs.readdirSync(d).sort(),['closure.concat.gz','manifest.json']);
 const m=JSON.parse(mf);A.equal(m.schema,3);A.deepEqual(Object.keys(m),["schema","artifact","files","borrowed","sharedLocal","members","pack"]);A.equal(m.artifact,V2695.artifact);A.equal(m.files,2907);A.equal(m.members.length,2);A.equal(Object.keys(m.borrowed).length,20);A.equal(previous.id,'694');A.equal(previous.local.size,23);
 const raw=zlib.gunzipSync(packed,{maxOutputLength:m.pack.bytes});pinned(raw,V2695.raw);
 const inventory={},local=new Map();
 function add(k,b,p,stored){A.ok(!Object.hasOwn(inventory,k));A.deepEqual([b.length,sha(b)],p);if(k!=='index.html'&&stored)A.ok(k.includes(p[1]));inventory[k]=p;if(stored)local.set(k,b)}
 for(const [k,p] of Object.entries(previous.inventory))if(!previous.local.has(k))add(k,previous.read(k),p,false);
 A.equal(Object.keys(inventory).length,2884);
 for(const [k,p] of Object.entries(m.borrowed)){A.ok(previous.local.has(k));add(k,previous.read(k),p,true)}
 A.deepEqual(m.sharedLocal,{"assets/guide.c1dbdba43096794842eb584e16ad2fa8bbe63a226aad33426711b6f63f814c7d.js":[1372987,"c1dbdba43096794842eb584e16ad2fa8bbe63a226aad33426711b6f63f814c7d"]});
 for(const [k,p] of Object.entries(m.sharedLocal)){A.ok(!Object.hasOwn(previous.inventory,k));add(k,read(root,k),p,true)}
 let off=0;
 for(const [k,n,h] of m.members){A.ok(Number.isSafeInteger(n)&&n>0&&off+n<=raw.length);A.match(k,/^(?:index\.html|assets\/(?:guide|ledger|current-gems)\.[0-9a-f]{64}\.js|data\/current-gems\/(?:manifest|[0-3]|[45][01]|[6-9a-f])\.[0-9a-f]{64}\.json)$/);const b=raw.subarray(off,off+n);off+=n;add(k,b,[n,h],true)}
 A.equal(off,raw.length);A.equal(Object.keys(inventory).length,m.files);A.equal(sha(Buffer.from(JSON.stringify(Object.keys(inventory).sort().map(k=>[k,inventory[k][1]])))),m.artifact);
 const p={id:'695',inventory,local,has:k=>Object.hasOwn(inventory,k),read(k){A.ok(Object.hasOwn(inventory,k));const b=local.get(k)||read(root,k);A.deepEqual([b.length,sha(b)],inventory[k]);return b}};
 const t=p.read('index.html').toString('utf8'),mk=marker(t,2),ss=tags(t),b=mk.map;A.deepEqual(Object.keys(b),['app','sri','ledger','ledgerSri','config','configSri','gemManifest','views']);A.deepEqual(ss,[[b.config,b.configSri],[b.ledger,b.ledgerSri],[b.app,b.sri]]);A.equal([...t.matchAll(/<script(?:\s|>)/g)].length,4);
 for(const [u,i] of ss){const bytes=p.read(u.slice(2));A.equal(sri(bytes),i);A.ok(u.includes(sha(bytes)))}
 const man=p.read('data/current-gems/manifest.'+b.gemManifest.sha256+'.json');A.equal(man.length,b.gemManifest.bytes);A.equal(sha(man),b.gemManifest.sha256);
 for(const [k,v] of Object.entries(b.views))A.equal(sha(p.read('views/'+k+'.'+v+'.html')),v);
 for(const rel of ['tools/fixtures/current-gem-config-prior-v2-695/manifest.json','tools/fixtures/current-gem-config-prior-v2-695/closure.concat.gz'])A.equal(fs.existsSync(path.join(root,rel)),false);
 return {...p,text:t,...mk,start:ss,manifest:JSON.parse(man)};
}
module.exports={readProfiles,servePrior,nativeConfig};
