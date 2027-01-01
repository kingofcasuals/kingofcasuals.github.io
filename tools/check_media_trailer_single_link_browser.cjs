'use strict';
const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),base=new URL('/',process.argv[2]).href;
const trailer='https://www.youtube.com/watch?v=NpK-q2hoazc',announcement='https://pathofexile2.com/news/1488';
const image='https://i.ytimg.com/vi/NpK-q2hoazc/hqdefault.jpg';
const sample=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMB/6X+8S8AAAAASUVORK5CYII=','base64');
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of [320,390,568]){
  for(const loaded of [true,false]){
   const ctx=await b.newContext({viewport:{width,height:width===568?320:640},hasTouch:true,isMobile:engine!=='firefox',reducedMotion:'reduce'});
   const p=await ctx.newPage();
   await ctx.route('**/*',r=>{
    const url=r.request().url();
    if(url===image)return loaded?r.fulfill({status:200,contentType:'image/png',body:sample}):r.abort();
    if(url===trailer||url===announcement)return r.fulfill({status:200,contentType:'text/html',body:'<title>Offline test destination</title>'});
    return url.startsWith(base)?r.continue():r.abort();
   });
   await p.goto(base+'#page=media');
   await p.evaluate(()=>document.documentElement.style.fontSize='200%');
   const card=p.locator('#page-media.active #media-full-release-trailer');
   await card.waitFor();
   const coverage=await p.locator('#page-media.active .media-card').evaluateAll(cards=>cards.flatMap(card=>{
    const headline=card.querySelector('a.media-title-link[href^="https://www.youtube.com/watch?v="]');
    if(!headline)return [];
    return [[headline.matches('.media-unified-video'),[...card.querySelectorAll('a')].filter(a=>a.href===headline.href).length,
      !!headline.querySelector('.media-img-link[aria-hidden="true"] img'),headline.target,headline.querySelector('.media-video-title')?.textContent.length>0]];
   }));
   a.equal(coverage.length,27);
   for(const result of coverage)a.deepEqual(result,[true,1,true,'_blank',true]);
   const allPrimary=await p.locator('#page-media.active .media-card').evaluateAll(cards=>cards.map((card,position)=>{
    const a=card.querySelector('a.media-title-link'),thumb=a.querySelector('.media-img-link'),img=thumb.querySelector('img'),title=a.querySelector('.media-video-title');
    return {linkCount:[...card.querySelectorAll('a')].filter(x=>x.href===a.href).length,
     unified:a.matches('.media-unified-video'),tab:a.tabIndex>=0,decorative:thumb.getAttribute('aria-hidden')==='true'&&img.getAttribute('alt')==='',
     title:!!title.textContent.trim(),record:[position,a.getAttribute('href'),a.target,a.getAttribute('rel'),a.getAttribute('title'),img.dataset.retried==='1'&&a.getAttribute('href')==='https://store.steampowered.com/news/app/2694490/view/698781869448103483'&&img.getAttribute('src')==='https://i.ytimg.com/vi/MxyufdrIQn8/hqdefault.jpg'?'https://i.ytimg.com/vi/MxyufdrIQn8/maxresdefault.jpg':img.getAttribute('src'),title.textContent,thumb.querySelector('.media-hover-pill').textContent,img.getAttribute('onerror'),img.loading,img.decoding,[...card.querySelectorAll('.media-foot-links a')].map(x=>[x.getAttribute('href'),x.target,x.getAttribute('rel')||'',x.textContent])]};
   }));
   a.equal(allPrimary.length,36);
   for(const r of allPrimary)a.ok(r.linkCount===1&&r.unified&&r.tab&&r.decorative&&r.title);
   // The three short official help clips keep one exact original primary link and direct guidance.
   for(const [id,href,description] of [["media-death-recap","https://www.youtube.com/watch?v=mqC-WetT0Yo","About 1 min · See what hit you and how much your defenses reduced each damage type."],["media-active-pause","https://www.youtube.com/watch?v=8bxlHscVJLk","About 1 min · See what you can inspect while paused, including items, stats and buffs."],["media-input-hotswap","https://www.youtube.com/watch?v=DIvu2oVc7jY","About 1 min · See how to switch inputs in the same session."]]){
    const clip=p.locator('#page-media.active #'+id),primary=clip.locator(':scope > a.media-title-link.media-unified-video'),desc=clip.locator(':scope > .media-cap > .media-desc');
    a.equal(await clip.count(),1);a.equal(await primary.count(),1);a.equal(await desc.count(),1);
    a.equal(await desc.isVisible(),true,id);a.equal(await desc.innerText(),description,id);
    a.deepEqual(await primary.evaluate(e=>[e.getAttribute('href'),e.target,e.rel]),[href,'_blank','noopener noreferrer']);
    a.equal(await clip.locator('a[href="'+href+'"]').count(),1,id);
   }
   // Existing nine nonvideo sources retain exact titles, original image/error and link attributes.
   a.deepEqual(allPrimary.filter(r=>!r.record[1].startsWith('https://www.youtube.com/watch?v=')).map(r=>r.record),[[15,"https://www.reddit.com/r/PathOfExile2/comments/1yh8ac6/path_of_exile_2_the_master_at_arms_ascendancy/","_blank","noopener noreferrer",null,"./assets/media/master-at-arms-preview.615e37d241fb068e025fc8f488211efc150034fdb5c3ea0ab143f71083205ba7.jpg","Master at Arms — Ascendancy Reveal ↗","View Reveal ↗","this.onerror=null;this.style.display='none'","lazy","async",[["#asc-preview-master-at-arms","","","Tree panels →"]]],[18,"https://www.pathofexile.com/forum/view-thread/4000864","_blank","noopener","0.5.5: Forbidden Rites & Trial of Chaos Overhaul (Grinding Gear Games · Official Forum)","https://clan.fastly.steamstatic.com/images/44770983/7253ee52713e3f25f777676982cba4263ede227b_960x311.jpg","0.5.5: Forbidden Rites & Trial of Chaos Overhaul ↗","GGG Notes ↗","this.onerror=null;this.style.display='none'","lazy","async",[["#patch=0.5.5","","","Filter 0.5.5 Notes ↓"]]],[25,"https://drive.google.com/file/d/154hAjeyQsWf8ksK8IRjDf2jTshxPztCO/view","_blank","noopener noreferrer",null,"https://drive.google.com/thumbnail?id=154hAjeyQsWf8ksK8IRjDf2jTshxPztCO&sz=w900","0.5.0: Return of the Ancients Key Art ↗","View Artwork ↗","this.onerror=null;this.style.display='none'","lazy","async",[["https://drive.google.com/drive/folders/1K4y7QVa7kVqf3OUT8vhxpcgcNwUMvAPf","_blank","noopener noreferrer","Return of the Ancients art folder ↗"]]],[26,"https://drive.google.com/file/d/1ey9h0_QJX_1WsqFAaIsY_N2j2EL9YmKv/view","_blank","noopener noreferrer",null,"https://drive.google.com/thumbnail?id=1ey9h0_QJX_1WsqFAaIsY_N2j2EL9YmKv&sz=w900","0.5.0: Spirit Walker Artwork ↗","View Artwork ↗","this.onerror=null;this.style.display='none'","lazy","async",[["https://drive.google.com/drive/folders/1K4y7QVa7kVqf3OUT8vhxpcgcNwUMvAPf","_blank","noopener noreferrer","Return of the Ancients art folder ↗"]]],[28,"https://drive.google.com/file/d/1YTjl2znrYLYe24MNfik9C-VuYb1LlFOv/view","_blank","noopener noreferrer",null,"https://drive.google.com/thumbnail?id=1YTjl2znrYLYe24MNfik9C-VuYb1LlFOv&sz=w900","0.4.0: The Last of the Druids Key Art ↗","View Artwork ↗","this.onerror=null;this.style.display='none'","lazy","async",[["https://drive.google.com/drive/folders/1624cWiGUsWRfVkrnQotpb1E5T0c4jltU","_blank","noopener noreferrer","Last of the Druids art folder ↗"]]],[29,"https://drive.google.com/file/d/1akGLyBP4j3Sv7uZc6jFBfI6TMbhJYeDJ/view","_blank","noopener noreferrer",null,"https://drive.google.com/thumbnail?id=1akGLyBP4j3Sv7uZc6jFBfI6TMbhJYeDJ&sz=w900","0.4.0: Varashta Artwork ↗","View Artwork ↗","this.onerror=null;this.style.display='none'","lazy","async",[["https://drive.google.com/drive/folders/1624cWiGUsWRfVkrnQotpb1E5T0c4jltU","_blank","noopener noreferrer","Last of the Druids art folder ↗"]]],[32,"https://store.steampowered.com/news/app/2694490/view/698781869448103483","_blank","noopener","ExileCon 2026 Developer Panels (Grinding Gear Games · Steam News)","https://i.ytimg.com/vi/MxyufdrIQn8/maxresdefault.jpg","ExileCon 2026 Developer Panels ↗","Steam Post ↗","if(!this.dataset.retried){this.dataset.retried='1';this.src=this.src.replace('maxresdefault.jpg','hqdefault.jpg')}else{this.onerror=null;this.style.display='none'}","lazy","async",[["https://www.youtube.com/watch?v=e9-IgmB8glc","_blank","noopener noreferrer","Duelist & Shadow design panel ↗"],["#page=classes","","","Classes →"]]],[33,"https://store.steampowered.com/news/app/2694490","_blank","noopener","Official Path of Exile 2 News Hub (Grinding Gear Games · Steam)","https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/2694490/4de5b38ea6defe96eb537cc99c001075aefd94a3/header_2x.jpg?t=1795039854","Official Path of Exile 2 News Hub ↗","News Hub ↗","this.onerror=null;this.style.display='none'","lazy","async",[["#page=search-roadmap","","","Global Search →"]]],[34,"https://poe2db.tw/Conquerors_of_Wraeclast_league","_blank","noopener","Conquerors of Wraeclast on PoE2DB","https://clan.akamai.steamstatic.com/images/44770983/ad57262377354a4edc8b51a4c1dafde541de4976.jpg","Conquerors of Wraeclast on PoE2DB ↗","PoE2DB Hub ↗","this.onerror=null;this.style.display='none'","lazy","async",[["#items","","","Browse items →"],["#page=p100","","","1.x Patch History →"]]]]);
   const box=p.locator('#page-media.active #media-conquerors-mystery-box');
   const offer=box.locator('#media-holiday-box-23006');
   const source=box.getByRole('link',{name:'GGG’s Dec 24 holiday offer ↗',exact:true});
   a.equal(await p.locator('#media-holiday-box-23006').count(),1);
   a.equal(await p.locator('a[href="https://pathofexile2.com/news/23006"]').count(),1);
   a.equal(await box.locator('a[href="https://www.youtube.com/watch?v=DxPKg25nyac"]').count(),1);
   a.equal(await box.locator('img').getAttribute('src'),'https://i.ytimg.com/vi/DxPKg25nyac/hqdefault.jpg');
   a.equal(await box.locator('.media-credit').innerText(),'Image: Grinding Gear Games · Official YouTube');
   a.match(await box.innerText(),/not Twitch Drops or league challenge rewards/);
   const wording=await offer.innerText();
   a.match(wording,/Dec 24, 2026 holiday offer.*announced one free box per account created before Dec 24, 2026.*Redemption during this offer: open the in-game PoE 2 shop \(not the website\), no purchase needed/s);
   a.match(wording,/To be safe, claim by Jan 7, 2027 \(Central\)\. GGG lists two different cutoff times on Jan 8\..*PC, Mac, PlayStation and Xbox.*around 30 minutes.*Microtransaction Stash.*two Midnight Pact Mystery Boxes instead/s);
   a.doesNotMatch(wording,/Offer deadline: Jan 8|4:59 a\.m\. Central/);
   a.doesNotMatch(wording,/claim now|available now|buy a box/i);
   a.equal(await offer.locator('time').getAttribute('datetime'),'2027-01-07');
   a.equal(await source.getAttribute('href'),'https://pathofexile2.com/news/23006');
   a.equal(await source.getAttribute('target'),'_blank');
   a.equal(await source.getAttribute('rel'),'noopener noreferrer');
   const steamSource=box.getByRole('link',{name:'GGG’s Steam announcement ↗',exact:true});
   a.equal(await steamSource.getAttribute('href'),'https://steamcommunity.com/games/2694490/announcements/detail/295712334915045370');
   a.equal(await steamSource.getAttribute('target'),'_blank');
   a.equal(await steamSource.getAttribute('rel'),'noopener noreferrer');
   a.equal(await p.locator('a[href="https://steamcommunity.com/games/2694490/announcements/detail/295712334915045370"]').count(),1);
   if(width===320&&loaded){
    await p.clock.setFixedTime(new Date('2027-01-08T09:59:59Z'));a.equal(await offer.innerText(),wording);
    await p.clock.setFixedTime(new Date('2027-01-08T10:00:00Z'));a.equal(await offer.innerText(),wording);
    await p.clock.setFixedTime(new Date('2027-01-08T10:59:00Z'));a.equal(await offer.innerText(),wording);
    // The exact dated record is intentionally retained after the deadline, not presented as today's active promo.
    a.match(await offer.innerText(),/announced.*Redemption during this offer.*To be safe, claim by Jan 7.*two different cutoff times/s);
   }
   const link=card.getByRole('link',{name:/Path of Exile 2 Full Release Trailer/});
   const official=card.getByRole('link',{name:/Official GGG announcement/});
   a.equal(await link.count(),1);
   a.equal(await card.locator('a[href="'+trailer+'"]').count(),1);
   a.equal(await official.getAttribute('href'),announcement);
   const media=card.locator('..');
   await media.focus();await p.keyboard.press('Tab');
   a.ok(await link.evaluate(el=>el===document.activeElement));
   await p.keyboard.press('Tab');
   a.ok(await official.evaluate(el=>el===document.activeElement));
   const thumb=link.locator('.media-img-link'),caption=link.locator('.media-video-title');
   for(const target of [thumb,caption]){
    const popupPromise=p.waitForEvent('popup');
    await target.tap();
    const popup=await popupPromise;
    await popup.waitForURL(trailer);
    await popup.close();
   }
   const footer=p.waitForEvent('popup');
   await official.tap();
   const news=await footer;
   await news.waitForURL(announcement);await news.close();
   a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   console.log('PASS',engine,width,loaded?'art loaded':'art denied','one trailer link, two hit areas and independent news source');
   await ctx.close();
  }
 }
}finally{await b.close();}})().catch(err=>{console.error(err);process.exitCode=1});
