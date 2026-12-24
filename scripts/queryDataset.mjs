import {spawnSync} from 'node:child_process'

/** Runs a query that returns an object, with the CLI login. An old API version, so drafts are included. */
export function queryDataset(query, dataset) {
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
  return JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1))
}
