'use strict';
const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]: browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const notes=[
 ["Ngamahu's Fire", "p100-sup-new-ngamahu-s-fire", "Supported Fire Spells you cast yourself can spend 1 Endurance Charge for an Ancestral Boost. For these spells, that means 30% more damage and 25% increased area of effect.", "https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/data/skills.json#L1218454", "https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/data/keywords.json#L162"],
 ["Varashta's Blessing", "sg-7c25b85398eeef5d", "The tooltip says supported skills deal 10% more damage for each different Command skill you used in the last 15 seconds. The internal stat name says 8 seconds. Skills used by minions don’t qualify.", "https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/data/skills.json#L1235421"],

 [
  "Sand and Death",
  "p100-rev1210-sand-and-death",
  "Supported melee hits that kill a blinded enemy grant Sand-Ingrained. Outside Sand Stance, a skill with a Sand Stance bonus can spend it to get that bonus. Supported skills can’t inflict Blind.",
  "https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/data/skills.json#L1225580", "https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/data/keywords.json#L3850"
 ],
 [
  "Compound Fracture",
  "p100-rev1211-compound-fracture",
  "Supported hits on Heavy Stunned enemies aggravate Bleeding. Aggravated Bleeding treats the enemy as moving, so it deals 100% extra damage even while they stand still.",
  "https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/data/skills.json#L1225236", "https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/data/keywords.json#L90"
 ],
 [
  "Electrocute",
  "p100-sup-12",
  "Lightning damage from supported hits builds up Electrocution. Once Electrocuted, the enemy can’t act for 5 seconds by default.",
  "https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/data/skills.json#L1199043", "https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/data/keywords.json#L1202"
 ],
 [
  "Atziri's Allure",
  "p100-sup-9-atziri-s-allure",
  "A target normally has a limit of one Curse. Supported Curses you cast yourself ignore that limit but also reflect back onto you.",
  "https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/data/skills.json#L1185371", "https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/data/keywords.json#L958"
 ],
 [
  "Blood Reave",
  "p100-sup-new-blood-reave",
  "Supported melee hits that kill a bleeding enemy grant Blood-Soaked. Outside Blood Stance, a skill with a Blood Stance bonus can spend it to get that bonus. Supported skills can’t inflict Bleeding.",
  "https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/data/skills.json#L1187538", "https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/data/keywords.json#L390"
 ],
 [
  "Adhesive Grenades I",
  "p100-support-review-adhesive-grenades-i",
  "Supported grenades stop where they first land instead of bouncing.",
  "https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/data/skills.json#L1182887"
 ],
 [
  "Astral Projection",
  "p100-support-review-astral-projection",
  "Supported Novas are centred on the target instead of on you.",
  "https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/data/skills.json#L1185218"
 ],
 [
  "Embitter",
  "p100-support-review-embitter",
  "If a supported skill would gain extra hit damage of another type, it gains that damage as Cold instead.",
  "https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/data/skills.json#L1199613"
 ],
 [
  "Gambleshot",
  "p100-support-review-gambleshot",
  "Supported projectiles that aren’t aimed at the ground randomly Fork, Chain one extra time, or Pierce one extra time.",
  "https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/data/skills.json#L1205522"
 ],
 [
  "Withering Touch",
  "p100-support-review-withering-touch",
  "Supported hits can inflict Withered based on Chaos damage dealt relative to the enemy’s Ailment Threshold. The chance can surpass 100%.",
  "https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/data/skills.json#L1237451"
 ],
 [
  "Break Posture",
  "sg-54597f30b9898a9e",
  "Supported Attack hits Daze enemies when they fully break the enemy’s Armour.",
  "https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/data/skills.json#L1195066"
 ],
 ["Helbrym's Hide", "sg-60523eefe05c8c8b", "Helbrym’s Composure stores the damage you take. When it expires, you gain Guard equal to 50% of the stored damage and Rage equal to 3% of the same damage.", "https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/data/skills.json#L1207409", "https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/data/keywords.json#L1978"],
 ["Vampirism", "p100-sup-new-vampirism", "Vampirically Boosted Strikes deal 30% more Physical damage and leech 30% of Physical damage as Life.", "https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/data/skills.json#L1233908", "https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/data/keywords.json#L4542"],
 ["Selfless Remnants", "p100-support-review-selfless-remnants", "When you pick up a Remnant from a supported skill, allies in your Presence get its effect instead of you. Presence has a base radius of 4 metres.", "https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/data/skills.json#L1225980", "https://github.com/repoe-fork/poe2/blob/7e93110c833f3308300521bae822862e9f1c1c44/data/keywords.json#L3514"],
];
const selector='[data-pinned-support-effect]';
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  // Give each group its own page so WebKit's history-write limit doesn't mask a failed assertion.
  for(const width of [320,390,1920])for(let start=0;start<notes.length;start+=8){
   const p=await b.newPage({viewport:{width,height:width===1920?1080:844},reducedMotion:'reduce'});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(9000);
   await p.route('**/*',r=>r.request().url().startsWith(base)&&!['image','media','font'].includes(r.request().resourceType())?r.continue():r.abort());
   await p.goto(base+'#page=search-roadmap',{waitUntil:'domcontentloaded'});
   const results=p.locator('#container-global'),q=p.locator('#search-global'),scope=p.locator('#source-global');
   await results.locator('.entry-row').first().waitFor();
   const open=async(name,id,version='1.0.0')=>{
    await q.fill(version+' '+name);
    const card=results.locator('[data-eid="'+id+'"]');
    await card.locator('.toggle-label').press('Enter');
    return card;
   };
   for(const [name,id,copy,source,keyword] of notes.slice(start,start+8)){
    const card=await open(name,id);
    const note=card.locator(selector),link=note.locator('a').first();
    await note.scrollIntoViewIfNeeded();
    A.equal(await note.count(),1,name);
    A.equal(await note.innerText(),'RePoE 1.0.0.2.8 ↗ '+copy+(keyword?' Mechanic ↗':''));
    A.deepEqual(await note.locator('a').evaluateAll(links=>links.map(a=>[a.href,a.rel])),(keyword?[source,keyword]:[source]).map(url=>[url,'noopener noreferrer']));
    A.equal(await link.getAttribute('href'),source);
    A.equal(await link.getAttribute('rel'),'noopener noreferrer');
    A.equal(await card.locator('details '+selector).count(),0);
    A.ok(await note.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().left>=-1&&e.getBoundingClientRect().right<=innerWidth+1),name+' overflow at '+width);
    await p.goBack({waitUntil:'commit'});
    await card.locator('.toggle-label[aria-expanded="false"]').waitFor();
    A.equal(await q.inputValue(),'1.0.0 '+name);
    await scope.selectOption('NUMERIC');
    A.equal(await results.locator(selector).count(),0);
    await scope.selectOption('ALL');
   }
   if(start+8>=notes.length)for(const [n,id,v] of [
    ['Eternal Mark','sg-e6546f44fe1724f2'],
    ['Fan the Flames','p100-sup-12-fan-the-flames'],
    ['Adhesive Grenades II','p100-support-review-adhesive-grenades-ii'],
    ['Withering Touch','p010e-sup-withering-touch','0.1.0e'],
    ['Charged Mark','sg-a4f1eee3a5b9dbf6'],
    ['Wasting Hex','p100-sup-new-wasting-hex'],
    ['Fist of War III','p100-support-review-fist-of-war-iii']
   ]){
    const card=await open(n,id,v);
    A.equal(await card.locator(selector).count(),0,id);
    if(['Charged Mark','Wasting Hex','Fist of War III'].includes(n))await card.locator('[data-database-gem-note]').waitFor();
    await p.goBack({waitUntil:'commit'});
    await card.locator('.toggle-label[aria-expanded="false"]').waitFor();
   }
   A.deepEqual(errors,[]);await p.close();
   if(start+8>=notes.length)console.log('PASS',engine,width,notes.length,'attributed effects, Back, official-only filter, 7 negative identities');
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
