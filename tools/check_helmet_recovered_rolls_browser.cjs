const {assertNamedCharmProfile}=require('./named_charm_profile_witness.cjs');
const assert=require('node:assert/strict'), engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:pw }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const source=require('../docs/poe2/data/item-current-armour-reconstructed.json');
const selected={
 'unique:abyssus:regular':['Conquerors_of_Wraeclast_uniques#:~:text=Abyssus',3],
 'unique:alpha-s-howl:regular':['Alphas_Howl',2],
 'unique:corona-of-the-red-sun:regular':['Corona_of_the_Red_Sun',2],
 'unique:fidelio:regular':['Conquerors_of_Wraeclast_uniques#:~:text=Fidelio',2],
 'unique:myris-uxor:regular':['Myris_Uxor',3],
 'unique:the-black-insignia:regular':['The_Black_Insignia',3]
};
const base=new URL('/',process.argv[2]).href;
const widths=process.argv[3]?[Number(process.argv[3])]:[390,1920];
assert.ok(widths.every(width=>Number.isInteger(width)&&width>0));
(async()=>{const b=await pw.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
try{for(const width of widths){
 const p=await b.newPage({viewport:{width,height:width===390?844:1080},reducedMotion:'reduce'});p.setDefaultTimeout(15000);
 await p.route('**/*',r=>r.request().url().startsWith(base)&&!['image','media','font'].includes(r.request().resourceType())?r.continue():r.abort());
 await p.goto(base+'#items',{waitUntil:'commit'});const q=p.getByRole('combobox',{name:'Search item catalogue'});await q.fill('unique helmets');
 for(const [id,data] of Object.entries(source)){
  if(data.proof_pack!=='helmet8')continue;
  await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
  const pane=p.getByRole('region',{name:data.name+' item details',exact:true}),current=pane.locator('[data-current-armour-next]');
  await current.waitFor();assert.ok(await pane.locator('a[href="'+data.source+'"]').count(),id+' current tooltip href');
  const selectedSection=pane.locator('[data-helmet-roll-corroboration]');assert.equal(await selectedSection.count(),selected[id]?1:0,id);
  const shown=await current.locator('li').evaluateAll(ns=>ns.map(n=>n.firstChild.textContent));
  assert.equal(shown.length,data.implicits.length+data.explicit_modifiers.length,id);
  if(selected[id]){
   assert.equal(await selectedSection.locator('li').count(),0,id);
   const source=selectedSection.getByRole('link');
   assert.equal(await source.getAttribute('href'),'https://poe2db.tw/us/'+selected[id][0]);
   await source.focus();assert.ok(await source.evaluate(a=>a===document.activeElement),id);
   assert.match(await selectedSection.innerText(),/^Matching 1\.0 rolls/);
  }
  if(id==='unique:alpha-s-howl:regular'){
   const official=pane.locator('[data-item-official-changes]');
   assert.match(await official.innerText(),/old Alpha’s Howl has \+100 Spirit, keep it as-is.*Divine Orb changes it to \+60 Spirit; it won’t add Werewolf Pack or apply the other rework changes/);
   assert.ok(await official.locator('a[href^="https://pathofexile2.com/community/post/683"]').count(),id+' official rework source');
  }
  if(id.includes('alpha-s-howl')||id.includes('black-insignia'))assert.equal(await pane.locator('a[href^="https://exiledb.com/uniques/"],a[href^="https://pathofmuffins.com/uniques/"]').count(),2,id);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id);
 }
 await p.goto(base+'#item='+encodeURIComponent('unique:breath-of-the-mountains:regular'),{waitUntil:'commit'});
 const other=p.getByRole('region',{name:'Breath of the Mountains item details',exact:true});
 await assertNamedCharmProfile(other,'unique:breath-of-the-mountains:regular');
 assert.equal(await other.locator('[data-helmet-roll-corroboration]').count(),0);
 console.log('PASS',engine,width,'eight helmet exact tooltip/source/patch controls, six corroborations, unrelated Charm unchanged');
 await p.close();
 }}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
