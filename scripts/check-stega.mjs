/**
 * Checks a running site for stega: the invisible characters Sanity adds to strings in draft mode so
 * text can be clicked to edit. They must never appear on the public site.
 *
 *   npm run check:stega                         # http://localhost:5173
 *   npm run check:stega -- https://example.com  # a deployed site
 *
 * It requests pages the way a visitor would (no draft-mode cookie), starting at / and /blog and
 * following same-site links, and fails (exit code 1) if any stega is found anywhere in the HTML:
 * text, attributes, <head>, or inline scripts such as the hydration data.
 *
 * Set MAX_PAGES to crawl more or fewer pages (default 150).
 */

import {PRIVATE_PATHS, SITE_DEV_ORIGIN} from '../sanity/siteConfig.ts'
import {STEGA_CHARACTERS, STEGA_RUN} from './stega.mjs'

const base = (process.argv[2] ?? SITE_DEV_ORIGIN).replace(/\/+$/, '')
const maxPages = Number(process.env.MAX_PAGES ?? 150)

const visible = (text) => text.replace(STEGA_CHARACTERS, '')

/** Where in the HTML a match sits: inside a tag (an attribute) or in content. */
function locate(html, index) {
  const insideTag = html.lastIndexOf('<', index) > html.lastIndexOf('>', index)
  if (insideTag) return 'attribute'
  const before = html.slice(0, index)
  if (before.lastIndexOf('<script') > before.lastIndexOf('</script')) return 'script'
  if (before.lastIndexOf('<title') > before.lastIndexOf('</title')) return '<title>'
  return 'text'
}

function internalLinks(html) {
  const links = new Set()
  for (const [, href] of html.matchAll(/href="(\/[^"#?]*)/g)) {
    if (href.startsWith('//') || PRIVATE_PATHS.some((path) => href.startsWith(path))) continue
    if (/\.[a-z0-9]{2,5}$/i.test(href)) continue // assets
    links.add(href.replace(/\/+$/, '') || '/')
  }
  return links
}

const queue = ['/', '/blog']
const seen = new Set(queue)
const problems = []
let pages = 0

while (queue.length > 0 && pages < maxPages) {
  const path = queue.shift()
  let response
  try {
    response = await fetch(base + path, {redirect: 'follow', headers: {accept: 'text/html'}})
  } catch (error) {
    console.error(`Could not reach ${base}${path}: ${error.message}`)
    process.exit(2)
  }
  const type = response.headers.get('content-type') ?? ''
  if (!type.includes('text/html')) continue

  const html = await response.text()
  pages++

  const match = STEGA_RUN.exec(html)
  if (match) {
    const where = locate(html, match.index)
    const context = visible(html.slice(Math.max(0, match.index - 60), match.index + 20)).replace(/\s+/g, ' ')
    problems.push({path, where, context})
  }

  for (const link of internalLinks(html)) {
    if (!seen.has(link)) {
      seen.add(link)
      queue.push(link)
    }
  }
}

if (pages === 0) {
  console.error(`No pages found at ${base}. Is the site running?`)
  process.exit(2)
}

if (problems.length > 0) {
  console.error(`STEGA FOUND on ${problems.length} of ${pages} pages checked at ${base}:\n`)
  for (const {path, where, context} of problems) {
    console.error(`  ${path}  [${where}]\n    …${context}…\n`)
  }
  console.error(
    'Wrap the value in stegaClean() (from "@sanity/client/stega"), or check the page is not served in draft mode.',
  )
  process.exit(1)
}

console.log(`OK: no stega on ${pages} pages checked at ${base}`)
