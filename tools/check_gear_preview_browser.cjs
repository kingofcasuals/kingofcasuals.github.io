const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const playwright=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
if(!process.argv[2])throw Error('Usage: node tools/check_gear_preview_browser.cjs PREVIEW_URL');
const base=new URL('/',process.argv[2]).href;
const id='p100-uni-2-hand-of-weeping-black';
const authored=require('../docs/poe2/entry-art.json');
const approved=new Set(Object.values(authored).map(v=>v[0]));
const [artUrl,artWidth,artHeight]=authored[id];
(async()=>{
 const browser=await playwright[engine].launch({executablePath});
 try{
  for(const width of [320,390,1280]){
   const context=await browser.newContext({viewport:{width,height:800}});
   let outerArtRequests=0;
   await context.route('**/*',route=>{
    const url=route.request().url();
    if(url===artUrl){
     outerArtRequests++;
     return route.fulfill({contentType:'image/svg+xml',body:`<svg xmlns="http://www.w3.org/2000/svg" width="${artWidth}" height="${artHeight}"><rect width="100%" height="100%" fill="#595"/></svg>`});
    }
    return url.startsWith(base)?route.continue():route.abort();
   });
   try{
    const page=await context.newPage();page.setDefaultTimeout(12000);
    await page.goto(base);
    const home=page.locator('#page-overview.active');
    await home.waitFor();
    assert.equal(await home.locator('[data-item-gear-preview]').count(),0);
    await page.goto(base+'#'+id);
    const row=page.locator('.entry-row[data-eid="'+id+'"]:visible');
    const preview=row.locator('[data-item-gear-preview]');
    const summary=preview.locator('summary').filter({hasText:'Gear setup (preview)'});
    await summary.waitFor();
    assert.equal(await row.getByRole('button',{name:'Details for Hand of Weeping Black',exact:true}).getAttribute('aria-expanded'),'true');
    assert.equal(await preview.evaluate(el=>el.open),false);
    assert.equal(await page.locator('[data-item-gear-preview]:visible').count(),1);
    // The outer Details disclosure already owns lazy artwork. Settle it before
    // measuring requests caused by the independent inner gear preview.
    const outerArt=row.locator('[data-entry-art] img');
    await outerArt.scrollIntoViewIfNeeded();
    await outerArt.evaluate(image=>image.decode());
    assert.equal(await outerArt.getAttribute('src'),artUrl);
    assert.ok(outerArtRequests>=1);
    assert.equal(await preview.evaluate(el=>el.open),false);
    const requests=[];
    page.on('request',request=>requests.push(request.url()));
    await summary.focus();await page.keyboard.press('Enter');
    assert.equal(await preview.evaluate(el=>el.open),true);
    const body=await preview.innerText();
    for(const exp of [/GGG announced the item by name.*third-party tooltip/,/unlock and slot Raise Zombie separately/,/grants Skeletal Warrior, not Raise Zombie/,/needs no corpse or Power Charge/,/empowered and have no duration timer/,/grants no Spirit/,/take Physical Damage each time you cast Raise Zombie/,/Try one raise in a clear spot before you stack zombies/]) assert.match(body,exp);
    assert.doesNotMatch(body,/mana|off.set|drop rate|vendor/i);
    assert.equal(await preview.getByRole('link').count(),3);
    assert.match(await preview.getByRole('link',{name:/preview tooltip/}).getAttribute('href'),/^https:\/\/poe2db\.tw\/Spirit#:~:text=Raise/);
    assert.equal(await preview.getByRole('link',{name:/Raise Zombie skill card/}).getAttribute('href'),'https://poe2db.tw/us/Raise_Zombie');
    assert.equal(await preview.getByRole('link',{name:/exact item page/}).getAttribute('href'),'https://poe2db.tw/us/Hand_of_Weeping_Black');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    // Scrolling the disclosure can reveal adjacent independently lazy artwork.
    // Its own text has no data/image request beyond the existing authored card assets.
    assert.ok(requests.every(url=>approved.has(url)||new URL(url).origin===new URL(base).origin&&/\/assets\/entry-art\.[a-f0-9]{64}\.js$/.test(url)),JSON.stringify(requests));
    assert.ok(outerArtRequests>=1);
    await page.goto(base+'#skill-synergy');
    const picker=page.locator('#skill-synergy-picker[open]');
    await picker.waitFor();
    assert.doesNotMatch(await picker.innerText(),/Raise Zombie|Weeping Black|Gear setup/);
    console.log('PASS '+engine+' '+width+'px exact item drawer, collapsed keyboard disclosure, preview sources, no overflow or picker changes');
   }finally{await context.close();}
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
