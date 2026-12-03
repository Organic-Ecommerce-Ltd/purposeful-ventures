/**
 * Loads `.env.local` then `.env` into `process.env`; variables already set win, so CI and Netlify can override.
 * Every Node entry point calls it so they all agree. Free of imports so plain `node` can load it.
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
