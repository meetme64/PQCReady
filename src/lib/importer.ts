import * as XLSX from 'xlsx';
import type { ImportReport, RawImportRow, SystemRecord } from '../types';
import { normalizeRow } from './normalize';

export interface ImportOutcome {
  records: SystemRecord[];
  report: ImportReport;
}

/** Reads a CSV or XLSX file (first sheet) into raw header-keyed rows. */
export async function readRowsFromFile(file: File): Promise<RawImportRow[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const sheet = workbook.Sheets[firstSheetName];
  return XLSX.utils.sheet_to_json<RawImportRow>(sheet, { defval: null });
}

export function buildImportOutcome(
  rawRows: RawImportRow[],
  sourceFileName: string,
  isSampleData: boolean
): ImportOutcome {
  const records: SystemRecord[] = [];
  const rejectedRows: { row: number; reason: string }[] = [];
  let rowsWithWarnings = 0;

  rawRows.forEach((rawRow, index) => {
    const rowNumber = index + 2; // +1 for header row, +1 for 1-based numbering
    const { record, rejectionReason } = normalizeRow(rawRow, rowNumber);
    if (!record) {
      rejectedRows.push({ row: rowNumber, reason: rejectionReason ?? 'Unknown rejection reason' });
      return;
    }
    if (record.importWarnings.length > 0) rowsWithWarnings += 1;
    records.push(record);
  });

  const report: ImportReport = {
    totalRowsRead: rawRows.length,
    rowsImported: records.length,
    rowsRejected: rejectedRows.length,
    rejectedRows,
    rowsWithWarnings,
    importedAt: new Date().toISOString(),
    sourceFileName,
    isSampleData
  };

  return { records, report };
}

export async function importFile(file: File): Promise<ImportOutcome> {
  const rawRows = await readRowsFromFile(file);
  return buildImportOutcome(rawRows, file.name, false);
}
