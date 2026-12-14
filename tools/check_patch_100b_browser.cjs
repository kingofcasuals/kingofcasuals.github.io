'use strict';
const A=require('node:assert/strict'),engine=process.env.GUIDE_BROWSER||'chromium';
const { [engine]: browserType }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/',process.argv[2]).href;
const source='https://pathofexile2.com/community/post/8442';
const cases=[
 ['p100-mech-6',/8 seconds now/,/4 seconds, stacking up to 20 times/],
 ['p100-sk-sys3-forge-hammer',/Aftershock damage penalty/],
 ['p100-sk-new-viper-s-bite',/now costs Mana/],
 ['p100-sk-new-eclipse',/now gives Eclipse Glory/],
 ['p100-sk-sys6-parry',/Ready Stance/],
 ['p100-keystone-embrace-the-night',/no longer prevents Honour loss/],
 ['p100-rev1210-ravenous-swarm',/weapon grants extra gem levels/]
];
(async()=>{
 const b=await browserType.launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
 try{for(const width of [390,1440]){
  const p=await b.newPage({viewport:{width,height:width===390?844:960}});
  p.setDefaultTimeout(13000);
  try{
   const host=new URL(base).origin;const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.route('**/*',r=>new URL(r.request().url()).origin===host?r.continue():r.abort());
   await p.goto(base);const home=p.locator('#page-overview.active');
   const live=home.locator('#home-live-patch');
   A.match(await live.innerText(),/1\.0\.0b.*8 seconds/);
   A.equal(await home.locator('#hero-patch-action').getAttribute('href'),'#patch=1.0.0');
   A.equal(await home.locator('#home-latest-amendments').getAttribute('href'),'#updates=1.0.0');
   await live.getByRole('link').press('Enter');
   const history=p.locator('#page-p100.active'),latest=history.locator('#release-100b');
   await latest.getByRole('heading',{name:'1.0.0b · Restartless patch',exact:true}).waitFor();
   A.equal(await latest.getByRole('link',{name:'Official 1.0.0b notes ↗'}).getAttribute('href'),source);
   A.equal(await history.locator('#launch-hotfixes>ol>li').count(),9);
   A.equal(await history.locator('#ver-p100').inputValue(),'1.0.0');
   await latest.getByText('All 1.0.0b fixes',{exact:true}).press('Enter');
   A.equal(await latest.locator('details').evaluate(e=>e.open),true);
   A.match(await latest.innerText(),/Viper’s Bite now has a Mana cost/);
   A.match(await latest.innerText(),/planned for a future patch/);
   await p.goBack();await home.waitFor();
   for(const [id,copy,archive] of cases){
    await p.goto(base+'#'+id);
    const row=p.locator('#page-p100.active [data-eid="'+id+'"]');
    const note=row.locator('[data-patch-100b]');
    await note.waitFor();A.match(await note.innerText(),copy);
    A.equal(await note.getByRole('link').getAttribute('href'),source);
    if(archive)A.match(await row.innerText(),archive);
    if(id==='p100-rev1210-ravenous-swarm')A.match(await row.innerText(),/1\.0\.0 Hotfix 3/);
   }
   for(const [id,copy] of [['unique:atsak-s-sight:regular',/future patch/],['unique:prism-of-belief:regular',/Rhoa Mount/],['base:crimson-amulet:regular',/Forged in Blood/]]){
    await p.goto(base+'#item='+encodeURIComponent(id));
    const note=p.locator('[data-patch100b]:visible');
    await note.waitFor();A.match(await note.innerText(),copy);
    A.equal(await note.getByRole('link').getAttribute('href'),source);
   }
   A.deepEqual(errors,[]);
   A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   console.log('PASS',engine,width,'restartless release and related cards; launch and Hotfix history remain separate');
  }finally{await p.close();}
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
