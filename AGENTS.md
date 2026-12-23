# AGENTS.md — claude-website-studio

## Purpose
Open-source agent skill (`website-studio`) that turns Claude Code (or any skills-capable agent) into a guided website
studio: new sites, better versions of old sites, design passes on existing apps, small changes, and publishing.
Sister project of `claude-video-studio`; the public showcase site for both lives here in `docs/`.

## Layout
- `INSTALL.md` — how Claude installs it for someone and guides the first site. `README.md` opens with the line to paste.
- `skills/website-studio/SKILL.md` — the skill (interactive router). Keep it under ~300 lines; detail goes in `references/`.
- `skills/website-studio/presets/` — JSON data shared by skill and scripts: defaults, looks, site types, use cases, languages.
- `skills/website-studio/styles/` — `base.css` (structure, shared by all) and `looks/<id>.css` (composition of each look).
- `skills/website-studio/scripts/site.mjs` — zero-dependency Node CLI; commands live in `scripts/lib/`.
- `showcase/` — source of the public site; `site build showcase` writes `docs/` (GitHub Pages, `main` + `/docs`).
- `examples/` — made-up sample sites, built into `docs/examples/`.
- `tests/` — `node --test` unit tests; `tests/real/first-site.mjs` makes a real site with an installed skill.
- `tools/` — `pack.mjs` (release ZIP), `showcase.mjs` (builds samples and showcase).

## Commands
- Tests: `node --test "tests/*.test.mjs"`
- All commands: `node skills/website-studio/scripts/site.mjs help`
- Validate the plugin: `claude plugin validate .`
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

## Roles
None assigned. Do what the user asks; follow the shared protocol.

## Auto-commit
yes

Shared AI protocol: project memory lives in .ai/ (STATE, HANDOFF, DECISIONS, LOG, tasks).
