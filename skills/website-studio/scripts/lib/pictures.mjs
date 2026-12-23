// Pictures of pages: whole pages at phone and computer size on one sheet, single sections, and looks side by side.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { UserError, printResult } from './util.mjs';
import { h } from './text.mjs';
import { serve } from './serve.mjs';
import { withBrowser } from './browser.mjs';

export const PHONE = { width: 390, height: 844, mobile: true };
export const DESK = { width: 1280, height: 860 };
const LOCAL = /^(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i;
/** An address, also without https:// in front, as people write it. A file or folder of that name comes first. */
export const isAddress = (s) => /^https?:\/\//i.test(s || '') || LOCAL.test(s || '') || (/^(?:[\p{L}\p{N}-]+\.)+\p{L}{2,}(?::\d+)?(?:[/?#].*)?$/iu.test(s || '') && !/^[^/]*\.(html?|json|css|m?js|md|txt|pdf|zip|docx?|xlsx?|jpe?g|png|webp|gif|svg)$/i.test(s) && !fs.existsSync(path.resolve(s)));
export const address = (s) => (/^https?:/i.test(s) ? s : `${LOCAL.test(s) ? 'http' : 'https'}://${s}`);

/** Slices of a whole page, made smaller. */
async function slices(page, { tall, scale, max }) {
  const width = page.size.width; const height = Math.min(await page.height(), tall * max); const out = [];
  for (let y = 0; y < height - 8; y += tall) {
    const r = await page.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y, width, height: Math.min(tall, height - y), scale } }, 90000);
    out.push({ png: Buffer.from(r.data, 'base64'), w: Math.round(width * scale), h: Math.round(Math.min(tall, height - y) * scale) });
  }
  return { list: out, height: await page.height() };
}

/** One PNG from titled columns of pictures: columns = [{ title, items: [{ png, w, h }] }]. */
export async function compose(browser, columns, file, { gap = 20, dark = false, title = '' } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-sheet-')); let n = 0;
  const body = columns.map((c) => `<section style="width:${Math.max(...c.items.map((i) => i.w))}px">${c.title ? `<h2>${h(c.title)}</h2>` : ''}${c.items.map((i) => { const f = `${n++}.png`; fs.writeFileSync(path.join(dir, f), i.png); return `<img src="${f}" width="${i.w}" height="${i.h}">`; }).join('')}</section>`).join('');
  fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:${gap}px;display:inline-flex;gap:${gap}px;align-items:flex-start;background:${dark ? '#26282c' : '#c9ccd1'};font:600 17px/1.3 system-ui,"Segoe UI",sans-serif;color:${dark ? '#fff' : '#16181c'}}h2{font:inherit;margin:0 0 10px}img{display:block;margin-bottom:${gap}px;box-shadow:0 1px 5px rgb(0 0 0/.35)}section{flex:none}</style>${body}`);
  const s = await serve(dir); const width = columns.reduce((a, c) => a + Math.max(...c.items.map((i) => i.w)) + gap, gap);
  const page = await browser.page({ width: Math.ceil(width), height: 800 });
  try { await page.goto(s.url, { quiet: 0 }); await page.loadAll(); fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true }); const tall = await page.evaluate(() => Math.ceil(document.body.getBoundingClientRect().height)); fs.writeFileSync(file, await page.screenshot({ clip: { x: 0, y: 0, width: Math.ceil(width), height: Math.min(14000, Math.max(120, tall)) } })); } finally { await page.close(); await s.close(); fs.rmSync(dir, { recursive: true, force: true }); }
  return file;
}

/** The whole page at computer and phone size. Returns the picture files; long pages get more than one. */
export async function pageSheets(browser, url, base) {
  const files = [];
  const [desk, phone] = await Promise.all([[DESK, { tall: 1500, scale: 0.55, max: 8 }], [PHONE, { tall: 1500, scale: 0.68, max: 12 }]].map(async ([size, o]) => { const p = await browser.page(size); try { await p.goto(url); await p.loadAll(); await hideBar(p); return await slices(p, o); } finally { await p.close(); } }));
  for (const [name, set, per] of [['computer', desk, 2], ['phone', phone, 5]]) {
    for (let i = 0; i < set.list.length; i += per) { const part = set.list.slice(i, i + per); const f = `${base}-${name}${i ? `-${i / per + 1}` : ''}.png`; await compose(browser, part.map((x) => ({ items: [x] })), f); files.push(f); }
  }
  return { files, heights: { computer: desk.height, phone: phone.height } };
}

/** One part of a page at real size: `at` is "#menu" or any CSS selector. */
export async function partShot(browser, url, at, base, { sizes = [['computer', DESK], ['phone', PHONE]] } = {}) {
  const got = await Promise.all(sizes.map(async ([name, size]) => {
    const p = await browser.page(size);
    try {
      await p.goto(url); await p.loadAll(); await hideBar(p);
      const r = await p.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.max(0, b.x + scrollX), y: b.y + scrollY, width: b.width, height: b.height }; }, at);
      if (!r) throw new UserError(`Nothing on this page matches "${at}".`, 'Use a section like #menu, or leave --at out for the whole page.');
      const scale = name === 'computer' ? 0.8 : 1; const height = Math.min(r.height, 1900); const x = await p.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { ...r, height, scale } });
      return { items: [{ png: Buffer.from(x.data, 'base64'), w: Math.round(r.width * scale), h: Math.round(height * scale) }] };
    } finally { await p.close(); }
  }));
  return compose(browser, got, `${base}.png`);
}

/** The start of a page in several looks side by side: computer above, phone below. */
export async function looksSheet(browser, dir, ids, file, { page = 'index', accent = null, tall = 1500 } = {}) {
  const { buildSite } = await import('./build.mjs'); const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-looks-')); const { allLooks } = await import('./looks.mjs');
  try {
    const columns = await Promise.all(ids.map(async (id, n) => {
      const out = path.join(temp, id); await buildSite(dir, { out, look: id, accent, browser, light: true }); const s = await serve(out);
      try {
        const items = await Promise.all([[DESK, 0.42, tall], [PHONE, 0.55, 1000]].map(async ([size, scale, height]) => { const p = await browser.page(size); try { await p.goto(`${s.url}${page}.html`); await p.loadAll(); await hideBar(p); const x = await p.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: size.width, height: Math.min(height, await p.height()), scale } }); return { png: Buffer.from(x.data, 'base64'), w: Math.round(size.width * scale), h: Math.round(Math.min(height, await p.height()) * scale) }; } finally { await p.close(); } }));
        return { title: `${n + 1}  ${allLooks()[id].name || id}`, items };
      } finally { await s.close(); }
    }));
    return await compose(browser, columns, file);
  } finally { fs.rmSync(temp, { recursive: true, force: true }); }
}
/** The bar at the lower edge of a phone would lie across the middle of a picture of the whole page. */
const hideBar = (page) => page.evaluate(() => { for (const e of document.querySelectorAll('.bar')) e.style.position = 'static'; });

export async function cmdLooks(args) {
  const { projectDir, readSite } = await import('./content.mjs'); const { allLooks, getLook, rankLooks } = await import('./looks.mjs'); const dir = projectDir(args._[0]); const site = readSite(dir);
  const asked = String(args.looks || args._.slice(1).join(',') || '').split(/[\s,]+/).filter(Boolean); const best = rankLooks(`${site.name} ${site.goal || ''} ${site.description || ''}`, site.type);
  const ids = asked[0] === 'all' ? Object.keys(allLooks()) : asked.length ? asked.map((x) => getLook(x).id) : best.slice(0, 3); const files = []; const out = path.resolve(args.out || path.join(dir, '.studio', 'pictures'));
  await withBrowser(async (b) => { for (let i = 0; i < ids.length; i += 3) files.push(await looksSheet(b, dir, ids.slice(i, i + 3), path.join(out, `looks${i ? `-${i / 3 + 1}` : ''}.png`), { page: args.page || 'index', accent: args.accent || null })); });
  printResult({ ok: true, looks: ids.map((id, i) => ({ number: i + 1, id, name: allLooks()[id].name, feel: allLooks()[id].feel })), now: site.look?.style || null, others: best.filter((x) => !ids.includes(x)), pictures: files, choose: `site.mjs set "${dir}" look=<id>` }, args.json, (r) => [...r.looks.map((l) => `${l.number}. ${l.name} (${l.id}): ${l.feel}`), ...r.pictures.map((p) => `Picture: ${p}`), `Choose: ${r.choose}`].join('\n'));
}

export async function cmdShot(args) {
  const [what] = args._; const at = args.at || args.section || null; const { projectDir, readSite, sectionIds } = await import('./content.mjs');
  if (isAddress(what)) {
    const out = path.resolve(args.out || 'pictures'); const name = new URL(address(what)).host.replace(/[^a-z0-9]+/gi, '-');
    const files = await withBrowser(async (b) => (at ? [await partShot(b, address(what), at, path.join(out, `${name}-part`))] : (await pageSheets(b, address(what), path.join(out, name))).files));
    return printResult({ ok: true, files }, args.json, (r) => r.files.join('\n'));
  }
  const dir = projectDir(what); const pages = readSite(dir).pages || []; const out = path.resolve(args.out || path.join(dir, '.studio', 'pictures')); const named = String(at || '').replace(/^#/, ''); const holds = at && !args.page ? pages.find((p) => sectionIds({ sections: p.sections || [] }).includes(named)) : null; const page = String(args.page || holds?.slug || 'index').replace(/\.html$/, '');
    if (at && !args.page && !holds && /^[a-z0-9-]+$/i.test(named)) throw new UserError(`There is no section "${named}".`, pages.map((p) => `${p.slug}: ${sectionIds({ sections: p.sections || [] }).join(', ')}`).join('\n     '));
  const site = await serve(path.join(dir, 'docs'));
  try {
    const files = await withBrowser(async (b) => { const url = `${site.url}${page === 'home' ? 'index' : page}.html`; return at ? [await partShot(b, url, at.startsWith('#') || /[.\s>[]/.test(at) ? at : `#${at}`, path.join(out, `${page.replace(/\//g, '-')}-part`))] : (await pageSheets(b, url, path.join(out, page.replace(/\//g, '-')))).files; });
    return printResult({ ok: true, files }, args.json, (r) => r.files.join('\n'));
  } finally { await site.close(); }
}
