// Reads the words of a website the way a careful editor would: placeholders, claims nobody can back up, reviews without
// a source, worn-out phrases, buttons that say nothing. It reports; it never rewrites.
import fs from 'node:fs';
import path from 'node:path';
import { isDir, isFile, isPlainObject, printResult } from './util.mjs';
import { projectDir, prepare, readSite, siteTexts } from './content.mjs';
import { digits } from './render.mjs';
import { plain } from './text.mjs';

// English only; other languages get the checks for placeholders, numbers, length and repetition.
const WORN = [
  'welcome to our website', 'welcome to our site', 'look no further', 'one-stop', 'one stop shop', 'game changer', 'game-changer', 'next level', 'next-level', 'unlock the', 'unlock your', 'unleash', 'elevate your', 'supercharge', 'revolutioniz', 'revolutionary', 'cutting-edge', 'cutting edge', 'state-of-the-art',
  'state of the art', 'world-class', 'world class', 'best-in-class', 'seamless', 'effortless', 'in today\'s world', 'fast-paced', 'discover the power', 'the future of', 'say goodbye to', 'transform your', 'like never before', 'redefin', 'reimagin', 'second to none', 'synergy', 'empower', 'we pride ourselves', 'we are passionate about',
  'we\'re passionate about', 'our passion for', 'quality you can trust', 'tailored to your needs', 'tailored solutions', 'experience the difference', 'nestled in', 'nestled between', 'a testament to', 'at the heart of', 'more than just a', 'where tradition meets', 'where innovation meets', 'crafted with love', 'crafted with care', 'crafted with passion', 'rich tapestry', 'delve into', 'bustling', 'vibrant',
  'embark on', 'your journey', 'exceed your expectations', 'exceeding expectations', 'customer satisfaction is our', 'innovative solutions', 'holistic', 'top-notch', 'unparalleled', 'unmatched', 'indulge in', 'a wide range of', 'we\'ve got you covered', 'take the first step', 'don\'t miss out',
];
const ABSOLUTE = ['guaranteed', 'guarantee', '#1', 'number one', 'no. 1', 'best in the', 'best in town', 'the best', 'risk-free', 'risk free', '100%', 'always works', 'never fails', 'cures', 'instantly', 'clinically proven', 'scientifically proven', 'doctor recommended', 'award-winning', 'award winning', 'trusted by', 'leading provider', 'certified', 'licensed', 'officially', 'cheapest', 'fastest', 'most trusted', 'thousands of', 'hundreds of', 'countless'];
const VAGUE = /^(learn more|read more|click here|here|more|submit|send|get started|discover( more)?|explore( more)?|find out more|see more|details|view more|continue|contact us today!?|let'?s go)$/i;
const FAKE = [/lorem ipsum|dolor sit amet/i, /\b(your|company|business) (headline|title|text|name|company|tagline|logo|slogan)( goes)? here\b/i, /\[[a-z][a-z ,'/-]{2,40}\](?!\()/i, /<[a-z ]{3,}>/i, /\b(TBD|TODO|FIXME|XXX+)\b/, /\bplaceholder\b/i];
const MADE_UP = [/\bexample\.(com|org|net)\b/i, /\b555[-. ]?01\d\d\b/, /\bjohn (doe|smith)\b|\bjane doe\b/i, /\b123 (main|any|fake) (st|street)\b/i, /\b(anytown|springfield)\b/i, /\+?1?[-. (]*123[-. )]*456[-. ]*7890\b/];

/** Percentages, ratings, multipliers, counts and years: things a visitor could hold the business to. */
export function claimNumbers(text) {
  const out = []; const re = /(?:[$€£₹৳¥]\s?\d[\d.,]*(?:\s?(?:k|m|bn|lakh|crore|million|billion))?)|(?:\d[\d.,]*\s?(?:%|percent\b|x\b|★|stars?\b|\+|k\b|m\b|lakh\b|crore\b|million\b|billion\b|years?\b|days?\b|hours?\b|minutes?\b|min\b|customers?\b|clients?\b|users?\b|reviews?\b|people\b|families\b|patients?\b|projects?\b|km\b|miles\b))|(?:\d+(?:\.\d+)?\s?\/\s?(?:5|10)\b)|(?:\b\d{1,3}(?:[.,]\d{3})+\b)|(?:\b\d{3,}[\d.,]*\b)/giu;
  for (const m of String(text).matchAll(re)) out.push(m[0].trim().replace(/[.,]$/, '')); return [...new Set(out)];
}
/** The same text without phone numbers: those are contact data, not claims. "10 000 000" stays. */
const withoutPhones = (t) => t.replace(/\+?\(?\d[\d ()./-]{6,}\d/g, (m) => (!/^\d{1,3}([ .]\d{3})+$/.test(m) && (/^[+(0]/.test(m) || digits(m).length >= 9) ? ' ' : m));
const number = (s) => (String(s).match(/\d[\d.,]*/)?.[0] || '').replace(/,(?=\d{3}\b)/g, '').replace(',', '.').replace(/\.$/, '').replace(/\.0+$/, '');
export function hasSource(claim, source) { const d = number(claim); if (!d) return true; const t = source.replace(/(\d),(?=\d{3}\b)/g, '$1').replace(/(\d),(\d{1,2})\b/g, '$1.$2'); return new RegExp(`(^|[^\\d.])${d.replace('.', '\\.')}(\\.0+)?(?![\\d]|\\.\\d)`).test(t); }

/** Everything the person gave us: FACTS.md and what was read from their old website or papers. */
export function sourceText(dir) {
  const parts = []; const add = (f) => { if (isFile(f) && fs.statSync(f).size < 3e6) parts.push(fs.readFileSync(f, 'utf8')); };
  add(path.join(dir, 'FACTS.md')); const walk = (d, depth) => { if (depth < 0 || !isDir(d)) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, depth - 1); else if (/\.(md|txt|json|csv|html?)$/i.test(e.name)) add(p); } };
  walk(path.join(dir, 'context'), 2); walk(path.join(dir, '.studio', 'context'), 2); return parts.join('\n');
}
const squash = (s) => plain(s).toLowerCase().replace(/[“”„"«»]/g, '').replace(/[‘’]/g, "'").replace(/[^\p{L}\p{N}']+/gu, ' ').trim();
const sentences = (t) => plain(t).split(/(?<=[.!?…])\s+/);

/** site: as `prepare` returns it. Returns { issues, words }. */
export function checkWords(site, source = '') {
  const issues = []; const add = (level, where, text, problem, fix) => { if (!issues.some((i) => i.where === where && i.problem === problem)) issues.push({ level, where, text: plain(text).slice(0, 120), problem, fix }); };
  const en = /^en/i.test(site.lang); const known = Boolean(source.trim()); const src = squash(source); const texts = siteTexts(site); const k = site.contact || {};
  for (const [text, where] of texts) {
    const t = plain(text); const low = t.toLowerCase(); if (FAKE.some((r) => r.test(text))) { add('error', where, t, 'This is placeholder text.', 'Write the real words, or leave the field out.'); continue; }
    if (!site.sample && MADE_UP.some((r) => r.test(t))) add('warning', where, t, 'This looks like an example, not real data.', 'Put in the real data, or take it out.');
    for (const n of claimNumbers(withoutPhones(t))) if (!site.sample && !/^(19|20)\d\d$/.test(n) && !hasSource(n, source)) add('warning', where, t, `Nobody has confirmed "${n}" yet.`, 'Ask the person. If it is true, note it in FACTS.md; if not, take it out.');
    if (en) {
      const worn = WORN.find((w) => low.includes(w)); if (worn) add('idea', where, t, `"${worn}" could stand on any website.`, 'Say the concrete thing: what they get, where, when, for how much.');
      const abs = ABSOLUTE.find((w) => (/^\w/.test(w) ? new RegExp(`(^|[^\\w])${w.replace(/[.#]/g, '\\$&')}(?![\\w])`).test(low) : low.includes(w))); if (abs && !site.sample && !source.toLowerCase().includes(abs)) add('warning', where, t, `"${abs}" is a promise someone may have to prove.`, 'Keep it only if the person confirms it (note it in FACTS.md).');
      if (/\b(it'?s|this is|we'?re|we are) not (just |only )?[^.,;]{3,40}[,;.—–-]+ ?(it'?s|this is|we'?re|we are|but)\b/i.test(t)) add('idea', where, t, '"It is not X, it is Y" is a pattern readers know from generated texts.', 'Say directly what it is.');
      if ((t.match(/—/g) || []).length > 1) add('idea', where, t, 'Several long dashes in one text.', 'Use full stops or commas.');
    }
    const long = sentences(t).find((s) => s.split(/\s+/).length > 30); if (long) add('idea', where, long, `A sentence of ${long.split(/\s+/).length} words.`, 'Make two of it.');
    const nr = !site.sample && t.match(/(?:\+|00)?\d[\d ()./-]{7,}\d/); if (nr && (k.phone || k.whatsapp)) { const d = digits(nr[0]).replace(/^\+|^00/, ''); const own = [k.phone, k.whatsapp].filter((x) => typeof x === 'string').map((x) => digits(x).replace(/^\+|^00/, '')); if (d.length >= 9 && !/\d{4}[-./]\d\d?[-./]\d\d?/.test(nr[0]) && !own.some((o) => o.endsWith(d.replace(/^0/, '')) || d.endsWith(o.replace(/^0/, '')))) add('warning', where, t, `The number ${nr[0].trim()} differs from the one in the contact data.`, 'Use the same number everywhere, or say whose number it is.'); }
  }
  // Prices, reviews, headings and buttons: by their place in the site.
  for (const p of site.pages) for (const s of p.sections) {
    const where = `${p.slug} › ${s.kind}`; const items = [...(s.items || []), ...(s.groups || []).flatMap((g) => g.items || [])].filter(isPlainObject);
    if (known && !site.sample) { const odd = items.filter((i) => i.price && /\d/.test(i.price) && !hasSource(i.price, source)); if (odd.length) add('warning', where, odd.slice(0, 3).map((i) => `${i.name || i.title}: ${i.price}`).join(', '), `${odd.length} price${odd.length > 1 ? 's are' : ' is'} not in what the person gave you.`, 'Check with the person, then note the prices in FACTS.md.'); }
    if (s.kind === 'quote') for (const q of s.items?.length ? s.items : [s]) if (q.text && q.by && !site.sample && !src.includes(squash(q.text).slice(0, 60))) add('error', where, q.text, `This review by ${q.by} is not in what the person gave you.`, 'Only real reviews, word for word. Note where it is from in FACTS.md, or remove it.');
    if (s.kind === 'stats' && !site.sample) for (const i of s.items || []) if (!i.source && !hasSource(i.value, source)) add('warning', where, `${i.value} ${i.text || ''}`, 'A number without a source.', 'Confirm it with the person and note it in FACTS.md, or add "source".');
    if (s.title && [...plain(s.title)].length > 70 && s.kind !== 'text') add('idea', where, s.title, `A heading of ${[...plain(s.title)].length} letters is hard to take in.`, 'Up to about 60 letters; the rest belongs in the text below.');
    for (const b of [s.button, s.button2, ...(s.buttons || []), ...items.map((i) => i.button)].filter(Boolean)) { const words = plain(typeof b === 'string' ? b : b.text || ''); if (en && VAGUE.test(words)) add('idea', where, words, `The button "${words}" does not say what happens.`, 'Say it: "Reserve a table", "See the menu", "Call the workshop".'); else if (words.split(/\s+/).length > 5) add('idea', where, words, 'A long text for a button.', 'Two to four words.'); }
  }
  const seen = new Map(); for (const p of site.pages) for (const s of p.sections) for (const t of [s.title, s.text]) { const key = squash(t || ''); if (key.length < 24) continue; const at = `${p.slug} › ${s.kind}`; if (seen.has(key)) add('idea', at, t, `Says the same as ${seen.get(key)}.`, 'Use the place for something new.'); else seen.set(key, at); }
  for (const p of site.pages) { if (p.hidden) continue; const n = [...plain(p.description || '')].length; if (n && (n < 50 || n > 170)) add('idea', p.slug, p.description, `The description for search results has ${n} letters.`, '70 to 160 letters work best: what, where, for whom.'); }
  if (/^de/i.test(site.lang) && ['local', 'restaurant', 'stay', 'health', 'trades', 'professional', 'product', 'catalogue'].includes(site.type) && !site.sample && !site.pages.some((p) => /impressum/i.test(`${p.slug} ${p.title}`))) add('warning', 'site', '', 'There is no Impressum.', 'Business websites in Germany and Austria generally need one, and a privacy page. Ask the person for the data.');
  const rank = { error: 0, warning: 1, idea: 2 }; issues.sort((a, b) => rank[a.level] - rank[b.level]);
  return { issues, words: [...texts.keys()].join(' ').split(/\s+/).length, sources: known };
}

/** What only the person can confirm, in one short list to read back to them. */
export function toConfirm(site) {
  const k = site.contact || {}; const out = []; if (k.phone) out.push(`Phone: ${k.phone}`); if (k.whatsapp && k.whatsapp !== true && k.whatsapp !== k.phone) out.push(`WhatsApp: ${k.whatsapp}`); if (k.email) out.push(`Email: ${k.email}`); if (k.address) out.push(`Address: ${String(k.address).replace(/\s*\n\s*/g, ', ')}`);
  if (k.hours?.length) out.push(`Hours: ${k.hours.map((x) => `${x.days} ${x.closed ? 'closed' : x.open ? `${x.open}-${x.close}` : x.text || ''}`.trim()).join('; ')}`);
  const priced = site.pages.flatMap((p) => p.sections.flatMap((s) => [...(s.items || []), ...(s.groups || []).flatMap((g) => g.items || [])].filter((i) => i?.price))); if (priced.length) out.push(`${priced.length} prices, for example ${priced.slice(0, 3).map((i) => `${plain(i.name || i.title)} ${i.price}`).join(', ')}`);
  return out;
}
export const issueLines = (issues, max = 12) => issues.slice(0, max).map((i) => `${{ error: 'FIX ', warning: 'note', idea: 'idea' }[i.level]} ${i.where}: ${i.problem}${i.text ? ` "${i.text}"` : ''}\n     → ${i.fix}`).concat(issues.length > max ? [`… and ${issues.length - max} more (site.mjs words <dir> --all)`] : []).join('\n');

export async function cmdWords(args) {
  const dir = projectDir(args._[0]); const { site } = prepare(readSite(dir), dir); const r = checkWords(site, sourceText(dir)); const n = (l) => r.issues.filter((i) => i.level === l).length; if (n('error')) process.exitCode = 2;
  printResult({ ok: !n('error'), errors: n('error'), warnings: n('warning'), ideas: n('idea'), words: r.words, facts: r.sources ? 'FACTS.md and saved context' : null, issues: r.issues, confirm: toConfirm(site) }, args.json, (x) => (x.issues.length ? issueLines(x.issues, args.all ? 200 : 12) : 'The words are fine: nothing to change.') + (x.confirm.length ? `\nTo confirm with the person:\n${x.confirm.map((c) => `  - ${c}`).join('\n')}` : ''));
}
