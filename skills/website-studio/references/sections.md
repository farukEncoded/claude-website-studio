# Sections

A page is a list of sections. Every section understands: `kind`, `title`, `text`, `label` (small line above the title; use
it rarely), `button`, `button2`, `note` (small print), `tone` (`plain`, `tint`, `accent`, `dark`; the look chooses a good
order by itself), `id` (its address, `#prices`) and `nav` (its name in the menu).

A button is `{ "text": "Reserve a table", "to": "whatsapp" }`.

**An order that works:** first screen → what they offer → proof or story → practical facts → the next step. Five to eight
sections. If two sections say the same, one goes.

| Kind | For | Fields besides the common ones |
|---|---|---|
| `hero` | the first screen: what, where, why here, one button | `photo` · `layout`: `split`, `cover` (words on the photo), `banner`, `type` (no photo); leave it out and the look decides |
| `features` | three to six concrete points | `items: [{ title, text, photo, to, more }]` · `layout: "rows"` |
| `cards` | rooms, projects, courses, products with their own picture | `items: [{ title, text, photo, price, meta, to }]` |
| `menu` | things with prices: food, services, treatments | `groups: [{ title, text, photo, items: [{ name, text, price, tags }] }]` |
| `plans` | two to four packages side by side | `items: [{ title, price, per, text, points: [], featured, tag, button }]` |
| `table` | comparing, sizes, tariffs | `columns: []`, `rows: [[]]` |
| `story` | who runs it, how it began, one real detail | `photo`, `caption`, `side: "left"` |
| `gallery` | 3 to 12 photos; tap to enlarge | `photos: ["a.jpg", { "photo": "b.jpg", "text": "…" }]` |
| `people` | team, speakers | `items: [{ name, role, text, photo }]`. Only real people who agreed |
| `quote` | a real review, word for word | `text`, `by`, `role`, `source` (link), `photo`, or `items` for several |
| `stats` | two to four numbers that mean something | `items: [{ value, text, source, sourceName }]`. Only numbers someone can prove |
| `steps` | how it goes: ask, confirm, arrive | `items: [{ title, text }]` |
| `schedule` | programme, timetable | `days: [{ title, items: [{ time, title, who, place, text }] }]` |
| `faq` | real questions people ask on the phone | `items: [{ q, a }]` |
| `visit` | address, directions and hours, from `contact` | `photo` |
| `contact` | all ways to reach them, with or without a form. With `visit` on the same page only the form, nothing twice | `form` (below), `hours: false` |
| `cta` | the next step once more, before the end of the page | buttons |
| `links` | a list of links: link page, downloads, sources | `items: [{ title, text, to }]` |
| `logos` | partners and clients who agreed | `items: [{ name, logo, to }]` |
| `video` | a film: own file or a link | `file: "files/film.mp4"`, `poster`, `captions`, `shape: "tall"`; or `url` + `poster` (opens YouTube, no tracking on the page); `items` for several |
| `code` | something to copy | `items: [{ title, text, code }]` |
| `text` | longer reading: rules, legal, guide | `text` with `##` headings, lists, quotes |
| `custom` | anything else | `file: "custom/map.html"` or `html`; `bare: true` without the frame |

## Forms

No server is needed: the form opens WhatsApp or their email program with everything filled in, and says so under the
button. Nothing is stored on the website.

```json
{ "kind": "contact", "id": "reserve", "nav": "Reserve", "title": "Reserve a table",
  "form": { "fields": ["name", "date", "time", "people", "message"], "button": "Reserve by WhatsApp" } }
```

- Known fields: `name`, `phone`, `email`, `date`, `time`, `people`, `message`. Own ones:
  `{ "name": "room", "label": "Room", "options": ["Quay room", "Garden room"] }`, `{ "name": "from", "type": "date", "label": "From" }`,
  with `"required": true` where needed.
- `via`: `whatsapp` (default when there is a number), `email`, or `url` with `"url": "https://…"` for a form service they
  already use; then `note` must say who receives the data.
- Ask for as little as possible. Three to five fields.

## Own parts

`custom.css` in the project is added after everything else, so it wins. Colours only through the variables `--bg --fg --mu
--ac --ln --bt --bt-fg`: then they fit every section background. `custom/<name>.html` is put into the page as it is: keep
it accessible (labels, keyboard, contrast), no outside scripts. In it, `<img src="photos/shop.jpg" alt="…" sizes="50vw">` gets its
size and the smaller versions for phones by itself, `files/menu.pdf` is copied along, and `custom/<name>.es.html` is the
Spanish version.
