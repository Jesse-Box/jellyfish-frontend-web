# Capability Map: Keyboard Access

Status: proposed

One complaint from the operator: tabbing through every channel of every foreground colour is
tedious once several colours are in view. Investigation split it into two capabilities that
ship and verify separately, because the markup half is cheap and settled while the keyboard
half is neither.

| Module id | Responsibility | Depends on |
|---|---|---|
| `frontend-color-groups` | Each colour is a named, heading-addressable section, reachable by the navigation screen readers already provide. No keyboard behaviour changes. | — |
| ~~`frontend-grid-navigation`~~ | **Superseded, never built.** A grid model over the channel inputs. | — |
| `frontend-color-navigation` | A roving tab stop across the per-colour headings, so one Tab reaches the colour list and arrows move between colours. | `frontend-color-groups` |
| `frontend-channel-arrows` | The same vertical movement from inside the channel inputs, column-preserving, so the fast path is available where the user already is. | `frontend-color-navigation` |

`frontend-color-groups` shipped — V4, `main` at `c573bb4`.

**`frontend-grid-navigation` was superseded before it was ever specified**, and the reason is
recorded below rather than lost: its premise was that the channel *inputs* should form a grid.
The operator drove the spike that proved those mechanics and reported no improvement, which
reframed the problem. Navigating *within* a colour turned out not to be the pain — the markup
work already reduced a channel input to two screen-reader steps. The pain is navigating
*between* colours. `frontend-color-navigation` targets that instead, and it is a much smaller
change: a roving tab stop over four or five sibling headings, with no grid roles, no caret
guard, and no composite over text inputs at all.

The spike branch `spike/grid-navigation` (`bd9d9e4`) has been **deleted**. Its findings are
recorded in this document; its two files were archived outside the repo. Do not chase the SHA.

**Build order:** `frontend-color-groups` (shipped) -> `frontend-color-navigation` ->
`frontend-channel-arrows`

`frontend-channel-arrows` is strictly additive and must follow, not accompany,
`frontend-color-navigation`: it edits the same handlers, and its dead-end problem at the bottom
of the input column is only solvable once the terminal escape to the add button exists.

## Why the add button stays where it is

Three ways of reaching it were assessed and two rejected, recorded here because the question
recurs and the answers are not obvious.

- **Moving it above the list** reverts `SPEC-frontend-form-actions.md`, whose whole purpose was
  getting it out of the card header because "from the last foreground input it is **backwards**
  in tab order". Rejected.
- **Making it a composite item** — whether below the list or rendered in the leading column
  beside the last colour — puts its `tabindex` under roving management, so it becomes `-1`
  whenever a heading holds focus and Tab skips it entirely. That is worse for Tab users than the
  two-to-four stops they pay today. Rejected.
- **A terminal escape**, which is what shipped: the button keeps a permanent `tabindex="0"` for
  Tab users while a handler gives arrow users a path to it. It is the only construct that serves
  both populations rather than choosing one.

A related idea — rendering the add button in place of the **last** colour's numeral — was
proposed and dropped: the numeral *is* the heading, so the last colour would lose its accessible
name and its place in the roving column, and the casualty would always be the newest colour.

The dependency is structural, not stylistic. The navigation module attaches to the per-colour
wrapper elements the grouping module introduces — and whichever way it goes, it needs them to
exist first. A roving tabindex hangs its tab stop on them as they are; grid semantics add
`role="row"` to an element that already exists with its name already supplied by a heading.
Building navigation first means inventing those elements twice.

**V2 of `frontend-color-groups` removed `role="group"`** after VoiceOver testing showed it cost
a navigation step while buying no jump target. The wrapper `<div>` remains, so nothing this
module needs was lost — and the roving-tabindex-without-grid-roles path never wanted a role on
that element anyway.

Splitting here is also what keeps the first module honest: `frontend-color-groups` makes no
keyboard promise, so it can ship while the keyboard model is still being argued.

## Why the keyboard half is not specified yet

A spike on `spike/grid-navigation` (`bd9d9e4`) proved the mechanics work on Base UI's
composite primitives — nesting, row-level arrows, descend and ascend, single tab stop, ten
passing tests. The operator then drove that spike and reported no improvement. The mechanism
is therefore not the open question; the interaction model is. Specifying it before that is
settled would be guessing.

**Leading candidate: a roving tabindex without grid roles.** Grid roles are not required to
make arrow keys work — `CompositeRoot` manages a roving tab stop regardless of what role its
items carry. Taking that path keeps `frontend-color-groups`' markup intact rather than
replacing `role="group"` with `role="row"`, and avoids flipping screen readers into
application mode over the region. The cost is that AT users lose the table-navigation commands
(`Ctrl+Alt+arrows` in JAWS and NVDA) that only a real grid provides. Not yet decided.

Two findings constrain whatever model is chosen, and both were verified rather than read:

- **The caret guard.** Base UI returns arrow keys to the browser whenever focus is in a text
  input and the caret is not at a text boundary
  (`@base-ui/react/internals/composite/root/useCompositeRoot.js:164-181`). With
  `orientation: 'both'` the forward and backward keys resolve to ArrowRight and ArrowLeft, so
  **both** guards fire for ArrowUp and ArrowDown and the key passes only when the caret is at
  position 0 and at end-of-text simultaneously — that is, only in an empty input. Any model
  with vertical arrow movement needs an explicit handler; `gridNavigation` alone does not
  deliver it.
- **Focus after row removal is unproven.** The remove button lives inside the row that
  disappears, and `CompositeRoot` re-validates its tab stop against `disabledIndices` only
  (`useCompositeRoot.js:124-136`). Nobody has tested it. It is the next spike question, not a
  detail.

## Decisions carried by both modules

- **Two populations, two mechanisms, one markup.** Screen reader users already have `F`, `E`,
  the forms list and heading navigation; sighted keyboard, switch and voice users have none of
  those. The grouping module serves the first population through navigation their software
  already provides. The navigation module serves the second. Making both populations use one
  mechanism would mean removing the first group's better affordances to match the second's
  worse one.
- **`role="grid"` is a keyboard promise.** APG expects every cell of a grid to be focusable,
  and a screen reader flips to application mode over the region, where it "hears only
  focusable elements and content that labels focusable elements". Grid roles therefore belong
  with the composite that keeps that promise, and are deliberately held back from
  `frontend-color-groups` — which is also what keeps the roving-tabindex-without-grid-roles
  path open rather than pre-deciding it.
- **Base UI over react-aria**, if and when navigation is built. `CompositeRoot`,
  `CompositeItem` and `gridNavigation` already ship in the installed `@base-ui/react@1.10.0`,
  on the public `./internals/composite` subpath. react-aria costs roughly 35-45 KB min+gzip, a
  second focus stack, and `useGridList` requires react-stately's collection model, which the
  foreground list cannot adopt without leaving the `form.Field mode="array"` rendering it uses
  today (`src/Form/index.tsx:474-624`).
- **`./internals/composite` carries no stability guarantee.** It resolves cleanly through the
  export map, but it sits in the namespace Base UI uses for its own shared machinery, beside
  `internals/noop` and `internals/TimeoutManager`. Confine it to one module and pin the
  version.

## Deferred

- **A row-level delete or reorder action.** The only thing that would justify a resting
  row-focus state. Not asked for.
- **Applying any of this to the results panel.** `src/Results` and `src/SwatchPair` render
  output, not inputs, and were not part of the complaint.
