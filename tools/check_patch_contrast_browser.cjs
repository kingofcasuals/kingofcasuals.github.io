/* Check category label text against the composited patch row background in Chromium. */
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const eid='p100-sup-12-feeding-frenzy-ii';
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
try{
 const measured=[];
 for(const width of [320,390]){
  const c=await browser.newContext({viewport:{width,height:850}});
  await c.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const p=await c.newPage();p.setDefaultTimeout(10000);
  await p.goto(base+'#'+eid,{waitUntil:'domcontentloaded'});
  const highlighted=p.locator('[data-eid="'+eid+'"].highlight .e-cat');
  await highlighted.waitFor();
  const adjacent=p.locator('#page-p100 .entry-row:not(.highlight) .e-cat').first();
  async function ratio(loc){
   return loc.evaluate(el=>{
    const color=v=>{
     const m=v.match(/^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)$/);
     if(!m)throw Error('Unsupported computed color '+v);
     return [Number(m[1]),Number(m[2]),Number(m[3]),m[4]===undefined?1:Number(m[4])];
    };
    const bg=[];let cursor=el;
    while(cursor){const rgba=color(getComputedStyle(cursor).backgroundColor);bg.push(rgba);if(rgba[3]===1)break;cursor=cursor.parentElement;}
    if(bg.at(-1)[3]!==1)throw Error('No opaque ancestor');
    const composite=bg.reverse().reduce((base,top)=>top.slice(0,3).map((x,i)=>top[3]*x+(1-top[3])*base[i]),[0,0,0]);
    const lum=a=>a.slice(0,3).map(x=>x/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4).reduce((x,c,i)=>x+[.2126,.7152,.0722][i]*c,0);
    const a=lum(color(getComputedStyle(el).color)),b=lum(composite);
    return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
   });
  }
  await p.mouse.move(0,0);
  for(const [kind,label] of [['highlighted',highlighted],['normal',adjacent]]){
   const value=await ratio(label);console.log(width,kind,value.toFixed(2));measured.push([width,kind,value]);
  }
  await adjacent.hover();
  await adjacent.evaluate(el=>Promise.allSettled(el.closest('.entry-row').getAnimations().map(a=>a.finished)));
  const value=await ratio(adjacent);console.log(width,'hover',value.toFixed(2));measured.push([width,'hover',value]);
  await c.close();
 }
 for(const [width,kind,value] of measured)assert.ok(value>=4.5,`${width}px ${kind} contrast ${value.toFixed(2)}:1 is below 4.5:1`);
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
