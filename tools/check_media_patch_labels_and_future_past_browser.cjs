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
  const start=p.locator('#quick-1-0-tips > details > summary').filter({hasText:'New or returning? Start here'});
  await start.press('Enter');
  a.equal(await start.locator('xpath=..').getAttribute('open'),'');
  const english=p.locator('#quick-1-0-tips .starter-card').filter({has:p.getByRole('heading',{name:'Keep your language, use English item names',exact:true})});
  a.match(await english.innerText(),/without switching the rest of the game to English.*Global Search, choose Item catalogue and type the English name/s);
  a.equal(await english.getByRole('link',{name:/GGG: English item names/}).getAttribute('href'),'https://www.youtube.com/watch?v=QMb8xzK6GP0');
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
  for(const [id,n,proof] of [['base:stellar-amulet:regular','Stellar Amulet',/Attributes/],['unique:hinekora-s-sight:regular',"Hinekora's Sight",/Accuracy Rating/]]){
   const control=await item(id,n);await control.getByText(proof).first().waitFor();a.equal(await control.locator(key).count(),0,id);
  }
  await p.close();
  console.log('PASS',e,width,'distinct Media note link names, accurate Tips eligibility, exact Future-Past scope and controls');
 }}finally{await b.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
