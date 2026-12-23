// `site translate`: collects every text a visitor can read into i18n/<language>.json (original -> translation), keeps
// what is translated already, and says what is left. Translating is Claude's part, not a program's.
import path from 'node:path';
import { UserError, isFile, printResult, readJson, writeText } from './util.mjs';
import { isRtl, langInfo, prepare, projectDir, readSite, siteTexts, tidy, uiWords, writeSite } from './content.mjs';
import { remember } from './revise.mjs';

export function planTranslation(site, lang, now = {}) {
  const texts = siteTexts(site); const out = {}; const todo = []; const old = { ...(now.$old || {}) };
  for (const [t, where] of texts) { out[t] = typeof now[t] === 'string' ? now[t] : ''; if (!out[t]) { todo.push({ text: t, where }); } }
  for (const [t, v] of Object.entries(now)) if (!t.startsWith('$') && !texts.has(t) && v) old[t] = v;
  for (const t of Object.keys(old)) if (texts.has(t)) { if (!out[t]) { out[t] = old[t]; const i = todo.findIndex((x) => x.text === t); if (i >= 0) todo.splice(i, 1); } delete old[t]; }
  const file = {}; if (now.$words) file.$words = now.$words; Object.assign(file, out); if (Object.keys(old).length) file.$old = Object.fromEntries(Object.entries(old).slice(-60)); return { file, todo, total: texts.size };
}

export async function cmdTranslate(args) {
  const dir = projectDir(args._[0]); const raw = readSite(dir); const asked = args._[1] || args.lang; const list = raw.languages || [];
  if (!asked && !list.length) throw new UserError('Which language?', 'Example: site.mjs translate <dir> es');
  const result = []; if (asked) { try { new Intl.Locale(asked); } catch { throw new UserError(`"${asked}" is not a language code.`, 'For example es, fr, ar, bn, pt-BR'); } if (asked === (raw.lang || 'en')) throw new UserError(`${langInfo(asked).name} is the main language of this website.`, 'Choose another one.'); }
  if (asked && !list.includes(asked) && !args.status) { raw.languages = [...list, asked]; writeSite(dir, raw); }
  const { site } = prepare(raw, dir);
  for (const lang of asked ? [asked] : list) {
    const f = path.join(dir, 'i18n', `${lang}.json`); const now = isFile(f) ? readJson(f) : {}; const p = planTranslation(site, lang, now); if (!args.status) writeText(f, `${tidy(p.file)}\n`);
    result.push({ language: lang, name: langInfo(lang).name, native: langInfo(lang).native, file: f, total: p.total, done: p.total - p.todo.length, missing: p.todo, smallWords: uiWords(lang).known || Boolean(now.$words) ? 'ready' : `missing: write them in ${path.basename(f)} under "$words" (menu, close, call, directions, hours…)`, rightToLeft: isRtl(lang) });
  }
  if (!args.status) remember(dir, `translate ${asked || ''}`);
  printResult({ ok: result.every((r) => !r.missing.length), languages: result, how: 'Fill in every empty text in the file: natural for that language, same meaning, same marks (**bold**, [words](link)). Leave names, prices, phone numbers and addresses as they are. Then: site.mjs review <dir>' }, args.json, (r) => `${r.languages.map((l) => `${l.name} (${l.native}): ${l.done} of ${l.total} texts ready${l.missing.length ? `\n  File: ${l.file}\n${l.missing.slice(0, args.all ? 999 : 12).map((m) => `  - [${m.where}] ${m.text.replace(/\s+/g, ' ').slice(0, 110)}`).join('\n')}${l.missing.length > 12 && !args.all ? `\n  … and ${l.missing.length - 12} more` : ''}` : ''}${l.smallWords === 'ready' ? '' : `\n  Small words ${l.smallWords}`}`).join('\n')}\n${r.ok ? 'Everything is translated.' : r.how}`);
}
