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
   assert.equal(gear.includes('Required level'),row.equip.level!==null,id+' equip gate');
   if(row.equip.level!==null)assert.equal(await v.locator('[data-item-weapon-equip] dd').first().innerText(),String(row.equip.level));
   const expectedChoices=name==='sunsplinter'?
    ['Fire, Cold and Lightning Skills receive +2/+1/+1 levels at random, one bonus per element.',row.byCopy[1]]:row.byCopy;
   assert.deepEqual([mod,imp,grants,choices,cond,other],[row.native,row.implicits,row.grants.filter(x=>!row.existingGrantNames.includes(x)),expectedChoices,row.conditionalGrants,row.roleHeld]);
   assert.equal(await v.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),row.primary);
   if(id==='unique:benevolence:regular')assert.ok(cond.every(x=>x.includes('dual wielding')));
   if(id==='unique:the-searing-touch:regular')assert.doesNotMatch(await v.innerText(),/80–120% increased Fire Damage/);
   if(id==='unique:the-watcher-in-the-dark:regular') {
    assert.deepEqual(grants,['Abyssal Pact']);
    assert.deepEqual(await a.getByText('Abyssal Pact',{exact:true}).allTextContents(),['Abyssal Pact']);
    assert.match(await a.innerText(),/Lightless Stalker/);
   } else assert.doesNotMatch(await v.innerText(),/Abyssal Pact/);
   if(id==='unique:the-unborn-lich:regular')assert.ok(choices[0].startsWith('One of six')&&!grants.some(x=>x.startsWith('His ')));
   if(id==='unique:nightfall:regular')assert.match(await v.innerText(),/Glacial Fortress Tower Shield/);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errs,[]);
   console.log('PASS',e,width,id);
  }finally{await p.close();}
 }
 }finally{await b.close();}
})().catch(x=>{console.error(x);process.exitCode=1});
