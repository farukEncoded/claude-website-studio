// Drives the Chrome, Edge or Chromium that is already on the computer (DevTools protocol over Node's own WebSocket).
// Used to look at pages at real sizes, to check them, and to resize photos. Nothing is installed or left running.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { IS_WIN, IS_MAC, UserError, dropFolder, isDir, isFile, studioHome, which } from './util.mjs';
import { readConfig } from './config.mjs';
import { noAnswer, passing } from './net.mjs';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Wait for `promise`, but no longer than `ms`. The timer is taken away afterwards, or it would keep the command running. */
const within = (promise, ms) => { let t; return Promise.race([promise, new Promise((r) => { t = setTimeout(r, ms); })]).finally(() => clearTimeout(t)); };

// ---------------- find one ----------------

function newestIn(dir, pattern) {
  if (!isDir(dir)) return null;
  const found = [];
  const walk = (d, depth) => {
    let list = []; try { list = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of list) {
      const p = path.join(d, e.name);
      if (e.isDirectory() && depth > 0) walk(p, depth - 1); else if (e.isFile() && pattern.test(e.name)) found.push(p);
    }
  };
  walk(dir, 5);
  return found.sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))[0] || null;
}

/** Browsers in order of preference: named by the person, installed ones, then copies other tools keep. */
export const findBrowser = () => findBrowsers()[0] || null;
export function findBrowsers() {
  const cfg = readConfig().tools || {};
  const home = os.homedir();
  const named = [process.env.WEBSITE_STUDIO_BROWSER, cfg.browser, process.env.CHROME_PATH].filter(Boolean);
  const installed = IS_WIN
    ? [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean).flatMap((d) => [path.join(d, 'Google/Chrome/Application/chrome.exe'), path.join(d, 'Microsoft/Edge/Application/msedge.exe'), path.join(d, 'BraveSoftware/Brave-Browser/Application/brave.exe'), path.join(d, 'Chromium/Application/chrome.exe')])
    : IS_MAC
      ? ['/Applications', path.join(home, 'Applications')].flatMap((d) => ['Google Chrome', 'Microsoft Edge', 'Brave Browser', 'Chromium'].map((n) => path.join(d, `${n}.app`, 'Contents/MacOS', n)))
      : ['google-chrome-stable', 'google-chrome', 'chromium', 'chromium-browser', 'microsoft-edge', 'brave-browser'].map((n) => which(n)).filter(Boolean);
  const all = []; for (const p of [...named, ...installed.sort((a, b) => rank(a) - rank(b))]) if (isFile(p) && !all.some((x) => x.path === p)) all.push({ path: p, name: label(p), source: named.includes(p) ? 'chosen' : 'installed' });
  const shell = IS_WIN ? /^(chrome-headless-shell|headless_shell|chrome)\.exe$/ : /^(chrome-headless-shell|headless_shell|chrome|Chromium)$/;
  for (const d of [path.join(studioHome(), 'browser'), path.join(home, '.cache/hyperframes/chrome'), IS_WIN ? path.join(process.env.LOCALAPPDATA || '', 'ms-playwright') : IS_MAC ? path.join(home, 'Library/Caches/ms-playwright') : path.join(home, '.cache/ms-playwright'), path.join(home, '.cache/puppeteer')]) {
    const p = newestIn(d, shell); if (p) all.push({ path: p, name: label(p), source: 'found' });
  }
  return all;
}
const rank = (p) => (/chrome/i.test(p) && !/chromium/i.test(p) ? 0 : /edge/i.test(p) ? 1 : 2);
const label = (p) => (/edge/i.test(p) ? 'Microsoft Edge' : /brave/i.test(p) ? 'Brave' : /chromium/i.test(p) ? 'Chromium' : /headless/i.test(p) ? 'Chrome (headless)' : 'Google Chrome');

// ---------------- talk to it ----------------

class Connection {
  constructor(ws) {
    this.ws = ws; this.next = 1; this.waiting = new Map(); this.listeners = new Map();
    ws.addEventListener('message', (m) => {
      const d = JSON.parse(m.data);
      if (d.id) { const w = this.waiting.get(d.id); if (!w) return; this.waiting.delete(d.id); clearTimeout(w.timer); if (d.error) w.reject(new Error(`${w.method}: ${d.error.message}`)); else w.resolve(d.result); return; }
      for (const fn of this.listeners.get(`${d.sessionId || ''}|${d.method}`) || []) fn(d.params);
    });
    ws.addEventListener('close', () => { for (const w of this.waiting.values()) { clearTimeout(w.timer); w.reject(new Error('the browser closed')); } this.waiting.clear(); });
  }
  send(method, params = {}, sessionId, timeout = 60000) {
    const id = this.next++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.waiting.delete(id); reject(new Error(`${method} took too long`)); }, timeout);
      this.waiting.set(id, { resolve, reject, timer, method });
      this.ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  }
  on(sessionId, method, fn) { const k = `${sessionId || ''}|${method}`; if (!this.listeners.has(k)) this.listeners.set(k, new Set()); this.listeners.get(k).add(fn); return () => this.listeners.get(k)?.delete(fn); }
}

class Page {
  constructor(conn, targetId, sessionId) {
    this.conn = conn; this.targetId = targetId; this.sessionId = sessionId;
    this.console = []; this.failed = []; this.responses = new Map(); this.inflight = new Set(); this.lastTraffic = Date.now();
    const on = (m, fn) => conn.on(sessionId, m, fn);
    on('Runtime.exceptionThrown', (p) => this.console.push(`${p.exceptionDetails.exception?.description || p.exceptionDetails.text}`.split('\n')[0]));
    on('Runtime.consoleAPICalled', (p) => { if (p.type === 'error') this.console.push(p.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300)); });
    on('Network.requestWillBeSent', (p) => { this.inflight.add(p.requestId); this.lastTraffic = Date.now(); this.responses.set(p.requestId, { url: p.request.url, type: p.type, bytes: 0 }); });
    on('Network.responseReceived', (p) => { const r = this.responses.get(p.requestId); if (r) Object.assign(r, { status: p.response.status, mime: p.response.mimeType }); });
    on('Network.loadingFinished', (p) => { this.inflight.delete(p.requestId); this.lastTraffic = Date.now(); const r = this.responses.get(p.requestId); if (r) r.bytes = p.encodedDataLength; });
    on('Network.loadingFailed', (p) => { this.inflight.delete(p.requestId); this.lastTraffic = Date.now(); const r = this.responses.get(p.requestId); if (r && !p.canceled) this.failed.push({ url: r.url, error: p.errorText }); });
  }
  send(method, params, timeout) { return this.conn.send(method, params, this.sessionId, timeout); }

  async device({ width = 1280, height = 800, scale = 1, mobile = false, motion = false, dark = false }) {
    this.size = { width, height, scale };
    await this.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile });
    await this.send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
    await this.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: motion ? 'no-preference' : 'reduce' }, { name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] });
  }

  /** Open an address and wait until it has settled: loaded, network quiet, fonts and pictures ready. */
  async goto(url, { timeout = 30000, quiet = 350 } = {}) {
    this.console = []; this.failed = []; this.responses.clear(); this.inflight.clear();
    let off; const loaded = new Promise((r) => { off = this.conn.on(this.sessionId, 'Page.loadEventFired', r); });
    let nav = await this.send('Page.navigate', { url }, timeout);
    if (passing(nav.errorText)) { await wait(500); nav = await this.send('Page.navigate', { url }, timeout); }
    if (nav.errorText) { off(); throw noAnswer(`Could not open ${url}`, url, nav.errorText); }
    await within(loaded, timeout); off();
    const end = Date.now() + 6000;
    while (Date.now() < end && (this.inflight.size || Date.now() - this.lastTraffic < quiet)) await wait(50);
    await this.evaluate(async () => { await Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 4000))]); }).catch(() => {});
    const main = [...this.responses.values()].find((r) => r.type === 'Document');
    return { status: main?.status || 0 };
  }

  /** Load what a visitor would load by scrolling, so a picture of the whole page is complete. */
  async loadAll() {
    await this.evaluate(async () => {
      for (const i of document.images) i.loading = 'eager';
      await Promise.race([Promise.all([...document.images].map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; })))), new Promise((r) => setTimeout(r, 10000))]);
      await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
    });
  }

  async evaluate(fn, ...args) {
    const expression = typeof fn === 'string' ? fn : `(${fn})(...${JSON.stringify(args)})`;
    const r = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, 120000);
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description?.split('\n').slice(0, 2).join(' ') || r.exceptionDetails.text);
    return r.result.value;
  }

  async height() { return (await this.send('Page.getLayoutMetrics')).cssContentSize.height; }

  /** PNG (or JPEG/WebP) as a Buffer. `full`: the whole page; `clip`: { x, y, width, height } in page pixels. */
  async screenshot({ full = false, clip = null, format = 'png', quality, maxHeight = 14000 } = {}) {
    let area = clip;
    if (full && !clip) { const { cssContentSize: c } = await this.send('Page.getLayoutMetrics'); area = { x: 0, y: 0, width: this.size.width, height: Math.min(Math.ceil(c.height), maxHeight) }; }
    const r = await this.send('Page.captureScreenshot', { format, ...(quality ? { quality } : {}), ...(area ? { clip: { ...area, scale: 1 }, captureBeyondViewport: true } : {}) }, 90000);
    return Buffer.from(r.data, 'base64');
  }
  async close() { await this.conn.send('Target.closeTarget', { targetId: this.targetId }).catch(() => {}); }
}

/** Not wanted here. AutofillServerCommunication would ask Google about every form on the page that is open. */
const OFF = 'Translate,OptimizationHints,MediaRouter,CalculateNativeWinOcclusion,AutofillServerCommunication';
const running = new Set();
process.on('exit', () => { for (const c of running) { try { c.kill(); } catch { /* already gone */ } } });

async function start(bin, extra) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'website-studio-'));
  const args = ['--remote-debugging-port=0', `--user-data-dir=${profile}`, /headless/i.test(path.basename(bin)) ? '--headless' : '--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--disable-background-networking', '--disable-component-update', '--disable-sync', '--disable-default-apps', '--hide-scrollbars', '--mute-audio', '--force-color-profile=srgb', `--disable-features=${OFF}`, ...extra, 'about:blank'];
  const child = spawn(bin, args, { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
  running.add(child);
  let log = ''; child.stderr.on('data', (d) => { log = (log + d).slice(-4000); });
  let gone = false; child.on('exit', () => { gone = true; running.delete(child); }); child.on('error', (e) => { gone = true; log += e.message; });
  const file = path.join(profile, 'DevToolsActivePort');
  const end = Date.now() + 20000;
  while (Date.now() < end && !gone && !/remote debugging (requires|is disallowed)/i.test(log)) {      // some companies forbid it: then another browser may do
    if (isFile(file)) { const [port, route] = fs.readFileSync(file, 'utf8').trim().split('\n'); if (port && route) return { child, profile, url: `ws://127.0.0.1:${port}${route}` }; }
    await wait(40);
  }
  try { child.kill(); } catch { /* gone */ }
  dropFolder(profile);
  throw new Error(log.trim().split('\n').slice(-3).join(' ') || 'it did not start');
}

/** Start a browser in the background. Always call `close()`; `withBrowser` does it for you. */
export async function launch() {
  const all = findBrowsers();
  if (!all.length) throw new UserError('No Chrome, Edge or Chromium was found on this computer.', 'Run: site.mjs setup --yes   (downloads a small one, about 130 MB, just for this)');
  let s = null; let b = null; const why = [];
  for (b of all.slice(0, 3)) {
    // Containers and some Linux systems do not allow the browser's own sandbox. The pages opened here are the person's own.
    for (const extra of process.platform === 'linux' ? [[], ['--no-sandbox', '--disable-dev-shm-usage']] : [[]]) { try { s = await start(b.path, extra); break; } catch (e) { why.push(`${b.name}: ${e.message.slice(0, 160)}`); } }
    if (s) break;
  }
  if (!s) throw new UserError(`No browser could be started (${[...new Set(why)].join('; ')}).`, 'site.mjs setup --yes downloads a small one just for this, or choose another one: site.mjs config set-tool browser <path>');
  const ws = new WebSocket(s.url);
  await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', () => reject(new Error('no connection to the browser')), { once: true }); });
  const conn = new Connection(ws);
  return {
    name: b.name, path: b.path,
    async page(size = {}) {
      const { targetId } = await conn.send('Target.createTarget', { url: 'about:blank', newWindow: true }).catch(() => conn.send('Target.createTarget', { url: 'about:blank' }));
      const { sessionId } = await conn.send('Target.attachToTarget', { targetId, flatten: true });
      const p = new Page(conn, targetId, sessionId);
      await Promise.all([p.send('Page.enable'), p.send('Runtime.enable'), p.send('Network.enable')]);
      await p.device(size);
      return p;
    },
    async close() {
      const ended = new Promise((r) => s.child.once('exit', r));
      await conn.send('Browser.close', {}, undefined, 3000).catch(() => {});
      await within(ended, 2500);
      try { s.child.kill(); } catch { /* gone */ }
      try { ws.close(); } catch { /* gone */ }
      dropFolder(s.profile);
    },
  };
}

export async function withBrowser(fn) {
  const b = await launch();
  try { return await fn(b); } finally { await b.close(); }
}
