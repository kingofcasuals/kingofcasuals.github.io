'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:browser }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const host=new URL('/',process.argv[2]).href;
const items=[
 ['Rattling Sceptre',1,0,0], ['Stoic Sceptre',6,0,12],
 ['Lupine Sceptre',12,0,24], ['Omen Sceptre',16,12,25],
 ['Ochre Sceptre',21,0,40], ['Shrine Sceptre',26,17,38],
 ['Devouring Sceptre',33,0,60], ['Clasped Sceptre',36,0,65],
 ['Devotional Sceptre',45,26,63], ['Wrath Sceptre',49,0,87],
 ['Aromatic Sceptre',54,0,96], ['Chronal Sceptre',58,0,102],
 ['Hallowed Sceptre',61,0,108]
];
const article='https://allthings.how/path-of-exile-2-witch-minion-leveling-build/';
const starterText='Starting as a Witch? Look in the Large Chest by the stream, north of the bend in the Riverbank.';
async function check(b,width){
 const phone=width<500, c=await b.newContext({viewport:{width,height:810},hasTouch:phone,reducedMotion:'reduce'});
 try{
  const evidenceRequests=[];
  await c.route('**/*',r=>{
   const url=r.request().url();
   if(url.startsWith(host))return r.continue();
   if(/https:\/\/(?:pathofmuffins\.com|www\.poe2way\.com|allthings\.how)\//.test(url))evidenceRequests.push(url);
   return r.abort();
  });
  // Capture trusted keyboard activation without visiting external pages from CI.
  await c.addInitScript(()=>document.addEventListener('click',event=>{
   const link=event.target.closest?.('[data-normal-equip-requirement] a,[data-witch-starter-source] a');
   if(!link)return;
   document.body.dataset.equipTarget=link.href;
   document.body.dataset.equipTrusted=String(event.isTrusted);
   event.preventDefault();
  }));
  const p=await c.newPage();
  p.setDefaultTimeout(10000);
  await p.goto(host+'#items');
  const search=p.getByRole('textbox',{name:'Search item catalogue'});
  const show=p.getByRole('button',{name:'Show items',exact:true});
  await show.waitFor();
  if(phone)await show.tap();else await show.press('Enter');
  await search.fill('Rattling Sceptre');
  const opener=p.getByRole('button',{name:'Details for Rattling Sceptre',exact:true});
  await opener.waitFor();
  assert.equal(await p.locator('[data-normal-equip-requirement]').count(),0,'No requirements requested just by opening Search');
  if(phone)await opener.tap();else await opener.press('Enter');
  for(const [name,level,strength,intelligence] of items){
   const slug=name.toLowerCase().replaceAll(' ','-'), id='base:'+slug+':regular', hash='#item='+encodeURIComponent(id);
   if(name!=='Rattling Sceptre')await p.goto(host+hash);
   const panel=p.getByRole('region',{name:name+' item details',exact:true});
   const proof=panel.locator('[data-normal-equip-requirement]');
   await proof.waitFor();
   const links=proof.getByRole('link');
   const source='https://pathofmuffins.com/items/'+slug;
   const urls=name==='Rattling Sceptre'?['https://www.poe2way.com/db/item/rattling-sceptre/en']:
    name==='Shrine Sceptre'?[source,source+'-2',source+'-3']:[source];
   assert.deepEqual(await links.evaluateAll(a=>a.map(link=>[link.href,link.target,link.rel])),
    urls.map(url=>[url,'_blank','noopener noreferrer']),name);
   assert.match(await proof.innerText(),new RegExp('^Requires level '+level+' · '),name);
   assert.doesNotMatch(await proof.innerText(),/Steam|27353744|drops? from|item level|guaranteed/i);
   assert.equal(await panel.locator('[data-normal-equip-requirement]').count(),1,name);
   const stats=await panel.locator('[data-reviewed-properties] dt,[data-item-base-observation] dt').evaluateAll(nodes=>nodes.map(dt=>[dt.textContent.trim(),dt.nextElementSibling?.textContent.trim()]));
   for(const [labels,value] of [[['Base Spirit'],100],[['Strength requirement','Strength required'],strength],
     [['Dexterity requirement','Dexterity required'],0],[['Intelligence requirement','Intelligence required'],intelligence]]){
    const fields=stats.filter(([label])=>labels.includes(label));
    assert.equal(fields.length,value?1:0,name+' '+labels[0]);
    if(value)assert.equal(fields[0][1],String(value),name+' '+labels[0]);
   }
   const starter=panel.locator('[data-witch-starter-source]');
   assert.equal(await starter.count(),name==='Rattling Sceptre'?1:0,name);
   if(name==='Rattling Sceptre'){
    assert.equal(await starter.innerText(),starterText+' Witch starter route ↗');
    assert.equal(await starter.getByRole('link').getAttribute('href'),article);
   }
   if(name==='Shrine Sceptre'){
    assert.deepEqual(await links.allTextContents(),['Fire source ↗','Ice source ↗','Lightning source ↗']);
    assert.match(await panel.innerText(),/Purity of Fire, Purity of Ice or Purity of Lightning \(one per variant\)/);
    assert.doesNotMatch(await panel.innerText(),/Impurity|View Shrine Sceptre on PoE2DB/);
   }
   if(name==='Hallowed Sceptre'){
    await links.first().press('Enter');
    assert.equal(await p.locator('body').getAttribute('data-equip-target'),urls[0]);
    assert.equal(await p.locator('body').getAttribute('data-equip-trusted'),'true');
    assert.equal(new URL(p.url()).hash,hash);
   }
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' horizontal overflow');
  }
  // A named Unique’s item data must not inherit the ordinary Sceptre’s equip evidence.
  await p.goto(host+'#items');
  const version=p.getByRole('combobox',{name:'Version'});
  await version.selectOption('current');
  await search.fill('Font of Power');
  const old=p.getByRole('button',{name:'Details for Font of Power',exact:true});
  await old.waitFor();
  if(phone)await old.tap();else await old.press('Enter');
  const archive=p.getByRole('region',{name:'Font of Power item details',exact:true});
  await archive.locator('[data-current-item-reference]').getByRole('link',{name:'Malice ↗'}).waitFor();
  await archive.getByText(/^Older source \(0\.5\.5\)\.$/).waitFor();
  assert.equal(await archive.locator('[data-normal-equip-requirement],[data-witch-starter-source]').count(),0);
  assert.equal(await version.inputValue(),'current');
  await p.goto(host+'#item='+encodeURIComponent('unique:guiding-palm-of-the-eye:regular'));
  const unique=p.getByRole('region',{name:'Guiding Palm of the Eye item details',exact:true});
  await unique.getByRole('link',{name:'Read official source ↗'}).first().waitFor();
  assert.equal(await unique.locator('[data-normal-equip-requirement],[data-witch-starter-source]').count(),0);
  assert.deepEqual(evidenceRequests,[],'sources link out but never load just by viewing details');
  console.log('PASS '+engine+' '+width+': all 13 Sceptre requirements, exact linked variants, known attributes/Spirit, Witch-only context, and older/Unique controls');
 }finally{
  await c.close();
 }
}
(async()=>{
 const b=await browser.launch({executablePath:process.env.BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
 try{for(const width of [390,1920])await check(b,width);}
 finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
