# PQCReady Design Document

## Overview

PQCReady is a browser-only single-page application that assesses an organization's **Phase 1: Preparation Phase [Assess]** readiness for post-quantum cryptography migration, as defined by the CyberSecurity Malaysia *Post-Quantum Cryptography Migration Framework* (CD-4-RPT-2724-PQCMigration-V1), §3.1. The user imports a CSV/Excel inventory of critical systems and their cryptographic assets; the app normalizes every field against explicit enumerations (never guessing a missing or unrecognized value), classifies each recorded algorithm against the quantum-threat guidance named in the framework, persists the result in the browser, and renders Power BI-style KPI cards, breakdown tables, a migration priority matrix, and a methodology page documenting every formula and its denominator.

The implementation is a client-only React + TypeScript app built with Vite. There is no backend: parsing, normalization, classification, calculation, and persistence (via IndexedDB) all run in the browser. This keeps the v1 scope aligned with the agreed requirements — CSV/Excel import, no additional KPIs beyond the four Phase 1 activities and the categories derived directly from them (Requirements document, "Out of Scope").

## Architecture

The app follows a one-directional pipeline from raw file to rendered dashboard: a **File** is parsed into **raw rows**, each raw row is **normalized** into a `SystemRecord` (with warnings preserved rather than discarded), each `SystemRecord`'s algorithm list is **classified** against the framework's named algorithm families, the resulting records are **persisted** to IndexedDB via Dexie, and every page re-derives its view purely by **computing** over the currently persisted `SystemRecord[]` — no derived/computed value is itself persisted, so the dashboard, inventory, and priority views can never drift out of sync with the stored inventory.

```mermaid
flowchart LR
    subgraph Import Pipeline
        File[CSV / XLSX File] --> Reader[importer.readRowsFromFile]
        Reader --> RawRows[Raw Rows]
        RawRows --> Normalizer[normalize.normalizeRow]
        Normalizer --> Classifier[algorithmClassification.classifyAlgorithm]
        Classifier --> Records[SystemRecord[]]
        Records --> Report[ImportReport]
    end

    subgraph Persistence
        Records --> DB[(Dexie / IndexedDB\ndb.systems)]
        Report --> DBR[(db.importReports)]
    end

    subgraph Derived Views
        DB --> Calc[calculations.ts]
        Calc --> Dashboard[DashboardPage]
        Calc --> Priority[PriorityMatrixPage]
        DB --> Inventory[InventoryPage]
    end

    subgraph Shell
        Layout[Layout + Nav] --> Import2[ImportPage]
        Layout --> Inventory
        Layout --> Dashboard
        Layout --> Priority
        Layout --> Methodology[MethodologyPage]
    end
```

Every calculation module (`src/lib/calculations.ts`) is a pure function of the current `SystemRecord[]` — given the same inventory, it always returns the same KPI numbers, breakdowns, and priority ranking. This is what makes every number traceable: the Methodology page states the formula, and the formula is literally the function body, not a separate spec that code might drift from.

## Components and Interfaces

### Importer (`src/lib/importer.ts`)

Reads an uploaded `File` (CSV, XLS, or XLSX) via the `xlsx` (SheetJS) library, which parses both formats into a common row shape, then delegates every row to the Normalizer and assembles an `ImportReport`.

```typescript
interface ImportOutcome {
  records: SystemRecord[];
  report: ImportReport;
}

function readRowsFromFile(file: File): Promise<RawImportRow[]>;
function buildImportOutcome(rawRows: RawImportRow[], sourceFileName: string, isSampleData: boolean): ImportOutcome;
function importFile(file: File): Promise<ImportOutcome>;
```

### Normalizer (`src/lib/normalize.ts`)

Remaps arbitrary column headers (case/spacing-insensitive, via a header-alias table) onto the canonical `SystemRecord` field names, then validates every enumerated field. Any value that fails to match `CompletionStatus`, `Criticality`, `Exposure`, or `ComplianceStatus` is coerced to `"Unknown"` and a human-readable warning is appended to the record — it is never coerced to a "passing" value. Rows missing `systemId` or `systemName` are rejected outright rather than partially imported.

```typescript
interface NormalizeResult {
  record: SystemRecord | null;
  rejectionReason: string | null;
}

function remapRowKeys(row: RawImportRow): Record<string, unknown>;
function normalizeRow(rawRow: RawImportRow, rowNumber: number): NormalizeResult;
```

### Algorithm Classifier (`src/lib/algorithmClassification.ts`)

A static lookup table maps algorithm name patterns to a `QuantumExposure` value, each entry carrying the framework section citation it is grounded in (§2.2/§2.3 for Shor-vulnerable asymmetric algorithms, §2.2 for Grover-affected symmetric algorithms, §2.5/§4.1 for the four named PQC algorithms). Anything not matched is `"Unclassified"`, with a citation explicitly stating the source gives no basis to classify it.

```typescript
function classifyAlgorithm(rawName: string): AlgorithmFinding;
function parseAlgorithmsCell(cellValue: string | null | undefined): AlgorithmFinding[];
function worstExposure(findings: AlgorithmFinding[]): QuantumExposure | 'No Data';
```

### Persistence Layer (`src/lib/db.ts`)

A Dexie (IndexedDB wrapper) database with two tables: `systems` (one row per `SystemRecord`, indexed on `rowId`, `systemId`, `criticality`, `exposure`, `complianceStatus`) and `importReports` (one row per completed import, for audit history). All pages read through `useLiveQuery`, so any write (import, append, clear) is reflected in every open view without manual refresh logic.

```typescript
function replaceAllSystems(records: SystemRecord[]): Promise<void>;
function appendSystems(records: SystemRecord[]): Promise<void>;
function clearAllSystems(): Promise<void>;
function saveImportReport(report: ImportReport): Promise<void>;
function getLatestImportReport(): Promise<ImportReport | undefined>;
```

### Calculation Engine (`src/lib/calculations.ts`)

Pure functions over `SystemRecord[]`, each documented with its formula and denominator in a JSDoc comment directly above the implementation (the same comment is restated in `MethodologyPage.tsx` so the two never diverge in meaning):

```typescript
function computePhase1Readiness(systems: SystemRecord[]): Phase1Readiness;
function computeCriticalitySummary(systems: SystemRecord[]): CategorySummary<Criticality>;
function computeExposureSummary(systems: SystemRecord[]): CategorySummary<Exposure>;
function computeCryptoExposureSummary(systems: SystemRecord[]): CategorySummary<CryptoExposureKey>;
function computeComplianceSummary(systems: SystemRecord[]): CategorySummary<ComplianceStatus>;
function computeVendorSummary(systems: SystemRecord[]): VendorSummary;
function computePriorityList(systems: SystemRecord[]): PriorityResult;
function computePriorityMatrix(systems: SystemRecord[]): PriorityMatrixCell[];
```

### Template & Sample Data (`src/lib/csvTemplate.ts`, `src/lib/sampleData.ts`)

`csvTemplate.ts` generates and downloads a CSV with the canonical headers and two worked examples. `sampleData.ts` builds a fixed set of five fictitious `SystemRecord`s (clearly labeled `isSampleData: true` in the resulting `ImportReport`) so a user can explore every view before importing a real inventory; the UI renders a persistent warning banner whenever sample data is loaded.

### Pages (`src/pages/*.tsx`)

| Page | Responsibility |
|---|---|
| `ImportPage` | File upload, template download, sample-data load, pre-commit review (counts, rejections, warnings), Replace/Append commit actions, **and** the Workspace Scan tool (below) as an additive second import-adjacent capability. |
| `InventoryPage` | Searchable/filterable table of all `SystemRecord`s; expandable row detail showing algorithm findings, citations, and import warnings; inventory clear action with confirmation. |
| `DashboardPage` | KPI cards for Phase 1 readiness and the four activity breakdowns; summary tables for criticality, cryptographic exposure, and compliance; vendor-dependency rollup. |
| `PriorityMatrixPage` | Criticality × cryptographic-exposure count matrix; ranked, scored priority list; separate "insufficient data" list. |
| `MethodologyPage` | Static but data-derived documentation of scope, formulas, classification rules, assumptions, and the known MyCV/MyCANE naming inconsistency in the source framework. |

### Shell (`src/components/Layout.tsx`, `App.tsx`, `main.tsx`)

`App.tsx` defines the `react-router-dom` route table (root redirects to `/import`, unknown paths redirect to `/import`). `Layout.tsx` renders the header (app title, live system count via `useLiveQuery(() => db.systems.count())`) and the nav bar, with `<Outlet />` for the active page.

### Reusable UI (`src/components/KpiCard.tsx`, `StatusPill.tsx`)

`KpiCard` renders a label/value/caption triplet styled as a dashboard tile. `StatusPill` renders any status string (completion, criticality, exposure, compliance, quantum-exposure, priority tier) as a colored pill, deriving its CSS class from the value itself so new enumeration values automatically get a (neutral-styled) pill without a code change, though intentional colors exist for every value currently defined in `types.ts`.

### Workspace Scanner (`src/lib/cryptoScanPatterns.ts`, `src/lib/workspaceScanner.ts`, `src/lib/workspaceScanCsv.ts`, `src/hooks/useWorkspaceScan.ts`, `src/components/WorkspaceScanPanel.tsx`, `src/components/WorkspaceScanResults.tsx`)

A second, independent tool on the Import page (Requirement 10) that audits the user's own local source code for cryptography usage, rather than an imported spreadsheet. It is deliberately decoupled from the `SystemRecord` pipeline above: no result from this tool is written to `db.systems`, and nothing scanned ever leaves the browser.

`cryptoScanPatterns.ts` is the pure keyword layer — word-boundary-anchored regex patterns (to avoid the "rsa" inside "universal" class of false positive found during manual auditing) grouped into four `CryptoTermCategory` values, exposed as `scanTextForCryptoTerms(text: string): CryptoTermMatch[]`.

`workspaceScanner.ts` is the browser-filesystem layer, built on the File System Access API:

```typescript
function isWorkspaceScanSupported(): boolean; // feature-detects window.showDirectoryPicker
async function scanWorkspace(root: FileSystemDirectoryHandle, onProgress?: (msg: string) => void): Promise<WorkspaceScanSummary>;
```

Internally it runs in two phases so that discovery (cheap — directory names only) is never conflated with auditing (expensive — file content reads):

1. `discoverRepositories(root)` recursively walks directory handles looking only at entry names. A directory is a repository if it directly contains a `.git` entry; the walker records it and does not descend into `.git` itself, and never descends into `node_modules`/`dist`/`build`/`.next`/etc. (the same exclusion set used in phase 2).
2. `auditRepository(repo)` walks each discovered repository's own subtree, skipping the same excluded directories plus binary-extension and oversized files, reads each remaining file's text via `FileSystemFileHandle.getFile().text()`, and runs it through `scanTextForCryptoTerms`.

A shared `ScanLimitState` tracks a running file count and a `limitsHit` flag against `MAX_FILES_PER_SCAN` (5,000), `MAX_FILE_SIZE_BYTES` (300,000), and `MAX_DIRECTORY_DEPTH` (15), so a very large workspace degrades to a partial, flagged result instead of freezing the tab.

`workspaceScanCsv.ts` flattens a `WorkspaceScanSummary` into one CSV row per (repository, impacted module, matched term), emitting exactly one "No cryptography modules found" row for a repository with zero findings rather than omitting it.

`useWorkspaceScan.ts` is the only piece that talks to `showDirectoryPicker()` directly, turning picker-cancel (`DOMException` named `AbortError`), unsupported-browser, scanning-in-progress, done, and error outcomes into a single `WorkspaceScanStatus` the UI renders against.

`WorkspaceScanPanel.tsx` is the top-half trigger/status UI; `WorkspaceScanResults.tsx` is the bottom-half results UI — KPI cards, the global "No cryptography modules found" banner, and a repository table whose rows expand (reusing the same click-to-expand pattern as `InventoryPage`'s row detail) to list Impacted Modules and their matched-term pills.

### Ambient typing (`src/fileSystemAccess.d.ts`)

TypeScript's bundled DOM lib already declares `FileSystemHandle`, `FileSystemDirectoryHandle` (including its async-iterable `entries()`/`values()`/`keys()`, gated behind the `"DOM.AsyncIterable"` lib entry added to `tsconfig.json`), and `FileSystemFileHandle`. It does not yet declare `Window.showDirectoryPicker()`, so a minimal ambient interface for that one method is declared here rather than redeclaring anything the DOM lib already provides.

## Data Models

All types are defined in `src/types.ts`.

```typescript
type CompletionStatus = 'Complete' | 'In Progress' | 'Not Started' | 'Unknown';
type Criticality = 'Critical' | 'High' | 'Medium' | 'Low' | 'Unknown';
type Exposure = 'Internet-facing' | 'Internal' | 'Isolated' | 'Unknown';
type ComplianceStatus = 'Compliant' | 'Non-Compliant' | 'Unknown';
type QuantumExposure = 'Shor-Vulnerable' | 'Grover-Affected' | 'Quantum-Safe (PQC)' | 'Unclassified';

interface AlgorithmFinding {
  rawName: string;
  normalizedName: string;
  exposure: QuantumExposure;
  citation: string;
}

interface SystemRecord {
  rowId: string;               // internal identity, assigned at import
  systemId: string;            // required, from source data
  systemName: string;          // required, from source data
  purpose: string | null;
  businessUnit: string | null;
  criticality: Criticality;
  exposure: Exposure;
  vendor: string | null;
  vendorExternalDependency: 'Yes' | 'No' | 'Unknown';
  algorithmsRaw: string | null;
  algorithms: AlgorithmFinding[];
  cryptoInventoryStatus: CompletionStatus;   // Framework §3.1 activity 2
  riskAssessmentStatus: CompletionStatus;    // Framework §3.1 activity 3
  riskRating: Criticality;                   // analyst-entered, independent of priority score
  vendorDependencyStatus: CompletionStatus;  // Framework §3.1 activity 4
  complianceStatus: ComplianceStatus;
  complianceStandard: string | null;
  notes: string | null;
  importWarnings: string[];
}

interface ImportReport {
  totalRowsRead: number;
  rowsImported: number;
  rowsRejected: number;
  rejectedRows: { row: number; reason: string }[];
  rowsWithWarnings: number;
  importedAt: string;
  sourceFileName: string;
  isSampleData: boolean;
}
```

Workspace Scan models, also in `src/types.ts`, deliberately kept separate from `SystemRecord`/`ImportReport` above since they describe a different subject (the user's own source code, not an assessed system):

```typescript
type CryptoTermCategory =
  | 'Classical Asymmetric Algorithm'
  | 'Symmetric / Hash Algorithm'
  | 'Cryptographic Library or Protocol'
  | 'Post-Quantum / Quantum-Safe Term';

interface CryptoTermMatch {
  term: string;
  category: CryptoTermCategory;
}

interface ImpactedModule {
  filePath: string; // relative to the repository root
  matches: CryptoTermMatch[];
}

interface RepositoryScanEntry {
  repoName: string;
  repoPath: string; // relative to the user-selected folder; '' if that folder is itself the repo root
  filesScanned: number;
  itemsFoundCount: number; // total term hits across every impacted module in this repo
  impactedModules: ImpactedModule[];
}

interface WorkspaceScanSummary {
  scannedAt: string;
  rootFolderName: string;
  repositoriesFound: number;
  repositoriesWithCryptoUsage: number;
  repositoriesWithoutCryptoUsage: number;
  totalImpactedModules: number;
  totalItemsFound: number;
  repositories: RepositoryScanEntry[];
  limitsHit: boolean;
}

type WorkspaceScanStatus = 'unsupported' | 'idle' | 'scanning' | 'done' | 'error';
```

Calculation-layer models (`src/lib/calculations.ts`):

```typescript
interface ComponentBreakdown {
  label: string;
  total: number;
  counts: Record<CompletionStatus, number>;
  percentComplete: number;
  denominatorNote: string;
}

interface Phase1Readiness {
  readinessPercent: number;
  numerator: number;
  denominator: number;
  systemCount: number;
  identification: ComponentBreakdown;
  cryptoInventory: ComponentBreakdown;
  riskAssessment: ComponentBreakdown;
  vendorDependency: ComponentBreakdown;
}

interface CategorySummary<T extends string> {
  total: number;
  counts: Record<string, number>;
  percentages: Record<string, number>;
  order: T[];
}

type PriorityTier = 'Top' | 'High' | 'Medium' | 'Low';

interface PrioritizedSystem {
  system: SystemRecord;
  score: number;
  tier: PriorityTier;
  breakdown: {
    criticality: number;
    exposure: number;
    cryptoExposure: number;
    assessmentGap: number;
    vendorGap: number;
    complianceGap: number;
  };
}

interface MissingDataSystem {
  system: SystemRecord;
  missingFields: string[];
}

interface PriorityResult {
  prioritized: PrioritizedSystem[];
  insufficientData: MissingDataSystem[];
  maxPossibleScore: number;
}
```

## Configuration System

Unlike a tunable-constants game config, PQCReady's "configuration" is the set of classification and scoring tables that must stay traceable to the framework. These live as named constants next to the functions that use them, not in a single global file, so each table's citation sits beside its logic:

```typescript
// src/lib/algorithmClassification.ts — algorithm name -> QuantumExposure, with citation
const CLASSIFICATION_TABLE: ClassificationEntry[] = [ /* RSA, ECC, DSA, DH -> Shor-Vulnerable (§2.2/§2.3) */
                                                       /* AES*, DES/3DES -> Grover-Affected (§2.2) */
                                                       /* Kyber, Dilithium, SPHINCS+, FALCON -> Quantum-Safe (§2.5/§4.1) */ ];

// src/lib/normalize.ts — accepted column header aliases
const HEADER_ALIASES: Record<string, string> = { /* e.g. "system id" -> systemId */ };

// src/lib/calculations.ts — priority-scoring weights (operational heuristic, not an official framework score)
const CRITICALITY_WEIGHT: Record<Criticality, number | null> = { Critical: 4, High: 3, Medium: 2, Low: 1, Unknown: null };
const EXPOSURE_WEIGHT: Record<Exposure, number | null> = { 'Internet-facing': 3, Internal: 2, Isolated: 1, Unknown: null };
const CRYPTO_EXPOSURE_WEIGHT: Record<CryptoExposureKey, number | null> = {
  'Shor-Vulnerable': 3, 'Grover-Affected': 2, Unclassified: null, 'Quantum-Safe (PQC)': 0, 'No Data': null
};
```

A `null` weight means "cannot be scored from available data" and routes that `SystemRecord` into `insufficientData` rather than into the numeric ranking — this is enforced in `computePriorityList`, not left to callers to remember.

## Correctness Properties

*A property is a characteristic that should hold true across all valid executions of the system. Properties bridge the requirements document and the implementation.*

### Property 1: Unknown is never silently promoted to a passing state

*For any* raw cell value that does not case-insensitively match one of its field's defined enumeration members, the Normalizer SHALL set that field to `"Unknown"` and SHALL append a warning naming the original value; it SHALL NOT set the field to any value that reads as complete, compliant, or quantum-safe.

**Validates: Requirements 2.2, 2.3, 2.4**

### Property 2: Required-field rejection is total

*For any* raw row where `systemId` or `systemName` is absent after trimming, the Importer SHALL exclude that row from the returned `SystemRecord[]` and SHALL record its row number and reason in the `ImportReport`, with no partial record created for it.

**Validates: Requirements 1.5**

### Property 3: Algorithm classification is citation-complete

*For any* `AlgorithmFinding`, its `exposure` value SHALL be accompanied by a non-empty `citation` string, and *for any* algorithm name not matched by `CLASSIFICATION_TABLE`, the resulting exposure SHALL be `"Unclassified"` — never `"Quantum-Safe (PQC)"` or `"Grover-Affected"` by default.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5**

### Property 4: Worst-case exposure ordering is deterministic

*For any* `SystemRecord` with a non-empty `algorithms` array, `worstExposure` SHALL return `"Shor-Vulnerable"` if any finding is Shor-Vulnerable, else `"Grover-Affected"` if any finding is Grover-Affected, else `"Unclassified"` if any finding is Unclassified, else `"Quantum-Safe (PQC)"`; *for any* `SystemRecord` with an empty `algorithms` array, it SHALL return `"No Data"`.

**Validates: Requirements 3.6, 3.7, 3.8**

### Property 5: Readiness numerator/denominator reconciliation

*For any* inventory of N systems, `computePhase1Readiness` SHALL compute `denominator = N * 4` and `numerator` as the sum of four per-system binary completions (identification, crypto inventory, risk assessment, vendor dependency), such that `0 <= numerator <= denominator` always holds and `identification.counts.Complete` always equals `N`.

**Validates: Requirements 5.1, 5.2, 5.3**

### Property 6: Category summaries always reconcile to the total

*For any* `CategorySummary` produced by `summarizeCategory`, the sum of `counts` across `order` SHALL equal `total`, and the sum of `percentages` across `order` SHALL equal 100 (within rounding to one decimal place).

**Validates: Requirements 6.1, 6.2, 6.3**

### Property 7: Priority scoring excludes, never guesses, missing severity data

*For any* `SystemRecord` whose `criticality`, `exposure`, or worst-case `QuantumExposure` resolves to a `null`-weighted value, `computePriorityList` SHALL place it in `insufficientData` with its specific missing field names, and SHALL NOT include it in `prioritized`.

**Validates: Requirements 7.5, 7.6**

### Property 8: Priority tier is a monotonic function of score

*For any* two scored systems A and B where `A.score > B.score`, A's `PriorityTier` SHALL be ranked at or above B's (`Top` > `High` > `Medium` > `Low`), since tier is computed solely from `score / maxPossibleScore` against fixed thresholds.

**Validates: Requirements 7.3, 7.4**

### Property 9: Replace vs. append semantics are exclusive

*For any* "Replace" commit, the `systems` table SHALL, after the operation, contain exactly the newly imported records (the prior contents SHALL NOT remain). *For any* "Append" commit, the `systems` table SHALL, after the operation, contain the prior contents plus the newly imported records, with no prior record removed.

**Validates: Requirements 1.7, 1.8**

### Property 10: Live views never go stale

*For any* write to `db.systems` (import, append, or clear), every page subscribed via `useLiveQuery` SHALL re-render with the post-write data on its next tick, without requiring a manual page refresh.

**Validates: Requirements 9.2**

### Property 11: Repository detection never descends into its own `.git`

*For any* directory containing a `.git` entry, `discoverRepositories` SHALL record that directory as a repository root and SHALL NOT recurse into the `.git` entry itself, regardless of how large or deep `.git`'s own internal object store is.

**Validates: Requirements 10.5, 10.6**

### Property 12: A repository's finding counts always reconcile

*For any* `RepositoryScanEntry`, `itemsFoundCount` SHALL equal the sum of `matches.length` across every entry in `impactedModules`, and a repository with `impactedModules.length === 0` SHALL have `itemsFoundCount === 0` — there is no code path that produces a nonzero item count with zero impacted modules or vice versa.

**Validates: Requirements 10.9, 10.10, 10.11, 10.13**

## Error Handling

**File parsing errors:** If `XLSX.read` throws (corrupt file, unsupported format, empty file), `ImportPage` catches the error and displays it in an `alert-error` banner; the previously committed inventory is left untouched because parsing happens entirely before any `db` write.

**Row-level rejection:** Rows missing `systemId`/`systemName` never reach the `SystemRecord[]` returned to the UI; they are only visible via `ImportReport.rejectedRows`, each with its 1-based row number (accounting for the header row) and a specific reason string.

**Row-level warnings:** Unrecognized enum values and unclassified algorithms do not block import; they are recorded as warnings on the `SystemRecord` itself (`importWarnings: string[]`) and surfaced both in the pre-commit review step and in the Inventory page's expanded row detail, so they remain visible for the life of the record, not just at import time.

**Empty-inventory states:** `InventoryPage`, `DashboardPage`, and `PriorityMatrixPage` each check `systems.length === 0` and render an explicit empty state directing the user to Import, rather than rendering zero-filled KPI cards or empty tables that could be misread as "zero risk."

**Destructive actions:** `InventoryPage`'s "Clear inventory" action requires an explicit `window.confirm` before calling `clearAllSystems()`. This is the only destructive action in the app; Replace-on-import is explicitly labeled with the resulting record count before the user confirms it.

**Sample data contamination:** `ImportReport.isSampleData` is threaded through to the UI so a persistent, non-dismissable-until-replaced warning banner appears on the Import page whenever the currently loaded data originated from `buildSampleImportOutcome()`, reducing the risk of a demo dataset being mistaken for a real assessment.

**Persistence failures:** Dexie operations (`bulkAdd`, `clear`, `put`) are awaited inside `async` handlers; if IndexedDB is unavailable (e.g. private-browsing restrictions in some browsers), the promise rejection surfaces as a thrown error in the commit handler, caught at the same level as parse errors, so the user sees a failure message rather than a silently-empty inventory.

**Unsupported browser for the Workspace Scan:** `isWorkspaceScanSupported()` is checked both at hook-initialization time (sets the initial `WorkspaceScanStatus` to `'unsupported'`) and again inside `runScan()` before calling `showDirectoryPicker()`, so `WorkspaceScanPanel` never shows a trigger button that would immediately fail in Firefox or Safari.

**Directory-picker cancellation:** `showDirectoryPicker()` rejects with a `DOMException` named `AbortError` when the user dismisses the native picker. `useWorkspaceScan` checks for exactly that case and returns to `'idle'` silently; every other rejection is treated as a real error and surfaces in an `alert-error` banner via `WorkspaceScanPanel`.

**Scan-time file read failures:** `auditRepository`'s per-file `file.text()` call is wrapped in its own `try`/`catch`; an unreadable file (e.g. one that changed on disk mid-scan, or isn't valid UTF-8) is skipped rather than aborting the entire repository's — or the entire workspace's — scan.

**Scan limits:** `limitsHit` is a single boolean surfaced on `WorkspaceScanSummary`, shown as an explicit caption in `WorkspaceScanResults` ("this result may be incomplete") rather than left for the user to infer from a suspiciously round file count.

## Performance Considerations

PQCReady is scoped for a single organization's inventory (expected low hundreds to low thousands of systems), not internet-scale data, so the design favors simplicity over premature optimization:

- **No pagination/virtualization in v1.** The inventory table scrolls within a fixed-height `.table-wrap` container; this is adequate at the expected scale and avoids the complexity of a virtualized grid. If imports regularly exceed roughly 2,000 rows, row virtualization (e.g. `react-window`) is the first optimization to add.
- **Calculations are O(N) and re-run on every render.** Because `SystemRecord[]` is small in absolute terms, `computePhase1Readiness`, the summary functions, and `computePriorityList` all do a small constant number of linear passes rather than being memoized. If profiling shows this matters, the next step is wrapping each page's calculation calls in `useMemo` keyed on the `systems` array reference.
- **IndexedDB indexes** are declared on the fields used for filtering (`systemId`, `criticality`, `exposure`, `complianceStatus`) so `InventoryPage` filtering, which currently filters the in-memory array fetched via `useLiveQuery`, can move to indexed Dexie queries without a schema change if the in-memory approach becomes a bottleneck.
- **Import parsing** happens entirely client-side via SheetJS; very large XLSX files (tens of MB) will block the main thread during `XLSX.read`. Moving the parse into a Web Worker is the identified escape hatch if this becomes a real usage pattern, but is out of scope for v1.
- **The Workspace Scan runs entirely on the main thread**, same tradeoff as import parsing above. `MAX_FILES_PER_SCAN` (5,000), `MAX_FILE_SIZE_BYTES` (300,000), and `MAX_DIRECTORY_DEPTH` (15) exist specifically to keep a single scan bounded without needing a Web Worker; a very large monorepo will hit `limitsHit` rather than freeze the tab indefinitely. If this tool sees heavy use against large workspaces, moving `scanWorkspace` into a Web Worker (the File System Access API's handles are structured-cloneable and usable from workers) is the identified next step.
- **Discovery before audit** (two-phase design in `workspaceScanner.ts`) means a workspace with many repositories but no matches anywhere still only pays the cost of listing directory names for the discovery phase — file content is never read for a directory that isn't inside a discovered repository.

## Testing Strategy

PQCReady's testing emphasizes the pure, framework-grounded logic in `src/lib/*` — normalization, classification, and calculations — because that is where a silent mistake would misrepresent an organization's quantum readiness. UI components are covered more lightly, since their correctness is mostly "renders what the calculation layer returned."

**Unit testing approach:** Each module in `src/lib` is tested in isolation with Vitest. `normalize.test.ts` covers: required-field rejection, every enum field's unknown/unrecognized-value fallback, header-alias matching, and algorithm-cell splitting. `algorithmClassification.test.ts` covers every named algorithm family resolving to its documented `QuantumExposure` and citation, plus the unclassified fallback. `calculations.test.ts` covers the Correctness Properties above directly: readiness numerator/denominator reconciliation at N=0 (empty inventory) and N>0, category summaries always summing to 100%, and priority list partitioning (scored vs. insufficient-data) for records with every combination of known/unknown criticality, exposure, and algorithm data. `cryptoScanPatterns.test.ts` covers every pattern category matching its intended terms and, importantly, *not* matching the ordinary-English false positives found during manual auditing before this scanner existed ("universal" containing "rsa", "aesthetic"/"design"/"desk" containing "aes"/"des", "falconry" containing "falcon").

**Known testing gap — `workspaceScanner.ts` itself:** The File System Access API's handle objects are not easily constructed or mocked in Vitest's default (non-browser) environment, so `discoverRepositories`/`auditRepository`/`scanWorkspace` are currently verified only manually (see the QA checklist below), not by an automated unit test. The pure logic they depend on (`scanTextForCryptoTerms`, the CSV flattening in `workspaceScanCsv.ts`) is unit-tested; the filesystem-walking glue is not. A browser-environment test runner (e.g. Vitest's browser mode, or Playwright component tests with a real Chromium instance) is the identified path to closing this gap if the tool sees significant use.

**Property-style assertions:** Where a property is about a parameterized shape (e.g. "every CategorySummary reconciles"), tests construct a small set of representative inventories (0 systems, 1 system with all fields known, 1 system with all fields unknown, N systems with a mix) rather than a full generative property-testing library, since the input domain here is a handful of enumerations rather than continuous physics values.

**Test tagging:** Test names reference the Correctness Property and Requirement they validate, e.g. `test('Property 5: readiness numerator/denominator reconcile for N systems — Requirements 5.1-5.3', ...)`, so failures can be traced back to this document and to `requirements.md`.

**Manual QA checklist (UI):** Import a file with at least one rejected row, one warned row, and one fully clean row, and confirm the pre-commit review shows all three categories; confirm Replace vs. Append behave as documented; confirm every page's empty state appears with zero systems loaded; confirm the sample-data warning banner appears only when sample data is the active dataset; confirm the Methodology page's stated formulas match the numbers shown on the Dashboard and Priority pages for the same loaded inventory.

**Manual QA checklist (Workspace Scan):** In a Chromium browser, run a scan against a folder containing at least one repository with cryptography terms, one Git repository with none, and one plain (non-Git) folder; confirm the KPI counts match by hand-counting; confirm the global "No cryptography modules found" message appears only when every scanned repository has zero items; confirm clicking a repository name expands/collapses its Impacted Modules list; confirm the downloaded CSV's row count matches `totalImpactedModules` plus one row per zero-finding repository; confirm cancelling the directory picker returns to the idle state without an error banner; in Firefox or Safari, confirm the unsupported-browser notice appears and no scan button is shown.

**Test execution:** `npm test` runs `vitest run` against `src/lib/*.test.ts`. There is no build-blocking CI configured yet; `npm run build` (which runs `tsc -b` before `vite build`) is the current gate for type-correctness across the whole app.
