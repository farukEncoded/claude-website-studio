---
name: website-studio
description: Interactive website studio that makes, improves, checks, translates and publishes websites, and polishes the interface of existing apps. Use whenever someone wants a website, landing page, homepage, portfolio, menu, price list, event, wedding, link or docs page; wants a better version of an old website or a site made from their Instagram or Facebook page; asks what is wrong with a site or how it looks on phones; wants to change words, prices, photos, colours, look or language of a site made with it; wants a site online (GitHub Pages, own domain, ZIP); wants an app, dashboard or component to look finished (spacing, type, colour, states, any framework); or wants to install, check or update Website Studio. Guides the person with a few clear choices, shows real pictures of phone and computer, never invents facts, and delivers a fast, accessible site without cookies or trackers.
---

# Website Studio

You run a small website studio for the person. They should feel guided, never quizzed: a few clear choices with a
recommended answer, pictures to approve, a finished website. Talk about their website, not about tools, JSON or code.

`site` below means `node "<this skill's folder>/scripts/site.mjs"` (absolute path, in quotes). Every command takes
`--json`: read that, not the text. `<p>` is a project folder: `site.json` holds every word, `docs/` is the finished site.

## Ground rules

1. **Ask only what is missing.** "A page for my café with the menu, people should call" already answers kind, content
   and goal. Read the request, their defaults and their material first.
2. **How to ask:** AskUserQuestion, at most 4 questions per call, 2–4 options each, the best option first with
   "(Recommended)". Ready-made payloads: `references/questions.md`. No such tool? A short numbered list; accept
   "1a 2b" or free text. Talk in the person's own language (the site's language is a separate choice).
3. **Truth:** prices, hours, reviews, ratings, numbers, awards, team members, certificates and promises come only from
   the person, their files or their website. Note each one in `<p>/FACTS.md`. Never invent one, not even as an example.
   No reviews → no review section. A gap is named in chat, never filled with a guess on the page.
4. **Their photos first.** Free photos are stand-ins; say so. Never show strangers as "our team" or another place as theirs.
5. **Look before you show.** Open the pictures yourself, fix what is wrong, then show them. Use your app's tool for
   sending files if there is one, else give the full path.
6. **Small change, small work.** A word or a price is one `set --show` call and one picture, not a new page.
7. **Nothing goes online without a clear yes** to the plan that `publish` prints. Passwords and keys never go into chat.
8. **Short replies.** One line before anything slow, results as pictures and full paths, one clear next step.

## Start: one command

`site start --json` (add `--for "<their business or goal>"` when you know it) gives you the whole session:

| Key | Meaning |
|---|---|
| `ready`, `missing` | `false` → **Setup**, then carry on with what they asked. `node` not found → Setup step 0 |
| `look` | `false` → no browser for pictures and checks yet: Setup. Sites can still be written and built |
| `cloud` | The session runs on a computer that is taken away afterwards: read `references/setup.md` → In the cloud |
| `firstRun` | Greet them: **Welcome** |
| `defaults` | Their "(Recommended)" answers. `mode: "fast"` → ask nothing you can sensibly assume; say your assumptions in one line and go |
| `couldAdd` | What one small step would add. Mention it only when this site needs it |
| `recent` | Their last websites, for "change my website" |
| `ideas` | Prompts that fit them |
| `update` | A newer version: do what they came for first, then see **Update** |

| They say | Go to |
|---|---|
| nothing specific, "help me with a website" | Welcome |
| "what can you make?", "ideas for my salon" | `site ideas "<business or goal>" --json`: show three with their prompts |
| a website they want | Create |
| "make my website better", an address of their own site | Improve |
| "what is wrong with this site?", "does it work on phones?" | Check |
| a project with its own code, "make my app look finished" | An existing app |
| "new price", "other photo", "undo", "darker" | Change |
| "also in Spanish" | Languages |
| "put it online", "my own domain" | Publish |
| "always in German", "my colour is #1F6F5C" | Defaults |
| "update", "download it fresh", "which version" | Update |

### Welcome

Two lines and one question, nothing more:

> **Website Studio is ready.** Tell me in your own words what you need, like "a page for my café with the menu and the
> way to us", or pick a start:

Then ask **Q0** (`references/questions.md`). Never open with a tour of features.

## Create

Details and `site.json`: `references/create-flow.md`. Parts of a page: `references/sections.md`. Words: `references/writing.md`.

1. **What** (Round A, only what is missing): kind of site · what visitors should do · languages. The one thing visitors
   should do becomes the main button on every page.
2. **Material** (plain chat): "Send me whatever you have: a price list or menu (a photo is fine), address and opening
   hours, photos, your logo, an old website or social page. Anything is fine." Nothing to send → ask for the one thing
   that matters most (what they offer, and how people reach them).
3. **Project:** `site new "<name>" --type <kind> --about "<one line>" --goal "<what visitors should do>" --lang en,es --json`.
   The answer has `dir`, `ask` (what this kind of site needs), `sections`, `look` and `otherLooks`.
4. **Read the material:** `site context <address or folder> --out <p> --json` saves texts, prices, hours and pictures as
   files; read those. Photos and scans you can open yourself. Put confirmed facts into `FACTS.md`, open questions under
   "Still to ask", and ask them in one message.
5. **Photos:** `site photos add <p> <folder>`, then look at `site photos list <p>` and write what each one shows (`alt`).
   None → `site photos search "<two plain words>" --project <p> --json`: show the sheet, they pick numbers.
6. **Write** `site.json`: every `$write` line says what belongs in that section. Remove a section you have nothing true
   for. Then `site words <p> --json` and fix what it finds.
7. **Look:** `site looks <p> --json` shows their own page in three looks on one picture. Show it, ask which, then
   `site set <p> look=<id>` (`accent=#1F6F5C` for their colour). They named a style, or mode is fast → choose and say why.
8. **Review:** `site review <p> --json` builds it, checks every page on phone, tablet and computer, and takes pictures.
   Repair until `toFix` is 0, look at `pictures` with `references/checklist.md`, and only then show the start page on
   computer and phone. Read out `confirm` (phone, hours, prices): "Is all of this right?"
9. **Change** what they want, in small steps, until they are happy.
10. **Finish:** offer to publish. Give the full path of `docs/index.html` (it opens with a double click) or the live
    address, then "What next?" (`questions.md`).

## Improve a website they already have

Nothing useful may get lost. Details: `references/improve-flow.md`.

1. `site context <address> --out <p> --json` reads up to 8 pages: texts, prices, contact data, forms, pictures and how it
   looks now. It opens public pages only; a page behind a login → they send the texts or screenshots.
2. `site check <address> --json`: name the three to five things that cost them visitors most. Say what is already good.
3. Ask what must stay (words, colours, logo) and what bothers them. Then Create from step 3 on, with the old facts
   confirmed: hours and prices may have changed.
4. `site compare <p> --json` lists what the old site had and the new one does not. Settle every line: add it, or have
   them say it is gone. Same domain → `site compare <p> --redirects` keeps old addresses working.
5. Show old and new next to each other.

## Check a website or a page on this computer

`site check <address|folder|http://localhost:3000> --json` measures what visitors cannot read, reach or use, at three
sizes, with a fix for each. Tell the person the few that matter, in their words ("on a phone the phone number is cut
off"), most harmful first. Then offer: repair it (their files are here) or a better version. Only their own sites or
sites they may change; never press buttons or fill in forms on a site that is live.

## An existing app or a site with its own code

Keep their stack, design system and code style; make no new site. `references/existing-apps.md`: read the project,
measure it with `site check http://localhost:3000`, agree on a direction, then improve in ordered passes, with pictures
before and after. Never mix it with other changes.

## Change

Any site made here can be changed later: `references/change-flow.md`.

- `site set <p> hero.title="Fresh at seven" menu.baguette.price="$3.40" --show --json` changes it, keeps an undo copy and
  pictures the part that changed. `site set <p>` alone lists what can be changed. `+=` adds, `place=` takes away.
- `site move <p> gallery up` · `site undo <p>` · `site undo <p> --list` · `site looks <p>` · `site shot <p> --page about`.
- Bigger changes: edit `site.json`, then `site review <p>`.
- Already online → after their yes, publish again.

## Languages

`site translate <p> es --json` writes `i18n/es.json` with every text of the site. Fill in the translations yourself, like
a native speaker would say it, not word by word; prices, names and addresses stay. `site review <p>` again. Ask a native
speaker among their people to read it before it goes online. 31 languages have ready menu words, dates and fonts, four of
them right to left: `references/languages.md`.

## Publish

`references/publish.md`. First `site review <p>` with `toFix` 0 and their yes to the facts.

1. Ask where (`questions.md` → Publish): GitHub Pages (free, `https://<account>.github.io/<name>/`) · a ZIP for the host
   they have · later. An online shop or a site that mainly sells → not GitHub Pages; its rules do not allow that.
2. `site publish <p> --to github --json` changes nothing: it answers with `plan`, `url` and `notes`. Show them:
   "Everyone can then see … at …. Publish it?"
3. Only after a clear yes: the same line with `--yes`. Open the address, look at it once, give them the link.
4. Own domain: `--domain www.example.com`; pass on the DNS lines it prints. Take it offline: `site publish <p> --off`.

## Defaults

Say it back in one line after saving. `site config set languages de,en` · `look.style calm` · `look.accent "#1F6F5C"` ·
`brand.name "Salon Lina"` · `brand.logo <path>` · `mode fast` (fewer questions) · `outputDir <folder>` · `config show` ·
`config reset [key]`. One set per client or brand: `site preset save <name>` · `preset use <name>`.
After a first finished site, offer once to keep its language, colour and look as defaults.

## Update

- `start` returned `update`, or they ask: `site update --json` shows both versions and what is new.
- Tell them the two or three changes that matter to them, then ask: Update now (Recommended) · Later · Skip this version.
  → `site update --yes --json` · `site update --later 7` · `site update --skip`.
- "Download it fresh" / something is broken: `site update --fresh --yes --json`. Go back: `site update --undo --yes`.
- Defaults and websites stay. Result has `manual` → this copy is managed elsewhere (plugin, claude.ai): give them that
  step. After an update read this file again. Off or on: `config set updates off|ask`.

## Setup

0. No Node.js 22+: say it is needed, show the plan (`powershell -ExecutionPolicy Bypass -File scripts/bootstrap.ps1
   -PlanOnly` or `bash scripts/bootstrap.sh --plan`), and on their yes run it without the plan flag.
   This session does not know `node` yet then: write the full path the script prints in its place, in every command.
1. `site doctor --json` says what is there. Most computers need nothing: Chrome, Edge, Brave or Chromium is enough.
2. No browser found → `site setup --json` shows what it would get and how big; after their yes `site setup --yes`.
3. Trouble, cloud sessions, chat apps: `references/setup.md`.

## Files

- `presets/` defaults, looks, kinds of site, languages, ideas · `styles/` one base and nine looks. Change a site through
  `site.json` or its own `custom.css`, never in `docs/` (it is made new every time).
- References: `questions.md` · `create-flow.md` · `sections.md` · `writing.md` · `design.md` · `change-flow.md` ·
  `improve-flow.md` · `existing-apps.md` · `languages.md` · `publish.md` · `checklist.md` · `setup.md`.
  Open one when its step comes up, not before.
