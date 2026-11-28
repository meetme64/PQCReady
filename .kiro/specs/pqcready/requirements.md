# Requirements Document

## Feature Name

PQCReady — Phase 1 (Assess) Post-Quantum Cryptography Readiness Dashboard

## Introduction

PQCReady is a browser-based web application that helps an organization assess its **Phase 1: Preparation Phase [Assess]** readiness for migrating to post-quantum cryptography, as defined by the CyberSecurity Malaysia *Post-Quantum Cryptography Migration Framework* (CD-4-RPT-2724-PQCMigration-V1), §3.1. The user imports a critical-system and cryptographic-asset inventory (CSV/Excel); the app normalizes it, flags unknown or unrecognized values rather than guessing them, classifies cryptographic algorithms against the framework's named examples, and produces Power BI-style KPI cards, breakdown tables, a migration priority matrix, and a transparent methodology record. The app covers Phase 1 only — it does not perform algorithm selection, pilot validation, deployment, or monitoring (Phases 2-5).

## Glossary

- **System Record**: One normalized row of the inventory, representing a single critical or non-critical system.
- **Framework**: The CyberSecurity Malaysia PQC Migration Framework (CD-4-RPT-2724-PQCMigration-V1), the sole authority for Phase 1 requirements in this app.
- **Phase 1 Activity**: One of the four activities named in Framework §3.1: (1) Identification of Critical Systems, (2) Inventory of Cryptographic Assets, (3) Risk Assessment, (4) Assessment of External Dependencies.
- **Criticality**: A System Record's declared importance: Critical, High, Medium, Low, or Unknown.
- **Exposure**: A System Record's network exposure: Internet-facing, Internal, Isolated, or Unknown.
- **Completion Status**: The evidenced state of a Phase 1 Activity for a System Record: Complete, In Progress, Not Started, or Unknown.
- **Compliance Status**: A System Record's declared regulatory/standards compliance: Compliant, Non-Compliant, or Unknown.
- **Algorithm Finding**: One cryptographic algorithm recorded against a System Record, after classification.
- **Quantum Exposure**: The classification of an Algorithm Finding against Framework §2.2/§2.5/§4.1: Shor-Vulnerable, Grover-Affected, Quantum-Safe (PQC), or Unclassified.
- **Phase 1 Readiness %**: The app's operational completion measure (not an official Framework score) of how many Phase 1 Activities are evidenced "Complete" across the inventory.
- **Priority Score / Priority Tier**: The app's documented, adjustable heuristic (not an official Framework score) ranking a System Record's migration urgency: Top, High, Medium, or Low.
- **Import Report**: The record of a single import operation's row counts, rejections, and warnings.
- **Insufficient-Data System**: A System Record missing Criticality, Exposure, and/or classifiable Algorithm Finding data, and therefore excluded from numeric Priority Score ranking.
- **Sample Data**: Fictitious demonstration System Records, clearly labeled as not a real assessment.
- **Workspace Scan**: A separate, local-only tool that enumerates Git repositories inside a user-selected folder and scans each repository's own source files for cryptography-indicator text, distinct from the imported System Record inventory above.
- **Impacted Module**: One file within a scanned repository that matched one or more cryptography-indicator terms.
- **Repository Scan Entry**: The aggregated Workspace Scan result for one discovered Git repository: its name, path, files scanned, total items found, and Impacted Modules.

## Requirements

### Requirement 1: Inventory Import from CSV/Excel

**User Story:** As an assessor, I want to import my organization's critical-system inventory from a CSV or Excel file, so that I don't have to hand-enter records and can reuse existing spreadsheets.

#### Acceptance Criteria

1. THE Import Page SHALL provide a downloadable CSV template containing the canonical column headers and at least two example rows.
2. WHEN the user selects a file with extension `.csv`, `.xlsx`, or `.xls`, THE Importer SHALL parse the first sheet into header-keyed rows.
3. WHEN the user selects a file that cannot be parsed, THE Import Page SHALL display an error message and SHALL NOT modify the stored inventory.
4. THE Importer SHALL accept column headers case-insensitively and with minor spacing/naming variants defined in the header-alias table.
5. WHEN a row is missing `systemId` or `systemName`, THE Importer SHALL reject that row, SHALL record the row number and reason in the Import Report, and SHALL NOT include it in the imported System Records.
6. THE Import Page SHALL display, before committing, the total rows read, rows imported, rows rejected, and rows with warnings.
7. WHEN the user confirms the import as "Replace," THE App SHALL clear all previously stored System Records before storing the newly imported ones.
8. WHEN the user confirms the import as "Append," THE App SHALL add the newly imported System Records to the existing stored set without removing any existing record.
9. THE Import Page SHALL offer a "Load fictitious sample data" action that populates the inventory with Sample Data clearly labeled as not a real assessment, without requiring a file.
10. THE App SHALL persist imported System Records in browser-local storage so they remain available after a page reload.

### Requirement 2: Field Normalization and Validation

**User Story:** As an assessor, I want unrecognized or missing values to be flagged rather than guessed, so that gaps in my data stay visible instead of being misrepresented as assessed.

#### Acceptance Criteria

1. THE Normalizer SHALL map each raw row into the System Record fields: systemId, systemName, purpose, businessUnit, criticality, exposure, vendor, vendorExternalDependency, algorithms, cryptoInventoryStatus, riskAssessmentStatus, riskRating, vendorDependencyStatus, complianceStatus, complianceStandard, notes.
2. WHERE a cell for Criticality, Exposure, Completion Status, or Compliance Status does not match one of its defined enumeration values, THE Normalizer SHALL set the field to "Unknown" and SHALL append a warning naming the original raw value.
3. WHERE a cell for Criticality, Exposure, Completion Status, or Compliance Status is blank, THE Normalizer SHALL set the field to "Unknown" without raising a warning.
4. THE Normalizer SHALL NOT infer a Completion Status, Criticality, Exposure, or Compliance Status value from any other field.
5. THE Normalizer SHALL preserve every per-row warning on the resulting System Record so it is visible in the Import Page review step and the Inventory Page detail view.
6. THE Normalizer SHALL split a semicolon- or comma-separated `algorithms` cell into individual Algorithm Findings.

### Requirement 3: Cryptographic Algorithm Classification

**User Story:** As an assessor, I want each recorded algorithm classified against the framework's quantum-threat guidance, so that I can see which systems carry Shor-vulnerable or Grover-affected cryptography without guessing.

#### Acceptance Criteria

1. WHEN an Algorithm Finding's name matches RSA, ECC/ECDSA/ECDH, DSA, or Diffie-Hellman, THE Classifier SHALL set its Quantum Exposure to "Shor-Vulnerable" and SHALL attach the Framework §2.2/§2.3 citation.
2. WHEN an Algorithm Finding's name matches AES (any key length), DES, or 3DES, THE Classifier SHALL set its Quantum Exposure to "Grover-Affected" and SHALL attach the Framework §2.2 citation.
3. WHEN an Algorithm Finding's name matches CRYSTALS-Kyber, CRYSTALS-Dilithium, SPHINCS+, or FALCON, THE Classifier SHALL set its Quantum Exposure to "Quantum-Safe (PQC)" and SHALL attach the Framework §2.5/§4.1 citation.
4. WHEN an Algorithm Finding's name matches none of the above, THE Classifier SHALL set its Quantum Exposure to "Unclassified" and SHALL attach a citation stating the algorithm is not named in the supplied Framework and requires manual review.
5. THE App SHALL NOT present "Unclassified" as either quantum-safe or quantum-vulnerable in any KPI, summary, or label.
6. WHERE a System Record has one or more Shor-Vulnerable Algorithm Findings, THE App SHALL set that System Record's worst-case Quantum Exposure to "Shor-Vulnerable" ahead of any other classification present.
7. WHERE a System Record has no Shor-Vulnerable findings but at least one Grover-Affected finding, THE App SHALL set its worst-case Quantum Exposure to "Grover-Affected."
8. WHERE a System Record has no recorded Algorithm Findings, THE App SHALL set its worst-case Quantum Exposure to "No Data," distinct from "Unclassified" and from "Quantum-Safe (PQC)."

### Requirement 4: Inventory Browsing

**User Story:** As an assessor, I want to browse, search, and filter the imported inventory with full per-system detail, so that I can verify and drill into individual records.

#### Acceptance Criteria

1. WHEN at least one System Record is stored, THE Inventory Page SHALL display a table listing systemId, systemName, businessUnit, Criticality, Exposure, cryptoInventoryStatus, riskAssessmentStatus, vendorDependencyStatus, Compliance Status, and worst-case Quantum Exposure for every System Record.
2. WHEN no System Record is stored, THE Inventory Page SHALL display an empty-state message directing the user to the Import Page.
3. WHEN the user types in the search field, THE Inventory Page SHALL show only System Records whose systemId or systemName contains the search text, case-insensitively.
4. WHEN the user selects a Criticality filter value, THE Inventory Page SHALL show only System Records matching that Criticality (or all records when "All" is selected).
5. WHEN the user clicks a System Record's row, THE Inventory Page SHALL expand it to show purpose, vendor, vendor external dependency, compliance standard, risk rating, notes, every Algorithm Finding with its Quantum Exposure and citation, and every import warning for that record.
6. WHEN the user confirms "Clear inventory," THE App SHALL remove all stored System Records and SHALL require an explicit confirmation step before doing so.

### Requirement 5: Phase 1 Readiness Calculation

**User Story:** As a program owner, I want a transparent Phase 1 readiness percentage with its formula and denominator visible, so that I can trust the number and explain it to stakeholders without mistaking it for an official framework score.

#### Acceptance Criteria

1. THE Dashboard SHALL compute Phase 1 Readiness % as (the count of Complete Phase 1 Activities summed across all System Records) divided by (the number of System Records multiplied by 4), expressed as a percentage.
2. THE Dashboard SHALL treat Framework §3.1 Activity 1 (Identification of Critical Systems) as Complete for every stored System Record, since the record's presence in the inventory satisfies identification.
3. THE Dashboard SHALL treat "In Progress," "Not Started," and "Unknown" Completion Status values identically as not-yet-complete in the Phase 1 Readiness % numerator.
4. THE Dashboard SHALL display, for each of the four Phase 1 Activities, a separate breakdown showing the count of Complete, In Progress, Not Started, and Unknown System Records, where the four counts sum to the total System Record count.
5. THE App SHALL label the Phase 1 Readiness % and every related breakdown as an operational completion measure, and SHALL state that the supplied Framework defines no official composite scoring method.

### Requirement 6: Cryptographic Exposure, Criticality, and Compliance Summaries

**User Story:** As an executive, I want KPI cards and summary tables for criticality mix, cryptographic exposure, and compliance status, so that I can see the portfolio's risk posture at a glance.

#### Acceptance Criteria

1. THE Dashboard SHALL display a Criticality summary table whose category counts sum to the total System Record count and whose percentages sum to 100%.
2. THE Dashboard SHALL display a Quantum Exposure summary table covering Shor-Vulnerable, Grover-Affected, Unclassified, Quantum-Safe (PQC), and No Data categories, whose counts sum to the total System Record count.
3. THE Dashboard SHALL display a Compliance Status summary table covering Compliant, Non-Compliant, and Unknown categories, whose counts sum to the total System Record count.
4. THE Dashboard SHALL display the count and percentage of System Records with a recorded vendor external dependency whose vendorDependencyStatus is not Complete.
5. THE Dashboard SHALL visually distinguish Unknown/No Data categories from Complete/Compliant/Quantum-Safe categories in every KPI card and summary table.
6. WHEN no System Record is stored, THE Dashboard SHALL display an empty-state message directing the user to the Import Page instead of showing zero-filled KPI cards.

### Requirement 7: Migration Priority Matrix and Ranking

**User Story:** As a program owner, I want systems ranked by migration priority using documented criticality, exposure, cryptographic, assessment-gap, vendor, and compliance factors, so that I can decide what to migrate first without the ranking logic being a black box.

#### Acceptance Criteria

1. THE Priority Page SHALL display a matrix of System Record counts cross-tabulated by Criticality (rows) and worst-case Quantum Exposure (columns).
2. FOR EACH System Record whose Criticality, Exposure, and worst-case Quantum Exposure are all known/classified, THE Priority Engine SHALL compute a Priority Score as the sum of: a criticality weight (0-4), an exposure weight (0-3), a cryptographic-exposure weight (0-3), an assessment-gap count (0-3, one point per Phase 1 Activity 2-4 not Complete), a vendor-gap flag (0-1, set when a vendor dependency exists and is not fully assessed), and a compliance-gap weight (0-2, 2 for Non-Compliant, 1 for Unknown, 0 for Compliant).
3. THE Priority Engine SHALL assign each scored System Record a Priority Tier of Top, High, Medium, or Low based on its score as a fraction of the maximum possible score (16), with documented thresholds.
4. THE Priority Page SHALL list scored System Records ordered by descending Priority Score, showing the score, tier, and each weight component.
5. FOR EACH System Record missing Criticality, Exposure, or classifiable Quantum Exposure data, THE Priority Engine SHALL exclude it from the scored/ranked list and SHALL instead list it under "Insufficient data to prioritize" naming which fields are missing.
6. THE App SHALL NOT assign a Priority Score or Tier to any Insufficient-Data System.

### Requirement 8: Methodology Transparency

**User Story:** As an auditor, I want a single page documenting every formula, denominator, classification rule, assumption, and known source limitation, so that the app's outputs can be reviewed and reproduced.

#### Acceptance Criteria

1. THE Methodology Page SHALL state the Framework document identifier and the Phase 1 scope boundary (Phases 2-5 are out of scope).
2. THE Methodology Page SHALL state the Phase 1 Readiness % formula and its numerator/denominator definitions verbatim as implemented.
3. THE Methodology Page SHALL state the Priority Score formula, each weight's range, and the Priority Tier thresholds verbatim as implemented.
4. THE Methodology Page SHALL list the algorithm-to-Quantum-Exposure classification rules with their Framework section citations.
5. THE Methodology Page SHALL disclose the known Framework inconsistency in naming the MyCV/MyCANE certification scheme (Framework §4.1 vs. §6.2 vs. the CyberSecurity Malaysia cryptography website) without resolving it by guessing.
6. THE Methodology Page SHALL state that Phase 1 Readiness % and Priority Score are operational measures defined by this app, not official scores defined by the Framework.

### Requirement 9: Navigation and Application Shell

**User Story:** As a user, I want consistent navigation and a visible record count, so that I always know which view I'm in and how much data is loaded.

#### Acceptance Criteria

1. THE App SHALL provide navigation links to Import, Inventory, Dashboard, Priority Matrix, and Methodology, with the current page visually indicated as active.
2. THE App SHALL display the current count of stored System Records in the header at all times, updating immediately when records are imported, appended, or cleared.
3. WHEN the user loads the app at its root URL, THE App SHALL redirect to the Import Page.
4. WHEN the user navigates to an unrecognized URL, THE App SHALL redirect to the Import Page.

### Requirement 10: Workspace Git Repository Cryptography Scan

**User Story:** As an assessor, I want to scan my local workspace for Git repositories and audit each one for cryptography usage, in addition to importing a spreadsheet inventory, so that I can discover what's actually in my own source code without manually grepping every repository myself.

#### Acceptance Criteria

1. THE Import Page SHALL present the Workspace Scan as an additional tool alongside, not a replacement for, the CSV/XLSX upload flow (Requirement 1).
2. WHEN the browser does not implement the File System Access API, THE Workspace Scan Panel SHALL display a notice that the tool requires a Chromium-based browser (Chrome, Edge, Opera) and SHALL NOT present a scan trigger.
3. WHEN the user selects "Select a folder to scan" in a supporting browser, THE App SHALL invoke the browser's native directory picker and SHALL NOT scan anything until the user grants access to a folder.
4. WHEN the user cancels the directory picker, THE App SHALL return to its prior idle state without displaying an error.
5. THE Workspace Scanner SHALL identify a folder as a Git repository if and only if it directly contains a `.git` entry, and SHALL NOT descend into a `.git` entry's own contents.
6. THE Workspace Scanner SHALL NOT descend into `node_modules`, `dist`, `build`, or other common dependency/output directories when discovering repositories or auditing their files.
7. FOR EACH discovered repository, THE Workspace Scanner SHALL read each non-excluded, non-binary file under a configured size limit and SHALL scan its text for cryptography-indicator terms (classical asymmetric algorithms, symmetric/hash algorithms, cryptographic libraries/protocols, and post-quantum terms).
8. THE Workspace Scanner SHALL enforce a maximum file-size, total-file-count, and directory-depth limit, and SHALL surface a `limitsHit` flag to the user when any limit is reached rather than silently truncating results without notice.
9. THE Workspace Scan Results SHALL display, at minimum: the total number of repositories found, the number of repositories with at least one cryptography-indicator item found, and the number with none found.
10. WHEN zero cryptography-indicator items are found across every scanned repository, THE Workspace Scan Results SHALL display the literal text "No cryptography modules found."
11. FOR EACH repository with zero items found, THE Workspace Scan Results SHALL display "No cryptography modules found" for that repository rather than an empty list.
12. THE Workspace Scan Results SHALL render each repository's name as a clickable control that expands to show its Impacted Modules (file path and matched terms) and collapses on a second click.
13. THE Workspace Scan Results SHALL provide a "Download CSV" action that exports one row per repository/Impacted Module/matched-term combination, with repositories that have zero Impacted Modules represented by exactly one row rather than omitted.
14. THE App SHALL NOT persist Workspace Scan results to IndexedDB or any other storage; results SHALL exist only in the current page's memory and SHALL be lost on navigation away or reload.
15. THE Workspace Scanner SHALL NOT transmit any scanned file content or path off the user's device; scanning SHALL occur entirely within the browser.

## Out of Scope

- Algorithm Selection and Standardisation (Phase 2), Validation and Pilot (Phase 3), Implementation (Phase 4), and Monitoring and Resilience (Phase 5) activities defined elsewhere in the Framework.
- Multi-user accounts, authentication, or role-based access control.
- Server-side or cloud data storage; v1 persists data in the browser only.
- Generation of downloadable workbook/PDF artifact packs (executive brief, vendor questionnaires, risk register) beyond the in-app Dashboard, Priority Matrix, and Methodology views.
- Any KPI, score, or compliance determination not traceable to the supplied Framework or to data present in the imported inventory.
- Workspace Scan support in non-Chromium browsers (Firefox, Safari): the File System Access API is not implemented there, and no fallback (e.g. `<input webkitdirectory>`) is in scope for v1.
- Detection of Git repositories via worktrees, submodule `.git` files (as opposed to `.git` directories), or any parsing of actual Git history/objects — the scan only detects a `.git` directory's presence and reads the repository's current working-tree files.
- Static analysis of scanned source code; the Workspace Scan is a keyword/text-pattern scan only and does not determine whether a matched term is reachable, executed, or security-relevant in context.
