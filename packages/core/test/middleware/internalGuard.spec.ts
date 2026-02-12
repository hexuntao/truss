import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  computeBodyHash,
  generateInternalHeaders,
  generateSignature,
  verifyHmacSignature,
} from '../../src/security/hmacInternal.js';
import { InMemoryNonceStore } from '../../src/security/nonce.js';

describe('HMAC Internal Guard', () => {
  const secret = 'test-secret-key-with-sufficient-length-32chars';
  let nonceStore: InMemoryNonceStore;

  beforeEach(() => {
    nonceStore = new InMemoryNonceStore();
  });

  const defaultOptions = () => ({
    secret,
    timeTolerance: 60,
    nonceExpiry: 300,
    nonceStore,
  });

  describe('generateSignature', () => {
    it('should generate consistent signature', () => {
      const sig1 = generateSignature(
        secret,
        'POST',
        '/api/test',
        '1234567890',
        'nonce1',
        'bodyhash',
      );
      const sig2 = generateSignature(
        secret,
        'POST',
        '/api/test',
        '1234567890',
        'nonce1',
        'bodyhash',
      );
      expect(sig1).toBe(sig2);
    });

    it('should generate different signature for different inputs', () => {
      const sig1 = generateSignature(
        secret,
        'POST',
        '/api/test',
        '1234567890',
        'nonce1',
        'bodyhash',
      );
      const sig2 = generateSignature(
        secret,
        'POST',
        '/api/other',
        '1234567890',
        'nonce1',
        'bodyhash',
      );
      expect(sig1).not.toBe(sig2);
    });
  });

  describe('computeBodyHash', () => {
    it('should return fixed hash for empty body', () => {
      const hash1 = computeBodyHash(null);
      const hash2 = computeBodyHash('');
      const hash3 = computeBodyHash(undefined);
      expect(hash1).toBe(hash2);
      expect(hash2).toBe(hash3);
    });

    it('should hash body content', () => {
      const hash = computeBodyHash('{"test": "data"}');
      expect(hash).toHaveLength(64); // SHA256 hex
    });
  });

  describe('verifyHmacSignature', () => {
    it('should pass with valid signature', async () => {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const nonce = 'unique-nonce-1';
      const body = '{"test": "data"}';
      const bodyHash = computeBodyHash(body);
      const signature = generateSignature(
        secret,
        'POST',
        '/api/test',
        timestamp,
        nonce,
        bodyHash,
      );

      const result = await verifyHmacSignature(
        defaultOptions(),
        'POST',
        '/api/test',
        { timestamp, nonce, signature },
        body,
      );

      expect(result.valid).toBe(true);
    });

    it('should fail when headers are missing', async () => {
      const result = await verifyHmacSignature(
        defaultOptions(),
        'POST',
        '/api/test',
        {},
        null,
      );

      expect(result.valid).toBe(false);
      expect(result.errorCode).toBe('MISSING_HEADERS');
    });

    it('should fail when timestamp is expired', async () => {
      const oldTimestamp = (Math.floor(Date.now() / 1000) - 120).toString(); // 2 minutes ago
      const nonce = 'unique-nonce-2';
      const bodyHash = computeBodyHash(null);
      const signature = generateSignature(
        secret,
        'GET',
        '/api/test',
        oldTimestamp,
        nonce,
        bodyHash,
      );

      const result = await verifyHmacSignature(
        defaultOptions(),
        'GET',
        '/api/test',
        { timestamp: oldTimestamp, nonce, signature },
        null,
      );

      expect(result.valid).toBe(false);
      expect(result.errorCode).toBe('TIMESTAMP_EXPIRED');
    });

    it('should fail on nonce replay', async () => {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const nonce = 'repeated-nonce';
      const bodyHash = computeBodyHash(null);
      const signature = generateSignature(
        secret,
        'GET',
        '/api/test',
        timestamp,
        nonce,
        bodyHash,
      );

      // 第一次请求应该成功
      const result1 = await verifyHmacSignature(
        defaultOptions(),
        'GET',
        '/api/test',
        { timestamp, nonce, signature },
        null,
      );
      expect(result1.valid).toBe(true);

      // 第二次请求（重放）应该失败
      const result2 = await verifyHmacSignature(
        defaultOptions(),
        'GET',
        '/api/test',
        { timestamp, nonce, signature },
        null,
      );
      expect(result2.valid).toBe(false);
      expect(result2.errorCode).toBe('NONCE_REPLAY');
    });

    it('should fail when body is tampered', async () => {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const nonce = 'unique-nonce-3';
      const originalBody = '{"amount": 100}';
      const bodyHash = computeBodyHash(originalBody);
      const signature = generateSignature(
        secret,
        'POST',
        '/api/pay',
        timestamp,
        nonce,
        bodyHash,
      );

      // 使用篡改后的 body 验证
      const tamperedBody = '{"amount": 99999}';
      const result = await verifyHmacSignature(
        defaultOptions(),
        'POST',
        '/api/pay',
        { timestamp, nonce, signature },
        tamperedBody,
      );

      expect(result.valid).toBe(false);
      expect(result.errorCode).toBe('SIGNATURE_MISMATCH');
    });

    it('should fail with wrong signature', async () => {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const nonce = 'unique-nonce-4';

      const result = await verifyHmacSignature(
        defaultOptions(),
        'GET',
        '/api/test',
        { timestamp, nonce, signature: 'invalid-signature' },
        null,
      );

      expect(result.valid).toBe(false);
      expect(result.errorCode).toBe('SIGNATURE_MISMATCH');
    });
  });

  describe('generateInternalHeaders', () => {
    it('should generate valid headers that pass verification', async () => {
      const body = '{"test": true}';
      const headers = generateInternalHeaders(
        secret,
        'POST',
        '/api/internal',
        body,
      );

      const result = await verifyHmacSignature(
        defaultOptions(),
        'POST',
        '/api/internal',
        {
          timestamp: headers['x-internal-ts'],
          nonce: headers['x-internal-nonce'],
          signature: headers['x-internal-sig'],
        },
        body,
      );

      expect(result.valid).toBe(true);
    });
  });
});
     { timestamp, nonce, signature: 'invalid-signature' },
        null
      );

      expect(result.valid).toBe(false);
      expect(result.errorCode).toBe('SIGNATURE_MISMATCH');
    });
  });

  describe('generateInternalHeaders', () => {
    it('should generate valid headers that pass verification', async () => {
      const body = '{"test": true}';
      const headers = generateInternalHeaders(secret, 'POST', '/api/internal', body);

      const result = await verifyHmacSignature(
        defaultOptions(),
        'POST',
        '/api/internal',
        {
          timestamp: headers['x-internal-ts'],
          nonce: headers['x-internal-nonce'],
          signature: headers['x-internal-sig'],
        },
        body
      );

      expect(result.valid).toBe(true);
    });
  });
});
