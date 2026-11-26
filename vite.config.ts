import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  assetsInclude: ['**/*.mvt', '**/*.parquet'], // lets tests import recorded fixtures as assets
  test: {
    environment: 'node',
    exclude: ['tests/live/**', 'node_modules/**'],
  },
});
