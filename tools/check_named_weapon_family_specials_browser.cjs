'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const { [e]:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href,width=Number(process.argv[3])||390;
const data=require('../docs/poe2/data/item-current-weapon-families.json');
const cases=['riptide','cursecarver','the-unborn-lich','the-searing-touch','rathpith-globe','the-watcher-in-the-dark',
             'nightfall','sunsplinter','rearguard','benevolence','marohi-erqi','asphyxia-s-wrath','amor-mandragora','fury-of-the-king','hysseg-s-claw','spiteful-floret'];
(async()=>{
 const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
 for(const name of cases){
  const id='unique:'+name+':regular',row=data.rows[id];assert.ok(row,id);
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  try{
   const errs=[];p.on('pageerror',x=>errs.push(x.message));
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const a=p.getByRole('region',{name:row.name+' item details',exact:true});
   const v=a.locator('[data-current-weapon-tooltip="1.0.0b"]');await v.waitFor({timeout:21000});
   const [gear,mod,imp,grants,choices,cond,other]=await Promise.all([
    v.locator('[data-item-weapon-equip] dt').allTextContents(),v.locator('[data-item-weapon-native] li').allTextContents(),
    v.locator('[data-item-weapon-implicit] li').allTextContents(),v.locator('[data-item-weapon-granted] li').allTextContents(),
    v.locator('[data-item-weapon-by-copy] li').allTextContents(),v.locator('[data-item-weapon-conditional] li').allTextContents(),
    v.locator('[data-item-weapon-other] li').allTextContents()
   ]);
   const heldLevel=id==='unique:marohi-erqi:regular'||id==='unique:amor-mandragora:regular';
   assert.equal(gear.includes('Required level'),!heldLevel&&row.equip.level!==null,id+' equip gate');
   if(!heldLevel&&row.equip.level!==null)assert.equal(await v.locator('[data-item-weapon-equip] dd').first().innerText(),String(row.equip.level),id);
   const marohi=v.locator('[data-marohi-equip-hold]'),amor=v.locator('[data-amor-equip-hold]');
   assert.equal(await marohi.count(),id==='unique:marohi-erqi:regular'?1:0,id);
   assert.equal(await amor.count(),id==='unique:amor-mandragora:regular'?1:0,id);
   if(id==='unique:marohi-erqi:regular'){
    assert.equal(await v.getByText('Strength required',{exact:true}).locator('+ dd').innerText(),'239');
    assert.match(await marohi.innerText(),/^Required level unclear: Vaal lists level 60; Mobalytics lists level 50 \(also the base’s drop level\)\. Vaal’s 239 Strength includes the item’s \+150 requirement\. Check the required level on the item before buying\./);
    assert.deepEqual(await marohi.locator('a').evaluateAll(xs=>xs.map(x=>x.href)),[row.primary,'https://mobalytics.gg/poe-2/database/weapons/marohi-erqi']);
   }
   if(id==='unique:amor-mandragora:regular'){
    assert.match(await amor.innerText(),/^The tooltip shows level 1, also the base’s drop level\. Required level unknown\. Check the required level on the item before buying\./);
    assert.deepEqual(await amor.locator('a').evaluateAll(xs=>xs.map(x=>x.href)),[row.primary+'#:~:text=Raw%20Data%20from%20Game%20Files','https://mobalytics.gg/poe-2/database/weapons/amor-mandragora']);
   }
   const expectedChoices=name==='sunsplinter'?
    ['Fire, Cold and Lightning Skills receive +2/+1/+1 levels at random, one bonus per element.',row.byCopy[1]]:
    name==='the-unborn-lich'?['The 1.0.1 item data lists five possible His skills. The exact skill and additional modifiers vary by copy.']:row.byCopy;
   const riptide=id==='unique:riptide:regular',reported=v.locator('[data-item-reported-grant-level]');
   assert.equal(await reported.count(),riptide?1:0,id);
   const observed=riptide?await v.locator('[data-item-weapon-granted] li').evaluateAll(xs=>xs.map(x=>x.firstChild.textContent)):grants;
   assert.deepEqual([mod,imp,observed,choices,cond,other],[row.native,row.implicits,row.grants.filter(x=>!row.existingGrantNames.includes(x)),expectedChoices,row.conditionalGrants,row.roleHeld],id);
   if(riptide){
    assert.equal(await reported.getAttribute('data-item-reported-grant-level'),'tasalio_s_charge');
    assert.match(await reported.innerText(),/Reported skill level: 15.*does not give a fixed skill level/s);
    assert.deepEqual(await reported.locator('a').evaluateAll(xs=>xs.map(x=>x.href)),['https://poe2db.tw/us/Riptide','https://mobalytics.gg/poe-2/database/weapons/riptide']);
   }
   assert.equal(await v.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),row.primary);
   if(id==='unique:benevolence:regular')assert.ok(cond.every(x=>x.includes('dual wielding')));
   if(id==='unique:the-searing-touch:regular')assert.doesNotMatch(await v.innerText(),/80–120% increased Fire Damage/);
   const watcher=a.locator('[data-watcher-lightless-stalker-101]');
   assert.equal(await watcher.count(),id==='unique:the-watcher-in-the-dark:regular'?1:0,id);
   if(id==='unique:the-watcher-in-the-dark:regular') {
    assert.equal(await watcher.getAttribute('data-watcher-lightless-stalker-101'),'1.0.1');
    assert.match(await watcher.innerText(),/20% chance to trigger Foul Eye.*75% Surpassing per enemy Power.*10 seconds; the base limit is 12 before modifiers/s);
    assert.deepEqual(await watcher.locator('a').evaluateAll(as=>as.map(a=>a.href)),[
     'https://vaal.tools/skills/lightless_stalker/','https://poe2db.tw/us/Lightless_Stalker']);
    assert.deepEqual(grants,['Abyssal Pact']);
    assert.deepEqual(await a.getByText('Abyssal Pact',{exact:true}).allTextContents(),['Abyssal Pact']);
    assert.match(await a.innerText(),/Lightless Stalker/);
    const payoff=a.locator('[data-watcher-abyssal-pact]');
    assert.equal(await payoff.count(),1);
    assert.match(await payoff.innerText(),/take some Life from a minion that can take damage.*deal that much Physical damage around it.*separate explosion happens when a minion dies/);
    assert.equal(await payoff.locator('a').getAttribute('href'),'https://vaal.tools/skills/abyssal_pact/');
    assert.doesNotMatch(await payoff.innerText(),/[Ll]evel|8–12%/);
   } else {
    assert.doesNotMatch(await v.innerText(),/Abyssal Pact/);
    assert.equal(await a.locator('[data-watcher-abyssal-pact]').count(),0);
   }
   if(id==='unique:the-unborn-lich:regular'){
    assert.ok(choices[0].startsWith('The 1.0.1 item data lists five possible His skills')&&!grants.some(x=>x.startsWith('His ')));
    const older=v.locator('[data-item-unborn-skill-branches]'),current=v.locator('[data-item-unborn-skill-branches101]');
    assert.equal(await older.count(),1,id);assert.equal(await current.count(),1,id);
    assert.deepEqual(row.byCopy,['One of six His skills can be granted. The exact skill and additional modifiers vary by copy.'],id);
    assert.equal(await older.locator('summary').textContent(),'Earlier six-name reference (1.0.0b)',id);
    assert.equal(await older.getByText(row.byCopy[0],{exact:true}).textContent(),row.byCopy[0],id);
    assert.deepEqual(await older.locator('li').allTextContents(),['His Dark Horizon','His Foul Emergence','His Grave Command','His Scattering Calamity','His Vile Intrusion','His Winnowing Flame'],id);
    assert.equal(await current.locator('summary').textContent(),'See the five possible His skills in 1.0.1',id);
    assert.equal(await current.locator('li').count(),5,id);
   }
   if(id==='unique:nightfall:regular')assert.match(await v.innerText(),/Glacial Fortress Tower Shield/);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errs,[]);
   console.log('PASS',e,width,id);
  }finally{await p.close();}
 }
 }finally{await b.close();}
})().catch(x=>{console.error(x);process.exitCode=1});
