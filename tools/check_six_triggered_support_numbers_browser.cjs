const assert = require('node:assert/strict');
const engine = process.env.GUIDE_BROWSER || 'chromium';
const { [engine]: browser } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL('/', process.argv[2]).href;
const records = {
  "p100-sup-new": {
    "entity": "Darktongue's Reproach",
    "sourceLabel": "English Bone Spire description",
    "source": "https://patch-poe2.poecdn.com/1.0.0.2/Bundles2/Tiny.V5.bundle.bin",
    "notes": [
      [
        "Triggered Bone Spire base radius",
        "Bone Spire has a base radius of 1 metre when triggered by hitting a Pinned enemy. This is the spire’s radius, not the supported skill’s range."
      ]
    ]
  },
  "p100-sup-new-cloud-of-vipers": {
    "entity": "Cloud Of Vipers",
    "sourceLabel": "English Cloud of Vipers description",
    "source": "https://patch-poe2.poecdn.com/1.0.0.2/Bundles2/Folders/data/10/statdescriptions.bundle.bin",
    "notes": [
      [
        "Stored support cost multiplier",
        "120% is the multiplier stored for this support in the client. This is not a flat resource cost or the amount your build pays. No number for any triggered skill’s separate cost is asserted."
      ],
      [
        "Viper attachment interval",
        "In both triggered variants (Attack and Spell), Vipers attach every 0.33 seconds."
      ],
      [
        "Vipers per enemy",
        "Up to 2 Vipers can attach to each enemy. This is not a limit on all enemies or clouds."
      ],
      [
        "Slow per attached Viper",
        "Each attached Viper Slows its target by 15%."
      ],
      [
        "Maximum attachment time",
        "A Viper can remain attached for up to 1 second. This is not the gas cloud’s duration."
      ]
    ]
  },
  "p100-sup-2-caltrops": {
    "entity": "Caltrops",
    "sourceLabel": "English Caltrops description",
    "source": "https://patch-poe2.poecdn.com/1.0.0.2/Bundles2/Folders/data/71/statdescriptions.bundle.bin",
    "notes": [
      [
        "Stored support cost multiplier",
        "120% is the multiplier stored for this support in the client. This is not a flat resource cost or the amount your build pays. No number for any triggered skill’s separate cost is asserted."
      ],
      [
        "Caltrop base radius",
        "Each triggered Caltrop has a base radius of 0.5 metres. This is not the radius where Caltrops can land."
      ],
      [
        "Base landing radius",
        "Caltrops land within 3 metres of the projectile impact before area modifiers."
      ],
      [
        "Base number created",
        "The triggered effect creates 1 Caltrop before modifiers. This is not a maximum active count."
      ],
      [
        "Base Caltrop duration",
        "The Caltrop has a base duration of 8 seconds. This is not the projectile’s duration."
      ]
    ]
  },
  "p100-sup-9-decaying-hex": {
    "entity": "Decaying Hex",
    "sourceLabel": "English Profane Decay description",
    "source": "https://patch-poe2.poecdn.com/1.0.0.2/Bundles2/Folders/data/88/statdescriptions.bundle.bin",
    "notes": [
      [
        "Stored support cost multiplier",
        "130% is the multiplier stored for this support in the client. This is not a flat resource cost or the amount your build pays. No number for any triggered skill’s separate cost is asserted."
      ],
      [
        "Profane Decay base duration",
        "The non-damaging Profane Decay debuff triggered by a supported Curse has a base duration of 8 seconds. This is not the Curse’s own duration."
      ]
    ]
  },
  "p100-sup-9": {
    "entity": "Impending Doom",
    "sourceLabel": "English Doom Blast description",
    "source": "https://patch-poe2.poecdn.com/1.0.0.2/Bundles2/Folders/data/14/statdescriptions.bundle.bin",
    "notes": [
      [
        "Stored support cost multiplier",
        "130% is the multiplier stored for this support in the client. This is not a flat resource cost or the amount your build pays. No number for any triggered skill’s separate cost is asserted."
      ],
      [
        "Doom Blast base radius",
        "Doom Blast has a base radius of 2.5 metres. It triggers when a target Cursed by the supported Curse you cast dies, not on ordinary Curse expiry. This is not the Curse’s own area."
      ]
    ]
  },
  "p100-support-review-battershout": {
    "entity": "Battershout",
    "sourceLabel": "English Battershout explosion description",
    "source": "https://patch-poe2.poecdn.com/1.0.0.2/Bundles2/Folders/data/03/statdescriptions.bundle.bin",
    "notes": [
      [
        "Stored support cost multiplier",
        "130% is the multiplier stored for this support in the client. This is not a flat resource cost or the amount your build pays. No number for any triggered skill’s separate cost is asserted."
      ],
      [
        "Battershout explosion base radius",
        "The triggered explosion has a base radius of 2 metres. This is not the supported Warcry’s area."
      ],
      [
        "Broken Armour Physical damage",
        "The triggered explosion deals a Physical damage component equal to 40% of the triggering target’s Broken Armour. Overbroken Armour does not count."
      ],
      [
        "Damage against Unique enemies",
        "The triggered explosion deals 50% more damage against Unique enemies. This does not apply to the supported Warcry."
      ]
    ]
  }
};
const held = ['p100-rev1211-compound-fracture','p100-support-review-adhesive-grenades-i','p100-sup-7-mysticism-i'];
const negative = {
 'p100-sup-new': /15%|damage per second|damage multiplier/i,
 'p100-sup-new-cloud-of-vipers': /DPS|bite count|Cooldown/i,
 'p100-sup-2-caltrops': /deals .*% of your dexterity|maxim(?:um|ally) \d|234%|damage multiplier/i,
 'p100-sup-9-decaying-hex': /Chaos damage per second|Debuff inflicts .* Decay per second|damage multiplier/i,
 'p100-sup-9': /does .* chaos damage per second|7% critical|damage multiplier/i,
 'p100-support-review-battershout': /per 50 Strength|215–322|5% Crit/i
};
(async () => {
  const b = await browser.launch({ executablePath:process.env.GUIDE_BROWSER_EXECUTABLE || process.env.CHROMIUM_EXECUTABLE });
  try {
    for (const width of [390,1440]) {
      const p = await b.newPage({viewport:{width,height:850},reducedMotion:'reduce', isMobile: width <= 390, hasTouch:width <= 390});
      p.setDefaultTimeout(30000);
      const requests = [];
      p.on('request', r => { if (r.url().includes('/data/client-numerics/')) requests.push(r.url()); });
      await p.route('**/*', r => r.request().url().startsWith(base) && !['image','font','media'].includes(r.request().resourceType()) ? r.continue() : r.abort());
      const direct = async id => {
        await p.goto(base+'#'+id,{waitUntil:'domcontentloaded'});
        const row = p.locator('.page-view.active .entry-row.open[data-eid="'+id+'"]');
        await row.waitFor();
        return row;
      };
      for (const [id,e] of Object.entries(records)) {
        requests.length = 0;
        const row = await direct(id);
        const d = row.locator('details[data-client-build="1.0.0.2"]');
        assert.equal(await d.count(),1,id);
        assert.equal(await d.getAttribute('open'),null,id);
        assert.equal(requests.length,0,id+' loaded numeric prematurely');
        if (width <= 390 && engine === 'chromium') await d.locator('summary').tap();
        else await d.locator('summary').press('Enter');
        await d.getByText(/Selected stats from the 1\.0\.0\.2 game files\./).waitFor();
        const txt = (await d.innerText()).replace(/\s+/g,' ');
        for (const [label,body] of e.notes) {
          assert.ok(txt.includes(label),id+' missing '+label);
          assert.ok(txt.includes(body),id+' missing '+body);
        }
        assert.equal(await d.getByRole('table').count(),0,id+' no unsupported runtime scaling table');
        assert.equal(await d.getByRole('link',{name:e.sourceLabel,exact:true}).getAttribute('href'),e.source,id);
        assert.doesNotMatch(txt,negative[id],id+' conflicting claim');
      }
      for (const id of held) {
        const row = await direct(id);
        assert.equal(await row.locator('details[data-client-build="1.0.0.2"]').count(),0,id+' no unbound numbers');
      }
      const blood = await direct('p100-sup-new-blood-reave');
      const cost = blood.locator('details[data-client-build="1.0.0.2"]');
      await cost.locator('summary').press('Enter');
      await cost.getByText(/120% is the multiplier stored/).waitFor();
      assert.doesNotMatch(await cost.innerText(),/base duration|chance to|damage per/i);
      await p.close();
      console.log('PASS',engine,width,'six exact triggered Support records; four separate numeric holds; no stale formulas');
    }
  } finally {await b.close();}
})().catch(e=>{console.error(e); process.exitCode=1;});
