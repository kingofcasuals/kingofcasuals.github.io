'use strict';
const a=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
try{const p=await b.newPage({viewport:{width:390,height:850},reducedMotion:'reduce'});
await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
const item=async(id,name)=>{
 await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
 const panel=p.getByRole('region',{name:name+' item details',exact:true});
 await panel.getByRole('heading',{name:name+' item details',exact:true}).waitFor({timeout:30000});
 return panel;
};
const current=await item('base:sacrificial-regalia:regular','Sacrificial Regalia');
const fold=current.locator('[data-regalia-runeforged-outcomes]');
await fold.waitFor({timeout:30000});
a.equal(await fold.getAttribute('open'),null);
a.doesNotMatch(await current.innerText(),/2–4% increased Chaos Damage per equipped/);
await fold.locator('summary').press('Enter');
a.deepEqual(await fold.locator('ol li').allTextContents(),[
 'No additional modifier is listed. Exact outcome ↗',
 '1% increased maximum Life per equipped Corrupted Item. Exact outcome ↗',
 '+1% to all Resistances per equipped Corrupted Item. Exact outcome ↗',
 '2–4% increased Chaos Damage per equipped Corrupted Item. Exact outcome ↗',
]);
a.deepEqual(await fold.locator('a').evaluateAll(links=>links.map(x=>x.getAttribute('href'))),[
 'https://poe2db.tw/us/Runeforged_Sacrificial_Regalia',
 ...[3170,3171,3172,3173].map(n=>'https://vaal.tools/items/body_armour_runeforged_sacrificial_regalia_'+n+'/'),
]);
a.equal(await fold.getByText('All four grant +1 to the level of all Corrupted Skill Gems.',{exact:true}).count(),1);
await p.goto('about:blank');
const other=await item('unique:morior-invictus:regular','Morior Invictus');
await other.locator('[data-current-armour-variant]').waitFor({timeout:30000});
a.equal(await other.locator('[data-regalia-runeforged-outcomes]').count(),0);
console.log('PASS',engine,'exact four Runeforged Sacrificial Regalia outcomes and distinct neighbouring Unique guard');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
