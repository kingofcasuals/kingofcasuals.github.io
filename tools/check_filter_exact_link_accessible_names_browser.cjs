'use strict';
const a=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const {[e]:engine}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await engine.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of [320,1920]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(12000);
  try{
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#page=search-roadmap');
   await p.getByRole('button',{name:'1.0 loot-filter changes',exact:true}).press('Enter');
   const scope=p.getByRole('region',{name:'Official 1.0 item filter records'}),query=p.getByRole('combobox',{name:'Search item filter records'});
   const links=scope.getByRole('link',{name:/^Open exact catalogue entry:/});
   await links.first().waitFor();
   const visible=await links.evaluateAll(items=>items.map(l=>[l.textContent,l.getAttribute('aria-label'),l.closest('li').querySelector('strong').textContent,l.getAttribute('href')]));
   a.ok(visible.length>=2);
   a.equal(new Set(visible.map(x=>x[1])).size,visible.length);
   for(const [copy,label,name,href] of visible){a.equal(copy,'Open exact catalogue entry');a.equal(label,copy+': '+name);a.match(href,/^#item=/);}
   a.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   await query.fill('Wyrm Quarterstaff');
   const exact=scope.getByRole('link',{name:'Open exact catalogue entry: Wyrm Quarterstaff → Aeonic Quarterstaff',exact:true});
   await exact.press('Enter');
   await p.getByRole('region',{name:'Aeonic Quarterstaff item details',exact:true}).waitFor();
   await p.goBack();await exact.waitFor();
   await p.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Open exact catalogue entry: Wyrm Quarterstaff → Aeonic Quarterstaff');
   a.equal(await query.inputValue(),'Wyrm Quarterstaff');
   console.log('PASS',e,width,visible.length,'exact accessible names, same compact text, authentic Back');
  }finally{await p.close();}
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
