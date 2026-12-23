// Exact, reviewed image URLs only. No art URLs are accepted from the ledger or the page URL.
const ENTRY_ART=Object.freeze({
"p040-sk-spark":["https://web.poecdn.com/protected/image/poe2/announcements/the-last-druids/items/GemSkill_SorceressSpark.png?key=3fx-knvNy5wgQUg0OEP1Mg",64,64]
});
// Exact current ledger ID and same URL as the catalogue's independently pinned artwork.
const PINNED_ART_LABELS=Object.freeze({
 "p100-gear-unique-blackflame":["https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvUmluZ3MvVW5pcXVlcy9CbGFja2ZsYW1lIiwidyI6MSwiaCI6MSwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/8d695fb7b5/Blackflame.png","GGG icon (art version unconfirmed)"],
 "p100-gear-unique-reverie":["https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/HuskOfDreams.webp","Artwork shown on the exact Reverie card"],
 "p100-gear-unique-blood-price":["https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Uniques/BloodPrice.webp","0.5.5 artwork"],
 "p100-gear-unique-obern-s-bastion":["https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/ObernsBastion.webp","0.5.5 artwork"],
 "p100-gear-unique-trampletoe":["https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/Trampletoe.webp","0.5.5 artwork"],
 "p100-gear-unique-igniferis":["https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Uniques/Igniferis.webp","0.5.5 artwork"],
 "p100-gear-unique-stone-of-lazhwar":["https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Uniques/StoneOfLazhwar.webp","0.5.5 artwork"],
 "p100-gear-unique-the-infinite-pursuit":["https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/TheInfinitePursuit.webp","0.5.5 artwork"],
 "p100-gear-unique-the-knight-errant":["https://cdn.poe2db.tw/image/Art/2DItems/Armours/Boots/Uniques/KnightErrant.webp","0.5.5 artwork"],
 "p100-gear-unique-infernoclasp":["https://cdn.poe2db.tw/image/Art/2DItems/Belts/Uniques/Infernoclasp.webp","0.5.5 artwork (as Infernoclasp)"],
 "p100-gear-unique-kingsguard":["https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Uniques/Kingsguard.webp","0.5.5 artwork (as Kingsguard)"],
 "p100-gear-unique-revered-resin":["https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Uniques/ReveredResin.webp","0.5.5 artwork"],
 "p100-gear-unique-strugglescream":["https://cdn.poe2db.tw/image/Art/2DItems/Amulets/Uniques/DeliriumAmulet.webp","0.5.5 artwork"],
 "p100-uni-2-fidelio":["https://cdn.poe2db.tw/image/1.0.0/Fidelio.webp","1.0 teaser artwork"],
 "p100-uni-2-nightwalker":["https://cdn.poe2db.tw/image/1.0.0/Nightwalker.webp","1.0 teaser artwork"],
 "p100-uni-2-hiltless":["https://cdn.poe2db.tw/image/1.0.0/Hiltless.webp","1.0 showcase artwork"],
});
// The collapsed thumbnail uses exactly the same immutable artwork entry as Details.
export function entryThumbnail(id){
 if(!Object.hasOwn(ENTRY_ART,id))return null;
 const [url,width,height,provenance]=ENTRY_ART[id];
 const pinned=Object.hasOwn(PINNED_ART_LABELS,id)&&PINNED_ART_LABELS[id][0]===url?PINNED_ART_LABELS[id][1]:'';
 const preview=provenance?.edition==='preview'||pinned.includes('teaser')||pinned.includes('showcase')||
  (/^p100-sk-new(?:-|$)/.test(id)&&url.startsWith('https://cdn.poe2db.tw/image/1.0.0/'))||
  url.startsWith('https://web.poecdn.com/protected/image/poe2/announcements/');
 const badge=pinned.startsWith('GGG icon')?'GGG art':pinned==='Artwork shown on the exact Reverie card'?'PoE2DB art':pinned.startsWith('0.5.5')?'0.5.5 art':preview?'Preview':provenance?.edition==='shared-support-card'?'Shared art':'';
 return {image:url,width,height,badge};
}
export function openEntryArt(row,id=row.dataset.eid){
 const figure=row.querySelector('[data-entry-art]');
 if(!figure||figure.querySelector('img'))return;
 if(!Object.hasOwn(ENTRY_ART,id))return;
 const [url,width,height,provenance]=ENTRY_ART[id];
 // Captured announcement images are evidence of preview art, not final client art.
 const preview=provenance?.edition==='preview'||
  (/^p100-sk-new(?:-|$)/.test(id)&&url.startsWith('https://cdn.poe2db.tw/image/1.0.0/'))||
  ((id.startsWith('p100-sk-new-')||id.startsWith('p100-sup-new-'))&&
   url.startsWith('https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/'));
 const pinned=Object.hasOwn(PINNED_ART_LABELS,id)&&PINNED_ART_LABELS[id][0]===url?PINNED_ART_LABELS[id]:null;
 const announcementRoot='https://web.poecdn.com/protected/image/poe2/announcements/';
 const reveal=Object.entries({
  conquerors:['1.0 announcement artwork','Open announcement image ↗'],
  'the-third-edict':['0.3.0 reveal artwork','Open original reveal image ↗'],
  'the-last-druids':['0.4.0 reveal artwork','Open original reveal image ↗']
 }).find(([release])=>url.startsWith(announcementRoot+release+'/items/'))?.[1];
 const artLabel=pinned?pinned[1]:preview?'1.0 preview artwork':reveal?reveal[0]:
  provenance?.edition==='source-linked'?'1.0 skill-card artwork':
  provenance?.edition==='shared-support-card'?'Shared support artwork shown on this exact card':
  provenance?.edition==='source-linked-support'?'Artwork from the exact support card':'';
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
   // Keep small rail icons in flow so a late error cannot redirect a pending click.
   // Large illustrations still collapse to a short note.
   const icon=row.hasAttribute('data-entry-rail')&&width===height&&width<=108;
   note=document.createElement(icon?'figure':'p');
   note.dataset.entryArtFallback='';
   const message=document.createElement('span');
   message.textContent='Exact artwork could not load.';
   note.append(message);
   if(icon){
    note.className='entry-art';
    note.toggleAttribute('data-entry-art-tap-room',figure.hasAttribute('data-entry-art-tap-room'));
    message.style.width=width+'px';
    message.style.minHeight=height+'px';
    note.append(figure.querySelector('figcaption').cloneNode(true));
   }else if(artLabel){
    const credit=document.createElement('span');
    credit.textContent=' '+artLabel+' · Artwork: Grinding Gear Games ·';
    note.append(credit);
   }
   if(source&&!icon)note.append(' ',source.cloneNode(true));
   figure.after(note);
  }
  if(restoreFocus)(note.querySelector('a')||row.querySelector('.toggle-label'))?.focus({preventScroll:true});
 },{once:true});
 // When Details already links this exact card, let the credit open its picture instead.
 const shared=provenance?.edition==='shared-support-card'&&row.querySelector('[data-support-card-reference] a')?.href===provenance.card;
 const directImage=Boolean(preview||pinned||reveal||shared);
 if(directImage||provenance?.source==='poe2db'){
  const caption=figure.querySelector('figcaption');
  const source=document.createElement('a');
  source.textContent=preview?'Open preview image ↗':pinned||shared?'Open credited image ↗':reveal?reveal[1]:'PoE2DB item/skill card ↗';
  source.href=directImage?url:provenance.card;
  source.target='_blank';
  source.rel='noopener noreferrer';
  const credit=(artLabel?artLabel+' · ':'')+'Artwork: Grinding Gear Games';
  // Keep the context supplied by the caller, separate from the shared credit.
  const context=caption?.querySelector('[data-entry-art-context]');
  caption?.replaceChildren(credit,directImage?' · ':' · Image source: ',source);
  if(context)caption?.append(context);
 }
 figure.prepend(image);
 figure.hidden=false;
 image.src=url;
}
