import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import { StatusPill } from '../components/StatusPill';
import { computePriorityList, computePriorityMatrix } from '../lib/calculations';
import type { Criticality } from '../types';
import type { CryptoExposureKey } from '../lib/calculations';

const CRITICALITY_ORDER: Criticality[] = ['Critical', 'High', 'Medium', 'Low', 'Unknown'];
const EXPOSURE_ORDER: CryptoExposureKey[] = ['Shor-Vulnerable', 'Grover-Affected', 'Unclassified', 'Quantum-Safe (PQC)', 'No Data'];

export function PriorityMatrixPage() {
  const systems = useLiveQuery(() => db.systems.toArray(), [], []);
  const list = systems ?? [];

  if (list.length === 0) {
    return (
      <div className="empty-state">
        <p>No inventory loaded yet.</p>
        <p>Go to the Import page to upload a CSV/Excel file or load the fictitious sample dataset.</p>
      </div>
    );
  }

  const matrixCells = computePriorityMatrix(list);
  const { prioritized, insufficientData, maxPossibleScore } = computePriorityList(list);

  function cellCount(criticality: Criticality, exposure: CryptoExposureKey): number {
    return matrixCells.find((c) => c.criticality === criticality && c.cryptoExposure === exposure)?.count ?? 0;
  }

  return (
    <div>
      <h2 className="page-title">Migration priority matrix</h2>
      <p className="page-subtitle">
        Prioritization follows framework §3.1/§3.4 factors (criticality, exposure, cryptographic findings, assessment
        gaps, vendor dependency, compliance). Weights are a documented operational heuristic, not an official
        framework score — see Methodology.
      </p>

      <div className="section card">
        <h3 className="section-title">Criticality × Cryptographic Exposure</h3>
        <div className="table-wrap">
          <table className="data-table matrix-table">
            <thead>
              <tr>
                <th>Criticality ↓ / Crypto Exposure →</th>
                {EXPOSURE_ORDER.map((e) => (
                  <th key={e}>{e}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {CRITICALITY_ORDER.map((c) => (
                <tr key={c}>
                  <td>
                    <StatusPill value={c} />
                  </td>
                  {EXPOSURE_ORDER.map((e) => {
                    const count = cellCount(c, e);
                    return (
                      <td key={e} className={count > 0 ? 'has-count' : 'count-0'}>
                        {count}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="section card">
        <h3 className="section-title">Ranked migration priority ({prioritized.length} system(s) with sufficient data)</h3>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>System</th>
                <th>Tier</th>
                <th>Score</th>
                <th>Criticality</th>
                <th>Exposure</th>
                <th>Crypto</th>
                <th>Assessment gaps</th>
                <th>Vendor gap</th>
                <th>Compliance gap</th>
              </tr>
            </thead>
            <tbody>
              {prioritized.map((p) => (
                <tr key={p.system.rowId}>
                  <td>
                    <strong>{p.system.systemId}</strong>
                    <div style={{ color: 'var(--color-text-muted)' }}>{p.system.systemName}</div>
                  </td>
                  <td>
                    <StatusPill value={p.tier} />
                  </td>
                  <td>
                    {p.score} / {maxPossibleScore}
                  </td>
                  <td>{p.breakdown.criticality}</td>
                  <td>{p.breakdown.exposure}</td>
                  <td>{p.breakdown.cryptoExposure}</td>
                  <td>{p.breakdown.assessmentGap} / 3</td>
                  <td>{p.breakdown.vendorGap}</td>
                  <td>{p.breakdown.complianceGap}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {insufficientData.length > 0 && (
        <div className="section card">
          <h3 className="section-title">Insufficient data to prioritize ({insufficientData.length} system(s))</h3>
          <p style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
            These systems are missing criticality, exposure, and/or classifiable algorithm data. They are not
            ranked numerically to avoid guessing their severity — resolve the missing fields first.
          </p>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>System</th>
                  <th>Missing data</th>
                </tr>
              </thead>
              <tbody>
                {insufficientData.map((m) => (
                  <tr key={m.system.rowId}>
                    <td>
                      <strong>{m.system.systemId}</strong>
                      <div style={{ color: 'var(--color-text-muted)' }}>{m.system.systemName}</div>
                    </td>
                    <td>{m.missingFields.join(', ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
