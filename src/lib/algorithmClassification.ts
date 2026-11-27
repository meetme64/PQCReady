import type { AlgorithmFinding, QuantumExposure } from '../types';

/**
 * Algorithm classification grounded strictly in the supplied framework
 * (CD-4-RPT-2724-PQCMigration-V1):
 *  - Shor-Vulnerable: asymmetric algorithms built on integer factoring or
 *    discrete logarithms, named in §2.2/§2.3 as broken by Shor's Algorithm
 *    (RSA, ECC and its variants, DSA/DH family).
 *  - Grover-Affected: symmetric algorithms named in §2.2, whose effective
 *    security is halved by Grover's Algorithm (e.g. AES-256 -> AES-128
 *    equivalent). Not broken, but flagged per the framework's own example.
 *  - Quantum-Safe (PQC): the four NIST-standardised / draft algorithms named
 *    in §2.5 and §4.1 (CRYSTALS-Kyber, CRYSTALS-Dilithium, SPHINCS+, FALCON).
 *  - Unclassified: anything not named in the supplied source. This is NOT a
 *    guess of safety or vulnerability — it means the framework gives no
 *    basis to classify it, and manual review is required.
 */
interface ClassificationEntry {
  match: RegExp;
  normalizedName: string;
  exposure: QuantumExposure;
  citation: string;
}

const CLASSIFICATION_TABLE: ClassificationEntry[] = [
  // Shor-vulnerable asymmetric algorithms (§2.2, §2.3, §2.5)
  { match: /^rsa/i, normalizedName: 'RSA', exposure: 'Shor-Vulnerable', citation: '§2.2/§2.3 — broken by Shor\'s Algorithm' },
  { match: /^ecc$|eccdh|ecdh|ecdsa|elliptic/i, normalizedName: 'ECC', exposure: 'Shor-Vulnerable', citation: '§2.2/§2.3 — broken by Shor\'s Algorithm' },
  { match: /^dsa$/i, normalizedName: 'DSA', exposure: 'Shor-Vulnerable', citation: '§2.2 — discrete-logarithm based, broken by Shor\'s Algorithm' },
  { match: /^dh$|diffie/i, normalizedName: 'Diffie-Hellman', exposure: 'Shor-Vulnerable', citation: '§2.2 — discrete-logarithm based, broken by Shor\'s Algorithm' },

  // Grover-affected symmetric algorithms (§2.2 example: AES-256 -> AES-128 equivalent)
  { match: /^aes-?256/i, normalizedName: 'AES-256', exposure: 'Grover-Affected', citation: '§2.2 — Grover\'s Algorithm halves effective key strength (reduced to AES-128-equivalent)' },
  { match: /^aes-?192/i, normalizedName: 'AES-192', exposure: 'Grover-Affected', citation: '§2.2 — Grover\'s Algorithm halves effective key strength' },
  { match: /^aes-?128/i, normalizedName: 'AES-128', exposure: 'Grover-Affected', citation: '§2.2 — Grover\'s Algorithm halves effective key strength (reduced below currently accepted margins)' },
  { match: /^des$|^3des$|triple.?des/i, normalizedName: 'DES/3DES', exposure: 'Grover-Affected', citation: '§2.1/§2.2 — symmetric cipher; Grover\'s Algorithm reduces effective key strength' },

  // Quantum-safe PQC algorithms (§2.5, §4.1)
  { match: /kyber/i, normalizedName: 'CRYSTALS-Kyber', exposure: 'Quantum-Safe (PQC)', citation: '§2.5/§4.1 — NIST FIPS 203, lattice-based KEM' },
  { match: /dilithium/i, normalizedName: 'CRYSTALS-Dilithium', exposure: 'Quantum-Safe (PQC)', citation: '§2.5/§4.1 — NIST FIPS 204, lattice-based signature scheme' },
  { match: /sphincs/i, normalizedName: 'SPHINCS+', exposure: 'Quantum-Safe (PQC)', citation: '§2.5/§4.1 — NIST FIPS 205, stateless hash-based signature scheme' },
  { match: /falcon/i, normalizedName: 'FALCON', exposure: 'Quantum-Safe (PQC)', citation: '§2.5/§4.1 — NIST FIPS draft, lattice-based signature scheme' }
];

export function classifyAlgorithm(rawName: string): AlgorithmFinding {
  const trimmed = rawName.trim();
  const entry = CLASSIFICATION_TABLE.find((candidate) => candidate.match.test(trimmed));

  if (entry) {
    return {
      rawName: trimmed,
      normalizedName: entry.normalizedName,
      exposure: entry.exposure,
      citation: entry.citation
    };
  }

  return {
    rawName: trimmed,
    normalizedName: trimmed,
    exposure: 'Unclassified',
    citation: 'Not named in the supplied framework — classification cannot be determined from source. Manual review required.'
  };
}

/** Parses a semicolon/comma-separated algorithm list cell into findings. */
export function parseAlgorithmsCell(cellValue: string | null | undefined): AlgorithmFinding[] {
  if (!cellValue) return [];
  return cellValue
    .split(/[;,]/)
    .map((piece) => piece.trim())
    .filter((piece) => piece.length > 0)
    .map(classifyAlgorithm);
}

/** Worst-case exposure across a system's algorithm findings, for summary rollups. */
export function worstExposure(findings: AlgorithmFinding[]): QuantumExposure | 'No Data' {
  if (findings.length === 0) return 'No Data';
  if (findings.some((f) => f.exposure === 'Shor-Vulnerable')) return 'Shor-Vulnerable';
  if (findings.some((f) => f.exposure === 'Grover-Affected')) return 'Grover-Affected';
  if (findings.some((f) => f.exposure === 'Unclassified')) return 'Unclassified';
  return 'Quantum-Safe (PQC)';
}
