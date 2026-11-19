/**
 * `npm run redirects:import -- redirects.csv`: add many redirects at once, from a spreadsheet.
 *
 *   npm run redirects:import -- redirects.csv                  show what it would do, and change nothing
 *   npm run redirects:import -- redirects.csv --apply          do it
 *   npm run redirects:import -- redirects.csv --apply --update  also point existing redirects at the new destination
 *   npm run redirects:import -- redirects.csv --apply --skip-invalid   import the good rows, report the rest
 *   npm run redirects:import -- redirects.csv --site https://www.example.com   read that address as this site
 *
 * The file is a CSV (or tab or semicolon separated, as spreadsheets export them) with one redirect per row:
 *
 *   from,to,permanent
 *   /old-about,/about,yes
 *   /old/news.html,/blog,
 *   /summer-fair,https://example.org/fair,no
 *
 * `from` is the old address on this site (a full address is fine: only its path is used). `to` is where it
 * goes: a path on this site (a page or post found there is linked BY REFERENCE, so the redirect follows it if
 * it moves, and `/about#team` keeps the section) or any web address. `permanent` is optional: yes (the
 * default) or no, as 301 or 302. A first row naming the columns is optional too.
 *
 * It checks every row by the same rules as the Studio's Redirects (sanity/redirects.ts), shows the problems,
 * and reads your dataset (with your CLI login: `npx sanity login`) so it can tell what already exists. A
 * redirect that already exists is never changed unless you say `--update`. Writing uses `sanity datasets
 * import`, like `npm run seed`, so no write token is needed. Importing the same file again changes nothing.
 */
import {spawnSync} from 'node:child_process'
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {loadProjectEnv} from '../sanity/loadProjectEnv.ts'
import {parseLink, redirectPath, validateAnchor} from '../sanity/linkRule.ts'
import {DOCUMENT_HREF_GROQ, LINKABLE_TYPES} from '../sanity/pagePaths.ts'
import {checkFrom, planWrites, redirectDocument} from '../sanity/redirects.ts'

// ---------------------------------------------------------------------------------------------
// Reading the file
// ---------------------------------------------------------------------------------------------

/**
 * The rows of a CSV, each a list of trimmed cells. Handles quoted cells (with commas, quotes and line breaks
 * inside), a byte-order mark, and the delimiter spreadsheets use: comma, tab or semicolon, from the first line.
 */
export function parseCsv(text) {
  const source = text.replace(/^﻿/, '')
  const firstLine = source.split(/\r?\n/, 1)[0]
  const delimiter = [',', '\t', ';'].reduce(
    (best, candidate) => (firstLine.split(candidate).length > firstLine.split(best).length ? candidate : best),
    ',',
  )

  const rows = []
  let row = []
  let cell = ''
  let quoted = false
  const endCell = () => {
    row.push(cell.trim())
    cell = ''
  }
  const endRow = () => {
    endCell()
    if (row.some((value) => value !== '')) rows.push(row)
    row = []
  }

  for (let i = 0; i < source.length; i++) {
    const char = source[i]
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') {
        cell += '"'
        i++
      } else if (char === '"') quoted = false
      else cell += char
    } else if (char === '"') quoted = true
    else if (char === delimiter) endCell()
    else if (char === '\n') endRow()
    else if (char !== '\r') cell += char
  }
  if (cell !== '' || row.length) endRow()
  return rows
}

const looksLikeAddress = (cell) => /^\//.test(cell) || /^[a-z][a-z0-9+.-]*:\/\//i.test(cell)
const name = (cell) =>
  cell
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
const FROM_NAMES = ['from', 'old', 'source', 'old url', 'old address', 'old path', 'old link', 'url']
const TO_NAMES = ['to', 'new', 'target', 'destination', 'new url', 'new address', 'new path', 'new link']
const PERMANENT_NAMES = ['permanent', 'type', 'status', 'code', 'redirect type']

/**
 * The records in a CSV's rows: `{row, from, to, permanent}`, `row` being the row number in the spreadsheet.
 * A first row that doesn't look like addresses is a header naming the columns; without one they are
 * from, to, permanent in that order.
 */
export function readRecords(rows) {
  if (!rows.length) throw new Error('The file has no rows.')
  const [first] = rows
  const hasHeader = !first.some(looksLikeAddress)
  let columns = {from: 0, to: 1, permanent: 2}
  if (hasHeader) {
    const names = first.map(name)
    const find = (options) => names.findIndex((candidate) => options.includes(candidate))
    columns = {from: find(FROM_NAMES), to: find(TO_NAMES), permanent: find(PERMANENT_NAMES)}
    if (columns.from < 0 || columns.to < 0) {
      throw new Error('The first row looks like a header, but it has no columns called "from" and "to".')
    }
  }
  return rows.slice(hasHeader ? 1 : 0).map((cells, index) => ({
    row: index + (hasHeader ? 2 : 1),
    from: cells[columns.from] ?? '',
    to: cells[columns.to] ?? '',
    permanent: columns.permanent >= 0 ? (cells[columns.permanent] ?? '') : '',
  }))
}

// ---------------------------------------------------------------------------------------------
// Checking a row
// ---------------------------------------------------------------------------------------------

const PERMANENT = new Set(['', 'yes', 'y', 'true', '1', '301', 'permanent'])
const TEMPORARY = new Set(['no', 'n', 'false', '0', '302', 'temporary'])

/** `https://www.example.com/a` on the site's own origin is the path `/a`. */
function onThisSite(value, site) {
  return site && value.toLowerCase().startsWith(site) ? value.slice(site.length) || '/' : value
}

/** The old address: a path, or a full address of which only the path counts. */
function readFrom(raw, site) {
  let value = onThisSite(raw.trim(), site)
  if (/^https?:\/\//i.test(value)) {
    let url
    try {
      url = new URL(value)
    } catch {
      return {problem: `“${raw}” isn’t a usable address.`}
    }
    // The server never sees a #section, but it does see a query, which a redirect can't match.
    if (url.search)
      return {problem: `“${url.search}” can’t be matched: a redirect starts from a path, not a query string.`}
    value = url.pathname
  }
  return checkFrom(value)
}

/**
 * Where it goes. A path on this site that is a page or post becomes a reference to it, with its #section if
 * it has one. `pagesByHref` maps each published page's and post's address to `{id, href}`.
 */
function readTo(raw, pagesByHref, site) {
  const value = onThisSite(raw.trim(), site)
  if (!value) return {problem: 'No destination.'}

  if (value.startsWith('/')) {
    const link = parseLink(value)
    if (!link) return {problem: `“${raw}” isn’t a usable path.`}
    // With a query string it can't be a reference to a page: it is saved as it is.
    if (value.includes('?')) return {target: {kind: 'url', url: value}, toPath: undefined}
    const [pathPart, ...rest] = value.split('#')
    const anchor = rest.join('#') || undefined
    const anchorProblem = validateAnchor(anchor)
    if (anchorProblem !== true) return {problem: `“#${anchor}”: ${anchorProblem}`}
    const path = redirectPath(pathPart)
    const found = path ? pagesByHref.get(path) : undefined
    if (found) return {target: {kind: 'internal', id: found.id, ...(anchor ? {anchor} : {})}, toPath: found.href}
    return {
      target: {kind: 'url', url: value},
      toPath: path,
      warning: `${pathPart} isn’t a page or post yet, so it is saved as an address (it works once a page exists there).`,
    }
  }

  const link = parseLink(value)
  if (!link) return {problem: `“${raw}” isn’t a usable address.`}
  if (link.kind === 'mailto' || link.kind === 'tel') {
    return {problem: 'A redirect can go to a page, a post or a web address, not an email or phone number.'}
  }
  if (link.kind === 'anchor') return {problem: 'A redirect can’t go to a #section alone.'}
  return {target: {kind: 'url', url: link.href}, toPath: undefined}
}

function readPermanent(raw) {
  const value = raw.trim().toLowerCase()
  if (PERMANENT.has(value)) return {permanent: true}
  if (TEMPORARY.has(value)) return {permanent: false}
  return {problem: `“${raw}” isn’t yes or no (a permanent 301 or a temporary 302).`}
}

// ---------------------------------------------------------------------------------------------
// Planning the import
// ---------------------------------------------------------------------------------------------

/**
 * What an import would do. `records` come from `readRecords`; `pages` are the published pages and posts
 * (`{_id, href}`), `existing` the redirects already in the dataset (as `ExistingRedirect`).
 *
 * Returns the documents to `create` and (with `update`) to `replace`, and what is left out and why:
 * `invalid` rows, redirects that already exist (`same`), and ones that exist differently (`blocked`).
 */
export function planImport({records, pages, existing, update = false, site}) {
  const origin = site?.replace(/\/+$/, '').toLowerCase()
  const pagesByHref = new Map(pages.map((page) => [page.href, {id: page._id, href: page.href}]))
  const invalid = []
  const warnings = []
  const wanted = []
  const seen = new Map()

  for (const record of records) {
    const problems = []
    const from = readFrom(record.from, origin)
    if (from.problem) problems.push(from.problem)
    const to = readTo(record.to, pagesByHref, origin)
    if (to.problem) problems.push(to.problem)
    const permanent = readPermanent(record.permanent)
    if (permanent.problem) problems.push(permanent.problem)

    if (from.path) {
      if (seen.has(from.path)) problems.push(`${from.path} is also on row ${seen.get(from.path)}.`)
      else seen.set(from.path, record.row)
      if (to.toPath !== undefined && to.toPath === from.path) problems.push('It would redirect to itself.')
    }
    if (problems.length) {
      invalid.push({row: record.row, from: record.from, problems})
      continue
    }

    if (pagesByHref.has(from.path)) {
      warnings.push({
        row: record.row,
        text: `A page or post lives at ${from.path}, so this redirect only applies once it is gone.`,
      })
    }
    if (to.warning) warnings.push({row: record.row, text: to.warning})
    wanted.push({
      row: record.row,
      from: from.path,
      target: to.target,
      permanent: permanent.permanent,
      toPath: to.toPath,
    })
  }

  // A redirect to an address that itself redirects makes visitors wait for two hops.
  const starts = new Set([...wanted.map((item) => item.from), ...existing.map((redirect) => redirect.from)])
  for (const item of wanted) {
    if (item.toPath && starts.has(item.toPath)) {
      warnings.push({
        row: item.row,
        text: `${item.toPath} is itself redirected, so visitors take two steps. Point this at the final address.`,
      })
    }
  }

  const writes = planWrites(wanted, existing)
  const created = writes.create.map((item) =>
    redirectDocument({from: item.from, target: item.target, permanent: item.permanent, origin: 'imported'}),
  )
  const replaced = []
  const blocked = []
  for (const {wanted: item, existing: found} of writes.blocked) {
    if (update && !found._id.startsWith('drafts.')) {
      replaced.push({
        ...redirectDocument({from: item.from, target: item.target, permanent: item.permanent, origin: 'imported'}),
        _id: found._id,
      })
    } else {
      blocked.push({
        row: item.row,
        from: item.from,
        draft: found._id.startsWith('drafts.'),
        goesTo: found.url ?? 'a page or post',
      })
    }
  }

  return {
    rows: records.length,
    create: created,
    replace: replaced,
    same: writes.already.map((item) => item.row),
    blocked,
    invalid,
    warnings: warnings.sort((a, b) => a.row - b.row),
  }
}

/** The report an import prints, as lines. */
export function describeImport(plan, {apply, update}) {
  const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`
  const lines = [`Read ${plural(plan.rows, 'row')}.`]
  lines.push(`  ${plural(plan.create.length, 'new redirect')} to make`)
  if (plan.replace.length) lines.push(`  ${plural(plan.replace.length, 'existing redirect')} to point somewhere new`)
  if (plan.same.length) lines.push(`  ${plural(plan.same.length, 'row')} already exist exactly like this: skipped`)
  if (plan.blocked.length) {
    lines.push(
      `  ${plural(plan.blocked.length, 'row')} already exist differently: left as they are${update ? '' : ' (add --update to change them)'}`,
    )
  }
  if (plan.invalid.length) lines.push(`  ${plural(plan.invalid.length, 'row')} can’t be imported`)

  if (plan.invalid.length) {
    lines.push('', 'Problems:')
    for (const {row, from, problems} of plan.invalid)
      lines.push(`  row ${row}  ${from || '(empty)'}\n      ${problems.join('\n      ')}`)
  }
  if (plan.blocked.length) {
    lines.push('', 'Left as they are:')
    for (const {row, from, draft, goesTo} of plan.blocked) {
      lines.push(
        `  row ${row}  ${from} ${draft ? 'has an unpublished draft redirect (publish or delete it first)' : `already redirects to ${goesTo}`}`,
      )
    }
  }
  if (plan.warnings.length) {
    lines.push('', 'Worth a look:')
    for (const {row, text} of plan.warnings) lines.push(`  row ${row}  ${text}`)
  }
  if (!apply) lines.push('', 'This was a dry run: nothing was written. Add --apply to import.')
  return lines
}

// ---------------------------------------------------------------------------------------------
// The command
// ---------------------------------------------------------------------------------------------

/** Pages, posts and redirects from the dataset, read with the CLI login. */
function readDataset(dataset) {
  // An old API version, so drafts are included: an unpublished redirect for an address still counts.
  const query = `{
    "pages": *[_type in ${JSON.stringify(LINKABLE_TYPES)} && defined(slug.current) && !(_id in path("drafts.**"))]{ _id, "href": ${DOCUMENT_HREF_GROQ} },
    "redirects": *[_type == "redirect"]{ _id, from, permanent, "ref": to.internal._ref, "anchor": to.anchor, "url": to.url }
  }`
  const result = spawnSync(
    'npx',
    ['--no-install', 'sanity', 'documents', 'query', query, '--dataset', dataset, '--api-version', '2024-01-01'],
    {encoding: 'utf8', maxBuffer: 64 * 1024 * 1024},
  )
  if (result.status !== 0) {
    console.error(result.stderr || result.stdout)
    console.error(
      '\nCould not read the dataset. If it says you are not logged in, run `npx sanity login` and try again.',
    )
    process.exit(result.status ?? 1)
  }
  const out = result.stdout
  const data = JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1))
  return {pages: data.pages.filter((page) => page.href), existing: data.redirects}
}

function main() {
  loadProjectEnv()
  const args = process.argv.slice(2)
  const flag = (flagName) => args.includes(`--${flagName}`)
  const siteIndex = args.indexOf('--site')
  const site = siteIndex >= 0 ? args[siteIndex + 1] : undefined
  const file = args.find((arg, index) => !arg.startsWith('--') && args[index - 1] !== '--site')
  if (!file) {
    console.error(
      'Usage: npm run redirects:import -- redirects.csv [--apply] [--update] [--skip-invalid] [--site https://...]',
    )
    process.exit(1)
  }

  const {SANITY_PROJECT_ID: projectId, SANITY_DATASET: dataset} = process.env
  if (!projectId || !dataset) {
    console.error('\nSANITY_PROJECT_ID and SANITY_DATASET must be set (see .env.example).')
    process.exit(1)
  }

  let records
  try {
    records = readRecords(parseCsv(readFileSync(file, 'utf8')))
  } catch (error) {
    console.error(`${file}: ${error.message}`)
    process.exit(1)
  }

  const {pages, existing} = readDataset(dataset)
  const plan = planImport({records, pages, existing, update: flag('update'), site})
  console.log(describeImport(plan, {apply: flag('apply'), update: flag('update')}).join('\n'))
  if (!flag('apply')) return

  if (plan.invalid.length && !flag('skip-invalid')) {
    console.error('\nNothing was imported. Fix the rows above, or add --skip-invalid to import the others.')
    process.exit(1)
  }
  const documents = [...plan.create, ...plan.replace]
  if (!documents.length) {
    console.log('\nNothing to import.')
    return
  }

  mkdirSync('.seed', {recursive: true})
  const output = '.seed/redirects-import.ndjson'
  writeFileSync(output, documents.map((doc) => JSON.stringify(doc)).join('\n') + '\n')
  console.log(`\nImporting ${documents.length} into ${projectId} / ${dataset}...`)
  const result = spawnSync(
    'npx',
    ['--no-install', 'sanity', 'datasets', 'import', output, '--dataset', dataset, '--replace'],
    {stdio: 'inherit'},
  )
  if (result.status !== 0) {
    console.error('\nImport failed. If it says you are not logged in, run `npx sanity login` and try again.')
    process.exit(result.status ?? 1)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
