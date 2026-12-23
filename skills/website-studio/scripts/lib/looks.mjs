// The looks as data, and the colours of a site worked out so that every text stays readable on every background.
import fs from 'node:fs';
import path from 'node:path';
import { SKILL_DIR, UserError, loadPreset, nearest } from './util.mjs';
import { contrast, follow, inkOn, luminance, mix, parseHex, readableOn } from './colors.mjs';

let cache;
export const allLooks = () => (cache ||= loadPreset('looks').looks);

export function getLook(id) {
  const all = allLooks();
  const l = all[String(id || '').toLowerCase()];
  if (!l) { const near = nearest(id || '', Object.keys(all)); throw new UserError(`There is no look called "${id}".`, `Looks: ${Object.keys(all).join(', ')}${near.length ? `. Did you mean ${near[0]}?` : ''}`); }
  return { id: String(id).toLowerCase(), ...l };
}
export const lookCss = (id) => fs.readFileSync(path.join(SKILL_DIR, 'styles', 'looks', `${id}.css`), 'utf8');
export const baseCss = () => fs.readFileSync(path.join(SKILL_DIR, 'styles', 'base.css'), 'utf8');

/** `color` on `bg`, but as quiet as `min` contrast allows. */
function quiet(color, bg, min, also = bg) { for (let t = 0.5; t >= 0; t -= 0.05) { const c = mix(color, bg, t); if (contrast(c, bg) >= min && contrast(c, also) >= 4.5) return c; } return color; }

/** One background with everything that is allowed to stand on it. */
function tone(bg, { fg, accent, surface }) {
  const sf = surface || mix(bg, fg, 0.05);      // panels: the same words stand on them, so every colour has to work there too
  return { bg, fg, mu: quiet(fg, bg, luminance(bg) < 0.05 ? 7 : 5.2, sf), ac: accent ? readableOn(accent, [bg, sf], 4.5) : fg, ln: mix(fg, bg, 0.78), sf };
}

/** Colours for a look with the person's own accent. Any accent works: it is only used where it can be read. */
export function palette(look, accent, own = {}) {
  const a = parseHex(accent) ? accent : look.accent;
  const goes = (c) => (look.dark || c === look.ink ? c : follow(c, look.accent, a));      // a wine-red footer does not stay when the buttons turn green
  const paper = own.paper || look.paper; const ink = own.ink || look.ink; const deep = own.deep || goes(look.deep); const tint = own.tint || goes(look.tint);
  const onAccent = inkOn(a, luminance(ink) < luminance(paper) ? ink : paper, '#FFFFFF');
  const onDeep = inkOn(deep, ink, '#FFFFFF');
  const tones = {
    plain: tone(paper, { fg: ink, accent: a, surface: tint }),
    tint: tone(tint, { fg: ink, accent: a, surface: paper }),
    accent: { ...tone(a, { fg: onAccent }), ac: onAccent, mu: quiet(onAccent, a, 4.6) },
    dark: tone(deep, { fg: look.dark ? ink : onDeep, accent: a }),
  };
  // Buttons: the accent where a button of that colour stands out from its background, otherwise the text colour.
  for (const [name, t] of Object.entries(tones)) {
    const useAccent = name !== 'accent' && contrast(a, t.bg) >= 2.2;
    t.bt = useAccent ? a : t.fg;
    t.btfg = useAccent ? onAccent : contrast(t.bg, t.fg) >= 4.5 ? t.bg : inkOn(t.fg);
  }
  return { accent: a, onAccent, paper, ink, deep, tint, tones };
}

export function paletteCss(p) {
  const vars = (t) => `--bg:${t.bg};--fg:${t.fg};--mu:${t.mu};--ac:${t.ac};--ln:${t.ln};--sf:${t.sf};--bt:${t.bt};--bt-fg:${t.btfg};color-scheme:${luminance(t.bg) < 0.2 ? 'dark' : 'light'}`;
  return `:root{--accent:${p.accent};--on-accent:${p.onAccent};--paper:${p.paper};--ink:${p.ink};--deep:${p.deep};--tint:${p.tint}}\n`
    + `:root,.t-plain{${vars(p.tones.plain)}}\n.t-tint{${vars(p.tones.tint)}}\n.t-accent{${vars(p.tones.accent)}}\n.t-dark{${vars(p.tones.dark)}}\n`;
}

/** Looks that suit a business or purpose, best first. Always returns all of them. */
export function rankLooks(words = '', type = null) {
  const text = ` ${String(words).toLowerCase()} `;
  const types = loadPreset('site-types').types;
  const typical = types[type]?.looks || [];
  return Object.entries(allLooks()).map(([id, l], i) => ({ id, score: l.good.reduce((n, g) => n + (text.includes(g) ? 4 : g.split(' ').some((w) => w.length > 3 && text.includes(w)) ? 1 : 0), 0) + (typical.includes(id) ? 3 - typical.indexOf(id) : 0) - i / 100 }))
    .sort((a, b) => b.score - a.score).map((x) => x.id);
}
