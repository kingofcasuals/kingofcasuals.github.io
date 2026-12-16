'use strict';
const A=require('node:assert/strict'), engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),base=new URL('/',process.argv[2]).href;
const src='https://poe2db.tw/us/Original_Sin', v='https://vaal.tools/uniques/original_sin/';
const rec=[
 ['Original Sin','unique:original-sin:regular'],
 ['Blistering Bond','unique:blistering-bond:regular'],
 ['The Taming','unique:the-taming:regular'],
 ['Andvarius','unique:andvarius:regular'],
 ['Astramentis','unique:astramentis:regular']
];
const role=async(panel,label)=>panel.getByRole('heading',{name:label,exact:true}).evaluate(e=>[...e.nextElementSibling.children].map(li=>li.textContent));
(async()=>{
 const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [320,390,1920]){
  const p=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  try{for(const [name,id] of rec){
   await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const region=p.getByRole('region',{name:name+' item details',exact:true});await region.waitFor({timeout:22000});
   await region.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});
   if(name==='Original Sin'){
    const pack=region.locator('[data-named-ring-native]');await pack.waitFor();
    A.deepEqual(await role(pack,'Built-in modifier'),['+7–13% to Chaos Resistance']);
    const unique=await role(pack,'Unique modifiers');
    A.equal(unique.filter(x=>x==='+17–23% to Chaos Resistance').length,1);
    A.ok(unique.includes('Chaos Resistance of Enemies in your Presence is 0'));
    A.deepEqual(await pack.locator('a').evaluateAll(x=>x.map(a=>a.href)),[v,'https://poe2k.com/db/uniques/original-sin','https://poe2db.tw/us/Original_Sin#:~:text=ChaosResistance']);
    A.equal(await pack.locator('.item-detail-requirements').innerText(),'Equip requirements: level 20');
    const supplemental=region.locator('[data-unique-roll-source]');
    A.equal(await supplemental.count(),1);
    A.equal(await supplemental.locator('li').count(),0);
    A.equal(await supplemental.getByRole('link',{name:'Matching 1.0 resistance ranges · PoE2DB ↗'}).getAttribute('href'),src);
    const copy=await region.innerText();
    A.doesNotMatch(copy,/Chaos Resistance \(first roll\)|Additional Chaos Resistance \+17–23%/);
    A.equal(await region.getByText('+7–13% to Chaos Resistance',{exact:true}).count(),1);
    A.equal(await region.getByText('+17–23% to Chaos Resistance',{exact:true}).count(),1);
    A.match(copy,/Existing copies are unaffected/);
    A.ok((await region.getByRole('link',{name:'Read official source ↗'}).first().getAttribute('href')).startsWith('https://pathofexile2.com/community/post/683'));
   }else if(name==='Blistering Bond'){
    const pack=region.locator('[data-current-projected-tooltip]');
    const a=await role(pack,'Implicits (built-in modifiers)'),z=await role(pack,'Item modifiers');
    A.equal(a.filter(x=>x==='+(20-30)% to Fire Resistance').length,1);
    A.equal(z.filter(x=>x==='+(20-30)% to Fire Resistance').length,1);
   }else{
    const pack=region.locator(name==='Astramentis'?'[data-named-amulet-native]':'[data-named-ring-native]');
    const expected={
     'The Taming':['+7–10% to all Elemental Resistances','+10–20% to all Elemental Resistances'],
     'Andvarius':['6–15% increased Rarity of Items found','50–70% increased Rarity of Items found'],
     'Astramentis':['+5–7 to all Attributes','+50–100 to all Attributes']
    }[name];
    A.deepEqual(await role(pack,'Built-in modifier'),[expected[0]]);
    A.ok((await role(pack,'Unique modifiers')).includes(expected[1]));
   }
   console.log('PASS',engine,width,id);
  }}finally{await p.close();}
 }}finally{await browser.close();}
})().catch(x=>{console.error(x);process.exitCode=1});
