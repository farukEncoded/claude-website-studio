// `site setup`: usually there is nothing to do. Without any browser it fetches Google's small "headless shell" (Chrome
// for Testing) into the folder of this skill: no installer, no administrator, removed by deleting that folder.
import fs from 'node:fs';
import path from 'node:path';
import { UserError, dropFolder, printResult, putInPlace, say, studioHome } from './util.mjs';
import { findBrowser, withBrowser } from './browser.mjs';
import { clearDoctorCache, doctorReport } from './doctor.mjs';
import { unzipTo } from './zip.mjs';
import { noAnswer } from './net.mjs';

const LIST = 'https://googlechromelabs.github.io/chrome-for-testing/last-known-good-versions-with-downloads.json';
export const platformName = (os = process.platform, cpu = process.arch) => ({ 'win32 x64': 'win64', 'win32 arm64': 'win64', 'win32 ia32': 'win32', 'darwin x64': 'mac-x64', 'darwin arm64': 'mac-arm64', 'linux x64': 'linux64' }[`${os} ${cpu}`] || null);
const starts = async () => { try { return (await withBrowser(async (b) => { const p = await b.page({ width: 300, height: 200 }); return p.evaluate(() => 6 * 7); })) === 42; } catch { return false; } };

async function getBrowser() {
  const name = platformName(); if (!name) throw new UserError(`There is no small browser for ${process.platform} on ${process.arch}.`, 'Install Chromium with the system\'s package manager, or: npx -y playwright install --with-deps chromium');
  let list; try { const r = await fetch(LIST, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`); list = await r.json(); } catch (e) { throw noAnswer('The list of browser versions could not be fetched', LIST, e, 'Or install Google Chrome from https://www.google.com/chrome/'); }
  const { version, downloads } = list.channels.Stable; const hit = downloads['chrome-headless-shell'].find((d) => d.platform === name); if (!hit || !/^https:\/\/storage\.googleapis\.com\/chrome-for-testing-public\//.test(hit.url)) throw new UserError('The download address looks unexpected, so nothing was fetched.', 'Install Google Chrome from https://www.google.com/chrome/');
  say(`> Getting Chrome headless shell ${version} for ${name}...`); const r = await fetch(hit.url, { signal: AbortSignal.timeout(600000) }).catch((e) => { throw noAnswer('The browser could not be fetched', hit.url, e); }); if (!r.ok) throw new UserError(`The browser could not be fetched (HTTP ${r.status}).`, 'Try again later.');
  const size = Number(r.headers.get('content-length')) || 0; const parts = []; let got = 0; let shown = 0; for await (const c of r.body) { parts.push(c); got += c.length; if (size && got / size >= shown + 0.25) { shown = Math.floor((got / size) * 4) / 4; say(`  ${Math.round(shown * 100)} % of ${Math.round(size / 1e6)} MB`); } }
  if (size && got !== size) throw new UserError('The download stopped early.', 'Run the same command again.');
  const home = path.join(studioHome(), 'browser'); const temp = `${home}.new`; dropFolder(temp, { must: true }); unzipTo(Buffer.concat(parts), path.join(temp, version)); dropFolder(home, { must: true }); putInPlace(temp, home); return { version, dir: home, megabytes: Math.round(got / 1e6) };
}

export async function cmdSetup(args) {
  const now = findBrowser(); const works = now ? await starts() : false; const done = [];
  if (!works && !args.yes) {
    return printResult({ ok: false, plan: [{ what: now ? `A browser that starts (${now.name} does not)` : 'A small browser for pictures and checks', from: 'Google, Chrome for Testing (headless shell)', size: 'about 130 MB', to: path.join(studioHome(), 'browser'), run: 'site.mjs setup --yes' }], ask: 'Nothing was fetched yet. Ask the person, then run it again with --yes. Installing Google Chrome instead works just as well.' }, args.json, (r) => `${r.plan.map((p) => `Would get: ${p.what}\n  From: ${p.from}, ${p.size}\n  Into: ${p.to}`).join('\n')}\nTo do it: site.mjs setup --yes`);
  }
  if (!works) { const b = await getBrowser(); done.push(`Chrome headless shell ${b.version} (${b.megabytes} MB) in ${b.dir}`); if (!await starts()) { process.exitCode = 1; throw new UserError('The browser was fetched but does not start here.', process.platform === 'linux' ? 'System libraries are missing: sudo npx -y playwright install-deps chromium' : 'Install Google Chrome from https://www.google.com/chrome/'); } }
  clearDoctorCache(); const r = await doctorReport({ fresh: true });
  printResult({ ok: r.ok && r.ready.look, done, ready: r.ready, checks: r.checks.filter((c) => c.status !== 'ok') }, args.json, (x) => `${x.done.length ? x.done.map((d) => `Got: ${d}`).join('\n') : 'Everything that is needed is already here.'}\n${x.ready.github ? 'Publishing on GitHub Pages is possible too.' : 'To publish for free later, a GitHub login helps (site.mjs doctor says how).'}`);
}
