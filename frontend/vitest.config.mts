import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import tsconfigPaths from 'vite-tsconfig-paths'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  resolve: {
    // Its package exports name no entry for Node, which the tests resolve with.
    alias: { 'maplibre-contour': fileURLToPath(new URL('./node_modules/maplibre-contour/dist/index.mjs', import.meta.url)) },
  },
  test: {
    environment: 'jsdom',
    setupFiles: 'test/vitest/setup-file.ts',
    globalSetup: 'test/vitest/test-globals.ts',
    // next-intl imports `next/navigation` without an extension, which only resolves through Vite
    server: { deps: { inline: ['next-intl'] } },
    include: [
      // Matches vitest tests in any subfolder of 'src' or into 'test/vitest/__tests__'
      // Matches all files with extension 'js', 'jsx', 'ts' and 'tsx'
      'src/**/*.vitest.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}',
      'test/vitest/__tests__/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}',
    ]
  },
})
