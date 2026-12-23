const A=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),e=process.env.GUIDE_BROWSER||'chromium';
const base=new URL('/',process.argv[2]).href;
const witness=require('./named_charm_profile_witness.cjs');
(async()=>{const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of [320,1920]){
 const p=await b.newPage({viewport:{width,height:900},reducedMotion:'reduce'});p.setDefaultTimeout(13000);
 await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 for(const [id,name] of [['unique:sanguis-heroum:regular','Sanguis Heroum'],['unique:for-utopia:regular','For Utopia'],['charm:staunching-charm:regular','Staunching Charm']]){
  await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
  const card=p.getByRole('region',{name:name+' item details',exact:true});await card.waitFor();
  if(id.startsWith('unique:'))await witness.assertNamedCharmProfile(card,id);
  else{A.equal(await card.locator('[data-sanguis-ground-payoff],[data-sanguis-ground-radius]').count(),0);A.doesNotMatch(await card.innerText(),/Consecrated Ground/);}
 }
 await p.goto(base+'#item='+encodeURIComponent('unique:pragmatism:regular'),{waitUntil:'commit'});
 const prag=p.getByRole('region',{name:'Pragmatism item details',exact:true});await prag.waitFor();
 await prag.locator('[aria-live="polite"] :is(dl,a)').first().waitFor({state:'attached'});
 A.equal(await prag.locator('[data-sanguis-ground-radius]').count(),0);
 console.log('PASS',e,width,'Sanguis verified payoff, exact native and ordinary Charm no-op');
 await p.close();
 }
}finally{await b.close();}})().catch(x=>{console.error(x);process.exit(1)});