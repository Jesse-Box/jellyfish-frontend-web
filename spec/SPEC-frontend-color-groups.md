# Spec: frontend-color-groups — V4

Module id: `frontend-color-groups` (see `capability-map-keyboard-access.md`)
Status: approved
Revised: V2 after VoiceOver testing of V1, V3 after VoiceOver testing of V2, V4 reinstating
the channel glyph — see the three *Revision* sections
Depends on: nothing. First in the build order.
Related: `SPEC-frontend-structured-input.md` (which created the channel inputs this groups),
`SPEC-frontend-channel-errors.md` (whose per-channel `aria-invalid` must keep working)

## Objective

Make each colour in the form perceivable as one named thing rather than a run of loose inputs,
and make it reachable by navigation a screen reader already provides.

**Success looks like:** a screen reader reaches any channel input in **two** steps from its
card heading, and the heading key jumps directly between colours.

No keyboard behaviour changes in this module. Tab order, arrow keys and focus are untouched.

## Revision: what V1 got wrong

V1 shipped to `feat/color-groups` and was driven with VoiceOver. It made each colour findable
but **cost four steps to reach a single channel input**, because three layers named the same
thing. Measured, not predicted — the operator's trace for `colorFormat: "oklch"`:

| # | VoiceOver announced | Source |
|---|---|---|
| 1 | "Heading level 2, Background color" | `src/Form/index.tsx:393-395` |
| 2 | "Color, group" | the `role="group"`, named via `aria-labelledby` |
| 3 | "Heading level 3, Color" | the `sr-only` `h3` |
| 4 | "Color channel lightness, L" | the `sr-only` `<label>` element |
| 5 | "Color channel L 0-1, edit text" | the input, named by that label, plus its placeholder |

The trace above is the historical record and stays as measured. One thing in it has since
changed: the `0-1` in stop 5 is the channel's placeholder, and **the placeholders were removed
after V2 shipped** — see *Placeholders* under *Behaviour*. Stop 5 now reads "Color channel
lightness L, edit text".

**Two of the five announcements carried no information.** Stops 2 and 3 are the same string,
because `aria-labelledby` points the group at the heading, so the name is announced once as the
group boundary and again when element navigation reaches the heading itself. Stops 4 and 5 are
also the same string, because an `sr-only` `<label>` is a rendered element that gets visited
before the input re-announces its text as the accessible name.

V2 removes both redundancies:

1. **Channel inputs carry `aria-label`, not an `sr-only` `<label>` element.** Identical
   accessible name; an attribute is not an element, so there is nothing to visit. No visual
   label existed, so no click target is lost.
2. **`role="group"` is dropped. The heading is the sole identity layer.** A heading is a jump
   target and a group is not — the asymmetry that put the heading in V1 in the first place — so
   when only one can survive, the heading is the one that earns its stop.

**Two steps, down from four.** The background keeps its colour layer, so `ColorFields` keeps
its single render path.

This does not conflict with `capability-map-keyboard-access.md`. The per-colour wrapper `<div>`
survives in V2; `frontend-grid-navigation` hangs a roving tab stop on that element regardless of
what role it carries, and the map's leading candidate — a roving tabindex without grid roles —
never needed the `group` role. Removing it narrows nothing.

**The module id does not change**, per the convention that ids are chosen once and never
renamed mid-initiative. `frontend-color-groups` now delivers its grouping through headings
rather than through the `group` role; the capability is the same.

## Revision: what V2 got wrong

V2 reached two steps and the operator confirmed it. Driving it further surfaced three things,
one a genuine bug.

**1. The `hex` addon was never `aria-hidden`, so VoiceOver stops on it and says "hash".**

```
oklch:  1. "heading level 3, color"      hex:  1. "heading level 3, color"
        2. "color channel lightness L,         2. "hash"              <- extra stop
            edit text"                         3. "color hex number, edit text"
```

The channel addon carries `aria-hidden="true"`; the `hex` addon never has. **This predates
this branch** — `main` has the same gap. Our work did not introduce it, it exposed it by
quieting everything around it. It bites harder than a stray text node because
`InputGroupAddon` itself sets `role="group"` (`src/components/ui/input-group.tsx:51`), so an
unhidden addon puts a group *containing text* into the accessibility tree. One attribute fixes
it, and it also removes one of the surviving unnamed groups.

**2. The trailing glyph in the accessible name is read aloud as a word.** `Color 2 channel
lightness L` is spoken "…lightness L", and `Color 2 hex #` is spoken "color hex number" —
VoiceOver pronounces `#`. Operator decision: drop it. See *The naming decision*.

**3. The visible channel marker does not need its colon.** `channelMarker` returns
`"L:"`; it becomes `"L"`. Purely visual, no accessibility effect.

Resulting announcements, two steps and no glyph:

```
oklch:  "heading level 3, color" -> "Color 2 channel lightness, edit text"
hex:    "heading level 3, color" -> "Color 2 hex, edit text"
```

## Revision: V4 reinstates the channel glyph

V3 dropped the `shortLabel` from channel names. V4 puts it back, and the reason is not the
reason V3 gave for removing it. Two corrections to the record, both mine:

**Correction 1 — the exception probably does apply, but it is not the deciding factor.** V3
recorded the removal as knowingly failing SC 2.5.3. That was overstated: the Understanding
document's **symbolic-text exception** — its own examples are "B", "I", ">" — says icons using
symbolic characters "need functional names, not literal character names", which reads onto
`L`/`R`/`C` fairly directly. The removal was arguably conformant, not a known failure.

**Correction 2 — screen-reader confusion was never a reason.** V3 leaned partly on visible and
announced text diverging. That does not apply here:

- A **blind** screen reader user never perceives the visible `L`, so there is no mismatch for
  them to experience. "lightness" is strictly better than "lightness L" — same information,
  less noise.
- A **sighted text-to-speech** user does see both, but the Understanding document's "better
  experience if the text they hear matches the text they see" concerns a *divergent* label —
  visible "Submit" announced as "Send form" — not a more descriptive one. `L` announced as
  "lightness" is an expansion, which clarifies rather than disorients.

**So exactly one population has a stake: speech input.** Voice Control, Dragon and Windows
Speech Recognition users *see* `L`, and seeing it is precisely what makes them *say* it, while
the name they are matched against is something they cannot inspect. That asymmetry — visible
label as the utterance, invisible name as the matcher — is the whole reason the criterion
exists, and it is a motor-accessibility population, which is who this initiative is for.
Operator decision: reinstate.

| | Announcement | SC 2.5.3 |
|---|---|---|
| Glyph in name — **V4** | "…lightness L", letter spoken | satisfied outright |
| Glyph absent — V3 | "…lightness", clean | satisfied only via the symbolic-text exception |
| Visible marker becomes the word | "…lightness", clean | satisfied outright, costs row width |

The third row is the only one needing no interpretation, and stays available if the spoken
letter ever grates: widen the visible marker to the full word rather than re-removing it from
the name.

**What V4 does not undo.** The two V3 changes that were never in question stay: the `hex` addon
keeps `aria-hidden="true"` — a genuine pre-existing bug, present on `main` too — and
`channelMarker` keeps returning the bare glyph with no colon. Punctuation is ignored in the
SC's match, so the colon's absence costs nothing.

**`hex` stays without its `#`, deliberately.** `#` is a value affix rather than a label: "click
hash" is not a plausible utterance for targeting a colour field, where "click L" plainly is. It
is also the case the symbolic-text exception covers most comfortably, and VoiceOver pronounces
it "number". One line to reverse if symmetry is ever preferred.

## Assumptions

Stated so they can be corrected before the build rather than after:

1. **A group alone does not deliver "selectable".** This is the one place the request and what
   markup can deliver come apart, so it is called out rather than quietly under-delivered.
   `<fieldset>`, `role="group"` and `aria-labelledby` make a group *announced on entry*. **No
   screen reader has a quick-navigation key for groups** — JAWS, NVDA and VoiceOver ship keys
   for headings, form controls, edit boxes, buttons, landmarks, lists and tables, and none for
   groupings. So grouping markup on its own makes each colour describable but not jumpable.
   V2 acts on this: the group role was costing a step and buying no navigation, so it is gone
   and the heading does the whole job.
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
| `hex` input | `<colour> hex` — `Color 2 hex`, no `#` |
| `named` / no-format input | the colour alone — `Color 2` |
| Remove button | `Remove Color 2` |
| Visible channel marker | the bare glyph, no colon — `L`, `C`, `H`, `a` |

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

### The channel name keeps the colour and the visible glyph

```
"Color 2 channel lightness"      "Color 2 hex"
```

**V2 kept the glyph, V3 removed it, V4 reinstated it.** See *Revision: V4 reinstates the
channel glyph* for the full reasoning and for two corrections to V3's account of the trade. The
short version: the only population with a stake is speech input, and they are a
motor-accessibility population, which is who this initiative is for.

The glyph satisfies Label in Name: a speech-input user sees `L` and says "click L", so the
name must contain it. V3 removed it on verbosity grounds after the operator heard the trailing
letter spoken on every entry to every channel; V4 restored it once it was clear that speech
input is the one population affected and that the screen-reader argument for removal did not
hold.

Only speech input is affected by this choice, and `hex` is the one deliberate exception:
`#` is a value affix rather than a label — nobody targets a colour field by saying "click
hash" — so it stays out of the `hex` name while every channel glyph stays in.

Worth keeping on record: every glyph is the initial letter of its own label word — `R`/red,
`G`/green, `B`/blue, `H`/hue, `S`/saturation, `L`/lightness, `W`/whiteness, `C`/chroma,
`a`/`a axis`. That is why V3's removal was mild rather than catastrophic, and it is also why
widening the visible marker to the full word is the clean escape if the spoken letter ever
grates: label and name would agree with no trailing character at all.


Dropping the colour name was considered and rejected, and that still stands. The flat forms list
— `Insert+F5` in JAWS, `Insert+F7` in NVDA, the rotor's Form Controls in VoiceOver — presents
every control **without its group context**, because `aria-labelledby` on a container does not
propagate into descendants' names. Shortened names would put four identical entries in that
list with nothing to tell them apart.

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

### Each colour is a named section

Every `ColorFields` instance — the background colour and each foreground colour — wraps its
controls in one `<div>` headed by a visually hidden heading that names the colour.

- **No `role="group"`.** V1 had one; it announced a boundary, duplicated the heading's name and
  cost a step. See *Revision*.
- **No `role="row"`, `role="gridcell"` and no `role="grid"`.** Those make a keyboard promise
  this module does not keep; they belong with `frontend-grid-navigation`.
- The wrapper is **not focusable**. No `tabindex` on it in this module.
- The wrapper element itself stays, unstyled semantically, because
  `frontend-grid-navigation` attaches to it.
- The error `<p>` and the warning icon stay inside the wrapper, under the heading, so they
  belong to the colour in document order.

### A visually hidden heading per colour

- One per colour — background included — `aria-level` one below its card's `h2`, so `h3`.
- Its text is the colour's name: `Color` for the background, `Color 1`, `Color 2`, … for the
  foregrounds.
- Visually hidden with the project's existing `sr-only`, not `aria-hidden`, not
  `display: none` — it must stay in the accessibility tree and the heading list.
- It is the **only** thing naming the colour. Nothing points at it with `aria-labelledby` —
  that is what caused the double announcement in V1.

The resulting heading list reads `Color Format` / `Background Color` / `Color` /
`Foreground Colors` / `Color 1` / `Color 2` / `Color 3` — each card followed by its colours,
rather than a repetition of the card title.

### The background colour

Rendered through the same `ColorFields` as every foreground colour
(`src/Form/index.tsx:442-467`) and treated identically: its own `sr-only` `h3` reading `Color`
and channel names built by the same rule.

Keeping it uniform is an operator decision taken with the cost visible: dropping the colour
layer here would get the background to one step instead of two, because its card is already
titled "Background Color". Uniformity and the single render path were judged worth the step.

**No background-specific prop, and no conditional render path.** If `ColorFields` ends up
branching on which card it sits in, the implementation has gone wrong.

### Channel naming

- `channelLabel` composes `<colour> channel <label> <shortLabel>` from the channel definition.
- **The name is applied as `aria-label` on the input.** There is no `<label>` element and no
  `sr-only` label text for any channel. A `<label>` is a rendered element that screen-reader
  element navigation visits before reaching the input, which then re-announces the same string
  — the V1 defect.
- **The single-input branches keep a text-free `<Label htmlFor>`.** For `named`, `hex` and the
  no-format-chosen state the label wraps the **visible number marker**, and clicking that marker
  focuses the input — real behaviour, asserted at `src/Form/validationUx.test.tsx:436-443`.
  Removing the label there would break tested focus behaviour, which is a hard constraint. Keep
  the element, strip its text: its only child is the `aria-hidden` marker, so it has no
  accessible name and element navigation has nothing to announce.
- The glyph's trailing colon is punctuation and need not appear in the name.
- **`hex` is named `<colour> hex`** — no `#`. VoiceOver pronounces `#` as "number", and the
  character is a value affix rather than a label.
- **The `hex` addon carries `aria-hidden="true"`**, matching the channel addon. Without it the
  addon's own `role="group"` plus its text put an extra stop in the tree, announced as "hash".
  This was missing on `main` too.
- **`named` has no visible glyph**, so its name is the colour alone — `Color 2`.
- **`channelMarker` returns the bare glyph**, no trailing colon. Visual only.
- `InputGroupAddon` keeps `aria-hidden="true"` (`src/Form/ColorFields.tsx:177`). The glyph
  reaches AT through the input's name, not twice.

### Placeholders

A placeholder is announced after the accessible name, so every one of them lengthens the stop
that V2 exists to shorten. The rule is **what the placeholder is for**, not whether it is
useful:

- **A hint describing the value's shape is removed.** The channel ranges
  (`channelPlaceholder` — `0-1`, `0-360`, `-125-125`), the hex branch's `ff0000`, and the
  `e.g., …` example on a chosen `named` format all describe what a valid value looks like. The
  channel ranges were the measured noise: three to four of them per colour.
- **An instruction telling the user what to do next stays.** With no format chosen the plain
  input keeps `Choose a color format first`. That is not a description of a value, it is the
  only thing stating the field's purpose, and removing it would leave an empty field with
  nothing explaining why it does nothing. This is the **WCAG 3.3.2 Labels or Instructions**
  line and the distinction is deliberate.

`channelPlaceholder` stays exported in `src/api/channels.ts` with its unit tests at
`src/api/channels.test.ts`. It is no longer rendered, but the range it computes is the only
machine-readable statement of a channel's scale, and a later module may reinstate it by another
route — `aria-describedby`, a visible hint, or validation.

**Consequence: the fetched `example` is no longer consumed.** It reached the UI only through the
hex and `named` placeholders, so removing them leaves `ColorFields`' `example` prop, and
`exampleFor` in `src/Form/index.tsx`, dead. Both are removed; `strict` plus `noUnusedLocals`
would not compile otherwise. `COLOR_FORMAT_EXAMPLES` is untouched and still composes the
validation message, so a user who types a bad value is still shown an example — just on failure
rather than up front.

**Known gap this opens.** The ranges were the only thing in the UI distinguishing `oklch`'s
`0-1` lightness from `lab`'s `0-100`. Nothing now warns a user typing `50` into an `oklch`
lightness field, and `fullScale` is not validated against. That is a follow-up, not an
oversight — see *Out of Scope*.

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

- **Step count — the test that states V2's whole point.** For a channel input, assert that
  between its card's `h2` and the input there is exactly **one** intervening element in the
  accessibility tree: its colour's `h3`. Concretely: no element with `role="group"` wraps it,
  and no `<label>` element references it. These are the two stops V2 removed, and this is the
  guard against either returning.
- **No group announces a colour.** Note the literal assertion — `queryAllByRole('group')` is
  empty — is **not achievable and must not be attempted**. `src/components/ui/input-group.tsx`
  sets `role="group"` on `InputGroup` at `:13` and on `InputGroupAddon` at `:51`, every channel
  input is wrapped in an `InputGroup`, and that file is both Ask-first and Out of Scope here.
  Measured: six surviving groups with `rgb` and two colours — all `InputGroup` wrappers. The
  addons do not reach the accessibility tree at all, because `ColorFields` passes them
  `aria-hidden="true"` (`src/Form/ColorFields.tsx`), so they need an `aria-hidden` removal
  rather than a rename to surface.

  Assert the property that actually matters, in three parts: no group carries a colour's name;
  each colour's wrapper carries no `role` and no `aria-labelledby`; and every surviving group in
  the form has an empty accessible name, so none of them can announce a colour.
- **No `<label>` elements for channel inputs.** Assert the input's accessible name comes from
  `aria-label`: the name is correct *and* `container.querySelectorAll('label')` finds none
  inside a colour's wrapper.
- **No channel input carries a `placeholder`.** Drive it over all seven `channels` formats, not
  just `rgb`, and assert for the background and a foreground that every textbox in the colour's
  wrapper has no `placeholder` attribute — and that the count of them matches the format's
  channel count, so a format rendering nothing cannot pass vacuously.
- **The no-format instruction survives.** With no format chosen, both single inputs carry
  `Choose a color format first`; after choosing `named` or `hex` neither carries a placeholder
  at all. This is the test that keeps the hint-versus-instruction distinction from collapsing in
  either direction — a later tidy-up removing the instruction, or a later hint creeping back.
- **The group contains its own controls**: scope with `within(...)` and assert the three
  channels and the remove button are inside the right group — this is what proves the
  relationship rather than the mere presence of a wrapper.
- **Heading per colour**: `getAllByRole('heading', { level: 3 })` returns one per colour
  including the background — so with three foreground colours, four — named `Color`,
  `Color 1`…`Color 3`. Both card `h2`s are still there and still level 2.
- **The heading is the colour's only identity**: with three foreground colours, each colour's
  name appears exactly once as a heading, and no non-heading element in the form carries that
  bare name. This is what pins the V1 double announcement as fixed.
- **SC 2.5.3 — every channel name contains its visible glyph.** Drive it from
  `COLOR_FORMAT_SHAPES` over every format, asserting the name ends with the `shortLabel`. `lab`
  is the case that catches a case-sensitivity mistake, since its `shortLabel`s are the lowercase
  `a` and `b`.
- **`hex` carries no `#`**, the one deliberate exception.
- **The channel word is present**: a name reads `Color 2 channel lightness L`. Assert one
  format's full string exactly so the shape of the name is pinned, not only its parts.
- **No addon is announced**: every `InputGroupAddon` in the form has `aria-hidden="true"`, and
  no element whose text is a bare marker or `#` appears in the accessibility tree. This is the
  guard for the V2 "hash" bug and must cover the `hex` branch specifically.
- **The visible marker has no colon**: `channelMarker` returns `L`, not `L:`.
- **Names are unique**: collect every input's accessible name in a form with three foreground
  colours and assert no duplicates — this is the test that catches the background's `Color`
  colliding with a foreground's `Color 1` if either rule drifts.
- **`ColorFields` has no background special case**: the background's heading and channel names
  are produced by the same code path. Assert the background's wrapper and a foreground's
  wrapper have structurally identical contents.

  **Resolving a colour's wrapper**: once the `role` is gone the wrapper has no accessible
  handle, and asserting on its Tailwind class is a **Never**. Resolve it from the heading
  instead — `colorHeading(name).parentElement` — which is true by construction and keeps the
  query rooted in an accessible lookup. This is the first wall an implementer hits, and the
  obvious wrong answer is forbidden.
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
- Re-add `role="group"`, a `<fieldset>`, or an `sr-only` `<label>` for a channel. V2 removed all
  three because each cost a screen-reader step without buying navigation. Re-adding one
  reintroduces the measured defect.
- Leave any `InputGroupAddon` without `aria-hidden`. That is the V2 "hash" bug.
- Remove the `shortLabel` glyph from a channel name again. V3 did; V4 reinstated it for speech
  input. If it must go, widen the visible marker to the full word instead.
- Add `#` to the `hex` name, or a colon back to the visible marker.
- Add arrow-key handling, roving `tabindex`, or any composite from
  `@base-ui/react/internals/composite`.
- Use `any`, `@ts-ignore` or `@ts-expect-error`.
- Assert on CSS classes in tests.
- Weaken or skip a test to reach green.

## Success Criteria

1. Every colour in the form — background and each foreground — is one wrapper containing its
   channels, its warning icon and its error text, headed by a visually hidden heading. No
   `role="group"` anywhere in the form.
2. Each colour, background included, has a visually hidden `h3` naming it — `Color`,
   `Color 1`, `Color 2`, … — and that heading is the colour's **sole** identity layer: nothing
   points at it with `aria-labelledby` and its wrapper carries no `role`.
3. Every channel input's accessible name reads `<colour> channel <label> <shortLabel>`,
   carried by `aria-label`, with no `<label>` element, so the name contains the visible glyph.
   `hex` reads `<colour> hex` with no `#`.
4. Every `InputGroupAddon` in the form is `aria-hidden`, so no marker is announced and no
   addon contributes a stop.
5. No two controls in the form share an accessible name.
6. Tab order, focus behaviour and tab-stop count are unchanged, asserted as a sequence.
7. Per-channel `aria-invalid` and `aria-describedby` behaviour is unchanged, and backend
   findings still resolve to the right colour and channel.
8. The visible channel marker carries no colon.
9. Typecheck, tests, lint and build pass.
10. Pushed to the feature branch. PR #24 updated, not re-opened and never force-pushed.

## Out of Scope (Deferred)

- **Everything in `frontend-grid-navigation`** — arrow keys, roving tabindex, grid roles, the
  caret-guard override, focus after row removal.
- **A landmark per colour.** See *Rejected alternatives*.
- **`InputGroupAddon`'s unnamed `role="group"`.** Real announcement noise — nine anonymous
  groupings across three rgb rows — but it is a shadcn-level change and is listed under *Ask
  first* rather than assumed.
- **Converting the results panel.** `src/Results` and `src/SwatchPair` render output, not
  inputs.
- **Channel range validation against `fullScale`.** Removing the placeholders took away the only
  thing in the UI distinguishing `oklch`'s `0-1` lightness from `lab`'s `0-100`, and nothing
  validates a channel against its `fullScale`. A user typing `50` into an `oklch` lightness field
  gets no warning. `channelPlaceholder` still computes the range, so whichever route is chosen —
  `aria-describedby`, a visible hint, or real validation — the data is already there. Named here
  so it is a known follow-up rather than something discovered later.

## Rejected alternatives

- **A landmark (`role="region"`) per colour.** Would also produce a jump target, reachable by
  `R` or `D`. Rejected because landmarks denote major page sections; one per colour row means
  ten landmarks in a form, which is landmark pollution, flags in automated audits, and
  degrades the landmark list it borrows from. A heading costs nothing and the heading list is
  already the most used navigation mechanism.
- **`<fieldset>` + `<legend>`, or any `role="group"`.** Tried in V1 and removed in V2. It
  announces a boundary, which sounds useful, but it is not a jump target in any screen reader,
  it duplicated the heading's name, and it cost a navigation step. `<fieldset>` additionally
  brings default styling that fights Tailwind. The heading delivers the same association at
  lower cost.
- **Shortening the channel name to `"R red"`.** Rejected under *The naming decision*.
- **Keeping `Foreground color N`.** The card title already supplies "Foreground", and the
  phrase was repeated into every channel name.

## Open Questions

1. **Does `Color` versus `Color 1` hold up in the flat forms list?** Accepted as a trade under
   *The naming decision*, and untouched by V2. Reverting is a one-line change to `colorName` at
   `src/Form/index.tsx:444`.

## Answered

- **Is `role="group"` announced on entry by VoiceOver?** V1's open question. **Yes** — the
  operator's trace shows "Color, group" as its own stop. That answer is precisely why V2 removes
  it: it is announced, it is not jumpable, and it duplicated the heading. The question was asked
  expecting silence to be the risk; verbosity was.
