import { describe, expect, it } from 'vitest';
import { scanTextForCryptoTerms } from './cryptoScanPatterns';

function labels(text: string): string[] {
  return scanTextForCryptoTerms(text).map((m) => m.term);
}

describe('scanTextForCryptoTerms — classical asymmetric algorithms', () => {
  it.each([
    ['const key = new RSA();', 'RSA'],
    ['import { ECDSA } from "lib";', 'ECC/ECDSA/ECDH'],
    ['use ecdh for key exchange', 'ECC/ECDSA/ECDH'],
    ['DSA signature verification', 'DSA'],
    ['Diffie-Hellman key exchange', 'Diffie-Hellman']
  ])('detects %s as %s', (snippet, expectedLabel) => {
    expect(labels(snippet)).toContain(expectedLabel);
  });
});

describe('scanTextForCryptoTerms — symmetric and hash algorithms', () => {
  it.each([
    ['encrypted with AES-256-GCM', 'AES'],
    ['legacy 3DES cipher suite', 'DES/3DES'],
    ['hash = SHA-256(data)', 'SHA-1/256/384/512'],
    ['deprecated MD5 checksum', 'MD5'],
    ['verify HMAC signature', 'HMAC']
  ])('detects %s', (snippet) => {
    expect(labels(snippet).length).toBeGreaterThan(0);
  });
});

describe('scanTextForCryptoTerms — libraries and protocols', () => {
  it.each([
    ['requires TLS 1.3', 'TLS/SSL'],
    ['connect over SSL', 'TLS/SSL'],
    ['decode the JWT token', 'JWT'],
    ["require('jsonwebtoken')", 'JWT'],
    ['hash password with bcrypt', 'bcrypt'],
    ['openssl genrsa -out key.pem', 'OpenSSL'],
    ["const crypto = require('crypto')", 'crypto API/library'],
    ['new Cipher(algorithm)', 'cipher'],
    ['function encryptData(input) {}', 'encrypt/decrypt']
  ])('detects %s as %s', (snippet, expectedLabel) => {
    expect(labels(snippet)).toContain(expectedLabel);
  });
});

describe('scanTextForCryptoTerms — post-quantum terms', () => {
  it.each([
    ['migrate to CRYSTALS-Kyber', 'CRYSTALS-Kyber'],
    ['sign with CRYSTALS-Dilithium', 'CRYSTALS-Dilithium'],
    ['SPHINCS+ signature scheme', 'SPHINCS+'],
    ['FALCON digital signature', 'FALCON'],
    ['post-quantum readiness', 'post-quantum / PQC'],
    ['PQC migration plan', 'post-quantum / PQC']
  ])('detects %s', (snippet) => {
    expect(labels(snippet).length).toBeGreaterThan(0);
  });
});

describe('scanTextForCryptoTerms — false-positive avoidance', () => {
  it.each([
    'This is a universal design pattern.',
    'The aesthetic of the retro game is charming.',
    'Designing a desk layout for the office.',
    'A kyle function with a falconry reference.'
  ])('finds nothing in ordinary English text: "%s"', (text) => {
    // "universal" contains "rsa", "aesthetic"/"design"/"desk" contain "aes"/"des",
    // and "falconry" contains "falcon" as a substring — none of these should match
    // once word boundaries are applied.
    expect(labels(text)).toEqual([]);
  });

  it('returns an empty array for text with no cryptography indicators at all', () => {
    expect(scanTextForCryptoTerms('export function add(a: number, b: number) { return a + b; }')).toEqual([]);
  });
});

describe('scanTextForCryptoTerms — multiple distinct matches in one file', () => {
  it('returns every distinct pattern that matches, not just the first', () => {
    const text = 'const cipher = crypto.createCipheriv("aes-256-gcm", key, iv); // uses AES and RSA for key wrap, RSA too';
    const found = labels(text);
    expect(found).toContain('AES');
    expect(found).toContain('RSA');
    expect(found).toContain('crypto API/library');
    expect(found).toContain('cipher');
    // RSA appears twice in the text but should only be reported once.
    expect(found.filter((l) => l === 'RSA')).toHaveLength(1);
  });
});
