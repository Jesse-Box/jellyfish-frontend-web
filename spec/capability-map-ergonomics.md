# Capability Map: Form Ergonomics

Status: approved

Three usability complaints from the operator, who is the app's only user and a product
designer rather than a backend engineer.

| Module id | Responsibility | Depends on |
|---|---|---|
| `frontend-form-actions` | Move the add button above the submit button; add a clear action after it | — |
| `frontend-structured-input` | Per-channel fields per format, assembled into the request string | — |

**Build order:** `frontend-form-actions` -> `frontend-structured-input`

The modules are independent, but actions-first is deliberate: it is small and shippable
immediately, while the structured work rewrites the field rendering those buttons sit beside.
The other order means rebasing trivial work onto a rewritten component.

## The complaints, verified

1. **Typing full syntax.** `rgb(255 0 0)` must be typed in full, wrappers included.
2. **The add button is unreachable by keyboard without effort.** It sits in the foreground
   card's `CardAction`, i.e. the card *header*. From the last foreground input it is
   **backwards** in tab order, so reaching it means shift-tabbing past every input above it.
   Worse than described.
3. **Nothing clears the form.** There is no reset of any kind.

## Decisions

- **Per-channel fields, not addon-wrapped single fields.** An `InputGroup` holds only one
  input, so addons cannot wrap three channel fields; a custom layout is required. Chosen
  anyway because it removes the syntax entirely rather than labelling it.
- **Paste of a full colour string is handled.** Detected in any channel field, parsed, and
  distributed across the fields. Secondary to the main workflow — Figma hands you bare hex
  digits and separate RGB channels, which the per-channel design already matches — but cheap,
  and it keeps devtools and CSS output usable.
- **`named` stays a plain text field.** It has no syntax to scaffold. It is also the only
  format where a typo still reaches the backend, so the validation error cards stay
  meaningful for it.
- **Clear resets the colour fields and the format selector**, and leaves the results panel
  alone. Discarding swatches the user may still be reading has no undo.
- **Switching format clears the channel values.** The three numbers mean different things in
  different formats and the client cannot convert between them. Clearing is honest; guessing
  is not.

## Channel shapes, derived from the backend's `_FULL_SCALE`

| Format | Fields | Ranges |
|---|---|---|
| `named` | one text field | — |
| `hex` | one text field, `#` supplied | 3, 4, 6 or 8 digits |
| `rgb` | r, g, b | 0-255 |
| `hsl` | h, s, l | h degrees; s, l percent |
| `hwb` | h, w, b | h degrees; w, b percent |
| `lab` | L, a, b | L 0-100; a, b plus or minus 125 |
| `lch` | L, C, H | L 0-100; C 0-150; H degrees |
| `oklab` | L, a, b | **L 0-1**; a, b plus or minus 0.4 |
| `oklch` | L, C, H | **L 0-1**; C 0-0.4; H degrees |

Plus an optional alpha per colour: a fourth value, clamped 0-1, written after a slash.

**The trap:** `oklab` and `oklch` lightness is 0-1 where `lab` and `lch` use 0-100. A form
that treats them alike produces colours a hundred times too dark, and does so silently.

Source of truth is `_FULL_SCALE` in `jellyfish-backend/src/parsers.py`, where `None` marks a
hue slot that rejects percentages. Read it rather than trusting this table.

## What this does to the validation work

Once the UI constructs the syntax, the assembled string matches its declared format by
construction, so the format-mismatch errors shipped in `frontend-validation-ux` become
largely unreachable from the UI. That work is not wasted — the backend still needs it, the
API is public, and `named` and `hex` still accept free text — but the error cards will rarely
fire for format mistakes.

Client-side validation of the assembled string stays in place regardless. Belt and braces.

## Deferred

- **Converting channel values when the format changes.** Would need the colour maths in the
  client, which the project has deliberately kept server-side.
- **Autocomplete over the CSS colour names.** Would ship 148 names to the client; deferred
  once already.
- **A colour picker.** Not asked for.
