// Every look with every kind of section, in English and Arabic, on phone, tablet and computer: nothing may be cut off,
// overlap, slide sideways or be too pale. Needs a browser. node tests/real/all-looks.mjs [look,look] [--keep <folder>]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PICTURES, pseudoArabic, writeEverything } from '../everything.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'); const lib = (f) => import(pathToFileURL(path.join(root, 'skills', 'website-studio', 'scripts', 'lib', f)).href);
const { withBrowser } = await lib('browser.mjs'); const { buildSite } = await lib('build.mjs'); const { checkPages, countOf, findingLines } = await lib('check.mjs'); const { prepare, readSite } = await lib('content.mjs'); const { allLooks } = await lib('looks.mjs'); const { planTranslation } = await lib('translate.mjs'); const { serve } = await lib('serve.mjs');
const args = process.argv.slice(2); const keep = args.includes('--keep') ? path.resolve(args[args.indexOf('--keep') + 1]) : null; const names = args[0] && !args[0].startsWith('--') ? args[0].split(',') : Object.keys(allLooks()); const base = keep || fs.mkdtempSync(path.join(os.tmpdir(), 'ws-all-looks-')); let bad = 0;
const examples = path.join(root, 'examples'); const real = { 'wide.png': 'hotel/photos/sea.jpg', 'tall.png': 'photographer/photos/grey.jpg', 'square.png': 'photographer/photos/orange.jpg', 'house.png': 'hotel/photos/lounge.jpg', 'sea.png': 'hotel/photos/evening.jpg', 'face.png': 'bakery/photos/dough.jpg' }; const photos = Object.keys(PICTURES).every((k) => fs.existsSync(path.join(examples, real[k]))) ? Object.fromEntries(Object.entries(real).map(([k, f]) => [k, path.join(examples, f)])) : null;
for (const look of names) {
  const dir = path.join(base, look); fs.rmSync(dir, { recursive: true, force: true }); writeEverything(dir, { look, photos }); const { site } = prepare(readSite(dir), dir); const p = planTranslation(site, 'ar', {}); for (const k of Object.keys(p.file)) if (!k.startsWith('$')) p.file[k] = pseudoArabic(k); fs.mkdirSync(path.join(dir, 'i18n'), { recursive: true }); fs.writeFileSync(path.join(dir, 'i18n', 'ar.json'), JSON.stringify(p.file));
  const started = Date.now(); const r = await buildSite(dir); const s = await serve(path.join(dir, 'docs')); const x = await withBrowser((b) => checkPages(b, r.pages.map((q) => ({ url: s.url + q.file, name: q.file.replace('.html', '') })), { own: true, sample: true })); await s.close(); const n = countOf(x.findings); const wrong = n.errors + x.unfinished.length + r.problems.filter((q) => q.level === 'error').length; bad += wrong;
  console.log(`${wrong ? 'FAIL' : 'ok  '} ${look.padEnd(10)} ${r.pages.length} pages, ${n.errors} errors, ${n.warnings} warnings, ${n.ideas} ideas, ${((Date.now() - started) / 1000).toFixed(1)} s${x.findings.length ? `\n${findingLines(x.findings, 4)}` : ''}${r.problems.length ? `\n${JSON.stringify(r.problems.slice(0, 4))}` : ''}${x.unfinished.length ? `\n${JSON.stringify(x.unfinished)}` : ''}`);
}
if (!keep) fs.rmSync(base, { recursive: true, force: true }); process.exitCode = bad ? 1 : 0;
