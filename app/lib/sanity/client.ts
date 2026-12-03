import {createClient} from '@sanity/client'
import {getPublicEnv} from '../../../sanity/env'
import {STUDIO_BASE_PATH} from '../../../sanity/siteConfig'

const {projectId, dataset, apiVersion} = getPublicEnv()

/**
 * Browser-safe client: public values, no token (content.server.ts adds it). Stega is off; draft mode turns it on.
 * `studioUrl` is where click-to-edit links and `data-sanity` attributes point.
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
