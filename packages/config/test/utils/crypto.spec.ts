import { describe, expect, it } from 'vitest';
import {
  generatePassword,
  hmacSha256,
  mask,
  randomBase64,
  randomHex,
  secureCompare,
  sha256,
  sha512,
  uuid,
} from '../../src/utils/crypto';

describe('Crypto Utils', () => {
  describe('sha256', () => {
    it('should hash string consistently', () => {
      const hash1 = sha256('test');
      const hash2 = sha256('test');
      expect(hash1).toBe(hash2);
      expect(hash1).toHaveLength(64);
    });

    it('should produce different hashes for different inputs', () => {
      expect(sha256('test1')).not.toBe(sha256('test2'));
    });
  });

  describe('hmacSha256', () => {
    it('should create consistent HMAC', () => {
      const hmac1 = hmacSha256('secret', 'data');
      const hmac2 = hmacSha256('secret', 'data');
      expect(hmac1).toBe(hmac2);
    });

    it('should produce different HMAC for different secrets', () => {
      expect(hmacSha256('secret1', 'data')).not.toBe(
        hmacSha256('secret2', 'data'),
      );
    });
  });

  describe('randomHex', () => {
    it('should generate hex string of correct length', () => {
      const hex = randomHex(16);
      expect(hex).toHaveLength(32); // 16 bytes = 32 hex chars
      expect(hex).toMatch(/^[a-f0-9]+$/);
    });

    it('should generate different values each time', () => {
      const hex1 = randomHex(16);
      const hex2 = randomHex(16);
      expect(hex1).not.toBe(hex2);
    });
  });

  describe('uuid', () => {
    it('should generate valid UUID v4', () => {
      const id = uuid();
      expect(id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
    });

    it('should generate unique UUIDs', () => {
      const ids = new Set(Array.from({ length: 100 }, () => uuid()));
      expect(ids.size).toBe(100);
    });
  });

  describe('secureCompare', () => {
    it('should return true for equal strings', () => {
      expect(secureCompare('test', 'test')).toBe(true);
    });

    it('should return false for different strings', () => {
      expect(secureCompare('test', 'different')).toBe(false);
    });

    it('should return false for different length strings', () => {
      expect(secureCompare('test', 'tes')).toBe(false);
    });
  });

  describe('generatePassword', () => {
    it('should generate password of correct length', () => {
      const password = generatePassword(20);
      expect(password).toHaveLength(20);
    });

    it('should include various character types by default', () => {
      const password = generatePassword(50);
      expect(password).toMatch(/[A-Z]/);
      expect(password).toMatch(/[a-z]/);
      expect(password).toMatch(/[0-9]/);
    });
  });

  describe('mask', () => {
    it('should mask middle characters', () => {
      expect(mask('1234567890123456')).toBe('1234********3456');
    });

    it('should mask short strings completely', () => {
      expect(mask('short')).toBe('*****');
    });

    it('should respect custom visible lengths', () => {
      expect(mask('1234567890', 2, 2)).toBe('12******90');
    });
  });
});
