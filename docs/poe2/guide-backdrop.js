(() => {
 const stage=document.getElementById('guide-backdrop');
 if(!stage)return;
 const main=stage.parentElement,layers=[...stage.children];
 const wide=matchMedia('(min-width:741px)'),still=matchMedia('(prefers-reduced-motion:reduce)');
 const fallback=[['poe2-launch-countdown.webp','right center']];
 // Add optimized local art only after verifying its reuse terms.
 const scenes=Object.freeze({});
 const valid=scene=>Array.isArray(scene)&&/^[a-z0-9-]+\.(?:webp|avif)$/i.test(scene[0]);
 const clamp=n=>Math.min(1,Math.max(0,n));
 let frame=0,knownView=null;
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
  if(view!==knownView){dimensions?.disconnect();if(view)dimensions?.observe(view);knownView=view;}
  const enabled=!!id&&(wide.matches||id==='overview');stage.hidden=!enabled;
  if(!enabled){layers.forEach(layer=>layer.removeAttribute('src'));return;}
  stage.dataset.view=id;
  const configured=scenes[id]?.filter(valid)||[],art=configured.length?configured:fallback;
  const box=view.getBoundingClientRect(),range=Math.max(0,box.height-innerHeight*.65);
  const blend=wide.matches&&!still.matches&&art.length>1&&range>48,steps=art.length-1;
  const progress=blend?clamp((96-box.top)/range)*steps:0;
  const index=blend?Math.min(steps-1,Math.floor(progress)):0,drift=progress-index,a=art[index];
  const amount=blend?clamp((drift-.16)/.78):0,next=amount>0?art[index+1]:null;
  const primary=layers.find(layer=>layer.getAttribute('src')===a[0])||layers[0];
  const secondary=layers.find(layer=>layer!==primary);show(primary,a,1,1);
  if(next){show(secondary,next,2,amount*amount*(3-2*amount));if(!secondary.complete||!secondary.naturalWidth)secondary.style.opacity=0;}
  else{secondary.removeAttribute('src');secondary.style.opacity=0;}
 }
 for(const layer of layers)layer.addEventListener('load',queue);
 addEventListener('scroll',queue,{passive:true});addEventListener('resize',queue,{passive:true});
 wide.addEventListener('change',queue);still.addEventListener('change',queue);
 observeViews();
})();
