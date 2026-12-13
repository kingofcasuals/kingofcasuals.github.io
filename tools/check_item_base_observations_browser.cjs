const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});
 try{
 for(const width of [390,1920]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  const urls=[];
  await p.route('**/*',r=>{
   const url=r.request().url();
   if(!url.startsWith(base))return r.abort();
   urls.push(url.slice(base.length));
   return r.continue();
  });
  await p.goto(base,{waitUntil:'networkidle'});
  assert.ok(!urls.some(s=>s.includes('item-catalogue')||s.includes('item-base-observations')),'Home loaded catalogue data');
  const read=async(id,name)=>{
   await p.goto(base+'#item='+encodeURIComponent(id));
   const panel=p.getByRole('region',{name:name+' item details',exact:true});
   if(id==='base:wyrm-quarterstaff:regular'){
    // The former name shows a link and a collapsed archive, not a current stat table.
    await panel.getByRole('link',{name:'Aeonic Quarterstaff item details',exact:true}).waitFor();
   }else await panel.locator('.entry-detail-inner [aria-live=polite] dl').first().waitFor();
   return panel;
  };
  const obs=panel=>panel.locator('[data-item-base-observation]');
  const fact=async(o,label,value)=>{
   await o.getByText(label,{exact:true}).waitFor();
   assert.equal(await o.getByText(label,{exact:true}).locator('+ dd').textContent(),value);
  };
  const spear=await read('base:bladed-spear:regular','Bladed Spear');
  await obs(spear).getByRole('heading',{name:'Base stats from the 1.0.0.2 game files'}).waitFor();
  await fact(obs(spear),'Base physical damage','33–62');
  await fact(obs(spear),'Base critical hit chance','5%');
  await fact(obs(spear),'Strength requirement','30');
  await fact(obs(spear),'Dexterity requirement','75');
  assert.equal(await obs(spear).getByText(/Blood Loss|Roll ranges|1.5/).count(),0);
  assert.equal(await spear.locator('dt:visible').filter({hasText:/^Strength requirement$/}).count(),1);
  await spear.getByText(/15–20% of Blood Loss/).waitFor();
  const armor=await read('base:conqueror-plate:regular','Conqueror Plate');
  await fact(obs(armor),'Armour','496');
  await fact(obs(armor),'Strength requirement','121');
  assert.equal(await armor.getByText('Required level',{exact:true}).locator('+ dd').textContent(),'67 Read official source ↗');
  const dream=await read('base:dreaming-quarterstaff:regular','Dreaming Quarterstaff');
  await fact(obs(dream),'Base critical hit chance','0%');
  const wing=await read('base:winged-spear:runeforged','Runeforged Winged Spear');
  assert.equal(await obs(wing).getByText('Base physical damage',{exact:true}).count(),0);
  await fact(obs(wing),'Dexterity requirement','56');
  const forged=await read('base:dyad-crossbow:runemastered','Runemastered Dyad Crossbow');
  await fact(obs(forged),'Base physical damage','35–142');
  const gemini=await read('base:gemini-crossbow:regular','Gemini Crossbow');
  assert.equal(await obs(gemini).getByText('Reload time',{exact:true}).count(),0);
  await gemini.getByText(/^1\.1 s/).waitFor();
  for(const [id,name] of [['base:ornate-buckler:regular','Ornate Buckler'],['base:montante:regular','Montante'],
   ['base:wyrm-quarterstaff:regular','Wyrm Quarterstaff'],['base:bleak-crossbow:regular','Bleak Crossbow'],['base:stout-crossbow:regular','Stout Crossbow']]){
   assert.equal(await obs(await read(id,name)).count(),0);
  }
  assert.ok(urls.some(s=>/^data\/item-catalogue\/base--bladed-spear--regular\.[a-f0-9]{64}\.json$/.test(s)));
  assert.ok(!urls.some(s=>s==='data/item-catalogue/index.json'||s.includes('item-base-observations')),
   'Client fetched mutable index or the aggregate authoring payload');
  await p.close();
  console.log('PASS item base observations '+width+' (lazy, immutable, exact values, zero crit, held and conflicts)');
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
