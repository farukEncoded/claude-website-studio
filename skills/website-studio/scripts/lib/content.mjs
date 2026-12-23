// Reads site.json and says in plain words what is wrong with it: unknown parts, links to nowhere, missing photos.
import fs from 'node:fs';
import path from 'node:path';
import { UserError, isDir, isFile, isPlainObject, loadPreset, nearest, writeText } from './util.mjs';
import { SECTIONS, digits, hoursFrom, pageFile } from './render.mjs';

export const siteFile = (dir) => path.join(dir, 'site.json');

/** The project folder: given as folder or as site.json, or the current folder. */
export function projectDir(arg) {
  const p = path.resolve(arg || '.'); const dir = path.basename(p) === 'site.json' ? path.dirname(p) : p;
  if (!isDir(dir)) throw new UserError(`There is no folder ${dir}.`, 'Start one with: site.mjs new "<name>"');
  if (!isFile(siteFile(dir))) throw new UserError(`${dir} has no site.json, so it is not a Website Studio project.`, 'Start one with: site.mjs new "<name>" — or, for an existing website or app, use: site.mjs check <address>');
  return dir;
}

export function readSite(dir) {
  const file = siteFile(dir); const text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  try { return JSON.parse(text); } catch (e) {
    const at = Number((e.message.match(/position (\d+)/) || [])[1]); const line = Number.isFinite(at) ? text.slice(0, at).split('\n').length : null;
    throw new UserError(`site.json is not valid JSON${line ? ` (around line ${line})` : ''}: ${e.message.replace(/ in JSON at.*/, '')}`, line ? `Look at: ${text.split('\n').slice(Math.max(0, line - 2), line + 1).map((l) => l.trim()).join(' ⏎ ').slice(0, 200)}` : 'Check for a missing comma or quote. `site.mjs undo` brings back the last working version.');
  }
}

/** Save site.json: photos without empty entries, small things on one line, so it stays pleasant to read and to edit. */
export function writeSite(dir, site) {
  for (const [k, v] of Object.entries(site.photos || {})) if (isPlainObject(v)) { for (const f of Object.keys(v)) if (v[f] === undefined || v[f] === '') delete v[f]; if (!Object.keys(v).length) delete site.photos[k]; }
  writeText(siteFile(dir), `${tidy(site)}\n`);
}
/** JSON with short objects and lists kept on one line. */
export function tidy(v, pad = '', room = 150) {
  const one = JSON.stringify(v); if (v === null || typeof v !== 'object') return one; if (!pad ? !Object.keys(v).length : one.length + pad.length < room && !/\{.*\{.*\{/.test(one)) return flat(v);
  const inner = `${pad}  `; const rows = Array.isArray(v) ? v.map((x) => inner + tidy(x, inner, room)) : Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => `${inner}${JSON.stringify(k)}: ${tidy(x, inner, room)}`);
  return rows.length ? (Array.isArray(v) ? `[\n${rows.join(',\n')}\n${pad}]` : `{\n${rows.join(',\n')}\n${pad}}`) : one;
}
const flat = (v) => (v === null || typeof v !== 'object' ? JSON.stringify(v) : Array.isArray(v) ? `[${v.map(flat).join(', ')}]` : !Object.keys(v).length ? '{}' : `{ ${Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => `${JSON.stringify(k)}: ${flat(x)}`).join(', ')} }`);

/** Fields each kind of section understands (besides kind, id, tone, layout, class, nav, label, title, text, button, buttons). */
export const COMMON = ['kind', 'id', 'tone', 'layout', 'class', 'nav', 'label', 'title', 'text', 'button', 'button2', 'buttons', 'note'];
export const FIELDS = {
  hero: ['photo'], features: ['items'], story: ['photo', 'side', 'caption'], steps: ['items'], menu: ['groups', 'items'], plans: ['items'], gallery: ['photos'], quote: ['items', 'by', 'role', 'photo', 'source'], faq: ['items'],
  visit: ['photo'], contact: ['form', 'hours'], cta: [], stats: ['items'], people: ['items'], cards: ['items'], video: ['items', 'file', 'url', 'to', 'poster', 'shape', 'captions'], logos: ['items'], schedule: ['days', 'items'],
  code: ['items', 'code', 'name'], table: ['columns', 'rows'], text: [], links: ['items'], custom: ['file', 'html', 'bare'],
};
/** What an entry of a section understands, and a group of entries. */
export const ENTRY = {
  features: ['title', 'text', 'photo', 'to', 'more'], cards: ['title', 'text', 'photo', 'price', 'meta', 'to'], menu: ['name', 'title', 'text', 'price', 'tags'], plans: ['title', 'price', 'per', 'text', 'points', 'featured', 'tag', 'button'], gallery: ['photo', 'text'], people: ['name', 'title', 'role', 'text', 'photo'],
  quote: ['text', 'by', 'role', 'source', 'photo'], stats: ['value', 'text', 'source', 'sourceName'], steps: ['title', 'text'], schedule: ['time', 'title', 'who', 'place', 'text'], faq: ['q', 'a', 'title', 'text'], links: ['title', 'text', 'to'], logos: ['name', 'logo', 'to'], video: ['title', 'file', 'url', 'to', 'poster', 'shape', 'captions'], code: ['title', 'text', 'code'],
};
export const GROUP = { menu: ['title', 'text', 'photo', 'items'], schedule: ['title', 'items'] };
const NEEDS = { features: 'items', steps: 'items', plans: 'items', gallery: 'photos', faq: 'items', stats: 'items', people: 'items', cards: 'items', logos: 'items', links: 'items', table: 'rows' };

/** Does a section say or show anything yet? */
const written = (v, key = '') => (v == null || typeof v === 'boolean' ? false : Array.isArray(v) ? v.some((x) => written(x, key)) : isPlainObject(v) ? Object.entries(v).some(([k, x]) => !k.startsWith('$') && !['kind', 'id', 'nav', 'to', 'form', 'layout', 'tone'].includes(k) && written(x, k)) : String(v).trim() !== '');

/** Missing things that can be filled in without guessing, and what is wrong. Never changes the file itself. */
export function prepare(site, dir) {
  const problems = []; const say = (level, where, what, fix) => problems.push({ level, where, what, fix });
  if (!isPlainObject(site)) throw new UserError('site.json must be an object: { "name": …, "pages": [ … ] }.');
  const s = { ...site, contact: { ...(site.contact || {}) }, look: site.look || {}, photos: { ...(site.photos || {}) } };
  if (s.contact.hours && !(Array.isArray(s.contact.hours) && s.contact.hours.every(isPlainObject))) { const rows = typeof s.contact.hours === 'string' ? hoursFrom(s.contact.hours) : null; if (rows) s.contact.hours = rows; else { say('error', 'contact.hours', 'These opening hours cannot be read.', 'Write them like "mon-fri 7:00-18:00, sat 8:00-13:00, sun closed", or as a list: [{ "days": "mon-fri", "open": "7:00", "close": "18:00" }]'); delete s.contact.hours; } }
  if (!s.name) { say('error', 'site', 'The site has no name.', 'Set "name".'); s.name = 'My site'; }
  s.lang = String(s.lang || 'en'); let locale; try { locale = new Intl.Locale(s.lang); } catch { throw new UserError(`"${s.lang}" is not a language code.`, 'Use for example "en", "es" or "pt-BR".'); }
  s.locale = locale;
  if (site.sections && !site.pages) s.pages = [{ slug: 'index', title: s.name, description: site.description, sections: site.sections }];
  s.pages = (s.pages || []).map((p) => ({ ...p, slug: p.slug === 'home' || !p.slug ? 'index' : p.slug, sections: p.sections || [] }));
  if (!s.pages.length) say('error', 'site', 'The site has no pages yet.', 'Add "pages": [ { "slug": "index", "title": …, "sections": [ … ] } ].');
  const seen = new Set();
  for (const p of s.pages) {
    const at = p.slug;
    if (!/^[a-z0-9][a-z0-9-]*$/.test(p.slug)) say('error', at, `"${p.slug}" cannot be a page address.`, 'Use small letters, digits and hyphens, for example "about-us".');
    if (seen.has(p.slug)) say('error', at, `Two pages have the address "${p.slug}".`, 'Give each page its own slug.'); seen.add(p.slug);
    if (!p.title) { say('warning', at, 'This page has no title (shown in the browser tab and in search results).', 'Set "title".'); p.title = s.name; }
    if (!p.description && !p.hidden) say('warning', at, 'This page has no description for search results and shared links.', 'Set "description": one sentence of 70 to 160 letters.');
    if (!p.sections.length) say('warning', at, 'This page is empty.', 'Add sections.');
    for (const [i, x] of p.sections.entries()) {
      const where = `${at} › ${x.kind || i + 1}`;
      if (!SECTIONS[x.kind]) { const near = nearest(x.kind || '', Object.keys(SECTIONS)); say('error', where, `There is no section called "${x.kind}".`, `${near.length ? `Did you mean ${near[0]}? ` : ''}All: ${Object.keys(SECTIONS).join(', ')}`); continue; }
      // A description written next to its photo counts as well.
      const described = (o) => { if (typeof o?.photo !== 'string' || typeof o.alt !== 'string') return; const f = o.photo.replace(/^photos\//, ''); const m = s.photos[f]; if (typeof m !== 'string' && m?.alt === undefined) s.photos[f] = { ...(m || {}), alt: o.alt }; };
      const known = [...COMMON, ...FIELDS[x.kind], ...(x.photo ? ['alt'] : [])]; described(x); const odd = Object.keys(x).filter((k) => !known.includes(k) && !k.startsWith('$'));
      if (odd.length) say('warning', where, `"${odd.join('", "')}" is not used by this section.`, `It understands: ${FIELDS[x.kind].concat(['label', 'title', 'text', 'button']).join(', ')}`);
      if (x.$write && !['visit', 'custom'].includes(x.kind) && !written(x)) { say('error', where, 'This section is not written yet.', `${x.$write} Or remove the section.`); x.$empty = true; continue; }
      const need = NEEDS[x.kind]; if (need && !(Array.isArray(x[need]) && x[need].length)) say('error', where, `This section has no ${need} yet, so it would be empty.`, `Fill "${need}" or remove the section.`);
      const blank = (x.items || []).filter((i) => !written(i)).length; if (blank && x.items.length) say('error', where, `${blank} of ${x.items.length} entries of this section ${blank > 1 ? 'are' : 'is'} still empty.`, 'Write them, or take them out.');
      const strange = new Set(); const understands = (list, fields) => { if (Array.isArray(list) && fields) for (const e of list.filter(isPlainObject)) { described(e); for (const k of Object.keys(e)) if (!fields.includes(k) && !k.startsWith('$') && !(k === 'alt' && e.photo)) strange.add(k); } };
      const groups = [].concat((GROUP[x.kind] && (x.groups || x.days)) || []).filter(isPlainObject); understands(groups, GROUP[x.kind]); for (const g of [x, ...groups]) understands(g.items, ENTRY[x.kind]); understands(x.photos, ENTRY[x.kind]);
      if (strange.size) say('warning', where, `"${[...strange].join('", "')}" is not used by the entries of this section, so it does not reach the page.`, `An entry understands: ${ENTRY[x.kind].join(', ')}${groups.length ? `. A group: ${GROUP[x.kind].join(', ')}` : ''}`);
      if (x.tone && !['plain', 'tint', 'accent', 'dark'].includes(x.tone)) say('error', where, `"${x.tone}" is not a background.`, 'Use plain, tint, accent or dark.');
      if (x.kind === 'hero' && x.layout && !['split', 'cover', 'banner', 'type'].includes(x.layout)) say('error', where, `"${x.layout}" is not a layout for the first screen.`, 'Use split, cover, banner or type.');
      if (['cover', 'split', 'banner'].includes(x.layout) && x.kind === 'hero' && !x.photo) say('warning', where, `The layout "${x.layout}" needs a photo.`, 'Add "photo" or use layout "type".');
    }
  }
  if (!s.pages.some((p) => p.slug === 'index') && s.pages.length) { say('error', 'site', 'No page has the address "index", so the site has no start page.', 'Give the first page "slug": "index".'); }
  return { site: s, problems };
}

/** Turns "menu", "#visit", "whatsapp", "phone", "email", "map", "https://…", "files/x.pdf" into an address. */
export function linker({ site, dir, lang, main, page, up, problem, useFile }) {
  const k = site.contact || {}; const prefix = lang === main ? '' : `${lang}/`;
  const here = (file) => { const target = `${prefix}${file}`; return lang === main ? `${up}${target}` : file; };
  const out = (href) => { let host = ''; try { host = new URL(href).host.replace(/^www\./, ''); } catch { /* not a web address */ } return { href, host, attrs: ' rel="noopener"' }; };
  return (to, where = 'link') => {
    const t = String(to ?? '').trim(); if (!t) { problem('error', where, 'A button or link has no target.', 'Set "to": a page, #section, phone, whatsapp, email, map or a web address.'); return null; }
    const need = (field, what) => { problem('error', where, `A link points to ${what}, but contact.${field} is empty.`, `Fill contact.${field} or change the link.`); return null; };
    if (t === 'phone') return k.phone ? { href: `tel:${digits(k.phone)}` } : need('phone', 'the phone number');
    if (t === 'whatsapp') {
      const nr = digits(k.whatsapp === true ? k.phone : k.whatsapp).replace(/^\+|^00/, ''); if (!nr) return need('whatsapp', 'WhatsApp');
      if (nr.startsWith('0')) problem('error', where, `The WhatsApp number ${k.whatsapp} has no country code.`, 'Write it like +44 7700 900123.');
      return { href: `https://wa.me/${nr}${k.whatsappText ? `?text=${encodeURIComponent(k.whatsappText)}` : ''}`, attrs: ' rel="noopener"' };
    }
    if (t === 'email') return k.email ? { href: `mailto:${k.email}` } : need('email', 'the email address');
    if (t === 'map') return k.map ? out(k.map) : k.address ? out(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(String(k.address).replace(/\s*\n\s*/g, ', '))}`) : need('address', 'the address');
    if (/^(https?:)?\/\//i.test(t)) return out(t.startsWith('//') ? `https:${t}` : t);
    if (/^(mailto|tel|sms):/i.test(t)) return { href: t };
    if (/^[a-z][a-z0-9+.-]*:/i.test(t)) { problem('error', where, `"${t}" is not an address a website can use.`, 'Use https://, a page, or a file in files/.'); return null; }
    if (/^(files|photos)\//.test(t)) { const f = useFile(t); return f ? { href: f } : null; }
    const [name, hash] = t.replace(/\.html(?=#|$)/, '').split('#'); const elsewhere = !name && hash && hash !== 'top' && !sectionIds(page).includes(hash) ? site.pages.find((p) => sectionIds(p).includes(hash)) || site.pages.find((p) => p.slug === hash) : null;
    if (elsewhere) return { href: `${here(pageFile(elsewhere))}${sectionIds(elsewhere).includes(hash) ? `#${hash}` : ''}` };
    const target = name ? site.pages.find((p) => p.slug === (name === 'home' ? 'index' : name.replace(/^\/|\/$/g, ''))) : page;
    if (!target) { const near = nearest(name, site.pages.map((p) => p.slug)); problem('error', where, `A link points to "${t}", but there is no such page.`, `Pages: ${site.pages.map((p) => p.slug).join(', ')}${near.length ? `. Did you mean ${near[0]}?` : ''}`); return null; }
    if (hash !== undefined && hash !== 'top' && !sectionIds(target).includes(hash)) { const ids = sectionIds(target); const near = nearest(hash, ids); problem('error', where, `A link points to "#${hash}", but ${target === page ? 'this page' : `the page "${target.slug}"`} has no such section.`, `Sections: ${ids.map((x) => `#${x}`).join(', ')}${near.length ? `. Did you mean #${near[0]}?` : ''}`); return null; }
    return { href: `${target === page && hash ? '' : here(pageFile(target))}${hash ? `#${hash}` : ''}` };
  };
}
export function sectionIds(page) { const used = new Set(); return page.sections.filter((s) => SECTIONS[s.kind]).map((s) => { let id = s.id || s.kind; let k = 2; while (used.has(id)) id = `${s.id || s.kind}-${k++}`; used.add(id); return id; }); }

// ---------------- words in other languages ----------------

export const uiWords = (lang) => { const t = loadPreset('strings'); const base = String(lang).toLowerCase(); const row = t.languages[base] || t.languages[base.split('-')[0]]; const all = {}; t.keys.forEach((k, i) => { all[k] = (row || t.languages.en)[i]; }); return { words: all, known: Boolean(row) }; };
export const langInfo = (lang) => { const t = loadPreset('languages').languages; const base = String(lang).toLowerCase(); return t[base] || t[base.split('-')[0]] || { name: lang, native: (() => { try { return new Intl.DisplayNames([lang], { type: 'language' }).of(lang); } catch { return lang; } })() }; };
export function isRtl(lang) { const i = langInfo(lang); if (i.rtl) return true; try { const l = new Intl.Locale(lang); const t = l.getTextInfo?.() || l.textInfo; return t?.direction === 'rtl'; } catch { return false; } }

/** Has it words to translate? A price like "12 EUR", a time or a number has none. */
export const hasWords = (t) => /\p{L}/u.test(t) && !/^[\s\d.,:+\-–/%$€£¥₹৳₺₽₩₫₪₦]*(?:[A-Z]{2,3}|A?U?S?\$|Tk\.?|Rs\.?|kr\.?|zł|Kč|Ft|lei|лв\.?|₽)?[\s\d.,:+\-–/%$€£¥₹৳₺₽₩₫₪₦]*$/u.test(t);

const SKIP = new Set(['kind', 'id', 'tone', 'layout', 'class', 'photo', 'photos', 'file', 'to', 'slug', 'url', 'code', 'side', 'shape', 'poster', 'captions', 'logo', 'form.via', 'via', 'lang', 'featured', 'source', 'bare', 'html', 'open', 'close', 'closed', 'hidden', 'type', 'required', 'focus', 'credit', 'fields']);   // form fields: below, only what people read
/** Every text a visitor can read, once, in the order of the pages. Used for translations and for the word check. */
export function siteTexts(site) {
  const out = new Map(); const add = (v, where) => { const t = String(v).trim(); if (hasWords(t) && !out.has(t)) out.set(t, where); };
  const walk = (v, where, key) => { if (v == null || typeof v === 'boolean') return; if (Array.isArray(v)) { v.forEach((x) => walk(x, where, key)); return; } if (isPlainObject(v)) { for (const [k, x] of Object.entries(v)) if (!SKIP.has(k) && !k.startsWith('$')) walk(x, where, k); return; } if (typeof v === 'string') add(v, where); };
  add(site.name, 'site'); if (site.notice) walk(site.notice.text || (typeof site.notice === 'string' ? site.notice : ''), 'notice');
  if (site.nav) walk({ links: site.nav.links, button: site.nav.button }, 'menu');
  for (const p of site.pages) { add(p.title, p.slug); if (p.nav) add(p.nav, p.slug); if (p.description) add(p.description, p.slug); for (const s of p.sections) { walk(s, `${p.slug} › ${s.kind}`); if (Array.isArray(s.photos)) for (const x of s.photos) if (x?.text) add(x.text, `${p.slug} › ${s.kind}`); if (s.form && isPlainObject(s.form)) (s.form.fields || []).forEach((f) => { if (typeof f === 'object') { if (f.label) add(f.label, 'form'); (f.options || []).forEach((o) => add(o, 'form')); } }); } }
  const k = site.contact || {}; if (k.address) add(k.address, 'contact'); if (k.hoursNote) add(k.hoursNote, 'contact'); for (const x of k.hours || []) { if (x.text) add(x.text, 'contact'); }
  if (site.footer) walk({ text: site.footer.text, small: site.footer.small, links: site.footer.links }, 'footer');
  for (const [f, m] of Object.entries(site.photos || {})) { const alt = typeof m === 'string' ? m : m?.alt; if (alt) add(alt, `photo ${f}`); }
  return out;
}
