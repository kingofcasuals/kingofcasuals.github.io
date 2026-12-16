'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const {[e]:engine}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of [390,1920]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(12000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const open=async(id,name)=>{
   await p.goto(base+'#item='+encodeURIComponent(id));
   const pane=p.getByRole('region',{name:name+' item details',exact:true});await pane.waitFor();return pane;
  };
  for(const [slug,name,key,rawName,match] of [
   ['chainsting','Chainsting','chainsting','Hunting_Spear',/15–25% chance to Maim on Hit/],
   ['daevata-s-wind',"Daevata's Wind",'daevata_s_wind','War_Spear',/25–35% increased Projectile Speed/],
  ]){
   const item=await open('unique:'+slug+':regular',name);
   const panel=item.locator('[data-named-spear-forge-outcome="'+key+'"]');
   await panel.waitFor();assert.equal(await panel.getAttribute('open'),null);
   await panel.locator('summary').press('Enter');
   assert.match(await panel.innerText(),match);
   assert.equal(await panel.getByRole('link',{name:'Exact outcome ↗',exact:true}).getAttribute('href'),'https://vaal.tools/items/spear_runeforged_'+rawName.toLowerCase()+'/');
   assert.equal(await panel.getByRole('link',{name:'Recipe record ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Runeforged_'+rawName);
   assert.equal(await panel.getByRole('link',{name:'Named recipe ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/'+key+'/');
   if(slug==='chainsting'){
    assert.match(await item.locator('[data-current-weapon-tooltip]').innerText(),/20–30.*Projectile Speed/);
    assert.doesNotMatch(await panel.innerText(),/20–30.*Projectile Speed/);
   }else{
    await panel.getByRole('link',{name:/Guide’s Runeforged War Spear/}).press('Enter');
    const baseItem=p.getByRole('region',{name:'Runeforged War Spear item details',exact:true});
    await baseItem.waitFor();assert.equal(await baseItem.locator('[data-named-spear-forge-outcome]').count(),0);
   }
  }
  const baseWar=await open('base:war-spear:regular','War Spear');
  assert.equal(await baseWar.locator('[data-named-spear-forge-outcome]').count(),0);
  await p.close();console.log('PASS',e,width,'named spear recipes and distinct regular/forged controls');
 }
}finally{await b.close();}})().catch(err=>{console.error(err);process.exitCode=1});
