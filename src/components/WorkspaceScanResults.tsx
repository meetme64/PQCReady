import { useState } from 'react';
import type { RepositoryScanEntry, WorkspaceScanSummary } from '../types';
import { KpiCard } from './KpiCard';
import { StatusPill } from './StatusPill';
import { buildWorkspaceScanCsv } from '../lib/workspaceScanCsv';
import { downloadTextFile } from '../lib/csvTemplate';

interface WorkspaceScanResultsProps {
  summary: WorkspaceScanSummary | null;
}

/**
 * Bottom half of the workspace Git-repository scan tool: repository count,
 * items-found/items-not-found counts, a clickable repository list that
 * expands to show impacted modules, and a CSV download of the full result.
 */
export function WorkspaceScanResults({ summary }: WorkspaceScanResultsProps) {
  const [expandedRepoPath, setExpandedRepoPath] = useState<string | null>(null);

  if (!summary) return null;

  const noCryptoAtAll = summary.repositoriesFound > 0 && summary.totalItemsFound === 0;

  return (
    <div className="section card">
      <h3 className="section-title">Scan results — {summary.rootFolderName}</h3>
      <p style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
        Scanned {new Date(summary.scannedAt).toLocaleString()}.
        {summary.limitsHit && ' A file-count, file-size, or folder-depth safety limit was reached — this result may be incomplete.'}
      </p>

      <div className="kpi-grid">
        <KpiCard label="Repositories found" value={String(summary.repositoriesFound)} />
        <KpiCard
          label="Repositories with crypto usage"
          value={String(summary.repositoriesWithCryptoUsage)}
          caption="items found"
        />
        <KpiCard
          label="Repositories with none found"
          value={String(summary.repositoriesWithoutCryptoUsage)}
          caption="items not found"
        />
        <KpiCard label="Impacted modules" value={String(summary.totalImpactedModules)} caption={`${summary.totalItemsFound} total term hits`} />
      </div>

      {summary.repositoriesFound === 0 && (
        <div className="empty-state">
          <p>No Git repositories were found in the selected folder.</p>
        </div>
      )}

      {noCryptoAtAll && (
        <div className="alert alert-info" style={{ fontWeight: 600 }}>
          No cryptography modules found
        </div>
      )}

      {summary.repositoriesFound > 0 && (
        <>
          <div className="toolbar">
            <button
              className="btn secondary"
              onClick={() =>
                downloadTextFile(
                  `pqcready-workspace-scan-${summary.scannedAt.slice(0, 10)}.csv`,
                  buildWorkspaceScanCsv(summary)
                )
              }
            >
              Download CSV
            </button>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Repository</th>
                  <th>Path</th>
                  <th>Files scanned</th>
                  <th>Items found</th>
                </tr>
              </thead>
              <tbody>
                {summary.repositories.map((repo) => (
                  <RepoRow
                    key={repo.repoPath || repo.repoName}
                    repo={repo}
                    expanded={expandedRepoPath === (repo.repoPath || repo.repoName)}
                    onToggle={setExpandedRepoPath}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function RepoRow({
  repo,
  expanded,
  onToggle
}: {
  repo: RepositoryScanEntry;
  expanded: boolean;
  onToggle: (key: string | null) => void;
}) {
  const key = repo.repoPath || repo.repoName;
  const hasFindings = repo.itemsFoundCount > 0;

  return (
    <>
      <tr>
        <td>
          <button
            type="button"
            onClick={() => onToggle(expanded ? null : key)}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              color: 'var(--color-accent)',
              fontWeight: 600,
              cursor: 'pointer',
              textDecoration: 'underline'
            }}
          >
            {repo.repoName}
          </button>
        </td>
        <td>{repo.repoPath || '(selected folder root)'}</td>
        <td>{repo.filesScanned}</td>
        <td>
          {hasFindings ? (
            <StatusPill value={`${repo.itemsFoundCount} found`} />
          ) : (
            <StatusPill value="No cryptography modules found" />
          )}
        </td>
      </tr>
      {expanded && (
        <tr>
          <td colSpan={4} style={{ background: '#f8fafc' }}>
            {!hasFindings ? (
              <p style={{ fontSize: 13, margin: 0 }}>No cryptography modules found in this repository.</p>
            ) : (
              <>
                <strong style={{ fontSize: 13 }}>Repository modules impacted:</strong>
                <ul style={{ fontSize: 13, marginTop: 6 }}>
                  {repo.impactedModules.map((module) => (
                    <li key={module.filePath} style={{ marginBottom: 6 }}>
                      <code>{module.filePath}</code>
                      <div style={{ marginTop: 2 }}>
                        {module.matches.map((m) => (
                          <span key={m.term} style={{ marginRight: 6, display: 'inline-block' }}>
                            <StatusPill value={m.term} />
                          </span>
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </td>
        </tr>
      )}
    </>
  );
}
