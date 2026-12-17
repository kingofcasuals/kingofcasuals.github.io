'use strict';
const {assertNamedBeltProfile}=require('./named_belt_profile_witness.cjs');
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium', base=new URL('/',process.argv[2]).href;
const { [engine]:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const observations=require.resolve('../docs/poe2/data/item-current-jewels-belts9.json');
const rows=require(observations).rows;
assert.equal(Object.keys(rows).length,10);
assert.equal(Object.values(rows).reduce((n,r)=>n+r.rows.length,0),21);
(async()=>{const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [390,1920])for(const [id,r] of Object.entries(rows)){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  try{
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const card=p.getByRole('region',{name:r.name+' item details',exact:true});
   if(id==='unique:controlled-metamorphosis:regular'){
    const source='https://vaal.tools/uniques/controlled_metamorphosis/';
    assert.deepEqual(r.rows.map(x=>x.row),[['Ring size','Varies by copy',source]]);
    const current=card.locator('[data-current-accessory-base]');
    await current.waitFor({timeout:18000});
    assert.equal(await current.locator('p').first().innerText(),'Base: Diamond · Vaal item data ↗');
    assert.equal(await current.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),source);
    const sizes=current.getByText('Ring size (one per copy)',{exact:true}).locator('+ dd');
    assert.equal(await sizes.innerText(),'Very Small, Small, Medium-Small, Medium, Medium-Large, Large, Very Large, or Massive');
    assert.equal(await card.locator('[data-reviewed-properties]').getByText('Ring size',{exact:true}).count(),0);
    assert.equal(await card.getByText('Varies by copy',{exact:true}).count(),0);
    assert.doesNotMatch(await current.locator('dl').innerText(),/metres|Chaos Resistance/i);
    const history=current.locator('[data-accessory-earlier-patch]');
    assert.equal(await history.getAttribute('open'),null);
    assert.equal(await history.getByRole('link',{name:'GGG 0.4.0 notes ↗',includeHidden:true}).getAttribute('href'),
     'https://www.pathofexile.com/forum/view-thread/3883495#:~:text=Controlled%20Metamorphosis%20no%20longer');
    assert.equal(await history.getByRole('link',{name:'GGG 0.4.0h notes ↗',includeHidden:true}).getAttribute('href'),
     'https://www.pathofexile.com/forum/view-thread/3921116#:~:text=ring%20size%20of%20Controlled%20Metamorphosis');
   }else if(id==='unique:goregirdle:regular'||id==='unique:molten-tenet:regular'){
    const gore=id==='unique:goregirdle:regular',href='https://poe2db.tw/us/'+(gore?'Goregirdle':'Molten_Tenet');
    assert.deepEqual(r.rows.map(x=>x.row),(gore?[['Maximum Physical Damage Reduction','50%']]:[
     ['Strength','+10–20'],['Fire Resistance','+25–50%'],['Physical Damage gained as extra Fire Damage','10%'],
     ['Armour that also applies to Fire Damage','25–50%'],['Physical Damage enemies in your Presence gain as extra Fire Damage','10%'],
     ['Prevented Fire Damage recouped as Life','10%']
    ]).map(x=>[...x,href]),id);
    await assertNamedBeltProfile(card,id);
   }else if(id==='unique:umbilicus-immortalis:regular'){
    assert.deepEqual(r.rows.map(x=>x.row),[['Life Recovery from Flasks (built-in)','30–40% increased','https://poe2db.tw/us/Umbilicus_Immortalis']]);
    const current=card.locator('[data-current-projected-tooltip]');
    await current.waitFor({timeout:18000});
    assert.equal(await current.locator('p').first().innerText(),'1.0.0b · Rawhide Belt · Vaal item data ↗');
    assert.equal(await current.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/umbilicus_immortalis/');
    assert.equal(await current.getByRole('link',{name:'Compare on PoE2DB ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Umbilicus_Immortalis');
    assert.deepEqual(await current.locator('[data-item-weapon-implicit] li').allTextContents(),['(30–40)% increased Life Recovery from Flasks']);
    assert.deepEqual(await current.locator('[data-item-weapon-native] li').allTextContents(),[
     '+(20–30) to Intelligence','Minions have (20–30)% increased maximum Life','Your Life Flask also applies to your Minions',
     'Life Flasks gain 0.5 charges per Second','Undead Minions cannot be killed',
     'Undead Minions deal 5% less damage per 5% of maximum Life they have missing',
    ]);
    assert.equal(await current.locator('[data-item-weapon-equip] dd').innerText(),'24');
    assert.equal(await card.getByText('Life Recovery from Flasks (built-in)',{exact:true}).count(),0);
    const slots=current.locator('[data-current-named-belt-slots]');
    assert.equal(await slots.count(),1,id);
    assert.equal(await slots.getAttribute('data-named-belt-item-id'),'382',id);
    assert.equal(await slots.getAttribute('data-named-belt-base-id'),'2640',id);
    assert.match(await slots.innerText(),/^Built-in Charm Slots: 1–2\./);
    assert.equal(await slots.getByRole('link',{name:'1.0 belt implicit change ↗',exact:true}).getAttribute('href'),
     'https://pathofexile2.com/community/post/683/comment/1453#:~:text=Implicit%20Modifiers%20on%20Belts');
    assert.ok(await slots.evaluate(node=>node.previousElementSibling?.matches('[data-item-weapon-implicit]')));
    const otherText=await current.evaluate(el=>{const clone=el.cloneNode(true);clone.querySelector('[data-current-named-belt-slots]')?.remove();return clone.textContent;});
    assert.doesNotMatch(otherText,/Charm Slots|Linen Belt|existing copies/i);
    const old=card.locator('[data-reviewed-properties]');
    assert.deepEqual(await old.locator('dt').allTextContents(),['Base of the reworked belt','Minion protection']);
    assert.match(await old.innerText(),/Existing copies keep their original base[\s\S]*Existing copies are unaffected/);
   }else for(const q of r.rows){
    const [label,value,url]=q.row;
    const ddLabel=card.getByText(label,{exact:true});
    const li=card.getByText(label+': '+value,{exact:true});
    await ddLabel.or(li).first().waitFor({timeout:18000});assert.equal(await ddLabel.count()+await li.count(),1,label);
    if(await li.count()){
     assert.equal(await li.locator('xpath=ancestor::section[1]/h4/a').getAttribute('href'),url);
    }else{
     const dd=ddLabel.locator('xpath=following-sibling::dd[1]');
     assert.ok((await dd.innerText()).includes(value),id+' '+value);
     assert.equal(await dd.locator('a').last().getAttribute('href'),url);
    }
   }
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,id);
   console.log('PASS',engine,width,id);
  }finally{await p.close();}
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
