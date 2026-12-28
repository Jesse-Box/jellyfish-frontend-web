# Spec: frontend-error-summary — V1

Module id: `frontend-error-summary`
Status: approved
Depends on: nothing structurally. `frontend-color-navigation` and `frontend-channel-arrows`
have **shipped** — `main` at `1dbbc5d` — so the form this builds on is settled.
Amends: `SPEC-frontend-validation-ux.md` and `SPEC-frontend-channel-errors.md`, which specified
the per-card alerts this module replaces

## Objective

Report every validation failure in one place, in one UI, and **announce it to a screen reader
user when they submit**.

**Success looks like:** pressing "Create Transparent Colors" with anything wrong moves focus to
a summary that names every problem and links to each offending field — whether the problem was
caught in the browser or returned by the API.

## The two defects

**1. A failed submit is silent for a screen reader user.** This is the serious one. Client-side
validation fails, `form.handleSubmit()` rejects, no request is sent, and the only feedback is
inline text appearing next to fields the user is not looking at. Nothing receives focus and
nothing is announced. A blind user presses the button and, as far as their screen reader is
concerned, nothing happens.

**2. Client and API failures use different UIs, arbitrarily.** A client-side failure renders only
the per-colour text at `src/Form/ColorFields.tsx:219-223`. An API finding renders a card-level
alert — `aria-label="Foreground color errors"` at `src/Form/index.tsx:579`, and
`"Background color errors"` at `:482` — while unmappable API errors render a third alert,
`"Submission error"` at `:386`. Three presentations, split by where the error came from rather
than by anything the user cares about.

## The pattern this follows

[GOV.UK Design System error summary](https://design-system.service.gov.uk/components/error-summary/),
which the operator named. Its requirements, as read from that page. One of them — the live
region — this app deliberately departs from on the evidence of a VoiceOver session; the table
records the pattern, not our final markup:

| Requirement | Quoted or paraphrased |
|---|---|
| Placement | "at the top of the `main` container … above the `<h1>`" |
| Heading | `<h2>` reading **"There is a problem"** |
| Announcement | "GOV.UK Frontend will automatically move keyboard focus to the Error summary component", with `role="alert"` on a **nested** div, not the root — **this app diverges: the live region was removed after it double-announced, see *Answered*** |
| Links | "You must link the errors in the error summary to the answer they relate to" |
| Inline messages | **Both**: "you must show both an error summary and an error message next to each answer that contains an error", and they "must use identical wording" |
| Always | "Always show an error summary when there is a validation error, even if there's only one" |
| Trigger | On submit. No live validation |
| Page title | Prefix the `<title>` with `"Error: "` |

## Behaviour

### One summary, at the top of the form

Replaces all three current alerts. Rendered as the first child of the `<form>`, above the Color
Format card.

- `<h2>There is a problem</h2>` as its accessible name. Not `aria-label` — a real heading, so it
  joins the heading navigation `frontend-color-groups` established.
- **No `role="alert"` anywhere** — not on the root, not nested. The pattern ships one; it
  double-announced here and was removed after VoiceOver testing. See *Answered*. The focus move
  is the sole announcement mechanism.
- One `<li>` per problem, each an `<a href="#fieldId">`.
- Shown only after a submit attempt. Never during typing — this is not live validation, and the
  existing `onSubmit` validators stay as they are.

### What it lists, and in what order

Document order, so the summary mirrors the form: the format selector, then the background
colour, then each foreground colour in display order. GOV.UK gives no ordering guidance;
mirroring the form is the only order a user can predict.

| Problem | Links to |
|---|---|
| No format chosen | `#colorFormat` (`src/Form/index.tsx:432`) |
| Background colour invalid | its first invalid channel — `backgroundInput-<key>`, or `backgroundInput-value` for the single-input formats |
| Foreground colour invalid | its first invalid channel — `foregroundInput-<entryId>-<key>`, or `-value` |
| An API error that maps to no field | **no link** — rendered as plain text |

The invalid-channel information already exists: `invalidChannels` is computed by
`faultingChannels` and threaded into `ColorFields`, so the link target is derivable without new
state.

**Client-side and API failures are listed identically.** Nothing in the summary distinguishes
where a problem came from, because the distinction is ours, not the user's.

### Wording

The summary entry reads `<colour name>: <message>` — `Color 2: Please enter a color value!` —
while the inline message reads `<message>` alone.

**The message text is identical; the colour name is an identification prefix.** GOV.UK's fields
carry visible labels, so their link text needs no prefix. Ours are channels inside a repeated
structure where "Please enter a color value!" alone would appear several times identically. The
prefix is the minimum that makes each entry distinguishable, and it matches the prose the
foreground alert already produces at `src/Form/index.tsx:596`.

### Focus and announcement

On a **failed** submit, move focus to the summary. It takes `tabindex="-1"` so it can receive
programmatic focus without becoming a tab stop.

- Focus moves only when the submit actually failed, never on a successful one.
- Moving focus out of the foreground list triggers `resetColorListEntry` from
  `frontend-color-navigation`, which is correct — the colour list's entry point resets to the
  first colour. Assert it rather than discovering it.
- The inline messages keep appearing — but see *Inline messages must cover API errors too*,
  which is a change, not a continuation.

### Inline messages must cover API errors too

**This is a behaviour change, and an earlier draft of this spec got it wrong by calling the
inline messages "unchanged".** They are not currently sufficient.

Today the inline `<p>` is fed by `error={clientError}` alone (`src/Form/index.tsx:534`, `:683`).
API findings feed `invalid` and `invalidChannels` instead, which drive `aria-invalid` styling and
nothing else — **an API error's message appears only in the card alert**. Remove those alerts
without changing this and an API message would exist only in the summary, which breaks the
pattern's "both" requirement and loses the message from beside the field it concerns.

So the `error` prop must carry an API finding's message when there is no client error for that
colour:

- For a foreground colour, the message from its entry in `targets`.
- For the background, the message from `backgroundBackendErrors`.
- Client error takes precedence where both somehow exist.

**The two sources cannot collide in practice**, which is why the precedence is a formality: a
client-side failure rejects the submit, so no request is sent and no API finding can arrive for
the same colour; conversely an API finding only exists because client validation passed.

This is also what makes "identical wording" true rather than aspirational — the summary entry's
message and the inline message become the same string by construction, read from the same place.

### The warning icon moves from the colour to the field

Operator decision, added after the summary was built. Today one `TriangleAlert` renders per
*colour* when anything in it is invalid (`src/Form/ColorFields.tsx:101-106`, placed at
`:163`). It says something in this colour is wrong without saying what.

**Each invalid input gets its own trailing warning icon instead, and the per-colour triangle
goes.** The per-channel information already exists — `channelInvalid` is computed per channel
from `invalidChannels` — so this is a relocation, not new logic.

- The icon is a trailing `InputGroupAddon` with `align="inline-end"`, which
  `src/components/ui/input-group.tsx:30` already supports.
- It stays `aria-hidden`. `aria-invalid` on the input already conveys invalidity to assistive
  technology, and the inline message already carries the reason; the icon is a sighted-user
  affordance and must not announce.
- It is **additive to styling that already exists**: `InputGroup` turns its border and ring
  destructive when it contains `[aria-invalid=true]` (`input-group.tsx:15`). The icon makes
  explicit what was previously inferable from colour alone — which matters for SC 1.4.1, since
  colour was doing that work unaided.

**The bare-`Input` branches need handling, and this is the only fiddly part.** The `named` format
and the no-format-chosen state render a plain `<Input>` rather than an `InputGroup`
(`src/Form/ColorFields.tsx`'s non-channels branch), so they have no addon slot. Either wrap them
in an `InputGroup` so every branch has the same trailing affordance, or position the icon
without one — **wrapping is preferred**, because it makes all three branches consistent and reuses
the destructive border styling they currently miss. Do not leave those branches without an icon.

### The page title

Prefix `document.title` with `"Error: "` while a summary is shown, and restore it when it
clears.

**Flagged as a decision, not a detail.** This is the one part of the pattern that reaches outside
the form, and this is a single-page app where the title is otherwise static
(`index.html`). It is in the pattern because screen readers announce the title on navigation;
in an SPA with no navigation its value is smaller. Include it, but if it proves noisy in use it
is the first thing to drop.

### What must not change

- The `onSubmit` validators, the messages they produce, `colorFieldError`, `findBlankChannels`,
  and `resolveForegroundErrors`.
- Per-channel `aria-invalid` and `aria-describedby`, including the only-the-faulting-channel
  behaviour `frontend-channel-errors` specified.
- Every accessible name, the circled numerals, the heading structure, tab order through the
  colours, and both arrow-navigation modules.
- A successful submission: no summary, no focus move, no title change.

## Tech Stack

Inherits the repo. `src/components/ui/alert.tsx` already exists and is the natural basis.
**No new dependency.**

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
src/Form/ErrorSummary.tsx            NEW — the component
src/Form/index.tsx                   collects problems, renders the summary, removes three alerts
src/Form/errorSummary.test.tsx       NEW
src/Form/validationUx.test.tsx       assertions about the removed card alerts, restated
src/Form/channelErrors.test.tsx      likewise
```

## Testing Strategy

React Testing Library with `user-event`, querying by accessible role and name.

Required coverage:

- **A failed submit announces.** Submit with an empty foreground colour and assert the summary
  has focus. **This is the defect the module exists for** — assert focus, not merely presence,
  because presence is what already half-works today.
- **Client and API failures produce the same UI.** One test submits an empty value, another
  mocks an API finding, and both assert a summary entry in the same place with the same
  structure.
- **Every entry links to its field**, and following the link focuses that field. Cover the
  format selector, a background channel, and a foreground channel.
- **The link targets the *faulting* channel**, not the colour's first channel, when only one
  channel is at fault.
- **An unmappable API error appears as text with no link.**
- **Each invalid channel carries its own trailing icon**, and no per-colour triangle remains.
  Assert per channel: with only green at fault, green has the icon and red and blue do not.
- **The icon does not announce** — it is `aria-hidden`, and the input's accessible name and
  description are unchanged by its presence.
- **Every input branch has the affordance**, including `named` and the no-format state.
- **Inline messages appear for API errors too, not only client ones.** Mock an API finding for
  colour 2 and assert its message renders in colour 2's inline `<p>`, not merely in the summary.
  This is the behaviour change in this module and the easiest thing to leave undone, because the
  summary alone looks correct.
- **The summary entry and the inline message carry the same message string**, asserted for both a
  client failure and an API finding.
- **Order mirrors the form**: format, background, then foreground colours in display order.
- **A successful submit shows nothing** and does not move focus or touch the title.
- **No `role="alert"` anywhere in the summary**, root or descendant, so nobody reinstates the
  live region on the strength of the pattern alone. The focus-on-failed-submit test is the only
  guard on the announcement now, so it stands alone and is named for that.
- **The colour list's entry point resets** when focus moves to the summary.
- Every assertion from `frontend-color-groups`, `frontend-color-navigation` and
  `frontend-channel-arrows` still passes unmodified.

Mutation-check the focus assertion and the faulting-channel link.

Baseline: **343 tests across 21 files** on `main` at `1dbbc5d`, verified by execution.

## Code Style

Match the existing components. Annotate props; no `any`. No code comments.

## Boundaries

**Always**
- Run all four gates and confirm CI is green on the PR.
- Keep the summary's heading a real `<h2>`, not an `aria-label`.

**Ask first**
- Changing any validation message's wording.
- Dropping the page-title prefix.
- Any change to `src/components/ui`.
- Live validation of any kind.

**Never**
- Push `main`, or force-push a branch with an open PR.
- Open, merge, or close a pull request unless explicitly asked for that action.
- Add `role="alert"` anywhere in the summary. It double-announced; see *Answered*.
- Remove the inline per-field messages. The pattern requires **both**.
- Leave API findings without an inline message. That is the state this module exists to fix, and
  the summary alone looks right while it is still broken.
- Move focus on a successful submit.
- Distinguish client from API failures in the UI.
- Use `any`, `@ts-ignore` or `@ts-expect-error`.
- Assert on CSS classes in tests.
- Weaken or skip a test to reach green.

## Success Criteria

1. A failed submit moves focus to the summary, asserted as focus.
2. One summary replaces all three existing alerts.
3. Client-side and API failures are presented identically.
4. Every field-mappable entry links to its faulting field, and following the link focuses it.
5. Unmappable API errors appear as text without a link.
6. Inline per-field messages remain **and now cover API findings as well as client failures**,
   carrying the same message string as the corresponding summary entry.
7. The heading is a real `<h2>` reading "There is a problem", and no `role="alert"` appears
   anywhere in the summary.
8. Entries mirror form order.
9. A successful submit changes nothing.
10. Each invalid input carries a trailing `aria-hidden` warning icon, the per-colour triangle is
    gone, and every branch including `named` has the affordance.
11. All four gates pass and CI is green.

## Out of Scope (Deferred)

- **Live validation.** The pattern is explicit that the summary is a submit-time thing.
- **A success confirmation.** Announcing a *successful* conversion to a screen reader user is a
  real gap and a sibling of this one, but it is its own decision about live regions.
- **Error counts** — "There is 1 problem" versus "There are 3 problems". GOV.UK uses fixed
  wording; pluralising is a later refinement.
- **Anything in the results panel.**

## Answered

### The nested live region does double-announce — observed, remedy still open

**The operator drove this with VoiceOver and reports: "the validation Message is repeated
twice."** That settles the observation half of the original open question. GOV.UK ships the
focus move and the live region together, and here they compound rather than reinforce: the
problem list is announced once by `role="alert"` and once when focus lands on the summary and
the screen reader reads its subtree. The heading is not duplicated, which fits — it sits outside
the live region, so only the list is in both paths.

**Do not re-add or re-justify a live region here on the strength of the GOV.UK pattern alone.**
The pattern's authority was the reason it was built this way, and it has now been contradicted by
direct observation in this app.

**Resolved: the live region is gone, and the premise behind removing it was verified rather than
argued.** Removing `role="alert"` leaves the focus move as the only announcement, which assumes
that focusing the summary causes a screen reader to read its contents. That assumption could not
be verified from the DOM — it is screen-reader behaviour, not markup — and the focus target is a
generic `<div>` with no role and no accessible name, which is the weakest case for focus-based
announcement. If the assumption had been wrong the result would have been silence: the exact
defect this module exists to prevent, and strictly worse than hearing the message twice.

So it was checked before anything was removed. **The operator removed the attribute and drove it
with VoiceOver: the duplication went away and the list is still spoken.** Focusing a role-less,
name-less container does announce its subtree. That is now an observation, not an argument.

The check cost one VoiceOver session and settled a question that reading the source could not.
The next person facing a similar choice should take the same route rather than reasoning from the
pattern: GOV.UK ships the focus move and the live region together, and in this app they compounded.

**Fallback if the focus announcement ever proves unreliable on another screen reader:** move focus
to the `<h2>` instead of the summary root. The heading is a named element, which is the reliable
case for focus announcement, and the list would no longer sit inside the focused element — so the
duplication would not return even if a live region were reinstated alongside it. Nothing in the
current structure forecloses that change.

The wrapper `<div>` that carried `role="alert"` was removed with it. It had no class and no
purpose beyond holding the attribute, and Tailwind's preflight zeroes list margins, so the `<ul>`
stretches as the flex item exactly as the wrapper did.

### The `"Error: "` page-title prefix is implemented, and argued against

Implemented, and the operator has not ruled on it. Recorded here so the reasoning is in the repo
rather than only in a report.

**The view from implementing it: it is inert in this app, not merely low-value.** The prefix earns
its place in a multi-page service because screen readers announce the document title on
navigation — which is precisely when a user lands on a re-rendered page carrying errors. This
application has no navigation. The title changes beneath a user who has *already* been moved to
the summary by the focus call and *already* been told the same thing by the live region, making
it a third delivery of information that has been given twice, surfacing only in a browser tab they
may never look at.

It costs one `useEffect` and nothing depends on it, so it is cheap to keep and cheap to drop. If
it is ever judged noise, there is no argument for retaining it.

## Open Questions

1. **Should the summary persist after the user starts fixing things, or clear on edit?** GOV.UK
   does not say. Persisting risks a stale list; clearing risks removing the thing the user is
   reading. The safer default is to persist until the next submit, and that is what this spec
   assumes.
