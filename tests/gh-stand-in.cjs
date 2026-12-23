// A stand-in for GitHub's program `gh`, so that publishing can be tested without an account and without going online.
// publish.test.mjs loads it into every Node.js process (NODE_OPTIONS=--require); it only acts where Node was started under
// the name "gh". Repositories are bare git folders in GH_STAND_IN/remote. The answers follow the real API.
const fs = require('node:fs'); const path = require('node:path'); const { spawnSync } = require('node:child_process');

if (/^gh(\.exe)?$/i.test(path.basename(process.argv0)) && process.env.GH_STAND_IN) {
  const home = process.env.GH_STAND_IN; const file = path.join(home, 'state.json'); const state = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { user: 'Tester', repos: {}, calls: [] };
  const args = [path.basename(process.argv[1] || ''), ...process.argv.slice(2)]; const env = { ...process.env, NODE_OPTIONS: '' };
  const after = (name) => { const i = args.indexOf(name); return i < 0 ? null : args[i + 1]; }; const fields = Object.fromEntries(args.flatMap((a, i) => (a === '-f' ? [args[i + 1].split(/=(.*)/s).slice(0, 2)] : [])));
  const bare = (full) => path.join(home, 'remote', `${full}.git`); const git = (full, ...a) => spawnSync('git', ['--git-dir', bare(full), ...a], { encoding: 'utf8', env });
  const end = (code, out, err) => { state.calls.push(args.join(' ')); fs.writeFileSync(file, JSON.stringify(state)); if (out) fs.writeSync(1, typeof out === 'string' ? `${out}\n` : JSON.stringify(out)); if (err) fs.writeSync(2, `gh: ${err}\n`); process.exit(code); };
  const no = (status, message) => end(1, { message, status: String(status) }, `${message} (HTTP ${status})`);

  if (!state.user) end(4, null, 'To get started with GitHub CLI, please run:  gh auth login');
  if (args[0] === 'repo' && args[1] === 'create') {
    const full = args[2]; if (state.repos[full]) end(1, null, 'GraphQL: Name already exists on this account (createRepository)'); if (!args.includes('--public')) end(1, null, 'the stand-in only makes public repositories');
    fs.mkdirSync(bare(full), { recursive: true }); spawnSync('git', ['init', '-q', '--bare', '-b', 'main', bare(full)], { env }); state.repos[full] = { private: false, homepage: after('--homepage'), description: after('--description'), pages: null }; end(0, `https://github.com/${full}`);
  }
  if (args[0] === 'api') {
    const route = args.slice(1).find((a) => /^(user$|repos\/)/.test(a)) || ''; if (route === 'user') end(0, /id/.test(after('--jq')) ? '4242' : state.user);
    const [, owner, name, what, ...rest] = route.split('/'); const full = `${owner}/${name}`; const repo = state.repos[full]; const method = after('-X') || 'GET'; if (!repo) no(404, 'Not Found');
    const head = git(full, 'rev-parse', '-q', '--verify', 'HEAD'); const empty = head.status !== 0;
    if (!what) end(0, { full_name: full, private: repo.private, size: empty ? 0 : 12, default_branch: 'main' });
    if (what === 'commits') { if (empty) no(409, 'Git Repository is empty.'); end(0, head.stdout.trim()); }
    if (what === 'contents') { if (git(full, 'cat-file', '-e', `HEAD:${rest.join('/')}`).status) no(404, 'Not Found'); end(0, rest.join('/')); }
    if (what === 'pages') {
      if (method === 'POST') { if (repo.pages) no(409, 'GitHub Pages is already enabled.'); if (empty) no(422, 'The main branch must exist before GitHub Pages can be built.'); repo.pages = { source: { branch: fields['source[branch]'], path: fields['source[path]'] }, cname: null }; end(0, repo.pages); }
      if (!repo.pages) no(404, 'Not Found'); if (method === 'GET') end(0, repo.pages); if (method === 'DELETE') { repo.pages = null; end(0); }
      if (method === 'PUT') { if (fields.cname) repo.pages.cname = fields.cname; if (after('-F') === 'cname=null') repo.pages.cname = null; if (fields['source[path]']) repo.pages.source = { branch: fields['source[branch]'], path: fields['source[path]'] }; end(0); }
    }
  }
  end(1, null, `the stand-in does not know: ${args.join(' ')}`);
}
