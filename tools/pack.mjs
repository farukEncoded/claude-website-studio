// Packs the skill folder into website-studio.zip (the skill folder is the root of the archive, as the Claude app expects)
// and writes the release notes for the current version. The same input always gives the same file.
//   node tools/pack.mjs [out folder, default dist] [--tag v1.2.3]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { filesIn, zip } from '../skills/website-studio/scripts/lib/zip.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const skillFiles = (dir, name = path.basename(dir)) => filesIn(dir, (f) => /(^|\/)(node_modules|__pycache__|\.git)(\/|$)|\.pyc$/.test(f)).map((f) => ({ ...f, name: `${name}/${f.name}`, executable: /\.(sh|mjs)$/.test(f.name) }));

/** The names in the skill folder, one per line. */
export const fileList = (dir) => `${[...new Set([...skillFiles(dir, 'x').map((f) => f.name.slice(2)), 'files.txt'])].sort().join('\n')}\n`;

export function releaseNotes(changelog, version) {
  const part = changelog.replace(/\r/g, '').split(/^## /m).find((s) => s.startsWith(`${version} `) || s.startsWith(`${version}\n`));
  return part ? part.slice(part.indexOf('\n')).trim() : '';
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2); const t = args.indexOf('--tag'); const tag = t >= 0 ? args.splice(t, 2)[1] : null;
  const out = path.resolve(args[0] || path.join(ROOT, 'dist')); const skill = path.join(ROOT, 'skills', 'website-studio');
  if (args.includes('--list')) { fs.writeFileSync(path.join(skill, 'files.txt'), fileList(skill)); console.log(`${path.join(skill, 'files.txt')}: ${fileList(skill).trim().split('\n').length} files`); process.exit(0); }
  const info = JSON.parse(fs.readFileSync(path.join(skill, 'version.json'), 'utf8'));
  if (tag && tag !== `v${info.version}`) { console.error(`The tag is ${tag} but the skill is version ${info.version}.`); process.exit(1); }
  const notes = releaseNotes(fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8'), info.version);
  if (!notes) { console.error(`CHANGELOG.md has no entry for ${info.version}.`); process.exit(1); }
  fs.mkdirSync(out, { recursive: true }); const files = skillFiles(skill, info.name); const file = path.join(out, `${info.name}.zip`);
  fs.writeFileSync(file, zip(files));
  fs.writeFileSync(path.join(out, 'notes.md'), `${notes}\n\n**Install:** tell Claude Code \`Install the ${info.name} skill from https://github.com/${info.repo} and start it.\` · Claude app: upload \`${info.name}.zip\`.\n`);
  console.log(`${file}: ${files.length} files, ${(fs.statSync(file).size / 1024).toFixed(0)} KB, version ${info.version}`);
}
