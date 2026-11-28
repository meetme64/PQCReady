import type { CryptoTermCategory, CryptoTermMatch } from '../types';

/**
 * Keyword patterns used to scan arbitrary source-file text for cryptography
 * usage, for the workspace Git-repository scan (distinct from
 * algorithmClassification.ts, which classifies short algorithm-name cells
 * from an imported inventory, not free-form source text).
 *
 * Every pattern is word-boundary-anchored where the term is short enough to
 * otherwise collide with ordinary English words (e.g. "rsa" inside
 * "universal", "aes" inside "aesthetic" — both observed as false positives
 * during manual auditing before this scanner existed). Longer, lower-collision
 * terms (crypto, cipher, kyber, dilithium, ...) are left as substrings.
 *
 * This is a heuristic text scan, not static analysis: it reports where a
 * term appears in source text, not whether the surrounding code actually
 * executes a cryptographic operation. Results should be reviewed, not
 * treated as a certified finding.
 */
interface CryptoTermPattern {
  label: string;
  category: CryptoTermCategory;
  regex: RegExp;
}

const PATTERNS: CryptoTermPattern[] = [
  // Classical asymmetric algorithms vulnerable to Shor's Algorithm (framework §2.2/§2.3)
  { label: 'RSA', category: 'Classical Asymmetric Algorithm', regex: /\bRSA\b/i },
  { label: 'ECC/ECDSA/ECDH', category: 'Classical Asymmetric Algorithm', regex: /\bEC(C|DSA|DH)\b/i },
  { label: 'DSA', category: 'Classical Asymmetric Algorithm', regex: /\bDSA\b/i },
  { label: 'Diffie-Hellman', category: 'Classical Asymmetric Algorithm', regex: /\bdiffie-?hellman\b|\bDH\b/i },

  // Symmetric and hash algorithms (framework §2.1/§2.2)
  { label: 'AES', category: 'Symmetric / Hash Algorithm', regex: /\bAES-?(128|192|256)?\b/i },
  { label: 'DES/3DES', category: 'Symmetric / Hash Algorithm', regex: /\b3?DES\b/i },
  { label: 'SHA-1/256/384/512', category: 'Symmetric / Hash Algorithm', regex: /\bSHA-?(1|256|384|512)\b/i },
  { label: 'MD5', category: 'Symmetric / Hash Algorithm', regex: /\bMD5\b/i },
  { label: 'HMAC', category: 'Symmetric / Hash Algorithm', regex: /\bHMAC\b/i },

  // Cryptographic libraries, protocols, and generic crypto API usage
  { label: 'TLS/SSL', category: 'Cryptographic Library or Protocol', regex: /\bTLS\b|\bSSL\b/i },
  { label: 'JWT', category: 'Cryptographic Library or Protocol', regex: /\bJWT\b|jsonwebtoken/i },
  { label: 'bcrypt', category: 'Cryptographic Library or Protocol', regex: /bcrypt/i },
  { label: 'OpenSSL', category: 'Cryptographic Library or Protocol', regex: /openssl/i },
  { label: 'crypto API/library', category: 'Cryptographic Library or Protocol', regex: /\bcrypto\b/i },
  { label: 'cipher', category: 'Cryptographic Library or Protocol', regex: /\bcipher\b/i },
  { label: 'encrypt/decrypt', category: 'Cryptographic Library or Protocol', regex: /\b(encrypt|decrypt)\w*\b/i },

  // Post-quantum / quantum-safe terms (framework §2.5, §4.1)
  { label: 'CRYSTALS-Kyber', category: 'Post-Quantum / Quantum-Safe Term', regex: /kyber/i },
  { label: 'CRYSTALS-Dilithium', category: 'Post-Quantum / Quantum-Safe Term', regex: /dilithium/i },
  { label: 'SPHINCS+', category: 'Post-Quantum / Quantum-Safe Term', regex: /sphincs/i },
  { label: 'FALCON', category: 'Post-Quantum / Quantum-Safe Term', regex: /\bfalcon\b/i },
  { label: 'post-quantum / PQC', category: 'Post-Quantum / Quantum-Safe Term', regex: /post-?quantum|\bPQC\b/i }
];

/** Scans one file's text and returns every distinct term pattern it matched. */
export function scanTextForCryptoTerms(text: string): CryptoTermMatch[] {
  const matches: CryptoTermMatch[] = [];
  for (const pattern of PATTERNS) {
    if (pattern.regex.test(text)) {
      matches.push({ term: pattern.label, category: pattern.category });
    }
  }
  return matches;
}
