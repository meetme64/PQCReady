import type { WorkspaceScanStatus } from '../types';

interface WorkspaceScanPanelProps {
  status: WorkspaceScanStatus;
  progressMessage: string;
  error: string | null;
  onScan: () => void;
}

/**
 * Top half of the workspace Git-repository scan tool: the trigger button,
 * browser-support notice, and in-progress/error feedback. Results render
 * separately, below, via WorkspaceScanResults.
 */
export function WorkspaceScanPanel({ status, progressMessage, error, onScan }: WorkspaceScanPanelProps) {
  return (
    <div className="card section">
      <h3 className="section-title">Scan your workspace for Git repositories</h3>
      <p style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
        Separate from the file upload above: this picks a local folder, finds every Git repository inside it (by
        locating a <code>.git</code> directory), and scans each repository's own source files for text indicating
        cryptography usage. Nothing is uploaded anywhere — scanning happens entirely in your browser, and results
        are not saved once you leave this page.
      </p>

      {status === 'unsupported' && (
        <div className="alert alert-warning">
          This tool needs the File System Access API, which is only available in Chromium-based browsers (Chrome,
          Edge, Opera). It is not supported in this browser — Firefox and Safari do not implement it.
        </div>
      )}

      {status !== 'unsupported' && (
        <button className="btn secondary" onClick={onScan} disabled={status === 'scanning'}>
          {status === 'scanning' ? 'Scanning…' : 'Select a folder to scan'}
        </button>
      )}

      {status === 'scanning' && <p style={{ fontSize: 13, marginTop: 10 }}>{progressMessage}</p>}
      {status === 'error' && error && <div className="alert alert-error">{error}</div>}
    </div>
  );
}
