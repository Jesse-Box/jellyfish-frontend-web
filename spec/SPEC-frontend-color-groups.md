# Spec: frontend-color-groups — V1

Module id: `frontend-color-groups` (see `capability-map-keyboard-access.md`)
Status: approved
Depends on: nothing. First in the build order.
Related: `SPEC-frontend-structured-input.md` (which created the channel inputs this groups),
`SPEC-frontend-channel-errors.md` (whose per-channel `aria-invalid` must keep working)

## Objective

Make each colour in the form perceivable as one named thing rather than a run of loose inputs,
and make it reachable by navigation a screen reader already provides.

**Success looks like:** a screen reader entering the foreground list announces "Color 2, group"
before its channels rather than three unrelated edit boxes; and pressing the heading key
reaches each colour directly.

No keyboard behaviour changes in this module. Tab order, arrow keys and focus are untouched.

## Assumptions

Stated so they can be corrected before the build rather than after:

1. **A group alone does not deliver "selectable".** This is the one place the request and what
   markup can deliver come apart, so it is called out rather than quietly under-delivered.
   `<fieldset>`, `role="group"` and `aria-labelledby` make a group *announced on entry*. **No
   screen reader has a quick-navigation key for groups** — JAWS, NVDA and VoiceOver ship keys
   for headings, form controls, edit boxes, buttons, landmarks, lists and tables, and none for
   groupings. So grouping markup on its own makes each colour describable but not jumpable.
2. **A visually hidden heading per colour is how this module makes them jumpable.**
   It is the cheapest markup-only mechanism that produces a real jump target, it needs no
   JavaScript, and heading navigation is the single most used way AT users find things on a
   long page.
3. **The channel's accessible name keeps the colour name in it.** See *The naming decision*.
4. The background colour is in scope and is treated identically to a foreground colour, so
   `ColorFields` needs no special case. See *The background colour*.

## What is wrong today

**Nothing groups a colour's channels.** `ColorFields` renders the channel inputs as siblings
in a plain `<div>` (`src/Form/ColorFields.tsx:164`). There is no `<fieldset>`, no
`role="group"`, and nothing that tells assistive technology these three edit boxes are one
colour. The only thing carrying that relationship is the `sr-only` label text on each input,
which repeats the colour name per channel (`src/Form/ColorFields.tsx:173-175` via
`channelLabel` at `src/api/channels.ts:187-189`) — a per-control workaround for a missing
container, not a substitute for one.

**The visible channel marker is absent from the accessible name — WCAG 2.2 SC 2.5.3 (Label in
Name).** Each channel renders a visible `R:` / `G:` / `B:` glyph in its addon
(`src/Form/ColorFields.tsx:177-179`, from `channelMarker` at `src/api/channels.ts:143-145`,
whose `shortLabel` comes from definitions like `valueChannel('r', 'R', 'red', 255)` at
`src/api/channels.ts:61-65`). The accessible name is `"Foreground color 2 red"` and contains
no `R`. A voice-control user saying "click R" — the only label they can see — matches
nothing. This is a defect independent of any grouping and is fixed here because it is a naming
change in the same two files.

**The card heading is the only jump target in the list.** `index.tsx:490-495` renders one `h2`
for the whole card, so heading navigation lands a user at "Foreground Colors" and then leaves
them to arrow through everything below it.

**The colour name is longer than its context needs.** `foregroundLabel`
(`src/Form/index.tsx:82-84`) produces `Foreground color 2`, which sits inside a card already
titled "Foreground Colors". Every channel then repeats that whole phrase. The card supplies
"Foreground", so the colour only needs to supply "2".

## The naming scheme

One scheme, applied everywhere, so the group name, the heading, the channel names and the
remove button all agree. `ColorFields` renders it identically for the background and for every
foreground colour.

| Thing | Name |
|---|---|
| Foreground heading and group | `Color 1`, `Color 2`, … |
| Background heading and group | `Color` |
| Channel input | `<colour> channel <label> <shortLabel>` — `Color 2 channel lightness L` |
| Remove button | `Remove Color 2` |

Derived from data that already exists: `definition.label` supplies `red`, `hue`,
`saturation`, `lightness`, `whiteness`, `blackness`, `chroma`, `a axis`
(`src/api/channels.ts:58-110`), and `definition.shortLabel` supplies the visible glyph.

`foregroundLabel` shortens from `Foreground color ${position}` to `Color ${position}`
(`src/Form/index.tsx:82-84`), and the background's `colorName` shortens from
`"Background color"` to `"Color"` (`src/Form/index.tsx:444`). Numbering stays 1-based and in
display order, as `frontend-form-actions` established.

Both cards already title themselves — "Background Color" at `src/Form/index.tsx:393-395` and
"Foreground Colors" at `:490-495` — so the card supplies the category and the colour only
supplies which one.

**This changes visible error text.** `foregroundLabel` also composes the per-colour entries in
the foreground error alert (`src/Form/index.tsx:516`), which today reads `Foreground color 2:
Please enter a color value!` and will read `Color 2: Please enter a color value!`. The alert is
inside the "Foreground Colors" card and is itself titled "These foreground colors need
attention", so the context is not lost. It is called out because it is user-visible prose
governed by `SPEC-frontend-validation-ux.md` and `SPEC-frontend-channel-errors.md`.

## The naming decision

Two decisions were taken against a plausible alternative. Both are recorded because a later
reader will otherwise reasonably "fix" them.

### The channel name keeps both the colour and the visible glyph

```
"Color 2 channel lightness L"
```

The channel word leads so the announcement reads as prose, and the glyph trails so the name
still **contains the visible label** and SC 2.5.3 passes. A voice-control user saying "click L"
— the only label they can see — matches, and so does "click lightness".

Dropping the glyph was considered and rejected. It reads better, but the visible label is `L:`
and nothing in `"channel lightness"` matches it as a word, so every voice command aimed at that
field fails. Voice-control users are motor-impaired pointer-avoiders — the population this
whole initiative is for — so trading their access for a tidier announcement is the wrong
direction.

Dropping the colour name was also considered and rejected. The flat forms list — `Insert+F5` in
JAWS, `Insert+F7` in NVDA, the rotor's Form Controls in VoiceOver — presents every control in
one list **without its group context**, because `aria-labelledby` on a group does not propagate
into its descendants' accessible names. Shortened names would put four identical entries in
that list with nothing to distinguish them, breaking the single affordance this module exists
to serve.

### The background is named `Color`, not `Background color`

Accepted with a known cost. It keeps `ColorFields` uniform — one render path, no
background-specific prop — and the announcement follows the hierarchy the cards already
establish: "Background Color", then "Color".

The cost is in that same flat forms list, where a background channel reads
`Color channel red R` against a foreground's `Color 1 channel red R`. `Color` versus `Color 1`
is a weak distinction with nothing saying "background". This was chosen deliberately over
`Background color` throughout; if the flat list proves confusing in use, reverting is a
one-line change to `colorName` at `src/Form/index.tsx:444` and the tests that name it.

## Behaviour

### Each colour is a named group

Every `ColorFields` instance — the background colour and each foreground colour — wraps its
controls in a group carrying an accessible name.

- The group is `role="group"`, **not** `role="row"` and not inside a `role="grid"`. Grid roles
  make a keyboard promise this module does not keep; they belong with
  `frontend-grid-navigation`.
- The group's name comes from a heading via `aria-labelledby`, so one element serves both the
  name and the jump target. No name is duplicated into an `aria-label`.
- The group is **not focusable**. No `tabindex` on it in this module.
- The error `<p>` and the warning icon stay inside the group, so a user who lands on the group
  has the error within it.

### A visually hidden heading per colour

- One per colour — background included — `aria-level` one below its card's `h2`, so `h3`.
- Its text is the colour's name: `Color` for the background, `Color 1`, `Color 2`, … for the
  foregrounds.
- Visually hidden with the project's existing `sr-only`, not `aria-hidden`, not
  `display: none` — it must stay in the accessibility tree and the heading list.
- It is the `aria-labelledby` target for its group.

The resulting heading list reads `Color Format` / `Background Color` / `Color` /
`Foreground Colors` / `Color 1` / `Color 2` / `Color 3` — each card followed by its colours,
rather than a repetition of the card title.

### The background colour

Rendered through the same `ColorFields` as every foreground colour
(`src/Form/index.tsx:442-467`) and treated identically: its own `sr-only` `h3` reading `Color`,
its own `role="group"` named by that heading, and channel names built by the same rule.

**No background-specific prop, and no conditional render path.** If `ColorFields` ends up
branching on which card it sits in, the implementation has gone wrong.

### Channel naming

- `channelLabel` takes the channel definition rather than just its label string, so it can
  compose `<colour> channel <label> <shortLabel>`. Its current signature is
  `(colorName: string, label: string)` at `src/api/channels.ts:187-189`.
- The glyph's trailing colon is punctuation and need not appear in the name.
- **`hex` includes its `#` by the same rule** — `Color 2 hex #`. Whether a bare `#` reads as a
  visible label is arguable, but having just decided to satisfy SC 2.5.3 for channels, the
  consistent answer is to satisfy it here too.
- **`named` has no visible glyph**, so its name is the colour alone — `Color 2`. Nothing to
  contain.
- `InputGroupAddon` keeps `aria-hidden="true"` (`src/Form/ColorFields.tsx:177`). The glyph
  reaches AT through the input's name, not twice.

### What must keep working

- Every existing per-channel behaviour: `aria-invalid` per channel, `aria-describedby` to the
  error, paste distribution through `parseColorPaste`, the `aria-hidden` numeric marker.
- Tab order is **unchanged**. Same stops, same sequence, same count: 255 tests' worth of
  behaviour, and any change here is a regression, not an improvement.
- The background card keeps rendering through the same shared `ColorFields`
  (`src/Form/index.tsx:442-467`).
- Error resolution still maps a backend finding to the right colour and the right channel. The
  resolver keys on entry `id`, not on the label (`src/Form/index.tsx:120-158`), so renaming is
  safe — confirm that rather than assuming it.

## Tech Stack

Inherits the repo: React 18, TypeScript strict, TanStack Form, shadcn on Base UI, Vitest with
React Testing Library, oxlint, Prettier. **No new dependency.** No Base UI composite in this
module.

## Commands

```
Dev:        npm run dev
Test:       npm test
Typecheck:  npm run typecheck
Lint:       npx oxlint
Build:      npm run build
```

## Project Structure

```
src/Form/ColorFields.tsx          group wrapper, hidden heading, channel naming
src/Form/index.tsx                foregroundLabel shortened, background group wiring
src/api/channels.ts               channelLabel gains the short label
src/Form/colorGroups.test.tsx     NEW
src/Form/channelErrors.test.tsx   label queries updated
src/Form/structuredInput.test.tsx label queries updated
src/Form/validationUx.test.tsx    label queries updated
```

Thirteen label-based queries across those three test files reference the current names. They
are a rename, not a rewrite.

## Testing Strategy

React Testing Library with `user-event`, querying by accessible role and name. Never by CSS
class.

Required coverage:

- **Grouping**: each foreground colour and the background expose a `group` whose accessible
  name is the colour's name. Assert via `getByRole('group', { name: 'Color 2' })` and
  `getByRole('group', { name: 'Color' })` — note `name` matching must be exact here, or
  `'Color'` also matches `'Color 1'`.
- **The group contains its own controls**: scope with `within(...)` and assert the three
  channels and the remove button are inside the right group — this is what proves the
  relationship rather than the mere presence of a wrapper.
- **Heading per colour**: `getAllByRole('heading', { level: 3 })` returns one per colour
  including the background — so with three foreground colours, four — named `Color`,
  `Color 1`…`Color 3`. Both card `h2`s are still there and still level 2.
- **The heading names the group**: the group's accessible name resolves from the heading, so
  removing the heading would unname the group. Assert the name, not the `aria-labelledby`
  attribute.
- **SC 2.5.3**: each channel input's accessible name contains its visible `shortLabel`, and
  `hex` contains its `#`. Drive it from `COLOR_FORMAT_SHAPES` so every format is covered, not
  just `rgb` — `lab` is the one that catches a case-sensitivity mistake, since its `shortLabel`s
  are the lowercase `a` and `b`.
- **The channel word is present**: a name reads `Color 2 channel lightness L`, not just the
  colour and the glyph. Assert one format's full string exactly so the format of the name is
  pinned, not only its parts.
- **Names are unique**: collect every input's accessible name in a form with three foreground
  colours and assert no duplicates — this is the test that catches the background's `Color`
  colliding with a foreground's `Color 1` if either rule drifts.
- **`ColorFields` has no background special case**: the background's group, heading and channel
  names are produced by the same code path. Assert the background group and a foreground group
  have structurally identical contents.
- **Tab order is unchanged**: from the format selector, assert the full forward sequence
  through the background and foreground inputs to the add button. This is the regression guard
  for the whole module and the one test that must not be loosened.
- **Error prose**: the foreground error alert entry reads `Color 2: <message>`, and a backend
  finding still resolves to the right colour after the rename.
- **Errors still reach the right channel**: the existing `channelErrors` assertions pass with
  the new names, including that a finding marks only its own channel.
- Every format renders a group, including `named` and `hex`, and including the no-format-chosen
  state.
- One foreground colour: still a group, still a heading, no remove button.

Baseline: **255 tests passing, 18 files** — verified by running `npm test` on `main` at
`e771b89`. The module must not reduce that count.

## Code Style

Match the existing component. Annotate props; no `any`. No code comments — naming carries the
meaning, and the reasoning for the naming decision goes in the commit body.

## Boundaries

**Always**
- Run typecheck, tests, lint and build before committing. Baseline: 255 tests.
- Keep accessible names unique across the form.
- Keep the colour name inside each channel's accessible name.
- Confirm the current branch before committing — this repo has a second worktree
  (`jellyfish-frontend-web-elyx`) and a branch switch was observed mid-session during the
  spike.

**Ask first**
- Any change to `src/components/ui/input-group.tsx`. Its `role="group"`
  (`input-group.tsx:52-54`) adds an unnamed grouping per channel, which is announcement noise,
  but it is a shadcn component with consumers beyond this form.
- Making any heading visible rather than `sr-only`.
- Any change to tab order, focus, or the addition of any `tabindex`.
- Changing the 1-based numbering, or any wording beyond the rename in *The naming scheme*.

**Never**
- Push `main`, or force-push a branch with an open PR.
- Open, merge, or close a pull request.
- Add `role="grid"`, `role="row"` or `role="gridcell"` — those belong to
  `frontend-grid-navigation`.
- Add arrow-key handling, roving `tabindex`, or any composite from
  `@base-ui/react/internals/composite`.
- Use `any`, `@ts-ignore` or `@ts-expect-error`.
- Assert on CSS classes in tests.
- Weaken or skip a test to reach green.

## Success Criteria

1. Every colour in the form — background and each foreground — exposes one named `group`
   containing its channels, its warning icon and its error text.
2. Each colour, background included, has a visually hidden `h3` naming it — `Color`,
   `Color 1`, `Color 2`, … — and that heading is what names its group.
3. Every channel input's accessible name reads `<colour> channel <label> <shortLabel>` and
   contains its visible glyph, for every format; `hex` contains its `#`.
4. No two controls in the form share an accessible name.
5. Tab order, focus behaviour and tab-stop count are unchanged, asserted as a sequence.
6. Per-channel `aria-invalid` and `aria-describedby` behaviour is unchanged, and backend
   findings still resolve to the right colour and channel.
7. Typecheck, tests, lint and build pass. Test count is 255 or higher.
8. Committed and pushed to a feature branch. No PR opened.

## Out of Scope (Deferred)

- **Everything in `frontend-grid-navigation`** — arrow keys, roving tabindex, grid roles, the
  caret-guard override, focus after row removal.
- **A landmark per colour.** See *Rejected alternatives*.
- **`InputGroupAddon`'s unnamed `role="group"`.** Real announcement noise — nine anonymous
  groupings across three rgb rows — but it is a shadcn-level change and is listed under *Ask
  first* rather than assumed.
- **Converting the results panel.** `src/Results` and `src/SwatchPair` render output, not
  inputs.

## Rejected alternatives

- **A landmark (`role="region"`) per colour.** Would also produce a jump target, reachable by
  `R` or `D`. Rejected because landmarks denote major page sections; one per colour row means
  ten landmarks in a form, which is landmark pollution, flags in automated audits, and
  degrades the landmark list it borrows from. A heading costs nothing and the heading list is
  already the most used navigation mechanism.
- **`<fieldset>` + `<legend>`.** The native spelling, and it would work. `role="group"` on the
  existing wrapper is chosen instead because `<fieldset>` brings default styling that fights
  Tailwind, and because `frontend-grid-navigation` may need to change this element's role to
  `row` — which would override a `<fieldset>`'s native semantics anyway and leave a misleading
  element name in the markup.
- **Shortening the channel name to `"R red"`.** Rejected under *The naming decision*.
- **Keeping `Foreground color N`.** The card title already supplies "Foreground", and the
  phrase was repeated into every channel name.

## Open Questions

1. **Is `role="group"` announced on entry by VoiceOver specifically?** JAWS and NVDA announce
   group boundaries reliably. VoiceOver's behaviour with `role="group"` is less consistent and
   has not been tested here. If it proves silent, `<fieldset>` is the fallback — which is why
   the group wrapper should be one element in one place, cheap to re-spell.
2. **Does `Color` versus `Color 1` hold up in the flat forms list?** Accepted as a trade under
   *The naming decision*, but it is the one choice here most likely to be revisited after real
   use. Reverting is a one-line change.
