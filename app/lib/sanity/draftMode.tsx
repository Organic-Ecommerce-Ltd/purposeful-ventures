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
 * How to build a `data-sanity` attribute: provided by entry.server.tsx and, for editors only, entry.client.tsx,
 * so the builder never reaches visitors' browsers.
 */
const DataAttributeContext = createContext<((props: DataAttributeProps) => string) | null>(null)

export const DataAttributeProvider = DataAttributeContext.Provider

/**
 * Builds `data-sanity` attributes in draft mode, else undefined, so production HTML has no editing metadata.
 * Stega already covers rendered text: use this for whole regions and non-text fields.
 */
export function useDataAttribute() {
  const draftMode = useDraftMode()
  const build = useContext(DataAttributeContext)
  return useCallback(
    (props: DataAttributeProps): string | undefined => (draftMode && build ? build(props) : undefined),
    [draftMode, build],
  )
}
