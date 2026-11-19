import {defineConfig} from 'vitest/config'

/**
 * Tests run in plain Node with the site's own code and its own GROQ queries: content comes from a
 * dataset in memory (tests/support/memorySource.ts), so there is no network and no real token. The
 * values below stand in for .env, which tests never read.
 */
export default defineConfig({
  resolve: {tsconfigPaths: true},
  test: {
    include: ['**/*.test.{ts,tsx}'],
    exclude: ['node_modules/**', 'build/**', '.react-router/**', '.netlify/**'],
    env: {
      SANITY_PROJECT_ID: 'testproject',
      SANITY_DATASET: 'production',
      SANITY_API_READ_TOKEN: 'test-read-token',
    },
  },
})
