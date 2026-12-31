'use strict';
const a=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const home=new URL('/',process.argv[2]).href,pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const [width,height] of [[320,568],[1920,1080]]){
  const p=await b.newPage({viewport:{width,height},hasTouch:width===320,reducedMotion:'reduce'});
  p.setDefaultTimeout(8500);
  await p.route('**/*',r=>r.request().url().startsWith(home)?r.continue():r.abort());
  await p.goto(home+'#page=media');
  const media=p.locator('#page-media.active');await media.waitFor();
  a.equal(await media.getByRole('link',{name:'Read patch notes ↗',exact:true}).count(),0);
  a.equal(await media.getByRole('link',{name:'1.0 Tips →',exact:true}).count(),0);
  a.equal(await media.getByRole('link',{name:'Tips →',exact:true}).count(),2);
  for(const id of ['media-input-hotswap','media-couch-coop']){
   const tips=media.locator('#'+id+' .media-foot-links').getByRole('link',{name:'Tips →',exact:true});
   a.equal(await tips.count(),1,id);
   a.equal(await tips.getAttribute('href'),'#page=tips',id);
   a.equal(await tips.getAttribute('target'),null,id);
  }
  const music=media.getByRole('region',{name:'Listen to Path of Exile 2 music',exact:true});
  a.equal(await music.locator('h3[id="media-soundtrack-title"]').count(),1);
  a.match(await music.innerText(),/Tales of Oriath.*four-track/);
  const spotify=music.getByRole('link',{name:/Listen on Spotify/});
  a.equal(await spotify.getAttribute('href'),'https://open.spotify.com/album/6QMawMNLCXSBigApUcdNOI');
  a.equal(await spotify.getAttribute('target'),'_blank');
  await spotify.press('Tab');
  const tracklist=music.getByRole('link',{name:/Tracklist and other platforms/});
  a.equal(await tracklist.getAttribute('href'),'https://www.pathofexile.com/forum/view-thread/4019372');
  a.equal(await tracklist.evaluate(x=>x===document.activeElement),true);
  for(const [v,id] of [['0.5.0',3932540],['0.4.0',3883495],['0.3.0',3826682],['0.2.0',3740562]]){
   const link=media.getByRole('link',{name:'Read '+v+' patch notes ↗',exact:true});
   a.equal(await link.count(),1);a.equal(await link.getAttribute('href'),'https://www.pathofexile.com/forum/view-thread/'+id);
   await link.press('Tab');
   const next=media.getByRole('link',{name:v==='0.5.0'?'Filter 0.5.0 Notes ↓':'Jump to '+v+' ↓',exact:true});
   a.equal(await next.evaluate(x=>x===document.activeElement),true);
  }
  const external=media.getByRole('link',{name:'Read 0.5.0 patch notes ↗',exact:true});
  const opener=media.getByRole('link',{name:'Filter 0.5.0 Notes ↓',exact:true});
  const archive=p.locator('#page-archive.active #ver-archive');
  const isOpener=()=>document.activeElement?.matches('#page-media.active a[href="#patch=0.5.0"]');
  await external.press('Tab');
  a.equal(await opener.evaluate(x=>x===document.activeElement),true);
  await opener.press('Enter');
  await p.waitForURL('**/#patch=0.5.0');
  await p.waitForFunction(()=>document.querySelector('#page-archive.active #ver-archive')?.value==='0.5.0'&&!!document.querySelector('#container-archive')?.textContent.trim());
  await p.goBack();
  await p.waitForFunction(isOpener);
  a.equal(new URL(p.url()).hash,'#page=media');
  await p.keyboard.press('Tab');
  a.match(await p.evaluate(()=>document.activeElement?.getAttribute('href')||''),/7nH1hHyzUSk/);
  await opener.click();
  await archive.waitFor();
  await p.goBack();
  await opener.waitFor();
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  a.equal(await opener.evaluate(x=>x===document.activeElement),false);
  await p.goto(home+'#page=tips');
  const title=p.locator('#page-tips.active > .sec-head > h2');
  await title.waitFor();
  a.equal(await title.evaluate(el=>[...el.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent.trim()).filter(Boolean).join(' ')),'Tips');
  a.equal(await title.locator(':scope > .emp-mini-stamp').innerText(),'EMP1241 · PAGE 5 OF 8');
  const current=p.locator('#page-tips.active #tip-101-hideout-restart');
  a.ok(await current.isVisible());
  a.match(await current.innerText(),/Can’t load into your hideout after 1\.0\.1\?/);
  a.equal(await current.getByRole('link',{name:'GGG support update ↗',exact:true}).getAttribute('href'),'https://www.reddit.com/r/PathOfExile2/comments/1ys4y16/comment/19uktttaeqc5g/?context=3');
  const start=p.locator('#quick-1-0-tips > details > summary').filter({hasText:'New player? First session'});
  await start.press('Enter');
  a.equal(await start.locator('xpath=..').getAttribute('open'),'');
  const english=p.locator('#quick-1-0-tips .starter-card').filter({has:p.getByRole('heading',{name:'Keep your language, use English item names',exact:true})});
  a.match(await english.innerText(),/without switching the rest of the game to English.*Global Search, choose Item catalogue and type the English name/s);
  a.equal(await english.getByRole('link',{name:/GGG: English item names/}).getAttribute('href'),'https://www.youtube.com/watch?v=QMb8xzK6GP0');
  a.equal(await english.locator(':scope > p').first().innerText(),"On PC with mouse and keyboard, go to Options → UI → Items. Tick the English item-name option and save; its label may be translated. This works in 1.0 without switching the rest of the game to English. In Global Search, choose Item catalogue and type the English name you see in-game.");
  a.deepEqual(await english.locator(':scope > p.release-notes a').evaluateAll(links=>links.map(a=>[a.href,a.target,a.rel])),[
   ['https://www.youtube.com/watch?v=QMb8xzK6GP0','_blank','noopener noreferrer'],
   ['https://pixeltwelve.com/guides/path-of-exile-2-english-item-names','_blank','noopener noreferrer']
  ]);
  await p.goto(home+'#items');
  const itemScope=p.getByRole('button',{name:'Item catalogue',exact:true});await itemScope.and(p.locator('[aria-pressed=true]')).waitFor();
  await p.goto(home+'#page=tips');
  const reshape=p.locator('#page-tips.active #gem-reshaping-details');
  const summary=reshape.locator('summary');
  a.match(await summary.innerText(),/Cut the wrong gem\? Ask the Hooded One about reshaping\./);
  await summary.press('Enter');a.equal(await reshape.getAttribute('open'),'');
  a.match(await reshape.innerText(),/eligible cut gem.*Pay gold.*same type and level/s);
  a.match(await reshape.getByRole('link',{name:/official 1.0 patch note/}).getAttribute('href'),/\/community\/post\/683/);
  const item=async(id,n)=>{await p.goto(home+'#item='+encodeURIComponent(id));const x=p.getByRole('region',{name:n+' item details',exact:true});await x.waitFor();return x;};
  const will=await item('unique:hinekora-s-will:regular',"Hinekora's Will");
  const key='[data-exact-current-item-note="hinekora-will-future-past"]',note=will.locator(key);
  await note.waitFor();a.equal(await note.count(),1);
  a.match(await note.innerText(),/During Foresight, Dodge Roll stops avoiding hits.*full Life before its damage lands.*Sight Beyond Sight briefly prevents death/);
  a.equal(await note.getByRole('link',{name:/Current reference/}).getAttribute('href'),'https://vaal.tools/skills/future_past/');
  const range=will.locator('[data-item-hinekora-will-encoded-range]');await range.waitFor();
  a.equal(await range.count(),1);
  a.match(await range.innerText(),/^Game files list Levels 1–20; which levels can actually roll isn’t confirmed\./);
  a.equal(await range.getByRole('link',{name:'1.0.0c named item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/hinekora_s_will/#:~:text=Raw%20Data%20from%20Game%20Files');
  const projected=will.locator('[data-current-projected-tooltip="1.0.0b"]');await projected.waitFor();
  a.equal(await projected.locator('[data-item-weapon-equip] dt').filter({hasText:'Required level'}).evaluate(dt=>dt.nextElementSibling.textContent.trim()),'44');
  a.match(await projected.innerText(),/Future-Past/);
  a.equal(await will.locator('[data-item-reported-grant-level]').count(),0);
  for(const [id,n,proof] of [['base:stellar-amulet:regular','Stellar Amulet',/Attributes/],['unique:hinekora-s-sight:regular',"Hinekora's Sight",/Accuracy Rating/]]){
   const control=await item(id,n);await control.getByText(proof).first().waitFor();a.equal(await control.locator(key).count(),0,id);a.equal(await control.locator('[data-item-hinekora-will-encoded-range]').count(),0,id);
  }
  await p.close();
  console.log('PASS',e,width,'distinct Media note link names, accurate Tips eligibility, exact Future-Past scope and controls');
 }}finally{await b.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
