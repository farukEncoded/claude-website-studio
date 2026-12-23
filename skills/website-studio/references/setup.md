# Setup, updates, other places and trouble

## What is needed

| Part | Why | Usually there? |
|---|---|---|
| Node.js 22+ | runs the skill | often not: `scripts/bootstrap.ps1` or `scripts/bootstrap.sh` puts a private copy into the skill's own folder (no password, checksum verified); winget or Homebrew only if that fails |
| A Chromium browser | pictures, checks, smaller photos | yes: Chrome, Edge, Brave, Chromium. Else `site setup --yes` gets Google's small one (about 130 MB) into the skill's own folder |
| git and `gh` | only for GitHub Pages | `site doctor` says how |

No other programs, no packages, no account, no key. The browser runs in the background with an empty profile of its own;
the person's tabs, passwords and history are never touched.

Settings live in `~/.website-studio/` (`WEBSITE_STUDIO_HOME` moves it): defaults, saved fonts, the small browser if one was
needed. Websites live in `outputDir` (`~/Websites`). A browser in an unusual place:
`site config set-tool browser <path>`. `site doctor --fresh` lists every part with its state and the exact fix.

## Installing and updating the skill

| Installed as | Update | Notes |
|---|---|---|
| Copied folder (`~/.claude/skills/website-studio`) | `site update --yes` | Keeps the old version: `site update --undo --yes` |
| Claude Code plugin | `site update --yes` runs `claude plugin update` | Then `/reload-plugins` or a new session |
| skills CLI (`npx skills`) | `site update --yes` runs it | |
| Git clone | `site update --yes` runs `git pull` | Stops if there are own changes |
| Claude app (uploaded ZIP) | by hand: download `website-studio.zip` from the latest release and upload it again | |

`site update` alone only shows what is new. The check runs at most once a day, asks GitHub for the version number and sends
nothing about the person. Off: `site config set updates off`.

## Where it works

| Place | Works | Notes |
|---|---|---|
| Claude Code on a computer (desktop app, terminal, IDE) | everything | Windows, macOS, Linux |
| Claude Code in the cloud | not tested yet | Put the folder in the repository's `.claude/skills/`. Node.js and Chrome are there. Fonts come from fonts.googleapis.com and fonts.gstatic.com, which are usually allowed; the free photo search may be blocked. Publish through the repository: build, commit `docs/`, and let the person switch on GitHub Pages |
| Claude app / claude.ai chat | words, plan and structure; building not tested | Say so before starting. With code execution switched on, `site build` and `site pack --single` may work; pictures need a browser that may be missing |

Without a browser: `site build` still works; `review` says what could not be checked. Tell the person that nobody has looked
at it yet, and let them open `docs/index.html` before anything is published.

## Trouble

| What they see | Do |
|---|---|
| "Node.js is too old" | `scripts/bootstrap.ps1` / `bootstrap.sh` |
| "node" is unknown right after installing it | programs that were open keep the old search path: write the full path the script printed instead of `node`; after a restart of the app plain `node` works |
| No browser found, although there is one | `site config set-tool browser "<path to chrome or msedge>"` |
| The browser does not start (Linux, containers) | `sudo npx -y playwright install-deps chromium`, then `site doctor --fresh` |
| Fonts could not be fetched | no internet: the site is built with fonts of the system; build again later |
| Photo search says the limit is reached | the free catalogue allows a few searches a day without an account; Wikimedia Commons still answers. Their own photos are better anyway |
| "site.json is not valid JSON" | the message names the line; `site undo <p>` brings back the last working version |
| A HEIC photo is refused | this computer cannot read iPhone photos: send the photo to yourself by email or WhatsApp and use that copy, or save it as JPEG |
| Company proxy, cloud session | `HTTPS_PROXY` is used by itself with Node.js 22.21 or newer (24 too); older ones cannot |
| OneDrive or Dropbox: "file is in use" | wait a moment and run it again; or keep websites in a folder that is not synced |
| Something in the skill itself is broken | `site update --fresh --yes`, then `site start --fresh` |
