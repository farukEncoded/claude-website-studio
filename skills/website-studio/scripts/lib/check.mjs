// `site check`: opens pages like a visitor (phone, tablet, computer), measures them, and says in plain words what to fix.
// Works on a project of this skill, any web address, and an app that runs on this computer. Some of the "looks generic"
// ideas follow the Unslop checklist by Damir Sokolovsky (@heydamir), CC BY 4.0, in our own words and with our own tests.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { UserError, isDir, isFile, printResult, say } from './util.mjs';
import { withBrowser } from './browser.mjs';
import { serve } from './serve.mjs';
import { decodePng } from './png.mjs';
import { luminance } from './colors.mjs';
import { address, isAddress } from './pictures.mjs';
import { passing } from './net.mjs';
import { audit, focusTest, hideText, jumping, menuTest, settle, showText, wander } from './page-audit.mjs';

export const SIZES = { phone: { width: 360, height: 740, mobile: true }, tablet: { width: 768, height: 1024, mobile: true }, computer: { width: 1280, height: 800 } };
const mb = (n) => (n > 999999 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.round(n / 1000)} KB`);

/** code -> [level, what is wrong, how to repair it]. error: visitors cannot read or use something. idea: a matter of taste. */
const SAY = {
  'too-wide': ['error', (f) => `The page is ${f.by} px wider than the screen, so it slides sideways.`, 'Let this part shrink or wrap: a long word, a picture or a table with a fixed width is the usual cause.'],
  'text-outside': ['error', () => 'Part of this text lies outside the screen.', 'Let it wrap, or make it smaller on small screens.'],
  'text-cut': [(f) => (f.dots ? 'warning' : 'error'), (f) => (f.dots ? 'This text is shortened with dots, so visitors cannot read the end.' : 'This text is cut off.'), 'Give it more room, let it wrap, or shorten the words.'],
  'text-overlap': ['error', (f) => `This text lies on top of other text ("${f.other}").`, 'Give both their own place; check fixed heights and negative margins.'],
  'text-small': ['error', (f) => `This text is only ${f.size} px high.`, 'Use at least 12 px, and 16 px for anything longer than a label.'],
  'text-small-phone': ['warning', (f) => `Longer text at ${f.size} px is hard to read on a phone.`, 'Use 16 px for text people are meant to read.'],
  'line-long': ['warning', (f) => `Lines of about ${f.letters} letters: the eye loses its place.`, 'Limit the width of the text to about 65 letters (max-width: 65ch).'],
  contrast: [(f) => (f.ratio < f.need * 0.8 ? 'error' : 'warning'), (f) => `Hard to read: the letters stand out only ${f.ratio} : 1 from what is behind them (${f.need} : 1 is needed).`, 'Make the letters darker or lighter, or calm down the background behind them.'],
  'contrast-unknown': ['warning', () => 'The colours of this page could not be measured.', 'Look at the texts on photos and coloured areas yourself.'],
  'stays-hidden': ['warning', () => 'This part is invisible even after scrolling to it.', 'Check the effect that should make it appear; without it, the content must show anyway.'],
  'picture-broken': ['error', (f) => `The picture ${f.file} does not load.`, 'Check the file name, or take the picture out.'],
  'picture-no-alt': ['warning', (f) => `The picture ${f.file} has no description for people who cannot see it.`, 'Add an alt text that says what it shows, or alt="" if it is only decoration.'],
  'picture-alt-file': ['warning', (f) => `The picture ${f.file} is described with its file name.`, 'Say what it shows instead.'],
  'picture-stretched': ['error', (f) => `The picture ${f.file} is stretched by ${f.by} %.`, 'Keep its own proportions (height: auto, or object-fit: cover).'],
  'picture-soft': ['warning', (f) => `The picture ${f.file} is too small for its place (${f.natural}, shown at ${f.shown}) and looks blurred.`, 'Use a larger version, or show it smaller.'],
  'tap-small': ['warning', (f) => `Hard to hit with a thumb: only ${f.size} px.`, 'Make it at least 44 px high, for example with more padding.'],
  'field-no-label': ['error', (f) => `The field "${f.field}" has no name, so people using a screen reader do not know what to enter.`, 'Add a <label> to it.'],
  'field-placeholder': ['warning', (f) => `The field "${f.field}" is only named inside the field; the name disappears while typing.`, 'Add a <label> above it.'],
  'field-zoom': ['warning', (f) => `iPhones zoom into the page when this field is tapped, because its text is ${f.size} px.`, 'Use 16 px in form fields.'],
  'no-name': ['error', () => 'This button or link has no words, so people using a screen reader hear only "button".', 'Add words, or an aria-label.'],
  'link-dead': ['error', (f) => `This link leads nowhere (${f.href}).`, 'Give it a real target, or take it out.'],
  'link-nowhere': ['error', (f) => `This link points to ${f.href}, which does not exist on the page.`, 'Correct the name, or add the id to the section.'],
  'link-broken': ['error', (f) => `This link leads to a page that does not exist: ${f.href}`, 'Correct the address, or take the link out.'],
  'link-placeholder': ['error', (f) => `This link still points to an example address: ${f.href}`, 'Put in the real address.'],
  'phone-text': ['idea', (f) => `The number ${f.number} is only text; on a phone people expect to tap it.`, 'Make it a tel: link.'],
  'form-dead': ['error', () => 'This form sends its answers nowhere.', 'Connect it to WhatsApp, email or a form service, or take it out. A form that looks sent but is not loses customers.'],
  'menu-stuck': ['error', (f) => `The menu button "${f.text}" does not open a menu.`, 'Check the script behind it, or show the links without it.'],
  'focus-hidden': ['warning', () => 'People who use the keyboard cannot see when this is selected.', 'Give it a visible outline for :focus-visible.'],
  'no-h1': ['warning', () => 'The page has no main heading.', 'Make the most important line an <h1>.'],
  'many-h1': ['warning', (f) => `The page has ${f.count} main headings.`, 'Keep one <h1>; the others are <h2>.'],
  'heading-skip': ['idea', (f) => `The headings jump from level ${f.from} to ${f.to}.`, `Use the next level down, so the outline of the page makes sense.`],
  'first-title': ['warning', (f) => `The main heading starts ${f.at} px down, below the first screen.`, 'Move it up: visitors decide in the first screen whether they are right here.'],
  'first-action': ['warning', () => 'No button can be seen on the first screen.', 'Bring the most important button up, for example with a shorter text above it.'],
  'no-lang': ['warning', () => 'The page does not say which language it is in.', 'Add lang="en" (or the right language) to <html>: screen readers and translation need it.'],
  'no-title': ['error', () => 'The page has no title for the browser tab and search results.', 'Add a <title>.'],
  'title-long': ['idea', (f) => `The title has ${f.letters} letters; search results show about 60.`, 'Put the important words first.'],
  'no-description': ['warning', () => 'The page has no description for search results and shared links.', 'Add one sentence of 70 to 160 letters.'],
  'description-long': ['idea', (f) => `The description has ${f.letters} letters; search results show about 160.`, 'Shorten it.'],
  'no-viewport': ['error', () => 'The page is not made for phones: it shows a tiny version of the computer page.', 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.'],
  'no-zoom': ['warning', () => 'Visitors are not allowed to zoom in.', 'Take user-scalable=no and maximum-scale out of the viewport tag.'],
  'no-icon': ['idea', () => 'There is no small icon for the browser tab.', 'Add a favicon.'],
  'page-error': ['error', (f) => `The page answers with error ${f.status}.`, 'Check the address.'],
  'file-missing': ['error', (f) => `A file the page needs is missing: ${f.file} (${f.status}).`, 'Put the file there, or remove the reference.'],
  'script-error': ['warning', (f) => `The page reports a programming error: ${f.text}`, 'Something may not work; look at the script it names.'],
  heavy: ['warning', (f) => `The first view loads ${mb(f.bytes)}, slow on a phone network. Largest: ${f.largest}`, 'Make pictures smaller (WebP, at most 1600 px wide) and load films only when they are played.'],
  jumps: ['warning', (f) => `The page jumps while it loads (${f.sum}; up to 0.1 is fine)${f.from ? `, starting at ${f.from}` : ''}.`, 'Give pictures, ads and embeds their size in advance (width and height), and letters that arrive late a stand-in of the same width.'],
  others: [(f) => (f.own ? 'error' : 'warning'), (f) => `The page contacts ${f.count} other server${f.count > 1 ? 's' : ''} as soon as it opens: ${f.list}.`, 'Each one slows the page and learns who visits; in many countries that needs consent first. Keep only what is needed.'],
  'worn-gradient-text': ['idea', () => 'Headings with letters in a colour gradient: a pattern that makes a page look generated.', 'One strong colour is enough.'],
  'worn-purple': ['idea', () => 'Violet and blue gradients: the default look of generated pages.', 'Use a colour that belongs to this business.'],
  'worn-left-bar': ['idea', (f) => `${f.count} boxes with a coloured bar on the left side, a common template pattern.`, 'Set them apart with space, a rule or a heading.'],
  'worn-emoji': ['idea', (f) => `${f.count} emojis used as icons; they look different on every device.`, 'Leave them out, or draw simple icons in one style.'],
  'worn-glass': ['idea', () => 'Several blurred glass panels.', 'Solid surfaces are easier to read and quicker to draw.'],
  'worn-labels': ['idea', (f) => `${f.count} headings each carry a small line in capitals above them.`, 'Keep it where it says something the heading does not.'],
  'worn-trio': ['idea', (f) => `${f.count} rows of three boxes with icon, heading and text.`, 'Vary them: a list, a photo with text, a table or one large point.'],
  'worn-centred': ['idea', (f) => `${f.count} of ${f.of} longer texts are centred.`, 'Set longer text to the left; centre only short lines.'],
  'many-sizes': ['idea', (f) => `${f.count} different letter sizes (${f.list} px).`, 'Six to eight steps are enough and look calmer.'],
  'many-fonts': ['idea', (f) => `${f.count} different fonts (${f.list}).`, 'Two are enough.'],
  'many-corners': ['idea', (f) => `${f.count} different corner roundings (${f.list} px).`, 'Decide on one or two.'],
};

// ---------------- colours behind the letters ----------------

const ratio = (a, b) => { const x = luminance(a); const y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** Contrast of a text as most of it is seen: nine tenths of the measured points are at least this good. */
export function measure(png, box, colour, alpha = 1, scale = 1) {
  const all = []; const w = box.w * scale; const h = box.h * scale; const nx = Math.max(4, Math.min(28, Math.round(w / 5))); const ny = Math.max(3, Math.min(7, Math.round(h / 4)));
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = box.x * scale + (w * (i + 0.5)) / nx; const y = box.y * scale + h * (0.16 + (0.68 * (j + 0.5)) / ny); if (x < 0 || y < 0 || x >= png.width || y >= png.height) continue; const bg = png.at(x, y); all.push(ratio(alpha < 1 ? colour.map((v, k) => v * alpha + bg[k] * (1 - alpha)) : colour, bg)); }
  if (!all.length) return null; all.sort((a, b) => a - b); return all[Math.floor(all.length * 0.1)];
}
async function contrasts(page, probe, height) {
  const out = []; let left = 0; const need = (p) => (p.large ? 3 : 4.5); const width = page.size.width; const seen = new Set();
  const judge = (png, p, y0) => { const r = measure(png, { ...p, y: p.y - y0 }, p.c, p.a); if (r === null) { left++; return; } if (r < need(p) - 0.05) { const k = `${p.selector}|${p.text.slice(0, 20)}`; if (!seen.has(k)) { seen.add(k); out.push({ code: 'contrast', ratio: Math.round(r * 10) / 10, need: need(p), selector: p.selector, section: p.section, text: p.text, rect: { x: Math.round(p.x), y: Math.round(p.y), w: Math.round(p.w), h: Math.round(p.h) } }); } } };
  const pins = probe.filter((p) => p.pin);
  if (pins.length) { await page.evaluate(hideText, true); const png = decodePng(await page.screenshot()); await page.evaluate(showText); for (const p of pins) judge(png, p, 0); }
  await page.evaluate(hideText, false);
  try { for (let y = 0; y < Math.min(height, 40000); y += 6000) { const mine = probe.filter((p) => !p.pin && p.y >= y && p.y < y + 6000); if (!mine.length) continue; const png = decodePng(await page.screenshot({ clip: { x: 0, y, width, height: Math.min(6100, Math.max(1, height - y)) } })); for (const p of mine) judge(png, p, y); } } finally { await page.evaluate(showText); }
  return { found: out, measured: probe.length - left };
}

/** Forms without an address and without a script that listens for them. */
async function deadForms(page) {
  const n = await page.evaluate(() => { window.__forms = [...document.forms].filter((f) => !f.getAttribute('action') && f.checkVisibility()); return window.__forms.length; }); const out = [];
  for (let i = 0; i < Math.min(n, 5); i++) {
    const r = await page.send('Runtime.evaluate', { includeCommandLineAPI: true, returnByValue: true, expression: `(() => { const f = window.__forms[${i}]; let n = 0; for (let x = f; x; x = x.parentNode) { const l = getEventListeners(x); n += (l.submit || []).length + (l.click || []).length; } n += (getEventListeners(window).submit || []).length; for (const b of f.querySelectorAll('button, input[type=submit]')) n += (getEventListeners(b).click || []).length + (b.getAttribute('formaction') ? 1 : 0); return { n: n + (f.onsubmit ? 1 : 0), text: (f.innerText || '').trim().replace(/\\s+/g, ' ').slice(0, 60), id: f.closest('section[id], [id]')?.id || '' }; })()` }).catch(() => null);
    const v = r?.result?.value; if (v && !v.n) out.push({ code: 'form-dead', selector: 'form', section: v.id, text: v.text });
  }
  return out;
}

// ---------------- one page at one size ----------------

async function visit(browser, url, size, { own, sample, start = true, stage = {} }, again = true) {
  const page = await browser.page(SIZES[size]); const found = []; const { width, height } = SIZES[size];
  try {
    stage.at = 'opening the page'; if (size === 'phone') await page.send('Network.setCacheDisabled', { cacheDisabled: true });      // the weight of a first visit, also when another size was here before
    const { status } = await page.goto(url, { timeout: 40000 }); if (status >= 400) found.push({ code: 'page-error', status });
    const files = [...page.responses.values()].filter((r) => /^https?:/.test(r.url)); const bytes = files.reduce((a, r) => a + (r.bytes || 0), 0); const host = new URL(url).host;
    stage.at = 'watching it load'; const jump = await page.evaluate(jumping); if (jump && jump.sum > 0.1) found.push({ code: 'jumps', sum: jump.sum, from: jump.from.join(', ') });
    stage.at = 'scrolling through'; await page.evaluate(settle); for (const x of await page.evaluate(wander)) found.push({ code: 'stays-hidden', ...x }); await page.loadAll();
    stage.at = 'measuring the layout'; const r = await page.evaluate(audit, { width, height, first: start && size !== 'tablet', sample }); found.push(...r.found);
    stage.at = 'measuring the colours'; const c = await contrasts(page, r.probe, r.height).catch((e) => ({ found: [{ code: 'contrast-unknown', text: e.message }], measured: 0 })); found.push(...c.found);
    if (size === 'computer') { stage.at = 'trying the keyboard'; for (const x of await page.evaluate(focusTest)) found.push({ code: 'focus-hidden', ...x }); stage.at = 'looking at the forms'; found.push(...await deadForms(page)); }
    if (size === 'phone') { stage.at = 'opening the menu'; const m = await page.evaluate(menuTest); if (m && !m.opens) found.push({ code: 'menu-stuck', text: m.text }); }
    if (size === 'phone') {
      const big = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 2).map((f) => `${decodeURIComponent(f.url.split(/[?#]/)[0].split('/').pop() || f.url).slice(0, 50)} (${mb(f.bytes)})`).join(', '); if (bytes > 3e6) found.push({ code: 'heavy', bytes, largest: big });
      const all = [...page.responses.values()]; for (const f of all) if (f.status >= 400 && f.type !== 'Document') found.push({ code: 'file-missing', status: f.status, file: decodeURIComponent(f.url.split(/[?#]/)[0]).slice(-90) });
      const others = [...new Set(files.map((f) => new URL(f.url).host))].filter((x) => x !== host && !(!own && sameSite(x, host))); if (others.length) found.push({ code: 'others', own, count: others.length, list: others.slice(0, 5).join(', ') + (others.length > 5 ? ' …' : '') });
      for (const x of [...new Set(page.console)].slice(0, 2)) found.push({ code: 'script-error', text: x.slice(0, 160) });
    }
    // A busy computer runs out of connections for a moment: that says nothing about the page, so look once more.
    if (again && page.failed.some((f) => passing(f.error) && new URL(f.url).host === host)) return visit(browser, url, size, { own, sample, start, stage }, false);
    return { size, found, texts: r.probe.length, measured: c.measured, bytes, links: r.links, height: r.height, measures: r.measures, title: r.title };
  } finally { await page.close(); }
}
const sameSite = (a, b) => { const t = (x) => x.replace(/:\d+$/, '').split('.').slice(-2).join('.'); return t(a) === t(b); };

/** Links that lead to a missing page. Unknown answers (blocked, too slow) are not called broken. */
async function brokenLinks(links, base, outside) {
  const home = new URL(base).origin; const list = [...new Set(links.map((l) => l.split('#')[0]))].filter((l) => /^https?:/.test(l) && (new URL(l).origin === home || outside)).slice(0, 120); const bad = []; let k = 0; let unknown = 0;
  await Promise.all(Array.from({ length: 8 }, async () => { while (k < list.length) { const l = list[k++]; try { let r = await fetch(l, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(9000) }); if ([403, 405, 501].includes(r.status)) r = await fetch(l, { redirect: 'follow', signal: AbortSignal.timeout(9000) }); if ([404, 410].includes(r.status)) bad.push(l); r.body?.cancel?.(); } catch (e) { if (/ENOTFOUND/.test(e.cause?.code || '')) bad.push(l); else unknown++; } } }));
  return { bad, tried: list.length, unknown };
}

// ---------------- all pages, all sizes ----------------

/** targets: [{ url, name }]. Returns { findings, pages, unfinished }. */
export async function checkPages(browser, targets, { own = false, sample = false, sizes = Object.keys(SIZES), links = true, outside = false, atOnce = Math.max(3, Math.min(8, Math.floor(os.availableParallelism() / 2))) } = {}) {
  const jobs = targets.flatMap((t) => sizes.map((size) => ({ ...t, size }))); const results = []; const unfinished = []; let k = 0;
  await Promise.all(Array.from({ length: Math.min(atOnce, jobs.length) }, async () => {
    while (k < jobs.length) {
      const j = jobs[k++]; const stage = {};
      for (let turn = 1; ; turn++) { try { results.push({ ...j, ...await visit(browser, j.url, j.size, { own, sample, start: j.name === targets[0].name, stage }) }); break; } catch (e) { if (turn < 2 && !(e instanceof UserError)) continue; unfinished.push({ page: j.name, size: j.size, stage: stage.at, why: e.message.slice(0, 200) }); break; } }
    }
  }));
  const merged = new Map();
  for (const r of results.sort((a, b) => jobs.findIndex((j) => j.name === a.name && j.size === a.size) - jobs.findIndex((j) => j.name === b.name && j.size === b.size))) {
    for (const f of r.found) {
      const key = [f.code, f.selector || '', (f.text || '').slice(0, 40), f.file || f.href || ''].join('|'); const m = merged.get(key); if (m) { if (!m.sizes.includes(r.size)) m.sizes.push(r.size); if (!m.pages.includes(r.name)) m.pages.push(r.name); continue; }
      const [level, what, fix] = SAY[f.code] || ['warning', () => f.code, '']; merged.set(key, { level: typeof level === 'function' ? level(f) : level, code: f.code, what: what(f), fix, text: ['no-title', 'too-wide', 'script-error', 'title-long', 'menu-stuck'].includes(f.code) ? '' : f.text || '', section: f.section || '', selector: f.selector || '', pages: [r.name], sizes: [r.size], rect: f.rect || null });
    }
  }
  if (links && results.length) {
    const from = new Map(); for (const r of results) for (const l of r.links) if (!from.has(l.split('#')[0])) from.set(l.split('#')[0], r.name);
    const b = await brokenLinks([...from.keys()], targets[0].url, outside); for (const l of b.bad) merged.set(`link|${l}`, { level: 'error', code: 'link-broken', what: SAY['link-broken'][1]({ href: l }), fix: SAY['link-broken'][2], text: '', section: '', selector: '', href: l, pages: [from.get(l)], sizes: [], rect: null });
  }
  const rank = { error: 0, warning: 1, idea: 2 }; const findings = [...merged.values()].sort((a, b) => rank[a.level] - rank[b.level]);
  const pages = targets.map((t) => { const mine = results.filter((r) => r.name === t.name); const p = mine.find((r) => r.size === 'phone') || mine[0]; const c = mine.find((r) => r.size === 'computer') || mine[0]; return { name: t.name, url: t.url, title: p?.title || '', firstLoad: p ? mb(p.bytes) : null, screens: p ? Math.round((p.height / SIZES[p.size].height) * 10) / 10 : null, textsMeasured: mine.reduce((a, r) => a + r.measured, 0), design: c?.measures || null }; });
  return { findings, pages, unfinished };
}

/** Same kind of finding many times: say it once with examples. */
export function group(findings, max = 3) {
  const by = new Map(); for (const f of findings) { const k = `${f.level}|${f.code}`; if (!by.has(k)) by.set(k, []); by.get(k).push(f); }
  return [...by.values()].map((l) => ({ level: l[0].level, code: l[0].code, count: l.length, fix: l[0].fix, places: l.slice(0, max).map((f) => ({ what: f.what, text: f.text, section: f.section, selector: f.selector, pages: f.pages, sizes: f.sizes })) }));
}
const where = (p) => [p.pages.length > 3 ? `${p.pages.length} pages` : p.pages.join(', '), p.section && `#${p.section}`, p.sizes.length && p.sizes.length < 3 ? p.sizes.join(' and ') : ''].filter(Boolean).join(' · ');
export function findingLines(findings, max = 3) {
  return group(findings, max).map((g) => `${{ error: 'FIX ', warning: 'note', idea: 'idea' }[g.level]} ${g.places.map((p, i) => `${i ? '     ' : ''}${p.what}${p.text ? ` "${p.text.slice(0, 60)}"` : ''}  [${where(p)}]`).join('\n')}${g.count > max ? `\n     … and ${g.count - max} more like this` : ''}\n     → ${g.fix}`).join('\n');
}

/** What was asked for, as pages to open: a project, a folder with a finished website, or an address. */
export async function targetsOf(what, { pages = null, page = null, build = true } = {}) {
  if (isAddress(what)) {
    const url = address(what); const home = new URL(url); const list = [{ url, name: home.pathname.replace(/^\/|\/$/g, '') || 'start' }]; const under = home.pathname.replace(/[^/]*$/, ''); const pageOf = (u) => u.pathname.replace(/\/index\.(?:html?|php)$/i, '/').replace(/(.)\/$/, '$1'); const seen = new Set([pageOf(home)]); const n = Number(pages) || 1;
    if (n > 1) { const more = await withBrowser(async (b) => { const p = await b.page(SIZES.computer); await p.goto(url); return p.evaluate(() => [...document.querySelectorAll('nav a[href], header a[href], main a[href], footer a[href], a[href]')].map((a) => String(a.href?.baseVal ?? a.href).split('#')[0])); }); for (const l of [...new Set(more)]) { if (list.length >= n) break; let u; try { u = new URL(l, url); } catch { continue; } if (u.origin !== home.origin || seen.has(pageOf(u)) || /\.(pdf|jpe?g|png|webp|zip|mp4|docx?|xml)$/i.test(u.pathname) || /\b(logout|signout|delete)\b/i.test(u.href)) continue; seen.add(pageOf(u)); list.push({ url: u.href, name: (u.pathname.startsWith(under) ? u.pathname.slice(under.length) : u.pathname).replace(/^\/|\/$/g, '') || 'start' }); } }
    return { kind: 'address', targets: list, own: false, sample: false, close: async () => {}, dir: null };
  }
  const dir = path.resolve(what || '.'); const project = isFile(path.join(dir, 'site.json')) || path.basename(dir) === 'site.json'; let root = dir; let sample = false; let built = null;
  if (project) { const { projectDir, readSite } = await import('./content.mjs'); const d = projectDir(dir); sample = Boolean(readSite(d).sample); if (build) { const { buildSite } = await import('./build.mjs'); built = await buildSite(d); } root = path.join(d, 'docs'); }
  if (!isDir(root) || !fs.readdirSync(root).some((f) => /\.html$/.test(f))) throw new UserError(`There is no website in ${root}.`, 'Give a project folder, a folder with .html files, or an address such as http://localhost:3000');
  // Pages that only lead on to another one are left out.
  const files = []; const walk = (d, rel, depth) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.isDirectory()) { if (depth && !/^(assets|node_modules|\.|files|photos)/.test(e.name)) walk(path.join(d, e.name), `${rel}${e.name}/`, depth - 1); } else if (/\.html$/.test(e.name) && e.name !== '404.html' && !/<meta http-equiv="refresh"/i.test(fs.readFileSync(path.join(d, e.name), 'utf8').slice(0, 1500))) files.push(rel + e.name); } }; walk(root, '', project ? 1 : 3);
  files.sort((a, b) => (b === 'index.html') - (a === 'index.html') || a.split('/').length - b.split('/').length || a.localeCompare(b)); const pick = page ? files.filter((f) => f === `${page}.html` || f === page) : files.slice(0, Number(pages) || 60); if (!pick.length) throw new UserError(`There is no page "${page}".`, `Pages: ${files.map((f) => f.replace('.html', '')).join(', ')}`);
  const s = await serve(root); return { kind: project ? 'project' : 'folder', targets: pick.map((f) => ({ url: s.url + f, name: f.replace(/\.html$/, '') })), own: project, sample, close: () => s.close(), dir: root, built, more: files.length - pick.length };
}

/** Pictures of the pages with a numbered frame around each finding. */
export async function marked(browser, targets, findings, base) {
  const { compose } = await import('./pictures.mjs'); const files = []; let n = 0; for (const f of findings) if (f.rect) f.number = ++n;
  for (const t of targets) for (const size of ['phone', 'computer', 'tablet']) {
    const mine = findings.filter((f) => f.rect && f.pages[0] === t.name && f.sizes[0] === size).slice(0, 40); if (!mine.length) continue; const page = await browser.page(SIZES[size]);
    try {
      await page.goto(t.url); await page.evaluate(settle); await page.evaluate(wander); await page.loadAll();
      await page.evaluate((list) => { for (const f of list) { const e = document.createElement('div'); e.style.cssText = `position:absolute;z-index:2147483647;left:${f.x - 3}px;top:${f.y - 3}px;width:${Math.max(f.w, 8) + 6}px;height:${Math.max(f.h, 8) + 6}px;border:2px solid #e60026;box-sizing:border-box;pointer-events:none`; const b = document.createElement('b'); b.textContent = f.n; b.style.cssText = 'position:absolute;left:-2px;top:-2px;transform:translateY(-100%);background:#e60026;color:#fff;font:700 13px/18px system-ui;padding:0 5px'; e.append(b); document.documentElement.append(e); } }, mine.map((f) => ({ ...f.rect, n: f.number })));
      const spots = []; for (const f of [...mine].sort((a, b) => a.rect.y - b.rect.y)) { const top = Math.max(0, f.rect.y - 220); const last = spots[spots.length - 1]; if (last && top < last.y + last.h) last.h = Math.max(last.h, f.rect.y + Math.min(f.rect.h, 500) + 160 - last.y); else spots.push({ y: top, h: Math.min(f.rect.h, 500) + 380 }); }
      const items = []; for (const s of spots.slice(0, 6)) { const h = Math.min(s.h, 1500); const x = await page.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: s.y, width: page.size.width, height: h, scale: size === 'computer' ? 0.6 : 0.8 } }); const k = size === 'computer' ? 0.6 : 0.8; items.push([{ png: Buffer.from(x.data, 'base64'), w: Math.round(page.size.width * k), h: Math.round(h * k) }]); }
      const file = `${base}-${t.name.replace(/[^a-z0-9]+/gi, '-')}-${size}.png`; await compose(browser, items.map((i) => ({ items: i })), file); files.push(file);
    } finally { await page.close(); }
  }
  return files;
}

export function countOf(findings) { const n = (l) => findings.filter((f) => f.level === l).length; return { errors: n('error'), warnings: n('warning'), ideas: n('idea') }; }

export async function cmdCheck(args) {
  const what = args._[0]; const t = await targetsOf(what, { pages: args.pages, page: args.page, build: args.build !== false }); const sizes = args.size ? String(args.size).split(',').map((s) => ({ desktop: 'computer', mobile: 'phone' }[s] || s)) : Object.keys(SIZES);
  for (const s of sizes) if (!SIZES[s]) throw new UserError(`Unknown size "${s}".`, 'Use phone, tablet or computer');
  try {
    say(`> Checking ${t.targets.length} page${t.targets.length > 1 ? 's' : ''} at ${sizes.length} size${sizes.length > 1 ? 's' : ''}...`);
    const r = await withBrowser(async (b) => { const x = await checkPages(b, t.targets, { own: t.own, sample: t.sample, sizes, outside: Boolean(args.links) }); x.pictures = args.show && x.findings.some((f) => f.rect) ? await marked(b, t.targets, x.findings, path.resolve(args.out || (t.own ? path.join(path.dirname(t.dir), '.studio', 'pictures', 'check') : 'check'))) : []; return x; });
    const n = countOf(r.findings); const built = (t.built?.problems || []).filter((p) => p.level === 'error'); const ok = !n.errors && !r.unfinished.length && !built.length; if (!ok) process.exitCode = r.unfinished.length ? 3 : 2;
    printResult({ ok, checked: r.pages, sizes, ...n, findings: args.all ? r.findings : group(r.findings), contentProblems: built, unfinished: r.unfinished, pictures: r.pictures, notChecked: t.more ? `${t.more} more pages (use --pages)` : null }, args.json, () => [
      r.unfinished.length ? `NOT FINISHED, so this says nothing yet about: ${r.unfinished.map((u) => `${u.page} on ${u.size} (${u.stage}: ${u.why})`).join('; ')}` : '', built.map((p) => `FIX  ${p.where}: ${p.what}\n     → ${p.fix}`).join('\n'), r.findings.length ? findingLines(r.findings) : '',
      `${r.pages.length} page${r.pages.length > 1 ? 's' : ''} at ${sizes.join(', ')}: ${n.errors} to fix, ${n.warnings} to look at, ${n.ideas} idea${n.ideas === 1 ? '' : 's'}.`, ...r.pictures.map((p) => `Picture: ${p}`)].filter(Boolean).join('\n'));
  } finally { await t.close(); }
}
