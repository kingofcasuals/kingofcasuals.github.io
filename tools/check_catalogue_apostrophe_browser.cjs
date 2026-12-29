const a=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await pw.chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{for(const width of [390,1280]){
 const p=await b.newPage({viewport:{width,height:900}});const base=new URL('/',process.argv[2]).href;
 await p.goto(base+'#items');const q=p.getByRole('combobox',{name:'Search item catalogue'});
 for(const alias of ["Olroth’s Resolve","Olroth's Resolve","Olroths Resolve"]){
  await q.fill(alias);const row=p.getByRole('button',{name:/^Details for Olroth.s Resolve$/});
  await row.waitFor();a.equal(await row.count(),1);
  await row.press('Enter');await p.getByRole('region',{name:/Olroth.s Resolve item details/}).waitFor();
  await p.goBack();a.equal(await q.inputValue(),alias);
 }
 console.log('PASS',width,'same exact item with curly, straight or no apostrophe; Back preserves input');
 }}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
