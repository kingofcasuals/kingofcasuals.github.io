'use strict';
const assert=require('node:assert/strict'), e=process.env.GUIDE_BROWSER||'chromium';
const { [e]:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href,width=Number(process.argv[3])||390;
const q=require('../docs/poe2/data/item-canonical-slot-confirmations.json');
const six=['ancestral-commander','belmund-s-bandolier','conqueror-s-demand','seven-league-step','the-hallowed-monarch','requiem','zalatl-s-ire','gatecrasher','shattered-moon'];
(async()=>{
 const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const [id,slot] of [...six.map(n=>{const id='unique:'+n+':regular';return [id,q.slots[id]]}),...Object.entries(q.holds)]){
   const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   try{
    const errs=[];page.on('pageerror',err=>errs.push(err.message));
    await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    await page.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
    const contact=page.getByRole('button',{name:'Details for '+slot.name,exact:true});
    await contact.waitFor({timeout:24000});
    const meta=contact.locator('xpath=ancestor::article[1]').locator('.item-result-meta').first();
    const line=await meta.innerText();
    assert.equal(line.split(' · ').includes(slot.verifiedCanonical),Boolean(slot.verifiedCanonical),id);
    const pane=page.getByRole('region',{name:slot.name+' item details',exact:true});
    await pane.getByRole('heading',{name:slot.name+' item details',exact:true}).waitFor({timeout:24000});
    assert.equal(await contact.getAttribute('data-item-id'),id);
    if(id==='unique:belmund-s-bandolier:regular'){
     const shown=pane.locator('[data-unique-roll-source]');await shown.waitFor({timeout:15000});
     assert.match(await shown.innerText(),/Bolts loaded by Ammunition Skills: 100–150% increased/);
     assert.equal(await shown.locator('a').getAttribute('href'),'https://poe2db.tw/us/Conquerors_of_Wraeclast_uniques#:~:text=Belmund%27s%20Bandolier');
    }
    if(id==='unique:requiem:regular')assert.equal(await pane.locator('[data-current-item-reference]').count(),0,id+' no direct skill-as-item proof');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errs,[]);
    console.log('PASS',e,width,id,line);
   }finally{await page.close();}
  }
 }finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
