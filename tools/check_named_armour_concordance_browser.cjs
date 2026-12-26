'use strict';
const assert=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium', root=new URL('/',process.argv[2]).href;
const positive=[
 ['blood-price','Blood Price','blood-price-named',{'Required level':'51','Strength required':'73'},['15–20%','25–33%'],[],/25–33%/],
 ['foxshade','Foxshade','foxshade-named',{'Dexterity required':'10'},['+(20–30)','100%'],['Required level'],/Divine/],
 ['the-knight-errant','The Knight-errant','knight-errant-named',{'Required level':'6'},['(60–100)%'],['Strength required','Dexterity required','Item attribute requirements'],/Valour[\s\S]*alternates/],
 ['vow-of-noama','Vow of Noama','vow-naoma-named',{'Dexterity required':'26','Intelligence required':'26'},['Vow of Naoma','Dancing Mirages','(150–200)%','+(20–30)% to Lightning Resistance'],['Required level','10–20%'],/10 Tailwind stacks/]
];
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of (process.argv[3]?[+process.argv[3]]:[390,1920])){
   for(const [slug,name,key,gates,tokens,banned,official] of positive){
    const p=await b.newPage({viewport:{width,height:width===390?844:1080}});
    await p.route('**/*',r=>r.request().url().startsWith(root)&&!['image','media','font'].includes(r.request().resourceType())?r.continue():r.abort());
    await p.goto(root+'#item='+encodeURIComponent('unique:'+slug+':regular'));
    const pane=p.getByRole('region',{name:name+' item details',exact:true}),s=pane.locator('[data-current-armour-variant="'+key+'"]');
    await s.waitFor(); const content=await s.innerText();
    const terms=await s.locator('[data-item-armour-named-requirements] dt').allTextContents(), values=await s.locator('[data-item-armour-named-requirements] dd').allTextContents();
    assert.deepEqual(Object.fromEntries(terms.map((term,i)=>[term,values[i]])),gates,name);
    assert.ok(tokens.every(t=>content.includes(t)),name);
    assert.ok(banned.every(t=>!content.includes(t)),name);
    assert.equal(await s.locator('a[href^="https://vaal.tools/uniques/"]').count(),1,name);
    const armours={ 'blood-price':'Blood_Price',foxshade:'Foxshade','the-knight-errant':'The_Knight-errant','vow-of-noama':'Vow_of_Naoma' };
    assert.equal(await s.locator('a[href="https://poe2db.tw/us/'+armours[slug]+'"]').count(),1,name+' exact item source');
    const mechanic=s.locator('[data-named-vow-mirages]');
    assert.equal(await mechanic.count(),slug==='vow-of-noama'?1:0,name+' exact mechanic scope');
    if(slug==='vow-of-noama'){
     assert.match(await mechanic.innerText(),/afterimage every 0\.25 seconds, up to 16.*oldest afterimage/);
     assert.deepEqual(await mechanic.locator('a').evaluateAll(nodes=>nodes.map(a=>a.href)),[
      'https://vaal.tools/skills/dancing_mirages/#:~:text=oldest%20mirage',
      'https://poe2db.tw/us/Dancing_Mirages#:~:text=oldest%20mirage',
     ]);
    }
    const separate=pane.locator('[aria-live="polite"] > :not([data-current-armour-variant])');
    assert.match((await separate.allTextContents()).join(' '),official,name+' official context outside observation');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name);
    await p.close();
   }
   for(const [slug,name,text] of [['the-sands-of-time','The Sands of Time','Sand Blink'],['zerphi-s-serape',"Zerphi's Serape",'Torment Jacket']]){
    const p=await b.newPage({viewport:{width,height:844}});
    await p.route('**/*',r=>r.request().url().startsWith(root)&&!['image','media','font'].includes(r.request().resourceType())?r.continue():r.abort());
    await p.goto(root+'#item='+encodeURIComponent('unique:'+slug+':regular'));
    const pane=p.getByRole('region',{name:name+' item details',exact:true});
    await pane.getByText(new RegExp(text)).first().waitFor();
    assert.equal(await pane.locator('[data-current-armour-variant]').count(),0,name);
    if(slug==='the-sands-of-time'){
     const observation=pane.locator('[data-sands-sceptre-reference="1.0.1"]');await observation.waitFor();
     assert.match(await observation.innerText(),/Same name: Chronal Sceptre/);
     assert.equal(await pane.locator('[data-current-armour-variant]').count(),0);
    }else{
     const base101=pane.locator('[data-current-regular-armour-base101="1.0.1"]');await base101.waitFor();
     assert.equal(await base101.count(),1);
     assert.equal(await base101.locator('h4').innerText(),'1.0.1 base defences · Reckoner Jacket');
     const visibleBaseText=await base101.innerText(),fullText=await pane.innerText();
     assert.ok(fullText.includes(visibleBaseText));
     assert.doesNotMatch(fullText,/Chronal Sceptre/);
     assert.doesNotMatch(fullText.replace(visibleBaseText,''),/Reckoner Jacket/);
     assert.match(await pane.innerText(),/Existing copies are unaffected by the 1[.]0 rework/);
    }
    await p.close();
   }
   console.log('PASS',engine,width,'four scoped armour observations and two exact held controls');
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
