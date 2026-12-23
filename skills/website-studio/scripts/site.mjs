#!/usr/bin/env node
// Website Studio CLI: the helper the website-studio skill drives. Zero dependencies, Node 22+.
// Run `node site.mjs help` for commands. Every command the agent parses supports --json.
import { spawnSync } from 'node:child_process';
import { UserError, nearest, parseArgs, restart } from './lib/util.mjs';

const SPEC = {
  booleans: ['json', 'yes', 'all', 'any', 'show', 'list', 'redo', 'fresh', 'skip', 'undo', 'force', 'help', 'welcome', 'build', 'sheet', 'links', 'download', 'single', 'open', 'redirects', 'off', 'source', 'wait', 'private', 'done', 'original', 'large', 'status', 'pictures'],
  arrays: [],
};

const HELP = `Website Studio - make, improve, check and publish websites

Start
  start [--for "<business or goal>"]         Everything for a new session: ready or not, defaults, update, ideas
  ideas ["<business or goal>"] [--all]       What people make, with prompts to copy
  update [--yes] [--fresh] [--skip] [--later 7] [--undo]
                                             New version of this skill (without --yes: only shows what is new)
  version

Setup
  doctor [--json]                            What is there, what is missing, how to fix it
  setup [--yes]                              Get a small browser for pictures and checks, if the computer has none
  config show|get <key>|set <key> <value>|reset [key]|path|set-tool browser <path>
                                             Your defaults (language, look, colour, folder...)
  preset list|show <n>|save <n> [k=v ...] [--from site.json]|use <n>|delete <n>

Make
  new "<name>" [--type local|restaurant|stay|health|trades|professional|portfolio|product|event|party|nonprofit|links|docs|catalogue|soon]
      [--about "<what it is>"] [--goal "<what visitors should do>"] [--look <id>] [--lang en,es] [--accent #1F6F5C] [--out <dir>]
                                             A project folder with site.json, ready to be written
  photos add <dir> <folder|files...> [--alt "..."]    The person's own photos (upright, smaller, without hidden data)
  photos list <dir>                          All photos of the project, numbered on one sheet
  photos search "<what it shows>" [--project <dir>] [--shape tall|wide|square] [--large] [--license free|credit|sharealike]
  photos get <id> --project <dir> [--as <name>] [--alt "..."]
                                             Free photos that a business may use; credits appear on the site by themselves
  looks <dir> [--looks signal,calm | all] [--accent #...]
                                             The start of the page in three looks, side by side on one picture
  build <dir>                                site.json -> finished website in docs/
  review <dir>                               Build, check, read the words, and make pictures of every page
  shot <dir|address> [--page about] [--at menu]
                                             Pictures at computer and phone size: whole pages or one section
  preview <dir> [--port 4321]                Look at it in a browser (only on this computer)

Change
  set <dir> place=words ... [--page about] [--show]
                                             e.g. "hero.title=Fresh at seven" "menu.baguette.price=$3.40" look=calm accent=#1F6F5C
                                             place+=words adds to a list, place= takes away
  move <dir> <section> before|after <section> | up | down | first | last [--page about]
  undo <dir> [--list] [--to <n>] [--redo]
  translate <dir> <language> [--status]      Prepare or update a language; fill in i18n/<language>.json

Look at an existing website or app
  context <address|folder> --out <dir> [--pages 8] [--download]
                                             What an old website says and shows, page by page
  check <dir|address> [--page about] [--pages 5] [--size phone] [--links] [--show]
                                             Phone, tablet and computer: what visitors cannot read or use, and how to fix it
                                             also for an app on this computer: check http://localhost:3000
  compare <dir> [--redirects]                What the old website had and the new one does not; keeps old addresses working
  words <dir>                                Placeholders, worn-out phrases, claims without a source

Publish
  publish <dir> --to github|zip|folder [--repo <name>] [--domain www.example.com] [--source] [--yes]
                                             Without --yes: shows what would happen. --source: also the editable project
  publish <dir> --off [--yes]                Take it offline again
  pack <dir> [--single]                      A ZIP for any web host, or one single HTML file to send
`;

const COMMANDS = {
  start: ['start', 'cmdStart'], ideas: ['start', 'cmdIdeas'], update: ['update', 'cmdUpdate'], version: ['update', 'cmdVersion'], doctor: ['doctor', 'cmdDoctor'], setup: ['setup', 'cmdSetup'], config: ['config', 'cmdConfig'], preset: ['config', 'cmdPreset'],
  new: ['project', 'cmdNew'], photos: ['photos', 'cmdPhotos'], looks: ['pictures', 'cmdLooks'], build: ['build', 'cmdBuild'], review: ['review', 'cmdReview'], shot: ['pictures', 'cmdShot'], preview: ['preview', 'cmdPreview'],
  set: ['revise', 'cmdSet'], move: ['revise', 'cmdMove'], undo: ['revise', 'cmdUndo'], translate: ['translate', 'cmdTranslate'], context: ['context', 'cmdContext'], check: ['check', 'cmdCheck'], compare: ['compare', 'cmdCompare'], words: ['words', 'cmdWords'], publish: ['publish', 'cmdPublish'], pack: ['pack', 'cmdPack'],
};
const SAME = { welcome: 'start', create: 'new', photo: 'photos', images: 'photos', look: 'looks', styles: 'looks', pictures: 'shot', still: 'shot', serve: 'preview', change: 'set', translation: 'translate', language: 'translate', audit: 'check', test: 'check', deploy: 'publish', zip: 'pack', presets: 'preset', '--version': 'version', '-v': 'version' };

async function main(argv) {
  const [first, ...rest] = argv; const cmd = SAME[first] || first;
  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') { process.stdout.write(HELP); return undefined; }
  if (!COMMANDS[cmd]) { const near = nearest(cmd, Object.keys(COMMANDS)); throw new UserError(`Unknown command "${cmd}".`, near.length ? `Did you mean: ${near.join(', ')}? All commands: node site.mjs help` : 'Run: node site.mjs help'); }
  const args = parseArgs(rest, SPEC); if (args.help) { process.stdout.write(HELP.split('\n').filter((l, i, a) => new RegExp(`^  ${cmd}\\b`).test(l) || (/^ {6,}/.test(l) && [...a.slice(0, i)].reverse().find((x) => /^  \S/.test(x))?.startsWith(`  ${cmd}`))).join('\n') + '\n'); return undefined; }
  const [mod, fn] = COMMANDS[cmd]; return (await import(`./lib/${mod}.mjs`))[fn](args);
}

// Behind a proxy, or when this Node.js is too old and a newer one is here, the same command starts once more (`preview` keeps running, so it stays one process where it can).
const again = restart(); if (again && (process.argv[2] !== 'preview' || again.node !== process.execPath)) process.exit(spawnSync(again.node, process.argv.slice(1), { stdio: 'inherit', env: again.env, windowsHide: true }).status ?? 1);

main(process.argv.slice(2)).catch((e) => {
  const json = process.argv.includes('--json'); process.exitCode = 1;
  if (e instanceof UserError) {
    if (json) process.stdout.write(`${JSON.stringify({ ok: false, error: e.message, fix: e.fix || null }, null, 2)}\n`);
    else process.stderr.write(`\nError: ${e.message}\n${e.fix ? `Fix: ${e.fix}\n` : ''}`);
  } else if (json) process.stdout.write(`${JSON.stringify({ ok: false, error: String(e?.message || e), stack: String(e?.stack || '').split('\n').slice(0, 4) }, null, 2)}\n`);
  else process.stderr.write(`\nUnexpected error: ${e?.stack || e}\nPlease report it with the command you ran: https://github.com/farukEncoded/claude-website-studio/issues\n`);
});
