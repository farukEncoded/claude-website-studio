// The guides Claude reads must match the tool: every command, section, look and question in them has to exist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { fileList, skillFiles, releaseNotes } from '../tools/pack.mjs';
import { unzip, unzipTo, zip } from '../skills/website-studio/scripts/lib/zip.mjs';
import { FIELDS } from '../skills/website-studio/scripts/lib/content.mjs';
import { allLooks } from '../skills/website-studio/scripts/lib/looks.mjs';
import { loadPreset } from '../skills/website-studio/scripts/lib/util.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKILL = path.join(ROOT, 'skills/website-studio');
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8').replace(/\r/g, '');
const references = fs.readdirSync(path.join(SKILL, 'references'));
const docs = [['SKILL.md', read(SKILL, 'SKILL.md')], ['README.md', read(ROOT, 'README.md')], ['INSTALL.md', read(ROOT, 'INSTALL.md')], ...references.map((f) => [f, read(SKILL, 'references', f)])];
const json = (f) => JSON.parse(read(ROOT, f));

test('every command in the guides exists, and every command is explained somewhere', () => {
  const cli = read(SKILL, 'scripts/site.mjs'); const block = cli.match(/const COMMANDS = \{([\s\S]*?)\n\};/)[1]; const known = new Set([...block.matchAll(/([a-z]+): \[/g)].map((m) => m[1]).concat('help'));
  for (const c of ['start', 'review', 'publish', 'compare']) assert.ok(known.has(c), `the CLI knows ${c}`);
  const missing = []; const used = new Set();
  for (const [file, text] of docs) {
    const code = [...text.matchAll(/```[\s\S]*?```|`[^`\n]+`/g)].map((m) => m[0]).filter((c) => !c.startsWith('```json')).join('\n');
    for (const m of code.matchAll(/(?<![\w-])site(?:\.mjs)?"? ([a-z][a-z-]+)/g)) { used.add(m[1]); if (!known.has(m[1])) missing.push(`${file}: site ${m[1]}`); }
  }
  assert.deepEqual([...new Set(missing)], []);
  for (const c of known) if (!['help', 'version', 'ideas'].includes(c)) assert.ok(used.has(c) || docs.some(([, t]) => t.includes(`\`${c} `)), `the guides mention ${c}`);
});

test('the reference pages are the ones the skill names', () => {
  const skill = read(SKILL, 'SKILL.md'); for (const f of references) assert.ok(skill.includes(f), `SKILL.md points to ${f}`);
  for (const [file, text] of docs) for (const m of text.matchAll(/`(?:references\/)?([a-z-]+\.md)`/g)) assert.ok(references.includes(m[1]) || ['context.md'].includes(m[1]), `${file} -> ${m[1]}`);
  assert.ok(skill.split('\n').length < 300, 'SKILL.md stays short');
});

test('every kind of section and every look is described, and nothing that does not exist', () => {
  const table = read(SKILL, 'references/sections.md'); const named = [...table.matchAll(/^\| `([a-z]+)` \|/gm)].map((m) => m[1]);
  assert.deepEqual([...named].sort(), Object.keys(FIELDS).sort());
  for (const row of table.match(/^\| `[a-z]+` \|.*$/gm)) { const kind = row.match(/`([a-z]+)`/)[1]; const cell = row.split('|').slice(3).join('|'); for (const f of FIELDS[kind]) if (!['hours', 'form', 'html', 'name', 'code', 'items', 'to'].includes(f)) assert.ok(cell.includes(f), `${kind}: ${f} is explained`); }
  const design = read(SKILL, 'references/design.md'); assert.deepEqual([...design.matchAll(/^\| `([a-z]+)` /gm)].map((m) => m[1]).sort(), Object.keys(allLooks()).sort());
});

test('the question payloads are valid and follow the limits of the question tool', () => {
  const blocks = [...read(SKILL, 'references/questions.md').matchAll(/```json\n([\s\S]*?)```/g)].map((m) => JSON.parse(m[1])); assert.ok(blocks.length >= 10);
  for (const b of blocks) {
    assert.ok(b.questions.length >= 1 && b.questions.length <= 4);
    for (const q of b.questions) {
      assert.ok(q.header.length <= 12, `${q.header} is at most 12 characters`); assert.ok(q.options.length >= 2 && q.options.length <= 4, `${q.question} has 2-4 options`);
      assert.ok(q.options.every((o) => o.label && o.description), `${q.question}: every option says what it means`);
      if (!q.multiSelect && !/^Publish it at/.test(q.question)) assert.equal(q.options.filter((o) => /\(Recommended\)/.test(o.label)).length, 1, `${q.question} recommends one`);
    }
  }
});

test('the skill can be loaded by Claude Code and by the Claude app', () => {
  const head = read(SKILL, 'SKILL.md').match(/^---\n([\s\S]*?)\n---\n/)[1]; assert.match(head, /^name: website-studio$/m); const d = head.match(/^description: (.*)$/m)[1];
  assert.ok(d.length <= 1024, `the description has ${d.length} of 1024 letters`); assert.ok(!/: /.test(d), 'no colon that would break the YAML header');
  const version = json('skills/website-studio/version.json').version; assert.equal(json('.claude-plugin/plugin.json').version, version); assert.ok(releaseNotes(read(ROOT, 'CHANGELOG.md'), version), 'the changelog has this version');
  assert.equal(json('.claude-plugin/marketplace.json').plugins[0].name, 'website-studio');
});

test('links between the documents work', () => {
  for (const file of ['README.md', 'INSTALL.md', 'CONTRIBUTING.md']) for (const m of read(ROOT, file).matchAll(/\]\((?!https?:|#|mailto:)([^)#\s]+)(?:#[\w-]+)?\)/g)) assert.ok(fs.existsSync(path.join(ROOT, path.dirname(file), m[1])), `${file} -> ${m[1]}`);
  for (const m of read(ROOT, 'INSTALL.md').matchAll(/README\.md#([\w-]+)/g)) assert.ok(new RegExp(`^#+ ${m[1].replace(/-/g, '[ -]')}`, 'im').test(read(ROOT, 'README.md')), `README has the part ${m[1]}`);
});

test('the release archive holds the skill folder and opens again', () => {
  const files = skillFiles(SKILL, 'website-studio'); assert.ok(files.some((f) => f.name === 'website-studio/SKILL.md')); assert.ok(files.every((f) => f.name.startsWith('website-studio/') && !/\\|\.env|node_modules/.test(f.name)));
  const data = zip(files); assert.deepEqual(data, zip(files), 'the same input gives the same archive'); const back = unzip(data); assert.equal(back.length, files.length);
  back.forEach((f, i) => { assert.equal(f.name, files[i].name); assert.ok(f.data().equals(files[i].data), f.name); }); assert.ok(data.length < 30e6, 'the Claude app takes files up to 30 MB');
});

test('an archive cannot write outside its folder', () => {
  const bad = zip([{ name: '../outside.txt', data: Buffer.from('no') }]); assert.throws(() => unzipTo(bad, path.join(ROOT, 'tests', 'out', 'zip')), /unsafe name/); assert.ok(!fs.existsSync(path.join(ROOT, 'tests', 'out', 'outside.txt')));
});

test('the list of files is complete (after adding or removing one: node tools/pack.mjs --list)', () => {
  assert.equal(read(SKILL, 'files.txt'), fileList(SKILL)); assert.ok(fileList(SKILL).split('\n').includes('scripts/lib/net.mjs')); assert.ok(!/website-studio\/|\\|\.\./.test(fileList(SKILL)));
});

test('release notes come from the entry of that version only', () => {
  const log = '# Changelog\n\n## 1.1.0 — 2026-01-02\n\n- New.\n\n## 1.0.0 — 2026-01-01\n\n- Old.\n';
  assert.equal(releaseNotes(log, '1.1.0'), '- New.'); assert.equal(releaseNotes(log, '1.0.0'), '- Old.'); assert.equal(releaseNotes(log, '1.0'), '');
});

test('the presets fit together', () => {
  const types = loadPreset('site-types').types; const looks = Object.keys(allLooks()); const cases = loadPreset('use-cases').cases; const strings = loadPreset('strings'); const languages = loadPreset('languages').languages;
  for (const [id, t] of Object.entries(types)) { assert.ok(t.name && t.words.length && t.ask.length, id); assert.ok(t.looks.every((l) => looks.includes(l)), `${id}: looks exist`); for (const s of t.sections) { assert.ok(FIELDS[s.kind], `${id}: ${s.kind} exists`); assert.ok(s.write, `${id}: ${s.kind} says what to write`); } }
  for (const c of cases) { assert.ok(c.title && c.prompt && c.send.length && c.words.length, c.id); assert.ok(c.type === null || types[c.type], `${c.id}: ${c.type}`); }
  for (const [lang, row] of Object.entries(strings.languages)) assert.equal(row.length, strings.keys.length, `${lang} has every small word`);
  for (const lang of Object.keys(languages)) assert.ok(strings.languages[lang] || strings.languages[lang.split('-')[0]], `${lang} has small words`);
});

test('the samples say that they are made up, and every photo has its source', () => {
  const list = read(ROOT, 'examples/README.md'); const names = fs.readdirSync(path.join(ROOT, 'examples')).filter((d) => fs.existsSync(path.join(ROOT, 'examples', d, 'site.json'))); assert.equal(names.length, 10);
  for (const d of names) {
    const s = json(`examples/${d}/site.json`); assert.equal(s.sample, true, d); assert.match(JSON.stringify(s.notice), /Website Studio/, `${d}: the notice at the top`); assert.ok(list.includes(`](${d})`), `${d} is in the list`); assert.ok(allLooks()[s.look.style], d);
    const folder = path.join(ROOT, 'examples', d, 'photos'); const files = fs.existsSync(folder) ? fs.readdirSync(folder) : []; assert.deepEqual(files.sort(), Object.keys(s.photos || {}).sort(), `${d}: every photo is used and listed`);
    for (const [f, p] of Object.entries(s.photos || {})) { const url = p.from.match(/https:\S+/)[0]; assert.ok(/^CC0/.test(p.from) && p.alt && list.includes(`\`${f}\``) && list.includes(url), `${d}/${f}`); assert.ok(JSON.stringify([s.pages, s.logo]).includes(f), `${d}/${f} is on a page`); }
  }
});

test('nothing private or secret is in the repository', () => {
  const r = spawnSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' }); if (r.status !== 0) return;      // a downloaded copy without git
  for (const f of r.stdout.split('\n').filter((x) => /\.(m?js|json|md|css|html|yml|ps1|sh|txt)$/.test(x) && fs.existsSync(path.join(ROOT, x)))) {
    const t = read(ROOT, f); assert.ok(!/[A-Za-z0-9._-]+@(?:gmail|outlook|hotmail|yahoo)\.com/i.test(t), `${f}: no private address`); assert.ok(!/[A-Z]:\\Users\\(?!You|<)[a-z]/i.test(t), `${f}: no path of a person's computer`);
    assert.ok(!/ghp_[A-Za-z0-9]{36}|sk-[A-Za-z0-9]{32}/.test(t.replace(/'[^'\n]{0,80}'\.repeat/g, '')), `${f}: no key`);
  }
});
