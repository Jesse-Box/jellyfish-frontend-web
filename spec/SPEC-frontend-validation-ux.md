# Spec: frontend-validation-ux — V1

Module id: `frontend-validation-ux`
Status: proposed
Initiative map: `../../jellyfish-backend/spec/capability-map-validation.md`
Depends on: `backend-color-ids`, `backend-validation-reporting`, `backend-format-metadata`

## Objective

Make a failed submission tell the user **which** colour is wrong and **why**, for every
colour that is wrong, in one pass.

Today a backend rejection lands in a single form-level alert as the API's own prose —
`Invalid foregroundColor format at index 1: burgundy` — naming a zero-based index against
inputs that carry no numbers. With several bad colours the user is told about one, fixes it,
resubmits, and is told about the next.

**Success looks like:** the user submits once, and each card shows which of its numbered
inputs failed and why.

## What was verified

- `src/api/colorFormat.ts` validates by shape: `/^[a-zA-Z]+$/` accepts any bare word as
  `named`, and a `rgb(` prefix accepts any `rgb(...)`. So `burgundy` and `rgb()` both pass
  locally and fail at the API. Realistic input, not contrived.
- Three distinct errors are reachable per foreground input and four for the background, from
  two layers. The premise that per-input messages would be repetitive does not hold — a
  per-input message says which of several things is wrong with *that* input.
- `src/Form/index.tsx:312` keys the foreground list by array index while supporting removal,
  so entry identity shifts under React when an entry is removed.

## Behaviour

### Numbering

Foreground inputs are numbered **from 1**, in display order. The background is not numbered;
there is only one.

Numbering is **presentation only**. Identity is the `id` sent with each colour and echoed in
errors; position is the backend's zero-based `index`. The UI never shows a raw `index` and
never derives identity from a number.

The number must be part of each input's accessible name, not decoration — a user relying on
a screen reader has to hear which input an error refers to.

### Error placement

One alert above each card:

- **Background card** — its own errors.
- **Foreground card** — one alert naming each failing input by number and its reason.

A foreground alert covering several failures lists them, one line per failing input. Errors
belonging to no single input — a network failure, a missing format — stay in the existing
form-level alert above both cards.

Each failing input is also marked (`aria-invalid`), so the alert and the field agree.

### Consuming the backend

- **Errors**: read the `errors` array. Match each entry to an input by `id`, falling back to
  `index` when absent. Never parse the prose in `error`.
- **Stable ids**: generate one per foreground entry, send them, and use them as React keys —
  which also fixes the index-keying problem above.
- **Format metadata**: fetch `GET /api/formats/` on mount and drive the selector's options,
  labels and placeholder examples from it. That request is also the Render warm-up.

### When the metadata fetch fails

The selector must still render. Ship the current hardcoded list as a build-time fallback and
reconcile when the fetch lands. A cold-starting backend can take 30 seconds and the form
cannot wait on it.

**Do not block submission on the fetch.** The backend validates regardless; a user who knows
the format should be able to proceed.

### Client-side validation stays as it is

`src/api/colorFormat.ts` keeps its shape-based checks unchanged. It catches empty and
obviously-wrong input without a round trip, and the backend catches the rest precisely. The
rules are deliberately not duplicated — the backend cannot export executable validation,
because it validates by attempting the parse.

## Tech Stack

Inherits the repo: React 18, TypeScript strict, TanStack Form, shadcn on Base UI, Vitest with
React Testing Library, oxlint, Prettier.

## Commands

```
Dev:        npm run dev
Test:       npm test
Typecheck:  npm run typecheck
Lint:       npx oxlint
Build:      npm run build
```

## Testing Strategy

React Testing Library, querying by accessible role and name. Stub the network; never call the
real API.

Required coverage:
- Submitting with foreground 2 invalid shows an alert on the foreground card naming input 2.
- **Several invalid foregrounds are all named in one submission** — the regression test for
  sequential reveal.
- A background error and foreground errors appear on their own cards simultaneously.
- Errors match by `id`, proven by a response whose `errors` are out of positional order.
- Removing a failing input does not move another input's error — the test that justifies ids.
- Each input's number is part of its accessible name.
- Failing inputs carry `aria-invalid`; passing ones do not.
- A network failure still renders in the form-level alert, not on a card.
- The selector renders from fetched metadata, and still renders from the fallback when the
  fetch fails.
- Submission is possible while the metadata fetch is pending.
- No test asserts on the prose of `error`.

## Boundaries

**Always**
- Run typecheck, tests, lint and build before committing. Baseline: 72 tests.
- Send a stable id per foreground entry and use it as the React key.
- Keep numbering as presentation, distinct from `id` and `index`.

**Ask first**
- Changing `src/api/colorFormat.ts`'s validation rules.
- Blocking submission on the metadata fetch.
- Removing the hardcoded fallback list.
- Any change to the layout beyond adding numbers and card-level alerts.

**Never**
- Push `main`, or force-push a branch with an open PR.
- Open, merge, or close a pull request.
- Parse the prose of `error` to work out which field failed.
- Show a raw zero-based index to the user.
- Use `any`, `@ts-ignore` or `@ts-expect-error`.
- Assert on CSS classes in tests.
- Weaken or skip a test to reach green.

## Success Criteria

1. Foreground inputs are numbered from 1, in each input's accessible name.
2. Several invalid foregrounds are all named in one submission.
3. Background and foreground errors render on their own cards simultaneously.
4. Errors match by `id`, proven with an out-of-order response.
5. Removing a failing input leaves other inputs' errors attached correctly.
6. Failing inputs carry `aria-invalid`.
7. Errors with no single input stay in the form-level alert.
8. The selector renders from metadata, and from the fallback when the fetch fails.
9. Submission works while the fetch is pending.
10. All four gates pass.
11. Committed and pushed. No PR opened.

## Out of Scope (Deferred)

- Duplicating the backend's validation client-side, including the 148 named colours.
- Inline per-input messages beneath each field. The operator chose grouped card-level alerts;
  this is the alternative that was considered and declined.
- Live validation as the user types. Blocking-on-submit is preserved.
- Any redesign beyond numbers and card-level alerts.
