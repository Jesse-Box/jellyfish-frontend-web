# Spec: frontend-structured-input — V1

Module id: `frontend-structured-input` (see `capability-map-ergonomics.md`)
Status: proposed
Depends on: `frontend-form-actions`

## Objective

Stop making the user type colour syntax. Give each format a form that matches its shape, and
assemble the string the API wants from the parts.

**Success looks like:** choosing `rgb` presents three numeric fields, and entering `255 0 0`
across them sends `rgb(255 0 0)` without the user typing a bracket.

## Behaviour

### Fields per format

| Format | Fields | Ranges |
|---|---|---|
| `named` | one text field | plain, no scaffolding |
| `hex` | one text field, `#` supplied as an addon | 3, 4, 6 or 8 digits |
| `rgb` | r, g, b | 0-255 |
| `hsl` | h, s, l | h degrees; s, l percent |
| `hwb` | h, w, b | h degrees; w, b percent |
| `lab` | L, a, b | L 0-100; a, b plus or minus 125 |
| `lch` | L, C, H | L 0-100; C 0-150; H degrees |
| `oklab` | L, a, b | **L 0-1**; a, b plus or minus 0.4 |
| `oklch` | L, C, H | **L 0-1**; C 0-0.4; H degrees |

Plus an **optional alpha** field per colour, 0-1, assembled after a slash when present and
omitted entirely when blank.

**Derive these from `_FULL_SCALE` in `jellyfish-backend/src/parsers.py`** (read-only), where
`None` marks a hue slot that rejects percentages. Do not trust the table above — verify it.

**The trap:** `oklab` and `oklch` lightness is 0-1 where `lab` and `lch` use 0-100. Treating
them alike produces colours a hundred times too dark, silently. A test must pin this
specifically: an `oklch` lightness of `0.628` and a `lab` lightness of `53.241` must both
survive assembly unscaled.

### Assembly

The assembled string is what `colorFormat` declares, so it matches by construction:

```
rgb   + [255, 0, 0]              -> "rgb(255 0 0)"
hsl   + [0, 100, 50]             -> "hsl(0 100% 50%)"
oklch + [0.628, 0.2577, 29.234]  -> "oklch(0.628 0.2577 29.234)"
hex   + ["ff0000"]               -> "#ff0000"
named + ["red"]                  -> "red"
rgb   + [255, 0, 0] + alpha 0.5  -> "rgb(255 0 0 / 0.5)"
```

Percent-unit channels carry their `%` in the assembled string; the user does not type it.

**The assembled string is still run through the existing client validator before submit.**
Belt and braces — assembly should make mismatches impossible, and the check costs nothing.

### Paste

A paste into any channel field that looks like a complete colour string is parsed and
distributed across that colour's fields rather than landing in one.

- Applies to the format currently selected. A paste whose format does not match the selector
  is **not** silently converted; leave it for validation to report.
- A paste that is not a complete colour string behaves normally.
- Covers the realistic sources: `rgb(255, 0, 0)`, `rgb(255 0 0)`, `oklch(62.8% 0.2577 29.23)`,
  `#ff0000`, `#FF0000`, and a bare `ff0000` into the hex field.
- Percent-suffixed values are accepted and the `%` stripped into the right channel.

Figma hands over bare hex digits and separate RGB channels, which this design already matches,
so paste is the secondary path — devtools, CSS files and token exports. Worth supporting, not
worth contorting the design for.

### Switching format

Clears the channel values. Three numbers mean different things in different formats and the
client cannot convert between them — the colour maths is deliberately server-side. Clearing is
honest; carrying values over would silently reinterpret them.

### What must keep working

- Foreground numbering, per-card error alerts, `aria-invalid`, id-based error matching, and
  the metadata-driven selector all behave as they do today.
- **Every channel field needs its own accessible name** that identifies both the colour and
  the channel — a screen reader user must be able to tell foreground 2's green from
  foreground 3's. The existing numbering is part of this, not a replacement for it.
- `src/api/colorFormat.ts`'s validation rules stay unchanged.

## Tech Stack

Inherits the repo. Adds shadcn's `input-group` — **not currently installed**. Verify the
component names and the CLI invocation against the current official shadcn documentation
(Base UI variant) rather than hardcoding a command; note an `InputGroup` holds only **one**
input, so multi-channel rows need their own layout around several of them.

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
src/api/channels.ts            NEW - per-format channel definitions and assembly
src/api/channels.test.ts       NEW - assembly and parsing, no DOM
src/Form/ColorFields.tsx       NEW - the per-format field group
src/Form/index.tsx             renders field groups instead of one text input
src/Form/structuredInput.test.tsx   NEW
src/components/ui/input-group.tsx    NEW, from the shadcn CLI
```

Assembly and paste-parsing live in `src/api/`, not in the component. They are pure functions
over strings and numbers and should be testable without rendering anything.

## Testing Strategy

Two layers. Pure assembly and parsing in `channels.test.ts` with no DOM; interaction in
`structuredInput.test.tsx` with React Testing Library, querying by accessible role and name.

Required coverage:
- Every format assembles correctly from its channels, one case per format.
- **The oklch/oklab lightness scale is pinned** — `0.628` stays `0.628`, and `lab` `53.241`
  stays `53.241`. The regression test for the 100x error.
- Alpha is appended when present and omitted entirely when blank.
- Percent channels carry `%` in the output without the user typing it.
- Pasting each realistic form distributes across the fields.
- A paste that is not a colour string behaves as a normal paste.
- Switching format clears the channel values.
- Each channel field has a distinct accessible name identifying colour and channel.
- A full round trip: fill fields, submit, and assert the request body carries the assembled
  string and the declared `colorFormat`.
- Everything from `frontend-validation-ux` still passes untouched.

## Boundaries

**Always**
- Run typecheck, tests, lint and build before committing.
- Derive channel definitions from the backend's `_FULL_SCALE`, read-only.
- Keep assembly pure and separately testable.

**Ask first**
- Converting values when the format changes.
- Changing `src/api/colorFormat.ts`'s validation rules.
- Adding a colour picker or name autocomplete.
- Any change to the request contract.

**Never**
- Push `main`, or force-push a branch with an open PR.
- Open, merge, or close a pull request.
- Edit the backend repository.
- Treat `oklab`/`oklch` lightness as 0-100.
- Silently reinterpret a pasted colour as the selected format.
- Use `any`, `@ts-ignore` or `@ts-expect-error`.
- Assert on CSS classes in tests.
- Weaken or skip a test to reach green.

## Success Criteria

1. Each format presents fields matching its shape; `named` stays plain; `hex` supplies `#`.
2. Assembly produces a valid string for every format, proven per format.
3. `oklab`/`oklch` lightness is unscaled, with a test pinning it.
4. Alpha is appended when present and omitted when blank.
5. Pasting a full colour string distributes across the fields.
6. Switching format clears the channel values.
7. Every channel field has a distinct accessible name identifying colour and channel.
8. A submitted request carries the assembled string and the declared format.
9. All `frontend-validation-ux` behaviour still passes.
10. All four gates pass.
11. Committed and pushed. No PR opened.

## Out of Scope (Deferred)

- **Converting values across formats.** Needs colour maths the client deliberately lacks.
- **Autocomplete over the 148 CSS colour names.**
- **A colour picker.**
- **Steppers or sliders on numeric channels.** Fields first; affordances later if wanted.
