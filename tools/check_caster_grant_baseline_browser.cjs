const assert=require('node:assert/strict');
const browserType=require(process.env.PLAYWRIGHT_MODULE || 'playwright')[process.env.GUIDE_BROWSER || 'chromium'];
const url=process.argv[2] || process.env.GUIDE_URL || 'http://127.0.0.1:8976/';
const rows=[
 ['base:gelid-staff:regular','Gelid Staff','Freezing Shards',1,'gelid',2],
 ['base:voltaic-staff:regular','Voltaic Staff','Lightning Bolt',1,'voltaic',2],
 ['base:pyrophyte-staff:regular','Pyrophyte Staff','Solar Orb',5,'pyrophyte',16],
 ['base:dark-staff:regular','Dark Staff','Dark Pact',14,'dark',61],
 ['base:roaring-staff:regular','Roaring Staff','Unleash',12,'roaring',49],
 ['base:icicle-staff:regular','Icicle Staff'],
 ['base:voltaic-trap:regular','Voltaic Trap'],
 ['unique:dusk-vigil:regular','Dusk Vigil']
];
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [390,1920]){
   const p=await b.newPage({viewport:{width,height:900}});
   try{
    await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
    for(const [id,name,skill,level,slug,equip] of rows){
     await p.goto(url+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
     const pane=p.getByRole('region',{name:name+' item details',exact:true});
     await pane.waitFor();
     await pane.getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});
     const note=pane.locator('[data-item-caster-grant-baseline]');
     if(skill){
      await note.waitFor();
      assert.equal(await note.count(),1,id);
      assert.equal(await note.innerText(),'Base skill level: '+level+' · 1.0.0c game files ↗');
      assert.equal(await note.locator('a').getAttribute('href'),'https://vaal.tools/items/staff_'+slug+'_staff/');
      assert.match(await note.locator('..').innerText(),new RegExp('^'+skill));
      assert.equal(await pane.locator('dt').filter({hasText:/^Granted skill$/}).count(),1);
      const required=pane.locator('dt').filter({hasText:/^Required level$/});
      assert.equal(await required.count(),1);
      assert.equal(await required.evaluate(el=>el.nextElementSibling.textContent),String(equip));
     }else assert.equal(await note.count(),0,id);
    }
   }finally{await p.close();}
  }
 }finally{await b.close();}
 console.log('PASS: 5 exact regular Staff labels, 3 variant/neighbor negatives at 390/1920.');
})().catch(e=>{console.error(e);process.exitCode=1});
