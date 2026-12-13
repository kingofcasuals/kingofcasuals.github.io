const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:browser}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const rows={"p100-sup-sys1-accelerated-growth-ii":["Malignant Growth","Malignant Growth's triggered explosion has a 2.5-metre base radius and occurs after 3 seconds in both the Attack and Spell versions.","03/statdescriptions.bundle.bin",false],"p100-sup-sys1-catalysing-elements":["Catalysing Elements","The triggered Elemental Discharge has a 2-metre base radius in both the Attack and Spell versions. This is not the radius of the supported skill.","58/statdescriptions.bundle.bin",false],"p100-sup-sys1-mana-flare":["Mana Flare","Both Attack and Spell versions of the triggered flare consume 25% of current Mana to deal that much Fire damage. The flare has a 2-metre base radius.","67/statdescriptions.bundle.bin",true],"p100-sup-new-sevira-s-devotion":["Sevira's Devotion","The primary Blood Nova consumes 25% of current Life to deal that much base Physical Attack damage. Its base radius is 2 metres.","82/statdescriptions.bundle.bin",false],"p100-sup-new-solerai-s-spite":["Solerai's Spite","The Orb lasts 5 seconds and its base Ignite radius is 3 metres.","44/statdescriptions.bundle.bin",false],"p100-sup-new-armour-implosion":["Armour Implosion","The triggered Implosion has a 1.2-metre base radius.","7F/statdescriptions.bundle.bin",false],"p100-sup-new-explosive-retreat":["Explosive Retreat","The triggered explosion has a 1.5-metre base radius.","2C/statdescriptions.bundle.bin",false],"p100-sup-new-grounding-rod":["Grounding Rod","The triggered Lightning Burst has a 2-metre base radius and converts 100% of its Physical damage to Lightning damage.","1C/statdescriptions.bundle.bin",false],"p100-sup-new-infernal-empowerment":["Infernal Empowerment","The triggered fire explosion has a 1.6-metre base radius.","55/statdescriptions.bundle.bin",false],"p100-sup-new-reprieve":["Reprieve","Reprieve has a 3.5-metre base radius, lasts 1 second, and Slows targets by 40%. This is the triggered Reprieve, not a stat granted to the linked skill.","01/balance.datc64.1.bundle.bin",false],"p100-sup-2-crater":["Crater","On impact, Crater creates 3 Fissures, up to a limit of 9. Each lasts 10 seconds and has a base length of 1.5 metres.","69/statdescriptions.bundle.bin",true],"p100-sup-2-bramble-ground":["Brambleslam","Brambleslam creates 3 Brambles; they last 8 seconds and have a 1-metre base radius.","0B/statdescriptions.bundle.bin",true],"p100-sup-2-dreamer-s-toll":["Dreamer's Knell","The Bell's linked client record lists an 8-second duration and a 1-metre shockwave radius. Unused Bell-count and Combo descriptions are not reported as active rules.","0C/statdescriptions.bundle.bin",true],"p100-sup-10-eonyr-s-thunder":["Eonyr's Thunder","The triggered Voltaic Fulmination has a 2-metre base radius and deals Lightning damage equal to 15% of the corpse’s maximum Life.","00/statdescriptions.bundle.bin",false],"p100-support-review-poison-spores":["Poison Spores","Up to 1 Pustule can attach to an enemy. The explosion has a 1-metre base radius; Poison damage taken can grant up to 300% more explosion damage and up to 1.5 metres of additional radius.","27/statdescriptions.bundle.bin",true],"p100-sup-sys1-living-lightning-i":["Living Lightning I","Living Lightnings last 30 seconds and disperse after 3 bolts. Tier I has a limit of 5 Living Lightnings in both Attack and Spell versions.","Tiny.V3.2.bundle.bin",false],"p100-sup-sys1-living-lightning-ii":["Living Lightning II","Living Lightnings last 30 seconds and disperse after 3 bolts. Tier II has a limit of 8 Living Lightnings in both Attack and Spell versions.","Tiny.V3.2.bundle.bin",true]};
const sourcedPatchValues=new Set(['p100-sup-sys1-accelerated-growth-ii','p100-sup-sys1-catalysing-elements',
 'p100-sup-10-eonyr-s-thunder','p100-support-review-poison-spores']);
(async()=>{const b=await browser.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of [390,1440]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(12000);
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const payloads=[];p.on('response',r=>{if(r.url().includes('/data/client-numerics/'))payloads.push([r.url(),r.status()]);});
  for(const [i,[name,note,fragment,historical]] of Object.entries(rows)){
   await p.goto(base+'#'+i);
   const row=p.locator('.page-view.active .entry-row.open[data-eid="'+i+'"]');await row.waitFor();
   const patch=row.locator('details[data-gem-version="1.0.0"]');
   assert.equal(await patch.count(),Number(sourcedPatchValues.has(i)));
   if(sourcedPatchValues.has(i))assert.equal(await patch.evaluate(el=>el.open),false);
   assert.equal(await row.locator('details[data-client-build="0.5.5.10"]').count(),Number(historical));
   const trigger=row.getByRole('button',{name:'Details for '+name,exact:true});
   const triggerEl=await trigger.elementHandle();
   await p.waitForFunction(el=>document.activeElement===el&&el.getAttribute('aria-expanded')==='true',triggerEl);
   const drawer=row.locator('details[data-client-build="1.0.0.2"]');
   const summary=drawer.locator('summary');
   await summary.press('Enter');
   assert.equal(await summary.evaluate(el=>document.activeElement===el),true,'keyboard stays on the matching disclosure');
   assert.equal(await drawer.evaluate(el=>el.open),true,'the exact client drawer opened');
   await drawer.getByText(note,{exact:false}).waitFor();
   const link=drawer.getByRole('link',{name:/English (?:triggered skill|Living Lightning skill) description/});
   const url='https://patch-poe2.poecdn.com/1.0.0.2/Bundles2/'+(fragment.startsWith('Tiny')?'':'Folders/data/')+fragment;
   assert.equal(await link.getAttribute('href'),url,name);
  }
  assert.ok(payloads.length && payloads.every(([u,status])=>status===200 && /1\.0\.0\.2-[a-f0-9]\.[a-f0-9]{64}\.json$/.test(u)));
  await p.goto(base+'#p100-sup-rem-rapid-attacks-iii');
  const rapid=p.locator('.page-view.active .entry-row.open[data-eid="p100-sup-rem-rapid-attacks-iii"]');await rapid.waitFor();
  assert.equal(await rapid.getByRole('link',{name:/Rapid Attacks III — (?:acquisition|rename) line/}).count(),2);
  assert.match(await rapid.innerText(),/Availability unclear/);
  console.log('PASS',engine,width,Object.keys(rows).length,'exact records, pinned English links, separate historical labels and Rapid Attacks hold');
  await p.close();
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
