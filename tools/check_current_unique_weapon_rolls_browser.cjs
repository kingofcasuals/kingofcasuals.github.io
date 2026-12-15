const assert=require('node:assert/strict');
const browser=process.env.GUIDE_BROWSER||'chromium';
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {items}=require('../docs/poe2/data/item-catalogue-1.0.0.json');
const properties=require('../docs/poe2/data/item-properties-1.0.json');
const rows=Object.entries(properties).filter(([id,lines])=>id.startsWith('unique:')&&lines.length&&
 lines.every(([role])=>role==='Roll'||role==='Implicit roll')).map(([id,lines])=>({
 id,name:items[id].name,sourceUrl:lines[0][2],lines:lines.map(([role,val])=>[role==='Implicit roll'?'implicit':'roll',val])
}));
assert.ok(rows.length>=28);
assert.ok(rows.reduce((n,r)=>n+r.lines.length,0)>=74);
const byId=id=>rows.find(r=>r.id===id)?.lines;
assert.deepEqual(byId('unique:seske-s-spoon:regular'),[['roll','Adds (6–9) to (11–16) Physical Damage']]);
assert.equal(byId('unique:viper-s-pledge:regular')[0][0],'implicit');
assert.match(byId('unique:viper-s-pledge:regular')[0][1],/Corrupted Blood.*21–37/);
assert.ok(byId('unique:nebuloch:regular').every(([,v])=>!v.includes('40–75')));
assert.equal(byId('unique:double-vision:regular'),undefined);
(async()=>{
 const b=await pw[browser].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
 const host=new URL('/',process.argv[2]).href;
 for (const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:820},reducedMotion:'reduce'});
  await p.route('**/*',r=>r.request().url().startsWith(host)?r.continue():r.abort());
  for(const row of width===390?rows:rows.filter(r=>['unique:seske-s-spoon:regular','unique:viper-s-pledge:regular','unique:nebuloch:regular','unique:liminal-coil:regular','unique:redemption:regular','unique:the-sentry:regular'].includes(r.id))){
   if(browser==='webkit'&&width===1920)await p.goto('about:blank');
   await p.goto(host+'#item='+encodeURIComponent(row.id));
   const reg=p.getByRole('region',{name:row.name+' item details',exact:true});
   const block=reg.locator('[data-reviewed-properties][data-weapon-roll-source]');
   await block.getByRole('heading',{name:'Selected 1.0 rolls · PoE2DB ↗',exact:true}).waitFor({timeout:10000});
   const links=block.getByRole('link');
   assert.equal(await links.count(),1,row.name);
   assert.equal(await links.getAttribute('href'),row.sourceUrl,row.name);
   assert.deepEqual(await block.locator('li').allTextContents(),row.lines.map(([k,v])=>v+(k==='implicit'?' (implicit)':'')),row.name);
   await links.focus();
   assert.ok(await links.evaluate(a=>document.activeElement===a),row.name);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),row.name);
  }
  await p.close();
  console.log('PASS',browser,width,'current Unique weapon rolls, exact links, keyboard and width');
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
