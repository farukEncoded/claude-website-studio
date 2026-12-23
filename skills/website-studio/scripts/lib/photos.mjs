// Photos of a project: free ones from the internet, the person's own (cleaned of hidden data), and one sheet of all.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { UserError, dropFolder, expandHome, isDir, isFile, printResult, say, slugify } from './util.mjs';
import { ALLOWED, fetchFile, findPhotos, licenseSet, photoById, rankPhotos } from './library.mjs';
import { PHOTO, fileInfo, fromHeic, imageInfo, resizeAll } from './images.mjs';
import { withoutHiddenData } from './hidden.mjs';
import { projectDir, readSite, writeSite } from './content.mjs';
import { withBrowser } from './browser.mjs';
import { serve } from './serve.mjs';
import { h } from './text.mjs';

const MAX_SIDE = 2400;
const abs = (p) => path.resolve(expandHome(String(p)));
const PEOPLE = 'The licence covers the photo, not the people or brands in it: avoid recognisable faces and other companies\' logos on a business site.';

/** Numbered pictures on one sheet. items: [{ label, data?: Buffer, file? }] */
export async function sheet(browser, items, out, { perRow = 4, cell = 300 } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-photos-'));
  items.forEach((x, i) => { const data = x.data || (x.file && isFile(x.file) ? fs.readFileSync(x.file) : null); if (data) { x.name = `${i}.${imageInfo(data)?.type || 'jpg'}`; fs.writeFileSync(path.join(dir, x.name), data); } });
  fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:18px;width:${perRow * (cell + 16)}px;display:grid;grid-template-columns:repeat(${perRow},${cell}px);gap:16px;background:#1b1d21;color:#fff;font:600 15px/1.3 system-ui,"Segoe UI",sans-serif}figure{margin:0}div{height:${Math.round(cell * 0.78)}px;background:#33363c;display:grid;place-items:center;overflow:hidden;border-radius:4px}img{max-width:100%;max-height:100%;display:block}figcaption{padding-top:7px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}b{display:inline-grid;place-items:center;min-width:24px;height:24px;margin-right:8px;background:#fff;color:#111;border-radius:12px}</style>${items.map((x, i) => `<figure><div>${x.name ? `<img src="${x.name}">` : 'no preview'}</div><figcaption><b>${i + 1}</b>${h(x.label)}</figcaption></figure>`).join('')}`);
  const s = await serve(dir); const page = await browser.page({ width: perRow * (cell + 16) + 36, height: 700 });
  try { await page.goto(s.url, { quiet: 0 }); await page.loadAll(); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, await page.screenshot({ full: true })); } finally { await page.close(); await s.close(); dropFolder(dir); }
  return out;
}

const project = (args, at) => { const p = args.project ?? args._[at]; return p ? projectDir(abs(p)) : null; };
const target = (dir, name) => { let f = `${name}.jpg`; let k = 2; while (isFile(path.join(dir, 'photos', f))) f = `${name}-${k++}.jpg`; return f; };

async function search(args) {
  const q = args._.slice(1).join(' ').trim(); if (!q) throw new UserError('What should the photo show?', 'Example: site.mjs photos search "fresh bread" --project <dir>');
  const dir = args.project ? projectDir(abs(args.project)) : null; const count = Math.min(Math.max(Number(args.count) || 8, 1), 12); const shape = args.shape ? String(args.shape) : null;
  if (shape && !['tall', 'wide', 'square'].includes(shape)) throw new UserError(`Unknown shape "${shape}".`, 'Use --shape tall, wide or square');
  const { photos, notes, left } = await findPhotos({ q, licenses: licenseSet(args.license || 'credit'), count, shape, any: Boolean(args.any), large: Boolean(args.large) });
  const ranked = rankPhotos(photos, { shape, q, any: Boolean(args.any), large: Boolean(args.large) }); const big = ranked.filter((p) => !p.small); const results = (big.length ? big : ranked).slice(0, count); let picture = null;
  if (results.length && args.sheet !== false) {
    try {
      say(`> Putting ${results.length} photos on one sheet...`);
      const items = await Promise.all(results.map(async (p) => ({ label: p.title.slice(0, 34), data: await fetchFile(p.thumb || p.file, { what: 'preview' }).then((r) => r.buffer, () => null) })));
      picture = await withBrowser((b) => sheet(b, items, args.out ? abs(args.out) : path.join(dir ? path.join(dir, '.studio', 'pictures') : os.tmpdir(), `photos-${slugify(q, 30)}.png`)));
    } catch (e) { notes.push(`no picture sheet (${e.message.slice(0, 120)}); open the links instead`); }
  }
  printResult({
    ok: true, query: q, shape, license: args.license || 'credit', sheet: picture, results: results.map((p, i) => ({ number: i + 1, id: p.id, title: p.title, creator: p.creator, licenseName: p.licenseName, needsCredit: p.needsCredit, width: p.width, height: p.height, source: p.source, page: p.page })), searchesLeftToday: left, notes,
    note: results.length ? `Pick by number on the sheet, then: site.mjs photos get <id> --project <dir> --as <short name> --alt "<what it shows>". ${PEOPLE}` : 'Nothing usable found. Try simpler English words (one thing you can see), or use your own photo.',
  }, args.json, (r) => [`Free photos for "${r.query}":`, ...r.results.map((p) => `${p.number}. ${p.title} - ${p.creator} · ${p.width || '?'}x${p.height || '?'} · ${p.licenseName}${p.needsCredit ? ' (credit is shown on the site)' : ''}\n   id ${p.id}\n   ${p.page || ''}`), r.sheet ? `Sheet: ${r.sheet}` : '', ...r.notes, r.note].filter(Boolean).join('\n'));
}

async function get(args) {
  const id = args._[1]; if (!id || !/^(wm-\d+|[0-9a-f-]{20,})$/i.test(id)) throw new UserError('Which photo? Give its id from `photos search`.', 'Example: site.mjs photos get <id> --project <dir> --as bread --alt "Loaves on a shelf"');
  const dir = project(args, 2); if (!dir) throw new UserError('Which project?', 'Add --project <dir>');
  const p = await photoById(id); if (!p.file) throw new UserError('That photo has no download link.', 'Pick another one.');
  if (!ALLOWED.has(p.license)) throw new UserError(`"${p.title}" is ${p.licenseName}, which does not allow this use.`, 'Pick a CC0, Public Domain or CC BY photo.');
  say(`> Downloading "${p.title}" (${p.licenseName}, ${p.source})`);
  const { buffer } = await fetchFile(p.file, { what: 'photo' }).catch((e) => { if (p.smaller && p.smaller !== p.file) return fetchFile(p.smaller, { what: 'photo' }); throw e; }); const file = target(dir, slugify(args.as || p.title, 36)); const out = path.join(dir, 'photos', file);
  const tmp = path.join(os.tmpdir(), `ws-get-${process.pid}-${Date.now()}`); fs.writeFileSync(tmp, buffer);
  try { await shrink(tmp, out); } finally { dropFolder(tmp); }
  const site = readSite(dir); site.photos = { ...(site.photos || {}), [file]: { alt: args.alt ? String(args.alt) : undefined, ...(p.needsCredit ? { credit: p.credit } : { from: `${p.licenseName}, ${p.source}${p.page ? `, ${p.page}` : ''}` }) } }; writeSite(dir, site, `photo ${file}`);
  const warnings = []; if (p.shareAlike) warnings.push('CC BY-SA: the credit is shown on the site; changed versions of the photo must stay under CC BY-SA too.'); if (/trademark|personality/i.test(p.restrictions || '')) warnings.push(`The library notes a restriction on this photo: ${p.restrictions}.`);
  const size = fileInfo(out); if (Math.max(size.width, size.height) < 1200) warnings.push('Too small for a picture across the whole screen; fine for half of it. Larger ones: photos search "…" --large');
  printResult({ ok: true, file, width: size.width, height: size.height, title: p.title, license: p.licenseName, source: p.source, needsCredit: p.needsCredit, credit: p.needsCredit ? p.credit : null, needsAlt: !args.alt, warnings, note: PEOPLE }, args.json, (r) => [`Saved photos/${r.file} (${r.width}x${r.height}): "${r.title}", ${r.license}, ${r.source}.${r.needsCredit ? ' Its credit appears at the end of the site by itself.' : ''}`, r.needsAlt ? `Add what it shows: site.mjs set "${dir}" "alt:${r.file}=…"` : '', ...r.warnings, r.note].filter(Boolean).join('\n'));
}

/** An upright JPEG no larger than needed, without hidden data. */
async function shrink(from, out) { fs.mkdirSync(path.dirname(out), { recursive: true }); const info = fileInfo(from); if (!info.type) throw new UserError(`${path.basename(from)} is not a picture.`); const f = Math.min(1, MAX_SIDE / Math.max(info.width, info.height)); await withBrowser((b) => resizeAll(b, [{ file: from, width: Math.round(info.width * f), type: 'jpeg', quality: 0.88, out }])); return out; }

async function add(args) {
  const dir = project(args, 1); const list = args._.slice(args.project ? 1 : 2).map(abs); if (!dir || !list.length) throw new UserError('Which photos?', 'Example: site.mjs photos add <dir> "C:\\Users\\me\\Pictures\\shop" (a folder or single files)');
  const files = list.flatMap((p) => { if (isDir(p)) return fs.readdirSync(p).filter((f) => PHOTO.test(f) || /\.(heic|heif)$/i.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).map((f) => path.join(p, f)); if (!isFile(p)) throw new UserError(`${p} does not exist.`); return [p]; });
  if (!files.length) throw new UserError('There are no pictures in that folder.', 'JPEG, PNG, WebP, AVIF, SVG and HEIC are understood.');
  const site = readSite(dir); site.photos = { ...(site.photos || {}) }; const added = []; const skipped = []; const jobs = []; const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-add-'));
  fs.mkdirSync(path.join(dir, 'photos'), { recursive: true });
  try {
    for (const [i, src] of files.entries()) {
      try {
        let from = src; const base = slugify(files.length === 1 && args.as ? args.as : path.basename(src, path.extname(src)), 40, 'photo'); if (/\.hei[cf]$/i.test(src) || fileInfo(src).type === 'heic') from = fromHeic(src, path.join(temp, `${i}.jpg`));
        const info = fileInfo(from); if (!info.type) throw new UserError('not a picture'); let same = null;
        if (['svg', 'gif'].includes(info.type) || (Math.max(info.width, info.height) <= MAX_SIDE && info.bytes < 3e6)) try { same = withoutHiddenData(fs.readFileSync(from)); } catch { /* damaged: the browser draws it anew */ }
        const taken = new Set([...fs.readdirSync(path.join(dir, 'photos')), ...jobs.map((j) => path.basename(j.out))]); const ext = same ? info.type : info.type === 'png' ? 'png' : 'jpg'; let name = `${base}.${ext}`; let k = 2; while (taken.has(name)) name = `${base}-${k++}.${ext}`; const out = path.join(dir, 'photos', name);
        if (same) fs.writeFileSync(out, same); else jobs.push({ file: from, width: Math.round(info.width * Math.min(1, MAX_SIDE / Math.max(info.width, info.height))), type: ext === 'png' ? 'png' : 'jpeg', quality: 0.88, out });
        if (args.alt && files.length === 1) site.photos[name] = { ...(site.photos[name] || {}), alt: String(args.alt) }; added.push({ file: name, from: src });
      } catch (e) { skipped.push({ file: src, why: e.message, fix: e.fix || null }); }
    }
    let picture = null;
    if (jobs.length || (args.sheet !== false && added.length > 1)) await withBrowser(async (b) => { await resizeAll(b, jobs); if (args.sheet !== false && added.length > 1) picture = await sheet(b, added.slice(0, 40).map((x) => ({ label: x.file, file: path.join(dir, 'photos', x.file) })), path.join(dir, '.studio', 'pictures', 'photos.png'), { perRow: 5, cell: 260 }); });
    writeSite(dir, site, `${added.length} photo${added.length === 1 ? '' : 's'} added`);
    printResult({ ok: !skipped.length, added: added.map((x) => ({ ...x, ...(({ width, height }) => ({ width, height }))(fileInfo(path.join(dir, 'photos', x.file))) })), skipped, sheet: picture, note: 'Place, camera and other hidden data were removed from the copies. The originals were not changed.' }, args.json, (r) => [...r.added.map((x) => `photos/${x.file} (${x.width}x${x.height})`), ...r.skipped.map((x) => `Skipped ${x.file}: ${x.why}${x.fix ? ` ${x.fix}` : ''}`), r.sheet ? `Sheet: ${r.sheet}` : '', r.note].filter(Boolean).join('\n'));
  } finally { dropFolder(temp); }
}

/** Every photo of the project with its use, and one sheet to look at. */
async function list(args) {
  const dir = project(args, 1); if (!dir) throw new UserError('Which project?', 'Example: site.mjs photos list <dir>');
  const site = readSite(dir); const text = JSON.stringify({ ...site, photos: undefined }); const folder = path.join(dir, 'photos'); const files = isDir(folder) ? fs.readdirSync(folder).filter((f) => PHOTO.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })) : [];
  const out = files.map((f, i) => { const m = site.photos?.[f]; const x = fileInfo(path.join(folder, f)); return { number: i + 1, file: f, width: x.width, height: x.height, used: text.includes(`"${f}"`) || text.includes(`photos/${f}`), alt: (typeof m === 'string' ? m : m?.alt) || null, credit: m?.credit || null }; });
  const picture = files.length && args.sheet !== false ? await withBrowser((b) => sheet(b, out.slice(0, 40).map((x) => ({ label: x.file, file: path.join(folder, x.file) })), path.join(dir, '.studio', 'pictures', 'photos.png'), { perRow: 5, cell: 260 })) : null;
  printResult({ ok: true, photos: out, sheet: picture }, args.json, (r) => (r.photos.length ? [...r.photos.map((x) => `${x.number}. ${x.file} ${x.width}x${x.height}${x.used ? '' : ' (not used)'}${x.alt ? '' : ' (no description yet)'}`), r.sheet ? `Sheet: ${r.sheet}` : ''].filter(Boolean).join('\n') : 'No photos yet. Add some: site.mjs photos add <dir> <folder or files>'));
}

export async function cmdPhotos(args) {
  switch (args._[0]) {
    case 'search': case 'find': return search(args);
    case 'get': case 'use': return get(args);
    case 'add': return add(args);
    case 'list': case 'sheet': return list(args);
    default: throw new UserError(args._[0] ? `Unknown photos command "${args._[0]}".` : 'Say what to do: add, list, search or get.', 'site.mjs photos add <dir> <folder|files> · photos list <dir> · photos search "<what it shows>" [--project <dir>] [--shape tall|wide|square] [--large] · photos get <id> --project <dir> [--as name] [--alt "…"]');
  }
}
