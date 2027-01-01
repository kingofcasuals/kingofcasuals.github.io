'use strict';
const a=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const {[e]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
// Bounded passive evidence for a cold exact-item region timeout. No request
// bodies, raw URLs, messages, stack traces, private text, or new page actions.
function itemRequestKind(raw,base,id){
 try{
  const u=new URL(raw),b=new URL(base);
  if(u.origin!==b.origin)return 'external';
  const path=u.pathname;
  if(path==='/'||path==='/index.html')return 'root';
  if(/^\/assets\/guide\.[a-f0-9]{64}\.js$/.test(path))return 'app';
  if(/^\/assets\/guide\.[a-f0-9]{64}\.css$/.test(path))return 'css';
  if(/^\/assets\/ledger\.[a-f0-9]{64}\.js$/.test(path))return 'ledger';
  if(/^\/views\/search-roadmap\.[a-f0-9]{64}\.html$/.test(path))return 'search-view';
  if(/^\/assets\/item-catalogue\.[a-f0-9]{64}\.js$/.test(path))return 'catalogue-module';
  if(/^\/data\/item-catalogue\/index\.[a-f0-9]{64}\.json$/.test(path))return 'catalogue-index';
  const detail='/data/item-catalogue/'+id.replaceAll(':','--')+'.';
  if(path.startsWith(detail)&&/^[a-f0-9]{64}\.json$/.test(path.slice(detail.length)))return 'exact-item-detail';
  if(path.startsWith('/data/item-catalogue/'))return 'other-catalogue';
  return 'other-local';
 }catch{return 'unclassified';}
}
async function boundedItemMountReport(read){
 const deadline=performance.now()+1000;let timer;
 const expired=()=>performance.now()>=deadline;
 try{
  const result=await Promise.race([Promise.resolve().then(()=>read(expired)).catch(()=>null),new Promise(done=>{timer=setTimeout(()=>done(null),1000);})]);
  return expired()?null:result;
 }finally{clearTimeout(timer);}
}
function observeItemMount(p,base){
 let active=null;
 const requests=new WeakMap();
 const push=(scope,kind,event,status=null)=>{
  const key=kind+':'+event;
  scope.counts[key]=(scope.counts[key]||0)+1;
  if(['root','app','css','ledger','search-view','catalogue-module','catalogue-index','exact-item-detail','page'].includes(kind)){
   scope.recordedEvents++;
   if(scope.events.length<48)scope.events.push([Math.max(0,Math.round(performance.now()-scope.start)),kind,event,status]);
  }
 };
 const failKind=err=>['NS_BINDING_ABORTED','NS_ERROR_FAILURE','net::ERR_ABORTED','net::ERR_FAILED','net::ERR_CONNECTION_RESET','net::ERR_TIMED_OUT'].includes(err)?err:'other';
 p.on('request',req=>{
  if(!active)return;
  const kind=itemRequestKind(req.url(),base,active.id);
  requests.set(req,{scope:active,kind});push(active,kind,'request');
 });
 p.on('response',res=>{
  const r=requests.get(res.request());
  if(!r||r.scope!==active)return;
  const status=res.status();push(r.scope,r.kind,'response',Number.isInteger(status)&&status>=100&&status<=599?status:null);
 });
 p.on('requestfailed',req=>{
  const r=requests.get(req);
  if(r&&r.scope===active)push(r.scope,r.kind,'failed',failKind(req.failure()?.errorText));
 });
 p.on('requestfinished',req=>{
  const r=requests.get(req);
  if(r&&r.scope===active)push(r.scope,r.kind,'finished');
 });
 p.on('pageerror',err=>{
  if(active)push(active,'page','error',['TypeError','SyntaxError','ReferenceError','RangeError','Error'].includes(err?.name)?err.name:'other');
 });
 return {
  begin(id){active={id,start:performance.now(),stage:'document',counts:{},events:[],recordedEvents:0};},
  navigated(){if(active)active.stage='region';},
  end(){active=null;},
  async report(id,name,expected,role,expired=()=>false){
   if(!active||expired())return null;
   const {stage,start,recordedEvents}=active,counts={...active.counts},events=active.events.slice();
   const state=await p.evaluate(({id,name,expected})=>{
    const root=document.getElementById('page-search-roadmap'),panel=root?.querySelector('[data-item-results]'),list=panel?.querySelector('[data-item-list]'),status=panel?.querySelector('[data-item-status]');
    const row=[...(list?.querySelectorAll('button[data-item-id]')||[])].filter(b=>b.dataset.itemId===id);
    const boxes=[...document.querySelectorAll('#'+CSS.escape('item-panel-'+id))],box=boxes[0];
    const positive=r=>r.width>0&&r.height>0;
    const rect=el=>{const r=el?.getBoundingClientRect();return r?[r.left,r.top,r.right,r.bottom,r.width,r.height]:null;};
    const display=v=>['none','block','inline','inline-block','contents','grid','flex','flow-root','table'].includes(v)?v:'other';
    const visibility=v=>['visible','hidden','collapse'].includes(v)?v:'other';
    const ancestry=[];
    for(let el=box;el&&ancestry.length<12;el=el.parentElement){
     const cs=getComputedStyle(el);
     ancestry.push({tag:['DIV','ARTICLE','SECTION','MAIN','BODY','HTML','DETAILS'].includes(el.tagName)?el.tagName:'other',
      display:display(cs.display),visibility:visibility(cs.visibility),hidden:el.hidden===true,inert:el.inert===true,ariaHidden:el.getAttribute('aria-hidden')==='true',open:el.tagName==='DETAILS'?el.open:null});
    }
    const classifyStatus=e=>{const t=e?.textContent?.trim()||'';return !e?'absent':t==='Loading item catalogue…'?'loading':t==='Item catalogue couldn’t load.'?'catalogue-error':/\b(?:matches|items|item|results)\b/i.test(t)?'results-status':t?'other':'empty';};
    const hasButton=(el,title)=>!!el&&[...el.querySelectorAll('button')].some(b=>b.textContent===title);
    const live=box?.querySelector('[aria-live=polite]');
    return {exactHash:location.hash===expected,searchActive:root?.classList.contains('active')===true,panelPresent:!!panel,panelHidden:panel?.hidden===true,
     listPresent:!!list,items:list?.querySelectorAll('button[data-item-id]').length||0,exactRows:row.length,exactExpanded:row[0]?.getAttribute('aria-expanded')==='true',
     status:classifyStatus(status),catalogueRetry:hasButton(list,'Retry item catalogue'),
     boxes:boxes.length,boxConnected:box?.isConnected===true,boxHidden:box?.hidden===true,roleMatch:box?.getAttribute('role')==='region',nameMatch:box?.getAttribute('aria-label')===name+' item details',
     selectedRow:box?.closest('article')?.classList.contains('item-catalogue-open')===true,boxRect:rect(box),positiveRect:!!box&&[...box.getClientRects()].some(positive),
     checkVisibility:typeof box?.checkVisibility==='function'?box.checkVisibility():null,ancestry,
     detailLoading:live?.textContent==='Loading item details…',detailRetry:hasButton(box,'Retry item details'),detailHeading:box?.querySelector('h3')?.textContent===name+' item details',
     viewport:[innerWidth,innerHeight]};
   },{id,name,expected});
   if(expired())return null;
   state.defaultRole=await (role||p.getByRole('region',{name:name+' item details',exact:true})).count();
   if(expired())return null;
   state.hiddenInclusiveRole=await p.getByRole('region',{name:name+' item details',exact:true,includeHidden:true}).count();
   if(expired())return null;
   return {stage,width:p.viewportSize()?.width||null,target:id==='unique:death-s-hand:regular'?'death-hand':'other-fixture-item',elapsedMs:Math.max(0,Math.round(performance.now()-start)),counts,events,eventsTruncated:recordedEvents>events.length,state};
  }
 };
}
(async()=>{const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
for(const [width,height] of [[320,568],[1920,1080]]){
 const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});
 p.setDefaultTimeout(9500);await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 const witness=observeItemMount(p,base);
 const item=async(id,n)=>{
  await p.goto('about:blank');witness.begin(id);
  const hash='#item='+encodeURIComponent(id);let x;
  try{await p.goto(base+hash);witness.navigated();x=p.getByRole('region',{name:n+' item details',exact:true});await x.waitFor();return x;}
  catch(error){
   try{
    const receipt=await boundedItemMountReport(expired=>witness.report(id,n,hash,x,expired));
    console.error(receipt?'exact-item mount failure evidence '+JSON.stringify(receipt):'exact-item mount failure evidence unavailable');
   }catch{console.error('exact-item mount failure evidence unavailable');}throw error;
  }
  finally{witness.end();}
 };
 const r=await item('unique:rondel-of-fragility:regular','Rondel of Fragility'),rKey='[data-empower-medallion-stages]',rn=r.locator(rKey);
 await rn.waitFor();a.equal(await rn.count(),1);
 a.match(await rn.innerText(),/Channel Empower Medallion to add stages and refresh the buff.*Each stage gives 50% increased bonuses from your equipped amulet/);
 a.equal(await rn.getByRole('link').getAttribute('href'),'https://vaal.tools/skills/empower_medallion/');
 const rank=r.locator('[data-empower-medallion-range]');await rank.waitFor();a.match(await rank.innerText(),/item data lists levels 1–20; the levels you can actually obtain are not confirmed/);
 a.match(await r.innerText(),/Equip requirements: level 14/);
 const lunar=await item('base:lunar-amulet:regular','Lunar Amulet');await lunar.getByText(/Energy Shield/).first().waitFor();
 a.equal(await lunar.locator(rKey).count(),0);a.equal(await lunar.locator('[data-empower-medallion-range]').count(),0);
 const d=await item('unique:death-s-hand:regular',"Death's Hand"),dKey='[data-exact-deaths-hand-freeze-threshold]',dn=d.locator(dKey);
 await dn.waitFor();a.equal(await dn.count(),1);
 a.match(await dn.innerText(),/Heart of Ice also makes enemies in your Presence easier to Freeze.*does not Freeze them on its own/);
 a.equal(await dn.getByRole('link').getAttribute('href'),'https://vaal.tools/skills/heart_of_ice/');
 a.match(await d.innerText(),/Gain Unholy Might for 10 seconds when your Minions Revive/);
 const clasped=await item('base:clasped-sceptre:regular','Clasped Sceptre');await clasped.getByText(/Spirit/).first().waitFor();
 a.equal(await clasped.locator(dKey).count(),0);
 const l=await item('unique:ligurium-talisman:regular','Ligurium Talisman');
 const ls=l.locator('[data-ligurium-self-sacrifice]');await ls.waitFor();
 a.match(await ls.innerText(),/spends 20% of your maximum Life and recovers Energy Shield over 4 seconds/);
 a.equal(await ls.getByRole('link').count(),0);
 a.equal(await l.locator('a[href="https://vaal.tools/skills/self_sacrifice/"]').count(),1);
 a.equal(await l.getByRole('link',{name:'Self Sacrifice skill ↗',exact:true}).count(),1);
 a.match(await l.innerText(),/Life Regeneration is applied to Energy Shield instead/);
 const lrank=l.locator('[data-ligurium-self-sacrifice-range]');await lrank.waitFor();a.match(await lrank.innerText(),/Self Sacrifice: item data lists levels 1–20; the levels you can actually obtain are not confirmed/);
 a.match(await l.innerText(),/Equip requirements: level 35/);
 const lapis=await item('base:lapis-amulet:regular','Lapis Amulet');await lapis.getByText(/Intelligence/).first().waitFor();
 a.equal(await lapis.locator('[data-ligurium-self-sacrifice]').count(),0);a.equal(await lapis.locator('[data-ligurium-self-sacrifice-range]').count(),0);
 const v=await item('unique:viper-s-pledge:regular',"Viper's Pledge");
 const skill=v.getByText(/Cast Blood Sacrifice to give up some of your Life and gain Blood Sacrament/);await skill.waitFor();
 a.equal(await skill.count(),1);a.match(await skill.innerText(),/always inflict Bleeding.*1 second longer per 100 Life sacrificed/);
 a.match(await v.innerText(),/Ambushing Hits/);
 const sig=await item('unique:surefooted-sigil:regular','Surefooted Sigil'),ag=sig.locator('[data-surefooted-agility]');
 await ag.waitFor();a.match(await ag.innerText(),/Land after a leaping skill to gain Agility.*benefits of Sprinting until you move 6 metres/);
 a.equal(await ag.getByRole('link').getAttribute('href'),'https://vaal.tools/mechanics/agility/');
 const jade=await item('base:jade-amulet:regular','Jade Amulet');await jade.getByText(/Dexterity/).first().waitFor();a.equal(await jade.locator('[data-surefooted-agility]').count(),0);
 const prism=await item('unique:prism-guardian:regular','Prism Guardian'),old=prism.locator('[data-older-named-unique-note]');
 await old.waitFor();a.match(await old.innerText(),/0\.4\.0.*\+1 maximum Spirit per 25 maximum Life.*1% increased Spirit Reservation Efficiency for Buff Skills per 100 maximum Life.*flat \+50 Spirit.*existing copies unchanged/);
 a.match(await old.getByRole('link').getAttribute('href'),/3883495/);
 a.match(await prism.innerText(),/Raise Shield/);
 const crest=await item('base:intricate-crest-shield:regular','Intricate Crest Shield');await crest.getByText(/Armour/).first().waitFor();a.equal(await crest.locator('[data-older-named-unique-note]').count(),0);
 const feather=await item('unique:feathered-fortress:regular','Feathered Fortress'),fOld=feather.locator('[data-older-named-unique-note]');
 await fOld.waitFor();a.equal(await fOld.count(),1);
 a.match(await fOld.innerText(),/0\.1\.1.*Fire and Cold Resistance each rose from 10–20% to 20–30%.*Strength and Dexterity each rose from \+10–20 to \+20–30.*Divine Orb could update these rolls on older copies/);
 a.match(await fOld.getByRole('link').getAttribute('href'),/3696353.*Feathered%20Fortress/);
 for(const line of ['Strength +20–30','Dexterity +20–30','Fire Resistance +20–30%','Cold Resistance +20–30%'])a.ok((await feather.innerText()).includes(line),line);
 a.match(await feather.innerText(),/Parry/);
 a.equal(await feather.locator('a[href="https://vaal.tools/items/targe_runemastered_crescent_targe/"]').count(),1);
 const targe=await item('base:crescent-targe:regular','Crescent Targe');await targe.getByText(/Armour/).first().waitFor();a.equal(await targe.locator('[data-older-named-unique-note]').count(),0);
 const oak=await item('unique:oaksworn:regular','Oaksworn'),oOld=oak.locator('[data-older-named-unique-note]');
 await oOld.waitFor();a.equal(await oOld.count(),1);a.match(await oOld.innerText(),/0\.2\.0.*traded \+50 Spirit for 50% increased Life Regeneration Rate/);
 a.match(await oOld.getByRole('link').getAttribute('href'),/3740562.*Oaksworn/);
 a.match(await oak.innerText(),/Raise Shield/);
 a.equal(await oak.locator('a[href="https://vaal.tools/items/crest_shield_runemastered_sigil_crest_shield/"]').count(),1);
 const sigil=await item('base:sigil-crest-shield:regular','Sigil Crest Shield');await sigil.getByText(/Armour/).first().waitFor();a.equal(await sigil.locator('[data-older-named-unique-note]').count(),0);
 const rune=await item('socketable:legacy-of-oaksworn:regular','Legacy of Oaksworn');await rune.getByText(/50% increased Life Regeneration rate/i).first().waitFor();a.equal(await rune.locator('[data-older-named-unique-note]').count(),0);
 const lev=await item('unique:levinstone:regular','Levinstone'),lOld=lev.locator('[data-older-named-unique-note]');
 await lOld.waitFor();a.equal(await lOld.count(),1);a.match(await lOld.innerText(),/0\.5\.0.*traded \+1 to the level of all Lightning Skills for one extra chain/);
 a.match(await lOld.getByRole('link').getAttribute('href'),/3932540.*Levinstone/);
 a.match(await lev.innerText(),/Lightning Skills Chain \+1 times/);
 const topaz=await item('base:topaz-ring:regular','Topaz Ring');await topaz.getByText(/Lightning Resistance/).first().waitFor();a.equal(await topaz.locator('[data-older-named-unique-note]').count(),0);
 const black=await item('unique:blackheart:regular','Blackheart'),bOld=black.locator('[data-older-named-unique-note]');
 await bOld.waitFor();a.equal(await bOld.count(),1);
 a.match(await bOld.innerText(),/0\.1\.1.*Added Chaos Damage to Attacks.*low end went from 2–3 to 4–6.*high end from 4–5 to 8–10.*Divine Orb could update the Chaos roll/);
 a.match(await bOld.getByRole('link').getAttribute('href'),/3696353.*Blackheart/);
 a.match(await black.innerText(),/Adds 1 to 4 Physical Damage to Attacks/);
 const iron=await item('base:iron-ring:regular','Iron Ring');await iron.getByText(/Physical Damage/).first().waitFor();a.equal(await iron.locator('[data-older-named-unique-note]').count(),0);
 const mah=await item('unique:mahuxotl-s-machination:regular',"Mahuxotl's Machination"),mOld=mah.locator('[data-older-named-unique-note]');
 await mOld.waitFor();a.equal(await mOld.count(),1);
 a.match(await mOld.innerText(),/0\.4\.0.*Socketed Soul Cores.*flat 100% increased effect.*66–333% roll.*Divine Orb could make an older copy’s roll better or worse/);
 a.match(await mOld.getByRole('link').getAttribute('href'),/3883495.*Machination/);
 a.match(await mah.innerText(),/Everlasting Sacrifice/);a.match(await mah.innerText(),/Raise Shield/);
 const omen=await item('base:omen-crest-shield:regular','Omen Crest Shield');await omen.getByText(/Armour/).first().waitFor();a.equal(await omen.locator('[data-older-named-unique-note]').count(),0);
 const stars=await item('unique:seeing-stars:regular','Seeing Stars'),sOld=stars.locator('[data-older-named-unique-note]');
 await sOld.waitFor();a.equal(await sOld.count(),1);
 a.match(await sOld.innerText(),/0\.4\.0.*from Plated Mace to Marching Mace.*Lightning Damage went from 1 to \(40–45\) up to \(1–5\) to \(66–90\).*Cold Damage went from \(12–16\) to \(22–25\) up to \(24–31\) to \(36–46\).*existing copies unchanged/);
 a.match(await sOld.getByRole('link').getAttribute('href'),/3883495.*Seeing%20Stars/);
 a.match(await stars.innerText(),/Aftershock/);
 for(const [key,title] of [['marching-mace','Marching Mace'],['plated-mace','Plated Mace']]){
  const mace=await item('base:'+key+':regular',title);await mace.getByText(/Aftershock/).first().waitFor();a.equal(await mace.locator('[data-older-named-unique-note]').count(),0);
 }
 const ming=await item('unique:ming-s-heart:regular',"Ming's Heart"),mgOld=ming.locator('[data-older-named-unique-note]');
 await mgOld.waitFor();a.equal(await mgOld.count(),1);
 a.match(await mgOld.innerText(),/0\.2\.0.*Chayula’s Catalysts.*Extra Chaos Damage modifier.*didn’t change the base roll/);
 a.match(await mgOld.getByRole('link').getAttribute('href'),/3740562.*Gain%20Damage%20as%20Extra%20Chaos%20Damage/);
 a.match(await ming.innerText(),/Gain 30–40% of Damage as Extra Chaos Damage/);
 const amethyst=await item('base:amethyst-ring:regular','Amethyst Ring');await amethyst.getByText(/Chaos Resistance/).first().waitFor();a.equal(await amethyst.locator('[data-older-named-unique-note]').count(),0);
 const olro=await item('unique:olrovasara:regular','Olrovasara'),oHist=olro.locator('[data-older-named-unique-note]');
 await oHist.waitFor();a.equal(await oHist.count(),1);a.match(await oHist.innerText(),/0\.4\.0.*Lightning Damage bonus from hitting enemies lasts 20 seconds instead of 6/);
 a.match(await oHist.getByRole('link').getAttribute('href'),/3883495.*Olrovasara/);
 a.match(await olro.innerText(),/up to a total of 500/);
 a.equal(await olro.locator('[data-olrovasara-forge]').count(),1);
 const club=await item('base:torment-club:regular','Torment Club');await club.getByText(/(?:Attacks per second|Attack rate)/i).first().waitFor();a.equal(await club.locator('[data-older-named-unique-note]').count(),0);
 const gaze=await item('unique:the-everlasting-gaze:regular','The Everlasting Gaze'),gOld=gaze.locator('[data-older-named-unique-note]');
 await gOld.waitFor();a.equal(await gOld.count(),1);
 a.match(await gOld.innerText(),/0\.2\.0.*extra Energy Shield went from 20–30% to 4–6%.*Regeneration bonus went from 50% to 40–60%.*maximum Mana from \+50 to \+40–60.*Divine Orb.*separate from the 1\.0 rework/);
 a.match(await gOld.getByRole('link').getAttribute('href'),/3740562.*Everlasting%20Gaze/);
 a.match(await gaze.locator('[data-blessing-of-lunaris-timing]').innerText(),/10-second buff/);
 const azure=await item('base:azure-amulet:regular','Azure Amulet');await azure.getByText(/Mana Regeneration/).first().waitFor();a.equal(await azure.locator('[data-older-named-unique-note]').count(),0);a.equal(await azure.locator('[data-gaze-lunaris-range]').count(),0);
 const ad=await item('unique:adonia-s-ego:regular',"Adonia's Ego"),adOld=ad.locator('[data-older-named-unique-note]');
 await adOld.waitFor();a.equal(await adOld.count(),1);
 a.match(await adOld.innerText(),/0\.4\.0.*Pinnacle of Power went from 8% to 15% more Elemental Damage per Power Charge spent.*separate from its 1\.0 duration change/);
 a.match(await adOld.getByRole('link').getAttribute('href'),/3883495.*Adonia%27s%20Ego/);
 a.match(await ad.innerText(),/Power Siphon/);a.match(await ad.innerText(),/12-second base duration, previously 5 seconds per Power Charge consumed/);
 const sip=await item('base:siphoning-wand:regular','Siphoning Wand');await sip.getByText(/Power Siphon/).first().waitFor();a.equal(await sip.locator('[data-older-named-unique-note]').count(),0);
 const gp=await item('unique:grip-of-kulemak:regular','Grip of Kulemak'),gParty=gp.locator('[data-kulemak-party-presence]');
 await gParty.waitFor();a.equal(await gParty.count(),1);
 a.match(await gParty.innerText(),/^If your copy has an Allies in your Presence modifier, it won’t stack with the same type of modifier from another party member/);
 a.match(await gParty.getByRole('link').getAttribute('href'),/3932540.*Allies%20in%20your%20Presence/);
 a.match(await gp.locator('[data-current-named-ring-copies] dl').innerText(),/Abyssal Wasting.*0–4, depending on the copy/s);
 const control=await item('unique:kalandra-s-touch:regular',"Kalandra's Touch");await control.locator('[data-current-named-ring-copies]').waitFor();a.equal(await control.locator('[data-kulemak-party-presence]').count(),0);
 const harp=await item('unique:death-s-harp:regular',"Death's Harp"),hd=harp.locator('[data-older-named-unique-note]');
 await hd.waitFor();a.equal(await hd.count(),1);
 a.match(await hd.innerText(),/0\.5\.0.*three extra arrows with \+250–330% Surpassing Chance.*Dualstring Bow’s own \+50% modifier/);
 a.match(await hd.getByRole('link').getAttribute('href'),/3932540.*Death%27s%20Harp/);
 a.equal(await harp.locator('[data-deaths-harp-chords]').count(),1);
 const dual=await item('base:dualstring-bow:regular','Dualstring Bow');await dual.getByText(/Surpassing chance/i).first().waitFor();a.equal(await dual.locator('[data-older-named-unique-note]').count(),0);
 const sin=await item('unique:original-sin:regular','Original Sin'),sd=sin.locator('[data-older-named-unique-note]');
 await sd.waitFor();a.equal(await sd.count(),1);
 a.match(await sd.innerText(),/0\.1\.1.*wearer’s “Chaos Resistance is Zero” modifier with \+17–23% Chaos Resistance.*enemies in your Presence have zero Chaos Resistance/);
 a.match(await sd.getByRole('link').getAttribute('href'),/3696353.*Original%20Sin/);
 a.match(await sin.innerText(),/\+7–13% to Chaos Resistance/);a.match(await sin.innerText(),/Chaos Resistance of Enemies in your Presence is 0/);
 const spl=await item('unique:splinterheart:regular','Splinterheart'),spOld=spl.locator('[data-older-named-unique-note]');
 await spOld.waitFor();a.equal(await spOld.count(),1);
 a.match(await spOld.innerText(),/0\.1\.1.*Physical Damage roll went from 60–80% to 120–160%.*Divine Orb could update that roll/);
 a.match(await spOld.getByRole('link').getAttribute('href'),/3696353.*Splinterheart/);
 a.match(await spl.innerText(),/Projectiles Split towards \+2 targets/);
 const rec=await item('base:recurve-bow:regular','Recurve Bow');await rec.getByText(/(?:Attacks per second|Attack rate|Physical Damage)/i).first().waitFor();a.equal(await rec.locator('[data-older-named-unique-note]').count(),0);
 const glare=await item('unique:lioneye-s-glare:regular',"Lioneye's Glare"),gHist=glare.locator('[data-older-named-unique-note]');
 await gHist.waitFor();a.equal(await gHist.count(),1);
 a.match(await gHist.innerText(),/0\.4\.0.*no enemies in your Presence.*eligible attacks with this bow went from one extra repeat to two/);
 a.match(await gHist.getByRole('link').getAttribute('href'),/3883495.*Lioneye%27s%20Glare/);
 a.match(await glare.innerText(),/Repeatable Attacks with this Bow Repeat \+2 times if no enemies are in your Presence/);
 const hb=await item('base:heavy-bow:regular','Heavy Bow');await hb.getByText(/(?:Attack|Mark Skills)/i).first().waitFor();a.equal(await hb.locator('[data-older-named-unique-note]').count(),0);
 const zg=await item('unique:zerphi-s-genesis:regular',"Zerphi's Genesis"),zHist=zg.locator('[data-older-named-unique-note]');
 await zHist.waitFor();a.equal(await zHist.count(),1);
 a.match(await zHist.innerText(),/0\.2\.0f.*New copies stopped rolling extra Charm Slots.*existing copies unchanged.*Heavy Belt’s built-in slots/);
 a.match(await zHist.getByRole('link').getAttribute('href'),/3762929.*Zerphi%27s%20Genesis/);
 a.match(await zg.innerText(),/1–2/);
 const heavy=await item('base:heavy-belt:regular','Heavy Belt');await heavy.getByText(/Charm Slots/i).first().waitFor();a.equal(await heavy.locator('[data-older-named-unique-note]').count(),0);
 const ingenuity=await item('unique:ingenuity:regular','Ingenuity'),inOld=ingenuity.locator('[data-older-named-unique-note]');
 await inOld.waitFor();a.equal(await inOld.count(),1);
 a.doesNotMatch(await inOld.innerText(),/Required level|Level 55/);
 a.match(await inOld.innerText(),/0\.2\.0.*one 40–80% increase to bonuses from equipped rings.*separate 20–30% bonuses for the left and right rings.*Existing copies kept their old modifier.*separate from the later Charm Slot change/);
 a.match(await inOld.getByRole('link').getAttribute('href'),/3740562.*20%2D30%25.*Equipped%20Left%20Ring/);
 const utility=await item('base:utility-belt:regular','Utility Belt');await utility.getByText(/Charm Slots/i).first().waitFor();a.equal(await utility.locator('[data-older-named-unique-note]').count(),0);
 const hymn=await item('unique:hrimnor-s-hymn:regular',"Hrimnor's Hymn"),hyOld=hymn.locator('[data-older-named-unique-note]');
 await hyOld.waitFor();a.equal(await hyOld.count(),1);
 a.match(await hyOld.innerText(),/0\.1\.1.*Physical Damage went from 60–80% to 80–120%.*Divine Orb could update that roll on older copies.*separate from the 1\.0 Aftershock stacking fix/);
 a.match(await hyOld.getByRole('link').getAttribute('href'),/3696353.*Hrimnor%27s%20Hymn/);
 a.match(await hymn.innerText(),/Stun Buildup/);a.match(await hymn.innerText(),/Slam Skills you use yourself cause an additional Aftershock/);
 const oakMace=await item('base:oak-greathammer:regular','Oak Greathammer');await oakMace.getByText(/(?:Physical Damage|Stun Buildup|Attacks per second)/i).first().waitFor();a.equal(await oakMace.locator('[data-older-named-unique-note]').count(),0);
 const s=await item('unique:strugglescream:regular','Strugglescream'),h=s.locator('[data-named-amulet-instill-history]');
 await h.waitFor();a.equal(await h.getAttribute('open'),null);
 const trigger=h.locator('summary');
 a.equal(await trigger.innerText(),'0.4.0 change: one more Instilled modifier');
 await trigger.press('Enter');a.equal(await h.getAttribute('open'),'');
 a.match(await h.innerText(),/additional Instilled modifiers from 2 to 3/);
 a.match(await h.getByRole('link').getAttribute('href'),/forum\/view-thread\/3883495/);
 a.match(await s.innerText(),/Can have 3 additional Instilled Modifiers/);
 const last=await item('unique:the-last-lament:regular','The Last Lament'),lastNote=last.locator('[data-older-named-unique-note]');
 await lastNote.waitFor();a.equal(await lastNote.count(),1);
 a.match(await lastNote.innerText(),/0\.4\.0.*last loaded bolt is only preserved if you actually sacrifice the Life.*separate from the 1\.0 Compose Requiem/);
 a.doesNotMatch(await lastNote.innerText(),/300/);
 a.match(await lastNote.getByRole('link').getAttribute('href'),/3883495.*The%20Last%20Lament/);
 const des=await item('base:desolate-crossbow:regular','Desolate Crossbow');
 a.equal(await des.locator('[data-older-named-unique-note]').count(),0);
 const keel=await item('unique:keelhaul:regular','Keelhaul'),keelNote=keel.locator('[data-older-named-unique-note]');
 await keelNote.waitFor();a.equal(await keelNote.count(),1);
 a.match(await keelNote.innerText(),/0\.1\.1.*Life Flask and Mana Flask charge gain each.*0–0\.25.*fixed 0\.25 charges per second.*Divine Orb could update those two rolls.*didn’t cover the later Geyser skill/);
 a.match(await keelNote.getByRole('link').getAttribute('href'),/3696353.*The%20Keelhaul/);
 const linen=await item('base:linen-belt:regular','Linen Belt');
 a.equal(await linen.locator('[data-older-named-unique-note]').count(),0);
 const midnight=await item('unique:midnight-braid:regular','Midnight Braid');
 a.equal(await midnight.locator('[data-older-named-unique-note]').count(),0);
 console.log('PASS',e,width,'historical The Last Lament and Keelhaul with ordinary and named controls');
 await p.close();console.log('PASS',e,width,'Rondel stages, Death’s Hand Freeze scope, ordinary controls and dated Strugglescream');
}
}finally{await b.close();}})().catch(err=>{console.error(err);process.exitCode=1;});
