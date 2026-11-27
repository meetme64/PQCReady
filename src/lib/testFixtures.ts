import type { AlgorithmFinding, SystemRecord } from '../types';

let counter = 0;

/**
 * Builds a fully-populated SystemRecord with every field defaulted to
 * "Unknown"/empty, so tests only need to override the fields relevant to the
 * case being verified. Exported for reuse across test files (not imported by
 * any production code path).
 */
export function makeSystem(overrides: Partial<SystemRecord> = {}): SystemRecord {
  counter += 1;
  const base: SystemRecord = {
    rowId: `test-row-${counter}`,
    systemId: `SYS-${counter}`,
    systemName: `Test System ${counter}`,
    purpose: null,
    businessUnit: null,
    criticality: 'Unknown',
    exposure: 'Unknown',
    vendor: null,
    vendorExternalDependency: 'Unknown',
    algorithmsRaw: null,
    algorithms: [],
    cryptoInventoryStatus: 'Unknown',
    riskAssessmentStatus: 'Unknown',
    riskRating: 'Unknown',
    vendorDependencyStatus: 'Unknown',
    complianceStatus: 'Unknown',
    complianceStandard: null,
    notes: null,
    importWarnings: []
  };
  return { ...base, ...overrides };
}

export function makeFinding(exposure: AlgorithmFinding['exposure'], rawName = exposure): AlgorithmFinding {
  return { rawName, normalizedName: rawName, exposure, citation: 'test fixture' };
}
