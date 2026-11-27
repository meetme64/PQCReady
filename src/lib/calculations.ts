import type { CompletionStatus, Criticality, Exposure, QuantumExposure, SystemRecord } from '../types';
import { worstExposure } from './algorithmClassification';

export function roundPercent(numerator: number, denominator: number): number {
  if (denominator === 0) return 0;
  return Math.round((numerator / denominator) * 1000) / 10; // one decimal place
}

export interface ComponentBreakdown {
  label: string;
  total: number;
  counts: Record<CompletionStatus, number>;
  percentComplete: number;
  denominatorNote: string;
}

function breakdownByStatus(
  systems: SystemRecord[],
  selector: (s: SystemRecord) => CompletionStatus,
  label: string
): ComponentBreakdown {
  const counts: Record<CompletionStatus, number> = {
    Complete: 0,
    'In Progress': 0,
    'Not Started': 0,
    Unknown: 0
  };
  for (const system of systems) {
    counts[selector(system)] += 1;
  }
  const total = systems.length;
  return {
    label,
    total,
    counts,
    percentComplete: roundPercent(counts.Complete, total),
    denominatorNote: `${counts.Complete} of ${total} systems marked "Complete"`
  };
}

/**
 * Phase 1 readiness is an OPERATIONAL COMPLETION MEASURE, not an official
 * framework score (the supplied framework defines no composite scoring
 * method). It reflects how many of the four Phase 1 "Assess" activities
 * (framework §3.1) are evidenced as complete across the inventory:
 *   1. Identification of Critical Systems — satisfied by inventory presence
 *   2. Inventory of Cryptographic Assets   — cryptoInventoryStatus
 *   3. Risk Assessment                      — riskAssessmentStatus
 *   4. Assessment of External Dependencies  — vendorDependencyStatus
 *
 * Formula: readiness% = (sum of completed components across all systems) /
 * (systemCount * 4) * 100. "In Progress", "Not Started" and "Unknown" all
 * count as not-yet-complete; they remain separately visible in the
 * per-component breakdowns below rather than being folded into the score.
 */
export interface Phase1Readiness {
  readinessPercent: number;
  numerator: number;
  denominator: number;
  systemCount: number;
  identification: ComponentBreakdown;
  cryptoInventory: ComponentBreakdown;
  riskAssessment: ComponentBreakdown;
  vendorDependency: ComponentBreakdown;
}

export function computePhase1Readiness(systems: SystemRecord[]): Phase1Readiness {
  const systemCount = systems.length;

  const identification = breakdownByStatus(systems, () => 'Complete', 'Critical Systems Identified');
  const cryptoInventory = breakdownByStatus(systems, (s) => s.cryptoInventoryStatus, 'Cryptographic Asset Inventory');
  const riskAssessment = breakdownByStatus(systems, (s) => s.riskAssessmentStatus, 'Risk Assessment');
  const vendorDependency = breakdownByStatus(systems, (s) => s.vendorDependencyStatus, 'External Dependency Assessment');

  const numerator =
    identification.counts.Complete +
    cryptoInventory.counts.Complete +
    riskAssessment.counts.Complete +
    vendorDependency.counts.Complete;
  const denominator = systemCount * 4;

  return {
    readinessPercent: roundPercent(numerator, denominator),
    numerator,
    denominator,
    systemCount,
    identification,
    cryptoInventory,
    riskAssessment,
    vendorDependency
  };
}

export interface CategorySummary<T extends string> {
  total: number;
  counts: Record<string, number>;
  percentages: Record<string, number>;
  order: T[];
}

function summarizeCategory<T extends string>(
  values: T[],
  order: T[]
): CategorySummary<T> {
  const counts: Record<string, number> = {};
  for (const key of order) counts[key] = 0;
  for (const v of values) counts[v] = (counts[v] ?? 0) + 1;
  const total = values.length;
  const percentages: Record<string, number> = {};
  for (const key of order) percentages[key] = roundPercent(counts[key], total);
  return { total, counts, percentages, order };
}

export function computeCriticalitySummary(systems: SystemRecord[]): CategorySummary<Criticality> {
  return summarizeCategory(
    systems.map((s) => s.criticality),
    ['Critical', 'High', 'Medium', 'Low', 'Unknown']
  );
}

export function computeExposureSummary(systems: SystemRecord[]): CategorySummary<Exposure> {
  return summarizeCategory(
    systems.map((s) => s.exposure),
    ['Internet-facing', 'Internal', 'Isolated', 'Unknown']
  );
}

export type CryptoExposureKey = QuantumExposure | 'No Data';

export function computeCryptoExposureSummary(systems: SystemRecord[]): CategorySummary<CryptoExposureKey> {
  return summarizeCategory(
    systems.map((s) => worstExposure(s.algorithms) as CryptoExposureKey),
    ['Shor-Vulnerable', 'Grover-Affected', 'Unclassified', 'Quantum-Safe (PQC)', 'No Data']
  );
}

export function computeComplianceSummary(systems: SystemRecord[]) {
  return summarizeCategory(
    systems.map((s) => s.complianceStatus),
    ['Compliant', 'Non-Compliant', 'Unknown']
  );
}

export function computeVendorSummary(systems: SystemRecord[]) {
  const withVendorDependency = systems.filter((s) => s.vendorExternalDependency === 'Yes');
  const unresolved = withVendorDependency.filter((s) => s.vendorDependencyStatus !== 'Complete');
  return {
    totalSystems: systems.length,
    systemsWithVendorDependency: withVendorDependency.length,
    vendorDependencyUnresolved: unresolved.length,
    percentUnresolvedOfDependent: roundPercent(unresolved.length, withVendorDependency.length)
  };
}

/* ---------------------------------------------------------------------- */
/* Migration prioritization (framework §3.1, §3.4: criticality, exposure, */
/* assessment gaps, cryptographic findings, vendor dependency,           */
/* compliance, and risk). Weights below are an operational heuristic —   */
/* the framework names these factors but defines no official formula —   */
/* and are documented transparently so they can be reviewed or adjusted. */
/* ---------------------------------------------------------------------- */

const CRITICALITY_WEIGHT: Record<Criticality, number | null> = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
  Unknown: null
};

const EXPOSURE_WEIGHT: Record<Exposure, number | null> = {
  'Internet-facing': 3,
  Internal: 2,
  Isolated: 1,
  Unknown: null
};

const CRYPTO_EXPOSURE_WEIGHT: Record<CryptoExposureKey, number | null> = {
  'Shor-Vulnerable': 3,
  'Grover-Affected': 2,
  Unclassified: null,
  'Quantum-Safe (PQC)': 0,
  'No Data': null
};

function assessmentGapScore(system: SystemRecord): number {
  let gaps = 0;
  if (system.cryptoInventoryStatus !== 'Complete') gaps += 1;
  if (system.riskAssessmentStatus !== 'Complete') gaps += 1;
  if (system.vendorDependencyStatus !== 'Complete') gaps += 1;
  return gaps;
}

function vendorGapScore(system: SystemRecord): number {
  return system.vendorExternalDependency === 'Yes' && system.vendorDependencyStatus !== 'Complete' ? 1 : 0;
}

function complianceGapScore(system: SystemRecord): number {
  if (system.complianceStatus === 'Non-Compliant') return 2;
  if (system.complianceStatus === 'Unknown') return 1;
  return 0;
}

export type PriorityTier = 'Top' | 'High' | 'Medium' | 'Low';

export interface PrioritizedSystem {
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

export interface MissingDataSystem {
  system: SystemRecord;
  missingFields: string[];
}

export interface PriorityResult {
  prioritized: PrioritizedSystem[];
  insufficientData: MissingDataSystem[];
  maxPossibleScore: number;
}

function tierForScore(score: number, maxScore: number): PriorityTier {
  const fraction = score / maxScore;
  if (fraction >= 0.65) return 'Top';
  if (fraction >= 0.4) return 'High';
  if (fraction >= 0.15) return 'Medium';
  return 'Low';
}

export function computePriorityList(systems: SystemRecord[]): PriorityResult {
  const prioritized: PrioritizedSystem[] = [];
  const insufficientData: MissingDataSystem[] = [];

  const maxPossibleScore =
    4 /* criticality */ + 3 /* exposure */ + 3 /* crypto */ + 3 /* assessment gap */ + 1 /* vendor gap */ + 2; /* compliance gap */

  for (const system of systems) {
    const criticalityScore = CRITICALITY_WEIGHT[system.criticality];
    const exposureScore = EXPOSURE_WEIGHT[system.exposure];
    const cryptoKey = worstExposure(system.algorithms) as CryptoExposureKey;
    const cryptoScore = CRYPTO_EXPOSURE_WEIGHT[cryptoKey];

    const missingFields: string[] = [];
    if (criticalityScore === null) missingFields.push('criticality');
    if (exposureScore === null) missingFields.push('exposure');
    if (cryptoScore === null) missingFields.push('cryptographic exposure (no algorithms recorded or unclassified)');

    if (missingFields.length > 0) {
      insufficientData.push({ system, missingFields });
      continue;
    }

    const breakdown = {
      criticality: criticalityScore as number,
      exposure: exposureScore as number,
      cryptoExposure: cryptoScore as number,
      assessmentGap: assessmentGapScore(system),
      vendorGap: vendorGapScore(system),
      complianceGap: complianceGapScore(system)
    };

    const score =
      breakdown.criticality +
      breakdown.exposure +
      breakdown.cryptoExposure +
      breakdown.assessmentGap +
      breakdown.vendorGap +
      breakdown.complianceGap;

    prioritized.push({ system, score, tier: tierForScore(score, maxPossibleScore), breakdown });
  }

  prioritized.sort((a, b) => b.score - a.score);

  return { prioritized, insufficientData, maxPossibleScore };
}

export interface PriorityMatrixCell {
  criticality: Criticality;
  cryptoExposure: CryptoExposureKey;
  count: number;
}

export function computePriorityMatrix(systems: SystemRecord[]): PriorityMatrixCell[] {
  const criticalities: Criticality[] = ['Critical', 'High', 'Medium', 'Low', 'Unknown'];
  const exposures: CryptoExposureKey[] = ['Shor-Vulnerable', 'Grover-Affected', 'Unclassified', 'Quantum-Safe (PQC)', 'No Data'];

  const cells: PriorityMatrixCell[] = [];
  for (const criticality of criticalities) {
    for (const cryptoExposure of exposures) {
      const count = systems.filter(
        (s) => s.criticality === criticality && (worstExposure(s.algorithms) as CryptoExposureKey) === cryptoExposure
      ).length;
      cells.push({ criticality, cryptoExposure, count });
    }
  }
  return cells;
}
