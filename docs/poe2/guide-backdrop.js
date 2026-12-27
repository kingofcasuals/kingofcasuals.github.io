(() => {
 const stage=document.getElementById('guide-backdrop');
 if(!stage)return;
 const main=stage.parentElement,layers=[...stage.children];
 const wide=matchMedia('(min-width:741px)'),still=matchMedia('(prefers-reduced-motion:reduce)');
 // Original GGG Full Release press-kit stills, used alongside guide coverage.
 const scenes=Object.freeze({"overview":[["assets/backdrops/ggg-oriath-harbour.3a381f022e373fe5b9588f7d63b010d4a4211a73050fa535ab56370bf1b1e44a.webp","57% center"]],"analytics":[["assets/backdrops/ggg-pantheon-a.b0e9c523c356d5b8f2f1742b338acd51825866a5f417ebcb79e9e0b99bddcc28.webp","50% center"],["assets/backdrops/ggg-pantheon-b.9bf4cb6eb880ab675b97e22f5c1f5283e9b7d71a94c8308c24e56d80cc5bcc64.webp","59% center"]],"classes":[["assets/backdrops/ggg-shadow.7d6fb99d955327e86602ab87d9de9f122016de50fd1e8e9accaf545cd0b05281.webp","50% center"],["assets/backdrops/ggg-odyg.3c1b95ae91439de6925d7ae58e73feb25d32977c0b0202b594b3bb6398ebd3f3.webp","50% center"]],"p100":[["assets/backdrops/ggg-plaza.bad8a6be428c553c84226c05bcba8f6819dc65e5dd89d56588a5022621a78c9b.webp","51% center"],["assets/backdrops/ggg-cradle.f844b1573ed70cbe9e0340bf7dac20d3ad7850b113914c22c48a3946d26a1d21.webp","51% center"]],"tips":[["assets/backdrops/ggg-gardens.c4f09a6f39538ac2188506a16e37586ae44d0d370a9194e9434ac02620d53a4b.webp","44% center"],["assets/backdrops/ggg-oriath-harbour.3a381f022e373fe5b9588f7d63b010d4a4211a73050fa535ab56370bf1b1e44a.webp","57% center"]],"archive":[["assets/backdrops/ggg-slums.97417860f7237af3b1496730aa8cf9152c47e9d34514cbe5b115eede074a6658.webp","50% center"],["assets/backdrops/ggg-fallen-estates.0453830b77012401650167aaa71c735f6d6a3e37d3026e9e2de2b660703accf2.webp","50% center"]],"search-roadmap":[["assets/backdrops/ggg-cradle.f844b1573ed70cbe9e0340bf7dac20d3ad7850b113914c22c48a3946d26a1d21.webp","50% center"],["assets/backdrops/ggg-plaza.bad8a6be428c553c84226c05bcba8f6819dc65e5dd89d56588a5022621a78c9b.webp","51% center"]],"media":[["assets/backdrops/ggg-oriath-harbour.3a381f022e373fe5b9588f7d63b010d4a4211a73050fa535ab56370bf1b1e44a.webp","57% center"],["assets/backdrops/ggg-odyg.3c1b95ae91439de6925d7ae58e73feb25d32977c0b0202b594b3bb6398ebd3f3.webp","50% center"]]});
 const valid=scene=>Array.isArray(scene)&&/^assets\/backdrops\/ggg-[a-z0-9-]+\.[a-f0-9]{64}\.webp$/.test(scene[0]);
 const clamp=n=>Math.min(1,Math.max(0,n));
 let frame=0,observedView=null;
 const dimensions=typeof ResizeObserver==='function'?new ResizeObserver(queue):null;
 function queue(){if(!frame)frame=requestAnimationFrame(sync);}
 const viewChanges=new MutationObserver(queue);
 function observeViews(){
  viewChanges.disconnect();
  for(const view of main.children)if(view.matches('.page-view'))
   viewChanges.observe(view,{attributes:true,attributeFilter:['class']});
  queue();
 }
 new MutationObserver(observeViews).observe(main,{childList:true});
 function show(layer,scene,z,opacity){
  if(layer.getAttribute('src')!==scene[0])layer.setAttribute('src',scene[0]);
  layer.style.objectPosition=scene[1];layer.style.zIndex=z;layer.style.opacity=opacity;
 }
 function sync(){
  frame=0;
  const view=main.querySelector(':scope > .page-view.active'),id=view?.id.slice(5);
  const art=scenes[id]?.filter(valid)||[];
  const enabled=art.length>0&&(wide.matches||id==='overview'||id==='media');stage.hidden=!enabled;
  // Only a motion-enabled, multi-scene backdrop uses active-view geometry.
  // Hidden and static scenes need no page-sized resize observation. A short
  // multi-scene view may gain enough scrolling range when its content grows.
  const needsGeometry=enabled&&wide.matches&&!still.matches&&art.length>1;
  const nextObserved=needsGeometry?view:null;
  if(nextObserved!==observedView){dimensions?.disconnect();if(nextObserved)dimensions?.observe(nextObserved);observedView=nextObserved;}
  if(!enabled){layers.forEach(layer=>layer.removeAttribute('src'));return;}
  const continuing=stage.dataset.view===id;
  stage.dataset.view=id;
  // Keep an open skill picker network-free while choosing and comparing skills.
  // The first scene still loads on navigation; scrolling resumes after closing.
  if(continuing&&!still.matches&&id==='p100'&&view.querySelector('#skill-synergy-picker[open]')
     && layers.some(layer=>layer.hasAttribute('src')))return;
  const box=view.getBoundingClientRect();
  const start=Math.max(0,scrollY+box.top-96);
  const reachable=Math.max(0,document.scrollingElement.scrollHeight-innerHeight-start);
  const range=Math.min(reachable,Math.max(0,box.height-innerHeight*.65));
  const blend=needsGeometry&&range>48,steps=art.length-1;
  const progress=blend?clamp((scrollY-start)/range)*steps:0;
  const index=blend?Math.min(steps-1,Math.floor(progress)):0,drift=progress-index,a=art[index];
  const amount=blend?clamp((drift-.16)/.78):0,next=amount>0?art[index+1]:null;
  const primary=layers.find(layer=>layer.getAttribute('src')===a[0])||layers[0];
  const secondary=layers.find(layer=>layer!==primary);show(primary,a,1,1);
  if(next){show(secondary,next,2,amount*amount*(3-2*amount));if(!secondary.complete||!secondary.naturalWidth)secondary.style.opacity=0;}
  else{secondary.removeAttribute('src');secondary.style.opacity=0;}
 }
 document.addEventListener('toggle',event=>{if(event.target.id==='skill-synergy-picker')queue();},true);
 for(const layer of layers)layer.addEventListener('load',queue);
 addEventListener('scroll',queue,{passive:true});addEventListener('resize',queue,{passive:true});
 wide.addEventListener('change',queue);still.addEventListener('change',queue);
 observeViews();
})();
