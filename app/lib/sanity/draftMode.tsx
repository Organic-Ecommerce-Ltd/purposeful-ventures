import {createContext, useCallback, useContext} from 'react'
import type {DataAttributeProps} from './dataAttribute'

/**
 * Draft mode, as the browser sees it: true while an editor is viewing drafts. The server decides
 * (draftMode.server.ts); the root layout provides the answer to the components here.
 */
const DraftModeContext = createContext(false)

export const DraftModeProvider = DraftModeContext.Provider

export function useDraftMode(): boolean {
  return useContext(DraftModeContext)
}

/**
 * How to build a `data-sanity` attribute (see dataAttribute.ts). Provided on the server by
 * app/entry.server.tsx and, for editors, by app/entry.client.tsx from the draft-only code, so the builder
 * never reaches visitors' browsers.
 */
const DataAttributeContext = createContext<((props: DataAttributeProps) => string) | null>(null)

export const DataAttributeProvider = DataAttributeContext.Provider

/**
 * Returns a function that builds `data-sanity` attributes, which is what makes an
 * element click-to-edit in Presentation. Outside draft mode it returns undefined,
 * so production HTML carries no editing metadata.
 *
 * Text rendered straight from a query result is also made clickable by stega; use
 * this for whole regions (page builder blocks, nav items) and non-text fields.
 */
export function useDataAttribute() {
  const draftMode = useDraftMode()
  const build = useContext(DataAttributeContext)
  return useCallback(
    (props: DataAttributeProps): string | undefined => (draftMode && build ? build(props) : undefined),
    [draftMode, build],
  )
}
