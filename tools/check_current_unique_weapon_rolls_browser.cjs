const moved=require('./named_weapon_dedup_expectations.cjs');
const assert=require('node:assert/strict');
const browser=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {items}=require('../docs/poe2/data/item-catalogue-1.0.0.json');
const properties=require('../docs/poe2/data/item-properties-1.0.json');
const uniqueArt=require('../docs/poe2/data/item-catalogue-unique-art.json');
const seskeId='unique:seske-s-spoon:regular',viperId='unique:viper-s-pledge:regular';
const seskeImage='https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Daggers/Uniques/Headscrambler.webp';
const seskeSource='https://poe2db.tw/us/Seskes_Spoon';
assert.deepEqual(uniqueArt[seskeId],{height:316,width:108,image:seskeImage,source:seskeSource,version:'1.0.0',historical_source:null,pixels_sha256:'6524d994917ee9c320c0199edfc74475ad48e9929d624299390b16951308a190'});
const viperImage='https://cdn.poe2db.tw/image/Art/2DItems/Weapons/OneHandWeapons/Daggers/Uniques/TheRiver.webp';
const viperSource='https://poe2db.tw/us/Vipers_Pledge';
assert.deepEqual(uniqueArt[viperId],{height:316,width:108,image:viperImage,source:viperSource,version:'1.0.1',historical_source:null,pixels_sha256:'5d08cc4333457190c76efc74cdd840a450f716c369f1db0495c3a573085d4877'});

const rows=Object.entries(properties).map(([id,lines])=>[id,lines.filter(([role])=>role!=='How to get it')]).filter(([id,lines])=>id.startsWith('unique:')&&lines.length&&
 lines.every(([role])=>role==='Roll'||role==='Implicit roll')).map(([id,lines])=>({
 id,name:items[id].name,sourceUrl:lines[0][2],lines:lines.map(([role,val])=>[role==='Implicit roll'?'implicit':'roll',val])
}));
assert.equal(rows.length,30);
assert.equal(rows.reduce((n,r)=>n+r.lines.length,0),82);
const byId=id=>rows.find(r=>r.id===id)?.lines;
assert.deepEqual(byId('unique:seske-s-spoon:regular'),[['roll','Adds (6–9) to (11–16) Physical Damage']]);
assert.equal(byId('unique:viper-s-pledge:regular')[0][0],'implicit');
assert.match(byId('unique:viper-s-pledge:regular')[0][1],/Corrupted Blood.*21–37/);
assert.ok(byId('unique:nebuloch:regular').every(([,v])=>!v.includes('40–75')));
assert.deepEqual(byId('unique:murkshaft:regular'),[["implicit","(15–25)% increased Magnitude of Poison you inflict"],["roll","Adds (6–10) to (13–17) Physical Damage to Attacks"],["roll","Gain (10–15) Mana per enemy killed"],["roll","(10–20)% increased Poison Duration"],["roll","(20–30)% chance to Poison on Hit with Attacks"]]);
assert.deepEqual(byId('unique:double-vision:regular'),[["roll","Adds (14–21) to (25–37) Physical Damage"],["roll","(15–25)% increased Reload speed"],["roll","When you reload, alternately gain (2–6) Cold Surges or (2–6) Fire Surges"]]);
assert.deepEqual(byId('unique:the-burden-of-shadows:regular'),[['roll','(20–30)% increased Cast Speed']]);
(async()=>{
 const b=await pw[browser].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
 const host=new URL('/',process.argv[2]).href;
 const index=await (await fetch(new URL('data/item-catalogue/index.json',host))).json();
 const catalogue=new Map(index.items.map(row=>[row.id,row]));
 assert.deepEqual(catalogue.get(seskeId).thumbnail,{image:seskeImage,width:108,height:316,badge:''});
 assert.deepEqual(catalogue.get(viperId).thumbnail,{image:viperImage,width:108,height:316,badge:''});
 assert.equal(catalogue.get('unique:viper-s-pledge:runeforged').thumbnail,undefined,'no standard-art transfer to upgraded item');
 for (const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:820},reducedMotion:'reduce'});
  let seskeRequests=0,viperRequests=0;
  await p.route('**/*',r=>{
   const req=r.request();
   if(req.url().startsWith(host))return r.continue();
   if([seskeImage,viperImage].includes(req.url())&&req.resourceType()==='image'){
    assert.equal(req.headers().referer,undefined);
    if(req.url()===seskeImage)seskeRequests++;else viperRequests++;
    return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="108" height="316"><rect width="108" height="316" fill="#dcae61"/></svg>'});
   }
   return r.abort();
  });
  for(const row of width===390?rows:rows.filter(r=>['unique:seske-s-spoon:regular','unique:viper-s-pledge:regular','unique:nebuloch:regular','unique:liminal-coil:regular','unique:redemption:regular','unique:the-sentry:regular','unique:murkshaft:regular','unique:double-vision:regular','unique:the-burden-of-shadows:regular'].includes(r.id))){
   if(browser==='webkit'&&width===1920)await p.goto('about:blank');
   await p.goto(host+'#item='+encodeURIComponent(row.id));
   const reg=p.getByRole('region',{name:row.name+' item details',exact:true});
   const block=reg.locator('[data-reviewed-properties][data-weapon-roll-source]');
   if(row.id==='unique:murkshaft:regular'){
    const current=reg.locator('[data-current-weapon-tooltip]');
    await current.waitFor({timeout:10000});
    assert.equal(await block.count(),0);
    assert.deepEqual(await current.locator('ul[data-item-weapon-implicit] li').allTextContents(),row.lines.filter(x=>x[0]==='implicit').map(x=>x[1]));
    assert.deepEqual(await current.locator('ul[data-item-weapon-native] li').allTextContents(),[
     ...row.lines.filter(x=>x[0]==='roll').map(x=>x[1]),'Blind Targets when you Poison them'
    ]);
    assert.equal(await current.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/murkshaft/');
    const link=current.locator('a[href="'+row.sourceUrl+'"]');
    assert.equal(await link.count(),1);
    const skill=reg.locator('[data-current-item-reference]');
    const toad=skill.getByRole('link',{name:'Bursting Fen Toad ↗',exact:true});
    assert.equal(await toad.count(),1);
    assert.equal(await toad.getAttribute('href'),'https://vaal.tools/skills/bursting_fen_toad/');
    assert.match(await skill.textContent(),/Triggered effect/);
    assert.doesNotMatch(await skill.textContent(),/Level|Unconditional/);
    assert.equal(await current.locator('[data-item-weapon-granted]').count(),0);
    assert.match(await skill.textContent(),/25% chance to trigger when you kill an enemy/);
    assert.equal(await reg.locator('[data-item-acquisition]').count(),0);
    await link.focus();
    assert.ok(await link.evaluate(a=>document.activeElement===a));
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    continue;
   }
   await block.waitFor({timeout:10000});
   const sourceScope=await block.getAttribute('data-weapon-legacy-corroboration')!==null?
    block.locator(':scope > p').filter({hasText:/^Matching 1\.0 rolls/}):block.getByRole('heading',{name:'Selected 1.0 rolls · PoE2DB ↗',exact:true});
   const links=sourceScope.getByRole('link');
   assert.equal(await links.count(),1,row.name);
   assert.equal(await links.getAttribute('href'),row.sourceUrl,row.name);
   if(await block.getAttribute('data-weapon-legacy-corroboration')!==null){
    assert.doesNotMatch(await sourceScope.innerText(),/Matching 1\.0 rolls · Selected 1\.0 rolls/);
    if(['unique:winter-s-bite:regular','unique:belmund-s-bane:regular'].includes(row.id)){
     assert.equal(await sourceScope.innerText(),'Matching 1.0 rolls · PoE2DB ↗',row.name);
     assert.equal(await links.innerText(),'PoE2DB ↗',row.name);
    }
   }
   const owner=moved.expected[moved.key(row.id)];
   const hasNative=owner&&await moved.native(reg).count();
   if(hasNative){
    await moved.corroborated(reg,block,row.id,row.lines.map(([,v])=>v),row.sourceUrl);
    const held=owner.legacy.lines.filter(([,token])=>token==='-').map(([v])=>v);
    assert.deepEqual(await block.locator('ul > li').allTextContents(),held,row.name+' unmatched or conflicting lines stay');
   }else{
    await block.getByRole('heading',{name:'Selected 1.0 rolls · PoE2DB ↗',exact:true}).waitFor();
    assert.deepEqual(await block.locator('[data-item-reviewed-implicits] li').allTextContents(),row.lines.filter(([k])=>k==='implicit').map(([,v])=>v),row.name+' implicits');
    assert.deepEqual(await block.locator('ul:not([data-item-reviewed-implicits]) > li').allTextContents(),row.lines.filter(([k])=>k==='roll').map(([,v])=>v),row.name+' explicit rolls');
   }
   const daggerVaal={
    'unique:seske-s-spoon:regular':'https://vaal.tools/uniques/seske_s_spoon/',
    'unique:viper-s-pledge:regular':'https://vaal.tools/uniques/viper_s_pledge/',
   }[row.id];
   if(daggerVaal){
    const current=moved.native(reg), itemRef=reg.locator('[data-current-item-reference]');
    const art=reg.locator('[data-item-icon-links]');
    const viper=row.id===viperId;
    const thumb=p.locator('[data-item-card-art='+JSON.stringify(row.id)+']');
    assert.equal(row.sourceUrl,viper?viperSource:seskeSource,row.id);
    assert.equal(await art.count(),0,row.id);
    const figure=reg.locator('.item-catalogue-art figure.entry-art');
    await figure.waitFor();
    assert.equal(await figure.locator('img').getAttribute('src'),viper?viperImage:seskeImage,row.id);
    assert.equal(await figure.locator('img').getAttribute('referrerpolicy'),'no-referrer',row.id);
    await figure.locator('img').evaluate(img=>img.decode());
    assert.equal(await figure.locator('img').evaluate(img=>img.naturalWidth+'x'+img.naturalHeight),'108x316',row.id);
    assert.equal(await figure.getByRole('link',{name:'PoE2DB',exact:true}).getAttribute('href'),row.sourceUrl,row.id);
    assert.match(await figure.locator('figcaption').innerText(),viper?/Artwork matched to 1[.]0[.]1 item · PoE2DB · © Grinding Gear Games/:/Artwork · PoE2DB · © Grinding Gear Games/);
    assert.ok((viper?viperRequests:seskeRequests)>=1,row.id);
    await thumb.waitFor({state:'attached'});
    const rank=itemRef.locator('[data-viper-blood-sacrifice-range]');
    assert.equal(await rank.count(),viper?1:0,row.id);
    if(viper){
     assert.deepEqual(await rank.locator('a').evaluateAll(links=>links.map(a=>[a.textContent,a.href])),[
      ['1.0.0c grant source ↗',daggerVaal],['Level 10 tooltip ↗',row.sourceUrl]
     ],row.id);
     assert.match(await rank.locator('xpath=parent::dd/preceding-sibling::dt[1]').textContent(),/^Blood Sacrifice ↗$/,row.id);
    }
    assert.equal(await reg.locator('a[href="'+row.sourceUrl+'"]').count(),viper?3:2,row.id+' exact roll/art source roles and Viper tooltip example only');
    assert.equal(await current.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),daggerVaal,row.id);
    assert.equal(await itemRef.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),daggerVaal,row.id);
    assert.equal(await reg.locator('.item-catalogue-art img').count(),1,row.id);
    assert.equal(await reg.locator('.item-catalogue-art iframe').count(),0,row.id);
   }
   if(row.id==='unique:murkshaft:regular'||row.id==='unique:double-vision:regular'){
    assert.equal(await reg.getByRole('link',{name:'Gemini Surge ↗',exact:true}).count(),1);
    assert.equal(await reg.getByText('Gemini Surge (triggers on Reload)',{exact:true}).count(),0);
    assert.equal(await reg.getByText('On reload, alternate between gaining 2–6 Cold Surges and 2–6 Fire Surges',{exact:true}).count(),1);
    assert.equal(await reg.locator('[data-item-acquisition]').count(),0,row.name);
   }
   await links.focus();
   assert.ok(await links.evaluate(a=>document.activeElement===a),row.name);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),row.name);
  }
  const bow=async (name,id)=>{
   await p.goto('about:blank');
   await p.goto(host+'#item='+encodeURIComponent(id));
   const card=p.getByRole('region',{name:name+' item details',exact:true});
   await card.getByRole('heading').nth(1).waitFor({timeout:12000});
   return card;
  };
  const named=await bow('Voltaxic Rift','unique:voltaxic-rift:regular');
  const native=named.locator('[data-current-weapon-tooltip]');
  const builtIn=native.locator('[data-voltaxic-base-implicit="1.0.0c"]');
  await builtIn.waitFor();
  assert.equal(await builtIn.count(),1);
  assert.match(await builtIn.innerText(),/^Fanatic Bow built-in: Adds 28–64 Chaos Damage\. This is separate from the Lightning Damage the bow converts to Chaos\./);
  assert.deepEqual(await builtIn.getByRole('link').evaluateAll(xs=>xs.map(x=>x.href)),[
    'https://vaal.tools/uniques/voltaxic_rift/','https://vaal.tools/items/bow_fanatic_bow/'
  ]);
  assert.match(await native.innerText(),/Adds 1 to 300–500 Lightning Damage/);
  assert.match(await native.innerText(),/100% of Lightning Damage Converted to Chaos Damage/);
  const fullNamed = await named.innerText();
  assert.equal((fullNamed.match(/Adds 28–64 Chaos Damage/g)||[]).length,1);
  assert.doesNotMatch(await native.innerText(),/Adds 43[–-]71 Chaos Damage/);
  assert.match(await native.innerText(),/Chaos Damage from Hits also Contributes to Shock Chance/);
  const ordinary=await bow('Fanatic Bow','base:fanatic-bow:regular');
  assert.equal(await ordinary.locator('[data-voltaxic-base-implicit]').count(),0);
  const ordinaryImplicit=ordinary.getByText('Adds 28–64 Chaos Damage.',{exact:false});
  await ordinaryImplicit.first().waitFor();
  assert.equal(await ordinaryImplicit.count(),1);
  assert.doesNotMatch(await ordinary.innerText(),/Contributes to Shock Chance/);
  // Eight exact named 1.0.1 Runeforged recipes; regular stats and separate forged identities must remain untouched.
  const upgradeCases=[
   [
    "unique:redbeak:regular",
    "Redbeak",
    "Base damage: 6–9 → 74–110. Base critical chance: 5% → 5%. Before quality and Unique item modifiers.",
    [
     [
      340,
      "Verisium",
      "https://vaal.tools/items/stackable_currency_verisium/"
     ],
     [
      1,
      "Medved's Crest of the Circle",
      "https://vaal.tools/items/stackable_currency_medved_s_crest_of_the_circle/"
     ]
    ],
    "https://vaal.tools/uniques/redbeak/"
   ],
   [
    "unique:blue-tongue:regular",
    "Blue Tongue",
    "Base damage: 6–9 → 47–71. Base critical chance: 5% → 8%. Before quality and Unique item modifiers.",
    [
     [
      310,
      "Verisium",
      "https://vaal.tools/items/stackable_currency_verisium/"
     ],
     [
      1,
      "Medved's Crest of the Circle",
      "https://vaal.tools/items/stackable_currency_medved_s_crest_of_the_circle/"
     ]
    ],
    "https://vaal.tools/uniques/bluetongue/"
   ],
   [
    "unique:greentusk:regular",
    "Greentusk",
    "Base damage: 10–17 → 57–95. Base critical chance: 5% → 5%. Before quality and Unique item modifiers.",
    [
     [
      1720,
      "Verisium",
      "https://vaal.tools/items/stackable_currency_verisium/"
     ],
     [
      1,
      "Uhtred's Crest of the Chalice",
      "https://vaal.tools/items/stackable_currency_uhtred_s_crest_of_the_chalice/"
     ]
    ],
    "https://vaal.tools/uniques/greentusk/"
   ],
   [
    "unique:edge-of-confluence:regular",
    "Edge of Confluence",
    "Base damage: 30–55 → 46–85. Base critical chance: 5% → 10%. Before quality and Unique item modifiers.",
    [
     [
      2500,
      "Verisium",
      "https://vaal.tools/items/stackable_currency_verisium/"
     ],
     [
      1,
      "Uhtred's Crest of the Chalice",
      "https://vaal.tools/items/stackable_currency_uhtred_s_crest_of_the_chalice/"
     ]
    ],
    "https://vaal.tools/uniques/edge_of_confluence/"
   ],
   [
    "unique:seske-s-spoon:regular",
    "Seske's Spoon",
    "Base damage: 6–13 → 27–55. Base critical chance: 17% → 17%. Before quality and Unique item modifiers.",
    [
     [
      450,
      "Verisium",
      "https://vaal.tools/items/stackable_currency_verisium/"
     ],
     [
      1,
      "Vorana's Crest of the Scythe",
      "https://vaal.tools/items/stackable_currency_vorana_s_crest_of_the_scythe/"
     ]
    ],
    "https://vaal.tools/uniques/seske_s_spoon/"
   ],
   [
    "unique:viper-s-pledge:regular",
    "Viper's Pledge",
    "Base damage: 13–34 → 20–53. Base critical chance: 15% → 16%. Before quality and Unique item modifiers.",
    [
     [
      820,
      "Verisium",
      "https://vaal.tools/items/stackable_currency_verisium/"
     ],
     [
      1,
      "Vorana's Crest of the Scythe",
      "https://vaal.tools/items/stackable_currency_vorana_s_crest_of_the_scythe/"
     ]
    ],
    "https://vaal.tools/uniques/viper_s_pledge/"
   ],
   [
    "unique:winter-s-bite:regular",
    "Winter's Bite",
    "Base damage: 4–7 → 30–56. Base critical chance: 15% → 15%. Before quality and Unique item modifiers.",
    [
     [
      3000,
      "Verisium",
      "https://vaal.tools/items/stackable_currency_verisium/"
     ],
     [
      1,
      "Olroth's Crest of the Sun",
      "https://vaal.tools/items/stackable_currency_olroth_s_crest_of_the_sun/"
     ]
    ],
    "https://vaal.tools/uniques/winter_s_bite/"
   ],
   [
    "unique:ancestral-commander:regular",
    "Ancestral Commander",
    "Base damage: 17–78 → 27–129. Base critical chance: 8.5% → 12%. Before quality and Unique item modifiers.",
    [
     [
      15,
      "Exceptional Verisium",
      "https://vaal.tools/items/stackable_currency_exceptional_verisium/"
     ],
     [
      1,
      "Uhtred's Crest of the Chalice",
      "https://vaal.tools/items/stackable_currency_uhtred_s_crest_of_the_chalice/"
     ]
    ],
    "https://vaal.tools/uniques/ancestral_arbalest/"
   ]
  ];
  const sampled=new Set(['unique:redbeak:regular','unique:blue-tongue:regular','unique:winter-s-bite:regular','unique:ancestral-commander:regular']);
  for(const [id,name,baseCopy,ingredients,source] of width===390?upgradeCases:upgradeCases.filter(([id])=>sampled.has(id))){
   const card=await bow(name,id),proof=card.locator('[data-item-runeforged-weapon101]');
   await proof.waitFor();
   assert.equal(await card.locator('[data-item-patch101] [data-item-runeforged-weapon101]').count(),1,id);
   assert.equal(await proof.getByRole('heading',{name:'Runeforged upgrade · 1.0.1 game-file data',exact:true}).count(),1,id);
   assert.equal(await proof.getByText(baseCopy,{exact:true}).count(),1,id);
   const recipe=proof.locator('[data-item-runeforged-recipe101]');
   assert.equal(await recipe.innerText(),'Recipe: '+ingredients.map(([qty,n])=>qty+' '+n).join(' + ')+'. Check the in-game Anvil before spending.',id);
   assert.deepEqual(await recipe.getByRole('link').evaluateAll(xs=>xs.map(a=>[a.textContent,a.href,a.target,a.rel])),ingredients.map(([,n,h])=>[n,h,'_blank','noopener noreferrer']),id);
   const link=proof.getByRole('link',{name:'Vaal Tools · 1.0.1 weapon base and recipe data ↗',exact:true});
   assert.equal(await link.getAttribute('href'),source,id);
   assert.equal(await link.getAttribute('target'),'_blank',id);
   assert.equal(await link.getAttribute('rel'),'noopener noreferrer',id);
   assert.doesNotMatch(await proof.innerText(),/Requires level|Drops from|DPS|finished damage/);
   if(id==='unique:winter-s-bite:regular'){
    const official=card.locator('[data-item-patch101] details');
    await official.locator('summary').press('Enter');
    assert.match(await official.innerText(),/guarantee Freeze on the same enemy only once/);
   }
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id);
  }
  for(const [id,name] of [['base:shortsword:regular','Shortsword'],['base:long-quarterstaff:runeforged','Runeforged Long Quarterstaff'],['base:glass-shank:regular','Glass Shank'],['base:piercing-crossbow:regular','Piercing Crossbow'],['unique:shiversting:regular','Shiversting']]){
   const card=await bow(name,id);
   await card.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});
   assert.equal(await card.locator('[data-item-runeforged-weapon101]').count(),0,id);
  }
  await p.close();
  console.log('PASS',browser,width,'current Unique weapon rolls, exact links, keyboard and width');
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
