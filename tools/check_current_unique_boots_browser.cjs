'use strict';
const A=require('node:assert/strict');
const engine=process.env.GUIDE_BROWSER||'chromium', pw=require(process.env.PLAYWRIGHT_MODULE||'playwright'), site=process.argv[2];
const data={
 "census": [
  {
   "id": "unique:ab-aeterno:regular",
   "name": "Ab Aeterno",
   "regular_db": {
    "base": "Grand Cuisses",
    "url": "/us/Ab_Aeterno",
    "explicit": [
     "30% increased Movement Speed",
     "(200—250)% increased Armour, Evasion and Energy Shield",
     "Dodge Roll avoids all Hits",
     "Gain Overencumbrance for 4 seconds when you Dodge Roll",
     "Your speed is unaffected by Slows while Sprinting"
    ],
    "implicit": []
   },
   "disposition": "no_missing_variable_roll"
  },
  {
   "id": "unique:atziri-s-step:regular",
   "name": "Atziri's Step",
   "regular_db": {
    "base": "Cinched Boots",
    "url": "/us/Atziris_Step",
    "explicit": [
     "30% increased Movement Speed",
     "(80—120)% increased Evasion Rating",
     "Gain Deflection Rating equal to (40—60)% of Evasion Rating",
     "+(70—100) to maximum Life",
     "(-12—-6)% to amount of Damage Prevented by Deflection",
     "Cannot be Light Stunned by Deflected Hits"
    ],
    "implicit": []
   },
   "disposition": "range_addition",
   "repoe_id": 397,
   "kind": "reviewed",
   "range_evidence": [
    {
     "field": "Damage prevented by Deflection",
     "value": "−12% to −6%",
     "source_text": "(-12—-6)% to amount of Damage Prevented by Deflection"
    }
   ],
   "ranges": [
    "Damage prevented by Deflection: −12% to −6%"
   ],
   "poe2db": "https://poe2db.tw/us/Atziris_Step",
   "vaal": "https://vaal.tools/uniques/atziri_s_step/",
   "note": "Negative current regular Deflection prevented-damage roll only, not the Cultivated alternate."
  },
  {
   "id": "unique:beetlebite:regular",
   "name": "Beetlebite",
   "regular_db": {
    "base": "Threaded Shoes",
    "url": "/us/Beetlebite",
    "explicit": [
     "(15—20)% increased Movement Speed",
     "(60—120)% increased Evasion and Energy Shield",
     "Adds (5—7) to (10—14) Physical Damage to Attacks",
     "Aggravate Bleeding on Enemies when they Enter your Presence",
     "50% chance to Knock Back Bleeding Enemies with Hits"
    ],
    "implicit": [
     "Grants Skill: Level 5 Beetle Swarm"
    ]
   },
   "disposition": "range_addition",
   "repoe_id": 249,
   "kind": "direct",
   "range_evidence": [
    {
     "field": "Evasion and Energy Shield",
     "value": "60–120% increased",
     "source_text": "(60—120)% increased Evasion and Energy Shield"
    }
   ],
   "ranges": [
    "Evasion and Energy Shield: 60–120% increased"
   ],
   "poe2db": "https://poe2db.tw/us/Beetlebite",
   "vaal": "https://vaal.tools/uniques/beetlebite/",
   "note": "Regular Threaded Shoes and 60–120% local roll only, not the Runemastered implicit or 15–25% Vaal enchant; ignore conflicting Vaal drop text and retain GGG source."
  },
  {
   "id": "unique:birth-of-fury:regular",
   "name": "Birth of Fury",
   "regular_db": {
    "base": "Stone Greaves",
    "url": "/us/Birth_of_Fury",
    "explicit": [
     "20% increased Movement Speed",
     "+(40—60) to Armour",
     "+(40—60) to maximum Life",
     "+(20—30)% to Fire Resistance",
     "+25% of Armour also applies to Fire Damage",
     "Flammability cannot be inflicted on you"
    ],
    "implicit": [
     "Grants Skill: Level 9 Flamewalker"
    ]
   },
   "disposition": "range_addition",
   "repoe_id": 103,
   "kind": "direct",
   "range_evidence": [
    {
     "field": "Maximum Life",
     "value": "+40–60",
     "source_text": "+(40—60) to maximum Life"
    },
    {
     "field": "Fire Resistance",
     "value": "+20–30%",
     "source_text": "+(20—30)% to Fire Resistance"
    }
   ],
   "ranges": [
    "Maximum Life: +40–60",
    "Fire Resistance: +20–30%"
   ],
   "poe2db": "https://poe2db.tw/us/Birth_of_Fury",
   "vaal": "https://vaal.tools/uniques/birth_of_fury/",
   "note": "Keep official +40–60 Armour and old-copy restriction; the independent +40–60 Life is a different stat."
  },
  {
   "id": "unique:bones-of-ullr:regular",
   "name": "Bones of Ullr",
   "regular_db": {
    "base": "Lattice Sandals",
    "url": "/us/Bones_of_Ullr",
    "explicit": [
     "(5—15)% increased Movement Speed",
     "(40—60)% increased Energy Shield",
     "+(20—40) to maximum Life",
     "+(20—40) to maximum Mana",
     "(20—30)% increased Reservation Efficiency of Skills which create Undead Minions"
    ],
    "implicit": []
   },
   "disposition": "range_addition",
   "repoe_id": 110,
   "kind": "reviewed",
   "range_evidence": [
    {
     "field": "Maximum Mana",
     "value": "+20–40",
     "source_text": "+(20—40) to maximum Mana"
    }
   ],
   "ranges": [
    "Maximum Mana: +20–40"
   ],
   "poe2db": "https://poe2db.tw/us/Bones_of_Ullr",
   "vaal": "https://vaal.tools/uniques/bones_of_ullr/"
  },
  {
   "id": "unique:briarpatch:regular",
   "name": "Briarpatch",
   "regular_db": {
    "base": "Laced Boots",
    "url": "/us/Briarpatch",
    "explicit": [
     "(10—20)% increased Movement Speed",
     "+(40—60) to maximum Life",
     "+(60—80) to Stun Threshold",
     "+25% to Thorns Critical Hit Chance",
     "(10—15) to (20—25) Physical Thorns damage"
    ],
    "implicit": []
   },
   "disposition": "no_missing_variable_roll"
  },
  {
   "id": "unique:bushwhack:regular",
   "name": "Bushwhack",
   "regular_db": {
    "base": "Lizardscale Boots",
    "url": "/us/Bushwhack",
    "explicit": [
     "(15—25)% increased Movement Speed",
     "(50—80)% increased Evasion Rating",
     "+(10—20) to Dexterity",
     "Physical Damage is Pinning"
    ],
    "implicit": []
   },
   "disposition": "no_missing_variable_roll"
  },
  {
   "id": "unique:corpsewade:regular",
   "name": "Corpsewade",
   "regular_db": {
    "base": "Iron Greaves",
    "url": "/us/Corpsewade",
    "explicit": [
     "10% increased Movement Speed",
     "(30—50)% increased Armour",
     "+(5—10) to Strength",
     "Grants Skill: Decompose",
     "Trigger Decompose every 1.2 metres travelled"
    ],
    "implicit": [
     "Grants Skill: Level 13 Decompose",
     "Grants Skill: Level 13 Decompose"
    ]
   },
   "disposition": "no_missing_variable_roll"
  },
  {
   "id": "unique:darkray-vectors:regular",
   "name": "Darkray Vectors",
   "regular_db": {
    "base": "Braced Sabatons",
    "url": "/us/Darkray_Vectors",
    "explicit": [
     "(50—100)% increased Armour and Evasion",
     "+(20—30)% to Lightning Resistance",
     "25% reduced Light Radius",
     "5% increased Movement Speed per Frenzy Charge",
     "+1 to Maximum Frenzy Charges"
    ],
    "implicit": []
   },
   "disposition": "no_missing_variable_roll"
  },
  {
   "id": "unique:decree-of-flight:regular",
   "name": "Decree of Flight",
   "regular_db": {
    "base": "Ancient Leggings",
    "url": "/us/Decree_of_Flight",
    "explicit": [
     "30% increased Movement Speed",
     "(150—200)% increased Armour and Energy Shield",
     "(20—30)% faster Dodge Roll",
     "Gain Guard equal to (10—20)% of missing Energy Shield for 4 seconds when you Dodge Roll",
     "Maximum amount of Guard is based on maximum Energy Shield instead",
     "Divine Flight",
     "base is floating [1]"
    ],
    "implicit": []
   },
   "disposition": "no_missing_variable_roll"
  },
  {
   "id": "unique:duskblight:regular",
   "name": "Duskblight",
   "regular_db": {
    "base": "Bold Sabatons",
    "url": "/us/Duskblight",
    "explicit": [
     "(20—25)% increased Movement Speed",
     "(120—150)% increased Armour and Evasion",
     "(20—30)% increased Light Radius",
     "+(40—50)% of Armour also applies to Chaos Damage",
     "(40—50)% of Evasion Rating also grants Chaos Damage reduction",
     "Grants Skill: Impurity"
    ],
    "implicit": [
     "Grants Skill: Level 14 Impurity"
    ]
   },
   "disposition": "no_missing_variable_roll"
  },
  {
   "id": "unique:gamblesprint:regular",
   "name": "Gamblesprint",
   "regular_db": {
    "base": "Embossed Boots",
    "url": "/us/Gamblesprint",
    "explicit": [
     "(100—140)% increased Evasion Rating",
     "(10—15)% increased Rarity of Items found",
     "+(10—15) to Dexterity",
     "+(15—25)% to Lightning Resistance",
     "Gain 0% to 40% increased Movement Speed at random when Hit, until Hit again"
    ],
    "implicit": []
   },
   "disposition": "no_missing_variable_roll",
   "note": "0–40% is a random runtime effect, not a variable item modifier roll."
  },
  {
   "id": "unique:ghostmarch:regular",
   "name": "Ghostmarch",
   "regular_db": {
    "base": "Threaded Shoes",
    "url": "/us/Ghostmarch",
    "explicit": [
     "15% increased Movement Speed",
     "(100—150)% increased Evasion and Energy Shield",
     "+(30—50) to maximum Mana",
     "+(17—23)% to Chaos Resistance",
     "Dodge Roll passes through Enemies"
    ],
    "implicit": []
   },
   "disposition": "no_missing_variable_roll"
  },
  {
   "id": "unique:kaom-s-roots:regular",
   "name": "Kaom's Roots",
   "regular_db": {
    "base": "Monument Greaves",
    "url": "/us/Kaoms_Roots",
    "explicit": [
     "+(200—350) to maximum Life",
     "Cannot be Knocked Back",
     "Cannot be Light Stunned",
     "Your speed is unaffected by Slows",
     "Gain 1 Crushing Pressure every 0.25 seconds while stationary, up to a maximum of 15",
     "Consume 1 Crushing Pressure to Trigger Mountain's Wake every 0.2 seconds while moving"
    ],
    "implicit": [
     "Grants Skill: Level 13 Mountain's Wake"
    ]
   },
   "disposition": "no_missing_variable_roll"
  },
  {
   "id": "unique:legionstride:regular",
   "name": "Legionstride",
   "regular_db": {
    "base": "Rough Greaves",
    "url": "/us/Legionstride",
    "explicit": [
     "+(50—70) to Armour",
     "+(50—70) to Stun Threshold",
     "+10% to Block chance",
     "-10 Physical damage taken from Projectile Attacks",
     "100% increased Block chance while Sprinting",
     "20% increased Movement Speed while Sprinting"
    ],
    "implicit": []
   },
   "disposition": "no_missing_variable_roll"
  },
  {
   "id": "unique:luminous-pace:regular",
   "name": "Luminous Pace",
   "regular_db": {
    "base": "Straw Sandals",
    "url": "/us/Luminous_Pace",
    "explicit": [
     "10% increased Movement Speed",
     "+(20—30) to maximum Energy Shield",
     "+(5—10) to Intelligence",
     "(20—30)% reduced Energy Shield Recharge Rate",
     "100% faster start of Energy Shield Recharge"
    ],
    "implicit": []
   },
   "disposition": "no_missing_variable_roll"
  },
  {
   "id": "unique:nightwalker:regular",
   "name": "Nightwalker",
   "regular_db": {
    "base": "Frayed Shoes",
    "url": "/us/Nightwalker",
    "explicit": [
     "10% increased Movement Speed",
     "+(20—30) to Evasion Rating",
     "+(15—25) to maximum Energy Shield",
     "(20—30)% increased Damage with Ambushing Skills",
     "10% increased Movement Speed while in Stealth",
     "unique shadowstep [1]"
    ],
    "implicit": [
     "Grants Skill: Level 2 Shadowstep"
    ]
   },
   "disposition": "no_missing_variable_roll"
  },
  {
   "id": "unique:obern-s-bastion:regular",
   "name": "Obern's Bastion",
   "regular_db": {
    "base": "Stacked Sabatons",
    "url": "/us/Oberns_Bastion",
    "explicit": [
     "(150—200)% increased Armour and Evasion",
     "(20—25) Life Regeneration per second",
     "200% increased Stun Recovery",
     "(30—50)% reduced Chill Duration on you",
     "(30—50)% reduced Freeze Duration on you",
     "(30—50)% reduced Shock duration on you"
    ],
    "implicit": [
     "Grants Skill: Level 9 Bastion of Light"
    ]
   },
   "disposition": "no_missing_variable_roll"
  },
  {
   "id": "unique:powertread:regular",
   "name": "Powertread",
   "regular_db": {
    "base": "Hunting Shoes",
    "url": "/us/Powertread",
    "explicit": [
     "(15—20)% increased Movement Speed",
     "(60—80)% increased Evasion and Energy Shield",
     "+(10—20) to Intelligence",
     "+1 to Maximum Power Charges",
     "20% chance when you spawn a Remnant for it tobe a Power Charge Remnant instead"
    ],
    "implicit": [
     "Grants Skill: Level 9 Power Leylines"
    ]
   },
   "disposition": "no_missing_variable_roll"
  },
  {
   "id": "unique:seven-league-step:regular",
   "name": "Seven-League Step",
   "regular_db": {
    "base": "Featherweight Boots",
    "url": "/us/Seven-League_Step",
    "explicit": [
     "40% increased Movement Speed"
    ],
    "implicit": []
   },
   "disposition": "no_missing_variable_roll",
   "note": "Fixed 40% increased Movement Speed is already shown; no roll."
  },
  {
   "id": "unique:shankgonne:regular",
   "name": "Shankgonne",
   "regular_db": {
    "base": "Covered Sabatons",
    "url": "/us/Shankgonne",
    "explicit": [
     "(80—100)% increased Armour and Evasion",
     "(10—20)% increased Rarity of Items found",
     "+(15—25)% to Fire Resistance",
     "Gain Deflection Rating equal to 20% of Armour",
     "+(200—300) to Stun Threshold",
     "You cannot Sprint",
     "cannon ball footsteps [1]",
     "footstep effect variation [119]"
    ],
    "implicit": [
     "Grants Skill: Level 11 Black Powder Blitz"
    ]
   },
   "disposition": "no_missing_variable_roll"
  },
  {
   "id": "unique:the-infinite-pursuit:regular",
   "name": "The Infinite Pursuit",
   "regular_db": {
    "base": "Bronze Greaves",
    "url": "/us/The_Infinite_Pursuit",
    "explicit": [
     "15% increased Movement Speed",
     "(100—150)% increased Armour",
     "+(80—100) to maximum Life",
     "(10—20)% increased Hazard Critical Hit Chance",
     "50% increased Hazard Critical Damage Bonus"
    ],
    "implicit": [
     "Grants Skill: Level 5 Bonespear Field"
    ]
   },
   "disposition": "range_addition",
   "repoe_id": 101,
   "kind": "direct",
   "range_evidence": [
    {
     "field": "Armour",
     "value": "100–150% increased",
     "source_text": "(100—150)% increased Armour"
    },
    {
     "field": "Maximum Life",
     "value": "+80–100",
     "source_text": "+(80—100) to maximum Life"
    }
   ],
   "ranges": [
    "Armour: 100–150% increased",
    "Maximum Life: +80–100"
   ],
   "poe2db": "https://poe2db.tw/us/The_Infinite_Pursuit",
   "vaal": "https://vaal.tools/uniques/the_infinite_pursuit/",
   "note": "Only unconditioned armour and life rolls; keep current GGG Hazard Critical Hit Chance and the old ailment-linked values distinct."
  },
  {
   "id": "unique:the-knight-errant:regular",
   "name": "The Knight-errant",
   "regular_db": {
    "base": "Mail Sabatons",
    "url": "/us/The_Knight-errant",
    "explicit": [
     "10% increased Movement Speed",
     "(60—100)% increased Armour and Evasion",
     "Gain 1 Valour for every metre travelled",
     "Alternating every 5 seconds:100% increased Armour100% increased Evasion Rating",
     "+(30—50) to Stun and Ailment Threshold"
    ],
    "implicit": []
   },
   "disposition": "range_addition",
   "repoe_id": 113,
   "kind": "direct",
   "range_evidence": [
    {
     "field": "Armour and Evasion",
     "value": "60–100% increased",
     "source_text": "(60—100)% increased Armour and Evasion"
    }
   ],
   "ranges": [
    "Armour and Evasion: 60–100% increased"
   ],
   "poe2db": "https://poe2db.tw/us/The_Knight-errant",
   "vaal": "https://vaal.tools/uniques/the_knight_errant/",
   "note": "Do not duplicate or reinterpret the GGG threshold/rotating-defence wording. The new line is the independently shown regular flat local increase to both Armour and Evasion, separate from conditional rotating 100% values."
  },
  {
   "id": "unique:thunderstep:regular",
   "name": "Thunderstep",
   "regular_db": {
    "base": "Studded Boots",
    "url": "/us/Thunderstep",
    "explicit": [
     "(15—25)% increased Movement Speed",
     "(80—100)% increased Evasion Rating",
     "+(3—5)% to Maximum Lightning Resistance",
     "+(30—50)% to Lightning Resistance",
     "Skills which leap into the air Trigger Thunderous Impact when you land"
    ],
    "implicit": [
     "Grants Skill: Level 8 Thunderous Impact"
    ]
   },
   "disposition": "hold_source_conflict",
   "note": "Hold: PoE2DB currently lists +3–5% Maximum Lightning Resistance in place of +10–15 Dexterity; GGG #683 amendment and Vaal latest card agree on Dexterity, and the separate corrupted Max Lightning line is 1–3%. Preserve existing GGG copy; no hybrid."
  },
  {
   "id": "unique:torchoak-step:regular",
   "name": "Torchoak Step",
   "regular_db": {
    "base": "Reefsteel Greaves",
    "url": "/us/Torchoak_Step",
    "explicit": [
     "(15—20)% increased Movement Speed",
     "(60—80)% increased Armour",
     "+(15—25)% to Fire Resistance",
     "(20—30)% increased Totem Placement speed",
     "Totems gain Fire Thorns damage equal to (80—100)% of their maximum Life",
     "Your Totems Ignite Enemies within a radius of 2 metres as though dealing Base Fire Damage equal to (160—200)% of their maximum Life"
    ],
    "implicit": []
   },
   "disposition": "no_missing_variable_roll"
  },
  {
   "id": "unique:trampletoe:regular",
   "name": "Trampletoe",
   "regular_db": {
    "base": "Trimmed Greaves",
    "url": "/us/Trampletoe",
    "explicit": [
     "20% increased Movement Speed",
     "(50—100)% increased Armour",
     "50% increased Attribute Requirements",
     "Deal 30% of Overkill damage to enemies within 2 metres of the enemy killed"
    ],
    "implicit": []
   },
   "disposition": "no_missing_variable_roll"
  },
  {
   "id": "unique:wake-of-destruction:regular",
   "name": "Wake of Destruction",
   "regular_db": {
    "base": "Secured Leggings",
    "url": "/us/Wake_of_Destruction",
    "explicit": [
     "10% increased Movement Speed",
     "(30—60)% increased Armour and Energy Shield",
     "Adds 1 to (30—50) Lightning damage to Attacks",
     "Drop Shocked Ground while moving, lasting 8 seconds"
    ],
    "implicit": []
   },
   "disposition": "no_missing_variable_roll"
  },
  {
   "id": "unique:wanderlust:regular",
   "name": "Wanderlust",
   "regular_db": {
    "base": "Wrapped Sandals",
    "url": "/us/Wanderlust",
    "explicit": [
     "20% increased Movement Speed",
     "+(10—20) to maximum Energy Shield",
     "+5 to Dexterity",
     "Your speed is unaffected by Slows"
    ],
    "implicit": []
   },
   "disposition": "no_missing_variable_roll"
  },
  {
   "id": "unique:windscream:regular",
   "name": "Windscream",
   "regular_db": {
    "base": "Feathered Sandals",
    "url": "/us/Windscream",
    "explicit": [
     "(15—20)% increased Movement Speed",
     "(50—100)% increased Energy Shield",
     "+(10—20) to Intelligence",
     "Curse Skills have (10—20)% increased Cast Speed",
     "Curses have no Activation Delay",
     "Whispers of Doom"
    ],
    "implicit": []
   },
   "disposition": "range_addition",
   "repoe_id": 112,
   "kind": "direct",
   "range_evidence": [
    {
     "field": "Energy Shield",
     "value": "50–100% increased",
     "source_text": "(50—100)% increased Energy Shield"
    },
    {
     "field": "Intelligence",
     "value": "+10–20",
     "source_text": "+(10—20) to Intelligence"
    },
    {
     "field": "Cast Speed for Curse Skills",
     "value": "10–20% increased",
     "source_text": "Curse Skills have (10—20)% increased Cast Speed"
    }
   ],
   "ranges": [
    "Energy Shield: 50–100% increased",
    "Intelligence: +10–20",
    "Cast Speed for Curse Skills: 10–20% increased"
   ],
   "poe2db": "https://poe2db.tw/us/Windscream",
   "vaal": "https://vaal.tools/uniques/windscream/"
  },
  {
   "id": "unique:wondertrap:regular",
   "name": "Wondertrap",
   "regular_db": {
    "base": "Silk Slippers",
    "url": "/us/Wondertrap",
    "explicit": [
     "(10—20)% increased Movement Speed",
     "+(30—50) to maximum Energy Shield",
     "+(10—20) to Strength",
     "+(10—20) to Dexterity",
     "+(10—20) to Intelligence",
     "50% increased Rarity of Items found when on Low Life"
    ],
    "implicit": []
   },
   "disposition": "no_missing_variable_roll"
  }
 ]
}, before=process.env.BASELINE==='1';
(async()=>{const browser=await pw[engine].launch({executablePath:process.env.GUIDE_BROWSER_EXECUTABLE||(engine==='chromium'?process.env.CHROMIUM_EXECUTABLE:undefined)});
try{
 for(const width of [390,1920]){
  const p=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});p.setDefaultTimeout(14000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());
  for(const item of data.census){
   await p.goto(site+'#item='+encodeURIComponent(item.id));
   const pane=p.getByRole('region',{name:item.name+' item details',exact:true});
   const body=pane.locator('[aria-live="polite"]');await body.waitFor();
   const selector='[id="item-panel-'+item.id+'"] [aria-live="polite"]';
   await p.waitForFunction(s=>{const t=document.querySelector(s)?.innerText?.trim();return t&&!t.includes('Loading item details');},selector);
   const group=body.locator('[data-unique-roll-source]');
   if(item.id==='unique:bones-of-ullr:regular'&&!before){
    const native=body.locator('[data-current-armour-v2]');
    await native.getByRole('heading',{name:'Current stats',exact:true}).waitFor();
    A.equal(await native.count(),1,item.id);
    A.deepEqual(item.ranges,['Maximum Mana: +20–40'],item.id+' original selected proof');
    A.equal(await group.count(),0,item.id+' no redundant selected-roll copy');
    A.equal(await native.getByText('Lattice Sandals · Requires: Level 16, 23 Int',{exact:true}).count(),1,item.id);
    A.equal(await native.getByText('Base defence before modifiers: 27 Energy Shield',{exact:true}).count(),1,item.id);
    const explicit=native.getByRole('heading',{name:'Other modifiers',exact:true}).locator('+ ul');
    A.deepEqual(await explicit.locator('li').allTextContents(),[
     '(5–15)% increased Movement Speed','(40–60)% increased Energy Shield',
     '+(20–40) to maximum Life','+(20–40) to maximum Mana',
     '(20–30)% increased Reservation Efficiency of Skills which create Undead Minions'
    ],item.id+' exact current explicit modifiers');
    A.equal(await native.locator('li').getByText('+(20–40) to maximum Mana',{exact:true}).count(),1,item.id);
    A.equal(await native.getByRole('link',{name:'Item tooltip (1.0.0b) ↗',exact:true}).getAttribute('href'),item.vaal,item.id);
    A.equal(await body.getByRole('link',{name:'Historical item record ↗',exact:true}).getAttribute('href'),'https://exiledb.com/uniques/bones-of-ullr',item.id);
    A.equal(await body.getByRole('link',{name:'Second 0.5.5 item record ↗',exact:true}).getAttribute('href'),'https://pathofmuffins.com/uniques/bones-of-ullr',item.id);
   }
   if(item.ranges&&!before&&item.id!=='unique:bones-of-ullr:regular')await group.getByText(item.ranges[0],{exact:true}).waitFor();
   const shown=await group.locator('li').allTextContents();
   if(item.ranges&&(before||item.id!=='unique:bones-of-ullr:regular')){
    if(before)A.ok(item.ranges.every(line=>!shown.includes(line)),item.name);
    else{
     A.equal(await group.count(),1,item.name);
     A.equal(await group.getByRole('link').getAttribute('href'),item.poe2db,item.name);
     A.deepEqual(shown.slice(-item.ranges.length),item.ranges,item.name);
     if(item.kind==='direct')A.deepEqual(shown,item.ranges,item.name);
    }
   }
   const details=await body.innerText();
   if(item.name==='Thunderstep'){A.equal(shown.length,0);A.match(details,/\+10–15 Dexterity/);A.doesNotMatch(details,/\+3–5% to Maximum Lightning Resistance/);}
   if(item.name==='Seven-League Step'){A.equal(shown.length,0);A.match(details,/40% increased Movement Speed/);}
   if(item.name==='Beetlebite'){A.match(details,/low endpoint 5–7 · high endpoint 10–14/);A.doesNotMatch(shown.join(' '),/Runemastered|5–7|15–25/);}
   if(item.name==='The Infinite Pursuit'){A.match(details,/10–20% increased Hazard Critical Hit Chance/);A.doesNotMatch(shown.join(' '),/Hazard|ailment/i);}
   if(item.name==='The Knight-errant'){A.match(details,/30–50 to Stun and Ailment Threshold/);A.doesNotMatch(shown.join(' '),/Stun|100% increased Armour/);}
   if(item.name==='Windscream'){A.match(details,/15–20% Movement Speed/);A.doesNotMatch(shown.join(' '),/Movement|Runemastered/);}
   A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),item.name);
   console.log(JSON.stringify({engine,width,id:item.id,shown}));
  }
  A.deepEqual(errors,[]);await p.close();
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
