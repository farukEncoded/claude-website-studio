// `site build`: site.json + photos -> the finished website in docs/ (plain files that open anywhere).
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { UserError, isDir, isFile, isPlainObject, printResult, readJson, say, writeJson } from './util.mjs';
import { h, inline, plain } from './text.mjs';
import { pageFile, parseDays, renderPage } from './render.mjs';
import { baseCss, getLook, lookCss, palette, paletteCss } from './looks.mjs';
import { siteFonts } from './webfonts.mjs';
import { headingStyle } from './standins.mjs';
import { WIDTHS, brightness, fileInfo, photoName, resizeAll } from './images.mjs';
import { cleaned } from './hidden.mjs';
import { hasWords, isRtl, langInfo, linker, prepare, projectDir, readSite, siteFile, siteTexts, uiWords } from './content.mjs';
import { findBrowser, launch } from './browser.mjs';
import { SKILL_DIR } from './util.mjs';
import { inkOn, veil } from './colors.mjs';

export const OUT = 'docs';
const sha = (x, n = 8) => createHash('sha1').update(x).digest('hex').slice(0, n);
const small = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n\s+/g, '\n').replace(/\n{2,}/g, '\n').trim();
/** Site types where call, WhatsApp and directions belong within reach of the thumb. */
export const BAR_TYPES = ['local', 'restaurant', 'health', 'trades'];

const SCHEMA = { local: 'LocalBusiness', restaurant: 'Restaurant', health: 'MedicalBusiness', trades: 'HomeAndConstructionBusiness', nonprofit: 'Organization', portfolio: 'Organization', product: 'Organization' };
const SCHEMA_DAY = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };

function structured(c) {
  const { site, page } = c; const k = site.contact || {}; const out = []; const type = site.business || SCHEMA[site.type];
  if (type && page.slug === 'index') {
    const o = { '@context': 'https://schema.org', '@type': type, name: site.name };
    if (site.url) { o.url = site.url; if (c.share) o.image = `${site.url}assets/${c.share}`; }
    if (k.phone) o.telephone = k.phone; if (k.email) o.email = k.email; if (k.address) o.address = String(k.address).replace(/\s*\n\s*/g, ', ');
    const same = Object.values(k.social || {}).filter((x) => /^https?:/.test(x)); if (same.length) o.sameAs = same;
    if (!/Organization/.test(type)) { const hrs = (k.hours || []).filter((r) => r.open && r.close && parseDays(r.days)).map((r) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: parseDays(r.days).map((d) => SCHEMA_DAY[d]), opens: r.open, closes: r.close })); if (hrs.length) o.openingHoursSpecification = hrs; }
    out.push(o);
  }
  const faq = page.sections.find((s) => s.kind === 'faq'); if (faq?.items?.length) out.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.items.map((i) => ({ '@type': 'Question', name: plain(c.t(i.q || i.title)), acceptedAnswer: { '@type': 'Answer', text: plain(c.t(i.a || i.text)) } })) });
  return out.map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('\n');
}

/**
 * Builds the project. Options: out (folder), look (style id instead of the one in site.json), browser (an open one),
 * light (no share picture, no files outside `out`): for quick comparisons.
 */
export async function buildSite(dir, { out = path.join(dir, OUT), look: lookId = null, accent = null, browser = null, light = false, url = null } = {}) {
  const started = Date.now(); const raw = readSite(dir); const { site, problems } = prepare(raw, dir);
  const problem = (level, where, what, fix) => { if (!problems.some((p) => p.where === where && p.what === what)) problems.push({ level, where, what, fix }); };
  const look = getLook(lookId || site.look.style || 'ledger'); look.top = look.top || 'hero';
  const colors = palette(look, accent || site.look.accent, { paper: site.look.paper, ink: site.look.ink, deep: site.look.dark, tint: site.look.tint });
  if (url) site.url = url;
  if (site.url) site.url = `${String(site.url).replace(/index\.html$/, '').replace(/\/+$/, '')}/`;
  const langs = [site.lang, ...(site.languages || []).filter((l) => l !== site.lang)];
  const cache = path.join(dir, '.studio', 'cache'); const jobs = new Map(); const copies = new Map(); const credits = new Map(); const altMissing = new Set();
  const canResize = Boolean(browser || findBrowser());

  // ---- photos and files ----
  const locate = (ref) => { const o = isPlainObject(ref) ? ref : { file: ref }; const name = String(o.file || o.src || o.photo || ''); const rel = /[/\\]/.test(name) ? name.replace(/\\/g, '/') : `photos/${name}`; const base = rel.replace(/^photos\//, ''); const known = site.photos[base] ?? site.photos[rel]; const meta = typeof known === 'string' ? { alt: known } : known || {}; return { rel, file: path.resolve(dir, rel), alt: o.alt ?? meta.alt, focus: o.focus ?? meta.focus, credit: o.credit ?? meta.credit, base }; };
  const photo = (ref, where) => {
    const p = locate(ref); if (!p.file.startsWith(path.resolve(dir))) { problem('error', where, `The photo ${p.rel} is outside the project.`, `Copy it in: site.mjs photos add "${dir}" "${p.rel}"`); return null; }
    if (!isFile(p.file)) { problem('error', where, `The photo ${p.rel} does not exist.`, `Put it there, or: site.mjs photos add "${dir}" <file>`); return null; }
    const info = fileInfo(p.file);
    if (info.type === 'heic' || !info.type) { problem('error', where, `${p.rel} is not a picture a browser can show.`, `Use site.mjs photos add "${dir}" <file>, which converts it, or save it as JPEG.`); return null; }
    if (p.credit) credits.set(p.rel, p.credit);
    return { ...p, info };
  };
  const variants = (p) => {
    const { info } = p; const name = `${photoName(p.base)}-${info.hash.slice(0, 6)}`;
    if (info.type === 'svg' || info.type === 'gif' || !canResize) { const f = `assets/img/${name}.${info.type}`; copies.set(f, p.file); return [{ url: f, w: info.width }]; }
    const widths = WIDTHS.filter((w) => w < info.width * 0.92); if (info.width <= 1600) widths.push(info.width); if (!widths.length) widths.push(info.width);
    return widths.map((w) => { const f = `assets/img/${name}-${w}.webp`; if (!jobs.has(f)) jobs.set(f, { file: p.file, width: w, type: 'webp', quality: 0.8, out: path.join(cache, 'img', path.basename(f)) }); return { url: f, w }; });
  };
  const useFile = (rel, where) => { const f = path.resolve(dir, rel); if (!f.startsWith(path.resolve(dir)) || !isFile(f)) { problem('error', where || 'link', `The file ${rel} does not exist in the project.`, 'Put it in the folder files/.'); return null; } copies.set(rel, f); return rel; };

  // ---- words on photos: how much shade does each photo need? ----
  let mine = null; const web = async () => browser || (mine ||= await launch()); const known = readJson(path.join(cache, 'brightness.json'), {}); const onPhoto = site.pages.flatMap((p) => p.sections || []).filter((s) => s.kind === 'hero' && s.photo && (s.layout || look.hero.photo) === 'cover').map((s) => locate(s.photo).file).filter((f, i, a) => isFile(f) && a.indexOf(f) === i).map((f) => ({ f, key: fileInfo(f).hash }));
  const unknown = onPhoto.filter((x) => !(x.key in known)); if (unknown.length && canResize) { try { const got = await brightness(await web(), unknown.map((x) => x.f)); unknown.forEach((x, i) => { known[x.key] = got[i]; }); fs.mkdirSync(cache, { recursive: true }); writeJson(path.join(cache, 'brightness.json'), known); } catch { /* the usual shade then */ } }
  const shade = (ref) => { const f = locate(ref).file; const b = isFile(f) ? known[fileInfo(f).hash] : null; if (!b) return null; const { bg, fg } = colors.tones.dark; const words = Math.min(0.86, Math.max(0.42, veil(b.words, bg, fg) + 0.04)); const dim = Math.max(0, words - 0.34); const pc = (x) => Math.round(x * 100); return { bright: words > 0.58, dim: pc(dim), words: pc(1 - (1 - words) / (1 - dim)), top: pc(Math.max(0.3, 1 - (1 - Math.min(0.86, veil(b.top, bg, fg) + 0.06)) / (1 - dim))) }; };

  // ---- the picture for shared links: an own one, or the first photo (looked at now, so that its credit is on the pages) ----
  if (site.share && !photo(site.share, 'share')) delete site.share; const cardPhoto = site.share || site.pages[0]?.sections?.find((s) => s.photo)?.photo || null;

  // ---- pages ----
  const pages = []; const share = light ? null : 'share.jpg'; const texts = {};
  const js = fs.readFileSync(path.join(SKILL_DIR, 'styles', 'site.js'), 'utf8');
  const missingWords = {};
  const list = [...site.pages, { slug: '404', title: '404', hidden: true, sections: [{ kind: 'cta', tone: 'plain', id: 'missing', title: '\u0000notFound', text: '\u0000notFoundText', button: { text: '\u0000home', to: 'index' } }] }];
  for (const lang of langs) {
    const main = lang === site.lang; const up = main ? '' : '../'; const dict = main ? {} : readJson(path.join(dir, 'i18n', `${lang}.json`), {}); const words = uiWords(lang); const own = { ...(main ? site.words : dict.$words) }; const lost = new Set();
    if (!words.known && !Object.keys(own).length) problem('warning', `language ${lang}`, `The small words (menu, close, opening hours…) are not ready in ${langInfo(lang).name}.`, main ? 'Write them in site.json under "words".' : `Write them in i18n/${lang}.json under "$words".`);
    const ui = (k) => own[k] || words.words[k] || k;
    const t = (s) => { const x = String(s ?? ''); if (x.startsWith('\u0000')) return ui(x.slice(1)); if (main) return x; const key = x.trim(); if (!hasWords(key)) return x; const v = dict[key]; if (v) return v; lost.add(key); return x; };
    texts[lang] = '';
    for (const page of list) {
      if (page.slug === '404' && !main) continue;
      const c = { site, page, look, lang, dir: isRtl(lang) ? 'rtl' : 'ltr', latin: !isRtl(lang) && !/^(hi|mr|ne|bn|ta|te|kn|ml|gu|pa|th|lo|km|my|ja|zh|ko)\b/.test(lang), t, ui, up, h1: false, where: page.slug, barTypes: BAR_TYPES, share };
      c.problem = (level, where, what, fix) => problem(level, where && !where.includes('›') ? `${c.where} › ${where}` : where || c.where, what, fix);
      c.link = linker({ site, dir, lang, main: site.lang, page, up, problem: c.problem, useFile: (f) => { const r = useFile(f, c.where); return r ? up + r : null; } });
      c.file = (rel) => { const r = useFile(/[/\\]/.test(rel) ? rel : `files/${rel}`, c.where); return r ? up + r : null; };
      c.size = (ref) => { const p = photo(ref, c.where); return p ? { width: p.info.width, height: p.info.height } : null; };
      c.veil = shade;
      c.full = (ref) => { const p = photo(ref, c.where); if (!p) return ''; const v = variants(p); return up + v[v.length - 1].url; };
      c.img = (ref, o = {}) => {
        const p = photo(ref, c.where); if (!p) return ''; const alt = o.alt ?? p.alt; if (alt === undefined && !altMissing.has(p.rel)) { altMissing.add(p.rel); problem('warning', `photo ${p.base}`, 'This photo has no description for people who cannot see it.', `Add to site.json: "photos": { "${p.base}": { "alt": "what it shows" } }`); }
        const v = variants(p); const best = v.find((x) => x.w >= 900) || v[v.length - 1]; const set = v.length > 1 ? ` srcset="${v.map((x) => `${up}${x.url} ${x.w}w`).join(', ')}" sizes="${o.sizes || '100vw'}"` : '';
        const css = p.focus ? ` style="--fx:${h(p.focus)}"` : '';
        return `<img src="${up}${best.url}"${set} width="${p.info.width}" height="${p.info.height}" alt="${h(plain(t(alt || '')))}"${css}${o.eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">`;
      };
      /** An <img> written by hand gets its real size and the smaller versions for phones, like all the others. */
      const ownImage = (tag, name) => { const p = photo(name, c.where); if (!p) return tag; const v = variants(p); const best = v.find((x) => x.w >= 900) || v[v.length - 1]; const more = v.length > 1 && !/\ssrcset=/.test(tag) ? ` srcset="${v.map((x) => `${up}${x.url} ${x.w}w`).join(', ')}"${/\ssizes=/.test(tag) ? '' : ' sizes="100vw"'}` : ''; return tag.replace(/\s(?:width|height)="[^"]*"/g, '').replace(/\ssrc="photos\/[^"]+"/, () => ` src="${up}${best.url}"${more} width="${p.info.width}" height="${p.info.height}"`); };
      c.custom = (s) => { if (s.html) return String(s.html); const f = path.resolve(dir, /[/\\]/.test(s.file || '') ? s.file : `custom/${s.file}`); if (!f.startsWith(path.resolve(dir)) || !isFile(f)) { c.problem('error', c.where, `The file custom/${s.file} does not exist.`, 'Create it, or remove this section.'); return ''; } const local = main ? null : f.replace(/(\.\w+)$/, `.${lang}$1`); return fs.readFileSync(local && isFile(local) ? local : f, 'utf8').replace(/<img\b[^>]*?\ssrc="photos\/([^"]+)"[^>]*>/g, ownImage).replace(/(src|href|poster)="(photos|files)\/([^"]+)"/g, (m, a, kind, name) => { if (kind === 'files') { const r = c.file(`files/${name}`); return r ? `${a}="${r}"` : m; } return `${a}="${c.full(name)}"`; }).replace(/\{\{up\}\}/g, up); };
      c.credits = () => [...credits.values()].filter((x, i, a) => a.indexOf(x) === i).map((x) => inline(x, c.link));
      c.langs = page.slug === '404' ? [] : langs.map((l) => ({ code: l, native: langInfo(l).native, href: l === lang ? pageFile(page) : `${up}${l === site.lang ? '' : `${l}/`}${pageFile(page)}` }));
      c.head = (body) => {
        const title = page.slug === '404' ? ui('notFound') : t(page.title); const full = page.slug === 'index' || title.includes(t(site.name)) ? title : `${title} · ${t(site.name)}`; const desc = page.description ? plain(t(page.description)) : ''; const addr = site.url ? `${site.url}${main ? '' : `${lang}/`}${page.slug === 'index' ? '' : pageFile(page)}` : ''; const a = `${up}assets/`;
        return ['<meta charset="utf-8">', '<meta name="viewport" content="width=device-width, initial-scale=1">', page.slug === '404' ? `<base href="${h(site.url || '/')}">` : '', `<title>${h(plain(full))}</title>`, desc ? `<meta name="description" content="${h(desc)}">` : '', page.slug === '404' || page.private || site.sample ? '<meta name="robots" content="noindex">' : '', addr && page.slug !== '404' ? `<link rel="canonical" href="${h(addr)}">` : '',
          addr && langs.length > 1 && page.slug !== '404' ? langs.map((l) => `<link rel="alternate" hreflang="${h(l)}" href="${h(`${site.url}${l === site.lang ? '' : `${l}/`}${page.slug === 'index' ? '' : pageFile(page)}`)}">`).join('\n') : '',
          `<meta property="og:title" content="${h(plain(full))}">`, desc ? `<meta property="og:description" content="${h(desc)}">` : '', '<meta property="og:type" content="website">', addr ? `<meta property="og:url" content="${h(addr)}">` : '', share ? `<meta property="og:image" content="${h(`${site.url || a.replace(/assets\/$/, '')}assets/${share}`)}">\n<meta name="twitter:card" content="summary_large_image">` : '',
          `<meta name="theme-color" content="\u0003">`, `<link rel="icon" href="${a}icon.svg" type="image/svg+xml">`, light ? '' : `<link rel="apple-touch-icon" href="${a}icon-180.png">`, `\u0004${a}\u0004`, `<link rel="stylesheet" href="${a}site.css?\u0005">`, `<script src="${a}site.js?${sha(js, 6)}"></script>`, structured(c)].filter(Boolean).join('\n');
      };
      let html = renderPage(c);
      if (html.includes('class="gal"')) html = html.replace('<body ', `<body data-prev="${h(ui('prev'))}" data-next="${h(ui('next'))}" data-close="${h(ui('close'))}" `);
      texts[lang] += html.replace(/<ul class="lang"[\s\S]*?<\/ul>/g, ' ').replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&#?\w+;/g, ' ');
      pages.push({ file: `${main ? '' : `${lang}/`}${pageFile(page)}`, slug: page.slug, lang, title: t(page.title), html });
    }
    if (lost.size) { missingWords[lang] = [...lost]; problem('error', `language ${lang}`, `${lost.size} text${lost.size > 1 ? 's are' : ' is'} not translated yet, for example "${plain([...lost][0]).slice(0, 60)}".`, `Run: site.mjs translate "${dir}" ${lang}, fill in i18n/${lang}.json and build again.`); }
  }

  // ---- style ----
  const own = site.look.fonts || {}; const ownHead = own.heading || own.head || null; const ownBody = own.body || null; const css = []; const fontFiles = new Map(); let preload = []; const families = new Set(); const vars = [];
  for (const lang of langs) {
    const f = await siteFonts({ fonts: look.fonts, kind: look.kind, texts: [texts[lang]], own: { head: ownHead, body: ownBody }, standIn: look.standIn, heading: headingStyle(lookCss(look.id)) });
    for (const x of f.files) fontFiles.set(x.name, x.from); if (lang === site.lang) preload = f.preload; f.families.forEach((x) => families.add(x)); css.push(...f.css.split('\n').filter((l) => l && !css.includes(l)));
    for (const m of f.missing) problem('warning', 'fonts', `The font ${m.family} could not be loaded (${m.why}); a font of the visitor's device is used instead.`, m.why.startsWith('no internet') ? 'Build again when the computer is online.' : 'Check the name on https://fonts.google.com');
    const cw = f.replaced ? Math.max(0.64, look.cw) : ownHead ? Math.max(0.66, look.cw) : look.cw;
    vars.push(`${lang === site.lang ? ':root' : `html[lang="${lang}"]`}{--head:${f.stacks.head};--body:${f.stacks.body};--mono:${f.stacks.mono};--cw:${cw}}`);
  }
  const custom = path.join(dir, 'custom.css'); const topTone = colors.tones;
  const sheet = small([css.join('\n'), paletteCss(colors), vars.join('\n'), baseCss(), `@layer look {\n${lookCss(look.id)}\n}`, isFile(custom) ? fs.readFileSync(custom, 'utf8') : ''].join('\n'));
  const cssHash = sha(sheet, 6);
  const finish = (p) => p.html.replace('\u0003', () => { const tone = (p.html.match(/<header class="top t-(\w+)/) || [])[1] || 'plain'; return topTone[tone].bg; }).replace(/\u0004([^\u0004]*)\u0004/, (_, a) => preload.map((f) => `<link rel="preload" href="${a}fonts/${f}" as="font" type="font/woff2" crossorigin>`).join('\n')).replace('\u0005', cssHash);

  // ---- write ----
  const made = new Set(); const put = (rel, data) => { const f = path.join(out, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); if (!isFile(f) || !fs.readFileSync(f).equals(Buffer.from(data))) fs.writeFileSync(f, data); made.add(rel); };
  const copy = (rel, from) => { const f = path.join(out, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); const a = isFile(f) ? fs.statSync(f) : null; const b = fs.statSync(from); if (!a || a.size !== b.size || a.mtimeMs < b.mtimeMs) fs.copyFileSync(from, f); made.add(rel); };
  // The person's own files go in without hidden data. The copy gets the time of the original, so only what is new is written.
  const bringIn = (rel, from) => { made.add(rel); const f = path.join(out, rel); const b = fs.statSync(from); if (isFile(f) && Math.abs(fs.statSync(f).mtimeMs - b.mtimeMs) < 5) return; fs.mkdirSync(path.dirname(f), { recursive: true }); if (b.size > 1e9) fs.copyFileSync(from, f); else fs.writeFileSync(f, cleaned(from, fs.readFileSync(from))); fs.utimesSync(f, b.atime, b.mtime); };
  for (const p of pages) { p.html = finish(p); put(p.file, p.html); }
  put('assets/site.css', sheet); put('assets/site.js', small(js.replace(/^\/\/.*\n/gm, ''))); put('assets/icon.svg', iconSvg(site, colors)); put('.nojekyll', '');
  for (const [name, from] of fontFiles) copy(`assets/fonts/${name}`, from);
  if (families.size) put('assets/fonts/LICENCES.txt', `${[...families].map((f) => `${f}: https://fonts.google.com/specimen/${f.replace(/ /g, '+')}/license`).join('\n')}\nAll fonts are open source (SIL Open Font License or Apache License).\n`);
  for (const [rel, from] of copies) bringIn(rel, from);
  if (!light) {
    put('robots.txt', `User-agent: *\nAllow: /\n${site.url ? `Sitemap: ${site.url}sitemap.xml\n` : ''}`);
    if (site.url) put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.filter((p) => p.slug !== '404' && !site.pages.find((x) => x.slug === p.slug)?.private).map((p) => `<url><loc>${h(site.url + p.file.replace(/(^|\/)index\.html$/, '$1'))}</loc></url>`).join('\n')}\n</urlset>\n`);
    if (site.domain) put('CNAME', `${site.domain}\n`);
  }

  // ---- addresses of an old website that lead to the new pages ----
  if (!light) for (const [from, to] of Object.entries(site.redirects || {})) {
    let rel = String(from).replace(/^https?:\/\/[^/]+/i, '').replace(/^\/+/, '').split(/[?#]/)[0]; if (!rel || /\.\.|[<>:"|*\\]/.test(rel)) { problem('warning', 'redirects', `"${from}" cannot be an old address.`, 'Write it like "about-us.html" or "news/summer/".'); continue; }
    if (!/\.html?$/i.test(rel)) rel = `${rel.replace(/\/$/, '')}/index.html`; if (made.has(rel)) continue; const up = '../'.repeat(rel.split('/').length - 1);
    const link = linker({ site, dir, lang: site.lang, main: site.lang, page: { slug: '\u0000old', sections: [] }, up, problem: (level, where, what, fix) => problem(level, 'redirects', what, fix), useFile: (f) => { const r = useFile(f, 'redirects'); return r ? up + r : null; } })(to); if (!link) continue; const href = link.href === '' ? 'index.html' : link.href;
    put(rel, `<!doctype html>\n<html lang="${h(site.lang)}">\n<meta charset="utf-8">\n<title>${h(site.name)}</title>\n<meta name="robots" content="noindex">\n<meta http-equiv="refresh" content="0; url=${h(href)}">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<p><a href="${h(href)}">${h(site.name)}</a></p>\n`);
  }

  // ---- small photo versions, share picture, icon: only what is new ----
  const card = cardPhoto && locate(cardPhoto); const todo = [...jobs.values()].filter((j) => !isFile(j.out)); const shareKey = light ? null : path.join(cache, `share-${sha(JSON.stringify([site.name, site.pages[0]?.title, site.pages[0]?.sections?.find((s) => s.kind === 'hero')?.title, cssHash, Boolean(site.share), card && isFile(card.file) ? [fileInfo(card.file).hash, card.focus] : '', 5]))}.jpg`); const iconKey = light ? null : path.join(cache, `icon-${sha(iconSvg(site, colors))}.png`);
  const needShare = !light && canResize && (!isFile(shareKey) || !isFile(iconKey));
  if (todo.length || needShare) {
    if (todo.length > 6) say(`> Preparing ${todo.length} pictures...`);
    try {
      const b = await web();
      await resizeAll(b, todo);
      for (const [rel, j] of jobs) if (isFile(j.out)) copy(rel, j.out);
      if (needShare) { const { shareImages } = await import('./share.mjs'); await shareImages(b, { site, out, dir, colors, look, shareKey, iconKey, photo: cardPhoto, locate, lang: site.lang, stack: vars[0] }); }
    } catch (e) { if (e instanceof UserError || !browser) problem('warning', 'pictures', `The browser could not prepare the pictures (${e.message}).`, 'Run site.mjs doctor'); else throw e; }
  }
  await mine?.close();
  for (const [rel, j] of jobs) if (isFile(j.out)) copy(rel, j.out); else copyFallback(rel, j, copy);
  if (!light && isFile(shareKey)) copy('assets/share.jpg', shareKey); if (!light && isFile(iconKey)) copy('assets/icon-180.png', iconKey);
  if (!light && !isFile(path.join(out, 'assets/share.jpg'))) for (const p of pages) put(p.file, p.html.replace(/<meta property="og:image"[^>]*>\n<meta name="twitter:card"[^>]*>\n/, '').replace(/<link rel="apple-touch-icon"[^>]*>\n/, ''));
  if (!canResize) problem('warning', 'pictures', 'No Chrome or Edge was found, so photos keep their full size and pages load slower.', 'Run: site.mjs setup');

  // ---- tidy up what an earlier build made and nobody needs any more ----
  const manifest = path.join(out === path.join(dir, OUT) ? path.join(dir, '.studio') : out, 'built.json'); const before = readJson(manifest, { files: [] });
  for (const f of before.files) if (!made.has(f)) { try { fs.rmSync(path.join(out, f)); } catch { /* already gone */ } }
  if (out === path.join(dir, OUT)) writeJson(manifest, { builtAt: new Date().toISOString(), files: [...made].sort() });
  for (const f of ['assets/img', 'assets/fonts', 'files', 'photos', ...langs]) { const d = path.join(out, f); if (isDir(d) && !fs.readdirSync(d).length) { try { fs.rmdirSync(d); } catch { /* held for a moment: an empty folder harms nobody */ } } }
  const order = { error: 0, warning: 1 }; problems.sort((a, b) => order[a.level] - order[b.level]);
  return { dir, out, look: look.id, accent: colors.accent, languages: langs, pages: pages.filter((p) => p.slug !== '404').map(({ file, lang, title, slug }) => ({ file, lang, title, slug })), problems, missingWords, seconds: Math.round((Date.now() - started) / 100) / 10, site, colors, texts: siteTexts(site) };
}
function copyFallback(rel, j, copy) { copy(rel, j.file); }       // a full-size photo under the small name is slower, never broken

function iconSvg(site, p) {
  const letter = [...String(site.icon || site.name).trim()].find((c) => /[\p{L}\p{N}]/u.test(c)) || '•'; const bg = p.accent; const fg = inkOn(bg, p.tones.dark.bg);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="${bg}"/><text x="32" y="33" fill="${fg}" font-family="system-ui,Segoe UI,Roboto,Arial,sans-serif" font-size="40" font-weight="700" text-anchor="middle" dominant-baseline="central">${h(letter.toLocaleUpperCase())}</text></svg>\n`;
}

export function problemLines(problems, max = 12) { return problems.slice(0, max).map((p) => `${p.level === 'error' ? 'FIX ' : 'note'} ${p.where}: ${p.what}${p.fix ? `\n       ${p.fix}` : ''}`).concat(problems.length > max ? [`… and ${problems.length - max} more`] : []).join('\n'); }
export const publicResult = (r) => ({ ok: !r.problems.some((p) => p.level === 'error'), project: r.dir, folder: r.out, start: path.join(r.out, 'index.html'), look: r.look, accent: r.accent, languages: r.languages, pages: r.pages, problems: r.problems, seconds: r.seconds });

export async function cmdBuild(args) {
  const dir = projectDir(args._[0]); const { remember } = await import('./revise.mjs');
  const r = await buildSite(dir); remember(dir, args.note || 'build');
  if (r.problems.some((p) => p.level === 'error')) process.exitCode = 2;
  printResult(publicResult(r), args.json, (x) => `${x.ok ? 'Built' : 'Built, with things to fix'}: ${x.pages.length} page${x.pages.length > 1 ? 's' : ''} in ${x.seconds} s\nOpen: ${x.start}${x.problems.length ? `\n${problemLines(x.problems)}` : ''}`);
}
export { siteFile };
