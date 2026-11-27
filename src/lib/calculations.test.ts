import { describe, expect, it } from 'vitest';
import {
  computeCriticalitySummary,
  computeComplianceSummary,
  computePhase1Readiness,
  computePriorityList,
  computePriorityMatrix,
  computeVendorSummary,
  roundPercent
} from './calculations';
import { makeFinding, makeSystem } from './testFixtures';

describe('roundPercent', () => {
  it('returns 0 when the denominator is 0, instead of dividing by zero', () => {
    expect(roundPercent(0, 0)).toBe(0);
  });

  it('rounds to one decimal place', () => {
    expect(roundPercent(1, 3)).toBeCloseTo(33.3, 1);
  });

  it('returns 100 for a full numerator/denominator match', () => {
    expect(roundPercent(4, 4)).toBe(100);
  });
});

describe('computePhase1Readiness — Requirement 5.1, 5.2, 5.3', () => {
  it('returns 0% readiness and a 0 denominator for an empty inventory', () => {
    const readiness = computePhase1Readiness([]);
    expect(readiness.systemCount).toBe(0);
    expect(readiness.denominator).toBe(0);
    expect(readiness.numerator).toBe(0);
    expect(readiness.readinessPercent).toBe(0);
  });

  it('treats identification as Complete for every system by presence alone', () => {
    const systems = [makeSystem(), makeSystem(), makeSystem()];
    const readiness = computePhase1Readiness(systems);
    expect(readiness.identification.counts.Complete).toBe(3);
    expect(readiness.identification.total).toBe(3);
  });

  it('computes 100% readiness when all four activities are Complete for every system', () => {
    const system = makeSystem({
      cryptoInventoryStatus: 'Complete',
      riskAssessmentStatus: 'Complete',
      vendorDependencyStatus: 'Complete'
    });
    const readiness = computePhase1Readiness([system]);
    expect(readiness.numerator).toBe(4);
    expect(readiness.denominator).toBe(4);
    expect(readiness.readinessPercent).toBe(100);
  });

  it('counts In Progress, Not Started, and Unknown identically as not-yet-complete', () => {
    const inProgress = makeSystem({ cryptoInventoryStatus: 'In Progress' });
    const notStarted = makeSystem({ cryptoInventoryStatus: 'Not Started' });
    const unknown = makeSystem({ cryptoInventoryStatus: 'Unknown' });
    for (const system of [inProgress, notStarted, unknown]) {
      const readiness = computePhase1Readiness([system]);
      // Only identification (1) is complete; the other three activities are not.
      expect(readiness.numerator).toBe(1);
    }
  });

  it('reconciles numerator/denominator across a mixed inventory', () => {
    const fullyComplete = makeSystem({
      cryptoInventoryStatus: 'Complete',
      riskAssessmentStatus: 'Complete',
      vendorDependencyStatus: 'Complete'
    });
    const fullyUnknown = makeSystem();
    const readiness = computePhase1Readiness([fullyComplete, fullyUnknown]);
    expect(readiness.denominator).toBe(8);
    expect(readiness.numerator).toBe(5); // 4 (complete system) + 1 (identification only)
    expect(readiness.readinessPercent).toBeCloseTo(62.5, 1);
  });

  it('keeps each of the four activity breakdowns individually visible and summing to the total', () => {
    const systems = [
      makeSystem({ riskAssessmentStatus: 'Complete' }),
      makeSystem({ riskAssessmentStatus: 'In Progress' }),
      makeSystem({ riskAssessmentStatus: 'Not Started' }),
      makeSystem({ riskAssessmentStatus: 'Unknown' })
    ];
    const readiness = computePhase1Readiness(systems);
    const { counts } = readiness.riskAssessment;
    expect(counts.Complete + counts['In Progress'] + counts['Not Started'] + counts.Unknown).toBe(4);
    expect(counts.Complete).toBe(1);
    expect(counts['In Progress']).toBe(1);
    expect(counts['Not Started']).toBe(1);
    expect(counts.Unknown).toBe(1);
  });
});

describe('category summaries — Requirement 6.1, 6.2, 6.3', () => {
  it('reconciles criticality counts and percentages to the total for an even split', () => {
    const systems = [
      makeSystem({ criticality: 'Critical' }),
      makeSystem({ criticality: 'High' }),
      makeSystem({ criticality: 'Medium' }),
      makeSystem({ criticality: 'Low' })
    ];
    const summary = computeCriticalitySummary(systems);
    const countSum = summary.order.reduce((sum, key) => sum + summary.counts[key], 0);
    const percentSum = summary.order.reduce((sum, key) => sum + summary.percentages[key], 0);
    expect(countSum).toBe(4);
    expect(percentSum).toBe(100);
    expect(summary.percentages.Critical).toBe(25);
  });

  it('reconciles compliance counts to the total, keeping Unknown distinct from Compliant', () => {
    const systems = [
      makeSystem({ complianceStatus: 'Compliant' }),
      makeSystem({ complianceStatus: 'Non-Compliant' }),
      makeSystem({ complianceStatus: 'Unknown' })
    ];
    const summary = computeComplianceSummary(systems);
    expect(summary.counts.Compliant).toBe(1);
    expect(summary.counts['Non-Compliant']).toBe(1);
    expect(summary.counts.Unknown).toBe(1);
    expect(summary.total).toBe(3);
  });
});

describe('computeVendorSummary', () => {
  it('only counts systems with a recorded vendor dependency as "systemsWithVendorDependency"', () => {
    const systems = [
      makeSystem({ vendorExternalDependency: 'Yes', vendorDependencyStatus: 'Not Started' }),
      makeSystem({ vendorExternalDependency: 'No', vendorDependencyStatus: 'Not Started' }),
      makeSystem({ vendorExternalDependency: 'Unknown', vendorDependencyStatus: 'Not Started' })
    ];
    const summary = computeVendorSummary(systems);
    expect(summary.systemsWithVendorDependency).toBe(1);
    expect(summary.vendorDependencyUnresolved).toBe(1);
  });

  it('does not count a dependency as unresolved once its status is Complete', () => {
    const systems = [makeSystem({ vendorExternalDependency: 'Yes', vendorDependencyStatus: 'Complete' })];
    const summary = computeVendorSummary(systems);
    expect(summary.systemsWithVendorDependency).toBe(1);
    expect(summary.vendorDependencyUnresolved).toBe(0);
  });
});

describe('computePriorityList — insufficient-data exclusion (Requirement 7.5, 7.6)', () => {
  it('routes a system with Unknown criticality to insufficientData, not prioritized', () => {
    const system = makeSystem({
      criticality: 'Unknown',
      exposure: 'Internal',
      algorithms: [makeFinding('Grover-Affected')]
    });
    const { prioritized, insufficientData } = computePriorityList([system]);
    expect(prioritized).toHaveLength(0);
    expect(insufficientData).toHaveLength(1);
    expect(insufficientData[0].missingFields).toContain('criticality');
  });

  it('routes a system with Unknown exposure to insufficientData', () => {
    const system = makeSystem({
      criticality: 'High',
      exposure: 'Unknown',
      algorithms: [makeFinding('Shor-Vulnerable')]
    });
    const { insufficientData } = computePriorityList([system]);
    expect(insufficientData[0].missingFields).toContain('exposure');
  });

  it('routes a system with no algorithm data to insufficientData', () => {
    const system = makeSystem({ criticality: 'High', exposure: 'Internal', algorithms: [] });
    const { insufficientData } = computePriorityList([system]);
    expect(insufficientData[0].missingFields.some((f) => f.includes('cryptographic exposure'))).toBe(true);
  });

  it('routes a system with only Unclassified algorithms to insufficientData, not a guessed score', () => {
    const system = makeSystem({
      criticality: 'High',
      exposure: 'Internal',
      algorithms: [makeFinding('Unclassified')]
    });
    const { prioritized, insufficientData } = computePriorityList([system]);
    expect(prioritized).toHaveLength(0);
    expect(insufficientData).toHaveLength(1);
  });
});

describe('computePriorityList — scoring and tiers (Requirement 7.2, 7.3, 7.4)', () => {
  it('scores a fully-unaddressed critical system at the maximum and assigns Top tier', () => {
    const system = makeSystem({
      criticality: 'Critical',
      exposure: 'Internet-facing',
      algorithms: [makeFinding('Shor-Vulnerable')],
      cryptoInventoryStatus: 'Not Started',
      riskAssessmentStatus: 'Not Started',
      vendorDependencyStatus: 'Not Started',
      vendorExternalDependency: 'Yes',
      complianceStatus: 'Non-Compliant'
    });
    const { prioritized, maxPossibleScore } = computePriorityList([system]);
    expect(prioritized).toHaveLength(1);
    expect(prioritized[0].score).toBe(maxPossibleScore);
    expect(prioritized[0].tier).toBe('Top');
  });

  it('scores a fully-assessed, compliant, quantum-safe, low-criticality system at the minimum and assigns Low tier', () => {
    const system = makeSystem({
      criticality: 'Low',
      exposure: 'Isolated',
      algorithms: [makeFinding('Quantum-Safe (PQC)')],
      cryptoInventoryStatus: 'Complete',
      riskAssessmentStatus: 'Complete',
      vendorDependencyStatus: 'Complete',
      vendorExternalDependency: 'No',
      complianceStatus: 'Compliant'
    });
    const { prioritized } = computePriorityList([system]);
    expect(prioritized[0].breakdown.cryptoExposure).toBe(0);
    expect(prioritized[0].breakdown.assessmentGap).toBe(0);
    expect(prioritized[0].breakdown.vendorGap).toBe(0);
    expect(prioritized[0].breakdown.complianceGap).toBe(0);
    expect(prioritized[0].tier).toBe('Low');
  });

  it('orders systems by descending score, and never ranks a lower-score system above a higher-score one', () => {
    const highPriority = makeSystem({
      criticality: 'Critical',
      exposure: 'Internet-facing',
      algorithms: [makeFinding('Shor-Vulnerable')],
      complianceStatus: 'Non-Compliant'
    });
    const lowPriority = makeSystem({
      criticality: 'Low',
      exposure: 'Isolated',
      algorithms: [makeFinding('Quantum-Safe (PQC)')],
      cryptoInventoryStatus: 'Complete',
      riskAssessmentStatus: 'Complete',
      vendorDependencyStatus: 'Complete',
      complianceStatus: 'Compliant'
    });
    const { prioritized } = computePriorityList([lowPriority, highPriority]);
    expect(prioritized[0].system.rowId).toBe(highPriority.rowId);
    expect(prioritized[0].score).toBeGreaterThan(prioritized[1].score);
  });
});

describe('computePriorityMatrix', () => {
  it('cross-tabulates criticality by worst-case cryptographic exposure', () => {
    const systems = [
      makeSystem({ criticality: 'Critical', algorithms: [makeFinding('Shor-Vulnerable')] }),
      makeSystem({ criticality: 'Critical', algorithms: [makeFinding('Shor-Vulnerable')] }),
      makeSystem({ criticality: 'Low', algorithms: [makeFinding('Quantum-Safe (PQC)')] })
    ];
    const matrix = computePriorityMatrix(systems);
    const criticalShor = matrix.find((c) => c.criticality === 'Critical' && c.cryptoExposure === 'Shor-Vulnerable');
    const lowSafe = matrix.find((c) => c.criticality === 'Low' && c.cryptoExposure === 'Quantum-Safe (PQC)');
    expect(criticalShor?.count).toBe(2);
    expect(lowSafe?.count).toBe(1);
    const totalCells = matrix.reduce((sum, cell) => sum + cell.count, 0);
    expect(totalCells).toBe(3);
  });
});
