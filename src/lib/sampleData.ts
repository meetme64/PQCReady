import type { RawImportRow } from '../types';
import { buildImportOutcome, type ImportOutcome } from './importer';

/**
 * Fictitious demonstration records only — not a real assessment.
 * Used so the dashboard can be explored before a real inventory is imported.
 */
const SAMPLE_ROWS: RawImportRow[] = [
  {
    systemId: 'DEMO-001',
    systemName: 'Demo: Payment Gateway',
    purpose: 'Illustrative example — processes card payments',
    businessUnit: 'Payments (Demo)',
    criticality: 'Critical',
    exposure: 'Internet-facing',
    vendor: 'Demo Vendor A',
    vendorExternalDependency: 'Yes',
    algorithms: 'RSA-2048;AES-256',
    cryptoInventoryStatus: 'Complete',
    riskAssessmentStatus: 'In Progress',
    riskRating: 'High',
    vendorDependencyStatus: 'Not Started',
    complianceStatus: 'Unknown',
    complianceStandard: '',
    notes: 'Fictitious demo record'
  },
  {
    systemId: 'DEMO-002',
    systemName: 'Demo: Citizen Portal Auth',
    purpose: 'Illustrative example — authentication service',
    businessUnit: 'Digital Services (Demo)',
    criticality: 'High',
    exposure: 'Internet-facing',
    vendor: 'Demo Vendor B',
    vendorExternalDependency: 'Yes',
    algorithms: 'ECC;SHA-256',
    cryptoInventoryStatus: 'Complete',
    riskAssessmentStatus: 'Complete',
    riskRating: 'High',
    vendorDependencyStatus: 'Complete',
    complianceStatus: 'Non-Compliant',
    complianceStandard: 'MySEAL',
    notes: 'Fictitious demo record'
  },
  {
    systemId: 'DEMO-003',
    systemName: 'Demo: Internal HR Records',
    purpose: 'Illustrative example — internal HR data store',
    businessUnit: 'Human Resources (Demo)',
    criticality: 'Medium',
    exposure: 'Internal',
    vendor: '',
    vendorExternalDependency: 'No',
    algorithms: 'AES-256',
    cryptoInventoryStatus: 'Not Started',
    riskAssessmentStatus: 'Not Started',
    riskRating: 'Unknown',
    vendorDependencyStatus: 'Unknown',
    complianceStatus: 'Unknown',
    complianceStandard: '',
    notes: 'Fictitious demo record'
  },
  {
    systemId: 'DEMO-004',
    systemName: 'Demo: Document Signing Service',
    purpose: 'Illustrative example — remote document signing',
    businessUnit: 'Legal (Demo)',
    criticality: 'High',
    exposure: 'Internal',
    vendor: 'Demo Vendor C',
    vendorExternalDependency: 'Yes',
    algorithms: 'CRYSTALS-Dilithium;CRYSTALS-Kyber',
    cryptoInventoryStatus: 'Complete',
    riskAssessmentStatus: 'Complete',
    riskRating: 'Low',
    vendorDependencyStatus: 'Complete',
    complianceStatus: 'Compliant',
    complianceStandard: 'MySEAL',
    notes: 'Fictitious demo record — already piloting PQC algorithms'
  },
  {
    systemId: 'DEMO-005',
    systemName: 'Demo: Archive Storage',
    purpose: 'Illustrative example — long-term archival storage',
    businessUnit: 'IT Operations (Demo)',
    criticality: 'Low',
    exposure: 'Isolated',
    vendor: '',
    vendorExternalDependency: 'Unknown',
    algorithms: 'FOOCIPHER-99',
    cryptoInventoryStatus: 'In Progress',
    riskAssessmentStatus: 'Unknown',
    riskRating: 'Unknown',
    vendorDependencyStatus: 'Unknown',
    complianceStatus: 'Unknown',
    complianceStandard: '',
    notes: 'Fictitious demo record — includes an unrecognized algorithm on purpose'
  }
];

export function buildSampleImportOutcome(): ImportOutcome {
  return buildImportOutcome(SAMPLE_ROWS, 'sample-demo-dataset (fictitious)', true);
}
