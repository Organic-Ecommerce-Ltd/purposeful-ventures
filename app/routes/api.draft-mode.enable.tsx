import {validatePreviewUrl} from '@sanity/preview-url-secret'
import {redirect} from 'react-router'
import type {Route} from './+types/api.draft-mode.enable'
import {localPathOr} from '../../sanity/linkRule'
import {client} from '~/lib/sanity/client'
import {enableDraftMode} from '~/lib/sanity/draftMode.server'
import {serverEnv} from '~/lib/sanity/env.server'

/**
 * The Presentation handshake. Studio loads this URL with a one-time secret; if the
 * secret checks out we turn draft mode on and send the iframe on to the page.
 */
export async function loader({request}: Route.LoaderArgs) {
  const clientWithToken = client.withConfig({token: serverEnv.readToken, useCdn: false})

  const {isValid, redirectTo, studioPreviewPerspective} = await validatePreviewUrl(clientWithToken, request.url)

  if (!isValid) return new Response('Invalid or expired preview link', {status: 401})

  // Only ever redirect to a path on this site.
  return redirect(localPathOr(redirectTo), {
    status: 307,
    headers: await enableDraftMode(request, studioPreviewPerspective),
  })
}
