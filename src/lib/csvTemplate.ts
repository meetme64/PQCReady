const TEMPLATE_HEADERS = [
  'systemId',
  'systemName',
  'purpose',
  'businessUnit',
  'criticality',
  'exposure',
  'vendor',
  'vendorExternalDependency',
  'algorithms',
  'cryptoInventoryStatus',
  'riskAssessmentStatus',
  'riskRating',
  'vendorDependencyStatus',
  'complianceStatus',
  'complianceStandard',
  'notes'
];

const EXAMPLE_ROWS: string[][] = [
  [
    'SYS-001',
    'Core Banking Gateway',
    'Processes customer payment transactions',
    'Retail Banking',
    'Critical',
    'Internet-facing',
    'Acme Payments Sdn Bhd',
    'Yes',
    'RSA-2048;AES-256',
    'Complete',
    'In Progress',
    'High',
    'Not Started',
    'Unknown',
    '',
    'Pending vendor PQC roadmap confirmation'
  ],
  [
    'SYS-002',
    'Internal HR Records System',
    'Stores employee records',
    'Human Resources',
    'Medium',
    'Internal',
    '',
    'Unknown',
    'AES-256;SHA-256',
    'Not Started',
    'Not Started',
    'Unknown',
    'Unknown',
    'Unknown',
    '',
    ''
  ]
];

function escapeCsvCell(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildTemplateCsv(): string {
  const lines = [TEMPLATE_HEADERS.join(',')];
  for (const row of EXAMPLE_ROWS) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return lines.join('\n');
}

export function downloadTextFile(filename: string, content: string, mimeType = 'text/csv'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
