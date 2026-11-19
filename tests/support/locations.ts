import {concat, concatMap, defer, filter, firstValueFrom, from, isObservable, of, Subject, throwError} from 'rxjs'
import type {DocumentLocationResolver, DocumentLocationsState} from 'sanity/presentation'
import {locations} from '../../sanity/presentation/resolve'
import {groq} from './groq'
import {memorySource, type Document} from './memorySource'

type Perspective = 'published' | 'drafts' | string[]
type ListenQuery = {fetch: string; listen: string}
type ListenQueryOptions = {perspective?: Perspective; variant?: string; tag?: string; throttleTime?: number}
type LocationParams = Parameters<DocumentLocationResolver>[0]
type StudioDocumentStore = Parameters<DocumentLocationResolver>[1]['documentStore']

/** What the document store was asked: the query, its params and its options. */
export interface ListenQueryCall {
  query: ListenQuery
  params: Record<string, unknown>
  options: ListenQueryOptions
}

/**
 * The one method of the Studio's document store that location resolvers use, `listenQuery`, over documents
 * in memory: it answers once, then again whenever a document its `listen` filter matches changes (see
 * `change`). `failures` makes the first attempts fail, as a dropped connection does.
 */
export function fakeDocumentStore(initial: readonly Document[], {failures = 0} = {}) {
  let dataset = [...initial]
  let attempts = 0
  const changed = new Subject<Document>()
  const calls: ListenQueryCall[] = []

  const documentStore = {
    listenQuery: (query: ListenQuery, params: Record<string, unknown>, options: ListenQueryOptions) => {
      calls.push({query, params, options})
      // Perspective stacks are reduced to the two the memory source knows: published, or drafts over published.
      const perspective = Array.isArray(options.perspective)
        ? options.perspective.length === 1 && options.perspective[0] === 'published'
          ? 'published'
          : 'drafts'
        : (options.perspective ?? 'drafts')
      const fetch = () =>
        from(
          memorySource(dataset, {stega: 'never'})
            .query(query.fetch, params, {perspective: perspective as 'drafts', draft: false})
            .then((response) => response.data),
        )
      const matches = (doc: Document) => from(groq<boolean>([doc], `count(${query.listen}) > 0`, params))

      return defer(() =>
        attempts++ < failures
          ? throwError(() => new Error('Network down'))
          : concat(fetch(), changed.pipe(concatMap((doc) => matches(doc).pipe(filter(Boolean), concatMap(fetch))))),
      )
    },
  }

  return {
    calls,
    documentStore: documentStore as unknown as StudioDocumentStore,
    /** Saves a document, as an editor would, and lets every listener whose filter matches it know. */
    change(doc: Document) {
      dataset = [...dataset.filter((existing) => existing._id !== doc._id), doc]
      changed.next(doc)
    },
  }
}

/** The document a resolver is asked about, as Presentation asks: by id and type, in a perspective. */
export const locationParams = ({
  id,
  type,
  perspectiveStack = ['drafts'],
  variant,
}: {
  id: string
  type: string
  perspectiveStack?: string[]
  variant?: string
}): LocationParams => ({id, type, version: undefined, perspectiveStack, variant})

/** Every state the resolver gives for a document, as they arrive. */
export function watchLocations(store: ReturnType<typeof fakeDocumentStore>, params: LocationParams) {
  const result = locations(params, {documentStore: store.documentStore})
  const states: Array<DocumentLocationsState | null | undefined> = []
  const subscription = (isObservable(result) ? result : of(result)).subscribe((state) => states.push(state))
  return {states, stop: () => subscription.unsubscribe()}
}

/**
 * Where Presentation says a document is shown on the site (the "Used on N pages" banner): the resolver's
 * first answer, worked out from documents in memory.
 */
export async function locate(
  dataset: readonly Document[],
  {failures, ...params}: Parameters<typeof locationParams>[0] & {failures?: number},
): Promise<{state: DocumentLocationsState | null | undefined; calls: ListenQueryCall[]}> {
  const store = fakeDocumentStore(dataset, {failures})
  const result = locations(locationParams(params), {documentStore: store.documentStore})
  return {state: isObservable(result) ? await firstValueFrom(result) : result, calls: store.calls}
}
