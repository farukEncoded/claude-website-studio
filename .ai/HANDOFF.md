# Handoff — 2026-12-24 10:59 from claude-desktop/opus-5.6 (none) → next: anyone
Task: T-002   Result: done (guide live, v0.1.1 released)
Did:
- The page and the new one of Video Studio (https://farukencoded.github.io/claude-video-studio/) are a pair: the same street by day and by night.
  Tabs, the sun, a section, the guide and the footer lead from one to the other, and the street stays in place while it changes.
- A guide on both pages (guide.html), written by `tools/guide/` from one source: four ways, "Looks different?" under every step, a search.
- 0.1.1: a single foreign name no longer changes the letters of the whole page; a Git copy with another history says how to get a fresh one.
Next:
- Nothing is open. For ideas and what nobody tried yet see STATE.
Watch out:
- Never edit `showcase/custom/guide*.html` or the guide's block in `showcase/custom.css` by hand: change `tools/guide/text.mjs` or `guide.css`, then
  `node tools/guide/make.mjs website showcase` and `node tools/guide/make.mjs video ../<folder of claude-video-studio>/site`; commit in both.
- `tests/guide.test.mjs` fails when the page and the source differ.
- The page of Video Studio is built with the tag named in its `pages.yml`: a new section kind or look is there only after a release here.
- `showcase/photos/` is ignored by git except night.jpg and g-*.jpg; everything else in it is made by tools/showcase.mjs.
- Do not run `site build` on showcase/ directly: tools/showcase.mjs builds it twice, and the second time with its own picture.
- `macos-latest` machines on GitHub are scarce: a job that ends "cancelled" after about 20 minutes without a log never got one.
- Openverse has a daily limit without an account; Wikimedia Commons still answers.
- `net.mjs`, `update.mjs` and the installers exist in both studios on purpose (D-001). Change them in both repositories.
- `canUseProxy` differs on purpose: this skill only uses fetch (Node.js 24.0 is enough), Video Studio needs 24.5.
- The updater reads version.json and CHANGELOG.md from main: raise the version only together with the tag.
Files touched: see git log.
