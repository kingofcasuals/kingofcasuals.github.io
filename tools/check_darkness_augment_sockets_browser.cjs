'use strict';
const A=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const { [e]:engine }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{const p=await b.newPage({viewport:{width:320,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(90000);
 await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 for(const width of [320,390,1920]){
  await p.setViewportSize({width,height:850});
  await p.goto(base+'#item=unique%3Adarkness-enthroned%3Aregular',{waitUntil:'commit',timeout:90000});
  const d=p.getByRole('region',{name:'Darkness Enthroned item details',exact:true}), s=d.locator('[data-darkness-augment-sockets]');
  await s.waitFor();
  A.equal(await s.count(),1); A.match(await s.innerText(),/^Augment Sockets: 2[.] /);
  A.equal(await s.locator('a').getAttribute('href'),'https://vaal.tools/uniques/darkness_enthroned/#:~:text=Has%202');
  A.match(await d.locator('[data-current-named-belt-slots]').innerText(),/Built-in Charm Slots: 1–2/);
  A.doesNotMatch(await d.innerText(),/Required level|Equip requirements/i);
  const variants=d.locator('[data-current-named-belt-variants]');
  A.equal(await variants.getAttribute('open'),null);
  await variants.locator('summary').press('Enter');
  A.deepEqual(await variants.locator('dt').allTextContents(),['Helmet','Body Armour','Gloves','Boots','Shield']);
  for(const [id,name] of [['unique:mageblood:regular','Mageblood'],['base:fine-belt:regular','Fine Belt']]){
   await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit',timeout:90000});
   const other=p.getByRole('region',{name:name+' item details',exact:true});await other.getByRole('heading',{name:name+' item details',exact:true}).waitFor();
   await other.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});
   A.equal(await other.locator('[data-darkness-augment-sockets]').count(),0);
  }
  console.log('PASS',e,width,'two named Augment Sockets, distinct Charm slots, five variants, held equip and ordinary/Mageblood negatives');
 }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
