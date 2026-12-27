'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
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
   const panel=await open('unique:amor-mandragora:regular','Amor Mandragora');
   const weapon=panel.locator('[data-current-weapon-tooltip]');
   const hold=weapon.locator('[data-amor-equip-hold]');
   await hold.waitFor({timeout:7000});assert.equal(await hold.count(),1);
   assert.match(await hold.innerText(),/^The tooltip shows level 1, also the base’s drop level\. Required level unknown\. Check the required level on the item before buying\./);
   assert.equal(await weapon.getByText('Required level',{exact:true}).count(),0);
   assert.deepEqual(await hold.getByRole('link').evaluateAll(x=>x.map(a=>a.href)),[
    'https://vaal.tools/uniques/amor_mandragora/#:~:text=Raw%20Data%20from%20Game%20Files',
    'https://mobalytics.gg/poe-2/database/weapons/amor-mandragora']);
   assert.match(await weapon.innerText(),/Enemies in your Presence are Hindered/);
   assert.match(await weapon.innerText(),/Gain 1 Druidic Prowess for every 20 total Rage spent/);
   const payoff=panel.locator('[data-exact-current-item-note="amor-druidic-prowess"]');
   await payoff.waitFor();assert.equal(await payoff.count(),1);
   assert.equal(await payoff.evaluate(e=>e.firstChild.textContent.trim()),'Druidic Prowess grants 10% increased Skill Speed. It stacks up to three times, and each stack lasts 10 seconds on its own. Hits that deal spell damage grant 3 Rage per stack.');
   assert.deepEqual(await payoff.getByRole('link').evaluateAll(x=>x.map(a=>a.href)),[
    'https://vaal.tools/mechanics/druidic_prowess/','https://poe2k.com/db/uniques/amor-mandragora']);
   assert.match(await weapon.innerText(),/8–13/);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   for(const [id,name] of [['base:changeling-talisman:regular','Changeling Talisman'],
        ['unique:fury-of-the-king:regular','Fury of the King'],
        ['unique:amor-mandragora:runeforged','Runeforged Amor Mandragora']]){
    const other=await open(id,name);
    assert.equal(await other.locator('[data-amor-equip-hold]').count(),0,name);
    assert.equal(await other.locator('[data-exact-current-item-note="amor-druidic-prowess"]').count(),0,name);
   }
   await p.close();console.log('PASS',engine,width,'exact Amor Mandragora qualifier with unchanged current base and named sibling');
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
