'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const seeds=require('../docs/poe2/data/item-catalogue-1.0.0.json').items;
const stats=require('../docs/poe2/data/item-properties-1.0.json');
const labels=new Set(['Armour','Evasion','Energy Shield','Base variant']);
const id=name=>'base:'+name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+':regular';
const witness={
 "Rusted Cuirass":[["Armour","45"]],
 "Ascetic Garb":[["Base variant","176 Evasion · 57 Energy Shield"],["Base variant","197 Evasion · 63 Energy Shield"]],
 "Primal Markings":[["Evasion","268"],["Energy Shield","82"]],
 "Grasping Mail":[["Armour","182"],["Evasion","165"],["Energy Shield","50"]],
 "Falconer's Jacket":[["Evasion","248"],["Energy Shield","76"]],
};
const fixtures=Object.entries(seeds).filter(([key,r])=>r.kind==='base'&&r.slot==='Body armour'&&
 r.variant==='regular'&&stats[key]?.length&&stats[key].every(([label])=>labels.has(label)));
const removed=['Elegant Plate','Layered Vest','Shrouded Mail'];
assert.equal(fixtures.length,99);
assert.equal(Object.values(seeds).filter(r=>r.kind==='base'&&r.slot==='Body armour'&&r.variant==='regular').length,131);
for(const [name,rows] of Object.entries(witness))assert.deepEqual(stats[id(name)].map(x=>x.slice(0,2)),rows);
for(const name of removed)assert.equal(seeds[id(name)],undefined);
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(14000);
   const offsite=[];
   await p.route('**/*',r=>{
    if(r.request().url().startsWith(base))return r.continue();
    offsite.push(r.request().url());
    return r.abort();
   });
   const details=name=>p.getByRole('button',{name:'Details for '+name,exact:true});
   const panel=name=>p.getByRole('region',{name:name+' item details',exact:true});
   await p.goto(base+'#items');
   const search=p.getByRole('textbox',{name:'Search item catalogue',exact:true});
   for(const q of ['Rusted Cuirass','rusted cuirass armour']){
    await search.fill(q);
    await details('Rusted Cuirass').waitFor();
    assert.equal(await details('Rusted Cuirass').getAttribute('data-item-id'),id('Rusted Cuirass'));
   }
   await details('Rusted Cuirass').press('Enter');
   await panel('Rusted Cuirass').locator('[data-reviewed-properties]').waitFor();
   const rows=width===390?fixtures:fixtures.filter(([,r])=>r.name in witness);
   for(const [key,{name}] of rows){
    await p.goto(base+'#item='+encodeURIComponent(key));
    const detail=panel(name), section=detail.locator('[data-reviewed-properties]');
    const link=section.getByRole('link',{name:'PoE2DB ↗',exact:true});
    await link.waitFor();
    assert.equal(await link.getAttribute('href'),stats[key][0][2]);
    assert.equal(await link.getAttribute('target'),'_blank');
    assert.equal(await section.locator('a').count(),1);
    assert.deepEqual(await section.locator('dl dt, dl dd').allTextContents(),stats[key].flatMap(a=>a.slice(0,2)));
    assert.equal(await detail.locator('dt').getByText(/^(Required level|Drop level|Runic Ward|Intelligence required)$/i).count(),0);
    assert.equal(await detail.locator('.item-catalogue-art img,.item-catalogue-art iframe').count(),0);
    await link.focus();
    assert.equal(await link.evaluate(a=>document.activeElement===a),true);
   }
   for(const name of removed){
    const hold=Object.entries(seeds).find(([,r])=>r.name===name&&r.filter_notices?.some(f=>f.type==='removed'));
    assert.ok(hold,name+' missing original official removal');
    await p.goto(base+'#item='+encodeURIComponent(hold[0]));
    const detail=panel(name);
    await detail.getByText(/filter notice lists this name as removed/).waitFor();
    assert.equal(await detail.locator('a[href^="https://pathofexile2.com/news/1420"]').count(),1);
    assert.equal(await detail.locator('[data-reviewed-properties]').count(),0);
   }
   assert.deepEqual(offsite,[]);
   await p.goto(base+'#item='+encodeURIComponent(id('Tournament Mail')));
   const tournament=panel('Tournament Mail');
   await tournament.getByText('Fire variant',{exact:true}).waitFor();
   await tournament.getByText('Cold variant',{exact:true}).waitFor();
   await tournament.getByText('Lightning variant',{exact:true}).waitFor();
   await p.goto(base+'#item='+encodeURIComponent(id('Attuned Focus')));
   await panel('Attuned Focus').locator('[data-item-base-observation]').getByText('49',{exact:true}).waitFor();
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   console.log('PASS',engine,width,rows.length,'exact body armour cards; Ascetic pairs, GGG removals, existing Tournament/Focus');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
