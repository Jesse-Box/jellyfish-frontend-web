# Spec: frontend-format-selector — V1

Module id: `frontend-format-selector` (see `capability-map.md`, and the backend map where
this id was first recorded as deferred)
Status: proposed
Depends on: `frontend-form-handling`
Cross-repo dependency: `backend-format-contract` in `jellyfish-backend`

## Objective

Have the user state explicitly which colour format they are entering, validate their input
against that declared format, and send it to the backend as `colorFormat`.

**Success looks like:** a format control in the form, per-format validation replacing the
single catch-all regex, and `colorFormat` in every request body.

## The contract

Frozen in `jellyfish-backend/spec/capability-map.md`:

```
colorFormat: "named" | "hex" | "rgb" | "hsl" | "hwb" | "lab" | "lch" | "oklab" | "oklch"
```

Required, one per request, governing `backgroundColor` and every `foregroundColor` entry.
The backend returns 400 on a mismatch between the declared format and a submitted value, and
400 when the field is absent.

Declared as a TS union and a runtime constant in one place in `src/`, derived from each
other rather than written twice. The backend exposes no endpoint describing the enum, so it
is duplicated here deliberately — note that in the code's own module, not as a comment.

**`rgba` is not a member.** `rgba(...)` is valid *input* under `colorFormat: "rgb"`. The
control must not offer `rgba` as a choice, and must not reject `rgba(...)` typed under `rgb`.

## Current behaviour being replaced

`COLOR_FORMAT_RE` at `src/Form/index.jsx:6-7` is a single regex accepting
`#RGB`, `#RRGGBB`, bare hex without `#`, and `rgb|hsl|hwb|oklch|lch|lab(...)` with any
non-empty argument string. Measured against the nine-member enum it is wrong in four ways:

- **Omits `rgba`** — correctly, as it is not an enum member, but it also rejects `rgba(...)`
  as input, which the backend accepts under `rgb`.
- **Omits `oklab`**, which the backend supports.
- **Omits `named`** entirely — `red` is rejected.
- **Allows only 3- and 6-digit hex**, while the backend accepts 4 and 8.
- **Accepts bare hex without `#`**, normalised later by `normalizeColor` at
  `src/App.jsx:12-17`.

This module retires that regex.

## Behaviour

### The control

A single shadcn `select` in the form, above the colour inputs, labelled so its scope is
clear — it governs every colour in the request, not one field. Required, with no default
that silently guesses; the user chooses before a successful submit.

Nine options, in the enum's order. Label them as users recognise them (`Named`, `Hex`,
`RGB`, `HSL`, `HWB`, `Lab`, `LCH`, `OKLab`, `OKLCH`) while the submitted value is the enum
member.

### Per-format validation

One validator per enum member, replacing the catch-all. Each must accept exactly what the
backend accepts for that format — derive the rules from the backend implementation at
`/Users/jessebox/code/jellyfish-backend/src/parsers.py:6-16` and its `named_colors` module,
read-only, never from either repo's README.

- `hex` accepts 3, 4, 6 and 8 digits.
- `rgb` accepts both `rgb(...)` and `rgba(...)`.
- `named` accepts the CSS named colours the backend's table holds. Mirroring 148 names in the
  frontend is a real cost — if the list is not mirrored, validate `named` loosely as a bare
  alphabetic word and let the backend reject unknown names, and say so explicitly in the
  report so the asymmetry is a recorded decision rather than an oversight.

Placeholders update with the selected format, so the example shown matches what is accepted.

### Normalisation

`normalizeColor` at `src/App.jsx:12-17` prepends `#` to bare hex. With a declared format its
meaning changes: it must apply only when `hex` is selected, and never to a `named` value,
where prepending `#` would turn `red` into the invalid `#red`.

Either scope it to `hex` or remove it and require the `#`. Removing it is cleaner — the
format is now explicit, so inferring it from a missing `#` is the behaviour being designed
away. Whichever is chosen, state the reasoning in the report.

### Request body

`colorFormat` is sent on every request alongside `backgroundColor` and `foregroundColor`.

A 400 from the backend is a submission failure and renders in the form-level location
established by `frontend-form-handling` — never in a field's validation slot.

## Testing Strategy

React Testing Library, querying by accessible role and name.

Required coverage:
- The control renders with all nine options and no `rgba` option.
- A submitted request body contains the selected `colorFormat`.
- Per format, a representative valid value passes and a value from a *different* format is
  rejected — `#ff0000` under `rgb`, `rgb(255,0,0)` under `hex`.
- `rgba(255, 0, 0, 0.5)` is accepted under `rgb`.
- `hex` accepts all four digit lengths.
- `red` is accepted under `named` and rejected under `hex`.
- Changing the format re-validates existing input rather than leaving a stale error.
- A 400 response renders at form level, not as a field validation error.
- The enum constant and the TS union cannot drift — assert they agree.

Stub the network boundary; never call the real backend.

## Boundaries

**Always**
- Run `npm run typecheck`, `npm run test` and `npm run build` before committing.
- Derive format rules from the backend implementation, read-only. Never edit that repo.
- Keep the enum as one source of truth in `src/`.

**Ask first**
- Mirroring all CSS named colours into the frontend.
- Removing `normalizeColor` outright rather than scoping it to `hex`.
- Making the control anything other than a single request-level choice — per-colour formats
  are explicitly deferred.
- Fetching the enum from the backend. No endpoint exposes it.

**Never**
- Push `main`, or force-push a branch with an open PR.
- Open, merge, or close a pull request.
- Offer `rgba` as a selectable format, or reject `rgba(...)` typed under `rgb`.
- Prepend `#` to a `named` value.
- Render a backend 400 as a field validation error.
- Use `any`, `@ts-ignore` or `@ts-expect-error`.
- Delete or skip a test to reach green.

## Success Criteria

1. A required format control offers exactly the nine enum members, `rgba` absent.
2. Every request body carries `colorFormat`.
3. `COLOR_FORMAT_RE` is gone, replaced by per-format validation.
4. `hex` accepts 3, 4, 6 and 8 digits; `rgb` accepts `rgba(...)`; `named` accepts `red`.
5. A value from a different format is rejected with a message naming the declared format.
6. `normalizeColor` no longer applies outside `hex`, by scoping or removal, with the choice
   justified.
7. Changing the selected format re-validates existing input.
8. A backend 400 renders at form level, not as a field validation error.
9. The enum union and runtime constant are proven to agree by a test.
10. `npm run typecheck`, `npm run test` and `npm run build` all pass.
11. Committed and pushed. No PR opened.

## Out of Scope (Deferred)

- **Per-colour formats.** One declared format governs the whole request, which removes the
  format mixing the backend allows today.
- **Mirroring the full CSS named-colour list**, unless the Ask-first above is answered yes.
- **A colour picker** or any non-text input.
- **Detecting the format from the input** and preselecting it. The point of this module is
  that the user states it.
- **Deployment coordination.** The backend contract 400s a frontend without `colorFormat`;
  ordering is explicitly not a concern on this project.
