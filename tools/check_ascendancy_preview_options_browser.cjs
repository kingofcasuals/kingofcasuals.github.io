const a=require('node:assert/strict'), {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href, samples=[[60287,3],[36189,5],[18158,3],[57008,3],[42151,3],[42416,2],[57141,5],[16433,2],[3781,4]];
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE});try{for(const width of [390,1280]){
 const p=await b.newPage({viewport:{width,height:920}});p.setDefaultTimeout(10000);
 const requests=[];p.on('request',r=>requests.push(r.url()));
 let script, gate=new Promise(r=>script=r);
 await p.route('**/passive-map/map.*.js',async r=>{await gate;return r.continue();});
 await p.goto(base+'passive-map/',{waitUntil:'commit'});
 await p.getByText(/Loading the 1\.0\.1 passive map/).waitFor();a.equal(requests.some(u=>u.includes('/tree.')),false);
 script();await p.locator('canvas').waitFor();
 const chooser=p.getByRole('dialog',{name:'Choose your class'});
 await chooser.getByRole('button',{name:'Cancel',exact:true}).click();
 await chooser.waitFor({state:'hidden'});
 await p.waitForFunction(()=>document.activeElement.id==='planner-choose');
 a.equal(await p.locator('#map').getAttribute('data-mode'),'inspect');
 const filter=p.getByRole('searchbox',{name:'Find a passive'});
 const check=async (el,n)=>{await el.waitFor();a.equal(await el.getAttribute('open'),null);await el.locator('summary').press('Enter');a.equal(await el.locator('[data-preview-option-id]').count(),n);};
 const checkMaligaro=async box=>{
  const annotation=box.locator('[data-preview-option-id="15108"] [data-maligaro-perfection-item]');
  a.equal(await annotation.count(),1);
  a.equal(await box.locator('[data-maligaro-perfection-item]').count(),1);
  a.equal(await annotation.evaluate(el=>el.childNodes[1].textContent.trim()),
   'This class-granted Transcendent Arm lets you extract up to one additional Impale on hit.');
  a.deepEqual(await annotation.locator('a').evaluateAll(links=>links.map(x=>x.getAttribute('href'))),[
   'https://poe2db.tw/us/Maligaros_Perfection','https://proexile.com/database/items/transcendent-arm/maligaros-perfection']);
  a.equal(await box.getByText(/Full item or skill details are not shown/).count(),2);
 };
 for(const [id,n] of samples){await filter.fill(String(id));await filter.press('Enter');await p.locator('#results button').first().click();await check(p.locator('#node [data-preview-option-count]'),n);}
 await filter.fill('16433');await filter.press('Enter');await p.locator('#results button').first().click();
 const currentPath=p.locator('#node [data-preview-option-count]');await check(currentPath,2);
 for(const id of ['12795','57253']){
  const option=currentPath.locator('[data-preview-option-id="'+id+'"]');
  a.equal(await option.getByText('Grants 4 Passive Skill Points',{exact:true}).count(),1);
 }
 a.equal(await p.locator('#node a[href*="passive-node="]').count(),0,'Path Seeker changed; do not send player to older text preview');
 a.equal(await p.locator('#node a[href*="passive-node-101="]').getAttribute('href'),'../#passive-node-101=16433');

 await filter.fill('42151');await filter.press('Enter');await p.locator('#results button').first().click();let box=p.locator('#node [data-preview-option-count]');await check(box,3);await box.getByText('Grants Item: Maligaro\'s Perfection',{exact:true}).waitFor();a.equal(await box.getByText(/Full item or skill details are not shown/).count(),3);a.equal(await box.locator('[data-maligaro-perfection-item]').count(),0);
 await p.locator('#node').getByRole('link',{name:'See this passive in the 1.0.1 text viewer'}).click();
 const detail=p.locator('#passive-export-viewer-101 [data-export-detail]');await detail.getByRole('heading',{name:'The Grand Heist'}).waitFor();await check(detail.locator('[data-preview-option-count]'),3);await checkMaligaro(detail.locator('[data-preview-option-count]'));
 await detail.getByText("Grants Skill: Izaro's Prototype",{exact:true}).waitFor();
 const perCard=p.locator('#ascendancy-preview-list > section').filter({has:p.getByRole('heading',{name:/Infiltrator/})});
 const currentPanel=perCard.locator('details.asc-preview-stats-current');
 if(!await currentPanel.isVisible())await perCard.getByText(/Infiltrator/, {exact:true}).first().click();
 await currentPanel.locator(':scope > summary').click();
 const currentOptions=currentPanel.locator('[data-preview-option-count="3"]');
 await check(currentOptions,3);await checkMaligaro(currentOptions);
 await currentOptions.getByText("Grants Item: Maligaro's Perfection",{exact:true}).waitFor();
 a.equal(await currentPanel.getByText(/Exact stat text not supplied for:.*The Grand Heist/).count(),0);
 a.match(await currentPanel.getByRole('link',{name:/GGG.s 1.0.1 tree export/}).getAttribute('href'),/1a72b08b75823aae3110523a81f164a99511e7e7/);
 await currentPanel.locator(':scope > summary').click();
 const panel=perCard.locator('details.asc-preview-stats');
 if(!await panel.isVisible())await perCard.getByText(/Infiltrator/, {exact:true}).first().click();
 await panel.locator(':scope > summary').click();
 const cardOptions=panel.locator('[data-preview-option-count="3"]');
 await check(cardOptions,3);await checkMaligaro(cardOptions);await cardOptions.getByText("Grants Item: Maligaro's Perfection",{exact:true}).waitFor();
 a.equal(await panel.getByText(/Exact stat text not supplied for:.*The Grand Heist/).count(),0);
 a.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await p.close();
 console.log('PASS',width,'cold delayed module, zero graph prefetch, 9 map choices, exact Grand Heist and direct Classes node detail, closed by default');
}}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
