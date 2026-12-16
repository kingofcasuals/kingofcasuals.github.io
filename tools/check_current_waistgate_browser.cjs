'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:type}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=new URL('/',process.argv[2]).href;
(async()=>{
 const browser=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,390,1920]){
   const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
   await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   const open=async(id,name)=>{
    await page.goto(url+'#item='+encodeURIComponent(id));
    const pane=page.getByRole('region',{name:name+' item details',exact:true});
    await pane.locator('[aria-live="polite"]').getByText('Loading item details…',{exact:true}).waitFor({state:'detached'});
    return pane;
   };
   for(const [slug,name,base,label,expected,itemLinkLabel,itemAnchor,version,official,history,untouched,notNative] of [
    ['waistgate','Waistgate','Heavy Belt','What you can equip','Both slots can hold Life Flasks, or both can hold Mana Flasks. The belt does not let you equip Charms in Flask slots.','Named Flask slot modifier ↗','https://poe2db.tw/us/Waistgate#:~:text=Life%20and%20Mana%20Flasks%20can%20be%20equipped%20in%20either%20slot','0.4.0','3883495#:~:text=Fixed%20a%20bug%20where%20gaining%20charges%20over%20time%20for%20Life%20Flasks%20or%20Mana%20Flasks','Fixed charge gain over time only filling one Flask when two of the same type were equipped. The fix does not make the belt grant charges by itself.',/Life and Mana Flasks can be equipped in either slot/i,/Flasks gain 0[.]5|Flasks gain 1 charge per second/i]
   ]){
    const pane=await open('unique:'+slug+':regular',name);
    const now=pane.locator('[data-current-accessory-base]');
    await now.waitFor();
    assert.ok((await now.innerText()).startsWith('Base: '+base));
    assert.equal(await now.getByRole('link',{name:'Vaal item data ↗',exact:true}).getAttribute('href'),'https://vaal.tools/uniques/'+slug.replaceAll('-','_')+'/');
    const detail=now.getByText(label,{exact:true}).locator('+ dd');
    assert.equal(await detail.evaluate(el=>el.firstChild.textContent),expected);
    assert.equal(await detail.getByRole('link',{name:itemLinkLabel,exact:true}).getAttribute('href'),itemAnchor);
    const past=now.locator('[data-accessory-earlier-patch]');
    assert.equal(await past.getAttribute('open'),null);
    await past.getByText('Earlier patch changes',{exact:true}).click();
    assert.match(await past.innerText(),new RegExp(history.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
    assert.equal(await past.getByRole('link',{name:'GGG '+version+' notes ↗',exact:true}).getAttribute('href'),'https://www.pathofexile.com/forum/view-thread/'+official);
    const charmFix=past.getByRole('link',{name:'GGG 0.2.0g notes ↗',exact:true});
    assert.equal(await charmFix.getAttribute('href'),'https://www.pathofexile.com/forum/view-thread/3774660#:~:text=Fixed%20a%20bug%20where%20the%20Waistgate%20Unique%20Belt%20allowed');
    assert.match(await charmFix.locator('..').innerText(),/Fixed the bug that let Charms occupy Flask slots[.]/);
    const all=await pane.innerText();
    assert.match(all,untouched);
    assert.doesNotMatch(all,notNative);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   const ordinary=await open('base:heavy-belt:regular','Heavy Belt');
   assert.equal(await ordinary.locator('[data-current-accessory-base]').count(),0);
   assert.doesNotMatch(await ordinary.innerText(),/What you can equip/);
   await page.close();
   console.log('PASS',engine,width,'Waistgate same-type Flask slots, no Charm slot transfer, separate official fixes and ordinary Heavy Belt guard');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
