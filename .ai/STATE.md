# State — claude-website-studio
Updated: 2026-12-24 02:25 by claude-desktop/opus-5.6
Active: none
## Goal
Open-source `website-studio` skill (websites and UI) with a guided flow, self-update and publishing, plus a public
showcase on GitHub Pages for this skill and `claude-video-studio`.
## Status
- done: T-001 v0.1.0, released with `website-studio.zip`: https://github.com/farukEncoded/claude-website-studio
- done: showcase https://farukencoded.github.io/claude-website-studio/ (a street of samples, one bakery in nine looks, three films)
- tested: 81 unit tests; a whole site from start to ZIP on clean Windows, macOS and Linux machines; every look with every section;
  a stand-in for Claude's cloud; update, undo and fresh download against the real release
- not tested: `publish --yes` against GitHub itself (only a stand-in for GitHub, with real git), a live cloud session, the ZIP on claude.ai
## Next
1. First real `site publish --to github` with a person's own site; then tick it here
2. A live cloud session of Claude Code: install line of INSTALL.md, a site, GitHub Pages from /docs
3. Native speakers read the Spanish, Bengali and Arabic samples
4. Ideas: more section layouts for menus and events, a second photo source when Openverse is at its daily limit
## Blockers / open questions
- none
## Key paths & commands
- Skill: skills/website-studio/ (SKILL.md, references/, presets/, styles/, scripts/site.mjs + lib/) · samples: examples/ · showcase/
- Tests: node --test "tests/*.test.mjs" · real site: node tests/real/first-site.mjs skills/website-studio <empty folder>
- Showcase: node tools/showcase.mjs <out> --check · cloud stand-in: tests/real/cloud/run.sh (needs Docker; cloud.yml runs it)
- After adding or removing a skill file: node tools/pack.mjs --list · Release: version.json, plugin.json, CHANGELOG, then tag vX.Y.Z
- Test isolation: WEBSITE_STUDIO_HOME=<temp dir>
