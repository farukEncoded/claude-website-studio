// `site compare`: what the old website had and the new one does not. Run it before the new one replaces the old one.
import fs from 'node:fs';
import path from 'node:path';
import { UserError, isDir, isFile, printResult, readJson } from './util.mjs';
import { prepare, projectDir, readSite, sectionIds } from './content.mjs';
import { digitsOf, factsIn, minutes } from './context.mjs';
import { hasSource } from './words.mjs';

const STOP = new Set('the and for with our your you are this that from have has was were will can all about home page welcome more here und der die das mit für von ein eine ist les des une pour avec dans los las una con por para del'.split(' '));
const words = (s) => [...new Set(String(s).toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !STOP.has(w)))];
const stem = (w) => (w.length > 5 ? w.slice(0, 5) : w);
/** How much of `a` is found in `b`, 0 to 1. */
const share = (a, b) => { const x = words(a).map(stem); if (!x.length) return 1; const y = new Set(words(b).map(stem)); return x.filter((w) => y.has(w)).length / x.length; };
/** How alike two short names are ("about-us" and "About us" are the same), 0 to 1. */
const parts = (s) => [...new Set(String(s).toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1).map(stem))];
const alike = (a, b) => { const x = parts(a); const y = parts(b); return x.length && y.length ? (2 * x.filter((w) => y.includes(w)).length) / (x.length + y.length) : 0; };
/** Words of old addresses, and the kinds of sections that answer them. */
const MEANS = [[/contact|kontakt|contacto|anfahrt|location|direction|find-us|hours|standort/i, ['contact', 'visit']], [/price|preis|precio|tarif|rates|menu|speise|carta/i, ['menu', 'plans', 'table']], [/service|leistung|servicio|offer|angebot|product/i, ['features', 'cards', 'menu']], [/galler|photo|foto|portfolio|work|project/i, ['gallery', 'cards']], [/team|staff|people/i, ['people']], [/about|history|story|ueber|uber|nosotros|propos/i, ['story', 'people']], [/faq|question|help|frage/i, ['faq']], [/book|reserv|appoint|termin/i, ['contact', 'visit', 'cta']], [/event|program|schedule|dates|termine/i, ['schedule']]];
const GENERIC = /^(contact( us)?|kontakt|contacto|home|welcome|about( us)?|services?|products?|gallery|prices?|menu|news|links?|impressum|imprint|privacy( policy)?)$/i;
const strip = (html) => html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<\/(p|div|li|h\d|tr|dd|dt|td|th|section|summary)>|<br>/g, '\n').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ');

/** The finished pages: { slug, title, text, links, form }. */
function newPages(dir, site) {
  return site.pages.map((p) => { const f = path.join(dir, 'docs', `${p.slug}.html`); if (!isFile(f)) throw new UserError('The new website is not built yet.', `site.mjs build "${dir}"`); const html = fs.readFileSync(f, 'utf8'); return { slug: p.slug, title: p.title, nav: p.nav, sections: sectionIds(p).map((id, i) => ({ id, kind: p.sections[i]?.kind, names: [id, p.sections[i]?.title, p.sections[i]?.nav].filter(Boolean) })), text: strip(html), links: [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&')), form: /<form/.test(html) }; });
}
const oldFile = (u) => { const p = new URL(u).pathname.replace(/^\//, ''); return p === '' ? 'index.html' : p; };

export function compare(old, pages, site) {
  const missing = []; const add = (kind, what, where, fix) => missing.push({ kind, what, where, fix }); const text = pages.map((p) => p.text).join('\n'); const links = pages.flatMap((p) => p.links); const f = old.facts || {}; const numbers = `${text} ${links.join(' ')}`; const has = digitsOf(numbers.replace(/[\s()./-]/g, '')); const times = minutes(text);
  const inOld = (s) => (old.pages || []).filter((p) => isFile(p.file) && fs.readFileSync(p.file, 'utf8').includes(s)).map((p) => p.title || p.name).slice(0, 2).join(', ');
  for (const x of [...(f.phones || []), ...(f.whatsapp || [])]) if (!has.includes(digitsOf(x).slice(-7))) add('phone', x, inOld(x), 'Is this number still used? Then it belongs on the new website.');
  for (const x of f.emails || []) if (!numbers.toLowerCase().includes(x)) add('email', x, inOld(x), 'Ask whether this address is still used.');
  for (const x of f.addresses || []) if (share(x, text) < 0.6) add('address', x, '', 'Put the address into contact.address.');
  for (const x of f.hours || []) { const t = [...minutes(x)]; if (t.length && t.some((m) => !times.has(m))) add('hours', x, inOld(x), 'Different from the new website. Ask which times are right.'); }
  const social = links.map((l) => { try { const u = new URL(l); return `${u.host.replace(/^www\./, '')}${u.pathname.replace(/\/$/, '')}`.toLowerCase(); } catch { return ''; } }); for (const [n, l] of Object.entries(f.social || {})) { const u = new URL(l); if (!social.includes(`${u.host.replace(/^www\./, '')}${u.pathname.replace(/\/$/, '')}`.toLowerCase())) add('social', `${n}: ${l}`, '', `site.mjs set <dir> ${n}=${l}`); }
  for (const d of f.files || []) { const name = decodeURIComponent(new URL(d.href).pathname.split('/').pop()); if (!links.some((l) => decodeURIComponent(l).endsWith(name)) && share(d.text || name, text) < 0.99) add('document', `${d.text || name} (${name})`, d.href, 'Put the file into files/ and link to it, or show its content as a section.'); }
  const priced = []; for (const p of old.pages || []) if (isFile(p.file)) for (const l of fs.readFileSync(p.file, 'utf8').split('\n')) { const got = factsIn(l).prices; if (got.length && l.length < 200 && got.some((x) => !hasSource(x, text))) priced.push({ what: l.replace(/^- /, '').trim(), where: p.title }); } for (const x of priced.slice(0, 25)) add('price', x.what, x.where, 'Ask whether it changed, or add it.');
  if ((old.pages || []).some((p) => p.forms?.length) && !pages.some((p) => p.form) && !links.some((l) => /wa\.me|^mailto:/.test(l))) add('form', `A form with: ${old.pages.flatMap((p) => p.forms || []).flatMap((x) => x.fields).slice(0, 8).join(', ')}`, '', 'Add a contact section, or a WhatsApp button.');
  for (const l of old.otherLanguages || []) if (l.slice(0, 2) !== String(site.lang).slice(0, 2) && !(site.languages || []).some((x) => x.slice(0, 2) === l.slice(0, 2)) && l.slice(0, 2) !== String(old.language || '').slice(0, 2)) add('language', l, '', 'site.mjs translate <dir> <language>');
  // Topics: the headings of the old pages, and where each old page could lead now.
  const redirects = {}; const topics = [];
  for (const p of old.pages || []) {
    const body = isFile(p.file) ? fs.readFileSync(p.file, 'utf8') : p.title; for (const h of [...new Set(p.headings || [])]) if (!GENERIC.test(h.trim()) && words(h).length && share(h, text) < 0.5) topics.push({ kind: 'topic', what: h, where: p.title, fix: 'Is it still true and useful? Then write a line or a section about it.' });
    const path0 = oldFile(p.url); const same = pages.find((x) => `${x.slug}.html` === path0 || (x.slug === 'index' && path0 === 'index.html')); if (same) continue; const names = [p.name, String(p.title).split(/\s[|·–-]\s/)[0]]; let best = { s: 0, to: 'index' }; const offer = (s, to) => { if (s > best.s) best = { s, to }; };
    for (const n of pages) { for (const a of names) for (const b of [n.slug, n.nav, n.title].filter(Boolean)) offer(alike(a, b) + 0.01, n.slug); for (const x of n.sections) for (const a of names) for (const b of x.names) offer(alike(a, b), `${n.slug}#${x.id}`); }
    if (best.s < 0.5) { best = { s: 0, to: 'index' }; const kinds = MEANS.find(([r]) => names.some((x) => r.test(x)))?.[1] || []; for (const [i, kind] of kinds.entries()) for (const n of pages) for (const x of n.sections) if (x.kind === kind) offer(1 - i / 10, `${n.slug}#${x.id}`); if (!best.s) for (const n of pages) offer(share(body.slice(0, 4000), n.text), n.slug); }
    redirects[path0] = best.to;
  }
  return { missing: [...missing, ...topics.slice(0, 20)], redirects };
}

export async function cmdCompare(args) {
  const dir = projectDir(args._[0]); const { site } = prepare(readSite(dir), dir); const base = args.with ? path.resolve(String(args.with)) : path.join(dir, '.studio', 'context');
  const files = isFile(base) ? [base] : isFile(path.join(base, 'context.json')) ? [path.join(base, 'context.json')] : isDir(base) ? fs.readdirSync(base).map((d) => path.join(base, d, 'context.json')).filter(isFile) : []; const old = files.map((f) => readJson(f, null)).filter((c) => c?.kind === 'website');
  if (!old.length) throw new UserError('Nothing was read from an old website yet.', `site.mjs context <address> --out "${dir}"`);
  const { buildSite } = await import('./build.mjs'); await buildSite(dir); const pages = newPages(dir, site); const r = old.map((o) => ({ address: o.address, ...compare(o, pages, site) })); const done = Object.keys(site.redirects || {}); const redirects = Object.assign({}, ...r.map((x) => x.redirects)); for (const k of done) delete redirects[k]; const all = r.flatMap((x) => x.missing);
  if (args.redirects && Object.keys(redirects).length) { const { writeSite } = await import('./content.mjs'); const { remember } = await import('./revise.mjs'); const raw = readSite(dir); raw.redirects = { ...redirects, ...(raw.redirects || {}) }; remember(dir, 'before redirects'); writeSite(dir, raw); await buildSite(dir); remember(dir, 'redirects'); }
  printResult({ ok: !all.some((m) => m.kind !== 'topic'), old: r.map((x) => x.address), missing: all, redirects, redirectsSaved: Boolean(args.redirects), note: 'Old addresses keep working when the new site gets the same domain: site.mjs compare <dir> --redirects' }, args.json, (x) => [
    x.missing.length ? `The old website had this, the new one does not:\n${x.missing.map((m) => `  - ${m.kind}: ${m.what}${m.where ? `  [${m.where}]` : ''}\n      → ${m.fix}`).join('\n')}` : 'Nothing important is missing.',
    Object.keys(x.redirects).length ? `${x.redirectsSaved ? 'Old addresses now lead to' : 'Old addresses could lead to'}:\n${Object.entries(x.redirects).map(([a, b]) => `  - ${a} → ${b}`).join('\n')}${x.redirectsSaved ? '' : `\nTo keep them working: site.mjs compare "${dir}" --redirects`}` : ''].filter(Boolean).join('\n'));
}
