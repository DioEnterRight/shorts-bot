#!/usr/bin/env node
// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// Outrichguy style - environment check ("check my setup"). Reads only; installs nothing.
// Usage (from the channel workspace):  node <path-to>/doctor.mjs [--json]
// Always writes qc/doctor_report.md: a private diagnostic report.
import { execSync } from 'node:child_process';
import { existsSync, statfsSync, readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import path from 'node:path';

const WIN = process.platform === 'win32', MAC = process.platform === 'darwin';
// the pack version: read from the plugin manifest (plugin install); a copied skill folder (fallback install) has no manifest next to it, so this constant
// is the fallback. Keep it equal to plugin.json (the release build checks it).
const PACK_VERSION = '1.2.0';
const here = path.dirname(fileURLToPath(import.meta.url));
let ver = PACK_VERSION, install = 'skills folder, fallback install';
for (const m of ['../../../.claude-plugin/plugin.json', '../../../../.claude-plugin/plugin.json']) { try { const j = JSON.parse(readFileSync(path.resolve(here, m), 'utf8')); if (j.name === 'outrichguy-style' && j.version) { ver = j.version; install = 'plugin'; break; } } catch {} }
// local time with the offset and the time-zone name (the support email compares it with the user's own clock)
const now = new Date(), p2 = n => String(n).padStart(2, '0'), off = -now.getTimezoneOffset();
const localStamp = `${now.getFullYear()}-${p2(now.getMonth() + 1)}-${p2(now.getDate())} ${p2(now.getHours())}:${p2(now.getMinutes())} (UTC${off >= 0 ? '+' : '-'}${p2(Math.floor(Math.abs(off) / 60))}:${p2(Math.abs(off) % 60)}${(() => { try { const z = Intl.DateTimeFormat().resolvedOptions().timeZone; return z ? ', ' + z : ''; } catch { return ''; } })()})`;
const cwd = process.cwd();
const rows = [];
const add = (item, ok, found, fix = '') => rows.push({ item, status: ok === true ? 'OK' : ok === 'warn' ? 'WARN' : 'MISSING', found, fix });

function run(cmd) {
  try { return execSync(cmd, { stdio: ['ignore', 'pipe', 'pipe'], timeout: 20000 }).toString().trim(); }
  catch { return null; }
}
const firstLine = s => (s || '').split(/\r?\n/)[0];
const verNum = s => { const m = /(\d+)\.(\d+)(?:\.(\d+))?/.exec(s || ''); return m ? [+m[1], +m[2], +(m[3] || 0)] : null; };
const gb = b => (b / 1024 ** 3).toFixed(1) + ' GB';

// --- operating system
if (MAC) {
  const v = run('sw_vers -productVersion');
  const n = verNum(v);
  add('macOS 15 or newer', !!n && n[0] >= 15, 'macOS ' + v + ' (' + os.arch() + ')', 'Update macOS in System Settings → General → Software Update (Remotion and recent Chrome need 15+).');
} else if (WIN) {
  const r = os.release(); const build = +(r.split('.')[2] || 0);
  add('Windows 10/11 (64-bit)', os.arch() === 'x64' || os.arch() === 'arm64' ? true : 'warn', 'Windows build ' + build + ' (' + os.arch() + ')', 'A 64-bit Windows 10 22H2 or Windows 11 is needed.');
} else {
  add('operating system', 'warn', process.platform + ' ' + os.release(), 'Linux is not officially supported; most steps work with apt equivalents.');
}

// --- Node
const nv = verNum(process.version);
add('Node.js 20 or newer (LTS recommended)', nv && nv[0] >= 20, process.version, WIN ? 'winget install OpenJS.NodeJS.LTS' : 'brew install node');

// --- Claude Code (ultracode needs ≥ 2.1.203)
const cv = run('claude --version'), cn = verNum(cv);
add('Claude Code CLI (≥ 2.1.203 for ultracode)', !cn ? 'warn' : (cn[0] > 2 || (cn[0] === 2 && (cn[1] > 1 || cn[2] >= 203))) ? true : 'warn', firstLine(cv) || 'not on PATH (fine if you use the desktop app)', 'Update Claude Code (claude update) if you want /effort ultracode.');

// --- git
const g = run('git --version');
add('git', !!g, firstLine(g) || '-', WIN ? 'winget install Git.Git' : 'xcode-select --install  (or: brew install git)');

// --- ffmpeg / ffprobe
const ff = run('ffmpeg -hide_banner -version'), fp = run('ffprobe -hide_banner -version');
add('ffmpeg', !!ff, firstLine(ff) || '-', WIN ? 'winget install Gyan.FFmpeg  (then open a new terminal)' : 'brew install ffmpeg');
add('ffprobe', !!fp, fp ? 'found' : '-', 'comes with ffmpeg');
if (ff) {
  const enc = run('ffmpeg -hide_banner -encoders') || '';
  add('ffmpeg has libx264 and aac', /libx264/.test(enc) && /\baac\b/.test(enc), /libx264/.test(enc) ? 'libx264 ok' : 'no libx264', 'Install a full ffmpeg build (brew / Gyan.FFmpeg).');
  const flt = run('ffmpeg -hide_banner -filters') || '';
  add('ffmpeg loudnorm + ebur128 filters', /loudnorm/.test(flt) && /ebur128/.test(flt), /loudnorm/.test(flt) ? 'ok' : 'missing', 'Install a full ffmpeg build.');
}

// --- Python
// 1.2: macOS ships python3 3.9, so look for python3.13 / 3.12 / 3.11 too, and a workspace .venv that already has 3.11+ (made with uv or brew) counts as OK
const py311 = c => { const n = verNum(run(c + ' --version')); return n && n[0] === 3 && n[1] >= 11; };
const venvPy = WIN ? path.join(cwd, '.venv', 'Scripts', 'python.exe') : path.join(cwd, '.venv', 'bin', 'python3');
const venvOk = existsSync(venvPy) && py311(`"${venvPy}"`);
const pyCmd = [WIN ? 'py -3' : null, 'python3.13', 'python3.12', 'python3.11', 'python3', 'python'].filter(Boolean).find(py311);
const pyV = pyCmd ? run(pyCmd + ' --version') : venvOk ? run(`"${venvPy}" --version`) + ' (in .venv)' : null;
add('Python 3.11 or newer', !!(pyCmd || venvOk), pyV || '-', WIN ? 'winget install Python.Python.3.12' : 'brew install python@3.12, then make the venv with it: python3.12 -m venv .venv (the macOS python3 is 3.9)');
if (existsSync(venvPy)) {
  const mods = ['numpy', 'scipy', 'soundfile', 'pyloudnorm'];
  const miss = mods.filter(m => run(`"${venvPy}" -c "import ${m}"`) === null);
  add('workspace venv packages (numpy scipy soundfile pyloudnorm)', miss.length === 0, miss.length ? 'missing: ' + miss.join(', ') : 'ok', `"${venvPy}" -m pip install numpy scipy soundfile pyloudnorm`);
  const wh = ['mlx_whisper', 'faster_whisper'].find(m => run(`"${venvPy}" -c "import ${m}"`) !== null);
  add('Whisper with word timestamps (optional if you use the connector)', wh ? true : 'warn', wh || 'none', MAC && os.arch() === 'arm64' ? `"${venvPy}" -m pip install mlx-whisper` : `"${venvPy}" -m pip install faster-whisper`);
} else {
  add('workspace Python venv (.venv)', 'warn', 'not created yet', (pyCmd || 'python3.12') + ' -m venv .venv');
}

// --- Chrome / headless shell
function findChrome() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const c = [];
  if (MAC) c.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', path.join(os.homedir(), 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome'));
  if (WIN) for (const base of [process.env['PROGRAMFILES'], process.env['PROGRAMFILES(X86)'], process.env['LOCALAPPDATA']].filter(Boolean)) c.push(path.join(base, 'Google', 'Chrome', 'Application', 'chrome.exe'));
  if (!MAC && !WIN) c.push('/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium');
  for (const p of c) if (existsSync(p)) return p;
  return null;
}
const chrome = findChrome();
add('Google Chrome (or CHROME_PATH)', !!chrome ? true : 'warn', chrome || 'not found', WIN ? 'winget install Google.Chrome   (or set CHROME_PATH to a headless shell)' : 'Install Chrome from google.com/chrome, or: npx @puppeteer/browsers install chrome-headless-shell@stable --path ~/.org-browsers and set CHROME_PATH');

// --- workspace packages
let pkg = null; try { pkg = JSON.parse(readFileSync(path.join(cwd, 'package.json'), 'utf8')); } catch {}
const dep = n => pkg && ((pkg.dependencies || {})[n] || (pkg.devDependencies || {})[n]);
const has = n => existsSync(path.join(cwd, 'node_modules', ...n.split('/'), 'package.json'));
for (const [n, why] of [['three', 'the 3D engine (pinned version)'], ['puppeteer-core', 'drives Chrome for renders']]) {
  add(`npm: ${n}`, has(n), has(n) ? (dep(n) || 'installed') : 'not installed', `npm install ${n === 'three' ? 'three@0.170.0' : n}   (${why})`);
}
const rem = existsSync(path.join(cwd, 'studio', 'node_modules', 'remotion', 'package.json'));
add('Remotion in studio/ (post layer + thumbnail)', rem ? true : 'warn', rem ? 'installed' : 'not installed', 'org-setup step "Remotion" (optional; the engine can draw the post layer itself)');

// --- disk space (workspace disk and system disk)
function free(p) { try { const s = statfsSync(p); return s.bavail * s.bsize; } catch { return null; } }
const fw = free(cwd);
add('free space on the workspace disk (≥ 20 GB)', fw == null ? 'warn' : fw >= 20 * 1024 ** 3 ? true : fw >= 5 * 1024 ** 3 ? 'warn' : false, fw == null ? '?' : gb(fw), 'Free space or move the workspace to a bigger disk.');
const sysRoot = MAC ? '/System/Volumes/Data' : WIN ? (process.env.SystemDrive || 'C:') + '\\' : '/';
const fs_ = free(sysRoot);
add('free space on the system disk (≥ 10 GB; logs and browser temp files go here)', fs_ == null ? 'warn' : fs_ >= 10 * 1024 ** 3 ? true : fs_ >= 5 * 1024 ** 3 ? 'warn' : false, fs_ == null ? '?' : gb(fs_), 'Free space on the system disk; never delete user files without asking.');

// --- the engine and the demo shot (installed by org-setup)
const E = p => existsSync(path.join(cwd, p));
add('engine installed (engine/)', E('engine/main.js') && E('engine/cast/figure.js'), E('engine/main.js') ? 'ok' : 'not installed', 'Tell Claude: "install the engine" (org-setup §5b).');
add('caption font (engine/core/Montserrat.ttf)', E('engine/core/Montserrat.ttf') ? true : E('engine/main.js') ? false : 'warn', E('engine/core/Montserrat.ttf') ? 'ok' : 'missing', 'Tell Claude: "download the caption font" (install-engine.mjs --font), or save your own TTF under that name.');
add('render tools (tools/render.mjs …)', E('tools/render.mjs') && E('tools/lookcheck.mjs'), E('tools/render.mjs') ? 'ok' : 'missing', 'Tell Claude: "install the engine" (it copies the tools too).');
// a channel set up with an earlier pack (1.1.0 has no engine/VERSION): everything keeps working; the new extras are one command away, never a reinstall
if (E('engine/main.js')) {
  const rd = f => { try { return readFileSync(f, 'utf8').trim(); } catch { return null; } };
  const packEng = rd(path.resolve(here, '..', '..', 'org-visual', 'engine', 'VERSION'))   /* the sibling skill, as install-engine.mjs finds it */ || ver, wsEng = rd(path.join(cwd, 'engine', 'VERSION')) || '1.1.0', toolsNew = E('tools/new-episode.mjs') && E('tools/grid.mjs');
  const same = wsEng === packEng && toolsNew;
  add('pack extras in this channel (engine/VERSION, tools)', same ? true : 'warn', same ? `engine ${wsEng}, tools current` : `engine and episodes from pack ${wsEng}: they keep working exactly as they are`,
    `Nothing to reinstall. To add the ${PACK_VERSION} extras (new assets, catalog, tools), tell Claude: "Add the new extras from org-setup." (install-engine.mjs --extras, a few seconds).`);
}
add('style images (look_pack/)', E('look_pack/char_01_hero.jpg') ? true : 'warn', E('look_pack/char_01_hero.jpg') ? 'ok' : 'missing', 'Installed with the engine.');
add('demo shot rendered (qc/demo/demo.mp4)', E('qc/demo/demo.mp4') ? true : 'warn', E('qc/demo/demo.mp4') ? 'ok' : 'not yet', 'Tell Claude: "render the demo shot" (org-setup §5c).');
const guide = ['outrichguy-style_for-claude.md'].find(E);
add('guide for Claude (optional, Guide and Coaching tiers)', guide ? true : 'warn', guide ? (guide === 'outrichguy-style_for-claude.md' ? 'found' : `found (legacy: ${guide})`) : 'not in this folder', 'If you have the guide tier, drop outrichguy-style_for-claude.md into this folder.');

// --- memory
add('RAM (≥ 16 GB recommended)', os.totalmem() >= 15 * 1024 ** 3 ? true : 'warn', gb(os.totalmem()), '8 GB works for previews; final renders are slower.');

// --- output
if (process.argv.includes('--json')) { console.log(JSON.stringify(rows, null, 2)); }
else {
  const w = Math.max(...rows.map(r => r.item.length));
  console.log(`\nOutrichguy style ${ver} - doctor (${cwd}) - ${localStamp}\n`);
  for (const r of rows) {
    console.log(`${r.status.padEnd(8)}${r.item.padEnd(w + 2)}${r.found}`);
    if (r.status !== 'OK' && r.fix) console.log(' '.repeat(10 + w) + '→ ' + r.fix);
  }
  const miss = rows.filter(r => r.status === 'MISSING').length, warn = rows.filter(r => r.status === 'WARN').length;
  console.log(`\n${miss} missing, ${warn} warnings. The GPU check runs in the test render (org-setup).\n`);
}
// --- the report for the help email
const missN = rows.filter(r => r.status === 'MISSING').length, warnN = rows.filter(r => r.status === 'WARN').length;
const md = [`# Setup report, ${localStamp}`, '',
  `Pack version ${ver} (${install}) · ${process.platform} ${os.release()} ${os.arch()} · Node ${process.version} · RAM ${gb(os.totalmem())}`, '',
  missN ? `**${missN} thing(s) missing**, ${warnN} warning(s).` : warnN ? `**Ready**, with ${warnN} warning(s) to read.` : '**Ready: everything checked is OK.**', '',
  '| status | item | found | what to do |', '|---|---|---|---|',
  ...rows.map(r => `| ${r.status} | ${r.item} | ${String(r.found).replace(/\|/g, '/')} | ${r.status === 'OK' ? '' : String(r.fix).replace(/\|/g, '/')} |`), '',
  'Need help? See https://outrichguy.com. Keep reports and screenshots private.'].join('\n');
try { mkdirSync(path.join(cwd, 'qc'), { recursive: true }); writeFileSync(path.join(cwd, 'qc', 'doctor_report.md'), md + '\n'); if (!process.argv.includes('--json')) console.log('Report written to qc/doctor_report.md (keep it private).\n'); } catch {}
process.exitCode = rows.some(r => r.status === 'MISSING') ? 1 : 0;
