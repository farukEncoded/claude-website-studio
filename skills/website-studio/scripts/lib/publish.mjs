// `site publish`: puts the finished website online on GitHub Pages, or packs it for any other web host.
// Without --yes it only says what would happen. It never overwrites a repository it did not make, and never forces.
import fs from 'node:fs';
import path from 'node:path';
import { UserError, dropFolder, expandHome, isDir, isFile, printResult, readJson, runCapture, say, slugify, writeJson, writeText } from './util.mjs';
import { buildSite, problemLines } from './build.mjs';
import { projectDir, readSite, writeSite } from './content.mjs';
import { remember } from './revise.mjs';
import { git, github } from './tools.mjs';
import { filesIn } from './zip.mjs';
import { cleaned } from './hidden.mjs';
import { inCloud } from './net.mjs';

const MARK = '.website-studio.json';
const POLICY = 'https://docs.github.com/pages/getting-started-with-github-pages/github-pages-limits';
const SECRET = [[/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a private key'], [/\bAKIA[0-9A-Z]{16}\b/, 'an AWS key'], [/\bgh[pousr]_[A-Za-z0-9]{36,}\b|\bgithub_pat_[A-Za-z0-9_]{40,}\b/, 'a GitHub token'], [/\bsk-[A-Za-z0-9_-]{24,}\b/, 'an API key'], [/\bAIza[0-9A-Za-z_-]{35}\b/, 'a Google API key'], [/\bxox[abprs]-[A-Za-z0-9-]{12,}\b/, 'a Slack token'], [/\bsk_live_[A-Za-z0-9]{16,}\b/, 'a Stripe key']];

/** Things that must not go online: keys and passwords in texts. files: [{ name, data }] */
export function secretsIn(files) { const out = []; for (const f of files) { if (/(^|\/)\.env(\.|$)/.test(f.name)) { out.push({ file: f.name, what: 'a file for passwords' }); continue; } if (!/\.(html?|css|js|json|txt|md|xml|svg|csv|yml|yaml)$/i.test(f.name) || f.data.length > 4e6) continue; const t = f.data.toString('utf8'); for (const [r, what] of SECRET) if (r.test(t)) out.push({ file: f.name, what }); } return out; }
const size = (files) => { const n = files.reduce((a, f) => a + f.data.length, 0); return n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.ceil(n / 1000)} KB`; };
const NOT_SOURCE = (name) => /^(\.studio|\.git|node_modules)(\/|$)|^FACTS\.md$|(^|\/)\.env/i.test(name);
/** Photos, drawings and films without place and camera data; other files as they are. */
const clean = (f) => ({ ...f, data: cleaned(f.name, f.data) });

const addressOf = (owner, repo) => (repo.toLowerCase() === `${owner.toLowerCase()}.github.io` ? `https://${owner.toLowerCase()}.github.io/` : `https://${owner.toLowerCase()}.github.io/${repo}/`);
const cleanDomain = (d) => { const x = String(d).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''); if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(x)) throw new UserError(`"${d}" is not a domain.`, 'Write it like www.example.com'); return x; };
export function dnsHelp(domain, owner) {
  const bare = domain.split('.').length === 2; return bare ? [`At the company where ${domain} was bought, set four A records for ${domain} (name "@"): 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153`, `and one CNAME record: www → ${owner.toLowerCase()}.github.io`] : [`At the company where the domain was bought, set one CNAME record: ${domain.split('.').slice(0, -2).join('.')} → ${owner.toLowerCase()}.github.io`];
}

async function live(url, want, minutes = 5) {
  const end = Date.now() + minutes * 60e3; let last = 0;
  while (Date.now() < end) { try { const r = await fetch(`${url}?${Date.now().toString(36)}`, { signal: AbortSignal.timeout(10000), headers: { 'Cache-Control': 'no-cache' } }); last = r.status; const t = r.ok ? await r.text() : ''; if (t.includes(want)) return { online: true, status: r.status }; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 5000)); }
  return { online: false, status: last };
}

async function toGithub(dir, args) {
  const site = readSite(dir);
  if (inCloud()) throw new UserError('A cloud session may write only to the repository it was started with, so it cannot make or change another one.', site.publish?.source ? `This website is published from its own repository: run site.mjs build "${dir}", commit and push. ${site.publish.url} follows as soon as it is on the branch main.` : `Put the finished website into this repository: site.mjs publish "${dir}" --to folder --out docs. Commit and push it; when it is on the branch main, the person opens Settings → Pages on GitHub and chooses "Deploy from a branch", main, /docs.`); const g = git(); const gh = github(); const before = site.publish?.to === 'github' ? site.publish : null;
  if (!g || !gh) throw new UserError(`${!g ? 'git' : 'GitHub\'s program gh'} is not installed yet.`, 'site.mjs doctor says how to get it. Without GitHub: site.mjs pack <dir> makes a ZIP for any web host.');
  if (!gh.user) throw new UserError('Nobody is logged in to GitHub on this computer.', 'The person runs "gh auth login" in a terminal and confirms in the browser. A free account is enough: https://github.com/signup');
  const [owner, repo] = args.repo ? (String(args.repo).includes('/') ? String(args.repo).split('/') : [gh.user, String(args.repo)]) : before ? before.repo.split('/') : [gh.user, slugify(site.name, 60) || 'website']; if (!/^[A-Za-z0-9._-]{1,100}$/.test(repo)) throw new UserError(`"${repo}" cannot be the name of a repository.`, 'Use letters, digits and hyphens.');
  const full = `${owner}/${repo}`; const domain = args.domain === 'none' ? null : args.domain ? cleanDomain(args.domain) : site.domain || null; const url = domain ? `https://${domain}/` : addressOf(owner, repo); const source = Boolean(args.source || (before?.source && args.source !== false)); const call = (...a) => runCapture(gh.bin, a, { timeout: 60000 });
  const info = call('api', `repos/${full}`); const exists = info.code === 0; if (!exists && !/404|Not Found/i.test(info.stderr + info.stdout)) throw new UserError(`GitHub did not answer (${(info.stderr || info.stdout).trim().slice(0, 160)}).`, 'Check the internet connection and "gh auth status".');
  const mark = exists ? call('api', `repos/${full}/contents/${MARK}`, '--jq', '.path').code === 0 : false; const empty = exists && JSON.parse(info.stdout).size === 0 && call('api', `repos/${full}/commits`, '--jq', '.[0].sha').code !== 0;
  if (exists && !mark && !empty) throw new UserError(`There is already a repository ${full} with other content.`, `Choose another name: site.mjs publish "${dir}" --to github --repo ${repo}-website`);
  if (exists && JSON.parse(info.stdout).private) throw new UserError(`The repository ${full} is private, and free accounts can publish only from public ones.`, 'Choose another name with --repo.');

  if (args.off) {
    if (!exists) throw new UserError(`There is no website ${full} to take offline.`); if (!args.yes) return { ok: true, plan: [`Take ${before?.url || url} offline. The repository ${full} and the project on this computer stay.`], next: 'Ask the person, then run it again with --yes.' };
    const r = call('api', '-X', 'DELETE', `repos/${full}/pages`); if (r.code && !/404/.test(r.stderr + r.stdout)) throw new UserError(`GitHub refused (${(r.stderr || r.stdout).trim().slice(0, 160)}).`); return { ok: true, done: `${before?.url || url} is offline (it may stay in caches for some minutes).`, repo: `https://github.com/${full}` };
  }

  // Build once with the address it will have, so links for sharing, the site map and the 404 page are right.
  const wanted = { ...site, url, ...(domain ? { domain } : {}) }; if (!domain) delete wanted.domain; const changed = JSON.stringify(wanted) !== JSON.stringify(site); if (changed && args.yes) { remember(dir, 'before publishing'); writeSite(dir, wanted); }
  const built = await buildSite(dir); const bad = built.problems.filter((p) => p.level === 'error'); if (bad.length && !args.force) throw new UserError(`${bad.length} thing${bad.length > 1 ? 's' : ''} to fix before this goes online:\n${problemLines(bad)}`, `site.mjs review "${dir}"`);
  const files = (source ? filesIn(dir, NOT_SOURCE) : filesIn(built.out)).map(clean); const secrets = secretsIn(files); if (secrets.length) throw new UserError(`This looks like a secret and must not go online: ${secrets.map((s) => `${s.what} in ${s.file}`).join(', ')}.`, 'Take it out, and replace the key where it came from: treat it as known to others.');
  const plan = [exists ? `Update the website in your repository ${full}` : `Make a new public repository ${full}`, `Upload ${files.length} files (${size(files)}): ${source ? 'the whole project, so it can be edited on another computer (not FACTS.md and not the working files)' : 'only the finished website; your notes, texts in progress and original photos stay on this computer'}`, `Show it to everyone at ${url}`];
  const notes = [`GitHub Pages is free, but not for websites whose main purpose is selling online (shops, payments): ${POLICY}. For those use --to zip and another host.`]; if (domain) notes.push(...dnsHelp(domain, owner)); if (site.sample) notes.push('This project is marked as a made-up sample ("sample": true): search engines are asked not to list it. For a real business take that line out of site.json first.'); if (site.pages?.some((p) => p.private)) notes.push('Pages marked private stay out of search engines, but anyone with the address can open them.');
  if (!args.yes) return { ok: true, url, repo: full, exists, plan, notes, next: 'Nothing is online yet. Show the person this plan and the address, and run it again with --yes after their yes.' };

  const work = path.join(dir, '.studio', 'publish', repo); dropFolder(work, { must: true }); fs.mkdirSync(work, { recursive: true });
  const helper = `!"${gh.bin.replace(/\\/g, '/')}" auth git-credential`; const id = call('api', 'user', '--jq', '.id').stdout.trim(); const remote = `https://github.com/${full}.git`;
  const run = (...a) => { const r = runCapture(g, ['-C', work, '-c', 'credential.helper=', '-c', `credential.helper=${helper}`, '-c', 'core.autocrlf=false', '-c', 'core.longpaths=true', '-c', 'commit.gpgsign=false', '-c', `user.name=${gh.user}`, '-c', `user.email=${id}+${gh.user}@users.noreply.github.com`, ...a], { timeout: 300000 }); if (r.code) throw new UserError(`git ${a[0]} did not work: ${(r.stderr || r.stdout).trim().split('\n').slice(-3).join(' ').slice(0, 300)}`, 'Nothing was changed by force. Try again, or publish with --to zip.'); return r.stdout; };
  if (!exists) { say(`> Making the repository ${full}...`); const r = call('repo', 'create', full, '--public', '--description', `Website: ${site.name}`.slice(0, 300), '--homepage', url); if (r.code) throw new UserError(`The repository could not be made (${(r.stderr || r.stdout).trim().slice(0, 200)}).`, 'Choose another name with --repo.'); }
  run('init', '-q', '-b', 'main'); run('remote', 'add', 'origin', remote); if (exists && !empty) { run('fetch', '-q', '--depth', '1', 'origin', 'HEAD'); run('reset', '-q', '--soft', 'FETCH_HEAD'); }
  for (const f of files) { const to = path.join(work, f.name); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, f.data); }
  writeJson(path.join(work, MARK), { madeWith: 'https://github.com/farukEncoded/claude-website-studio', note: 'This file tells Website Studio that it may update this repository.' }); if (!source) { writeText(path.join(work, '.nojekyll'), ''); writeText(path.join(work, 'README.md'), `# ${site.name}\n\nThe website: ${url}\n\nThese files are written by [Website Studio](https://github.com/farukEncoded/claude-website-studio). Changes made here by hand are replaced by the next update.\n`); }
  run('add', '-A', '-f'); const news = run('status', '--porcelain').trim(); if (news) { run('commit', '-q', '-m', exists && !empty ? `Update website: ${String(args.note || new Date().toISOString().slice(0, 10)).slice(0, 80)}` : `Website: ${site.name}`); say(`> Uploading ${size(files)}...`); run('push', '-q', 'origin', 'HEAD:main'); }
  const pages = call('api', `repos/${full}/pages`); const from = source ? '/docs' : '/'; if (pages.code) { const r = call('api', '-X', 'POST', `repos/${full}/pages`, '-f', 'source[branch]=main', '-f', `source[path]=${from}`); if (r.code && !/409|already/i.test(r.stderr + r.stdout)) throw new UserError(`The files are on GitHub, but the website could not be switched on (${(r.stderr || r.stdout).trim().slice(0, 200)}).`, `Open https://github.com/${full}/settings/pages and choose the branch "main" and the folder "${from}".`); } else if (JSON.parse(pages.stdout).source?.path !== from) call('api', '-X', 'PUT', `repos/${full}/pages`, '-f', 'source[branch]=main', '-f', `source[path]=${from}`);
  if (domain) call('api', '-X', 'PUT', `repos/${full}/pages`, '-f', `cname=${domain}`); else if (args.domain === 'none') call('api', '-X', 'PUT', `repos/${full}/pages`, '-F', 'cname=null');
  const now = readSite(dir); now.publish = { to: 'github', repo: full, url, ...(source ? { source: true } : {}), at: new Date().toISOString().slice(0, 10) }; writeSite(dir, now); remember(dir, `published at ${url}`); dropFolder(work);
  const css = (fs.readFileSync(path.join(built.out, 'index.html'), 'utf8').match(/assets\/site\.css\?\w+/) || ['<title>'])[0]; const title = (fs.readFileSync(path.join(built.out, 'index.html'), 'utf8').match(/<title>[^<]*<\/title>/) || [css])[0]; let state = { online: null };
  if (args.wait !== false) { say(`> Waiting until ${domain ? 'GitHub has' : 'the website is'} ready (usually one minute)...`); state = await live(domain ? addressOf(owner, repo) : url, news ? css : title, Number(args.minutes) || 5); }
  return { ok: state.online !== false || Boolean(domain), url, repo: `https://github.com/${full}`, uploaded: files.length, changed: Boolean(news), online: state.online, notes, next: state.online ? 'Open the address once yourself, then give it to the person.' : state.online === false ? `GitHub is still preparing it. Look again in some minutes: ${url}` : null };
}

export async function cmdPublish(args) {
  const dir = projectDir(args._[0]); const site = readSite(dir); const to = String(args.to || (args.off ? 'github' : '') || site.publish?.to || '').toLowerCase().replace(/^gh$|^pages$|^github-?pages$/, 'github').replace(/^netlify$|^cloudflare$|^host$/, 'zip');
  if (!to) { const gh = github(); return printResult({ ok: true, ask: 'Where should the website go?', ways: [{ to: 'github', what: 'GitHub Pages: free address, online in a minute', ready: Boolean(gh?.user && git()), account: gh?.user || null }, { to: 'zip', what: 'A ZIP for any web host, or to drag onto a host such as Netlify Drop or Cloudflare Pages', ready: true }, { to: 'folder', what: 'A plain copy in a folder (for a USB stick or an upload program)', ready: true }] }, args.json, (r) => `${r.ask}\n${r.ways.map((w) => `  --to ${w.to}: ${w.what}${w.ready ? '' : ' (needs a GitHub login first: site.mjs doctor)'}`).join('\n')}`); }
  if (to === 'zip') { const { cmdPack } = await import('./pack.mjs'); return cmdPack(args); }
  if (to === 'folder') {
    if (!args.out) throw new UserError('Into which folder?', `site.mjs publish "${dir}" --to folder --out <folder>`); const out = path.resolve(expandHome(String(args.out))); const r = await buildSite(dir); const bad = r.problems.filter((p) => p.level === 'error'); if (bad.length && !args.force) throw new UserError(`${bad.length} to fix first:\n${problemLines(bad)}`, `site.mjs review "${dir}"`);
    if (isDir(out) && fs.readdirSync(out).length && !isFile(path.join(out, MARK)) && !args.yes) throw new UserError(`${out} is not empty.`, 'Choose an empty folder, or add --yes to put the website files in between what is there.'); const files = filesIn(r.out).map(clean); const was = readJson(path.join(out, MARK), { files: [] }).files || [];
    for (const f of was) if (!files.some((x) => x.name === f)) fs.rmSync(path.join(out, f), { force: true }); for (const f of files) { const at = path.join(out, f.name); fs.mkdirSync(path.dirname(at), { recursive: true }); fs.writeFileSync(at, f.data); } writeJson(path.join(out, MARK), { files: files.map((f) => f.name) }); return printResult({ ok: true, folder: out, files: files.length }, args.json, (x) => `${x.files} files in ${x.folder}\nOpen: ${path.join(x.folder, 'index.html')}`);
  }
  if (to !== 'github') throw new UserError(`"${args.to}" is not a place this can publish to.`, 'Use github, zip or folder.');
  const r = await toGithub(dir, args); if (!r.ok) process.exitCode = 3;
  printResult(r, args.json, (x) => (x.done ? x.done : x.plan ? `Plan:\n${x.plan.map((p) => `  - ${p}`).join('\n')}\n${(x.notes || []).map((n) => `Note: ${n}`).join('\n')}\n${x.next}` : [`${x.online ? 'Online' : 'Uploaded'}: ${x.url}`, `Repository: ${x.repo}`, x.changed ? '' : 'Nothing had changed since the last time.', ...x.notes.map((n) => `Note: ${n}`), x.next || ''].filter(Boolean).join('\n')));
}
