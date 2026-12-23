// Reads the pixels of a PNG (8 bit, as browsers write screenshots), so colours can be measured without extra software.
import zlib from 'node:zlib';

export function decodePng(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');
  let p = 8; const data = []; let width = 0; let height = 0; let kind = 0;
  while (p + 8 <= buf.length) {
    const len = buf.readUInt32BE(p); const type = buf.toString('latin1', p + 4, p + 8); const body = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { width = body.readUInt32BE(0); height = body.readUInt32BE(4); kind = body[9]; if (body[8] !== 8 || body[12] !== 0) throw new Error('unusual PNG'); } else if (type === 'IDAT') data.push(body); else if (type === 'IEND') break;
    p += 12 + len;
  }
  const n = { 0: 1, 2: 3, 4: 2, 6: 4 }[kind]; if (!n) throw new Error('unusual PNG'); const raw = zlib.inflateSync(Buffer.concat(data)); const row = width * n; const out = Buffer.allocUnsafe(row * height);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (row + 1)]; const from = y * (row + 1) + 1; const to = y * row; const up = to - row;
    if (f === 0) { raw.copy(out, to, from, from + row); continue; }
    for (let x = 0; x < row; x++) {
      const v = raw[from + x]; const a = x >= n ? out[to + x - n] : 0; const b = y ? out[up + x] : 0;
      if (f === 1) out[to + x] = v + a; else if (f === 2) out[to + x] = v + b; else if (f === 3) out[to + x] = v + ((a + b) >> 1);
      else { const c = x >= n && y ? out[up + x - n] : 0; const q = a + b - c; const pa = Math.abs(q - a); const pb = Math.abs(q - b); const pc = Math.abs(q - c); out[to + x] = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); }
    }
  }
  return { width, height, channels: n, data: out, at(x, y) { const i = (Math.min(height - 1, Math.max(0, y | 0)) * width + Math.min(width - 1, Math.max(0, x | 0))) * n; return n < 3 ? [out[i], out[i], out[i]] : [out[i], out[i + 1], out[i + 2]]; } };
}
