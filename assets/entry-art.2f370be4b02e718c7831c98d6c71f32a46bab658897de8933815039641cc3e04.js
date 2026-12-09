// Exact, reviewed image URLs only. No art URLs are accepted from the ledger or the page URL.
const ENTRY_ART=Object.freeze({
"p100-p0-astrids-creativity":["https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvRXhwZWRpdGlvbjIvR2FtZVdhcnBSdW5lMSIsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/96e9eecf72/GameWarpRune1.png",64,64],"p100-p0-thruds-might":["https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvRXhwZWRpdGlvbjIvR2FtZVdhcnBSdW5lRmlyZSIsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/4e68367277/GameWarpRuneFire.png",64,64],"p100-p0-warding-equinox":["https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvRXhwZWRpdGlvbjIvUnVuaWNXYXJkMjAiLCJzY2FsZSI6MSwicmVhbG0iOiJwb2UyIn1d/d636760a41/RunicWard20.png",64,64]
});
export function openEntryArt(row){
 const figure=row.querySelector('[data-entry-art]');
 if(!figure||figure.querySelector('img'))return;
 const id=row.dataset.eid;
 if(!Object.hasOwn(ENTRY_ART,id))return;
 const [url,width,height,provenance]=ENTRY_ART[id];
 const image=document.createElement('img');
 image.alt='';
 image.width=width;
 image.height=height;
 image.loading='lazy';
 image.decoding='async';
 image.referrerPolicy='no-referrer';
 image.addEventListener('error',()=>{figure.hidden=true;},{once:true});
 if(provenance?.source==='poe2db'){
  const caption=figure.querySelector('figcaption');
  const source=document.createElement('a');
  source.textContent='PoE2DB item/skill card ↗';
  source.href=provenance.card;
  source.target='_blank';
  source.rel='noopener noreferrer';
  caption?.append(' · Image source: ',source);
 }
 figure.prepend(image);
 figure.hidden=false;
 image.src=url;
}
