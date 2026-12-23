// One call for the start of a session: is this computer ready, what works, what would help most, the person's
// defaults, an update worth offering, recent websites and prompts to try. Also `ideas`: what people make, with prompts.
import fs from 'node:fs';
import path from 'node:path';
import { expandHome, isDir, isFile, loadPreset, printResult, readJson } from './util.mjs';
import { effectiveDefaults, readConfig } from './config.mjs';
import { doctorReport } from './doctor.mjs';
import { patchState, readState, skillInfo, updateOffer } from './update.mjs';
import { inCloud } from './net.mjs';

/** Plain sentences about what works right now, and at most two additions that would help most. */
export function capabilities(ready) {
  const can = ['Make a finished website from a few sentences, a price list, photos or an old website', 'Change words, prices, photos, colours or the whole look in seconds, and undo it']; const add = [];
  if (ready.look) can.push('Look at every page on phone, tablet and computer, and repair what visitors could not read or use', 'Check a website or an app that is already there and say what to improve');
  else add.push({ what: 'A browser for pictures and checks', why: 'So every page is looked at before you see it', cost: 'free, about 130 MB', run: 'setup --yes' });
  can.push('Write a site in several languages, also right to left', 'Find free photos that a business may use');
  if (ready.github) can.push('Publish for free on GitHub Pages, or pack a ZIP for any web host'); else { can.push('Pack a ZIP for any web host'); add.push({ what: 'Publish for free on GitHub Pages', why: 'The site goes online with one yes', cost: 'free GitHub account, about 5 minutes', run: 'doctor' }); }
  return { can, add: add.slice(0, 2) };
}

/** Ideas that fit everyone, used when fewer than three fit what was said. */
const GENERAL = ['from-nothing', 'from-facebook', 'redesign', 'links', 'check', 'languages'];
export function rankIdeas(cases, query = '') {
  const q = String(query).toLowerCase(); const tokens = q.split(/[^\p{L}\p{N}/]+/u).filter((t) => t.length > 1); if (!tokens.length) return cases.map((c) => ({ ...c, score: 0 }));
  const types = loadPreset('site-types').types;
  const fit = (words) => { let s = 0; for (const w of words) { if (w.includes(' ') || w.includes('/')) { if (q.includes(w)) s += 3; continue; } if (tokens.some((t) => t === w || t === `${w}s` || `${t}s` === w)) s += 3; else if (w.length > 4 && tokens.some((t) => t.length > 4 && (t.startsWith(w) || w.startsWith(t)))) s += 1; } return s; };
  return cases.map((c) => ({ ...c, score: fit(c.words) + Math.min(2, fit(types[c.type]?.words || [])) })).sort((a, b) => b.score - a.score);
}
/** The ideas that fit, filled up to `least` with ideas that fit everyone. */
export function pickIdeas(cases, query, least = 3) {
  const fit = rankIdeas(cases, query).filter((c) => c.score > 0); const more = GENERAL.map((id) => cases.find((c) => c.id === id)).filter((c) => c && !fit.some((x) => x.id === c.id));
  return [...fit, ...more.slice(0, Math.max(0, least - fit.length))];
}
const WORKER = /(?:^|\s)(?:barber|hairdresser|florist|butcher|tailor|dentist|doctor|physio|vet|therapist|midwife|optician|psychologist|electrician|plumber|builder|painter|carpenter|mechanic|gardener|handyman|locksmith|lawyer|accountant|consultant|coach|architect|translator|notary|advisor|freelancer|photographer|designer|illustrator|artist|musician|writer|videographer|model|stylist|actor|creator|influencer|dj|baker|chef|teacher|tutor|cleaner|roofer|developer|singer|potter|jeweller|caterer)$/i;
/** Puts the person's own words into a prompt: "hair salon" gives "my hair salon", "barber" gives "my work as a barber". */
export function ownWords(prompt, query = '') {
  let q = String(query).trim().replace(/^(?:for\s+)?(?:my|our|the|an?)\s+/i, '').replace(/[.!?]+$/, ''); if (/(?:^|\s)(?:web|website|site|page|homepage|app|links?|portfolio)$/i.test(q)) q = ''; const usable = q && q.split(/\s+/).length <= 3 && /^[\p{L}\p{N}'’&\s-]+$/u.test(q);
  return prompt.replace(/(my|our) \{([^}]*)\}/g, (_, whose, usual) => (!q ? `${whose} ${usual}` : !usable ? `${whose} business` : WORKER.test(q) ? `my work as ${/^[aeiou]/i.test(q) ? 'an' : 'a'} ${q}` : `${whose} ${q}`)).replace(/\{([^}]*)\}/g, '$1');
}
const slim = (query) => (c) => ({ id: c.id, title: c.title, job: c.job, type: c.type, send: c.send, prompt: ownWords(c.prompt, query) });

export function recentProjects(outputDir, max = 4) {
  const root = path.resolve(expandHome(outputDir || '~/Websites')); if (!isDir(root)) return []; const out = [];
  for (const e of fs.readdirSync(root, { withFileTypes: true })) {
    const dir = path.join(root, e.name); const f = path.join(dir, 'site.json'); if (!e.isDirectory() || !isFile(f)) continue; let s; try { s = readJson(f, null); } catch { continue; } if (!s) continue;
    out.push({ name: s.name, dir, type: s.type, look: s.look?.style, languages: [s.lang, ...(s.languages || [])].filter(Boolean), built: isFile(path.join(dir, 'docs', 'index.html')), published: s.url || null, changed: fs.statSync(f).mtime.toISOString() });
  }
  return out.sort((a, b) => b.changed.localeCompare(a.changed)).slice(0, max);
}

export async function cmdStart(args) {
  const info = skillInfo(); const [update, doctor] = await Promise.all([updateOffer(), doctorReport({ fresh: args.fresh })]); const state = readState(); const eff = effectiveDefaults(args.preset); const mine = readConfig(); const recent = recentProjects(eff.outputDir);
  // The installer may already save tool paths, so a settings file alone does not mean they have been here before.
  const firstRun = Boolean(args.welcome) || (!state.welcomedAt && !recent.length && !Object.keys(mine.defaults || {}).length && !Object.keys(mine.presets || {}).length);
  const cap = capabilities(doctor.ready); const cases = loadPreset('use-cases').cases; const starter = ['from-nothing', 'redesign', 'check', 'restaurant', 'links'];
  const ideas = args.for ? pickIdeas(cases, args.for).slice(0, 3) : starter.map((id) => cases.find((c) => c.id === id)).filter(Boolean).slice(0, 3);
  if (!state.welcomedAt) patchState({ welcomedAt: new Date().toISOString() });
  printResult({
    version: info.version, firstRun, ready: doctor.ok, ...doctor.ready, missing: doctor.checks.filter((c) => c.level !== 'optional' && c.status !== 'ok').map((c) => ({ what: c.label, detail: c.detail, fix: c.fix })), canDo: cap.can, couldAdd: cap.add,
    defaults: { mode: eff.mode, type: eff.type, goal: eff.goal, languages: eff.languages, look: eff.look, brand: eff.brand, publish: eff.publish, outputDir: eff.outputDir }, update, recent, ideas: ideas.map(slim(args.for)),
    ...(inCloud() ? { cloud: 'This session runs on a computer that is taken away afterwards. New websites go into the repository; what should last must be committed and pushed. Read references/setup.md, "In the cloud".' } : {}),
  }, args.json, (r) => [
    r.update ? `Update available: ${r.update.latest} (you have ${r.update.installed})\n${r.update.notes.map((n) => `  - ${n}`).join('\n')}\n` : '', r.firstRun ? `Welcome to Website Studio ${r.version}.` : `Website Studio ${r.version}`, 'Works on this computer now:', ...r.canDo.map((c) => `  - ${c}`),
    r.cloud || '', r.missing.length ? `Missing:\n${r.missing.map((m) => `  - ${m.what}: ${m.detail}`).join('\n')}` : '', r.couldAdd.length ? `Could add:\n${r.couldAdd.map((a) => `  - ${a.what} (${a.cost}): ${a.why}`).join('\n')}` : '', r.recent.length ? `Recent websites:\n${r.recent.map((p) => `  - ${p.name}: ${p.published || p.dir}`).join('\n')}` : '', 'Try:', ...r.ideas.map((i) => `  "${i.prompt}"`)].filter(Boolean).join('\n'));
}

export async function cmdIdeas(args) {
  const query = args.for || args._.join(' '); const cases = loadPreset('use-cases').cases; const matched = !query || rankIdeas(cases, query)[0].score > 0; const list = query ? pickIdeas(cases, query) : cases;
  printResult({ query: query || null, matched, ideas: list.slice(0, args.all ? list.length : Number(args.max) || (query ? 4 : 8)).map(slim(query)) }, args.json, (r) => r.ideas.map((i) => `${i.title}\n  "${i.prompt}"\n  Send: ${i.send.join('; ')}`).join('\n\n'));
}
