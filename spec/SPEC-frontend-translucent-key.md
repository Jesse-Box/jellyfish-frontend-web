# Spec: frontend-translucent-key — V1

Module id: `frontend-translucent-key`
Status: approved
Initiative map: `../../jellyfish-backend/spec/capability-map-translucent-key.md`
Depends on: `backend-translucent-key` — **must ship first**

## Objective

Read the renamed response key. The backend now sends `translucent` where it sent `rgba`.

**Success looks like:** the translucent swatch renders and is labelled exactly as it is today,
reading `translucent` from the response.

This is a rename across five source lines. No behaviour, no markup, no styling changes.

## What this is not

**Not a redesign, and not an accessibility change.** `frontend-color-groups` has shipped and
its naming scheme — `Color 2 channel lightness L`, the per-colour `h3`, two screen-reader steps
— stays exactly as it is. Nothing in this module touches `src/Form`.

## Confirmed evidence

Verified on `main` at `c573bb4`:

| Site | What it does |
|---|---|
| `src/api/types.ts:4` | `rgba: string;` on `ColorResult` |
| `src/Results/index.tsx:56` | `rgba={result.rgba}` — passes it to `SwatchPair` |
| `src/SwatchPair/index.tsx:5` | the prop's type |
| `src/SwatchPair/index.tsx:8` | the destructure |
| `src/SwatchPair/index.tsx:14` | `<Swatch color={rgba} label="Transparent" value={rgba} />` |

Four test files reference it: `src/App.clear.test.tsx` (3), `src/App.request.test.tsx` (2),
`src/SwatchPair/index.test.tsx` (2), `src/Results/index.test.tsx` (4) — all as response
fixtures rather than as contract assertions.

**`rgbaValues` is declared at `src/api/types.ts:5` and read nowhere in non-test code.** It stays
as it is; see the map's open questions.

## Behaviour

- `ColorResult.rgba` becomes `ColorResult.translucent` (`src/api/types.ts:4`).
- `Results` passes `translucent={result.translucent}` (`src/Results/index.tsx:56`).
- **`SwatchPair`'s prop renames too**, from `rgba` to `translucent`
  (`src/SwatchPair/index.tsx:5`, `:8`, `:14`). It is an internal prop, and leaving it called
  `rgba` while it carries a `translucent` value just relocates the misnomer. The component's
  visible label already reads "Transparent".
- Test fixtures update to send the new key.

### What must not change

**The CSS format alias `rgba()` is a different thing.** These are not the response key:
`src/api/channels.ts:263` (`pasted === 'rgba' ? 'rgb'`), `src/api/colorFormat.ts:44`
(`rgb: ['rgb(', 'rgba(']`), and the assertions that the UI never offers `rgba` as a format at
`src/api/colorFormat.test.ts:41-42`, `:79` and `src/Form/index.test.tsx:76`, `:94`. A
find-and-replace breaks paste parsing and fails those tests.

Also unchanged: the swatch's rendering, its `aria-label`/`title` composition, `rgbaValues`, and
everything in `src/Form`.

## Tech Stack

Inherits the repo: React 18, TypeScript strict, TanStack Form, shadcn on Base UI, Vitest with
React Testing Library, oxlint, Prettier. **No new dependency.**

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
src/api/types.ts                  the key on ColorResult
src/Results/index.tsx             the prop it passes
src/SwatchPair/index.tsx          the prop it receives, and both usages
src/App.clear.test.tsx            fixtures
src/App.request.test.tsx          fixtures
src/SwatchPair/index.test.tsx     fixtures
src/Results/index.test.tsx        fixtures
```

## Testing Strategy

React Testing Library, querying by accessible role and name. Never by CSS class.

Required coverage:

- **The swatch renders from `translucent`**: with a fixture carrying `translucent`, the
  transparent swatch appears with its existing accessible name, unchanged.
- **A response carrying only the old `rgba` key renders no colour.** This pins the clean drop:
  there is no fallback, and the window during which the deployed backend still sends `rgba` is
  accepted rather than handled. If this test passes while a `?? rgba` fallback exists, the
  fallback has been added against the spec.
- **Typecheck is the real guard.** Every consumer is typed through `ColorResult`, so a missed
  site is a compile error rather than a silent runtime failure. Treat a clean `tsc --noEmit` as
  proof of completeness, and say so in the PR.
- **Format handling is untouched**: the existing assertions that `COLOR_FORMATS` excludes
  `rgba` and that the UI never offers it still pass, unmodified.

Baseline: **293 tests across 19 files** on `main` at `c573bb4`. A rename should not change the
count; state the arithmetic if it does.

## Code Style

Match the existing components. Annotate props; no `any`. No code comments.

## Boundaries

**Always**
- Run typecheck, tests, lint and build before committing.
- Confirm CI is green on the pull request.
- Confirm `backend-translucent-key` has **merged** before opening this one.

**Ask first**
- Renaming `rgbaValues`.
- Any change inside `src/Form`.
- Adding a `translucent ?? rgba` fallback — the operator explicitly chose the window over it.

**Never**
- Push `main`, or force-push a branch with an open PR.
- Open, merge, or close a pull request unless explicitly asked for that action.
- Touch the `rgba()` **format** alias — `src/api/channels.ts:263`,
  `src/api/colorFormat.ts:44`, or the tests asserting `rgba` is not a format.
- Run a blind find-and-replace of the string `rgba` across the repo.
- Use `any`, `@ts-ignore` or `@ts-expect-error`.
- Assert on CSS classes in tests.
- Weaken or skip a test to reach green.

## Success Criteria

1. `ColorResult` declares `translucent`, and no non-test source references `result.rgba`.
2. `SwatchPair`'s prop is `translucent`.
3. The transparent swatch renders and is labelled exactly as before.
4. Format handling is untouched and its existing assertions pass unmodified.
5. `rgbaValues` is unchanged.
6. `tsc --noEmit` is clean, which is what proves no consumer was missed.
7. All four gates pass and CI is green on the PR. Test count 293 or higher.
8. Pushed to a feature branch, opened only after the backend module merged.

## Out of Scope (Deferred)

- **Renaming `rgbaValues`** — see the map's open questions. It is dead in this repo, so the
  case for renaming it is weaker here than in the backend.
- **Reading the backend's `colorFormat` echo**, which it still does not send.
- **Anything in `frontend-grid-navigation`.**
