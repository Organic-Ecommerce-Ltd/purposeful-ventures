import {describe, expect, it} from 'vitest'
import {mergeEnv} from '../scripts/setup.mjs'

describe('npm run setup writing .env', () => {
  const example = ['# comment', 'SANITY_PROJECT_ID=', 'SANITY_DATASET=production', 'SANITY_API_READ_TOKEN=', ''].join(
    '\n',
  )

  it('fills in the keys that are empty', () => {
    const env = mergeEnv(example, {SANITY_PROJECT_ID: 'abc123', SANITY_API_READ_TOKEN: 'sk-secret'})
    expect(env).toContain('SANITY_PROJECT_ID=abc123\n')
    expect(env).toContain('SANITY_API_READ_TOKEN=sk-secret\n')
  })

  it('keeps values already set, and everything else as it was', () => {
    const env = mergeEnv(example, {SANITY_DATASET: 'staging'})
    expect(env).toBe(example)
  })

  it('adds keys that are missing, before the final newline', () => {
    expect(mergeEnv('OTHER=1\n', {SANITY_PROJECT_ID: 'abc123'})).toBe('OTHER=1\nSANITY_PROJECT_ID=abc123\n')
  })

  it('never writes an empty value over anything', () => {
    expect(mergeEnv('SANITY_API_READ_TOKEN=kept\n', {SANITY_API_READ_TOKEN: undefined})).toBe(
      'SANITY_API_READ_TOKEN=kept\n',
    )
  })
})
