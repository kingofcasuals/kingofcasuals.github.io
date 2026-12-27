'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const cases=[
 ['riptide','Riptide','tasalio_s_charge','15','Riptide',"[data-item-weapon-granted] li",/^Reported skill level: 15\. The item data does not give a fixed skill level\./],
 ['spire-of-ire','Spire of Ire','chaotic_surge','14','Spire_of_Ire','[data-current-item-reference] dd',/levels 1–20/],
 ['the-ordained','The Ordained','righteous_descent','18','The_Ordained','[data-item-weapon-granted] li',/levels 1–20/],
];
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of (process.argv[3]?[+process.argv[3]]:[320,1920])){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await p.route('**/*',r=>r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
   async function open(id,name){
    await p.goto(base+'#item='+encodeURIComponent(id));
    const panel=p.getByRole('region',{name:name+' item details',exact:true});
    await panel.waitFor();
    await p.waitForFunction(id=>{
     const node=document.getElementById('item-panel-'+id)?.querySelector('[aria-live="polite"]');
     return !!node?.innerText.trim()&&!/Loading item details|Unable to load item details/i.test(node.innerText);
    },id);
    return panel;
   }
   for(const [id,name,slug,level,db,where,scope] of cases){
    const pane=await open('unique:'+id+':regular',name), found=pane.locator('[data-item-reported-grant-level]');
    await found.waitFor();assert.equal(await found.count(),1,name);
    assert.equal(await found.getAttribute('data-item-reported-grant-level'),slug);
    assert.equal(await pane.locator(where).locator('[data-item-reported-grant-level]').count(),1,name);
    assert.match(await found.innerText(),new RegExp('^Reported skill level: '+level+'\\.'));
    assert.match(await found.innerText(),scope);
    assert.doesNotMatch(await found.innerText(),/Spear Throw/);
    assert.deepEqual(await found.getByRole('link').evaluateAll(x=>x.map(a=>a.href)),[
     'https://poe2db.tw/us/'+db,'https://mobalytics.gg/poe-2/database/weapons/'+id]);
    if(id==='riptide') assert.match(await pane.locator('[data-item-riptide-equip-level-hold]').innerText(),/^Required level unclear\. Check the required level on the item before buying\. Level 51:.*Level 65:/s);
    if(id==='spire-of-ire') assert.match(await pane.innerText(),/2 Chaos Surges/);
    if(id==='the-ordained'){
     assert.match(await pane.innerText(),/1\.0 · Added attack time: \+2\.5 s/);
     assert.match(await pane.innerText(),/Before 1\.0 · Total attack time: 2 s/);
    }
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,name);
   }
   const m=await open('unique:meginord-s-girdle:regular',"Meginord's Girdle");
   const c=m.locator('[data-current-named-belt-slots]');
   await c.waitFor();assert.equal(await c.count(),1);
   assert.equal(await c.getAttribute('data-named-belt-item-id'),'180');
   assert.equal(await c.getAttribute('data-named-belt-base-id'),'2640');
   assert.match(await c.innerText(),/^Built-in Charm Slots: 1–2\./);
   assert.match(await m.innerText(),/30–40\)% increased Life Recovery from Flasks/);
   assert.match(await m.innerText(),/Glory/);
   assert.equal(await c.getByRole('link',{name:'1.0 belt implicit change ↗',exact:true}).getAttribute('href'),
    'https://pathofexile2.com/community/post/683/comment/1453#:~:text=Implicit%20Modifiers%20on%20Belts');
   assert.ok(await m.locator('a[href="https://vaal.tools/uniques/meginord_s_girdle/"]').count());
   const u=await open('unique:umbilicus-immortalis:regular','Umbilicus Immortalis');
   assert.equal(await u.locator('[data-current-named-belt-slots][data-named-belt-item-id="382"][data-named-belt-base-id="2640"]').count(),1);
   const hair=await open('base:rawhide-belt:regular','Rawhide Belt');
   assert.equal(await hair.locator('[data-current-named-belt-slots]').count(),0);
   assert.equal(await hair.locator('[data-item-exact-base-charm-slots]').count(),1);
   for(const [slug,name] of [['seaglass-spear','Seaglass Spear'],['helix-spear','Helix Spear'],['grand-spear','Grand Spear']]){
    const norm=await open('base:'+slug+':regular',name);
    assert.equal(await norm.locator('[data-item-reported-grant-level]').count(),0,name);
   }
   await p.close();console.log('PASS',engine,width,'four exact scoped named witnesses and five neighbors');
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
