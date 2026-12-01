---
inclusion: always
---

# Tech Stack & Commands

## Stack

- **React 18** + **TypeScript 5** (strict mode), built with **Vite 5**.
- **react-router-dom 6** for routing (`src/App.tsx`); root and unknown paths redirect to `/import`.
- **Dexie 4** (+ `dexie-react-hooks`) as the IndexedDB wrapper for all persistence — see `src/lib/db.ts`. Pages read via `useLiveQuery` so writes (import/append/clear) propagate to every open view automatically.
- **xlsx (SheetJS)** for parsing uploaded CSV/XLS/XLSX files, pinned to a direct CDN tarball URL in `package.json` (not the npm registry package) — don't "fix" this to `xlsx@latest` from npm without checking why the pin exists.
- **Vitest 2** for unit tests; **ESLint 9** + `@typescript-eslint` for linting.
- No backend. No network calls at runtime other than loading the app's own static assets. This is a hard architectural constraint, not an oversight — see `product.md`'s "Workspace Scan is fully local" invariant and the design doc's "client-only" framing.

## Project type

This is a single-page, browser-only app. There is no server code, no API routes, and no `.env`-driven runtime config. Don't introduce a backend, server-side rendering, or a build step that assumes Node-only APIs are available at runtime in `src/`.

## Commands

Run from the workspace root (`/Users/meetme/Desktop/AGI/KiroFolder/PQCReady`):

```bash
npm run dev        # start the Vite dev server (do not run this yourself — ask the user to run it; it's long-lived)
npm run build       # tsc -b (project references) then vite build -> dist/
npm run preview     # preview the production build locally
npm run lint         # eslint .
npm run test         # vitest run (single run, not watch mode)
```

- Use `npm run test` (not `vitest` directly) so it runs once and exits rather than entering watch mode.
- `npm run build` type-checks via `tsc -b` before bundling — a type error fails the build, not just the lint step.
- There is no ESLint config file in the repo despite the `lint` script; if `npm run lint` errors because of a missing config, surface that to the user rather than silently adding one unasked.

## TypeScript configuration notes

- `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `noFallthroughCasesInSwitch: true` are all enabled in `tsconfig.json` — write code that satisfies these, don't disable them to make an error go away.
- `lib` includes `DOM.AsyncIterable` specifically to support `FileSystemDirectoryHandle`'s async iteration (`entries()`/`values()`/`keys()`) used by the Workspace Scanner. `src/fileSystemAccess.d.ts` adds only the one ambient member (`Window.showDirectoryPicker`) that the DOM lib doesn't yet declare — don't redeclare types the DOM lib already provides there.
- `module: "ESNext"`, `moduleResolution: "bundler"` — this is a Vite-native setup; don't add CommonJS (`require`) usage in `src/`.

## Testing conventions

- Tests live beside the module they test, suffixed `.test.ts` (e.g. `src/lib/normalize.ts` / `src/lib/normalize.test.ts`), run by Vitest.
- The design doc's priority for test coverage is the pure logic in `src/lib/*` (normalization, classification, calculations) — that's where correctness properties live. Don't add tests unless the user asks; when they do ask, favor this existing pattern over introducing a new test runner or location.
