// Other programs this skill can use when they are there: npm's npx, git and GitHub's gh.
import path from 'node:path';
import { isFile, runCapture, which } from './util.mjs';

/** npx without a shell: .cmd files on Windows cannot be started directly, so its script is run with this Node. */
export function npmCommand(kind = 'npx') {
  const dir = path.dirname(process.execPath); const file = kind === 'npx' ? 'npx-cli.js' : 'npm-cli.js';
  for (const d of [path.join(dir, 'node_modules'), path.join(dir, '..', 'lib', 'node_modules')]) { const f = path.join(d, 'npm', 'bin', file); if (isFile(f)) return { cmd: process.execPath, args: [f] }; }
  const bin = which(kind); return bin && !/\.(cmd|bat)$/i.test(bin) ? { cmd: bin, args: [] } : null;
}

/** GitHub's own program: { bin, user } when it is there; user is null when nobody is logged in. */
export function github() {
  const bin = which('gh'); if (!bin) return null;
  const r = runCapture(bin, ['api', 'user', '--jq', '.login'], { timeout: 20000 });
  return { bin, user: r.code === 0 ? r.stdout.trim() : null };
}
export const git = () => which('git');
