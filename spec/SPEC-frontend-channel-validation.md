# Spec: frontend-channel-validation — V1

Module id: `frontend-channel-validation`
Status: approved
Depends on: `frontend-error-summary`, in flight on `feat/error-summary`
Amends: `SPEC-frontend-validation-ux.md`, `SPEC-frontend-channel-errors.md` and
`SPEC-frontend-error-summary.md` — the three documents this replaces the accreted parts of

## Objective

Give validation one concept: **the colour is what the user reasons about, the channel is what
the code tracks.**

**Success looks like:** a user sees "Color 2 has a problem, because red and blue are invalid",
fixes red, and blue's problem remains — stated, marked, and still in the summary.

## The root cause this closes

Clearing was never specified anywhere, so each call site invented an answer from whichever
store was in hand. Everything else followed: two lifecycle bugs in a day, an approved spec line
the code has never implemented, and a granularity defect no test can see.

Underneath that sits one assumption, named by the operator: **this project began as a hex-to-RGB
converter where one colour *was* one channel.** That model is still structurally present —
the TanStack field is `foregroundColors[i]`, the colour; `colorFieldError` returns one message
per colour; `EMPTY_COLOR_MESSAGE` is a colour-level message; clearing fires colour-wide.
`frontend-channel-errors` made *marking* channel-precise and left everything beneath it thinking
a colour is the unit. Per-channel inputs are now the rule and single-channel formats the
exception, and the code still has it the other way round.

## The model

**Two levels, and they are not the same level.**

| | Unit | What it owns |
|---|---|---|
| **Colour** | comprehension and presentation | the summary entry, the message, the heading a user navigates to |
| **Channel** | state | which things are invalid, what marks, what clears, and when |

The operator's framing, which this spec takes literally: a user thinks *"Color 2 has an issue"*
and only then *"because R and B have invalid values"*. The summary speaks in colours; the code
reasons in channels.

**The existing blank-channel message already embodies this** — `findBlankChannels` returns
`{ keys, message }` where the message reads `'red' and 'blue' are required`, keyed to a colour,
naming its channels. **The shape was never wrong.** The defect is that
`faultingChannels` (`src/Form/index.tsx:347-355`) gates those keys on `clientError` being
truthy, and the client error clears on the first keystroke into *any* channel. So the keys are
discarded by an edit to an unrelated channel, and with them the marking, the icons and the
message.

`findBlankChannels` is **pure over `(format, value)`**. It needs no error to exist. Computing it
from live values instead removes the defect without changing its shape.

## Behaviour

### Who validates what

| Concern | Owner | Why |
|---|---|---|
| A channel is **empty** | client | Knowable without a round trip, and the commonest mistake |
| A channel's value would make the assembled string **structurally ambiguous** | client | The client *assembles* the string; if it cannot express what was typed, no backend can disambiguate it |
| A channel's value is **semantically wrong** for the format | **backend** | The client cannot do this correctly — see below |

**Client-side format validation is removed.** Operator decision. It cannot be correct for
`named`: the client would need the 148 CSS keywords, which
`capability-map-ergonomics.md` deliberately declined to ship. A validator that is right for
eight formats and structurally incapable for the ninth is worse than none, because it teaches
users to trust it. `validateColor`'s format branch and the
`Please enter a {label} value, for example {example}` message go.

### Clearing: per channel, on edit

**Operator ruling.** This settles `SPEC-frontend-error-summary.md:366-369`, which says "persist
until the next submit" — approved, and never implemented. The code has cleared on edit since
`ef3b8a0`, whose commit body states the rationale: *"editing an input clears only its own card
error, leaving the rest of the list intact for the user to work through."* The spec line is
what changes.

| Trigger | Effect |
|---|---|
| Edit a channel | **that channel** stops being faulted. Other channels of the same colour are untouched |
| Edit a channel with an API finding naming it | that finding is dropped. Findings naming **other** channels survive |
| Format change | everything clears — values and all validation state |
| Response arrives | API findings are replaced wholesale |
| Request throws | nothing clears; see `frontend-error-summary` |
| Clear the form | everything clears |

**Nothing fires during typing before a submit has been attempted.** Faulting is computed from
live values *gated on a submit having happened*, not from the presence of a stale error. That is
the whole fix, and it is not live validation: a pristine form stays silent, which all four
governing specs require.

### What a colour's message says

One message per colour, naming the channels currently at fault — the existing
`findBlankChannels` output, recomputed as channels are fixed. Fix red and
`'red' and 'blue' are required` becomes `'blue' is required`. When none remain, the entry goes.

Each faulting channel's `aria-describedby` points at that one message, as today.

A single-channel format names its channel without quoting it — `A hex value is required` rather
than `'hex value' is required` — because quotes disambiguate among siblings and a lone channel
has none. See *Resolved Questions* 2 for the ruling and the rule.

### Cases that delete themselves

The operator reviewed the four client-side cases. Three stop existing:

- **"Please choose a color format!"** — **gone.** The format selector defaults to `hex`, so the
  state cannot arise. Consequence to record rather than discover: the
  `"Choose a color format first"` placeholder becomes dead and goes with it, and this mildly
  reverses `SPEC-frontend-format-selector.md`'s premise that the user states the format
  explicitly — a default is accepted, never stated. Accepted: `hex` is the primary format this
  app sends.
- **"Please enter a color value!"** — **folded into the blank-channel case.** It exists only
  because `findBlankChannels` returns `null` when *all* channels are blank, so the message can
  read as prose rather than listing every channel. That is a message-aesthetics special case
  wearing a logic branch's clothes. Model `named` and `hex` as **single-channel shapes** and one
  path covers every format, with the message varying by channel count.
- **The format-mismatch message** — **gone**, per *Who validates what*.

What remains client-side: **empty channels, and structural ambiguity.**

### The two bugs this fixes

**Whitespace inside a channel.** `assembleColor` joins channel values with a space:
`return \`${format}(${parts.join(' ')})\``. A channel containing `Hello World` therefore
produces `rgb(Hello World)` — indistinguishable from two channels, because the separator and the
content are the same character. Hex is the same: `#Hello World`.

This is **structural, not semantic** — it is the client's by construction, not the backend's.
Reject whitespace within a single channel's value as a client-side fault, with its own message,
marked on that channel.

**Only one message for two bad channels.** `colorFieldError` returns one string per colour, so
two faults can only ever yield one message. Under this model the message is **derived from the
faulting channel set**, so it names all of them. For blank channels that already works; it must
hold for structural faults too.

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
src/Form/index.tsx                   faultingChannels computed from values; per-channel clearing
src/api/channels.ts                  single-channel shapes for named and hex; whitespace fault
src/api/colorFormat.ts               the format-mismatch validator's callers
src/Form/ColorFields.tsx             per-channel marking driven by the channel set
src/Form/channelValidation.test.tsx  NEW
```

## Testing Strategy

React Testing Library with `user-event`. Query by accessible role and name.

**Every clearing test must use a colour with TWO faults.** The existing suite cannot see the
granularity defect because every clearing test edits a colour with exactly one problem — that is
the single most important instruction here.

Required coverage:

- **Fix one channel, the other survives.** rgb, red and blue blank, submit, type into red:
  assert blue still has its message, its `aria-invalid`, its icon, and its summary entry, and
  that the message now names blue alone.
- **The same for API findings.** Two findings naming different channels; edit one channel;
  assert the other finding survives.
- **An unrelated channel's edit changes nothing.** Green blank, submit, type into red: green's
  state is untouched.
- **A pristine form is silent.** Tab through every field without submitting: no message, no
  icon, no `aria-invalid`, no summary.
- **Whitespace in one channel is faulted on that channel**, with a message, and does not mark
  its siblings.
- **Format defaults to hex** on load, and `"Please choose a color format!"` cannot be produced.
- **No client-side format validation**: a bogus `named` keyword reaches the API rather than being
  rejected locally.
- **Format change clears everything**, unchanged.

Mutation-check the first two.

### Tests to delete

Identified as pinning incidental behaviour. A test that locks in an accident is worse than none.

1. `errorSummary.test.tsx:687` — "clears a network failure on a format change, value-independent
   though it is". Pins an accident and says so in its own title.
2. `structuredInput.test.tsx:265` — subsumed by `channelErrors.test.tsx:186`, under a name that
   contradicts the module that replaced it.
3. `errorSummary.test.tsx:405` — "leaves no per-colour triangle behind" asserts one `svg` in the
   row, which a reinstated triangle would also produce. Rewrite it to count svgs in a row with
   **two** faulting channels, where the rules finally differ.

### Tests that pass for the wrong reason

These will break under this module, and that is correct — they currently pass by accident:

- `index.test.tsx:287` — passes on `hex`, where colour and channel granularity coincide.
- `errorSummary.test.tsx:537` — one finding per colour, so blind to the defect.
- `channelErrors.test.tsx:263` — "verbatim" survives only because `toHaveTextContent`
  substring-matches.

Baseline: the count at the head of `feat/error-summary`. Expect it to **fall** as three cases
delete themselves, and say so with arithmetic rather than padding it back up.

## Code Style

Match the existing components. Annotate props; no `any`. No code comments.

## Boundaries

**Always**
- Compute faulting channels from live values, never from the presence of an error.
- Keep every clearing test on a colour with two faults.
- Run all four gates and confirm CI is green on the PR.

**Ask first**
- Changing any message's wording beyond the deletions above.
- Making the TanStack field per-channel rather than per-colour.
- Any change to `src/components/ui`.

**Never**
- Push `main`, or force-push a branch with an open PR.
- Open, merge, or close a pull request unless explicitly asked for that action.
- Validate during typing before a submit has been attempted. All four governing specs forbid
  live validation.
- Reinstate client-side format validation.
- Clear a whole colour's state because one of its channels changed.
- Use `any`, `@ts-ignore` or `@ts-expect-error`.
- Assert on CSS classes in tests.
- Weaken or skip a test to reach green.

## Success Criteria

1. Fixing one faulting channel leaves its siblings' state intact — message, marking, icon and
   summary entry.
2. A colour's message names every channel currently at fault, and recomputes as they are fixed.
3. API findings clear per channel, not per colour.
4. A pristine form produces nothing until a submit is attempted.
5. The format selector defaults to `hex`; the missing-format message and the no-format
   placeholder are gone.
6. Blank-channel and all-channels-blank are one code path.
7. Client-side format validation is gone.
8. Whitespace within a channel is faulted on that channel.
9. The three accident tests are deleted or rewritten.
10. All four gates pass and CI is green.

## Out of Scope (Deferred)

- **Making the TanStack field per-channel.** The model does not require it — faulting is derived
  from values, so the field can stay the colour. Revisit only if derivation proves insufficient.
- **The `"Error: "` page-title prefix**, which `frontend-error-summary` implements and argues
  against. Separate decision.
- **`submissionError`'s dual role** — part genuine form-level error, part cached derivation of
  API findings. Real, and its own module.
- **Live validation**, in any form.

## Resolved Questions

1. **Does modelling `named` and `hex` as single-channel shapes disturb anything downstream?**
   **Answered: no, and the blast radius was measured before the change.** `kind` is read in
   twelve places, and only six of them were asking about channel count — `channels.ts:176`,
   `:289`, `:338`, `:370` and `index.tsx:89`, `:124`. Those six lost their branch. The other six
   stayed untouched and still need the enum: `assembleColor` and `parseColorPaste`
   (`channels.ts:206`, `:210`, `:245`, `:249`) ask **how the string is spelled**, and
   `ColorFields` (`:128`, `:130`) asks **how it is presented**. `hex` needs its `#` prefix and
   its `#` addon whether it has one channel or none. Splitting the enum is
   `SPEC-frontend-format-shape.md`, and it does not belong to this module.

2. **What message does a single-channel blank produce?**
   **Operator ruling: declarative and unquoted for single-channel formats, unchanged for
   multi-channel.**

   | Shape | Message |
   |---|---|
   | one channel | `A hex value is required`, `A color name is required` |
   | several channels, some blank | `'green' and 'blue' are required` — unchanged |
   | several channels, all blank | `Please enter a color value!` — unchanged |

   In the summary, with the colour prefix: `Color 2: A hex value is required` and
   `Color 2: 'green' and 'blue' are required`.

   **The reason, which is the principle rather than a taste call: the quotes exist to
   disambiguate among siblings.** `'green' and 'blue'` tells you *which of three* channels is at
   fault. With one channel there are no siblings, so quotes would identify a field the user
   cannot confuse with anything, and do no work. One declarative voice throughout; quotes only
   where they disambiguate.

   **Do not "unify" this back into a single template.** The two forms are not an inconsistency
   to be tidied — they are the same rule applied to two different situations.

   The same rule governs the whitespace fault, so the two client-side faults speak with one
   voice: `A hex value cannot contain a space` against
   `'red' and 'blue' cannot contain a space`.

   **The branch is on the shape's total channel count, never on how many channels are blank.**
   A two-channel colour with one blank channel still quotes, because it still has a sibling.
   Branching on the blank count instead is the obvious bug here and
   `channels.test.ts` and `channelValidation.test.tsx` both pin against it.

   **This is a message template, not a second code path.** Criterion 6 removed a branch that
   returned a different fault *shape* (`keys: []`). What replaced it is one detection path, one
   fault shape, one return type, with the wording chosen by a helper — `requiredMessage` and
   `spacedMessage` in `src/api/channels.ts`. If a future change finds itself adding a second
   return shape or a second early return to a finder, that is the thing this module deleted.
