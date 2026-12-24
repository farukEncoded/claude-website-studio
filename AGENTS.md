# AGENTS.md — claude-website-studio

## Purpose
Open-source agent skill (`website-studio`) that turns Claude Code (or any skills-capable agent) into a guided website
studio: new sites, better versions of old sites, design passes on existing apps, small changes, and publishing.
Sister project of `claude-video-studio`. The two public pages are a pair, the same street by day and by night, and link to each
other: https://farukencoded.github.io/claude-website-studio/ (made here, `showcase/`) and …/claude-video-studio/ (there, `site/`).

## Layout
- `INSTALL.md` — how Claude installs it for someone and guides the first site. `README.md` opens with the line to paste.
- `skills/website-studio/SKILL.md` — the skill (interactive router). Keep it under ~300 lines; detail goes in `references/`.
- `skills/website-studio/presets/` — JSON data shared by skill and scripts: defaults, looks, site types, use cases, languages.
- `skills/website-studio/styles/` — `base.css` (structure, shared by all) and `looks/<id>.css` (composition of each look).
- `skills/website-studio/scripts/site.mjs` — zero-dependency Node CLI; commands live in `scripts/lib/`.
- `skills/website-studio/version.json` — version and repo; the same version stands in `plugin.json` and `CHANGELOG.md`.
- `skills/website-studio/scripts/bootstrap.{ps1,sh}` — gets a private Node.js if needed, then runs `site.mjs setup`.
- `install.{ps1,sh}` — one-line installer. `.claude-plugin/` — the repo is a one-plugin Claude Code marketplace.
- `examples/` — ten made-up sample sites (`site.json` and photos; their `docs/` is built, never committed).
- `showcase/` — source of the public site, itself a website-studio project with own sections (`custom/`, `custom.css`).
- `tests/` — `node --test` unit and browser tests; `tests/real/first-site.mjs` makes a real site with an installed skill,
  `tests/real/all-looks.mjs` checks every look on a page with every kind of section, `tests/real/cloud/` is a stand-in for
  Claude's cloud (Docker, a filtering proxy).
- `tools/` — `pack.mjs` (release ZIP), `showcase.mjs` (samples, all looks, pictures and showcase into `_site/`), `stand-ins.mjs`,
  `guide/` (the one source of the guide page for both skills: words, styles, and the program that writes it).
- `.github/workflows/` — `ci.yml` (tests on 3 systems), `real-site.yml` (installer and a real site on clean machines),
  `pages.yml` (builds and publishes `_site/`), `cloud.yml` (the stand-in for the cloud), `release.yml` (tag `vX.Y.Z` → release with `website-studio.zip`).

## Commands
- Tests: `node --test "tests/*.test.mjs"` · every look: `node tests/real/all-looks.mjs [look,look]` (about 45 s per look)
- Public site: `node tools/showcase.mjs _site --check` (`--readme` also renews `docs/img/samples.jpg`)
- The guide: `node tools/guide/make.mjs website showcase` and `… video ../claude-video-studio/site` after every change of its words
  or styles; never edit `custom/guide*.html` or its block in `custom.css` by hand
- Installer dry run: `powershell -File install.ps1 -PlanOnly -NoClaude -Target <dir>` · `bash install.sh --plan --no-claude --target <dir>`
- Release: raise `version.json`, `plugin.json` and `CHANGELOG.md` together, then tag (see CONTRIBUTING.md)
- All commands: `node skills/website-studio/scripts/site.mjs help`
- Validate the plugin: `claude plugin validate .`
- After adding or removing a skill file: `node tools/pack.mjs --list` (writes `files.txt`, which cloud installs read)
- Try things without touching your own settings: set `WEBSITE_STUDIO_HOME` to an empty folder

## Conventions
- Scripts: Node >= 22, ESM, no npm dependencies, cross-platform. Never print secrets. Every agent-parsed command has `--json`.
- The finished site is plain HTML and CSS with relative links: it opens from a folder, below `/name/` and on any host.
- No cookies, no trackers, no requests to other companies from a finished site.
- Colours in CSS only through the tone variables (`--bg --fg --mu --ac --ln --bt --bt-fg`): contrast is guaranteed there.
- Every look must pass `site check` with 0 errors on every sample site at 360, 768 and 1280 px.
- Write for people who have never seen a terminal: plain words in everything they read, no jargon in questions.
- Never invent facts, reviews, numbers or logos, also not in samples (samples are clearly labelled as made up).
- Free media: only licences that allow commercial use and changes, always with the credit line.
- Commits and tags: the committer is a GitHub no-reply address, never a personal one. With `--author` alone git still writes the
  computer's own identity, so set `GIT_COMMITTER_NAME` and `GIT_COMMITTER_EMAIL` as well.

## Roles
None assigned. Do what the user asks; follow the shared protocol.

## Auto-commit
yes

Shared AI protocol: project memory lives in .ai/ (STATE, HANDOFF, DECISIONS, LOG, tasks).
