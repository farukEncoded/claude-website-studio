// Small changes in seconds: `set` a word, price, photo, colour or look; `move` a section; `undo` and `redo`.
import fs from 'node:fs';
import path from 'node:path';
import { UserError, clone, isDir, isFile, isPlainObject, nearest, printResult, readJson, writeJson, writeText } from './util.mjs';
import { COMMON, FIELDS, projectDir, readSite, sectionIds, writeSite } from './content.mjs';
import { SECTIONS } from './render.mjs';
import { plain } from './text.mjs';

// ---------------- history: the texts of a project after every change ----------------

const historyDir = (dir) => path.join(dir, '.studio', 'history');
const entryFile = (dir, n) => path.join(historyDir(dir), `${String(n).padStart(4, '0')}.json`);
function snapshot(dir) {
  const files = {}; const add = (rel) => { const f = path.join(dir, rel); if (isFile(f)) files[rel] = fs.readFileSync(f, 'utf8'); };
  add('site.json'); add('custom.css'); for (const d of ['i18n', 'custom']) if (isDir(path.join(dir, d))) for (const f of fs.readdirSync(path.join(dir, d)).sort()) if (/\.(json|html|css|js)$/.test(f)) add(`${d}/${f}`);
  return files;
}
const numbers = (dir) => (isDir(historyDir(dir)) ? fs.readdirSync(historyDir(dir)).map((f) => Number((f.match(/^(\d+)\.json$/) || [])[1])).filter(Boolean).sort((a, b) => a - b) : []);
const pointer = (dir) => { const n = Number(readJson(path.join(historyDir(dir), 'now.json'), {}).at) || 0; const all = numbers(dir); return all.includes(n) ? n : all[all.length - 1] || 0; };
const setPointer = (dir, n) => writeJson(path.join(historyDir(dir), 'now.json'), { at: n });

/** Keep the present state, unless nothing changed. A change after an undo drops what was undone. */
export function remember(dir, label) {
  const files = snapshot(dir); const at = pointer(dir); const last = at ? readJson(entryFile(dir, at), null) : null;
  if (last && JSON.stringify(last.files) === JSON.stringify(files)) return at;
  for (const n of numbers(dir)) if (n > at) fs.rmSync(entryFile(dir, n), { force: true });
  writeJson(entryFile(dir, at + 1), { at: new Date().toISOString(), label: String(label).slice(0, 200), files }); setPointer(dir, at + 1);
  for (const n of numbers(dir).slice(0, -60)) fs.rmSync(entryFile(dir, n), { force: true });
  return at + 1;
}
function restore(dir, n) {
  const e = readJson(entryFile(dir, n)); const now = snapshot(dir);
  for (const rel of Object.keys(now)) if (!(rel in e.files)) fs.rmSync(path.join(dir, rel), { force: true });
  for (const [rel, text] of Object.entries(e.files)) if (now[rel] !== text) writeText(path.join(dir, rel), text);
  setPointer(dir, n); return e;
}

// ---------------- find what "menu.baguette.price" means ----------------

const SITE_KEYS = new Set(['name', 'lang', 'languages', 'url', 'type', 'goal', 'logo', 'notice', 'domain', 'icon', 'business', 'look', 'contact', 'photos', 'nav', 'footer', 'words', 'sample', 'redirects', 'publish', 'description']);
const SHORT = {
  phone: 'contact.phone', whatsapp: 'contact.whatsapp', email: 'contact.email', address: 'contact.address', map: 'contact.map', hours: 'contact.hours', clock: 'contact.clock', style: 'look.style', look: 'look.style', accent: 'look.accent', color: 'look.accent', colour: 'look.accent',
  paper: 'look.paper', ink: 'look.ink', dark: 'look.dark', tint: 'look.tint', motion: 'look.motion', font: 'look.fonts.heading', headingFont: 'look.fonts.heading', textFont: 'look.fonts.body', button: 'nav.button', bar: 'nav.bar', title: 'name',
};
for (const s of ['instagram', 'facebook', 'tiktok', 'youtube', 'linkedin', 'x', 'pinterest', 'github', 'threads', 'telegram']) SHORT[s] = `contact.social.${s}`;
const PAGE_KEYS = new Set(['title', 'description', 'nav', 'hidden', 'private', 'slug']);
const LISTS = ['items', 'groups', 'photos', 'days', 'rows', 'buttons', 'columns'];
const nameOf = (x) => plain(typeof x === 'string' ? x : x?.name || x?.title || x?.q || x?.text || x?.photo || x?.value || '').toLowerCase();

function pageOf(site, slug) { const s = slug === 'home' || !slug ? 'index' : slug; return (site.pages || []).find((p) => (p.slug || 'index') === s || (s === 'index' && p.slug === 'home')); }
function findSection(page, token) { const ids = sectionIds({ sections: page.sections || [] }); const real = (page.sections || []).filter((s) => SECTIONS[s.kind]); const i = ids.indexOf(token); if (i >= 0) return page.sections.indexOf(real[i]); const k = (page.sections || []).findIndex((s) => s.kind === token || s.id === token); return k; }

/** An item of a section by number or by name; looks inside menu groups as well. */
function pickItem(holder, token) {
  if (/^\d+$/.test(token)) { const list = LISTS.find((l) => Array.isArray(holder?.[l])); return list ? { arr: holder[list], key: Number(token) - 1 } : null; }
  const found = []; const collect = (h) => { for (const list of LISTS) if (Array.isArray(h?.[list])) h[list].forEach((x, key) => { found.push({ arr: h[list], key, name: nameOf(x) }); if (isPlainObject(x)) collect(x); }); }; collect(holder);
  return bestName(found, token);
}
/** The whole name counts before a whole word, a whole word before a part. Two that fit equally well: ask, never guess. */
function bestName(list, token) {
  const t = token.toLowerCase(); const words = (n) => n.split(/[^\p{L}\p{N}]+/u);
  for (const fits of [(n) => n === t, (n) => words(n).includes(t) || (t.includes(' ') && n.startsWith(t)), (n) => n.includes(t)]) {
    const hit = list.filter((x) => x.name && fits(x.name)); if (hit.length === 1) return hit[0];
    if (hit.length > 1) throw new UserError(`"${token}" fits ${hit.length} entries.`, `Write more of the name: ${hit.slice(0, 6).map((x) => `"${x.name}"`).join(', ')}`);
  }
  return null;
}

/** Where a path leads: { holder, key, what, page, section }. Unknown words are answered with what is there. */
export function locate(site, text, { page: slug = null } = {}) {
  let t = String(text).trim(); const special = t.match(/^(alt|credit|focus):(.+)$/); site.photos = site.photos || {};
  if (special) { const f = special[2].replace(/^photos\//, ''); const m = site.photos[f]; site.photos[f] = isPlainObject(m) ? m : m ? { alt: m } : {}; return { holder: site.photos[f], key: special[1], what: `${special[1]} of ${f}` }; }
  let page = slug ? pageOf(site, slug) : null; if (slug && !page) throw new UserError(`There is no page "${slug}".`, `Pages: ${(site.pages || []).map((p) => p.slug).join(', ')}`);
  const slash = t.match(/^([a-z0-9-]+)[/:](.*)$/i); if (slash && pageOf(site, slash[1])) { page = pageOf(site, slash[1]); t = slash[2]; }
  let parts = t.split('.').map((x) => x.trim()).filter(Boolean); if (!parts.length) throw new UserError('Nothing to change was named.', 'For example: hero.title="Fresh bread at seven"');
  const own = page || pageOf(site, 'index'); let holder; let section = null; let start = 0;
  const at = (p) => (p ? findSection(p, parts[0]) : -1);
  if (!page && !(at(own) >= 0) && pageOf(site, parts[0]) && parts.length > 1 && (PAGE_KEYS.has(parts[1]) || findSection(pageOf(site, parts[0]), parts[1]) >= 0)) { page = pageOf(site, parts[0]); parts = parts.slice(1); return walkPage(page); }
  if (page) return walkPage(page);
  if (at(own) >= 0) return walkPage(own);
  const others = (site.pages || []).filter((p) => p !== own && at(p) >= 0); if (others.length === 1) return walkPage(others[0]);
  if (others.length > 1) throw new UserError(`"${parts[0]}" is on several pages.`, `Say which: ${others.map((p) => `${p.slug}/${t}`).join(' or ')}`);
  if (parts.length === 1 && SHORT[parts[0]]) parts = SHORT[parts[0]].split('.');
  if (SITE_KEYS.has(parts[0])) { holder = site; return walk(); }
  const words = [...sectionIds({ sections: own?.sections || [] }), ...SITE_KEYS, ...Object.keys(SHORT)]; const near = nearest(parts[0], words);
  throw new UserError(`I do not know what "${parts[0]}" is here.`, `${near.length ? `Did you mean ${near.join(' or ')}? ` : ''}Sections on this page: ${sectionIds({ sections: own?.sections || [] }).join(', ')}`);

  function walkPage(p) {
    page = p; const i = findSection(p, parts[0]);
    if (i < 0) { if (parts.length === 1 && PAGE_KEYS.has(parts[0])) return { holder: p, key: parts[0], what: `${p.slug} › ${parts[0]}`, page: p.slug }; throw new UserError(`The page "${p.slug}" has no section "${parts[0]}".`, `Sections: ${sectionIds({ sections: p.sections || [] }).join(', ')}`); }
    if (parts.length === 1) return { holder: p.sections, key: i, what: `${p.slug} › ${parts[0]}`, page: p.slug, section: parts[0] };
    holder = p.sections[i]; section = parts[0]; start = 1; return walk();
  }
  function walk() {
    for (let i = start; i < parts.length; i++) {
      const last = i === parts.length - 1; let key = parts[i];
      if (Array.isArray(holder)) { if (/^\d+$/.test(key)) key = Number(key) - 1; else { const k = bestName(holder.map((x, n) => ({ key: n, name: nameOf(x) })), key)?.key ?? -1; if (k < 0) throw new UserError(`There is no "${key}" in ${parts.slice(0, i).join('.')}.`, `There is: ${holder.map((x) => nameOf(x)).filter(Boolean).slice(0, 12).join(', ')}`); key = k; } }
      else if (section && !(key in holder) && (/^\d+$/.test(key) || !last)) { const r = pickItem(holder, key); if (r) { holder = r.arr; key = r.key; } else if (/^\d+$/.test(key)) throw new UserError(`"${section}" has no list to count in.`); }
      else if (section && last && !(key in holder)) { const r = [...COMMON, ...(FIELDS[holder.kind] || [])].includes(key) ? null : pickItem(holder, key); if (r) { holder = r.arr; key = r.key; } }
      if (last) return { holder, key, what: parts.join('.'), page: page?.slug, section };
      if (holder[key] === undefined) { if (Array.isArray(holder)) throw new UserError(key < 0 ? `Counting starts at 1: ${parts.slice(0, i).join('.')}.1 is the first entry.` : `${parts.slice(0, i).join('.')} has ${holder.length} entr${holder.length === 1 ? 'y' : 'ies'}.`, `By number or by name: ${holder.map((x, n) => `${n + 1} ${nameOf(x)}`).slice(0, 12).join(', ')}`); holder[key] = {}; }
      if (typeof holder[key] === 'string') { const next = parts[i + 1]; holder[key] = next === 'to' || next === 'text' ? { text: holder[key] } : holder[key]; }
      if (typeof holder[key] !== 'object') throw new UserError(`"${parts.slice(0, i + 1).join('.')}" is a text and has no "${parts[i + 1]}".`);
      holder = holder[key];
    }
    return null;
  }
}

const value = (raw) => { const t = raw.trim(); if (/^[[{]/.test(t)) { try { return JSON.parse(t); } catch { throw new UserError(`This is not valid JSON: ${t.slice(0, 80)}`, 'Put plain words without brackets, or check the quotes.'); } } if (t === 'true' || t === 'false') return t === 'true'; return raw.replace(/\\n/g, '\n').trim(); };
const short = (v) => (v === undefined ? '(nothing)' : typeof v === 'string' ? v.replace(/\s+/g, ' ').slice(0, 90) : JSON.stringify(v).slice(0, 90));

/** One change, "path=value", "path+=value" (add to a list) or "path=" (take away). Changes `site` and says what happened. */
export function applySet(site, expr, options = {}) {
  const m = String(expr).match(/^([^=]+?)(\+?=)([\s\S]*)$/); if (!m) throw new UserError(`"${expr}" is not a change.`, 'Write place=words, for example: hero.title="Fresh bread at seven"');
  const [, where, op, raw] = m; const at = locate(site, where, options); const before = clone(at.holder[at.key]);
  if (op === '+=') {
    let list = at.holder[at.key]; if (isPlainObject(list)) { const name = LISTS.find((l) => Array.isArray(list[l])) || 'items'; list = list[name] ||= []; }
    if (list === undefined) list = at.holder[at.key] = []; if (!Array.isArray(list)) throw new UserError(`${where} is not a list, so nothing can be added to it.`);
    let v = value(raw); if (typeof v === 'string' && v.includes('|') && list.some(isPlainObject)) { const cells = v.split('|').map((x) => x.trim()); const like = Object.keys(list.find(isPlainObject)).filter((k) => typeof list.find(isPlainObject)[k] === 'string'); v = Object.fromEntries(cells.map((c, i) => [like[i] || `text${i}`, c])); }
    list.push(v); return { where: at.what, page: at.page, section: at.section, before: null, after: short(v), added: true };
  }
  const v = raw.trim() === '' ? undefined : value(raw); if (v === undefined && before === undefined) throw new UserError(`There is no ${at.what} that could be taken away.`, 'site.mjs undo <dir> goes back one step, if it was removed a moment ago.');
  if (v === undefined) { if (Array.isArray(at.holder)) at.holder.splice(at.key, 1); else delete at.holder[at.key]; }
  else if (isPlainObject(before) && typeof v === 'string' && ('text' in before || 'to' in before) && at.key === 'button') at.holder[at.key] = { ...before, text: v };
  else at.holder[at.key] = v;
  return { where: at.what, page: at.page, section: at.section, before: before === undefined ? null : short(before), after: v === undefined ? null : short(v), removed: v === undefined };
}

// ---------------- commands ----------------

async function rebuild(dir, args, changes, label, extra = {}) {
  const { buildSite, publicResult, problemLines } = await import('./build.mjs'); let result = null; let pictures = [];
  if (args.build !== false) { result = publicResult(await buildSite(dir)); }
  remember(dir, label);
  if (args.show && result) {
    const { DESK, PHONE, pageSheets, partShot } = await import('./pictures.mjs'); const { withBrowser } = await import('./browser.mjs'); const { serve } = await import('./serve.mjs'); const s = await serve(path.join(dir, 'docs')); const out = path.join(dir, '.studio', 'pictures');
    try {
      await withBrowser(async (b) => {
        const parts = [...new Map(changes.filter((c) => c.section && !(c.removed && !c.where.includes('.'))).map((c) => [`${c.page}#${c.section}`, c])).values()].slice(0, 3);
        for (const c of parts) pictures.push(await partShot(b, `${s.url}${c.page || 'index'}.html`, `#${c.section}`, path.join(out, `changed-${c.page}-${c.section}`), { sizes: [['computer', DESK], ['phone', PHONE]] }));
        if (!parts.length) pictures.push(...(await pageSheets(b, `${s.url}${changes[0]?.page || 'index'}.html`, path.join(out, changes[0]?.page || 'index'))).files);
      });
    } finally { await s.close(); }
  }
  if (result && !result.ok) process.exitCode = 2;
  printResult({ ok: result ? result.ok : true, changes, ...extra, built: Boolean(result), start: result?.start || null, problems: result?.problems || [], pictures, undo: `site.mjs undo "${dir}"` }, args.json, (r) => [...r.changes.map((c) => (c.says ? c.says : c.removed ? `Removed ${c.where} (was: ${c.before})` : c.added ? `Added to ${c.where}: ${c.after}` : `${c.where}: ${c.before ?? '(nothing)'} → ${c.after}`)), r.built ? `Built: ${r.start}` : 'Saved, not built yet.', r.problems.length ? problemLines(r.problems) : '', ...r.pictures.map((p) => `Picture: ${p}`)].filter(Boolean).join('\n'));
}

export async function cmdSet(args) {
  const [where, ...exprs] = args._; const dir = projectDir(where); if (!exprs.length) throw new UserError('What should change?', 'Example: site.mjs set <dir> "hero.title=Fresh bread at seven" "menu.baguette.price=$3.40" accent=#1F6F5C --show');
  const site = readSite(dir); remember(dir, 'before a change'); const changes = exprs.map((e) => applySet(site, e, { page: args.page || null }));
  writeSite(dir, site); await rebuild(dir, args, changes, exprs.join(' · '));
}

export async function cmdMove(args) {
  const [where, named, how, other] = args._; const dir = projectDir(where); const site = readSite(dir); const cut = String(named || '').match(/^([a-z0-9-]+)[./:#]([a-z0-9-]+)$/i); const page = pageOf(site, args.page || (cut && pageOf(site, cut[1]) ? cut[1] : 'index')); const what = cut && pageOf(site, cut[1]) ? cut[2] : named; if (!page) throw new UserError(`There is no page "${args.page}".`);
  const ids = () => sectionIds({ sections: page.sections }).join(', '); const from = what ? findSection(page, what) : -1; if (from < 0) throw new UserError(what ? `This page has no section "${what}".` : 'Which section should move?', `Sections: ${ids()}. Example: site.mjs move <dir> menu after hero`);
  remember(dir, 'before a move'); const [s] = page.sections.splice(from, 1); let to;
  if (how === 'first' || how === 'last') to = how === 'first' ? 0 : page.sections.length;
  else if (how === 'up' || how === 'down') to = Math.min(page.sections.length, Math.max(0, from + (how === 'up' ? -1 : 1)));
  else if (['before', 'after'].includes(how) && other) { const i = findSection(page, other); if (i < 0) throw new UserError(`This page has no section "${other}".`, `Sections: ${ids()}`); to = how === 'before' ? i : i + 1; } else throw new UserError('Move it where?', 'Use: before <section>, after <section>, up, down, first or last');
  page.sections.splice(to, 0, s); writeSite(dir, site); await rebuild(dir, args, [{ where: `${page.slug} › ${what}`, before: `place ${from + 1}`, after: `place ${to + 1}`, page: page.slug }], `move ${what} ${how} ${other || ''}`.trim());
}

export async function cmdUndo(args) {
  const dir = projectDir(args._[0]); const forward = Boolean(args.redo); remember(dir, 'changes by hand'); const all = numbers(dir); const at = pointer(dir);
  if (args.list) return printResult({ ok: true, now: at, steps: all.map((n) => { const e = readJson(entryFile(dir, n)); return { n, at: e.at, label: e.label, now: n === at }; }).reverse() }, args.json, (r) => r.steps.map((s) => `${s.now ? '→' : ' '} ${s.n}  ${new Date(s.at).toLocaleString('sv-SE').slice(0, 16)}  ${s.label}`).join('\n'));
  const to = args.to ? Number(args.to) : all[all.indexOf(at) + (forward ? 1 : -1)]; if (!to || !all.includes(to)) throw new UserError(forward ? 'There is nothing to redo.' : 'There is nothing older to go back to.', 'site.mjs undo <dir> --list shows every step');
  const label = readJson(entryFile(dir, forward ? to : at)).label; restore(dir, to);
  await rebuild(dir, args, [{ where: 'site', says: forward ? `Done again: ${label}` : args.to ? `Back to step ${to}` : `Taken back: ${label}` }], 'undo', { step: to });
}
