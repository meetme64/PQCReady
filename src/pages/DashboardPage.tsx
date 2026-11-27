import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import { KpiCard } from '../components/KpiCard';
import { StatusPill } from '../components/StatusPill';
import {
  computeComplianceSummary,
  computeCriticalitySummary,
  computeCryptoExposureSummary,
  computePhase1Readiness,
  computeVendorSummary
} from '../lib/calculations';

export function DashboardPage() {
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

  const readiness = computePhase1Readiness(list);
  const criticality = computeCriticalitySummary(list);
  const crypto = computeCryptoExposureSummary(list);
  const compliance = computeComplianceSummary(list);
  const vendor = computeVendorSummary(list);

  return (
    <div>
      <h2 className="page-title">Phase 1 (Assess) readiness dashboard</h2>
      <p className="page-subtitle">
        Readiness figures below are an operational completion measure based on evidence recorded in the imported
        inventory. The supplied framework defines no official composite score — see Methodology for the formula and
        denominators behind every number.
      </p>

      <div className="kpi-grid">
        <KpiCard
          label="Phase 1 readiness"
          value={`${readiness.readinessPercent}%`}
          caption={`${readiness.numerator} of ${readiness.denominator} Assess activities complete across ${readiness.systemCount} system(s)`}
        />
        <KpiCard
          label="Critical systems identified"
          value={String(list.length)}
          caption="Framework §3.1 activity 1 — satisfied by inventory presence"
        />
        <KpiCard
          label="Crypto asset inventory complete"
          value={`${readiness.cryptoInventory.percentComplete}%`}
          caption={readiness.cryptoInventory.denominatorNote}
        />
        <KpiCard
          label="Risk assessment complete"
          value={`${readiness.riskAssessment.percentComplete}%`}
          caption={readiness.riskAssessment.denominatorNote}
        />
        <KpiCard
          label="Vendor dependency assessed"
          value={`${readiness.vendorDependency.percentComplete}%`}
          caption={readiness.vendorDependency.denominatorNote}
        />
        <KpiCard
          label="Vendor dependencies unresolved"
          value={String(vendor.vendorDependencyUnresolved)}
          caption={`of ${vendor.systemsWithVendorDependency} system(s) with a recorded external vendor dependency`}
        />
      </div>

      <div className="section" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <div className="card">
          <h3 className="section-title">Criticality mix</h3>
          <SummaryTable summary={criticality} />
        </div>
        <div className="card">
          <h3 className="section-title">Cryptographic exposure</h3>
          <SummaryTable summary={crypto} />
          <p style={{ fontSize: 11, color: 'var(--color-text-muted)', marginTop: 8 }}>
            Shor-Vulnerable and Grover-Affected classifications are grounded in framework §2.2. "Unclassified" means
            the algorithm is not named in the supplied source — not that it is safe.
          </p>
        </div>
        <div className="card">
          <h3 className="section-title">Compliance status</h3>
          <SummaryTable summary={compliance} />
        </div>
        <div className="card">
          <h3 className="section-title">Data completeness notice</h3>
          <p style={{ fontSize: 13 }}>
            Any "Unknown" figures above represent missing evidence, not passing or compliant status. Close these
            gaps before relying on the readiness percentage for migration decisions.
          </p>
        </div>
      </div>
    </div>
  );
}

function SummaryTable({ summary }: { summary: { order: string[]; counts: Record<string, number>; percentages: Record<string, number>; total: number } }) {
  return (
    <table className="data-table">
      <thead>
        <tr>
          <th>Category</th>
          <th>Count</th>
          <th>%</th>
        </tr>
      </thead>
      <tbody>
        {summary.order.map((key) => (
          <tr key={key}>
            <td>
              <StatusPill value={key} />
            </td>
            <td>{summary.counts[key]}</td>
            <td>{summary.percentages[key]}%</td>
          </tr>
        ))}
        <tr>
          <td>
            <strong>Total</strong>
          </td>
          <td>
            <strong>{summary.total}</strong>
          </td>
          <td>
            <strong>100%</strong>
          </td>
        </tr>
      </tbody>
    </table>
  );
}
