/** @type {import('jest').Config} */

// ESM-only packages pulled in by msw that Jest (CommonJS) must transform.
const ESM_PACKAGES = ['rettime', 'until-async', '@open-draft', 'next-intl', 'use-intl', '@formatjs', 'intl-messageformat', 'icu-minify', '@schummar', 'marked'];

const config = {
  // jsdom with Node's fetch/streams globals restored — required by msw v2.
  testEnvironment: 'jest-fixed-jsdom',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  transform: {
    '^.+\\.(ts|tsx)$': ['ts-jest', { tsconfig: { jsx: 'react-jsx' } }],
    '^.+\\.m?js$': ['ts-jest', { tsconfig: { allowJs: true, module: 'commonjs' }, isolatedModules: true }],
  },
  transformIgnorePatterns: [`/node_modules/(?!(${ESM_PACKAGES.join('|')})/)`],
  moduleNameMapper: {
    '^@sentry/nextjs$': '<rootDir>/src/test/sentry-stub.ts',
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  testMatch: ['**/__tests__/**/*.test.ts', '**/__tests__/**/*.test.tsx'],
};

module.exports = config;
