const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
if(!process.argv[2]) throw Error('Usage: node tools/check_home_landing_browser.cjs PREVIEW_URL');
const base=new URL('/',process.argv[2]).href,origin=new URL(base).origin;
const home='#page-overview.active',patch='#page-p100.active',global='#page-search-roadmap.active';
const id='p100-sup-12-feeding-frenzy-ii',gem=`[data-eid="${id}"]`;
const lanes=['minions','ranged','spells','heavy-melee','ambush-traps','sword-stances','totems-later'];
const aliases=[['#cls-witch','#page-classes.active #cls-witch.highlight'],['#updates=1.0.0','#page-p100.active [id="note-revisions-1.0.0"][open]'],['#patch=1.0.0',patch],['#p100-sk-13',patch+' [data-eid="p100-sk-sys3-boneshatter"].highlight'],['#p050-sup-1-freezing-salvo','#page-archive.active [data-eid="p050-sk-2-freezing-salvo"].highlight']];
async function overflow(p,label){
 const [w,s]=await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]);
 assert.ok(s<=w+1,`${label} overflows: ${s} > ${w}`);
}
async function verifyLanes(p){
 const starter=p.locator('#starter-playstyles');
 assert.equal(await starter.locator('details[data-starter-lane]').count(),7);
 for(const lane of lanes){
   const d=starter.locator(`details[data-starter-lane="${lane}"]`),s=d.locator('summary');
   await s.press('Enter');
   assert.notEqual(await d.getAttribute('open'),null,lane);
   const t=await d.innerText();
   if(lane==='minions') for(const n of ['Witch','Huntress','Monk','Sorceress','Druid','Mercenary']) assert.ok(t.includes(n),n);
   if(lane==='ambush-traps'||lane==='sword-stances'){
     assert.equal(await s.locator(':scope > span').innerText(),{
       'ambush-traps':'1.0 preview: lay traps or close in with daggers.',
       'sword-stances':'1.0 preview: time your swings around stances.',
     }[lane],lane+' preview wording');
     assert.match(t,/This is a reveal, not a tested build\./);
   }
   if(lane==='totems-later'){
     const shaman=d.locator('li').filter({has:p.getByRole('link',{name:'Totems Shaman Druid leveling',exact:true})});
     assert.match(await shaman.locator('small').innerText(),/^1\.0 guide with 0\.5\.5 practice video · Campaign/);
     assert.match(await shaman.innerText(),/starts? with plants.*Spell Totems in Act 3.*Ancestral Warrior Totems around level 52/is);
   }
   const outbound=await d.getByRole('link').evaluateAll(els=>els.map(e=>({href:e.href,patch:e.hasAttribute('data-build-impact-source')})));
   const assassinPreview='https://pathofexile2.com/news/1240';
   assert.equal(outbound.filter(x=>x.href===assassinPreview&&!x.patch).length,lane==='ambush-traps'?1:0);
   const guides=outbound.filter(x=>!x.patch&&x.href!==assassinPreview);
   assert.ok(guides.length&&guides.every(({href})=>/^https:\/\/(www\.)?(poe-vault\.com|icy-veins\.com)\//.test(href)),lane);
   const proof=outbound.filter(x=>x.patch);
   if(['minions','ranged','heavy-melee','totems-later','spells'].includes(lane)) {
     const count=({minions:4,ranged:2,'heavy-melee':2})[lane] ?? 1;
     assert.equal(proof.length,count+({minions:1,ranged:3}[lane]??0),lane+' needs an exact source for each patch check');
     if(lane==='minions'){
       assert.equal((t.match(/1\.0 check:|Following an older spear guide\?/g)||[]).length,count);
       const minions=[
         ['Minion Witch leveling','1.0 check:',/Gas Arrow is back in 4 seconds instead of 6.*Sniper’s cloud no longer explodes just because it touches an ignited enemy.*hit the cloud with a Detonator/s,
           ['https://pathofexile2.com/community/post/683#occult-skill-changes:~:text=Cooldown%20on%20Command%3A%20Gas%20Arrow%20is%20now%204%20seconds',
            'https://pathofexile2.com/community/post/683#skill-changes:~:text=Poison%20clouds%20no%20longer%20detonate']],
         ['Spirit Walker Huntress leveling','Following an older spear guide?',/starts with a crossbow.*twisters fired together can hit the same target only once per second/s,
           ['https://pathofexile2.com/community/post/683#spear-skill-changes:~:text=Twister%3A%20Now%20deals%2065-171%25%20Attack%20Damage%20at%20gem%20levels%201-20']],
         ['Djinn Commander Sorceress leveling','1.0 check:',/0\.5\.5 · Campaign.*after your Act 2 trial.*Ruzhan’s Trap in Act 3, look for Ruzhan’s Gambit/s,
           ['https://pathofexile2.com/community/post/683#disciple-of-varashta:~:text=The%20Ruzhan%27s%20Trap%20Ascendancy%20Passive%20Skill']],
         ['Raging Spectres Shaman','1.0 check:',/Third Interlude.*1\.0 removed the Interludes.*new location is not verified here/s,
           ['https://pathofexile2.com/community/post/683#the-complete-six-act-campaign:~:text=The%20Interludes%20have%20been%20removed.']],
       ];
       for(const [title,label,claim,hrefs] of minions){
         const row=d.locator('li').filter({has:p.getByRole('link',{name:title,exact:true})});
         assert.equal(await row.count(),1,title);
         assert.deepEqual(await row.locator('strong').allTextContents(),[label],title+' exact notice');
         assert.match(await row.innerText(),claim,title+' correct scope');
         const statement=row.locator('a[data-build-impact-source]');
         assert.deepEqual(await statement.evaluateAll(links=>links.map(link=>link.getAttribute('href'))),hrefs,title+' exact primary citations');
       }
     }else assert.equal((t.match(/1\.0 check:/g)||[]).length,count);
     const gas='https://pathofexile2.com/community/post/683/comment/1831#:~:text=Gas%20Arrow%3A%20Gas%20Cloud%20now%20applies%20a%20Necrotic%20Poison';
     const grenade='https://pathofexile2.com/community/post/683#:~:text=Grenades%20now%20consume%201%20cooldown%20per%20grenade';
     const spirit='https://pathofexile2.com/community/post/683#:~:text=Interludes%20have%20been%20removed';
     const tribal='https://pathofexile2.com/community/post/683#updated-patch-notes:~:text=The%20Implicit%20Modifier%20on%20Tribal%20Bow%20is%20now';
     assert.ok(proof.every(({href})=>/^https:\/\/pathofexile2\.com\/community\/post\/683#[^:]+:~:text=/.test(href)||(lane==='ranged'&&[gas,grenade,spirit].includes(href))),lane);
     if(lane==='ranged'){
       for(const url of [gas,grenade,spirit,tribal])assert.equal(proof.filter(({href})=>href===url).length,1);
       assert.match(t,/Buying a Tribal Bow\? Look for one extra Poison on the same enemy. Old copies didn’t gain that bonus\./);
       assert.match(t,/Each grenade fired from your crossbow now spends one cooldown use/);
       assert.match(t,/Skip the old Interlude stop for 40 Spirit/);
       assert.match(t,/Gas clouds no longer blow up just by touching an ignited enemy/);
     }
   }else assert.equal(proof.length,0);
   await s.press('Enter');
   assert.equal(await d.getAttribute('open'),null,lane);
 }
}
async function verifySearch(p,c){
 const q=p.locator('#home-build-query'),view=p.locator(global),target=view.locator('#search-global');
 await q.fill('   ');await q.press('Enter');assert.equal(new URL(p.url()).hash,'');assert.ok(await q.evaluate(el=>el===document.activeElement));
 await q.fill('  Feeding Frenzy II  ');await q.press('Enter');await view.locator(gem).waitFor();assert.equal(new URL(p.url()).hash,'#page=search-roadmap');
 assert.equal(await target.inputValue(),'Feeding Frenzy II');assert.ok(await target.evaluate(el=>el===document.activeElement));
 assert.equal(await view.locator('[data-eid]').first().getAttribute('data-eid'),id);
 await p.goBack();await p.locator(home).waitFor();assert.equal(new URL(p.url()).hash,'');await p.goForward();await view.locator(gem).waitFor();assert.equal(await target.inputValue(),'Feeding Frenzy II');
 const incoming=await c.newPage();
 try{
   await incoming.goto(base+'#'+id,{waitUntil:'domcontentloaded'});await incoming.locator(patch+' '+gem+'.highlight').waitFor();
   const d=incoming.locator(`details[data-gem-id="${id}"]`);if(await d.getAttribute('open')===null)await d.locator('summary').click();
   await d.locator('tbody tr').first().waitFor();const rows=await d.locator('tbody tr').allTextContents();
   assert.match(rows.join(' ').replace(/\s+/g,' '),/30%.*35%.*15%.*30%/);await overflow(incoming,'gem');
 }finally{await incoming.close();}
 await p.goBack();await p.locator(home).waitFor();await q.fill('zzkocnostatqxyz');await q.press('Enter');
 const miss=view.locator('#container-global .guide-empty-results');
 await miss.getByText('No matching patch changes.',{exact:true}).waitFor();
 await miss.locator('summary').press('Enter');
 for(const [label,scope] of [['Search PoE2DB','site:poe2db.tw '],['Search Icy Veins','site:icy-veins.com '],['Search Google','']]){
   const link=view.getByRole('link',{name:new RegExp(label)});
   assert.equal(new URL(await link.getAttribute('href')).searchParams.get('q'),scope+'zzkocnostatqxyz');
 }assert.equal(await view.locator('[data-eid]').count(),0);await overflow(p,'empty search');
 await target.fill('Original Sin');
 await miss.getByRole('button',{name:'Search all items'}).press('Enter');
 const ring=view.locator('[data-item-id="unique:original-sin:regular"]');
 await ring.waitFor();
 assert.equal(await target.inputValue(),'Original Sin');
 assert.equal(await target.evaluate(el=>el===document.activeElement),true);
 await ring.press('Enter');
 await view.getByRole('region',{name:'Original Sin item details'}).getByText(/Existing copies are unaffected/i).first().waitFor();
 await p.goBack();await ring.waitFor();await p.goBack();await miss.waitFor();
 assert.equal(await target.inputValue(),'Original Sin');
}
async function verifyLegacy(p){
 for(const [hash,s] of aliases){await p.goto(base+hash,{waitUntil:'domcontentloaded'});await p.locator(s).waitFor();}
 await p.goto(base+'#watchlist',{waitUntil:'domcontentloaded'});const w=p.locator('#build-watchlist');
 await w.locator('#watchlist-input').fill('Graveturn Bell');await w.getByRole('button',{name:'Add to watchlist'}).click();
 const t=w.locator('#watchlist-topics').getByRole('button',{name:/Graveturn Bell/});await t.waitFor();
 await p.goto(base,{waitUntil:'domcontentloaded'});const q=p.locator('#home-build-query');await q.fill('1.0.0 Arc');await q.press('Enter');
 const a=p.locator(global+' [data-eid]').first();await a.waitFor();assert.equal(await a.getAttribute('data-eid'),'p100-checked-arc');
 await p.goto(base+'#watchlist',{waitUntil:'domcontentloaded'});await p.reload({waitUntil:'domcontentloaded'});await t.waitFor();
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
 try{
   for(const [width,height] of [[1920,1080],[1366,768],[1080,720],[390,850],[320,640]]){
     const c=await b.newContext({viewport:{width,height},reducedMotion:'reduce'});
     try{
       await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
       const p=await c.newPage(),errors=[];p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message));
       if(width===1366)await p.clock.install({time:new Date('2026-12-09T14:12:34Z')});
       await p.goto(base,{waitUntil:'domcontentloaded'});
       const m=p.locator(home),left=m.getByRole('heading',{name:/^What should I play\?$/i}),right=m.getByRole('heading',{name:/^What changed for my build\?$/i});
       await left.waitFor();await right.waitFor();await overflow(p,`home ${width}`);
       const avatar=m.locator('.home-start-header .home-avatar img');
       await avatar.waitFor();
       assert.equal(await avatar.getAttribute('alt'),'EMP1241 avatar');
       await avatar.evaluate(img=>img.decode());
       const icon=await avatar.boundingBox();
       assert.ok(icon&&icon.width>=50&&icon.y+icon.height<height,JSON.stringify(icon));
       if(width===320){
         const second=await p.locator('.home-entry-box').nth(1).boundingBox();
         const viewH=await p.evaluate(()=>innerHeight);
         assert.ok(second&&second.width<=width&&viewH===height,JSON.stringify(second));
         const menu=p.locator('#mobile-pages-toggle');
         assert.ok((await menu.boundingBox()).height>=44);
         await menu.click();
         await p.locator('#sidebar button[data-page="classes"]').click();
         await p.locator('#page-classes.active h2').first().waitFor();
         assert.equal(await menu.getAttribute('aria-expanded'),'false');
         assert.ok(await p.locator('#page-classes.active h2').first().evaluate(el=>el===document.activeElement));
         await p.goto(base,{waitUntil:'domcontentloaded'});await left.waitFor();
       }
       if(width>=1080){
         const boxes=await p.locator('.home-entry-box').evaluateAll(els=>els.map(e=>e.getBoundingClientRect().bottom));
         assert.ok(boxes.length===2&&boxes.every(y=>y<=height),JSON.stringify(boxes));
       }
       const f=m.locator('#home-build-search');await f.getByRole('searchbox',{name:/Search skills, items, and patch notes/i}).waitFor();
       if(process.env.KOC_SCREENSHOT_DIR&&(width===1366||width===390)) await p.screenshot({path:process.env.KOC_SCREENSHOT_DIR+'/landing-'+width+'.png'});
       if(width===1366){
         const timer=p.locator('#comeback-countdown [data-part]');const before=await timer.allTextContents();
         assert.equal(before.length,4);assert.ok(before.every(x=>/^\d+$/.test(x.trim())));
         await p.clock.fastForward(2200);assert.notDeepEqual(await timer.allTextContents(),before);
         await m.getByRole('link',{name:/Pick a playstyle/}).click();
         await p.locator('#page-classes.active').waitFor();
         await verifyLanes(p);
         await p.goBack();await m.waitFor();
       }
       if(width===1366||width===390) await verifySearch(p,c);
       if(width===390) await verifyLegacy(p);
       assert.deepEqual(errors,[]);console.log('PASS',width,height);
     }finally{await c.close();}
   }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
