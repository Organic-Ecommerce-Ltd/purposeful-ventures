import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {BlobsServer} from '@netlify/blobs/server'
import {afterAll, beforeAll, describe, expect, it} from 'vitest'
import {netlifySnapshots} from '../app/lib/search/service.server'

/**
 * The real Netlify Blobs connection, against the local Blobs server that @netlify/blobs ships for tests, with the
 * environment set the way Netlify sets it for a function.
 */
describe('saved indexes in Netlify Blobs', () => {
  let server: BlobsServer
  beforeAll(async () => {
    server = new BlobsServer({directory: mkdtempSync(join(tmpdir(), 'blobs-')), token: 'test-token'})
    const {port} = await server.start()
    process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(
      JSON.stringify({
        apiURL: `http://localhost:${port}`,
        token: 'test-token',
        siteID: 'test-site',
        deployID: 'deploy1',
      }),
    ).toString('base64')
  })
  afterAll(async () => {
    delete process.env.NETLIFY_BLOBS_CONTEXT
    await server.stop()
  })

  it('is off where there is no Blobs environment', () => {
    const saved = process.env.NETLIFY_BLOBS_CONTEXT
    delete process.env.NETLIFY_BLOBS_CONTEXT
    expect(netlifySnapshots()).toBeUndefined()
    process.env.NETLIFY_BLOBS_CONTEXT = saved
  })

  it('saves an index with its stamp, and reads both back', async () => {
    const store = netlifySnapshots()
    expect(store).toBeDefined()
    expect(await store?.read()).toBeNull()
    expect(await store?.stampOf()).toBeNull()
    const data = new Uint8Array([1, 2, 3, 250])
    await store?.write('{"count":3}', data)
    expect(await store?.stampOf()).toBe('{"count":3}')
    const read = await store?.read()
    expect(read?.stamp).toBe('{"count":3}')
    expect([...(read?.data ?? [])]).toEqual([1, 2, 3, 250])
  })
})
