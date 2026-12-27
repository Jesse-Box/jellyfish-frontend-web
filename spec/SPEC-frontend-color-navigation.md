# Spec: frontend-color-navigation — V1

Module id: `frontend-color-navigation` (see `capability-map-keyboard-access.md`)
Status: approved
Depends on: `frontend-color-groups`, which **shipped** — `main` at `c573bb4`
Supersedes: `frontend-grid-navigation`, never specified, never built

## Objective

Let a keyboard user move between colours without tabbing through every channel of each one.

**Success looks like:** one Tab reaches the colour list, arrows move colour to colour, and the
next Tab drops into the focused colour's inputs — at a cost of exactly **one** extra tab stop,
however many colours are on screen.

## The problem, restated after the last attempt

`frontend-color-groups` solved navigation *within* a colour: a channel input is two
screen-reader steps from its card heading, and the heading key already jumps colour to colour
for screen-reader users.

It left **keyboard-only users with nothing**. They have no heading key. To reach the third
colour's green channel they tab through every channel and remove button above it. Today, with
three rgb colours: **16 tab stops** before the add button — the format select, three background
channels, and four per foreground colour.

The previous attempt — a grid over the channel *inputs* — was spiked, proved mechanically
sound, driven by the operator, and reported as no improvement. The lesson is recorded in the
capability map: the within-a-colour movement it optimised was not the pain.

## Behaviour

### One roving tab stop across the colour headings

The per-colour `h3` elements form a composite. Exactly one carries `tabindex="0"` at a time;
the rest carry `tabindex="-1"`.

| Key | From | Behaviour |
|---|---|---|
| `Tab` | the control before the list | the roving heading — the last focused colour, or the first |
| `ArrowDown` / `ArrowUp` | a heading | next / previous colour's heading. Does not wrap |
| `Home` / `End` | a heading | first / last colour |
| `Tab` | a heading | that colour's first channel input |
| `Tab` | the last control in a colour | the next colour's first input — its heading is skipped, being `tabindex="-1"` |
| `Tab` | the last control in the last colour | out of the list, to the add button |
| `Shift+Tab` | a colour's first input | the previous tabbable control in DOM order |

**The roving tabindex is what caps the cost — not any special Tab behaviour.** Exactly one
heading is tabbable at a time, so the list gains one stop however many colours it holds. Tab
otherwise behaves as it does today: it walks into the next colour's inputs, skipping that
colour's `tabindex="-1"` heading.

An earlier draft of this spec claimed Tab from any colour's last control should leave the list
entirely. **That was wrong and is retracted.** It would make colours 2..N Tab-unreachable, so
the total would be constant rather than today + 1, contradicting Success Criterion 3 — and more
importantly it would strand a keyboard user who only knows Tab, which is the opposite of this
module's purpose. The arrows are the fast path; Tab is unchanged. Nothing about today's
behaviour gets worse, and that is deliberate: the operator specifically noted that Tab currently
lands straight in a colour's first input.

**No key is bound inside a text input.** Arrow keys in the channel inputs behave exactly as they
do today. This module adds no handler to any input, which is why the caret guard that dominated
the grid spike does not apply here at all.

### The heading becomes the visible number

Today each foreground colour renders two separate things: a visible `aria-hidden` numeral and a
visually hidden `h3` carrying the colour's name. **They merge into one element.**

- The `h3` renders as the visible circled numeral for a foreground colour, and is wrapped as a
  `CompositeItem` **only in that branch** — `ColorFields` already tests `marker === undefined`,
  so this reuses an existing conditional rather than adding one. Rendering `CompositeItem` with
  `tag="h3"` produces the `h3` itself rather than an extra element, so the structural identity
  that `src/Form/colorGroups.test.tsx:393` asserts still holds.
- Its accessible name stays the full colour name — `Color 2` — supplied by an `sr-only` child,
  with the numeral itself `aria-hidden`.
- **The numeral sits in a circle** carrying `bg-secondary` / `text-secondary-foreground`, the
  tokens already defined at `src/index.css:60-61` and used by the secondary button variant
  (`src/components/ui/button.tsx:15`).
- **On focus it takes the app's standard focus ring** — `focus-visible:border-ring
  focus-visible:ring-3 focus-visible:ring-ring/50`, exactly as `button.tsx:6` and `input.tsx:11`
  establish — drawn around the circle. **Do not invent a focus treatment.** Operator decision:
  focus should look the way focus already looks everywhere else in this app. A filled or
  recoloured circle was considered and rejected for that reason.
- The background colour has no numeral — `index.tsx` passes `marker` only in the foreground
  loop (`:555`) and `ColorFields` already branches on `marker === undefined`. Its heading stays
  `sr-only` and, carrying no `CompositeItem` registration, stays inert.

**Why one element rather than two.** Any focus target that is not the heading — the wrapper, or
a separate numeral — puts two elements per colour back into the accessibility tree, and
browse-mode navigation then visits both. That is precisely the double announcement V2 of
`frontend-color-groups` removed. Merging keeps one element doing all three jobs: marker,
heading, focus target.

**SC 2.5.3 holds.** The visible text is `2`; the accessible name is `Color 2`, which contains
it.

### Focus after removing a colour

Removing a colour moves focus to **the heading at `max(0, removedIndex - 1)`** — the colour
before the one removed, or the first remaining colour when the first was removed.

Operator decision, with one edge case named that the rule as first stated did not cover. The
reasoning given was that a minimum of one foreground colour is enforced, so focus always has
somewhere to land. That holds. But removal is permitted at **any** index once two or more exist
(`src/Form/index.tsx:601-607`), so deleting the *first* colour leaves no colour before it.
`max(0, removedIndex - 1)` expresses both cases in one expression: the predecessor where one
exists, and otherwise the colour that has taken the removed position.

Focus lands on the **heading**, not on a control — so the user hears the colour they are now on
and the roving tab stop is where they expect it. The remove button they pressed has unmounted,
so leaving focus to fall to the document body is the failure this rule exists to prevent.

Renumbering follows: removing `Color 1` of three leaves `Color 1` and `Color 2`, and focus sits
on the new `Color 1`.

### The background heading stays invisible, and that is accepted

This module made the foreground headings visible — they became the circled numerals — while the
background's heading stayed `sr-only`, because the background has no numeral to show. The
asymmetry is created here, so the decision is recorded here.

**Consequence, reported by the operator after driving it:** a sighted VoiceOver user gets no
visible cursor on the background's heading. VoiceOver draws its cursor around an element's
rendered box, and an `sr-only` element is clipped to 1px. No CSS can fix it — VoiceOver's
browse cursor does not move DOM focus, so `focus:not-sr-only` and every `:focus` variant are
inert against it. The only fix would be rendering something visible there.

**Operator decision: keep the heading, accept the invisible cursor.** The reason is heading
navigation. With the background's `h3` present, screen-reader heading navigation walks every
colour uniformly — `Color`, `Color 1`, `Color 2`, `Color 3`. Without it the background becomes
the one colour reached a different way, through its card's `h2`. Consistency of the navigation
model was judged worth more than cursor visibility on one row.

Three alternatives were considered and rejected:

- **Deleting the background's `h3`** so its card `h2` names the section. Saves a step and removes
  the invisible element, but breaks the uniform `h3`-per-colour model above. This was the
  recommendation; the operator overruled it, correctly.
- **An empty circle, a bullet, or any placeholder glyph.** Arbitrary — a marker with nothing to
  mark.
- **A swatch of the background colour.** Duplicates the results panel and has no sensible
  rendering when the value is empty or invalid.

**Which population this serves, stated precisely because the distinction has been muddled in this
initiative before:** the `h3` serves **screen-reader** users through heading navigation. It does
**not** serve speech-input users, who target controls by visible label and reach the background's
channels by their accessible names instead. Do not cite voice control as a reason to keep it.

### Scoping the composite

Only the foreground list supplies a `CompositeRoot`. `ColorFields` always wraps its heading in a
`CompositeItem`, including for the background — **this is safe and is the documented behaviour**,
not a trick: `CompositeListContext`'s default value is inert by design
(`@base-ui/react/internals/composite/list/CompositeListContext.js`), whose source comment reads
"Items can render without a list ... so the defaults keep them inert: registrations are dropped
and guesses stay unresolved."

`ColorFields` therefore needs **no background-specific prop** and stays one component with one
structure; the conditional it uses is the `marker` one that already exists.

**The background must not get its own single-item `CompositeRoot`.** A composite containing one
item makes that item `tabindex="0"`, which would turn the background heading into a tab stop and
break Success Criterion 7 — a second extra stop, for a card with nothing to navigate between.

### What must not change

- **Within-colour tab order.** Once inside a colour, Tab moves through its channels and its
  remove button exactly as today.
- Every accessible name from `frontend-color-groups` V4 — `Color 2 channel lightness L`,
  `Color 2 hex`, `Remove Color 2`.
- Two screen-reader steps from a card heading to a channel input.
- No `role="grid"`, `role="row"` or `role="gridcell"` anywhere.
- `rgbaValues`, the response contract, and everything in `src/api`.

## Tech Stack

Inherits the repo: React 18, TypeScript strict, TanStack Form, shadcn on Base UI, Vitest with
React Testing Library, oxlint, Prettier. **No new dependency** — `CompositeRoot` and
`CompositeItem` come from `@base-ui/react@1.10.0`, already installed, on the
`./internals/composite` subpath.

**That subpath carries no stability guarantee.** It sits in the namespace Base UI uses for its
own shared machinery, beside `internals/noop` and `internals/TimeoutManager`. Confine the import
to one module and pin the version.

## Commands

```
Dev:        npm run dev
Test:       npm test
Typecheck:  npm run typecheck
Lint:       npx oxlint
Build:      npm run build
```

`npm run build` uploads sourcemaps to Sentry on every invocation. Run it once, at the end.

## Project Structure

```
src/Form/ColorFields.tsx            the merged heading/numeral, wrapped as a CompositeItem
src/Form/index.tsx                  the CompositeRoot around the foreground list
src/Form/colorNavigation.test.tsx   NEW
src/Form/colorGroups.test.tsx       the vacuous tabindex guard, retargeted
```

## Testing Strategy

React Testing Library with `user-event`, real keyboard events rather than `fireEvent`. Query by
accessible role and name. Never by CSS class — including the focus styling, which must be
asserted through `toHaveFocus`, not a class.

Required coverage:

- **One extra tab stop, invariant to colour count.** With three foreground colours, assert the
  full forward sequence: format select → three background channels → the roving heading →
  colour's channels → remove → add → submit → clear. Then repeat with **five** colours and
  assert the count grew by the inputs only, not by headings. This is the test that states the
  module's whole point, and the one that would have failed the operator's earlier model.
- **Tab walks colour to colour as today**: from colour 1's remove button the next stop is
  colour 2's first channel, not its heading. From the last colour's remove button, the add
  button.
- **Arrows move between headings**, do not wrap at either end, and `Home`/`End` reach the first
  and last colour.
- **Roving tabindex is real**: exactly one heading has `tabindex="0"` at any moment and the rest
  are `-1`, and the `0` follows arrow movement.
- **Arrow keys inside a channel input are untouched** — typing `255`, placing the caret
  mid-text, and pressing ArrowDown leaves focus and caret where they were. This is the guard
  against the module reaching into the inputs.
- **The background heading is inert**: it carries no `tabindex="0"`, never receives arrow
  focus, and arrowing up from `Color 1` stays on `Color 1`.
- **Focus is visible.** Assert the focused heading is not `sr-only` while focused — through
  computed visibility or the absence of the clipping class's effect, not by asserting the class
  name.
- **SC 2.5.3 on the numeral**: the heading's accessible name is `Color 2` and contains its
  visible `2`.
- **Focus after removal**, three cases: removing a middle colour focuses the one before it;
  removing the last focuses the new last; removing the **first** focuses the new first. Assert
  the heading has focus, not merely that something does — focus silently falling to
  `document.body` is the exact failure being prevented.
- Every `frontend-color-groups` V4 assertion still passes **unmodified**.

### The vacuous guard to retarget

`src/Form/colorGroups.test.tsx:453`, *"adds no tabindex and no grid roles to the colour
sections"*, iterates `screen.getAllByRole('group')`. V2 removed `role="group"` from the colour
wrappers, so that query now returns only shadcn `InputGroup` elements and the test asserts
nothing about colour sections. It passes vacuously today and would keep passing whatever this
module does.

Retarget it: keep the grid-role assertions, which are still meaningful, and replace the tabindex
sweep with the roving-tabindex assertion above. Do not simply delete it — the grid-role fence is
load-bearing.

Baseline: **295 tests across 19 files** on `main` at `0bd2e8c`.

## Code Style

Match the existing components. Annotate props; no `any`. No code comments.

## Boundaries

**Always**
- Run typecheck, tests, lint and build before committing, and confirm CI is green on the PR.
- Keep the `@base-ui/react/internals/composite` import confined to the two files above.

**Ask first**
- Any change to `src/components/ui`.
- Making the background colour participate in the composite.
- Binding any key inside a channel input.
- Changing within-colour tab order.

**Never**
- Push `main`, or force-push a branch with an open PR.
- Open, merge, or close a pull request unless explicitly asked for that action.
- Add `role="grid"`, `role="row"` or `role="gridcell"`.
- Put a focus target on anything other than the heading — it re-creates the double
  announcement V2 removed.
- Re-add `role="group"`, a `<fieldset>`, or an `sr-only` `<label>` for a channel.
- Use `any`, `@ts-ignore` or `@ts-expect-error`.
- Assert on CSS classes in tests, including focus styling.
- Weaken or skip a test to reach green.

## Success Criteria

1. One Tab reaches the colour list; arrows move between colours; the next Tab enters the
   focused colour's inputs.
2. Tab from a colour's last control reaches the next colour's first input, skipping its
   heading; from the last colour it leaves the list.
3. The list costs exactly one extra tab stop at three colours **and at five** — asserted at
   both.
4. Exactly one heading carries `tabindex="0"` at any moment.
5. The heading is the visible circled numeral for a foreground colour, fills on focus, and has
   a visible focus indicator.
6. Its accessible name is the full colour name and contains the visible numeral.
7. The background heading stays `sr-only` and inert, with `ColorFields` keeping one render path.
8. Arrow keys inside a channel input behave exactly as today.
9. Removing a colour moves focus to the heading at `max(0, removedIndex - 1)`, asserted for a
   middle colour, the last colour, and **the first colour** — the case the rule's plain reading
   misses.
10. Every `frontend-color-groups` V4 assertion passes unmodified; the vacuous tabindex guard is
    retargeted rather than deleted.
11. All four gates pass and CI is green. Test count 295 or higher.

## Out of Scope (Deferred)

- **Any composite over the channel inputs.** That was `frontend-grid-navigation`; it is
  superseded.
- **A row-level delete or reorder action.** The heading now being focusable would make one
  cheap, but it is not asked for.
- **Applying any of this to the background card**, which holds one colour and has nothing to
  navigate between.
- **`InputGroupAddon`'s unnamed `role="group"`** — still announcement noise, still a
  shadcn-level change.

## Open Questions

1. **Will `CompositeRoot` cooperate with the removal rule, or must focus be driven manually?**
   The behaviour is now decided — `max(0, removedIndex - 1)` — so this is a verification task
   rather than a design question. `CompositeRoot` re-validates its tab stop against
   `disabledIndices` only (`useCompositeRoot.js:124-136`), so expect to set focus explicitly
   after the list shrinks, in the same `onRemove` that already guards the minimum-one rule.
   Establish this before writing the component, not during.
2. **Does `loopFocus={false}` behave over headings as it did over rows?** The grid spike needed
   it in two places, to stop wrapping and to let events bubble to an ancestor handler. Expect to
   need it for the wrap case here; verify rather than assume.
