const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const driver=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const named=[
 ['hayoxi-s-soul-core-of-heatproofing','Hayoxi’s Soul Core of Heatproofing',['Helmet']],
 ['quipolatl-s-soul-core-of-flow','Quipolatl’s Soul Core of Flow',['Helmet']],
 ['tacati-s-soul-core-of-affliction','Tacati’s Soul Core of Affliction',['Helmet']],
 ['soul-core-of-azcapa','Soul Core of Azcapa',['Gloves']],
 ['topotante-s-soul-core-of-dampening','Topotante’s Soul Core of Dampening',['Gloves']],
 ['zalatl-s-soul-core-of-insulation','Zalatl’s Soul Core of Insulation',['Boots']],
 ['soul-core-of-quipolatl','Soul Core of Quipolatl',['Boots']],
 ['tzamoto-s-soul-core-of-ferocity','Tzamoto’s Soul Core of Ferocity',['Helmet']],
 ['citaqualotl-s-thesis','Citaqualotl’s Thesis',['Boots','Gloves']],
 ['guatelitzi-s-thesis','Guatelitzi’s Thesis',['Helmet','Boots']],
 ['jiquani-s-thesis','Jiquani’s Thesis',['Helmet','Boots','Gloves']],
 ['quipolatl-s-thesis','Quipolatl’s Thesis',['Helmet','Gloves']],
];
const item={Helmet:'Corona_Amulet',Boots:'Stalking_Belt',Gloves:'Grasping_Ring'};
(async()=>{const b=await driver.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
try{for(const width of [320,1920]){
 const p=await b.newPage({viewport:{width,height:800},reducedMotion:'reduce'});p.setDefaultTimeout(10000);
 await p.route('**/*',r=>r.request().url().startsWith(base)&&r.request().resourceType()!=='image'?r.continue():r.abort());
 try{for(const [slug,name,targets] of named){
  await p.goto(base+'#item='+encodeURIComponent('socketable:'+slug+':regular'));
  const region=p.getByRole('region',{name:name.replaceAll('’',"'")+' item details',exact:true});
  const witness=region.locator('[data-reviewed-properties]'), notes=witness.locator('[data-soul-core-bonus-exception]');
  await notes.first().waitFor();
  a.deepEqual(await notes.evaluateAll(n=>n.map(e=>[e.dataset.soulCoreBonusException,e.querySelector('a').href])),targets.map(t=>[t,'https://poe2db.tw/us/'+item[t]]),slug);
  const pairs=await witness.locator(':scope > dl > dt').evaluateAll(n=>n.map(e=>[e.textContent,e.nextElementSibling.textContent]));
  a.ok(targets.every(t=>pairs.some(([k,val])=>k===t&&val.length>0)),slug);
  a.ok(!pairs.some(([k])=>/Gloves or Ring|Amulet or Helmet|Belt or Boots/.test(k)),slug);
  if(slug==='soul-core-of-azcapa')a.ok(pairs.some(([k,val])=>k==='Martial Weapon'&&val==='+15 to Spirit'),slug);
 }
 await p.goto(base+'#item='+encodeURIComponent('socketable:iron-rune:regular'));
 const control=p.getByRole('region',{name:'Iron Rune item details',exact:true}).locator('[data-reviewed-properties]');
 await control.waitFor();
 a.equal(await control.locator('[data-soul-core-bonus-exception]').count(),0);
 console.log('PASS',engine,width,'12 exact items/17 target branches and unrelated control');
 }finally{await p.close();}
}}finally{await b.close();}})().catch(err=>{console.error(err);process.exitCode=1;});
