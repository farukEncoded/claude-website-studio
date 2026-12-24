// The guide page comes from tools/guide, for this site and for the one of Video Studio.
import test from 'node:test'; import assert from 'node:assert/strict'; import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
import { files, guide } from '../tools/guide/make.mjs'; import { words } from '../tools/guide/text.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

test('the published guide is the one its source describes', () => {
  for (const [f, text] of Object.entries(files('website', path.join(ROOT, 'showcase')))) assert.equal(fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'), text, `${path.relative(ROOT, f)} is out of date: node tools/guide/make.mjs website showcase`);
});

for (const kind of ['website', 'video']) {
  test(`${kind}: every step is complete for every way, and every link inside the page has a target`, () => {
    const g = words(kind); const { page } = guide(kind); const ids = [...page.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length, 'two parts share an id');
    for (const [, to] of page.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(to), `nothing has the id ${to}`);
    for (const s of g.steps) for (const way of s.on.split(' ')) assert.ok(s.parts.some((p) => p.on.split(' ').includes(way)), `step ${s.id} says nothing for ${way}`);
    for (const s of g.steps) for (const o of s.odd) for (const way of o[1].split(' ')) assert.ok(s.on.split(' ').includes(way), `${o[0]} is for ${way}, but the step ${s.id} is not`);
    const other = kind === 'website' ? 'Video Studio' : 'Website Studio'; assert.ok(!page.includes('undefined') && !page.includes('[object'), 'a word is missing'); assert.ok(g.Name !== other);
    assert.ok(page.includes(g.line.slice(0, 30)), 'the line to paste is missing');
  });
}
