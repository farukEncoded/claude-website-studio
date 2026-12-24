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
| Claude Code in the cloud (claude.ai/code, phone) | everything; it goes online through the repository | See **In the cloud** below |
| Claude app / claude.ai chat | words, plan and structure; building not tested | Say so before starting. With code execution switched on, `site build` and `site pack --single` may work; pictures need a browser that may be missing |

Without a browser: `site build` still works; `review` says what could not be checked. Tell the person that nobody has looked
at it yet, and let them open `docs/index.html` before anything is published.

## In the cloud

`start` returns `cloud` when the session runs on one of Claude's computers instead of theirs. What is different there:

- **How the skill gets there:** in the repository, in `.claude/skills/` (`INSTALL.md` has the one line for it); or once for
  all cloud sessions, when the person uploads `website-studio.zip` to their skills on claude.ai. The skills folder of their
  own computer does not come along.
- **The computer is taken away afterwards.** New websites go into `websites/` of the repository. Send the pictures with your
  app's tool, and offer to commit and push the project folder. Working files and `FACTS.md` stay out by themselves.
- **Nothing to install:** Node.js and Chrome are there; the fonts of every look can be fetched.
- **Blocked addresses:** usually only sites for developers can be reached. The error names the address. Say in one line what
  it is for and offer to propose the change for this session's environment; they only accept a card. By hand: menu ⋯ next to
  the title of the session → **Edit environment** → **Network access** → **Limited** → **Allowed domains**, one per line.
  It works about a minute later.

| For | Allow |
|---|---|
| free photos | `api.openverse.org` `*.wikimedia.org` `images.rawpixel.com` `cdn.stocksnap.io` |
| their old website, or a site to check | its own address |

- **Without them:** photos from the repository, and texts or screenshots from the person.
- **Putting it online:** a cloud session may write only to the repository it was started with. Run
  `site publish <p> --to folder --out docs` in its main folder, commit and push. When that is on the branch `main`, the
  person opens **Settings → Pages** on GitHub and chooses "Deploy from a branch", `main`, `/docs`. With a free account the
  repository has to be public for that.

Tried on a stand-in with the same system and the same blocked addresses, not yet in a live session. If something else is in
the way there, say so plainly and use what works.

## Trouble

The same help for people, with every message and a search: https://farukencoded.github.io/claude-website-studio/guide.html#help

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
| Company proxy | `HTTPS_PROXY` is used by itself with Node.js 22.21 or newer (24 too). An older one cannot: `scripts/bootstrap.ps1` / `bootstrap.sh` gets a private copy, and every command then finds it |
| "The network settings here do not allow …" | In the cloud: **In the cloud** above. In a company: whoever looks after the network |
| OneDrive or Dropbox: "file is in use" | wait a moment and run it again; or keep websites in a folder that is not synced |
| Something in the skill itself is broken | `site update --fresh --yes`, then `site start --fresh` |
