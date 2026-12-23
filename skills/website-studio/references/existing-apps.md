# Polishing an existing app or a site with its own code

The person has a project (React, Vue, Svelte, Next, plain HTML…) that works and does not look finished. Improve what people
see. Do not rebuild it, do not swap its tools, and do not mix this with other changes.

## 1. Read before you touch

- Its own rules first: `AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md`, design notes.
- How it starts, how it is tested, which framework, how it is styled (Tailwind, CSS modules, styled components, plain CSS),
  which component library and theme file it uses, whether it has a dark mode and languages.
- Three typical screens and the shared parts (button, input, card, table, dialog).
- `git status`: unfinished work of others stays untouched. Work on a branch if that is their habit.

**The design system that is there wins.** A theme file, tokens or a component library → repair and use it; never add a second
one next to it. New colours, sizes and spaces go into its tokens, not into single components.

## 2. Measure

Start the app with its own command, in the background. Then:

```
site check http://localhost:3000 --pages 6 --json
site shot http://localhost:3000 --json
```
You get what cannot be read, reached or used at three sizes, and under `design` the plain numbers per screen: fonts,
letter sizes, corner radii, shadows, colours. Fourteen letter sizes or nine greys tell more than taste does.
Screens behind a login: use the project's own test login or preview pages, if it has them; else work from screenshots.
Never type the person's password.

Look at the pictures and write down three lists: broken · unfinished · good (stays as it is). If it is already good, say
so and name the two or three points that are left; do not invent work.

## 3. Agree on a direction (five lines, one yes)

Who uses it, how often, on what device · dense or airy · what the one accent colour is for · type and size steps, spacing
steps, corner radius · what stays. Ask "Polish an app: where first" (`questions.md`) if the request leaves it open.

## 4. One pass at a time, in this order

Each pass covers all agreed screens, ends with pictures and the project's own checks, and is a change of its own that can be
taken back.

1. **Structure and spacing.** One spacing scale. Things that belong together stand closer than things that do not. One
   edge to align to. Reading width for text up to about 70 letters.
2. **Type.** Four to six sizes. Hierarchy by size, weight and colour, in that order. Numbers in tables the same width,
   aligned right. No text below 12 px, on phones 16 px in input fields.
3. **Colour.** Few greys, one accent for what one can do, one colour each for good, warning, error, never colour alone.
   Contrast at least 4.5 : 1 for text, 3 : 1 for large text and controls. Light and dark both.
4. **Parts and their states.** Buttons, inputs, tables, dialogs look the same everywhere. Every one has hover, focus,
   pressed, disabled, busy. Every list has empty, loading, error and "very many".
5. **Phone and touch.** Nothing wider than the screen. Targets at least 24 px, better 44. The main action in reach of the
   thumb. The keyboard does not cover it.
6. **Words.** Buttons say what happens ("Save changes"). Errors say what to do. The same thing has the same name everywhere.
7. **Details and movement.** Icons from one family and size, optical alignment, sharp pictures. Movement only to explain a
   change, 150–250 ms, off with "reduce motion".

After each pass: `site check` again, `site shot` again, compare with before. Anything worse goes back.

## 5. What you leave alone

Behaviour, data, routes, tests, names other code uses, texts with legal meaning. Accessible names stay or get better. No new
package without asking: name what it is for, its size and its licence. Found a real bug? Tell them; fix it only if they
want, as a separate change.

## 6. Hand over

Pictures before and after per screen, what changed in five lines, what you measured before and after (sizes, colours, errors),
and what you would do next. Stop the app if you started it.

## Companions worth knowing (only when they fit, only after asking)

| Need | Tool |
|---|---|
| A new React app without any design system | [Astryx](https://github.com/meta/astryx), Meta's design system (React and StyleX; still in beta) |
| One ready-made React part, such as a pricing table | [21st.dev](https://github.com/21st-dev/magic-mcp) (needs an account) |
| Quiet line drawings that react to the pointer | [Hairline](https://github.com/lucasmarkes/hairline), no dependencies |

The idea of ordered passes comes from [Unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky (CC BY 4.0); the
steps and checks here are our own wording.
