/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['**/__tests__/**/*.test.ts', '**/test/**/*.test.ts'],
  testPathIgnorePatterns: [
    '/node_modules/',
    '/dist/',
    'apps/api/test/',
    'packages/domain/',
    'packages/permissions/',
  ],
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
    '^@conduit/domain(.*)$': '<rootDir>/packages/domain/src$1',
    '^@conduit/queue(.*)$': '<rootDir>/packages/queue/src$1',
    '^@conduit/scheduler(.*)$': '<rootDir>/packages/scheduler/src$1',
    '^@conduit/workers(.*)$': '<rootDir>/packages/workers/src$1',
    '^@conduit/analytics(.*)$': '<rootDir>/packages/analytics/src$1',
    '^@conduit/reporting(.*)$': '<rootDir>/packages/reporting/src$1',
    '^@conduit/notifications(.*)$': '<rootDir>/packages/notifications/src$1',
    '^@conduit/search(.*)$': '<rootDir>/packages/search/src$1',
    '^@conduit/audit(.*)$': '<rootDir>/packages/audit/src$1',
    '^@conduit/shared(.*)$': '<rootDir>/packages/shared/src$1',
    '^@conduit/repositories(.*)$': '<rootDir>/packages/repositories/src$1',
    '^@conduit/permissions(.*)$': '<rootDir>/packages/permissions/src$1'
  },
  transform: {
    '^.+\\.tsx?$': ['ts-jest', {
      tsconfig: {
        strict: true,
        esModuleInterop: true,
        module: 'commonjs'
      }
    }]
  },
  collectCoverageFrom: [
    'packages/*/src/**/*.ts',
    'apps/api/src/**/*.ts',
    '!**/__tests__/**',
    '!**/index.ts',
    '!**/node_modules/**'
  ]
};
