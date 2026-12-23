# Design

A look is a whole composition: first screen, letters, lines, buttons, pictures and order of colours. Changing it takes one
command and keeps every word: `site set <p> look=corner`.

## The nine looks

| Look | Feels | Good for | Without photos? |
|---|---|---|---|
| `signal` Loud and direct | floods of colour, very wide heavy letters, hard edges | gym, event, sale, food truck, launch | very good |
| `ledger` Precise and quiet | Swiss grid, thin rules, one strong colour used rarely | consultant, agency, architect, lawyer, studio | very good |
| `almanac` Printed and warm | a good printed menu: old-style letters, double rules, dotted price lines | bakery, café, farm, crafts, guest house | good |
| `atelier` Elegant and visual | large pictures, fine letters, a lot of space | salon, fashion, wedding, jewellery, portfolio | needs strong photos |
| `corner` Friendly and playful | a shop front with awning, thick outlines, happy colours | kids, school, ice cream, pet shop, club, party | good |
| `orbit` Clear and technical | exact panels, small mono notes, pictures in windows | app, software, tool, course, documentation | good |
| `calm` Calm and caring | large easy letters, soft corners, room to breathe | clinic, therapist, care, coach, association | good |
| `nocturne` Dark and cinematic | night colours, tall narrow capitals, pictures edge to edge | bar, restaurant, music, barber, film | needs one dark, strong photo |
| `blueprint` Solid and practical | a technical drawing: blue ground, white lines, facts in boxes | builder, electrician, garage, repair, engineer | very good |

## Choosing

1. **Who comes, in which mood?** Someone with a toothache wants calm; someone planning Friday night does not.
2. **What material is there?** Strong photos → `atelier`, `nocturne`, `almanac`. Weak or none → a look that lives from type
   and colour. A bad photo makes every design look cheap: smaller, or leave it out.
3. **What do the others in the street use?** The suggestions of `new` fit the trade; a look from another trade can be the
   better answer for a place that wants to stand out.
4. Show three with `site looks <p>`: the suggested one, a quieter or louder one, and one they would not expect.
   (`--looks signal,calm,ledger` chooses them.)

They describe a style ("like an old pharmacy", "like Apple")? Pick the closest look, then colour and photos. Take the
feeling, never another company's design, logo or pictures.

## Colour

- One accent colour, theirs: from the logo, the shop sign, the packaging. `site set <p> accent=#1F6F5C`. Text, buttons and
  lines get readable shades of it by themselves, on every background; you do not have to check contrast by hand.
- A light accent (yellow, lime) works as a surface and for buttons, and is darkened where it is text. Say so if they wonder.
- Dark and pale areas of the same colour family go along with a new accent (a wine-red footer turns green with it).
- `look.paper` and `look.ink` change background and text colour, `look.dark` and `look.tint` the dark and tinted sections.
  Use them only for a real brand reason.
- `tone` on a section (`plain`, `tint`, `accent`, `dark`) changes the rhythm. One or two coloured sections per page have
  an effect; five have none.

## Type

Every look brings its own fonts; they are stored in the site, so nothing is loaded from Google. Their own brand font:
`look.fonts.heading` / `look.fonts.body` with any Google font name. Two families are enough. Languages the font does not
cover get a matching one automatically.

## Pictures

- First screen: one subject, light from one side, quiet background, room for the words. People and hands at work beat
  empty rooms.
- `focus` keeps the important point visible when a picture is cut: `site set <p> focus:counter.jpg="70% 40%"`.
- Same kind of light within one gallery. Better four good ones than nine mixed.
- No stock clichés (handshakes, headsets, laptops on white), no pictures that pretend to be their place.

## What makes a website look generated (avoid)

- Cream background, thin serif and terracotta; or near-black with neon and glow; or a purple-blue gradient. Fine for one
  site in a hundred, never as a habit.
- A row of three cards with icons that say nothing. A coloured stripe on the left of every card. A small pill above every
  heading. Everything centred. Everything with rounded corners and a shadow.
- Pictures of dashboards, browser windows or logos that do not exist. Emoji as icons.
- Movement for its own sake: things flying in while one tries to read.
- The same rhythm on every section: heading, sentence, three boxes, again and again. Change it: a list, a large photo, a
  table, one sentence in large letters.

The looks avoid these by construction; own parts (`custom.css`, `custom/*.html`) have to follow too.

## Fine-tuning with custom.css

It wins over the look. Small, with the variables, one reason per rule:

```css
/* The menu in two columns on wide screens, as on the printed card */
@media (min-width: 900px) { .s-menu .rows { columns: 2; column-gap: 48px; } .s-menu .rows li { break-inside: avoid; } }
/* Only this section larger */
#story .h2 { font-size: calc(var(--h2) * 1.3); }
```
Afterwards `site review <p>`: the check measures again what can be read.

## A design of its own

They want something no look can give (an art project, a campaign page)? Build the special part as a `custom` section and
keep the rest, or write the page by hand in `custom/` with `bare: true`. Say in one line what they lose (switching looks),
and run `site review <p>` on it like on everything else.
