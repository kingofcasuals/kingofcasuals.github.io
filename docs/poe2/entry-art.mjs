// Exact, reviewed image URLs only. No art URLs are accepted from the ledger or the page URL.
const ENTRY_ART=Object.freeze({
 "p100-sk-new-perforate": ["https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/GemSkill_DuelistPerforate.png?key=OE7yI5niZ6ZSYPZtO14Vfw", 64, 64],
 "p100-uni-2-hand-of-weeping-black": ["https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/HandofWeepingBlack.png?key=oxSj4w23AEJ1NRVKEnbr_A", 94, 141],
 "p100-gear-unique-headhunter": ["https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQmVsdHMvVW5pcXVlcy9IZWFkaHVudGVyIiwidyI6MiwiaCI6MSwic2NhbGUiOjEsInJlYWxtIjoicG9lMiIsInJlbGljIjowfV0/7518a96138/Headhunter.png", 94, 47],
 "p100-gear-unique-lifesprig": ["https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvV2VhcG9ucy9PbmVIYW5kV2VhcG9ucy9XYW5kcy9VbmlxdWVzL0xpZmVzcHJpZyIsInciOjEsImgiOjMsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/cbe8c8c6dd/Lifesprig.png", 47, 141],
 "p100-gear-unique-enfolding-dawn": ["https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQXJtb3Vycy9Cb2R5QXJtb3Vycy9VbmlxdWVzL0VuZm9sZGluZ0Rhd24iLCJ3IjoyLCJoIjozLCJzY2FsZSI6MSwicmVhbG0iOiJwb2UyIn1d/161d56efb4/EnfoldingDawn.png", 94, 141]
});
export function openEntryArt(row){
 const figure=row.querySelector('[data-entry-art]');
 if(!figure||figure.querySelector('img'))return;
 const id=row.dataset.eid;
 if(!Object.hasOwn(ENTRY_ART,id))return;
 const [url,width,height]=ENTRY_ART[id];
 const image=document.createElement('img');
 image.alt='';
 image.width=width;
 image.height=height;
 image.loading='lazy';
 image.decoding='async';
 image.referrerPolicy='no-referrer';
 image.addEventListener('error',()=>{figure.hidden=true;},{once:true});
 figure.prepend(image);
 figure.hidden=false;
 image.src=url;
}
