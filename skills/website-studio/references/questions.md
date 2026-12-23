# Questions

One AskUserQuestion call per round: at most 4 questions, 2–4 options each (the tool adds "Other" for free text).
Drop every question that the request, the defaults or the material already answers. Best option first, marked
"(Recommended)": normally the person's default. Headers up to 12 characters, labels 1–5 words. Write questions and
options in the person's language.

No AskUserQuestion? One short numbered list for the whole round:

```
Quick choices (answer like "1a 2b 3a", or in your own words):
1. For: a) Shop or local service (recommended) b) Restaurant or café c) Myself and my work d) One product or event
2. Visitors should: a) call or write (recommended) b) come by c) book d) sign up or buy
3. Language: a) English (recommended) b) other: ___
```

## Q0: where to start (only when the request does not say)

```json
{"questions":[{"question":"What would you like to do?","header":"Start","multiSelect":false,"options":[
 {"label":"Make a website (Recommended)","description":"From a few sentences, a price list, photos or your Instagram page"},
 {"label":"Improve my website","description":"Give me the address: I check it, or build a better version"},
 {"label":"Polish my app","description":"Spacing, type, colours and states of a project on this computer"},
 {"label":"Show me ideas","description":"What people make, with prompts you can copy"}]}]}
```
`recent` has a website → put "Change <name>" (words, prices, photos, look) in the place of "Polish my app".

**Ideas:** ask "What is it for?" in chat (one line: business, person or occasion), run `site ideas "<answer>"`, and offer
the top three as options: label = the title, description = what they need to send. Their pick fills kind and goal; go
straight to Material.

## Round A: what

```json
{"questions":[
 {"question":"What is the website for?","header":"Kind","multiSelect":false,"options":[
  {"label":"Shop or local service (Recommended)","description":"What you offer, prices, hours, the way to you"},
  {"label":"Restaurant, café or bar","description":"Menu, hours, reservations"},
  {"label":"Myself and my work","description":"Portfolio, freelancer, coach, practice"},
  {"label":"One product or event","description":"Landing page, app, course, run, wedding"}]},
 {"question":"What should visitors do?","header":"Goal","multiSelect":false,"options":[
  {"label":"Call or write to me (Recommended)","description":"Phone, WhatsApp or email button on every page"},
  {"label":"Come by","description":"Address, directions and opening hours first"},
  {"label":"Book or reserve","description":"A form that opens WhatsApp or email, or a link to your booking system"},
  {"label":"Sign up or buy","description":"A button to your sign-up page, tickets or shop"}]},
 {"question":"Which language?","header":"Language","multiSelect":true,"options":[
  {"label":"English (Recommended)","description":"Several? Pick all; visitors can switch"},
  {"label":"Spanish","description":"Español"},
  {"label":"Arabic","description":"العربية, right to left"}]}]}
```
Languages: their default first, then the one they write in, then likely ones for their visitors. The kinds and what each
one needs are in `presets/site-types.json`: local, restaurant, stay, health, trades, professional, portfolio, product,
event, party, nonprofit, links, docs, catalogue, soon. Offer the four that come closest to what they said.

## Material (plain chat, not a menu)

> Send me whatever you have, in any form: a price list or menu (a photo is fine), address and opening hours, photos, your
> logo, an old website or social page. I'll read it and only ask about what is missing.

Afterwards ask the open points in one message, as a short list. "How can people reach you?" is never optional.

## No photos of their own

```json
{"questions":[{"question":"There are no photos yet. How shall we do it?","header":"Photos","multiSelect":false,"options":[
 {"label":"I'll take some (Recommended)","description":"3 to 6 with the phone, by daylight: outside, inside, what you make. I tell you which"},
 {"label":"Free photos for now","description":"Allowed for business use; you can swap them any time"},
 {"label":"Without photos","description":"A look that works with type and colour alone"}]}]}
```

**Which free photos** (after `site photos search`): show the numbered sheet, ask in chat "Which numbers?".

## Which look (after `site looks <p>`)

Show the picture first. Use the names and descriptions it returns.

```json
{"questions":[{"question":"Which look fits you?","header":"Look","multiSelect":false,"options":[
 {"label":"1. <name> (Recommended)","description":"<feel>"},
 {"label":"2. <name>","description":"<feel>"},
 {"label":"3. <name>","description":"<feel>"},
 {"label":"Show me others","description":"Six more looks"}]}]}
```

## Are the facts right? (before showing it to anyone else)

In chat, from `confirm`: "Please check these: Phone … · Hours … · Prices …. Is all of this right?" Then:

```json
{"questions":[{"question":"How is it?","header":"Review","multiSelect":false,"options":[
 {"label":"Good, put it online (Recommended)","description":"I show you what will be public before anything happens"},
 {"label":"Change something","description":"Words, prices, photos, order, colours: quick"},
 {"label":"Show other looks","description":"The same page in three looks"},
 {"label":"Keep it here for now","description":"It opens with a double click"}]}]}
```

## Publish: where

```json
{"questions":[{"question":"Where should the website go?","header":"Publish","multiSelect":false,"options":[
 {"label":"GitHub Pages (Recommended)","description":"Free, online in a minute: https://<account>.github.io/<name>/"},
 {"label":"A host I have","description":"I pack a ZIP you can upload, also for Netlify Drop or Cloudflare Pages"},
 {"label":"Later","description":"The website stays on this computer"}]}]}
```
No GitHub login (`start` → `github: false`) → the ZIP first, and say that a free GitHub account takes about five minutes.
Shop or a site whose main purpose is selling online → the ZIP first (GitHub Pages does not allow that).

## Publish: the yes

Show `plan` and `url` from `site publish <p> --to github --json` in chat first.

```json
{"questions":[{"question":"Publish it at <url>?","header":"Go online","multiSelect":false,"options":[
 {"label":"Yes, publish","description":"Everyone can see it, and search engines may find it"},
 {"label":"Not yet","description":"Nothing goes online"}]}]}
```

## What next (after delivering)

```json
{"questions":[{"question":"What next?","header":"Next","multiSelect":false,"options":[
 {"label":"It's done (Recommended)","description":"You can change it any time: just tell me"},
 {"label":"Change something","description":"A word, price, photo or the look"},
 {"label":"Another language","description":"The same website, translated"},
 {"label":"My own domain","description":"www.your-name.com instead of the free address"}]}]}
```
After the first finished website, ask once in chat whether to keep its language, colour and look as defaults.

## Improve: what matters

```json
{"questions":[
 {"question":"What bothers you most about the old website?","header":"Problem","multiSelect":true,"options":[
  {"label":"It looks old","description":"New design, same facts"},
  {"label":"Bad on phones","description":"Small text, sideways scrolling, hidden phone number"},
  {"label":"Nobody contacts us","description":"One clear next step on every page"},
  {"label":"I cannot change it","description":"From now on you tell me what to change"}]},
 {"question":"What must stay?","header":"Keep","multiSelect":true,"options":[
  {"label":"Logo and colours (Recommended)","description":"People recognise you"},
  {"label":"The texts","description":"Only shortened and tidied"},
  {"label":"The page addresses","description":"Old links keep working"},
  {"label":"Nothing","description":"A fresh start; facts are still carried over"}]}]}
```

## Polish an app: where first

```json
{"questions":[
 {"question":"What should get better first?","header":"Focus","multiSelect":true,"options":[
  {"label":"Everything, in order (Recommended)","description":"Spacing, type, colour, states, phone; pictures before and after"},
  {"label":"One screen","description":"Tell me which"},
  {"label":"Phone version","description":"What is cut off, too small or hard to tap"},
  {"label":"Empty, loading, error","description":"The states people meet when something goes wrong"}]},
 {"question":"How far may I go?","header":"Freedom","multiSelect":false,"options":[
  {"label":"Polish only (Recommended)","description":"Same design, done properly"},
  {"label":"New look, same parts","description":"New type, colours and spacing"},
  {"label":"Rethink the layout","description":"Screens may be rearranged"}]}]}
```

## Update

```json
{"questions":[{"question":"Version <latest> is out (you have <installed>). Update now?","header":"Update","multiSelect":false,"options":[
 {"label":"Update now (Recommended)","description":"<the change that matters most to them>. Your settings and websites stay"},
 {"label":"Later","description":"I ask again in a week"},
 {"label":"Skip this version","description":"I stay quiet until the next one"}]}]}
```

## Setup (only when no browser was found)

```json
{"questions":[{"question":"Get a small browser for pictures and checks?","header":"Setup","multiSelect":false,"options":[
 {"label":"Yes, get it (Recommended)","description":"Google's small Chrome, about 130 MB, free, only in the skill's folder"},
 {"label":"I'll install Chrome","description":"From google.com/chrome; then we go on"},
 {"label":"Without","description":"The website gets built, but nobody has looked at it before you do"}]}]}
```
