'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const all=require('../docs/poe2/data/item-current-unique-profiles.json');
const {items}=require('../docs/poe2/data/item-catalogue-1.0.0.json');
const refs=Object.entries(all).filter(([,spec])=>spec.evidence==='pob_repoe');
assert.equal(refs.length,93);
assert.equal(Object.keys(all).length,95);
const poppet='unique:the-flesh-poppet:regular';
const focus=new Set([poppet,'unique:the-smiling-knight:regular','unique:wings-of-caelyn:regular','unique:prayers-for-rain:regular','unique:greymake:regular','unique:bursting-decay:regular']);
const neg=[['unique:prism-guardian:regular','Prism Guardian'],['unique:liminal-coil:regular','Liminal Coil'],['unique:silks-of-veneration:regular','Silks of Veneration'],['unique:grip-of-kulemak:regular','Grip of Kulemak']];
const normalize=s=>s.replace(/(\d)-(\d)/g,'$1–$2');
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(14000);
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#items');
   await p.getByRole('button',{name:'Show items',exact:true}).waitFor();
   const region=name=>p.getByRole('region',{name:name+' item details',exact:true});
   const subset=width===390?refs:refs.filter(([id])=>focus.has(id));
   assert.ok(subset.length>=3);
   for(const [id,v] of subset){
    await p.goto(base+'#item='+encodeURIComponent(id));
    const pane=region(v.name), section=pane.locator('[data-current-unique-reference]');
    await section.getByRole('heading',{name:'Current stats',exact:true}).waitFor();
    const src=section.getByRole('link',{name:'Path of Building reference ↗',exact:true});
    const expected='https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.26.0/src/Data/Uniques/'+v.pob_file+'#L'+v.source_lines[0]+'-L'+v.source_lines[1];
    assert.equal(await src.getAttribute('href'),expected);
    assert.equal(await section.count(),1);
    const expectedModifiers=v.stats.map(([kind,text])=>[kind,normalize(text),null]);
    if(id===poppet){
     const index=v.stats.findIndex(line=>line[2]===22);
     assert.ok(index>=0);
     assert.deepEqual(v.stats.slice(index,index+3),[
      ['fixed_effect','Copy a random Modifier from each enemy in your Presence when',22],
      ['fixed_effect','you Shapeshift to an Animal form',23],
      ['fixed_numeric','Modifiers gained this way are lost after 30 seconds or when you next Shapeshift',24],
     ]);
     expectedModifiers.splice(index,2,['fixed_effect','Copy a random Modifier from each enemy in your Presence when you Shapeshift to an Animal form','22–23']);
    }
    const renderModifiers=section.locator('[data-unique-modifier-kind]');
    assert.deepEqual(await renderModifiers.evaluateAll(rows=>rows.map(x=>[
     x.dataset.uniqueModifierKind,x.textContent,x.getAttribute('data-unique-modifier-source-lines'),
    ])),expectedModifiers,v.name);
    const visible=await section.innerText();
    const gates=Object.entries(v.base_equip||{}).map(([key,value])=>{
     assert.ok(Number.isInteger(value)&&value>0,v.name+' '+key);
     return key==='level'?'level '+value:value+' '+key[0].toUpperCase()+key.slice(1);
    });
    const actual=visible.match(/Base requirements: ([^·\n]+)/)?.[1].trim().split(', ')||[];
    assert.deepEqual(actual.sort(),gates.sort(),v.name+' base requirements');
    if(id==='unique:the-smiling-knight:regular')assert.match(visible,/Base requirements: level 26, 22 Strength, 22 Dexterity/);
    if(v.unique_equip_level)assert.ok(visible.includes('Unique equip level: '+v.unique_equip_level[0]),v.name);
    assert.doesNotMatch(visible,/\b(?:0 (?:Strength|Dexterity|Intelligence)|undefined)\b/);
    assert.equal(await pane.locator('[data-reviewed-properties] dd,[data-reviewed-properties] li').count(),0,v.name+' duplicate stats');
    assert.equal(await pane.locator('[data-current-unique-patch]').count(),0,v.name);
    const older=pane.locator('[data-item-older-sources]');
    const summary=older.locator(':scope > summary');
    assert.equal(await older.count(),1,v.name);
    assert.equal(await summary.innerText(),'Older sources (0.5.5)',v.name);
    assert.equal(await older.getAttribute('open'),null,v.name);
    assert.equal(await older.getByRole('link').count(),0,v.name+' archive links exposed by default');
    assert.equal(await pane.getByText(/^Historical record\. This 0\.5\.5 source verifies/).count(),0,v.name);
    if(id==="unique:atsak-s-sight:regular"){
     const patch=pane.locator('[data-patch100b]');
     assert.ok(await patch.isVisible());
     assert.match(await patch.innerText(),/Removed an unintended granted skill/);
     assert.equal(await older.locator('[data-patch100b]').count(),0);
    }
    if(id==='unique:wings-of-caelyn:regular'){
     assert.ok(await summary.evaluate(el=>el.getBoundingClientRect().height>=44));
     await summary.press('Enter');
     assert.ok(await summary.evaluate(el=>el===document.activeElement));
     assert.notEqual(await older.getAttribute('open'),null);
     const links=older.getByRole('link'), evidence=items[id].identity_evidence;
     assert.deepEqual(await links.evaluateAll(a=>a.map(x=>x.href)),[evidence.origin,evidence.corroboration]);
     for(const i of [0,1]){
      await p.keyboard.press('Tab');
      assert.ok(await links.nth(i).evaluate(el=>el===document.activeElement));
     }
     await summary.press('Space');
     assert.equal(await older.getAttribute('open'),null);
     assert.ok(await summary.evaluate(el=>el===document.activeElement));
    }
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),v.name+' overflow');
   }
   for(const [id,name] of width===390?neg:[]){
    await p.goto(base+'#item='+encodeURIComponent(id));const pane=region(name);
    await pane.waitFor();
    await p.waitForFunction(id=>{const x=document.getElementById('item-panel-'+id)?.querySelector('[aria-live="polite"]');return x&&x.textContent.trim()&&!x.textContent.includes('Loading item details');},id);
    assert.equal(await pane.locator('[data-current-unique-reference],[data-item-older-sources]').count(),0,name);
   }
   console.log('PASS',engine,width,subset.length,'exact PoB/RePoE reference cards; no duplicated selected stats; protected negatives at 390');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
