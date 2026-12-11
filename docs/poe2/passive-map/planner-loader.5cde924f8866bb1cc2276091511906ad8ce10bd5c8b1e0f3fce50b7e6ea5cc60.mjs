const meta = Object.freeze({
  schemaVersion: 1,
  commit: '73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18',
  digest: '367fdb33de88dbc23712f27d787c1f716a5d7813d4e86d26bcfc126e880587d5'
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
