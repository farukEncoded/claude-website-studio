// Publishing, from the plan to the first upload, updates, an own domain and offline again. GitHub is a stand-in on this
// computer (gh-stand-in.cjs, with git folders as repositories); the publishing code runs unchanged. Nothing goes online.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dropFolder } from '../skills/website-studio/scripts/lib/util.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); const TMP = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'ws-publish-'))); const HOME = path.join(TMP, 'home'); const HUB = path.join(TMP, 'hub'); const BIN = path.join(TMP, 'bin');
for (const d of [HOME, HUB, BIN]) fs.mkdirSync(d); fs.writeFileSync(path.join(HOME, 'config.json'), JSON.stringify({ version: 1, defaults: { outputDir: path.join(HOME, 'Websites') } })); process.env.WEBSITE_STUDIO_HOME = HOME;
const { findBrowser } = await import('../skills/website-studio/scripts/lib/browser.mjs'); const { readSite, writeSite } = await import('../skills/website-studio/scripts/lib/content.mjs'); const { picture } = await import('./everything.mjs');
const skip = !findBrowser() && !process.env.CI ? 'no browser on this computer' : false;
const GH = path.join(BIN, process.platform === 'win32' ? 'gh.exe' : 'gh'); if (process.platform !== 'win32') fs.symlinkSync(process.execPath, GH); else { try { fs.linkSync(process.execPath, GH); } catch { fs.copyFileSync(process.execPath, GH); } }
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toUpperCase() !== 'PATH'));
Object.assign(ENV, { PATH: BIN + path.delimiter + process.env.PATH, GH_STAND_IN: HUB, NODE_OPTIONS: `--require "${path.join(ROOT, 'tests', 'gh-stand-in.cjs').replace(/\\/g, '/')}"`, WEBSITE_STUDIO_OFFLINE: '1', STUDIO_NO_UPDATE_CHECK: '1', GIT_CONFIG_COUNT: '3', GIT_CONFIG_KEY_1: 'commit.gpgsign', GIT_CONFIG_VALUE_1: 'true', GIT_CONFIG_KEY_2: 'core.excludesFile', GIT_CONFIG_VALUE_2: path.join(TMP, 'my-ignore-list').replace(/\\/g, '/'), GIT_CONFIG_KEY_0: `url.${pathToFileURL(path.join(HUB, 'remote')).href}/.insteadOf`, GIT_CONFIG_VALUE_0: 'https://github.com/' });
fs.writeFileSync(path.join(TMP, 'my-ignore-list'), 'assets/\n*.xml\n');      // the person's own git settings must not stop or thin out an upload
test.after(() => dropFolder(TMP, { patience: 8000 }));

function site(...args) {
  return new Promise((resolve) => {
    const c = spawn(process.execPath, [path.join(ROOT, 'skills', 'website-studio', 'scripts', 'site.mjs'), ...args, '--json'], { env: ENV }); let out = ''; let err = '';
    c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { err += d; }); c.on('close', (status) => { let data = null; try { data = JSON.parse(out); } catch { /* shown by the assert */ } resolve({ status, data, all: out + err }); });
  });
}
const hub = () => JSON.parse(fs.readFileSync(path.join(HUB, 'state.json'), 'utf8')); const change = (f) => { const s = hub(); f(s); fs.writeFileSync(path.join(HUB, 'state.json'), JSON.stringify(s)); };
const git = (full, ...a) => { const r = spawnSync('git', ['--git-dir', path.join(HUB, 'remote', `${full}.git`), ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
const files = (full) => git(full, 'ls-tree', '-r', '--name-only', 'HEAD').split('\n'); const text = (full, f) => git(full, 'show', `HEAD:${f}`); const commits = (full) => Number(git(full, 'rev-list', '--count', 'HEAD'));
const REPO = 'Tester/bella-bakery'; const URL_ = 'https://tester.github.io/bella-bakery/'; let dir;

test('publishing starts with a plan: without a yes nothing happens', { skip }, async () => {
  const made = await site('new', 'Bella Bakery', '--type', 'local', '--look', 'almanac', '--about', 'a small bakery'); assert.equal(made.status, 0, made.all); dir = made.data.dir;
  const shots = path.join(TMP, 'shots'); fs.mkdirSync(shots); fs.writeFileSync(path.join(shots, 'loaves.png'), picture(1200, 800, [190, 140, 80])); const photo = path.basename((await site('photos', 'add', dir, shots)).data.added[0].file);
  const s = readSite(dir); s.photos = { [photo]: { alt: 'Loaves on a wooden shelf' } }; s.contact = { phone: '+44 117 496 0123' }; s.pages = [
    { slug: 'index', title: 'Bella Bakery: bread from Mill Lane', description: 'Sourdough and rolls from the stone oven on Mill Lane, Tuesday to Saturday from seven until the shelves are empty.', sections: [{ kind: 'hero', title: 'Bread from Mill Lane', text: 'On the shelf at seven.', photo, button: { text: 'Call the shop', to: 'phone' } }] },
    { slug: 'about', title: 'About Bella Bakery', description: 'Who bakes here, since when, and why the oven is lit at two in the morning on every day but Sunday and Monday.', sections: [{ kind: 'text', title: 'Who bakes here', text: 'The oven is lit at two in the morning.' }] }]; writeSite(dir, s);
  const ways = await site('publish', dir); assert.equal(ways.data.ways[0].ready, true, ways.all); assert.equal(ways.data.ways[0].account, 'Tester');
  const faulty = await site('publish', dir, '--to', 'github'); assert.equal(faulty.status, 1); assert.match(faulty.data.error, /to fix before this goes online[\s\S]*WhatsApp/, 'the button in the menu leads nowhere'); s.nav = { button: { text: 'Call us', to: 'phone' } }; writeSite(dir, s);
  const plan = await site('publish', dir, '--to', 'github'); assert.equal(plan.status, 0, plan.all); assert.equal(plan.data.url, URL_); assert.match(plan.data.plan.join('\n'), /new public repository Tester\/bella-bakery[\s\S]*only the finished website[\s\S]*everyone at https:\/\/tester\.github\.io/); assert.match(plan.data.next, /Nothing is online yet/);
  assert.deepEqual(hub().repos, {}); assert.ok(!readSite(dir).publish && !readSite(dir).url, 'the project is as it was');
});

test('the first yes makes the repository and switches the website on', { skip }, async () => {
  const r = await site('publish', dir, '--to', 'github', '--yes', '--no-wait'); assert.equal(r.status, 0, r.all); assert.equal(r.data.changed, true);
  const f = files(REPO); for (const x of ['index.html', 'about.html', '404.html', 'sitemap.xml', '.nojekyll', 'README.md', '.website-studio.json']) assert.ok(f.includes(x), `${x} is there: ${f.join(' ')}`); assert.ok(!f.some((x) => /site\.json$|FACTS|\.studio\/|\.env/.test(x) && x !== '.website-studio.json'), 'the project itself stays at home');
  assert.ok(f.some((x) => x.startsWith('assets/')), 'pictures and styles too');
  assert.deepEqual(hub().repos[REPO].pages, { source: { branch: 'main', path: '/' }, cname: null }); assert.equal(hub().repos[REPO].homepage, URL_);
  assert.ok(text(REPO, 'index.html').includes(`<link rel="canonical" href="${URL_}">`), 'pages know their address'); assert.ok(text(REPO, 'sitemap.xml').includes(`${URL_}about.html`)); assert.equal(git(REPO, 'log', '-1', '--format=%an %ae'), 'Tester 4242+Tester@users.noreply.github.com', 'no private mail address in the history');
  assert.deepEqual([readSite(dir).publish.repo, readSite(dir).url], [REPO, URL_]);
});

test('later it remembers where, uploads only what is new, and takes away what is gone', { skip }, async () => {
  const same = await site('publish', dir, '--yes', '--no-wait'); assert.equal(same.status, 0, same.all); assert.equal(same.data.changed, false); assert.equal(commits(REPO), 1);
  const s = readSite(dir); s.pages.pop(); s.pages[0].sections[0].text = 'On the shelf at eight.'; writeSite(dir, s); const plan = await site('publish', dir); assert.match(plan.data.plan[0], /^Update the website in your repository/);
  const r = await site('publish', dir, '--yes', '--no-wait'); assert.equal(r.data?.changed, true, r.all); assert.equal(commits(REPO), 2, 'the history grows, nothing is forced'); assert.ok(text(REPO, 'index.html').includes('On the shelf at eight.')); assert.ok(!files(REPO).includes('about.html'));
});

test('an own domain, the whole project, and offline again', { skip }, async () => {
  const d = await site('publish', dir, '--domain', 'https://www.Bella-Bakery.example/', '--yes', '--no-wait'); assert.equal(d.status, 0, d.all); assert.equal(d.data.url, 'https://www.bella-bakery.example/'); assert.match(d.data.notes.join('\n'), /CNAME record: www → tester\.github\.io/); assert.equal(text(REPO, 'CNAME'), 'www.bella-bakery.example'); assert.equal(hub().repos[REPO].pages.cname, 'www.bella-bakery.example'); assert.ok(text(REPO, 'index.html').includes('href="https://www.bella-bakery.example/"'));
  const later = await site('publish', dir, '--yes', '--no-wait'); assert.equal(later.data?.changed, false, later.all); assert.ok(files(REPO).includes('CNAME'), 'the domain stays');
  const all = await site('publish', dir, '--source', '--yes', '--no-wait'); assert.equal(all.status, 0, all.all); const f = files(REPO); assert.ok(f.includes('site.json') && f.includes('docs/index.html') && f.includes('docs/CNAME') && !f.includes('index.html'), f.join(' ')); assert.ok(!f.some((x) => /FACTS\.md|\.studio\//.test(x)), 'notes and working files stay at home'); assert.equal(hub().repos[REPO].pages.source.path, '/docs');
  const free = await site('publish', dir, '--domain', 'none', '--yes', '--no-wait'); assert.equal(free.data?.url, URL_, free.all); assert.ok(!files(REPO).includes('docs/CNAME')); assert.equal(hub().repos[REPO].pages.cname, null, 'GitHub no longer sends people to the old domain'); assert.ok(!readSite(dir).domain);
  const ask = await site('publish', dir, '--off'); assert.match(ask.data.plan[0], /offline/); assert.ok(hub().repos[REPO].pages); const off = await site('publish', dir, '--off', '--yes'); assert.equal(off.status, 0, off.all); assert.equal(hub().repos[REPO].pages, null); assert.ok(fs.existsSync(path.join(dir, 'site.json')));
});

test('what it refuses: repositories of others, private ones, keys in the text, nobody logged in', { skip }, async () => {
  const other = path.join(TMP, 'other'); spawnSync('git', ['init', '-q', '-b', 'main', other]); fs.writeFileSync(path.join(other, 'work.txt'), 'years of work'); for (const a of [['add', '-A'], ['-c', 'user.name=t', '-c', 'user.email=t@localhost', '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', 'mine']]) spawnSync('git', ['-C', other, ...a]);
  spawnSync('git', ['clone', '-q', '--bare', other, path.join(HUB, 'remote', 'Tester', 'thesis.git')]); change((s) => { s.repos['Tester/thesis'] = { private: false, pages: null }; s.repos[REPO].private = true; });
  const no = await site('publish', dir, '--repo', 'thesis', '--yes', '--no-wait'); assert.equal(no.status, 1); assert.match(no.data.error, /already a repository Tester\/thesis with other content/); assert.deepEqual(files('Tester/thesis'), ['work.txt']);
  const secret = await site('publish', dir, '--yes', '--no-wait'); assert.match(secret.data.error, /private/); change((s) => { s.repos[REPO].private = false; });
  const s = readSite(dir); const was = s.pages[0].sections[0].text; s.pages[0].sections[0].text = `Call us: ghp_${'a1B2'.repeat(9)}`; writeSite(dir, s); const before = commits(REPO); const key = await site('publish', dir, '--yes', '--no-wait'); assert.match(key.data?.error || '', /a GitHub token/, key.all); assert.equal(commits(REPO), before); s.pages[0].sections[0].text = was; writeSite(dir, s);
  change((x) => { x.user = null; }); const out = await site('publish', dir, '--yes', '--no-wait'); assert.equal(out.status, 1); assert.match(out.data.error, /Nobody is logged in/);
});
