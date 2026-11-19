import {PassThrough} from 'node:stream'
import {createReadableStreamFromReadable} from '@react-router/node'
import {isbot} from 'isbot'
import type {RenderToPipeableStreamOptions} from 'react-dom/server'
import {renderToPipeableStream} from 'react-dom/server'
import type {EntryContext, RouterContextProvider} from 'react-router'
import {ServerRouter} from 'react-router'
// Validates the environment when the server starts, so a misconfigured deploy fails
// loudly with a clear message instead of on the first query.
import '~/lib/sanity/env.server'
import {NonceProvider} from '~/lib/nonce'
import {buildDataAttribute} from '~/lib/sanity/dataAttribute'
import {DataAttributeProvider} from '~/lib/sanity/draftMode'
import {getNonce} from '~/lib/security.server'

export const streamTimeout = 5_000

export default function handleRequest(
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  routerContext: EntryContext,
  loadContext: RouterContextProvider,
) {
  // Headers are set by the root route's middleware: security (app/lib/security.server.ts) and draft
  // mode's cache rules (app/lib/sanity/draftMode.server.ts). Inline scripts carry the request's nonce.
  const nonce = getNonce(loadContext)

  // https://httpwg.org/specs/rfc9110.html#HEAD
  if (request.method.toUpperCase() === 'HEAD') {
    return new Response(null, {status: responseStatusCode, headers: responseHeaders})
  }

  return new Promise<Response>((resolve, reject) => {
    let shellRendered = false
    const userAgent = request.headers.get('user-agent')

    // Crawlers wait for the whole document; browsers get the shell as soon as it is ready.
    const readyOption: keyof RenderToPipeableStreamOptions =
      (userAgent && isbot(userAgent)) || routerContext.isSpaMode ? 'onAllReady' : 'onShellReady'

    const app = (
      <NonceProvider value={nonce}>
        {/* The server builds data-sanity attributes for draft mode; visitors' browsers never get the code. */}
        <DataAttributeProvider value={buildDataAttribute}>
          <ServerRouter context={routerContext} url={request.url} nonce={nonce} />
        </DataAttributeProvider>
      </NonceProvider>
    )

    const {pipe, abort} = renderToPipeableStream(app, {
      nonce,
      [readyOption]() {
        shellRendered = true
        const body = new PassThrough()
        const stream = createReadableStreamFromReadable(body)

        responseHeaders.set('Content-Type', 'text/html')

        resolve(new Response(stream, {headers: responseHeaders, status: responseStatusCode}))
        pipe(body)
      },
      onShellError(error: unknown) {
        reject(error)
      },
      onError(error: unknown) {
        responseStatusCode = 500
        // Log errors after the shell rendered; errors before it reject above.
        if (shellRendered) console.error(error)
      },
    })

    // Abort pending rendering after the timeout; the extra second lets React flush errors.
    setTimeout(abort, streamTimeout + 1000)
  })
}
