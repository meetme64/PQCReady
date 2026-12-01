---
inclusion: always
---

# Project Structure & Conventions

## Directory layout

```
src/
  App.tsx                  # route table; root and unknown paths -> /import
  main.tsx                 # app entry point
  types.ts                 # ALL shared types/enums live here — single source of truth
  index.css                # global styles (utility-ish class names: card, pill, kpi-*, alert-error, table-wrap)
  fileSystemAccess.d.ts     # ambient typing for Window.showDirectoryPicker only
  components/              # reusable, presentational UI (KpiCard, StatusPill, Layout, WorkspaceScan*)
  pages/                    # one file per route (ImportPage, InventoryPage, DashboardPage, PriorityMatrixPage, MethodologyPage)
  hooks/                    # custom hooks (useWorkspaceScan.ts)
  lib/                      # all business logic: parsing, normalization, classification, calculations, persistence, csv/sample data, workspace scanner
```

## Architectural pipeline — follow this data flow

The app is a one-directional pipeline, and new code should slot into it rather than create a parallel path:

```
File -> importer.readRowsFromFile -> RawImportRow[]
     -> normalize.normalizeRow -> SystemRecord (+ warnings)
     -> algorithmClassification.classifyAlgorithm -> AlgorithmFinding.exposure
     -> db.ts (Dexie/IndexedDB) -> persisted SystemRecord[]
     -> calculations.ts (pure functions of SystemRecord[]) -> page views
```

- `src/lib/calculations.ts` functions are **pure functions of the current `SystemRecord[]`**. No derived/computed value is ever persisted — every page recomputes from the live inventory on each render. Don't cache a computed KPI in IndexedDB or component state as the source of truth; recompute it.
- The **Workspace Scan** (`cryptoScanPatterns.ts`, `workspaceScanner.ts`, `workspaceScanCsv.ts`, `useWorkspaceScan.ts`, `WorkspaceScanPanel.tsx`, `WorkspaceScanResults.tsx`) is deliberately decoupled from this pipeline: it never writes to `db.systems`, and its results never leave page memory. Keep that separation — don't wire scan results into the `SystemRecord` inventory.
- `src/lib/db.ts` is the only module that talks to Dexie directly. Pages/components should go through its exported functions (`replaceAllSystems`, `appendSystems`, `clearAllSystems`, `saveImportReport`, `getLatestImportReport`) or `useLiveQuery(() => db.systems...)`, not open new `Dexie` instances.

## Conventions to match

- **Types**: every shared type, enum, and its `_VALUES` array lives in `src/types.ts`. Add new enums there, not inline in a component.
- **Classification/scoring tables are named constants placed beside the function that uses them**, each with its Framework section citation in a comment (see `CLASSIFICATION_TABLE` in `algorithmClassification.ts`, `HEADER_ALIASES` in `normalize.ts`, the `*_WEIGHT` tables in `calculations.ts`). When adding a new rule, add the citation — don't add an unsourced heuristic silently.
- **A `null` weight means "cannot be scored."** Any new scoring dimension must follow the same pattern used in `computePriorityList`: a `null`-weighted record routes to `insufficientData`, never to a guessed default score.
- **StatusPill** derives its CSS class from the status string itself (`pill-${slug(value)}`), so new enum values automatically render as a pill. If you add a new enum value that should have an intentional color, add the corresponding CSS rule in `index.css` rather than special-casing the component.
- **Formula comments double as documentation.** Each calculation function's JSDoc states its formula/denominator, and `MethodologyPage.tsx` restates the same formula in prose. If you change a formula, update both so they can't drift apart.
- **Empty states, not zero-filled views.** `InventoryPage`, `DashboardPage`, and `PriorityMatrixPage` each explicitly check `systems.length === 0` and render a message directing to Import, rather than rendering KPI cards full of zeros (which could be misread as "zero risk"). Follow this pattern for any new page/view over the inventory.
- **Destructive actions confirm first.** "Clear inventory" uses `window.confirm` before calling `clearAllSystems()`. Match this for any new destructive action.
- **Row ids**: `SystemRecord.rowId` is an internally assigned stable id, not user-visible identity — don't conflate it with `systemId` (the user's own identifier, required and validated on import).

## Where to look first for a given task

| Task | Start here |
|---|---|
| Change how a CSV/XLSX column is parsed or validated | `src/lib/normalize.ts`, `src/lib/importer.ts` |
| Change algorithm -> quantum-exposure classification | `src/lib/algorithmClassification.ts` |
| Change a KPI, breakdown, or priority formula | `src/lib/calculations.ts`, then mirror the change in `src/pages/MethodologyPage.tsx` |
| Change persistence/schema | `src/lib/db.ts` (Dexie version bump needed for schema changes) |
| Change the workspace crypto scan's keyword list | `src/lib/cryptoScanPatterns.ts` |
| Change the workspace scan's traversal/limits | `src/lib/workspaceScanner.ts` |
| Add/modify a page | `src/pages/`, wire into `src/App.tsx` and the nav in `src/components/Layout.tsx` |
| Add a shared type or enum | `src/types.ts` |

For full acceptance criteria and correctness properties behind any of the above, see `.kiro/specs/pqcready/requirements.md` and `design.md`.
