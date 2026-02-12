import { existsSync } from 'fs';
import { describe, expect, it } from 'vitest';
import {
  getAllMigrationsSql,
  getMigrationsDir,
  getSchemaDir,
  listMigrationFiles,
  listSeedFiles,
  readMigrationFile,
} from '../../src/schema/assets.js';
import { CORE_SCHEMA_CONTRACT } from '../../src/schema/contract.js';

describe('Schema Contract', () => {
  describe('schema assets', () => {
    it('should find schema directory', () => {
      const schemaDir = getSchemaDir();
      expect(existsSync(schemaDir)).toBe(true);
    });

    it('should find migrations directory', () => {
      const migrationsDir = getMigrationsDir();
      expect(existsSync(migrationsDir)).toBe(true);
    });

    it('should list migration files', () => {
      const files = listMigrationFiles();
      expect(files.length).toBeGreaterThan(0);
      expect(files[0]).toMatch(/^\d+_.*\.sql$/);
    });

    it('should list seed files', () => {
      const files = listSeedFiles();
      expect(files.length).toBeGreaterThan(0);
    });
  });

  describe('SQL content validation', () => {
    it('should contain RLS enable for all required tables', () => {
      const allSql = getAllMigrationsSql();

      for (const table of CORE_SCHEMA_CONTRACT.tables) {
        if (table.rlsEnabled) {
          const pattern = new RegExp(`ALTER TABLE.*${table.name}.*ENABLE ROW LEVEL SECURITY`, 'i');
          expect(allSql).toMatch(pattern);
        },
          );
          expect(allSql).toMatch(pattern);
        }
      }
    });

    it('should contain authorize function', () => {
      const allSql = getAllMigrationsSql();
      expect(allSql).toContain('CREATE OR REPLACE FUNCTION public.authorize');
    });

    it('should contain bump_rbac_version function', () => {
      const allSql = getAllMigrationsSql();
      expect(allSql).toContain(
        'CREATE OR REPLACE FUNCTION public.bump_rbac_version',
      );
    });

    it('should contain audit_logs protection trigger', () => {
      const allSql = getAllMigrationsSql();
      expect(allSql).toContain('trigger_prevent_audit_modification');
    });

    it('should contain core_meta table and schema_version', () => {
      const allSql = getAllMigrationsSql();
      expect(allSql).toContain('CREATE TABLE IF NOT EXISTS public.core_meta');
      expect(allSql).toContain('schema_version');
    });

    it('should contain rbac_state table', () => {
      const allSql = getAllMigrationsSql();
      expect(allSql).toContain('CREATE TABLE IF NOT EXISTS public.rbac_state');
    });

    it('should NOT use user_metadata in RLS/functions', () => {
      const allSql = getAllMigrationsSql();
      const lines = allSql.split('\n');

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        // 跳过注释行
        if (line.trim().startsWith('--')) continue;

        // 检查是否包含 user_metadata（安全风险）
        if (line.includes('user_metadata')) {
          // 允许在注释中提及
          if (
            line.includes('--') &&
            line.indexOf('--') < line.indexOf('user_metadata')
          ) {
            continue;
          }
          throw new Error(
            `Security issue: user_metadata found at line ${i + 1}. ` +
              `Use app_metadata instead.`,
          );
        }
      }
    });
  });

  describe('contract completeness', () => {
    it('should define all required tables', () => {
      const requiredTables = [
        'tenants',
        'memberships',
        'roles',
        'permissions',
        'role_permissions',
        'user_roles',
        'audit_logs',
        'core_meta',
        'rbac_state',
      ];

      const definedTables = CORE_SCHEMA_CONTRACT.tables.map(t => t.name);

      for (const table of requiredTables) {
        expect(definedTables).toContain(table);
      }
    });

    it('should define authorize function', () => {
      const authorizeFn = CORE_SCHEMA_CONTRACT.functions.find(
        f => f.name === 'authorize',
      );
      expect(authorizeFn).toBeDefined();
      expect(authorizeFn?.security).toBe('invoker');
    });
  });
});
