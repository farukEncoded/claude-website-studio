# Languages

## How it works

`lang` in `site.json` is the main language, `languages` the others. Every language gets its own pages (`/`, `/es/`, `/ar/`),
a switch in the menu, its own titles for search engines, and the right writing direction.

```
site translate <p> es --json     # makes or updates i18n/es.json, lists what is missing
site translate <p> --status      # how far each language is
```
The file holds pairs: the original text and its translation. Fill in every empty one, then `site review <p>`. When a text
changes later, `translate` marks only that one as missing and keeps the rest.

## Translating well

- Translate what is meant, the way a local shop would say it. A title may be a different sentence if it hits the same point.
- Keep the marks (`**bold**`, `[words](target)`: translate the words, not the target), names, prices, phone numbers,
  addresses.
- Decide once how visitors are addressed (tú or usted, du or Sie, tu or vous) and stay with it. Local business: ask the
  person how they talk to customers.
- Check the length on the page: German and Russian run a third longer than English, Chinese and Japanese shorter.
- Buttons stay short, two to four words.
- Say it plainly: "I translated this. Please let someone read it who grew up with the language." For health, legal and
  safety texts that reading is required before publishing.

## Ready-made (31)

Menu words, form words, days, time and number formats, and fonts are there for: English, English (UK), Spanish, French,
German, Italian, Portuguese, Dutch, Polish, Romanian, Swedish, Turkish, Russian, Ukrainian, Arabic, Persian, Urdu, Hebrew,
Hindi, Marathi, Bengali, Tamil, Telugu, Indonesian, Malay, Filipino, Vietnamese, Thai, Japanese, Chinese, Korean.

**Any other language** works too: `translate` then asks for a few small words ("menu", "close", "call" …) under `"$words"`
in the same file.

## Right to left

Arabic, Persian, Urdu and Hebrew are mirrored completely: menu, columns, arrows, price lines. Phone numbers and prices stay
left to right. In your own parts (`custom.css`) use `margin-inline-start` and `text-align: start`, never `left` and `right`.

## Fonts

A look's font that does not know a script is replaced for that language by one that fits its character. The fonts are stored
in the site and only the needed letters are loaded. Chinese, Japanese and Korean fonts are many megabytes; for those
scripts the good fonts that every phone and computer brings along are used.

## Main language or extra language?

The main language is the one most visitors read. Two equal ones (Brussels, Montréal, Dubai): take the one of the walk-in
customers as main and put the switch where everyone sees it, which the menu does by itself. One page with both languages
mixed is the worst of all solutions.
