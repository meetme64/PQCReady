import { useCallback, useState } from 'react';
import type { WorkspaceScanStatus, WorkspaceScanSummary } from '../types';
import { isWorkspaceScanSupported, scanWorkspace } from '../lib/workspaceScanner';

interface UseWorkspaceScanResult {
  status: WorkspaceScanStatus;
  progressMessage: string;
  summary: WorkspaceScanSummary | null;
  error: string | null;
  runScan: () => Promise<void>;
}

/** Encapsulates the state machine for the workspace Git-repository crypto scan tool on the Import page. */
export function useWorkspaceScan(): UseWorkspaceScanResult {
  const [status, setStatus] = useState<WorkspaceScanStatus>(
    isWorkspaceScanSupported() ? 'idle' : 'unsupported'
  );
  const [progressMessage, setProgressMessage] = useState('');
  const [summary, setSummary] = useState<WorkspaceScanSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runScan = useCallback(async () => {
    if (!isWorkspaceScanSupported() || !window.showDirectoryPicker) {
      setStatus('unsupported');
      return;
    }

    let directoryHandle: FileSystemDirectoryHandle;
    try {
      directoryHandle = await window.showDirectoryPicker({ mode: 'read' });
    } catch (err) {
      // The user cancelling the picker is not an error condition.
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Could not open the folder picker.');
      return;
    }

    setStatus('scanning');
    setError(null);
    setProgressMessage('Starting scan…');

    try {
      const result = await scanWorkspace(directoryHandle, setProgressMessage);
      setSummary(result);
      setStatus('done');
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'The workspace scan failed partway through.');
    }
  }, []);

  return { status, progressMessage, summary, error, runScan };
}
