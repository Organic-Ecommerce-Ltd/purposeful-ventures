/**
 * Type-level check, run by `npm run typecheck` (it has no runtime behaviour).
 *
 * The content module infers a query's result type from the query itself: TypeGen writes the result
 * type into sanity.types.ts under the query's text, and `ClientReturn<typeof QUERY>` looks it up. If the
 * text TypeGen saw ever differs from the text that runs (an interpolation it can't read, a stale
 * sanity.types.ts), the lookup quietly becomes `any` and routes lose their types without an error.
 *
 * This checks every query exported from queries.ts, including ones added later. If it fails, the error
 * names the query whose type is missing: run `npm run typegen`.
 */
import type {ClientReturn} from '@sanity/client'
import type * as queries from '../app/lib/sanity/queries'

type IsAny<T> = 0 extends 1 & T ? true : false

/** The names of the queries whose result type is `any`. */
type Untyped = {
  [Name in keyof typeof queries]: IsAny<ClientReturn<(typeof queries)[Name]>> extends true ? Name : never
}[keyof typeof queries]

type MustBeNever<T extends never> = T

export type EveryQueryIsTyped = MustBeNever<Untyped>
