import type {Route} from './+types/robots'
import {buildRobots} from '~/lib/sitemap'

/** /robots.txt: crawlers may index the site, but not the Studio or the draft-mode handshake. */
export function loader({request}: Route.LoaderArgs) {
  return new Response(buildRobots(new URL(request.url).origin), {
    headers: {'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600'},
  })
}
