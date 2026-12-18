'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'), e=process.env.GUIDE_BROWSER||'chromium';
const url=new URL('/',process.argv[2]).href, baseline=process.argv[3] ? new URL('/',process.argv[3]).href : null;
const authority=Object.assign({},...['sceptre','staff','wand'].map(slot=>
 JSON.parse(fs.readFileSync(path.join(__dirname,'../docs/poe2/data','eligible-ordinary-'+slot+'-grants-1.0.0c.json'),'utf8')).records));
assert.equal(Object.keys(authority).length,25);
const levels=pane=>pane.locator('dt').evaluateAll(ds=>ds.filter(d=>/^(Required level|Strength required|Dexterity required|Intelligence required|Base Spirit)$/.test(d.textContent)).map(d=>[d.textContent,d.nextElementSibling?.textContent]));
(async()=>{const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [390,1920]){
  const p=await b.newPage({viewport:{width,height:900}});p.setDefaultTimeout(12000);
  await p.route('**/*',r=>[url,baseline].some(base=>base&&r.request().url().startsWith(base))?r.continue():r.abort());
  const detail=async(base,id,name)=>{
   await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
   const pane=p.getByRole('region',{name:name+' item details',exact:true});await pane.waitFor();
   await pane.getByText('Loading item details…',{exact:true}).waitFor({state:'hidden'});
   await pane.getByRole('heading').nth(1).waitFor();
   return pane;
  };
  for(const [id,r] of Object.entries(authority)){
   const name=r.item_base.name, skill=r.item_base_inherent_skill;
   let old=null;
   if(baseline){
    const before=await detail(baseline,id,name);
    assert.equal(await before.locator('[data-item-caster-grant-baseline]').count(),0,id);
    old=await levels(before);
   }
   const pane=await detail(url,id,name),note=pane.locator('[data-item-caster-grant-baseline]');
   await note.waitFor();assert.equal(await note.count(),1,id);
   assert.equal(await note.innerText(),'Base skill level: '+skill.granted_skill_level+' · 1.0.0c game files ↗',id);
   assert.equal(await note.locator('a').getAttribute('href'),r.source_url,id);
   assert.equal(await note.evaluate(n=>n.parentElement.firstChild.textContent),skill.granted_skill_name,id);
   assert.equal(await pane.locator('dt').filter({hasText:/^Granted skill$/}).count(),1,id);
   if(old!==null)assert.deepEqual(await levels(pane),old,id);
  }
  for(const [id,name] of [['base:shrine-sceptre:regular','Shrine Sceptre'],['base:offering-wand:regular','Offering Wand'],['unique:the-searing-touch:regular','The Searing Touch'],['unique:dusk-vigil:regular','Dusk Vigil'],['unique:the-dark-defiler:regular','The Dark Defiler']]){
   const pane=await detail(url,id,name);
   assert.equal(await pane.locator('[data-item-caster-grant-baseline]').count(),0,id);
  }
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await p.close();console.log('PASS',e,width,'25 exact ordinary records, five negatives, historical and equip unchanged'+(baseline?' (exact A/B)':''));
 }}finally{await b.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
