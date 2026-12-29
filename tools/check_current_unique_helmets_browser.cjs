'use strict';
const {assertReviewedArmourProjection}=require('./assert-reviewed-armour-projection.cjs');
const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium',pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),site=process.argv[2];
const data={
 "census": [
  {
   "id": "unique:abyssus:regular",
   "name": "Abyssus"
  },
  {
   "id": "unique:alpha-s-howl:regular",
   "name": "Alpha's Howl"
  },
  {
   "id": "unique:assailum:regular",
   "name": "Assailum"
  },
  {
   "id": "unique:atsak-s-sight:regular",
   "name": "Atsak's Sight"
  },
  {
   "id": "unique:atziri-s-disdain:regular",
   "name": "Atziri's Disdain"
  },
  {
   "id": "unique:black-sun-crest:regular",
   "name": "Black Sun Crest"
  },
  {
   "id": "unique:blood-price:regular",
   "name": "Blood Price"
  },
  {
   "id": "unique:bronzebeard:regular",
   "name": "Bronzebeard"
  },
  {
   "id": "unique:constricting-command:regular",
   "name": "Constricting Command"
  },
  {
   "id": "unique:cornathaum:regular",
   "name": "Cornathaum"
  },
  {
   "id": "unique:corona-of-the-red-sun:regular",
   "name": "Corona of the Red Sun",
   "ranges": [
    "Maximum Life +60–80",
    "Fire Resistance +20–25%"
   ],
   "poe2db": "https://poe2db.tw/us/Corona_of_the_Red_Sun",
   "group": "direct"
  },
  {
   "id": "unique:crown-of-eyes:regular",
   "name": "Crown of Eyes"
  },
  {
   "id": "unique:crown-of-the-pale-king:regular",
   "name": "Crown of the Pale King"
  },
  {
   "id": "unique:crown-of-the-victor:regular",
   "name": "Crown of the Victor"
  },
  {
   "id": "unique:crown-of-thorns:regular",
   "name": "Crown of Thorns"
  },
  {
   "id": "unique:decree-of-acuity:regular",
   "name": "Decree of Acuity"
  },
  {
   "id": "unique:deidbell:regular",
   "name": "Deidbell"
  },
  {
   "id": "unique:elevore:regular",
   "name": "Elevore",
   "ranges": [
    [
     "Maximum Life per Charm",
     "+30–50"
    ]
   ],
   "poe2db": "https://poe2db.tw/us/Elevore",
   "group": "reviewed"
  },
  {
   "id": "unique:erian-s-cobble:regular",
   "name": "Erian's Cobble"
  },
  {
   "id": "unique:ezomyte-peak:regular",
   "name": "Ezomyte Peak",
   "ranges": [
    "Armour: 50–100% increased",
    "Maximum Life +50–80",
    "Life regeneration per second: 3–6"
   ],
   "poe2db": "https://poe2db.tw/us/Ezomyte_Peak",
   "group": "direct"
  },
  {
   "id": "unique:fidelio:regular",
   "name": "Fidelio"
  },
  {
   "id": "unique:glimpse-of-chaos:regular",
   "name": "Glimpse of Chaos",
   "ranges": [
    [
     "Fire Resistance",
     "−30% to +30%"
    ],
    [
     "Cold Resistance",
     "−30% to +30%"
    ],
    [
     "Lightning Resistance",
     "−30% to +30%"
    ]
   ],
   "poe2db": "https://poe2db.tw/us/Glimpse_of_Chaos",
   "group": "reviewed"
  },
  {
   "id": "unique:goldrim:regular",
   "name": "Goldrim"
  },
  {
   "id": "unique:greymake:regular",
   "name": "Greymake"
  },
  {
   "id": "unique:heatshiver:regular",
   "name": "Heatshiver"
  },
  {
   "id": "unique:horns-of-bynden:regular",
   "name": "Horns of Brynden"
  },
  {
   "id": "unique:indigon:regular",
   "name": "Indigon"
  },
  {
   "id": "unique:innsmouth:regular",
   "name": "Innsmouth"
  },
  {
   "id": "unique:ironride:regular",
   "name": "Ironride"
  },
  {
   "id": "unique:keeper-of-the-arc:regular",
   "name": "Keeper of the Arc"
  },
  {
   "id": "unique:leer-cast:regular",
   "name": "Leer Cast"
  },
  {
   "id": "unique:mask-of-the-sanguimancer:regular",
   "name": "Mask of the Sanguimancer"
  },
  {
   "id": "unique:mask-of-the-stitched-demon:regular",
   "name": "Mask of the Stitched Demon"
  },
  {
   "id": "unique:mind-of-the-council:regular",
   "name": "Mind of the Council"
  },
  {
   "id": "unique:myris-uxor:regular",
   "name": "Myris Uxor"
  },
  {
   "id": "unique:radiant-grief:regular",
   "name": "Radiant Grief",
   "ranges": [
    "Evasion Rating: 80–100% increased"
   ],
   "poe2db": "https://poe2db.tw/us/Radiant_Grief",
   "group": "direct"
  },
  {
   "id": "unique:sandstorm-visage:regular",
   "name": "Sandstorm Visage"
  },
  {
   "id": "unique:scold-s-bridle:regular",
   "name": "Scold's Bridle"
  },
  {
   "id": "unique:solus-ipse:regular",
   "name": "Solus Ipse"
  },
  {
   "id": "unique:starkonja-s-head:regular",
   "name": "Starkonja's Head"
  },
  {
   "id": "unique:the-black-insignia:regular",
   "name": "The Black Insignia"
  },
  {
   "id": "unique:the-bringer-of-rain:regular",
   "name": "The Bringer of Rain"
  },
  {
   "id": "unique:the-devouring-diadem:regular",
   "name": "The Devouring Diadem"
  },
  {
   "id": "unique:the-hallowed-monarch:regular",
   "name": "The Hallowed Monarch"
  },
  {
   "id": "unique:the-hollow-mask:regular",
   "name": "The Hollow Mask"
  },
  {
   "id": "unique:the-honoured-dead:regular",
   "name": "The Honoured Dead"
  },
  {
   "id": "unique:the-smiling-knight:regular",
   "name": "The Smiling Knight"
  },
  {
   "id": "unique:the-three-dragons:regular",
   "name": "The Three Dragons"
  },
  {
   "id": "unique:the-vertex:regular",
   "name": "The Vertex"
  },
  {
   "id": "unique:the-vile-knight:regular",
   "name": "The Vile Knight"
  },
  {
   "id": "unique:thrillsteel:regular",
   "name": "Thrillsteel"
  },
  {
   "id": "unique:veil-of-the-night:regular",
   "name": "Veil of the Night"
  },
  {
   "id": "unique:vestige-of-darkness:regular",
   "name": "Vestige of Darkness"
  },
  {
   "id": "unique:visage-of-ayah:regular",
   "name": "Visage of Ayah"
  },
  {
   "id": "unique:wings-of-caelyn:regular",
   "name": "Wings of Caelyn"
  }
 ],
 "historical_only": [
  "Forbidden Gaze",
  "The Deepest Tower"
 ]
};
const before=process.env.BASELINE==='1';
(async()=>{const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
try{
 for(const width of [390,1920]){
  const p=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(13000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());
  for(const item of data.census){
   await p.goto(site+'#item='+encodeURIComponent(item.id));
   const pane=p.getByRole('region',{name:item.name+' item details',exact:true});
   const body=pane.locator('[aria-live="polite"]');await body.waitFor();
   const selector='[id="item-panel-'+item.id+'"] [aria-live="polite"]';
   await p.waitForFunction(s=>{const t=document.querySelector(s)?.innerText?.trim();return t&&!t.includes('Loading item details');},selector);
   const group=body.locator('[data-unique-roll-source]');
   const expected=item.ranges?.map(r=>Array.isArray(r)?r.join(': '):r);
   const unprojected=before?expected:await assertReviewedArmourProjection(A,body,item,expected);
   if(unprojected?.length&&!before)await group.getByText(unprojected[0],{exact:true}).waitFor();
   const shown=await group.locator('li').allTextContents();
   if(expected){
    if(before)A.ok(expected.every(line=>!shown.includes(line)),item.name);
    else if(unprojected?.length){
     A.equal(await group.count(),1,item.name);
     A.equal(await (item.id==='unique:glimpse-of-chaos:regular'?group.getByRole('heading',{name:'Selected 1.0 rolls · PoE2DB ↗',exact:true}):group).getByRole('link').getAttribute('href'),item.poe2db,item.name);
     if(item.group==='direct')A.deepEqual(shown,unprojected,item.name);
     else A.deepEqual(shown.slice(-unprojected.length),unprojected,item.name);
    }
   }
   if(item.name==='Blood Price'){
    A.equal(shown.length,0);A.match(await body.innerText(),/25–33% of their Life cost/);
    A.doesNotMatch(await body.innerText(),/15–20% of their Life cost/i);
   }
   if(item.name==='The Vertex')A.deepEqual(shown,['Evasion and Energy Shield: 100–150% increased','Critical hit chance: 20–30% increased','Chaos Resistance: +13–17%']);
   if(item.name==='Radiant Grief')A.doesNotMatch(shown.join(' '),/Runemastered|30–50|25–35|Ignite/i);
   if(item.name==='Ezomyte Peak')A.doesNotMatch(shown.join(' '),/Area of Effect|Stun Threshold/i);
   if(item.name==='The Hallowed Monarch')A.match(await body.innerText(),/Holyflame Link/);
   if(item.name==='Horns of Brynden')A.match(await body.innerText(),/Horns of Bynden/);
   const pain=body.locator('[data-exact-current-item-note="crown-of-thorns-pain-attunement"]');
   if(item.id==='unique:crown-of-thorns:regular'&&!before){
    await pain.waitFor();A.equal(await pain.count(),1);
    A.equal(await pain.evaluate(e=>e.firstChild.textContent.trim()),'If an enemy hits you while you’re on Low Life, you deal 20% more damage for 8 seconds. Hits against you have 50% more Critical Damage Bonus, even when you’re not on Low Life.');
    A.deepEqual(await pain.getByRole('link').evaluateAll(xs=>xs.map(a=>a.href)),[
     'https://vaal.tools/mechanics/pain_attunement/','https://github.com/grindinggear/poe2-skilltree-export/blob/1a72b08b75823aae3110523a81f164a99511e7e7/data.json']);
    A.match(await body.innerText(),/Pain Attunement/);
   }else A.equal(await pain.count(),0,item.id);
   A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),item.name);
   console.log(JSON.stringify({engine,width,id:item.id,shown}));
  }
  if(!before)for(const id of ['base:twig-circlet:regular','unique:crown-of-thorns:runemastered','socketable:legacy-of-crown-of-thorns:regular']){
   await p.goto(site+'#item='+encodeURIComponent(id));
   const selector='[id="item-panel-'+id+'"] [aria-live="polite"]';
   const body=p.locator(selector);
   await body.waitFor();
   await p.waitForFunction(s=>{const t=document.querySelector(s)?.innerText?.trim();return t&&!/Loading item details|Unable to load item details/i.test(t);},selector);
   A.equal(await body.locator('[data-exact-current-item-note="crown-of-thorns-pain-attunement"]').count(),0,id);
  }
  await p.goto(site+'#items');
  const version=p.getByRole('combobox',{name:'Version',exact:true});
  const q=p.getByRole('combobox',{name:'Search item catalogue'});await q.waitFor();
  for(const name of data.historical_only){
   await version.selectOption('current');
   await q.fill(name);
   await p.getByText('No match in the item catalogue.',{exact:true}).waitFor();
   await version.selectOption('historic');
   const result=p.getByRole('button',{name:'Details for '+name,exact:true});await result.waitFor();
   console.log(JSON.stringify({engine,width,archivedOnly:name}));
  }
  A.deepEqual(errors,[]);await p.close();
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
