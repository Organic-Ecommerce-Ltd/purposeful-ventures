import {describe, expect, it} from 'vitest'
import * as queries from '../app/lib/sanity/queries'

/**
 * Sanity refuses a query whose request body is over 300 KB, and every page using it fails. The page builder's
 * fragments multiply (every block, every global block), so a small change to a shared fragment can grow a query
 * by tens of kilobytes. Keep well under the limit.
 */
const LIMIT = 300 * 1024
const MARGIN = 0.6

describe('every query', () => {
  it.each(Object.entries(queries).filter(([, query]) => typeof query === 'string'))(
    '%s stays well under Sanity’s 300 KB limit',
    (_, query) => {
      const body = JSON.stringify({query, params: {}})
      expect(body.length).toBeLessThan(LIMIT * MARGIN)
    },
  )
})
