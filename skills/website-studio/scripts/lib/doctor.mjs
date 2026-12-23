// `site doctor`: what is there, what is missing and how to get it. Making websites needs only Node; a browser is needed
// to look at them, to check them and to make photos smaller; git and gh only to publish on GitHub Pages.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { SITE_JS, canUseProxy, expandHome, isDir, printResult, proxyOf, readJson, runCapture, studioHome, versionAtLeast, writeJson } from './util.mjs';
import { effectiveDefaults } from './config.mjs';
import { findBrowser, withBrowser } from './browser.mjs';
import { git, github } from './tools.mjs';
import { skillInfo } from './update.mjs';

const CACHE_HOURS = 12;
const cacheFile = () => path.join(studioHome(), 'doctor.json');
const run = (words) => `node "${SITE_JS}" ${words}`;

/** Where git comes from, in one line for this system. */
const GET = {
  git: { win32: 'winget install --id Git.Git -e', darwin: 'xcode-select --install', linux: 'sudo apt-get install -y git' },
  gh: { win32: 'winget install --id GitHub.cli -e', darwin: 'brew install gh   (no Homebrew? The installer on https://cli.github.com)', linux: 'https://github.com/cli/cli/blob/trunk/docs/install_linux.md' },
};
const get = (what) => GET[what][process.platform] || GET[what].linux;

async function browserCheck() {
  const found = findBrowser(); const unlocks = 'Pictures of every page, the check on phone, tablet and computer, smaller photos';
  if (!found) return { id: 'browser', label: 'A browser for pictures and checks', level: 'wanted', status: 'missing', detail: 'No Chrome, Edge or Chromium found', unlocks, fix: `${run('setup --yes')} (free, about 130 MB, only for this skill), or install Google Chrome` };
  try {
    const used = await withBrowser(async (b) => { const p = await b.page({ width: 300, height: 200 }); try { return (await p.evaluate(() => 6 * 7)) === 42 && b; } finally { await p.close(); } });
    if (used) return { id: 'browser', label: 'A browser for pictures and checks', level: 'wanted', status: 'ok', detail: `${used.name} (${used.path})`, unlocks };
    throw new Error('it did not answer');
  } catch (e) { return { id: 'browser', label: 'A browser for pictures and checks', level: 'wanted', status: 'missing', detail: `${found.name} does not start: ${String(e.message).slice(0, 160)}`, unlocks, fix: process.platform === 'linux' ? 'Its system libraries may be missing: sudo npx -y playwright install-deps chromium' : `${run('setup --yes')}, or choose another one: ${run('config set-tool browser <path>')}` }; }
}

async function reach(url, ms = 4000) { try { const r = await fetch(url, { signal: AbortSignal.timeout(ms), redirect: 'follow' }); r.body?.cancel?.(); return r.status < 500; } catch { return false; } }

function folderCheck() {
  const dir = path.resolve(expandHome(effectiveDefaults().outputDir || '~/Websites')); let at = dir; while (!isDir(at) && path.dirname(at) !== at) at = path.dirname(at);
  let free = null; try { const s = fs.statfsSync(at); free = Math.round((s.bavail * s.bsize) / 1e8) / 10; } catch { /* unknown: fine */ }
  try { const t = path.join(at, `.website-studio-${process.pid}`); fs.writeFileSync(t, ''); fs.rmSync(t); } catch { return { id: 'folder', label: 'Folder for your websites', level: 'wanted', status: 'warn', detail: `Nothing can be saved in ${dir}`, fix: `Choose another one: ${run('config set outputDir <folder>')}` }; }
  if (free !== null && free < 0.5) return { id: 'folder', label: 'Folder for your websites', level: 'wanted', status: 'warn', detail: `Only ${free} GB free at ${dir}`, fix: 'Free some space, or choose another folder.' };
  return { id: 'folder', label: 'Folder for your websites', level: 'wanted', status: 'ok', detail: `${dir}${free !== null ? ` (${free} GB free)` : ''}` };
}

async function runDoctor() {
  const checks = [{ id: 'node', label: 'Node.js 22 or newer', level: 'core', status: versionAtLeast(process.versions.node, '22.0.0') ? 'ok' : 'missing', detail: `v${process.versions.node}`, unlocks: 'Everything', fix: 'https://nodejs.org (LTS)' }];
  const [browser, fonts, photos] = await Promise.all([browserCheck(), reach('https://fonts.googleapis.com/css2?family=Inter'), reach('https://commons.wikimedia.org/w/api.php?action=query&meta=siteinfo&format=json')]);
  checks.push(browser, folderCheck());
  checks.push({ id: 'internet', label: 'Internet for fonts and free photos', level: 'optional', status: fonts && photos ? 'ok' : fonts || photos ? 'warn' : 'missing', detail: fonts && photos ? 'Fonts and photos can be fetched' : fonts ? 'Fonts yes, free photos not reachable' : photos ? 'Free photos yes, fonts not reachable' : 'Not reachable: sites use the fonts of the visitor until the next build with internet', unlocks: 'The fonts of each look, free photos, updates', fix: fonts && photos ? undefined : proxyOf() && !canUseProxy() ? `This place uses a proxy, which Node.js ${process.versions.node} cannot use. Node.js 22.21 or newer can: https://nodejs.org` : 'Check the connection, a proxy or the network rules of this place' });
  const g = git(); const gh = github();
  checks.push({ id: 'git', label: 'git', level: 'optional', status: g ? 'ok' : 'missing', detail: g ? (runCapture(g, ['--version'], { timeout: 8000 }).stdout || '').trim() : 'Not installed', unlocks: 'Publishing on GitHub Pages', fix: g ? undefined : get('git') });
  checks.push({ id: 'github', label: 'GitHub login (gh)', level: 'optional', status: gh?.user ? 'ok' : gh ? 'warn' : 'missing', detail: gh?.user ? `Logged in as ${gh.user}` : gh ? 'Installed, but nobody is logged in' : 'Not installed', unlocks: 'Publishing on GitHub Pages for free', fix: gh?.user ? undefined : gh ? 'gh auth login (the person does this in a terminal and confirms in the browser)' : get('gh') });
  const is = (id) => checks.find((c) => c.id === id)?.status === 'ok';
  return { ok: is('node'), checkedAt: new Date().toISOString(), studioHome: studioHome(), version: skillInfo().version, system: `${os.platform()} ${os.release()} ${os.arch()}`, checks, ready: { build: is('node'), look: is('browser'), internet: is('internet'), github: is('git') && is('github') } };
}

/** The full report; a good one is kept for some hours, because starting a browser takes a moment. */
export async function doctorReport({ fresh = false } = {}) {
  if (!fresh) { const c = readJson(cacheFile(), null); if (c?.ok && c.ready?.look && Date.now() - Date.parse(c.checkedAt) < CACHE_HOURS * 3600e3 && c.studioHome === studioHome() && c.version === skillInfo().version) return { ...c, cached: true }; }
  const r = await runDoctor(); try { writeJson(cacheFile(), r); } catch { /* read-only home: fine */ } return r;
}
export function clearDoctorCache() { try { fs.unlinkSync(cacheFile()); } catch { /* none */ } }

const human = (r) => [...r.checks.map((c) => `${{ ok: 'ok     ', warn: 'look   ', missing: 'missing' }[c.status]} ${c.label}: ${c.detail}${c.status === 'ok' ? '' : `\n          ${c.unlocks ? `For: ${c.unlocks}. ` : ''}${c.fix ? `Fix: ${c.fix}` : ''}`}`), '', r.ready.look ? 'Ready: websites can be made, looked at and checked on this computer.' : r.ok ? 'Websites can be made here, but not looked at or checked until there is a browser.' : 'Not ready yet.'].join('\n');
export async function cmdDoctor(args) { const r = await doctorReport({ fresh: args.fresh !== false }); printResult(r, args.json, human); if (!r.ok) process.exitCode = 2; }
