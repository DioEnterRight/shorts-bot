// The render lane (prompt 1e3): a Segment Zero shard gives its slot back as soon as somebody with priority needs it.
//   1. the kit farm (Render chunks: the daily posts' pictures) is running anywhere on the account's repos: every shard stops,
//      so the two render queues never add up to more than RENDER_CAP slots;
//   2. any other job (Post, Make, a ticker ...) has been queued for over 30 s: shards stop one by one, rank 0 first, 20 s
//      apart, until nothing waits.
// The shard keeps the frames it finished; they are uploaded and a re-run draws only the rest. Polling uses ETags (an
// unchanged answer is free), and an API error never stops a render.
//   node sz/ours/ci/lane.mjs --rank N     one check; exit 0 = lane free, 10 = give way (the workflow's entry check)
import { fileURLToPath } from 'node:url';

export const REPOS = ['shorts-bot', 'FlatFrameDocs', 'roblox-stories-bot', 'Couple-reels'];
const RENDER = /^(SZ render|SZ runner bench)/, FARM = /^Render chunks/;

// runs: [{name, status, created_at}] of all repos, not completed -> why this shard must stop, or null
export function verdict(runs, now, rank = 0) {
  if (runs.some(r => FARM.test(r.name))) return 'kit farm is rendering';
  const age = r => (now - Date.parse(r.created_at)) / 1000;
  // older than an hour = a run GitHub lost (one has been "queued" since 7 Dec), not somebody waiting
  const w = runs.find(r => r.status === 'queued' && !RENDER.test(r.name) && age(r) > 30 + 20 * rank && age(r) < 3600);
  return w ? `${w.name} has waited ${Math.round(age(w))} s for a slot` : null;
}

const cache = new Map();
async function list(repo, status) {
  const url = `https://api.github.com/repos/${process.env.GITHUB_REPOSITORY_OWNER}/${repo}/actions/runs?status=${status}&per_page=30`, c = cache.get(url);
  const r = await fetch(url, { headers: { accept: 'application/vnd.github+json', ...(process.env.GH_TOKEN ? { authorization: `Bearer ${process.env.GH_TOKEN}` } : {}), ...(c ? { 'if-none-match': c.etag } : {}) }, signal: AbortSignal.timeout(15000) });
  if (r.status === 304) return c.runs;
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const runs = (await r.json()).workflow_runs.map(({ name, status, created_at }) => ({ name, status, created_at }));
  cache.set(url, { etag: r.headers.get('etag'), runs });
  return runs;
}
export async function check(rank = 0) {
  if (!process.env.GITHUB_REPOSITORY_OWNER) return null;   // not on a runner
  const got = await Promise.allSettled([list('shorts-bot', 'in_progress'), ...REPOS.map(r => list(r, 'queued'))]);
  return verdict(got.flatMap(g => (g.status === 'fulfilled' ? g.value : [])), Date.now(), rank);
}
// calls onStop(reason) once when the lane closes; returns a function that ends the watch
export function watch(rank, onStop, every = 20000) {
  let off = false;
  (async () => { while (!off) { const why = await check(rank).catch(() => null); if (why && !off) { off = true; return onStop(why); } await new Promise(r => setTimeout(r, every).unref()); } })();
  return () => { off = true; };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--rank'), why = await check(i > 0 ? +process.argv[i + 1] || 0 : 0);
  console.log(why ? `lane closed: ${why}` : 'lane free'); process.exit(why ? 10 : 0);
}
