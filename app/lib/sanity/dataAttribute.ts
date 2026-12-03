import {createDataAttribute, type CreateDataAttributeProps} from '@sanity/visual-editing/create-data-attribute'
import {STUDIO_BASE_PATH} from '../../../sanity/siteConfig'

export type DataAttributeProps = Required<Pick<CreateDataAttributeProps, 'id' | 'type'>> & {path?: string}

/**
 * Builds a `data-sanity` attribute, which makes an element click-to-edit. Only the server and live.tsx import it,
 * passing it down via `DataAttributeProvider`, so it never reaches visitors' browsers.
 */
export function buildDataAttribute({id, type, path}: DataAttributeProps): string {
  return createDataAttribute({id, type, path: path ?? '', baseUrl: STUDIO_BASE_PATH}).toString()
}
