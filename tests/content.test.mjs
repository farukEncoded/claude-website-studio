// site.json: what is understood, what is refused, how it is changed, translated and read for mistakes. No browser needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { hasWords, linker, prepare, readSite, sectionIds, siteTexts, tidy, uiWords, isRtl } from '../skills/website-studio/scripts/lib/content.mjs';
import { applySet, locate, placesOf } from '../skills/website-studio/scripts/lib/revise.mjs';
import { checkWords, claimNumbers, hasSource, toConfirm } from '../skills/website-studio/scripts/lib/words.mjs';
import { planTranslation } from '../skills/website-studio/scripts/lib/translate.mjs';
import { daysText, hoursFrom, photoRows, timeText, twoColumns } from '../skills/website-studio/scripts/lib/render.mjs';
import { allLooks, getLook, palette, paletteCss } from '../skills/website-studio/scripts/lib/looks.mjs';
import { contrast, parseHex } from '../skills/website-studio/scripts/lib/colors.mjs';
import { inline, markdown, plain } from '../skills/website-studio/scripts/lib/text.mjs';
import { ownWords, pickIdeas } from '../skills/website-studio/scripts/lib/start.mjs';
import { guessType, skeleton, siteTypes } from '../skills/website-studio/scripts/lib/project.mjs';
import { dnsHelp, secretsIn } from '../skills/website-studio/scripts/lib/publish.mjs';
import { address, isAddress } from '../skills/website-studio/scripts/lib/pictures.mjs';
import { factsIn } from '../skills/website-studio/scripts/lib/context.mjs';
import { canUseProxy, clone, loadPreset, nearest, parseArgs, proxyEnv, restart, slugify } from '../skills/website-studio/scripts/lib/util.mjs';
import { everything } from './everything.mjs';

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-content-')); test.after(() => fs.rmSync(TMP, { recursive: true, force: true }));
const said = (site) => prepare(site, TMP).problems.map((p) => `${p.level} ${p.where}: ${p.what}`);

test('the sample with every section has nothing to complain about', () => { assert.deepEqual(said(everything()), []); });

test('mistakes in site.json are named in plain words', () => {
  const s = everything(); s.pages[0].sections.push({ kind: 'galery', photos: [] }, { kind: 'stats', items: [] }, { kind: 'cta', title: 'x', colour: 'red', tone: 'loud' }); s.pages.push({ slug: 'About Us', title: 'x', description: 'y', sections: [{ kind: 'text', text: 'x' }] });
  const all = said(s).join('\n'); assert.match(all, /no section called "galery"/); assert.match(all, /has no items yet/); assert.match(all, /"colour" is not used/); assert.match(all, /"loud" is not a background/); assert.match(all, /"About Us" cannot be a page address/);
  assert.match(prepare({ ...everything(), pages: [{ slug: 'index', title: 'x', sections: [{ kind: 'galery' }] }] }, TMP).problems.find((p) => /galery/.test(p.what)).fix, /Did you mean gallery/);
  assert.throws(() => prepare({ name: 'x', lang: 'not a language', pages: [] }, TMP), /not a language code/);
});

test('words that would never reach the page are reported', () => {
  const page = (...sections) => ({ name: 'x', lang: 'en', pages: [{ slug: 'index', title: 'x', description: 'y'.repeat(80), sections }] }); const one = (...s) => prepare(page(...s), TMP);
  assert.match(one({ kind: 'menu', groups: [{ title: 'Bread', items: [{ name: 'Rye', description: 'dark' }] }] }).problems[0].what, /"description" is not used by the entries of this section, so it does not reach the page/); assert.match(one({ kind: 'menu', items: [{ name: 'Rye', description: 'dark' }] }).problems[0].fix, /name, title, text, price, tags/);
  const seen = one({ kind: 'gallery', photos: ['a.jpg', { photo: 'b.jpg', alt: 'A red boat' }] }, { kind: 'story', title: 'x', text: 'y', photo: 'photos/c.jpg', alt: 'Two bakers' }); assert.deepEqual(seen.problems, []); assert.equal(seen.site.photos['b.jpg'].alt, 'A red boat'); assert.equal(seen.site.photos['c.jpg'].alt, 'Two bakers');
});

test('a broken site.json says where', () => {
  fs.writeFileSync(path.join(TMP, 'site.json'), '{\n  "name": "x"\n  "lang": "en"\n}'); assert.throws(() => readSite(TMP), (e) => /not valid JSON/.test(e.message) && /line 3/.test(e.message) && /undo|Look at/.test(e.fix));
});

test('an unwritten section is reported once and stays off the page', () => {
  const { site, problems } = prepare({ name: 'x', pages: [{ slug: 'index', title: 'x', description: 'y'.repeat(80), sections: [{ kind: 'quote', $write: 'A real review.', text: '' }, { kind: 'text', text: 'Hello there' }] }] }, TMP);
  assert.equal(problems.length, 1); assert.match(problems[0].what, /not written yet/); assert.equal(site.pages[0].sections[0].$empty, true);
});

test('links lead to pages, sections, people and files, and a dead end is reported', () => {
  const { site } = prepare(everything(), TMP); const found = []; const make = (page, lang = 'en') => linker({ site, dir: TMP, lang, main: 'en', page: site.pages.find((p) => p.slug === page), up: lang === 'en' ? '' : '../', problem: (...x) => found.push(x), useFile: (f) => f }); const go = make('index');
  assert.equal(go('phone').href, 'tel:+15550142'); assert.equal(go('whatsapp').href, 'https://wa.me/15550143'); assert.equal(go('email').href, 'mailto:hello@example.com'); assert.match(go('map').href, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=14%20Harbour/);
  assert.equal(go('offers').href, 'offers.html'); assert.equal(go('offers#menu').href, 'offers.html#menu'); assert.equal(go('#rooms').href, '#rooms'); assert.equal(go('#menu').href, 'offers.html#menu', 'a section on another page is found'); assert.equal(go('https://example.org/x').attrs, ' rel="noopener"'); assert.deepEqual(found, []);
  assert.equal(go('ofers'), null); assert.match(found.pop()[3], /Did you mean offers/); assert.equal(go('javascript:alert(1)'), null); assert.equal(go('#nowhere'), null); assert.equal(go(''), null); assert.equal(found.length, 3);
});

test('words, prices and times are told apart', () => {
  for (const t of ['Bread', 'Pão', 'من', '面包']) assert.ok(hasWords(t), t); for (const t of ['$3.40', '12 EUR', '7:30', '2027', '€ 4,50', '10%']) assert.ok(!hasWords(t), t);
});

test('days and hours read naturally in several languages', () => {
  assert.equal(daysText('mon-fri', 'en', 'Daily'), 'Monday – Friday'); assert.equal(daysText('daily', 'en', 'Daily'), 'Daily'); assert.match(daysText('sat, sun', 'de', 'Täglich'), /Samstag.*Sonntag/); assert.equal(timeText('19:30', 'de'), '19:30'); assert.match(timeText('19:30', 'en'), /7:30\s?pm/i); assert.equal(timeText('19:30', 'en', 24), '19:30');
});

test('opening hours can be written the way people say them', () => {
  assert.deepEqual(hoursFrom('mon-fri 7:00-18:00, sat 8-13, sun closed'), [{ days: 'mon-fri', open: '7:00', close: '18:00' }, { days: 'sat', open: '8:00', close: '13:00' }, { days: 'sun', closed: true }]);
  assert.deepEqual(hoursFrom('Sat, Sun: 9am - 5pm; mon-wed 8-12, 14-18'), [{ days: 'Sat, Sun', open: '9:00', close: '17:00' }, { days: 'mon-wed', open: '8:00', close: '12:00' }, { days: 'mon-wed', open: '14:00', close: '18:00' }]); assert.deepEqual(hoursFrom('daily 6-10pm'), [{ days: 'daily', open: '18:00', close: '22:00' }]); assert.deepEqual(hoursFrom('fri 11am to 12am'), [{ days: 'fri', open: '11:00', close: '0:00' }]);
  for (const t of ['', 'whenever', 'mon-fri', 'mon 8', 'mon 8-25', '8-12', 'someday 8-12']) assert.equal(hoursFrom(t), null, t);
  assert.equal(prepare({ name: 'x', contact: { hours: 'mon 8-12' }, pages: [] }, TMP).site.contact.hours[0].open, '8:00'); assert.match(said({ name: 'x', contact: { hours: 'mornings' }, pages: [] })[0], /cannot be read/);
});

test('an address works with and without https', () => {
  assert.ok(isAddress('www.example.com') && isAddress('example.co.uk/menu?x=1') && isAddress('localhost:3000') && isAddress('https://a.b')); for (const x of ['index.html', 'C:/Sites/shop', './shop', 'shop', '', null]) assert.ok(!isAddress(x), String(x));
  assert.equal(address('www.example.com/a'), 'https://www.example.com/a'); assert.equal(address('localhost:3000'), 'http://localhost:3000'); fs.mkdirSync(path.join(TMP, 'my.site')); assert.ok(!isAddress(path.join(TMP, 'my.site')));
});

test('text marks become safe HTML', () => {
  assert.equal(inline('**Now** <b>x</b> & *you*'), '<strong>Now</strong> &lt;b&gt;x&lt;/b&gt; &amp; <em>you</em>'); assert.equal(inline('[Menu](menu)', (to) => ({ href: `${to}.html` })), '<a href="menu.html">Menu</a>'); assert.equal(inline('[Menu](menu)'), 'Menu', 'without a target only the words stay');
  assert.equal(plain('**Fresh** [bread](menu)'), 'Fresh bread'); assert.equal(markdown('## A\n\n- one\n- two\n\ntext', () => null), '<h2>A</h2>\n<ul><li>one</li><li>two</li></ul>\n<p>text</p>');
});

test('one change at a time, by name or by number', () => {
  const s = everything(); const change = (e, o) => applySet(s, e, o);
  assert.equal(change('hero.title=New title').before, 'Wake up to the sound of the harbour'); assert.equal(s.pages[0].sections[0].title, 'New title'); change('phone=+1 555 0177'); assert.equal(s.contact.phone, '+1 555 0177');
  change('menu.porridge.price=$5.50'); assert.equal(s.pages[1].sections[2].groups[0].items[1].price, '$5.50'); change('faq.2.a=In the street.'); assert.equal(s.pages[0].sections[8].items[1].a, 'In the street.');
  change('hero.button=Ask now'); assert.deepEqual(s.pages[0].sections[0].button, { text: 'Ask now', to: '#contact' }, 'the target of a button stays'); change('focus:sea.png=20% 30%'); assert.equal(s.photos['sea.png'].focus, '20% 30%');
  change('menu.breakfast+=Soup | $6 | with mint'); assert.deepEqual(s.pages[1].sections[2].groups[0].items.at(-1), { name: 'Soup', price: '$6', text: 'with mint' }); assert.equal(change('menu.soup=').removed, true); assert.equal(s.pages[1].sections[2].groups[0].items.length, 3);
  change('hours=mon-fri 7-18, sat 8-13'); assert.deepEqual(s.contact.hours[1], { days: 'sat', open: '8:00', close: '13:00' }); change('menu.porridge=Oat porridge | $6'); assert.equal(s.pages[1].sections[2].groups[0].items[1].name, 'Oat porridge'); change('gallery.2=new.jpg'); assert.equal(s.pages[0].sections[5].photos[1].photo, 'new.jpg');
  change('title=Offers', { page: 'offers' }); assert.equal(s.pages[1].title, 'Offers');
});

test('a change that fits nothing or two things changes nothing', () => {
  const s = everything(); const before = JSON.stringify(s); assert.throws(() => applySet(s, 'herro.title=x'), (e) => /Did you mean hero/.test(e.fix)); assert.throws(() => applySet(s, 'about/story.text=x'), /There is no page "about"/); assert.throws(() => applySet(s, 'menu.pizza.price=9'), (e) => /There is no "pizza" in menu/.test(e.message) && /porridge/.test(e.fix)); assert.throws(() => applySet(s, 'hero.titel=x'), (e) => /Did you mean title/.test(e.fix)); assert.throws(() => applySet(s, 'menu.porridge.prise=9'), (e) => /There is no "prise"/.test(e.message) && /price/.test(e.fix));
  assert.throws(() => applySet(s, 'hero=x'), (e) => /whole section/.test(e.message) && /hero\.title/.test(e.fix)); assert.throws(() => applySet(s, 'menu.porridge=x'), (e) => /several parts/.test(e.message) && /menu\.porridge\.price/.test(e.fix)); assert.throws(() => applySet(s, 'menu.groups=x'), /is a list/); assert.throws(() => applySet(s, 'hours=mornings'), /opening hours/); assert.throws(() => applySet(s, 'contact.form=x'), /./); assert.throws(() => applySet(s, 'just words'), /is not a change/);
  assert.equal(JSON.stringify(s), before);
});

test('every place that is listed can be found again', () => {
  const s = everything(); const places = placesOf(clone(s)); assert.ok(places.length > 150); assert.equal(new Set(places.map((p) => p.place)).size, places.length, 'no place twice');
  for (const p of places) { const at = locate(s, p.place); const v = at.holder[at.key]; assert.ok(v !== undefined, p.place); }
});

test('the word check finds placeholders, claims without a source and invented reviews', () => {
  const site = prepare({ name: 'Bella', lang: 'en', contact: { phone: '+44 20 7946 0123' }, pages: [{ slug: 'index', title: 'Bella', description: 'Bread and cakes in Bristol, baked every night in the stone oven on Mill Lane.', sections: [
    { kind: 'hero', title: 'Your headline here', text: 'Trusted by 5,000 customers.', button: { text: 'Learn more', to: 'phone' } }, { kind: 'quote', text: 'Best croissants in town, every single time.', by: 'Anna K.' }, { kind: 'menu', items: [{ name: 'Baguette', price: '$3.40' }, { name: 'Rye loaf', price: '$6' }] }, { kind: 'text', text: 'Call 020 7946 0999 for orders.' }] }] }, TMP).site;
  const found = (source) => checkWords(site, source).issues.map((i) => `${i.level}: ${i.problem}`).join('\n');
  const none = found('Baguette 3.40'); assert.match(none, /error: This is placeholder text/); assert.match(none, /Nobody has confirmed "5,000 customers"/); assert.match(none, /error: This review by Anna K\. is not in what the person gave you/); assert.match(none, /1 price is not in what/); assert.match(none, /"Learn more" does not say what happens/); assert.match(none, /differs from the one in the contact data/);
  const all = found('Baguette 3.40, rye loaf 6. Anna K. on Google: "Best croissants in town, every single time." 5000 customers a year.'); assert.doesNotMatch(all, /review by Anna|price is not in|Nobody has confirmed/);
  assert.deepEqual(checkWords(prepare(everything(), TMP).site, '').issues.filter((i) => i.level === 'error'), []); assert.ok(toConfirm(site).some((x) => /Phone: \+44/.test(x)));
});

test('numbers are compared by value, not by spelling', () => {
  assert.deepEqual(claimNumbers('Over 5,000 customers and 98% happy'), ['5,000 customers', '98%']); assert.ok(hasSource('5,000 customers', 'about 5000 people')); assert.ok(hasSource('$3.40', 'Baguette 3,40')); assert.ok(!hasSource('98%', '198 people')); assert.ok(!hasSource('4', '4.5 stars'));
});

test('colours of a look go along with a new accent, but only their own family', () => {
  const p = (id, accent, own) => palette(getLook(id), accent, own); assert.equal(p('atelier').deep, '#3A1420'); const teal = p('atelier', '#0F6E7C').deep; const [r, g, b] = parseHex(teal); assert.ok(b > r && g > r, `${teal} is a dark teal`); assert.ok(contrast(teal, '#FFFFFF') > 12);
  assert.equal(p('almanac', '#A63A2B').deep, getLook('almanac').deep, 'green next to ochre was a choice of its own'); assert.equal(p('orbit', '#D9480F').deep, getLook('orbit').deep, 'the colour of the text stays'); assert.equal(p('atelier', '#0F6E7C', { deep: '#222222' }).deep, '#222222');
  for (const id of Object.keys(allLooks())) for (const a of ['#FFE600', '#B8FF2E', '#7A00FF', '#000000', '#FFFFFF', '#0F6E7C']) { const q = p(id, a); for (const [name, t] of Object.entries(q.tones)) assert.ok(contrast(t.fg, t.bg) >= 4.5 && contrast(t.mu, t.bg) >= 4.4, `${id} ${a} ${name}`); }
  assert.match(paletteCss(p('nocturne')), /\.t-dark\{[^}]*color-scheme:dark/); assert.match(paletteCss(p('ledger')), /\.t-plain\{[^}]*color-scheme:light/);
});

test('rows of photos never add up to more than the row, price groups fill two columns', () => {
  for (const list of [[1.585, 1.679, 1.4545], [1.5, 1.5, 0.67, 1.33, 2.4], [0.667, 0.667, 0.667], [1.777, 1.333, 1.5, 1.501, 0.8, 1.21, 1.99]]) for (const target of [9, 3.1, 1.35]) { const rows = photoRows(list, target); assert.equal(rows.length, list.length); let i = 0; while (i < rows.length) { const row = rows.slice(i, i + rows[i].n); assert.ok(row.reduce((a, x) => a + x.share, 0) <= 1 && row.reduce((a, x) => a + x.share, 0) > 0.999); i += rows[i].n; } }
  const g = (n) => ({ title: 'x', items: Array.from({ length: n }, () => ({ name: 'a', price: '1' })) }); assert.deepEqual(twoColumns([g(4), g(2), g(3)]).map((x) => x.length), [1, 2]); assert.deepEqual(twoColumns([g(2), g(2), g(6)]).map((x) => x.length), [2, 1]); assert.deepEqual(twoColumns([g(3), g(3), g(3), g(3)]).map((x) => x.length), [2, 2]);
});

test('a translation keeps what is done and asks only for what changed', () => {
  const s = prepare(everything(), TMP).site; const first = planTranslation(s, 'es'); assert.equal(first.todo.length, first.total); const done = Object.fromEntries(Object.keys(first.file).map((k) => [k, `es ${k}`])); assert.equal(planTranslation(s, 'es', done).todo.length, 0);
  s.pages[0].sections[0].title = 'Something new'; const next = planTranslation(s, 'es', done); assert.deepEqual(next.todo.map((t) => t.text), ['Something new']); assert.equal(next.file.$old['Wake up to the sound of the harbour'], 'es Wake up to the sound of the harbour');
  s.pages[0].sections[0].title = 'Wake up to the sound of the harbour'; assert.equal(planTranslation(s, 'es', next.file).todo.length, 0, 'an old text comes back with its translation');
  assert.ok([...siteTexts(s).keys()].every(hasWords));
  const form = siteTexts({ name: 'X', pages: [{ slug: 'index', title: 'T', sections: [{ kind: 'contact', form: { fields: ['name', { name: 'day', type: 'date', label: 'Collect on' }, { name: 'size', label: 'Size', options: ['Small', 'Large'] }], button: 'Send it' } }] }] });
  assert.deepEqual([...form.keys()], ['X', 'T', 'Send it', 'Collect on', 'Size', 'Small', 'Large'], 'names of form fields are not words to translate'); assert.equal(uiWords('pt-BR').known, true); assert.equal(uiWords('sw').known, false); assert.ok(isRtl('ar') && isRtl('he') && !isRtl('en'));
});

test('every kind of site starts with a skeleton that only lacks words', () => {
  for (const type of Object.keys(siteTypes())) { const s = skeleton({ name: 'Test', type }); assert.ok(s.pages[0].sections.length, type); for (const p of prepare(clone(s), TMP).problems.filter((x) => x.level === 'error')) assert.match(p.what, /not written yet|no \w+ yet|still empty|no target|contact\.\w+ is empty|has no words/, `${type}: ${p.what}`); assert.equal(new Set(sectionIds(s.pages[0])).size, sectionIds(s.pages[0]).length); }
  assert.equal(guessType('dentist in Lyon'), 'health'); assert.equal(guessType('pizzeria'), 'restaurant'); assert.equal(guessType('wedding of Ana and Leo'), 'party');
});

test('ideas fit what was said, in the words of the person', () => {
  const cases = loadPreset('use-cases').cases; const top = (q) => pickIdeas(cases, q)[0]; assert.equal(top('electrician').id, 'trades'); assert.equal(top('hair salon').id, 'from-nothing'); assert.ok(pickIdeas(cases, 'hair salon').every((c) => c.id !== 'restaurant')); assert.ok(pickIdeas(cases, 'something nobody knows').length >= 3);
  const p = 'Make a website for my {bakery}. Go.'; assert.equal(ownWords(p, ''), 'Make a website for my bakery. Go.'); assert.equal(ownWords(p, 'my hair salon'), 'Make a website for my hair salon. Go.'); assert.equal(ownWords(p, 'electrician'), 'Make a website for my work as an electrician. Go.'); assert.equal(ownWords(p, 'we sell bread in Leeds since 1980'), 'Make a website for my business. Go.'); assert.equal(ownWords(p, 'old website'), 'Make a website for my bakery. Go.');
});

test('nothing that looks like a key goes online', () => {
  const f = (name, text) => ({ name, data: Buffer.from(text) }); const key = `ghp_${'a1B2'.repeat(9)}`; assert.deepEqual(secretsIn([f('index.html', '<p>Hello</p>'), f('photos/x.jpg', key)]), []); assert.equal(secretsIn([f('notes.txt', `token ${key}`)])[0].what, 'a GitHub token'); assert.equal(secretsIn([f('.env', 'A=1')]).length, 1);
  assert.match(dnsHelp('www.example.com', 'Someone')[0], /CNAME record: www → someone\.github\.io/); assert.match(dnsHelp('example.com', 'Someone')[0], /185\.199\.108\.153/);
});

test('facts are read from ordinary text', () => {
  const f = factsIn('Miller\'s Garage, 8 Station Road. Call +1 555 0110 or write to garage@example.com. Mon - Fri 8:00 am - 5:30 pm. Oil change $59'); assert.ok(f.phones.some((x) => /555 0110/.test(x))); assert.deepEqual(f.emails, ['garage@example.com']); assert.ok(f.hours.length)
});

test('photos fill their rows exactly', () => {
  const ratios = [1.5, 0.75, 1, 1.5, 1.78, 0.75, 1.3]; const r = photoRows(ratios, 3.1); assert.equal(r.length, ratios.length); let sum = 0; for (const x of r) sum += x.share; assert.ok(Math.round(sum) - sum >= 0 && Math.round(sum) - sum < 1e-3, 'whole rows, rounded down');
});

test('site.json stays pleasant to read', () => { const t = tidy(everything()); assert.deepEqual(JSON.parse(t), everything()); assert.ok(t.split('\n').every((l) => l.length < 900)); assert.match(t, /\{ "days": "tue", "closed": true \}/); });

test('small helpers', () => {
  assert.equal(slugify("Miller's Garage"), 'millers-garage'); assert.equal(slugify('Café Größe'), 'cafe-grosse'); assert.equal(slugify('面包'), 'site'); assert.deepEqual(nearest('galery', ['gallery', 'hero']), ['gallery']);
  const a = parseArgs(['dir', 'hero.title=a=b', '--page', 'about', '--show', '--lang=en,es'], { booleans: ['show'] }); assert.deepEqual(a._, ['dir', 'hero.title=a=b']); assert.equal(a.page, 'about'); assert.equal(a.show, true); assert.equal(a.lang, 'en,es');
  assert.equal(canUseProxy('22.15.0'), false); assert.equal(canUseProxy('22.21.0'), true); assert.equal(canUseProxy('23.9.0'), false); assert.equal(canUseProxy('24.1.0'), true); assert.equal(proxyEnv({}, '24.1.0'), null); assert.equal(proxyEnv({ HTTPS_PROXY: 'http://p:1' }, '22.15.0'), null);
  const e = proxyEnv({ HTTPS_PROXY: 'http://p:1', NO_PROXY: 'intern' }, '24.1.0'); assert.equal(e.NODE_USE_ENV_PROXY, '1'); assert.equal(e.NO_PROXY, 'intern,localhost,127.0.0.1,::1'); assert.equal(proxyEnv(e, '24.1.0'), null, 'only once');
  const nodes = ['/not/there', process.execPath]; assert.equal(restart({}, '22.15.0', nodes), null); assert.equal(restart({}, '20.1.0', nodes), null, 'the same program again would help nobody'); assert.equal(restart({ HTTPS_PROXY: 'http://p:1' }, '22.15.0', []), null); assert.equal(restart({ HTTPS_PROXY: 'http://p:1' }, '24.1.0', []).env.NODE_USE_ENV_PROXY, '1');
});
