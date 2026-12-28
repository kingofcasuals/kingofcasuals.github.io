const fs=require('fs'),pw=require(process.env.PLAYWRIGHT_MODULE || 'playwright'),assert=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER || 'chromium';
const [url,out,widths='320,390,430']=process.argv.slice(2);
const configs=[['global','page=search-roadmap','[data-vgroup="global"] button','NEW'],['release','patch=1.0.0','[data-vgroup="p100"] button','NEW'],['categories','patch=1.0.0','#cat-p100','Skills'],['archive','page=archive','[data-vgroup="archive"] button','NEW'],['items','items','[aria-controls="item-catalogue-list"]','show']];
const position=async l=>{await l.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await l.page().evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))))};
const geometry=s=>{
 const els=[...document.querySelectorAll(s)],rect=e=>e.getBoundingClientRect();
 const info=els.map(e=>{
 const b=rect(e),x=b.x+b.width/2,y=b.y+b.height/2,xy=(x,y)=>e.contains(document.elementFromPoint(x,y));
 let hitY=0,hitX=0;for(let a=Math.floor(b.y)-3;a<Math.ceil(b.bottom)+3;a++)if(xy(x,a+.5))hitY++;
 for(let a=Math.floor(b.x)-3;a<Math.ceil(b.right)+3;a++)if(xy(a+.5,y))hitX++;
 return {id:e.id==='cat-p100'?'cat-p100':e.dataset.v||e.dataset.category||'show',label:e.innerText,w:b.width,h:b.height,x:b.x,y:b.y,hitY,hitX,center:xy(x,y),offsets:[-20,20].map(v=>xy(x,y+v)),pressed:e.getAttribute('aria-pressed')||e.getAttribute('aria-expanded'),focused:e===document.activeElement}
 });
 const rows=[...new Set(info.map(t=>t.y))],gaps=[],control=els[0].parentElement;
 for(let a of info)for(let b of info)if(a!==b)gaps.push(Math.hypot(Math.max(0,a.x-b.x-b.w,b.x-a.x-a.w),Math.max(0,a.y-b.y-b.h,b.y-a.y-a.h)));
 const results=document.querySelector('.page-view.active [id^=container-] .entry-row');
 return {info,rows:rows.length,closest:Math.min(...gaps),scroll:scrollY,overflow:document.documentElement.scrollWidth-innerWidth,first:results?.dataset.eid,groupHeight:Math.max(...info.map(t=>t.y+t.h))-rows[0],page:location.hash};
};
async function run(b,w){
 const phone=w<760,c=await b.newContext({viewport:{width:w,height:({320:720,390:844,430:932,1920:1080})[w]},hasTouch:true,isMobile:phone&&engine==='chromium',reducedMotion:'reduce'});
 await c.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 const p=await c.newPage(),name=engine+w,rec={engine,w,version:b.version(),errors:[],views:{}};
 p.on('pageerror',e=>rec.errors.push(e.message));p.setDefaultTimeout(6000);
 await p.addInitScript(()=>{window.taps=[];for(const type of ['pointerdown','click'])document.addEventListener(type,e=>{const t=e.target.closest('button,select#cat-p100');taps.push({type,trusted:e.isTrusted,x:e.clientX,y:e.clientY,tag:e.target.tagName,target:t?.id==='cat-p100'?'cat-p100':t?.dataset.v||t?.dataset.category||t?.getAttribute('aria-controls')||t?.innerText})},true)});
 for(const [id,hash,sel,key] of configs){
 const data=rec.views[id]={};
 try{
 await p.goto(url+'#'+hash,{waitUntil:'domcontentloaded'});const group=p.locator(sel);
 await group.first().waitFor();const target=key==='show'||id==='categories'?group:p.locator(sel+'[data-v="NEW"]');
 await position(group.first().locator('..'));if(id==='items')await position(target);
 const measure=()=>p.evaluate(geometry,sel);
 if(id==='items')continue;
 if(id==='categories'){
  await position(target);
  const initial=data.first=await measure();data.attempts=[];
  assert.equal(initial.info.length,1);assert.ok(initial.info[0].w>=44&&initial.info[0].h>=44);
  assert.equal(await p.getByRole('group',{name:'Quick patch category',exact:true}).count(),0);
  for(const sign of [1,-1]){
   await position(target);const a=await measure(),t=a.info[0],x=t.x+t.w/2,y=t.y+t.h/2+sign*20;
   const intended=await p.evaluate(({s,x,y})=>{taps.length=0;return document.querySelector(s).contains(document.elementFromPoint(x,y))},{s:sel,x,y});
   await p.touchscreen.tap(x,y);
   const ev=await p.evaluate(()=>taps),correct=ev.some(e=>e.type==='pointerdown'&&e.trusted&&e.target===t.id);
   await p.keyboard.press('Escape');
   await target.selectOption(sign===1?'Skills':'Weapons');
   const z=await measure();
   assert.equal(await target.inputValue(),sign===1?'Skills':'Weapons');
   data.attempts.push({sign,id:t.id,x,y,ev,intended,correct,overflow:z.overflow,rows:z.rows,shift:z.info[0].y-t.y,scroll:z.scroll-a.scroll,focus:z.info[0].focused});
  }
  data.pass=data.attempts.every(t=>t.correct&&t.intended&&t.overflow<=0&&t.rows===1);
  if(!data.pass)process.exitCode=1;
  continue;
 }
 const initial=data.first=await measure();data.attempts=[];
 for(const sign of [1,-1]){
 for(let i=0;i<initial.info.length;i++){
 await position(group.first().locator('..'));
 const a=await measure(),t=a.info[i],x=t.x+t.w/2,y=t.y+t.h/2+sign*20;
 const intended=await p.evaluate(({s,i,x,y})=>{taps.length=0;return document.querySelectorAll(s)[i].contains(document.elementFromPoint(x,y))},{s:sel,i,x,y});
 await p.touchscreen.tap(x,y);await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
 const z=await measure(),ev=await p.evaluate(()=>taps),correct=ev.some(e=>e.type==='click'&&e.trusted&&e.target===t.id)&&z.info[i].pressed==='true';
 data.attempts.push({sign,id:t.id,x,y,ev,intended,correct,overflow:z.overflow,rows:z.rows,shift:z.info[i].y-t.y,scroll:z.scroll-a.scroll,focus:z.info[i].focused});
 }}
 data.pass=data.attempts.every(t=>t.correct&&t.intended&&t.overflow<=0&&t.rows<=initial.rows);
 if(!data.pass)process.exitCode=1;
  }catch(e){data.error=e.message.slice(0,200);process.exitCode=1}
 }
 if(out) fs.writeFileSync(out+'/'+name+'.json',JSON.stringify(rec,null,2));console.log(name,Object.entries(rec.views).map(([id,v])=>[id,v.pass,v.error||'ok']));await c.close()
}
(async()=>{const b=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE || (engine==='chromium' ? process.env.CHROMIUM_EXECUTABLE : undefined)});try{for(const w of widths.split(','))await run(b,+w)}finally{await b.close()}})()
