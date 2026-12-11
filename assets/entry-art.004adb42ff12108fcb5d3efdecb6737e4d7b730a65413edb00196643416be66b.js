// Exact, reviewed image URLs only. No art URLs are accepted from the ledger or the page URL.
const ENTRY_ART=Object.freeze({
"p100-checked-fine-belt":["https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt11.webp",212,108,{"card":"https://poe2db.tw/us/Fine_Belt","patch":"1.0.0","source":"poe2db"}],"p100-checked-linen-belt":["https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt02.webp",212,108,{"card":"https://poe2db.tw/us/Linen_Belt","patch":"1.0.0","source":"poe2db"}],"p100-checked-rawhide-belt":["https://cdn.poe2db.tw/image/Art/2DItems/Belts/Basetypes/Belt01.webp",212,108,{"card":"https://poe2db.tw/us/Rawhide_Belt","patch":"1.0.0","source":"poe2db"}],"p100-gear-base-conqueror-plate":["https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Basetypes/BodyStr01.webp",212,316,{"card":"https://poe2db.tw/us/Conqueror_Plate","patch":"1.0.0","source":"poe2db"}],"p100-gear-base-corvus-mantle":["https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Basetypes/BodyIntStr12.webp",212,316,{"card":"https://poe2db.tw/us/Corvus_Mantle","patch":"1.0.0","source":"poe2db"}],"p100-gear-base-death-mask":["https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Basetypes/HelmetDexInt08.webp",212,212,{"card":"https://poe2db.tw/us/Death_Mask","patch":"1.0.0","source":"poe2db"}],"p100-gear-base-engraved-bracers":["https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Basetypes/GlovesDex01.webp",212,212,{"card":"https://poe2db.tw/us/Engraved_Bracers","patch":"1.0.0","source":"poe2db"}],"p100-gear-base-enlightened-robe":["https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Basetypes/BodyInt01.webp",212,316,{"card":"https://poe2db.tw/us/Enlightened_Robe","patch":"1.0.0","source":"poe2db"}],"p100-gear-base-exquisite-vest":["https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Basetypes/BodyDex13.webp",212,316,{"card":"https://poe2db.tw/us/Exquisite_Vest","patch":"1.0.0","source":"poe2db"}],"p100-gear-base-havoc-raiment":["https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Basetypes/BodyInt13.webp",212,316,{"card":"https://poe2db.tw/us/Havoc_Raiment","patch":"1.0.0","source":"poe2db"}],"p100-gear-base-heroic-armour":["https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Basetypes/BodyStrDex11.webp",212,316,{"card":"https://poe2db.tw/us/Heroic_Armour","patch":"1.0.0","source":"poe2db"}],"p100-gear-base-magus-tiara":["https://cdn.poe2db.tw/image/Art/2DItems/Armours/Helmets/Basetypes/HelmetInt11.webp",212,212,{"card":"https://poe2db.tw/us/Magus_Tiara","patch":"1.0.0","source":"poe2db"}],"p100-gear-base-ornate-gauntlets":["https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Basetypes/GlovesStrDex01.webp",212,212,{"card":"https://poe2db.tw/us/Ornate_Gauntlets","patch":"1.0.0","source":"poe2db"}],"p100-gear-base-revered-vestments":["https://cdn.poe2db.tw/image/Art/2DItems/Armours/BodyArmours/Basetypes/BodyIntStr11.webp",212,316,{"card":"https://poe2db.tw/us/Revered_Vestments","patch":"1.0.0","source":"poe2db"}],"p100-gear-base-utility-wraps":["https://cdn.poe2db.tw/image/Art/2DItems/Armours/Gloves/Basetypes/GlovesDexInt01.webp",212,212,{"card":"https://poe2db.tw/us/Utility_Wraps","patch":"1.0.0","source":"poe2db"}],"p100-gear-item-soul-core-of-vizoma":["https://cdn.poe2db.tw/image/Art/2DItems/Currency/SoulCores/GreaterSoulCoreVision.webp",108,108,{"card":"https://poe2db.tw/us/Soul_Core_of_Vizoma","patch":"1.0.0","source":"poe2db"}],"p100-p0-astrids-creativity":["https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvRXhwZWRpdGlvbjIvR2FtZVdhcnBSdW5lMSIsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/96e9eecf72/GameWarpRune1.png",64,64],"p100-p0-thruds-might":["https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvRXhwZWRpdGlvbjIvR2FtZVdhcnBSdW5lRmlyZSIsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/4e68367277/GameWarpRuneFire.png",64,64],"p100-p0-warding-equinox":["https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvRXhwZWRpdGlvbjIvUnVuaWNXYXJkMjAiLCJzY2FsZSI6MSwicmVhbG0iOiJwb2UyIn1d/d636760a41/RunicWard20.png",64,64]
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
