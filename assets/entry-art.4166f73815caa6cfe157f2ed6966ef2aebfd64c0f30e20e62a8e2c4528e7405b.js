// Exact, reviewed image URLs only. No art URLs are accepted from the ledger or the page URL.
const ENTRY_ART=Object.freeze({
"p040-sk-spark":["https://web.poecdn.com/protected/image/poe2/announcements/the-last-druids/items/GemSkill_SorceressSpark.png?key=3fx-knvNy5wgQUg0OEP1Mg",64,64]
});
export function openEntryArt(row,id=row.dataset.eid){
 const figure=row.querySelector('[data-entry-art]');
 if(!figure||figure.querySelector('img'))return;
 if(!Object.hasOwn(ENTRY_ART,id))return;
 const [url,width,height,provenance]=ENTRY_ART[id];
 const artLabel=provenance?.edition==='preview'?'1.0 preview artwork':provenance?.edition==='source-linked'?'1.0 skill-card artwork':'';
 const image=document.createElement('img');
 image.alt='';
 image.width=width;
 image.height=height;
 image.loading='lazy';
 image.decoding='async';
 image.referrerPolicy='no-referrer';
 image.addEventListener('error',()=>{
  const source=figure.querySelector('figcaption a');
  const restoreFocus=figure.contains(document.activeElement);
  figure.hidden=true;
  let note=figure.parentElement.querySelector('[data-entry-art-fallback]');
  if(!note){
   note=document.createElement('p');
   note.dataset.entryArtFallback='';
   const message=document.createElement('span');
   message.textContent=artLabel?'Exact artwork could not load. '+artLabel+' · Artwork: Grinding Gear Games ·':'Exact artwork could not load.';
   note.append(message);
   if(source)note.append(' ',source.cloneNode(true));
   figure.after(note);
  }
  if(restoreFocus)(note.querySelector('a')||row.querySelector('.toggle-label'))?.focus({preventScroll:true});
 },{once:true});
 if(provenance?.source==='poe2db'){
  const caption=figure.querySelector('figcaption');
  const source=document.createElement('a');
  source.textContent='PoE2DB item/skill card ↗';
  source.href=provenance.card;
  source.target='_blank';
  source.rel='noopener noreferrer';
  if(artLabel)caption?.prepend(artLabel+' · ');
  caption?.append(' · Image source: ',source);
 }
 figure.prepend(image);
 figure.hidden=false;
 image.src=url;
}
