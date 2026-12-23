// ZIP files without extra software: write one (to hand over a website), and read one (Word files, a downloaded browser).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

/** ZIP from [{ name, data, executable }]. The same input always gives the same file. */
export function zip(files) {
  const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const body = []; const index = []; let at = 0;
  for (const f of files) {
    const name = Buffer.from(f.name, 'utf8'); const packed = zlib.deflateRawSync(f.data, { level: 9 }); const small = packed.length < f.data.length; const data = small ? packed : f.data;
    const head = Buffer.alloc(26); head.writeUInt16LE(20, 0); head.writeUInt16LE(0x0800, 2); head.writeUInt16LE(small ? 8 : 0, 4); head.writeUInt16LE(0, 6); head.writeUInt16LE(0x5a21, 8);
    head.writeUInt32LE(crc(f.data), 10); head.writeUInt32LE(data.length, 14); head.writeUInt32LE(f.data.length, 18); head.writeUInt16LE(name.length, 22);
    const local = Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4]), head, name, data]); const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(0x0314, 4); head.copy(c, 6);
    c.writeUInt32LE(((f.executable ? 0o100755 : 0o100644) << 16) >>> 0, 38); c.writeUInt32LE(at, 42); index.push(Buffer.concat([c, name])); body.push(local); at += local.length;
  }
  const dir = Buffer.concat(index); const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...body, dir, end]);
}

/** Entries of a ZIP: [{ name, mode, link, data() }]. Names that would leave the target folder are refused. */
export function unzip(buf) {
  let e = buf.length - 22; while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--; if (e < 0) throw new Error('not a ZIP file');
  const count = buf.readUInt16LE(e + 10); let p = buf.readUInt32LE(e + 16); const out = [];
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('damaged ZIP file'); const method = buf.readUInt16LE(p + 10); const size = buf.readUInt32LE(p + 20); const n = buf.readUInt16LE(p + 28); const x = buf.readUInt16LE(p + 30); const c = buf.readUInt16LE(p + 32); const mode = buf.readUInt32LE(p + 38) >>> 16; const at = buf.readUInt32LE(p + 42); const name = buf.toString('utf8', p + 46, p + 46 + n);
    const data = () => { const start = at + 30 + buf.readUInt16LE(at + 26) + buf.readUInt16LE(at + 28); const raw = buf.subarray(start, start + size); if (method === 0) return raw; if (method === 8) return zlib.inflateRawSync(raw); throw new Error(`unknown compression in ${name}`); };
    if (!name.endsWith('/')) out.push({ name, mode, link: (mode & 0o170000) === 0o120000, data }); p += 46 + n + x + c;
  }
  return out;
}
export function unzipTo(buf, dir) {
  const root = path.resolve(dir);
  for (const f of unzip(buf)) { const to = path.resolve(root, f.name); if (to !== root && !to.startsWith(root + path.sep)) throw new Error(`unsafe name in ZIP: ${f.name}`); if (f.link) continue; fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, f.data(), f.mode & 0o111 ? { mode: 0o755 } : undefined); }
}

/** All files below a folder, sorted, as [{ name, data }] with names relative to it. */
export function filesIn(dir, skip = () => false) {
  const out = []; const walk = (d, rel) => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) { const name = rel + e.name; if (/^(\.DS_Store|Thumbs\.db|desktop\.ini)$/.test(e.name) || skip(name)) continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p, `${name}/`); else out.push({ name, file: p, data: fs.readFileSync(p) }); } };
  walk(dir, ''); return out;
}
