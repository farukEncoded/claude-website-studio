// `site new`: a project folder with a site.json that has the right sections for the kind of website, ready to be written.
import fs from 'node:fs';
import path from 'node:path';
import { UserError, clone, expandHome, isDir, isFile, loadPreset, nearest, printResult, slugify, writeText } from './util.mjs';
import { effectiveDefaults } from './config.mjs';
import { writeSite } from './content.mjs';
import { getLook, rankLooks } from './looks.mjs';
import { parseHex } from './colors.mjs';
import { remember } from './revise.mjs';

export const siteTypes = () => loadPreset('site-types').types;

/** The kind of website that fits some words ("a small pizzeria in Rome"), or null. */
export function guessType(words) {
  const t = ` ${String(words || '').toLowerCase()} `; let best = null; let top = 0;
  for (const [id, x] of Object.entries(siteTypes())) { const n = x.words.reduce((s, w) => s + (new RegExp(`(^|[^\\p{L}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(s|es)?(?![\\p{L}])`, 'u').test(t) ? (w.length > 4 ? 2 : 1) : 0), 0); if (n > top) { top = n; best = id; } }
  return best;
}

export function skeleton({ name, type = 'local', lang = 'en', languages = [], look = null, accent = null, motion = null, brand = {}, goal = '' }) {
  const t = siteTypes()[type]; const main = t.button === 'link' ? 'https://' : t.button === 'contact' ? '#' + (t.sections.find((s) => s.kind === 'contact')?.id || 'contact') : t.button;
  const site = { name, type, lang, ...(languages.length ? { languages } : {}), look: { style: look, ...(accent ? { accent } : {}), ...(motion && motion !== 'gentle' ? { motion } : {}), ...(brand.font ? { fonts: { heading: brand.font } } : {}) }, ...(brand.logo ? { logo: brand.logo } : {}), ...(goal ? { goal } : {}),
    contact: { phone: '', whatsapp: '', email: '', address: '', hours: [], social: {} }, nav: { button: { text: '', to: main } }, photos: {},
    pages: [{ slug: 'index', title: '', description: '', sections: t.sections.map((s) => { const { write, ...rest } = clone(s); const e = { ...rest, $write: write }; e.title = ''; if (['hero', 'story', 'cta'].includes(s.kind)) e.text = ''; if (['hero', 'cta'].includes(s.kind)) e.button = { text: '', to: main }; const list = { features: [{ title: '', text: '' }], steps: [{ title: '', text: '' }], menu: null, plans: [{ title: '', price: '', points: [] }], faq: [{ q: '', a: '' }], people: [{ name: '', role: '' }], cards: [{ title: '', text: '', price: '' }], links: [{ title: '', to: '' }], schedule: [{ time: '', title: '' }], code: [{ title: '', code: '' }] }[s.kind]; if (list) e.items = list; if (s.kind === 'menu') e.groups = [{ title: '', items: [{ name: '', text: '', price: '' }] }]; if (s.kind === 'gallery') e.photos = []; return e; }) }],
    ...(t.private ? { $note: 'Private occasion: set "private": true on the page to keep it out of search engines.' } : {}) };
  return site;
}

/** What the person said, for the word check. Lives next to the site and never goes online. */
const FACTS = (name, about, goal) => `# Facts for ${name}

Only what the person said, sent or confirmed. The word check compares prices, numbers, reviews and promises on the
website with this file. It is never published.

## From the conversation
${[about && `- ${about}`, goal && `- Visitors should: ${goal}`].filter(Boolean).join('\n') || '-'}

## Prices and offers

## Reviews, word for word, with name and where they are from

## Still to ask
`;

const README = (name) => `# ${name}

This website was made with [Website Studio](https://github.com/farukEncoded/claude-website-studio).

- \`docs/\` is the finished website. Open \`docs/index.html\` to look at it.
- \`site.json\` holds the words, sections, contact data and the look. \`photos/\` holds the pictures.
- To change something, open Claude in this folder and say what you want, for example "Sundays we are closed now".
`;

export async function cmdNew(args) {
  const name = String(args._.join(' ') || args.name || '').trim(); if (!name) throw new UserError('What is the website called?', 'Example: site.mjs new "Bella Bakery" --type local');
  const eff = effectiveDefaults(args.preset); const types = siteTypes(); const asked = args.type ? String(args.type).toLowerCase() : null;
  if (asked && !types[asked]) { const near = nearest(asked, Object.keys(types)); throw new UserError(`There is no type "${asked}".`, `Types: ${Object.entries(types).map(([k, t]) => `${k} (${t.examples.split(', ').slice(0, 2).join(', ')})`).join(' · ')}${near.length ? `. Did you mean ${near[0]}?` : ''}`); }
  const about = [name, args.about, args.goal].filter(Boolean).join(' '); const type = asked || guessType(about) || eff.type || 'local'; const langs = [].concat(args.lang || eff.languages || ['en']).flatMap((x) => String(x).split(',')).map((x) => x.trim()).filter(Boolean);
  const wanted = args.look || (eff.look?.style !== 'auto' ? eff.look?.style : null); const ranked = rankLooks(about, type); const look = wanted ? getLook(wanted).id : ranked[0]; const accent = args.accent || eff.look?.accent || eff.brand?.colors?.[0] || null;
  if (accent && !parseHex(accent)) throw new UserError(`"${accent}" is not a colour.`, 'Write it like #1F6F5C');
  const base = args.out ? path.resolve(expandHome(String(args.out))) : path.join(path.resolve(expandHome(eff.outputDir || '~/Websites')), slugify(name)); let dir = base; let k = 2;
  if (args.out ? isFile(path.join(dir, 'site.json')) : isDir(dir)) { if (args.out) throw new UserError(`${dir} already has a website project.`, 'Choose another folder, or change that one.'); while (isDir(dir)) dir = `${base}-${k++}`; }
  for (const d of ['photos', 'files']) fs.mkdirSync(path.join(dir, d), { recursive: true });
  const site = skeleton({ name, type, lang: langs[0], languages: langs.slice(1), look, accent, motion: eff.look?.motion, brand: eff.brand || {}, goal: args.goal ? String(args.goal) : '' }); writeSite(dir, site);
  if (!isFile(path.join(dir, '.gitignore'))) writeText(path.join(dir, '.gitignore'), '.studio/\nFACTS.md\n.env\n.DS_Store\nThumbs.db\n'); if (!isFile(path.join(dir, 'README.md'))) writeText(path.join(dir, 'README.md'), README(name)); if (!isFile(path.join(dir, 'FACTS.md'))) writeText(path.join(dir, 'FACTS.md'), FACTS(name, args.about, args.goal));
  remember(dir, 'new');
  const t = types[type];
  printResult({ ok: true, dir, file: path.join(dir, 'site.json'), facts: path.join(dir, 'FACTS.md'), type, typeName: t.name, look, otherLooks: ranked.filter((x) => x !== look).slice(0, 2), languages: langs, ask: t.ask, sections: t.sections.map((s) => s.kind), next: `Note what the person told you in FACTS.md. Write the texts into site.json (each section says in $write what belongs there; $write never reaches the page), put photos in with: site.mjs photos add "${dir}" <folder>, then: site.mjs review "${dir}"` }, args.json, (r) => `New website project: ${r.dir}\nKind: ${r.typeName} · look: ${r.look} (also good: ${r.otherLooks.join(', ')}) · language: ${r.languages.join(', ')}\nHelpful to know: ${r.ask.join('; ')}\n${r.next}`);
}
