// Real pages in a real browser: a site is made, checked, changed, translated, packed and compared through the command line,
// and a page full of known faults shows that the check finds them. Nothing here goes online.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dropFolder } from '../skills/website-studio/scripts/lib/util.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); const TMP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ws-site-'))); const HOME = path.join(TMP, 'home');
fs.mkdirSync(HOME, { recursive: true }); fs.writeFileSync(path.join(HOME, 'config.json'), JSON.stringify({ version: 1, defaults: { outputDir: path.join(HOME, 'Websites') } })); Object.assign(process.env, { WEBSITE_STUDIO_HOME: HOME, WEBSITE_STUDIO_OFFLINE: '1', STUDIO_NO_UPDATE_CHECK: '1' });
const { findBrowser, withBrowser } = await import('../skills/website-studio/scripts/lib/browser.mjs'); const { checkPages, countOf } = await import('../skills/website-studio/scripts/lib/check.mjs'); const { serve } = await import('../skills/website-studio/scripts/lib/serve.mjs');
const { buildSite } = await import('../skills/website-studio/scripts/lib/build.mjs'); const { readSite, writeSite } = await import('../skills/website-studio/scripts/lib/content.mjs'); const { unzip } = await import('../skills/website-studio/scripts/lib/zip.mjs'); const { picture, writeEverything } = await import('./everything.mjs'); const { writeOldSite } = await import('./old-site.mjs');
const skip = !findBrowser() && !process.env.CI ? 'no browser on this computer' : false;
test.after(() => dropFolder(TMP, { patience: 8000 }));

/** The command line, as Claude uses it. */
function site(...args) {
  return new Promise((resolve) => {
    const c = spawn(process.execPath, [path.join(ROOT, 'skills', 'website-studio', 'scripts', 'site.mjs'), ...args, '--json'], { env: { ...process.env, GH_CONFIG_DIR: path.join(HOME, 'gh'), GH_TOKEN: '', GITHUB_TOKEN: '' } }); let out = ''; let err = '';
    c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { err += d; }); c.on('close', (status) => { let data = null; try { data = JSON.parse(out); } catch { /* shown by the assert */ } resolve({ status, data, all: out + err }); });
  });
}
const html = (dir, f = 'index.html') => fs.readFileSync(path.join(dir, 'docs', f), 'utf8');

const FAULTS = `<!DOCTYPE html><html><head><title></title><meta name="viewport" content="width=device-width, user-scalable=no"><style>body{margin:0;font:16px Arial;color:#222}.pale{color:#bbb}.tiny{font-size:9px}.wide{width:1500px;background:#eee}.cut{width:90px;overflow:hidden;white-space:nowrap}.a{position:absolute;top:300px;left:10px}.box{height:420px}img{display:block}</style></head><body>
<h1>First</h1><h1>Second</h1><h4>Skipped two levels</h4><p class="pale">Words that are far too pale to read</p><p class="tiny">Words that are far too small to read</p><div class="wide">Wider than any phone</div><p class="cut">This sentence is cut off after a few words</p>
<p class="a">One text lies here</p><p class="a">Another text on top of it</p><div class="box"></div><img src="there.png" width="300" height="60"><img src="gone.png" alt="Missing"><a href="#">Nowhere</a> <a href="#not-there">A part that does not exist</a> <a href="missing.html">Missing page</a> <svg width="200" height="60"><a href="drawn.html"><text y="30">Link in a drawing</text></a></svg> <button></button><form><input name="mail" placeholder="Email"><button>Send</button></form></body></html>`;

test('the check finds known faults and says how to fix them', { skip }, async () => {
  const dir = path.join(TMP, 'faults'); fs.mkdirSync(dir); fs.writeFileSync(path.join(dir, 'index.html'), FAULTS); fs.writeFileSync(path.join(dir, 'there.png'), picture(300, 200, [80, 80, 200])); const s = await serve(dir);
  const r = await withBrowser((b) => checkPages(b, [{ url: `${s.url}index.html`, name: 'index' }], { sizes: ['phone', 'computer'] })); await s.close(); const codes = new Set(r.findings.map((f) => f.code));
  for (const c of ['contrast', 'text-small', 'too-wide', 'text-cut', 'text-overlap', 'picture-no-alt', 'picture-stretched', 'picture-broken', 'link-dead', 'link-nowhere', 'link-broken', 'no-name', 'field-placeholder', 'form-dead', 'many-h1', 'heading-skip', 'no-lang', 'no-title', 'no-zoom', 'no-description']) assert.ok(codes.has(c), `finds ${c}; found: ${[...codes].join(', ')}`);
  assert.ok(r.findings.some((f) => f.code === 'link-broken' && /drawn\.html/.test(f.what)), 'also inside a drawing'); assert.ok(r.findings.every((f) => f.what && f.fix && f.sizes), 'every finding says what and how'); assert.deepEqual(r.unfinished, []);
});

test('a file that a busy computer lost for a moment is looked at again', { skip }, async () => {
  const pic = picture(300, 200, [200, 80, 80]); let pages = 0; const lost = [];
  const web = http.createServer((q, r) => {
    const n = q.url.match(/^\/pic-(\d+)\.png$/)?.[1];
    if (n === '1') { lost.push(q.url); return q.socket.destroy(); }       // only the picture of the first visit is lost
    if (!n && q.url !== '/') { r.writeHead(204); return r.end(); }          // the browser also asks for an icon
    r.writeHead(200, { 'Content-Type': n ? 'image/png' : 'text/html' }); r.end(n ? pic : `<!DOCTYPE html><html lang="en"><head><title>One picture</title><meta name="viewport" content="width=device-width"></head><body><h1>One picture</h1><img src="/pic-${++pages}.png" width="300" height="200" alt="A red square"></body></html>`);
  }); await new Promise((r) => web.listen(0, '127.0.0.1', r));
  const r = await withBrowser((b) => checkPages(b, [{ url: `http://127.0.0.1:${web.address().port}/`, name: 'index' }], { sizes: ['phone'], links: false })); web.close(); web.closeAllConnections?.();
  assert.ok(lost.length > 0); assert.equal(pages, 2, 'one visit more'); assert.deepEqual(r.findings.filter((f) => f.code === 'picture-broken'), []);
});

test('every kind of section, on phone and computer, has no fault', { skip }, async () => {
  const dir = writeEverything(path.join(TMP, 'all'), { look: 'orbit', languages: [] }); const built = await buildSite(dir); assert.deepEqual(built.problems.filter((p) => p.level === 'error'), []); const s = await serve(built.out);
  const r = await withBrowser((b) => checkPages(b, built.pages.map((p) => ({ url: s.url + p.file, name: p.file.replace('.html', '') })), { own: true, sample: true, sizes: ['phone', 'computer'] })); await s.close();
  assert.equal(countOf(r.findings).errors, 0, JSON.stringify(r.findings.filter((f) => f.level === 'error').slice(0, 3))); assert.deepEqual(r.unfinished, []);
  assert.match(html(dir, 'rules.html'), /<img alt="The house seen from the quay" src="assets\/[^"]+" srcset="assets\/[^"]+ 480w, assets\/[^"]+ 960w, assets\/[^"]+ 1600w" width="1600" height="900" sizes="\(min-width: 900px\) 50vw, 100vw" loading="lazy">/, 'a picture in an own part gets its sizes');
  for (const p of built.pages) { const t = html(dir, p.file); assert.ok(!/<(?:script|link|img|iframe)[^>]+(?:src|href)="https?:(?!\/\/[^"]*"[^>]*rel=)/i.test(t.replace(/<link rel="(?:canonical|alternate)"[^>]*>/g, '')), `${p.file} loads nothing from elsewhere`); assert.ok(!/document\.cookie|localStorage/.test(t)); }
});

test('a website on the internet: every page once, with the weight of a first visit', { skip }, async () => {
  const pic = picture(500, 300, [30, 90, 160]); const page = (t) => `<!DOCTYPE html><html lang="en"><head><title>${t}</title><meta name="viewport" content="width=device-width"><meta name="description" content="A page that a browser may keep, as on most web hosts."></head><body><nav><a href="/shop/index.html">Start page</a> <a href="/shop/">Shop</a> <a href="/shop/bread/">Our bread</a></nav><h1>${t}</h1><img src="/pic.png" alt="Blue" width="300" height="180"></body></html>`;
  const web = http.createServer((q, r) => { const png = q.url === '/pic.png'; r.writeHead(200, { 'Content-Type': png ? 'image/png' : 'text/html', 'Cache-Control': 'max-age=600' }); r.end(png ? pic : page(q.url.includes('bread') ? 'Bread' : 'Shop')); }); await new Promise((r) => web.listen(0, '127.0.0.1', r));
  const r = await site('check', `http://127.0.0.1:${web.address().port}/shop/`, '--pages', '6'); web.close(); web.closeAllConnections?.(); assert.ok(r.data?.ok, r.all.slice(0, 600)); assert.deepEqual(r.data.checked.map((p) => p.name), ['shop', 'bread']); for (const p of r.data.checked) assert.ok(!/^0 KB$/.test(p.firstLoad), `${p.name}: ${p.firstLoad}`);
});

test('an own part may hold the main heading and show in its own way what is selected', { skip }, async () => {
  const dir = path.join(TMP, 'own'); writeSite(dir, { version: 1, name: 'Bella', language: 'en', look: { id: 'ledger' }, sample: true, pages: [{ slug: 'index', title: 'Bella', description: 'A page that starts with a part drawn for this website only.', sections: [{ kind: 'custom', html: '<div class="in"><h1 class="h1">Bella</h1><style>.w{outline:none}.w:focus-visible rect{stroke:#000;stroke-width:4}</style><svg width="200" height="80"><a class="w" href="#more" aria-label="More"><rect width="200" height="80" fill="#eee"/></a></svg></div>' }, { kind: 'text', id: 'more', title: 'More', text: 'A few words.' }] }] });
  const built = await buildSite(dir); assert.equal(html(dir).match(/<h1/g).length, 1); const s = await serve(built.out); const r = await withBrowser((b) => checkPages(b, [{ url: `${s.url}index.html`, name: 'index' }], { own: true, sample: true, sizes: ['computer'] })); await s.close(); assert.deepEqual(r.findings.filter((f) => f.level !== 'idea').map((f) => f.code), []);
});

test('the picture for shared links: drawn from the page, or an own one', { skip }, async () => {
  const dir = path.join(TMP, 'card'); fs.mkdirSync(path.join(dir, 'photos'), { recursive: true }); fs.writeFileSync(path.join(dir, 'photos', 'card.png'), picture(1200, 630, [200, 40, 40])); const page = { version: 1, name: 'Bella', language: 'en', look: { style: 'signal' }, sample: true, url: 'https://example.com/', photos: { 'card.png': { alt: 'Red', credit: 'Red by Ann' } }, pages: [{ slug: 'index', title: 'Bella', description: 'A page with one long word in its headline, for the picture.', sections: [{ kind: 'hero', title: 'Donaudampfschifffahrt before breakfast' }] }] };
  const card = async (more) => { writeSite(dir, { ...page, ...more }); const r = await buildSite(dir); return { bytes: fs.readFileSync(path.join(dir, 'docs', 'assets', 'share.jpg')), problems: r.problems.filter((p) => p.level === 'error') }; }; const drawn = await card({}); const { imageInfo } = await import('../skills/website-studio/scripts/lib/images.mjs'); const size = imageInfo(drawn.bytes); assert.deepEqual([size.width, size.height], [1200, 630]); assert.ok(!/Red by Ann/.test(html(dir)));
  const own = await card({ share: 'photos/card.png' }); assert.ok(!own.bytes.equals(drawn.bytes)); assert.deepEqual(own.problems, []); assert.match(html(dir), /Red by Ann/, 'its credit is on the page'); assert.match(html(dir), /og:image" content="https:\/\/example\.com\/assets\/share\.jpg/);
  const gone = await card({ share: 'photos/none.png' }); assert.equal(gone.problems.length, 1); assert.ok(gone.bytes.equals(drawn.bytes), 'back to the drawn one');
});

test('on a phone every link of the menu can be reached, however many there are', { skip }, async () => {
  const part = (i) => ({ kind: 'text', id: `part${i}`, nav: `Part ${i}`, title: `Part ${i}`, text: 'A few words.' }); const base = { version: 1, name: 'Bella', language: 'en', look: { id: 'ledger' }, contact: { phone: '+44 1632 960123' }, sample: true };
  for (const [name, links, extra] of [['one', 1, {}], ['two', 2, { nav: { button: { text: 'Call us', to: 'phone' } } }], ['four', 4, { nav: { button: { text: 'Call us', to: 'phone' } } }], ['button', 0, { nav: { button: { text: 'Call us', to: 'phone' } } }]]) {
    const dir = path.join(TMP, `menu-${name}`); fs.mkdirSync(dir); writeSite(dir, { ...base, ...extra, pages: [{ slug: 'index', title: 'Bella', description: 'A page with a few parts to try the menu on a phone.', sections: [{ kind: 'hero', title: 'Bella' }, ...Array.from({ length: links }, (_, i) => part(i + 1))] }] });
    const built = await buildSite(dir); const s = await serve(built.out);
    const seen = await withBrowser(async (b) => { const p = await b.page({ width: 390, height: 844, mobile: true }); await p.goto(`${s.url}index.html`); return p.evaluate(() => { const shown = () => [...document.querySelectorAll('.nav-p a')].filter((a) => a.checkVisibility() && a.getBoundingClientRect().right <= innerWidth + 1).map((a) => a.textContent.trim()); const first = shown(); const b = document.querySelector('.nav-b'); if (!b) return { first, then: first }; b.click(); const then = shown(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return { first, then, closed: shown().length === 0 }; }); }); await s.close();
    for (let i = 1; i <= links; i++) assert.ok(seen.then.includes(`Part ${i}`), `${name}: Part ${i} is there (${JSON.stringify(seen)})`); if (links > 2) assert.deepEqual([seen.first.length, seen.closed], [0, true]); if (!links) assert.deepEqual(seen.then, ['Call us']);
  }
});

test('the small page script: pictures open large, forms fill in the message, old news goes away', { skip }, async () => {
  const dir = path.join(TMP, 'script'); fs.mkdirSync(path.join(dir, 'photos'), { recursive: true }); for (const [n, c] of [['a', [200, 80, 80]], ['b', [80, 200, 80]]]) fs.writeFileSync(path.join(dir, 'photos', `${n}.png`), picture(900, 600, c));
  const form = (via) => ({ kind: 'contact', id: via, title: 'Order', form: { via, subject: 'Order', fields: ['name', { name: 'size', label: 'Size', options: ['small', 'large'] }, 'message'] } }); const cols = Array.from({ length: 9 }, (_, i) => `Column ${i}`);
  writeSite(dir, { version: 1, name: 'Bella', language: 'en', look: { id: 'orbit' }, sample: true, notice: { text: 'Closed on 1 May', until: '2020-05-01' }, contact: { whatsapp: '+44 7700 900123', email: 'hello@bella.example' }, photos: { 'a.png': { alt: 'Red' }, 'b.png': { alt: 'Green' } },
    pages: [{ slug: 'index', title: 'Bella', description: 'A page that tries every small extra of the page script.', sections: [{ kind: 'hero', title: 'Bella' }, { kind: 'gallery', title: 'Pictures', photos: ['a.png', { photo: 'b.png', text: 'The *green* one' }] }, { kind: 'table', id: 'wide', title: 'Wide', columns: cols, rows: [cols] }, { kind: 'table', id: 'small', title: 'Small', columns: ['A', 'B'], rows: [['1', '2']] }, form('whatsapp'), form('email')] }] });
  const built = await buildSite(dir); assert.deepEqual(built.problems.filter((p) => p.level === 'error'), []); const s = await serve(built.out);
  const r = await withBrowser(async (b) => { const p = await b.page({ width: 390, height: 844, mobile: true }); await p.goto(`${s.url}index.html`); await p.loadAll(); return p.evaluate(async () => {
    const q = (x) => document.querySelector(x); const out = { notice: Boolean(q('.note-bar')), wide: q('#wide .scr').classList.contains('over'), small: q('#small .scr').classList.contains('over') };
    q('.gal a').click(); const box = q('dialog.box'); out.open = box.open; out.alt = box.querySelector('img').alt; box.querySelector('.n').click(); out.next = [box.querySelector('img').alt, box.querySelector('p').textContent]; box.querySelector('.n').click(); out.round = box.querySelector('img').alt; out.names = [...box.querySelectorAll('button')].every((x) => x.getAttribute('aria-label')); box.querySelector('.x').click(); out.closed = !box.open;
    let sent = null; window.open = (u) => { sent = u; return {}; }; const f = q('#whatsapp form'); f.querySelector('[name=name]').value = 'Åsa & Bo'; f.querySelector('select').value = 'large'; f.querySelector('textarea').value = 'Two loaves, please?'; f.requestSubmit(); out.sent = sent; out.mail = q('#email form').getAttribute('action'); return out;
  }); }); await s.close();
  assert.deepEqual([r.notice, r.wide, r.small], [false, true, false]); assert.deepEqual([r.open, r.alt, r.next, r.round, r.names, r.closed], [true, 'Red', ['Green', 'The green one'], 'Red', true, true]);
  const u = new URL(r.sent); assert.equal(u.origin + u.pathname, 'https://wa.me/447700900123'); assert.equal(u.searchParams.get('text'), 'Order\nName: Åsa & Bo\nSize: large\n\nTwo loaves, please?'); assert.equal(r.mail, 'mailto:hello@bella.example');
});

test('from a name to a finished site: new, write, photos, review, change, undo, translate, pack', { skip }, async () => {
  const made = await site('new', 'Bella Bakery', '--type', 'local', '--look', 'almanac', '--about', 'a small bakery in Bristol'); assert.equal(made.status, 0, made.all); const dir = made.data.dir; assert.equal(path.dirname(dir), path.join(HOME, 'Websites')); assert.ok(made.data.ask.length && made.data.sections.includes('hero'));
  const early = await site('build', dir); assert.equal(early.status, 2, 'an unwritten site is not called finished'); assert.ok(early.data.problems.some((p) => /not written yet/.test(p.what)));
  const shots = path.join(TMP, 'pictures of hers'); fs.mkdirSync(shots); fs.writeFileSync(path.join(shots, 'IMG_0001.png'), picture(1500, 1000, [190, 140, 80])); const added = await site('photos', 'add', dir, shots); assert.equal(added.status, 0, added.all); assert.equal(added.data.added.length, 1); const file = path.basename(added.data.added[0].file);
  const s = readSite(dir); s.sample = true; s.nav = { button: { text: 'Call us', to: 'phone' } }; s.contact = { phone: '+44 117 496 0123', address: '3 Mill Lane\nBristol', hours: 'tue-sat 7:00-14:00, sun-mon closed' }; s.photos = { [file]: { alt: 'Loaves on a wooden shelf' } };
  s.pages = [{ slug: 'index', title: 'Bella Bakery: bread from Mill Lane', description: 'Sourdough and rolls from the stone oven on Mill Lane in Bristol, Tuesday to Saturday from seven until the shelves are empty.', sections: [{ kind: 'hero', title: 'Bread from Mill Lane', text: 'Baked during the night, on the shelf at seven.', photo: file, button: { text: 'Call the shop', to: 'phone' } }, { kind: 'menu', title: 'On the shelf', items: [{ name: 'Mill loaf', price: '£4.20', text: 'Rye and wheat, two days of rest' }, { name: 'Roll', price: '£0.80' }] }, { kind: 'visit', title: 'Find us' }] }]; writeSite(dir, s);
  const review = await site('review', dir); assert.equal(review.status, 0, review.all); assert.equal(review.data.toFix, 0, review.all); assert.ok(review.data.pictures.length && review.data.pictures.every((p) => fs.existsSync(p))); assert.match(html(dir), /<h1[^>]*>Bread from Mill Lane<\/h1>/); assert.match(html(dir), /"openingHours|openingHoursSpecification/); assert.match(html(dir), /srcset="/);
  const change = await site('set', dir, 'menu.roll.price=£0.90', 'accent=#1F6F5C'); assert.equal(change.status, 0, change.all); assert.equal(change.data.changes[0].before, '£0.80'); assert.match(html(dir), /£0\.90/);
  const wrong = await site('set', dir, 'menu.cake.price=£3'); assert.equal(wrong.status, 1); assert.match(wrong.data.error, /There is no "cake" in menu/);
  const back = await site('undo', dir); assert.equal(back.status, 0, back.all); assert.match(html(dir), /£0\.80/); assert.doesNotMatch(html(dir), /£0\.90/); assert.ok(!readSite(dir).look.accent);
  const ar = await site('translate', dir, 'ar'); const f = path.join(dir, 'i18n', 'ar.json'); assert.ok(ar.data.languages[0].missing.length > 5); const words = JSON.parse(fs.readFileSync(f, 'utf8')); for (const k of Object.keys(words)) if (!k.startsWith('$')) words[k] = 'خبز'; fs.writeFileSync(f, JSON.stringify(words)); assert.equal((await site('build', dir)).status, 0); assert.match(html(dir, 'ar/index.html'), /<html lang="ar" dir="rtl"/); assert.match(html(dir), /hreflang|lang="ar"/);
  const pack = await site('pack', dir); assert.equal(pack.status, 0, pack.all); const names = unzip(fs.readFileSync(pack.data.file)).map((x) => x.name); assert.ok(names.includes('index.html') && names.includes('ar/index.html') && !names.some((n) => /site\.json|FACTS|\.studio/.test(n)), 'the editable project stays at home');
  const one = await site('pack', dir, '--single'); assert.ok(!/(?:src|href)="assets\//.test(fs.readFileSync(one.data.file, 'utf8')), 'one file without anything beside it');
  const where = await site('publish', dir); assert.equal(where.data.ways.length, 3); assert.equal(where.data.ways[0].ready, false, 'nobody is logged in here');
});

test('an old website is read, and what the new one lacks is named', { skip }, async () => {
  const old = await serve(writeOldSite(path.join(TMP, 'old'))); const dir = path.join(TMP, 'new-garage');
  try {
    const read = await site('context', old.url, '--out', dir, '--pages', '10'); assert.equal(read.status, 0, read.all); assert.ok(read.data.facts.phones.some((p) => /555 0110/.test(p))); assert.ok(read.data.pages.length >= 4); assert.ok(!fs.existsSync(path.join(dir, 'site.json')), 'reading makes no website');
    const words = fs.readFileSync(read.data.pages.find((p) => p.name === 'contact').file, 'utf8'); assert.match(words, /Breakdown service at night ?: \+1 555 0187/); assert.ok(!/\.night|color:|top:0/.test(words), 'style sheets are not text');
    const made = await site('new', "Miller's Garage", '--type', 'trades', '--out', dir); assert.equal(made.status, 0, made.all); const s = readSite(dir); s.sample = true; s.contact = { phone: '+1 555 0110' }; s.pages = [{ slug: 'index', title: "Miller's Garage", description: 'Repairs, inspections and tyres for every make, with the price before we start, in our workshop on Station Road.', sections: [{ kind: 'hero', title: 'You know the price before we start', text: 'Repairs, inspections and tyres.', button: { text: 'Call the workshop', to: 'phone' } }] }]; writeSite(dir, s);
    const c = await site('compare', dir); assert.equal(c.status, 0, c.all); const what = JSON.stringify(c.data.missing); assert.match(what, /garage@example\.com/); assert.match(what, /\$79\.50|Price|price/); assert.ok(c.data.redirects && Object.keys(c.data.redirects).length >= 2, 'old addresses are listed');
  } finally { await old.close(); }
});
