// Exact, reviewed image URLs only. No art URLs are accepted from the ledger or the page URL.
const ENTRY_ART=Object.freeze({
"p100-checked-olroth-s-conviction":["https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvR2Vtcy9OZXcvTmV3U3VwcG9ydC9MaW5lYWdlL09scm90aHNDb252aWN0aW9uIiwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/1c1940061e/OlrothsConviction.png",64,64],"p100-sup-10-morgana-s-tempest":["https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvR2Vtcy9OZXcvTmV3U3VwcG9ydC9MaW5lYWdlL01vcmdhbmFzVGVtcGVzdCIsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/55ddb1bfc8/MorganasTempest.png",64,64],"p100-sup-4-garukhan-s-resolve":["https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvR2Vtcy9OZXcvTmV3U3VwcG9ydC9MaW5lYWdlL0dhcnVraGFuIiwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/392773e9fd/Garukhan.png",64,64],"p100-sup-new-from-the-icy-brink":["https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/FromtheIcyBrink.png?key=5onCh0ORg834xa4MZvebSQ",47,47],"p100-sup-new-infernal-empowerment":["https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/InfernalEmpowerment.png?key=uUAmR_3Hw9Veocx7hb65jA&scale=1",47,47],"p100-support-review-amanamu-s-tithe":["https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvR2Vtcy9OZXcvTmV3U3VwcG9ydC9MaW5lYWdlL0xpbmVhZ2VBbWFuYW11Iiwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/715766340e/LineageAmanamu.png",64,64]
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
