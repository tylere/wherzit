import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  assetsInclude: ['**/*.mvt'], // lets tests import recorded tile fixtures as assets
  test: {
    environment: 'node',
    exclude: ['tests/live/**', 'node_modules/**'],
  },
});
