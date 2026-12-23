// Photos: read their size, remove hidden data (place, camera), and make small versions with the browser.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { IS_MAC, UserError, isFile, runCapture, slugify, which } from './util.mjs';
import { serve } from './serve.mjs';

export const WIDTHS = [480, 960, 1600];
export const PHOTO = /\.(jpe?g|png|webp|avif|gif|svg)$/i;

// ---------------- read ----------------

/** { type, width, height, turn } from the first bytes; width and height are as shown (camera rotation applied). */
export function imageInfo(buf) {
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) return { type: 'png', width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), turn: 1 };
  if (buf.subarray(0, 3).toString('latin1') === 'GIF') return { type: 'gif', width: buf.readUInt16LE(6), height: buf.readUInt16LE(8), turn: 1 };
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let p = 2; let turn = 1;
    while (p + 9 < buf.length) {
      if (buf[p] !== 0xff) { p++; continue; }
      const m = buf[p + 1]; if (m === 0xff) { p++; continue; } if (m === 0xd8 || (m >= 0xd0 && m <= 0xd9)) { p += 2; continue; }
      const len = buf.readUInt16BE(p + 2);
      if (m === 0xe1 && buf.subarray(p + 4, p + 8).toString('latin1') === 'Exif') turn = exifTurn(buf.subarray(p + 10, p + 2 + len)) || 1;
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) { const h = buf.readUInt16BE(p + 5); const w = buf.readUInt16BE(p + 7); return { type: 'jpg', width: turn > 4 ? h : w, height: turn > 4 ? w : h, turn }; }
      p += 2 + len;
    }
    return null;
  }
  if (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') {
    const k = buf.subarray(12, 16).toString('latin1');
    if (k === 'VP8X') return { type: 'webp', width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3), turn: 1 };
    if (k === 'VP8L') { const b = buf.readUInt32LE(21); return { type: 'webp', width: 1 + (b & 0x3fff), height: 1 + ((b >> 14) & 0x3fff), turn: 1 }; }
    if (k === 'VP8 ') return { type: 'webp', width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff, turn: 1 };
  }
  const brand = buf.subarray(4, 12).toString('latin1');
  if (/^ftyp(avif|avis)/.test(brand)) { const i = buf.indexOf('ispe'); if (i > 0) return { type: 'avif', width: buf.readUInt32BE(i + 8), height: buf.readUInt32BE(i + 12), turn: 1 }; }
  if (/^ftyp(heic|heix|hevc|mif1|msf1)/.test(brand)) return { type: 'heic', width: 0, height: 0, turn: 1 };
  const head = buf.subarray(0, 4000).toString('utf8');
  if (/<svg[\s>]/i.test(head)) {
    const tag = head.match(/<svg[^>]*>/i)?.[0] || ''; const num = (k) => Number((tag.match(new RegExp(`\\b${k}=["']([\\d.]+)(?:px)?["']`)) || [])[1]) || 0; const vb = (tag.match(/viewBox=["']([^"']+)/i) || [])[1]?.trim().split(/[\s,]+/).map(Number);
    return { type: 'svg', width: num('width') || vb?.[2] || 300, height: num('height') || vb?.[3] || 150, turn: 1 };
  }
  return null;
}
function exifTurn(t) {
  try {
    const le = t.subarray(0, 2).toString('latin1') === 'II'; const u16 = (o) => (le ? t.readUInt16LE(o) : t.readUInt16BE(o)); const u32 = (o) => (le ? t.readUInt32LE(o) : t.readUInt32BE(o));
    const ifd = u32(4); for (let i = 0, n = u16(ifd); i < n; i++) if (u16(ifd + 2 + i * 12) === 0x0112) return u16(ifd + 2 + i * 12 + 8);
  } catch { /* damaged data: treat as upright */ }
  return 1;
}

const infoCache = new Map();
export function fileInfo(file) {
  const s = fs.statSync(file); const key = `${file}|${s.mtimeMs}|${s.size}`;
  if (!infoCache.has(key)) { const buf = fs.readFileSync(file); infoCache.set(key, { ...(imageInfo(buf) || { type: null, width: 0, height: 0 }), bytes: s.size, hash: createHash('sha1').update(buf).digest('hex').slice(0, 8) }); }
  return infoCache.get(key);
}

// ---------------- clean ----------------

/** The same picture without place, camera, names and previews. The rotation mark of JPEG files is kept. */
export function withoutHiddenData(buf) {
  const info = imageInfo(buf);
  if (info?.type === 'jpg') {
    const out = [buf.subarray(0, 2)]; let p = 2;
    if (info.turn > 1) out.push(Buffer.from([0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, info.turn, 0, 0, 0, 0, 0, 0]));
    while (p + 4 <= buf.length && buf[p] === 0xff) {
      const m = buf[p + 1]; if (m === 0xda) break; const len = buf.readUInt16BE(p + 2);
      const icc = m === 0xe2 && buf.subarray(p + 4, p + 15).toString('latin1') === 'ICC_PROFILE';
      if (!((m >= 0xe0 && m <= 0xef && !icc && m !== 0xee) || m === 0xfe)) out.push(buf.subarray(p, p + 2 + len));
      p += 2 + len;
    }
    out.push(buf.subarray(p)); return Buffer.concat(out);
  }
  if (info?.type === 'png') {
    const out = [buf.subarray(0, 8)]; let p = 8;
    while (p + 12 <= buf.length) { const len = buf.readUInt32BE(p); const k = buf.subarray(p + 4, p + 8).toString('latin1'); if (!['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME'].includes(k)) out.push(buf.subarray(p, p + 12 + len)); p += 12 + len; if (k === 'IEND') break; }
    return Buffer.concat(out);
  }
  if (info?.type === 'webp') {
    const out = []; let p = 12;
    while (p + 8 <= buf.length) { const len = buf.readUInt32LE(p + 4); const end = p + 8 + len + (len & 1); const k = buf.subarray(p, p + 4).toString('latin1'); if (k !== 'EXIF' && k !== 'XMP ') { const c = Buffer.from(buf.subarray(p, end)); if (k === 'VP8X') c[8] &= ~0x0c; out.push(c); } p = end; }
    const body = Buffer.concat(out); const head = Buffer.from(buf.subarray(0, 12)); head.writeUInt32LE(body.length + 4, 4); return Buffer.concat([head, body]);
  }
  return buf;
}

// ---------------- how bright is it (in the browser) ----------------

/** For words on a photo: the bright end (0 to 255) of its top strip, where the menu is, and of the lower part, where the words are. */
export async function brightness(browser, files) {
  const page = await browser.page({ width: 200, height: 200 }); const out = [];
  try {
    for (const f of files) {
      const mime = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', avif: 'image/avif', gif: 'image/gif' }[fileInfo(f).type]; if (!mime) { out.push(null); continue; }
      out.push(await page.evaluate(async (data, type) => {
        const raw = atob(data); const u = new Uint8Array(raw.length); for (let i = 0; i < u.length; i++) u[i] = raw.charCodeAt(i); const b = await createImageBitmap(new Blob([u], { type }), { resizeWidth: 48, resizeHeight: 48, resizeQuality: 'medium' });
        const c = new OffscreenCanvas(48, 48); const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); const d = g.getImageData(0, 0, 48, 48).data; const part = (from, to) => { const v = []; for (let y = from; y < to; y++) for (let x = 0; x < 48; x++) { const i = (y * 48 + x) * 4; v.push(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]); } v.sort((p, q) => p - q); return Math.round(v[Math.floor(v.length * 0.94)]); };
        return { top: part(0, 9), words: part(12, 48) };
      }, fs.readFileSync(f).toString('base64'), mime));
    }
  } finally { await page.close(); }
  return out;
}

// ---------------- change size (in the browser) ----------------

/** jobs: [{ file, width, type: 'webp'|'jpeg'|'png', quality, out }]. Pictures are read by a local page and written by us. */
export async function resizeAll(browser, jobs) {
  if (!jobs.length) return;
  const files = [...new Set(jobs.map((j) => j.file))]; const page = await browser.page({ width: 400, height: 300 });
  const local = await serve(path.dirname(files[0]), { extra: (p, res) => { if (p === '/__') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end('<!doctype html><title>photos</title>'); return true; } const m = p.match(/^\/__f\/(\d+)$/); if (!m || !files[m[1]]) return false; res.writeHead(200, { 'Content-Type': 'application/octet-stream' }); fs.createReadStream(files[m[1]]).pipe(res); return true; } });
  try {
    await page.goto(`${local.origin}/__`, { quiet: 0 });
    for (const [i, file] of files.entries()) {
      const mine = jobs.filter((j) => j.file === file); const mime = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', avif: 'image/avif', gif: 'image/gif', svg: 'image/svg+xml' }[fileInfo(file).type] || 'image/jpeg';
      const made = await page.evaluate(async (url, type, list) => {
        const blob = new Blob([await (await fetch(url)).arrayBuffer()], { type }); let src;
        if (type === 'image/svg+xml') { src = new Image(); src.src = URL.createObjectURL(blob); await src.decode(); } else src = await createImageBitmap(blob, { imageOrientation: 'from-image' });
        const w0 = src.width || 300; const h0 = src.height || 150; const out = [];
        for (const j of list) {
          const w = Math.min(j.width, type === 'image/svg+xml' ? j.width : w0); const h = Math.max(1, Math.round((h0 * w) / w0)); const c = new OffscreenCanvas(w, h); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
          let from = src; let fw = w0;                                    // halve step by step: clean small versions
          while (fw / 2 > w && type !== 'image/svg+xml') { const nw = Math.round(fw / 2); const nh = Math.round((h0 * nw) / w0); const s = new OffscreenCanvas(nw, nh); const x = s.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(from, 0, 0, nw, nh); from = s; fw = nw; }
          if (j.type === 'jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); }
          g.drawImage(from, 0, 0, w, h);
          const b = new Uint8Array(await (await c.convertToBlob({ type: `image/${j.type}`, quality: j.quality })).arrayBuffer()); let s = ''; for (let k = 0; k < b.length; k += 32768) s += String.fromCharCode(...b.subarray(k, k + 32768)); out.push({ w, h, data: btoa(s) });
        }
        return out;
      }, `/__f/${i}`, mime, mine.map((j) => ({ width: j.width, type: j.type || 'webp', quality: j.quality || 0.8 })));
      made.forEach((m, k) => { fs.mkdirSync(path.dirname(mine[k].out), { recursive: true }); fs.writeFileSync(mine[k].out, Buffer.from(m.data, 'base64')); mine[k].made = { width: m.w, height: m.h }; });
    }
  } finally { await page.close(); await local.close(); }
}

/** iPhone photos (HEIC) as JPEG, with whatever the computer has for it. */
export function fromHeic(file, out) {
  const tools = [IS_MAC && ['sips', ['-s', 'format', 'jpeg', file, '--out', out]], ['magick', [file, out]], ['heif-convert', [file, out]]].filter(Boolean);
  for (const [cmd, args] of tools) { const bin = which(cmd); if (bin && runCapture(bin, args, { timeout: 60000 }).code === 0 && isFile(out)) return out; }
  throw new UserError(`${path.basename(file)} is an iPhone photo in HEIC format, which browsers cannot show.`, 'Send the photo to yourself by email or WhatsApp and use that copy, or open it on the computer and save it as JPEG.');
}
export const photoName = (file) => slugify(path.basename(file, path.extname(file)), 40, 'photo');
