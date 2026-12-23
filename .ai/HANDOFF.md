# Handoff — 2026-12-24 02:25 from claude-desktop/opus-5.6 (none) → next: anyone
Task: T-001   Result: done (v0.1.0 released, showcase live)
Did:
- The skill: guided flow, nine looks, 23 kinds of sections, checks in the real browser, change and undo, translate, improve an old
  site, polish an existing app, publish, self-update, installers, plugin, ZIP.
- Works behind company proxies and in a stand-in for Claude's cloud: files one by one where archives are refused, blocked addresses
  named with the way to allow them, new sites in the repository, publishing through /docs.
- Showcase with samples in several looks and languages, built by GitHub Actions from sources.
Next:
- Nothing is open. For ideas and what nobody tried yet see STATE.
Watch out:
- `macos-latest` machines on GitHub are scarce: a job that ends "cancelled" after about 20 minutes without a log never got one.
- Openverse has a daily limit without an account; Wikimedia Commons still answers.
- Do not run `site build` on showcase/ directly: tools/showcase.mjs builds it twice, and the second time with its own picture.
- `net.mjs`, `update.mjs` and the installers exist in both studios on purpose (D-001). Change them in both repositories.
- `canUseProxy` differs on purpose: this skill only uses fetch (Node.js 24.0 is enough), Video Studio needs 24.5.
- The updater reads version.json and CHANGELOG.md from main: raise the version only together with the tag.
Files touched: everything; see git log.
