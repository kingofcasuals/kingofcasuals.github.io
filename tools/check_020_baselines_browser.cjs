const a=require('node:assert/strict');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'),engine=process.env.GUIDE_BROWSER||'chromium';
const base=new URL('/',process.argv[2]).href;
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE,proxy:process.env.GUIDE_PROXY?{server:process.env.GUIDE_PROXY}:undefined});try{for(const width of [390,1440]){
 const p=await b.newPage({viewport:{width,height:900},ignoreHTTPSErrors:!!process.env.GUIDE_PROXY});
 const open=async(id,version)=>{
  await p.goto(base+'#'+id);
  await p.waitForFunction(id=>document.activeElement?.closest('[data-eid]')?.dataset.eid===id,id);
  const row=p.locator('.page-view.active [data-eid="'+id+'"]'), button=row.locator('.toggle-label');
  if(await button.getAttribute('aria-expanded')==='false')await button.click();
  const d=row.locator('details[data-gem-version="'+version+'"]');
  const summary=d.locator('summary');if(!await d.evaluate(el=>el.open))await summary.press('Enter');await d.locator('table').waitFor();
  a.deepEqual(await d.locator('thead th').allTextContents(),['Property',version==='1.0.0'?'Previous':'Before '+version+'*',version==='1.0.0'?'Current':'In '+version,'Status / source'].map(x=>x));
  return {row,d};
 };
 const cells=(drawer,name)=>drawer.getByRole('rowheader',{name}).locator('..').getByRole('cell').allTextContents();
 const f='https://www.pathofexile.com/forum/view-thread/3740562#:~:text=';
 const rod=await open('p020-sk-lightning-rod','0.2.0');
 a.match(await rod.row.innerText(),/6 chains at every gem level|all gem levels/);
 const lv=rod.d.getByLabel('Published gem level');
 a.deepEqual(await lv.locator('option').evaluateAll(o=>o.map(x=>x.value)),['all','1','20']);
 for(const [v,old] of [['1','8 chains'],['20','14 chains']]) {
  await lv.selectOption(v);a.deepEqual((await cells(rod.d,/Chains before the rod arrow disappears/)).slice(0,2),[old,'6 chains']);
  a.deepEqual((await cells(rod.d,/Lightning Burst charge-up/)).slice(0,2),['Not established','1 seconds']);
 }
 a.ok(await rod.d.locator('a[href="'+f+'Lightning%20Rod%20Arrow%20now%20disappears"]').count());
 const mag=await open('p020-sup-magnified-effect','0.2.0');
 a.deepEqual((await cells(mag.d,/Cost Multiplier/)).slice(0,2),['120%','130%']);
 a.deepEqual((await cells(mag.d,/Area of Effect/)).slice(0,2),['40% more','30% more']);
 a.equal(await mag.d.getByLabel('Published gem level').count(),0);
 a.ok(await mag.d.locator('a[href="'+f+'Magnified%20Effect%20now%20has"]').count());
 const old=await open('p040-sk-lightning-rod','0.4.0');
 a.match(await old.row.innerText(),/ten Lightning Rods active instead of twenty/);
 a.doesNotMatch(await old.d.locator('tbody').innerText(),/charge-up|chains before/i);
 await p.goto(base+'#p100-sup-12-feeding-frenzy-ii');
 await p.waitForFunction(()=>document.activeElement?.closest('[data-eid]')?.dataset.eid==='p100-sup-12-feeding-frenzy-ii');
 a.equal(await p.locator('.page-view.active [data-eid="p100-sup-12-feeding-frenzy-ii"] details[data-gem-version="1.0.0"]').count(),1);
 console.log('PASS',width,'deep links, historical headers, exact 0.2 values and official sources, separate 0.4 active cap and current drawer');
 await p.close();
}}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
