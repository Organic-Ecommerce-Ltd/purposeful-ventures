import type {DocumentActionComponent, DocumentActionsContext} from 'sanity'
import {LINKABLE_TYPES} from '../pagePaths'
import {createPublishWithRedirects} from './publishWithRedirects'

/**
 * The document types whose Publish offers redirects: the ones with an address of their own, which is every
 * type links can point to (LINKABLE_TYPES in sanity/pagePaths.ts).
 */
export function withRedirectsOnPublish(
  actions: DocumentActionComponent[],
  context: Pick<DocumentActionsContext, 'schemaType' | 'getClient'>,
): DocumentActionComponent[] {
  if (!(LINKABLE_TYPES as readonly string[]).includes(context.schemaType)) return actions
  return actions.map((action) => (action.action === 'publish' ? createPublishWithRedirects(action, context) : action))
}
