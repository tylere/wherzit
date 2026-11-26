import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  test: {
    environment: 'node',
    exclude: ['tests/live/**', 'node_modules/**'],
  },
});
