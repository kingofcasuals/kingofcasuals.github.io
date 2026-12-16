'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:type}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=new URL('/',process.argv[2]).href;
(async()=>{const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of [320,390,1920]){
  const page=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce',hasTouch:width<500});
  await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await page.goto(url+'#item='+encodeURIComponent('base:soaring-targe:runeforged'));
  const pane=page.getByRole('region',{name:'Runeforged Soaring Targe item details',exact:true});
  const box=pane.locator('[data-item-forged-equipment]'); await box.waitFor();
  const displayed=await box.innerText();
  for(const [label,value] of [['Armour','113'],['Evasion Rating','103'],['Runic Ward','53'],['Block chance','25%'],['Movement speed modifier','−1.5%'],['Requires','59 Str · 59 Dex'],['Granted skill','Parry']]){
   assert.equal(await box.getByText(label,{exact:true}).locator('+ dd').innerText(),value);
  }
  assert.equal(await box.getByText('Maintain Ready Stance when you Parry',{exact:true}).count(),1);
  assert.doesNotMatch(displayed,/Level 75|Cannot Dash|Drops from|425|guaranteed|Physical Damage/);
  assert.equal(await box.getByRole('link',{name:'Exact forged variant ↗',exact:true}).getAttribute('href'),'https://vaal.tools/items/targe_runeforged_soaring_targe/');
  await page.goto(url+'#item='+encodeURIComponent('base:soaring-targe:regular'));
  const base=page.getByRole('region',{name:'Soaring Targe item details',exact:true});
  await base.locator('[data-item-base-observation]').waitFor();
  assert.match(await base.innerText(),/Parry/);
  assert.doesNotMatch(await base.innerText(),/Maintain Ready Stance when you Parry/);
  assert.equal(await base.locator('[data-item-forged-equipment]').count(),0);
  await page.close();console.log('PASS',engine,width,'exact forged shield defences, granted Parry and native Ready Stance; regular base exclusion and unresolved level');
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
