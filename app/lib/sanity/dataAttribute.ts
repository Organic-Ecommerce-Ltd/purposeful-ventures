import {createDataAttribute, type CreateDataAttributeProps} from '@sanity/visual-editing/create-data-attribute'
import {STUDIO_BASE_PATH} from '../../../sanity/siteConfig'

export type DataAttributeProps = Required<Pick<CreateDataAttributeProps, 'id' | 'type'>> & {path?: string}

/**
 * Builds a `data-sanity` attribute: what makes an element click-to-edit in Presentation.
 *
 * Only the server (app/entry.server.tsx) and the draft-mode code (live.tsx) import this, and they hand it
 * to components through `DataAttributeProvider` (draftMode.tsx). That keeps the code behind it out of
 * visitors' browsers, which never need it.
 */
export function buildDataAttribute({id, type, path}: DataAttributeProps): string {
  return createDataAttribute({id, type, path: path ?? '', baseUrl: STUDIO_BASE_PATH}).toString()
}
