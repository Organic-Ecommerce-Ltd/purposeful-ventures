import {createClient} from '@sanity/client'
import {getPublicEnv} from '../../../sanity/env'
import {STUDIO_BASE_PATH} from '../../../sanity/siteConfig'

const {projectId, dataset, apiVersion} = getPublicEnv()

/**
 * Browser-safe client: public values only, no token. The server adds the read
 * token in `content.server.ts`. Stega is off here; draft mode switches it on per
 * query (server) or via `useLiveMode` (browser, see `draftClient`).
 *
 * `studioUrl` is where stega's "open in Studio" links and `data-sanity` attributes point.
 */
export const client = createClient({
  projectId,
  dataset,
  apiVersion,
  useCdn: true,
  perspective: 'published',
  stega: {enabled: false, studioUrl: STUDIO_BASE_PATH},
  // Tags every request as 'website.*' in Sanity's API request logs, so the site's traffic is easy to tell apart.
  requestTagPrefix: 'website',
})

/**
 * The same client as editors see it in Presentation: draft content, uncached, with stega on so live
 * results carry the same click-to-edit markers as the server-rendered ones.
 */
export const draftClient = client.withConfig({
  perspective: 'drafts',
  useCdn: false,
  stega: {enabled: true, studioUrl: STUDIO_BASE_PATH},
})
