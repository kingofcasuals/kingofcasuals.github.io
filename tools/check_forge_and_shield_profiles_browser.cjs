'use strict';
const fs=require('node:fs'), assert=require('node:assert/strict');
const {resolve}=require('node:path');
const dir=resolve(__dirname,'..');
const { [process.env.GUIDE_BROWSER||'chromium']:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const input=JSON.parse(fs.readFileSync(dir+'/docs/poe2/data/item-range-observations.json'));
const factData=JSON.parse(fs.readFileSync(dir+'/docs/poe2/data/item-current-unique-facts.json'));
const shield=['lycosidae','rise-of-the-phoenix','alkem-eira','chernobog-s-pillar'].map(x=>'unique:'+x+':regular');
const checks=[
 ...Object.entries(input.current_forged_equipment.items).map(([id,p])=>[id,p,'forge']),
 ...shield.map(id=>[id,factData[id],'shield'])
];
(async()=>{
 const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   for(const [id,w,k] of checks){
    const p=await b.newPage({viewport:{width,height:860},reducedMotion:'reduce'});
    p.setDefaultTimeout(10000);
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    try{
     await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
     const pane=p.getByRole('region',{name:(k==='forge'?w.display_name:w.name)+' item details',exact:true});
     const sub=pane.locator(k==='forge'?'[data-item-forged-equipment]':'[data-unique-verified-modifiers]');
     await sub.waitFor();
     const t=await sub.innerText();
     if(k==='forge'){
      assert.ok(t.includes('Equipment · 1.0.0.4'),id);
      assert.equal(await sub.getByRole('link',{name:'Equipment source ↗'}).getAttribute('href'),w.source,id);
      for(const effect of (w.built_in_modifiers||[]).concat(w.native_damage_components||[])){
       assert.equal(await sub.getByText(effect,{exact:true}).count(),1,id+' '+effect);
      }
      assert.ok(!t.includes('Drops from')&&!t.includes('guaranteed'),id);
     }else{
      for(const {text} of w.facts)assert.equal(await sub.getByText(text,{exact:true}).count(),1,id+' '+text);
      assert.ok(!(await pane.innerText()).includes('15–30% of Damage Blocked Recouped as Mana')||id!=='unique:alkem-eira:regular');
     }
     assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+' overflow');
     assert.equal(new URL(p.url()).hash,'#item='+encodeURIComponent(id));
    }finally{await p.close();}
   }
   console.log('PASS',process.env.GUIDE_BROWSER||'chromium',width,checks.length);
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
