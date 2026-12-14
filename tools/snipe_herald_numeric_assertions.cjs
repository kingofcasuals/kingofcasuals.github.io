const assert=require('node:assert/strict');
const pinned='https://patch-poe2.poecdn.com/1.0.0.2/Bundles2/';
const expected={
 "p100-sk-5":{"notes":[["Ordinary explosion radius","The ordinary explosion has a base radius of 2.5 metres. This is not the radius of the Frozen Explosion."],["Frozen Explosion radius","The separate Frozen Explosion (Icy Blast) has a base radius of 3 metres. These are explosion radii, not attack range or damage."],["Frozen Explosion damage conversion","Only the Frozen Explosion (Icy Blast) converts 100% of its Physical Damage to Cold. This does not apply to the initial arrow or ordinary explosion."]],"rates":[[3,11.6],[4,13.2],[5,14.9],[6,16.7],[7,18.7],[8,20.7],[9,22.9],[10,25.3],[11,27.8],[12,30.5],[13,33.4],[14,36.4],[15,39.7],[16,43.1],[17,46.8],[18,50.7],[19,54.9],[20,59.3]],"scope":"Base rate for the primary channel only, at gem levels 3–20, before modifiers. Mana per second is rounded to one decimal place. This is not a cost per cast or release and does not say how often Mana is charged.","links":["Folders/data/DB/statdescriptions.bundle.bin","Tiny.VE.bundle.bin","Folders/data/32/balance.datc64.bundle.bin","Folders/data/4C/statdescriptions.bundle.bin"]},
 "p100-sk-15-herald-of-ash":{"notes":[["Overkill threshold","Ignites nearby enemies if Overkill damage is at least 20% of the slain enemy’s maximum Life. This is the threshold, not how much damage goes into the Ignite."],["On-kill explosion radius","The on-kill explosion has a base radius of 1.2 metres. This is not the radius of the original killing attack."],["Base Spirit reservation","The regular Herald of Ash gem reserves 30 Spirit before modifiers. This does not apply to the item-granted version."]],"rates":[],"links":["Folders/data/2C/statdescriptions.bundle.bin","Folders/data/32/balance.datc64.bundle.bin","Folders/data/12/balance.datc64.bundle.bin"]}
};
async function assertSnipeHerald(details,id){
 const e=expected[id];assert.ok(e,id);
 const content=details.locator('[data-client-content]');
 await content.getByText(/Selected stats from the 1\.0\.0\.2 game files\./).waitFor();
 assert.deepEqual((await content.locator('li').allTextContents()).map(t=>t.trim()),e.notes.map(n=>n.join(': ')),id+' scoped notes');
 const tables=content.getByRole('table');assert.equal(await tables.count(),e.rates.length?1:0);
 if(e.rates.length){
  const t=content.getByRole('table',{name:'Snipe: Base Mana per second while channelling from the 1.0.0.2 game files',exact:true});
  assert.deepEqual(await t.getByRole('columnheader').allTextContents(),['Gem level','Mana per second']);
  assert.deepEqual(await t.locator('tbody tr').evaluateAll(nodes=>nodes.map(tr=>Array.from(tr.cells,cell=>Number(cell.textContent)))),e.rates);
  assert.equal(await content.getByText(e.scope,{exact:true}).count(),1);
 }
 const links=await content.getByRole('link').evaluateAll(nodes=>nodes.map(a=>a.href));
 for(const path of e.links)assert.ok(links.includes(pinned+path),id+' required exact versioned citation: '+path);
 const text=await content.innerText();
 assert.doesNotMatch(text,/\b(?:30|33|49)%|\b(?:cooldown|availability|DPS)\b/i);
 if(e.rates.length){assert.doesNotMatch(text.replace('100% of its Physical Damage to Cold',''),/\b\d+%|\bSpirit\b|Attack Damage/i);}
 else {assert.doesNotMatch(text,/\bMana\b|\b(?:0|free) Spirit\b|Ignite duration/i);}
}
module.exports={assertSnipeHerald};
