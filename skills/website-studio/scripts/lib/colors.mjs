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

/** Hue (0 to 360), saturation and lightness (0 to 1). */
export function hsl(h) { const [r, g, b] = parseHex(h).map((v) => v / 255); const max = Math.max(r, g, b); const d = max - Math.min(r, g, b); const l = max - d / 2; if (!d) return [0, 0, l]; const x = max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(x * 60 + 360) % 360, d / (1 - Math.abs(2 * l - 1)), l]; }
export function fromHsl(h, s, l) { const f = (n) => { const k = (n + h / 30) % 12; return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; return toHex([f(0), f(8), f(4)]); }
/** A dark or pale colour of the same family as `from` goes along when `from` is replaced by `to`, and stays as dark or as pale. */
export function follow(color, from, to) {
  if (![color, from, to].every(parseHex) || from.toUpperCase() === to.toUpperCase()) return color;
  const [h0, s0] = hsl(from); const [h1, s1, l1] = hsl(color); const [h2, s2] = hsl(to); const apart = Math.abs(((h0 - h1 + 540) % 360) - 180); if (s0 < 0.15 || s1 < 0.12 || apart > 40) return color;
  const against = luminance(color) < 0.2 ? '#FFFFFF' : '#000000'; const min = contrast(color, against) - 0.3; const step = against === '#FFFFFF' ? -0.01 : 0.005; let c = color;
  for (let l = l1; l > 0 && l < 1; l += step) { c = fromHsl(h2, Math.min(s1, s2), l); if (contrast(c, against) >= min) break; }
  return c;
}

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
