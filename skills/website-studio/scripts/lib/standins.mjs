// While a page loads, its letters are not there yet and a font of the visitor's device takes their place. If that one is
// wider or narrower, lines break differently and the page jumps. So the stand-in is stretched to the width of the real font.
// The widths for the looks are in presets/looks.json (written by tools/stand-ins.mjs); own fonts are measured at the first build.
import fs from 'node:fs';
import path from 'node:path';
import { readJson, studioHome, writeJson } from './util.mjs';
import { withBrowser } from './browser.mjs';

const NAMES = { Arial: ['Arial', 'Roboto', 'Liberation Sans'], 'Arial Bold': ['Arial Bold', 'Arial-BoldMT', 'Roboto Bold', 'Liberation Sans Bold'], Georgia: ['Georgia', 'Times New Roman', 'Liberation Serif'], 'Georgia Bold': ['Georgia Bold', 'Georgia-Bold', 'Times New Roman Bold', 'Liberation Serif Bold'] };
const TEXT = 'Wake up to the sound of the harbour. Fresh bread every morning, from seven to six. Ask for a table by the window and bring your friends.';
export const standInFor = (kind, weight) => `${kind === 'serif' ? 'Georgia' : 'Arial'}${Number(weight) >= 600 ? ' Bold' : ''}`;
const local = (from) => NAMES[from].map((n) => `local('${n}')`).join(',');
/** { head: { from: 'Arial Bold', size: 117.2 }, body: … } as CSS. */
export const standInCss = (stand) => Object.entries(stand || {}).filter(([, s]) => NAMES[s?.from]).map(([role, s]) => `@font-face{font-family:'stand-in-${role}';src:${local(s.from)};size-adjust:${s.size}%;unicode-range:U+0-24F,U+370-52F,U+1E00-1EFF,U+2000-20CF,U+2190-21FF}`).join('\n');
/** How a look sets its headings: weight, width and capitals, read from its CSS. */
export const headingStyle = (css) => ({ weight: Number((css.match(/--hw:\s*(\d+)/) || [])[1]) || 700, stretch: (css.match(/\.h1[^{}]*\{[^}]*font-stretch:\s*([\d.]+%)/) || [])[1] || '100%', upper: /\.h1[^{}]*\{[^}]*text-transform:\s*uppercase/.test(css) });

/** wanted: [{ file (woff2), kind, weight, stretch, upper, face: { weight, stretch } }] -> [{ from, size }] */
export async function measure(wanted) {
  return withBrowser(async (b) => {
    const page = await b.page({ width: 800, height: 600 }); const out = [];
    try {
      for (const w of wanted) {
        const from = standInFor(w.kind, w.weight);
        const size = await page.evaluate(async (data, face, src, how, text) => {
          const real = new FontFace('real', `url(data:font/woff2;base64,${data})`, face); const stand = new FontFace('stand', src); await Promise.all([real.load(), stand.load()]); document.fonts.add(real); document.fonts.add(stand);
          const width = (family) => { const s = document.createElement('span'); s.style.cssText = `position:absolute;white-space:nowrap;font:${how.weight} 100px '${family}';font-stretch:${family === 'real' ? how.stretch : 'normal'};letter-spacing:0`; s.textContent = text; document.body.append(s); const x = s.getBoundingClientRect().width; s.remove(); return x; };
          const r = width('real') / width('stand'); document.fonts.delete(real); document.fonts.delete(stand); return r;
        }, fs.readFileSync(w.file).toString('base64'), { weight: w.face.weight || 'normal', stretch: w.face.stretch || 'normal' }, local(from), { weight: w.weight, stretch: w.stretch || '100%' }, w.upper ? TEXT.toUpperCase() : TEXT);
        out.push({ from, size: Math.round(size * 1000) / 10 });
      }
    } finally { await page.close(); }
    return out;
  });
}

/** The same for fonts a person chose. Measured once per computer; without a browser there is simply no stand-in. */
export async function ownStandIn(w) {
  const file = path.join(studioHome(), 'fonts', 'stand-ins.json'); const known = readJson(file, {}); const key = [path.basename(w.file), w.weight, w.stretch, w.upper].join('|'); if (known[key]) return known[key];
  try { const [r] = await measure([w]); if (!(r.size > 40 && r.size < 250)) return null; writeJson(file, { ...readJson(file, {}), [key]: r }); return r; } catch { return null; }
}
