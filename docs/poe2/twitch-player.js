// The guide shell persists across views. Open a muted Twitch player on
// supported desktops; keep smaller and touch-only screens opt-in.
(() => {
 const host=document.getElementById('twitch-watch');
 if(!host)return;
 const launch=host.querySelector('#twitch-watch-launch');
 const fallback=host.querySelector('#twitch-watch-fallback');
 const panel=host.querySelector('#twitch-watch-panel');
 const dismiss=host.querySelector('#twitch-watch-close');
 const video=host.querySelector('#twitch-watch-video');
 const room=matchMedia('(min-width: 900px) and (min-height: 440px)');
 const pointer=matchMedia('(hover: hover) and (pointer: fine)');
 const canEmbed=()=>location.origin==='https://kingofcasuals.github.io'&&room.matches;
 const preference='koc-twitch-player-dismissed';
 let dismissed=false,openedInDocument=false;
 try{dismissed=sessionStorage.getItem(preference)==='1';}catch{}
 function setDismissed(next){
  dismissed=next;
  try{if(next)sessionStorage.setItem(preference,'1');else sessionStorage.removeItem(preference);}catch{}
 }
 function close(restoreFocus){
  video.replaceChildren();
  panel.hidden=true;
  launch.setAttribute('aria-expanded','false');
  document.body.classList.remove('twitch-dock-open');
  if(restoreFocus)(canEmbed()?launch:fallback).focus({preventScroll:true});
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
 }
 function open(moveFocus){
  if(!canEmbed()||!panel.hidden)return;
  openedInDocument=true;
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
  if(moveFocus)dismiss.focus({preventScroll:true});
 }
 function syncAuto(){
  sync();
  if(!openedInDocument&&!dismissed&&pointer.matches&&document.visibilityState==='visible')open(false);
 }
 function closeByChoice(){
  setDismissed(true);
  close(true);
 }
 launch.addEventListener('click',()=>{setDismissed(false);open(true);});
 dismiss.addEventListener('click',closeByChoice);
 panel.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!panel.hidden){
   event.preventDefault();
   event.stopPropagation();
   closeByChoice();
  }
 });
 room.addEventListener('change',syncAuto);
 pointer.addEventListener('change',syncAuto);
 document.addEventListener('visibilitychange',syncAuto);
 sync();
 requestAnimationFrame(()=>requestAnimationFrame(syncAuto));
})();
