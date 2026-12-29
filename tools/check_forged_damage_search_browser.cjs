'use strict';
const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium',pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const source=require('../docs/poe2/data/item-range-observations.json').current_forged_equipment.items;
const samples=['base:sturdy-crossbow:runeforged','base:zealot-bow:runeforged','base:tense-crossbow:runeforged','base:tense-crossbow:runemastered'];
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:850},hasTouch:width<500,reducedMotion:'reduce'});
  p.setDefaultTimeout(16000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
  const input=p.locator('#search-global');
  await input.fill('Runeforged Sturdy Crossbow');
  const global=p.locator('#container-global');
  await global.locator('.entry-row,.search-miss').first().waitFor();
  console.log('GLOBAL',engine,width,JSON.stringify((await global.innerText()).slice(0,280)));
  const scope=p.getByRole('button',{name:'Item catalogue',exact:true});
  await scope.press('Enter');
  await p.getByRole('combobox',{name:'Search item catalogue'}).waitFor();
  A.equal(await input.inputValue(),'Runeforged Sturdy Crossbow');
  const ids=(engine==='chromium'&&width===390)?Object.keys(source):samples;
  for(const key of ids){
   const data=source[key], title=data.display_name;
   await input.fill(title);
   const opener=p.getByRole('button',{name:'Details for '+title,exact:true});
   await opener.waitFor();
   A.equal(await opener.getAttribute('data-item-id'),key);
   A.equal(await p.locator('[data-item-list] article').count(),1,title+' should match only its exact title');
   await opener.press('Enter');
   const info=p.getByRole('region',{name:title+' item details',exact:true});
   const equipment=info.locator('[data-item-forged-equipment]');
   await equipment.waitFor();
   A.equal(await equipment.getByRole('link',{name:'Equipment source ↗',exact:true}).getAttribute('href'),data.source);
   A.equal(new URL(p.url()).hash,'#item='+encodeURIComponent(key));
   const text=await info.innerText();
   A.doesNotMatch(text,/(?:drops (?:from|in)|guaranteed drop|recipe:)/i,title);
   const components=equipment.getByRole('heading',{name:'Damage components',exact:true});
   const hold=info.locator('[data-item-forged-damage-hold]');
   A.equal(await hold.count(),key===samples[0]?1:0,title+' only the exact Sturdy hold is shown');
   A.equal(await components.count(),data.native_damage_components?.length?1:0,title);
   A.equal(await equipment.getByRole('heading',{name:'Base damage components',exact:true}).count(),0,title+' added damage is not labeled a base component');
   if(key===samples[0]){
    A.equal(await hold.innerText(),'The total damage range is unknown.');
    A.match(text,/85% of base damage is Lightning/);
    A.match(text,/Adds a 0–67 Lightning Damage component/);
    A.equal(await equipment.locator('dt').filter({hasText:'Damage'}).count(),0,'unsupported totals absent');
    console.log('STURDY',engine,width,JSON.stringify(await equipment.innerText()));
   }
   if(key===samples[1]){
    A.match(text,/Physical Damage\s*44–67/);
    A.match(text,/Adds a 7–19 Chaos Damage component/);
    console.log('ZEALOT',engine,width,JSON.stringify(await equipment.innerText()));
   }
   A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),title);
  }
  await input.fill('Sturdy Crossbow');
  const plain=p.getByRole('button',{name:'Details for Sturdy Crossbow',exact:true});
  await plain.waitFor();
  A.equal(await plain.getAttribute('data-item-id'),'base:sturdy-crossbow:regular');
  await plain.press('Enter');
  const control=p.getByRole('region',{name:'Sturdy Crossbow item details',exact:true});
  await control.locator('[aria-live=polite] > :not(:empty)').first().waitFor();
  await p.waitForFunction(()=>{const n=document.querySelector('[id="item-panel-base:sturdy-crossbow:regular"] [aria-live="polite"]');return n?.textContent.trim()&&!n.textContent.includes('Loading item details');});
  A.equal(await control.locator('[data-item-forged-equipment],[data-item-forged-damage-hold]').count(),0,'regular Sturdy has no forged stats or hold');
  A.doesNotMatch(await control.innerText(),/combined damage range|total damage range|0–67 Lightning|85% of base damage is Lightning/);
  console.log('PASS',engine,width,ids.length,'exact forge searches and detail routes; Sturdy hold isolated; no recipe/availability invented');
  await p.close();
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
