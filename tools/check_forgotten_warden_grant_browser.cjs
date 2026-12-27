'use strict';
const a=require('node:assert/strict'),e=process.env.GUIDE_BROWSER||'chromium';
const { [e]:type }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
(async()=>{
 const browser=await type.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{
  for(const width of [320,1920]){
   const p=await browser.newPage({viewport:{width,height:850}});
   try{
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    const open=async(id,name)=>{
     await p.goto(base+'#item='+encodeURIComponent(id),{waitUntil:'commit'});
     const card=p.getByRole('region',{name:name+' item details',exact:true});
     await card.locator('h4').first().waitFor({timeout:20000});
     return card;
    };
    const card=await open('unique:forgotten-warden:regular','Forgotten Warden');
    const stats=card.locator('[data-current-armour-next]');
    const note=stats.locator('[data-item-reported-grant-level="spirit-vessel"]');
    await note.waitFor();
    a.match(await note.innerText(),/^Named item tooltips show Level 16 Spirit Vessel\./);
    a.deepEqual(await note.getByRole('link').evaluateAll(xs=>xs.map(x=>x.href)),
      ['https://poe2db.tw/us/Forgotten_Warden','https://mobalytics.gg/poe-2/database/armours/forgotten-warden']);
    a.equal(await stats.getByText('Primal Markings · Requires: Level 70, 67 Dex, 67 Int',{exact:true}).count(),1);
    a.equal(await stats.getByText('Grants Skill: Spirit Vessel',{exact:true}).count(),1);
    a.match(await card.innerText(),/Spirit Vessel/);
    const official=await card.locator('[data-item-official-changes]').innerText();
    a.match(official,/existing|older|divine/i); a.doesNotMatch(official,/Level 16/);
    a.doesNotMatch(await stats.innerText(),/Requires: Level 80/);
    let previous=card;
    for(const [id,name] of [['base:primal-markings:regular','Primal Markings'],['unique:reverie:regular','Reverie']]){
     const hash='#item='+encodeURIComponent(id), label=id+' '+name;
     const exact=p.locator('[id="item-panel-'+id+'"]').and(p.getByRole('region',{name:name+' item details',exact:true}));
     try{
      await p.goto(base+hash,{waitUntil:'commit'});
      // Commit is not evidence that an async same-document route has replaced its old pane.
      // Share the original 20s readiness budget between exact destination paint and detail load.
      const deadline=performance.now()+20000;
      const remaining=()=>{const ms=Math.ceil(deadline-performance.now());a.ok(ms>0,label+' readiness deadline');return ms;};
      await exact.getByRole('heading',{name:name+' item details',exact:true}).waitFor({timeout:remaining()});
      await previous.waitFor({state:'hidden',timeout:remaining()});
      const loaded= id==='base:primal-markings:regular'
       ? exact.locator('[data-item-base-movement-penalty]')
       : exact.locator('[data-current-armour-next]');
      await loaded.waitFor({timeout:remaining()});
      await exact.locator('h4').first().waitFor({timeout:remaining()});
      a.equal(new URL(p.url()).hash,hash,label+' exact route');
      a.equal(await exact.count(),1,label+' exact pane');
      a.equal(await previous.isVisible(),false,label+' prior pane');
      if(id==='base:primal-markings:regular'){
       a.match(await loaded.innerText(),/Base movement penalty.*3% reduced Movement Speed.*Base reference only/s);
       a.deepEqual(await loaded.locator('a').evaluateAll(xs=>xs.map(x=>x.href)),[
        'https://github.com/repoe-fork/poe2/blob/70f3cab9de23ffec9f1f514741074f02380405ab/data/base_items.json']);
      }else{
       a.equal(await loaded.getByText('Shaman Mantle · Requires: Level 28, 26 Str, 26 Int',{exact:true}).count(),1);
       a.equal(await loaded.getByText('Grants Skill: Rite of Restoration',{exact:true}).count(),1);
       a.match(await loaded.locator('[data-item-reported-grant-level="rite-of-restoration"]').innerText(),/^Named item tooltips show Level 8 Rite of Restoration\./);
      }
      a.equal(await exact.locator('[data-item-reported-grant-level="spirit-vessel"]').count(),0,label+' exact pane');
      a.equal(await p.locator('[data-item-reported-grant-level="spirit-vessel"]').count(),0,id+' '+name);
      previous=exact;
     }catch(err){
      let timer;
      try{
       const diagnostic=await Promise.race([p.evaluate(()=>({
        hash:location.hash,
        visiblePanes:[...document.querySelectorAll('[id^="item-panel-"]')].filter(el=>!el.hidden&&el.getClientRects().length).slice(0,4).map(el=>({
         id:el.id, label:el.getAttribute('aria-label'), headings:[...el.querySelectorAll('h3,h4')].slice(0,4).map(h=>h.textContent),
         loading:el.textContent.includes('Loading item details…')
        })),
        spiritVesselMarkerPanes:[...document.querySelectorAll('[data-item-reported-grant-level="spirit-vessel"]')].slice(0,4).map(el=>el.closest('[id^="item-panel-"]')?.id)
       })),new Promise(resolve=>{timer=setTimeout(()=>resolve({diagnostic:'unavailable within 1000ms'}),1000);})]);
       console.error('Forgotten Warden negative route',e,width,label,JSON.stringify(diagnostic));
      }catch(diagError){console.error('Forgotten Warden negative route diagnostic unavailable',e,width,label,String(diagError));}
      finally{clearTimeout(timer);}
      throw err;
     }
    }
    console.log('PASS',e,width,'Forgotten Warden exact grant, sources, equip and two negative item routes');
   }finally{await p.close();}
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
