// Presentation only: caller owns allocations, caps, validation and map selection.
// Keep this allowlist deliberately narrow. No conversion, deduplication by
// wording, fuzzy matching, or math across more/less, conditions or overrides.
const flat = new Set(['Strength', 'Dexterity', 'Intelligence', 'maximum Life', 'maximum Mana']);
const increased = new Set(['Attack Damage', 'Projectile Damage', 'Spell Damage', 'Fire Damage', 'Cold Damage',
  'Lightning Damage', 'Physical Damage', 'Chaos Damage', 'Armour', 'Evasion Rating',
  'maximum Energy Shield', 'Attack Speed', 'Cast Speed', 'Movement Speed',
  'Skill Speed', 'Critical Hit Chance']);

export function groupPlannerStats(nodes = []) {
  const sums = new Map();
  for (const node of nodes) {
    if (node.kind === 'override' || node.kind === 'choice' || node.choices?.length) continue;
    for (const line of node.stats ?? []) {
      if (typeof line !== 'string') continue;
      const plain = line.replace(/\[Projectile\]/g, "Projectile");
      const f = /^\+([1-9]\d*) to (.+)$/.exec(plain);
      const p = /^([1-9]\d*)% increased (.+)$/.exec(plain);
      const match = f && flat.has(f[2]) ? f : p && increased.has(p[2]) ? p : null;
      if (!match || match[0] !== plain) continue;
      const type = match === f ? 'flat' : 'increased';
      const key = type + ':' + match[2];
      const old = sums.get(key) ?? {type, stat: match[2], amount: 0, lines: 0};
      const amount = old.amount + Number(match[1]);
      if (!Number.isSafeInteger(amount)) continue;
      sums.set(key, {...old, amount, lines: old.lines + 1});
    }
  }
  return [...sums.values()];
}

const money = x => Number.isSafeInteger(x) && x >= 0;
const usage = ({used, cap, provenance} = {}, {countOnly = false} = {}) => money(cap)
  ? (money(used) ? `${used} / ${cap}${provenance ? " · " + provenance : ""}` : `Limit: ${cap} · points spent unknown`)
  : (money(used) ? `${used} used${countOnly ? '' : ' · point limit not confirmed'}` : countOnly ? 'Not tracked' : 'Points spent and limit not confirmed');

export function renderPlannerSummary(container, state = {}, {onHighlight} = {}) {
  const document = container.ownerDocument;
  const focused = container.contains(document.activeElement)
    ? document.activeElement.dataset.plannerFocus : undefined;
  const made = [];
  const el = (tag, value, cls) => {
    const e = document.createElement(tag);
    if (value != null) e.textContent = value;
    if (cls) e.className = cls;
    return e;
  };
  const remember = (e, id) => {e.dataset.plannerFocus = id; made.push(e); return e;};
  const summary = new Map([...container.querySelectorAll('details[data-key]')].map(e => [e.dataset.key, e.open]));
  const disclosure = (key, label, open = false) => {
    const d = el('details');
    d.dataset.key = key;
    d.open = summary.get(key) ?? open;
    d.append(remember(el('summary', label), key));
    return d;
  };
  const nodes = state.nodes ?? [];
  const pickName = node => (node.name || 'Unnamed node');
  const nameCounts = new Map();
  for (const node of nodes) {
    const key = pickName(node).trim().toLowerCase();
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }
  container.classList.add('planner-summary');
  if (!container.hasAttribute('aria-label') && !container.hasAttribute('aria-labelledby')) {
    container.setAttribute('aria-label', 'Summary of stats');
  }
  const heading = el('h2', 'Summary of stats');
  const facts = el('dl', null, 'planner-facts');
  // This link comes only from the exact, builder-pinned earlier planning rule.
  const budgetSource = state.ascendancyName && state.ascendancy?.provenance === '1.0 planning budget' &&
    state.ascendancy.cap === 8 ? state.ascendancy.budgetSource : null;
  const budgetNote = typeof budgetSource === 'string' && /^https:\/\/github\.com\/PathOfBuildingCommunity\/PathOfBuilding-PoE2\/blob\/[a-f0-9]{40}\/src\/Modules\/Build\.lua#L[0-9]+-L[0-9]+$/.test(budgetSource)
    ? el('p', 'The 1.0.1 game cap isn’t confirmed. ', 'planner-budget-note') : null;
  if (budgetNote) {
    budgetNote.id = 'planner-ascendancy-budget-note';
    const source = remember(el('a', '1.0 budget source ↗'), 'point-budget-source');
    source.href = budgetSource;
    source.target = '_blank';
    source.rel = 'noopener noreferrer';
    budgetNote.append(source);
  }
  for (const [key, val, points] of [['Class', state.className || 'Not selected'],
      ['Ascendancy', state.ascendancyName || 'Not selected'],
      ['Base points', usage(state.base, {countOnly:true}), state.base], ['Ascendancy points', state.ascendancyName ? usage(state.ascendancy) : 'Select an Ascendancy', state.ascendancy]]) {
    const item = el('div'), value = el('dd', val);
    if (key === 'Ascendancy points' && budgetNote) value.setAttribute('aria-describedby', budgetNote.id);
    item.append(el('dt', key), value);
    if (Number.isSafeInteger(points?.cap) && Number.isSafeInteger(points?.used) && points.cap >= points.used) {
      item.append(el('dd', `${points.cap - points.used} left`, 'planner-remaining'));
    }
    facts.append(item);
  }
  const picked = disclosure('picked', `Chosen nodes (${nodes.length})`);
  const list = el('ul', null, 'planner-picks');
  if (nodes.length) picked.append(list);
  for (const node of nodes) {
    const id = String(node.id);
    const item = el('li', null, 'planner-pick');
    const title = el('div', null, 'planner-pick-heading');
    const name = pickName(node);
    const label = nameCounts.get(name.trim().toLowerCase()) > 1 ? name + ' (node ' + id + ')' : name;
    title.append(el('span', label));
    if (onHighlight) {
      const btn = remember(el('button', 'Highlight'), 'node:' + id);
      btn.type = 'button';
      btn.setAttribute('aria-label', 'Highlight ' + label + ' on map');
      btn.addEventListener('click', event => onHighlight(node.id,event.isTrusted&&event.detail===0));
      title.append(btn);
    }
    item.append(title);
    const stats = Array.isArray(node.stats) ? node.stats.filter(x => typeof x === 'string') : [];
    const choices = Array.isArray(node.choices) ? node.choices : [];
    if (stats.length || choices.length) {
      const effects = el('ul', null, 'planner-effects');
      for (const stat of stats) effects.append(el('li', stat));
      if (choices.length) {
        const options = el('ul');
        for (const choice of choices) {
          const text = typeof choice === 'string' ? choice : choice?.text;
          if (text) options.append(el('li', text));
        }
        if (options.childElementCount) {
          const row = el('li', 'Options (not added to totals)');
          row.append(options);
          effects.append(row);
        }
      }
      item.append(effects);
    } else item.append(el('p', node.pending?'Effect not listed. One point spent; not added to totals.':'No stats are listed for this passive.'));
    list.append(item);
  }
  const grouped = disclosure('totals', 'Combined passive stats', true);
  const totals = groupPlannerStats(nodes);
  if (nodes.length) grouped.append(el('p', totals.length
    ? 'Adds some always-on bonuses from your chosen passives. This isn’t your full character total.'
    : 'No always-on bonuses to add up from your picks yet.'));
  if (totals.length) {
    const rows = el('ul', null, 'planner-aggregate');
    for (const row of totals) {
      rows.append(el('li', row.type === 'flat' ? `+${row.amount} to ${row.stat}`
        : `${row.amount}% increased ${row.stat}`));
    }
    grouped.append(rows);
  }
  const pointScope = el('p', 'These are the points you’ve spent here. Quest rewards and weapon set points aren’t counted.');
  const empty = nodes.length === 0;
  // Retain both disclosure states in the DOM when empty, but not their tab stops.
  for (const details of [grouped, picked]) {
    details.hidden = empty;
    details.inert = empty;
  }
  const idle = empty ? el('p', 'No passives chosen yet. Allocate a passive to see its effects here.', 'planner-empty') : null;
  container.replaceChildren(heading, facts, ...(budgetNote ? [budgetNote] : []), pointScope, ...(idle ? [idle] : []), grouped, picked);
  if (focused) {
    const visible = e => !e.closest('[hidden],[inert]');
    const target = made.find(e => e.dataset.plannerFocus === focused && visible(e)) ??
      made.find(e => e.dataset.plannerFocus === 'picked' && visible(e));
    if (target) target.focus({preventScroll: true});
    else if (empty) {
      heading.tabIndex = -1;
      heading.focus({preventScroll: true});
    }
  }
}
