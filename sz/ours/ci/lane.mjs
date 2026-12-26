// The render lane (prompt 1e3): Segment Zero shards and the kit farm share RENDER_CAP slots, and a shard gives its slot back as
// soon as somebody with priority needs it.
//   1. the kit farm (Render chunks: the daily posts' pictures) goes first: it takes as many of the CAP slots as it has unfinished
//      jobs (a preview has 3, a final 24), the shards keep the rest. The newest shards stop, the oldest go on;
//   2. any other job (Post, Make, a ticker ...) has been queued for over 30 s: shards stop one by one, the newest first, 10 s
//      apart, until nothing waits. Not while the account has free slots: then GitHub is late with a runner (6 min on 24 Dec 2026)
//      and stopping a shard would help nobody. Slots that cannot be counted are taken as full, and after 8 min we stop anyway.
// The place in line is the shard's place among the shards running now, not its number in the matrix: shard 15 may be the only
// one left. The shard keeps the frames it finished; they are uploaded and a re-run draws only the rest. Polling uses ETags (an
// unchanged answer is free). An API error never stops a render, except that a farm whose jobs cannot be read counts as a full one.
//   node sz/ours/ci/lane.mjs     one check; exit 0 = lane free, 10 = give way (the workflow's entry check)
import { fileURLToPath } from 'node:url';

export const REPOS = ['shorts-bot', 'FlatFrameDocs', 'roblox-stories-bot', 'Couple-reels'], CAP = 8;   // = RENDER_CAP in pipeline/github_render.py
const COUNTED = [...REPOS, 'shorts-bot-sounds', 'kratos'], FREE_AT = 15, LATE = 480;   // the account's 20 slots are shared by all its repos; up to 15 busy = free ones are left
const RENDER = /^(SZ render|SZ runner bench)/, FARM = /^Render chunks/;

// runs: [{name, status, created_at}] of all repos, not completed; me = {newer, shards}: shards of this render running now and how
// many of them started after this one; farm = the kit farm's unfinished jobs; busy = the account's jobs running now -> why this
// shard must stop, or null
export function verdict(runs, now, me = { newer: 0, shards: 1 }, farm = 0, busy = Infinity) {
  const taken = Math.min(farm, CAP);
  if (taken && me.newer < me.shards + taken - CAP) return `kit farm is rendering (${farm} jobs left, ${me.shards} shards)`;
  const age = r => (now - Date.parse(r.run_started_at || r.created_at)) / 1000;   // run_started_at: a re-run waits from now, not from its first try
  // older than an hour = a run GitHub lost (one has been "queued" since 7 Dec), not somebody waiting
  const w = runs.find(r => r.status === 'queued' && !RENDER.test(r.name) && !FARM.test(r.name) && age(r) > (busy <= FREE_AT ? LATE : 30) + 10 * me.newer && age(r) < 3600);
  return w ? `${w.name} has waited ${Math.round(age(w))} s for a slot` : null;
}
// jobs of this render [{name, runner_name, status, started_at}] -> {newer, shards} for the shard on this runner
// a "keep-" shard (one unbroken run that a restart is compared with; it cannot resume) counts as the oldest: it stops last
const KEEP = /^render \(keep-/;
export function place(jobs, runner) {
  const live = jobs.filter(j => j.name.startsWith('render') && j.status === 'in_progress').sort((a, b) => KEEP.test(b.name) - KEEP.test(a.name) || Date.parse(a.started_at) - Date.parse(b.started_at) || a.id - b.id);
  const i = live.findIndex(j => j.runner_name === runner);
  return { newer: i < 0 ? 0 : live.length - 1 - i, shards: Math.max(1, live.length) };   // not listed yet = the newest
}

const cache = new Map();
async function get(repo, path, pick) {
  const url = `https://api.github.com/repos/${process.env.GITHUB_REPOSITORY_OWNER}/${repo}/actions/${path}`, c = cache.get(url);
  const r = await fetch(url, { headers: { accept: 'application/vnd.github+json', ...(process.env.GH_TOKEN ? { authorization: `Bearer ${process.env.GH_TOKEN}` } : {}), ...(c ? { 'if-none-match': c.etag } : {}) }, signal: AbortSignal.timeout(15000) });
  if (r.status === 304) return c.val;
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const val = pick(await r.json());
  cache.set(url, { etag: r.headers.get('etag'), val });
  return val;
}
const list = (repo, status) => get(repo, `runs?status=${status}&per_page=30`, j => j.workflow_runs.map(({ id, name, status, created_at, run_started_at }) => ({ id, name, status, created_at, run_started_at })));
const jobsOf = (id, repo = 'shorts-bot') => get(repo, `runs/${id}/jobs?per_page=100`, j => j.jobs.map(({ id, name, runner_name, status, started_at }) => ({ id, name, runner_name, status, started_at })));
// the account's jobs running now; anything that cannot be read = full
async function busyJobs() {
  const runs = await Promise.all(COUNTED.map(async repo => (await list(repo, 'in_progress')).map(r => [r.id, repo])));
  const jobs = await Promise.all(runs.flat().map(([id, repo]) => jobsOf(id, repo)));
  if (runs.some(r => r.length >= 30) || jobs.some(j => j.length >= 100)) return Infinity;   // a full page: there may be more
  return jobs.flat().filter(j => j.status === 'in_progress').length;
}
export async function check() {
  if (!process.env.GITHUB_REPOSITORY_OWNER) return null;   // not on a runner
  const got = await Promise.allSettled([list('shorts-bot', 'in_progress'), ...REPOS.map(r => list(r, 'queued'))]);
  const runs = got.flatMap(g => (g.status === 'fulfilled' ? g.value : []));
  const farms = runs.filter(r => FARM.test(r.name));
  const left = await Promise.all(farms.map(f => jobsOf(f.id).then(js => (js.length ? js.filter(j => j.status !== 'completed').length : CAP), () => CAP)));
  const me = await jobsOf(process.env.GITHUB_RUN_ID).then(js => place(js, process.env.RUNNER_NAME), () => ({ newer: 0, shards: CAP }));
  const farm = left.reduce((a, b) => a + b, 0), why = verdict(runs, Date.now(), me, farm);
  return why && verdict(runs, Date.now(), me, farm, await busyJobs().catch(() => Infinity));   // counted only when somebody waits
}
// the kit farm starts up to 8 jobs within seconds, on top of ours, so a new farm run is looked for every `quick` ms (2 calls,
// ETags) and brings the full check forward; without one the full check runs every `every` ms
const farmIds = async () => (await Promise.all(['in_progress', 'queued'].map(s => list('shorts-bot', s)))).flat().filter(r => FARM.test(r.name)).map(r => r.id);
// calls onStop(reason) once when the lane closes; returns a function that ends the watch
export function watch(onStop, every = 20000, quick = 5000) {
  let off = false, last = -Infinity;
  const seen = new Set();
  (async () => {
    while (!off) {
      const fresh = process.env.GITHUB_REPOSITORY_OWNER ? (await farmIds().catch(() => [])).filter(id => !seen.has(id)) : [];
      if (fresh.length || Date.now() - last >= every) {
        fresh.forEach(id => seen.add(id)); last = Date.now();
        const why = await check().catch(() => null);
        if (why && !off) { off = true; return onStop(why); }
      }
      await new Promise(r => setTimeout(r, quick).unref());
    }
  })();
  return () => { off = true; };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const why = await check();
  console.log(why ? `lane closed: ${why}` : 'lane free'); process.exit(why ? 10 : 0);
}
