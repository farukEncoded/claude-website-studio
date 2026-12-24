// Fonts from Google Fonts (open licences), stored with the site: only the alphabets that are used, no request to
// Google from the finished pages. Downloads are kept in the studio's home folder, so the next build is offline.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { isFile, loadPreset, putInPlace, slugify, studioHome } from './util.mjs';
import { ownStandIn, standInCss } from './standins.mjs';
import { whyNot } from './net.mjs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
/** Why a font is missing, and what helps. */
const reason = (e) => (e?.status === 400 || e?.status === 404 ? { why: 'Google Fonts has no family with this name', fix: 'Check the name on https://fonts.google.com' } : e?.message === 'offline' ? { why: 'this build asks for nothing online', fix: 'Build again without WEBSITE_STUDIO_OFFLINE.' } : (({ why, fix }) => ({ why, fix: `${fix} Then build again.` }))(whyNot('https://fonts.googleapis.com', e)));
const cacheDir = () => path.join(studioHome(), 'fonts');
/** WEBSITE_STUDIO_OFFLINE=1 builds without asking for anything: with the fonts of the visitor, or those already here. */
const get = async (url) => { if (process.env.WEBSITE_STUDIO_OFFLINE) throw new Error('offline'); return fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(20000) }); };

/** Google's css2 answer as a list of faces. */
export function parseFontCss(css) {
  const faces = []; const re = /(?:\/\*\s*([\w-]+)\s*\*\/\s*)?@font-face\s*\{([^}]*)\}/g; let m;
  while ((m = re.exec(css))) {
    const prop = (k) => (m[2].match(new RegExp(`${k}\\s*:\\s*([^;]+);`)) || [])[1]?.trim();
    const src = m[2].match(/url\(([^)]+)\)\s*format\(['"]?(\w+)['"]?\)/); if (!src) continue;
    faces.push({ subset: m[1] || 'all', family: (prop('font-family') || '').replace(/['"]/g, ''), style: prop('font-style') || 'normal', weight: prop('font-weight') || '400', stretch: prop('font-stretch') || null, url: src[1].replace(/['"]/g, ''), range: prop('unicode-range') || null });
  }
  return faces;
}
/** "U+0000-00FF, U+4??" as pairs of numbers. */
export function parseRange(range) {
  if (!range) return [[0, 0x10ffff]];
  return range.split(',').map((r) => { const t = r.trim().replace(/^U\+/i, ''); if (t.includes('?')) return [parseInt(t.replace(/\?/g, '0'), 16), parseInt(t.replace(/\?/g, 'F'), 16)]; const [a, b] = t.split('-'); return [parseInt(a, 16), parseInt(b || a, 16)]; });
}
const covers = (pairs, cp) => pairs.some(([a, b]) => cp >= a && cp <= b);

async function familyFaces(spec) {
  const file = path.join(cacheDir(), `${slugify(spec, 90)}.css`);
  if (isFile(file)) return parseFontCss(fs.readFileSync(file, 'utf8'));
  const [name, axes] = spec.split(':');
  const res = await get(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(name).replace(/%20/g, '+')}${axes ? `:${axes}` : ''}&display=swap`);
  if (!res.ok) { const e = new Error(`Google Fonts answered ${res.status} for ${name}`); e.status = res.status; throw e; }
  const css = await res.text(); const faces = parseFontCss(css); if (!faces.length) throw new Error(`no font files for ${name}`);
  fs.mkdirSync(cacheDir(), { recursive: true }); fs.writeFileSync(file, css);
  return faces;
}
async function faceFile(face) {
  const file = path.join(cacheDir(), 'files', `${slugify(face.family)}-${face.subset}-${createHash('sha1').update(face.url).digest('hex').slice(0, 8)}.woff2`);
  if (!isFile(file)) {
    const res = await get(face.url); if (!res.ok) throw new Error(`font download failed (${res.status})`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`; fs.writeFileSync(tmp, Buffer.from(await res.arrayBuffer())); putInPlace(tmp, file);
  }
  return file;
}
const LETTER = /\p{L}|\p{N}/u;
const SCRIPTS = { Cyrillic: 'cyrillic', Greek: 'greek', Arabic: 'arabic', Hebrew: 'hebrew', Devanagari: 'devanagari', Bengali: 'bengali', Tamil: 'tamil', Telugu: 'telugu', Thai: 'thai' };

/** Own Google fonts may lack some weights: ask for less until Google has it. */
export const ownSpecs = (name) => [`${name}:ital,wght@0,400..700;1,400..700`, `${name}:wght@400..700`, `${name}:wght@400;700`, name];

/**
 * fonts: { head, body, mono, load[] }, texts: everything that will be shown.
 * standIn: { head, body } as in presets/looks.json; heading: how the look sets its headings (for fonts of the person's own).
 * Returns { css, files: [{ from, name }], preload: [name], main: { head, body }, stacks: { head, body, mono }, missing: [{ family, why, fix }] }.
 */
export async function siteFonts({ fonts, kind = 'sans', texts, own = {}, standIn = null, heading = {} }) {
  const chars = new Set(); for (const t of texts) for (const c of t) chars.add(c.codePointAt(0));
  const used = [...chars]; const letters = used.filter((c) => LETTER.test(String.fromCodePoint(c)));
  const picked = []; const missing = []; const have = new Map();
  const take = async (specs, wanted) => {
    let faces = null; let last;
    for (const s of [].concat(specs)) { try { faces = await familyFaces(s); break; } catch (e) { last = e; if (e.status !== 400 && e.status !== 404) break; } }
    const family = [].concat(specs)[0].split(':')[0];
    if (!faces) { missing.push({ family, ...reason(last) }); return; }
    const need = faces.map((f) => ({ ...f, pairs: parseRange(f.range) })).filter((f) => wanted.some((c) => covers(f.pairs, c)));
    const ok = have.get(family) || new Set(); for (const c of wanted) if (faces.some((f) => covers(parseRange(f.range), c))) ok.add(c); have.set(family, ok);
    picked.push(...need);
  };
  const head = own.head || fonts.head; const body = own.body || fonts.body; const mono = fonts.mono || null;
  const load = fonts.load.filter((s) => [head, body, mono].includes(s.split(':')[0]));
  for (const o of new Set([own.head, own.body].filter(Boolean))) if (!load.some((s) => s.split(':')[0] === o)) load.push(ownSpecs(o));
  await Promise.all(load.map((s) => take(s, used)));

  // Alphabets the look's fonts do not have: a matching font for each, only where it is needed.
  const extra = { head: [], body: [] }; const forScript = { head: {}, body: {} }; const front = { head: [], body: [] }; const by = loadPreset('languages').scripts; const flavour = kind === 'serif' ? 'serif' : 'sans';
  // Latin letters a font lacks (Vietnamese, for example): another font for the whole text, never two in one word.
  // A single name in an otherwise English page is no reason for that: then only the missing letters come from the other font.
  const shown = (list) => { const s = new Set(list); let n = 0; for (const t of texts) for (const c of t) if (s.has(c.codePointAt(0))) n += 1; return n; };
  const latin = letters.filter((c) => /\p{Script=Latin}/u.test(String.fromCodePoint(c)));
  for (const role of ['head', 'body']) {
    const got = have.get(role === 'head' ? head : body); const lacks = got ? latin.filter((c) => !got.has(c)) : []; if (!lacks.length) continue;
    const few = shown(lacks) < 0.01 * shown(latin); const name = by.latin[flavour][role]; (few ? extra : front)[role].push(name); if (!have.has(name)) await take([`${name}:wght@400..700`, `${name}:wght@400;500;600;700`, name], few ? lacks : used);
  }
  for (const [script, key] of Object.entries(SCRIPTS)) {
    const re = new RegExp(`\\p{Script=${script}}`, 'u'); const mine = letters.filter((c) => re.test(String.fromCodePoint(c))); if (!mine.length || !by[key]) continue;
    for (const role of ['head', 'body']) {
      const lacks = mine.some((c) => !have.get(role === 'head' ? head : body)?.has(c)); if (!lacks) continue;
      const f = by[key][flavour]; const name = f[role] || f.body; extra[role].push(name); forScript[role][script] = name;
      if (!have.has(name)) await take([`${name}:wght@400..700`, `${name}:wght@400;600`, `${name}:wght@400;700`, name], [...mine, 32]);   // these files are large: two weights are enough
    }
  }
  const files = []; const seen = new Map(); const css = [];
  await Promise.all(picked.map(async (f) => { try { f.from = await faceFile(f); } catch (e) { if (!missing.some((x) => x.family === f.family)) missing.push({ family: f.family, ...reason(e) }); } }));
  for (const f of picked) {
    if (!f.from) continue; const name = path.basename(f.from);
    if (!seen.has(name)) { seen.set(name, f); files.push({ from: f.from, name }); }
    css.push(`@font-face{font-family:'${f.family}';font-style:${f.style};font-weight:${f.weight};${f.stretch ? `font-stretch:${f.stretch};` : ''}font-display:swap;src:url('fonts/${name}') format('woff2');${f.range ? `unicode-range:${f.range}` : ''}}`);
  }
  const holds = (f, weight) => { const [a, b = a] = String(f.weight).split(/\s+/).map(Number); return !(weight < a || weight > b); };
  const first = (fam, weight) => { const mine = picked.filter((f) => f.from && f.family === fam && f.style === 'normal'); const latin = mine.filter((f) => /^(latin|all)$/.test(f.subset)); return [latin, mine].map((l) => l.find((f) => holds(f, weight)) || l[0]).find(Boolean); };
  const all = texts.join(' '); const share = (s) => (all.match(new RegExp(`\\p{Script=${s}}`, 'gu')) || []).length; const lead = Object.keys(SCRIPTS).reduce((a, s) => (share(s) > share(a) ? s : a), 'Latin');      // the alphabet most of the page is written in
  const main = Object.fromEntries([['head', forScript.head[lead] || front.head[0] || head], ['body', forScript.body[lead] || front.body[0] || body]].map(([role, x]) => [role, first(x, role === 'head' ? heading.weight || 700 : 400)]).filter(([, f]) => f).map(([role, f]) => [role, { file: f.from, family: f.family, face: { weight: f.weight, stretch: f.stretch } }]));
  const preload = [...new Set(Object.values(main).map((f) => path.basename(f.file)))]; const stand = {};
  for (const role of ['head', 'body']) { const m = main[role]; if (!m) continue; if (m.family === fonts[role] && standIn?.[role]) stand[role] = standIn[role]; else if (own[role] && m.family === own[role]) { const r = await ownStandIn({ ...m, kind: role === 'head' ? kind : 'sans', weight: 400, stretch: '100%', upper: false, ...(role === 'head' ? { weight: heading.weight, upper: heading.upper } : {}) }); if (r) stand[role] = r; } }
  const inPlace = standInCss(stand); if (inPlace) css.push(...inPlace.split('\n'));
  const sys = kind === 'serif' ? "Georgia, 'Times New Roman', serif" : kind === 'condensed' ? "'Arial Narrow', 'Roboto Condensed', Arial, sans-serif" : "system-ui, 'Segoe UI', Roboto, Arial, sans-serif";
  const cjk = cjkStack(letters, kind);
  const q = (list, tail) => [...new Set(list.filter(Boolean))].map((x) => `'${x}'`).concat(cjk || [], tail).join(', ');
  return { css: css.join('\n'), files, preload, main, missing, families: [...new Set(picked.filter((f) => f.from).map((f) => f.family))], replaced: Boolean(front.head.length || extra.head.length || cjk),
    stacks: { head: q([...front.head, head, ...extra.head, stand.head && 'stand-in-head'], sys), body: q([...front.body, body, ...extra.body, stand.body && 'stand-in-body'], "system-ui, 'Segoe UI', Roboto, Arial, sans-serif"), mono: q([mono], "ui-monospace, 'Cascadia Mono', Consolas, Menlo, monospace") } };
}

/** Chinese, Japanese and Korean fonts are many megabytes; every phone and computer brings good ones. */
function cjkStack(letters, kind) {
  const has = (re) => letters.some((c) => re.test(String.fromCodePoint(c)));
  if (has(/[\p{Script=Hiragana}\p{Script=Katakana}]/u)) return kind === 'serif' ? ["'Hiragino Mincho ProN'", "'Yu Mincho'", "'Noto Serif JP'"] : ["'Hiragino Sans'", "'Yu Gothic'", "'Noto Sans JP'", 'Meiryo'];
  if (has(/\p{Script=Hangul}/u)) return ["'Apple SD Gothic Neo'", "'Malgun Gothic'", "'Noto Sans KR'"];
  if (has(/\p{Script=Han}/u)) return kind === 'serif' ? ["'Songti SC'", "'Noto Serif SC'", 'SimSun'] : ["'PingFang SC'", "'Microsoft YaHei'", "'Noto Sans SC'"];
  return null;
}
