import {evaluate, parse} from 'groq-js'
import type {SanityClient} from 'sanity'
import type {Document} from './memorySource'

/** Runs GROQ against documents held in memory. */
export async function groq<Result = unknown>(
  dataset: readonly Document[],
  query: string,
  params: Record<string, unknown> = {},
): Promise<Result> {
  const value = await evaluate(parse(query, {params}), {dataset: [...dataset], params})
  return (await value.get()) as Result
}

/** The slice of a Studio client the page-hierarchy helpers use, answered from memory. */
export function fakeClient(dataset: readonly Document[]): SanityClient {
  const client = {
    // The Studio's client is configured per call (perspective, CDN): one dataset is all there is here.
    withConfig: () => client,
    fetch: (query: string, params?: Record<string, unknown>) => groq(dataset, query, params),
  }
  return client as unknown as SanityClient
}

/** What a client that records its writes tells a test. */
export interface Recording {
  /** The documents written, in order. */
  writes: Document[]
  /** Everything that happened, in order: `fetch`, `write`, or what a test adds with `events.push`. */
  events: string[]
  /** How many queries were asked. */
  fetches: () => number
}

/**
 * A Studio client over documents in memory that also records what is written through a transaction. `fail`
 * makes the write throw, as a client without permission does; `failFetch` makes queries throw.
 */
export function recordingClient(
  dataset: readonly Document[],
  {fail = false, failFetch = false}: {fail?: boolean; failFetch?: boolean} = {},
): SanityClient & Recording {
  const recording: Recording = {
    writes: [],
    events: [],
    fetches: () => recording.events.filter((e) => e === 'fetch').length,
  }
  const client = {
    ...recording,
    withConfig: () => client,
    fetch: async (query: string, params?: Record<string, unknown>) => {
      recording.events.push('fetch')
      if (failFetch) throw new Error('Network down')
      return groq(dataset, query, params)
    },
    transaction: () => {
      const operations: Document[] = []
      const transaction = {
        createIfNotExists: (document: Document) => {
          operations.push(document)
          return transaction
        },
        commit: async () => {
          if (fail) throw new Error('Insufficient permissions')
          recording.events.push('write')
          recording.writes.push(...operations)
        },
      }
      return transaction
    },
  }
  // The recording's arrays are shared, so a test reads them from the client.
  return Object.assign(client, {writes: recording.writes, events: recording.events}) as unknown as SanityClient &
    Recording
}
