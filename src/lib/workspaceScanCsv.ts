import type { WorkspaceScanSummary } from '../types';

const HEADERS = [
  'repositoryName',
  'repositoryPath',
  'filesScanned',
  'itemsFoundInRepo',
  'impactedModulePath',
  'matchedTerm',
  'matchedCategory'
];

function escapeCsvCell(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function row(values: (string | number)[]): string {
  return values.map((v) => escapeCsvCell(String(v))).join(',');
}

/**
 * Flattens the scan summary into one CSV row per (repository, impacted
 * module, matched term). Repositories with zero impacted modules still get
 * exactly one row, with the module/term/category columns explicitly marked
 * "No cryptography modules found" rather than being omitted — so the export
 * reconciles against repositoriesFound the same way the on-screen summary does.
 */
export function buildWorkspaceScanCsv(summary: WorkspaceScanSummary): string {
  const lines = [HEADERS.join(',')];

  for (const repo of summary.repositories) {
    if (repo.impactedModules.length === 0) {
      lines.push(
        row([repo.repoName, repo.repoPath, repo.filesScanned, 0, 'No cryptography modules found', '', ''])
      );
      continue;
    }
    for (const module of repo.impactedModules) {
      for (const match of module.matches) {
        lines.push(
          row([
            repo.repoName,
            repo.repoPath,
            repo.filesScanned,
            repo.itemsFoundCount,
            module.filePath,
            match.term,
            match.category
          ])
        );
      }
    }
  }

  return lines.join('\n');
}
