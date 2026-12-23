# Publishing

Nothing goes online by itself. Every way starts with a plan the person sees, and a clear yes.

Before: `site review <p>` with `toFix` 0 · the facts confirmed · legal pages, if their country asks for them (`writing.md`) ·
for health, legal and safety texts a second reader.

## Which way

| They have | Way |
|---|---|
| nothing yet | GitHub Pages: free, `https://<account>.github.io/<name>/`, own domain possible |
| a web host (any that takes files) | `site pack <p>` → ZIP; upload what is inside into the folder of the website (often `public_html`, `www` or `htdocs`) |
| no wish for GitHub | the same ZIP: Netlify Drop (https://app.netlify.com/drop) or Cloudflare Pages take it by dragging, free accounts |
| an online shop, or a site whose main purpose is selling | not GitHub Pages (its rules exclude that); use the ZIP with another host |
| only one page to send around | `site pack <p> --single` → one HTML file with everything inside |

Ask before opening an account anywhere: they do that themselves, and passwords never go into chat.

## GitHub Pages

```
site publish <p> --to github --json                  # plan only: what, where, how much
site publish <p> --to github --yes --json            # after their yes
site publish <p> --yes                               # later updates: it remembers where
site publish <p> --off [--yes]                       # offline again; the project stays
```

- Needs `git` and GitHub's program `gh` with a login. `site doctor --json` says what is missing. The person runs
  `gh auth login` in a terminal and confirms in the browser; a free account is enough (https://github.com/signup).
- `--repo <name>` chooses the name, and with it the address. A repository called `<account>.github.io` gives
  `https://<account>.github.io/` without a name behind it.
- It makes a **public** repository with the finished website only. `FACTS.md`, drafts, original photos and working files
  stay on this computer. Place and camera data are taken out of every photo. Something that looks like a password or key
  stops it.
- `--source` also uploads the project, so Claude can change the site from another computer or a cloud session. Everything
  in it is then public too: say so before.
- It never touches a repository it did not make, and never overwrites by force.
- The answer comes when the address really shows the new version (`online: true`), usually after a minute. Then open it,
  look once, and give them the link.

## An own domain

`site publish <p> --to github --domain www.example.com --yes`. The answer lists the DNS lines to set at the company where
the domain was bought:

| Domain | Record | Value |
|---|---|---|
| `www.example.com` | CNAME `www` | `<account>.github.io` |
| `example.com` | four A records `@` | 185.199.108.153 · 185.199.109.153 · 185.199.110.153 · 185.199.111.153 |

- Back to the free address: `site publish <p> --domain none --yes`.
- Changing or adding only these lines keeps their email working; MX records stay as they are.
- It takes minutes to a day until everyone sees it. The lock (https) follows by itself, up to a day later; then switch on
  "Enforce HTTPS" under Settings → Pages of the repository.
- An old website lives under that domain? First publish at the free address, compare (`improve-flow.md`), then move.
- Tell them to protect the domain: GitHub → Settings → Pages → "Add a domain" checks that it is theirs.

## After publishing

- Give the address, and say how changes work: "Tell me what is new; I show it to you and put it online after your yes."
- Google finds a new site in days to weeks. Faster: enter the address in their Google Business Profile, Instagram, email
  signature; for more, Google Search Console (they do that with their own account; the sitemap is at `/sitemap.xml`).
- Not included: visitor statistics. The site sets no cookies and loads nothing from others, so it needs no cookie banner.
  They want numbers → name the trade-off, and let them choose a service themselves.

## Trouble

| What they see | Do |
|---|---|
| "Nobody is logged in to GitHub" | they run `gh auth login`; or take the ZIP |
| "already a repository with other content" | another name with `--repo` |
| Address shows the old version | wait two minutes, reload; the browser keeps files up to ten minutes |
| 404 after publishing | Pages may take up to ten minutes the first time; then `site publish <p> --yes` again |
| Domain shows someone else's page or a warning | DNS lines not set yet, or the old A record is still there |
| Photos or fonts missing on their own host | they uploaded only the `.html` files: the folder `assets` belongs to it |
