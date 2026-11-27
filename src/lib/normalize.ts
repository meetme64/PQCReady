import type {
  CompletionStatus,
  ComplianceStatus,
  Criticality,
  Exposure,
  RawImportRow,
  SystemRecord
} from '../types';
import {
  COMPLETION_STATUS_VALUES,
  COMPLIANCE_STATUS_VALUES,
  CRITICALITY_VALUES,
  EXPOSURE_VALUES
} from '../types';
import { parseAlgorithmsCell } from './algorithmClassification';

/** Column header aliases accepted on import, mapped to the canonical field name. */
const HEADER_ALIASES: Record<string, string> = {
  systemid: 'systemId',
  'system id': 'systemId',
  systemname: 'systemName',
  'system name': 'systemName',
  name: 'systemName',
  purpose: 'purpose',
  businessunit: 'businessUnit',
  'business unit': 'businessUnit',
  unit: 'businessUnit',
  criticality: 'criticality',
  exposure: 'exposure',
  vendor: 'vendor',
  vendorexternaldependency: 'vendorExternalDependency',
  'vendor external dependency': 'vendorExternalDependency',
  algorithms: 'algorithmsRaw',
  'cryptographic algorithms': 'algorithmsRaw',
  cryptoinventorystatus: 'cryptoInventoryStatus',
  'crypto inventory status': 'cryptoInventoryStatus',
  riskassessmentstatus: 'riskAssessmentStatus',
  'risk assessment status': 'riskAssessmentStatus',
  riskrating: 'riskRating',
  'risk rating': 'riskRating',
  vendordependencystatus: 'vendorDependencyStatus',
  'vendor dependency status': 'vendorDependencyStatus',
  'vendor dependency assessed status': 'vendorDependencyStatus',
  compliancestatus: 'complianceStatus',
  'compliance status': 'complianceStatus',
  compliancestandard: 'complianceStandard',
  'compliance standard': 'complianceStandard',
  notes: 'notes'
};

function cleanHeader(header: string): string {
  return header.trim().toLowerCase();
}

function cellToString(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const str = String(value).trim();
  return str.length === 0 ? null : str;
}

function matchEnum<T extends string>(
  value: string | null,
  allowed: readonly T[],
  fallback: T,
  warnings: string[],
  fieldLabel: string
): T {
  if (!value) return fallback;
  const found = allowed.find((candidate) => candidate.toLowerCase() === value.toLowerCase());
  if (found) return found;
  warnings.push(`Unrecognized ${fieldLabel} value "${value}" — treated as "${fallback}". Raw value preserved in notes.`);
  return fallback;
}

function matchYesNoUnknown(value: string | null, warnings: string[], fieldLabel: string): 'Yes' | 'No' | 'Unknown' {
  if (!value) return 'Unknown';
  const lower = value.toLowerCase();
  if (lower === 'yes' || lower === 'y' || lower === 'true') return 'Yes';
  if (lower === 'no' || lower === 'n' || lower === 'false') return 'No';
  if (lower === 'unknown') return 'Unknown';
  warnings.push(`Unrecognized ${fieldLabel} value "${value}" — treated as "Unknown".`);
  return 'Unknown';
}

/** Remaps a raw row's headers (whatever case/spacing) onto canonical field names. */
export function remapRowKeys(row: RawImportRow): Record<string, unknown> {
  const remapped: Record<string, unknown> = {};
  for (const [header, value] of Object.entries(row)) {
    const canonical = HEADER_ALIASES[cleanHeader(header)];
    if (canonical) {
      remapped[canonical] = value;
    }
  }
  return remapped;
}

export interface NormalizeResult {
  record: SystemRecord | null;
  rejectionReason: string | null;
}

let rowIdCounter = 0;

export function normalizeRow(rawRow: RawImportRow, rowNumber: number): NormalizeResult {
  const row = remapRowKeys(rawRow);
  const warnings: string[] = [];

  const systemId = cellToString(row.systemId);
  const systemName = cellToString(row.systemName);

  if (!systemId || !systemName) {
    return {
      record: null,
      rejectionReason: `Row ${rowNumber}: missing required field(s) ${!systemId ? 'systemId ' : ''}${
        !systemName ? 'systemName' : ''
      }`.trim()
    };
  }

  const criticality = matchEnum<Criticality>(
    cellToString(row.criticality),
    CRITICALITY_VALUES,
    'Unknown',
    warnings,
    'criticality'
  );
  const exposure = matchEnum<Exposure>(cellToString(row.exposure), EXPOSURE_VALUES, 'Unknown', warnings, 'exposure');
  const cryptoInventoryStatus = matchEnum<CompletionStatus>(
    cellToString(row.cryptoInventoryStatus),
    COMPLETION_STATUS_VALUES,
    'Unknown',
    warnings,
    'crypto inventory status'
  );
  const riskAssessmentStatus = matchEnum<CompletionStatus>(
    cellToString(row.riskAssessmentStatus),
    COMPLETION_STATUS_VALUES,
    'Unknown',
    warnings,
    'risk assessment status'
  );
  const riskRating = matchEnum<Criticality>(
    cellToString(row.riskRating),
    CRITICALITY_VALUES,
    'Unknown',
    warnings,
    'risk rating'
  );
  const vendorDependencyStatus = matchEnum<CompletionStatus>(
    cellToString(row.vendorDependencyStatus),
    COMPLETION_STATUS_VALUES,
    'Unknown',
    warnings,
    'vendor dependency status'
  );
  const complianceStatus = matchEnum<ComplianceStatus>(
    cellToString(row.complianceStatus),
    COMPLIANCE_STATUS_VALUES,
    'Unknown',
    warnings,
    'compliance status'
  );
  const vendorExternalDependency = matchYesNoUnknown(
    cellToString(row.vendorExternalDependency),
    warnings,
    'vendor external dependency'
  );

  const algorithmsRaw = cellToString(row.algorithmsRaw);
  const algorithms = parseAlgorithmsCell(algorithmsRaw);
  const unclassified = algorithms.filter((a) => a.exposure === 'Unclassified');
  if (unclassified.length > 0) {
    warnings.push(
      `${unclassified.length} algorithm(s) not recognized from the supplied framework: ${unclassified
        .map((a) => a.rawName)
        .join(', ')}. Classification requires manual review.`
    );
  }

  rowIdCounter += 1;
  const record: SystemRecord = {
    rowId: `row-${Date.now()}-${rowIdCounter}`,
    systemId,
    systemName,
    purpose: cellToString(row.purpose),
    businessUnit: cellToString(row.businessUnit),
    criticality,
    exposure,
    vendor: cellToString(row.vendor),
    vendorExternalDependency,
    algorithmsRaw,
    algorithms,
    cryptoInventoryStatus,
    riskAssessmentStatus,
    riskRating,
    vendorDependencyStatus,
    complianceStatus,
    complianceStandard: cellToString(row.complianceStandard),
    notes: cellToString(row.notes),
    importWarnings: warnings
  };

  return { record, rejectionReason: null };
}
