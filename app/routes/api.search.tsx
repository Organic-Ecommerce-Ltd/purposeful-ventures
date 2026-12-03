import type {Route} from './+types/api.search'
import {DIALOG_RESULT_LIMIT, parseSearchParams} from '~/lib/search/params'
import {platformWaitUntil, searchService} from '~/lib/search/service.server'

/**
 * What the search dialog asks as you type (see docs/search.md). Published content only, whoever asks, so the
 * CDN can cache replies briefly; 503 when there has never been an index.
 */
export async function loader({request, context}: Route.LoaderArgs) {
  const {query, type} = parseSearchParams(new URL(request.url).searchParams)
  try {
    const response = await searchService.search({
      query,
      type,
      limit: DIALOG_RESULT_LIMIT,
      offset: 0,
      waitUntil: platformWaitUntil(context),
    })
    return Response.json(response, {headers: {'Cache-Control': 'public, max-age=0, s-maxage=60'}})
  } catch (error) {
    console.error('Search is unavailable', error)
    return Response.json({error: 'unavailable'}, {status: 503, headers: {'Cache-Control': 'no-store'}})
  }
}
