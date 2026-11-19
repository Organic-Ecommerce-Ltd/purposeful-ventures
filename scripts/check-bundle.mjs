/**
 * How much JavaScript each page sends a visitor, and a guard on the biggest saving: Sanity's client and
 * live-preview loader (about 50 KB gzipped) belong to editors in draft mode only, so they must never be in
 * the files a visitor downloads. Run it after a build:
 *
 *   npm run build && npm run check:bundle
 *
 * It reads React Router's build manifest, adds up the files each page loads before it can hydrate (the
 * entry, and every route module and import from the root down), and fails (exit code 1) if any of them
 * contains Sanity's client. Code that only editors need is loaded on demand, so it isn't counted.
 */
import {readFileSync, readdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'

const ASSETS = 'build/client/assets'

// Method and property names that survive minification and only Sanity's client contains.
const SANITY_CLIENT = ['withConfig', 'EventSource', 'useCdn']
// An error message from MiniSearch, the search library: it belongs in *.server.ts files only (app/lib/search).
const MINISEARCH = ['MiniSearch: duplicate ID']

let manifestFile
try {
  manifestFile = readdirSync(ASSETS).find((file) => file.startsWith('manifest-'))
} catch {
  // No build yet.
}
if (!manifestFile) {
  console.error('No build found. Run `npm run build` first.')
  process.exit(2)
}

const manifest = JSON.parse(
  readFileSync(`${ASSETS}/${manifestFile}`, 'utf8')
    .replace(/^window\.__reactRouterManifest\s*=\s*/, '')
    .replace(/;\s*$/, ''),
)

/** The route and its parents, root first. */
const chain = (id) => {
  const ids = []
  for (let route = manifest.routes[id]; route; route = manifest.routes[route.parentId]) ids.unshift(route)
  return ids
}

const read = (file) => readFileSync(`build/client${file}`)
const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`

const leaks = new Set()
const searchLeaks = new Set()
const rows = []
for (const [id, route] of Object.entries(manifest.routes)) {
  // Resource routes (sitemap, robots, ...) send no JavaScript; the root layout is part of every page.
  if (!route.hasDefaultExport || id === 'root') continue

  const files = new Set([manifest.entry.module, ...manifest.entry.imports])
  for (const r of chain(id)) for (const file of [r.module, ...(r.imports ?? [])]) if (file) files.add(file)

  let gzip = 0
  for (const file of files) {
    const source = read(file)
    gzip += gzipSync(source).length
    const text = source.toString('utf8')
    if (SANITY_CLIENT.some((marker) => text.includes(marker))) leaks.add(file)
    if (MINISEARCH.some((marker) => text.includes(marker))) searchLeaks.add(file)
  }
  rows.push(`  ${id.padEnd(24)} ${kb(gzip).padStart(9)} gzipped, ${files.size} files`)
}

console.log('JavaScript a visitor downloads per page, before it can respond:')
console.log(rows.join('\n'))

if (leaks.size > 0) {
  console.error(`\nSanity's client is in visitors' JavaScript: ${[...leaks].join(', ')}`)
  console.error(
    'Something visitors load imports it. Only app/lib/sanity/live.tsx (loaded for editors in draft mode) may.\n' +
      'Build image URLs from the project id and dataset (app/lib/sanity/image.ts), and read content with useContent.',
  )
  process.exit(1)
}
console.log("\nOK: Sanity's client and live-preview code are only loaded by editors.")

if (searchLeaks.size > 0) {
  console.error(`\nMiniSearch is in visitors' JavaScript: ${[...searchLeaks].join(', ')}`)
  console.error(
    'Only *.server.ts files may import it (app/lib/search/index.server.ts). Visitors only get search replies.',
  )
  process.exit(1)
}
console.log('OK: the search index stays on the server.')
