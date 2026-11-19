import {redirect} from 'react-router'
import type {Route} from './+types/api.draft-mode.disable'
import {localPathOr} from '../../sanity/linkRule'
import {disableDraftMode} from '~/lib/sanity/draftMode.server'

export async function loader({request}: Route.LoaderArgs) {
  const requested = new URL(request.url).searchParams.get('redirect')

  // Only ever redirect to a path on this site.
  return redirect(localPathOr(requested), {
    status: 307,
    headers: await disableDraftMode(request),
  })
}
