# Spec Delta: frontend-typed-units

Status: proposed
Changes: `SPEC-frontend-channel-units.md` (V1), which this supersedes
Related: `SPEC-frontend-structured-input.md`

## Objective

Delete the per-channel unit selector. Each channel input holds the **complete CSS value** —
`180`, `180deg`, `0.5turn`, `100%` — and is sent exactly as typed.

## Why

The selector holds state that duplicates something the value itself can express, so the two
can disagree. `spell()` resolved that disagreement by appending the selected unit to whatever
was typed, which corrupts any input that already carries one. Executed, not inferred:

```
hue field "50%"      ->  hsl(50%deg 100% 50%)
hue field "30deg"    ->  hsl(30degdeg 100% 50%)
hue field "0.5turn"  ->  hsl(0.5turndeg 100% 50%)
hue field "180"      ->  hsl(180deg 100% 50%)      <- the only input that survives
```

Three fixes were available: strip the typed unit, reconcile the selector to the typed unit,
or remove the selector. The first converts the user's input, which this project has ruled
out. The second keeps two sources of truth and merely teaches them to agree — the mismatch
remains representable, so it remains reachable. The third removes the state, and with it the
whole class of fault.

The per-channel inputs exist to remove the burden of typing `oklch(… )` wrappers and
separators. They were never meant to remove units, and a control that *adds* a way to be
wrong about units is working against that goal.

### No unit is mandatory, so nothing gets harder

Verified against the deployed API. The backend reads a bare number as already being in the
slot's own units:

```
hsl(0 100 50)         200   ->  hsl(0.0 100.0% 50.0% / 1)
hwb(0 0 0)            200   ->  hwb(0.0 0.0% 0.0% / 1)
oklch(0.7 0.2 180)    200   ->  oklch(0.7322 0.1383 174.770 / 1)
oklch(70% 0.2 180)    200   ->  oklch(73.22% 0.1383 174.770 / 1)
hsl(180deg 100% 50%)  200   ->  hsl(180.0 100.0% 50.0% / 1)
```

This is the decisive fact. Typing `100` into saturation works without a `%`, so removing the
selector adds no required syntax — it only stops the app contradicting what was typed. Note
the leniency is this service's, not CSS's: strict CSS requires `%` on `hsl`'s saturation and
lightness. The app accepting a bare number there is deliberate and predates this change.

## New behaviour

Each channel is a plain text input whose value is passed through verbatim.

- A bare number is read in the channel's natural units, exactly as today's default.
- A unit the user types is honoured as written: `%`, `deg`, `turn`, `rad`, `grad`, `none`.
- Nothing is appended, stripped, normalised or converted at any point.

`assembleColor` joins the trimmed channel values with spaces inside `format(…)`. Blank
channels keep being skipped, which `frontend-channel-errors` relies on.

### What is removed

`ChannelUnitMenu`, the `ChannelUnit` and `AngleUnit` types, `ANGLE_UNITS`, `FULL_CIRCLE`,
`defaultUnits`, `spell`, `defaultUnit` on `ChannelDefinition`, and the `units` array on
`ColorChannelValues`.

Delete them rather than leave them unreferenced. An exported helper with no caller is read by
the next person as a thing with a purpose, and the behaviour it encodes is the behaviour this
spec exists to remove.

### Paste keeps working and gets simpler

`parseColorPaste` currently distributes both channel values and the units it infers from
them. It now distributes the raw tokens only, which is strictly more faithful: pasting
`hsl(0.5turn 100% 50%)` puts `0.5turn` in the hue field rather than `0.5` plus a `turn`
selection that a later edit could desynchronise.

### Placeholders bet on the comfortable default

A placeholder's job is good guidance, not an exhaustive grammar. Each shows the range in the
form most people will actually type, and says nothing about the alternatives.
`channelPlaceholder` loses its `unit` argument, since there is no longer a selection for it
to read.

| Channel | Placeholder | Why this form |
|---|---|---|
| `rgb` r, g, b | `0-255` | the only form anyone uses |
| hue, in every format | `0-360` | bare, because degrees are what a bare number already means |
| `hsl`/`hwb` s, l, w, b | `0-100%` | `%` is the strict-CSS form for these slots and the default you chose |
| `lab`/`lch` lightness | `0-100` | |
| `lab`/`oklab` a, b | `-125-125`, `-0.4-0.4` | signed, so the range shows both ends |
| `lch`/`oklch` chroma | `0-150+`, `0-0.4+` | open-ended, hence the `+` |

Hue drops the `deg` suffix it shows today. With the selector gone a bare `180` is sent
verbatim and read as degrees, so `0-360deg` would imply a suffix the user does not need to
type. The percentage channels keep their `%` for the opposite reason — it is the form CSS
actually requires there, even though this backend accepts a bare number too.

Placeholders do **not** enumerate the accepted units. A narrow field cannot list
`deg|turn|rad|grad` legibly, someone who wants `turn` already knows to type it, and the
backend now names the channel and the reason precisely when a unit is illegal for a slot —
`'hue' can't be a percentage`. The error is the teaching surface, not the placeholder.

### What does not change

- The channel labels, the leading `L:` `C:` `H:` addons, and the accessible names.
- `hex` and `named`, which never had a selector.
- Per-channel error marking from `frontend-channel-errors`.
- The backend. It already accepts every form this spec allows, which is why no API change
  accompanies it.

## Testing Strategy

`npm run typecheck && npm test && npm run lint && npm run build`.

Baseline: **259 tests** on `feat/channel-errors`. Expect the total to fall — tests asserting
unit selection are deleted, not rewritten.

Tests that must exist:

- A value typed with each unit — `180`, `180deg`, `0.5turn`, `100grad`, `2rad`, `100%`,
  `none` — reaches `assembleColor`'s output **unmodified**. The regression guard for the bug
  above: assert the exact assembled string, since a test checking only that the input appears
  somewhere would pass against `spell()`'s `50%deg`.
- `50%` typed into a hue field assembles `hsl(50% 100% 50%)` and nothing else. This is the
  reported defect; it must fail against the current code.
- A bare number per channel per format assembles without a unit appended, asserted for all
  seven channel formats so a surviving default for one format cannot hide.
- Pasting `hsl(0.5turn 100% 50%)` puts `0.5turn` in the hue field verbatim.
- No test references a unit selector, and `grep` finds no `ChannelUnit` outside history.

## Boundaries

- **Always:** pass the typed value through untouched; delete the unit machinery rather than
  orphan it; assert exact assembled strings.
- **Ask first:** changing a placeholder's range or the unit form it bets on; changing what a
  bare number means.
- **Never:** append, strip or convert a unit; reintroduce per-channel unit state; infer a
  unit from the value in order to store it somewhere.

## Success Criteria

- [ ] Typing `50%` into `hsl`'s hue sends `hsl(50% 100% 50%)`, and the error names the hue
      channel rather than reporting `50%deg`.
- [ ] Typing `0.5turn` into a hue field sends `0.5turn`.
- [ ] Typing `100` into `hsl`'s saturation still succeeds, as it does today.
- [ ] Hue placeholders read `0-360`, and percentage channels keep `0-100%`.
- [ ] No unit selector remains in the UI or the codebase.
- [ ] Verified in a browser against the deployed backend.

## Out of Scope (Deferred)

- Client-side unit validation. The backend is authoritative and now reports per channel.
- Showing which units a channel accepts anywhere in the UI.
- `outputFormat`, still deferred.

## Open Questions

None.
