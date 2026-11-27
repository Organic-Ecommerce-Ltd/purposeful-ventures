import {visionTool} from '@sanity/vision'
import {defineConfig} from 'sanity'
import {presentationTool} from 'sanity/presentation'
import {structureTool} from 'sanity/structure'
import {media as mediaLibrary} from 'sanity-plugin-media'
import {withRedirectsOnPublish} from './sanity/actions'
import {OpenInPresentation} from './sanity/components/OpenInPresentation'
import {StudioLayout} from './sanity/components/StudioLayout'
import {LINKABLE_TYPES} from './sanity/pagePaths'
import {getPublicEnv} from './sanity/env'
import {resolve} from './sanity/presentation/resolve'
import {schemaTypes} from './sanity/schemaTypes'
import {DRAFT_MODE_PATHS, SINGLETON_TYPES, SITE_DEV_ORIGIN, SITE_NAME} from './sanity/siteConfig'
import {defaultDocumentNode, structure} from './sanity/structure'

const {projectId, dataset, previewUrl} = getPublicEnv()

const BLOCKED_SINGLETON_ACTIONS = new Set(['unpublish', 'delete', 'duplicate'])

export default defineConfig({
  name: 'default',
  title: SITE_NAME,
  projectId,
  dataset,
  // The Studio is served at /studio by `sanity build` (see `project.basePath` in
  // sanity.cli.ts), so no `basePath` is set here: the two would be joined.

  plugins: [
    structureTool({structure, defaultDocumentNode}),
    presentationTool({
      resolve,
      previewUrl: {
        // The site as the Studio should load it. In production the Studio is served from
        // the same origin as the site, so the Studio's own origin is the right default.
        initial: previewUrl ?? (typeof location === 'undefined' ? SITE_DEV_ORIGIN : location.origin),
        previewMode: {
          enable: DRAFT_MODE_PATHS.enable,
          disable: DRAFT_MODE_PATHS.disable,
        },
      },
    }),
    visionTool(),
    // The Media library: browse, tag and describe every image, with alt text saved on the image itself. A block
    // uses that alt text unless its own is filled in (`responsiveImageFragment`).
    mediaLibrary(),
  ],

  schema: {types: schemaTypes},

  // Fixes to the Studio's own styling (see the component).
  studio: {components: {layout: StudioLayout}},

  document: {
    // "Open in Presentation" beside the title of anything with an address. This is the Studio's one slot in the
    // document header; it is named for language pickers, but takes any component.
    unstable_languageFilter: (prev, {schemaType}) =>
      (LINKABLE_TYPES as readonly string[]).includes(schemaType) ? [...prev, OpenInPresentation] : prev,
    newDocumentOptions: (prev, {creationContext}) =>
      creationContext.type === 'global' ? prev.filter(({templateId}) => !SINGLETON_TYPES.has(templateId)) : prev,
    actions: (prev, context) =>
      SINGLETON_TYPES.has(context.schemaType)
        ? prev.filter(({action}) => !action || !BLOCKED_SINGLETON_ACTIONS.has(action))
        : // Publishing a page or post whose address changes offers to redirect the old one.
          withRedirectsOnPublish(prev, context),
  },
})
