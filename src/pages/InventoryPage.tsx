import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { db, clearAllSystems } from '../lib/db';
import type { SystemRecord } from '../types';
import { StatusPill } from '../components/StatusPill';
import { worstExposure } from '../lib/algorithmClassification';

export function InventoryPage() {
  const systems = useLiveQuery(() => db.systems.toArray(), [], []);
  const [search, setSearch] = useState('');
  const [criticalityFilter, setCriticalityFilter] = useState('All');
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const list = systems ?? [];
    return list.filter((s) => {
      const matchesSearch =
        search.trim() === '' ||
        s.systemId.toLowerCase().includes(search.toLowerCase()) ||
        s.systemName.toLowerCase().includes(search.toLowerCase());
      const matchesCriticality = criticalityFilter === 'All' || s.criticality === criticalityFilter;
      return matchesSearch && matchesCriticality;
    });
  }, [systems, search, criticalityFilter]);

  async function handleClear() {
    if (window.confirm('Remove all imported inventory records? This cannot be undone.')) {
      await clearAllSystems();
    }
  }

  if ((systems ?? []).length === 0) {
    return (
      <div className="empty-state">
        <p>No inventory loaded yet.</p>
        <p>Go to the Import page to upload a CSV/Excel file or load the fictitious sample dataset.</p>
      </div>
    );
  }

  return (
    <div>
      <h2 className="page-title">Critical system &amp; cryptographic asset inventory</h2>
      <p className="page-subtitle">{(systems ?? []).length} system(s) loaded. Click a row to see algorithm detail and import notes.</p>

      <div className="toolbar">
        <input
          type="text"
          placeholder="Search by system ID or name…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select value={criticalityFilter} onChange={(e) => setCriticalityFilter(e.target.value)}>
          {['All', 'Critical', 'High', 'Medium', 'Low', 'Unknown'].map((c) => (
            <option key={c} value={c}>
              Criticality: {c}
            </option>
          ))}
        </select>
        <button className="btn danger" onClick={handleClear}>
          Clear inventory
        </button>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>System</th>
              <th>Business Unit</th>
              <th>Criticality</th>
              <th>Exposure</th>
              <th>Crypto Inventory</th>
              <th>Risk Assessment</th>
              <th>Vendor Dependency</th>
              <th>Compliance</th>
              <th>Crypto Exposure</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((s) => (
              <RowGroup key={s.rowId} system={s} expanded={expandedRowId === s.rowId} onToggle={setExpandedRowId} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function RowGroup({
  system,
  expanded,
  onToggle
}: {
  system: SystemRecord;
  expanded: boolean;
  onToggle: (rowId: string | null) => void;
}) {
  const exposure = worstExposure(system.algorithms);
  return (
    <>
      <tr style={{ cursor: 'pointer' }} onClick={() => onToggle(expanded ? null : system.rowId)}>
        <td>
          <strong>{system.systemId}</strong>
          <div style={{ color: 'var(--color-text-muted)' }}>{system.systemName}</div>
        </td>
        <td>{system.businessUnit ?? '—'}</td>
        <td>
          <StatusPill value={system.criticality} />
        </td>
        <td>
          <StatusPill value={system.exposure} />
        </td>
        <td>
          <StatusPill value={system.cryptoInventoryStatus} />
        </td>
        <td>
          <StatusPill value={system.riskAssessmentStatus} />
        </td>
        <td>
          <StatusPill value={system.vendorDependencyStatus} />
        </td>
        <td>
          <StatusPill value={system.complianceStatus} />
        </td>
        <td>
          <StatusPill value={exposure} />
        </td>
      </tr>
      {expanded && (
        <tr>
          <td colSpan={9} style={{ background: '#f8fafc' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, fontSize: 13 }}>
              <div>
                <strong>Purpose:</strong> {system.purpose ?? 'Not provided'}
                <br />
                <strong>Vendor:</strong> {system.vendor ?? 'None recorded'}
                <br />
                <strong>Vendor external dependency:</strong> {system.vendorExternalDependency}
                <br />
                <strong>Compliance standard:</strong> {system.complianceStandard ?? 'Not specified'}
                <br />
                <strong>Risk rating:</strong> {system.riskRating}
                <br />
                <strong>Notes:</strong> {system.notes ?? '—'}
              </div>
              <div>
                <strong>Algorithms found:</strong>
                {system.algorithms.length === 0 ? (
                  <p>None recorded.</p>
                ) : (
                  <ul>
                    {system.algorithms.map((a, i) => (
                      <li key={i}>
                        {a.normalizedName} — <StatusPill value={a.exposure} /> <br />
                        <span style={{ color: 'var(--color-text-muted)', fontSize: 11 }}>{a.citation}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {system.importWarnings.length > 0 && (
                  <>
                    <strong>Import warnings:</strong>
                    <ul>
                      {system.importWarnings.map((w, i) => (
                        <li key={i} style={{ color: 'var(--color-warning)' }}>
                          {w}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
