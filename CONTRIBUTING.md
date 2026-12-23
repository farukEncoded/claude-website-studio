# Contributing

Thanks for helping. Small, focused pull requests are easiest to review.

## Setup

- Node.js 22+. Nothing to `npm install`: the scripts use only Node's standard library.
- Run the tests: `node --test "tests/*.test.mjs"`. The browser tests need Chrome, Edge or Chromium and are skipped without one.
- To try it in Claude Code, copy or link `skills/website-studio` into `~/.claude/skills/`, or run `claude plugin validate .`
  and install the repo as a local marketplace (`/plugin marketplace add ./`).
- Set `WEBSITE_STUDIO_HOME` to an empty folder to keep your own settings out of it.

## Where things go

| Change | File |
|---|---|
| What Claude asks and in what order | `skills/website-studio/SKILL.md` (keep it under ~300 lines), `references/questions.md` |
| How Claude installs it for someone | `INSTALL.md` |
| Ideas and prompts people can copy | `skills/website-studio/presets/use-cases.json` |
| Kinds of site and what belongs on them | `skills/website-studio/presets/site-types.json` |
| How a section looks | `skills/website-studio/styles/base.css` (structure), `styles/looks/<id>.css` (character) |
| The HTML of a section | `skills/website-studio/scripts/lib/render.mjs`, its fields in `scripts/lib/content.mjs` and `references/sections.md` |
| What the check measures | `scripts/lib/page-audit.mjs` (runs in the page), its words and fixes in `scripts/lib/check.mjs` |
| Languages and small words | `presets/languages.json`, `presets/strings.json` |
| Sample sites and the showcase | `examples/`, `showcase/`, built by `node tools/showcase.mjs _site --check`; `--readme` also renews the picture in the README |

## Rules

- Scripts: ESM, no npm dependencies, Windows + macOS + Linux. Every command an agent parses supports `--json`.
- A finished site is plain HTML and CSS with relative links. No cookies, no trackers, no requests to other companies.
- Colours in CSS only through the tone variables (`--bg --fg --mu --ac --ln --bt --bt-fg`): contrast is guaranteed there.
- A new or changed look passes `node tests/real/all-looks.mjs <look>` with 0 errors: every section, English and Arabic, three
  sizes. Look at the pictures too (`--keep <folder>`, then `site.mjs shot`).
- Nothing invented, also not in samples: no fake reviews, ratings, numbers, logos or people. Samples say that they are made up.
- Free media: only licences that allow commercial use and changes, always with the credit line.
- Add or update a test in `tests/` for any script change.
- Write docs in plain, short sentences; say what is verified and what is not.

## Making a release

1. Raise the version in `skills/website-studio/version.json` and `.claude-plugin/plugin.json`, and add a `## x.y.z — date`
   entry on top of `CHANGELOG.md`. Its first bullets are what people read when the skill offers the update: plain
   language, most useful first. A test checks that all three agree.
2. Merge, then push a tag `vx.y.z`. The release workflow tests, packs `website-studio.zip` (for the Claude app) and
   publishes the release.
