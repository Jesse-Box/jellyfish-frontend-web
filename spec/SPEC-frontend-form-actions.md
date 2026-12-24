# Spec: frontend-form-actions — V1

Module id: `frontend-form-actions` (see `capability-map-ergonomics.md`)
Status: proposed
Depends on: nothing. First in the build order.

## Objective

Make adding a foreground colour reachable without a pointer, and give the form a way to
start over.

**Success looks like:** from the last foreground input, one forward tab reaches the add
button; and one control empties the form.

## What is wrong today

**The add button is in the wrong place for keyboard use.** It sits in the foreground card's
`CardAction` — the card *header*. From the last foreground input it is **backwards** in tab
order, so reaching it means shift-tabbing past every input above it. The operator described
needing "the mouse, or tab, potentially multiple times"; it is worse than that, because
forward tabbing never reaches it at all without wrapping the whole document.

**Nothing clears the form.** There is no reset of any kind.

## Behaviour

### Button order

Below the cards, in this order:

1. **Add foreground colour** — moved out of the card header entirely, not duplicated.
2. **Create Transparent Colors** — the existing submit, unchanged.
3. **Clear** — new.

The add button keeps its accessible name (`Add foreground color`) and its `type="button"`, so
it cannot submit the form.

### Clear

Resets the background field, the foreground list back to a single empty row, the format
selector to unset, and every validation and submission error.

**It does not clear the results panel.** Swatches the user may still be reading are not
discarded; there is no undo.

It is `type="button"`, and its accessible name says what it clears rather than just "Clear".
Visually subordinate to the submit button — this is a destructive action next to the primary
one, and it must not read as the thing to press.

### What must keep working

- Foreground numbering stays 1-based in display order, including after a clear.
- The minimum-one-foreground rule holds: clear leaves one empty row, not zero.
- Submission still disables and reads `Sending...` while in flight.
- Per-card error alerts and `aria-invalid` keep behaving as they do today.

## Tech Stack

Inherits the repo: React 18, TypeScript strict, TanStack Form, shadcn on Base UI, Vitest with
React Testing Library, oxlint, Prettier. No new dependency.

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
src/Form/index.tsx          buttons moved and the clear action added
src/Form/formActions.test.tsx   NEW
```

## Testing Strategy

React Testing Library with `user-event`, querying by accessible role and name.

Required coverage:
- **Tab order**: from the last foreground input, the next tab stop is the add button. Assert
  the order rather than the mere presence of the button — presence is what passes today while
  the button sits in the header.
- Adding still appends a row, and the new row is numbered next in sequence.
- Clear empties the background, reduces the foreground list to one empty row, and unsets the
  format.
- Clear does **not** empty the results panel: with results rendered, they survive.
- Clear removes existing validation errors and any submission error.
- Neither the add nor the clear button submits the form — `onSubmit` is not called.
- The add button is absent from the card header.

## Code Style

Match the existing component. Annotate props; no `any`.

## Boundaries

**Always**
- Run typecheck, tests, lint and build before committing. Baseline: 95 tests.
- Keep the add button's existing accessible name.
- Keep both new controls `type="button"`.

**Ask first**
- Any change to the submit button's wording, position or styling.
- Clearing the results panel.
- Changing the minimum-one-foreground rule.

**Never**
- Push `main`, or force-push a branch with an open PR.
- Open, merge, or close a pull request.
- Duplicate the add button in two places.
- Use `any`, `@ts-ignore` or `@ts-expect-error`.
- Assert on CSS classes in tests.
- Weaken or skip a test to reach green.

## Success Criteria

1. The add button sits above the submit button and is gone from the card header.
2. From the last foreground input, one forward tab reaches it — asserted as an order, not a
   presence.
3. Clear resets the background, the foreground list to one empty row, the format selector and
   all errors.
4. Clear leaves the results panel intact.
5. Neither new control submits the form.
6. Numbering and the minimum-one rule still hold after a clear.
7. All four gates pass.
8. Committed and pushed. No PR opened.

## Out of Scope (Deferred)

- **Adding a row on Enter in the last field.** Considered and not chosen; moving the button
  was the requested fix.
- **A confirmation step before clearing.** One control, one action.
- Anything in `frontend-structured-input`.
