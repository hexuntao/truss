import { defineConfig } from 'tsup';

export default defineConfig([
  // 主入口和 schema
  {
    entry: {
      index: 'src/index.ts',
      'schema/index': 'src/schema/index.ts',
    },
    format: ['esm'],
    dts: true,
    clean: true,
    sourcemap: true,
    splitting: false,
    treeshake: true,
    minify: false,
    target: 'node18',
    external: ['hono', 'zod', '@supabase/ssr', '@supabase/supabase-js'],
  },
  // CLI（需要 shebang）
  {
    entry: {
      'cli/main': 'src/cli/main.ts',
    },
    format: ['esm'],
    dts: true,
    sourcemap: true,
    splitting: false,
    target: 'node18',
    banner: {
      js: '#!/usr/bin/env node',
    },
  },
]);
