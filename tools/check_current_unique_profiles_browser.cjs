'use strict';
const A=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const p=await b.newPage({viewport:{width,height:850},hasTouch:width<400,reducedMotion:'reduce'});
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   p.setDefaultTimeout(6000);
   for(const [slug,name,version,stats,ban,source] of [
    ['crown-of-the-victor','Crown of the Victor','0.2.0',{
     'Strength required':'7','Intelligence required':'7','Armour':'26','Energy Shield':'13',
     'Item rarity':'10–15% increased rarity of items found','All skills':'+1 level','Life per kill':'Gain 10','Mana per kill':'Gain 10'
    }, /10–20|Runemastered|Quality|Runic Ward|corrupt/i,'https://www.pathofexile.com/forum/view-thread/3740562'],
    ['headhunter','Headhunter','1.0',{
     'Required level':'50','Charm slots':'1–2 (implicit)','Stun Threshold':'20–30% increased','Maximum Life':'+40–60',
     'Strength':'+10–20','Dexterity':'+10–20','Rare monster kills':'Gain the monster’s modifiers for 60 seconds'
    },/20–40|corrupt|Divine Orb|20 seconds/i,'https://pathofexile2.com/community/post/683']
   ]){
    const id='unique:'+slug+':regular';
    await p.goto(base+'#item='+encodeURIComponent(id));
    const pane=p.getByRole('region',{name:name+' item details',exact:true});
    const current=pane.locator('[data-current-unique-profile]'),change=pane.locator('[data-current-unique-patch]');
    await current.getByRole('heading',{name:'Current stats',exact:true}).waitFor();
    A.equal(await current.count(),1);A.equal(await change.count(),1);
    A.equal(await current.evaluate(el=>el.nextElementSibling.matches('[data-current-unique-patch]')),true);
    const pairs=await current.locator('dt').evaluateAll(ds=>ds.map(d=>[d.textContent,d.nextElementSibling.textContent]));
    A.deepEqual(pairs,Object.entries(stats));A.doesNotMatch(await current.innerText(),ban);
    if(slug==='crown-of-the-victor'){
     const held=current.locator('[data-crown-equip-level-held]');
     A.match(await held.innerText(),/Level 5 is the base helmet’s drop level.*doesn’t confirm what level you need to wear Crown of the Victor/);
     A.equal(await held.locator('a').getAttribute('href'),'https://vaal.tools/uniques/crown_of_the_victor/#:~:text=Raw%20Data');
    }else A.equal(await current.locator('[data-crown-equip-level-held]').count(),0);
    A.equal(await pane.locator('[data-reviewed-properties]').count(),0);
    const summary=change.locator(':scope > summary');
    A.equal(await summary.innerText(),'Patch changes · '+version);
    A.equal(await change.getAttribute('open'),null);
    if(width===320)await summary.tap();else await summary.press('Space');
    A.notEqual(await change.getAttribute('open'),null);
    if(width!==320)A.ok(await summary.evaluate(e=>document.activeElement===e));
    A.ok((await change.getByRole('link',{name:'Read official source ↗',exact:true}).getAttribute('href')).startsWith(source));
    if(width!==320){
     await p.keyboard.press('Tab');
     A.ok(await change.getByRole('link',{name:'Read official source ↗',exact:true}).evaluate(e=>document.activeElement===e));
    }
    A.doesNotMatch(await change.innerText(),/10–15% increased rarity|\+10–20/);
    if(slug==='headhunter'){
     A.match(await change.innerText(),/Divine Orb/);
     A.match(await change.innerText(),/Corrupting Headhunter/);
     const old=change.locator('[data-item-before-comparison]');
     A.equal(await old.getAttribute('open'),null);
     await old.locator('summary').press('Enter');
     A.equal(await old.getByText('Strength',{exact:true}).locator('+ dd').innerText().then(t=>t.split('\n')[0]),'20–40 points');
    }else{
     A.match(await change.innerText(),/10–20%/);
     A.doesNotMatch(await change.innerText(),/1\.0|Corrupting/);
    }
    A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   console.log('PASS',engine,width,'Crown and Headhunter: exact current numbers, separate patch, keyboard and no overflow');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
