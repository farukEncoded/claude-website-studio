# Website Studio for Claude

Make a website by chatting with Claude. Say what you need, send what you have, pick a look from pictures, and get a finished
site that works on every phone. Free, open source, made on your own computer.

**[See it: live samples and the same page in nine looks](https://farukencoded.github.io/claude-website-studio/)** · **[The guide: every step, and help when something is in the way](https://farukencoded.github.io/claude-website-studio/guide.html)**

![Sample websites made with this skill: a bakery, a bar, an ice cream van, a photographer, an electrician and a street run](docs/img/samples.jpg)

## Start with one line

Paste this into **Claude Code** (the Code tab of the Claude desktop app, a terminal, or your editor):

> Install the website-studio skill from https://github.com/farukEncoded/claude-website-studio and start it.

Claude shows you what it will install, asks once, and walks you through your first website. It follows
[INSTALL.md](INSTALL.md). Other ways to install are [below](#install).

## What you can ask for

| You want | Say something like |
|---|---|
| A site for your business | "Make a website for my bakery. The price list is in `D:\Shop\prices.jpg`, photos are in `D:\Shop\photos`." |
| A better version of your old one | "Make a new version of https://www.example.com. Keep the texts, it must work on phones." |
| A page from your Instagram | "Make a page for my nail studio. Here are screenshots of our Instagram." |
| A menu to scan at the table | "Put our menu online, with a page people can open on the phone." |
| An event or a wedding | "A page for our street run on 9 May, with times, the route and how to sign up." |
| A portfolio | "Show my photos. Big pictures, little text." |
| An honest check | "What is wrong with my website on phones?" |
| Your app to look finished | "My dashboard at http://localhost:3000 looks unfinished. Keep the framework." |
| A small change | "The baguette is 3.40 now." · "Closed until the 20th." · "Undo that." |
| Another language | "Also in Spanish and Arabic." |
| It online | "Put it online." |

No idea yet? Say **"Show me ideas for my hair salon"**. It knows 18 common jobs and gives you prompts to copy.

## How it goes

1. **A few choices**, only what you have not said yet, with a recommended answer each time.
2. **Your material:** a price list, a photo of the menu, your old website, notes, a folder of photos. It never invents
   prices, reviews or awards; what is missing, it asks.
3. **Three looks, one picture:** your own page in three designs. Pick one.
4. **It checks itself:** every page is opened on phone, tablet and computer sizes and measured: text that is cut off or too
   pale, buttons that are too small, links to nowhere, photos that are too heavy.
5. **You approve:** pictures of phone and computer, and a short list of facts: "Is all of this right?"
6. **Online if you want:** free on GitHub Pages, with your own domain, or as a ZIP for any web host.

Change anything later in a sentence. Small changes take seconds, with undo.

## What you get

A folder with a plain, fast website that belongs to you: no monthly fee, no account needed to look at it, no lock-in.

- Works on phones first; opens from a folder, on any web host, and without JavaScript.
- No cookies, no trackers, nothing loaded from other companies, so nothing to click away.
- Good for people who see badly or use a keyboard: contrast, labels and headings are measured, not guessed.
- Ready for search engines and shared links: title, description, preview picture, opening hours, site map.
- Forms open WhatsApp or email with everything filled in. No server, no stored data.
- 31 languages, with the right fonts, and right to left where needed.

Not made for: online shops with a cart, logins, booking systems. It links to the one you use.

## Where it works

| Place | |
|---|---|
| Claude Code on Windows, macOS or Linux | Everything |
| Claude Code in the cloud (claude.ai/code, phone) | Everything, with the same line as above; the site goes online through your repository. Free photos and old websites need your OK in the network settings. Tried on a stand-in with the same limits, not yet in a live session |
| Claude app or claude.ai, without Claude Code | Words, plan and structure. Building and checking a site needs Claude Code on a computer |

## Install

**Ask Claude** with the line at the top. Or choose one of these (only one, so it does not load twice):

<details><summary><b>Claude Code plugin</b></summary>

In Claude Code:

```
/plugin marketplace add farukEncoded/claude-website-studio
/plugin install website-studio@website-studio
```

Or in a terminal: `claude plugin install website-studio --marketplace farukEncoded/claude-website-studio`
</details>

<details><summary><b>One-line installer</b></summary>

Windows (PowerShell):

```powershell
irm https://raw.githubusercontent.com/farukEncoded/claude-website-studio/main/install.ps1 | iex
```

macOS, Linux:

```bash
curl -fsSL https://raw.githubusercontent.com/farukEncoded/claude-website-studio/main/install.sh | bash
```

| Windows | macOS, Linux | |
|---|---|---|
| `-PlanOnly` | `--plan` | Only show what would be installed |
| `-SkillOnly` | `--skill-only` | Only copy the skill |
| `-Target <dir>` | `--target <dir>` | Also into another agent's skills folder |
</details>

<details><summary><b>Claude app</b> (ZIP upload)</summary>

Download [website-studio.zip](https://github.com/farukEncoded/claude-website-studio/releases/latest/download/website-studio.zip).
In Claude: **Plugins** (or **Customize → Skills**) → **Add → Upload**. See [Where it works](#where-it-works).
</details>

<details><summary><b>Other agents</b></summary>

`npx skills add farukEncoded/claude-website-studio -g` ([skills CLI](https://github.com/vercel-labs/skills), needs Node.js 22.20), or copy
`skills/website-studio` into your agent's skills folder. It is a plain `SKILL.md` with scripts.
</details>

Then say what you want, or type `/website-studio`.

## Update

It tells you when a new version is out and what is new; you choose *now*, *later* or *skip*. Any time you can say:

- **"Update website studio"**
- **"Download website studio fresh"** when something seems broken
- **"Go back to the earlier version"** (for a copied skill folder)

Your defaults and websites stay. Plugin users can also use `/plugin` → Installed → Update now.

## What gets installed

| Part | For | When |
|---|---|---|
| Node.js 22 or newer | running it | if missing |
| A Chromium browser | pictures and checks | only if there is no Chrome, Edge, Brave or Chromium; then a small one of about 130 MB |
| git and [GitHub CLI](https://cli.github.com) | publishing on GitHub Pages | only if you want that |

You see the plan first. No account and no key are needed to make a site. Settings live in `~/.website-studio/`, websites in
`~/Websites` (or a folder you choose).

**What leaves your computer:** to build a site it fetches the fonts of its look from Google Fonts, once, and stores them in
the site; search words for free photos go to Openverse and Wikimedia Commons; once a day it asks GitHub for the newest
version number. The browser in the background has an empty profile; like every browser it contacts its maker when it starts.
Your website goes online only when you say yes to the plan it shows you. Photos, films and drawings go in
without what phones and programs hide in them: the place, the camera, names and notes.

## Hosting

Free on [GitHub Pages](https://pages.github.com): it makes a public repository with the finished website in your account.
GitHub's rules do not allow online shops or sites that mainly sell there; for those, take the ZIP to any other host. An own
domain costs what your domain shop asks, usually per year.

## For developers

Claude drives a script without dependencies that you can run too:

```
node ~/.claude/skills/website-studio/scripts/site.mjs help
```

`start` · `ideas` · `new` · `context` · `photos` · `looks` · `words` · `review` · `set` · `move` · `undo` · `translate` · `check` ·
`compare` · `shot` · `preview` · `pack` · `publish` · `update` · `doctor` · `setup`. Every command takes `--json`.

`site.mjs check http://localhost:3000` works on any site or app: contrast measured from real pixels, cut and overlapping text,
small targets, dead links and forms, at three sizes, with a fix for each finding.

Contributions are welcome: [CONTRIBUTING.md](CONTRIBUTING.md). Changes: [CHANGELOG.md](CHANGELOG.md).

## Something not working?

The [guide](https://farukencoded.github.io/claude-website-studio/guide.html#help) has an answer for every message we know, with a search. Or say "check website studio", or run `node <skill folder>/scripts/site.mjs doctor --fresh`: it names what is missing and the
command that fixes it. More in [setup.md](skills/website-studio/references/setup.md).

## Uninstall

Delete `~/.claude/skills/website-studio` (plugin: `claude plugin uninstall website-studio@website-studio`). To remove settings
as well, delete `~/.website-studio`. Your websites in `~/Websites` stay.

## Also from this project

**[Video Studio](https://farukencoded.github.io/claude-video-studio/)**: the same idea for videos. Ads, intros, photo films, captions and clips, made by chatting. Its page
shows the same street by night, with ten films. ([On GitHub](https://github.com/farukEncoded/claude-video-studio))

## Credits and licence

[MIT](LICENSE). Fonts come from [Google Fonts](https://fonts.google.com) under open licences. Free photos come from
[Openverse](https://openverse.org) and [Wikimedia Commons](https://commons.wikimedia.org), each with its licence; a credit
line is added to the site where the licence asks for it. Some ideas for spotting worn-out design follow the
[Unslop](https://github.com/heydamir/unslop) checklist by Damir Sokolovsky (@heydamir), CC BY 4.0, adapted in our own words
and with our own tests. The businesses in the samples are made up; their photos are credited in
[examples](examples/README.md). Music in the three sample films, shortened: “Morning”, “Motivator” and “Move Forward” by Kevin
MacLeod ([incompetech.com](https://incompetech.com)), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
