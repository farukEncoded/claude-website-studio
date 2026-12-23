// The picture shown when someone shares the site in a chat (1200 x 630) and the phone icon, drawn with the site's own style.
import fs from 'node:fs';
import path from 'node:path';
import { h, fit, plain } from './text.mjs';
import { isFile } from './util.mjs';
import { serve } from './serve.mjs';
import { fileInfo } from './images.mjs';

export async function shareImages(browser, { site, out, colors, look, shareKey, iconKey, photo, locate, stack }) {
  const hero = site.pages[0]?.sections?.find((s) => s.kind === 'hero') || {}; const title = plain(hero.title || site.pages[0]?.title || site.name); const p = photo ? locate(photo) : null; const pic = p && isFile(p.file) && fileInfo(p.file).type ? p.file : null;
  const t = look.dark ? colors.tones.dark : look.tones?.hero === 'accent' ? colors.tones.accent : colors.tones.plain; const caps = ['signal', 'nocturne'].includes(look.id);
  const html = `<!doctype html><html dir="auto"><meta charset="utf-8"><link rel="stylesheet" href="/assets/site.css"><style>${stack}
body{margin:0;width:1200px;height:630px;overflow:hidden;background:${t.bg};color:${t.fg};display:grid;grid-template-columns:${pic ? '620px 1fr' : '1fr'}}
main{padding:64px;display:flex;flex-direction:column;justify-content:space-between;min-width:0;container-type:inline-size}
.sh1{font-family:var(--head);font-weight:var(--hw);line-height:1.06;font-size:min(calc(92px*var(--k)),calc(100cqi/(var(--w)*var(--cw))));${caps ? 'text-transform:uppercase;' : ''}${look.id === 'signal' ? 'font-stretch:125%;font-weight:800;' : ''}text-wrap:balance}
.nm{font:600 30px/1.2 var(--body)}img{width:100%;height:630px;object-fit:cover;object-position:${h(p?.focus || '50% 50%')}}</style>
<main><div class="sh1" style="${fit(title)}">${h(title)}</div><div class="nm">${h(site.name)}</div></main>${pic ? '<img src="/__photo" alt="">' : ''}</html>`;
  const icon = `<!doctype html><style>body{margin:0;background:${colors.accent}}svg{width:180px;height:180px;display:block}rect{rx:0}</style>${fs.readFileSync(path.join(out, 'assets/icon.svg'), 'utf8')}`;
  const s = await serve(out, { extra: (u, res) => { const send = (type, body) => { res.writeHead(200, { 'Content-Type': type }); res.end(body); return true; }; if (u === '/__share') return send('text/html', html); if (u === '/__icon') return send('text/html', icon); if (u === '/__photo' && pic) return send(`image/${fileInfo(pic).type.replace('jpg', 'jpeg').replace('svg', 'svg+xml')}`, fs.readFileSync(pic)); return false; } });
  const page = await browser.page({ width: 1200, height: 630 });
  try {
    fs.mkdirSync(path.dirname(shareKey), { recursive: true });
    await page.goto(`${s.origin}/__share`); await page.loadAll(); fs.writeFileSync(shareKey, await page.screenshot({ format: 'jpeg', quality: 84 }));
    await page.device({ width: 180, height: 180 }); await page.goto(`${s.origin}/__icon`, { quiet: 0 }); fs.writeFileSync(iconKey, await page.screenshot({}));
  } finally { await page.close(); await s.close(); }
}
