import { describe, expect, it } from 'vitest';
import { normalizeRow, remapRowKeys } from './normalize';

describe('normalizeRow — required fields (Requirement 1.5)', () => {
  it('rejects a row missing systemId', () => {
    const { record, rejectionReason } = normalizeRow({ systemName: 'Core Banking' }, 2);
    expect(record).toBeNull();
    expect(rejectionReason).toContain('systemId');
    expect(rejectionReason).toContain('Row 2');
  });

  it('rejects a row missing systemName', () => {
    const { record, rejectionReason } = normalizeRow({ systemId: 'SYS-001' }, 3);
    expect(record).toBeNull();
    expect(rejectionReason).toContain('systemName');
  });

  it('rejects a row missing both required fields', () => {
    const { record, rejectionReason } = normalizeRow({ purpose: 'Something' }, 4);
    expect(record).toBeNull();
    expect(rejectionReason).toContain('systemId');
    expect(rejectionReason).toContain('systemName');
  });

  it('accepts a row with only the required fields present', () => {
    const { record, rejectionReason } = normalizeRow({ systemId: 'SYS-001', systemName: 'Core Banking' }, 2);
    expect(rejectionReason).toBeNull();
    expect(record).not.toBeNull();
    expect(record?.systemId).toBe('SYS-001');
    expect(record?.systemName).toBe('Core Banking');
  });
});

describe('normalizeRow — enum fallback to Unknown (Requirement 2.2, 2.3)', () => {
  it('defaults a blank criticality cell to Unknown without a warning', () => {
    const { record } = normalizeRow({ systemId: 'SYS-001', systemName: 'X', criticality: '' }, 2);
    expect(record?.criticality).toBe('Unknown');
    expect(record?.importWarnings.some((w) => w.toLowerCase().includes('criticality'))).toBe(false);
  });

  it('defaults a missing criticality cell to Unknown without a warning', () => {
    const { record } = normalizeRow({ systemId: 'SYS-001', systemName: 'X' }, 2);
    expect(record?.criticality).toBe('Unknown');
    expect(record?.importWarnings).toHaveLength(0);
  });

  it('defaults an unrecognized criticality cell to Unknown and records a warning naming the raw value', () => {
    const { record } = normalizeRow({ systemId: 'SYS-001', systemName: 'X', criticality: 'Super Critical' }, 2);
    expect(record?.criticality).toBe('Unknown');
    expect(record?.importWarnings.some((w) => w.includes('Super Critical'))).toBe(true);
  });

  it('accepts a recognized criticality value case-insensitively', () => {
    const { record } = normalizeRow({ systemId: 'SYS-001', systemName: 'X', criticality: 'critical' }, 2);
    expect(record?.criticality).toBe('Critical');
  });

  it('defaults an unrecognized exposure cell to Unknown with a warning', () => {
    const { record } = normalizeRow({ systemId: 'SYS-001', systemName: 'X', exposure: 'DMZ' }, 2);
    expect(record?.exposure).toBe('Unknown');
    expect(record?.importWarnings.some((w) => w.includes('DMZ'))).toBe(true);
  });

  it('defaults an unrecognized completion status cell to Unknown with a warning', () => {
    const { record } = normalizeRow(
      { systemId: 'SYS-001', systemName: 'X', cryptoInventoryStatus: 'Maybe' },
      2
    );
    expect(record?.cryptoInventoryStatus).toBe('Unknown');
    expect(record?.importWarnings.some((w) => w.includes('Maybe'))).toBe(true);
  });

  it('defaults an unrecognized compliance status cell to Unknown with a warning', () => {
    const { record } = normalizeRow({ systemId: 'SYS-001', systemName: 'X', complianceStatus: 'Partially' }, 2);
    expect(record?.complianceStatus).toBe('Unknown');
    expect(record?.importWarnings.some((w) => w.includes('Partially'))).toBe(true);
  });
});

describe('normalizeRow — vendor external dependency flag', () => {
  it.each([
    ['yes', 'Yes'],
    ['Y', 'Yes'],
    ['true', 'Yes'],
    ['no', 'No'],
    ['N', 'No'],
    ['false', 'No'],
    ['unknown', 'Unknown']
  ])('maps "%s" to "%s"', (raw, expected) => {
    const { record } = normalizeRow({ systemId: 'SYS-001', systemName: 'X', vendorExternalDependency: raw }, 2);
    expect(record?.vendorExternalDependency).toBe(expected);
  });

  it('defaults a blank vendor dependency cell to Unknown without a warning', () => {
    const { record } = normalizeRow({ systemId: 'SYS-001', systemName: 'X' }, 2);
    expect(record?.vendorExternalDependency).toBe('Unknown');
    expect(record?.importWarnings).toHaveLength(0);
  });

  it('defaults an unrecognized vendor dependency cell to Unknown with a warning', () => {
    const { record } = normalizeRow(
      { systemId: 'SYS-001', systemName: 'X', vendorExternalDependency: 'maybe' },
      2
    );
    expect(record?.vendorExternalDependency).toBe('Unknown');
    expect(record?.importWarnings.some((w) => w.includes('maybe'))).toBe(true);
  });
});

describe('remapRowKeys — header alias matching', () => {
  it('maps header variants case- and spacing-insensitively onto canonical field names', () => {
    const remapped = remapRowKeys({
      'System ID': 'SYS-001',
      'system name': 'Core Banking',
      'Business Unit': 'Retail',
      CRITICALITY: 'High'
    });
    expect(remapped.systemId).toBe('SYS-001');
    expect(remapped.systemName).toBe('Core Banking');
    expect(remapped.businessUnit).toBe('Retail');
    expect(remapped.criticality).toBe('High');
  });

  it('drops columns with no recognized alias rather than guessing a mapping', () => {
    const remapped = remapRowKeys({ 'Some Random Column': 'value' });
    expect(remapped).not.toHaveProperty('someRandomColumn');
    expect(Object.keys(remapped)).toHaveLength(0);
  });

  it('end-to-end: a row using header aliases normalizes to the same record as canonical headers', () => {
    const { record } = normalizeRow({ 'System ID': 'SYS-002', 'System Name': 'HR Records' }, 2);
    expect(record?.systemId).toBe('SYS-002');
    expect(record?.systemName).toBe('HR Records');
  });
});

describe('normalizeRow — algorithm cell parsing', () => {
  it('splits a semicolon-separated algorithms cell into individual findings', () => {
    const { record } = normalizeRow(
      { systemId: 'SYS-001', systemName: 'X', algorithms: 'RSA-2048;AES-256' },
      2
    );
    expect(record?.algorithms).toHaveLength(2);
    expect(record?.algorithms.map((a) => a.rawName)).toEqual(['RSA-2048', 'AES-256']);
  });

  it('splits a comma-separated algorithms cell into individual findings', () => {
    const { record } = normalizeRow({ systemId: 'SYS-001', systemName: 'X', algorithms: 'RSA, AES-256' }, 2);
    expect(record?.algorithms).toHaveLength(2);
  });

  it('flags unclassified algorithms with a warning requiring manual review', () => {
    const { record } = normalizeRow(
      { systemId: 'SYS-001', systemName: 'X', algorithms: 'FOOCIPHER-99' },
      2
    );
    expect(record?.algorithms[0].exposure).toBe('Unclassified');
    expect(record?.importWarnings.some((w) => w.includes('FOOCIPHER-99') && w.includes('manual review'))).toBe(
      true
    );
  });

  it('produces no algorithm findings and no warning for a blank algorithms cell', () => {
    const { record } = normalizeRow({ systemId: 'SYS-001', systemName: 'X' }, 2);
    expect(record?.algorithms).toHaveLength(0);
    expect(record?.importWarnings).toHaveLength(0);
  });
});
