import {existsSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {afterEach, describe, expect, it} from 'vitest'
import {loadProjectEnv} from '../sanity/loadProjectEnv'
import {
  API_VERSION,
  DRAFT_MODE_PATHS,
  SINGLETON_TYPES,
  SITE_SETTINGS_ID,
  SITE_SETTINGS_TYPE,
  STUDIO_BASE_PATH,
  frameAncestors,
} from '../sanity/siteConfig'

/** Source files, ignoring dependencies, build output and generated code. */
function sourceFiles(...roots: string[]) {
  const found: string[] = []
  const walk = (path: string) => {
    if (statSync(path).isDirectory()) {
      for (const entry of readdirSync(path)) {
        if (!['node_modules', 'build', '.react-router', '.netlify', '.sanity'].includes(entry)) walk(join(path, entry))
      }
    } else if (/\.(tsx?|mjs)$/.test(path) && !path.endsWith('sanity.types.ts') && !path.endsWith('.d.mts')) {
      found.push(path)
    }
  }
  roots.forEach(walk)
  return found
}

const production = sourceFiles('app', 'sanity', 'scripts', 'sanity.config.ts', 'sanity.cli.ts', 'vite.config.ts')

/** Code without its comments: a comment may explain a value, it doesn't configure anything. */
const withoutComments = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')

const spelledOutIn = (pattern: RegExp, ...allowed: string[]) =>
  production.filter((file) => !allowed.includes(file) && pattern.test(withoutComments(readFileSync(file, 'utf8'))))

describe('values that tools which can’t import code have to repeat', () => {
  const netlify = readFileSync('netlify.toml', 'utf8')

  it('netlify.toml allows the frame ancestors the app sends', () => {
    expect(netlify).toContain(`Content-Security-Policy = "frame-ancestors ${frameAncestors({development: false})}"`)
  })

  it('netlify.toml lets browsers keep content-hashed files for a year, and nothing else', () => {
    const immutable = [
      ...netlify.matchAll(
        /for = "([^"]+)"\n  \[headers\.values\]\n    Cache-Control = "public, max-age=31536000, immutable"/g,
      ),
    ]
    expect(immutable.map((match) => match[1])).toEqual(['/assets/*', `${STUDIO_BASE_PATH}/vendor/*`])
  })

  it('nothing unhashed can end up in the immutable /assets folder (public/ is copied as is)', () => {
    expect(existsSync('public/assets')).toBe(false)
  })

  it('netlify.toml serves the Studio’s shell at the Studio path', () => {
    expect(netlify).toContain(`from = "${STUDIO_BASE_PATH}"\n  to = "${STUDIO_BASE_PATH}/index.html"`)
    expect(netlify).toContain(`from = "${STUDIO_BASE_PATH}/*"\n  to = "${STUDIO_BASE_PATH}/index.html"`)
  })

  it('the Studio’s port is set in one place, which `sanity dev` reads', () => {
    expect(JSON.parse(readFileSync('package.json', 'utf8')).scripts['dev:studio']).toBe('sanity dev')
    expect(readFileSync('scripts/dev.mjs', 'utf8')).not.toMatch(/--port/)
  })

  it('.env.example leaves the API version to siteConfig.ts', () => {
    expect(readFileSync('.env.example', 'utf8')).not.toMatch(/^SANITY_API_VERSION=/m)
  })
})

describe('values stated once', () => {
  it('the Studio’s and the site’s dev ports', () => {
    expect(spelledOutIn(/\b3333\b/, 'sanity/siteConfig.ts')).toEqual([])
    expect(spelledOutIn(/\b5173\b/, 'sanity/siteConfig.ts')).toEqual([])
  })

  it('the Sanity API version', () => {
    expect(spelledOutIn(new RegExp(API_VERSION), 'sanity/siteConfig.ts')).toEqual([])
  })

  it('the Studio’s path and the draft-mode paths', () => {
    expect(spelledOutIn(/['"`]\/studio['"`/]/, 'sanity/siteConfig.ts')).toEqual([])
    expect(spelledOutIn(/api\/draft-mode/, 'sanity/siteConfig.ts')).toEqual([])
    expect(DRAFT_MODE_PATHS.enable.startsWith('/api/')).toBe(true)
  })

  it('the singleton’s type and id, which are different things', () => {
    expect(spelledOutIn(/['"]siteSettings['"]/, 'sanity/siteConfig.ts')).toEqual([])
    expect(SINGLETON_TYPES.has(SITE_SETTINGS_TYPE)).toBe(true)
    // They are spelled the same today. Keeping the names apart is what lets that change.
    expect(SITE_SETTINGS_ID).toBe('siteSettings')
  })
})

describe('loadProjectEnv', () => {
  const originalDirectory = process.cwd()
  const keys = ['LPE_BOTH', 'LPE_ONLY_ENV', 'LPE_ONLY_LOCAL', 'LPE_REAL']

  afterEach(() => {
    process.chdir(originalDirectory)
    for (const key of keys) delete process.env[key]
  })

  const inProject = (files: Record<string, string>) => {
    const directory = mkdtempSync(join(tmpdir(), 'env-'))
    for (const [name, contents] of Object.entries(files)) writeFileSync(join(directory, name), contents)
    process.chdir(directory)
  }

  it('reads .env and .env.local, with .env.local winning', () => {
    inProject({
      '.env': 'LPE_BOTH=from-env\nLPE_ONLY_ENV=env\n',
      '.env.local': 'LPE_BOTH=from-local\nLPE_ONLY_LOCAL=local\n',
    })
    loadProjectEnv()
    expect(process.env.LPE_BOTH).toBe('from-local')
    expect(process.env.LPE_ONLY_ENV).toBe('env')
    expect(process.env.LPE_ONLY_LOCAL).toBe('local')
  })

  it('never overrides the real environment, so CI and Netlify win', () => {
    process.env.LPE_REAL = 'real'
    inProject({'.env': 'LPE_REAL=from-env\n', '.env.local': 'LPE_REAL=from-local\n'})
    loadProjectEnv()
    expect(process.env.LPE_REAL).toBe('real')
  })

  it('is fine with no env files at all', () => {
    inProject({})
    expect(() => loadProjectEnv()).not.toThrow()
  })
})
