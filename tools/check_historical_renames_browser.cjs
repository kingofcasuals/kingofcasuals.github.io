'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const {[engine]:type}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{const b=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
 for(const width of [320,390,1920]){
  const p=await b.newPage({viewport:{width,height:850},reducedMotion:'reduce',hasTouch:width<500});
  await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  for(const [id,name,newId,newName,version,ggg,current] of [
   ['husk-of-dreams','Husk of Dreams','reverie','Reverie','0.5.0','3932540',true],
   ['the-immortan','The Immortan','the-road-warrior','The Road Warrior','0.1.1','3696353',false],
  ]){
   await p.goto(base+'#item='+encodeURIComponent('unique:'+id+':regular'),{waitUntil:'domcontentloaded'});
   const pane=p.getByRole('region',{name:name+' item details',exact:true});
   const cross=pane.locator('[data-historical-rename-link]');await cross.waitFor();
   assert.match(await cross.innerText(),new RegExp('Renamed to '+newName+' and reworked in '+version.replaceAll('.','\\.')));
   assert.equal(await cross.getByRole('link',{name:'GGG '+version+' notes ↗',exact:true}).getAttribute('href'),
      'https://www.pathofexile.com/forum/view-thread/'+ggg+'#:~:text='+encodeURIComponent('The '+name.replace(/^The /,'')+' Unique Body Armour'));
   const target=cross.getByRole('link',{name:newName+' item details',exact:true});
   assert.equal(await target.getAttribute('href'),'#item='+encodeURIComponent('unique:'+newId+':regular'));
   assert.equal(await pane.locator('[data-current-unique-profile]').count(),0);
   if(!current)assert.match(await cross.innerText(),/not a verified 1\.0 drop/);
   await target.press('Enter');const dest=p.getByRole('region',{name:newName+' item details',exact:true});
   if(current){
    await dest.locator('[data-current-unique-profile]').first().waitFor();
    assert.doesNotMatch(await dest.innerText(),/Renamed to Reverie and reworked in 0\.5\.0/);
   }else{
    const withdrawal=dest.locator('[data-historical-withdrawal]');await withdrawal.waitFor();
    assert.match(await withdrawal.innerText(),/stopped new acquisition in 0\.5\.0.*does not establish 1\.0 availability/);
    assert.equal(await withdrawal.getByRole('link').getAttribute('href'),'https://www.pathofexile.com/forum/view-thread/3932540#:~:text=The%20Road%20Warrior%20Unique%20Body%20Armour%20can%20no%20longer%20be%20obtained');
    assert.equal(await dest.locator('[data-historical-rename-link]').count(),0);
    assert.equal(await dest.locator('[data-current-unique-profile], [data-item-acquisition]').count(),0);
   }
  }
  for(const [element,jewel,newId,targetName] of [
   ['Cold','Sapphire','eshtera-s-path',"Eshtera's Path"],
   ['Fire','Ruby','safrin-s-resolve',"Safrin's Resolve"],
   ['Lightning','Emerald','zaida-s-longevity',"Zaida's Longevity"]
  ]){
   const oldId='unique:sekhema-s-resolve-'+element.toLowerCase()+':regular';
   await p.goto(base+'#item='+encodeURIComponent(oldId),{waitUntil:'domcontentloaded'});
   const old=p.getByRole('region',{name:"Sekhema's Resolve "+element+' item details',exact:true});
   const cross=old.locator('[data-historical-rename-link]');await cross.waitFor();
   assert.equal(await cross.count(),1);
   assert.equal(await old.locator('[data-current-named-ring-socket], [data-current-unique-profile], [data-item-acquisition]').count(),0);
   assert.equal(await cross.getByRole('link',{name:'GGG 0.5.0 notes ↗'}).getAttribute('href'),
     'https://www.pathofexile.com/forum/view-thread/3932540#:~:text=The%20Sekhema%27s%20Resolve%20Unique%20Rings');
   const link=cross.getByRole('link',{name:targetName+' item details',exact:true});
   assert.equal(await link.getAttribute('href'),'#item='+encodeURIComponent('unique:'+newId+':regular'));
   await link.press('Enter');
   const dest=p.getByRole('region',{name:targetName+' item details',exact:true});
   const socket=dest.locator('[data-current-named-ring-socket]');await socket.waitFor();
   assert.equal(await socket.getByText('1 Jewel Socket · '+jewel+' Jewels only',{exact:true}).count(),1);
   assert.equal(await dest.locator('[data-historical-rename-link]').count(),0);
  }
  await p.close(); console.log('PASS',engine,width,'exact dated archive links, separate Road Warrior withdrawal and three exact Sekhema successors');
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
