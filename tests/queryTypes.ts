/**
 * Type-level check (`npm run typecheck`): a query whose text TypeGen couldn't read quietly types as `any`.
 * The error names the query; run `npm run typegen`, and keep the query's GROQ literal.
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
