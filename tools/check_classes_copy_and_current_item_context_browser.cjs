'use strict';
const a=require('node:assert/strict'), e=process.env.GUIDE_BROWSER||'chromium', base=new URL('/',process.argv[2]).href;
const {[e]:B}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await B.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
try{for(const width of (process.argv[3]?[Number(process.argv[3])]:[320,1920])){
 const fresh=async()=>{const page=await b.newPage({viewport:{width,height:830}});
  page.setDefaultTimeout(7500);await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());return page;};
 let p=await fresh();
 await p.goto(base+'#page=classes');
 const classes=p.locator('#page-classes.active');
 const index=classes.getByRole('link',{name:'Ascendancy index',exact:true});
 a.equal(await index.innerText(),'Ascendancy index');
 await index.press('Enter');await p.waitForURL('**/#classes-ascendancy-roster');
 await p.waitForFunction(()=>document.activeElement?.id==='classes-ascendancy-roster-title');
 const view=classes.locator('#passive-export-viewer-101'), query=view.locator('[data-export-query]');
 await view.locator(':scope > summary').press('Enter');await query.waitFor();
 await query.fill('Avatar of Fire');
 const ava=view.locator('[data-export-results]').getByRole('button',{name:/Avatar of Fire/}).first();
 await ava.waitFor();await ava.press('Enter');
 const current=view.locator('[data-export-detail]').getByRole('heading',{name:'Avatar of Fire',exact:true});await current.waitFor();
 const options=view.getByText('Tree artwork options',{exact:true});await options.press('Enter');
 const dim=view.getByRole('checkbox',{name:'Dim the artwork'});await dim.press('Space');a.equal(await dim.isChecked(),true);
 a.equal(await current.isVisible(),true);
 await p.close();p=await fresh();
 const item=async(id,name)=>{await p.goto('about:blank');await p.goto(base+'#item='+encodeURIComponent(id));const x=p.getByRole('region',{name:name+' item details',exact:true});await x.waitFor();return x;};
 const eye=await item('unique:guiding-palm-of-the-eye:regular','Guiding Palm of the Eye'), aura=eye.locator('[data-exact-guiding-eye-aura]');
 await aura.waitFor();
 a.match(await aura.innerText(),/^While active, Purity of Ice grants Cold Resistance to you and allies in your Presence\./);
 a.equal(await aura.getByRole('link').getAttribute('href'),'https://vaal.tools/skills/purity_of_ice/');
 a.equal(await eye.locator('[data-exact-sacred-flame-aura]').count(),0);
 a.equal(await eye.locator('[data-exact-guiding-mind-aura]').count(),0);
 const mind=await item('unique:guiding-palm-of-the-mind:regular','Guiding Palm of the Mind');
 const lightning=mind.locator('[data-exact-guiding-mind-aura]');await lightning.waitFor();
 a.match(await lightning.innerText(),/^While active, Purity of Lightning grants Lightning Resistance to you and allies in your Presence\./);
 a.equal(await lightning.getByRole('link').getAttribute('href'),'https://vaal.tools/skills/purity_of_lightning/');
 a.equal(await mind.locator('[data-exact-guiding-eye-aura],[data-exact-sacred-flame-aura]').count(),0);
 const sacred=await item('unique:sacred-flame:regular','Sacred Flame');
 await sacred.locator('[data-exact-sacred-flame-aura]').waitFor();a.equal(await sacred.locator('[data-exact-guiding-eye-aura]').count(),0);
 for(const [id,n,phrase] of [
  ['unique:eye-of-chayula:regular','Eye of Chayula',/\+2,500 Stun Threshold for immunity to Light Stuns/],
  ['unique:fireflower:regular','Fireflower',/10–20% roll to 10–15%.*didn’t specify/s],
  ['unique:astramentis:regular','Astramentis',/Check the \+all Attributes roll.*minimum from \+80 to \+50.*maximum at \+100.*Divine can make an older copy worse/s]
 ]){
  const x=await item(id,n), note=x.locator('[data-older-named-unique-note]');
  await note.waitFor();a.equal(await note.count(),1);a.match(await note.innerText(),phrase);
  a.match(await note.getByRole('link').getAttribute('href'),/forum\/view-thread\/3740562/);
 }
 const carnage=await item('unique:carnage-heart:regular','Carnage Heart');
 const carnageCopy=carnage.getByText(/Check your old copy for increased Damage while Leeching/);
 await carnageCopy.waitFor();a.match(await carnageCopy.innerText(),/can update it to 50%.*won’t add the new 25% Physical Attack Damage life leech/s);
 a.match(await carnageCopy.getByRole('link').getAttribute('href'),/\/community\/post\/683\/comment\/1831/);
 const stellar=await item('base:stellar-amulet:regular','Stellar Amulet');
 await stellar.getByText(/Attributes/).first().waitFor();
 a.equal(await stellar.locator('[data-older-named-unique-note]').count(),0);
 await p.close();console.log('PASS',e,width,'Classes labels, selected passive survives dimming, exact dated amulets and separate sceptre auras');
}}finally{await b.close();}})().catch(x=>{console.error(x);process.exitCode=1;});
