# Spec: frontend-component-library — V1

Module id: `frontend-component-library` (see `capability-map.md`)
Status: proposed
Depends on: `frontend-tooling-foundation`

## Objective

Replace the eleven hand-rolled component directories with shadcn components built on Base UI
and Tailwind, so the project stops maintaining its own primitives.

The clearest evidence that this is worth doing is `src/Button/props.jsx:66-80`:
`validateSharedProps` is a hand-written runtime prop validator that `console.warn`s on an
invalid `variant` or `size`. It is a substitute, built by hand, for what the type checker
introduced by the previous module does at compile time. Alongside it sit three `cva`
definitions totalling over 230 lines in `src/Button/variants.jsx`, plus separate variant
files for Alert and Input.

**Success looks like:** the app renders the same screen through shadcn components, with no
bespoke variant or prop-validation code left in `src/`.

## Behaviour

### Component inventory

Every current component and its disposition. Confirm each mapping against the current
official shadcn documentation before building — component names and availability change.

| Current | Files | Disposition |
|---|---|---|
| `Button` | `index`, `text`, `icon`, `props`, `variants` | shadcn `button`. `IconButton` becomes `size="icon"`. `props.jsx` deleted outright — types replace it. |
| `Input` | `index`, `variants` | shadcn `input` |
| `Alert` | `index`, `variants` | shadcn `alert` |
| `Section` | `index`, `header`, `body` | shadcn `card` — header/body map to card header and content |
| `InputGroup` | `index` | Composed locally from shadcn `input` + `label` + `button`; keep as an app component, not a primitive |
| `SwatchPair`, `Swatch` | `index`, `swatch` | App components, rewritten in TS. No shadcn equivalent — they are domain UI. |
| `EmptyState` | `index` | App component, rewritten in TS |
| `Results` | `index` | App component, rewritten in TS |
| `Form` | `index` | **Structure only** here. Its state and validation are `frontend-form-handling`'s job; this module may re-render it with new components but must not change its validation logic. |
| `App` | `App.jsx` | Layout retained; `Sentry.withErrorBoundary` wrapper and its fallback preserved exactly |

### What must be deleted, not ported

- `src/Button/props.jsx` in full, including `ButtonProps`, `buttonIconProps`, `buttonProps`
  and `validateSharedProps`. Runtime `console.warn` prop checking is replaced by types.
- All `variants.jsx` files — `Button`, `Alert`, `Input`. shadcn carries its own variants.
- `class-variance-authority` and `clsx` stay as dependencies **only if** shadcn's own
  generated components require them, which they typically do via a `cn` helper. Check what
  the CLI actually emits; do not remove a dependency shadcn depends on, and do not keep one
  nothing imports.

### Layout and appearance

Keep the existing layout: header with title and tagline, a `lg:w-80` form sidebar, a results
panel, and the responsive swatch grid. Components adopt shadcn defaults; do not restyle them
to reproduce the current hand-rolled appearance.

The results preview panel paints its own background from the response
(`src/Results/index.jsx:22-29`). That behaviour is kept — it is the app's whole point.

### Response field names

`src/Results` consumes `result.original`, never `result.originalHex`. The branch this work
starts from already fixes that; the rewrite must not reintroduce it. With the typed
`ColorResult` from the previous module, reading a nonexistent field is now a compile error,
which is the real fix.

The `SwatchPair` prop is `original`, not `originalHex` — the value carries whatever format
the user submitted and is frequently not hex.

## Testing Strategy

React Testing Library, colocated `*.test.tsx`.

Query by accessible role and name. Never by CSS class — shadcn's classes are not our
contract and will change under us.

Required coverage:
- Each app component renders: `SwatchPair`, `Swatch`, `EmptyState`, `Results`, `InputGroup`.
- `Results` renders one `SwatchPair` per entry in `results`, with the original value shown as
  its label.
- `Results` renders `EmptyState` when `response` is null.
- `Results` paints the preview background from `response.backgroundColor`.
- **A regression test for the `originalHex` class of bug**: given a realistic response, the
  original swatch's accessible label is the submitted colour string and is not empty. This is
  the test whose absence let the bug ship.
- `App` still renders inside the Sentry error boundary, and the fallback renders on a thrown
  error.

Do not test shadcn's own internals — that a `button` is clickable is shadcn's concern.

## Boundaries

**Always**
- Run `npm run typecheck`, `npm run test` and `npm run build` before committing.
- Verify shadcn component names and CLI usage against current official documentation.
- Keep the layout structure and the Sentry error boundary.

**Ask first**
- Removing `class-variance-authority` or `clsx`.
- Any change to layout structure or to the header's content.
- Adding a shadcn component not in the inventory above.
- Changing `src/Form`'s validation logic — that belongs to the next module.

**Never**
- Push `main`, or force-push a branch with an open PR.
- Open, merge, or close a pull request.
- Reintroduce `originalHex`, or any runtime prop validation.
- Use `any`, `@ts-ignore` or `@ts-expect-error`.
- Assert on CSS classes in tests.
- Delete or skip a test to reach green.

## Success Criteria

1. No `variants.jsx` and no `src/Button/props.jsx` remain; `validateSharedProps` is gone.
2. Button, Input, Alert and Section render through shadcn components.
3. `InputGroup`, `SwatchPair`, `Swatch`, `EmptyState` and `Results` are TS app components.
4. Layout structure and the Sentry error boundary are unchanged.
5. The regression test for the original swatch's label passes.
6. `npm run typecheck`, `npm run test` and `npm run build` all pass.
7. The app renders and a submission still produces swatches end to end.
8. Committed and pushed. No PR opened.

## Out of Scope (Deferred)

- **Form state and validation** — `frontend-form-handling`.
- **The format selector** — `frontend-format-selector`.
- **Redesign.** Layout and visual language stay as they are.
- **Dark mode.** shadcn makes it cheap; it is still a new feature.
- **Accessibility audit.** Base UI improves the baseline, but auditing is its own work.
