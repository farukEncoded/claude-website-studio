// Colour maths: contrast ratios (WCAG 2) and small adjustments so brand colours stay readable as text.
export function parseHex(h) {
  const m = String(h).trim().replace('#', '').match(/^([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return null;
  const s = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
  const n = parseInt(s, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const toHex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();

export function luminance(h) {
  const c = Array.isArray(h) ? h : parseHex(h);
  if (!c) return 0;
  const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a, b) { const x = luminance(a); const y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
export function isDark(h) { return parseHex(h) ? luminance(h) < 0.4 : true; }
export function shade(h, amt) { const c = parseHex(h); return c ? toHex(c.map((v) => v + 255 * amt)) : h; }
export function mix(a, b, t) { const x = parseHex(a); const y = parseHex(b); return x && y ? toHex(x.map((v, i) => v + (y[i] - v) * t)) : a; }

/** `color` moved towards white or black just far enough to reach `min` contrast on `on`. */
export function readableOn(color, on, min = 4.5) {
  const all = [on].flat(); if (!parseHex(color) || all.some((x) => !parseHex(x))) return color;      // several backgrounds: readable on each of them
  const target = luminance(all[0]) > 0.18 ? '#000000' : '#FFFFFF';
  for (let t = 0; t <= 1.0001; t += 0.04) { const c = mix(color, target, t); if (all.every((x) => contrast(c, x) >= min)) return c; }
  return target;
}
/** How strong a veil of `bg` over something as bright as `v` (0 black to 255 white) has to be, so that `fg` can be read on it. */
export function veil(v, bg, fg, min = 4.5) { const b = parseHex(bg); if (!b) return 1; for (let a = 0; a < 1; a += 0.02) if (contrast(toHex(b.map((x) => x * a + v * (1 - a))), fg) >= min) return Math.round(a * 100) / 100; return 1; }
/** Black or white, whichever reads better on `bg` (white is preferred when it is clearly readable). */
export function inkOn(bg, dark = '#0B0B0F', light = '#FFFFFF') { return contrast(light, bg) >= 4.5 || contrast(light, bg) >= contrast(dark, bg) ? light : dark; }
