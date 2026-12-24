// Keep the Twitch player open by default when it fits. Twitch renders
// the stream or its offline screen; guide navigation keeps the same player.
(() => {
 const host=document.getElementById('twitch-watch');
 if(!host)return;
 const launch=host.querySelector('#twitch-watch-launch');
 const fallback=host.querySelector('#twitch-watch-fallback');
 const panel=host.querySelector('#twitch-watch-panel');
 // Only the fixed dock uses this measurement (the exact CSS media query).
 const dockMedia=matchMedia('(min-width:1440px) and (min-height:720px) and (hover: hover) and (pointer: fine)');
 let pendingMeasure=0,dockObserved=false;
 function measureDock(){
  if(panel.hidden||!panel.isConnected||!dockMedia.matches)return;
  const style=document.body.style,height=Math.ceil(panel.getBoundingClientRect().height)+'px';
  if(style.getPropertyValue('--twitch-dock-height')!==height)style.setProperty('--twitch-dock-height',height);
 }
 // An inline or hidden player cannot affect the fixed Details rail. Do not
 // observe its iframe removal/display:none transition or deliver stale work.
 const watchDockSize=typeof ResizeObserver==='function'?new ResizeObserver(()=>{
  if(dockObserved&&!pendingMeasure)pendingMeasure=requestAnimationFrame(()=>{pendingMeasure=0;measureDock();});
 }):null;
 function stopDockMeasurement(){
  if(dockObserved){watchDockSize.disconnect();dockObserved=false;}
  if(pendingMeasure){cancelAnimationFrame(pendingMeasure);pendingMeasure=0;}
 }
 function syncDockMeasurement(){
  if(panel.hidden||!panel.isConnected||!dockMedia.matches){stopDockMeasurement();return;}
  measureDock();
  if(watchDockSize&&!dockObserved){dockObserved=true;watchDockSize.observe(panel);}
 }
 dockMedia.addEventListener('change',syncDockMeasurement);

 const dismiss=host.querySelector('#twitch-watch-close');
 const video=host.querySelector('#twitch-watch-video');
 // Use viewport dimensions rather than a query that can change when the player adds a scrollbar.
 const canEmbed=()=>location.origin==='https://kingofcasuals.github.io'&&innerWidth>=900&&innerHeight>=440;
 let autoOpenPending=true;
 function close(restoreFocus){
  const docked=restoreFocus&&getComputedStyle(host).position==='fixed';
  stopDockMeasurement();
  video.replaceChildren();
  panel.hidden=true;
  launch.setAttribute('aria-expanded','false');
  document.body.classList.remove('twitch-dock-open');
  if(!restoreFocus)return;
  // After browsing with the dock open, the footer can be many screens away.
  // Keep the next Tab near the reader instead of sending it to the pager.
  if(docked){
   const rect=launch.getBoundingClientRect();
   if(!launch.contains(document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2))){
    for(const current of document.querySelectorAll('.sidebar .nav-link.active,.page-tab.active')){
     current.focus();
     if(document.activeElement===current)return;
    }
   }
  }
  (canEmbed()?launch:fallback).focus({preventScroll:true});
 }
 function sync(){
  const supported=canEmbed();
  const active=document.activeElement;
  const shouldRestore=!supported&&host.contains(active);
  launch.hidden=!supported;
  fallback.hidden=supported;
  if(!supported&&!panel.hidden)close(shouldRestore);
  else if(shouldRestore)fallback.focus({preventScroll:true});
  else if(supported&&active===fallback)launch.focus({preventScroll:true});
  if(supported&&autoOpenPending){
   autoOpenPending=false;
   open(false);
  }
  syncDockMeasurement();
 }
 function open(manual){
  if(!canEmbed()||!panel.hidden)return;
  const player=document.createElement('iframe');
  const url=new URL('https://player.twitch.tv/');
  url.search=new URLSearchParams({channel:'emp1241',parent:'kingofcasuals.github.io',
                                  autoplay:'true',muted:'true'});
  player.title='EMP1241 Twitch stream';
  player.width='400';
  player.height='300';
  player.allow='autoplay; fullscreen';
  player.allowFullscreen=true;
  // Twitch can see the parent origin when requested, not the page URL.
  player.referrerPolicy='origin';
  player.src=url.href;
  panel.hidden=false;
  launch.setAttribute('aria-expanded','true');
  document.body.classList.add('twitch-dock-open');
  video.append(player);
  syncDockMeasurement();
  if(manual){
   dismiss.focus({preventScroll:true});
   if(getComputedStyle(host).position!=='fixed')panel.scrollIntoView({block:'center',behavior:'instant'});
  }
 }
 launch.addEventListener('click',()=>open(true));
 dismiss.addEventListener('click',()=>close(true));
 panel.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!panel.hidden){
   event.preventDefault();
   event.stopPropagation();
   close(true);
  }
 });
 window.addEventListener('resize',sync,{passive:true});
 sync();
})();
