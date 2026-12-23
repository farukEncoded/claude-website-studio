// `site preview`: the finished website in the person's own browser. Only this computer can reach it.
import path from 'node:path';
import { IS_MAC, IS_WIN, UserError, printResult, runCapture } from './util.mjs';
import { serve } from './serve.mjs';
import { isFile } from './util.mjs';
import { projectDir } from './content.mjs';

export function openInBrowser(target) { if (IS_WIN) return runCapture('rundll32', ['url.dll,FileProtocolHandler', target], { timeout: 15000 }).code === 0; return runCapture(IS_MAC ? 'open' : 'xdg-open', [target], { timeout: 15000 }).code === 0; }

export async function cmdPreview(args) {
  const dir = projectDir(args._[0]); const root = path.join(dir, 'docs'); if (!isFile(path.join(root, 'index.html'))) { const { buildSite } = await import('./build.mjs'); await buildSite(dir); }
  let s; const wanted = Number(args.port) || 4321; for (const p of [wanted, ...(args.port ? [] : [4322, 4323, 0])]) { try { s = await serve(root, { port: p }); break; } catch (e) { if (e.code !== 'EADDRINUSE') throw e; } }
  if (!s) throw new UserError(`Port ${wanted} is in use by another program.`, 'Choose another one: --port 4400');
  const opened = args.open ? openInBrowser(s.url) : false; printResult({ ok: true, url: s.url, folder: root, opened }, args.json, (r) => `${r.url}\nThis shows the last build; reload the page after a new one. Ends with Ctrl+C.`);
  await new Promise((r) => { process.once('SIGINT', r); process.once('SIGTERM', r); }); await s.close();
}
