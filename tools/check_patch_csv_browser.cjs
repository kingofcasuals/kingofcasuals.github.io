const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const vm=require('node:vm');
const engine=process.env.GUIDE_BROWSER||'chromium';
if(!['chromium','firefox','webkit'].includes(engine))throw Error('Unknown browser engine');
const browser=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const executablePath=process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined);
const base=new URL('/',process.argv[2]).href;
const ledger=require('../docs/poe2/ledger.json');
const numeric=require('../docs/poe2/numeric-manifest.json');
const indexed=new Map(ledger.entries.map(row=>[row.id,row]));
const checked=row=>/^(Checked|Confirmed)/.test(row.source_status);
const csvHeader=['patch','category','entity','verdict','source_status','properties_coverage','guide_url','patch_notes_url'];
// Same measured hit-target / real-wheel approach as the Search return check.
// Paging starts a smooth scroll, so visible in one frame is not enough.
async function clickAfterPaging(p,control){
 await control.waitFor({state:'visible'});
 let target;
 for(let attempt=0;attempt<9;attempt++){
  target=await control.evaluate(async el=>{
   let previous='',stable=0,last;
   for(let frame=0;frame<80;frame++){
    await new Promise(requestAnimationFrame);
    const box=el.getBoundingClientRect(),x=box.x+box.width/2,y=box.y+box.height/2;
    const hit=el.contains(document.elementFromPoint(x,y));
    last={x,y,hit,scrollY,width:innerWidth,height:innerHeight};
    const key=[x,y,hit,scrollY].join(',');
    stable=key===previous?stable+1:0;previous=key;
    if(stable>=5)return {...last,stable:true};
   }
   return {...last,stable:false};
  });
  if(!target.stable)continue;
  if(target.hit){await p.mouse.click(target.x,target.y);return;}
  const delta=target.y-target.height/2;
  if(Math.abs(delta)<35)break;
  await p.mouse.move(target.width*.58,target.height*.68);
  await p.mouse.wheel(0,Math.max(-520,Math.min(520,delta)));
 }
 throw Error('CSV button has no stable pointer target after paging: '+JSON.stringify(target));
}
function parseCsv(text){
 assert.equal(text.charCodeAt(0),0xfeff,'UTF-8 BOM needed for Excel');
 assert.ok(text.endsWith('\r\n'),'CSV must end with CRLF');
 let row=[],rows=[],field='',i=1;
 while(i<text.length){
  assert.equal(text[i++],'"');
  while(i<text.length){
   if(text[i]!=='"'){field+=text[i++];continue;}
   i++;
   if(text[i]!=='"')break;
   field+=text[i++];
  }
  row.push(field);field='';
  if(text[i]===','){i++;continue;}
  assert.equal(text.slice(i,i+2),'\r\n');i+=2;
  rows.push(row);row=[];
 }
 assert.deepEqual(rows.shift(),csvHeader);
 assert.ok(rows.every(r=>r.length===csvHeader.length));
 return rows;
}
const verifyCsvPrimitives=async()=>{
 const source=await fs.readFile('docs/poe2/guide.js','utf8');
 const ctx=vm.createContext({URL});
 vm.runInContext(source.slice(source.indexOf('function csvCell('),source.indexOf('function patchExportCoverage(')),ctx);
 for(const payload of ['=2+2','\u00a0+formula','\tplain','\r\nline','\u200b@stuff','\u2066＝formula','-123','\u0000-thing']){
  assert.equal(ctx.csvCell(payload),'"\''+payload+'"');
 }
 assert.equal(ctx.csvCell('the "first",\nthen'),'"the ""first"",\nthen"');
 for(const url of ['https://poe2db.tw.bad/us/Version_1.0.0','https://poe2db.tw@elsewhere.example','https://user@poe2db.tw/us/Version_1.0.0','javascript:alert(1)','https://poe2db.tw/us/Search?q=Arc','https://poe2db.tw/us/Version_1.0.0\n','https://kingofcasuals.github.io/']){
  assert.equal(ctx.safePatchExportUrl(url),'');
 }
 assert.equal(ctx.safePatchExportUrl('https://kingofcasuals.github.io/#some%20id'),'https://kingofcasuals.github.io/#some%20id');
};
(async()=>{
 await verifyCsvPrimitives();
 const b=await browser.launch({executablePath});
 try{
 for(const width of [390,1280]){
 const ctx=await b.newContext({viewport:{width,height:850},acceptDownloads:true});
 const offOrigin=[];
 await ctx.route('**/*',r=>{if(r.request().url().startsWith(base))return r.continue();offOrigin.push(r.request().url());return r.abort();});
 const p=await ctx.newPage();p.setDefaultTimeout(10000);
 const download=p.getByRole('button',{name:'Download documented results (CSV)'});
 const get=async(click=()=>download.click())=>{
  const [file]=await Promise.all([p.waitForEvent('download'),click()]);
  assert.equal(file.suggestedFilename(),'king-of-casuals-1x-checked-patch-matches.csv');
  const raw=await fs.readFile(await file.path());
  assert.deepEqual([...raw.subarray(0,3)],[0xef,0xbb,0xbf]);
  return parseCsv(raw.toString('utf8'));
 };
 await p.goto(base+'#patch=1.0.0',{waitUntil:'domcontentloaded'});
 await p.locator('#page-p100.active').waitFor();
 const shown=p.locator('#container-p100 [data-eid]');
 const exportOptions=p.locator('#patch-export-options'),exportSummary=exportOptions.locator('summary');
 assert.equal(await exportOptions.getAttribute('open'),null);
 assert.equal(await download.isVisible(),false);
 await exportSummary.press('Enter');
 assert.equal(await exportOptions.getAttribute('open'),'');
 assert.ok(await exportSummary.evaluate(el=>el===document.activeElement));
 const full=await get();
 const help=p.locator('#export-help-p100');
 assert.equal(await download.getAttribute('aria-describedby'),'export-help-p100');
 assert.equal(await help.textContent(),`${full.length} documented results across all pages. Sources include English mirrors; gem stat tables and drafts are excluded.`);
 assert.ok(full.length>25,'export must include all pages');
 assert.ok(full.every(r=>/^(Checked|Confirmed)/.test(r[4])),'draft leakage');

 assert.equal(full.find(r=>r[6].endsWith('#p100-rev1208-gemling-snap'))?.[7],
  'https://pathofexile2.com/community/post/683#updated-patch-notes');
 const guideId=url=>decodeURIComponent(new URL(url).hash.slice(1));
 const firstVisible=await shown.evaluateAll(els=>els.filter(el=>el.querySelector('.source-tag.checked')).map(el=>el.dataset.eid));
 assert.deepEqual(full.slice(0,firstVisible.length).map(r=>guideId(r[6])),firstVisible);
 assert.equal(await shown.count(),25);
 const pager=p.locator('#container-p100 .result-pager').first();
 await pager.getByRole('button',{name:/Next/}).click();
 await pager.getByText(/^Page 2 of /).waitFor();
 assert.deepEqual(await get(()=>clickAfterPaging(p,download)),full,'pagination does not change exported rows');
 assert.equal(offOrigin.filter(u=>u.includes('csv')).length,0);
 const category=p.getByRole('combobox',{name:'Patch category',exact:true});
 await category.selectOption('Skills');
 const skills=await get();
 assert.deepEqual(skills,full.filter(r=>{const row=indexed.get(guideId(r[6]));return row.cat==='Skills'||row.related_cats?.includes('Skills');}));
 assert.ok(skills.length>0&&skills.length<full.length);
 const weapon=p.getByLabel('Weapon requirement (preview)',{exact:true});
 await weapon.selectOption('Dual swords');
 const dual=await get();
 assert.ok(dual.length>0&&dual.length<skills.length);
 assert.deepEqual(dual.map(r=>guideId(r[6])),
  await shown.evaluateAll(els=>els.filter(el=>el.querySelector('.source-tag.checked')).map(el=>el.dataset.eid)));
 await weapon.selectOption('');
 await category.selectOption('ALL');
 const search=p.locator('#search-p100');
 await search.fill('Feeding Frenzy II');
 const exact=await get();
 assert.equal(exact[0][2],'Feeding Frenzy II');
 const coverage=numeric['1.0.0']?.records['p100-sup-12-feeding-frenzy-ii'];
 assert.equal(exact[0][5],coverage==='complete'?'Full properties indexed':coverage==='partial'?'Partial properties indexed':'Patch note only');
 assert.equal(exact[0][6],'https://kingofcasuals.github.io/#p100-sup-12-feeding-frenzy-ii');
 assert.ok(exact.length<full.length);
 const pureDraft=ledger.entries.find(row=>row.ver.startsWith('1.')&&!checked(row)&&
  !ledger.entries.some(other=>other!==row&&other.ver.startsWith('1.')&&checked(other)&&other.entity.includes(row.entity)));
 if(pureDraft){
  await search.fill(pureDraft.entity);
  assert.match(await shown.first().textContent(),/Draft/);
  assert.ok(await download.isDisabled(),'draft-only results should not export');
 }
 await search.fill('something_that_does_not_exist_abcdef');
 assert.ok(await download.isDisabled(),'empty results should not export');
 assert.equal(await help.textContent(),'No documented results match.');
 await search.fill('');
 const watch=p.locator('#build-watchlist'),watchSummary=watch.locator(':scope > summary');
 assert.equal(await watchSummary.count(),1);assert.equal(await watch.locator('#watchlist-backup > summary').count(),1);
 await watchSummary.click();
 assert.equal(await watch.getAttribute('open'),'');assert.equal(await watch.locator('#watchlist-backup').getAttribute('open'),null);
 await watch.locator('#watchlist-input').fill('Feeding Frenzy II');
 await watch.getByRole('button',{name:'Add to watchlist'}).click();
 await watch.locator('#watchlist-filter').click();
 const watched=await get();
 assert.ok(watched.length>=1&&watched.length<full.length);
 assert.ok(watched.some(r=>r[2]==='Feeding Frenzy II'));
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no overflow');
 await p.goto(base+'#page=p050',{waitUntil:'domcontentloaded'});
 const archive=p.locator('#page-archive.active');
 await archive.waitFor();
 assert.equal(new URL(p.url()).hash,'#page=p050');
 assert.equal(await archive.locator('#source-archive').inputValue(),'CHECKED');
 assert.equal(await download.isVisible(),false);
 console.log('PASS '+engine+' '+width+'px: native CSV bytes, all checked pages, exact search and watchlist scope, disabled drafts/empty, no CSV outside 1.x');
 await ctx.close();
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
