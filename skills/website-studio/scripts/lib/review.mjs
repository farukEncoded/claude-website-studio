// `site review`: everything before showing a website to the person: build it, check every page at three sizes, read the
// words, and make pictures to look at.
import path from 'node:path';
import { atATime, printResult, say } from './util.mjs';
import { buildSite, problemLines, publicResult } from './build.mjs';
import { withBrowser } from './browser.mjs';
import { serve } from './serve.mjs';
import { checkPages, countOf, findingLines, group } from './check.mjs';
import { pageSheets } from './pictures.mjs';
import { projectDir } from './content.mjs';
import { remember } from './revise.mjs';
import { checkWords, issueLines, sourceText, toConfirm } from './words.mjs';

export async function cmdReview(args) {
  const dir = projectDir(args._[0]); const started = Date.now(); say('> Building...'); const r = await buildSite(dir); remember(dir, args.note || 'review'); const s = await serve(path.join(dir, 'docs'));
  const pages = r.pages.filter((p) => !args.page || p.slug === args.page); const targets = pages.map((p) => ({ url: s.url + p.file, name: p.file.replace(/\.html$/, '') })); const out = path.join(dir, '.studio', 'pictures'); const shown = targets.slice(0, args.all ? 60 : 6);
  try {
    say(`> Checking ${targets.length} page${targets.length > 1 ? 's' : ''} on phone, tablet and computer...`);
    const [check, pictures] = await Promise.all([                       // a browser of its own for each: they do not wait for one another
      withBrowser((b) => checkPages(b, targets, { own: true, sample: Boolean(r.site.sample) })),
      args.pictures === false ? [] : withBrowser((b) => atATime(3, shown, async (t) => ({ page: t.name, ...await pageSheets(b, t.url, path.join(out, t.name.replace(/\//g, '-'))) }))),
    ]);
    const words = checkWords(r.site, sourceText(dir)); const n = countOf(check.findings); const count = (l) => words.issues.filter((i) => i.level === l).length; const built = publicResult(r);
    const errors = n.errors + count('error') + r.problems.filter((p) => p.level === 'error').length; const ok = !errors && !check.unfinished.length; if (!ok) process.exitCode = check.unfinished.length ? 3 : 2;
    printResult({ ok, start: built.start, look: r.look, languages: r.languages, pages: check.pages.map((p) => ({ name: p.name, title: p.title, firstLoad: p.firstLoad, phoneScreens: p.screens })), pictures: pictures.flatMap((p) => p.files), morePages: targets.length > shown.length ? targets.slice(shown.length).map((t) => t.name) : [], toFix: errors, toLookAt: n.warnings + count('warning') + r.problems.filter((p) => p.level === 'warning').length, ideas: n.ideas + count('idea'), content: r.problems, layout: group(check.findings), words: words.issues, unfinished: check.unfinished, confirm: toConfirm(r.site), seconds: Math.round((Date.now() - started) / 100) / 10 }, args.json, (x) => [
      x.unfinished.length ? `NOT FINISHED, so this says nothing yet about: ${x.unfinished.map((u) => `${u.page} on ${u.size} (${u.stage}: ${u.why})`).join('; ')}` : '', x.content.length ? problemLines(x.content) : '', check.findings.length ? findingLines(check.findings) : '', x.words.length ? issueLines(x.words) : '',
      `${x.pages.length} page${x.pages.length > 1 ? 's' : ''}: ${x.toFix} to fix, ${x.toLookAt} to look at, ${x.ideas} ideas (${x.seconds} s).`, `Open: ${x.start}`, ...x.pictures.map((p) => `Picture: ${p}`), x.confirm.length ? `To confirm with the person:\n${x.confirm.map((c) => `  - ${c}`).join('\n')}` : ''].filter(Boolean).join('\n'));
  } finally { await s.close(); }
}
