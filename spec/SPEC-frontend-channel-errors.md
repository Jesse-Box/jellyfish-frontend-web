# Spec: frontend-channel-errors — V1

Module id: `frontend-channel-errors`
Status: proposed
Depends on: `backend-channel-attribution` in `jellyfish-backend` — must ship first
Extends: `SPEC-frontend-validation-ux.md`, `SPEC-frontend-structured-input.md`

## Objective

Mark only the channel inputs that are actually invalid.

Since `structured-input` split each colour into one input per channel, a single colour-level
error paints every box red. Verified at `src/Form/ColorFields.tsx:181`: every
`InputGroupInput` in the channels branch receives `aria-invalid={isInvalid}`, where
`isInvalid` is one card-level flag — `Boolean(error) || invalid`. There is one error to go
around and three boxes to put it on, so all three take it.

A user who types `50%` into oklch's hue sees lightness and chroma accused of a fault they
don't have, and the message — `Invalid foregroundColor format: oklch(0.7 0.2 50%)` — hands
back the string they just typed without saying which part of it was wrong.

**Success looks like:** the hue box rings red, lightness and chroma do not, and the message
reads `Hue can't be a percentage, got "50%"`.

## Behaviour

### Two sources of channel-level fault, not one

The two failure classes are distinguished by who can possibly know the answer, and they are
handled by different mechanisms. This is the central structure of the change.

| Class | Example | Who knows *which channel* | Mechanism |
|---|---|---|---|
| A blank channel | two of three oklch boxes filled | **Only the frontend** | Local check on submit, no request |
| An unreadable or illegal value | `50%` in a hue slot | **Only the backend** | the `channel` key on the returned finding |

A blank's *position* cannot come back from the server. `assembleColor` drops empty channels
while building the string, so `oklch(0.7 0.2)` would be sent with no record of which third
is missing, and the backend is specified not to guess. Conversely, whether `50%` is legal in
a hue slot is a CSS Color 4 rule the backend already owns in `_FULL_SCALE`; re-deriving it
here would be a second copy of the rules, free to drift from the one that decides the real
answer.

**The local blank check is not a validation gate.** The API rejects a short value list on
its own merits for every caller — verified at `oklch(0.7 0.2)`, `oklch(0.7)`, `oklch()` and
a five-value list, all 400 — and `backend-channel-attribution` gives each a
`wrong-value-count` reason. This check exists because the browser still holds a position the
request has lost, so it can say *which* box rather than *that the colour is invalid*. It
makes one client's message better; it is never what makes the input safe. Removing it must
degrade the message and nothing else.

Verified that the blank case currently reaches the network at all:
`matchesColorFormat('oklch(0.7 0.2)', 'oklch')` returns `true`, because detection is
prefix-based. The short list is caught only by the server.

### Blank channels are caught before submitting

On submit, any started colour with some — but not all — channels filled marks **each empty
box** and shows one message naming them. The request is not sent for that colour.

- A colour with *every* channel blank keeps today's `Please enter a color value!` and marks
  the whole card. Nothing has been started, so no box is more at fault than another.
- A `wrong-value-count` finding that arrives anyway — from a stale tab, a replayed request,
  or any path that bypasses the local check — marks the whole card and renders its
  `message`. The client must stay correct when its own pre-check did not run.
- A colour with every channel filled is assembled and sent as it is today.

### Marked channels come from the finding's `channel`

`ColorError` gains `channel?: string` and `reason?: string`, read exactly as `id` and
`index` are today — optional, and absent on older responses. `readColorErrors` must accept
a finding that carries neither.

`channel` is the channel's **key**, matching `ChannelDefinition.key` in
`COLOR_FORMAT_SHAPES` — so resolving it is a `findIndex` on the current shape, not
arithmetic on a position. `ColorFields` takes the set of keys to mark.

**An unresolvable key falls back, never crashes.** A `channel` that is not a key of the
current shape — including one that arrives for a `text` or `hex` format, or for a format the
selector has changed to since submitting — marks the whole card instead, which is today's
behaviour. `findIndex` returning `-1` is the single check that covers every one of those
cases, where a numeric index needed a range test, an integer test and a sign test.

A finding whose `channel` is absent entirely also marks the whole card.

### The message is rendered, not composed

`message` arrives as a finished sentence — `Hue can't be a percentage, got "50%"` — and is
rendered verbatim. This client builds no sentences from `reason`.

The copy lives in `backend-channel-attribution` because the API is public and must read well
for a caller with no UI; composing it twice would let the two drift while both claimed to
describe the same fault. `reason` is carried on the type for machine use, but **nothing in
the UI branches on it**. If a sentence reads wrongly, the fix is a backend change, not a
client-side override.

Two consequences worth stating, because each removes something a reviewer might expect:

- There is no `reason`→sentence table here and no fallback for an unrecognised code. An
  unknown `reason` needs no handling at all, since the message is already readable. Channel
  names appear as the lowercase label in single quotes, so there is no sentence-case decision
  to make and none to get wrong.
- A new reason code added to the backend reaches the UI with **no frontend change**.

The channel `label` values in `COLOR_FORMAT_SHAPES` must keep matching the names the backend
puts in its messages. They are not duplicated *for* this feature — the labels exist anyway as
the inputs' accessible names — but they are now two copies of one vocabulary, and a message
naming a channel the adjacent field labels differently is the failure to watch for. The
backend quotes its channel names in the same lowercase form, so the two read consistently.

### Blank-channel copy is the one exception

The local blank check never reaches the server, so its wording has no backend to come from
and is owned here. Each empty channel is named by its lowercase `label` in single quotes:

```
'chroma' is required
'chroma' and 'hue' are required
```

Quoting rather than capitalising is deliberate. The `lab` and `oklab` opponent axes are
labelled `a axis` and `b axis`, so sentence case produced `A axis is required`, which fought
the notation the rest of the field already uses — the addon reads `a:` and the accessible
name reads `a axis`. Quoting removes the sentence-case decision instead of special-casing two
channels.

This is the only user-facing error string this client writes, and it exists only because the
request that would have produced one is deliberately not sent.

### What does not change

- Messages stay above the card group, where `validation-ux` put them; this changes which
  inputs are ringed, not where text sits.
- The number markers, the warning triangle, and the card-level `aria-describedby` wiring.
- `hex` and `named` keep one input and one card-level error. They have no channels, so the
  ring was never misplaced for them — the single field is already the right one to mark.
  Their messages get better (`"burgundy" is not a CSS color name` in place of
  `Invalid foregroundColor format: burgundy`) with **no change in this repo**, because the
  message is already rendered verbatim today.
- The alpha channel, which has no input to mark.

## Accessibility

`aria-invalid` moves from every channel to only the faulting ones — it is the programmatic
half of the red ring and must agree with it, or a screen reader and a sighted user get
different answers.

Each channel's `Label` already carries the word form via `channelLabel` (`Foreground color
2 hue`), while the visible addon stays `aria-hidden`. A marked channel must remain
reachable by its accessible name, so the per-channel message is associated with the input
it describes via `aria-describedby`.

Colour is not the only signal: the message names the channel in words, so the information
survives without the ring.

## Testing Strategy

`npm run typecheck && npm test && npm run lint && npm run build`.

Baseline before any change: **231 tests passing** on `feat/structured-input`. Record the
new total.

Tests that must exist — and note that a test asserting a box *is* marked proves nothing
about this change, since today every box is marked. **Every case must assert the unmarked
boxes too.**

- A `channel: "h"` finding on oklch leaves `l` and `c` with `aria-invalid` false. This is the
  regression guard; without the negative assertion it passes against `main`.
- The same key resolves to different fields in different formats — `l` is the first field of
  `lch` and the third of `hsl` — asserted for both, since a lookup that ignores the current
  shape passes either one alone.
- Three findings on one colour mark all three boxes and render three messages.
- A finding with no `channel` marks every box — the preserved fallback.
- A `channel` key the current shape does not have, and one arriving for `hex`, each fall
  back to marking the whole card without throwing.
- Submitting oklch with chroma blank marks only chroma, and **no request is made** —
  assert on the `fetch` stub, since a test that only checks the message would pass if the
  request were sent and the server replied.
- Submitting with every channel blank keeps `Please enter a color value!`.
- A `wrong-value-count` finding received from the server marks the whole card and renders
  its message, proving the client is correct on the path where its own pre-check is absent.
- The finding's `message` is rendered verbatim, asserted against a string the client could
  not have built — if the UI ever reconstructs copy from `reason`, this fails.
- An unrecognised `reason` still renders its `message`, since nothing branches on the code.
- A response with no `channel` or `reason` keys renders exactly as it does today.
- Blank-channel copy, the only string this client owns, is asserted per channel so that
  `'chroma' is required` cannot be a hardcoded `'lightness' is required`, and the lowercase
  quoted form is asserted for an opponent axis as well as a named channel.
- A `hex` or `named` finding renders its message and marks its single field, confirming the
  single-input path is untouched by the channel work.
- `fetch` is stubbed in every new test file. A previous test file reached the live network
  and hung in CI while passing locally.

## Boundaries

- **Always:** assert unmarked channels alongside marked ones; keep `channel` and `reason`
  optional; fall back to the whole card on anything unmappable; keep `aria-invalid` in step
  with the ring; stub `fetch`.
- **Ask first:** changing where messages sit; changing channel `label` text, which must keep
  matching the channel names in the backend's messages.
- **Never:** compose or rewrite an error sentence from `reason`; re-implement CSS validity
  rules on the client; treat a local check as a reason the server needn't validate; infer a
  channel from a message string; mark a channel the user cannot see; send `none` for a blank
  box; resolve a `channel` by position instead of by key.

## Success Criteria

- [ ] Typing `50%` into oklch's hue and submitting rings the hue box alone and reads
      `Hue can't be a percentage, got "50%"`, rendered from the response rather than built
      here.
- [ ] A blank chroma rings chroma alone and reads `'chroma' is required`, with no request
      sent.
- [ ] A response without `channel` behaves exactly as today.
- [ ] All 231 existing tests pass unchanged.
- [ ] Verified in the browser against the deployed backend, not only in jsdom — jsdom
      cannot see a red ring, only the attribute behind it.

## Out of Scope (Deferred)

- Marking a channel as you type. This acts on submit, as validation does today.
- Attributing a position inside a hex string.
- Range feedback for `rgb(300 0 0)`, which the backend clamps rather than rejecting.

## Open Questions

None.
