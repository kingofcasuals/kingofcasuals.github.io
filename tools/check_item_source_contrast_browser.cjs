'use strict';
const assert=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium';
const browserType=require(process.env.PLAYWRIGHT_MODULE||'playwright')[engine];
const base=new URL('/',process.argv[2]).href;
const cards=[
 ['arakaali-s-gift','Arakaalis_Gift','#:~:text=Arakaali%27s%20Gift'],
 ['the-fallen-formation','The_Fallen_Formation','#updated-patch-notes:~:text=The%20Fallen%20Formation']
];
(async()=>{
 const browser=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||process.env.CHROMIUM_EXECUTABLE});
 const failures=[];
 try{
  for(const [width,height] of [[320,568],[390,844],[1920,1080]]){
   const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
   page.setDefaultTimeout(10000);
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   for(const [id,slug,anchor] of cards){
    await page.goto(base+'#item='+encodeURIComponent('unique:'+id+':regular'));
    await page.locator('[data-item-id="unique:'+id+':regular"][aria-expanded="true"]').waitFor();
    const panel=page.locator('#page-search-roadmap.active [data-item-list] .item-catalogue-open .entry-detail-inner');
    for(const [label,url] of [['Read official source ↗','https://pathofexile2.com/community/post/683'+anchor],['PoE2DB ↗','https://poe2db.tw/us/'+slug]]){
     const link=label==='PoE2DB ↗'
       ?panel.locator('a[href="'+url+'"]:visible').first()
       :panel.getByRole('link',{name:label,exact:true}).first();
     await link.waitFor();
     assert.equal(await link.getAttribute('href'),url);
     assert.match(await link.evaluate(a=>a.getAttribute('aria-label')||a.textContent.trim()),
       label==='PoE2DB ↗'?/PoE2DB/i:/Read official source/);
     const m=await link.evaluate(async a=>{
      a.scrollIntoView({block:'center',behavior:'instant'});
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
      const style=getComputedStyle(a);
      const bg=getComputedStyle(a.closest('.entry-detail-inner')).backgroundColor;
      const lum=color=>color.match(/\d+/g).slice(0,3).map(x=>x/255)
       .reduce((v,c,i)=>v+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4),0);
      const [dark,light]=[lum(style.color),lum(bg)].sort((a,b)=>a-b);
      const rects=[...a.getClientRects()].filter(r=>r.width&&r.height);
      return {contrast:(light+.05)/(dark+.05),color:style.color,bg,underline:style.textDecorationLine,
       hit:rects.some(r=>a.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))),
       fits:rects.length>0&&rects.every(r=>r.left>=-1&&r.right<=innerWidth+1)&&document.documentElement.scrollWidth<=innerWidth+1};
     });
     console.log(engine,width,id,label,m.color,m.bg,m.contrast.toFixed(2));
     if(m.contrast<4.5||!m.underline.includes('underline')||!m.hit||!m.fits)failures.push({width,id,label,m});
    }
   }
   await page.close();
  }
 }finally{await browser.close();}
 assert.deepEqual(failures,[]);
})().catch(error=>{console.error(error);process.exitCode=1;});
