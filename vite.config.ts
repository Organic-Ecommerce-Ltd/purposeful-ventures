import netlifyReactRouter from '@netlify/vite-plugin-react-router'
import {reactRouter} from '@react-router/dev/vite'
import tailwindcss from '@tailwindcss/vite'
import {defineConfig} from 'vite'
import {pickPublicEnv} from './sanity/env.ts'
import {loadProjectEnv} from './sanity/loadProjectEnv.ts'
import {STUDIO_BASE_PATH, STUDIO_DEV_PORT} from './sanity/siteConfig.ts'

export default defineConfig(() => {
  // The same env files the Sanity CLI and the seed script read; real environment variables win.
  loadProjectEnv()

  return {
    plugins: [
      tailwindcss(),
      reactRouter(),
      // The Studio is static files (built by `sanity build`), so the server function never needs to answer
      // for it: Netlify serves them, and netlify.toml rewrites deep links to the Studio's HTML shell.
      netlifyReactRouter({excludedPaths: [STUDIO_BASE_PATH, `${STUDIO_BASE_PATH}/*`]}),
      {
        // The Studio dev server 404s on the bare /studio, so send people to /studio/.
        name: 'studio-trailing-slash',
        apply: 'serve',
        configureServer(server) {
          server.middlewares.use((request, response, next) => {
            const [path, query] = (request.url ?? '').split('?')
            if (path !== STUDIO_BASE_PATH) return next()
            response.writeHead(302, {Location: `${STUDIO_BASE_PATH}/${query ? `?${query}` : ''}`})
            response.end()
          })
        },
      },
    ],
    resolve: {tsconfigPaths: true},
    server: {
      // In development the Studio runs as its own `sanity dev` server (scripts/dev.mjs starts
      // it, on the port in sanity.cli.ts) and is proxied here, so it is reachable at
      // http://localhost:5173/studio, the same origin as the site. In production `sanity build`
      // serves it from /studio instead.
      proxy: {
        [STUDIO_BASE_PATH]: {
          target: `http://localhost:${STUDIO_DEV_PORT}`,
          ws: true, // the Studio's hot reload
          configure: (proxy) => {
            proxy.on('error', (_error, _request, response) => {
              // `response` is a Socket for websocket upgrades; only answer real HTTP requests.
              if ('writeHead' in response && !response.headersSent) {
                response.writeHead(503, {'Content-Type': 'text/plain'})
                response.end(
                  `The Studio dev server isn't running on port ${STUDIO_DEV_PORT}.\nStart it with \`npm run dev\` (site + Studio) or \`npm run dev:studio\`.`,
                )
              }
            })
          },
        },
      },
    },
    // Only the public, non-secret keys reach the browser bundle.
    // SANITY_API_READ_TOKEN is deliberately not among them.
    define: {__SANITY_PUBLIC_ENV__: JSON.stringify(pickPublicEnv(process.env))},
  }
})
