/**
 * Core data model for PQCReady.
 *
 * Field set follows the normalization required by the CyberSecurity Malaysia
 * PQC Migration Framework (CD-4-RPT-2724-PQCMigration-V1), Phase 1: Preparation
 * Phase [Assess], section 3.1, "Activities of Phase 1" (pp. 22-24):
 *   1. Identification of Critical Systems
 *   2. Inventory of Cryptographic Assets
 *   3. Risk Assessment
 *   4. Assessment of External Dependencies
 *
 * Every status field uses an explicit "Unknown" value rather than defaulting
 * to a passing state, so missing evidence stays visible instead of being
 * silently treated as complete or compliant.
 */

export type CompletionStatus = 'Complete' | 'In Progress' | 'Not Started' | 'Unknown';

export const COMPLETION_STATUS_VALUES: CompletionStatus[] = [
  'Complete',
  'In Progress',
  'Not Started',
  'Unknown'
];

export type Criticality = 'Critical' | 'High' | 'Medium' | 'Low' | 'Unknown';

export const CRITICALITY_VALUES: Criticality[] = ['Critical', 'High', 'Medium', 'Low', 'Unknown'];

export type Exposure = 'Internet-facing' | 'Internal' | 'Isolated' | 'Unknown';

export const EXPOSURE_VALUES: Exposure[] = ['Internet-facing', 'Internal', 'Isolated', 'Unknown'];

export type ComplianceStatus = 'Compliant' | 'Non-Compliant' | 'Unknown';

export const COMPLIANCE_STATUS_VALUES: ComplianceStatus[] = ['Compliant', 'Non-Compliant', 'Unknown'];

/**
 * Quantum-exposure classification for a cryptographic algorithm, derived only
 * from the algorithm families and examples named in the supplied framework
 * (sections 2.1, 2.2, 2.4, 4.1). Algorithms outside this list are classified
 * as "Unclassified" rather than guessed.
 */
export type QuantumExposure =
  | 'Shor-Vulnerable'
  | 'Grover-Affected'
  | 'Quantum-Safe (PQC)'
  | 'Unclassified';

export interface AlgorithmFinding {
  rawName: string;
  normalizedName: string;
  exposure: QuantumExposure;
  citation: string;
}

export interface YesNoUnknownFlag {
  value: 'Yes' | 'No' | 'Unknown';
}

/** One row of the normalized critical-system / cryptographic-asset inventory. */
export interface SystemRecord {
  /** Stable row id assigned on import (not user-visible identity). */
  rowId: string;
  systemId: string;
  systemName: string;
  purpose: string | null;
  businessUnit: string | null;
  criticality: Criticality;
  exposure: Exposure;
  vendor: string | null;
  vendorExternalDependency: 'Yes' | 'No' | 'Unknown';
  algorithmsRaw: string | null;
  algorithms: AlgorithmFinding[];

  // Phase 1 assessment completion (framework §3.1 activities 2-4; activity 1
  // "Identification" is satisfied by the record existing in this inventory).
  cryptoInventoryStatus: CompletionStatus;
  riskAssessmentStatus: CompletionStatus;
  riskRating: Criticality; // analyst-entered risk rating; 'Unknown' if not yet assessed
  vendorDependencyStatus: CompletionStatus;

  complianceStatus: ComplianceStatus;
  complianceStandard: string | null;
  notes: string | null;

  /** Per-field import warnings (unrecognized values, missing required fields). */
  importWarnings: string[];
}

/** Raw row shape as read from the uploaded CSV/XLSX file, before normalization. */
export type RawImportRow = Record<string, unknown>;

export interface ImportReport {
  totalRowsRead: number;
  rowsImported: number;
  rowsRejected: number;
  rejectedRows: { row: number; reason: string }[];
  rowsWithWarnings: number;
  importedAt: string;
  sourceFileName: string;
  isSampleData: boolean;
}

/**
 * Workspace Git-repository cryptography scan.
 *
 * This is a separate, local-only tool from the CSV/XLSX inventory import
 * above: instead of assessing systems the user describes in a spreadsheet,
 * it inspects the user's own local source code (via the browser's File
 * System Access API) for text that indicates cryptography usage. Results
 * are never persisted to IndexedDB and never leave the browser.
 */

/** Category grounded in the same algorithm families discussed in the
 * supplied framework (§2.1, §2.2, §2.5, §4.1), used only to label which
 * kind of term matched — not to assert quantum-safety of the match. */
export type CryptoTermCategory =
  | 'Classical Asymmetric Algorithm'
  | 'Symmetric / Hash Algorithm'
  | 'Cryptographic Library or Protocol'
  | 'Post-Quantum / Quantum-Safe Term';

export interface CryptoTermMatch {
  term: string;
  category: CryptoTermCategory;
}

/** One file within a scanned repository that matched one or more terms. */
export interface ImpactedModule {
  /** Path relative to the repository root, e.g. "src/lib/db.ts". */
  filePath: string;
  matches: CryptoTermMatch[];
}

export interface RepositoryScanEntry {
  repoName: string;
  /** Path relative to the folder the user selected, '' if the selected folder is itself the repo root. */
  repoPath: string;
  filesScanned: number;
  /** Total individual term hits across every impacted module in this repo. */
  itemsFoundCount: number;
  impactedModules: ImpactedModule[];
}

export interface WorkspaceScanSummary {
  scannedAt: string;
  rootFolderName: string;
  repositoriesFound: number;
  repositoriesWithCryptoUsage: number;
  repositoriesWithoutCryptoUsage: number;
  totalImpactedModules: number;
  totalItemsFound: number;
  repositories: RepositoryScanEntry[];
  /** True if a file-count, file-size, or directory-depth safety limit was reached before the scan could cover everything. */
  limitsHit: boolean;
}

export type WorkspaceScanStatus = 'unsupported' | 'idle' | 'scanning' | 'done' | 'error';
