# Change flow

Find the project first: `start` lists recent ones with their folder; else ask for the folder or the address. A site made
here is a folder with `site.json`.

## One command for most wishes

`site set <p> <place>=<words> [more…] --show --json`: changes it, builds it, keeps an undo copy, and pictures the part that
changed. Several changes in one call are one undo step.

| They say | Command |
|---|---|
| "The headline should say …" | `site set <p> hero.title="Fresh at seven" --show` |
| "Baguette is 3.40 now" | `site set <p> menu.baguette.price="$3.40" --show` |
| "New phone number" | `site set <p> phone="+44 …"` (and `whatsapp=`, if it is the same) |
| "We open at eight on Saturdays" | `site set <p> hours="mon-fri 7:00-18:00, sat 8:00-13:00, sun closed" --show` |
| "Closed until the 20th" | `site set <p> notice='{"text":"Closed until 20 January","until":"2027-01-20"}'` |
| "Add a dish" | `site set <p> menu.starters+="Lentil soup \| with lemon and mint \| $6"` (same order as the entries that are there) |
| "Take the plum cake off" | `site set <p> "menu.plum cake="` |
| "Other photo at the top" | `site photos add <p> <file>`, then `site set <p> hero.photo=new.jpg --show` |
| "The head is cut off" | `site set <p> focus:team.jpg="50% 15%" --show` |
| "Warmer", "more modern", "darker" | `site looks <p>` and let them choose; never guess three times |
| "Our colour is …" | `site set <p> accent=#1F6F5C --show` |
| "Photos higher up" | `site move <p> gallery up` (or `before menu`, `first`) |
| "Without the reviews" | `site set <p> quote=` |
| "Undo that" | `site undo <p>` · several steps: `site undo <p> --list`, then `--to <n>` · back again: `--redo` |

**Places:** `section.field`, entries by name or number (`menu.croissant.price`, `faq.2.a`), another page with
`--page about` or `about/story.text`, page data `about.title`, site data by its name (`phone`, `email`, `accent`, `look`,
`footer.text`). `site set <p>` alone lists all places with their present words. A wrong place changes nothing and is
answered with what is there.

## Bigger wishes

New sections, a new page, other order, other texts: edit `site.json`, then `site review <p>`. Undo works for that too, one
step per build.

- **New page:** add it to `pages` with `slug`, `title`, `description`, `sections`; it appears in the menu by itself.
- **A page grows too long** (more than about eight phone screens): first cut, then split.
- **Other languages:** after new words run `site translate <p>`; it lists what is missing.
- **"It looks off" without a reason:** `site shot <p>`, look yourself, name what you see, propose one change.

## After a change

- Show the picture of the part, not the whole site. Say what changed in one line.
- Facts changed (price, hours, phone)? Note it in `FACTS.md` with the date.
- Already online? "Shall I put it online too?" → after a clear yes `site publish <p> --yes` (it knows where; only changed
  files are uploaded). Never publish as a side effect of a change.

## Whose files are they

Someone edited `site.json`, `custom.css` or photos by hand? Keep it. Work with what is there now, and never restore an
older version of a file without asking.
