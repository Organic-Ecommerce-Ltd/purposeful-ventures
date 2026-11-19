/**
 * Loads the project's env files into `process.env`: `.env.local` (yours, never committed, wins) and
 * then `.env`. Variables that are already set win over both, so CI and Netlify can override.
 *
 * Every Node-side entry point calls this, so they all see the same variables: the site's Vite
 * config, the Sanity CLI config (build, schema deploy, typegen) and the seed script. They used to
 * differ: Vite read `.env.local` and the others did not.
 *
 * Not for browser code. Free of imports so plain `node` can load it.
 */
export function loadProjectEnv(): void {
  for (const file of ['.env.local', '.env']) {
    try {
      process.loadEnvFile(file)
    } catch {
      // The file doesn't exist: the real environment has to provide the values.
    }
  }
}
