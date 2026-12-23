# Spec: frontend-form-handling — V1

Module id: `frontend-form-handling` (see `capability-map.md`)
Status: proposed
Depends on: `frontend-component-library`

## Objective

Replace the hand-rolled form state and validation in `src/Form` with TanStack Form, and fix
the error-reporting bug that currently hides every specific validation message.

**Success looks like:** the same form behaviour, driven by TanStack Form, with error messages
that say what is actually wrong.

## Current behaviour, to be preserved

Read from the implementation, not from this summary — but this is what the module must keep
working:

- **State.** A single `backgroundColor` string and a growable `foregroundColors` array
  initialised to `['']` (`src/Form/index.jsx:14-15`).
- **Add and remove.** `addForegroundColor` appends an empty entry; `removeForegroundColor`
  removes by index but refuses to go below one entry (`src/Form/index.jsx:46-60`). The remove
  control only shows when more than one entry exists (`src/Form/index.jsx:169`).
- **Error clearing on edit.** Typing in a field clears that field's error
  (`src/Form/index.jsx:19-43`).
- **Blocking validation on submit.** Empty check, then format check, per field.
- **Submit lifecycle.** The submit control reads `Sending...` while in flight and is disabled
  (`src/Form/index.jsx:176-178`).
- **Empty entries are dropped** before submission (`src/Form/index.jsx:110`).
- **`onSubmit` contract.** The parent is called with
  `{ backgroundColor, foregroundColors }` and returns `{ success: boolean, error?: string }`
  (`src/Form/index.jsx:108-122`). Keep this boundary; `App` is not this module's concern
  beyond it.

## The bug this module fixes

`src/Form/index.jsx:152-157` sets the foreground `Section`'s `validationError` to a hardcoded
string whenever any foreground error exists:

```jsx
validationError={
	errors.foreground.some(error => error)
		? 'Please enter a valid hex color!'
		: ''
}
```

Three distinct failures follow from that one expression:

1. The specific message built at `src/Form/index.jsx:84-85`, naming every supported format,
   never reaches the user at section level. The work of producing a good message is done and
   then discarded.
2. It says **hex** when hex is one of nine accepted formats.
3. Backend and network failures are routed into `errors.foreground[0]`
   (`src/Form/index.jsx:117-122`), so a failed request is displayed to the user as a hex
   validation complaint. A 500 from the API reads as "Please enter a valid hex color!".

### Required new behaviour

- A field's own error message is the one shown for that field.
- **Submission failures are not validation errors.** Backend and network failures render in a
  distinct, form-level location — not in a field's error slot. This separation is the
  substance of the fix; preserving the current routing while only correcting the wording
  would leave failure #3 intact.
- No error message names a single format when several are accepted.

## Behaviour

TanStack Form owns field state, the field array, validation and submission state.

- The foreground list is a TanStack Form field array, replacing the parallel
  `foregroundColors` and `errors.foreground` arrays kept in step by hand.
- Validation stays blocking on submit. Per-field validators replace the inline branching in
  `handleSubmit`.
- The format check keeps using the existing `COLOR_FORMAT_RE` **unchanged in this module**.
  Replacing it with per-format validation is `frontend-format-selector`'s job, and changing
  both the form engine and the validation rules at once would make a failure impossible to
  attribute. Port the regex as-is, even though it is known to be wrong — it omits `rgba` and
  `oklab`, allows only 3- and 6-digit hex, and accepts bare hex without `#`. Record that it
  is knowingly carried forward.
- Submission state drives the disabled submit control and its `Sending...` label.

## Testing Strategy

React Testing Library with `@testing-library/user-event`, driving the form the way a user
would. Query by accessible role and name.

Required coverage:
- Submitting empty shows the empty-value error on the background field.
- Submitting an unsupported value shows the format error, **and that message is the specific
  one** — assert the real text, since the bug being fixed is a message substitution.
- Adding a foreground entry renders another input.
- Removing works above one entry and the control is absent at exactly one entry.
- Typing in a field with an error clears that field's error.
- Valid submission calls `onSubmit` once with trimmed values and empty entries dropped.
- During submission the control is disabled and reads `Sending...`.
- **`onSubmit` resolving `{ success: false, error }` renders that error in the form-level
  location and NOT as a field validation error.** This is the regression test for failure #3
  and must assert placement, not only presence.
- A rejected `onSubmit` is surfaced rather than swallowed.

Stub `onSubmit`; never make a real network request.

## Boundaries

**Always**
- Run `npm run typecheck`, `npm run test` and `npm run build` before committing.
- Keep the `onSubmit` contract with `App` unchanged.
- Preserve the minimum-one-foreground rule.

**Ask first**
- Changing `COLOR_FORMAT_RE`, or moving validation to a schema library such as Zod. TanStack
  Form supports schema validators and it may be the better end state, but adopting one is a
  separate decision from adopting the form library.
- Changing the `onSubmit` contract or moving state into `App`.
- Changing submit-time semantics, such as validating on blur instead.

**Never**
- Push `main`, or force-push a branch with an open PR.
- Open, merge, or close a pull request.
- Route a submission failure into a field's validation error slot.
- Emit an error message naming only hex when several formats are accepted.
- Use `any`, `@ts-ignore` or `@ts-expect-error`.
- Delete or skip a test to reach green.

## Success Criteria

1. Field state, the field array, validation and submission state are owned by TanStack Form;
   the hand-rolled `useState` arrays and manual error-index bookkeeping are gone.
2. The hardcoded `'Please enter a valid hex color!'` substitution is gone, and each field
   shows its own message.
3. Submission failures render in a form-level location, distinct from field validation
   errors, proven by a test asserting placement.
4. All preserved behaviours above still hold, each covered by a test.
5. `COLOR_FORMAT_RE` is carried forward unchanged, with its known deficiencies recorded.
6. `npm run typecheck`, `npm run test` and `npm run build` all pass.
7. Committed and pushed. No PR opened.

## Out of Scope (Deferred)

- **The format selector and per-format validation** — `frontend-format-selector`, which also
  retires `COLOR_FORMAT_RE`.
- **Schema validation** via Zod or similar.
- **`normalizeColor` at `src/App.jsx:12-17`**, which prepends `#` to bare hex. It lives in
  `App`, not the form, and its behaviour changes meaning once a format is declared explicitly
  — so it is the selector module's problem.
- **Validation timing.** Blocking-on-submit is preserved; on-blur or on-change validation
  would be a UX change.
