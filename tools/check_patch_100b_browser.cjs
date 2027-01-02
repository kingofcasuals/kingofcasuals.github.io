'use strict';
const A=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]: browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const source='https://pathofexile2.com/community/post/8442';
const hotfix3Source='https://pathofexile2.com/community/post/10735';
const hotfix2Source='https://pathofexile2.com/community/post/9380';
const hotfixSource='https://pathofexile2.com/community/post/8957';
const cases=[
 ['p100-mech-6',/8 seconds now/,/4 seconds, stacking up to 20 times/],
 ['p100-sk-sys3-forge-hammer',/Aftershock damage penalty/],
 ['p100-sk-new-viper-s-bite',/now costs Mana/],
 ['p100-sk-new-eclipse',/now gives Eclipse Glory/],
 ['p100-sk-sys6-parry',/Ready Stance/],
 ['p100-keystone-embrace-the-night',/no longer prevents Honour loss/],
 ['p100-rev1210-ravenous-swarm',/weapon grants extra gem levels/]
];
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
 try{for(const width of [320,390,1440]){
  const p=await b.newPage({viewport:{width,height:width<=390?844:960}});
  p.setDefaultTimeout(13000);
  try{
   const host=new URL(base).origin;const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.route('**/*',r=>new URL(r.request().url()).origin===host?r.continue():r.abort());
   const searchRoute=base+'#page=search-roadmap';
   const current=p.locator('#page-search-roadmap.active');
   const search=current.locator('#search-global'), results=current.locator('#container-global');
   const historyHint=results.locator('[data-history-skill-note] a');
   async function verifyBookmark(id,rule){
    const note=p.locator('#page-p100.active #'+id);
    await note.waitFor();
    A.match(await note.innerText(),rule);
    await note.evaluate(e=>{
     for(let group=e.closest('details');group;group=group.parentElement.closest('details')){
      if(!group.open)throw Error('bookmark parent closed');
     }
    });
    await p.waitForFunction(id=>document.activeElement?.id===id,id);
    try{
     await p.waitForFunction(id=>{
      const r=document.getElementById(id).getBoundingClientRect();
      return r.top>=globalSearchViewportTop()-1&&r.bottom<=innerHeight;
     },id);
    }catch(error){
     const actual=await p.evaluate(id=>{
      const e=document.getElementById(id),r=e?.getBoundingClientRect(),edge=globalSearchViewportTop();
      const top=r?.top??null,bottom=r?.bottom??null;
      return {hash:location.hash,active:document.activeElement?.id,top,bottom,edge,scrollY,innerHeight,
       visualHeight:visualViewport?.height,readyState:document.readyState};
     },id).catch(()=>null);
     console.error('Focused History bookmark not fully in view',JSON.stringify({engine,width,id,actual}));
     throw error;
    }
    return note;
   }
   for(const [query,id,rule,point] of [
    ['1.0 Wardbound Minions','history-1-0-wardbound-minions',/Removed the Repeatable tag and added Cold/,false],
    ['Chayula Archon','history-1-0-archon-of-chayula',/Added the Sustained tag/,true]
   ]){
    await p.goto(base+'#'+id);
    await verifyBookmark(id,rule);
    await p.goto(searchRoute);
    await search.fill(query);
    await historyHint.waitFor();
    A.equal(await historyHint.getAttribute('href'),'#'+id);
    if(point){
     A.deepEqual(await results.locator('.entry-row').evaluateAll(rows=>rows.map(r=>r.dataset.eid)),['point-34567','p101-index-fix-archon-stealth']);
     A.equal(await results.locator('[data-eid="point-34567"]').count(),1);
     A.equal(await results.locator('[data-eid="point-34567"] a').getAttribute('href'),'#passive-node-101=34567');
     // The current patch card is below the tree point and uses content-visibility:auto.
     // Read its rendered copy after actually bringing it into the viewport.
     const archon=results.locator('[data-eid="p101-index-fix-archon-stealth"]');
     const delta=archon.locator('.e-delta');
     await archon.scrollIntoViewIfNeeded();
     await p.waitForFunction(()=>{
      const el=document.querySelector('#page-search-roadmap.active #container-global [data-eid="p101-index-fix-archon-stealth"] .e-delta');
      return Boolean(el?.getBoundingClientRect().height&&el.innerText.includes('Tornadoes from an Archon cast before entering Stealth no longer break it'));
     });
     A.match(await delta.innerText(),/Tornadoes from an Archon cast before entering Stealth no longer break it/);
     A.deepEqual(await results.locator('.patch-header .ver-pill').allTextContents(),['1.0.1']);
    }else {
     A.equal(await results.locator('.entry-row').count(),0);
     A.match(await results.innerText(),/No other matching patch records/);
     A.doesNotMatch(await results.innerText(),/No matching patch changes/);
    }
    await historyHint.scrollIntoViewIfNeeded();
    const y=await p.evaluate(()=>scrollY);
    await historyHint.press('Enter');
    await verifyBookmark(id,rule);
    await p.goBack();
    await historyHint.waitFor();
    A.equal(await search.inputValue(),query);
    await p.waitForFunction(y=>Math.abs(scrollY-y)<=2,y);
    await p.waitForFunction(()=>document.activeElement?.id==='search-global');
    if(point){
     await search.fill(query+' 1.0.0');await historyHint.waitFor();
     A.equal(await historyHint.getAttribute('href'),'#'+id);
     A.deepEqual(await results.locator('.entry-row').evaluateAll(rows=>rows.map(r=>r.dataset.eid)),['point-34567']);
     A.equal(await results.locator('[data-eid="point-34567"] a').getAttribute('href'),'#passive-node=34567');
     A.equal(await results.locator('[data-eid="p101-index-fix-archon-stealth"]').count(),0);
    }
   }
   for(const query of ['0.5.5 Wardbound Minions','Wardbound Minions support','Comet']){
    await search.fill(query);
    await p.waitForFunction(()=>!document.querySelector('[data-history-skill-note]'));
   }
   await search.fill('Wardbound Minions');
   await historyHint.waitFor();
   for(const value of ['DRAFT','NUMERIC','ALL_NUMBERS']){
    await current.locator('#source-global').selectOption(value);
    A.equal(await historyHint.count(),0);
   }
   await current.locator('#source-global').selectOption('ALL');
   await search.fill('Arbiter of Ash');
   await results.locator('[data-hotfix-100b-2]').waitFor();
   A.equal(await historyHint.count(),0);
   // The named crash fix is a separate current patch record, not a replacement for the launch Unique.
   const zalatlHotfix='p101-hf7-zalatl-s-ire-login-crash',zalatlLaunch='p100-uni-2-zalatl-s-ire';
   for(const [text,wanted] of [["Zalatl's Ire",[zalatlHotfix,zalatlLaunch]],["Zalatl’s Ire 1.0.1",[zalatlHotfix]],["Zalatl's Ire 1.0.0",[zalatlLaunch]]]){
    await search.fill(text);
    await p.waitForFunction(ids=>JSON.stringify([...document.querySelectorAll('#page-search-roadmap.active #container-global .entry-row[data-eid]')].map(row=>row.dataset.eid))===JSON.stringify(ids),wanted);
    A.deepEqual(await results.locator('.entry-row[data-eid]').evaluateAll(rows=>rows.map(r=>r.dataset.eid)),wanted);
    A.equal(await current.locator('#count-global').innerText(),'Showing 1–'+wanted.length+' of '+wanted.length+' matches');
    A.deepEqual(await results.locator('.patch-header .ver-pill').allTextContents(),wanted.map(id=>id===zalatlHotfix?'1.0.1':'1.0.0'));
   }
   const hotfix8Records=[["Sevira, Sovereign of Silas level", "p101-hf8-sevira-first-kill-level"], ["Oriana and Eldra fight damage", "p101-hf8-oriana-eldra-fight-damage"], ["Augment Stash Tab search", "p101-hf8-augment-stash-search"], ["Dreamer's Wrath controller weapon set", "p101-hf8-dreamers-wrath-controller-set"], ["Controller gemcutting skill gem popups", "p101-hf8-controller-gemcutting-popups"], ["Disabled skills in all weapon sets", "p101-hf8-disabled-skills-weapon-sets"]];
   for(const [name,id] of hotfix8Records){
    await search.fill(name+' 1.0.1');
    const row=results.locator('[data-eid="'+id+'"]'),opener=row.locator('.toggle-label');
    const expectedDelta={"p101-hf8-sevira-first-kill-level": "Sevira’s level now correctly increases by 1 after your first kill.", "p101-hf8-oriana-eldra-fight-damage": "GGG adjusted the damage in the Oriana, the Fractured and Eldra, Warlord of Rathmire fights.", "p101-hf8-augment-stash-search": "The stash search bar works on items in the Augment Stash Tab again.", "p101-hf8-dreamers-wrath-controller-set": "On a controller, you can now assign Dreamer’s Wrath to a specific weapon set.", "p101-hf8-controller-gemcutting-popups": "Skill gem popups in the gemcutting interface no longer appear partially offscreen when playing with a controller.", "p101-hf8-disabled-skills-weapon-sets": "GGG fixed an issue where disabling certain skills in all weapon sets left no option in the Skills panel to re-enable them, permanently losing access."}[id];
    // The outer card can be visible before content-visibility:auto paints its
    // descendants (especially after the previous, unrelated query).
    try{
     await row.waitFor();await row.scrollIntoViewIfNeeded();
     await opener.waitFor();await opener.focus();
     await p.waitForFunction(({id,name,delta})=>{
      const row=document.querySelector('#page-search-roadmap.active #container-global [data-eid="'+id+'"]');
      const entity=row?.querySelector('.entry-main .e-ent'),tag=entity?.querySelector(':scope > .source-tag.checked'),opener=row?.querySelector('.toggle-label');
      if(!opener||opener!==document.activeElement||!entity?.innerText.includes(name)||tag?.innerText!=='Patch record'||row.querySelector('.e-delta')?.innerText!==delta)return false;
      const r=opener.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
      return r.width>0&&r.height>0&&r.top>=0&&r.bottom<=innerHeight&&opener.contains(hit);
     },{id,name,delta:expectedDelta});
    }catch(err){
     const state=await Promise.race([p.evaluate(id=>{
      const row=document.querySelector('#page-search-roadmap.active #container-global [data-eid="'+id+'"]'),tag=row?.querySelector('.entry-main .e-ent > .source-tag.checked'),opener=row?.querySelector('.toggle-label'),delta=row?.querySelector('.e-delta');
      const rect=e=>e?Array.from([e.getBoundingClientRect().x,e.getBoundingClientRect().y,e.getBoundingClientRect().width,e.getBoundingClientRect().height]):null;
      const r=opener?.getBoundingClientRect(),hit=r&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
      return {id,row:rect(row),tag:rect(tag),opener:rect(opener),tagInner:tag?.innerText,tagText:tag?.textContent,deltaInner:delta?.innerText,deltaText:delta?.textContent,contentVisibility:row?getComputedStyle(row).contentVisibility:null,focused:document.activeElement===opener,hit:!!(opener&&hit&&opener.contains(hit)),viewport:[innerWidth,innerHeight],scrollY};
     },id).catch(()=>({id,unavailable:true})),new Promise(resolve=>setTimeout(()=>resolve({id,unavailable:true}),1000))]);
     console.error('Hotfix 8 exact rendered source readiness',JSON.stringify(state));throw err;
    }
    A.match(await row.locator('.source-tag').innerText(),/Patch record/);
    A.equal(await row.locator('.e-delta').innerText(),expectedDelta);
    await search.fill(name+' 1.0.0');await row.waitFor({state:'detached'});
   }
   // One exact terminology gloss, not an additional mechanics claim or search alias.
   await search.fill('Maraketh Marksman Snipe 1.0.1');
   const snipe=results.locator('[data-eid="p101-hf3-marksman-snipe"]'),snipeButton=snipe.locator('.toggle-label');
   await snipe.waitFor();await snipe.scrollIntoViewIfNeeded();await snipeButton.waitFor();await snipeButton.focus();
   await p.waitForFunction(copy=>{
    const row=document.querySelector('#page-search-roadmap.active #container-global [data-eid="p101-hf3-marksman-snipe"]'),button=row?.querySelector('.toggle-label');
    return button===document.activeElement&&row.querySelector('.e-delta')?.innerText===copy&&button.getAttribute('aria-expanded')==='false';
   },"GGG fixed Snipe’s tornado shotgunning (overlapping hits on the same enemy).");
   A.deepEqual(await results.locator('.entry-row[data-eid]').evaluateAll(rows=>rows.map(r=>r.dataset.eid)),['p101-hf3-marksman-snipe']);
   A.equal(await snipe.getAttribute('data-entry-rail'),null);
   await snipeButton.press('Enter');
   const exactSnipe=snipe.locator('.entry-detail-inner'),snipeSource=exactSnipe.getByRole('link',{name:'Source for this change ↗',exact:true});
   await snipeSource.waitFor();await snipeSource.scrollIntoViewIfNeeded();
   // Preserve the exact existing rendered source sentence and its inline database link annotation.
   await p.waitForFunction(original=>document.querySelector('#page-search-roadmap.active #container-global [data-eid="p101-hf3-marksman-snipe"] .entry-detail-inner')?.innerText.includes(original),"Fixed the shotgun behavior of tornadoes created by Maraketh Marksman’s Snipe ↗ projectiles.");
   const snipeInline=exactSnipe.locator('a.entity-link.entity-inline[href="https://poe2db.tw/us/Snipe"]');
   A.equal(await snipeInline.count(),1);
   A.equal(await snipeInline.textContent(),'Snipe ↗');
   A.equal(await snipeInline.getAttribute('href'),'https://poe2db.tw/us/Snipe');
   A.equal(await snipeInline.getAttribute('target'),'_blank');
   A.equal(await snipeInline.getAttribute('rel'),'noopener noreferrer');
   const snipeArrow=snipeInline.locator(':scope > span[aria-hidden="true"]');
   A.equal(await snipeArrow.count(),1);A.equal(await snipeArrow.textContent(),'↗');
   A.equal(await snipeSource.getAttribute('href'),'https://pathofexile2.com/community/post/25208');
   A.equal(await snipeSource.getAttribute('target'),'_blank');A.equal(await snipeSource.getAttribute('rel'),'noopener');
   await snipeButton.press('Enter');A.equal(await snipeButton.getAttribute('aria-expanded'),'false');
   await p.goto(base+'#item-filter-1-0');
   const existing=p.locator('#page-p100.active #item-filter-1-0[open]');
   await existing.waitFor();
   await p.goto(base);const home=p.locator('#page-overview.active');
   const live=home.locator('#home-live-patch');
   A.match(await live.innerText(),/1\.0\.0c Hotfix 5: Civil Contentment’s invading bosses don’t respawn.*army power can’t go below 1,800/);
   A.equal(await home.locator('[data-patch-100c-hotfix-link]').getAttribute('href'),'#history-hotfix-100c-15409');
   A.equal(await home.locator('#hero-patch-action').getAttribute('href'),'#patch=1.0.0');
   A.equal(await home.locator('#home-latest-amendments').getAttribute('href'),'#updates=1.0.0');
   await live.getByRole('link').press('Enter');
   const history=p.locator('#page-p100.active'),latest=history.locator('#release-100b');
   const hotfix=history.locator('#hotfix-100b');
   await hotfix.getByRole('heading',{name:'1.0.0b Hotfix',exact:true}).waitFor();
   // Investigations and announced work may appear among the panels. They are not releases.
   const upcoming=history.locator('[aria-labelledby="history-upcoming-11223"]');
   if(await upcoming.count())A.match(await upcoming.innerText(),/UPCOMING · LIVE STATUS NOT CONFIRMED/);
   A.deepEqual(await history.locator('.release-panel:is([id^="hotfix-"],[id^="release-"])').evaluateAll(e=>e.slice(0,4).map(x=>x.id)),
    ['hotfix-100b-3','hotfix-100b-2','hotfix-100b','release-100b']);
   const newest=history.locator('#hotfix-100b-3');
   await newest.getByRole('heading',{name:'1.0.0b Hotfix 3',exact:true}).waitFor();
   A.equal(await newest.getByRole('link',{name:'Official Hotfix 3 notes ↗'}).getAttribute('href'),hotfix3Source);
   A.equal(await newest.locator('time').getAttribute('datetime'),'2026-12-15');
   A.equal(await newest.locator('#history-100b-burning-monolith').innerText(),'Fixed a rare bug where the Burning Monolith could fail to complete on the Atlas.');
   A.doesNotMatch(await newest.innerText(),/restart|reward|drop/i);
   const newer=history.locator('#hotfix-100b-2');
   A.equal(await newer.getByRole('link',{name:'Official Hotfix 2 notes ↗'}).getAttribute('href'),hotfix2Source);
   A.equal(await newer.locator('time').getAttribute('datetime'),'2026-12-15T07:20:37Z');
   A.match(await newer.locator('time').innerText(),/Dec 15, 1:20 a\.m\. Central/);
   const nine=await newer.locator('li').allTextContents();
   const fixes2=[/Vampiric.*only.*your army/,/third weapon set.*stop working.*lose.*allocation/,/Trialmaster.*stops time/,/Arbiter of Divinity.*storm blink markers/,/Fixed missing Atlas Passive Skill Points after kills of the Arbiter of Divinity and the Arbiter of Ash/,/common crash/,/Skitterbots/,/Holyflame Link.*The Hallowed Monarch/,/macOS.*chat message.*linked item/];
   A.equal(nine.length,fixes2.length);
   for(let i=0;i<fixes2.length;i++)A.match(nine[i],fixes2[i]);
   A.match(await newer.innerText(),/Restart the game to get the client fixes/);
   A.equal(await newer.getByRole('link',{name:'Skitterbots',exact:true}).getAttribute('href'),'#p100-sup-new-skitterbots');
   A.equal(await newer.getByRole('link',{name:'The Hallowed Monarch',exact:true}).getAttribute('href'),'#item=unique%3Athe-hallowed-monarch%3Aregular');
   A.equal(await hotfix.getByRole('link').getAttribute('href'),hotfixSource);
   A.equal(await hotfix.locator('time').getAttribute('datetime'),'2026-12-15T01:20:59Z');
   A.match(await hotfix.locator('.release-date').innerText(),/Posted: Dec 14, 7:20 p\.m\. Central/);
   const fixes=await hotfix.innerText();
   for(const line of [/endgame map, respawn to retry/,/The Mutable Star.*effective Armour/,/Eviscerate and Conduit of the Stormy Seas/,/three area crashes/,/Restart the game/]) A.match(fixes,line);
   A.doesNotMatch(fixes,/deployed|released|Hotfix 10/i);
   A.match(await latest.innerText(),/Festering Wounds.*8 seconds/);
   await latest.getByRole('heading',{name:'1.0.0b · Restartless patch',exact:true}).waitFor();
   A.equal(await latest.getByRole('link',{name:'Official 1.0.0b notes ↗'}).getAttribute('href'),source);
   A.equal(await history.locator('#launch-hotfixes>ol>li').count(),9);
   // A History bookmark keeps separate versioned release panels, with both
   // the newer partial and older complete notes visible in ordinary browsing.
   A.equal(await history.locator('#ver-p100').inputValue(),'ALL');
   const ledger=history.locator('#container-p100');
   await ledger.locator('.patch-header .ver-pill').first().waitFor();
   const currentOrder=["p101-hf10-enemy-veteran-elite-bonuses","p101-hf9-execratus-poleaxe-revive","p101-hf9-bloodbound-archer-siphoning-shot","p101-hf9-minion-impale-extraction","p101-hf9-instance-crash","p101-hf8-sevira-first-kill-level","p101-hf8-oriana-eldra-fight-damage","p101-hf8-augment-stash-search","p101-hf8-dreamers-wrath-controller-set","p101-hf8-controller-gemcutting-popups","p101-hf8-disabled-skills-weapon-sets","p101-hf7-zalatl-s-ire-login-crash","p101-hf6-ritual-couch-coop-reroll","p101-hf5-secrets-of-the-ancients-restricted-room","p101-hf4-commander-waystone-removal","p101-hf4-client-crashes","p101-hf3-copied-chaining-projectiles","p101-hf3-shadow-illusion-tooltip","p101-hf3-infusion-counter","p101-hf3-marksman-snipe","p101-hf3-enemy-impales","p101-hf3-mastered-domain-tablets","p101-hf3-squire-weapons","p101-hf3-commander-full-queue","p101-hf3-runeforging-duplicate-skill","p101-hf3-instance-crash","p101-hf3-castle-attacks","p101-hf3-pale-sovereign-affinities","p101-hf3-immortal-primates","p101-mech-runeforging-granted-skills","p101-sup-new-toxic-residue","p101-sup-new-scattered-fragments","p101-index-sk-fragmentation-rounds","p101-index-sk-ice-shards","p101-index-sk-rapid-shot","p101-index-sk-galvanic-rounds","p101-index-sk-armour-piercing-rounds","p101-index-sk-shockburst-shards","p101-index-sk-fire-trap","p101-index-active-trap-limit","p101-index-sk-cyclone","p101-index-sk-herald-of-plague","p101-index-sk-contagion","p101-index-sk-concussive-trap","p101-index-sk-contingency-plan","p101-index-sk-cluster-trap","p101-index-sk-freezing-trap","p101-index-sk-poison-trap","p101-index-sk-detonate","p101-index-sk-cobra-lash","p101-index-sk-blade-vortex","p101-index-sk-shadow-extraction","p101-index-sk-intimidate","p101-index-sk-worldcutter","p101-index-sk-sword-slash","p101-index-sk-living-bomb","p101-index-sup-streamlined-rounds","p101-index-sup-multitrap","p101-index-crossbow-passive-reload","p101-index-molten-fissure-aftershocks","p101-index-ancestral-boost-placement","p101-index-trap-throw-cooldown","p101-index-trap-rearm-sequence","p101-index-buried-blades-limit","p101-index-fix-swarm-support","p101-index-fix-archon-stealth","p101-index-fix-echo-boost","p101-index-fix-incinerate","p101-index-fix-maligaro-extraction","p101-index-fix-viper-bite","p101-index-fix-molten-fissure-cadence","p101-index-fix-feral-shapeshift","p101-index-fix-spell-totem","p101-index-fix-accelerated-growth","p101-index-fix-ice-fragments","p101-index-fix-triggered-movement","p101-index-fix-wolf-pack","p101-index-fix-banner-descriptions"];
   const earlierOrder=["p100-gear-rune-bristleboar","p100-gear-rune-the-unleashed","p100-gear-rune-wanderlust","p100-gear-rune-hoghunt","p100-gear-rune-edyrns-tusks","p100-gear-rune-the-blood-thorn","p100-gear-rune-elevore","p100-gear-rune-spiteful-floret","p100-gear-rune-eyes-of-the-runefather","p100-gear-rune-kingsguard"];
   const ledgerIds=()=>ledger.locator('.entry-row').evaluateAll(rows=>rows.map(r=>r.dataset.eid));
   const cursor=ledger.locator('.result-pager').first();
   A.deepEqual(await ledger.locator('.patch-header .ver-pill').allTextContents(),['1.0.1']);
   A.deepEqual(await ledgerIds(),currentOrder.slice(0,25));
   A.equal(await ledger.locator('.entry-row[data-eid^="p101-"]').count(),25);
   A.equal(await ledger.locator('.entry-row[data-eid^="p100-"]').count(),0);
   await cursor.getByRole('button',{name:'Next →',exact:true}).press('Enter');
   A.deepEqual(await ledgerIds(),currentOrder.slice(25,50));
   A.deepEqual(await ledger.locator('.patch-header .ver-pill').allTextContents(),['1.0.1']);
   await cursor.getByRole('button',{name:'Next →',exact:true}).press('Enter');
   A.deepEqual(await ledgerIds(),currentOrder.slice(50,75));
   A.deepEqual(await ledger.locator('.patch-header .ver-pill').allTextContents(),['1.0.1']);
   A.equal(await ledger.locator('.entry-row[data-eid^="p101-"]').count(),25);
   A.equal(await ledger.locator('.entry-row[data-eid^="p100-"]').count(),0);
   await cursor.getByRole('button',{name:'Next →',exact:true}).press('Enter');
   A.deepEqual((await ledgerIds()).slice(0,13),currentOrder.slice(75).concat(earlierOrder));
   await cursor.getByRole('button',{name:'← Previous',exact:true}).press('Enter');
   A.deepEqual(await ledgerIds(),currentOrder.slice(50,75));
   await cursor.getByRole('button',{name:'← Previous',exact:true}).press('Enter');
   A.deepEqual(await ledgerIds(),currentOrder.slice(25,50));
   await cursor.getByRole('button',{name:'← Previous',exact:true}).press('Enter');
   A.deepEqual(await ledgerIds(),currentOrder.slice(0,25));
   await latest.getByText('All 1.0.0b fixes',{exact:true}).press('Enter');
   A.equal(await latest.locator('details').evaluate(e=>e.open),true);
   A.match(await latest.innerText(),/Viper’s Bite now has a Mana cost/);
   A.match(await latest.innerText(),/planned for a future patch/);
   await p.goBack();await home.waitFor();
   // Explicit patch routes still filter the ledger exactly, while the earlier
   // History release retains its own heading and original official source.
   for(const [version,include,exclude] of [['1.0.1','p101-','p100-'],['1.0.0','p100-','p101-']]){
    await p.goto(base+'#patch='+version);
    await history.waitFor();
    await p.waitForFunction(version=>document.querySelector('#page-p100.active #ver-p100')?.value===version,version);
    await ledger.locator('.entry-row[data-eid^="'+include+'"]').first().waitFor();
    A.deepEqual(await ledger.locator('.patch-header .ver-pill').allTextContents(),[version]);
    A.equal(await ledger.locator('.entry-row[data-eid^="'+exclude+'"]').count(),0);
    if(version==='1.0.1'){
     A.deepEqual(await ledgerIds(),currentOrder.slice(0,25));
     A.equal(await ledger.locator('[data-eid="p101-hf8-sevira-first-kill-level"]').count(),1);
     await cursor.getByRole('button',{name:'Next →',exact:true}).press('Enter');
     A.deepEqual(await ledgerIds(),currentOrder.slice(25,50));
     A.equal(await ledger.locator('[data-eid="p101-sup-new-toxic-residue"]').count(),1);
     await cursor.getByRole('button',{name:'← Previous',exact:true}).press('Enter');
     A.deepEqual(await ledgerIds(),currentOrder.slice(0,25));
    }
    A.equal(await latest.getByRole('link',{name:'Official 1.0.0b notes ↗'}).getAttribute('href'),source);
    A.equal(await latest.getByRole('heading',{name:'1.0.0b · Restartless patch',exact:true}).count(),1);
   }
   await p.goto(base+'#page=tips');
   const tip=p.locator('#page-tips.active #tip-conquerors-retry');
   await tip.locator('xpath=ancestor::details[1]/summary').press('Enter');
   await tip.waitFor();
   A.match(await tip.innerText(),/On an endgame map, respawn to try the battle again/);
   A.equal(await tip.getByRole('link',{name:'GGG: 1.0.0b Hotfix ↗',exact:true}).getAttribute('href'),hotfixSource);
   A.deepEqual(await tip.locator(':scope > p').allTextContents().then(rows=>rows.slice(0,3)),[
    'You died? On an endgame map, respawn to try the battle again.',
    'Army wiped? Use Retry to restart the Conquerors battle with all your troops.',
    'Map failed? A battle retry is not a map reset. The six maps listed next can end on death. With Civil Contentment, invading Citadel bosses won’t respawn if you die fighting the map boss.'
   ]);
   A.equal(await tip.getByRole('link',{name:'GGG: 1.0.1 battle retry ↗',exact:true}).getAttribute('href'),'https://pathofexile2.com/community/post/24252');
   A.equal(await tip.getByRole('link',{name:'GGG: Civil Contentment fix ↗',exact:true}).getAttribute('href'),'https://pathofexile2.com/community/post/15409');
   const failedMaps=p.locator('#page-tips.active #tip-atlas-map-failures');
   A.equal(await failedMaps.locator('p').first().innerText(),'The Jade Isles, Sacred Reservoir, Derelict Mansion, Sealed Vault, The Patriarch Halls, and The Matriarch Halls can no longer be repeated after you die in that attempt.');
   A.equal(await failedMaps.getByRole('link',{name:'GGG: map failure changes ↗',exact:true}).getAttribute('href'),'https://pathofexile2.com/community/post/683#:~:text=The%20following%20Maps%20can%20now%20be%20failed');
   const castle=tip.locator('#tip-101-hotfix3-castle');
   A.equal(await castle.innerText(),'If you couldn’t start a castle attack even though you had enough troops, try again. GGG: 1.0.1 Hotfix 3 ↗ fixed that bug.');
   A.equal(await castle.getByRole('link').getAttribute('href'),'https://pathofexile2.com/community/post/25208');
   const tip2=p.locator('#page-tips.active #tip-100b-hotfix-2');
   // Its existing Gear disclosure is now the correct native parent, not Atlas.
   const gear=p.locator('#page-tips.active #tips-gear-passive-checks');
   A.equal(await gear.locator('#tip-100b-hotfix-2').count(),1);
   A.equal(await tip2.count(),1);
   A.equal(await gear.evaluate(el=>el.open),false);
   await gear.locator(':scope > summary').press('Enter');
   A.equal(await gear.evaluate(el=>el.open),true);
   await tip2.waitFor();
   await tip2.scrollIntoViewIfNeeded();
   await p.waitForFunction(()=>{
    const card=document.querySelector('#page-tips.active #tips-gear-passive-checks #tip-100b-hotfix-2');
    return !!card&&card.getBoundingClientRect().height>0&&/third weapon set.*Restart the game/s.test(card.innerText);
   });
   A.match(await tip2.innerText(),/third weapon set.*Restart the game/s);
   A.equal(await tip2.getByRole('link').getAttribute('href'),hotfix2Source);
   const quality=gear.locator('#tip-item-quality-cap');
   A.equal(await quality.count(),1);
   A.ok(await quality.isVisible());
   A.equal(await quality.locator(':scope > h3').innerText(),'Item quality: 50% cap');
   A.equal(await quality.locator(':scope > p').first().innerText(),'An item’s own quality can reach 50%. Quality from another source does not count toward this cap. Before 1.0, the cap was 40%.');
   A.deepEqual(await quality.getByRole('link').evaluateAll(es=>es.map(e=>[e.innerText,e.getAttribute('href'),e.target,e.rel])),[
    ['GGG: item quality cap ↗','https://pathofexile2.com/community/post/683#item-changes','_blank','noopener noreferrer']
   ]);
   for(const id of ['p100-lg-1','p100-end-1','p100-sup-new-skitterbots','p100-uni-2-the-hallowed-monarch']){
    await p.goto(base+'#'+id);
    const note=p.locator('#page-p100.active [data-eid="'+id+'"] [data-hotfix-100b-2]');
    await note.waitFor();
    A.equal(await note.getByRole('link').getAttribute('href'),hotfix2Source);
   }
   await p.goto(base+'#item=unique%3Athe-hallowed-monarch%3Aregular');
   const helmet=p.getByRole('region',{name:'The Hallowed Monarch item details',exact:true});
   const note=helmet.locator('[data-patch100b]');
   await note.waitFor();
   A.match(await note.innerText(),/Holyflame Link/);
   A.equal(await note.getByRole('link',{name:'1.0.0b Hotfix 2 ↗'}).getAttribute('href'),hotfix2Source);
   for(const [id,copy,archive] of cases){
    await p.goto(base+'#'+id);
    const row=p.locator('#page-p100.active [data-eid="'+id+'"]');
    const note=row.locator('[data-patch-100b]');
    await note.waitFor();A.match(await note.innerText(),copy);
    A.equal(await note.getByRole('link').getAttribute('href'),source);
    if(archive)A.match(await row.innerText(),archive);
    if(id==='p100-rev1210-ravenous-swarm')A.match(await row.innerText(),/1\.0\.0 Hotfix 3/);
   }
   for(const [id,name,copy] of [["unique:atsak-s-sight:regular","Atsak's Sight",/At the time, GGG planned to change Poison from Critical Hits to Ambushing Hits/],['unique:prism-of-belief:regular','Prism of Belief',/Rhoa Mount/],['base:crimson-amulet:regular','Crimson Amulet',/Forged in Blood/]]){
    const hash='#item='+encodeURIComponent(id);
    await p.goto(base+hash);
    const pane=p.getByRole('region',{name:name+' item details',exact:true});
    const note=pane.locator('[data-patch100b]:visible');
    await note.waitFor();A.equal(new URL(p.url()).hash,hash);A.match(await note.innerText(),copy);
    A.equal(await note.getByRole('link').getAttribute('href'),source);
    if(id==='unique:atsak-s-sight:regular'){
     const c=pane.locator('[data-item-patch-announcement="1.0.0c"]:visible');
     A.equal(await c.count(),1);
     A.match(await c.innerText(),/Poison trigger changed in this patch/);
     A.equal(await pane.locator('[data-atsak-current-poison]:visible').innerText(),'Ambushing Hits inflict Poison');
     A.equal(await c.getByRole('link').getAttribute('href'),'https://pathofexile2.com/community/post/12865');
    }
   }
   const fixURL='https://pathofexile2.com/community/post/8957';
   await p.goto(base+'#p100-sk-new-eviscerate');
   const skill=p.locator('#page-p100.active [data-eid="p100-sk-new-eviscerate"] [data-hotfix100b]');
   await skill.waitFor();
   A.equal(await skill.innerText(),'1.0.0b Hotfix ↗ GGG fixed a game crash when using Eviscerate.');
   A.equal(await skill.locator('a').getAttribute('href'),fixURL);
   await p.goto(base+'#asc-preview-master-at-arms');
   const master=p.locator('#asc-preview-master-at-arms .asc-preview-stats');
   await master.locator('summary').press('Enter');
   const conduit=master.locator('[data-hotfix100b]');
   await conduit.waitFor();
   A.equal(await conduit.innerText(),'GGG fixed a game crash tied to Conduit of the Stormy Seas. 1.0.0b Hotfix ↗');
   A.equal(await conduit.locator('a').getAttribute('href'),fixURL);
   A.equal(await p.locator('#page-classes [data-hotfix100b]').count(),1);
   await p.goto(base+'#items');
   const query=p.getByRole('combobox',{name:'Search item catalogue'});
   await p.getByRole('combobox',{name:'Version'}).selectOption('current');
   await query.fill('The Mutable Star');
   const star=p.getByRole('button',{name:'Details for The Mutable Star',exact:true});
   await star.waitFor();
   A.equal(await star.getAttribute('data-item-id'),'unique:the-mutable-star:regular');
   await star.press('Enter');
   const panel=p.getByRole('region',{name:'The Mutable Star item details',exact:true});
   const update=panel.locator('dd').filter({hasText:'1.0.0b Hotfix'});
   await update.waitFor();
   A.match(await update.innerText(),/1\.0\.0b Hotfix: The Mutable Star no longer gives too much effective Armour\./);
   A.doesNotMatch(await update.innerText(),/%/);
   A.equal(await update.locator('a').getAttribute('href'),fixURL);
   A.match(await panel.innerText(),/0\.5\.5/);
   A.deepEqual(errors,[]);
   A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   console.log('PASS',engine,width,'restartless release and related cards; launch and Hotfix history remain separate');
  }finally{await p.close();}
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
