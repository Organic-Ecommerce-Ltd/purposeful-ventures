import {defineCliConfig} from 'sanity/cli'
import {mergeConfig} from 'vite'
import {pickPublicEnv} from './sanity/env.ts'
import {loadProjectEnv} from './sanity/loadProjectEnv.ts'
import {STUDIO_BASE_PATH, STUDIO_DEV_PORT} from './sanity/siteConfig.ts'

// CLI commands (build, schema deploy, typegen, ...) read the same env files as the app.
// Real environment variables (CI, Netlify) win.
loadProjectEnv()

export default defineCliConfig({
  api: {
    projectId: process.env.SANITY_PROJECT_ID,
    dataset: process.env.SANITY_DATASET,
  },

  // `sanity dev` runs here; the site's dev server proxies the Studio path to it (vite.config.ts).
  server: {port: STUDIO_DEV_PORT},

  // The Studio lives at /studio on the same domain as the site.
  project: {basePath: STUDIO_BASE_PATH},

  // The built Studio loads `sanity` from Sanity's CDN, so it keeps itself up to date
  // without bumping an npm dependency. See docs/studio-and-deploying.md.
  deployment: {autoUpdates: true},

  // Make the public, non-secret env available to the browser bundle of the Studio.
  vite: (config) =>
    mergeConfig(config, {
      define: {__SANITY_PUBLIC_ENV__: JSON.stringify(pickPublicEnv(process.env))},
    }),

  // `sanity dev` (part of `npm run dev`) and `sanity build` keep schema.json and sanity.types.ts up to date
  // by themselves: the schema is re-extracted when a schema file changes, and types are regenerated when the
  // schema or a query changes. `npm run typegen` still does both on demand.
  schemaExtraction: {
    enabled: true,
    enforceRequiredFields: true,
    // The default patterns only cover top-level schema* folders; this schema lives under sanity/.
    watchPatterns: ['sanity/**/*.{ts,tsx}'],
  },

  typegen: {
    enabled: true,
    path: './app/**/*.{ts,tsx}',
    schema: 'schema.json',
    generates: './sanity.types.ts',
  },
})
