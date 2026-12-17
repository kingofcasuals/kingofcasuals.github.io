'use strict';
const a=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const {[e]:engine}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 const p=await b.newPage({viewport:{width:390,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(12000);
 await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 for(const [slug,name,key,word,matcher] of [
  ['trenchtimbre','Trenchtimbre','one_hand_mace_runeforged_spiked_club','Spiked Club',/same Melee Strike Range/],
  ['tidebreaker','Tidebreaker','two_hand_mace_runeforged_pointed_maul','Pointed Maul',/Strikes deal Splash Damage.*isn’t on the regular Tidebreaker/],
  ['quecholli','Quecholli','two_hand_mace_runeforged_crumbling_maul','Crumbling Maul',/critical-kill explosion.*10%.*Physical Damage/],
 ]){
  await p.goto(base+'#item='+encodeURIComponent('unique:'+slug+':regular'));
  const item=p.getByRole('region',{name:name+' item details',exact:true});
  const panel=item.locator('[data-named-mace-forge-outcome="'+slug+'"]');
  await panel.waitFor();a.equal(await panel.getAttribute('open'),null);
  await panel.locator('summary').press('Enter');
  a.match(await panel.innerText(),matcher);
  a.equal(await panel.getByRole('link',{name:'Exact outcome ↗',exact:true}).getAttribute('href'),'https://vaal.tools/items/'+key+'/');
  a.equal(await panel.getByRole('link',{name:'Recipe record ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Runeforged_'+word.replaceAll(' ','_'));
  if(slug==='trenchtimbre'){
   const linked=panel.getByRole('link',{name:/Guide’s Runeforged Spiked Club/});await linked.press('Enter');
   await p.getByRole('region',{name:'Runeforged Spiked Club item details',exact:true}).waitFor();
  }
 }
 await p.close();console.log('PASS',e,'three exact mace outcomes and existing forged card link');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
