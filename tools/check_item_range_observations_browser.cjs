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
    urls.push(url.slice(base.length));return r.continue();
   });
   await p.goto(base,{waitUntil:'networkidle'});
   assert.ok(!urls.some(s=>s.includes('item-catalogue')||s.includes('item-range-observations')));
   const card=async(id,name)=>{
    await p.goto(base+'#item='+encodeURIComponent(id));
    const panel=p.getByRole('region',{name:name+' item details',exact:true});
    await panel.locator('.entry-detail-inner [aria-live=polite] dl').first().waitFor();
    return panel;
   };
   const spear=await card('base:bladed-spear:regular','Bladed Spear');
   const hist=spear.locator('details[data-item-historical-ranges]');
   const current=spear.locator('[data-item-base-observation]');
   await current.getByText('33–62',{exact:true}).waitFor();
   assert.equal(await hist.getAttribute('open'),null);
   assert.equal(await hist.getByText('30–56',{exact:true}).isVisible(),false);
   await hist.locator('summary').press('Enter');
   await hist.getByText('Historical name: Sword Spear',{exact:true}).waitFor();
   await hist.getByText('30–56',{exact:true}).waitFor();
   assert.equal(await hist.getByText('Required level',{exact:true}).count(),0);
   await spear.getByText(/15–20% of Blood Loss/).waitFor();
   const belt=await card('base:loaded-belt:regular','Loaded Belt');
   const impl=belt.locator('[data-item-current-implicits]');
   await impl.getByRole('heading',{name:'Built-in modifiers from the 1.0.0.2 game files'}).waitFor();
   await impl.getByText(/100–150% increased number of bolts/).waitFor();
   assert.equal(await impl.getByText(/Random Affixes/i).count(),0);
   const rune=await card('socketable:rune-of-liberation:regular','Rune of Liberation');
   const rh=rune.locator('details[data-item-historical-ranges]');
   await rune.getByText(/\+1 Charm Slot when socketed/).waitFor();
   assert.equal(await rh.getAttribute('open'),null);
   await rh.locator('summary').press('Enter');
   await rh.getByText('Historical name: Rune of Acrobatics',{exact:true}).waitFor();
   await rh.getByText(/Bonded: Charms gain 0\.25 charges per Second/).waitFor();
   await rh.getByText(/Flasks gain 0\.2 charges per Second/).waitFor();
   const wing=await card('base:winged-spear:runeforged','Runeforged Winged Spear');
   const wn=wing.locator('[data-item-base-observation]');
   await wn.getByText('Base lightning damage',{exact:true}).waitFor();
   assert.equal(await wn.getByText('Base lightning damage',{exact:true}).locator('+ dd').textContent(),'0–133');
   assert.equal(await wn.getByText('Base physical damage',{exact:true}).count(),0);
   const wh=wing.locator('details[data-item-historical-ranges]');
   await wh.locator('summary').press('Enter');
   await wh.getByText('0–125',{exact:true}).waitFor();
   const wiz=await card('base:morning-star:runeforged','Runeforged Morning Star');
   await wiz.locator('[data-item-base-observation]').getByText('98–147',{exact:true}).waitFor();
   const stout=await card('base:stout-crossbow:regular','Stout Crossbow');
   await stout.getByText(/^No longer obtainable/).waitFor();
   assert.equal(await stout.locator('[data-item-base-observation],[data-item-current-implicits]').count(),0);
   const sh=stout.locator('details[data-item-historical-ranges]');
   assert.equal(await sh.getAttribute('open'),null);
   await sh.locator('summary').press('Enter');
   await sh.getByText('30–119',{exact:true}).waitFor();
   await sh.getByText('1.55',{exact:true}).waitFor();
   assert.equal(await stout.getByText('1.45',{exact:true}).count(),0);
   const march=await card('base:marching-mace:runeforged','Runeforged Marching Mace');
   await march.locator('[data-item-base-observation]').getByText('49–101',{exact:true}).waitFor();
   const regular=await card('base:marching-mace:regular','Marching Mace');
   assert.equal(await regular.locator('[data-item-base-observation],[data-item-current-implicits]').count(),0);
   const vizoma=await card('socketable:soul-core-of-vizoma:regular','Soul Core of Vizoma');
   assert.equal(await vizoma.locator('[data-item-historical-ranges],[data-item-current-implicits]').count(),0);
   assert.ok(urls.some(s=>/^data\/item-catalogue\/base--bladed-spear--regular\.[a-f0-9]{64}\.json$/.test(s)));
   assert.ok(!urls.some(s=>s.includes('item-range-observations')||s==='data/item-catalogue/index.json'));
   await p.close();
   console.log('PASS item range observations '+width+' (exact edition, separate current/old, held blank, immutable demand only)');
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
