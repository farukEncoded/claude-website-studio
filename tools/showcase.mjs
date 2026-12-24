#!/usr/bin/env node
// Builds the public site: the ten samples, the bakery in all nine looks, fresh pictures of them, and the showcase page.
//   node tools/showcase.mjs [_site] [--check] [--readme]
// --check   opens every page on phone, tablet and computer and stops with exit 1 when something is wrong
// --readme  also writes docs/img/samples.jpg, the picture in README.md
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lib = (f) => import(pathToFileURL(path.join(ROOT, 'skills', 'website-studio', 'scripts', 'lib', f)).href);
const { withBrowser } = await lib('browser.mjs'); const { buildSite } = await lib('build.mjs'); const { serve } = await lib('serve.mjs'); const { checkPages, countOf, findingLines } = await lib('check.mjs');
const { allLooks } = await lib('looks.mjs'); const { atATime, readJson, say } = await lib('util.mjs');

const args = process.argv.slice(2); const out = path.resolve(args.find((a) => !a.startsWith('--')) || '_site'); const check = args.includes('--check'); const readme = args.includes('--readme');
const showcase = path.join(ROOT, 'showcase'); const photos = path.join(showcase, 'photos'); const home = readJson(path.join(showcase, 'site.json')).url; const started = Date.now(); const since = () => `${((Date.now() - started) / 1000).toFixed(0)} s`;
const samples = fs.readdirSync(path.join(ROOT, 'examples')).filter((d) => fs.existsSync(path.join(ROOT, 'examples', d, 'site.json')));
const PHONE = { width: 390, height: 760, mobile: true }; const DESK = { width: 1280, height: 800 };
const pages = []; let wrong = 0;

const made = (what, r) => { const bad = r.problems.filter((p) => p.level === 'error'); if (bad.length) { wrong += bad.length; for (const p of bad) say(`FAIL ${what}: ${p.where}: ${p.what}`); } return r; };
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(photos, { recursive: true });

await withBrowser(async (browser) => {
  // The samples, and one of them in every look. Pages of one project one after the other: they share a cache.
  await atATime(3, samples, async (id) => { const r = made(id, await buildSite(path.join(ROOT, 'examples', id), { out: path.join(out, 'examples', id), url: `${home}examples/${id}/`, browser })); for (const p of r.pages) if (p.slug !== '404') pages.push(`examples/${id}/${p.file}`); });
  for (const [id, look] of Object.entries(allLooks())) { const r = made(`look ${id}`, await buildSite(path.join(ROOT, 'examples', 'bakery'), { out: path.join(out, 'looks', id), look: id, accent: look.accent, url: `${home}looks/${id}/`, browser })); if (r.pages.length) pages.push(`looks/${id}/index.html`); }
  say(`> ${samples.length} samples and ${Object.keys(allLooks()).length} looks built (${since()})`);

  // Pictures of their first screens, without the notice that they are made up: the showcase says it in its own words.
  const site = await serve(out); const shot = async (url, file, size, clip) => { const p = await browser.page(size); await p.goto(site.url + url); await p.evaluate(() => { document.querySelector('.note-bar')?.remove(); document.documentElement.style.setProperty('--over', '0px'); }); await p.loadAll();
    const end = clip || size.mobile || size.scale ? 0 : await p.evaluate(() => Math.round(document.querySelector('main > section')?.getBoundingClientRect().bottom || 0));      // no strip of the next part under the first one
    fs.writeFileSync(path.join(photos, file), await p.screenshot(clip ? { clip } : end > size.height * 0.75 && end < size.height ? { clip: { x: 0, y: 0, width: size.width, height: end } } : {})); await p.close(); };
  const shots = [...samples.flatMap((id) => [[`examples/${id}/index.html`, `s-${id}.png`, DESK], [`examples/${id}/index.html`, `s-${id}-phone.png`, PHONE]]), ...Object.keys(allLooks()).flatMap((id) => [[`looks/${id}/index.html`, `l-${id}.png`, { width: 1280, height: 860 }, { x: 0, y: 0, width: 1280, height: 1120 }], [`looks/${id}/index.html`, `t-${id}.png`, { width: 860, height: 900, scale: 0.4 }]])];
  await atATime(4, shots, (x) => shot(...x)); say(`> ${shots.length} pictures (${since()})`);

  // The showcase itself. Its picture for shared links is the headline and the street of the page, so it is built twice.
  await buildSite(showcase, { out, browser, light: true }); const p = await browser.page({ width: 1200, height: 630 }); await p.goto(`${site.url}index.html`);
  await p.evaluate(() => { document.head.insertAdjacentHTML('beforeend', '<style>.note-bar, .top nav, .top .btn, .top button, .say .ld, .begin, .lb2:not(.in-h) { display: none !important } .top { position: static !important } #street > .in { padding-top: 14px !important } .say { grid-template-columns: 1fr !important } .say .h1 { font-size: 79px; max-width: none } .quay { margin-top: 18px }</style>'); }); await p.loadAll(); fs.writeFileSync(path.join(photos, 'share.png'), await p.screenshot()); await p.close();
  const r = made('showcase', await buildSite(showcase, { out, browser })); for (const p of r.pages) if (p.slug !== '404') pages.push(p.file); say(`> showcase built (${since()})`);

  if (readme) {
    const list = ['bakery', 'bar', 'ice-cream', 'photographer', 'electrician', 'run'].map((id) => `<img src="data:image/png;base64,${fs.readFileSync(path.join(photos, `s-${id}.png`)).toString('base64')}">`).join(''); const p = await browser.page({ width: 1640, height: 700 }); await p.goto(`${site.url}404.html`);
    await p.evaluate((h) => { document.documentElement.innerHTML = `<body style="margin:0;background:#CFE6EE"><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:20px;padding:20px">${h}</div><style>img{width:100%;display:block;border-radius:8px}</style></body>`; }, list); await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
    const height = await p.evaluate(() => Math.ceil(document.querySelector('div').getBoundingClientRect().height)); fs.mkdirSync(path.join(ROOT, 'docs', 'img'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'docs', 'img', 'samples.jpg'), await p.screenshot({ clip: { x: 0, y: 0, width: 1640, height }, format: 'jpeg', quality: 84 })); await p.close();
  }

  if (check) {
    const groups = new Map(); for (const f of pages) { const k = f.includes('/') ? f.split('/').slice(0, 2).join('/') : 'showcase'; groups.set(k, [...(groups.get(k) || []), f]); }
    await atATime(3, [...groups], async ([name, files]) => {
      const x = await checkPages(browser, files.map((f) => ({ url: site.url + f, name: f.replace('.html', '') })), { own: true, sample: true }); const n = countOf(x.findings); const bad = n.errors || x.unfinished.length; if (bad) wrong += 1;
      say(`${bad ? 'FAIL' : 'ok  '} ${name.padEnd(24)} ${String(files.length).padStart(2)} pages, ${n.errors} errors, ${n.warnings} warnings${x.unfinished.length ? `, not finished: ${JSON.stringify(x.unfinished).slice(0, 300)}` : ''}${n.errors || n.warnings ? `\n${findingLines(x.findings.filter((f) => f.level !== 'idea'), 4)}` : ''}`);
    });
  }
  await site.close();
});
const size = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((a, e) => a + (e.isDirectory() ? size(path.join(dir, e.name)) : fs.statSync(path.join(dir, e.name)).size), 0);
say(`${wrong ? 'Something is wrong, see above.' : 'Done.'} ${pages.length} pages, ${(size(out) / 1e6).toFixed(1)} MB in ${out} (${since()})`); process.exitCode = wrong ? 1 : 0;
