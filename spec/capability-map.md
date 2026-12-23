# Capability Map: Frontend Stack Revamp

Status: approved

| Module id | Responsibility | Depends on |
|---|---|---|
| `frontend-tooling-foundation` | TypeScript with strict `tsconfig`, Vitest + React Testing Library, dead-tooling removal, backend URL to env, Sentry env fix | — |
| `frontend-component-library` | shadcn (Base UI + Tailwind) init; replace the eleven hand-rolled component directories | `frontend-tooling-foundation` |
| `frontend-form-handling` | TanStack Form replacing the hand-rolled state and validation in `src/Form/index.jsx` | `frontend-component-library` |
| `frontend-format-selector` | Explicit format control, per-format validation, sends `colorFormat` | `frontend-form-handling` |

**Build order:** `frontend-tooling-foundation` -> `frontend-component-library` ->
`frontend-form-handling` -> `frontend-format-selector`

Strictly sequential, and the dependencies are structural rather than stylistic: the form
cannot be rebuilt on components that do not exist, and the selector is a form control.

Each module carries its own tests. Testing is not a fifth module — it would be a spec with
nothing to assert. The foundation's acceptance is that the harness works at all; real
behaviour tests arrive with the modules that introduce behaviour.

## Branching

Start from `fix/original-color-field`, which is pushed and unmerged. That branch's one-word
fix is absorbed by `frontend-component-library`, which rewrites `src/Results` and
`src/SwatchPair` wholesale. If the operator merges it to `main` first, branch from `main`
instead — the choice affects no module's content.

## Cross-repo contract

`frontend-format-selector` codes against the enum frozen in
`jellyfish-backend/spec/capability-map.md`:

```
colorFormat: "named" | "hex" | "rgb" | "hsl" | "hwb" | "lab" | "lch" | "oklab" | "oklch"
```

Required, one per request, governing `backgroundColor` and every `foregroundColor` entry.
The module id is deliberately unchanged from the backend map, where it was recorded as
deferred, so the deferral there and the module here are traceably the same work.

## Decisions carried by every module

- **Full TypeScript.** Every file becomes `.ts`/`.tsx` under a strict `tsconfig`.
- **In-place migration.** Converted on a branch, file by file, so history stays continuous
  and each step is reviewable. No fresh scaffold.
- **shadcn defaults adopted.** The existing layout structure is kept — form sidebar plus
  results panel, swatch grid — but components look like shadcn out of the box. Restyling
  them to reproduce today's hand-rolled appearance would reintroduce the burden being
  removed.
- **React stays at 18.2.** One fewer variable in flight; shadcn, Base UI and TanStack Form
  all support it.
- **shadcn components are copied into the repo** by its CLI, not installed as a dependency.
  They become our code, to be typed and tested like any other.
- **Verify shadcn's Base UI setup against the current official documentation at
  implementation time.** Its CLI invocation and Base UI support are recent and
  version-sensitive; no spec here hardcodes a command, for the same reason this project does
  not trust its own README.

## Deferred

- **Redesign.** Layout and visual language are out of scope for a stack migration; a
  redesign would need its own spec.
- **React 19.**
- **A backend-driven format list.** The enum is duplicated as a frontend constant rather
  than fetched, since the backend exposes no endpoint describing it.
- **Backend warm-up and retry.** Lives only on `origin/seer/fix/backend-cold-start` @
  `6021e7b`, whose pull request (frontend #5, opened by the Sentry app) was closed
  deliberately rather than merged. It adds a mount-time ping to trigger Render's cold start,
  a "Connecting to server..." banner, and a single 3-second retry on network error — none of
  which any module spec here covers. It edits `src/App.jsx`, which no longer exists under
  that name, so it cannot be merged as-is and would need respecifying against the current
  TypeScript code. Recorded because the branch is the sole remaining copy and nothing else in
  this repository mentions it exists.
