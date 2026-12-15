const A=require('node:assert/strict'), pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const src=require('../docs/poe2/data/item-catalogue-1.0.0.json').items;
const props=require('../docs/poe2/data/item-properties-1.0.json');
const rows=Object.entries(props).filter(([id])=>id.startsWith('base:')).flatMap(([id,rows])=>rows.filter(([label])=>label==='How to get it')
 .map(([,text,url])=>({id,text,url})));
A.equal(rows.length,16);
A.equal(rows.filter(({url})=>url.includes('The_Genesis_Tree')).length,8);
A.equal(rows.filter(({url})=>url==='https://poe2db.tw/us/Fragmented_Mirror').length,8);
A.match(rows.find(({id})=>id==='base:grasping-ring:regular').text,/Grasping Ring.*Prime Appendages.*chance/);
A.match(rows.find(({id})=>id==='base:refined-breach-ring:regular').text,/5% chance for a Breach Ring grown there/);
const host=new URL('/',process.argv[2]).href,e=process.env.GUIDE_BROWSER||'chromium';
(async()=>{
 const b=await pw[e].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
 for(const width of [320,1920]){
  const p=await b.newPage({viewport:{width,height:820}});
  await p.route('**/*',r=>r.request().url().startsWith(host)?r.continue():r.abort());
  for(const row of rows){
   if(e==='webkit'&&width===1920)await p.goto('about:blank');
   await p.goto(host+'#item='+encodeURIComponent(row.id));
   const pane=p.getByRole('region',{name:src[row.id].name+' item details',exact:true});
   const a=pane.locator('[data-item-acquisition]');
   A.equal(await a.innerText(),row.text+' PoE2DB ↗',row.id);
   A.equal(await a.getByRole('link').getAttribute('href'),row.url,row.id);
   A.equal(await a.count(),1,row.id);
   A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),row.id);
  }
  for(const id of ['unique:evergrasping-ring:regular','base:iron-ring:regular','base:lament-amulet:regular']){
   await p.goto(host+'#item='+encodeURIComponent(id));
   const pane=p.getByRole('region',{name:src[id].name+' item details',exact:true});
   await pane.locator('[data-reviewed-properties]').waitFor();
   A.equal(await pane.locator('[data-item-acquisition]').count(),0,id);
  }
  await p.close();
  console.log('PASS '+e+' '+width+' all 16 routes, exact links, 3 controls, no overflow');
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
