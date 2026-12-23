// What phones and programs hide in files stays off the website: the place where a photo or film was made, the camera,
// names, notes, and the second pictures and films that phones write behind a photo.
import { boxes, imageInfo } from './images.mjs';

const word = (buf, at, length = 4) => buf.subarray(at, at + length).toString('latin1');

/** Pictures, drawings and films are cleaned by their ending; music keeps its title and artist, documents stay as they are. */
export const CLEANED = /\.(jpe?g|png|webp|avif|svg|mp4|m4v|mov|3gp)$/i;
export function cleaned(name, data) { if (!CLEANED.test(name)) return data; try { return withoutHiddenData(data); } catch { return data; } }

/** The same picture or film without hidden data; what it shows does not change. Throws when a file is damaged. */
export function withoutHiddenData(buf) {
  const info = imageInfo(buf);
  if (info?.type === 'jpg') return jpeg(buf, info.turn);
  if (info?.type === 'png') return png(buf);
  if (info?.type === 'webp') return webp(buf);
  if (info?.type === 'svg') return svg(buf);
  if (info?.type === 'avif') return avif(Buffer.from(buf));
  if (word(buf, 4) !== 'ftyp') return buf;
  if (info || /^(avi[fs]|he[iv]|m[is]f)/.test(word(buf, 8))) throw new Error('a photo that cannot be read');
  return film(Buffer.from(buf), ['udta', 'meta', 'uuid']);
}

// ---------------- photos and drawings ----------------

/** Only the first picture, up to its end. The rotation mark is kept, in a new block of its own. */
function jpeg(buf, turn) {
  const out = [buf.subarray(0, 2)]; let p = 2;
  if (turn > 1) out.push(Buffer.from([0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, turn, 0, 0, 0, 0, 0, 0]));
  while (p + 4 <= buf.length) {
    const m = buf[p + 1]; if (buf[p] !== 0xff || m === 0xff) { p++; continue; } if (m === 0xd9) break; if (m === 0x01 || (m >= 0xd0 && m <= 0xd8)) { p += 2; continue; }
    const end = p + 2 + buf.readUInt16BE(p + 2); const colours = m === 0xee || (m === 0xe2 && word(buf, p + 4, 11) === 'ICC_PROFILE');
    if (colours || !((m >= 0xe0 && m <= 0xef) || m === 0xfe)) out.push(buf.subarray(p, end)); p = end; if (m !== 0xda) continue;
    let q = p; for (;;) { q = buf.indexOf(0xff, q); if (q < 0 || q + 1 >= buf.length) { q = buf.length; break; } const n = buf[q + 1]; if (n === 0 || (n >= 0xd0 && n <= 0xd7)) q += 2; else if (n === 0xff) q++; else break; }
    out.push(buf.subarray(p, q)); p = q;                                    // the picture itself; a progressive one has several parts
  }
  out.push(Buffer.from([0xff, 0xd9])); return Buffer.concat(out);
}
function png(buf) {
  const out = [buf.subarray(0, 8)]; let p = 8;
  while (p + 12 <= buf.length) { const end = p + 12 + buf.readUInt32BE(p); const k = word(buf, p + 4); if (!['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME'].includes(k)) out.push(buf.subarray(p, end)); p = end; if (k === 'IEND') break; }
  return Buffer.concat(out);
}
function webp(buf) {
  const out = []; let p = 12;
  while (p + 8 <= buf.length) { const len = buf.readUInt32LE(p + 4); const end = p + 8 + len + (len & 1); const k = word(buf, p); if (k !== 'EXIF' && k !== 'XMP ') { const c = Buffer.from(buf.subarray(p, end)); if (k === 'VP8X') c[8] &= ~0x0c; out.push(c); } p = end; }
  const body = Buffer.concat(out); const head = Buffer.from(buf.subarray(0, 12)); head.writeUInt32LE(body.length + 4, 4); return Buffer.concat([head, body]);
}
/** Drawing programs note the author, the folder and the file name. Bytes stay bytes, so any alphabet survives. */
function svg(buf) {
  return Buffer.from(buf.toString('latin1').replace(/<!--[\s\S]*?-->/g, '').replace(/<metadata\b[^>]*\/>|<metadata\b[^>]*>[\s\S]*?<\/metadata>/g, '')
    .replace(/<sodipodi:namedview\b[^>]*\/>|<sodipodi:namedview\b[^>]*>[\s\S]*?<\/sodipodi:namedview>/g, '').replace(/\s(?:inkscape|sodipodi):[\w-]+=(?:"[^"]*"|'[^']*')/g, ''), 'latin1');
}

// ---------------- films and AVIF: boxes in boxes ----------------
// Hidden parts are emptied where they are. Nothing moves, so the lists of places in the file stay right.

const empty = (buf, b) => { buf.write('free', b.at + 4, 'latin1'); buf.fill(0, b.from, b.to); };

function film(buf, hidden) {
  for (const top of boxes(buf, 0, buf.length)) {
    if (hidden.includes(top.type)) { empty(buf, top); continue; } if (top.type !== 'moov') continue;
    for (const b of boxes(buf, top.from, top.to)) {
      if (b.type === 'udta' || b.type === 'meta') { empty(buf, b); continue; } if (b.type !== 'trak') continue;
      const kind = inside(buf, b, 'mdia', 'hdlr'); if (kind && word(buf, kind.from + 8) === 'meta') { for (const [a, z] of pieces(buf, b)) buf.fill(0, a, z); empty(buf, b); continue; }      // places noted along the way
      for (const t of boxes(buf, b.from, b.to)) if (t.type === 'udta' || t.type === 'meta') empty(buf, t);
    }
  }
  return buf;
}
const inside = (buf, box, ...names) => names.reduce((at, name) => at && boxes(buf, at.from, at.to).find((b) => b.type === name), box);
/** Where the data of one track lies in the file: [[from, to], …]. */
function pieces(buf, trak) {
  const list = inside(buf, trak, 'mdia', 'minf', 'stbl'); const get = (t) => list && inside(buf, list, t); const sizes = get('stsz'); const runs = get('stsc'); const far = get('co64'); const at = far || get('stco'); if (!sizes || !runs || !at) return [];
  const u32 = (p) => buf.readUInt32BE(p); const all = u32(sizes.from + 4); const samples = u32(sizes.from + 8); const out = []; let n = 0; let run = 0;
  for (let c = 0; c < u32(at.from + 4); c++) {
    while (run + 1 < u32(runs.from + 4) && u32(runs.from + 8 + (run + 1) * 12) <= c + 1) run++;
    const start = far ? Number(buf.readBigUInt64BE(at.from + 8 + c * 8)) : u32(at.from + 8 + c * 4); let length = 0; for (let k = u32(runs.from + 12 + run * 12); k > 0 && n < samples; k--, n++) length += all || u32(sizes.from + 12 + n * 4); out.push([start, start + length]);
  }
  return out;
}

function avif(buf) {
  const top = boxes(buf, 0, buf.length); const meta = top.find((b) => b.type === 'meta'); const parts = meta ? boxes(buf, meta.from + 4, meta.to) : []; const get = (t) => parts.find((b) => b.type === t); const list = get('iinf'); const places = get('iloc'); if (!list || !places) throw new Error('not a complete AVIF picture');
  const hidden = new Map();
  for (const b of boxes(buf, list.from + (buf[list.from] ? 8 : 6), list.to)) { const wide = buf[b.from] > 2; if (b.type === 'infe' && buf[b.from] > 1) { const type = word(buf, b.from + (wide ? 10 : 8)); if (['Exif', 'mime', 'uri '].includes(type)) hidden.set(wide ? buf.readUInt32BE(b.from + 4) : buf.readUInt16BE(b.from + 4), type); } }
  let p = places.from; const version = buf[p]; const num = (n) => { const x = n === 8 ? Number(buf.readBigUInt64BE(p)) : n ? buf.readUIntBE(p, n) : 0; p += n; return x; };
  p += 4; const widths = [buf[p] >> 4, buf[p] & 15, buf[p + 1] >> 4, version ? buf[p + 1] & 15 : 0]; p += 2;
  for (let left = num(version < 2 ? 2 : 4); left > 0; left--) {
    const type = hidden.get(num(version < 2 ? 2 : 4)); const own = version && (num(2) & 15) === 1 ? get('idat') : null; num(2); const base = num(widths[2]) + (own ? own.from : 0);
    for (let k = num(2); k > 0; k--) {
      num(widths[3]); const from = base + num(widths[0]); const length = num(widths[1]); const to = length ? from + length : own ? own.to : buf.length; if (!type) continue;
      buf.fill(type === 'mime' ? 0x20 : 0, from, to); if (type === 'Exif' && to - from >= 18) Buffer.from([0, 0, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8]).copy(buf, from);       // still a valid, empty list
    }
  }
  return film(buf, top.map((b) => b.type).filter((t) => !['ftyp', 'meta', 'mdat', 'moov', 'free', 'skip'].includes(t)));
}
