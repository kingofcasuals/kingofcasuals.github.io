'use strict';
const assert=require('node:assert/strict');
const mode=process.env.GUIDE_BROWSER||'chromium';
const { [mode]:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const authored=require('../docs/poe2/data/item-current-unique-facts.json');
assert.equal(Object.keys(authored).length,70,'exact 70-card validation scope');
assert.equal(Object.values(authored).reduce((n,row)=>n+row.facts.length,0),93,'exact 93 verified facts');
const base=new URL('/',process.argv[2]).href;
const canaries=new Set(['unique:beyond-reach:regular','unique:the-anvil:regular','unique:revered-resin:regular',
  'unique:redemption:regular','unique:serpent-s-egg:regular','unique:candlemaker:regular','unique:atziri-s-step:regular','unique:carnage-heart:regular']);
const normalize=s=>s.replace(/(\d)-(\d)/g,'$1–$2');
const isBase=f=>f.scope==='base_implicit';
(async()=>{
 const browser=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   page.setDefaultTimeout(13000);
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await page.goto(base+'#items');await page.getByRole('button',{name:'Show items',exact:true}).waitFor();
   const picked=Object.entries(authored).filter(([id])=>width===390||canaries.has(id));
   for(const [id,p] of picked){
    await page.goto(base+'#item='+encodeURIComponent(id));
    const pane=page.getByRole('region',{name:p.name+' item details',exact:true});
    const need=p.facts.find(f=>f.kind==='required_level');
    const newSection=pane.locator(need?'[data-current-unique-reference]':'[data-unique-verified-facts]');
    await newSection.getByRole('heading',{name:'Current stats',exact:true}).waitFor();
    assert.equal(await newSection.count(),1,id);
    if(need){
     const level=newSection.locator('[data-unique-verified-level]');
     assert.match(await level.innerText(),new RegExp('Required level: '+need.level+'\\b'),id);
     assert.equal(await level.locator('a').getAttribute('href'),need.current_source,id);
    }
    const explicit=p.facts.filter(f=>f.kind!=='required_level'&&!isBase(f));
    const implicit=p.facts.filter(isBase);
    assert.deepEqual(await newSection.locator('[data-unique-verified-modifiers] li').allTextContents(),explicit.map(f=>normalize(f.text)),id);
    assert.deepEqual(await newSection.locator('[data-unique-verified-base-implicits] li').allTextContents(),implicit.map(f=>normalize(f.text)),id);
    if(implicit.length)assert.equal(await newSection.getByRole('heading',{name:'Implicits (built into the base)',exact:true}).count(),1,id);
    if(id==='unique:carnage-heart:regular')assert.match(await pane.innerText(),/replaces the old increased amount of Life Leeched modifier/);
    if(id==='unique:serpent-s-egg:regular')assert.match(await pane.innerText(),/1,000 monsters/);
    if(id==='unique:atziri-s-step:regular')assert.match(await newSection.innerText(),/Cannot be Light Stunned by Deflected Hits/);
    if(id==='unique:redemption:regular')assert.match(await pane.innerText(),/Gain 1 Explosive Rhythm every 1–2 times/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+' overflow');
   }
   for(const [id,name] of [['unique:crown-of-the-victor:regular','Crown of the Victor'],['unique:headhunter:regular','Headhunter']]){
    await page.goto(base+'#item='+encodeURIComponent(id));
    const pane=page.getByRole('region',{name:name+' item details',exact:true});
    await pane.getByRole('heading',{name:'Current stats',exact:true}).waitFor();
    assert.equal(await pane.locator('[data-unique-verified-facts],[data-unique-verified-level]').count(),0,id);
    assert.equal(await pane.locator('[data-current-unique-patch]').count(),1,id);
   }
   console.log('PASS',mode,width,picked.length,'targeted exact item cards; old Crown/Headhunter controls');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
