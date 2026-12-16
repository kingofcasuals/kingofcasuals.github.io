'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:type}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   page.setDefaultTimeout(12000);
   await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   const open=async(slug,name)=>{
    await page.goto(url+'#item='+encodeURIComponent('unique:'+slug+':regular'));
    const pane=page.getByRole('region',{name:name+' item details',exact:true});
    const scope=pane.locator('[data-current-accessory-base]');
    await scope.waitFor();
    return [pane,scope];
   };
   const old=async(scope,version,href,pattern)=>{
    const past=scope.locator('details[data-accessory-earlier-patch]');
    assert.equal(await past.evaluate(el=>el.open),false);
    await past.locator('summary').focus(); await page.keyboard.press('Enter');
    assert.equal(await past.evaluate(el=>el.open),true);
    assert.equal(await past.getByRole('link',{name:'GGG '+version+' notes ↗',exact:true}).getAttribute('href'),href);
    assert.match(await past.innerText(),pattern);
   };
   const archives=async(pane,slug)=>{
    assert.equal(await pane.getByRole('link',{name:'Historical item record ↗',exact:true}).getAttribute('href'),'https://exiledb.com/uniques/'+slug);
    assert.equal(await pane.getByRole('link',{name:'Second 0.5.5 item record ↗',exact:true}).getAttribute('href'),'https://pathofmuffins.com/uniques/'+slug);
   };
   const [black,withering]=await open('blackflame','Blackflame');
   assert.match(await withering.innerText(),/^Base: Amethyst Ring/);
   const effect=withering.getByText('Withered · Fire hits only',{exact:true}).locator('+ dd');
   assert.equal(await effect.evaluate(el=>el.firstChild.textContent),'Withered you inflict also increases the Fire hit damage enemies take. It does not apply that bonus to Fire damage over time.');
   assert.equal(await effect.getByRole('link',{name:'Current named modifier ↗',exact:true}).getAttribute('href'),
    'https://poe2db.tw/us/Blackflame#:~:text=Withered%20you%20inflict%20also%20increases%20Fire%20Hit%20Damage%20Taken');
   const facts=black.locator('[data-unique-verified-facts]');
   assert.match(await facts.innerText(),/Ignite you inflict deals Chaos Damage instead of Fire Damage/);
   assert.match(await facts.innerText(),/Withered does not expire on Enemies Ignited by you/);
   assert.doesNotMatch(await withering.innerText(),/Fire hits? (?:inflict|apply) Withered|convert Fire hits/i);
   assert.match(await black.locator('[data-item-official-changes]').innerText(),/no longer applies to Fire damage over time/);
   await old(withering,'0.5.0','https://www.pathofexile.com/forum/view-thread/3932540#:~:text=The%20Blackflame%20Unique%20Ring%20no%20longer',
    /all Fire damage taken[\s\S]*1\.0 rework narrowed that last bonus to Fire hits/);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await archives(black,'blackflame');
   const [ventor,roll]=await open('ventor-s-gamble',"Ventor's Gamble");
   assert.match(await roll.innerText(),/^Base: Gold Ring/);
   const advice=roll.getByText('Check the rolls on the copy',{exact:true}).locator('+ dd');
   assert.match(await advice.innerText(),/Fire, Cold, and Lightning Resistance individually[\s\S]*separate rarity roll can be negative/);
   assert.equal(await advice.getByRole('link',{name:'Exact named roll ranges ↗',exact:true}).getAttribute('href'),'https://poe2db.tw/us/Ventors_Gamble');
   const selected=ventor.locator('[data-reviewed-properties][data-unique-roll-source]');
   assert.equal(await selected.getAttribute('data-unique-roll-source'),'https://poe2db.tw/us/Ventors_Gamble');
   const value=async label=>{
    const values=await selected.locator('li').allTextContents();
    const matches=values.filter(line=>line.startsWith(label+': '));
    assert.equal(matches.length,1,label);
    return matches[0].slice(label.length+2);
   };
   assert.equal(await value('Item rarity (base)'),'6–15% increased');
   assert.equal(await value('Item rarity (separate roll)'),'25% reduced to 25% increased');
   for(const type of ['Fire','Cold','Lightning'])assert.equal(await value(type+' Resistance'),'−40% to +40%');
   assert.doesNotMatch(await roll.innerText(),/Divine Orb|guaranteed positive|Existing copies/);
   await old(roll,'0.2.0','https://www.pathofexile.com/forum/view-thread/3740562#:~:text=The%20Ventor%27s%20Gamble%20Unique%20Ring%20grants',
    /separate item-rarity roll narrowed from 40% reduced to 40% increased[\s\S]*not the three elemental resistances/);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await archives(ventor,'ventors-gamble');
   console.log('PASS',engine,width,'Blackflame Fire hits versus Chaos Ignite and Ventor current versus historical rarity');
   await page.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
