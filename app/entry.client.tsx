import {startTransition, StrictMode} from 'react'
import {hydrateRoot} from 'react-dom/client'
import {HydratedRouter} from 'react-router/dom'
import {LiveModeContext, type LiveMode} from './lib/sanity/content'
import {DataAttributeProvider} from './lib/sanity/draftMode'

/**
 * React Router's default client entry, except that a draft-mode page (`<html data-draft-mode>`) loads the
 * live-preview code before hydrating, so visitors never download it.
 */
async function hydrate() {
  const live: LiveMode | null = document.documentElement.hasAttribute('data-draft-mode')
    ? (await import('./lib/sanity/live')).liveMode
    : null

  startTransition(() => {
    hydrateRoot(
      document,
      <StrictMode>
        <LiveModeContext.Provider value={live}>
          <DataAttributeProvider value={live?.buildDataAttribute ?? null}>
            <HydratedRouter />
          </DataAttributeProvider>
        </LiveModeContext.Provider>
      </StrictMode>,
    )
  })
}

hydrate()
