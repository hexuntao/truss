import { describe, expect, it } from 'vitest';
import {
  all,
  andThen,
  err,
  fromPromise,
  isErr,
  isOk,
  map,
  mapErr,
  ok,
  tryCatch,
  unwrap,
  unwrapOr,
} from '../../src/utils/result';

describe('Result', () => {
  describe('ok and err', () => {
    it('should create ok result', () => {
      const result = ok(42);
      expect(result.ok).toBe(true);
      expect(result.value).toBe(42);
    });

    it('should create err result', () => {
      const result = err('error');
      expect(result.ok).toBe(false);
      expect(result.error).toBe('error');
    });
  });

  describe('isOk and isErr', () => {
    it('should correctly identify ok', () => {
      expect(isOk(ok(42))).toBe(true);
      expect(isOk(err('error'))).toBe(false);
    });

    it('should correctly identify err', () => {
      expect(isErr(err('error'))).toBe(true);
      expect(isErr(ok(42))).toBe(false);
    });
  });

  describe('unwrap', () => {
    it('should return value for ok', () => {
      expect(unwrap(ok(42))).toBe(42);
    });

    it('should throw for err', () => {
      expect(() => unwrap(err(new Error('test')))).toThrow('test');
    });
  });

  describe('unwrapOr', () => {
    it('should return value for ok', () => {
      expect(unwrapOr(ok(42), 0)).toBe(42);
    });

    it('should return default for err', () => {
      expect(unwrapOr(err('error'), 0)).toBe(0);
    });
  });

  describe('map', () => {
    it('should transform ok value', () => {
      const result = map(ok(2), x => x * 2);
      expect(unwrap(result)).toBe(4);
    });

    it('should pass through err', () => {
      const result = map(err('error'), (x: number) => x * 2);
      expect(isErr(result)).toBe(true);
    });
  });

  describe('mapErr', () => {
    it('should transform error', () => {
      const result = mapErr(err('error'), e => e.toUpperCase());
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe('ERROR');
      }
    });

    it('should pass through ok', () => {
      const result = mapErr(ok(42), (e: string) => e.toUpperCase());
      expect(isOk(result)).toBe(true);
    });
  });

  describe('andThen', () => {
    it('should chain ok results', () => {
      const result = andThen(ok(2), x => ok(x * 2));
      expect(unwrap(result)).toBe(4);
    });

    it('should short-circuit on err', () => {
      const result = andThen(err('error'), (x: number) => ok(x * 2));
      expect(isErr(result)).toBe(true);
    });
  });

  describe('fromPromise', () => {
    it('should convert resolved promise to ok', async () => {
      const result = await fromPromise(Promise.resolve(42));
      expect(unwrap(result)).toBe(42);
    });

    it('should convert rejected promise to err', async () => {
      const result = await fromPromise(Promise.reject(new Error('test')));
      expect(isErr(result)).toBe(true);
    });
  });

  describe('tryCatch', () => {
    it('should return ok for successful function', () => {
      const result = tryCatch(() => 42);
      expect(unwrap(result)).toBe(42);
    });

    it('should return err for throwing function', () => {
      const result = tryCatch(() => {
        throw new Error('test');
      });
      expect(isErr(result)).toBe(true);
    });
  });

  describe('all', () => {
    it('should combine all ok results', () => {
      const results = [ok(1), ok(2), ok(3)];
      const combined = all(results);
      expect(unwrap(combined)).toEqual([1, 2, 3]);
    });

    it('should return first error', () => {
      const results = [ok(1), err('error'), ok(3)];
      const combined = all(results);
      expect(isErr(combined)).toBe(true);
    });
  });
});
