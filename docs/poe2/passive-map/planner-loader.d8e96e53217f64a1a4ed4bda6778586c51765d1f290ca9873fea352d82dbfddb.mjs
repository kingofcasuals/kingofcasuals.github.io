const meta = Object.freeze({
  schemaVersion: 1,
  commit: '1a72b08b75823aae3110523a81f164a99511e7e7',
  digest: 'e002fcf0d038f349df7766c99dcfb82142abe0d90f67a0c80eb9b115540c598a'
});
let pending;
export async function parsePinnedGraph(bytes) {
  if (!globalThis.crypto?.subtle) throw new Error('Planner preview requires a secure browser context.');
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  const actual = [...new Uint8Array(hash)].map(x => x.toString(16).padStart(2, '0')).join('');
  if (actual !== meta.digest) throw new Error('Planner preview data changed; reload before trying again.');
  const data = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(bytes));
  if (data.schemaVersion !== meta.schemaVersion || data.source?.commit !== meta.commit) {
    throw new Error('Unsupported planner preview version.');
  }
  return data;
}
export function loadPlannerGraph() {
  if (!pending) {
    const url = new URL(`./planner-graph.${meta.digest}.json`, import.meta.url);
    pending = fetch(url, {credentials:'same-origin'})
      .then(response => {
        if (!response.ok) throw new Error(`Could not load planner preview (${response.status}).`);
        return response.arrayBuffer();
      })
      .then(parsePinnedGraph)
      .catch(err => { pending = undefined; throw err; });
  }
  return pending;
}
export const plannerGraphMeta = meta;
