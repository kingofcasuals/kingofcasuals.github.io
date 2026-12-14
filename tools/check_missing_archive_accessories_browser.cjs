'use strict';
const assert=require('node:assert/strict'),pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const engine=process.env.GUIDE_BROWSER||'chromium',base=new URL('/',process.argv[2]).href;
const fixtures=[
 ['iron-ring','Iron Ring',[/Adds 1 to 4 Physical Damage to Attacks/]],
 ['dusk-amulet','Dusk Amulet',[/\+1 Prefix Modifier allowed/,/-1 Suffix Modifier allowed/]],
 ['stalking-belt','Stalking Belt',[/Has 1 Charm Slot/]],
 ['kinetic-ring','Kinetic Ring',[/Adds 6–9 to 11–15 Physical Damage to Attacks/]],
 ['forking-belt','Forking Belt',[/Has 1 Charm Slot/,/Adds 1 to 20–30 Lightning damage to Attacks/]],
];
const reviewed={
 'iron-ring':['Adds 1 to 4 Physical Damage to Attacks'],
 'dusk-amulet':['+1 Prefix Modifier allowed','-1 Suffix Modifier allowed'],
 'stalking-belt':['Has 1 Charm Slot','This item gains bonuses from Socketed Items as though it was Boots'],
 'kinetic-ring':['Adds Physical Damage to Attacks. Minimum 6–9, maximum 11–15.'],
 'forking-belt':['Has 1 Charm Slot','Adds Lightning Damage to Attacks. Minimum 1, maximum 20–30.'],
};
(async()=>{
 const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 try{
  for(const width of [390,1920]){
   const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(8500);
   await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+'#items');
   const scope=p.getByRole('combobox',{name:'Version'}),q=p.getByRole('textbox',{name:'Search item catalogue'});
   const show=p.getByRole('button',{name:'Show items',exact:true}),hide=p.getByRole('button',{name:'Hide items',exact:true});
   await show.or(hide).waitFor();if(await show.isVisible())await show.press('Enter');
   for(const [v,count] of [['current',1131],['historic',250],['all',1381]]){
    await scope.selectOption(v);await p.getByText('Showing 1–25 of '+count+' matching items.',{exact:true}).waitFor();
   }
   for(const [slug,name,expect] of fixtures){
    if(!(new URL(p.url()).hash==='#items'))await p.goto(base+'#items');
    await q.fill(name);await scope.selectOption('all');
    const row=p.getByRole('button',{name:'Details for '+name,exact:true});
    await row.waitFor();assert.equal(await row.count(),1);
    const id='base:'+slug+':regular';
    assert.equal(await row.getAttribute('data-item-id'),id);
    await scope.selectOption('historic');await row.waitFor({state:'detached'});
    await scope.selectOption('current');await row.waitFor();
    const text=await row.locator('..').locator(':scope > p').first().innerText();
    assert.match(text,/ · 1\.0\b/);
    await p.goto(base+'#item='+encodeURIComponent(id));
    const pane=p.getByRole('region',{name:name+' item details',exact:true});
    const archive=pane.locator('[data-item-historical-ranges]');
    await archive.getByText('Older built-in modifiers (0.5.5.10)',{exact:true}).click();
    const terms=pane.locator('[data-reviewed-properties] dl dt');
    const values=await terms.evaluateAll(ts=>ts.filter(t=>t.textContent.trim()==='Implicit').map(t=>t.nextElementSibling.textContent.trim()));
    assert.deepEqual(values.sort(),reviewed[slug].slice().sort(),id);
    const actual=await archive.innerText();
    for(const t of expect)assert.match(actual,t,id);
    assert.equal(await archive.getByText('These numbers are from older game files. They don’t tell you the 1.0 stats or if you can get the item.',{exact:true}).count(),1,id);
    assert.doesNotMatch(actual,/requirements|equip level/i);
    assert.equal(await pane.locator('[data-item-current-implicits],[data-item-base-observation]').count(),0);
    assert.match(await archive.getByRole('link',{name:'Source for the older stats ↗',exact:true}).getAttribute('href'),/1905f2adc28e07848cb925605c24e2c8bbf82197$/);
   }
   for(const slug of ['two-stone-ring','runemastered-heavy-belt','runemastered-veridical-chain']){
    await p.goto(base+'#item='+encodeURIComponent('base:'+slug+':regular'));
    await p.getByText(/Item link not found\./).waitFor();
   }
   await p.close();
  }
 }finally{await b.close();}
 console.log('PASS',engine,'390/1920: version scope, regular historical exact links, two-endpoint ranges, and no ambiguous variant cards.');
})().catch(e=>{console.error(e);process.exitCode=1;});
