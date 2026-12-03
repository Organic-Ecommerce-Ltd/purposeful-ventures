/**
 * Public environment for the app, Studio and CLI: `process.env` first, then values Vite `define`s at build time for
 * browsers. The read token is server-only, so it lives in app/lib/sanity/env.server.ts instead.
 */

import {API_VERSION, SITE_DEV_ORIGIN} from './siteConfig.ts'

export const PUBLIC_ENV_KEYS = [
  'SANITY_PROJECT_ID',
  'SANITY_DATASET',
  'SANITY_API_VERSION',
  'SANITY_STUDIO_PREVIEW_URL',
] as const

export type PublicEnvKey = (typeof PUBLIC_ENV_KEYS)[number]
type EnvSource = Partial<Record<string, string | undefined>>

declare const __SANITY_PUBLIC_ENV__: Partial<Record<PublicEnvKey, string>> | undefined

export class EnvError extends Error {
  readonly problems: string[]

  constructor(problems: string[]) {
    super(
      [
        'Invalid environment configuration:',
        ...problems.map((problem) => `  - ${problem}`),
        '',
        'Copy .env.example to .env and fill in the values (see README.md, "Environment").',
      ].join('\n'),
    )
    this.name = 'EnvError'
    this.problems = problems
  }
}

/** Picks the public keys out of an env object, for injecting into browser bundles. */
export function pickPublicEnv(source: EnvSource): Partial<Record<PublicEnvKey, string>> {
  const picked: Partial<Record<PublicEnvKey, string>> = {}
  for (const key of PUBLIC_ENV_KEYS) {
    const value = source[key]
    if (value) picked[key] = value
  }
  return picked
}

function read(key: PublicEnvKey): string | undefined {
  const fromProcess = typeof process !== 'undefined' ? process.env?.[key] : undefined
  if (fromProcess) return fromProcess
  return typeof __SANITY_PUBLIC_ENV__ !== 'undefined' ? __SANITY_PUBLIC_ENV__?.[key] : undefined
}

export interface PublicEnv {
  projectId: string
  dataset: string
  apiVersion: string
  /** Origin the Studio should load for previews. Falls back to the Studio's own origin. */
  previewUrl: string | undefined
}

/** Reads and validates the public env, throwing one `EnvError` listing every problem. */
export function getPublicEnv(): PublicEnv {
  const problems: string[] = []

  const projectId = read('SANITY_PROJECT_ID')
  if (!projectId) {
    problems.push('SANITY_PROJECT_ID is not set (find it at https://www.sanity.io/manage).')
  } else if (!/^[a-z0-9-]+$/.test(projectId)) {
    problems.push(`SANITY_PROJECT_ID "${projectId}" is not valid (lowercase letters, numbers and dashes only).`)
  }

  const dataset = read('SANITY_DATASET')
  if (!dataset) {
    problems.push('SANITY_DATASET is not set (for example "production").')
  } else if (!/^[a-z0-9][a-z0-9_-]*$/.test(dataset)) {
    problems.push(`SANITY_DATASET "${dataset}" is not valid (lowercase letters, numbers, _ and -).`)
  }

  const apiVersion = read('SANITY_API_VERSION') ?? API_VERSION
  if (!/^(v?\d{4}-\d{2}-\d{2}|vX|X)$/.test(apiVersion)) {
    problems.push(`SANITY_API_VERSION "${apiVersion}" must be a date like ${API_VERSION}.`)
  }

  const previewUrl = read('SANITY_STUDIO_PREVIEW_URL')
  if (previewUrl) {
    try {
      new URL(previewUrl)
    } catch {
      problems.push(`SANITY_STUDIO_PREVIEW_URL "${previewUrl}" must be an absolute URL, e.g. ${SITE_DEV_ORIGIN}.`)
    }
  }

  if (problems.length > 0) throw new EnvError(problems)

  return {
    projectId: projectId!,
    dataset: dataset!,
    apiVersion,
    previewUrl: previewUrl?.replace(/\/+$/, ''),
  }
}
