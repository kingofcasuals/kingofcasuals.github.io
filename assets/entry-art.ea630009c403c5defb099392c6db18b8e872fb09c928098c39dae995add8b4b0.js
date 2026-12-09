// Exact, reviewed image URLs only. No art URLs are accepted from the ledger or the page URL.
const ENTRY_ART=Object.freeze({
"p100-sk-19-ferocious-roar":["https://web.poecdn.com/protected/image/poe2/announcements/the-last-druids/items/GemSkill_DruidBearWarcry.png?key=jyZ8GN3-T96Y3OTiPSdVjg",64,64],"p100-sk-new-bloodied-blade":["https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/GemSkill_DuelistBloodyChannelledDash.png?key=_no1w_mZXMPuCIj9ideAKQ",64,64],"p100-sk-new-concussive-trap":["https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/GemSkill_ShadowConcussiveTrap.png?key=bqwC5f3xfwhDWijeaUaMPw",64,64],"p100-sk-new-cyclone":["https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/GemSkill_DuelistSwordCyclone.png?key=pGIOYiZuKIiIk7LvN_s-kA",64,64],"p100-sk-new-ethereal-knives":["https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/GemSkill_ShadowEtherealKnives.png?key=kclnOJNmrMAOLvBY6NTfEA",64,64],"p100-sk-new-freezing-trap":["https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/GemSkill_ShadowFreezingTrap.png?key=RzQ_0R-0R2lF5Ahnqdq3Yw",64,64],"p100-sk-new-haemorrhage":["https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/GemSkill_DuelistBloodlossSlash.png?key=nwcuOWGsfxdDkpLyyG1ZSw",64,64],"p100-sk-new-null-trap":["https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/GemSkill_ShadowNullTrap.png?key=peLN49bGOYoUqcYuVAhGKg",64,64],"p100-sk-new-perforate":["https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/GemSkill_DuelistPerforate.png?key=OE7yI5niZ6ZSYPZtO14Vfw",64,64],"p100-sk-new-sand-scour":["https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/GemSkill_DuelistSandBlade.png?key=J7-jL8AQ1R6sy-MsvtHmEQ",64,64],"p100-sk-new-shroud":["https://web.poecdn.com/protected/image/poe2/announcements/conquerors/items/GemSkill_ShadowSmokeBomb.png?key=Ubph18Yxgf_GZScq2BS9mw",64,64]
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
