// Photos, films and drawings as phones and programs write them, with a place (the Eiffel Tower), a phone, names and notes inside.
// The files in fixtures/ were made for this with Pillow and FFmpeg. None of it may reach a website.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { imageInfo } from '../skills/website-studio/scripts/lib/images.mjs';
import { cleaned, withoutHiddenData } from '../skills/website-studio/scripts/lib/hidden.mjs';
import { findBrowser, withBrowser } from '../skills/website-studio/scripts/lib/browser.mjs';
import { unzip } from '../skills/website-studio/scripts/lib/zip.mjs';
import { dropFolder } from '../skills/website-studio/scripts/lib/util.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)); const FIXTURES = path.join(HERE, 'fixtures'); const TMP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ws-hidden-')));
test.after(() => dropFolder(TMP, { patience: 8000 }));
const MARKS = ['SECRETPHONE', 'Model 9', 'SECRETXMP', 'GPSLat', 'Secretname', 'SECRETCOMMENT', 'private note', 'SECRETTRACK', '48.858'];
const left = (buf) => MARKS.filter((m) => buf.includes(m)); const files = fs.readdirSync(FIXTURES); const load = (f) => fs.readFileSync(path.join(FIXTURES, f));
const LOGO = Buffer.from(`<?xml version="1.0" encoding="ISO-8859-1"?>\n<!-- Secretname, private note -->\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="i" xmlns:sodipodi="s" width="120" height="40" inkscape:export-filename='/home/Secretname/logo.png' sodipodi:docname="Secretname.svg"><sodipodi:namedview id="n"><inkscape:grid type="xygrid" /></sodipodi:namedview><metadata>Secretname</metadata><metadata/><g inkscape:label="Secretname"><text x="8" y="26">Caf\u00e9</text></g></svg>`, 'latin1');

test('every kind of picture and film loses place, camera, names and notes', () => {
  assert.equal(files.length, 8);
  for (const f of files) {
    const before = load(f); assert.ok(left(before).length, `${f} has something to hide`); const after = withoutHiddenData(before);
    assert.deepEqual(left(after), [], f); assert.deepEqual(imageInfo(after), imageInfo(before), `${f}: same size and rotation`); assert.ok(withoutHiddenData(after).equals(after), `${f}: nothing left to do`); assert.ok(before.equals(load(f)), `${f}: the original stays`);
  }
});

test('what phones write behind a photo is gone, and only that', () => {
  const start = Buffer.from([0xff, 0xd8, 0xff]); const count = (b) => { let n = 0; for (let i = b.indexOf(start); i >= 0; i = b.indexOf(start, i + 1)) n++; return n; };
  const two = load('double.jpg'); const one = withoutHiddenData(two); assert.equal(count(two), 2); assert.equal(count(one), 1); assert.deepEqual([...one.subarray(-2)], [0xff, 0xd9]);
  const live = Buffer.concat([load('turned.jpg'), load('film.mov')]); const still = withoutHiddenData(live); assert.deepEqual(left(still), []); assert.ok(still.equals(withoutHiddenData(load('turned.jpg')))); assert.equal(imageInfo(still).turn, 6, 'still knows which way is up');
  const cut = withoutHiddenData(one.subarray(0, one.length - 40)); assert.equal(imageInfo(cut).width, 40, 'an incomplete photo keeps what it has');
});

test('a film keeps its picture and sound where they were; its list of places goes', () => {
  const before = load('film.mov'); const after = withoutHiddenData(before); const tracks = (b) => b.toString('latin1').split('trak').length - 1;
  assert.equal(after.length, before.length); assert.equal(tracks(before), 3); assert.equal(tracks(after), 2);
  const song = Buffer.from('ID3 SECRETPHONE'); assert.equal(cleaned('files/song.mp3', song), song, 'music keeps title and artist'); assert.equal(cleaned('files/menu.pdf', song), song);
});

test('a drawing loses the notes of its program and keeps every letter', () => {
  const t = withoutHiddenData(LOGO).toString('latin1'); assert.deepEqual(left(Buffer.from(t, 'latin1')), []); assert.match(t, /<g><text x="8" y="26">Caf\u00e9<\/text><\/g><\/svg>$/); assert.doesNotMatch(t, /namedview|metadata|inkscape:|sodipodi:\w+=/);
});

test('a damaged file never counts as clean', () => {
  const avif = load('turned.avif'); assert.throws(() => withoutHiddenData(avif.subarray(0, 60))); assert.equal(imageInfo(avif.subarray(0, 60)), null);
  assert.equal(imageInfo(avif).width, 30, 'an AVIF photo is measured the way it is shown'); assert.equal(imageInfo(avif).height, 40);
});

const skip = !findBrowser() && !process.env.CI ? 'no browser on this computer' : false;
test('what a picture shows does not change', { skip }, async () => {
  const type = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif' };
  await withBrowser(async (b) => {
    const page = await b.page({ width: 200, height: 200 });
    const shown = (data, t) => page.evaluate(async (raw, kind) => { const u = Uint8Array.from(atob(raw), (c) => c.charCodeAt(0)); const m = await createImageBitmap(new Blob([u], { type: kind }), { imageOrientation: 'from-image' }); const c = new OffscreenCanvas(m.width, m.height); const g = c.getContext('2d'); g.drawImage(m, 0, 0); return `${m.width}x${m.height} ${[...g.getImageData(0, 0, m.width, m.height).data].join()}`; }, data.toString('base64'), t);
    for (const f of files) { const t = type[path.extname(f)]; if (!t) continue; const data = load(f); const a = await shown(data, t); assert.match(a, /^(40x30|30x40) /); assert.equal(await shown(withoutHiddenData(data), t), a, f); }
  });
});

test('from the camera to the finished website: nothing of it is left on the way', { skip }, () => {
  const home = path.join(TMP, 'home'); const env = { ...process.env, WEBSITE_STUDIO_HOME: home, WEBSITE_STUDIO_OFFLINE: '1' }; const dir = path.join(TMP, 'shop');
  const site = (...a) => { const r = spawnSync(process.execPath, [path.join(HERE, '..', 'skills', 'website-studio', 'scripts', 'site.mjs'), ...a, '--json'], { encoding: 'utf8', env, timeout: 120000 }); assert.equal(r.status, 0, r.stdout + r.stderr); return JSON.parse(r.stdout); };
  site('new', 'Corner Shop', '--type', 'local', '--look', 'signal', '--out', dir); const from = path.join(TMP, 'camera'); fs.mkdirSync(from); for (const f of files) if (!/mov$/.test(f)) fs.copyFileSync(path.join(FIXTURES, f), path.join(from, f)); fs.writeFileSync(path.join(from, 'logo.svg'), LOGO);
  const added = site('photos', 'add', dir, from).added.map((x) => x.file); assert.equal(added.length, 8); fs.mkdirSync(path.join(dir, 'files'), { recursive: true }); fs.copyFileSync(path.join(FIXTURES, 'film.mov'), path.join(dir, 'files', 'film.mov'));
  const file = path.join(dir, 'site.json'); const s = JSON.parse(fs.readFileSync(file, 'utf8')); s.pages[0].sections = [{ kind: 'hero', title: 'Open from seven' }, { kind: 'gallery', title: 'Photos', photos: added }, { kind: 'video', title: 'Film', file: 'files/film.mov' }]; s.nav = {}; fs.writeFileSync(file, JSON.stringify(s));
  site('build', dir); const zip = site('pack', dir).file; const packed = unzip(fs.readFileSync(zip)); assert.ok(packed.some((f) => /film\.mov$/.test(f.name)) && packed.some((f) => /logo.*\.svg$/.test(f.name))); for (const f of packed) assert.deepEqual(left(f.data()), [], f.name);
  for (const f of added) assert.deepEqual(left(fs.readFileSync(path.join(dir, 'photos', f))), [], `photos/${f}`); assert.ok(left(fs.readFileSync(path.join(dir, 'files', 'film.mov'))).length, 'the file of the person is not touched');
  const film = path.join(dir, 'docs', 'files', 'film.mov'); const time = fs.statSync(film).ctimeMs; site('build', dir); assert.equal(fs.statSync(film).ctimeMs, time, 'an unchanged file is not written again');
});
