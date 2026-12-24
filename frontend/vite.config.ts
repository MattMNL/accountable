import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const apiPort = Number(process.env.ACCOUNTABLE_API_PORT ?? 8000)
const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173)

export default defineConfig({
  plugins: [react()],
  // The end-to-end tests' server keeps its prepared libraries apart from the app's.
  cacheDir: process.env.ACCOUNTABLE_VITE_CACHE,
  server: {
    host: '127.0.0.1',
    port: webPort,
    strictPort: true,
    proxy: {
      '/api': { target: `http://127.0.0.1:${apiPort}` },
      // Local mode's sign-in, which the backend answers in place of Supabase (AUTH-6).
      '/auth': { target: `http://127.0.0.1:${apiPort}` },
    },
  },
  // Prepared on the first visit, so the first page load isn't held up library by library.
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-dom/client',
      'react-router',
      '@tanstack/react-query',
      '@tanstack/react-table',
      '@tanstack/react-virtual',
      '@dnd-kit/core',
      '@dnd-kit/sortable',
      '@dnd-kit/utilities',
      'recharts',
      'radix-ui',
      'cmdk',
      'react-hook-form',
      'zod',
      '@hookform/resolvers/zod',
      'date-fns',
      'i18next',
      'react-i18next',
      'lucide-react',
      '@supabase/supabase-js',
    ],
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
    restoreMocks: true,
    // A test left marked .only would skip every other test, so it fails the run instead.
    allowOnly: false,
    // On with --coverage, as npm test runs it: every metric must reach 80% (docs/STANDARDS.md).
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**'],
      reporter: ['text-summary'],
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 },
    },
  },
})
