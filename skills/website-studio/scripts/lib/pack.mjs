// `site pack`: the finished website as a ZIP for any web host, or as one single HTML file to send by message or email.
import fs from 'node:fs';
import path from 'node:path';
import { UserError, isFile, printResult, slugify } from './util.mjs';
import { TYPES } from './serve.mjs';
import { filesIn, zip } from './zip.mjs';
import { buildSite } from './build.mjs';
import { projectDir } from './content.mjs';

const size = (n) => (n > 999999 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1000))} KB`);

/** One page with its style, script, fonts and pictures inside. */
export function singleFile(root, file = 'index.html', { width = 960 } = {}) {
  const data = (rel) => { const f = path.join(root, rel); return isFile(f) ? `data:${(TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream').split(';')[0]};base64,${fs.readFileSync(f).toString('base64')}` : null; };
  let html = fs.readFileSync(path.join(root, file), 'utf8'); const left = [];
  html = html.replace(/<link rel="preload"[^>]*>\n?/g, '').replace(/<link rel="(canonical|alternate|apple-touch-icon)"[^>]*>\n?/g, '').replace(/<meta property="og:(image|url)"[^>]*>\n?/g, '');
  html = html.replace(/<link rel="stylesheet" href="([^"?]+)[^"]*">/, (_, f) => `<style>${fs.readFileSync(path.join(root, f), 'utf8').replace(/url\((["']?)(?!data:)([^"')]+)\1\)/g, (m, q, u) => { const d = data(path.join('assets', u)); return d ? `url(${d})` : m; })}</style>`);
  html = html.replace(/<script src="([^"?]+)[^"]*"><\/script>/, (_, f) => `<script>addEventListener('DOMContentLoaded',()=>{${fs.readFileSync(path.join(root, f), 'utf8').replace(/<\/script/g, '<\\/script')}\n})</script>`);
  html = html.replace(/<img [^>]*>/g, (tag) => { const set = (tag.match(/srcset="([^"]+)"/) || [])[1]; let src = (tag.match(/ src="([^"]+)"/) || [])[1]; if (set) { const all = set.split(',').map((x) => x.trim().split(' ')).map(([u, w]) => ({ u, w: parseInt(w, 10) })).sort((a, b) => a.w - b.w); src = (all.find((x) => x.w >= width) || all[all.length - 1]).u; } const d = src && !/^data:/.test(src) ? data(src) : null; return d ? tag.replace(/ srcset="[^"]*"/, '').replace(/ sizes="[^"]*"/, '').replace(/ src="[^"]*"/, ` src="${d}"`) : tag; });
  html = html.replace(/(href|poster)="(assets\/[^"]+|files\/[^"]+)"/g, (m, a, u) => { const d = data(u); if (d && a === 'href' && /\.(webp|jpe?g|png|svg)$/i.test(u) && !/icon\.svg$/.test(u)) return 'href="#top"'; if (d) return `${a}="${d}"`; left.push(u); return m; });
  html = html.replace(/<(video|source) ([^>]*)src="(files\/[^"]+)"/g, (m, t, a, u) => { const d = data(u); return d ? `<${t} ${a}src="${d}"` : m; }); html = html.replace(/href="index\.html(#[^"]*)?"/g, (_, hash) => `href="${hash || '#top'}"`);
  for (const m of html.matchAll(/href="([a-z0-9/-]+\.html)/g)) left.push(m[1]); return { html, left: [...new Set(left)] };
}

export async function cmdPack(args) {
  const dir = projectDir(args._[0]); const r = await buildSite(dir); const bad = r.problems.filter((p) => p.level === 'error'); const name = slugify(r.site.name); const out = path.resolve(args.out || path.join(dir, '.studio', args.single ? `${name}.html` : `${name}.zip`)); fs.mkdirSync(path.dirname(out), { recursive: true });
  if (args.single) {
    const s = singleFile(r.out); fs.writeFileSync(out, s.html); const bytes = fs.statSync(out).size;
    return printResult({ ok: true, file: out, size: size(bytes), notInside: s.left, problems: bad, note: s.left.length ? `Other pages are not inside: ${s.left.join(', ')}. For more than one page use the ZIP.` : 'Opens by double click, also without internet.' }, args.json, (x) => `${x.file} (${x.size})\n${x.note}`);
  }
  const files = filesIn(r.out); if (!files.length) throw new UserError('There is nothing to pack yet.', 'Run: site.mjs build'); fs.writeFileSync(out, zip(files));
  return printResult({ ok: true, file: out, size: size(fs.statSync(out).size), files: files.length, problems: bad, note: 'Works on any web host: unpack it into the public folder, or drag the ZIP (or the folder docs/) onto a host such as Netlify Drop.' }, args.json, (x) => `${x.file} (${x.size}, ${x.files} files)\n${x.note}${bad.length ? `\nStill to fix: ${bad.length} (site.mjs build shows them)` : ''}`);
}
