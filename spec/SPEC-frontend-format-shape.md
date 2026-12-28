# Spec: frontend-format-shape — V1

Module id: `frontend-format-shape`
Status: approved
Depends on: `frontend-channel-validation`, which has **shipped** — `main` at `c2e5da3`. Its
criterion 6 gave `named` and `hex` a channel each, which is what makes this worth doing.
Amends: `SPEC-frontend-structured-input.md`, which introduced `COLOR_FORMAT_SHAPES` and the
`kind` discriminant

## Objective

Split `kind` into the three independent questions it currently conflates, so each caller asks
for the one thing it needs.

**Success looks like:** no module asks `shape.kind` to learn something it is not about. Channel
count comes from `channels.length`, assembly syntax from a field that names it, and presentation
from the channel data rather than from the format.

## The problem

`COLOR_FORMAT_SHAPES[format].kind` is one enum answering three unrelated questions, and it is
read in **twelve places** across three files. Measured on `feat/error-summary`:

| Question the reader is really asking | Sites |
|---|---|
| **How is the string spelled?** bare, `#`-prefixed, or `format(...)` | `src/api/channels.ts:206`, `:210`, `:245`, `:249` — `assembleColor` and `parseColorPaste` |
| **How is it presented?** one input, one input with a `#` addon, or N inputs | `src/Form/ColorFields.tsx:128`, `:130` |
| **How many channels are there?** | `src/api/channels.ts:176`, `:289`, `:338`, `:370`; `src/Form/index.tsx:89`, `:124` |

**This is why reshaping `named` and `hex` felt like it should simplify and then mostly did not.**
`frontend-channel-validation`'s criterion 6 answers the third question properly — every format
now has channels, so counting is uniform. The first two keep needing the enum regardless,
because `hex` wants a `#` prefix and a `#` addon whether it has one channel or none. A third of
the branching went; two thirds stayed, and stayed for reasons that have nothing to do with
channels.

**The conflation is the smell, not the channel count.** One enum carrying three orthogonal
facts means a change to any one of them touches readers that care about the other two.

## Behaviour

### Three fields where there was one

`ColorFormatShape` gains explicit answers and loses `kind`:

- **`channels`** — always populated, length 1 for `named` and `hex`. Channel count becomes
  `channels.length` at every site, and the four count-readers in `channels.ts` plus the two in
  `index.tsx` stop branching on a format at all.
- **`syntax`** — names how the string is spelled: `'bare'` for `named`, `'hash'` for `hex`,
  `'function'` for the seven others. `assembleColor` and `parseColorPaste` become a lookup
  on this rather than a chain of `kind` tests.
- **Presentation derives from data, not from the format.** `ColorFields` decides between one
  input and several from `channels.length`, and whether to render a leading addon from whether
  the channel has a marker — `hex`'s single channel carries `#`, `named`'s carries nothing. The
  component stops naming formats.

### What must not change

- **Every assembled string, byte for byte.** `assembleColor` is the contract with the API and
  `frontend-format-output` pins its spellings on the backend side. This module changes how the
  branch is *selected*, never what it produces.
- **Paste distribution.** `parseColorPaste` carries behaviour specified by
  `SPEC-frontend-structured-input.md` — pasting a full colour string into any channel parses and
  distributes it. That behaviour is untouched; only its dispatch changes.
- Validation, the per-channel model, the error summary, accessible names, tab order, and both
  arrow-navigation modules.

## Tech Stack

Inherits the repo. **No new dependency.**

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
src/api/channels.ts                 the shape type, syntax field, and the dispatch in
                                    assembleColor and parseColorPaste
src/Form/ColorFields.tsx            presentation derived from channels rather than format
src/Form/index.tsx                  two count-readers simplified
src/api/formatShape.test.ts         NEW
```

## Testing Strategy

Vitest for the pure functions, React Testing Library for the component.

Required coverage:

- **Every format's assembled string is unchanged.** Drive `assembleColor` over all nine formats
  with representative values and compare against the strings produced before the change. **This
  is the test that makes the refactor safe** — capture the current outputs first, as a fixture,
  then refactor against them. A refactor that changes an assembled string is a backend contract
  break, not a tidy-up.
- **Paste distribution is unchanged** for every format that supports it, including the
  comma-and-space variants and the `rgba(...)`-under-`rgb` alias.
- **`ColorFields` renders identically** for `named`, `hex` and a channels format — same number of
  inputs, same addons, same accessible names.
- **No module reads `kind`**, asserted by its absence from the type.
- Every existing assertion in the suite passes unmodified. This module is behaviour-preserving;
  a required test change is evidence it has gone wrong.

Baseline: **401 tests across 23 files** on `main` at `c2e5da3`, verified by execution. **The
count should not change.** A behaviour-preserving refactor that moves the number is doing something
else as well.

## Code Style

Match the existing modules. Annotate everything; no `any`. No code comments.

## Boundaries

**Always**
- Capture `assembleColor`'s current output for all nine formats as a fixture **before** changing
  anything, and refactor against it.
- Run all four gates and confirm CI is green on the PR.

**Ask first**
- Any change to an assembled string, for any format.
- Any change to paste distribution.
- Changing a channel's `label` or `shortLabel`, which feed accessible names.

**Never**
- Push `main`, or force-push a branch with an open PR.
- Open, merge, or close a pull request unless explicitly asked for that action.
- Change what `assembleColor` produces. The backend contract and
  `SPEC-frontend-format-output.md` depend on it.
- Collapse `syntax` into `channels.length`. They are independent: `named` and `hex` share a
  channel count and differ in spelling.
- Use `any`, `@ts-ignore` or `@ts-expect-error`.
- Assert on CSS classes in tests.
- Weaken or skip a test to reach green.

## Success Criteria

1. `kind` is gone from `ColorFormatShape`.
2. Channel count is read from `channels.length` everywhere; no site branches on a format to
   count.
3. `assembleColor` and `parseColorPaste` dispatch on `syntax`.
4. `ColorFields` decides presentation from channel data and names no format.
5. Every assembled string is byte-identical to before, proven against a pre-captured fixture.
6. Paste distribution is unchanged.
7. The test count is unchanged, and every existing assertion passes unmodified.
8. All four gates pass and CI is green.

## Out of Scope (Deferred)

- **Anything about validation.** `frontend-channel-validation` owns that and this module must not
  disturb it.
- **`submissionError`'s dual role** — part genuine form-level error, part cached derivation of
  API findings. Still outstanding, still its own module.
- **The `"Error: "` page-title prefix**, implemented and argued against by
  `frontend-error-summary`.

## Open Questions

1. **Is `syntax` the right axis, or is it really a formatter per format?** Three values cover
   today's nine formats, but `oklch` and `oklab` already carry a percentage-versus-decimal
   wrinkle that `rgb_to_format` handles on the backend. If a fourth or fifth spelling appears,
   a function per format may be the honest answer and `syntax` an intermediate step. Worth
   deciding deliberately rather than discovering when the enum grows.
2. **Does anything outside `src/api` and `src/Form` read `kind`?** Expected not, but the type is
   exported and the check is cheap. Establish it before changing the type rather than relying on
   the compiler to find every site.
