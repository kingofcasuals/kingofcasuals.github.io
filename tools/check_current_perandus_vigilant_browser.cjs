'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const type=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
const rows=[
 ['perandus-seal','Perandus Seal','Gold Ring',40,'Perandus_Seal','ItemFoundRarityIncrease',
  '6–15% increased Rarity of Items found',['+30–50 to maximum Mana','+5–10 to all Attributes','10–15% increased Quantity of Gold Dropped by Slain Enemies']],
 ['vigilant-view','Vigilant View','Emerald Ring',26,'Vigilant_View','IncreasedAccuracy',
  '+120–160 to Accuracy Rating',['+100–150 to Accuracy Rating','+100–150 to Evasion Rating','10–20% increased Rarity of Items found','+20–30 to Dexterity','Enemies have an Accuracy Penalty against you based on Distance','Maximum Chance to Evade is 50%']]
];
(async()=>{
 const browser=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
   try{
    await p.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
    const open=async(id,name)=>{
     await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
     const body=p.getByRole('region',{name:name+' item details',exact:true});
     await body.getByRole('heading',{name:name+' item details',exact:true}).first().waitFor({timeout:24000});
     return body;
    };
    for(const [slug,name,baseName,level,db,family,implicit,explicit] of rows){
     const id='unique:'+slug+':regular',body=await open(id,name),panel=body.locator('[data-named-ring-native]');
     await panel.waitFor({timeout:24000});assert.equal(await panel.count(),1,id);
     assert.equal(await panel.locator(':scope > p').first().textContent(),baseName,id);
     assert.equal(await panel.locator('.item-detail-requirements').textContent(),'Equip requirements: level '+level,id);
     assert.deepEqual(await panel.locator(':scope > h5').allTextContents(),['Built-in modifier','Unique modifiers'],id);
     assert.deepEqual(await panel.locator(':scope > ul').first().locator('li').allTextContents(),[implicit],id);
     assert.deepEqual(await panel.locator(':scope > ul').last().locator('li').allTextContents(),explicit,id);
     assert.deepEqual(await panel.locator('a').evaluateAll(xs=>xs.map(x=>x.href)),[
      'https://vaal.tools/uniques/'+slug.replaceAll('-','_')+'/',
      'https://mobalytics.gg/poe-2/database/rings/'+slug,'https://poe2db.tw/us/'+db+'#:~:text='+family],id);
     assert.equal(await body.locator('[data-reviewed-properties]').count(),0,id);
     assert.equal(await panel.locator('details').count(),0,id);
     const ordinary=await open('base:'+baseName.toLowerCase().replace(' ','-')+':regular',baseName);
     const currentBase=ordinary.locator('[data-item-current-implicits] li');
     await currentBase.waitFor({timeout:24000});
     assert.deepEqual(await currentBase.allTextContents(),[slug==='vigilant-view'?'+120–160 Accuracy Rating.':implicit+'.'],id);
     const older=ordinary.locator('[data-item-historical-ranges]');
     assert.equal(await older.locator('summary').textContent(),'Older built-in modifiers (0.5.5.10)',id);
     assert.deepEqual(await older.locator('li').allTextContents(),[implicit],id);
     assert.equal(await ordinary.locator('[data-named-ring-native]').count(),0,id);
     for(const line of explicit)assert.equal(await ordinary.getByText(line,{exact:true}).count(),0,id);
     console.log('PASS',engine,width,id,'and ordinary base control');
    }
    const snake=await open('unique:snakepit:regular','Snakepit');
    const snakes=snake.locator('[data-named-ring-native]');
    await snakes.waitFor({timeout:24000});
    assert.equal(await snakes.locator('.item-detail-requirements').textContent(),'Equip requirements: level 32');
    assert.deepEqual(await snakes.locator(':scope > ul').first().locator('li').allTextContents(),['7–10% increased Cast Speed']);
    assert.deepEqual(await snakes.locator(':scope > ul').last().locator('li').allTextContents(),[
     '20–30% increased Spell Damage','10–15% increased Cast Speed',
     'Left ring slot: Projectiles from Spells cannot Chain','Left ring slot: Projectiles from Spells Fork',
     'Right ring slot: Projectiles from Spells Chain +1 times','Right ring slot: Projectiles from Spells cannot Fork',
     'Projectiles from Spells cannot Pierce'
    ]);
    assert.deepEqual(await snakes.locator('a').evaluateAll(xs=>xs.map(x=>x.href)),[
     'https://vaal.tools/uniques/snakepit/','https://poe2k.com/db/uniques/snakepit',
     'https://poe2db.tw/us/Snakepit#:~:text=IncreasedCastSpeed'
    ]);
    assert.equal(await snake.locator('[data-unique-verified-facts],[data-reviewed-properties],[data-item-before-comparison]').count(),0);
    const pearl=await open('base:pearl-ring:regular','Pearl Ring');
    const implicit=pearl.locator('[data-item-current-implicits] li');
    await implicit.waitFor({timeout:24000});
    assert.deepEqual(await implicit.allTextContents(),['7–10% increased Cast Speed.']);
    const old=pearl.locator('[data-item-historical-ranges]');
    assert.equal(await old.locator('summary').textContent(),'Older built-in modifiers (0.5.5.10)');
    assert.deepEqual(await old.locator('li').allTextContents(),['7–10% increased Cast Speed']);
    assert.equal(await pearl.locator('[data-named-ring-native]').count(),0);
    assert.doesNotMatch(await pearl.innerText(),/ring slot: Projectiles from Spells|cannot Pierce|10–15% increased Cast Speed/);
    console.log('PASS',engine,width,'Snakepit left/right Spell-only scope and Pearl Ring current/old controls');
   }finally{await p.close();}
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
