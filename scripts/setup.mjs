/**
 * `npm run setup`: the Sanity account steps, scripted. Log in first with `npx sanity login`.
 *
 *   npm run setup                                  create the Sanity project (or reuse the one in .env)
 *   npm run setup -- --project-id abc123           use a project you already have
 *   npm run setup -- --organization my-org         create the project in an organization
 *   npm run setup -- --site https://x.netlify.app  also allow the live site to read drafts (CORS)
 *   npm run setup -- --dry-run                     show what it would do, and change nothing
 *
 * It creates (or reuses) the project and its `production` dataset, creates a Viewer token, allows the
 * site's origins to read drafts (CORS, with credentials), and writes SANITY_PROJECT_ID, SANITY_DATASET and
 * SANITY_API_READ_TOKEN into .env. Values already in .env are kept, so it is safe to run again. The token is
 * written to .env and never printed.
 */
import {spawnSync} from 'node:child_process'
import {existsSync, readFileSync, writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {loadProjectEnv} from '../sanity/loadProjectEnv.ts'
import {SITE_DEV_ORIGIN, SITE_NAME} from '../sanity/siteConfig.ts'

const DATASET = 'production'

/**
 * `text` (the contents of .env) with `values` filled in: a key that is missing or empty gets its value, a
 * key that already has one keeps it, and everything else (comments, other keys) is left as it is.
 */
export function mergeEnv(text, values) {
  const lines = text.split('\n')
  for (const [key, value] of Object.entries(values)) {
    if (!value) continue
    const index = lines.findIndex((line) => line.startsWith(`${key}=`))
    if (index === -1) lines.splice(lines.at(-1) === '' ? lines.length - 1 : lines.length, 0, `${key}=${value}`)
    else if (lines[index].slice(key.length + 1).trim() === '') lines[index] = `${key}=${value}`
  }
  return lines.join('\n')
}

/** `--name value` from the command line. */
const option = (name) => {
  const index = process.argv.indexOf(`--${name}`)
  return index === -1 ? undefined : process.argv[index + 1]
}

function main() {
  const dryRun = process.argv.includes('--dry-run')
  loadProjectEnv()

  const require = createRequire(import.meta.url)
  const sanityPackage = require.resolve('sanity/package.json')
  const sanityBin = new URL(require(sanityPackage).bin.sanity, pathToFileURL(sanityPackage)).pathname

  /** Runs the Sanity CLI. With `json`, returns its parsed output; the output is never echoed. */
  const sanity = (args, {json = false, describe} = {}) => {
    console.log(`→ ${describe ?? `sanity ${args.join(' ')}`}`)
    if (dryRun) return json ? {} : undefined
    const result = spawnSync(process.execPath, [sanityBin, ...args], {
      stdio: json ? ['inherit', 'pipe', 'inherit'] : 'inherit',
      encoding: 'utf8',
    })
    if (result.status !== 0) return null
    return json ? JSON.parse(result.stdout) : true
  }

  // 1. The project.
  let projectId = option('project-id') ?? process.env.SANITY_PROJECT_ID
  if (projectId) {
    console.log(`Using Sanity project ${projectId}.`)
  } else {
    const organization = option('organization')
    const project = sanity(
      [
        'projects',
        'create',
        SITE_NAME,
        '--dataset',
        DATASET,
        '--dataset-visibility',
        'public',
        '--json',
        '--yes',
        ...(organization ? ['--organization', organization] : []),
      ],
      {json: true, describe: `create the Sanity project "${SITE_NAME}" with a ${DATASET} dataset`},
    )
    if (!project) {
      console.error('\nCould not create the project. Are you logged in? Run `npx sanity login`, then try again.')
      process.exit(1)
    }
    projectId = project.projectId ?? 'NEW_PROJECT_ID'
  }

  // 2. A read token for the server, unless .env already has one.
  let token = process.env.SANITY_API_READ_TOKEN
  if (token) {
    console.log('Keeping the read token already in .env.')
  } else {
    const created = sanity(
      ['tokens', 'create', `${SITE_NAME} website`, '--role', 'viewer', '--json', '--yes', '--project-id', projectId],
      {
        json: true,
        describe: 'create a Viewer token for the website (written to .env, not shown)',
      },
    )
    if (!created) {
      console.error('\nCould not create the token. Create a Viewer token at https://www.sanity.io/manage instead.')
      process.exit(1)
    }
    token = created.token
  }

  // 3. CORS: the site's origins may read drafts in Presentation, which sends credentials.
  const site = option('site')
  for (const origin of [SITE_DEV_ORIGIN, ...(site ? [site.replace(/\/+$/, '')] : [])]) {
    const added = sanity(['cors', 'add', origin, '--credentials', '--yes', '--project-id', projectId])
    if (added === null) console.log(`  (${origin} may already be allowed: see https://www.sanity.io/manage)`)
  }

  // 4. .env, without overwriting anything you have set.
  const values = {
    SANITY_PROJECT_ID: projectId,
    SANITY_DATASET: process.env.SANITY_DATASET || DATASET,
    SANITY_API_READ_TOKEN: token,
  }
  const current = existsSync('.env') ? readFileSync('.env', 'utf8') : readFileSync('.env.example', 'utf8')
  if (dryRun) {
    console.log(`→ write ${Object.keys(values).join(', ')} into .env (keeping values already set)`)
  } else {
    writeFileSync('.env', mergeEnv(current, values))
    console.log('Wrote .env.')
  }

  console.log(`
Next:
  npm run schema:deploy   tell Sanity about the content model
  npm run seed            load the placeholder content (optional)
  npm run dev             the site at ${SITE_DEV_ORIGIN}, the Studio at ${SITE_DEV_ORIGIN}/studio`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
