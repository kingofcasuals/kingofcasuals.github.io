'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const { [e]:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href,width=Number(process.argv[3])||390;
const data=require('../docs/poe2/data/item-newly-slotted-current-profiles.json');
const selected=['ancestral-commander','blue-tongue','shattered-moon','daresso-s-defiance','seven-league-step','the-hallowed-monarch','conqueror-s-demand','cradle-of-blood','belmund-s-bandolier'];
const blocked=['zalatl-s-ire','gatecrasher','requiem','the-river'];
(async()=>{
 const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
 for(const name of [...selected,...blocked]){
  const id='unique:'+name+':regular',r=data.rows[id];
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  try{
   await p.route('**/*',req=>req.request().url().startsWith(base)?req.continue():req.abort());
   await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const panel=p.locator('[role="region"][id^="item-panel-"]');await panel.waitFor({timeout:20000});
   const scoped=panel.locator('[data-current-projected-tooltip="1.0.0b"]');
   if(r){
    await scoped.waitFor({timeout:20000});assert.equal(await panel.getAttribute('aria-label'),r.name+' item details');
    assert.equal(await scoped.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),r.primary_source);
    assert.deepEqual(await scoped.locator('[data-item-weapon-native] li').allTextContents(),r.native);
    assert.deepEqual(await scoped.locator('[data-item-weapon-implicit] li').allTextContents(),r.implicits);
    const dropOnly={
     'blue-tongue':['[data-starter-sword-level-hold]','Equip level unverified. Level 1 is the Shortsword’s base drop level.','1967'],
     'seven-league-step':['[data-armour-equip-level-hold]','Equip level unverified. In the 1.0 item data, level 1 is the base’s drop level.','2499'],
    }[name];
    assert.equal(await scoped.getByText('Required level',{exact:true}).count(),dropOnly||r.equip.level===undefined?0:1,id);
    if(dropOnly){
     assert.equal(r.equip.level,1,id);
     const note=scoped.locator(dropOnly[0]);
     assert.equal(await note.count(),1,id);
     assert.equal(await note.evaluate(x=>x.firstChild.textContent.trim()),dropOnly[1],id);
     assert.equal(await note.getByRole('link',{name:'Exact item and base data ↗',exact:true}).getAttribute('href'),r.primary_source+'#:~:text='+dropOnly[2],id);
    }
    if(r.source_name!==r.name)assert.match(await scoped.innerText(),/listed as/);
    if(name==='cradle-of-blood'){assert.match(await scoped.innerText(),/No Mana Recovery/);assert.doesNotMatch(await scoped.innerText(),/333 Mana|10 charges to use/);}
    if(name==='conqueror-s-demand')assert.doesNotMatch(await scoped.innerText(),/Greater Affinity/);
    assert.match(await panel.innerText(),/GGG announced this Unique in 1\.0\./);
   }else{
    await panel.getByRole('link',{name:'Read official source ↗'}).first().waitFor({timeout:20000});
    assert.equal(await scoped.count(),0,id+' held profile');
   }
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   console.log('PASS',e,width,id);
  }finally{await p.close();}
 }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
