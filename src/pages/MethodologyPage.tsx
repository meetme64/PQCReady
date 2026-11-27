export function MethodologyPage() {
  return (
    <div className="methodology">
      <h2 className="page-title">Methodology</h2>
      <p className="page-subtitle">
        Source: CyberSecurity Malaysia, <em>Post-Quantum Cryptography Migration Framework</em>,
        CD-4-RPT-2724-PQCMigration-V1 ("the framework"). Scope: Phase 1, Preparation Phase [Assess] (§3.1).
      </p>

      <dl>
        <dt>Assessment scope</dt>
        <dd>
          This app covers only Phase 1 of the framework's five-phase migration strategy (§3): Assess. It does not
          evaluate algorithm selection (Phase 2), pilot validation (Phase 3), deployment (Phase 4), or monitoring
          (Phase 5).
        </dd>

        <dt>Data collection</dt>
        <dd>
          Inventory data is supplied by the user via CSV/Excel import (see the provided template). No system,
          vendor, or cryptographic record is invented by the app — a system only appears if it was in the imported
          file.
        </dd>

        <dt>Normalization</dt>
        <dd>
          Each row is normalized into: system identity (systemId, systemName), purpose, business unit, exposure,
          criticality, vendor and vendor-dependency flag, cryptographic algorithms, the four Phase 1 assessment
          statuses, and compliance status. Values that don't match a recognized option (e.g. an unexpected
          criticality label) are kept as "Unknown" and flagged as an import warning — they are never silently
          dropped or assumed to pass.
        </dd>

        <dt>Evidence standard</dt>
        <dd>
          "Complete" for any assessment-status field means the imported record explicitly says so. Blank, unrecognized,
          or absent values are "Unknown," and are shown as a distinct category in every breakdown rather than being
          counted as either complete or incomplete.
        </dd>

        <dt>Cryptographic exposure classification</dt>
        <dd>
          Algorithms are matched against families and named examples from the framework only:
          <ul>
            <li>Shor-Vulnerable — RSA, ECC/ECDSA/ECDH, DSA, Diffie-Hellman (§2.2, §2.3).</li>
            <li>Grover-Affected — AES (all key sizes), DES/3DES; Grover's Algorithm halves effective key strength (§2.2).</li>
            <li>Quantum-Safe (PQC) — CRYSTALS-Kyber, CRYSTALS-Dilithium, SPHINCS+, FALCON (§2.5, §4.1).</li>
            <li>Unclassified — any algorithm not named in the supplied framework. This means the source gives no basis
              to classify it, not that it is confirmed safe or unsafe. Manual review is required.</li>
          </ul>
        </dd>

        <dt>Readiness calculation (operational measure, not an official framework score)</dt>
        <dd>
          The supplied framework names four Phase 1 activities (§3.1) but defines no composite scoring formula.
          This app's "Phase 1 readiness %" is therefore explicitly labeled as an operational completion measure:
          <div className="formula-box">
            readiness% = (Σ completed activities across all systems) / (system count × 4) × 100
            <br />
            where the 4 activities are: Identification (always satisfied by inventory presence), Cryptographic
            Asset Inventory, Risk Assessment, and External Dependency Assessment.
          </div>
          "In Progress," "Not Started," and "Unknown" all count as not-yet-complete in the numerator, but remain
          individually visible in the per-component breakdowns on the Dashboard so the three states are never
          merged.
        </dd>

        <dt>Prioritization criteria</dt>
        <dd>
          Framework §3.1 and §3.4 name criticality, exposure, cryptographic findings, assessment gaps, vendor
          dependency, and compliance as factors to weigh for migration priority, but — again — define no official
          formula or weights. This app uses a documented, adjustable heuristic:
          <div className="formula-box">
            score = criticality(0–4) + exposure(0–3) + cryptoExposure(0–3) + assessmentGaps(0–3) + vendorGap(0–1) +
            complianceGap(0–2), max 16
            <br />
            tiers: Top ≥ 65% of max, High ≥ 40%, Medium ≥ 15%, else Low.
          </div>
          Systems missing criticality, exposure, or classifiable algorithm data are excluded from numeric ranking
          and listed separately as "insufficient data to prioritize," so a data gap is never mistaken for a low-risk
          finding.
        </dd>

        <dt>Assumptions</dt>
        <dd>
          Assumed a single-organization inventory (no multi-tenant separation). Assumed CSV/Excel import as the
          sole data-entry path for v1, per the agreed scope (no additional KPIs beyond the four Phase 1 activities
          and the categories derived directly from them).
        </dd>

        <dt>Known source limitation</dt>
        <dd>
          The supplied framework itself is inconsistent on one acronym: §4.1 calls it "Malaysian Cryptographic
          Validation (MyCV)," §6.2 calls it "Malaysian Cybersecurity Verification (MyCV)," and the CyberSecurity
          Malaysia cryptography site (mykripto.cybersecurity.my) names the scheme "MyCANE" (Malaysia Cryptographic
          Analysis &amp; Evaluation). This app does not resolve the discrepancy and does not reference the scheme
          name in any calculation.
        </dd>

        <dt>Quality checks</dt>
        <dd>
          Every summary table's category counts sum to the total system count and its percentages sum to 100%,
          so totals reconcile. Rejected import rows (missing systemId/systemName) are reported and excluded rather
          than partially imported.
        </dd>
      </dl>

      <p className="footer-note">
        PQCReady — Phase 1 Assess tooling only. Not an official CyberSecurity Malaysia product. All readiness and
        priority figures are operational measures derived from imported data, not official certifications of
        compliance or quantum safety.
      </p>
    </div>
  );
}
