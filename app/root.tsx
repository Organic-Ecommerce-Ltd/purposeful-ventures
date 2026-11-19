import {stegaClean} from '@sanity/client/stega'
import type {ReactNode} from 'react'
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useRouteLoaderData,
  type ShouldRevalidateFunction,
} from 'react-router'
import interTightLatin from '@fontsource-variable/inter-tight/files/inter-tight-latin-wght-normal.woff2?url'
import instrumentSerifItalicLatin from '@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2?url'
import type {Route} from './+types/root'
import './app.css'
import {SITE_NAME} from '../sanity/siteConfig'
import {Container} from './components/Container'
import {SiteFooter} from './components/SiteFooter'
import {SiteHeader} from './components/SiteHeader'
import {LiveModeOverlay, useContent} from './lib/sanity/content'
import {loadContent} from './lib/sanity/content.server'
import {draftModeMiddleware, getDraftMode} from './lib/sanity/draftMode.server'
import {DraftModeProvider} from './lib/sanity/draftMode'
import {useNonce} from './lib/nonce'
import {getNonce, securityMiddleware} from './lib/security.server'
import {SITE_SETTINGS_QUERY} from './lib/sanity/queries'
import type {SiteInfo} from './lib/seo'

export const links: Route.LinksFunction = () => [
  {rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml'},
  // Static files (public/), so these common automatic requests never reach the server.
  {rel: 'apple-touch-icon', href: '/apple-touch-icon.png'},
  // The typefaces above the fold, preloaded so the browser fetches them with the HTML instead of waiting
  // for the stylesheet. They are the same files app.css uses (Vite gives both the same hashed URL). The
  // italic serif is the headlines' emphasis: arriving late, it would reflow the text around it.
  {rel: 'preload', as: 'font', type: 'font/woff2', href: interTightLatin, crossOrigin: 'anonymous'},
  {rel: 'preload', as: 'font', type: 'font/woff2', href: instrumentSerifItalicLatin, crossOrigin: 'anonymous'},
]

// Every request: security headers and the nonce (app/lib/security.server.ts), then the draft-mode decision
// and its cache rules (app/lib/sanity/draftMode.server.ts).
export const middleware: Route.MiddlewareFunction[] = [securityMiddleware, draftModeMiddleware]

export async function loader({context, url}: Route.LoaderArgs) {
  const settings = await loadContent(context, SITE_SETTINGS_QUERY)

  // What every route's <head> needs. In draft mode the title carries stega, which must never reach
  // <head>, so it is cleaned here, once. `origin` is where the site is served from: canonical URLs
  // are built on it.
  const site: SiteInfo = {
    siteTitle: stegaClean(settings.initial.data?.title) ?? undefined,
    origin: url.origin,
    sameAs: stegaClean(settings.initial.data?.footer?.socialLinks ?? [])
      .map((link) => link.url)
      .filter((url): url is string => Boolean(url)),
    locations: stegaClean(settings.initial.data?.footer?.locations ?? []).filter(Boolean),
  }

  // The nonce goes to the browser too, so the scripts it renders during hydration match the server's.
  return {draftMode: getDraftMode(context).enabled, settings, site, nonce: getNonce(context)}
}

/**
 * Site settings are the same on every page, so a client-side navigation doesn't fetch them again: only
 * the new page's loader runs. They are refetched when the current URL is revalidated (Presentation's
 * refresh button does that) or after a form submission. In draft mode they update live anyway.
 */
export const shouldRevalidate: ShouldRevalidateFunction = ({
  currentUrl,
  nextUrl,
  formMethod,
  defaultShouldRevalidate,
}) => {
  const sameUrl = currentUrl.pathname === nextUrl.pathname && currentUrl.search === nextUrl.search
  return sameUrl || (formMethod && formMethod !== 'GET') ? defaultShouldRevalidate : false
}

export const meta: Route.MetaFunction = ({loaderData}) => [{title: loaderData?.site.siteTitle ?? SITE_NAME}]

type RootData = Route.ComponentProps['loaderData']

/**
 * Site chrome. It lives in `Layout` (not `App`) so the header and footer also wrap
 * error pages such as the 404.
 */
function Chrome({data, children}: {data: RootData; children: ReactNode}) {
  const site = useContent(data.settings)

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-ink focus:px-4 focus:py-2 focus:text-paper"
      >
        Skip to content
      </a>
      <SiteHeader site={site} />
      <main id="main">{children}</main>
      <SiteFooter site={site} />
      <LiveModeOverlay />
    </>
  )
}

export function Layout({children}: {children: ReactNode}) {
  const data = useRouteLoaderData<typeof loader>('root')
  // On the server the nonce always comes from entry.server.tsx (even on an error page); in the browser
  // from the root loader's data.
  const nonce = useNonce() ?? data?.nonce

  return (
    // `data-draft-mode` tells app/entry.client.tsx to load the live-preview code before hydrating.
    <html lang="en" data-draft-mode={data?.draftMode ? '' : undefined}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body>
        <DraftModeProvider value={data?.draftMode ?? false}>
          {data ? <Chrome data={data}>{children}</Chrome> : <main id="main">{children}</main>}
        </DraftModeProvider>
        <ScrollRestoration nonce={nonce} />
        <Scripts nonce={nonce} />
      </body>
    </html>
  )
}

export default function App() {
  return <Outlet />
}

export function ErrorBoundary({error}: Route.ErrorBoundaryProps) {
  let status = 500
  let heading = 'Something went wrong'
  let details = 'An unexpected error occurred. Please try again.'
  let stack: string | undefined

  if (isRouteErrorResponse(error)) {
    status = error.status
    if (error.status === 404) {
      heading = 'Page not found'
      details = 'The page you were looking for doesn’t exist, or has moved.'
    } else {
      details = error.statusText || details
    }
  } else if (error instanceof Error) {
    // Configuration errors (missing env vars) explain how to fix themselves, so show them
    // in development; in production keep the message generic.
    if (import.meta.env.DEV) {
      details = error.message
      stack = error.stack
    }
  }

  return (
    <section className="bg-paper py-28 text-ink md:py-40">
      <Container>
        <p className="mb-6 text-sm font-semibold uppercase tracking-[0.22em]">Error {status}</p>
        <h1 className="mb-8 text-balance text-[clamp(3rem,11vw,10rem)] font-black uppercase leading-[0.88] tracking-[-0.045em]">
          {heading}
        </h1>
        <p className="max-w-2xl whitespace-pre-line text-xl">{details}</p>
        <a
          href="/"
          className="mt-10 inline-flex rounded-full bg-ink px-6 py-3 text-sm font-semibold uppercase tracking-[0.14em] text-paper hover:bg-accent hover:text-ink"
        >
          Back to home
        </a>
        {stack ? (
          <pre className="mt-10 w-full overflow-x-auto bg-ink p-4 text-xs text-paper">
            <code>{stack}</code>
          </pre>
        ) : null}
      </Container>
    </section>
  )
}
