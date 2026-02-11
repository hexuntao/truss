/**
 * @truss/core Test: Internal HMAC Guard
 */

import { beforeEach, describe, expect, it } from 'vitest';
import {
  computeBodyHash,
  computeSignature,
  createInternalValidator,
  createNonceCache,
  generateSignatureHeaders,
  globalNonceCache,
  verifySignature,
} from '../src/security/hmacInternal';

// ============================================================================
// Constants
// ============================================================================

const SECRET = 'test-secret-key';
const METHOD = 'POST';
const PATH = '/admin/users';
const BODY = '{"name":"test"}';

// ============================================================================
// computeBodyHash
// ============================================================================

describe('computeBodyHash', () => {
  it('should compute hash for empty body', () => {
    const hash = computeBodyHash(undefined);
    expect(hash).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  });

  it('should compute hash for null body', () => {
    const hash = computeBodyHash(null as any);
    expect(hash).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  });

  it('should compute hash for string body', () => {
    const hash = computeBodyHash('{"test":"value"}');
    expect(hash).toBeTruthy();
    expect(hash.length).toBe(64); // SHA256 hex length
  });

  it('should compute consistent hash for same content', () => {
    const hash1 = computeBodyHash('test content');
    const hash2 = computeBodyHash('test content');
    expect(hash1).toBe(hash2);
  });

  it('should compute different hash for different content', () => {
    const hash1 = computeBodyHash('content A');
    const hash2 = computeBodyHash('content B');
    expect(hash1).not.toBe(hash2);
  });
});

// ============================================================================
// computeSignature
// ============================================================================

describe('computeSignature', () => {
  it('should compute consistent signature', () => {
    const sig1 = computeSignature(SECRET, {
      method: METHOD,
      path: PATH,
      timestamp: 1234567890,
      nonce: 'test-nonce',
      bodyHash: computeBodyHash(BODY),
    });

    const sig2 = computeSignature(SECRET, {
      method: METHOD,
      path: PATH,
      timestamp: 1234567890,
      nonce: 'test-nonce',
      bodyHash: computeBodyHash(BODY),
    });

    expect(sig1).toBe(sig2);
  });

  it('should produce different signatures for different inputs', () => {
    const sig1 = computeSignature(SECRET, {
      method: METHOD,
      path: PATH,
      timestamp: 1234567890,
      nonce: 'nonce-1',
      bodyHash: computeBodyHash(BODY),
    });

    const sig2 = computeSignature(SECRET, {
      method: METHOD,
      path: PATH,
      timestamp: 1234567890,
      nonce: 'nonce-2',
      bodyHash: computeBodyHash(BODY),
    });

    expect(sig1).not.toBe(sig2);
  });

  it('should produce different signatures for different secrets', () => {
    const sig1 = computeSignature('secret-1', {
      method: METHOD,
      path: PATH,
      timestamp: 1234567890,
      nonce: 'nonce',
      bodyHash: computeBodyHash(BODY),
    });

    const sig2 = computeSignature('secret-2', {
      method: METHOD,
      path: PATH,
      timestamp: 1234567890,
      nonce: 'nonce',
      bodyHash: computeBodyHash(BODY),
    });

    expect(sig1).not.toBe(sig2);
  });
});

// ============================================================================
// verifySignature
// ============================================================================

describe('verifySignature', () => {
  it('should verify valid signature', () => {
    const bodyHash = computeBodyHash(BODY);
    const timestamp = 1234567890;
    const nonce = 'test-nonce';

    const signature = computeSignature(SECRET, {
      method: METHOD,
      path: PATH,
      timestamp,
      nonce,
      bodyHash,
    });

    const result = verifySignature(
      SECRET,
      {
        method: METHOD,
        path: PATH,
        timestamp,
        nonce,
        bodyHash,
      },
      signature
    );

    expect(result.valid).toBe(true);
  });

  it('should reject invalid signature', () => {
    // 使用正确长度但错误的签名
    const invalidSignature = 'a'.repeat(64);
    const result = verifySignature(
      SECRET,
      {
        method: METHOD,
        path: PATH,
        timestamp: 1234567890,
        nonce: 'test-nonce',
        bodyHash: computeBodyHash(BODY),
      },
      invalidSignature
    );

    expect(result.valid).toBe(false);
    expect(result.error).toBe('Signature mismatch');
  });

  it('should reject tampered body hash', () => {
    const signature = computeSignature(SECRET, {
      method: METHOD,
      path: PATH,
      timestamp: 1234567890,
      nonce: 'test-nonce',
      bodyHash: computeBodyHash(BODY),
    });

    const result = verifySignature(
      SECRET,
      {
        method: METHOD,
        path: PATH,
        timestamp: 1234567890,
        nonce: 'test-nonce',
        bodyHash: 'tampered-hash',
      },
      signature
    );

    expect(result.valid).toBe(false);
  });

  it('should reject tampered path', () => {
    const signature = computeSignature(SECRET, {
      method: METHOD,
      path: PATH,
      timestamp: 1234567890,
      nonce: 'test-nonce',
      bodyHash: computeBodyHash(BODY),
    });

    const result = verifySignature(
      SECRET,
      {
        method: METHOD,
        path: '/tampered/path',
        timestamp: 1234567890,
        nonce: 'test-nonce',
        bodyHash: computeBodyHash(BODY),
      },
      signature
    );

    expect(result.valid).toBe(false);
  });

  it('should reject tampered method', () => {
    const signature = computeSignature(SECRET, {
      method: METHOD,
      path: PATH,
      timestamp: 1234567890,
      nonce: 'test-nonce',
      bodyHash: computeBodyHash(BODY),
    });

    const result = verifySignature(
      SECRET,
      {
        method: 'GET', // Tampered
        path: PATH,
        timestamp: 1234567890,
        nonce: 'test-nonce',
        bodyHash: computeBodyHash(BODY),
      },
      signature
    );

    expect(result.valid).toBe(false);
  });
});

// ============================================================================
// Nonce Cache
// ============================================================================

describe('NonceCache', () => {
  let cache: ReturnType<typeof createNonceCache>;

  beforeEach(() => {
    cache = createNonceCache(100, 5 * 60 * 1000); // 100 entries, 5 minutes TTL
  });

  it('should accept new nonce', () => {
    expect(cache.checkAndAdd('nonce-1')).toBe(true);
  });

  it('should reject duplicate nonce (replay attack)', () => {
    expect(cache.checkAndAdd('nonce-1')).toBe(true);
    expect(cache.checkAndAdd('nonce-1')).toBe(false);
  });

  it('should accept different nonces', () => {
    expect(cache.checkAndAdd('nonce-1')).toBe(true);
    expect(cache.checkAndAdd('nonce-2')).toBe(true);
    expect(cache.checkAndAdd('nonce-3')).toBe(true);
  });

  it('should report existing nonce as invalid', () => {
    cache.checkAndAdd('nonce-1');
    expect(cache.has('nonce-1')).toBe(true);
    expect(cache.has('nonce-2')).toBe(false);
  });

  it('should clear cache', () => {
    cache.checkAndAdd('nonce-1');
    cache.checkAndAdd('nonce-2');
    expect(cache.size()).toBe(2);

    cache.clear();
    expect(cache.size()).toBe(0);
  });

  it('should handle expiration', async () => {
    // Create cache with 100ms TTL
    const shortTtlCache = createNonceCache(100, 100);

    shortTtlCache.checkAndAdd('nonce');
    expect(shortTtlCache.has('nonce')).toBe(true);

    // Wait for expiration
    await new Promise(resolve => setTimeout(resolve, 150));

    expect(shortTtlCache.has('nonce')).toBe(false);
  });
});

// ============================================================================
// Signature Generation
// ============================================================================

describe('generateSignatureHeaders', () => {
  it('should generate valid headers', () => {
    const headers = generateSignatureHeaders(SECRET, METHOD, PATH, BODY);

    expect(headers.ts).toBeTruthy();
    expect(headers.nonce).toBeTruthy();
    expect(headers.sig).toBeTruthy();
    expect(headers.sig.length).toBe(64); // SHA256 hex length
  });

  it('should generate verifiable headers', () => {
    const headers = generateSignatureHeaders(SECRET, METHOD, PATH, BODY);

    const result = verifySignature(
      SECRET,
      {
        method: METHOD,
        path: PATH,
        timestamp: parseInt(headers.ts, 10),
        nonce: headers.nonce,
        bodyHash: computeBodyHash(BODY),
      },
      headers.sig
    );

    expect(result.valid).toBe(true);
  });
});

// ============================================================================
// InternalValidator
// ============================================================================

describe('InternalValidator', () => {
  let validator: ReturnType<typeof createInternalValidator>;

  beforeEach(() => {
    validator = createInternalValidator(SECRET);
    globalNonceCache.clear();
  });

  it('should validate valid request', () => {
    const headers = generateSignatureHeaders(SECRET, METHOD, PATH, BODY);

    const result = validator.validate(
      METHOD,
      PATH,
      {
        'x-internal-ts': headers.ts,
        'x-internal-nonce': headers.nonce,
        'x-internal-sig': headers.sig,
      },
      BODY
    );

    expect(result.valid).toBe(true);
  });

  it('should reject missing headers', () => {
    const result = validator.validate(METHOD, PATH, {});

    expect(result.valid).toBe(false);
    expect(result.error).toBe('Missing required headers');
  });

  it('should reject expired timestamp', () => {
    const pastTimestamp = String(Math.floor(Date.now() / 1000) - 120); // 2 minutes ago

    // Generate signature with valid nonce but expired timestamp
    const nonce = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const bodyHash = computeBodyHash(BODY);
    const signature = computeSignature(SECRET, {
      method: METHOD,
      path: PATH,
      timestamp: parseInt(pastTimestamp, 10),
      nonce,
      bodyHash,
    });

    const result = validator.validate(
      METHOD,
      PATH,
      {
        'x-internal-ts': pastTimestamp,
        'x-internal-nonce': nonce,
        'x-internal-sig': signature,
      },
      BODY
    );

    expect(result.valid).toBe(false);
    expect(result.error).toContain('expired');
  });

  it('should reject replay attack (duplicate nonce)', () => {
    const headers1 = generateSignatureHeaders(SECRET, METHOD, PATH, BODY);

    // First request should succeed
    const result1 = validator.validate(
      METHOD,
      PATH,
      {
        'x-internal-ts': headers1.ts,
        'x-internal-nonce': headers1.nonce,
        'x-internal-sig': headers1.sig,
      },
      BODY
    );

    expect(result1.valid).toBe(true);

    // Same nonce should fail
    const result2 = validator.validate(
      METHOD,
      PATH,
      {
        'x-internal-ts': headers1.ts,
        'x-internal-nonce': headers1.nonce,
        'x-internal-sig': headers1.sig,
      },
      BODY
    );

    expect(result2.valid).toBe(false);
    expect(result2.error).toBe('Duplicate nonce detected');
  });

  it('should reject tampered body', () => {
    const headers = generateSignatureHeaders(SECRET, METHOD, PATH, BODY);

    const result = validator.validate(
      METHOD,
      PATH,
      {
        'x-internal-ts': headers.ts,
        'x-internal-nonce': headers.nonce,
        'x-internal-sig': headers.sig,
      },
      '{"tampered":"body"}'
    ); // Different body

    expect(result.valid).toBe(false);
  });

  it('should reject invalid signature', () => {
    const headers = generateSignatureHeaders(SECRET, METHOD, PATH, BODY);

    const result = validator.validate(
      METHOD,
      PATH,
      {
        'x-internal-ts': headers.ts,
        'x-internal-nonce': headers.nonce,
        'x-internal-sig': 'invalid-signature',
      },
      BODY
    );

    expect(result.valid).toBe(false);
  });
});
