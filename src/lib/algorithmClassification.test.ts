import { describe, expect, it } from 'vitest';
import { classifyAlgorithm, parseAlgorithmsCell, worstExposure } from './algorithmClassification';
import type { AlgorithmFinding } from '../types';

describe('classifyAlgorithm — Shor-Vulnerable family (Requirement 3.1)', () => {
  it.each(['RSA', 'RSA-2048', 'rsa'])('classifies "%s" as Shor-Vulnerable', (name) => {
    const finding = classifyAlgorithm(name);
    expect(finding.exposure).toBe('Shor-Vulnerable');
    expect(finding.normalizedName).toBe('RSA');
    expect(finding.citation.length).toBeGreaterThan(0);
  });

  it.each(['ECC', 'ECDSA', 'ECDH', 'EllipticCurve'])('classifies "%s" as Shor-Vulnerable', (name) => {
    expect(classifyAlgorithm(name).exposure).toBe('Shor-Vulnerable');
  });

  it('classifies DSA as Shor-Vulnerable', () => {
    expect(classifyAlgorithm('DSA').exposure).toBe('Shor-Vulnerable');
  });

  it.each(['DH', 'Diffie-Hellman'])('classifies "%s" as Shor-Vulnerable', (name) => {
    expect(classifyAlgorithm(name).exposure).toBe('Shor-Vulnerable');
  });
});

describe('classifyAlgorithm — Grover-Affected family (Requirement 3.2)', () => {
  it.each(['AES-128', 'AES-192', 'AES-256', 'AES256'])('classifies "%s" as Grover-Affected', (name) => {
    expect(classifyAlgorithm(name).exposure).toBe('Grover-Affected');
  });

  it.each(['DES', '3DES', 'TripleDES'])('classifies "%s" as Grover-Affected', (name) => {
    expect(classifyAlgorithm(name).exposure).toBe('Grover-Affected');
  });
});

describe('classifyAlgorithm — Quantum-Safe (PQC) family (Requirement 3.3)', () => {
  it.each([
    ['CRYSTALS-Kyber', 'CRYSTALS-Kyber'],
    ['Kyber512', 'CRYSTALS-Kyber'],
    ['CRYSTALS-Dilithium', 'CRYSTALS-Dilithium'],
    ['SPHINCS+', 'SPHINCS+'],
    ['FALCON', 'FALCON'],
    ['Falcon-512', 'FALCON']
  ])('classifies "%s" as Quantum-Safe (PQC), normalized to "%s"', (name, normalized) => {
    const finding = classifyAlgorithm(name);
    expect(finding.exposure).toBe('Quantum-Safe (PQC)');
    expect(finding.normalizedName).toBe(normalized);
  });
});

describe('classifyAlgorithm — unclassified fallback (Requirement 3.4, 3.5)', () => {
  it('classifies an algorithm not named in the framework as Unclassified with a review citation', () => {
    const finding = classifyAlgorithm('FOOCIPHER-99');
    expect(finding.exposure).toBe('Unclassified');
    expect(finding.normalizedName).toBe('FOOCIPHER-99');
    expect(finding.citation.toLowerCase()).toContain('manual review');
  });

  it('never defaults an unrecognized algorithm to Quantum-Safe or Grover-Affected', () => {
    const finding = classifyAlgorithm('MysteryCipher');
    expect(finding.exposure).not.toBe('Quantum-Safe (PQC)');
    expect(finding.exposure).not.toBe('Grover-Affected');
  });
});

describe('parseAlgorithmsCell', () => {
  it('returns an empty array for null, undefined, or blank input', () => {
    expect(parseAlgorithmsCell(null)).toEqual([]);
    expect(parseAlgorithmsCell(undefined)).toEqual([]);
    expect(parseAlgorithmsCell('')).toEqual([]);
  });

  it('splits and trims a semicolon-separated cell', () => {
    const findings = parseAlgorithmsCell('RSA-2048; AES-256 ; CRYSTALS-Kyber');
    expect(findings.map((f) => f.rawName)).toEqual(['RSA-2048', 'AES-256', 'CRYSTALS-Kyber']);
  });

  it('splits a comma-separated cell', () => {
    const findings = parseAlgorithmsCell('RSA,AES-256');
    expect(findings).toHaveLength(2);
  });

  it('ignores empty segments from trailing separators', () => {
    const findings = parseAlgorithmsCell('RSA;;AES-256;');
    expect(findings).toHaveLength(2);
  });
});

describe('worstExposure — deterministic ordering (Requirement 3.6, 3.7, 3.8)', () => {
  function f(exposure: AlgorithmFinding['exposure']): AlgorithmFinding {
    return { rawName: exposure, normalizedName: exposure, exposure, citation: 'test fixture' };
  }

  it('returns "No Data" for an empty findings array', () => {
    expect(worstExposure([])).toBe('No Data');
  });

  it('prioritizes Shor-Vulnerable over every other classification present', () => {
    expect(worstExposure([f('Quantum-Safe (PQC)'), f('Grover-Affected'), f('Shor-Vulnerable')])).toBe(
      'Shor-Vulnerable'
    );
  });

  it('falls back to Grover-Affected when no Shor-Vulnerable finding is present', () => {
    expect(worstExposure([f('Quantum-Safe (PQC)'), f('Grover-Affected')])).toBe('Grover-Affected');
  });

  it('falls back to Unclassified when only Unclassified and Quantum-Safe findings are present', () => {
    expect(worstExposure([f('Quantum-Safe (PQC)'), f('Unclassified')])).toBe('Unclassified');
  });

  it('returns Quantum-Safe (PQC) only when every finding is Quantum-Safe', () => {
    expect(worstExposure([f('Quantum-Safe (PQC)'), f('Quantum-Safe (PQC)')])).toBe('Quantum-Safe (PQC)');
  });
});
