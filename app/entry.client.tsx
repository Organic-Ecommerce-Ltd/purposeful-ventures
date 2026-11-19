import {startTransition, StrictMode} from 'react'
import {hydrateRoot} from 'react-dom/client'
import {HydratedRouter} from 'react-router/dom'
import {LiveModeContext, type LiveMode} from './lib/sanity/content'
import {DataAttributeProvider} from './lib/sanity/draftMode'

/**
 * React Router's default client entry, plus one thing: on a draft-mode page (the root layout marks
 * <html data-draft-mode>), the live-preview code is loaded before hydrating and provided to the app.
 * Visitors never download it.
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
