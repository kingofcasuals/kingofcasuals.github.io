const assert=require('node:assert/strict');
const browserType=require(process.env.PLAYWRIGHT_MODULE || 'playwright')[process.env.GUIDE_BROWSER || 'chromium'];
const url=process.argv[2] || process.env.GUIDE_URL || 'http://127.0.0.1:8976/';
const rows=[
 ['base:gelid-staff:regular','Gelid Staff','Freezing Shards',1,'gelid',2],
 ['base:voltaic-staff:regular','Voltaic Staff','Lightning Bolt',1,'voltaic',2],
 ['base:pyrophyte-staff:regular','Pyrophyte Staff','Solar Orb',5,'pyrophyte',16],
 ['base:dark-staff:regular','Dark Staff','Dark Pact',14,'dark',61],
 ['base:roaring-staff:regular','Roaring Staff','Unleash',12,'roaring',49],
 ['base:stoic-sceptre:regular','Stoic Sceptre','Discipline',2,'stoic',null,'sceptre'],
 ['base:galvanic-wand:regular','Galvanic Wand','Galvanic Field',7,'galvanic',25,'wand','46'],
 ['base:attuned-wand:regular','Attuned Wand','Mana Drain',1,'attuned',2,'wand',null],
 ['base:siphoning-wand:regular','Siphoning Wand','Power Siphon',4,'siphoning',11,'wand','23'],
 ['base:acrid-wand:regular','Acrid Wand','Decompose',9,'acrid',33,'wand','60'],
 ['base:critical-wand:regular','Critical Wand','Chaos Bolt',13,'critical',54,'wand','96'],
 ['base:torture-wand:regular','Torture Wand','Chaos Bolt',12,'torture',49,'wand','87'],
 ['base:withered-wand:regular','Withered Wand','Chaos Bolt',1,'withered',null,'wand',null],
 ['unique:cursecarver:regular','Cursecarver'],
 ['base:rending-staff:regular','Rending Staff','Soul Rend',9,'rending','same-display'],
 ['base:shrine-sceptre:regular','Shrine Sceptre'],
 ['unique:sacred-flame:regular','Sacred Flame'],
 ['base:voltaic-trap:regular','Voltaic Trap'],
 ['unique:dusk-vigil:regular','Dusk Vigil'],
 ['unique:sylvan-s-effigy:regular',"Sylvan's Effigy"],
 ['base:offering-wand:regular','Offering Wand','Exsanguinate',10,'offering',38,'wand','68']
];
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [390,1920]){
   const p=await b.newPage({viewport:{width,height:900}});
   try{
    await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
    for(const [id,name,skill,level,slug,equip,family='staff',displayInt] of rows){
     await p.goto(url+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
     const pane=p.getByRole('region',{name:name+' item details',exact:true});
     await pane.waitFor();
     await pane.getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});
     const note=pane.locator('[data-item-caster-grant-baseline]'), shrine=pane.locator('[data-shrine-ordinary-grant-level]');
     if(id==='base:shrine-sceptre:regular'){
      await shrine.waitFor();
      assert.equal(await shrine.count(),1);
      assert.equal(await shrine.evaluate(n=>n.parentElement.firstChild.textContent),'Purity of Fire, Purity of Ice or Purity of Lightning (one per variant)');
      assert.equal(await shrine.evaluate(n=>n.firstChild.textContent),'Base skill level: 7 on each variant · 1.0.1 game files: ');
      assert.deepEqual(await shrine.locator('a').evaluateAll(els=>els.map(a=>[a.innerText,a.href])),
       ['Fire','Ice','Lightning'].map((s,i)=>['Purity of '+s+' ↗','https://vaal.tools/items/sceptre_shrine_sceptre_'+(2250+i)+'/']));
      assert.equal(await shrine.locator('a[href*="sceptre_shrine_sceptre_224"]').count(),0);
      assert.equal(await shrine.locator('a[href*="sceptre_shrine_sceptre_2260"]').count(),0);
      const equip=pane.locator('dt').evaluateAll(ds=>ds.map(d=>[d.textContent,d.nextElementSibling.textContent]));
      const values=await equip;
      for(const [k,v] of [['Strength required','17'],['Intelligence required','38'],['Base Spirit','100']])
       assert.ok(values.some(([n,x])=>n===k&&x===v),JSON.stringify(values));
      const requirements=pane.locator('[data-normal-equip-requirement]');await requirements.waitFor();
      assert.match(await requirements.innerText(),/^Requires level 26 · /);
      assert.deepEqual(await requirements.locator('a').evaluateAll(els=>els.map(x=>x.href)),
       ['','-2','-3'].map(end=>'https://pathofmuffins.com/items/shrine-sceptre'+end));
      assert.doesNotMatch(await shrine.innerText(),/Impurity|Required level/i);
      assert.equal(await note.count(),0,id);
     }else assert.equal(await shrine.count(),0,id);
     if(skill){
      await note.waitFor();
      assert.equal(await note.count(),1,id);
      assert.equal(await note.innerText(),'Base skill level: '+level+' · 1.0.0c game files ↗');
      assert.equal(await note.locator('a').getAttribute('href'),'https://vaal.tools/items/'+family+'_'+slug+'_'+family+'/');
      assert.match(await note.locator('..').innerText(),new RegExp('^'+skill));
      assert.equal(await pane.locator('dt').filter({hasText:/^Granted skill$/}).count(),1);
      const required=pane.locator('dt').filter({hasText:/^Required level$/});
      if(equip==='same-display'){
       assert.equal(await pane.locator('a[href="https://pathofexile2.com/community/post/683#:~:text=New%20Skill%3A%20Soul%20Rend"]').first().count(),1,id);
      }else if(equip!==null){
       assert.equal(await required.count(),1);
       assert.equal(await required.evaluate(el=>el.nextElementSibling.textContent),String(equip));
       if(family==='wand'){
        const intelligence=pane.locator('dt').filter({hasText:/^Intelligence required$/});
        if(displayInt===null)assert.equal(await intelligence.count(),0,id);
        else assert.equal(await intelligence.evaluate(e=>e.nextElementSibling.textContent),displayInt,id);
       }
      }else{
       assert.equal(await required.count(),0,'A skill grant must not imply an equip requirement');
       if(family==='sceptre'){
        const measure=label=>pane.locator('dt').filter({hasText:new RegExp('^'+label+'$')}).evaluate(e=>e.nextElementSibling.textContent);
        assert.equal(await measure('Intelligence required'),'12');
        assert.equal(await measure('Base Spirit'),'100');
       }else assert.equal(await pane.locator('dt').filter({hasText:/^Intelligence required$/}).count(),0,id);
      }
     }else{
      if(id==='unique:sylvan-s-effigy:regular')await pane.getByText(/Discipline/).first().waitFor();
      if(id==='unique:cursecarver:regular')await pane.getByText(/Decompose/).first().waitFor();
      assert.equal(await note.count(),0,id);
     }
    }
   }finally{await p.close();}
  }
 }finally{await b.close();}
 console.log('PASS: 15 exact regular caster labels, grouped Shrine alternatives and 5 variant/neighbor negatives at 390/1920.');
})().catch(e=>{console.error(e);process.exitCode=1});
