import Dexie, { type Table } from 'dexie';
import type { ImportReport, SystemRecord } from '../types';

class PqcReadyDatabase extends Dexie {
  systems!: Table<SystemRecord, string>;
  importReports!: Table<ImportReport & { id: string }, string>;

  constructor() {
    super('pqcready-db');
    this.version(1).stores({
      systems: 'rowId, systemId, criticality, exposure, complianceStatus',
      importReports: 'id'
    });
  }
}

export const db = new PqcReadyDatabase();

export async function replaceAllSystems(records: SystemRecord[]): Promise<void> {
  await db.transaction('rw', db.systems, async () => {
    await db.systems.clear();
    await db.systems.bulkAdd(records);
  });
}

export async function appendSystems(records: SystemRecord[]): Promise<void> {
  await db.systems.bulkAdd(records);
}

export async function clearAllSystems(): Promise<void> {
  await db.systems.clear();
}

export async function saveImportReport(report: ImportReport): Promise<void> {
  await db.importReports.put({ ...report, id: report.importedAt });
}

export async function getLatestImportReport(): Promise<ImportReport | undefined> {
  const all = await db.importReports.toArray();
  if (all.length === 0) return undefined;
  return all.sort((a, b) => (a.importedAt < b.importedAt ? 1 : -1))[0];
}
