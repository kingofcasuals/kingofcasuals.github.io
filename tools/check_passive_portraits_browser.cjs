const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.argv[2];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});
 try{for(const width of [390,1440]){
   const page=await browser.newPage({viewport:{width,height:900},hasTouch:width===390});
   await page.addInitScript(()=>{
    let draws=[],lines=0;
    Object.defineProperty(window,'portraitTestFrame',{get:()=>({draws,lines})});
    const proto=CanvasRenderingContext2D.prototype;
    const draw=proto.drawImage,clear=proto.clearRect,stroke=proto.stroke;
    proto.clearRect=function(...args){if(this.canvas.id==='map'){draws=[];lines=0;}return clear.apply(this,args);};
    proto.stroke=function(...args){if(this.canvas.id==='map')lines++;return stroke.apply(this,args);};
    proto.drawImage=function(img,...args){
     if(this.canvas.id==='map'&&img.src?.includes('/passive-map/portraits.'))
      draws.push({tile:args.slice(0,4),where:args.slice(4),linesBefore:lines});
     return draw.call(this,img,...args);
    };
   });
   let sheets=0;
   page.on('request',r=>{if(/\/passive-map\/portraits\.[a-f0-9]{64}\.webp$/.test(r.url()))sheets++;});
   await page.goto(new URL('/passive-map/',base).href);
   const q=id=>page.locator('#'+id),waitTile=(x,y)=>page.waitForFunction(([x,y])=>{
    const f=window.portraitTestFrame;return f.lines>0&&f.draws[0]?.tile[0]===x&&f.draws[0]?.tile[1]===y;
   },[x,y]);
   await q('planner-identity').waitFor();
   assert.equal(sheets,0,'do not load decorative portraits before a class or Whole tree');
   await q('planner-class').selectOption({label:'Ranger'});await q('planner-apply').press('Enter');
   await waitTile(1600,0);
   assert.deepEqual((await page.evaluate(()=>window.portraitTestFrame)).draws.map(x=>x.linesBefore),[0]);
   await q('planner-choose').click();await q('planner-ascendancy').selectOption({label:'Deadeye'});
   await q('planner-apply').press('Enter');await waitTile(1920,0);
   await q('view').selectOption('whole');
   await page.waitForFunction(()=>window.portraitTestFrame.draws.length>=27);
   const frame=await page.evaluate(()=>window.portraitTestFrame);
   assert.equal(new Set(frame.draws.map(a=>a.tile.join(','))).size,26,'all anchored Ascendancies are present plus a repeated selected center portrait');
   assert.ok(frame.draws.every(a=>a.linesBefore===0),'portraits paint below route and node strokes');
   assert.equal(sheets,1,'class switches do not download separate portrait files');
   await q('planner-focus').press('Enter');
   await page.waitForFunction(()=>window.portraitTestFrame.draws.length===0&&window.portraitTestFrame.lines>0);
   await page.keyboard.press('Escape');await waitTile(1920,0);
   const search=q('query');await search.fill('56651');await search.press('Enter');await q('results').locator('button').first().press('Enter');
   await q('map').scrollIntoViewIfNeeded();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const rect=await q('map').boundingBox(),x=rect.x+rect.width/2,y=rect.y+rect.height/2;
   if(width===390)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
   await q('planner-summary').getByText('1 used',{exact:true}).waitFor();
   console.log('PASS',width,'class and Ascendancy art from one sheet, each anchored below selectors, Focus hides art and taps still spend correctly');
   if(process.env.PORTRAIT_SCREENSHOTS)await page.screenshot({path:process.env.PORTRAIT_SCREENSHOTS+'/portrait-'+width+'.png'});
   await page.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
