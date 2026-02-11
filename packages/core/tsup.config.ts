import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    cli: 'src/cli/main.ts',
    'schema/index': 'src/schema/assets.ts',
  },
  format: ['cjs', 'esm'],
  dts: true,
  splitting: false,
  sourcemap: true,
  clean: true,
  external: ['@supabase/ssr', '@hono/node-server', '@hono/zod-openapi', 'hono', 'zod'],
  // 复制 schema 目录到 dist/schema
  onSuccess: async () => {
    // schema files are handled by copy in package.json or manually
  },
});
