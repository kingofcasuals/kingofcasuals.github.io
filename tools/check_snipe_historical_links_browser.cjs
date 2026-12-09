const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
if(!process.argv[2])throw Error('Usage: node tools/check_snipe_historical_links_browser.cjs BASE_URL');
const root=new URL('/',process.argv[2]).href;
const cases=[
 {id:'p040-sk-snipe',version:'0.4.0',number:['1878%','2160%'],
  passage:'Attack Damage for Icy Blast alone at gem levels 3 and 20.',
  source:'https://www.pathofexile.com/forum/view-thread/3883495#:~:text=Snipe%3A%20Icy%20blast%20now%20deals'},
 {id:'p050-sk-2-snipe',version:'0.5.0',number:['3062%','3067%'],
  passage:'Snipe: main hit, Explosion and Icy Blast Attack Damage at gem levels 3 and 20; Icy Blast Unique-origin hit bonus and radius.',
  source:'https://www.pathofexile.com/forum/view-thread/3932540#:~:text=Snipe%3A%20Now%20deals'}
];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try {
  for(const width of [390,1280]){
   const page=await browser.newPage({viewport:{width,height:840}});
   page.setDefaultTimeout(10000);
   const shards=[];
   page.on('request',r=>{if(r.url().includes('/data/gem-profile-assets/'))shards.push(r.url())});
   const check=async index=>{
    const {id,version,number,passage,source}=cases[index], next=cases[1-index];
    const row=page.locator('.page-view.active [data-eid="'+id+'"]');
    await page.waitForURL(root+'#'+id);
    await row.waitFor();
    await page.waitForFunction(entryId=>document.activeElement?.closest('[data-eid]')?.dataset.eid===entryId,id);
    const d=row.locator('details[data-gem-version="'+version+'"]');
    if(!await d.evaluate(e=>e.open))await d.locator('summary').click();
    const region=d.getByRole('region',{name:'Scrollable gem stat comparison for Snipe in patch '+version,exact:true});
    const table=region.getByRole('table',{name:'Gem stat comparison for Snipe in patch '+version,exact:true});
    await table.waitFor();
    await d.getByLabel('Published gem level').selectOption('20');
    assert.deepEqual(await table.getByRole('columnheader').allTextContents(),
     ['Property','Before '+version+'*','In '+version,'Status / source']);
    const cells=await table.locator('tbody tr').filter({hasText:/Attack Damage.*Icy Blast/s}).locator('td').allTextContents();
    assert.deepEqual(cells.slice(0,2),number);
    const sourceLink=d.getByRole('link',{name:'Read source ↗: Official · Snipe · patch '+version+' · Skill Changes · '+passage,exact:true});
    assert.equal(await sourceLink.getAttribute('href'),source);
    const sibling=d.getByRole('link',{name:'Snipe in '+next.version,exact:true});
    assert.equal(await sibling.getAttribute('href'),'#'+next.id);
    return sibling;
   };
   await page.goto(root+'#'+cases[0].id,{waitUntil:'domcontentloaded'});
   const first=await check(0);
   assert.equal(shards.length,1);
   await first.focus();
   await first.press('Enter');
   await page.waitForURL(root+'#'+cases[1].id);
   await page.locator('.page-view.active [data-eid="'+cases[1].id+'"]').waitFor();
   assert.equal(shards.length,1,'following the patch link leaves the numerical drawer lazy');
   const second=await check(1);
   assert.equal(shards.length,2);
   await second.click();
   await check(0);
   await page.goBack();
   await check(1);
   assert.equal(shards.length,2,'same-tab Back/reopen reuses both exact profiles');
   console.log('PASS '+width+'px: historical Snipe alternate patch links, keyboard/history, labelled sources and Icy Blast values');
   await page.close();
  }
 }finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
