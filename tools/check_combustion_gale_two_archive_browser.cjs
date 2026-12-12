'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const data={
  "1.0.0.2": {
    "p100-sup-new-combustion": {
      "entity": "Combustion",
      "anchor_version": "1.0.0",
      "sources": [
        "bases",
        "gems",
        "gem-effects",
        "effects",
        "statsets",
        "stats",
        "gem-text"
      ],
      "notes": [
        [
          "Added Fire buff duration",
          "Killing enemies Ignited by supported skills grants added Fire Damage to Attacks for 8 seconds. Only the duration is shown here."
        ]
      ],
      "tables": []
    }
  },
  "0.5.5.10": {
    "p100-sup-2": {
      "entity": "Armour Explosion",
      "anchor_version": "1.0.0",
      "sources": [
        "repoe-identity",
        "repoe-stats"
      ],
      "notes": [
        [
          "Triggered Armour Explosion",
          "The linked explosion has a 1.4-metre base radius, converts 100% of its Physical Damage to Fire, and deals 30% of Default Attack Damage. These are the explosion’s numbers, not those of the supported skill."
        ]
      ],
      "tables": []
    },
    "p100-support-review-arbiter-s-reach": {
      "entity": "Arbiter's Reach",
      "anchor_version": "1.0.0",
      "sources": [
        "repoe-identity",
        "repoe-stats"
      ],
      "notes": [
        [
          "Guard duration",
          "The Guard granted to allies in your Presence while a supported skill is active lasts 4 seconds. Only the duration is shown here."
        ]
      ],
      "tables": []
    }
  },
  "inline": {
    "p100-sup-new-lundara-s-gale": [
      "Gale’s Twisters",
      "Gale’s Twisters last 2 seconds. Twisters fired from the same trigger can hit the same target no more than once every 0.66 seconds."
    ]
  }
};
const sales={};
(async()=>{
 const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [390,1440]){
   for(const [build,rows] of Object.entries(data).filter(([k])=>k!=='inline')){
    const p=await browser.newPage({viewport:{width,height:800},reducedMotion:'reduce'});
    p.setDefaultTimeout(12000);
    await p.route('**/*',r=>r.request().url().startsWith(base)&&!['image','font','media'].includes(r.request().resourceType())?r.continue():r.abort());
    p.on('response',r=>{if(r.url().includes('/data/client-numerics/')){assert.equal(r.status(),200);sales[r.url()]=true;}});
    for(const [id,r] of Object.entries(rows)){
     await p.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
     const row=p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
     const d=row.locator('details[data-client-build="'+build+'"]');
     const sum=d.locator('summary');
     await sum.waitFor();
     assert.equal(await d.getAttribute('open'),null);
     await sum.click();
     await d.locator('[data-client-content] p').first().waitFor();
     const txt=await d.innerText();
     assert.match(txt,build==='0.5.5.10'?/These are not 1\.0 values/:/Observed in GGG’s 1\.0\.0\.2 client files/);
     for(const [label,value] of r.notes) assert.ok(txt.includes(label+': '+value),id);
     if(build==='0.5.5.10'){
      assert.match(await d.getByRole('link',{name:'Numerical data'}).getAttribute('href'),/1905f2adc28e07848cb925605c24e2c8bbf82197\/data\/skills\.json$/);
      if(id==='p100-support-review-arbiter-s-reach')await row.locator('details[data-client-build="1.0.0.2"]').waitFor();
     }
     if(id==='p100-sup-new-lundara-s-gale')assert.equal(await d.getByRole('link',{name:'English Gale skill description'}).getAttribute('href'),'https://patch-poe2.poecdn.com/1.0.0.2/Bundles2/Folders/data/34/statdescriptions.bundle.bin');
    }
    if(build==='1.0.0.2'){
     const id='p100-sup-new-lundara-s-gale', inline=data.inline[id];
     await p.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
     const d=p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"] details.client-observation').filter({hasText:'Observed in client build 1.0.0.2'});
     await d.locator("summary").waitFor();
     assert.equal(await d.count(),1);
     await d.locator('summary').click();
     assert.match(await d.innerText(),/Trigger Gale every 2\.5 seconds/);
     assert.ok((await d.innerText()).includes(inline[0]+': '+inline[1]));
     assert.equal(await d.getByRole('link',{name:'English Gale skill description'}).getAttribute('href'),'https://patch-poe2.poecdn.com/1.0.0.2/Bundles2/Folders/data/34/statdescriptions.bundle.bin');
    }
    await p.close();
   }
   console.log('PASS',engine,width,'two current and two historical numeric cards, separate scopes and pinned sources');
  }
  assert.ok(Object.keys(sales).length>=2);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
