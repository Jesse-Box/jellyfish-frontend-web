# Spec: frontend-channel-units — V1

Module id: `frontend-channel-units`
Status: proposed
Depends on: `frontend-structured-input` (the channel fields this adds units to), and
`backend-angle-units` in `jellyfish-backend` — which **must merge first**, because hue now
always emits an explicit unit and the API rejects those today.

## Objective

Let each channel be entered in the unit the user thinks in, rather than the one the form
happens to hard-code.

**Success looks like:** a per-row menu where each channel's unit is chosen independently, with
the field showing which unit it is in and a placeholder stating that unit's range.

## What is wrong today

Every channel is locked to one unit, and which unit varies by format:

| Format | Currently emits |
|---|---|
| `rgb`, `lab`, `lch`, `oklab`, `oklch` | plain numbers, no percentage possible |
| `hsl`, `hwb` | percentages **forced** on saturation/lightness and whiteness/blackness |

So an `hsl` user who thinks in numbers cannot type them, and an `rgb` or `oklch` user who
thinks in percentages cannot either. The lock is arbitrary in both directions.

## What was verified before specifying

**From MDN's formal syntax** for all seven colour functions:

- Every non-hue channel accepts **both** `<number>` and `<percentage>`.
- Hue accepts `<number> | <angle>` and **never a percentage**.
- Units may be **mixed per channel** in modern space-separated syntax.
- `none` is accepted on every channel, modern syntax only.

**Against the live API**, which is what constrains us:

```
hsl(0 100 50)          200   numbers where % was forced
rgb(100% 0% 0%)        200   percentages where numbers were forced
rgb(255 0% 0)          200   mixed units
hsl(180 100% 50%)      200   bare hue number
hsl(180deg 100% 50%)   400   explicit angle unit REJECTED
rgb(none 0 0)          400   none keyword REJECTED
```

So the work needs **no backend change**. The two things MDN allows that we cannot send are
angle units and `none`, both pre-existing API limits.

**A bare hue number already means degrees in CSS**, which is why a pasted bare hue is read as
`deg` rather than rejected.

## Behaviour

### The menu

One menu per colour row — the background row **and** each foreground row, independently.

Trigger is an icon button using an ellipsis. Inside, one `DropdownMenuRadioGroup` per channel
that has a genuine unit choice, each under a `DropdownMenuLabel` naming the channel.

**A channel with only one possible unit gets no section.** Every channel in every format has a
choice, so every channel gets a section — including hue, which chooses between angle units.

| Format | Sections | Fixed |
|---|---|---|
| `rgb` | R, G, B | — |
| `lab`, `oklab` | L, a, b | — |
| `hsl`, `hwb` | H, S, L / H, W, B | — |
| `lch`, `oklch` | L, C, H | — |
| `hex`, `named` | **no menu at all** | — |

`hex` and `named` have no channels, so the trigger is not rendered for them.

### Channel labels

Each channel field carries a leading addon naming **which channel it is**, as the channel's
short label followed by a colon — `L:`, `C:`, `H:`. The field identifies what it corresponds
to, not what value type it accepts.

Casing follows MDN's notation for each function and is **not uniform**:

| Format | Labels |
|---|---|
| `rgb` | `R:` `G:` `B:` |
| `hsl` | `H:` `S:` `L:` |
| `hwb` | `H:` `W:` `B:` |
| `lab` | `L:` `a:` `b:` |
| `lch` | `L:` `C:` `H:` |
| `oklab` | `L:` `a:` `b:` |
| `oklch` | `L:` `C:` `H:` |

MDN writes `lab(L a b)` and `oklab(L a b)` — capital `L` for lightness, lowercase `a` and `b`
for the colour-opponent axes. Rendering those as `A:` and `B:` would misrepresent the notation
of the very functions the format selector names, so the labels are recorded per channel rather
than derived by uppercasing a key.

**No unit marker appears on the field.** The selected unit is discoverable from the menu and
from the placeholder of an empty field. Accepted consequence: a field that has been filled does
not show which unit it is in.

The label is **presentational** and never reaches the assembled string, nor the field's
accessible name — which continues to identify the colour and the channel in words, such as
`Foreground color 2 lightness`, because a screen reader reading `L` alone is useless.

### Default

**Per channel, matching what each format conventionally uses** — which is exactly what the form
emits today, so the defaults introduce no behaviour change at all:

| Format | Default |
|---|---|
| `rgb` | number |
| `hsl`, `hwb` | **percentage** on S/L and W/B |
| `lab`, `lch`, `oklab`, `oklch` | number |

Hue defaults to **`deg`**.

**There is no bare-number option for hue.** An explicit unit is always emitted, so
`hsl(0 100% 50%)` becomes `hsl(0deg 100% 50%)`. That is a real output change for all four
hue-bearing formats, and the reason `backend-angle-units` must merge first — the API rejects
every angle unit today.

### Placeholders

Computed per channel per selected unit, from the channel's scale rather than hardcoded:

| Format | Channel | Number | Percentage |
|---|---|---|---|
| `rgb` | R, G, B | `0-255` | `0-100%` |
| `hsl`, `hwb` | S, L / W, B | `0-100` | `0-100%` |
| `hsl`, `hwb`, `lch`, `oklch` | H | see the angle table below | — |
| `lab` | L | `0-100` | `0-100%` |
| `lab` | a, b | `-125-125` | `-100%-100%` |
| `lch` | L | `0-100` | `0-100%` |
| `lch` | C | `0-150+` | `0-100%+` |
| `oklab` | L | `0-1` | `0-100%` |
| `oklab` | a, b | `-0.4-0.4` | `-100%-100%` |
| `oklch` | L | `0-1` | `0-100%` |
| `oklch` | C | `0-0.4+` | `0-100%+` |

**Chroma is open-ended in both units**, and carries the trailing `+` in both. MDN: its maximum
is "theoretically unbounded", with 100% equal to 150 for `lch` and 0.4 for `oklch`.

The percentage form is `0-100%+`, not `0-150%+`. `100%` **is** 150, so `150%` would be 225 — a
percentage placeholder quoting 150 would state the number scale's reference point as if it were
the percentage one.

Hue has its own set, one per angle unit:

| Unit | Placeholder |
|---|---|
| `deg` | `0-360deg` |
| `turn` | `0-1turn` |
| `rad` | `0-6.2832rad` |
| `grad` | `0-400grad` |

The placeholder is the only thing distinguishing the four on the field itself, since the
leading label names the channel rather than its unit.

`a` and `b` are **signed** — the range runs negative. `ChannelDefinition` does not record
signedness today and will need to.

### Alpha

**The alpha field is removed.** This app exists to compute translucency; asking the user to
supply it inverts the point.

**A pasted alpha is dropped.** Pasting `rgb(255 0 0 / 50%)` fills the three colour channels and
discards the alpha silently.

Consequence, recorded deliberately: the API's "an already-translucent foreground is returned
untouched" behaviour becomes **unreachable from the UI**. The backend keeps it and the API is
public, so it is not dead — but no UI path can reach it.

### Paste

Paste continues to distribute across channels, and now also **sets each channel's unit to match
what was pasted**. Pasting `oklch(62.8% 0.2577 29.23)` sets lightness to percentage mode with
`62.8`, and chroma to number mode with `0.2577`. Mixed-unit pastes therefore round-trip, even
though the menu could author them anyway since units are per channel.

**A pasted angle unit sets the hue's unit to match, and is never converted.** Pasting
`hsl(0.5turn 100% 50%)` selects `turn` and fills `0.5`. The value the user wrote is the value
that gets sent.

Converting would be the wrong default here even though it is lossless: it silently replaces a
spelling the user chose. And stripping the unit instead would be worse than wrong — `0.5turn`
is 180 degrees and `0.5` is 0.5 degrees, a 360x error delivered in silence.

## Tech Stack

Inherits the repo. Adds shadcn's `dropdown-menu` — **not currently installed**. Verify the
component names and CLI invocation against the current official shadcn documentation (Base UI
variant) rather than hardcoding a command.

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
src/api/channels.ts        ChannelDefinition gains accepted units and signedness;
                           percentInOutput and the fixed placeholder are replaced
src/api/channels.test.ts   extended: units, ranges, assembly per unit
src/Form/ChannelUnitMenu.tsx   NEW
src/Form/ColorFields.tsx   channel labels, computed placeholders, menu wiring
src/components/ui/dropdown-menu.tsx   NEW, from the shadcn CLI
```

Unit-aware assembly and placeholder derivation stay **pure functions** in `src/api/`, testable
without rendering, as the existing assembly is.

## Testing Strategy

Two layers, as now: pure logic in `channels.test.ts` with no DOM, interaction in a component
test. Query by accessible role and name.

Required coverage:
- Every channel that accepts both units offers a section; hue never does; `hex` and `named`
  render no trigger.
- Defaults match the table above, so output for every format is unchanged from today until a
  unit is deliberately altered.
- Selecting percentage for one channel appends `%` to **that channel only**, leaving its
  neighbours untouched. This is the test that proves units are per channel rather than global.
- Hue carries the chosen angle unit into the assembled string, and its placeholder states
  that unit's range.
- Each field is labelled with its channel in MDN's casing, `lab` and `oklab` keeping lowercase
  `a` and `b`.
- Placeholders match the table above per unit, derived rather than hardcoded — including the
  signed ranges and chroma's `+`.
- The alpha field is absent for every format.
- A pasted alpha is dropped and the colour channels still fill.
- A pasted mixed-unit string sets each channel's unit to match.
- A pasted angle unit is rejected rather than stripped.
- **The assembled string is accepted by the real contract**: for each format, assemble in both
  unit modes and assert the result matches what the live API accepts. Use the recorded
  behaviours above rather than calling the network from a test.
- Everything from `frontend-structured-input` and `frontend-validation-ux` still passes.

## Boundaries

**Always**
- Run typecheck, tests, lint and build before committing.
- Derive ranges from the channel scales, not from a second hardcoded table.
- Keep assembly and placeholder derivation pure and separately testable.
- Stub `fetch` in any new test file that renders `Form` or `App`.

**Ask first**
- Making units global rather than per row.
- Reinstating an alpha input.
- Emitting `deg`, or supporting the `none` keyword — both need backend work first.
- Any change to `src/api/colorFormat.ts`'s validation rules.

**Never**
- Push `main`, or force-push a branch with an open PR.
- Open, merge, or close a pull request.
- Emit a channel label, or any marker glyph, into the assembled string.
- Offer a percentage option on a hue channel.
- Convert or strip a pasted angle unit instead of selecting that unit.
- Use `any`, `@ts-ignore` or `@ts-expect-error`.
- Assert on CSS classes in tests.
- Weaken or skip a test to reach green.

## Success Criteria

1. Every colour row has its own unit menu; `hex` and `named` have none.
2. Sections appear only for channels with a real choice; hue never has one.
3. Defaults match each format's current output, so nothing changes until a unit is altered.
4. A unit chosen for one channel affects only that channel's output.
5. Each field is labelled with its channel in MDN's casing; the label never reaches the
   assembled string or the accessible name, and no unit glyph appears on the field.
6. Placeholders match the specified ranges per unit, derived from the channel scales, with
   signed ranges and chroma's open-ended `+`.
7. No alpha field exists; a pasted alpha is dropped.
8. A pasted mixed-unit string sets each channel's unit to match, including a pasted angle
   unit, covered for `deg`, `turn`, `rad` and `grad`.
9. All existing behaviour still passes.
10. All four gates pass.
11. Committed and pushed. No PR opened.

## Out of Scope (Deferred)

- **The `none` keyword.** The API rejects it; supporting it is backend work.
- **The `none` keyword.** Same reason.
- **Per-channel steppers or sliders.**
- **Reinstating alpha input**, including the API's translucent-passthrough path.
