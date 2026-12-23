# Spec: frontend-tooling-foundation — V1

Module id: `frontend-tooling-foundation` (see `capability-map.md`)
Status: proposed
Depends on: nothing. First in the build order.

## Objective

Put a type checker and a test runner under this repo, and clear out the tooling that is
either dead or silently broken, so the three modules after it have something to stand on.

Today there is no type checking, no test runner, and no linter. Two of the three problems
named by the operator — components that are not type safe, and no way to verify frontend
behaviour — are foundation problems rather than component problems, and are solved here.

**Success looks like:** `tsc --noEmit` passes over a fully-migrated `src/`, and a smoke test
renders `App` through React Testing Library.

## Tech Stack

Added: TypeScript, Vitest, React Testing Library (`@testing-library/react`,
`@testing-library/jest-dom`, `@testing-library/user-event`), `jsdom`.

Kept: React 18.2, Vite 7.1.3, Tailwind 4 via `@tailwindcss/vite`, Prettier,
`@sentry/react`, `class-variance-authority`, `clsx`, `@heroicons/react`.

Package manager is **npm** — `package-lock.json` (lockfileVersion 3) is the only lockfile,
despite `README.md:19` offering yarn. Do not introduce another.

Vitest rather than Jest: it reads the existing Vite config, so the Tailwind plugin and path
resolution work without a second build pipeline to keep in sync.

## Commands

After this module, these must all exist and pass:

```
Install:    npm install
Dev:        npm run dev
Build:      npm run build
Test:       npm run test
Test watch: npm run test:watch
Typecheck:  npm run typecheck      # tsc --noEmit
Format:     npm run format:check
```

`npm run build` must type-check as part of the build, not merely transpile.

## Project Structure

```
tsconfig.json            NEW - strict
vitest.config.ts         NEW, or test config merged into vite.config.ts
src/test/setup.ts        NEW - jest-dom matchers, RTL cleanup
src/App.test.tsx         NEW - the smoke test
src/**/*.tsx             all components renamed from .jsx
src/instrument.ts        renamed from .js
vite.config.ts           renamed from vite.config.js
vite.config.mjs          DELETED - inert duplicate
```

## Behaviour

### TypeScript migration

Every file under `src/` becomes `.ts` or `.tsx`. `tsconfig.json` is strict: `strict: true`,
`noUncheckedIndexedAccess`, `noImplicitOverride`, `jsx: react-jsx`.

Props get real interfaces. No `any`, and no `@ts-ignore` or `@ts-expect-error` to get the
migration green — if a type is genuinely unknown, use `unknown` and narrow it.

The API response is typed explicitly, because an untyped response is what allowed
`result.originalHex` to read `undefined` with nothing complaining:

```ts
interface ColorResult {
	original: string;
	rgba: string;
	rgbaValues: { r: number; g: number; b: number; a: number };
}

interface ColorsResponse {
	backgroundColor: string;
	results: ColorResult[];
	status: 'success';
}
```

Derive these from the backend implementation at
`/Users/jessebox/code/jellyfish-backend/src/colors.py:88-94` and `src/app.py:74-80`,
read-only. Do not derive them from either repo's README or `API_USAGE_EXAMPLES.md`; both are
known-drifted, and the field is `original`, never `originalHex`.

### Dead tooling removed

Remove from `package.json` and the lockfile:

- `@babel/core`, `@babel/preset-env`, `@babel/preset-react` — no Babel config consumes them.
- `autoprefixer`, `postcss` — Tailwind 4 via `@tailwindcss/vite` does not need them.

Delete `vite.config.mjs`. It is a near-duplicate of `vite.config.js` and Vite resolves `.js`
first, so it has never been read.

Before removing any of these, confirm by inspection that nothing imports or configures them.
If something does, keep it and say so in the report rather than forcing the removal.

### Backend URL to env

`src/App.jsx:28` hardcodes `https://jellyfish-backend.onrender.com/api/colors/`. Move it to
`import.meta.env.VITE_API_BASE_URL`, with the deployed URL as the committed default in
`.env` so a fresh clone still works. Add `.env.example` documenting it.

### Sentry environment fix

`src/instrument.js:4,18` keys `tracesSampleRate` off `process.env.NODE_ENV`. Vite does not
define `process.env` in a browser build, so that expression never reflects the build mode —
verify this against the built bundle rather than assuming. Replace with `import.meta.env.DEV`
or `import.meta.env.MODE`.

Leave the hardcoded DSN at `src/instrument.js:3` alone; relocating or rotating it is not this
module's job.

### Repository hygiene

**Corrected after this spec was written:** an earlier audit reported `dist/` and
`src/.DS_Store` as tracked despite `.gitignore:9`. They are not, and never have been at any
commit — they exist on disk, untracked, which is what that audit actually observed. No
untracking is required. Do not change the tracking state of anything, and never
`git add -A` from the repository root.

## Testing Strategy

Vitest with the `jsdom` environment, React Testing Library, tests colocated as
`*.test.tsx` beside the component they cover.

This module adds exactly one test: a smoke test that renders `App` and asserts the heading
and the form's submit control are present. Its purpose is to prove the harness runs, not to
cover behaviour — behaviour tests belong to the modules that introduce behaviour.

Query by accessible role and name, not by CSS class or test id. Class names are about to be
replaced wholesale by `frontend-component-library`, so any test coupled to them would break
for reasons unrelated to behaviour.

The smoke test must not perform a real network request. Stub `fetch` at the test boundary.

## Code Style

Prettier governs formatting and its existing config is authoritative — tabs, 4-wide, single
quotes. Do not change `.prettierrc`.

Write the code without comments; let naming carry the meaning.

## Boundaries

**Always**
- Run `npm run typecheck`, `npm run test` and `npm run build` before committing; all pass.
- Keep the app functionally unchanged — this module is infrastructure only.
- Use npm.

**Ask first**
- Adding ESLint. Valuable, but it is a separate decision with its own config surface.
- Upgrading React, Vite or Tailwind.
- Changing `.prettierrc`.
- Any change to rendered output or user-visible behaviour.

**Never**
- Push `main`, or force-push a branch with an open PR.
- Open, merge, or close a pull request.
- Use `any`, `@ts-ignore` or `@ts-expect-error` to reach a green type check.
- Commit `.env.sentry-build-plugin` — it holds a `SENTRY_AUTH_TOKEN` and is gitignored at
  `.gitignore:98`. Verify it is still ignored; never stage it.
- Commit secrets of any kind.
- Delete or skip a test to reach green.

## Success Criteria

1. Every file under `src/` is `.ts` or `.tsx`; no `.jsx` or `.js` remains there.
2. `npm run typecheck` passes with no `any`, `@ts-ignore` or `@ts-expect-error` in `src/`.
3. `npm run build` type-checks and succeeds.
4. `npm run test` runs and the `App` smoke test passes.
5. `vite.config.mjs` is gone; exactly one Vite config remains.
6. `@babel/*`, `autoprefixer` and `postcss` are gone from `package.json` and the lockfile.
7. The API base URL comes from `import.meta.env.VITE_API_BASE_URL`, with `.env` and
   `.env.example` present.
8. Sentry sampling keys off `import.meta.env`, verified in the built bundle.
9. Nothing changed tracking state. (`dist/` and `src/.DS_Store` were already untracked; see Repository hygiene.)
10. The app still builds and runs with no user-visible change.
11. Committed and pushed on a branch off `fix/original-color-field`. No PR opened.

## Out of Scope (Deferred)

- **ESLint.** Worth having; a separate decision.
- **shadcn, TanStack Form, the format selector** — later modules.
- **The generic foreground error message bug** at `src/Form/index.jsx:152-157`, which
  overrides every specific message and renders backend failures as validation errors. It
  belongs to `frontend-form-handling`; do not fix it here, since this module must not change
  behaviour.
- **The hardcoded Sentry DSN** and `sendDefaultPii: true` at `src/instrument.js:3,7`.
- **Deployment configuration.** None is discoverable in this repo.
