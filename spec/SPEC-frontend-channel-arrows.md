# Spec: frontend-channel-arrows — V1

Module id: `frontend-channel-arrows` (see `capability-map-keyboard-access.md`)
Status: approved
Depends on: `frontend-color-navigation`, **built on the same branch** — operator decision, so
that one complete solution ships rather than two halves
Amends: `SPEC-frontend-color-navigation.md:66-68`, narrowing its "no key is bound inside a text
input" property

## Objective

Make the colour-to-colour fast path available **from wherever the user already is**, instead of
only from the headings.

**Success looks like:** from any channel input, one ArrowDown reaches the same channel in the
next colour; from the last colour, one ArrowDown reaches the add button.

## Why, with the arithmetic that justifies it

`frontend-color-navigation` put the fast path on the headings. Reaching it from inside a colour
still costs a round trip — Shift+Tab back to the heading, arrow, Tab in. And reaching the add
button from inside the last colour costs a Tab traversal whose length the operator measured and
which this spec's predecessor misstated.

**The add button is not "one forward tab" away in the realistic case.** That claim describes
`src/Form/formActions.test.tsx:53` only, which runs with no format chosen and one colour, so
there is a single input and no remove button. Its sibling at `:64`, with three rgb colours,
asserts that Tab from the last input lands on **`Remove Color 3`** — not the add button.

| Starting point, rgb, three colours | Tab presses to reach Add |
|---|---|
| Colour 3's `B` channel | 2 — remove, then Add |
| Colour 3's `R` channel | 4 — G, B, remove, Add |
| Colour 2's `G` channel | 6 |

With this module every one of those is **one ArrowDown**.

| Move | Before | After |
|---|---|---|
| Colour 2's green -> colour 3's green | Shift+Tab, Arrow, Tab | **ArrowDown** |
| Last colour's blue -> Add | Tab x2 | **ArrowDown** |
| Add -> last colour | ArrowUp | ArrowUp, unchanged |

## Behaviour

### Vertical movement preserves the column

From a channel input, ArrowDown and ArrowUp move to **the same position in the next or previous
colour's row** — green to green, not green to the next heading and not green to the next row's
first field.

This is well defined because every foreground row is structurally identical: all colours share
the one declared `colorFormat`, so all rows have the same channel count, and the remove button
is present or absent list-wide via `entries.length > 1` (`src/Form/index.tsx:618-621`). The
remove button is a position like any other: ArrowDown from colour 2's remove button reaches
colour 3's remove button.

Column preservation is the whole value: it is what lets the operator walk one channel down every
colour, which is the real workflow when one component of several colours is wrong.

### The ends of the column

| From | Key | Destination |
|---|---|---|
| Last colour's input or remove button | `ArrowDown` | the add button — the same escape the headings already use |
| First colour's input or remove button | `ArrowUp` | that colour's own heading |
| Add button | `ArrowUp` | the last colour's heading — **unchanged** from `frontend-color-navigation` |
| A heading | `ArrowUp` / `ArrowDown` | unchanged — heading to heading, with the existing escape at the last |

**The asymmetry at the add button is deliberate.** Descending into Add can come from several
places; ascending from it always lands on the last colour's heading. It is a funnel, not a
remembered position, because remembering would reintroduce exactly the entry-point state that
`frontend-color-navigation` had to fix. Record it rather than "improving" it.

**ArrowUp from the first colour reaches its heading** rather than dead-ending, so there is always
a way up and out of the input column into the roving heading column. Nothing wraps, in either
column.

### The implementation constraint that decides this module

**Our handler must run before Base UI's and stop the event.** The channel inputs are not
composite items, but they sit inside the `CompositeRoot`'s subtree, so their keydown events
bubble to the root. The root applies a caret guard — verified in the earlier grid spike and
readable at `@base-ui/react/internals/composite/root/useCompositeRoot.js:164-181` — which returns
arrow keys to the browser unless the caret sits at a text boundary. With `orientation="vertical"`
the forward and backward keys resolve to ArrowDown and ArrowUp, so a bubbled ArrowDown is
swallowed whenever the caret is not at the end of the value.

So the input's own `onKeyDown` must `preventDefault()` **and `stopPropagation()`** on ArrowUp and
ArrowDown, so the root's handler never sees them and the caret guard never applies.

**The guard test is the caret AT THE END of the value, not mid-value.** An earlier draft of this
spec nominated the mid-value case and called it "the single most likely thing to be got wrong".
That was wrong, and measured: with `stopPropagation` removed, **the mid-value case still
passes**. Tracing `useCompositeRoot.js:173-176` with `orientation="vertical"`, where `forwardKey`
is ArrowDown and `backwardKey` is ArrowUp:

| Caret | Guard behaviour | Without `stopPropagation` |
|---|---|---|
| Short of the end | check 2 returns early — the root does nothing | **Safe.** Our move stands unopposed |
| **At the end** | check 2 falls through, check 3 is skipped since `key === forwardKey` | **Broken.** The root navigates and moves focus to a *heading* on top of our move |

Swallowed means the root does nothing, which is precisely when our handler wins anyway. The
danger is where the guard *passes*. And the end of the value is the commonest caret position in
this module's own workflow — it is where the caret sits the moment a channel has been typed.

Cover every position (`0`, mid-value, end) rather than one, and name the end-of-value test for
the mechanism so the next reader is not misled.

### Why this is safe for vertical keys and would not be for horizontal

**ArrowUp and ArrowDown do not move the caret in a single-line `<input>`**; ArrowLeft and
ArrowRight do. That asymmetry is the entire licence for this module. Horizontal keys stay
untouched and unbound, exactly as today, and Base UI's caret guard continues to arbitrate them
for the headings' composite.

This **narrows** `SPEC-frontend-color-navigation.md:66-68`, which states "No key is bound inside
a text input" as a safety property. The property becomes: **no *horizontal* key is bound inside a
text input, and no key that moves the caret.** That is a deliberate narrowing with a stated
reason, not a relaxation — do not let it drift further.

### Text selection on arrival

`useCompositeRoot` calls `setSelectionRange(0, value.length)` on any native input that receives
focus inside the root — measured at `0..3` for a value of `255`. This already happens today when
tabbing from a heading into a channel; this module makes it happen on every vertical move.

**Treated as a feature and recorded as a decision.** Walking a column to overwrite one channel
per colour is the workflow this module exists for, and arriving with the value selected means
typing replaces it. If it proves irritating in use, the fix is local — clear the selection in the
same handler that moved focus — but it is not pre-emptively suppressed.

### What must not change

- Tab order, in full. Every input and the add button stay exactly as tabbable as they are now.
  This module adds no tab stop and removes none.
- The headings' composite, the entry reset, `loopFocus={false}`, Home/End, and removal focusing
  `max(0, removedIndex - 1)`.
- The add button's permanent `tabindex="0"`. It is still **not** a composite item — see
  `frontend-color-navigation`'s reasoning, which this module does not revisit.
- Every accessible name, the circled numeral, and the two-screen-reader-step result.
- Horizontal arrow behaviour inside inputs, including paste distribution.

## Tech Stack

Inherits the repo. **No new dependency.** No new Base UI import — this module adds plain React
`onKeyDown` handlers and reuses the heading refs `frontend-color-navigation` already maintains.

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
src/Form/ColorFields.tsx             the per-input onKeyDown
src/Form/index.tsx                   the column resolver and the end-of-column destinations
src/Form/channelArrows.test.tsx      NEW
```

**The seam between the two files is a new optional prop** — `onColumnMove?: (direction: number,
control: HTMLElement) => void`. `ColorFields` calls it; `index.tsx` resolves the destination from
the DOM. The background does not pass it, exactly as it does not pass `marker`, so
`src/Form/colorGroups.test.tsx:393`'s structural-identity assertion still holds.

## Testing Strategy

React Testing Library with `user-event`, real keyboard events. Query by accessible role and
name. Never by CSS class.

Required coverage:

- **The caret guard does not bite.** Type `255` into colour 1's green, place the caret at
  position 1, press ArrowDown, and assert focus moved to colour 2's green. Repeat with the caret
  at 0 and at the end. **This is the test that proves the `stopPropagation` is right**, and the
  grid spike is the evidence it would otherwise fail.
- **The column is preserved** across all three channels and the remove button, for a
  three-colour rgb list, in both directions.
- **Ends of the column**: ArrowDown from the last colour's blue reaches the add button;
  ArrowUp from colour 1's green reaches colour 1's heading; nothing wraps in either direction.
- **ArrowUp from the add button still reaches the last heading**, unchanged.
- **Horizontal keys are untouched**: ArrowRight with the caret mid-value still moves the caret
  and does not change focus; ArrowLeft likewise. Drive this with a real value, not an empty
  input.
- **Tab order is byte-identical** to `frontend-color-navigation`'s: re-run its full forward
  sequence assertion, unmodified, and assert the stop count is unchanged.
- **Every `frontend-color-navigation` and `frontend-color-groups` assertion passes unmodified.**
- One colour only: vertical arrows in its inputs reach its heading upward and the add button
  downward, with no row to move to.

Mutation-check the caret-guard test and the column-preservation test.

Baseline: **319 tests across 20 files** at `7ed990b`, the head of the shared branch.

## Code Style

Match the existing components. Annotate props; no `any`. No code comments.

## Boundaries

**Always**
- Run all four gates and confirm CI is green on the PR.
- Keep the handler on the input, not on the composite root — the point is to intercept before
  the root sees the event.

**Ask first**
- Binding any horizontal key inside an input.
- Suppressing the select-on-arrival behaviour.
- Making the add button a composite item.
- Any change to tab order or tab-stop count.

**Never**
- Push `main`, or force-push a branch with an open PR.
- Open, merge, or close a pull request unless explicitly asked for that action.
- Bind ArrowLeft or ArrowRight inside a channel input. They move the caret; that is the
  distinction this entire module rests on.
- Let a bubbled arrow key reach `useCompositeRoot`'s caret guard.
- Add `role="grid"`, `role="row"` or `role="gridcell"`.
- Use `any`, `@ts-ignore` or `@ts-expect-error`.
- Assert on CSS classes in tests.
- Weaken or skip a test to reach green.

## Success Criteria

1. From any channel input, ArrowDown and ArrowUp move to the same position in the adjacent
   colour's row, including the remove button as a position.
2. Movement works with the caret anywhere in the value, proven at position 0, mid-value and at
   the end.
3. ArrowDown from the last colour reaches the add button; ArrowUp from the first colour reaches
   its own heading; nothing wraps.
4. ArrowUp from the add button still reaches the last colour's heading.
5. Horizontal arrow keys inside inputs are unchanged, proven with a non-empty value.
6. Tab order and tab-stop count are unchanged, asserted by re-running the predecessor's
   sequence test unmodified.
7. No new dependency and no new Base UI import.
8. All four gates pass and CI is green.

## Out of Scope (Deferred)

- **Horizontal arrow navigation between channels.** They move the caret; Base UI already
  arbitrates them for the headings. Not this module, probably not ever.
- **Moving or duplicating the add button**, and making it a composite item. Both were assessed
  and rejected under `frontend-color-navigation`; the reasoning stands.
- **Vertical movement into or out of the background card.** It holds one colour and is a
  separate card; crossing that boundary with an arrow key has no obvious meaning.
- **Remembering a per-column position** when leaving and re-entering. That is the entry-point
  state the predecessor had to remove.

## Does this supersede the heading column?

Raised by the operator, and substantially right. Under
`SPEC-frontend-color-navigation.md`'s Reading A the roving heading never reduced the Tab
traversal — it added a stop. Its navigational job is largely subsumed by this module, which
provides the same movement from where the user already is.

**What the heading column still carries, and why it stays for now:**

- **`Home` / `End`.** They cannot be bound inside a text input — they move the caret. Jumping to
  the first or last colour therefore exists only at heading level. At ten colours that is one
  press against ten.
- **Orientation on entry.** Tab into the list lands on `Color 1` and announces it. Without a
  focusable heading, Tab lands silently in an input.
- **A non-editable place to stand** while surveying the list.

Against it: one tab stop, roughly 63 lines, the entry-reset state, and the `internals/composite`
dependency.

**Decision: keep it, and let real use settle it.** Removing the composite later is a clean
subtraction — the headings revert to `sr-only`, the arrows keep working from the inputs, and the
tab-stop count drops back. Adding it back is not clean. So the reversible direction is to keep it
and measure, not to delete it now on an argument.

## Open Questions

Both were answered during implementation and are kept here rather than deleted, because the
second one's phrasing was wrong in a way that would have buried a real defect.

1. **Does `stopPropagation` on the input interfere with anything else the root does?** **No.**
   It stops only that `keydown`; the entry reset is an `onBlur` and the highlighted index tracks
   `onFocus`, neither reachable from a keydown. Verified rather than reasoned — the entry reset,
   removal focus, and Home/End were each exercised *after* a vertical move from an input, and all
   three still behave.

2. **Does the heading composite's `highlightedIndex` stay coherent after a vertical move from an
   input?** **No — and it was already incoherent before this module, so it is fixed here.** This
   spec's original phrasing claimed the user "will reach colour 3's heading by DOM order
   regardless". **That is false**: DOM order is irrelevant when a heading carries
   `tabindex="-1"`, because Tab and Shift+Tab skip it outright. Probed against `7ed990b`, a user
   standing in colour 3's inputs could not Shift+Tab to colour 3's own heading — focus skipped
   past it into colour 2.

   The fix is one line: set the highlighted index to the destination row after a vertical move.
   Doing so while an input holds focus does not steal focus, because `CompositeRoot` moves DOM
   focus only inside its own keydown handler and otherwise uses `highlightedIndex` solely to
   compute each item's `tabIndex`.

   **The lesson worth keeping:** a question phrased with its own answer embedded invites the
   embedded answer. "Establish whether that is observable" was a fair ask; "they will reach it by
   DOM order regardless" was not.
