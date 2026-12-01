---
inclusion: always
---

# Product: PQCReady

PQCReady is a browser-only web app that assesses an organization's **Phase 1: Preparation Phase [Assess]** readiness for migrating to post-quantum cryptography, per the CyberSecurity Malaysia *Post-Quantum Cryptography Migration Framework* (CD-4-RPT-2724-PQCMigration-V1), §3.1.

The Framework document is the **sole authority** for Phase 1 requirements. Every KPI, classification rule, and score the app produces must trace back to either that Framework or to data present in the imported inventory — never to a guess.

## What it does

1. **Import** a critical-system / cryptographic-asset inventory from CSV or Excel.
2. **Normalize** every field against explicit enumerations, flagging unknown or unrecognized values as `"Unknown"` rather than guessing a passing value.
3. **Classify** each recorded algorithm against the Framework's named quantum-threat guidance (Shor-Vulnerable, Grover-Affected, Quantum-Safe (PQC), or Unclassified).
4. **Render** Power BI-style KPI cards, breakdown tables, a migration priority matrix, and a transparent methodology record.
5. **Scan** the user's local workspace (a separate, local-only tool) for Git repositories and audit each one's source files for cryptography-indicator terms — independent of the imported inventory.

## Phase 1 activities (Framework §3.1)

1. Identification of Critical Systems
2. Inventory of Cryptographic Assets
3. Risk Assessment
4. Assessment of External Dependencies

## Scope boundary — read this before adding anything

- **In scope:** Phase 1 (Assess) only.
- **Out of scope:** Phases 2-5 (Algorithm Selection, Validation/Pilot, Implementation, Monitoring), multi-user accounts/auth/RBAC, server-side or cloud storage, downloadable workbook/PDF artifact packs beyond the in-app views, any KPI/score not traceable to the Framework or imported data, Workspace Scan support in non-Chromium browsers, Git-history/submodule parsing, and static analysis of scanned source (it is a keyword/text-pattern scan only).
- If a request would add a feature from this out-of-scope list, flag the conflict and confirm with the user before building it.

## Non-negotiable product invariants

These come directly from the requirements/design documents (`.kiro/specs/pqcready/`) and must hold for any change:

- **Unknown is never silently promoted to a passing state.** A value that doesn't match its enum, or a field with insufficient data, becomes `"Unknown"` / `"No Data"` / `"Unclassified"` — never a value that reads as complete, compliant, or quantum-safe by default.
- **Required-field rejection is total.** A row missing `systemId` or `systemName` is excluded entirely, with its row number and reason recorded in the `ImportReport` — no partial record.
- **Algorithm classification is citation-complete.** Every `AlgorithmFinding.exposure` ships with a non-empty `citation`. Unmatched algorithm names are `"Unclassified"`, never defaulted to `"Quantum-Safe (PQC)"` or `"Grover-Affected"`.
- **"Unclassified" is never presented as safe or vulnerable** in any KPI, summary, or label.
- **Phase 1 Readiness % and Priority Score/Tier are this app's operational heuristics, not official Framework scores.** Every place they're displayed must say so (see `MethodologyPage.tsx`).
- **Priority scoring excludes rather than guesses.** A `SystemRecord` missing Criticality, Exposure, or classifiable Quantum Exposure is never assigned a numeric score — it goes into the "Insufficient data to prioritize" list naming the missing fields.
- **Category summaries must reconcile.** Counts across a breakdown sum to the total; percentages sum to 100 (within one decimal place of rounding).
- **The Workspace Scan is fully local.** No scanned file content or path is transmitted off the device, and results are never persisted to IndexedDB — they live only in page memory and are lost on navigation/reload.
- **Destructive actions require explicit confirmation.** "Clear inventory" and "Replace" import must confirm with the user before executing.

## Known, intentionally undisclosed source ambiguity

The Framework names the MyCV/MyCANE certification scheme inconsistently across §4.1, §6.2, and the CyberSecurity Malaysia cryptography website. The Methodology page discloses this inconsistency rather than resolving it by guessing — do not "fix" this by picking one name.

## Full requirements and design

See `.kiro/specs/pqcready/requirements.md` and `.kiro/specs/pqcready/design.md` for the complete acceptance criteria, data models, and correctness properties. Treat changes that would violate a stated correctness property there as requiring explicit user sign-off, not a unilateral judgment call.
