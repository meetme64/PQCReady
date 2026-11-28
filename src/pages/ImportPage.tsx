import { useNavigate } from 'react-router-dom';
import { useRef, useState } from 'react';
import { importFile } from '../lib/importer';
import type { ImportOutcome } from '../lib/importer';
import { buildSampleImportOutcome } from '../lib/sampleData';
import { buildTemplateCsv, downloadTextFile } from '../lib/csvTemplate';
import { appendSystems, replaceAllSystems, saveImportReport } from '../lib/db';
import { useWorkspaceScan } from '../hooks/useWorkspaceScan';
import { WorkspaceScanPanel } from '../components/WorkspaceScanPanel';
import { WorkspaceScanResults } from '../components/WorkspaceScanResults';

export function ImportPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [outcome, setOutcome] = useState<ImportOutcome | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const workspaceScan = useWorkspaceScan();

  async function handleFileSelected(file: File) {
    setError(null);
    setBusy(true);
    try {
      const result = await importFile(file);
      setOutcome(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read the file. Confirm it is a valid CSV or XLSX export.');
    } finally {
      setBusy(false);
    }
  }

  async function commit(mode: 'replace' | 'append') {
    if (!outcome) return;
    setBusy(true);
    try {
      if (mode === 'replace') {
        await replaceAllSystems(outcome.records);
      } else {
        await appendSystems(outcome.records);
      }
      await saveImportReport(outcome.report);
      navigate('/inventory');
    } finally {
      setBusy(false);
    }
  }

  async function loadSample() {
    setError(null);
    setBusy(true);
    try {
      const result = buildSampleImportOutcome();
      setOutcome(result);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h2 className="page-title">Import critical-system &amp; cryptographic-asset inventory</h2>
      <p className="page-subtitle">
        Upload a CSV or Excel export covering the Phase 1 "Assess" inventory (framework §3.1). Nothing is assessed
        until real records are imported — unrecognized or missing values are kept visible as "Unknown" rather than
        assumed.
      </p>

      <div className="card section">
        <h3 className="section-title">1. Get the template</h3>
        <p style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
          Download the column template, fill it in with your inventory, then upload it below. Status columns accept:
          Complete / In Progress / Not Started / Unknown. Criticality accepts: Critical / High / Medium / Low /
          Unknown.
        </p>
        <button className="btn secondary" onClick={() => downloadTextFile('pqcready-import-template.csv', buildTemplateCsv())}>
          Download CSV template
        </button>
      </div>

      <div className="card section">
        <h3 className="section-title">2. Upload your file</h3>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFileSelected(file);
          }}
        />
        <div style={{ marginTop: 10 }}>
          <button className="btn secondary" onClick={loadSample} disabled={busy}>
            Load fictitious sample data instead
          </button>
        </div>
        {busy && <p>Processing…</p>}
        {error && <div className="alert alert-error">{error}</div>}
      </div>

      {outcome && (
        <div className="card section">
          <h3 className="section-title">3. Review before committing</h3>
          {outcome.report.isSampleData && (
            <div className="alert alert-warning">
              This is fictitious demonstration data, not a real assessment. Do not use it for actual reporting.
            </div>
          )}
          <ul style={{ fontSize: 13, lineHeight: 1.6 }}>
            <li>Rows read: {outcome.report.totalRowsRead}</li>
            <li>Rows imported: {outcome.report.rowsImported}</li>
            <li>Rows rejected (missing systemId/systemName): {outcome.report.rowsRejected}</li>
            <li>Rows with field-level warnings: {outcome.report.rowsWithWarnings}</li>
          </ul>

          {outcome.report.rejectedRows.length > 0 && (
            <div className="alert alert-error">
              <strong>Rejected rows:</strong>
              <ul>
                {outcome.report.rejectedRows.map((r) => (
                  <li key={r.row}>
                    Row {r.row}: {r.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {outcome.records.some((r) => r.importWarnings.length > 0) && (
            <div className="alert alert-warning">
              <strong>Rows with warnings (values normalized to "Unknown" or flagged for review):</strong>
              <ul>
                {outcome.records
                  .filter((r) => r.importWarnings.length > 0)
                  .slice(0, 25)
                  .map((r) => (
                    <li key={r.rowId}>
                      {r.systemId} — {r.importWarnings.join('; ')}
                    </li>
                  ))}
              </ul>
              {outcome.records.filter((r) => r.importWarnings.length > 0).length > 25 && (
                <p>…and more. Full detail is preserved per-record in the Inventory view.</p>
              )}
            </div>
          )}

          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn" onClick={() => commit('replace')} disabled={busy || outcome.records.length === 0}>
              Replace inventory with these {outcome.records.length} record(s)
            </button>
            <button
              className="btn secondary"
              onClick={() => commit('append')}
              disabled={busy || outcome.records.length === 0}
            >
              Append to existing inventory
            </button>
          </div>
        </div>
      )}

      <hr style={{ border: 'none', borderTop: '1px solid var(--color-border)', margin: '32px 0' }} />

      <WorkspaceScanPanel
        status={workspaceScan.status}
        progressMessage={workspaceScan.progressMessage}
        error={workspaceScan.error}
        onScan={() => void workspaceScan.runScan()}
      />
      <WorkspaceScanResults summary={workspaceScan.summary} />
    </div>
  );
}
