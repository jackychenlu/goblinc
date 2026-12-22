import { defineConfig } from 'vitest/config';

// `--mode embed` builds the same page without downloads and without the model call, for places that block both.
export default defineConfig(({ mode }) => ({
  base: './',
  build: { target: 'es2022', assetsInlineLimit: 0, modulePreload: false, minify: mode === 'embed' ? false : 'oxc', outDir: mode === 'embed' ? 'dist-embed' : 'dist' },
  test: { include: ['test/**/*.test.ts', 'conformance/**/*.test.ts'] },
}));
