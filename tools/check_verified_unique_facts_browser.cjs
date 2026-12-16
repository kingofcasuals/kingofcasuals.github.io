'use strict';
const assert=require('node:assert/strict');
const mode=process.env.GUIDE_BROWSER||'chromium';
const { [mode]:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {readFileSync,existsSync}=require('node:fs');
const {createHash}=require('node:crypto');
const sourcePath=require.resolve('../docs/poe2/data/item-current-unique-facts.json');
const source=readFileSync(sourcePath);
const authored=JSON.parse(source);
const sha=createHash('sha256').update(source).digest('hex');
const pinned={
 'ec33a56f7270d5ee6294449c7423f20e53bdc58130e5a02411038f4818bc28df':[112,184],
 '03adfcb1d1ffa73899036959d91587122d31254380e4d0557f14c79be826f264':[108,176],
 'ce7d9adcb33332c9269ff6978e2cb01f80597253e919daba569aa9ac99e915fe':[109,179],
 'ee87aead8517209fb6bc927c4c30cb9d9e60ff888cf2cc52253b6e30ff8561ce':[113,187]
};
assert.ok(Object.hasOwn(pinned,sha),'unreviewed verified-fact corpus '+sha);
assert.equal(Object.keys(authored).length,pinned[sha][0],'exact pinned card count');
assert.equal(Object.values(authored).reduce((n,row)=>n+row.facts.length,0),pinned[sha][1],'exact pinned verified fact count');
const bridgePath=require('node:path').join(require('node:path').dirname(sourcePath),'item-current-armour-bridges-v2.json');
// Bridge evidence has its own exact release pin; the number of unrelated fact cards is not its version.
const bridgePins={
 'ec33a56f7270d5ee6294449c7423f20e53bdc58130e5a02411038f4818bc28df':'9d092faf1d545fbc69c39593d4d5eb018134a40d51f52179e2454f8f1e628de5',
 'ee87aead8517209fb6bc927c4c30cb9d9e60ff888cf2cc52253b6e30ff8561ce':'9d092faf1d545fbc69c39593d4d5eb018134a40d51f52179e2454f8f1e628de5'
};
const bridgeSource=existsSync(bridgePath)?readFileSync(bridgePath):null;
assert.equal(bridgeSource&&createHash('sha256').update(bridgeSource).digest('hex'),bridgePins[sha]||null,'exact release armour bridge file');
const bridges=bridgeSource?JSON.parse(bridgeSource):{};
assert.deepEqual(Object.keys(bridges).sort(),bridgeSource?[
 'unique:couture-of-crimson:regular','unique:deidbell:regular','unique:necromantle:regular','unique:snakebite:regular'
]:[],'exact release armour bridge identities');
for(const [id,bridge] of Object.entries(bridges))assert.deepEqual(authored[id]?.facts,[bridge.approved_projection],id+' pinned fact equals approved bridge');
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
    if(Object.hasOwn(bridges,id)){
     const approved=bridges[id].approved_projection;
     const line=pane.locator('[data-current-armour-v2] [data-armour-bridge-line]');
     await line.waitFor();
     assert.deepEqual(p.facts,[approved],id+' same verified armour tuple');
     assert.equal(await line.getAttribute('data-armour-bridge-line'),approved.text,id);
     assert.equal(await line.getAttribute('data-unique-modifier-kind'),approved.kind,id);
     assert.equal(await line.getByRole('link',{name:'Named item source ↗'}).getAttribute('href'),approved.current_source,id);
     assert.equal(await line.getByRole('link',{name:'Path of Building reference ↗'}).getAttribute('href'),approved.reference_source,id);
     assert.equal(await pane.locator('[data-unique-verified-facts]').count(),0,id);
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+' overflow');
     continue;
    }
    const need=p.facts.find(f=>f.kind==='required_level');
    const newSection=pane.locator(need?'[data-current-unique-reference]':'[data-unique-verified-facts], [data-current-unique-profile]:has([data-unique-verified-modifiers], [data-unique-verified-base-implicits])');
    await newSection.getByRole('heading',{name:'Current stats',exact:true}).waitFor();
    assert.equal(await newSection.count(),1,id);
    if(need){
     const level=newSection.locator('[data-unique-verified-level]');
     assert.match(await level.innerText(),new RegExp('Required level: '+need.level+'\\b'),id);
     assert.equal(await level.locator('a').getAttribute('href'),need.current_source,id);
    }
    const explicit=p.facts.filter(f=>f.kind!=='required_level'&&!isBase(f));
    const implicit=p.facts.filter(isBase);
    for(const [selector,facts] of [['[data-unique-verified-modifiers]',explicit],['[data-unique-verified-base-implicits]',implicit]]){
     const list=newSection.locator(selector);
     assert.equal(await list.count(),facts.length?1:0,id+' exact scope '+selector);
     assert.deepEqual(await list.locator('li').evaluateAll(rows=>rows.map(x=>[x.textContent,x.dataset.uniqueModifierKind])),
      facts.map(f=>[normalize(f.text),f.kind]),id+' exact values and kind '+selector);
     if(facts.length)assert.deepEqual(await list.locator('+ p.item-detail-source a').evaluateAll(links=>links.map(x=>x.href)),
      [...new Set(facts.map(f=>f.current_source))],id+' exact source group '+selector);
    }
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
   if(!Object.hasOwn(authored,'unique:rathpith-globe:regular')){
    await page.goto(base+'#item='+encodeURIComponent('unique:rathpith-globe:regular'));
    const pane=page.getByRole('region',{name:'Rathpith Globe item details',exact:true});
    const conflict=pane.locator('[data-rathpith-life-cost-conflict]');
    await conflict.waitFor();
    assert.equal(await pane.locator('[data-unique-verified-facts]').count(),0);
    const patch=pane.locator('dd').filter({has:page.getByRole('link',{name:'Read official source ↗'})});
    assert.match((await patch.allTextContents()).join(' '),/1% increased Spell Critical Hit Chance/);
    assert.match((await patch.allTextContents()).join(' '),/7% increased Spell Damage/);
    assert.doesNotMatch(await pane.innerText(),/3% increased Spell Critical Hit Chance per 100 maximum Life|6% increased Spell Damage per 100 maximum Life/i);
    assert.match(await conflict.innerText(),/sources disagree.*extra 6%.*7% for the grouped Vaal Cultivation modifier/);
    assert.equal(await conflict.getByRole('link').getAttribute('href'),'https://vaal.tools/uniques/rathpith_globe/');
   }
   console.log('PASS',mode,width,picked.length,'targeted exact item cards; old Crown/Headhunter controls');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
