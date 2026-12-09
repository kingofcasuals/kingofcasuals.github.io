// Exact, reviewed image URLs only. No art URLs are accepted from the ledger or the page URL.
const ENTRY_ART=Object.freeze({
"p100-sup-new-from-the-icy-brink":["https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/FromtheIcyBrink.png?key=5onCh0ORg834xa4MZvebSQ",47,47],"p100-sup-new-infernal-empowerment":["https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/InfernalEmpowerment.png?key=uUAmR_3Hw9Veocx7hb65jA&scale=1",47,47]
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
