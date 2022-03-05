import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['packages/*/test/**/*.test.ts', 'apps/*/test/**/*.test.ts'],
    exclude: ['**/node_modules/**', '**/dist/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        'dist/',
        '**/*.d.ts',
        '**/test/**',
        '**/index.ts',
      ],
    },
    testTimeout: 10000,
    hookTimeout: 10000,
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: false,
      },
    },
  },
  resolve: {
    alias: {
      '@conduit/shared': resolve(__dirname, 'packages/shared/src'),
      '@conduit/domain': resolve(__dirname, 'packages/domain/src'),
      '@conduit/queue': resolve(__dirname, 'packages/queue/src'),
      '@conduit/scheduler': resolve(__dirname, 'packages/scheduler/src'),
      '@conduit/analytics': resolve(__dirname, 'packages/analytics/src'),
      '@conduit/notifications': resolve(__dirname, 'packages/notifications/src'),
      '@conduit/search': resolve(__dirname, 'packages/search/src'),
      '@conduit/permissions': resolve(__dirname, 'packages/permissions/src'),
      '@conduit/audit': resolve(__dirname, 'packages/audit/src'),
    },
  },
});
