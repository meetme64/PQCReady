# PQCReady Implementation Tasks

Status reflects the actual state of the codebase at the time this file was generated, not an aspirational plan — "Completed" tasks have corresponding files in `src/` and, where noted, have been verified with `npm install` + `npm run build` (passes: `tsc -b && vite build` succeeded, 0 type errors). "Not Started" tasks have no corresponding code yet.

Legend: **Status** — `Completed` | `Ready` (not started, unblocked) | `Blocked` (depends on another task).

## Task 1: Scaffold the Vite + React + TypeScript project
- **Status:** Completed
- **Requirement:** Supports all (infrastructure)
- **Description:** Create the build tooling and project skeleton the rest of the app runs on.
- **Implementation:**
  - `package.json` with React 18, react-router-dom, Dexie, dexie-react-hooks, xlsx (SheetJS), Vite, TypeScript, Vitest
  - `vite.config.ts`, `tsconfig.json`, `tsconfig.node.json`, `index.html`, `.gitignore`
- **Verification:** `npm install` completes (226 packages); `npm run build` runs `tsc -b && vite build` with zero type errors and emits `dist/`.

## Task 2: Define the core data model
- **Status:** Completed
- **Requirement:** 2.1
- **Description:** Define the `SystemRecord`, `AlgorithmFinding`, `ImportReport` types and the explicit enumerations (`CompletionStatus`, `Criticality`, `Exposure`, `ComplianceStatus`, `QuantumExposure`) that every other module validates against.
- **Implementation:** `src/types.ts`
- **Verification:** Compiles under `tsc -b`; imported without error by every `src/lib` and `src/pages` module.

## Task 3: Implement cryptographic algorithm classification
- **Status:** Completed
- **Requirement:** 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8
- **Description:** Classify each recorded algorithm name against the framework's named families (Shor-Vulnerable, Grover-Affected, Quantum-Safe PQC) with a citation, falling back to "Unclassified" rather than guessing; compute a system's worst-case exposure.
- **Implementation:** `src/lib/algorithmClassification.ts` — `classifyAlgorithm`, `parseAlgorithmsCell`, `worstExposure`
- **Verification:** Manually traced each framework-named algorithm (RSA, ECC, DSA, Diffie-Hellman, AES-128/192/256, DES/3DES, CRYSTALS-Kyber, CRYSTALS-Dilithium, SPHINCS+, FALCON) against its expected `QuantumExposure`; unit tests pending (Task 18).

## Task 4: Implement row normalization and validation
- **Status:** Completed
- **Requirement:** 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 1.5
- **Description:** Remap arbitrary column headers onto canonical fields, reject rows missing `systemId`/`systemName`, and coerce any unrecognized enum value to `"Unknown"` with a preserved warning instead of guessing.
- **Implementation:** `src/lib/normalize.ts` — `remapRowKeys`, `normalizeRow`, `HEADER_ALIASES`
- **Verification:** Manually traced blank/unrecognized/valid cases for each enum field; unit tests pending (Task 18).

## Task 5: Implement the CSV/XLSX import pipeline
- **Status:** Completed
- **Requirement:** 1.2, 1.3, 1.4, 1.6
- **Description:** Parse an uploaded `.csv`/`.xlsx`/`.xls` file into header-keyed rows via SheetJS, normalize every row, and assemble an `ImportReport` with read/imported/rejected/warning counts.
- **Implementation:** `src/lib/importer.ts` — `readRowsFromFile`, `buildImportOutcome`, `importFile`
- **Verification:** `npm run build` type-checks the module; end-to-end exercised manually via Task 11's "Load fictitious sample data" path, which reuses `buildImportOutcome`.

## Task 6: Implement the CSV template download and sample dataset
- **Status:** Completed
- **Requirement:** 1.1, 1.9
- **Description:** Provide a downloadable column template with worked examples, and a fixed fictitious sample dataset (clearly flagged `isSampleData: true`) for exploring the app without a real file.
- **Implementation:** `src/lib/csvTemplate.ts` — `buildTemplateCsv`, `downloadTextFile`; `src/lib/sampleData.ts` — `buildSampleImportOutcome`
- **Verification:** Template headers match `HEADER_ALIASES` canonical names; sample dataset includes at least one Shor-Vulnerable, one Grover-Affected, one Quantum-Safe, and one Unclassified algorithm case, plus one fully-Unknown record, to exercise every downstream category.

## Task 7: Implement the IndexedDB persistence layer
- **Status:** Completed
- **Requirement:** 1.7, 1.8, 1.10, 4.6, 9.2
- **Description:** Persist imported `SystemRecord`s and `ImportReport`s in the browser via Dexie, with explicit Replace/Append/Clear operations and indexes on the fields used for filtering.
- **Implementation:** `src/lib/db.ts` — `replaceAllSystems`, `appendSystems`, `clearAllSystems`, `saveImportReport`, `getLatestImportReport`
- **Verification:** `tsc -b` passes; Dexie schema version 1 declares indexes on `rowId, systemId, criticality, exposure, complianceStatus`. Browser-level verification (actually opening IndexedDB in a running session) is pending Task 21.

## Task 8: Implement Phase 1 readiness and category summary calculations
- **Status:** Completed
- **Requirement:** 5.1, 5.2, 5.3, 5.4, 5.5, 6.1, 6.2, 6.3, 6.4, 6.5
- **Description:** Compute the operational Phase 1 readiness percentage (with reconciling numerator/denominator) and the criticality, cryptographic-exposure, compliance, and vendor-dependency summaries, each reconciling to the total system count.
- **Implementation:** `src/lib/calculations.ts` — `computePhase1Readiness`, `computeCriticalitySummary`, `computeExposureSummary`, `computeCryptoExposureSummary`, `computeComplianceSummary`, `computeVendorSummary`, `roundPercent`
- **Verification:** Manually hand-computed expected readiness % and category totals for the Task 6 sample dataset and confirmed the formulas as written produce matching numbers; automated unit tests pending (Task 20).

## Task 9: Implement the migration priority engine and matrix
- **Status:** Completed
- **Requirement:** 7.1, 7.2, 7.3, 7.4, 7.5, 7.6
- **Description:** Score each system with sufficient data on criticality, exposure, cryptographic exposure, assessment gaps, vendor gap, and compliance gap; assign a Top/High/Medium/Low tier; route systems missing severity data to a separate insufficient-data list instead of guessing a score; cross-tabulate criticality × cryptographic exposure.
- **Implementation:** `src/lib/calculations.ts` — `computePriorityList`, `computePriorityMatrix`, weight tables (`CRITICALITY_WEIGHT`, `EXPOSURE_WEIGHT`, `CRYPTO_EXPOSURE_WEIGHT`)
- **Verification:** Manually traced the Task 6 sample dataset's "Unclassified algorithm" record and confirmed it lands in `insufficientData`, not in the scored/ranked list; automated unit tests pending (Task 20).

## Task 10: Build reusable UI components and app shell
- **Status:** Completed
- **Requirement:** 9.1, 9.2, 9.3, 9.4
- **Description:** Build the KPI card, status pill, and layout/navigation shell shared across pages, with a live system count and active-route highlighting.
- **Implementation:** `src/components/KpiCard.tsx`, `src/components/StatusPill.tsx`, `src/components/Layout.tsx`, `src/App.tsx` (route table with root/unknown-path redirects to `/import`), `src/main.tsx`, `src/index.css`
- **Verification:** `npm run build` succeeds; route table matches Requirement 9.3/9.4's redirect behavior by inspection.

## Task 11: Build the Import page
- **Status:** Completed
- **Requirement:** 1.1, 1.3, 1.6, 1.7, 1.8, 1.9
- **Description:** Upload a file or load sample data, review counts/rejections/warnings before committing, and commit as Replace or Append.
- **Implementation:** `src/pages/ImportPage.tsx`
- **Verification:** `npm run build` succeeds; manual interactive verification pending (Task 21).

## Task 12: Build the Inventory page
- **Status:** Completed
- **Requirement:** 4.1, 4.2, 4.3, 4.4, 4.5, 4.6
- **Description:** Browse, search, and filter the inventory; expand a row for algorithm findings, citations, and import warnings; clear the inventory with confirmation.
- **Implementation:** `src/pages/InventoryPage.tsx`
- **Verification:** `npm run build` succeeds; manual interactive verification pending (Task 21).

## Task 13: Build the Dashboard page
- **Status:** Completed
- **Requirement:** 5.1-5.5, 6.1-6.6
- **Description:** Render Phase 1 readiness KPI cards, per-activity breakdowns, and criticality/exposure/compliance summary tables, each labeled as an operational measure; show an empty state with no data.
- **Implementation:** `src/pages/DashboardPage.tsx`
- **Verification:** `npm run build` succeeds; manual interactive verification pending (Task 21).

## Task 14: Build the Priority Matrix page
- **Status:** Completed
- **Requirement:** 7.1-7.6
- **Description:** Render the criticality × cryptographic-exposure matrix, the ranked/scored priority list, and the separate insufficient-data list.
- **Implementation:** `src/pages/PriorityMatrixPage.tsx`
- **Verification:** `npm run build` succeeds; manual interactive verification pending (Task 21).

## Task 15: Build the Methodology page
- **Status:** Completed
- **Requirement:** 8.1-8.6
- **Description:** Document scope, formulas, denominators, classification citations, assumptions, and the known MyCV/MyCANE naming inconsistency in the source framework.
- **Implementation:** `src/pages/MethodologyPage.tsx`
- **Verification:** Cross-checked wording against `design.md`'s stated formulas by inspection — both describe the same `computePhase1Readiness`/`computePriorityList` logic.

## Task 16: Verify the production build
- **Status:** Completed
- **Requirement:** Supports all (quality gate)
- **Description:** Install dependencies and confirm the app type-checks and bundles cleanly end to end.
- **Implementation:** Ran `npm install` (226 packages, 0 install failures) then `npm run build` (`tsc -b && vite build`).
- **Verification:** Build output: `dist/index.html`, `dist/assets/*.css`, `dist/assets/*.js` produced; 0 TypeScript errors. Noted but not yet acted on: the JS bundle is ~640 kB (one chunk) — acceptable for v1, flagged in `design.md` → Performance Considerations as a future code-splitting candidate, not a correctness issue.

## Task 17: Write unit tests for the Normalizer
- **Status:** Completed
- **Requirement:** 2.2, 2.3, 2.4, 2.5, 2.6, 1.5 — Design Properties 1, 2
- **Description:** Cover required-field rejection, every enum field's unknown/blank/valid cases, header-alias matching, and algorithm-cell splitting.
- **Implementation:**
  - `src/lib/normalize.test.ts` (27 tests) using Vitest
  - Cases covered: missing `systemId`/`systemName` → rejected with reason naming the row and field(s); blank enum cell → `"Unknown"`, no warning; unrecognized enum cell (criticality, exposure, completion status, compliance status, vendor-dependency flag) → `"Unknown"` + warning naming the raw value; recognized value accepted case-insensitively; header variants (`"System ID"`, `"system name"`, mixed case) map onto canonical fields, and an unrecognized header is dropped rather than guessed; semicolon- and comma-separated algorithm cells split correctly; an unclassified algorithm name produces a "manual review" warning
  - `src/lib/testFixtures.ts` added as a shared `makeSystem()`/`makeFinding()` builder for this and the other two test files
- **Verification:** `npx vitest run` → `src/lib/normalize.test.ts (27 tests)` all passing. `npm run build` still type-checks cleanly with the test files present.

## Task 18: Write unit tests for the Algorithm Classifier
- **Status:** Completed
- **Requirement:** 3.1-3.8 — Design Properties 3, 4
- **Description:** Cover every named algorithm family's classification and citation, the unclassified fallback, and worst-case exposure ordering.
- **Implementation:**
  - `src/lib/algorithmClassification.test.ts` (34 tests) using Vitest
  - Cases covered: RSA/ECC family (ECC, ECDSA, ECDH, elliptic)/DSA/DH → `Shor-Vulnerable` with a non-empty citation; AES-128/192/256 and DES/3DES → `Grover-Affected`; CRYSTALS-Kyber, CRYSTALS-Dilithium, SPHINCS+, FALCON (including version-suffixed names like `Kyber512`) → `Quantum-Safe (PQC)` with the expected normalized name; an unrecognized name → `Unclassified` with a "manual review" citation, and explicitly never falls back to `Quantum-Safe (PQC)` or `Grover-Affected`; `parseAlgorithmsCell` handles null/blank/semicolon/comma/trailing-separator input; `worstExposure` ordering (Shor-Vulnerable > Grover-Affected > Unclassified > Quantum-Safe) and the empty-array → `"No Data"` case
- **Verification:** `npx vitest run` → `src/lib/algorithmClassification.test.ts (34 tests)` all passing.

## Task 19: Write unit tests for the Calculation Engine
- **Status:** Completed
- **Requirement:** 5.1-5.5, 6.1-6.4, 7.1-7.6 — Design Properties 5, 6, 7, 8
- **Description:** Cover readiness numerator/denominator reconciliation, category summary reconciliation to 100%, and priority-list partitioning (scored vs. insufficient-data) across representative inventories.
- **Implementation:**
  - `src/lib/calculations.test.ts` (21 tests) using Vitest
  - Fixtures: 0 systems; 1 system with all fields known; 1 system with all fields `"Unknown"`; a 2-system mixed inventory; a 4-system even-split criticality inventory
  - Assertions covered: `roundPercent` divide-by-zero guard; `computePhase1Readiness` numerator/denominator reconciliation at N=0 and N>0, `identification.counts.Complete === N` always, and "In Progress"/"Not Started"/"Unknown" all counting identically as not-yet-complete; `computeCriticalitySummary`/`computeComplianceSummary` counts and percentages reconciling to the total; `computeVendorSummary` only counting dependency-bearing systems; `computePriorityList` routing every system with a `null`-weighted factor (unknown criticality, unknown exposure, no algorithms, only-Unclassified algorithms) to `insufficientData` and never into `prioritized`; min/max score-and-tier cases (`Top` for a fully-unaddressed critical system, `Low` for a fully-assessed compliant quantum-safe system) and descending-score ordering; `computePriorityMatrix` cross-tabulation counts summing to the total system count
- **Verification:** `npx vitest run` → `src/lib/calculations.test.ts (21 tests)` all passing. Full suite: **3 test files, 82 tests, 0 failures.** `npm run build` (`tsc -b && vite build`) still succeeds with 0 type errors after adding all three test files.

## Task 20: Manual QA pass against the design checklist
- **Status:** Ready
- **Requirement:** 1.1-1.10, 4.1-4.6, 9.1-9.4 (end-to-end UI behavior)
- **Description:** Run `npm run dev` and walk through the manual QA checklist from `design.md` → Testing Strategy.
- **Implementation:**
  - Import a file with ≥1 rejected row, ≥1 warned row, ≥1 clean row; confirm the pre-commit review shows all three
  - Confirm Replace clears prior records; confirm Append preserves them
  - Confirm every page's empty state with zero systems loaded
  - Confirm the sample-data warning banner appears only when sample data is active
  - Confirm Methodology's stated formulas match the numbers shown on Dashboard/Priority for the same inventory
- **Verification:** Checklist completed with no discrepancies; any discrepancy found is logged as a follow-up task before this task is marked Completed.

## Task 21: Initialize version control
- **Status:** Completed
- **Requirement:** Supports all (project hygiene)
- **Description:** `PQCReady` had no git repository — `git status` failed with "not a git repository" at its root, so no work done so far had been committed.
- **Implementation:**
  - `git init` in `/Users/meetme/Desktop/AGI/KiroFolder/PQCReady` (local `user.name`/`user.email` set on this repo only, since no global git identity was configured on this machine)
  - Tightened `.gitignore` to also exclude `tsc -b` build artifacts (`*.tsbuildinfo`, `vite.config.js`, `vite.config.d.ts`) that had accumulated alongside `node_modules`/`dist`
  - Single initial commit (`5ade655`) of the full scaffold, `src/` (including the three test files), and `.kiro/specs/pqcready/{requirements,design,tasks}.md` — 35 files, 7,475 lines
- **Verification:** `git log --oneline` shows the initial commit; `git status` reports a clean working tree immediately after. Confirmed via `git diff --cached --stat` before committing that no build artifacts or `node_modules` were staged.

## Task 22: Add a project README
- **Status:** Ready
- **Requirement:** Supports all (onboarding)
- **Description:** Document setup, the import template, and the Phase 1 scope boundary for a new contributor or stakeholder.
- **Implementation:**
  - Create `README.md`: `npm install`, `npm run dev`, `npm run build`, `npm test`; link to the CSV template; one-paragraph scope statement matching `requirements.md` → Out of Scope
- **Verification:** A reader unfamiliar with the project can get the app running from the README alone.

## Task 23: Add File System Access API typing and lib support
- **Status:** Completed
- **Requirement:** 10.3 (infrastructure for the Workspace Scan change request)
- **Description:** TypeScript's bundled DOM lib declares `FileSystemHandle`/`FileSystemDirectoryHandle`/`FileSystemFileHandle` but not `Window.showDirectoryPicker()`, and gates the handles' async-iterable methods behind a lib option not enabled by default.
- **Implementation:** `src/fileSystemAccess.d.ts` (minimal ambient `Window.showDirectoryPicker` declaration); added `"DOM.AsyncIterable"` to `tsconfig.json`'s `lib` array.
- **Verification:** `npm run build` (`tsc -b && vite build`) succeeds with 0 type errors against the new File System Access API usage in `workspaceScanner.ts`.

## Task 24: Add the Workspace Scan data model
- **Status:** Completed
- **Requirement:** 10.9-10.13
- **Description:** Model the Workspace Scan's results as types distinct from `SystemRecord`/`ImportReport`, since this tool audits the user's own source code rather than an imported inventory.
- **Implementation:** `src/types.ts` — `CryptoTermCategory`, `CryptoTermMatch`, `ImpactedModule`, `RepositoryScanEntry`, `WorkspaceScanSummary`, `WorkspaceScanStatus`.
- **Verification:** `npm run build` type-checks; consumed without error by `workspaceScanner.ts`, `workspaceScanCsv.ts`, `useWorkspaceScan.ts`, and both new UI components.

## Task 25: Add crypto keyword scan patterns
- **Status:** Completed
- **Requirement:** 10.7 — Design Properties (pattern layer underlying Properties 11-12)
- **Description:** Build a word-boundary-safe keyword scanner for arbitrary source text, covering classical asymmetric, symmetric/hash, library/protocol, and post-quantum categories.
- **Implementation:** `src/lib/cryptoScanPatterns.ts` — `scanTextForCryptoTerms`; `src/lib/cryptoScanPatterns.test.ts` (31 tests, including false-positive-avoidance cases for "universal"/"aesthetic"/"falconry").
- **Verification:** `npx vitest run src/lib/cryptoScanPatterns.test.ts` → 31/31 passing.

## Task 26: Add the two-phase workspace scanner engine
- **Status:** Completed
- **Requirement:** 10.2, 10.5, 10.6, 10.7, 10.8, 10.15 — Design Properties 11, 12
- **Description:** Discover Git repositories by directory name only (phase 1), then audit each discovered repository's files for cryptography terms (phase 2), bounded by file-count/size/depth limits, excluding dependency/output directories, never transmitting anything off-device.
- **Implementation:** `src/lib/workspaceScanner.ts` — `isWorkspaceScanSupported`, `discoverRepositories`, `auditRepository`, `scanWorkspace`.
- **Verification:** `npm run build` type-checks against real `FileSystemDirectoryHandle`/`FileSystemFileHandle` usage; manually verified the exclusion list and `.git`-detection-without-descent logic by code inspection (automated test coverage for this module is a known gap — see `design.md` → Testing Strategy).

## Task 27: Add CSV export for the Workspace Scan
- **Status:** Completed
- **Requirement:** 10.13
- **Description:** Flatten a `WorkspaceScanSummary` into a downloadable CSV, with zero-finding repositories represented by exactly one row rather than omitted.
- **Implementation:** `src/lib/workspaceScanCsv.ts` — `buildWorkspaceScanCsv`.
- **Verification:** `npm run build` type-checks; row-reconciliation logic manually traced against a hand-built summary.

## Task 28: Add the useWorkspaceScan hook
- **Status:** Completed
- **Requirement:** 10.2, 10.3, 10.4
- **Description:** Encapsulate the picker-cancel/unsupported-browser/scanning/done/error state machine for the Import page's scan tool.
- **Implementation:** `src/hooks/useWorkspaceScan.ts`.
- **Verification:** `npm run build` type-checks; `AbortError` cancel-path and unsupported-browser gating verified by code inspection.

## Task 29: Build and wire in the Workspace Scan UI
- **Status:** Completed
- **Requirement:** 10.1, 10.2, 10.9, 10.10, 10.11, 10.12, 10.13, 10.14
- **Description:** Render the scan trigger/status (top half) and KPI/repository-table/CSV-download results (bottom half) additively on the Import page, below the existing CSV/XLSX upload flow.
- **Implementation:** `src/components/WorkspaceScanPanel.tsx`, `src/components/WorkspaceScanResults.tsx`, wired into `src/pages/ImportPage.tsx` below a divider.
- **Verification:** `npm run build` succeeds (61 modules transformed, up from 55); manual interactive verification in a Chromium browser pending (Task 31).

## Task 30: Update the spec trio for the Workspace Scan change request
- **Status:** Completed
- **Requirement:** Supports all (traceability)
- **Description:** Record this change request in `requirements.md` (new Requirement 10, glossary terms, Out of Scope additions), `design.md` (new component docs, data models, Properties 11-12, error handling, performance notes, test coverage and QA checklist), and this file.
- **Implementation:** `.kiro/specs/pqcready/{requirements,design,tasks}.md`.
- **Verification:** Every acceptance criterion in Requirement 10 has a corresponding implementation note above and a component/test reference in `design.md`.

## Task 31: Manual QA pass for the Workspace Scan tool
- **Status:** Ready
- **Requirement:** 10.1-10.15 (end-to-end UI behavior in a real browser)
- **Description:** Run `npm run dev` in a Chromium browser and walk through the Workspace Scan checklist from `design.md` → Testing Strategy.
- **Implementation:**
  - Scan a folder containing a repository with crypto terms, one Git repo with none, and a non-Git folder; hand-verify the KPI counts
  - Confirm the global and per-repository "No cryptography modules found" messages appear exactly when expected
  - Confirm repository rows expand/collapse and the CSV download reconciles
  - Confirm picker cancellation and, in Firefox/Safari, the unsupported-browser notice
- **Verification:** Checklist completed with no discrepancies in an actual Chromium browser session; this is the one task in the feature not yet verified outside of code inspection and the build/type-check.

## Summary

| # | Task | Status |
|---|---|---|
| 1 | Scaffold project | Completed |
| 2 | Core data model | Completed |
| 3 | Algorithm classification | Completed |
| 4 | Row normalization & validation | Completed |
| 5 | CSV/XLSX import pipeline | Completed |
| 6 | Template & sample dataset | Completed |
| 7 | IndexedDB persistence | Completed |
| 8 | Readiness & summary calculations | Completed |
| 9 | Priority engine & matrix | Completed |
| 10 | UI components & app shell | Completed |
| 11 | Import page | Completed |
| 12 | Inventory page | Completed |
| 13 | Dashboard page | Completed |
| 14 | Priority Matrix page | Completed |
| 15 | Methodology page | Completed |
| 16 | Verify production build | Completed |
| 17 | Unit tests — Normalizer | Completed |
| 18 | Unit tests — Algorithm Classifier | Completed |
| 19 | Unit tests — Calculation Engine | Completed |
| 20 | Manual QA pass | Ready |
| 21 | Initialize version control | Completed |
| 22 | Add README | Ready |
| 23 | File System Access API typing/lib | Completed |
| 24 | Workspace Scan data model | Completed |
| 25 | Crypto keyword scan patterns | Completed |
| 26 | Two-phase workspace scanner engine | Completed |
| 27 | Workspace Scan CSV export | Completed |
| 28 | useWorkspaceScan hook | Completed |
| 29 | Workspace Scan UI, wired into Import page | Completed |
| 30 | Spec trio updated for the change request | Completed |
| 31 | Manual QA pass — Workspace Scan | Ready |

28 of 31 tasks completed (113/113 automated tests passing across `normalize.test.ts`, `algorithmClassification.test.ts`, `calculations.test.ts`, and the new `cryptoScanPatterns.test.ts`; `npm run build` still succeeds with 0 type errors, 61 modules). The remaining 3 are two manual UI QA passes (original app, and the new Workspace Scan tool in a real Chromium browser) and a README — no further product features are pending against `requirements.md`.
