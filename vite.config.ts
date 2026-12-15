/// <reference types="vitest" />
import { defineConfig } from 'vite';

// base './' so the built site works from any GitHub Pages sub-path.
export default defineConfig({
  base: './',
  test: {
    environment: 'node',
    testTimeout: 30000,
    // tests/debug = local eyeballing scripts (write PNG/PDF files), not part of the suite
    exclude: ['node_modules/**', 'dist/**', 'tests/debug/**'],
  },
});
