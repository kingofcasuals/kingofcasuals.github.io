const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const driver=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const official='https://pathofexile2.com/community/post/12865';
(async()=>{const b=await driver.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,...(engine==='chromium'&&process.env.GUIDE_NATIVE_SHM==='1'?{ignoreDefaultArgs:['--disable-dev-shm-usage']}:{})});
try{for(const width of [320,1920]){
 const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
 try{
  const sanguarArtPaths=new Set(["assets/currency-guide/sanguar-oil.26c1bf363da5ee85eaa176d00241122971445a815bcbf70e1192caad386bb038.svg","assets/currency-guide/sanguar-resin.64bde5c2be77cb7c0652cafbf56e3bca5e3c17687e78e33b77a8fa3cc28edf24.svg","assets/currency-guide/sanguar-thread.a2db4621acb0a5a6ab21f60b565408ca200e5c3f98ab190ee50dd53685f7a034.svg"].map(rel=>new URL(rel,base).href));
  await p.route('**/*',r=>r.request().url().startsWith(base)&&(r.request().resourceType()!=='image'||sanguarArtPaths.has(r.request().url()))?r.continue():r.abort());
  const note=p.locator('[data-item-patch-announcement="1.0.0c"]');
  async function open(id,name){await p.goto(base+'#item='+encodeURIComponent(id));const pane=p.getByRole('region',{name:name+' item details',exact:true});await pane.waitFor();return pane;}
  for(const [slug,name,text] of [
   ['igniferis','Igniferis',/4 Life per 0.5 Life Recovery.*0–10% increased Recoup speed/],
   ['atsak-s-sight',"Atsak's Sight",/Poison trigger changed in this patch/],
   ['thunderstep','Thunderstep',/prevented these boots from dropping/],
   ['grip-of-kulemak','Grip of Kulemak',/Volatility-related modifier/],
   ['solerai-s-radiance',"Solerai's Radiance",/did not give replacement damage values/],
   ['makoto','Makoto',/0–20% increased Cooldown Recovery Rate/],
   ['agnar','Agnar',/current rotation/],
   ['conqueror-s-demand',"Conqueror's Demand",/Pale Sovereign’s Demand.*Rage on Hit is fixed/],
  ]){
   const pane=await open('unique:'+slug+':regular',name);
   await pane.locator('[data-item-patch-announcement="1.0.0c"]').waitFor();
   a.equal(await note.count(),1,slug);a.match(await note.innerText(),text);a.match(await note.innerText(),/1\.0\.0c patch notes/);
   a.equal(await note.getByRole('link').getAttribute('href'),official);
   if(slug==='igniferis'){
    const oldUrl='https://pathofexile2.com/community/post/2941#:~:text=Igniferis%20now%20once%20again';
    const historical=pane.locator('dd').filter({has:p.locator('a[href="'+oldUrl+'"]')});
    await historical.waitFor();
    a.equal(await historical.count(),1);
    a.match(await historical.innerText(),/1 Life for every 0\.2 Life Recovery per second from Regeneration/);
    a.match(await historical.innerText(),/This was the temporary rate before 1\.0\.0c[.] At launch, the game mistakenly gave 4 Life per 0\.2 Life Recovery per second from Regeneration, not the intended 4 Life per 0\.5[.]/);
    a.doesNotMatch(await note.innerText(),/4 Life per 0\.2|mistakenly/);
    a.doesNotMatch(await pane.innerText(),/This is the current temporary rate/);
    a.equal(await pane.locator('a[href*="/community/post/15409"]').count(),0);
   }
   if(slug==='atsak-s-sight'){
    const pv=pane.locator('[data-current-unique-profile]');
    a.equal(await pv.getByRole('heading',{name:'Current stats',exact:true}).count(),1);
    a.equal(await pv.locator('[data-atsak-current-poison]').innerText(),'Ambushing Hits inflict Poison');
    const older=pv.locator('[data-atsak-older-poison]');a.equal(await older.getAttribute('open'),null);
    a.match(await older.textContent(),/1\.0\.0b Poison trigger.*Critical Hits Poison the enemy/);
    a.doesNotMatch(await pv.innerText(),/Critical Hits Poison the enemy/);
   }
   a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  const ordinary=await open('base:veiled-mask:regular','Veiled Mask');
  await ordinary.locator('[aria-live="polite"] :is(dl,a)').first().waitFor({state:'attached'});
  a.equal(await ordinary.locator('[data-atsak-current-poison],[data-atsak-older-poison]').count(),0);
  a.doesNotMatch(await ordinary.innerText(),/Ambushing Hits inflict Poison|Critical Hits Poison the enemy/);
  for(const [slug,old,newName] of [['copper','Crimson Copper','Sanguar Resin'],['leather','Crimson Leather','Sanguar Thread'],['silver','Crimson Silver','Sanguar Oil']]){
   const pane=await open('currency:crimson-'+slug+':regular',old);
   await pane.locator('[data-item-patch-announcement="1.0.0c"]').waitFor();
   a.match(await note.innerText(),new RegExp(newName));a.equal(await note.getByRole('link',{name:'GGG’s patch notes ↗',exact:true}).getAttribute('href'),official);
   a.match(await note.innerText(),/updated its artwork.*old name/);
   await pane.getByRole('link',{name:'Read GGG filter notice ↗',exact:true}).waitFor();
   const query=p.getByPlaceholder('Search items by name, slot or selected effects…'),scope=p.getByRole('combobox',{name:'Version',exact:true});
   const rows=p.locator('#item-catalogue-list button[data-item-id]');
   const currentId='currency:'+newName.toLowerCase().replace(' ','-')+':regular',olderId='currency:crimson-'+slug+':regular';
   const exactRows=async(name,ids)=>{
    await query.fill(name);
    await p.waitForFunction(({name,ids})=>document.querySelector('#search-global')?.value===name&&lookupSearchState().itemCatalogueQuery===name&&
      JSON.stringify([...document.querySelectorAll('#item-catalogue-list button[data-item-id]')].map(n=>n.dataset.itemId))===JSON.stringify(ids),{name,ids});
    a.deepEqual(await rows.evaluateAll(es=>es.map(e=>e.dataset.itemId)),ids);
   };
   await scope.selectOption('current');await exactRows(newName,[currentId]);
   await p.getByRole('heading',{name:newName,exact:true}).waitFor();a.equal(await p.getByRole('heading',{name:old,exact:true}).count(),0);
   await exactRows(old,[currentId]);await exactRows(newName,[currentId]);
   const currentCard=rows.first().locator('..');
   const symbol=currentCard.locator('[data-currency-guide-illustration="'+currentId+'"]'),image=symbol.locator('img');
   await symbol.scrollIntoViewIfNeeded();
   const expectedArt=[...sanguarArtPaths].find(url=>url.includes('/'+currentId.split(':')[1]+'.'));
   a.ok(expectedArt);a.equal(await image.getAttribute('src'),'./'+new URL(expectedArt).pathname.replace(/^\//,''));
   await p.waitForFunction(({id,path})=>{
    const wrap=[...document.querySelectorAll('[data-currency-guide-illustration]')].find(e=>e.dataset.currencyGuideIllustration===id);
    const im=wrap?.querySelector('img');
    return im?.complete&&im.naturalWidth===64&&im.naturalHeight===64&&im.src===path&&im.currentSrc===path;
   },{id:currentId,path:expectedArt});
   await image.evaluate(im=>im.decode());
   a.equal(await symbol.count(),1);a.equal(await symbol.getAttribute('role'),'img');
   a.equal(await symbol.getAttribute('aria-label'),'Guide illustration, not game art');
   a.equal(await symbol.locator('.card-art-badge').innerText(),'Guide art');
   a.equal(await image.getAttribute('alt'),'');
   a.equal(await symbol.locator('..').getAttribute('aria-describedby'),'guide-illustration-'+currentId);
   a.equal(await rows.first().getAttribute('aria-expanded'),'false');
   a.equal(await currentCard.locator('[data-item-card-art]').count(),0);
   const artGeometry=await symbol.evaluate(e=>{const im=e.querySelector('img'),r=im.getBoundingClientRect(),c=e.closest('article').getBoundingClientRect();return im.complete&&im.naturalWidth===64&&im.naturalHeight===64&&getComputedStyle(im).objectFit==='contain'&&r.width>=44&&r.height>=44&&r.left>=Math.max(0,c.left)-.5&&r.right<=Math.min(innerWidth,c.right)+.5;});
   a.ok(artGeometry,'closed original guide symbol remains contained');
   await rows.first().press('Enter');
   const currentPane=p.getByRole('region',{name:newName+' item details',exact:true}),rename=currentPane.locator('[data-current-currency-rename100c]');
   await rename.waitFor();a.match(await rename.innerText(),new RegExp('Renamed from '+old+' in 1.0.0c'));
   a.equal(await rename.getByRole('link',{name:'GGG’s patch notes ↗',exact:true}).getAttribute('href'),official);
   a.equal(await rename.getByRole('link',{name:old+' (older item)',exact:true}).getAttribute('href'),'#item='+encodeURIComponent(olderId));
   a.doesNotMatch(await currentPane.innerText(),/Inventory stack limit|Maximum stack size|Forgemark|Inventory size/);
   a.equal(await currentPane.locator('img').count(),0);
   const reciprocalBack=async(from,to,fromId,toId,expectedQuery,expectedScope)=>{
    const hash='#item='+encodeURIComponent(fromId),targetHash='#item='+encodeURIComponent(toId);
    const link=from.locator('a[data-item-rename-link][href="'+targetHash+'"]');
    const geometry=async()=>link.evaluate(async el=>{
     for(let i=0;i<6;i++)await new Promise(requestAnimationFrame);
     const r=el.getBoundingClientRect(),top=Math.max(0,...[...document.querySelectorAll('.mobile-bar,.top-chrome')].filter(n=>n.offsetHeight&&getComputedStyle(n).position==='sticky').map(n=>n.getBoundingClientRect().bottom));
     return {hash:location.hash,y:scrollY,top:r.top,bottom:r.bottom,limit:top,height:innerHeight,hops:history.length,focus:document.activeElement===el,hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
    });
    await link.waitFor();await link.focus();await link.scrollIntoViewIfNeeded();
    const before=await geometry();
    a.equal(before.hash,hash);a.ok(before.focus&&before.hit&&before.top>=before.limit&&before.bottom<=before.height,JSON.stringify(before));
    await p.keyboard.press('Enter');
    await to.waitFor();a.equal(new URL(p.url()).hash,targetHash);
    const destinationHops=await p.evaluate(()=>history.length);
    a.ok(destinationHops<=before.hops+1);
    await p.goBack();
    await p.waitForFunction(({hash,targetHash})=>location.hash===hash&&document.activeElement?.matches('a[data-item-rename-link]')&&document.activeElement.hash===targetHash,{hash,targetHash});
    const after=await geometry();
    a.equal(after.hash,hash);a.equal(after.hops,destinationHops);
    a.equal(await query.inputValue(),expectedQuery);a.equal(await scope.inputValue(),expectedScope);
    a.ok(after.focus&&after.hit&&after.top>=after.limit&&after.bottom<=after.height&&Math.abs(after.top-before.top)<=2&&Math.abs(after.y-before.y)<=2,JSON.stringify({before,after}));
   };
   await reciprocalBack(currentPane,pane,currentId,olderId,newName,'current');
   await p.goBack();await p.waitForFunction(id=>document.activeElement?.dataset.itemId===id&&document.activeElement.getAttribute('aria-expanded')==='false',currentId);
   a.equal(await query.inputValue(),newName);a.equal(await scope.inputValue(),'current');
   await scope.selectOption('historic');await exactRows(old,[olderId]);
   a.equal(await rows.first().locator('..').locator('[data-currency-guide-illustration],[data-item-card-art]').count(),0);
   await rows.first().press('Enter');
   await note.waitFor();
   await reciprocalBack(pane,currentPane,olderId,currentId,old,'historic');
   await p.goBack();await p.waitForFunction(id=>document.activeElement?.dataset.itemId===id&&document.activeElement.getAttribute('aria-expanded')==='false',olderId);
   a.equal(await query.inputValue(),old);a.equal(await scope.inputValue(),'historic');
   await scope.selectOption('all');await exactRows(newName,[currentId,olderId]);await scope.selectOption('current');
  }
  const crimson=await open('base:crimson-amulet:regular','Crimson Amulet');
  // 1.0.1 crafting notes also mention Life Regeneration in a closed disclosure.
  // Require the exact visible 1.0.0.2 built-in modifier instead of the first broad text match.
  const current=crimson.locator('[data-item-current-implicits]');
  await current.getByRole('heading',{name:'Built-in modifiers from the 1.0.0.2 game files',exact:true}).waitFor();
  await current.getByText('2–4 Life Regeneration per second.',{exact:true}).waitFor();
  a.deepEqual(await current.getByRole('listitem').allTextContents(),['2–4 Life Regeneration per second.']);
  a.match(await current.innerText(),/These modifiers come with this base item\. Other modifiers can roll separately\./);
  a.equal(await crimson.locator('details[data-item-historical-ranges]').getAttribute('open'),null);
  a.equal(await crimson.locator('[data-item-patch-announcement],a[href*="/community/post/2941"],a[href*="/community/post/15409"]').count(),0);
  a.doesNotMatch(await crimson.innerText(),/temporary rate|mistakenly gave/);
  const iron=await open('currency:crimson-iron:regular','Crimson Iron');
  await iron.getByText(/official item filter|item reference|crimson iron/i).first().waitFor();
  a.equal(await iron.locator('[data-item-patch-announcement]').count(),0);
  console.log('PASS',engine,width,'eight named cards, three rename aliases and Crimson Iron control');
 }finally{await p.close();}
}}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
