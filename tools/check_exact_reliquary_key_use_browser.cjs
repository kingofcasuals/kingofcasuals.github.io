'use strict';
const assert=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const home=new URL('/',process.argv[2]).href,pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const list=[
 ['Twilight Reliquary Key','Twilight_Reliquary_Key'],["Xesht's Reliquary Key",'Xeshts_Reliquary_Key'],
 ["The Trialmaster's Reliquary Key",'The_Trialmasters_Reliquary_Key'],['Ritualistic Reliquary Key','Ritualistic_Reliquary_Key'],
 ["Tangmazu's Reliquary Key",'Tangmazus_Reliquary_Key'],["Olroth's Reliquary Key",'Olroths_Reliquary_Key'],
 ["The Arbiter's Reliquary Key",'The_Arbiters_Reliquary_Key'],["Zarokh's Reliquary Key",'Zarokhs_Reliquary_Key'],
 ['Azmeri Reliquary Key','Azmeri_Reliquary_Key'],
 ...[['Against the Darkness','against-the-darkness'],['Sandstorm Visage','sandstorm-visage'],['Blessed Bonds','blessed-bonds'],
 ["Sekhema's Resolve",'sekhemas-resolve'],['Temporalis','temporalis']].map(([name,slug])=>["Zarokh's Reliquary Key: "+name,'https://ninthskygames.com/en/poe2/currency/vault-keys/zarokhs-reliquary-key-'+slug])
];
(async()=>{
 const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [390,1920]){
  const p=await b.newPage({viewport:{width,height:850}});p.setDefaultTimeout(15000);
  await p.route('**/*',r=>r.request().url().startsWith(home)?r.continue():r.abort());
  for(const [name,target] of list){
   const id='currency:'+name.toLowerCase().replace(/[^a-z0-9]+/g,'-')+':regular';
   await p.goto(home+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
   const q=p.getByRole('region',{name:name+' item details',exact:true});
   const detail=q.getByText('Map Device use',{exact:true}).locator('xpath=following-sibling::dd[1]');
   assert.match(await detail.innerText(),/^Opens the Reliquary Vault when used in the Map Device\./);
   const url=target.startsWith('https:')?target:'https://poe2db.tw/us/'+target;
   const source=await q.locator('a').evaluateAll(as=>as.map(x=>x.href));
   assert.ok(source.includes(url),name);
   assert.equal(await q.locator('[data-item-official-changes],[data-item-historical-source-block]').count(),0,name);
   assert.doesNotMatch(await detail.innerText(),/Guaranteed|drop chance|reward pool|obtainable in/i,name);
  }
  await p.goto(home+'#item='+encodeURIComponent('unique:wandering-reliquary:regular'),{waitUntil:'commit'});
  const unrelated=p.getByRole('region',{name:'Wandering Reliquary item details',exact:true});
  await unrelated.waitFor();
  assert.equal(await unrelated.getByText('Map Device use',{exact:true}).count(),0);
  await p.close();console.log('PASS',e,width,'14 exact Vault Keys and separate Wandering Reliquary Unique');
 }}finally{await b.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
