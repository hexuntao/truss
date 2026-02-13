import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    'entities/index': 'src/entities/index.ts',
    'api/index': 'src/api/index.ts',
    'auth/index': 'src/auth/index.ts',
    'billing/index': 'src/billing/index.ts',
    'audit/index': 'src/audit/index.ts',
    'config/index': 'src/config/index.ts',
    'utils/index': 'src/utils/index.ts',
  },
  format: ['esm'],
  dts: true,
  clean: true,
  sourcemap: true,
  splitting: false,
  treeshake: true,
  minify: false,
  target: 'node18',
});
