# Decisions — claude-website-studio
Active: D-001 separate repo, no shared code · D-002 plain HTML from site.json · D-004 the computer's own browser, no packages ·
D-005 looks are compositions · D-006 truth and privacy rules · D-007 publish only the finished site · D-008 samples and showcase
are built by GitHub Actions · D-009 stand-in fonts and measured photo shade · D-010 the showcase is a street made with the skill ·
D-011 private Node.js first · D-012 no hidden data goes online · D-013 cloud sessions, tested with a stand-in · D-014 two pages, one pair,
one source for the guide · D-015 a few foreign letters come from a second font

## D-001 A repo of its own, no shared runtime with video-studio — active
2026-12-23 · claude-desktop/opus-5.6 · task: T-001
Decision: helpers are copied, not shared. Why: each skill must install and update alone. Rejected: one repo with two skills
(people take one link for one job), an npm package (needs npm at install time).

## D-002 Content in site.json, finished site is plain HTML and CSS — active
2026-12-23 · claude-desktop/opus-5.6 · task: T-001
Decision: `site build` turns `site.json` + photos into flat `.html` files with relative links. Why: opens by double click,
works below /name/ and on every host, small edits touch one line of data, looks can be switched. Rejected: Next/Astro (Node
project to maintain for people who never saw a terminal), one-off hand-written HTML (no switching, costly changes).

## D-003 The project folder is the repository; only docs/ is the website — superseded by D-007
2026-12-23 · claude-desktop/opus-5.6 · task: T-001 · depends on: D-002
Decision: publish pushes site.json, cleaned photos and docs/; notes and context stay in `.studio/` (ignored by git). Why: GitHub
Pages serves /docs without a workflow, and Claude in the cloud or on a phone can change the site from the repo. Photos lose
location data on import because the repo is public.

## D-004 Use the Chrome or Edge that is there, over DevTools — active
2026-12-23 · claude-desktop/opus-5.6 · task: T-001
Decision: own small DevTools client on Node's WebSocket. Why: no Playwright download, real rendering for checks, pictures and
photo resizing. Without a browser the site is still built; `setup` can fetch a small one after a yes.

## D-005 A look is a composition, not a colour set — active
2026-12-23 · claude-desktop/opus-5.6 · task: T-001 · depends on: D-002
Decision: same HTML for all looks, each look has its own CSS for layout, type, rules, buttons and pictures. Why: switching must
be instant and really different. Tone variables guarantee contrast for any brand colour.

## D-006 Truth and privacy are checked, not only asked for — active
2026-12-23 · claude-desktop/opus-5.6 · task: T-001
Decision: `site words` flags placeholders, unsourced numbers and claims; forms say what they do; no trackers, cookies or outside
requests; made-up samples are labelled.

## D-007 Publish only the finished website, unless the person wants the project online too — active
2026-12-23 · claude-desktop/opus-5.6 · task: T-001 · supersedes: D-003
Decision: `publish --to github` uploads what is in docs/ to the root of its own repository, through a clone in
`.studio/publish/`; `--source` also uploads the editable project (then Pages serves /docs). FACTS.md, `.studio/` and .env
files never leave the computer. A plan comes first, nothing happens without `--yes`, no force push, repositories made by
others are refused. Why: texts in progress, original photos and notes are private by default. Rejected: always the whole project.

## D-008 Samples and showcase are built by GitHub Actions, not committed — active
2026-12-23 · claude-desktop/opus-5.6 · task: T-001 · depends on: D-002
Decision: sources live in `examples/<id>/` and `showcase/`; `tools/showcase.mjs` builds them into `_site/` (ignored) and
`pages.yml` publishes that. Why: small repo, samples always show the current looks. Rejected: committed builds.

## D-009 Nothing jumps, everything on a photo stays readable — active
2026-12-23 · claude-desktop/opus-5.6 · task: T-001 · depends on: D-005
Decision: every look has a stand-in font with the width of the real one (`tools/stand-ins.mjs` measures it), and the shade behind
words on a photo follows the photo's measured brightness; the dark look puts bright photos beside the words. Why: both were
real findings of `tests/real/all-looks.mjs`.

## D-010 The showcase is a street, made with the skill itself — active
2026-12-24 · claude-desktop/opus-5.6 · task: T-001 · depends on: D-008
Decision: `showcase/` is a normal project whose own parts are `custom/*.html`: a drawn street where every building opens a sample,
one bakery in nine looks, three films from video-studio (4:5, music CC BY 4.0, credited). It is built twice: its picture for
shared links (`share` in site.json) is a photo of its own street. Why: shows results instead of claims, and tests the
"own parts" of the engine. Rejected: a feature page with icon cards; screenshots committed to the repo.

## D-011 A private Node.js first — active
2026-12-24 · claude-desktop/opus-5.6 · task: T-001 · depends on: D-004
Decision: `bootstrap` puts a checksum-verified Node.js into `~/.website-studio/node` and prints its full path; winget and Homebrew are only
the way out. A too old `node` hands over to a newer one by itself (`restart`). Why: no password, no change to the person's own Node.js.

## D-012 Hidden data leaves every file that goes online — active
2026-12-24 · claude-desktop/opus-5.6 · task: T-001 · depends on: D-006, D-007
Decision: `hidden.mjs` takes place, camera, names and notes out of photos, drawings and films before they reach docs/, the ZIP or GitHub.
Publishing is tested against a stand-in for GitHub with real git (`tests/publish.test.mjs`), never yet by `publish --yes` against GitHub.

## D-013 Cloud sessions are a place of their own — active
2026-12-24 · claude-desktop/opus-5.6 · task: T-001 · depends on: D-007
Decision: files one by one where GitHub's archives are refused (`files.txt`); new sites go into the repository; `net.mjs` names blocked
addresses and how to allow them; publishing there means `--to folder --out docs`, commit, GitHub Pages from /docs. `tests/real/cloud/` is a
stand-in (Ubuntu behind a filtering proxy), run by `cloud.yml`. Why: a cloud session may write only to its own repository, and its
computer is taken away. Not proven in a live session yet.

## D-014 Two pages, one pair, one source for the guide — active
2026-12-24 · claude-desktop/opus-5.6 · task: T-002 · depends on: D-008, D-010
Decision: this page is the street by day, the one of Video Studio (`site/` there) the same street by night; tabs, the sun that becomes the moon,
a section with a picture, the guide and the footer lead from one to the other. `tools/guide/` holds the words and styles of the guide for both
and writes them into both sites. Why: people who come for a film often need a page, and the other way round; two guides kept by hand would
drift apart. Rejected: one page for both skills (one link for one job), a third repo for the guide.

## D-015 A few foreign letters come from a second font — active
2026-12-24 · claude-desktop/opus-5.6 · task: T-002 · depends on: D-009
Decision: when less than 1 % of the Latin letters shown are missing in the font of the look, only those come from another font, placed behind it;
otherwise one font that has them all takes over, as before. Why: a single "Nguyễn" changed the letters of a whole English page.
