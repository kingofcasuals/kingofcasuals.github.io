'use strict';const assert=require('node:assert/strict');
const e=process.env.GUIDE_BROWSER||'chromium', { [e]:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const positives=require('../docs/poe2/data/item-launch-availability-11223.json');
const negatives={'unique:echo-of-kalandra:regular':{name:'Echo of Kalandra'},'unique:requiem:regular':{name:'Requiem'},'unique:sable-edge:regular':{name:'Sable Edge'}};
const named={"unique:goldshaper:regular":{"name":"Goldshaper","requirements":{"level":36,"str":65},"base":"Construct Hammer","lines":["25% chance for Slam Skills to create Jagged Ground.","125–150% increased Physical Damage.","Attacks gain 10–20% of Damage as Extra Physical Damage.","Attacks gain 10–20% of Damage as Extra Fire Damage.","+300 Armour.","+30–40% Fire Resistance.","40–50% increased Stun Buildup.","Inflicts Molten Gold on Hit if you Heavy Stunned a target in the past 10 seconds.","Unaffected by Ignite."],"links":["https://poe2db.tw/us/Goldshaper","https://exilenexus.com/poe2/uniques/goldshaper"]},"unique:gatecrasher:regular":{"name":"Gatecrasher","requirements":{"level":10,"str":13,"dex":13},"base":"Sturdy Crossbow","lines":["Grants Kinetic Overload.","Adds 1 to 41–52 Physical Damage.","7–14% increased Reload speed.","Loads additional bolts (exact roll unconfirmed).","+25% Block chance.","Physical Damage from Hits also contributes to Shock Chance."],"links":["https://poe2db.tw/us/Gatecrasher","https://exilenexus.com/poe2/uniques/gatecrasher"]},"unique:zalatl-s-ire:regular":{"name":"Zalatl's Ire","requirements":{"level":61,"str":69,"int":49},"base":"Condemned Talisman","lines":["Grants Stormhunt.","10–20% increased effect of Mark Skills.","Adds 1–7 to 931–1117 Lightning Damage.","11–18% increased Attack Speed.","Lightning damage from Hits contributes to Electrocution Buildup.","Skills treat Electrocuted targets as though Frozen.","Can consume Electrocution from targets as though it was Freeze.","100% of Damage with Werewolf and Ice Fragment Skills converted to Lightning."],"links":["https://poe2db.tw/us/Zalatls_Ire","https://exilenexus.com/poe2/uniques/zalatls-ire"]},"unique:caged-mammoth:regular":{"name":"Caged Mammoth","requirements":{"level":54,"str":67},"base":"Titan Mitts","lines":["80–110% increased Armour.","Adds 10 to 15 Physical Damage to Attacks.","Slam Aftershocks have a 10–20% chance to create Jagged Ground.","20–30% increased Glory generation.","Melee Skills have 25–75% reduced Detonation Time.","10% Surpassing chance for Slam Skills you use yourself to cause an Aftershock."],"links":["https://poe2db.tw/us/Caged_Mammoth","https://exilenexus.com/poe2/uniques/caged-mammoth"],"transformed":["15–20% more Global Evasion Rating and Energy Shield.","Attacks gain 10–20% of Damage as Extra Physical Damage.","Gain 3–5 Rage on Melee Hit.","50% less Rage effect.","Gain 15–25 Glory on reaching maximum Rage.","Lose all Rage on reaching maximum Rage."]}};
const ordinary={"base:construct-hammer:regular":{"name":"Construct Hammer"},"base:sturdy-crossbow:regular":{"name":"Sturdy Crossbow"},"base:condemned-talisman:regular":{"name":"Condemned Talisman"},"base:titan-mitts:regular":{"name":"Titan Mitts"}};
(async()=>{
 const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [390,1920])for(const [id,c] of Object.entries({...positives,...negatives,...named,...ordinary})){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  try{
   const errs=[];p.on('pageerror',x=>errs.push(x.message));
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const panel=p.getByRole('region',{name:c.name+' item details',exact:true});
   if(positives[id]){
    const note=panel.locator('[data-official-launch-availability="11223"]');await note.waitFor();
    assert.equal(await note.count(),1);
    const msg=await note.innerText();
    const returned=['unique:gatecrasher:regular','unique:zalatl-s-ire:regular'].includes(id);
    const expected=returned
     ? 'GGG disabled this for the 1.0 launch; the 1.0.1 notes enabled it to drop. GGG’s Dec. 15 update ↗'
     : c.state==='held_out_no_date'
      ? 'Disabled. GGG hasn’t given a return date. GGG’s Dec. 15 update ↗'
      : 'GGG plans to bring this back. Its return hasn’t been confirmed yet. GGG’s Dec. 15 update ↗';
    assert.equal(msg,expected);
    if(id==='unique:gatecrasher:regular')assert.match(await panel.innerText(),/First availability unconfirmed/);
    if(returned)assert.match(msg,/1[.]0[.]1 notes enabled it to drop/);
    else assert.doesNotMatch(msg,/return is confirmed|can now drop|available now/i);
    assert.equal(await note.getByRole('link').getAttribute('href'),'https://pathofexile2.com/news/11223');
   }else{
    await panel.getByRole('heading',{name:c.name+' item details',exact:true}).waitFor();
    await p.waitForFunction(name=>[...document.querySelectorAll('[role="region"]')].some(r=>r.innerText.includes(name+' item details')&&!r.innerText.includes('Loading item details…')),c.name);
    assert.equal(await panel.locator('[data-official-launch-availability]').count(),0);
   }
   if(named[id]){
   const section=panel.locator('[data-item-current-named101]');
   await section.waitFor();assert.equal(await section.count(),1,id);
   assert.equal(await section.getByRole('heading',{name:'1.0.1 item stats · community data',exact:true}).count(),1,id);
   assert.deepEqual(await section.locator('[data-item-named101-regular] li').allTextContents(),c.lines,id);
   const req=['Level '+c.requirements.level,...['str','dex','int'].filter(k=>k in c.requirements).map(k=>c.requirements[k]+' '+({str:'Str',dex:'Dex',int:'Int'})[k])].join(' · ');
   assert.ok((await section.innerText()).includes(c.base+' · Reported requirements: '+req),id);
   const links=await section.getByRole('link').evaluateAll(xs=>xs.map(a=>a.href));
   for(const url of c.links)assert.equal(links.filter(u=>u===url).length,1,id);
   const transform=section.locator('[data-item-named101-transformed]');
   if(c.transformed){
    assert.deepEqual(await transform.locator('li').allTextContents(),c.transformed,id);
    assert.equal(await transform.getByRole('heading',{name:'Martial Artist · Way of the Stonefist',exact:true}).count(),1,id);
    assert.equal(await transform.getByRole('link',{name:'GGG passive tree ↗',exact:true}).getAttribute('href'),'https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json',id);
    assert.equal(await section.getByRole('link',{name:'Vaal Tools · regular data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/caged_mammoth_10041/',id);
    assert.match(await transform.innerText(),/while equipped[\s\S]*replace the regular ones/);
    assert.match(await section.innerText(),/137 base Armour before quality and modifiers/);
    assert.doesNotMatch(await section.innerText(),/295|296|345/);
   }else assert.equal(await transform.count(),0,id);
   if(id==='unique:gatecrasher:regular')assert.doesNotMatch(await section.innerText(),/Level (4|1–20) Kinetic Overload|Loads (1|1–3) additional bolts/);
   if(id==='unique:zalatl-s-ire:regular')assert.doesNotMatch(await section.innerText(),/Level (14|1–20) Stormhunt/);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id);
   }else{
    await p.waitForFunction(id=>{const n=document.getElementById('item-panel-'+id)?.querySelector('[aria-live="polite"]');return !!n?.innerText.trim()&&!/Loading item details|Unable to load item details/.test(n.innerText)},id);
    assert.equal(await panel.locator('[data-item-current-named101]').count(),0,id);
   }
   assert.deepEqual(errs,[]);
   console.log('PASS',e,width,id);
  }finally{await p.close();}
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
