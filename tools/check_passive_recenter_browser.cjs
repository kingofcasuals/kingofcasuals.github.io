const a=require('node:assert/strict'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{const b=await chromium.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE});try{
const p=await b.newPage({viewport:{width:1440,height:900}}),q=id=>p.locator('#'+id);
await p.addInitScript(()=>{const f=CanvasRenderingContext2D.prototype.stroke,clear=CanvasRenderingContext2D.prototype.clearRect;window.count=0;CanvasRenderingContext2D.prototype.stroke=function(...v){if(this.canvas.id==='map')++window.count;return f.apply(this,v);};CanvasRenderingContext2D.prototype.clearRect=function(...v){if(this.canvas.id==='map')window.count=0;return clear.apply(this,v);};});
await p.goto(new URL('passive-map/',process.argv[2]).href);
await q('planner-class').selectOption({label:'Shadow'});await q('planner-apply').click();for(let i=0;i<3;i++)await q('zoom-in').click();await q('map').scrollIntoViewIfNeeded();
const flush=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(window.count)))));
const counts=[await flush()],zoom=await q('zoom-level').textContent(), map=await q('map').boundingBox();
// Pan to an empty corner within the bounded camera, then recover at the same scale.
for(let j=0;j<2;j++){await p.mouse.move(map.x+map.width-20,map.y+map.height-20);await p.mouse.down();await p.mouse.move(map.x+20,map.y+20,{steps:14});await p.mouse.up();counts.push(await flush());}
a.ok(counts[0]>0&&counts[2]===0,counts);console.log('strokes',counts);

const title=await q('node').locator('h2').textContent(),picks=await q('planner-summary').locator('.planner-pick').count();
await q('recenter').click();a.ok(await flush()>0);a.equal(await q('zoom-level').textContent(),zoom);a.equal(await q('node').locator('h2').textContent(),title);a.equal(await q('planner-summary').locator('.planner-pick').count(),picks);console.log('PASS Recenter restored visible strokes, preserving zoom, node and plan.');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
