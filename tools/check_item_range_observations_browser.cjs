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
   for(const [slug,name,mode,implicit,copy] of [
    ['refined-trap','Refined Trap','trap-limit','+1 to Trap limit.','You can have one more Trap active at a time. This does not add a stored use to your trap-throwing skills.'],
    ['masterwork-trap','Masterwork Trap','trap-limit','+1 to Trap limit.','You can have one more Trap active at a time. This does not add a stored use to your trap-throwing skills.'],
    ['cumbrous-crossbow','Cumbrous Crossbow','ballista-limit','+1 to Ballista Totem limit.','You can have one more Ballista Totem active at a time. This does not add ammunition or an extra shot.']
   ]){
    const panel=await card('base:'+slug+':regular',name);
    const section=panel.locator('[data-item-current-implicits]');
    const marker=section.locator('[data-exact-weapon-implicit="'+mode+'"]');
    await marker.waitFor();assert.equal(await marker.count(),1);
    assert.equal(await marker.innerText(),copy);
    assert.equal(await section.getByText(implicit,{exact:true}).count(),1);
    assert.equal(await panel.locator('[data-exact-trap-implicit="cooldown-use"]').count(),0);
   }
   for(const [slug,name,mode] of [
    ['clockwork-trap','Clockwork Trap','cooldown-use'],['mechanised-trap','Mechanised Trap','cooldown-use'],
    ['lead-trap','Lead Trap','rearm'],['dedalian-crossbow','Dedalian Crossbow',null]
   ]){
    const panel=await card('base:'+slug+':regular',name);
    if(mode)await panel.locator('[data-exact-trap-implicit="'+mode+'"]').waitFor();
    assert.equal(await panel.locator('[data-exact-weapon-implicit="trap-limit"],[data-exact-weapon-implicit="ballista-limit"]').count(),0,name);
   }
   // Published 1.0.1 mechanics appear separately from the exact earlier built-ins.
   for(const [slug,name,pattern,builtin] of [
    ['lead-trap','Lead Trap',/detonate immediately when triggered/,['Traps have 100% Surpassing chance to Rearm.','Trap Rearm time is 4 seconds.']],
    ['heavy-trap','Heavy Trap',/detonate immediately when triggered/,['Traps have 100% Surpassing chance to Rearm.','Trap Rearm time is 4 seconds.']],
    ['refined-trap','Refined Trap',/Default active trap limit rises from 5 to 7/ ,['+1 to Trap limit.']],
    ['masterwork-trap','Masterwork Trap',/Default active trap limit rises from 5 to 7/,['+1 to Trap limit.']]
   ]){
    const panel=await card('base:'+slug+':regular',name),note=panel.locator('[data-item-patch101]');
    await note.getByRole('heading',{name:'1.0.1 patch notes'}).waitFor();
    assert.match(await note.innerText(),pattern);
    assert.deepEqual(await panel.locator('[data-item-current-implicits]').getByRole('listitem').allTextContents(),builtin);
    const more=note.locator('details');assert.equal(await more.getAttribute('open'),null);
    await more.locator('summary').press('Enter');
    const proof=more.getByRole('link',{name:/GGG’s note for/});
    assert.match(await proof.getAttribute('href'),/^https:\/\/pathofexile2\.com\/community\/post\/24252#:~:text=/);
    if(slug==='lead-trap'||slug==='heavy-trap')assert.match(await note.innerText(),/Izaro’s Prototype rearm is excluded/);
    else assert.match(await note.innerText(),/This base adds one active trap, not an extra stored use\. Other limit modifiers still apply\./);
   }
   for(const [slug,name] of [['clockwork-trap','Clockwork Trap'],['mechanised-trap','Mechanised Trap'],['cumbrous-crossbow','Cumbrous Crossbow']]){
    assert.equal(await (await card('base:'+slug+':regular',name)).locator('[data-item-patch101]').count(),0,name);
   }
   for(const [id,name,mode,copy] of [
    ['dyad-crossbow','Dyad Crossbow','rain',/doesn’t add a projectile to ordinary bolt shots/],
    ['gemini-crossbow','Gemini Crossbow','rain',/doesn’t add a projectile to ordinary bolt shots/],
    ['varnished-crossbow','Varnished Crossbow','bolt',/one more bolt before reloading/],
    ['engraved-crossbow','Engraved Crossbow','bolt',/one more bolt before reloading/],
    ['bombard-crossbow','Bombard Crossbow','grenade',/doesn’t give the skill an extra use/],
    ['siege-crossbow','Siege Crossbow','grenade',/doesn’t give the skill an extra use/],
    ['esoteric-crossbow','Esoteric Crossbow','merging',/doesn’t guarantee double damage/],
    ['extravagant-crossbow','Extravagant Crossbow','merging',/doesn’t guarantee double damage/]
   ]){
    const panel=await card('base:'+id+':regular',name);
    const marker=panel.locator('[data-exact-official-crossbow="'+mode+'"],[data-exact-weapon-implicit="'+mode+'"]');
    await marker.waitFor();assert.equal(await marker.count(),1,id);assert.match(await marker.innerText(),copy,id);
    if(id==='gemini-crossbow')assert.match(await panel.innerText(),/Existing copies do not gain this new implicit/);
   }
   for(const [id,name] of [['base:gemini-bow:regular','Gemini Bow'],['base:dyad-crossbow:runemastered','Runemastered Dyad Crossbow'],['base:bombard-crossbow:runeforged','Runeforged Bombard Crossbow']]){
    const panel=await card(id,name);
    assert.equal(await panel.locator('[data-exact-official-crossbow],[data-exact-weapon-implicit="grenade"],[data-exact-weapon-implicit="merging"]').count(),0,id);
   }
   const mantle=await card('base:death-mantle:regular','Death Mantle');
   const cap=mantle.locator('[data-death-mantle-resistance-cap]');
   await cap.waitFor();assert.match(await cap.innerText(),/Fire, Cold and Lightning resistance caps.*doesn’t give you extra resistance/);
   assert.match(await mantle.locator('[data-item-native-base-implicits]').innerText(),/\+1% to all Maximum Elemental Resistances/);
   const mail=await card('base:death-mail:regular','Death Mail');
   assert.equal(await mail.locator('[data-death-mantle-resistance-cap]').count(),0);
   const thane=await card('base:thane-mail:regular','Thane Mail');
   const crit=thane.locator('[data-thane-mail-critical-bonus]');
   await crit.waitFor();assert.match(await crit.innerText(),/less extra damage.*doesn’t reduce normal hits or the chance of a critical hit/);
   assert.equal(await thane.locator('[data-death-mantle-resistance-cap]').count(),0);
   assert.equal(await (await card('base:warlord-cuirass:regular','Warlord Cuirass')).locator('[data-thane-mail-critical-bonus],[data-death-mantle-resistance-cap]').count(),0);
   for(const [id,name] of [['base:charred-shortsword:regular','Charred Shortsword'],['base:molten-shortsword:regular','Molten Shortsword']]){
    const panel=await card(id,name), current=panel.getByText('30% of this weapon’s base damage is Fire',{exact:false});
    await current.first().waitFor();assert.equal(await panel.getByText('30% of this weapon’s base Physical damage is converted to Fire',{exact:false}).count(),0,id);
   }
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
   const gggAmendment='https://pathofexile2.com/community/post/683#:~:text=';
   const existingCopy=spear.getByText('Your existing copy',{exact:true}).locator('+ dd');
   const attackRate=spear.getByRole('region',{name:'Other verified properties'}).getByText('Attacks per second',{exact:true}).locator('+ dd');
   await existingCopy.getByText('Existing copies do not gain this new implicit.',{exact:false}).waitFor();
   assert.match(await attackRate.innerText(),/^1\.5\s/);
   assert.equal(await existingCopy.getByRole('link',{name:'Read official source ↗',exact:true}).getAttribute('href'),gggAmendment+'The%20Implicit%20Modifier%20on%20Bladed%20Spear%20%28Previously%20Sword%20Spear%29');
   assert.equal(await attackRate.getByRole('link',{name:'Read official source ↗',exact:true}).getAttribute('href'),gggAmendment+'Bladed%20Spear%20now%20has%201.5%20Attacks%20per%20second');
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
