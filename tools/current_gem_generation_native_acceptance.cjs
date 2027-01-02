'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const spec={"manifestPin":{"bytes":573650,"git":"2d237cd61eaa005d8efa799f806a03cbc274784d","sha256":"c12d8b9c7e8a00bc67d7da43187d727f1ec1cc123f28719c78b8b7bc5410df4f"},"newGroups":{"40":"data/current-gems/40.9236a485fb1be91053a181c867c1314d866fb2bb996928af193a7a130da796ec.json","41":"data/current-gems/41.0044d485bf72031c2e475c699b9d4f49f24b5aa23b7a1d7a7e19aafdf76456d6.json","50":"data/current-gems/50.ed9d02e71d2d444ef81747c350604f4258c3d8cefc7391ea43fc739261375c9a.json","51":"data/current-gems/51.da8a241beb27bc43c4adace592949b70f734b97de14920e9c06f0ca999ac3eee.json","c":"data/current-gems/c.c1784fe968def5db87db5b26b33f97a5662bfbc4b35cbd5067d94adc755a89a1.json"},"newLedger":["assets/ledger.b99960ed196576054464908b65a89728c1e04c95db4279e91fb5fbbdb27b30ee.js","sha256-uZlg7RlldgVEZJCLZaiXKMHgTJXbQnnpH7X7vbJ7MO4="],"newManifest":"data/current-gems/manifest.979cab2d2365835ee1ffb08e054df01da4417702be468f77e0261411624a8a1e.json","oldApp":"assets/guide.b9f74dc3984fd3df7eec5ab235a7c5a5f900402e0e5fc60034b5668b3fa9b2b8.js","oldGroups":{"4":"data/current-gems/4.bb9807f1dab32ef8984787227216a1399575ea08af4cc49c1c74e5896a0f7d33.json","5":"data/current-gems/5.7974693a829137d6c6ecd1e4ba20c1d54051942ef89cbe27f763c41684056cf2.json","c":"data/current-gems/c.495d4d983d6b7219691427eab4074cf7cad503746d71979e5ea4f0d41976fe98.json"},"oldLedger":["assets/ledger.5528bd9b13bf86e68c65f78b600200b64ebb921981cb3dc081258141bbd486bc.js","sha256-VSi9mxO/huaMZfeLYAIAtk67khmByz3AgSWBQbvUhrw="],"oldManifest":"data/current-gems/manifest.20ccedeffb35eab4d9618420bd194363b7f83498ef992b2d5e439bb109765e89.json","oldP100":"views/p100.49e71e5a5423f49b1808c00edd004919e14cea80ca6ef42f8aec41ff97a8d947.html","packPin":{"bytes":864224,"git":"175b2ae800e0c20778193d4fa57c393ab964109d","sha256":"869be80a53f7466cd3b3656fb6fad097c6077a7a246e7b993e78d51a88eb04c0"}};
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const dir=path.join(__dirname,'fixtures','current-gems-prior-678');
function readRegular(root,rel){
 assert.ok(typeof rel==='string'&&!rel.startsWith('/')&&!rel.includes('\\')&&!rel.split('/').some(x=>!x||x==='.'||x==='..'));
 let p=root;for(const part of rel.split('/')){p=path.join(p,part);assert.equal(fs.lstatSync(p).isSymbolicLink(),false);}assert.ok(fs.lstatSync(p).isFile());return fs.readFileSync(p);
}
function checked(root){
 const manifest=readRegular(dir,'manifest.json'),packed=readRegular(dir,'root-and-closure.concat.gz');
 assert.deepEqual(fs.readdirSync(dir).sort(),['manifest.json','root-and-closure.concat.gz']);
 for(const [b,pin] of [[manifest,spec.manifestPin],[packed,spec.packPin]]){assert.equal(b.length,pin.bytes);assert.equal(digest(b),pin.sha256);}
 const m=JSON.parse(manifest);assert.equal(m.schema,1);assert.equal(m.product,'a202ca1a51bb147ff548373f8f61d45f16c51e788f96d6ded5fa9010109bf5a2');assert.equal(m.members.length,21);assert.equal(Object.keys(m.shared).length,2883);
 const raw=zlib.gunzipSync(packed,{maxOutputLength:m.pack.bytes});assert.equal(raw.length,m.pack.bytes);assert.equal(digest(raw),m.pack.sha256);assert.equal(packed.length,m.pack.compressedBytes);assert.equal(digest(packed),m.pack.compressedSha256);
 const bytes=new Map(),inventory={};let offset=0;
 for(const [name,n,sha] of m.members){assert.ok(!bytes.has(name)&&!Object.hasOwn(m.shared,name));assert.ok(n>0&&offset+n<=raw.length);const body=raw.subarray(offset,offset+n);offset+=n;assert.equal(digest(body),sha);bytes.set(name,body);inventory[name]=[n,sha];}
 assert.equal(offset,raw.length);assert.ok(bytes.has('index.html')&&bytes.has(spec.oldApp)&&bytes.has(spec.oldManifest)&&bytes.has(spec.oldP100));assert.deepEqual(m.members.at(-2),[spec.oldP100,bytes.get(spec.oldP100).length,digest(bytes.get(spec.oldP100))]);assert.ok(bytes.has(spec.oldLedger[0]));assert.deepEqual(m.members.at(-1),[spec.oldLedger[0],bytes.get(spec.oldLedger[0]).length,digest(bytes.get(spec.oldLedger[0]))]);
 assert.equal(JSON.parse(bytes.get(spec.oldManifest)).schema,1);assert.equal(fs.existsSync(path.join(root,spec.oldP100)),false,'old-only view must remain test-only');
 for(const [rel,[n,sha]] of Object.entries(m.shared)){const b=readRegular(root,rel);assert.equal(b.length,n);assert.equal(digest(b),sha,'shared exact previous immutable dependency '+rel);inventory[rel]=[n,sha];}
 assert.equal(Object.keys(inventory).length,2904);assert.equal(digest(Buffer.from(JSON.stringify(Object.keys(inventory).sort().map(k=>[k,inventory[k][1]])))),m.product);
 const now=readRegular(root,'index.html').toString('utf8'),old=bytes.get('index.html').toString('utf8');
 const start=t=>[...t.matchAll(/<script defer src="\.\/(assets\/(?:guide|ledger)\.[a-f0-9]{64}\.js)" integrity="(sha256-[A-Za-z0-9+/=]+)"><\/script>/g)].map(x=>[x[1],x[2]]);
 const prev=start(old),cur=start(now);assert.equal(prev.length,2);assert.equal(cur.length,2);assert.deepEqual(prev[0],spec.oldLedger);assert.deepEqual(cur[0],spec.newLedger);assert.notEqual(prev[0][0],cur[0][0]);assert.equal(fs.existsSync(path.join(root,spec.oldLedger[0])),false,'old-only ledger must remain test-only');assert.equal(prev[1][0],spec.oldApp);assert.notEqual(cur[1][0],spec.oldApp);
 for(const [rel,sri] of [...prev,...cur]){const b=bytes.get(rel)||readRegular(root,rel);assert.equal(sri,'sha256-'+crypto.createHash('sha256').update(b).digest('base64'));assert.ok(rel.includes(digest(b)));}
 const current=JSON.parse(readRegular(root,spec.newManifest));assert.equal(current.schema,2);assert.equal(digest(readRegular(root,spec.newManifest)),spec.newManifest.split('.')[1]);assert.deepEqual(Object.keys(current.groups).sort(),['0','1','2','3','40','41','50','51','6','7','8','9','a','b','c','d','e','f']);
 for(const [k,ref] of Object.entries(current.groups)){const rel='data/current-gems/'+k+'.'+ref.sha256+'.json',b=readRegular(root,rel);assert.equal(b.length,ref.bytes);assert.ok(b.length<=48*1024);assert.equal(digest(b),ref.sha256);const d=JSON.parse(b);assert.equal(d.schema,1);assert.equal(d.bucket,k);assert.equal(Object.keys(d.records).length,ref.count);}
 for(const [k,rel] of Object.entries(spec.newGroups))assert.equal(rel,'data/current-gems/'+k+'.'+current.groups[k].sha256+'.json');
 for(const rel of ['tools/current_gem_generation_native_acceptance.cjs','tools/fixtures/current-gems-prior-678/manifest.json','tools/fixtures/current-gems-prior-678/root-and-closure.concat.gz'])assert.equal(fs.existsSync(path.join(root,rel)),false,'no test fixtures in production');
 return {bytes,shared:m.shared};
}
async function verifyGemPartitionRollback(b,width,base,loaded){
 const {bytes,shared}=loaded;const oldPages=new Set();
 const ctx=await b.newContext({viewport:{width,height:840},reducedMotion:'reduce'});let oldRoot=true,mixed=null,failShard=false;
 const logs=new Map(),ledgerLogs=new Map();const page=async(isOld=false)=>{const p=await ctx.newPage();if(isOld)oldPages.add(p);p.setDefaultTimeout(9000);logs.set(p,[]);ledgerLogs.set(p,[]);p.on('request',r=>{const u=new URL(r.url());if(u.origin===new URL(base).origin&&u.pathname.includes('/data/current-gems/'))logs.get(p).push(u.pathname.slice(1));if(u.origin===new URL(base).origin&&/^\/assets\/ledger\.[a-f0-9]{64}\.js$/.test(u.pathname))ledgerLogs.get(p).push(u.pathname.slice(1));});return p;};
 try{
  await ctx.route('**/*',async r=>{
   const u=new URL(r.request().url());if(!r.request().url().startsWith(base))return r.abort();
   const rel=u.pathname.slice(1),isOld=oldPages.has(r.request().frame().page());
   if((!rel||rel==='index.html')&&oldRoot&&isOld&&r.request().isNavigationRequest())return r.fulfill({status:200,contentType:'text/html',body:bytes.get('index.html')});
   if(failShard&&rel===spec.newGroups['40']){failShard=false;return r.fulfill({status:503,body:'wait'});}
   if(mixed==='manifest'&&rel===spec.newManifest)return r.fulfill({status:200,contentType:'application/json',body:bytes.get(spec.oldManifest)});
   if(mixed==='shard'&&rel===spec.newGroups['40'])return r.fulfill({status:200,contentType:'application/json',body:bytes.get(spec.oldGroups['4'])});
   if(isOld&&rel!== 'index.html'&&bytes.has(rel))return r.fulfill({status:200,contentType:rel===spec.oldP100?'text/html; charset=utf-8':rel.endsWith('.js')?'application/javascript':'application/json',body:bytes.get(rel)});
   if(isOld&&!Object.hasOwn(shared,rel)&&rel&&rel!=='index.html')return r.abort();
   if(!isOld&&bytes.has(rel)&&rel!=='index.html'&&!Object.values(spec.newGroups).includes(rel))return r.abort();
   return r.continue();
  });
  const cases=[['p100-sk-lightning-arrow','Lightning Arrow','40','4',6],['p100-sk-storm-lance','Storm Lance','41','4',6],['p100-sk-furious-slam','Furious Slam','50','5',10],['p100-sk-6','Glacial Cascade','51','5',9],['p100-checked-arc','Arc','c','c',8]];
  const drawer=(p,id)=>p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"] details[data-current-gem-owner="'+id+'"]');
  async function enter(p,id,name,amount){
   const d=drawer(p,id);await d.waitFor();assert.equal(await d.evaluate(n=>!n.open),true);
   const summary=d.locator(':scope > summary');await summary.scrollIntoViewIfNeeded();await summary.press('Enter');
   const table=d.getByRole('table',{name:name+' current gem stats · 1.0.1',exact:true});await table.waitFor();
   assert.equal(await table.getByRole('rowheader',{name:'Mana cost',exact:true}).locator('..').getByRole('cell').innerText(),amount+' Mana');
   assert.equal(await d.getByRole('link',{name:'RePoE 1.0.1.2.3 ↗',exact:true}).count(),1);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  const prior=await page(true);await prior.goto(base+'#'+cases[0][0]);await drawer(prior,cases[0][0]).waitFor();
  assert.equal(await prior.locator('script[src="./'+spec.oldApp+'"]').count(),1);assert.equal(await prior.locator('script[src="./'+spec.oldLedger[0]+'"][integrity="'+spec.oldLedger[1]+'"]').count(),1);assert.equal(await prior.locator('script[src="./'+spec.newLedger[0]+'"]').count(),0);assert.deepEqual(logs.get(prior),[]);assert.deepEqual(ledgerLogs.get(prior),[spec.oldLedger[0]]);
  oldRoot=false;const fresh=await page();await fresh.goto(base+'#'+cases[0][0]);await drawer(fresh,cases[0][0]).waitFor();
  assert.equal(await fresh.locator('script[src="./'+spec.oldApp+'"]').count(),0);assert.equal(await fresh.locator('script[src="./'+spec.newLedger[0]+'"][integrity="'+spec.newLedger[1]+'"]').count(),1);assert.equal(await fresh.locator('script[src="./'+spec.oldLedger[0]+'"]').count(),0);assert.deepEqual(logs.get(fresh),[]);assert.deepEqual(ledgerLogs.get(fresh),[spec.newLedger[0]]);
  for(const [i,[id,name,newKey,oldKey,amount]] of cases.entries()){
   if(i){await prior.goto(base+'#'+id);await fresh.goto(base+'#'+id);}
   await enter(prior,id,name,amount);await enter(fresh,id,name,amount);
  }
  assert.deepEqual(logs.get(prior),[spec.oldManifest,spec.oldGroups['4'],spec.oldGroups['5'],spec.oldGroups.c]);
  assert.deepEqual(logs.get(fresh),[spec.newManifest,...cases.map(x=>spec.newGroups[x[2]])]);
  await fresh.goBack();await drawer(fresh,cases[3][0]).waitFor();assert.equal(new URL(fresh.url()).hash,'#'+cases[3][0]);
  await prior.goBack();await drawer(prior,cases[3][0]).waitFor();assert.equal(new URL(prior.url()).hash,'#'+cases[3][0]);
  // New root is never allowed to accept old manifest or old parent shard under new digest.
  for(const mode of ['manifest','shard']){
   mixed=mode;const bad=await page();await bad.goto(base+'#'+cases[0][0]);const d=drawer(bad,cases[0][0]);await d.waitFor();const summary=d.locator(':scope > summary');await summary.scrollIntoViewIfNeeded();await summary.press('Enter');
   await d.getByRole('button',{name:'Refresh page',exact:true}).waitFor();assert.equal(await d.getByRole('table').count(),0);assert.equal(await d.getByRole('button',{name:'Try loading numbers again',exact:true}).count(),0);
   assert.deepEqual(logs.get(bad),mode==='manifest'?[spec.newManifest]:[spec.newManifest,spec.newGroups['40']]);await bad.close();
  }
  mixed=null;failShard=true;const retryPage=await page();await retryPage.goto(base+'#'+cases[0][0]);const retryDrawer=drawer(retryPage,cases[0][0]);await retryDrawer.waitFor();const retrySummary=retryDrawer.locator(':scope > summary');await retrySummary.scrollIntoViewIfNeeded();await retrySummary.press('Enter');
  const retry=retryDrawer.getByRole('button',{name:'Try loading numbers again',exact:true});await retry.waitFor();await retry.press('Enter');
  const retryTable=retryDrawer.getByRole('table',{name:'Lightning Arrow current gem stats · 1.0.1',exact:true});await retryTable.waitFor();assert.equal(await retryTable.getByRole('rowheader',{name:'Mana cost',exact:true}).locator('..').getByRole('cell').innerText(),'6 Mana');
  assert.equal(await retrySummary.evaluate(n=>document.activeElement===n),true);assert.deepEqual(logs.get(retryPage),[spec.newManifest,spec.newGroups['40'],spec.newGroups['40']]);await retryPage.close();
  oldRoot=true;const rollback=await page(true);await rollback.goto(base+'#'+cases[2][0]);await drawer(rollback,cases[2][0]).waitFor();
  assert.equal(await rollback.locator('script[src="./'+spec.oldApp+'"]').count(),1);assert.equal(await rollback.locator('script[src="./'+spec.oldLedger[0]+'"][integrity="'+spec.oldLedger[1]+'"]').count(),1);assert.equal(await rollback.locator('script[src="./'+spec.newLedger[0]+'"]').count(),0);await enter(rollback,cases[2][0],cases[2][1],cases[2][4]);assert.deepEqual(logs.get(rollback),[spec.oldManifest,spec.oldGroups['5']]);assert.deepEqual(ledgerLogs.get(rollback),[spec.oldLedger[0]]);
  await fresh.goto(base+'#'+cases[0][0]);await enter(fresh,cases[0][0],cases[0][1],cases[0][4]);assert.deepEqual(logs.get(fresh),[spec.newManifest,...cases.map(x=>spec.newGroups[x[2]])]);
 }finally{await ctx.close();}
};
module.exports=async(b,engine,base)=>{const root=process.env.GUIDE_PREVIEW_DIR;assert.ok(root);const fixture=checked(root);for(const width of [320,1280])await verifyGemPartitionRollback(b,width,base,fixture);console.log('PASS',engine,'exact prior/current schema2 partition old tabs and rollback');};
module.exports.preflight=root=>{checked(root);console.log('PASS exact eighth/current schema2 test-only closure static');};
