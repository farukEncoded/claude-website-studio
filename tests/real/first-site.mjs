// Uses an installed skill like a person would: start, new website, photos, review, looks, change, undo, a second language, pack.
//   node tests/real/first-site.mjs <skill folder> <work folder>
// Needs a browser and the internet (fonts), so it is not part of the unit tests.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { pseudoArabic } from '../everything.mjs';

const [skill, work] = process.argv.slice(2, 4).map((p) => path.resolve(p)); const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const report = path.join(work, 'report'); fs.mkdirSync(report, { recursive: true }); let failed = 0;

function site(...args) {
  const t = Date.now(); const r = spawnSync(process.execPath, [path.join(skill, 'scripts', 'site.mjs'), ...args, '--json'], { encoding: 'utf8', timeout: 600000, maxBuffer: 64e6 });
  let j = null; try { j = JSON.parse(r.stdout); } catch { /* shown below */ } const ok = r.status === 0 && j; console.log(`${ok ? 'ok  ' : 'FAIL'} site ${args[0]} (${((Date.now() - t) / 1000).toFixed(1)} s)`);
  if (!ok) { failed++; console.log(`${r.stdout.slice(-3000)}\n${(r.stderr || '').slice(-2000)}`); } return j || {};
}
function expect(what, yes, detail = '') { console.log(`${yes ? 'ok  ' : 'FAIL'} ${what}${yes ? '' : `: ${detail}`}`); if (!yes) failed++; }
function keep(files, name) { for (const [i, f] of [].concat(files || []).entries()) if (f && fs.existsSync(f)) fs.copyFileSync(f, path.join(report, `${name}${i || ''}${path.extname(f)}`)); }

const start = site('start', '--for', 'bakery', '--fresh');
expect('it can build and look at websites here', start.ready === true && start.look === true, JSON.stringify(start.missing));
expect('it greets a new person', start.firstRun === true && start.ideas?.length === 3);

const made = site('new', 'Corner Bakery', '--type', 'local', '--look', 'almanac', '--about', 'a small bakery', '--out', path.join(work, 'corner-bakery')); const dir = made.dir;
site('photos', 'add', dir, path.join(root, 'examples', 'bakery', 'photos', 'shelf.jpg'), path.join(root, 'examples', 'bakery', 'photos', 'dough.jpg'));
const file = path.join(dir, 'site.json'); const s = JSON.parse(fs.readFileSync(file, 'utf8'));
Object.assign(s, { sample: true, nav: { button: { text: 'Call us', to: 'phone' } }, contact: { phone: '+1 555 0142', email: 'hello@example.com', address: '12 Mill Street\nAnytown, CA 90000', hours: 'tue-fri 7:00-18:00, sat 8:00-13:00, sun-mon closed' }, photos: { 'shelf.jpg': { alt: 'Baskets and shelves full of bread' }, 'dough.jpg': { alt: 'Hands rolling out dough' } } });
s.pages = [{ slug: 'index', title: 'Corner Bakery: bread from seven', description: 'Sourdough, rye and cinnamon rolls, baked during the night and on the shelf at seven, Tuesday to Saturday in Mill Street.', sections: [
  { kind: 'hero', title: 'Warm bread at seven', text: 'Baked during the night in Mill Street. When the shelves are empty, we close.', photo: 'shelf.jpg', button: { text: 'Call us', to: 'phone' }, button2: { text: 'See the bread', to: '#menu' } },
  { kind: 'menu', nav: 'Bread', title: 'On the shelf', items: [{ name: 'Sourdough', price: '$6', text: 'Wheat and a little rye, two days of rest' }, { name: 'Rye', price: '$5.50' }, { name: 'Cinnamon roll', price: '$3' }] },
  { kind: 'story', title: 'By hand, every night', text: 'The dough is shaped by hand, because soft dough does not like machines.', photo: 'dough.jpg' }, { kind: 'visit', title: 'Mill Street 12' }, { kind: 'contact', title: 'Order for Saturday', form: { fields: ['name', 'phone', 'message'] } }] }];
fs.writeFileSync(file, JSON.stringify(s, null, 2));

if (process.platform === 'darwin') {                     // only a Mac can write and read the photos of an iPhone by itself
  const heic = path.join(work, 'IMG_0001.HEIC'); spawnSync('sips', ['-s', 'format', 'heic', path.join(root, 'examples', 'bakery', 'photos', 'dough.jpg'), '--out', heic]);
  const added = site('photos', 'add', dir, heic, '--alt', 'Dough on a table'); expect('an iPhone photo is understood', added.added?.[0]?.file === 'img-0001.jpg' && added.added[0].width > 200, JSON.stringify(added).slice(0, 500));
}
const review = site('review', dir); expect('nothing to fix', review.toFix === 0, JSON.stringify([...(review.content || []), ...(review.layout || [])]).slice(0, 2500));
expect('with the fonts of the look', !(review.content || []).some((x) => x.where === 'fonts'), JSON.stringify(review.content)); expect('light enough for a phone', /KB$/.test(review.pages?.[0]?.firstLoad || ''), review.pages?.[0]?.firstLoad); keep(review.pictures, 'review');
const looks = site('looks', dir); expect('three looks to choose from', looks.looks?.length === 3, JSON.stringify(looks).slice(0, 300)); keep(looks.pictures, 'looks');
const change = site('set', dir, 'menu.rye.price=$5.80', 'look=calm', '--show'); expect('a price and the look are changed', change.changes?.length === 2, JSON.stringify(change).slice(0, 300)); keep(change.pictures, 'changed');
site('undo', dir); expect('and taken back', /\$5\.50/.test(fs.readFileSync(path.join(dir, 'docs', 'index.html'), 'utf8')));

site('translate', dir, 'ar'); const words = path.join(dir, 'i18n', 'ar.json'); const w = JSON.parse(fs.readFileSync(words, 'utf8')); for (const k of Object.keys(w)) if (!k.startsWith('$')) w[k] = pseudoArabic(k); fs.writeFileSync(words, JSON.stringify(w));
const both = site('review', dir); expect('also right to left', both.toFix === 0 && fs.existsSync(path.join(dir, 'docs', 'ar', 'index.html')), JSON.stringify(both.layout || []).slice(0, 2500)); keep(both.pictures, 'both');
const check = site('check', path.join(dir, 'docs')); expect('the finished folder passes on its own', check.errors === 0, JSON.stringify(check.findings || []).slice(0, 1500));
const pack = site('pack', dir); expect('packed for any web host', pack.files > 8, JSON.stringify(pack)); expect('asks before publishing', site('publish', dir).ways?.length === 3);
console.log(failed ? `\n${failed} problem(s)` : '\nEverything worked.'); process.exit(failed ? 1 : 0);
